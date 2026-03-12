import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONFIG } from './api-config';
import { ApiUser } from './types';

@Injectable({ providedIn: 'root' })
export class UsersApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = API_CONFIG.baseUrl;

  listUsers(): Observable<ApiUser[]> {
    return this.http.get<ApiUser[]>(`${this.baseUrl}${API_CONFIG.endpoints.users.list}`);
  }

  getCurrentUser(): Observable<ApiUser> {
    return this.http.get<ApiUser>(`${this.baseUrl}${API_CONFIG.endpoints.users.current}`);
  }

  updateApproval(userId: string, isApproved: boolean): Observable<ApiUser> {
    return this.http.patch<ApiUser>(
      `${this.baseUrl}${API_CONFIG.endpoints.users.updateApproval.replace(':id', userId)}`,
      { isApproved }
    );
  }

  updateRole(userId: string, role: ApiUser['role']): Observable<ApiUser> {
    return this.http.patch<ApiUser>(
      `${this.baseUrl}${API_CONFIG.endpoints.users.updateRole.replace(':id', userId)}`,
      { role }
    );
  }

  updateMonthlyLimit(userId: string, monthlyLimit: number): Observable<ApiUser> {
    return this.http.patch<ApiUser>(
      `${this.baseUrl}${API_CONFIG.endpoints.users.updateLimit.replace(':id', userId)}`,
      { monthlyLimit }
    );
  }
}
