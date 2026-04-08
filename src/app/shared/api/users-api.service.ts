import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONFIG } from './api-config';
import {
  AdminUsersExportResponse,
  AdminUsersListResponse,
  ApiUser,
  DeleteAdminUserResponse,
  UpdateUserRequest,
  UpdateUserResponse,
  VerifyUserResponse
} from './types';
import { AppStateService } from '../app-state.service';

@Injectable({ providedIn: 'root' })
export class UsersApiService {
  private readonly http = inject(HttpClient);
  private readonly appState = inject(AppStateService);
  private readonly baseUrl = API_CONFIG.baseUrl;

  listUsers(page = 1, limit = 10): Observable<AdminUsersListResponse> {
    return this.http.get<AdminUsersListResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.users.list}`,
      {
        headers: this.authHeaders(),
        params: {
          page,
          limit
        }
      }
    );
  }

  exportUsers(): Observable<AdminUsersExportResponse> {
    return this.http.get<AdminUsersExportResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.users.export}`,
      { headers: this.authHeaders() }
    );
  }

  deleteUser(userId: string): Observable<DeleteAdminUserResponse> {
    return this.http.delete<DeleteAdminUserResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.users.delete}`,
      {
        headers: this.authHeaders().set('Content-Type', 'application/json'),
        body: { userId }
      }
    );
  }

  verifyUser(userId: string): Observable<VerifyUserResponse> {
    return this.http.post<VerifyUserResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.auth.verifyUser}`,
      { userId },
      {
        headers: this.authHeaders().set('Content-Type', 'application/json')
      }
    );
  }

  updateUser(userId: string, payload: UpdateUserRequest): Observable<UpdateUserResponse> {
    return this.http.patch<UpdateUserResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.auth.updateUser}`,
      payload,
      {
        headers: this.authHeaders().set('Content-Type', 'application/json'),
        params: { userId }
      }
    );
  }

  private authHeaders(): HttpHeaders {
    const token = this.appState.authToken();
    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders();
  }
}
