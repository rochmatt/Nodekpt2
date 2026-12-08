// Dashboard shell nudges share ONE slot (owner 2026-12-03): only the most important banner
// that wants to show is rendered. Tests: tests/banner-queue.test.mjs.
export const BANNER_ORDER = ['verify', 'twofa', 'profile', 'push'];

export function firstBanner(wants) {
  return BANNER_ORDER.find((id) => wants[id]) || null;
}

// Closing the browser-notification nudge hides it on this device for 30 days.
export const SNOOZE_MS = 30 * 864e5;

/** `at` = the stored timestamp string; a missing, garbage or future value never snoozes. */
export function isSnoozed(at, now = Date.now()) {
  const t = Number(at);
  if (!at || !Number.isFinite(t)) return false;
  const age = now - t;
  return age >= 0 && age < SNOOZE_MS;
}
