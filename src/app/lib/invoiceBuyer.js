export const isRenewal = inv => inv?.source === 'RENEWAL';
export const serviceEnded = inv => inv?.paymentBlocked === 'service-ended' || (isRenewal(inv) && inv?.service?.state === 'terminated');
export const payable = inv => ['UNPAID','OVERDUE'].includes(inv?.status) && !inv.paymentBlocked && !serviceEnded(inv);
export const renewalLinkOnly = inv => isRenewal(inv) && !inv.subscriptionId;
export const renewalHref = inv => ({ subscription:'/buyer/subscriptions', baremetal:'/buyer/bare-metal', vps:'/buyer/vps' }[inv?.renewalTarget] || '/buyer/subscriptions');
export const serviceText = inv => inv?.service ? [inv.service.orderNumber,inv.service.ip,inv.service.hostname].filter(Boolean).join(' · ') : '';
export const groupOf = inv => inv.status === 'PAID' ? 'paid' : inv.status === 'CANCELLED' ? 'cancelled' : inv.dueAt && new Date(inv.dueAt) < new Date() ? 'overdue' : 'unpaid';
export const paidToWallet = inv => Number(inv?.walletCredit) > 0;
export const qrOutcome = data => {
  const inv = data?.invoice;
  if (paidToWallet(inv)) return { kind:'credited', reason:inv.status === 'PAID' ? 'duplicate' : serviceEnded(inv) ? 'ended' : 'cancelled', amount:Number(inv.walletCredit) };
  if (inv?.status !== 'CANCELLED') return null;
  return { kind:'voided', refundable:!isRenewal(inv) || !!inv.subscriptionId };
};
export const qrPaid = data => data?.invoice?.status === 'PAID' && !paidToWallet(data.invoice);
