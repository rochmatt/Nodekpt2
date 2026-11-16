/**
 * Instant client-side copy of backend/src/services/ipv4Plan.js (VirtFusion IPv4 page): same
 * rules, same error codes, so the seller sees a problem before submitting. The backend check
 * is the authority — keep the two in sync when a rule changes.
 */
const IPV4_RE = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
export const MAX_PER_CALL = 65536;
/** At or below this many free IPv4 (and above 0) the seller pages warn "running low". */
export const LOW_IPV4 = 5;

export const isIPv4 = (s) => typeof s === 'string' && IPV4_RE.test(s.trim());
const toInt = (ip) => ip.trim().split('.').reduce((n, o) => ((n * 256) + Number(o)), 0) >>> 0;
const fromInt = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');

export function prefixOfMask(mask) {
  if (!isIPv4(mask)) return null;
  const m = toInt(mask);
  for (let p = 0; p <= 32; p++) {
    const v = p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0;
    if (v === m) return p;
  }
  return null;
}
const maskOf = (prefix) => (prefix === 0 ? 0 : (0xFFFFFFFF << (32 - prefix)) >>> 0);
const networkOf = (ipInt, prefix) => (ipInt & maskOf(prefix)) >>> 0;
const broadcastOf = (ipInt, prefix) => (networkOf(ipInt, prefix) | (~maskOf(prefix) >>> 0)) >>> 0;

/** @returns {{ ok: boolean, errors: Array<{field: string, code: string}>, count?: number, network?: string, prefix?: number }} */
export function validateIpv4Plan({ name, gateway, netmask, start, end, primaryResolver, secondaryResolver } = {}, { rangeOnly = false } = {}) {
  const errors = [];
  const err = (field, code) => errors.push({ field, code });
  const tr = (v) => (typeof v === 'string' ? v.trim() : '');
  gateway = tr(gateway); netmask = tr(netmask); start = tr(start); end = tr(end);
  if (!rangeOnly) {
    const n = tr(name);
    if (n.length < 3 || n.length > 100) err('name', 'NAME_INVALID');
    for (const [field, v] of [['primaryResolver', primaryResolver], ['secondaryResolver', secondaryResolver]]) {
      if (tr(v) !== '' && !isIPv4(tr(v))) err(field, 'RESOLVER_INVALID');
    }
  }
  const prefix = prefixOfMask(netmask);
  if (prefix == null || prefix < 8 || prefix > 30) err('netmask', 'NETMASK_INVALID');
  if (!isIPv4(gateway)) err('gateway', 'GATEWAY_INVALID');
  if (!isIPv4(start)) err('start', 'START_INVALID');
  if (!isIPv4(end)) err('end', 'END_INVALID');
  if (errors.length) return { ok: false, errors };
  const g = toInt(gateway); const s = toInt(start); const e = toInt(end);
  const net = networkOf(g, prefix); const bc = broadcastOf(g, prefix);
  if (s > e) err('end', 'RANGE_REVERSED');
  if (networkOf(s, prefix) !== net || networkOf(e, prefix) !== net) err('start', 'RANGE_OUTSIDE_SUBNET');
  else if (s === net || e === bc || s === bc || e === net) err('start', 'RANGE_HAS_NETWORK_OR_BROADCAST');
  if (g === net || g === bc) err('gateway', 'GATEWAY_NOT_HOST');
  if (s <= e && g >= s && g <= e) err('gateway', 'GATEWAY_IN_RANGE');
  const count = s <= e ? (e - s + 1) : 0;
  if (count > MAX_PER_CALL) err('end', 'RANGE_TOO_LARGE');
  return errors.length ? { ok: false, errors } : { ok: true, errors: [], count, prefix, network: fromInt(net) };
}
