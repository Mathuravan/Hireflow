const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Real API call. Cookies are httpOnly so JS never sees the token.
 * Only idempotent GETs are retried (network errors and 5xx); errors are always surfaced, never swallowed.
 */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const maxAttempts = method === 'GET' ? 3 : 1;
  let lastErr: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(`${BASE}${path}`, {
        ...init, method, credentials: 'include',
        headers: { ...(init.json !== undefined && { 'Content-Type': 'application/json' }), ...init.headers },
        body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
      });
      if (res.status === 204) return undefined as T;
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = Array.isArray(body?.message) ? body.message.join('. ') : body?.message ?? res.statusText;
        const err = new ApiError(res.status, msg);
        if (res.status >= 500 && attempt < maxAttempts) { lastErr = err; await sleep(300 * attempt); continue; }
        throw err;
      }
      return body as T;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      lastErr = new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
      if (attempt < maxAttempts) await sleep(300 * attempt);
    }
  }
  throw lastErr;
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
