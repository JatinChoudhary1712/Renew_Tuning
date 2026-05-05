import { Component, computed, input, output, signal } from '@angular/core';
import { NgClass, NgFor, NgIf } from '@angular/common';
import { ChevronDown, Copy, Download, LucideAngularModule, Share2, Wrench } from 'lucide-angular';
import { MarkdownRendererComponent } from '../../shared/markdown-renderer.component';
import { ChatJsonTableComponent } from './chat-json-table.component';
import { ChatVegaChartComponent } from './chat-vega-chart.component';
import { Message, MessageGroup } from './chat.models';

interface AssistantSurfaceItem {
  id: string;
  kind: 'assistant' | 'chart' | 'table';
  content?: string;
  echarts?: Record<string, unknown>;
  description?: string;
  tableData?: unknown;
}

@Component({
  standalone: true,
  selector: 'app-chat-message',
  imports: [NgIf, NgFor, NgClass, LucideAngularModule, MarkdownRendererComponent, ChatVegaChartComponent, ChatJsonTableComponent],
  template: `
    <div class="anim-message-rise mb-5">
      <div class="flex min-w-0 items-start gap-2.5" [class.justify-end]="group().kind === 'user'">
        <div class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--primary-soft-border)] bg-gradient-to-br from-[var(--primary-soft)] to-[var(--surface-strong)] shadow-[0_2px_6px_rgba(115,191,68,0.10)]" *ngIf="group().kind === 'assistant'">
          <img src="renew-logo.svg" alt="ReNew Global" class="h-4 w-4 object-contain" />
        </div>

        <div
          [ngClass]="group().kind === 'assistant'
            ? (hasStructuredVisual() ? 'w-full min-w-0 max-w-none' : 'w-full md:w-auto max-w-[calc(100%-2.75rem)] min-w-0')
            : 'w-full md:w-auto max-w-[85%] sm:max-w-[80%]'"
        >
          <ng-container *ngIf="group().kind === 'assistant'; else userBubble">
            <div
              *ngIf="hasVisibleAssistantSurface()"
              [attr.data-assistant-surface-id]="hasAssistantResponse() ? primaryAssistantMessage().id : null"
              class="overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-strong)] shadow-[0_4px_18px_rgba(15,23,42,0.04),0_1px_3px_rgba(15,23,42,0.03)] transition-shadow duration-200 hover:shadow-[0_8px_24px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]"
            >
            <div
              *ngIf="stepUpdates().length"
              class="chat-insight-card"
            >
                <button
                  type="button"
                  class="chat-insight-summary flex w-full cursor-pointer items-start justify-between gap-3 px-4 py-3 text-left"
                  (click)="toggleInsight()"
                >
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center justify-between gap-3">
                      <span class="mt-0.5 min-w-0 flex-1 text-[15px] font-semibold leading-6 text-[var(--foreground)]">
                        <span
                          class="inline-block max-w-full truncate align-top"
                          [class.chat-thinking-text]="isThinkingActive()"
                        >
                          {{ insightLabel() }}
                        </span>
                      </span>
                      <div class="inline-flex shrink-0 items-center gap-2">
                        <lucide-icon
                          [img]="chevronDownIcon"
                          [size]="14"
                          class="transition-transform"
                          [class.rotate-180]="insightExpanded()"
                        />
                      </div>
                    </div>
                  </div>
                </button>
                <div *ngIf="insightExpanded()" class="border-t border-[var(--border)] px-4 py-4">
                  <div class="border-l border-[color-mix(in_oklch,var(--border)_70%,white)] pl-4">
                  <div *ngFor="let step of stepUpdates(); let last = last" class="pb-5 last:pb-0">
                    <div class="min-w-0">
                        <div class="text-[17px] font-semibold italic leading-7 text-[var(--foreground)]">
                          <span
                            class="min-w-0 flex-1"
                            [class.chat-thinking-text]="isActiveStep(step)"
                          >
                            {{ step.description || 'Thinking step' }}
                          </span>
                        </div>
                        <div class="mt-2 text-[15px] italic leading-7 text-[var(--muted-foreground)]">
                          {{ step.goal || step.content }}
                        </div>
                    </div>
                    <div *ngIf="!last" class="mt-4 border-b border-[var(--border)]"></div>
                  </div>
                  </div>
                </div>
            </div>

              <div
                *ngIf="assistantSurfaceItems().length"
                class="px-4 pt-6 pb-4"
                [ngClass]="stepUpdates().length ? 'border-t border-[var(--border)]' : ''"
              >
                <div class="space-y-4">
                  <ng-container *ngFor="let item of assistantSurfaceItems(); trackBy: trackSurfaceItem">
                    <app-chat-vega-chart
                      *ngIf="item.kind === 'chart'"
                      [echartsOptions]="item.echarts || null"
                      [description]="item.description || null"
                    />
                    <app-chat-json-table
                      *ngIf="item.kind === 'table'"
                      [data]="item.tableData"
                    />
                    <div *ngIf="item.kind === 'assistant'" class="text-sm leading-7 text-[var(--foreground)]">
                      <app-markdown-renderer
                        [content]="item.content || ''"
                        (tableInteracted)="contentInteracted.emit()"
                      />
                    </div>
                  </ng-container>
                </div>
                <div *ngIf="streaming()" class="chat-thinking-dots mt-3">
                  <span class="chat-thinking-dot"></span>
                  <span class="chat-thinking-dot"></span>
                  <span class="chat-thinking-dot"></span>
                </div>
              </div>
            </div>
          </ng-container>

          <ng-template #userBubble>
            <div class="rounded-[20px] rounded-tr-md border border-[#2563EB] bg-[#2563EB] px-4 py-2.5 text-[14px] leading-6 text-white shadow-[0_2px_8px_rgba(37,99,235,0.18)]">
              {{ primaryMessage().content }}
            </div>
          </ng-template>

          <div
            class="mt-2.5 flex items-center gap-1 px-1 text-xs text-slate-500"
            *ngIf="!streaming()"
            [class.justify-end]="group().kind === 'user'"
          >
            <button
              *ngIf="group().kind === 'assistant' && hasAssistantResponse()"
              type="button"
              class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-500 transition-all duration-150 hover:bg-[var(--muted)] hover:text-[var(--primary)] active:scale-95"
              (click)="copyRequested.emit(primaryAssistantMessage())"
            >
              <lucide-icon [img]="copyIcon" [size]="12" />
              {{ copied() ? 'Copied' : 'Copy' }}
            </button>
            <button
              *ngIf="group().kind === 'assistant' && hasAssistantResponse()"
              type="button"
              class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-500 transition-all duration-150 hover:bg-[var(--muted)] hover:text-[var(--primary)] active:scale-95"
              (click)="downloadRequested.emit(group())"
              aria-label="Download response as PDF"
              title="Download PDF"
            >
              <lucide-icon [img]="downloadIcon" [size]="12" />
              <span class="hidden sm:inline">PDF</span>
            </button>
            <button
              *ngIf="group().kind === 'assistant' && toolMessages().length"
              type="button"
              class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-500 transition-all duration-150 hover:bg-[var(--muted)] hover:text-[var(--primary)] active:scale-95"
              (click)="toolsRequested.emit(toolMessages())"
            >
              <lucide-icon [img]="wrenchIcon" [size]="12" />
              Tools
            </button>
            <button
              *ngIf="group().kind === 'assistant' && hasAssistantResponse()"
              type="button"
              class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-500 transition-all duration-150 hover:bg-[var(--muted)] hover:text-[var(--primary)] active:scale-95"
              (click)="shareRequested.emit()"
            >
              <lucide-icon [img]="shareIcon" [size]="12" />
              Share
            </button>
            <span class="ml-1 text-slate-400">{{ formattedTime() }}</span>
          </div>
        </div>

        <div
          class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-xs font-bold text-white shadow-[0_2px_6px_rgba(37,99,235,0.20)]"
          *ngIf="group().kind === 'user'"
        >
          {{ userInitial() }}
        </div>
      </div>
    </div>
  `
})
export class ChatMessageComponent {
  readonly insightExpanded = signal(false);
  readonly group = input.required<MessageGroup>();
  readonly formattedTime = input.required<string>();
  readonly copied = input(false);
  readonly userInitial = input.required<string>();
  readonly streaming = input(false);
  readonly copyRequested = output<Message>();
  readonly downloadRequested = output<MessageGroup>();
  readonly toolsRequested = output<Message[]>();
  readonly contentInteracted = output<void>();

