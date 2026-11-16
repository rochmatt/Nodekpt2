/**
 * Free-text location → ISO-3166 alpha-2, so the UI can render a country flag.
 *
 * ONE resolver for the whole marketplace. This used to be three hand-maintained
 * tables that had silently diverged (detail page had Korea/Taiwan/Brazil but not
 * Norway/Finland; the grid had Finland/Poland but not Korea/Switzerland/Sweden;
 * the filter sidebar was a third copy fed RAW strings) — so the same location
 * could show a flag on one screen and a fallback icon on another.
 *
 * The country NAME table is derived from geo.COUNTRIES (the full ISO list), so
 * every country resolves without anyone maintaining a list. ALIASES only carries
 * what ISO can't give us: Indonesian country names, the non-ISO "UK", and the
 * city names sellers actually label their regions with.
 *
 * Returns null for values that aren't places at all ("Residential", "Cloud VPS",
 * "Bare Metal") so callers keep their neutral icon.
 */
import { COUNTRIES, countryName } from './geo';

const BY_NAME = new Map(COUNTRIES.map((c) => [c.name.toLowerCase(), c.code.toLowerCase()]));
/** Valid alpha-2 codes, so a trailing "…, US" / "…, ID" segment passes through. */
const BY_CODE = new Set(COUNTRIES.map((c) => c.code.toLowerCase()));

/** Union of every alias the three legacy tables carried, plus the gaps they had. */
const ALIASES = {
  // Indonesian country names
  jerman: 'de', belanda: 'nl', jepang: 'jp', singapura: 'sg', prancis: 'fr', perancis: 'fr',
  'amerika serikat': 'us', inggris: 'gb', 'korea selatan': 'kr', swiss: 'ch', norwegia: 'no',
  jepun: 'jp', 'uni emirat arab': 'ae', tiongkok: 'cn', spanyol: 'es', italia: 'it',
  // Non-ISO / colloquial codes and names
  uk: 'gb', england: 'gb', britain: 'gb', 'great britain': 'gb',
  usa: 'us', america: 'us', 'united states of america': 'us',
  uae: 'ae', emirates: 'ae', holland: 'nl', deutschland: 'de', nippon: 'jp', korea: 'kr',
  hongkong: 'hk', 'south corea': 'kr',
  // Cities / datacentre sites our catalogue actually uses
  jakarta: 'id', bandung: 'id', surabaya: 'id', bali: 'id', medan: 'id', semarang: 'id',
  yogyakarta: 'id', denpasar: 'id', batam: 'id',
  oslo: 'no', vienna: 'at', wien: 'at', zurich: 'ch', geneva: 'ch', stockholm: 'se',
  helsinki: 'fi', warsaw: 'pl', moscow: 'ru', copenhagen: 'dk', dublin: 'ie', lisbon: 'pt',
  frankfurt: 'de', falkenstein: 'de', nuremberg: 'de', nurnberg: 'de', berlin: 'de', munich: 'de',
  amsterdam: 'nl', rotterdam: 'nl', eygelshoven: 'nl',
  london: 'gb', paris: 'fr', gravelines: 'fr', strasbourg: 'fr', roubaix: 'fr',
  tokyo: 'jp', osaka: 'jp', seoul: 'kr', taipei: 'tw',
  beijing: 'cn', shanghai: 'cn', shenzhen: 'cn',
  'kuala lumpur': 'my', penang: 'my', bangkok: 'th',
  hanoi: 'vn', 'ho chi minh': 'vn', saigon: 'vn', manila: 'ph', cebu: 'ph',
  sydney: 'au', melbourne: 'au', mumbai: 'in', delhi: 'in', bangalore: 'in', chennai: 'in',
  dubai: 'ae', 'abu dhabi': 'ae',
  'new york': 'us', 'los angeles': 'us', chicago: 'us', ashburn: 'us', hillsboro: 'us',
  dallas: 'us', seattle: 'us', miami: 'us', atlanta: 'us', phoenix: 'us',
  california: 'us', texas: 'us', virginia: 'us', oregon: 'us',
  toronto: 'ca', montreal: 'ca', beauharnois: 'ca',
  'sao paulo': 'br', rio: 'br', 'rio de janeiro': 'br',
  rome: 'it', milan: 'it', madrid: 'es', barcelona: 'es',
};

