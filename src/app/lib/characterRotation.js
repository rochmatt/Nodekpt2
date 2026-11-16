const UNITS = { minute: 60_000, hour: 3_600_000, day: 86_400_000 };
const WIB_OFFSET = 7 * UNITS.hour;

// Absolute time slots keep refreshes and separate visitors on the same schedule.
// Day slots change at midnight WIB. No billing worker or scheduled DB writes.
export function characterAt(config, now) {
  const library = config.characters || [];
  const fallback = library.find(c => c.id === config.character)?.id || library[0]?.id || config.character || 'raka';
  const r = config.characterRotation;
  const ids = r?.characterIds?.filter(id => library.some(c => c.id === id)) || [];
  const period = UNITS[r?.unit] * r?.interval;
  if (!r?.enabled || ids.length < 2 || !Number.isFinite(now) || !Number.isFinite(period) || period <= 0) return fallback;
  const slot = Math.floor((now + WIB_OFFSET) / period);
  return ids[((slot % ids.length) + ids.length) % ids.length];
}

export function nextCharacterDelay(rotation, now) {
  const period = UNITS[rotation?.unit] * rotation?.interval;
  if (!Number.isFinite(period) || period <= 0) return 60_000;
  // Wake at the exact next boundary; cap long waits and recover on tab resume.
  return Math.max(25, Math.min(60_000, period - ((now + WIB_OFFSET) % period + period) % period));
}
