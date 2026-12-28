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
  onSessionSynced?: (auth: AuthResponse) => void;
}

interface RefreshOutcome {
  auth: AuthResponse | null;
  /** True only when the server explicitly rejected the refresh cookie (401/403). */
  authRejected: boolean;
}

type AuthBroadcastMessage =
  | { type: 'LOGOUT' }
  | { type: 'LOGIN'; auth: AuthResponse };

export class RasavaApiClient {
  readonly baseUrl: string;
  private accessToken: string | null = null;
  private refreshInFlight: Promise<RefreshOutcome> | null = null;
  private proactiveTimer: number | null = null;
  private channel: BroadcastChannel | null = null;
  private readonly onAuthLost?: () => void;
  private readonly onSessionSynced?: (auth: AuthResponse) => void;

  constructor(opts: ApiClientOptions = {}) {
    this.baseUrl = (opts.baseUrl || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
    this.onAuthLost = opts.onAuthLost;
    this.onSessionSynced = opts.onSessionSynced;

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel('rasava_auth');
        this.channel.onmessage = (event: MessageEvent<AuthBroadcastMessage>) => {
          const msg = event.data;
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'LOGOUT') {
            this.clearSessionLocal();
            this.onAuthLost?.();
          } else if (msg.type === 'LOGIN' && msg.auth?.access_token) {
            this.applySessionLocal(msg.auth);
            this.onSessionSynced?.(msg.auth);
          }
        };
      } catch {
        this.channel = null;
      }
    }
  }

  dispose() {
    this.clearProactiveTimer();
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
  }

  private clearProactiveTimer() {
    if (this.proactiveTimer !== null) {
      window.clearTimeout(this.proactiveTimer);
      this.proactiveTimer = null;
    }
  }

  private scheduleProactiveRefresh(expiresInSecs: number) {
    this.clearProactiveTimer();
    // Refresh ~60s before JWT expires (min 15s) so normal API calls rarely hit 401.
    const delayMs = Math.max(15, expiresInSecs - 60) * 1000;
    this.proactiveTimer = window.setTimeout(() => {
      void this.refreshWithOutcome().then((outcome) => {
        if (outcome.authRejected) {
          this.onAuthLost?.();
        }
      });
    }, delayMs);
  }

  private applySessionLocal(auth: AuthResponse) {
    this.accessToken = auth.access_token;
    if (auth.expires_in_secs > 0) {
      this.scheduleProactiveRefresh(auth.expires_in_secs);
    }
  }

  private clearSessionLocal() {
    this.accessToken = null;
    this.clearProactiveTimer();
  }

  setAccessToken(token: string | null) {
    this.accessToken = token;
    if (!token) {
      this.clearProactiveTimer();
    }
  }

  /** Called after explicit login/register so other open tabs stay in sync. */
  announceLogin(auth: AuthResponse) {
    this.applySessionLocal(auth);
    this.channel?.postMessage({ type: 'LOGIN', auth } satisfies AuthBroadcastMessage);
  }

  /** Called after explicit logout/logout-all so other open tabs sign out cleanly. */
  announceLogout() {
    this.clearSessionLocal();
    this.channel?.postMessage({ type: 'LOGOUT' } satisfies AuthBroadcastMessage);
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  private async runRefreshRequest(): Promise<RefreshOutcome> {
    const exec = async (): Promise<RefreshOutcome> => {
      try {
        const res = await fetch(`${this.baseUrl}/api/v1/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
        });
        if (res.status === 401 || res.status === 403) {
          this.clearSessionLocal();
          return { auth: null, authRejected: true };
        }
        if (!res.ok) {
          // Transient 5xx / proxy restart — preserve local session & let next call retry.
          return { auth: null, authRejected: false };
        }
        const data = (await res.json()) as AuthResponse;
        this.applySessionLocal(data);
        return { auth: data, authRejected: false };
      } catch {
        // Offline / network drop — preserve local session.
        return { auth: null, authRejected: false };
      }
    };

    // Serialize refresh across multiple open tabs in the same browser so rotation never races.
    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      return navigator.locks.request('rasava-auth-refresh', exec);
    }
    return exec();
  }

  private refreshWithOutcome(): Promise<RefreshOutcome> {
    if (!this.refreshInFlight) {
      this.refreshInFlight = this.runRefreshRequest().finally(() => {
        this.refreshInFlight = null;
      });
    }
    return this.refreshInFlight;
  }

  async refresh(): Promise<AuthResponse | null> {
    const outcome = await this.refreshWithOutcome();
    return outcome.auth;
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

    let res: Response;
    const performFetch = async () => {
      try {
        return await fetch(`${this.baseUrl}${path}`, {
          ...rest,
          headers,
          credentials: 'include',
          signal: rest.signal ?? AbortSignal.timeout(20000),
        });
      } catch (err) {
        if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
          throw new ApiError(408, 'REQUEST_TIMEOUT', 'The request timed out. Please try again.');
        }
        throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach Rasava Cloud. Check your internet connection.');
      }
    };

    res = await performFetch();

    if (
      res.status === 401 &&
      !skipAuth &&
      path !== '/api/v1/auth/login' &&
      path !== '/api/v1/auth/refresh'
    ) {
      const outcome = await this.refreshWithOutcome();
      if (outcome.auth) {
        headers.set('Authorization', `Bearer ${outcome.auth.access_token}`);
        res = await performFetch();
      } else if (outcome.authRejected) {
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
      const fallbackMessage =
        res.status === 429
          ? 'Too many requests. Please wait a moment and try again.'
          : res.status === 502 || res.status === 503 || res.status === 504
            ? 'Service is temporarily unavailable. Please try again shortly.'
            : res.status >= 500
              ? 'Something went wrong on our side. Please try again.'
              : 'The request could not be completed.';
      throw new ApiError(
        res.status,
        errObj?.code || 'REQUEST_FAILED',
        errObj?.message || fallbackMessage,
      );
    }

    return json as T;
  }
}

export function getErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof ApiError && err.message) return err.message;
  if (err instanceof Error && err.message && !/^Failed to fetch$/i.test(err.message)) {
    return err.message;
  }
  return fallback;
}
