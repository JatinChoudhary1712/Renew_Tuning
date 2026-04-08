import { Injectable, computed, signal } from '@angular/core';
import { ApiUser } from './api/types';
import { resolveAvatarUrl } from './avatar.util';

export interface AppUser {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'user';
  avatar?: string | null;
  mode?: 'free' | 'premium';
  isApproved: boolean;
  monthlyLimit: number;
  usedThisMonth: number;
}

const STORAGE_KEY = 'renew-chatbot-angular.app-state';

const DEFAULT_USERS: AppUser[] = [
  {
    id: 1,
    name: 'Harry Potha',
    email: 'admin@renew.com',
    role: 'admin',
    isApproved: true,
    monthlyLimit: 50,
    usedThisMonth: 12
  },
  {
    id: 2,
    name: 'Finance Analyst',
    email: 'analyst@renew.com',
    role: 'user',
    isApproved: true,
    monthlyLimit: 50,
    usedThisMonth: 31
  },
  {
    id: 3,
    name: 'External Auditor',
    email: 'auditor@renew.com',
    role: 'user',
    isApproved: false,
    monthlyLimit: 20,
    usedThisMonth: 0
  }
];

interface PersistedAppState {
  users: AppUser[];
  currentUserId: number | null;
  authToken: string | null;
}

// Root-level app state for the prototype. This keeps dashboard edits and chat
// restrictions in one place until a backend is introduced.
@Injectable({ providedIn: 'root' })
export class AppStateService {
  private readonly initialState = this.readInitialState();
  readonly users = signal<AppUser[]>(this.initialState.users);
  readonly currentUserId = signal<number | null>(this.initialState.currentUserId);
  readonly authToken = signal<string | null>(this.initialState.authToken);

  readonly currentUser = computed(() => {
    const id = this.currentUserId();
    if (id === null) {
      return null;
    }

    return this.users().find((user) => user.id === id) ?? null;
  });

  setCurrentUserByEmail(email: string): void {
    const normalized = email.trim().toLowerCase();
    const existing = this.users().find((user) => user.email.toLowerCase() === normalized);

    if (existing) {
      this.currentUserId.set(existing.id);
      this.persistState();
      return;
    }

    const newUser: AppUser = {
      id: Date.now(),
      name: normalized.split('@')[0] || 'New user',
      email: normalized,
      role: 'user',
      isApproved: false,
      monthlyLimit: 20,
      usedThisMonth: 0
    };

    this.users.update((list) => [...list, newUser]);
    this.currentUserId.set(newUser.id);
    this.persistState();
  }

  setAuthenticatedUser(apiUser: ApiUser, token: string): void {
    const normalizedEmail = apiUser.email.trim().toLowerCase();
    const role = (apiUser.role || 'user').toLowerCase() === 'admin' ? 'admin' : 'user';
    const displayName = apiUser.fullName?.trim() || apiUser.name?.trim() || normalizedEmail.split('@')[0] || 'User';
    const existing = this.users().find((user) => user.email.toLowerCase() === normalizedEmail);

    if (existing) {
      this.users.update((list) =>
        list.map((user) =>
          user.id === existing.id
            ? {
              ...user,
              name: displayName,
              email: normalizedEmail,
              role,
              avatar: resolveAvatarUrl(apiUser.avatar) ?? user.avatar ?? null,
              mode: (apiUser.mode || user.mode || 'free').toString().toLowerCase() === 'premium' ? 'premium' : 'free',
              // Backend auth is now real. Until admin metadata is wired from
              // the API, authenticated users should be allowed into chat.
              isApproved: true
              }
            : user
        )
      );
      this.currentUserId.set(existing.id);
      this.authToken.set(token);
      this.persistState();
      return;
    }

    const newUser: AppUser = {
      id: Date.now(),
      name: displayName,
      email: normalizedEmail,
      role,
      avatar: resolveAvatarUrl(apiUser.avatar),
      mode: (apiUser.mode || 'free').toString().toLowerCase() === 'premium' ? 'premium' : 'free',
      isApproved: true,
      monthlyLimit: 20,
      usedThisMonth: 0
    };

    this.users.update((list) => [...list, newUser]);
    this.currentUserId.set(newUser.id);
    this.authToken.set(token);
    this.persistState();
  }

