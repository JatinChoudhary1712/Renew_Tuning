import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONFIG } from './api-config';
import {
  MeResponse,
  RegisterRequest,
  RegisterResponse,
  SignInRequest,
  SignInResponse,
  VerifyEmailRequest,
  VerifyEmailResponse
} from './types';

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = API_CONFIG.baseUrl;

  signIn(payload: SignInRequest): Observable<SignInResponse> {
    return this.http.post<SignInResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.auth.signIn}`,
      payload
    );
  }

  register(payload: RegisterRequest): Observable<RegisterResponse> {
    return this.http.post<RegisterResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.auth.register}`,
      payload
    );
  }

  verifyEmail(payload: VerifyEmailRequest): Observable<VerifyEmailResponse> {
    return this.http.post<VerifyEmailResponse>(
      `${this.baseUrl}${API_CONFIG.endpoints.auth.verifyEmail}`,
      payload
    );
  }

  // The Postman collection defines `/auth/me` as POST with a token payload.
  getCurrentUser(token: string): Observable<MeResponse> {
    return this.http.post<MeResponse>(`${this.baseUrl}${API_CONFIG.endpoints.auth.me}`, {
      token
    });
  }
}
