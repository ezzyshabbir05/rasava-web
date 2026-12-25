import type { AuthResponse } from './types.ts';

/**
 * Always defaults directly to https://api.rasava.in even in development,
 * per deployment policy. Override only explicitly with VITE_API_BASE_URL.
 */
export const DEFAULT_API_BASE_URL = 'https://api.rasava.in';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface ApiClientOptions {
  baseUrl?: string;
  onAuthLost?: () => void;
}

export class RasavaApiClient {
  readonly baseUrl: string;
  private accessToken: string | null = null;
  private refreshPromise: Promise<string | null> | null = null;
  private readonly onAuthLost?: () => void;

  constructor(opts: ApiClientOptions = {}) {
    this.baseUrl = (opts.baseUrl || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
    this.onAuthLost = opts.onAuthLost;
  }

  setAccessToken(token: string | null) {
    this.accessToken = token;
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  async refresh(): Promise<AuthResponse | null> {
    try {
      const res = await fetch(`${this.baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        this.accessToken = null;
        return null;
      }
      const data = (await res.json()) as AuthResponse;
      this.accessToken = data.access_token;
      return data;
    } catch {
      return null;
    }
  }

  private async ensureFreshToken(): Promise<string | null> {
    if (!this.refreshPromise) {
      this.refreshPromise = this.refresh()
        .then((r) => r?.access_token ?? null)
        .finally(() => {
          this.refreshPromise = null;
        });
    }
    return this.refreshPromise;
  }

  async request<T>(
    path: string,
    init: RequestInit & { idempotencyKey?: string; skipAuth?: boolean } = {},
  ): Promise<T> {
    const { idempotencyKey, skipAuth, headers: customHeaders, ...rest } = init;
    const headers = new Headers(customHeaders);
    if (rest.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (!skipAuth && this.accessToken) {
      headers.set('Authorization', `Bearer ${this.accessToken}`);
    }
    if (idempotencyKey) {
      headers.set('Idempotency-Key', idempotencyKey);
    }

    let res = await fetch(`${this.baseUrl}${path}`, {
      ...rest,
      headers,
      credentials: 'include',
    });

    if (res.status === 401 && !skipAuth && path !== '/api/v1/auth/login' && path !== '/api/v1/auth/refresh') {
      const newToken = await this.ensureFreshToken();
      if (newToken) {
        headers.set('Authorization', `Bearer ${newToken}`);
        res = await fetch(`${this.baseUrl}${path}`, {
          ...rest,
          headers,
          credentials: 'include',
        });
      } else {
        this.onAuthLost?.();
      }
    }

    if (res.status === 204) {
      return undefined as T;
    }

    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (!res.ok) {
      const errObj = (json as { error?: { code?: string; message?: string } } | null)?.error;
      throw new ApiError(
        res.status,
        errObj?.code || 'REQUEST_FAILED',
        errObj?.message || `Request failed (${res.status})`,
      );
    }

    return json as T;
  }
}
