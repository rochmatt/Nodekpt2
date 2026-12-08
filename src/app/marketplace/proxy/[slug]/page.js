'use client';

/**
 * Single proxy product — detail + purchase page. Reached from the marketplace
 * grid (proxy cards link here) and the proxy catalog. Mirrors the catalog's
 * one-click buy flow but on a focused, shareable product URL.
 */

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Globe, Check, Loader2, ArrowLeft, Zap, ShieldCheck } from 'lucide-react';
import { api } from '../../../lib/api';
import { PRODUCT_IMAGE_ASPECT_RATIO } from '../../../lib/productImages';
import { useAuth } from '../../../components/AuthProvider';
import { useToast } from '../../../components/Toast';
import { useCart } from '../../../lib/cart';
import QuantityStepper from '../../../components/QuantityStepper';
import { useTrackViewContent, trackInitiateCheckout } from '../../../lib/adEvents';
import { pricePromoFor, priceDiscount } from '../../../lib/promo';
import { PromoBanner, VoucherChips, usePromoErrorText } from '../../../components/promo/PromoBits';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);
const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n || 0));
const TEAL = 'var(--accent-primary)';

export default function ProxyDetailPage() {
  const { slug } = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const { addToast } = useToast();
  const { addItem } = useCart();
  const t = useTranslations('marketplace');
  const tc = useTranslations('common');
  const FEATURES = [t('pxFeat1'), t('pxFeat2'), t('pxFeat3')];
  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);
  const [qty, setQty] = useState(1);
  // Seller price promotion on this product (live at page load; re-checked by the server at order time).
  const [nowMs] = useState(() => Date.now());
  const promoErr = usePromoErrorText();
  const livePromo = pkg ? pricePromoFor(pkg.promotions, null, nowMs) : null;
  const listUnit = Number(pkg?.priceMonthly || 0);
  const promoCut = livePromo ? priceDiscount(livePromo, listUnit, pkg?.promoLimits) : 0;
  const unitPrice = listUnit - promoCut;
  // Meta Pixel ViewContent — no-op unless the pixel is on.
  useTrackViewContent(pkg?.fulfillmentType === 'PROXY_9PROXY' ? pkg.id : null, pkg?.name, pkg?.priceMonthly, 'Proxy');

  useEffect(() => {
    api.get(`/api/marketplace/packages/${encodeURIComponent(slug)}`)
      .then((d) => setPkg(d.package || null))
      .catch(() => setPkg(null))
      .finally(() => setLoading(false));
  }, [slug]);

  async function buy() {
    if (!user) {
      router.push(`/auth/login?next=${encodeURIComponent(`/marketplace/proxy/${slug}`)}`);
      return;
    }
    if (qty > 1) {
      addItem({
        packageId: pkg.id, slug: pkg.slug || pkg.id, name: pkg.name,
        fulfillmentType: 'PROXY_9PROXY', productType: pkg.productType,
        billingCycle: 'MONTHLY', unitPrice, qty,
      });
      router.push('/cart');
      return;
    }
    trackInitiateCheckout({ ids: [pkg.id], value: unitPrice });
    setBuying(true);
    try {
      const r = await api.post('/api/buyer/orders', { packageId: pkg.id, billingCycle: 'MONTHLY', expectedAmount: unitPrice });
      addToast(r.message || t('proxyOrderCreated'), 'success');
      router.push(`/buyer/orders/${r.order.orderNumber || r.order.id}`);
    } catch (e) {
      const priceErr = ['PRICE_CHANGED', 'PROMO_SOLD_OUT', 'PROMO_ENDED_DURING_CHECKOUT', 'PROMO_BUYER_LIMIT'].includes(e.code);
      addToast(priceErr ? promoErr(e.code, e.message, { amount: rupiah(e.data?.amount || 0) }) : (e.message || t('proxyOrderFailed')), 'error');
      if (priceErr) api.get(`/api/marketplace/packages/${encodeURIComponent(slug)}`).then((d) => setPkg(d.package || null)).catch(() => {});
    } finally {
      setBuying(false);
    }
  }

  if (loading) return <div style={{ textAlign: 'center', padding: 60 }}><div className="spinner" /></div>;

  if (!pkg || pkg.fulfillmentType !== 'PROXY_9PROXY') {
    return (
      <div style={{ maxWidth: 1000, margin: '0 auto', textAlign: 'center', padding: 60 }}>
        <Globe size={40} color="#cbd5e1" style={{ marginBottom: 10 }} />
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{t('proxyDetailNotFound')}</div>
        <Link href="/marketplace/proxy" className="btn btn-primary btn-sm" style={{ marginTop: 16, display: 'inline-flex' }}>
          {t('pxAllProxy')}
        </Link>
      </div>
    );
  }

  const ips = pkg.proxyConfig?.numberOfIps ?? '—';
  const cover = pkg.images?.[0]?.url ? absUrl(pkg.images[0].url) : null;

  const cardStyle = { background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14 };

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <Link href="/marketplace/proxy" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: TEAL, textDecoration: 'none', fontSize: 14, fontWeight: 600, marginBottom: 16 }}>
        <ArrowLeft size={16} /> {t('pxBackAll')}
      </Link>

      <style>{`
        .pxd { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
        @media (max-width: 820px) { .pxd { grid-template-columns: 1fr; } }
        .pxSpin { animation: pxdSp 1s linear infinite; }
        @keyframes pxdSp { to { transform: rotate(360deg); } }
      `}</style>

      <div className="pxd">
        {/* ── Left: visual + info ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ ...cardStyle, overflow: 'hidden' }}>
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img data-product-cover src={cover} alt={pkg.name} style={{ width: '100%', aspectRatio: PRODUCT_IMAGE_ASPECT_RATIO, objectFit: 'contain', display: 'block' }} />
            ) : (
              <div style={{ width: '100%', aspectRatio: PRODUCT_IMAGE_ASPECT_RATIO, background: 'linear-gradient(135deg, var(--tint-accent-bg) 0%, var(--tint-cyan-bg) 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Globe size={64} color={TEAL} strokeWidth={1.5} />
              </div>
            )}
          </div>

          <div style={{ ...cardStyle, padding: 22 }}>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>{pkg.name}</h1>
            <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 3 }}>9proxy · Residential</div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 7, margin: '16px 0 0' }}>
              <span style={{ fontSize: 32, fontWeight: 800, color: TEAL, lineHeight: 1 }}>{ips}</span>
              <span style={{ fontSize: 14, color: 'var(--text-tertiary)', fontWeight: 600 }}>{t('proxyResidentialIp')}</span>
            </div>

            {pkg.description && (
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: '14px 0 0', lineHeight: 1.6 }}>{pkg.description}</p>
            )}

            <ul style={{ listStyle: 'none', padding: 0, margin: '18px 0 0', display: 'flex', flexDirection: 'column', gap: 9 }}>
              {FEATURES.map((f) => (
                <li key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  <Check size={16} color={TEAL} style={{ flexShrink: 0, marginTop: 1 }} /> {f}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ── Right: purchase box ── */}
        <div>
          <div style={{ ...cardStyle, padding: 20, position: 'sticky', top: 80 }}>
            <h3 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 14px' }}>{t('pxSummaryTitle')}</h3>

            <SummaryRow label={t('pxSumProduct')} value={pkg.name} />
            <SummaryRow label={t('pxSumIp')} value={`${ips} IP`} />
            <SummaryRow label={t('pxSumActive')} value={t('pxSumUnlimited')} />
            <SummaryRow label={t('pxSumDelivery')} value={t('pxSumDeliveryValue')} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '7px 0' }}>
              <span style={{ color: 'var(--text-tertiary)', fontSize: 13.5 }}>{tc('quantity')}</span>
              <QuantityStepper value={qty} onChange={setQty} max={20} />
            </div>

            {livePromo && <PromoBanner entry={livePromo} style={{ marginTop: 10 }} />}
            <div style={{ borderTop: '1px solid var(--border-color)', margin: '14px 0', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontWeight: 700, fontSize: 15 }}>{t('pxSumTotal')}</span>
              <span style={{ fontWeight: 800, fontSize: 20, color: promoCut > 0 ? 'var(--accent-deal)' : TEAL }}>
                {promoCut > 0 && <s style={{ fontSize: 13, color: 'var(--text-tertiary)', fontWeight: 500, marginRight: 6 }}>{rupiah(listUnit * qty)}</s>}
                {rupiah(unitPrice * qty)}<span style={{ fontSize: 13, color: 'var(--text-tertiary)', fontWeight: 600 }}> {t('oneTime')}</span>
              </span>
            </div>
            {Array.isArray(pkg.vouchers) && pkg.vouchers.length > 0 && <VoucherChips vouchers={pkg.vouchers} style={{ marginBottom: 12 }} />}

            <button
              onClick={buy}
              disabled={buying}
              className="btn btn-primary"
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              {buying ? <><Loader2 size={16} className="pxSpin" /> {t('proxyDetailProcessing')}</> : <><Zap size={16} /> {user ? (qty > 1 ? tc('orderNUnits', { n: qty }) : t('proxyDetailBuyNow')) : t('pxLoginToBuy')}</>}
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 12, fontSize: 12, color: 'var(--text-tertiary)' }}>
              <ShieldCheck size={14} color={TEAL} />
              {t('pxShareNote')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryRow({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '7px 0', fontSize: 13.5 }}>
      <span style={{ color: 'var(--text-tertiary)' }}>{label}</span>
      <span style={{ color: 'var(--text-primary)', fontWeight: 600, textAlign: 'right', wordBreak: 'break-word' }}>{value}</span>
    </div>
  );
}
