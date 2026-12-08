// Server readiness card helpers (2026-12-03, spec docs/superpowers/specs/2026-12-03-vps-readiness-design.md).
// Tests: tests/readiness.test.mjs.

export const POLL_MS = 10_000;
const BOOT_GRACE_SEC = 300; // agent not answering in the first 5 minutes = still booting
const POLL_LIMIT_MS = 180_000;

/** ready | starting | noAgent | stopped | unknown, or null when the card should not show. */
export function overallState(r) {
  if (!r?.supported) return null;
  if (r.power === 'STOPPED') return 'stopped';
  if (r.power !== 'RUNNING') return 'unknown';
  if (r.agent === 'ok') return 'ready';
  if (r.agent === 'notConfigured') return 'noAgent';
  if (Number(r.uptimeSec) < BOOT_GRACE_SEC) return 'starting';
  return r.agent === 'notRunning' ? 'noAgent' : 'unknown';
}

export const shouldPoll = (r, firstCheckedAt, now) => overallState(r) === 'starting' && now - firstCheckedAt < POLL_LIMIT_MS;

/** Largest whole unit: "2 days", "5 jam", "3 minutes" (at least 1 minute). */
export function fmtUptime(sec, locale) {
  if (sec == null || !Number.isFinite(Number(sec))) return null;
  const s = Number(sec);
  const [value, unit] = s >= 86400 ? [Math.floor(s / 86400), 'day'] : s >= 3600 ? [Math.floor(s / 3600), 'hour'] : [Math.max(1, Math.floor(s / 60)), 'minute'];
  return new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-US', { style: 'unit', unit, unitDisplay: 'long' }).format(value);
}
