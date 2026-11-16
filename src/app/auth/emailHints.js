/**
 * Email input help for the password-reset flow.
 *
 * Why this exists: the single most common reason a reset mail "never arrives" is a typo in the address.
 * The page cannot say "that account does not exist" — that would leak who has an account — so the only
 * honest help it can offer is catching the mistake BEFORE sending, while the user still remembers what
 * they meant to type.
 *
 * Everything here is client-side and account-blind. It never asks the server whether an address exists.
 * Returns i18n KEYS, never literal copy, so the page stays translatable (messages/{en,id}.json).
 */

/** Domains worth correcting toward — high volume, and their typos are unambiguous. */
const COMMON_DOMAINS = [
  'gmail.com', 'yahoo.com', 'yahoo.co.id', 'hotmail.com', 'outlook.com', 'live.com',
  'icloud.com', 'proton.me', 'protonmail.com', 'aol.com', 'mail.com', 'zoho.com',
];

/** Typos frequent enough to correct outright rather than guess at. */
const EXACT_TYPOS = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com', 'gmail.cm': 'gmail.com', 'gmaill.com': 'gmail.com',
  'gnail.com': 'gmail.com', 'gmail.comm': 'gmail.com', 'gamil.com': 'gmail.com',
  'yahooo.com': 'yahoo.com', 'yaho.com': 'yahoo.com', 'yahoo.con': 'yahoo.com',
  'hotmial.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmail.co': 'hotmail.com',
  'outlok.com': 'outlook.com', 'outllook.com': 'outlook.com', 'outlook.con': 'outlook.com',
  'iclod.com': 'icloud.com', 'icloud.co': 'icloud.com',
};

/** Levenshtein, capped — we only care about distances of 1–2. */
function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

/**
 * Inspect an address as it is typed.
 * Returns { state, key, vars, suggestion } where state is 'empty' | 'typing' | 'invalid' | 'ok'.
 * `typing` means "not finished yet" — render it as neutral guidance, never as an error, or the field
 * starts shouting at the user on the first keystroke.
 */
export function inspectEmail(raw) {
  const value = String(raw || '').trim();
  if (!value) return { state: 'empty' };

  if (/\s/.test(value)) return { state: 'invalid', key: 'fpHintSpace' };

  const at = value.indexOf('@');
  if (at < 0) return { state: 'typing', key: 'fpHintNeedAt' };
  if (value.indexOf('@', at + 1) >= 0) return { state: 'invalid', key: 'fpHintDoubleAt' };

  const local = value.slice(0, at);
  const domain = value.slice(at + 1).toLowerCase();
  if (!local) return { state: 'invalid', key: 'fpHintNoLocal' };
  if (!domain) return { state: 'typing', key: 'fpHintNeedDomain' };
  if (!domain.includes('.')) return { state: 'typing', key: 'fpHintDomainIncomplete' };
  if (domain.startsWith('.') || domain.endsWith('.')) return { state: 'invalid', key: 'fpHintDotPlacement' };
  if (domain.includes('..')) return { state: 'invalid', key: 'fpHintDoubleDot' };

  const tld = domain.slice(domain.lastIndexOf('.') + 1);
  if (tld.length < 2) return { state: 'typing', key: 'fpHintTldIncomplete' };
  if (!/^[a-z]{2,}$/i.test(tld)) return { state: 'invalid', key: 'fpHintTldUnknown', vars: { tld } };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return { state: 'invalid', key: 'fpHintFormat' };

  // Typo suggestions — only once the address is otherwise valid, so we never nag mid-typing.
  const exact = EXACT_TYPOS[domain];
  if (exact) return { state: 'ok', suggestion: `${local}@${exact}` };

  if (!COMMON_DOMAINS.includes(domain)) {
    let best = null; let bestD = 99;
    for (const d of COMMON_DOMAINS) {
      const dist = editDistance(domain, d);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    // Distance 1 only. At 2 the guesses are wrong more often than right, and a wrong suggestion on a
    // legitimate company domain is worse than no suggestion at all.
    if (best && bestD === 1) return { state: 'ok', suggestion: `${local}@${best}` };
  }

  return { state: 'ok' };
}

/** Normalise before sending: users paste addresses with stray case and whitespace constantly. */
export function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}
