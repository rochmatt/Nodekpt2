'use client';

import { useTranslations } from 'next-intl';

// Human labels for backend status enums (orders, VPS, nodes, payouts, invoices, webhook
// deliveries…): one translated set (messages: statusLabel.*) instead of printing ACTIVE /
// SELLER_REVIEW raw. An enum value without a key falls back to sentence case, never a key path.
export function humanizeStatus(status) {
  const s = String(status || '').toLowerCase().replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function useStatusLabel() {
  const t = useTranslations('statusLabel');
  return (status) => (status && t.has(status) ? t(status) : humanizeStatus(status));
}
