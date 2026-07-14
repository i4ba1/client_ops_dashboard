/**
 * In-memory access token store. Deliberately NOT persisted to localStorage
 * or sessionStorage — we want the PASETO access token to be invisible to
 * any XSS payload. The refresh token lives in an HTTP-only cookie set
 * by the backend, so JS cannot read it at all.
 */
let accessToken: string | null = null;
const subscribers = new Set<(t: string | null) => void>();

export function setAccessToken(token: string | null): void {
  accessToken = token;
  subscribers.forEach((cb) => cb(token));
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function clearAccessToken(): void {
  accessToken = null;
  subscribers.forEach((cb) => cb(null));
}

export function onAccessTokenChange(cb: (t: string | null) => void): () => void {
  subscribers.add(cb);
  return () => subscribers.delete(cb);
}