  readonly copyIcon = Copy;
  readonly downloadIcon = Download;
  readonly chevronDownIcon = ChevronDown;
  readonly wrenchIcon = Wrench;
  readonly shareIcon = Share2;
  readonly shareRequested = output<void>();

  readonly toolMessages = computed(() =>
    this.group().messages.filter((message) => message.role === 'tool')
  );

  readonly stepUpdates = computed(() =>
    this.group().messages.filter((message) => message.role === 'step_update')
  );

  readonly hasAssistantResponse = computed(() =>
    this.group().messages.some((message) => message.role === 'assistant')
  );

  readonly hasStructuredVisual = computed(() =>
    this.group().messages.some((message) =>
      (message.role === 'chart' && !!message.echarts?.length) || message.role === 'table'
    )
  );

  readonly assistantSurfaceItems = computed<AssistantSurfaceItem[]>(() => {
    const items: AssistantSurfaceItem[] = [];
    let assistantBuffer = '';
    let assistantId = '';

    const flushAssistantBuffer = (): void => {
      if (!assistantBuffer) {
        return;
      }

      items.push({
        id: assistantId || `assistant:${items.length}`,
        kind: 'assistant',
        content: assistantBuffer
      });
      assistantBuffer = '';
      assistantId = '';
    };

    for (const message of this.group().messages) {
      if (message.role === 'assistant') {
        assistantBuffer += message.content;
        assistantId ||= message.id;
        continue;
      }

      if (message.role === 'chart') {
        const chartSpecs = message.echarts?.length
          ? message.echarts.map((spec) => ({ echarts: spec }))
          : [];

        if (chartSpecs.length) {
          flushAssistantBuffer();
          for (const [specIndex, chartSpec] of chartSpecs.entries()) {
            items.push({
              id: `${message.id}:chart:${specIndex}`,
              kind: 'chart',
              description: message.description,
              ...chartSpec
            });
          }
          continue;
        }
      }

      if (message.role === 'table') {
        flushAssistantBuffer();
        items.push({
          id: message.id,
          kind: 'table',
          tableData: message.tableData ?? message.content
        });
      }
    }

    flushAssistantBuffer();
    return items;
  });

  readonly hasVisibleAssistantSurface = computed(() =>
    this.assistantSurfaceItems().length > 0 || this.stepUpdates().length > 0
  );

  readonly insightLabel = computed(() => {
    const activeStep = this.stepUpdates().find((message) => message.status !== 'completed');
    if (activeStep?.description) {
      return activeStep.description;
    }

    return this.stepUpdates().length ? 'Thought' : 'Thought';
  });

  readonly isThinkingActive = computed(() =>
    this.streaming() && this.stepUpdates().some((message) => message.status !== 'completed')
  );

  primaryMessage(): Message {
    return this.group().messages[0];
  }

  primaryAssistantMessage(): Message {
    for (let index = this.group().messages.length - 1; index >= 0; index -= 1) {
      if (this.group().messages[index].role === 'assistant') {
        return this.group().messages[index];
      }
    }

    return this.group().messages[this.group().messages.length - 1];
  }

  isActiveStep(step: Message): boolean {
    return this.streaming() && step.status !== 'completed';
  }

  toggleInsight(): void {
    this.insightExpanded.update((value) => !value);
  }

  trackMessage = (_index: number, message: Message): string => message.id;
  trackSurfaceItem = (_index: number, item: AssistantSurfaceItem): string => item.id;
}
