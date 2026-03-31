import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONFIG } from './api-config';
import { AppStateService } from '../app-state.service';
import {
  ConversationDetailResponse,
  ConversationListResponse,
  CreateConversationRequest,
  CreateConversationResponse,
  DeleteConversationRequest,
  MessageCountResponse,
  StreamCallbacks,
  StreamEventPayload,
  StreamHandle,
  UpdateConversationRequest,
  UploadMediaResponse,
  StreamMessageRequest
} from './types';

@Injectable({ providedIn: 'root' })
export class ChatApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = API_CONFIG.baseUrl;
  private readonly appState = inject(AppStateService);

  listConversations(): Observable<ConversationListResponse> {
    return this.http.get<ConversationListResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.chat.list}`,
      this.httpOptions()
    );
  }

  createConversation(payload: CreateConversationRequest): Observable<CreateConversationResponse> {
    return this.http.post<CreateConversationResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.chat.create}`,
      payload,
      this.httpOptions()
    );
  }

  getConversationById(aiConversationId: string): Observable<ConversationDetailResponse> {
    return this.http.get<ConversationDetailResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.chat.detail}`,
      {
        ...this.httpOptions(),
        params: {
          aiConversationId
        }
      }
    );
  }

  getMessageCount(): Observable<MessageCountResponse> {
    return this.http.get<MessageCountResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.chat.count}`,
      this.httpOptions()
    );
  }

  updateConversation(payload: UpdateConversationRequest): Observable<unknown> {
    return this.http.put<unknown>(
      `${this.baseUrl}${API_CONFIG.endpoints.chat.update}`,
      payload,
      this.httpOptions()
    );
  }

  deleteConversation(aiConversationId: string): Observable<void> {
    const payload: DeleteConversationRequest = { aiConversationId };
    return this.http.request<void>('DELETE', `${this.baseUrl}${API_CONFIG.endpoints.chat.delete}`, {
      ...this.httpOptions(),
      body: payload
    });
  }

  uploadMedia(file: File): Observable<UploadMediaResponse> {
    const body = new FormData();
    body.append('file', file);

    return this.http.post<UploadMediaResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.chat.upload}`,
      body,
      this.httpOptions()
    );
  }

  // The current app keeps mock streaming, but this method already supports a
  // future real HTTP stream once the backend contract is available.
  streamAssistantResponse(
    payload: StreamMessageRequest,
    callbacks: StreamCallbacks
  ): StreamHandle {
    if (API_CONFIG.transport.chat === 'mock') {
      return this.createMockStream(payload, callbacks);
    }

    return this.createHttpStream(payload, callbacks);
  }

  private createMockStream(
    payload: StreamMessageRequest,
    callbacks: StreamCallbacks
  ): StreamHandle {
    const prompt = payload.message ?? payload.messages[payload.messages.length - 1]?.content ?? '';
    const response = `Received message: ${prompt}\n\nResponse: Sample response\n\nDevelopment in Progress`;
    let output = '';
    let index = 0;
    let interval: ReturnType<typeof setInterval> | undefined;
    let rejectStream!: (error: Error) => void;

    const completed = new Promise<string>((resolve, reject) => {
      rejectStream = reject;
      interval = setInterval(() => {
        if (index < response.length) {
          const chunk = response[index];
          output += chunk;
          index += 1;
          callbacks.onChunk?.(chunk);
          return;
        }

        if (interval) {
          clearInterval(interval);
          interval = undefined;
        }

        callbacks.onDone?.(output);
        resolve(output);
      }, 14);

      if (!interval) {
        reject(new Error('Failed to start mock stream.'));
      }
    });

    return {
      abort: () => {
        if (interval) {
          clearInterval(interval);
          interval = undefined;
        }
        rejectStream(new Error('Stream aborted.'));
      },
      completed
    };
  }

  private createHttpStream(
    payload: StreamMessageRequest,
    callbacks: StreamCallbacks
  ): StreamHandle {
    const controller = new AbortController();
    const prompt = payload.message ?? payload.messages[payload.messages.length - 1]?.content ?? '';
    const requestBody = payload.chat && payload.workflow_name
      ? {
          chat: payload.chat,
          workflow_name: payload.workflow_name
        }
      : {
          message: prompt
        };

    const completed = (async () => {
      const response = await fetch(`${this.baseUrl}${API_CONFIG.endpoints.chat.stream}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...this.authHeaders()
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal
      });

      if (!response.ok) {
        const responseText = await response.text().catch(() => '');
        throw new Error(
          `Streaming request failed with status ${response.status}.${responseText ? ` ${responseText}` : ''}`
        );
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Streaming response body is not available.');
      }

      const decoder = new TextDecoder();
      let fullText = '';
      let pendingBuffer = '';
      let eventCount = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }

        pendingBuffer += decoder.decode(value, { stream: true });
        const parsed = this.consumeStreamBuffer(pendingBuffer, callbacks);
        pendingBuffer = parsed.remaining;
        eventCount += parsed.eventCount;

        for (const chunk of parsed.chunks) {
          fullText += chunk;
          callbacks.onChunk?.(chunk);
        }
      }

      const finalFlush = this.consumeStreamBuffer(`${pendingBuffer}${decoder.decode()}`, callbacks, true);
      eventCount += finalFlush.eventCount;
      for (const chunk of finalFlush.chunks) {
        fullText += chunk;
        callbacks.onChunk?.(chunk);
      }

      if (!fullText.trim() && eventCount === 0) {
        throw new Error('Streaming response ended without any assistant content or events.');
      }

      callbacks.onDone?.(fullText);
      return fullText;
    })().catch((error: Error) => {
      if (error.name !== 'AbortError' && error.message !== 'Stream aborted.') {
        callbacks.onError?.(error);
      }
      throw error;
    });

    return {
      abort: () => controller.abort(),
      completed
    };
  }

  private httpOptions(): { headers?: Record<string, string> } {
    const headers = this.authHeaders();
    return Object.keys(headers).length ? { headers } : {};
  }

  private authHeaders(): Record<string, string> {
    const token = this.appState.authToken();
    if (!token) {
      return {};
    }

    return {
      Authorization: `Bearer ${token}`
    };
  }

  private consumeStreamBuffer(
    buffer: string,
    callbacks: StreamCallbacks,
    flushRemaining = false
  ): { chunks: string[]; remaining: string; eventCount: number } {
    const lines = buffer.split('\n');
    const remaining = flushRemaining ? '' : lines.pop() ?? '';
    const chunks: string[] = [];
    let eventCount = 0;

    for (const rawLine of flushRemaining ? lines.concat(remaining).filter(Boolean) : lines) {
      const line = rawLine.trim();
      if (!line) {
        continue;
      }

      const parsed = this.parseStreamLine(line);
      if (parsed.event) {
        eventCount += 1;
        callbacks.onEvent?.(parsed.event);
      }
      chunks.push(parsed.chunk);
    }

    return {
      chunks: chunks.filter((chunk) => chunk.length > 0),
      remaining,
      eventCount
    };
  }

  private parseStreamLine(line: string): { chunk: string; event?: StreamEventPayload } {
    try {
      const payload = JSON.parse(line) as StreamEventPayload;
      return {
        chunk: typeof payload.content === 'string' && payload.role === 'assistant'
          ? payload.content
          : '',
        event: payload
      };
    } catch {
      // Keep a raw-text fallback so the UI still works if the backend
      // switches to plain text for some environments.
      return { chunk: line };
    }
  }
}
