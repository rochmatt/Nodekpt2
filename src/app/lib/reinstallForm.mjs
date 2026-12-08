// Reinstall form logic. Mirrors backend services/reinstallInput.js + vpsPassword.js; the server stays the authority.
const LABEL_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;
// Same line rule as the server's KEY_LINE_RE (plain ASCII, space/tab separators, no DSA); the server also parses the key data.
const KEY_LINE_RE = /^(ssh-(ed25519|rsa)|ecdsa-sha2-nistp(256|384|521)|sk-(ssh-ed25519|ecdsa-sha2-nistp256)@openssh\.com)[ \t]+[A-Za-z0-9+/]+={0,3}([ \t]+.*)?$/;
// Same alphabet as backend vpsPassword.generatePassword (no ambiguous glyphs).
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ', LOWER = 'abcdefghijkmnopqrstuvwxyz', DIGIT = '23456789';
export const PASSWORD_ALPHABET = UPPER + LOWER + DIGIT;

// Same rule as backend hypervisor/proxmox isWindowsOsTemplate, plus the catalog family.
export const isWindowsOs = (o) => o?.family === 'windows' || /windows|win[\d_-]|server[-_ ]?20\d\d/i.test(String(o?.slug || ''));

// Leading words before the first word with a digit ("Windows Server 2019" -> ["Windows", "Server"]).
const stem = (name) => { const w = String(name || '').split(/\s+/).filter(Boolean); const i = w.findIndex((x) => /\d/.test(x)); return i < 0 ? w : w.slice(0, i); };

/** Families in server order; label = the leading words every name in the family shares. */
export function groupOsOptions(options) {
  const groups = new Map();
  for (const o of options || []) {
    const key = o.family || o.slug;
    if (!groups.has(key)) groups.set(key, { family: key, options: [] });
    groups.get(key).options.push(o);
  }
  return [...groups.values()].map((g) => {
    const stems = g.options.map((o) => stem(o.name));
    const shared = [];
    for (let i = 0; stems.every((s) => s[i] && s[i] === stems[0][i]); i++) shared.push(stems[0][i]);
    return { ...g, label: shared.join(' ') || g.family, isWindows: g.options.some(isWindowsOs) };
  });
}

export const pickVersion = (group) => group.options.find((o) => o.isCurrent) || group.options.find((o) => o.isDefault) || group.options[0];

export const normalizeHostname = (raw) => String(raw ?? '').trim().toLowerCase();

/** null when valid, else an i18n key under `reinstall`. */
export function hostnameError(raw) {
  const name = normalizeHostname(raw);
  if (!name) return 'hostnameRequired';
  if (name.endsWith('.')) return 'hostnameTrailingDot';
  const labels = name.split('.');
  if (name.length > 63 || labels.some((l) => l.length > 63)) return 'hostnameTooLong';
  return labels.every((l) => LABEL_RE.test(l)) ? null : 'hostnameInvalid';
}

export function parseSshKeys(raw) {
  const keys = String(raw ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (keys.length > 10) return { keys, error: 'sshTooMany' };
  const bad = keys.findIndex((k) => k.length > 8192 || !/^[\x20-\x7e\t]+$/.test(k) || !KEY_LINE_RE.test(k));
  return { keys, error: bad < 0 ? null : { key: 'sshInvalidLine', line: bad + 1 } };
}

/** null when acceptable (empty = the server generates one), else an i18n key under `reinstall`. */
export function passwordError(pw, { windows = false, username = '' } = {}) {
  if (!pw) return null;
  if (pw.length < 8 || pw.length > 72) return 'pwLength';
  if (!/^[\x21-\x7e]+$/.test(pw)) return 'pwChars';
  if (pw.startsWith('/')) return 'pwSlash';
  if (!windows) return null;
  if ([/[A-Z]/, /[a-z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((re) => re.test(pw)).length < 3) return 'pwWindowsClasses';
  if (username && username.length > 2 && pw.toLowerCase().includes(username.toLowerCase())) return 'pwWindowsUser';
  return null;
}

export function generatePassword(getRandomValues = (a) => globalThis.crypto.getRandomValues(a)) {
  for (;;) {
    const pw = [...getRandomValues(new Uint32Array(16))].map((n) => PASSWORD_ALPHABET[n % PASSWORD_ALPHABET.length]).join('');
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw)) return pw;
  }
}

/** The exact POST body: only what this caller may send and what actually changes. */
export function buildReinstallBody({ option, password, hostname, currentHostname, sshKeys, accessFields, nodeType }) {
  const body = { osSlug: option.slug };
  if (password && nodeType !== 'VIRTFUSION') body.password = password;
  const access = accessFields && nodeType === 'PROXMOX';
  const name = normalizeHostname(hostname);
  if (access && name && name !== normalizeHostname(currentHostname)) body.hostname = name;
  const keys = parseSshKeys(sshKeys).keys;
  if (access && !isWindowsOs(option) && keys.length) body.sshKeys = keys.join('\n');
  return body;
}
