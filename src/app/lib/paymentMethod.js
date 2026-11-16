/**
 * Human label for how an invoice / order was paid. i18n twin of
 * backend/src/services/paymentMethodLabel.js (used by the PDFs) — keep them in step.
 *
 *   gateway       wallet | wallet-recurring | wallet-hourly | ipaymu | cryptomus | paypal | manual | voucher
 *   channel       what the gateway reported: 'QRIS', 'bca', 'Mandiri', 'shopeepay', 'crypto-USDT (bsc)', …
 *   walletApplied wallet part of a mixed wallet + gateway payment
 *
 * `t` is the `invoiceDoc` translator. Returns null when nothing is known.
 */
const GATEWAY = { ipaymu: 'iPaymu', cryptomus: 'Cryptomus', paypal: 'PayPal' };
const VA_BANK = {
  bca: 'BCA', bri: 'BRI', bni: 'BNI', mandiri: 'Mandiri', permata: 'Permata', cimb: 'CIMB Niaga',
  bsi: 'BSI', danamon: 'Danamon', muamalat: 'Muamalat', bag: 'Artha Graha',
};
const EWALLET = { shopeepay: 'ShopeePay', ovo: 'OVO', dana: 'DANA', gopay: 'GoPay', linkaja: 'LinkAja' };

export function channelLabel(channel) {
  const c = String(channel || '').trim();
  if (!c) return null;
  const low = c.toLowerCase();
  if (low === 'qris') return 'QRIS';
  // 'crypto-USDT (bsc)' → 'USDT (BSC)'
  if (low.startsWith('crypto-')) return c.slice(7).replace(/\(([^)]+)\)/, (_, net) => `(${net.toUpperCase()})`);
  if (VA_BANK[low]) return `VA ${VA_BANK[low]}`;
  if (EWALLET[low]) return EWALLET[low];
  if (low.includes('sandbox')) return 'Sandbox';
  return c;
}

export function paymentMethodLabel({ gateway, channel, walletApplied } = {}, t) {
  const g = String(gateway || '').trim().toLowerCase();
  if (!g) return null;
  if (g === 'wallet') return t('methodWallet');
  if (g === 'wallet-recurring') return t('pmWalletAuto');
  if (g === 'wallet-hourly') return t('pmWalletHourly');
  if (g === 'manual') return t('pmManual');
  if (g === 'voucher') return t('pmVoucher'); // free order: a voucher covered the whole price
  const ch = channelLabel(channel);
  const name = GATEWAY[g] || gateway;
  const base = ch ? `${ch} · ${name}` : name;
  return Number(walletApplied) > 0 ? `${base} ${t('pmPlusWallet')}` : base;
}
