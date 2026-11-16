/**
 * NodeKPT Service Worker — handles Web Push notifications.
 *
 * Two events matter here:
 *   - 'push'              : server pushed a payload, show a notification.
 *   - 'notificationclick' : user clicked the notification, open the deep link.
 *
 * Plus a couple of housekeeping events (install/activate) that just claim
 * control so newly-deployed code takes effect on next page load without the
 * user having to reload twice.
 *
 * The push payload is JSON of shape:
 *   { title, body, icon, badge, link, tag, data? }
 */

self.addEventListener('install', (event) => {
  // Activate this SW immediately instead of waiting for tabs to close.
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch { payload = { title: 'NodeKPT', body: event.data?.text() || '' }; }

  const title = payload.title || 'NodeKPT';
  const options = {
    body:    payload.body || '',
    icon:    payload.icon || '/favicon.ico',
    badge:   payload.badge || '/favicon.ico',
    tag:     payload.tag || undefined,
    // Coalesce: if multiple pushes share a tag, only the latest is shown.
    renotify: !!payload.tag,
    data: {
      link: payload.link || '/',
      ...payload.data,
    },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = event.notification.data?.link || '/';
  const targetUrl = new URL(link, self.location.origin).href;

  // If there's already a tab on our origin, focus it and navigate. Otherwise
  // open a new one.
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of all) {
      try {
        const sameOrigin = new URL(client.url).origin === self.location.origin;
        if (sameOrigin) {
          await client.focus();
          // navigate() is widely supported on modern browsers; postMessage
          // is the fallback the page can listen to and route itself.
          if (client.navigate) {
            try { await client.navigate(targetUrl); } catch { /* ignore */ }
          } else {
            client.postMessage({ type: 'NAVIGATE', url: targetUrl });
          }
          return;
        }
      } catch { /* skip stale clients */ }
    }
    await self.clients.openWindow(targetUrl);
  })());
});
