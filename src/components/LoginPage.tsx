import { useState, type FormEvent } from 'react';
import { Button } from '@/components/kino/button';
import { Input } from '@/components/kino/input';
import { RasavaLogo } from '@/icons';
import { ApiError, type AuthResponse, type RasavaApiClient } from '@/lib/index';
import { ThemeToggleButton } from '@/lib/theme';

export function LoginPage({
  api,
  onAuthenticated,
}: {
  api: RasavaApiClient;
  onAuthenticated: (res: AuthResponse) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.request<AuthResponse>('/api/v1/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email: email.trim(), password }),
      });
      api.setAccessToken(res.access_token);
      onAuthenticated(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reach Rasava Cloud.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-sidebar flex min-h-full items-center justify-center p-6">
      <div className="bg-background border-border w-full max-w-sm rounded-xl border p-6 shadow-xs">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="bg-foreground text-background flex size-8 items-center justify-center rounded-lg">
              <RasavaLogo className="size-4" />
            </span>
            <span className="text-sm font-semibold tracking-tight">Rasava Cloud</span>
          </div>
          <ThemeToggleButton />
        </div>

        <div className="mb-6 space-y-1">
          <h1 className="text-xl font-medium tracking-tight">Sign in</h1>
          <p className="text-muted-foreground text-sm">
            Enter your account details to continue.
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            className="border-destructive/30 bg-destructive/10 text-destructive mb-4 rounded-lg border px-3 py-2 text-sm"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="text-sm font-medium">
              Email
            </label>
            <Input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              placeholder="owner@rasava.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="text-sm font-medium">
              Password
            </label>
            <Input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <Button type="submit" loading={busy} className="w-full">
            Sign in
          </Button>
        </form>
      </div>
    </div>
  );
}