function norm(s) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Exact-key resolve: alias → ISO name → bare alpha-2 code. */
function lookup(key) {
  const k = norm(key);
  if (!k) return null;
  return ALIASES[k] || BY_NAME.get(k) || (BY_CODE.has(k) ? k : null);
}

/* Embedded-name scan keys, longest-first so "south korea" wins over "korea"
   and "romania" over "oman". Only >=4 chars, so a 2-letter code can never
   false-match inside a word (the classic "us" inside "r-us-sia"). */
const SCAN_KEYS = [...new Set([...Object.keys(ALIASES), ...BY_NAME.keys()])]
  .filter((k) => k.length >= 4)
  .sort((a, b) => b.length - a.length);

/**
 * Resolve a free-text location to an alpha-2 code, or null when it isn't a place.
 * Handles all four formats in the catalogue:
 *   "Indonesia" / "Hong Kong"      → whole-string
 *   "Oslo, Norway"                 → last comma segment is a country NAME
 *   "London, UK" / "Jakarta, ID"   → last comma segment is a CODE
 *   "US Los Angeles"               → code leads, no comma
 */
export function countryCodeFromLocation(loc) {
  const raw = norm(loc);
  if (!raw) return null;

  // 1. Whole string — "Indonesia", "Hong Kong", "United States".
  let cc = lookup(raw);
  if (cc) return cc;

  // 2. Comma segments, LAST first: the country almost always trails.
  const segs = raw.split(',').map(norm).filter(Boolean);
  if (segs.length > 1) {
    for (let i = segs.length - 1; i >= 0; i -= 1) {
      cc = lookup(segs[i]);
      if (cc) return cc;
    }
  }

  // 3. Leading token — "US Los Angeles" puts the code first.
  const words = raw.split(' ').filter(Boolean);
  if (words.length > 1) {
    cc = lookup(words[0]);
    if (cc) return cc;
  }

  // 4. Last resort: an embedded place name anywhere in the string.
  for (const key of SCAN_KEYS) {
    if (raw.includes(key)) return ALIASES[key] || BY_NAME.get(key) || null;
  }
  return null;
}

/** Keep only the country part of a free-text location — the LAST comma segment.
 *  "Hillsboro, OR, United States" → "United States"; "Germany" → "Germany". */
export function countryOnly(loc) {
  const parts = String(loc || '').split(',').map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : String(loc || '');
}

/**
 * Free-text location → canonical COUNTRY NAME, for grouping/filtering by country.
 *
 * Goes through countryCodeFromLocation so every catalogue format collapses to the
 * same label: "Jakarta, Indonesia", "Indonesia" and "Bandung, Indonesia" all
 * become "Indonesia", and "US Los Angeles" merges with "United States" instead of
 * sitting next to it as a separate tab.
 *
 * Falls back to countryOnly() when the value is not a place at all (proxy lines
 * label themselves "Residential"), so those products keep a usable label rather
 * than vanishing from a country filter.
 */
export function countryNameFromLocation(loc) {
  const cc = countryCodeFromLocation(loc);
  return cc ? countryName(cc.toUpperCase()) : countryOnly(loc);
}

/**
 * Country name in the UI language from an alpha-2 code ("de" → "Jerman" / "Germany").
 * Returns null when the code is unknown so callers keep their raw label.
 */
export function regionName(code, locale) {
  if (!code) return null;
  try { return new Intl.DisplayNames([locale], { type: 'region' }).of(String(code).toUpperCase()) || null; } catch { return null; }
}

export default countryCodeFromLocation;
