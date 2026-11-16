import { cookies } from 'next/headers';

// The backend's session cookie (routes/auth.js getSessionCookieName): __Host-session in
// production, __Secure-session elsewhere; middleware/auth.js accepts both.
const SESSION_COOKIES = ['__Host-session', '__Secure-session'];

/**
 * Server-only: does this request carry a session cookie? It may still be expired —
 * the client's /api/auth/me check decides who the user is. Reading cookies makes the
 * calling route render per request.
 */
export async function hasSessionCookie() {
  const store = await cookies();
  return SESSION_COOKIES.some((name) => store.has(name));
}
