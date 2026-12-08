'use client';

/**
 * Shopping cart page.
 *
 * Reads the client-side cart (localStorage via CartProvider), lets the buyer
 * review/adjust items, and checks out by creating a real order per item via
 * the existing buyer order endpoint. Each cart line becomes its own order
 * (orders can span multiple sellers), and the buyer completes payment on the
 * Orders page afterwards.
 *
 * Lives outside the dashboard auth layout, so it does a soft auth check and
 * sends guests to login (returning to /cart) before checkout.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ShoppingCart, Trash2, Minus, Plus, ArrowLeft, Server, Layers, AlertTriangle } from 'lucide-react';
import { useCart, cartKey, normalizeCartItem } from '../lib/cart';
import { CYCLE_BY_ID, labelForCycle } from '../lib/billingCycle';
import { api } from '../lib/api';
import RecentlyViewedRail from '../components/RecentlyViewedRail';
import { ListSkeleton } from '../components/Skeleton';
import QrPayModal from '../components/QrPayModal';
import { trackInitiateCheckout } from '../lib/adEvents';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);
const formatPrice = (p) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p || 0);

export default function CartPage() {
  const t = useTranslations('marketplace');
  const tp = useTranslations('promo');
  const tc = useTranslations('common');
  const { items, ready, removeItem, updateQty, updatePrice, clear, count, subtotal } = useCart();
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState('');
  const [gateways, setGateways] = useState([]);
  const [gateway, setGateway] = useState('');
  const [qr, setQr] = useState(null); // in-app QRIS modal for cart checkout

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/auth/me`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        setUser(d?.user || null);
        // Stash the CSRF token so api.post() can authenticate the checkout.
        if (d?.csrfToken) { try { sessionStorage.setItem('_csrf', d.csrfToken); } catch { /* ignore */ } }
        // Load configured payment gateways for the combined-checkout selector.
        if (d?.user) {
          fetch(`${API_BASE}/api/buyer/payment/gateways`, { credentials: 'include' })
            .then((r) => (r.ok ? r.json() : null))
            .then((g) => {
              if (active && Array.isArray(g?.gateways)) {
                setGateways(g.gateways);
                setGateway(g.gateways[0]?.id || '');
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {})
      .finally(() => { if (active) setAuthChecked(true); });
    return () => { active = false; };
  }, []);

  async function checkout() {
    if (!authChecked || items.length === 0) return;
    if (!user) {
      window.location.href = `/auth/login?next=${encodeURIComponent('/cart')}`;
      return;
    }
    trackInitiateCheckout({
      ids: items.map((it) => it.variantId || it.packageId),
      value: items.reduce((sum, it) => sum + (Number(it.unitPrice) || 0) * Math.max(1, it.qty || 1), 0),
      numItems: items.reduce((n, it) => n + Math.max(1, it.qty || 1), 0),
    });
    setCheckingOut(true);
    setError('');

    // 1. Create one PENDING_PAYMENT order per item (× qty). No wallet here —
    //    combined payment collects the full total via one gateway invoice.
    //    Track which CART ITEMS failed so we can keep them (and only them) in
    //    the cart instead of wiping everything.
    const createdIds = [];
    const failedItems = [];   // cart items that couldn't be ordered
    const failedMsgs = [];
    let staleVariant = false;  // a plan was edited by the seller → cart id orphaned
    for (const it of items) {
      const times = Math.max(1, it.qty || 1);
      let itemFailed = false;
      let createdForItem = 0;
      for (let n = 0; n < times; n++) {
        try {
          const r = await api.post('/api/buyer/orders', {
            packageId: it.packageId,
            variantId: it.variantId || undefined,
            billingCycle: it.billingCycle || 'MONTHLY',
            billingMode: it.billingMode || undefined,
            ipKind: it.ipKind || undefined,
            hostname: it.hostname || undefined,
            osTemplate: it.osTemplate || undefined,
            subLocation: it.subLocation || undefined,
            trafficKey: it.trafficKey || undefined,
            ipKey: it.ipKey || undefined,
            autoRenew: normalizeCartItem(it).autoRenew,
            additionalIpv4: Number(it.additionalIpv4) > 0 ? Number(it.additionalIpv4) : undefined,
            // The unit price shown in the cart; the server refuses a different one (PRICE_CHANGED).
            expectedAmount: it.billingMode !== 'HOURLY' && Number(it.unitPrice) > 0 ? Number(it.unitPrice) : undefined,
          });
          if (r.order?.id) { createdIds.push(r.order.id); createdForItem += 1; }
        } catch (e) {
          itemFailed = true;
          if (e.code === 'PRICE_CHANGED' && e.data?.amount != null) {
            // Keep the item with the current price so a retry checks out at what the buyer now sees.
            updatePrice(cartKey(it), e.data.amount);
            failedMsgs.push(`${it.name}: ${tp('err_PRICE_CHANGED', { amount: formatPrice(e.data.amount) })}`);
            break;
          }
          if (['PROMO_SOLD_OUT', 'PROMO_ENDED_DURING_CHECKOUT', 'PROMO_BUYER_LIMIT'].includes(e.code)) {
            failedMsgs.push(`${it.name}: ${tp(`err_${e.code}`)}`);
            break;
          }
          // "Plan tidak valid…" = the seller edited the package and the plan
          // this cart item points to no longer exists. Re-adding fixes it.
          if (/plan tidak valid|tidak tersedia|not found|OS/i.test(e.message || '')) staleVariant = true;
          failedMsgs.push(`${it.name}: ${e.message || t('cartFailedShort')}`);
        }
      }
      if (itemFailed) {
        failedItems.push(it);
        // Units already ordered must not be ordered again on retry.
        if (createdForItem > 0) updateQty(cartKey(it), times - createdForItem);
      }
    }

    // If anything failed, DON'T wipe the cart or bounce the buyer to an empty
    // Orders page. Keep the failed items so they can fix/retry; drop only the
    // ones that succeeded (those are now PENDING orders).
    if (failedItems.length > 0) {
      const succeededItems = items.filter((it) => !failedItems.includes(it));
      for (const it of succeededItems) removeItem(cartKey(it));
      // Stale plans can't be retried as-is — remove them so a fresh re-add picks
      // up the seller's new plan id.
      if (staleVariant) {
        for (const it of failedItems) removeItem(cartKey(it));
        setError(t('cartStaleVariant'));
      } else {
        setError(t('cartItemsFailed', { failed: failedMsgs.join('; ') }));
      }
      setCheckingOut(false);
      return;
    }
    if (createdIds.length === 0) { setCheckingOut(false); return; }

    // 2. Combined payment — one invoice for all created orders.
    if (gateway) {
      try {
        const pay = await api.post('/api/buyer/orders/pay-group', { orderIds: createdIds, gateway });
        clear();
        if (pay.qrImage) {
          setQr({ image: pay.qrImage, amount: pay.chargeAmount ?? pay.total, groupId: pay.groupId, paymentUrl: pay.invoiceUrl });
          setCheckingOut(false);
        } else {
          window.location.href = pay.invoiceUrl || '/buyer/orders'; // gateway without in-app QR → redirect
        }
        return;
      } catch (e) {
        clear();
        setError(t('cartInvoiceFailed', { err: e.message }));
        setTimeout(() => { window.location.href = '/buyer/orders'; }, 2500);
        return;
      }
    }

    // 3. No gateway configured — fall back to per-order payment on Orders page.
    clear();
    window.location.href = '/buyer/orders';
  }

  return (
    <main style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {/* Top bar */}
      <div style={{ background: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ maxWidth: 1000, margin: '0 auto', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 12 }}>
          <Link href="/marketplace" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--accent-link)', textDecoration: 'none', fontSize: 14, fontWeight: 600 }}>
            <ArrowLeft size={16} /> {t('cartContinueShopping')}
          </Link>
          <h1 style={{ margin: 0, marginLeft: 'auto', fontSize: 20, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-primary)' }}>
            <ShoppingCart size={20} /> {t('cartTitle')} {count > 0 && <span style={{ fontSize: 14, color: 'var(--text-tertiary)', fontWeight: 600 }}>({count})</span>}
          </h1>
        </div>
      </div>

      <style>{`
        .cartGrid { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 24px; align-items: start; }
        .cartItem { display: grid; grid-template-columns: 96px minmax(0, 1fr) auto; gap: 14px; }
        .cartItemThumbnail { width: 96px; }
        .cartItemActions { display: flex; flex-direction: column; align-items: flex-end; justify-content: space-between; gap: 8px; }
        @media (max-width: 760px) { .cartGrid { grid-template-columns: 1fr; } }
        @media (max-width: 600px) {
          .cartItem { grid-template-columns: 64px minmax(0, 1fr); }
          .cartItemThumbnail { width: 64px; }
          .cartItemActions { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr auto; align-items: center; }
          .cartItemQuantity { grid-column: 1; grid-row: 1; justify-self: start; }
          .cartItemRemove { grid-column: 2; grid-row: 1; }
          .cartItemPrice { grid-column: 1 / -1; justify-self: end; }
        }
      `}</style>
      {/* Recently-viewed rail at the top of the cart — surface picks the
          buyer was sizing up alongside the items they actually added. Only
          renders when localStorage has prior views. */}
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>
        <RecentlyViewedRail title={t('cartMayConsider')} />
      </div>

      <div className="cartGrid" style={{ maxWidth: 1000, margin: '0 auto', padding: '24px 20px' }}>
        {/* Items column */}
        <div>
          {!ready ? (
            <ListSkeleton rows={3} cols={3} />
          ) : items.length === 0 ? (
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: '48px 24px', textAlign: 'center' }}>
              <ShoppingCart size={40} color="#cbd5e1" />
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginTop: 12 }}>{t('cartEmptyTitle')}</div>
              <div style={{ fontSize: 14, color: 'var(--text-tertiary)', margin: '6px 0 18px' }}>{t('cartEmptyDesc')}</div>
              <Link href="/marketplace" className="btn btn-primary">{t('cartBrowse')}</Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {items.map((it) => {
                const k = cartKey(it);
                const qty = it.qty || 1;
                return (
                  <div key={k} className="cartItem" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: 14 }}>
                    {/* Thumbnail */}
                    <div className="cartItemThumbnail" style={{ height: 60, borderRadius: 8, overflow: 'hidden', flexShrink: 0, background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {it.image
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={absUrl(it.image)} alt={it.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        : (it.productType === 'VARIANT' ? <Layers size={22} color="#6366f1" /> : <Server size={22} color="#0d9488" />)}
                    </div>

                    {/* Info */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Link href={`/marketplace/${it.slug || it.packageId}`} style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', textDecoration: 'none' }}>
                        {it.name}
                      </Link>
                      {it.sellerName && <div style={{ fontSize: 12, color: 'var(--text-muted-strong)' }}>{it.sellerName}</div>}
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                        {it.variantName && <span style={chip}>{it.variantName}</span>}
                        {(it.subLocationLabel || it.subLocation) && <span style={chip}>📍 {it.subLocationLabel || it.subLocation}</span>}
                        <span style={chip}>{CYCLE_BY_ID[it.billingCycle] ? t(`cycle${it.billingCycle}`) : labelForCycle(it.billingCycle)}</span>
                        {it.osTemplate && <span style={chip}>{t('dpOsTitle')}: {it.osTemplate}</span>}
                        {it.hostname && <span style={chip}>{t('dpServerName')}: {it.hostname}</span>}
                        {it.ipKind && <span style={chip}>{t('dpIpType')}: {it.ipKind}</span>}
                        {it.trafficKey && <span style={chip}>{t('dpMonthlyTraffic')}: {it.trafficLabel || it.trafficKey}</span>}
                        {it.ipKey && <span style={chip}>{t('dpIpConfig')}: {it.ipLabel || it.ipKey}</span>}
                        {Number(it.additionalIpv4) > 0 && <span style={chip}>+{it.additionalIpv4} IPv4</span>}
                        <span style={chip}>{t(normalizeCartItem(it).autoRenew ? 'cartAutoRenewOn' : 'cartAutoRenewOff')}</span>
                        {it.fulfillmentType === 'MANUAL' && <span style={{ ...chip, background: 'var(--tw-amber-100)', color: 'var(--tw-amber-800)' }}>{t('cartManualDelivery')}</span>}
                      </div>
                    </div>

                    {/* Qty + price + remove */}
                    <div className="cartItemActions">
                      <button type="button" className="cartItemRemove" onClick={() => removeItem(k)} title={t('cartRemoveTitle')} aria-label={`${t('cartRemoveTitle')}: ${it.name}`} style={{ width: 44, height: 44, borderRadius: 8, border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Trash2 size={16} />
                      </button>
                      <div className="cartItemQuantity" style={{ display: 'flex', alignItems: 'center', gap: 6, border: '1px solid var(--border-color)', borderRadius: 8, padding: 2 }}>
                        <button type="button" onClick={() => updateQty(k, qty - 1)} aria-label={`${tc('decreaseQty')}: ${it.name}`} disabled={qty <= 1} style={qtyBtn(qty <= 1)}><Minus size={13} /></button>
                        <span style={{ minWidth: 20, textAlign: 'center', fontSize: 13, fontWeight: 600 }}>{qty}</span>
                        <button type="button" onClick={() => updateQty(k, qty + 1)} aria-label={`${tc('increaseQty')}: ${it.name}`} style={qtyBtn(false)}><Plus size={13} /></button>
                      </div>
                      <div className="cartItemPrice" style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent-link)', whiteSpace: 'nowrap' }}>{formatPrice((it.unitPrice || 0) * qty)}</div>
                    </div>
                  </div>
                );
              })}
              <button type="button" onClick={clear} style={{ alignSelf: 'flex-start', border: 'none', background: 'transparent', color: 'var(--tw-red-600)', fontSize: 13, cursor: 'pointer', padding: '4px 0' }}>
                {t('cartClear')}
              </button>
            </div>
          )}
        </div>

        {/* Summary column */}
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: 18, position: 'sticky', top: 24 }}>
          <h2 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>{t('cartSummary')}</h2>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--text-muted-strong)', marginBottom: 8 }}>
            <span>{t('cartItems')}</span><span>{count}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--text-muted-strong)', marginBottom: 12 }}>
            <span>{t('cartSubtotal')}</span><span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{formatPrice(subtotal)}</span>
          </div>

          {/* Payment method — one invoice covers the whole cart. */}
          {user && gateways.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted-strong)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>
                {t('cartPaymentMethod')}
              </div>
              <select className="form-input" value={gateway} onChange={(e) => setGateway(e.target.value)} style={{ width: '100%' }}>
                {gateways.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              {subtotal < 10000 && (
                <div style={{
                  display: 'flex', gap: 8, alignItems: 'flex-start', marginTop: 10,
                  padding: '10px 12px', borderRadius: 8, background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)',
                }}>
                  <AlertTriangle size={15} strokeWidth={2.2} color="#b45309" style={{ flexShrink: 0, marginTop: 1 }} />
                  <span style={{ fontSize: 12, color: 'var(--tw-amber-800)', lineHeight: 1.5 }}>{t('cartVaMinWarning')}</span>
                </div>
              )}
            </div>
          )}

          <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 12 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={checkout}
              disabled={items.length === 0 || checkingOut || !authChecked}
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              {checkingOut ? t('cartCheckoutProcessing') : !authChecked ? '…' : user ? t('cartCheckout') : t('cartCheckoutLogin')}
            </button>
            <p style={{ fontSize: 11, color: 'var(--text-muted-strong)', marginTop: 10, marginBottom: 0, lineHeight: 1.5 }}>
              {t('cartCheckoutNote')}<br />{t('cartAutoRenewDefault')}
            </p>
            {error && (
              <div style={{ marginTop: 10, padding: 10, background: 'var(--tw-red-100)', border: '1px solid var(--tw-red-200)', borderRadius: 8, fontSize: 12, color: 'var(--tw-red-800)' }}>
                {error}
              </div>
            )}
          </div>
        </div>
      </div>
      <QrPayModal
        qr={qr}
        statusUrl={qr ? `/api/buyer/orders/group/${qr.groupId}/status` : ''}
        // `paid` only means "nothing is PENDING_PAYMENT" — a failed/expired/cancelled cart is that
        // too. `received` = the invoice was paid; `paid` is the fallback for an older backend.
        paidWhen={(d) => (d && 'received' in d ? d.received : d?.paid)}
        outcomeOf={cartQrOutcome}
        paidText={t('cartQrPaid')}
        onClose={() => { window.location.href = '/buyer/orders'; }}
      />
    </main>
  );
}

// Every order of the cart closed unpaid (failed/expired invoice, cancelled, expired): the QR must not be
// paid. `lateCredit` present = this backend puts a payment that still arrives into the buyer's wallet,
// so the window keeps watching and shows the credit once every order's share is in. Absent = such a
// payment is applied nowhere, so the buyer has to contact support.
function cartQrOutcome(d) {
  if (!d?.closed) return null;
  if (!d.lateCredit) return { kind: 'voided', refundable: false };
  if (d.lateCredit.count >= d.total) return { kind: 'credited', reason: 'cart', amount: d.lateCredit.amount };
  return { kind: 'voided', refundable: true };
}

const chip = { fontSize: 11, background: 'var(--tw-slate-100)', color: 'var(--tw-slate-600)', padding: '2px 8px', borderRadius: 999, fontWeight: 600 };
const qtyBtn = (disabled) => ({
  border: 'none', background: 'transparent', cursor: disabled ? 'not-allowed' : 'pointer',
  color: disabled ? 'var(--text-tertiary)' : 'var(--text-secondary)', width: 44, height: 44, flexShrink: 0, borderRadius: 6, padding: 4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
});
