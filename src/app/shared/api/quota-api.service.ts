import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { EMPTY, Observable, expand, map, reduce } from 'rxjs';
import { API_CONFIG } from './api-config';
import {
  ApiQuota,
  CreateQuotaRequest,
  CreateQuotaResponse,
  QuotaDetailResponse,
  QuotaListResponse,
  ResetQuotaRequest,
  ResetQuotaResponse,
  UpdateQuotaRequest,
  UpdateQuotaResponse
} from './types';
import { AppStateService } from '../app-state.service';

@Injectable({ providedIn: 'root' })
export class QuotaApiService {
  private readonly http = inject(HttpClient);
  private readonly appState = inject(AppStateService);
  private readonly baseUrl = API_CONFIG.baseUrl;

  createQuota(payload: CreateQuotaRequest): Observable<CreateQuotaResponse> {
    return this.http.post<CreateQuotaResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.quota.create}`,
      payload,
      {
        headers: this.authHeaders().set('Content-Type', 'application/json')
      }
    );
  }

  updateQuota(payload: UpdateQuotaRequest): Observable<UpdateQuotaResponse> {
    return this.http.put<UpdateQuotaResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.quota.update}`,
      payload,
      {
        headers: this.authHeaders().set('Content-Type', 'application/json')
      }
    );
  }

  getQuota(userId: string): Observable<QuotaDetailResponse> {
    return this.http.get<QuotaDetailResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.quota.detail}`,
      {
        headers: this.authHeaders(),
        params: { userId }
      }
    );
  }

  resetQuota(userId: string): Observable<ResetQuotaResponse> {
    const payload: ResetQuotaRequest = { userId };
    return this.http.post<ResetQuotaResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.quota.reset}`,
      payload,
      {
        headers: this.authHeaders().set('Content-Type', 'application/json')
      }
    );
  }

  getMyQuota(): Observable<QuotaDetailResponse> {
    return this.http.get<QuotaDetailResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.quota.me}`,
      { headers: this.authHeaders() }
    );
  }

  listQuotas(page = 1, limit = 100): Observable<QuotaListResponse> {
    return this.http.get<QuotaListResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.quota.list}`,
      {
        headers: this.authHeaders(),
        params: { page, limit }
      }
    );
  }

  listAllQuotas(pageSize = 100): Observable<ApiQuota[]> {
    return this.listQuotas(1, pageSize).pipe(
      expand((response) => {
        const nextPage = response.data.pagination.page + 1;
        return nextPage <= response.data.pagination.pages
          ? this.listQuotas(nextPage, pageSize)
          : EMPTY;
      }),
      map((response) => response.data.data),
      reduce((all, pageData) => [...all, ...pageData], [] as ApiQuota[])
    );
  }

  private authHeaders(): HttpHeaders {
    const token = this.appState.authToken();
    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders();
  }
}
