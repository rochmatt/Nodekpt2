/**
 * Web Push helper — client-side service worker registration + subscribe.
 *
 * Public API:
 *   await registerServiceWorker()        — returns the registration or null
 *   await getSubscriptionStatus()        — { supported, permission, subscribed }
 *   await subscribe()                    — registers SW + asks permission + POSTs sub
 *   await unsubscribe()                  — removes the browser sub + tells backend
 *   await sendTest()                     — fire-a-test-push to current user
 *
 * Browsers covered: Chrome / Edge / Firefox / Opera (desktop + Android), and
 * Safari 16.4+ (desktop + iOS — iOS requires the site to be added to the home
 * screen as a PWA, which is a separate flow).
 */
import { api } from './api';

export function isPushSupported() {
  return typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window;
}

export async function registerServiceWorker() {
  if (!isPushSupported()) return null;
  try {
    // Reuse an existing registration if there is one — registering the same
    // script twice is a no-op but avoids racing on the install event.
    const existing = await navigator.serviceWorker.getRegistration('/');
    if (existing) return existing;
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch (e) {
    console.warn('[webpush] SW register failed:', e);
    return null;
  }
}

export async function getSubscriptionStatus() {
  if (!isPushSupported()) {
    return { supported: false, permission: 'unsupported', subscribed: false };
  }
  const permission = Notification.permission;
  let subscribed = false;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    if (reg) {
      const sub = await reg.pushManager.getSubscription();
      subscribed = !!sub;
    }
  } catch { /* ignore */ }
  return { supported: true, permission, subscribed };
}

/** Base64 URL-safe → Uint8Array, per VAPID applicationServerKey contract. */
function urlBase64ToUint8(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function subscribe() {
  // Verbose logging — when the permission popup mysteriously doesn't show
  // (browser-wide blocked, quieter UI, profile policy, etc.), the only way
  // for the user to figure out where it stopped is the console.
  console.log('[webpush] subscribe() starting…');
  if (!isPushSupported()) throw new Error('Browser tidak support Web Push');

  // 1) Pull the public VAPID key from the server. Backend may return
  //    enabled:false if admin disabled push globally.
  const { enabled, publicKey } = await api.get('/api/notifications/push/vapid-key');
  console.log('[webpush] vapid-key:', { enabled, hasKey: !!publicKey });
  if (!enabled || !publicKey) throw new Error('Web push dimatikan oleh admin');

  // 2) Make sure SW is registered + active.
  const reg = await registerServiceWorker();
  if (!reg) throw new Error('Service worker gagal didaftarkan');
  await navigator.serviceWorker.ready;
  console.log('[webpush] service worker ready');

  // 3) Ask the browser for notification permission. This MUST be triggered
  //    by a user gesture (button click) — callers should ensure that.
  let permission = Notification.permission;
  console.log('[webpush] permission before prompt:', permission);
  if (permission === 'default') {
    permission = await Notification.requestPermission();
    console.log('[webpush] permission after prompt:', permission);
  }
  if (permission !== 'granted') {
    // Silent-default after prompt = browser suppressed the dialog (e.g.
    // Chrome quieter messaging, Firefox Private, browser-wide block, or
    // a corporate policy). Tell the user explicitly.
    if (permission === 'default') {
      throw new Error('Popup permission tidak muncul. Cek setting browser: site tidak diizinkan minta notifikasi, atau notifikasi dimatikan global.');
    }
    throw new Error(permission === 'denied'
      ? 'Permission ditolak. Aktifkan notifikasi untuk nodekpt.com di pengaturan browser kalau berubah pikiran.'
      : 'Permission tidak diberikan');
  }

  // 4) Subscribe to the push manager. An existing subscription is only
  //    reusable if it was created under the SAME VAPID key the server holds
  //    now — after a key rotation the old subscription 401/403s forever, so
  //    detect the mismatch and re-subscribe fresh.
  const wantKey = urlBase64ToUint8(publicKey);
  let sub = await reg.pushManager.getSubscription();
  if (sub) {
    const haveKey = sub.options?.applicationServerKey
      ? new Uint8Array(sub.options.applicationServerKey)
      : null;
    const sameKey = !!haveKey
      && haveKey.length === wantKey.length
      && haveKey.every((b, i) => b === wantKey[i]);
    if (!sameKey) {
      await sub.unsubscribe().catch(() => {});
      sub = null;
    }
  }
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: wantKey,
    });
  }

  // 5) Send the subscription to the backend.
  await api.post('/api/notifications/push/subscribe', { subscription: sub.toJSON() });
  return sub;
}

export async function unsubscribe() {
  if (!isPushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration('/');
  if (!reg) return;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  // Tell the backend first (we still have the endpoint URL). If that fails,
  // we still attempt to unsubscribe locally — keep the UI consistent.
  try {
    await api.delete(`/api/notifications/push/subscribe?endpoint=${encodeURIComponent(sub.endpoint)}`);
  } catch { /* server cleanup is best-effort */ }
  await sub.unsubscribe();
}

export async function sendTest() {
  return api.post('/api/notifications/push/test', {});
}