  clearCurrentUser(): void {
    this.currentUserId.set(null);
    this.authToken.set(null);
    this.persistState();
  }

  addUser(user: Omit<AppUser, 'id' | 'usedThisMonth'>): void {
    this.users.update((list) => [
      ...list,
      {
        id: Date.now(),
        usedThisMonth: 0,
        ...user
      }
    ]);
    this.persistState();
  }

  removeUser(id: number): void {
    this.users.update((list) => list.filter((user) => user.id !== id));
    if (this.currentUserId() === id) {
      this.currentUserId.set(null);
      this.authToken.set(null);
    }
    this.persistState();
  }

  toggleApproval(id: number): void {
    this.users.update((list) =>
      list.map((user) =>
        user.id === id ? { ...user, isApproved: !user.isApproved } : user
      )
    );
    this.persistState();
  }

  toggleRole(id: number): void {
    this.users.update((list) =>
      list.map((user) =>
        user.id === id
          ? { ...user, role: user.role === 'admin' ? 'user' : 'admin' }
          : user
      )
    );
    this.persistState();
  }

  updateMonthlyLimit(id: number, monthlyLimit: number): void {
    this.users.update((list) =>
      list.map((user) => (user.id === id ? { ...user, monthlyLimit } : user))
    );
    this.persistState();
  }

  incrementCurrentUserUsage(): void {
    const currentUser = this.currentUser();
    if (!currentUser) {
      return;
    }

    this.users.update((list) =>
      list.map((user) =>
        user.id === currentUser.id
          ? { ...user, usedThisMonth: user.usedThisMonth + 1 }
          : user
        )
    );
    this.persistState();
  }

  syncUserFromApi(apiUser: ApiUser): void {
    const normalizedEmail = apiUser.email.trim().toLowerCase();
    const nextName = apiUser.fullName?.trim() || apiUser.name?.trim() || normalizedEmail.split('@')[0] || 'User';
    const nextRole = (apiUser.role || 'user').toString().toLowerCase() === 'admin' ? 'admin' : 'user';
    const nextMode = (apiUser.mode || 'free').toString().toLowerCase() === 'premium' ? 'premium' : 'free';

    this.users.update((list) =>
      list.map((user) =>
        user.email.toLowerCase() === normalizedEmail
          ? {
              ...user,
              name: nextName,
              role: nextRole,
              avatar: resolveAvatarUrl(apiUser.avatar) ?? user.avatar ?? null,
              mode: nextMode
            }
          : user
      )
    );
    this.persistState();
  }

  private readInitialState(): PersistedAppState {
    if (typeof localStorage === 'undefined') {
      return {
        users: DEFAULT_USERS,
        currentUserId: null,
        authToken: null
      };
    }

    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        users: DEFAULT_USERS,
        currentUserId: null,
        authToken: null
      };
    }

    try {
      const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
      const users = Array.isArray(parsed.users) && parsed.users.length ? parsed.users : DEFAULT_USERS;
      const currentUserId =
        typeof parsed.currentUserId === 'number' || parsed.currentUserId === null
          ? parsed.currentUserId
          : null;
      const authToken = typeof parsed.authToken === 'string' || parsed.authToken === null
        ? parsed.authToken
        : null;

      return { users, currentUserId, authToken };
    } catch {
      return {
        users: DEFAULT_USERS,
        currentUserId: null,
        authToken: null
      };
    }
  }

  private persistState(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    const state: PersistedAppState = {
      users: this.users(),
      currentUserId: this.currentUserId(),
      authToken: this.authToken()
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
}
