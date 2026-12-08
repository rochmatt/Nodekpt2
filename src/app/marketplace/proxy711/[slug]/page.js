'use client';

/**
 * Single 711Proxy product — detail + one-click purchase. Mirrors the 9proxy
 * detail page's layout (cover + info card on the left, sticky purchase box on the
 * right) with two 711-specific bits kept: the 6-hour-per-IP rule shown before the
 * buy button, and REAL pool/CDKey stock gating the button. `billingCycle:'MONTHLY'`
 * is sent because the API requires a cycle, but this is a ONE-TIME purchase (the
 * backend independently rejects any non-MONTHLY cycle for this line).
 */
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Globe, Check, Loader2, ArrowLeft, ShieldCheck, Info, Zap } from 'lucide-react';
import { api } from '../../../lib/api';
import { PRODUCT_IMAGE_ASPECT_RATIO } from '../../../lib/productImages';
import { useAuth } from '../../../components/AuthProvider';
import { useToast } from '../../../components/Toast';
import { useCart } from '../../../lib/cart';
import QuantityStepper from '../../../components/QuantityStepper';
import { proxy711Features } from '../../../components/Proxy711ProductCard';
import { useTrackViewContent, trackInitiateCheckout } from '../../../lib/adEvents';
import { pricePromoFor, priceDiscount } from '../../../lib/promo';
import { PromoBanner, VoucherChips, usePromoErrorText } from '../../../components/promo/PromoBits';

const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n || 0));
const TEAL = 'var(--accent-primary)';
const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);

export default function Proxy711DetailPage() {
  const { slug } = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const { addToast } = useToast();
  const { addItem } = useCart();
  const tc = useTranslations('common');
  const t = useTranslations('proxy711');
  const tf = useTranslations('proxy711Card');
  const [pkg, setPkg] = useState(null);
  const [stock, setStock] = useState(null); // from the catalogue feed (real pool)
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
  useTrackViewContent(pkg?.fulfillmentType === 'PROXY_711' ? pkg.id : null, pkg?.name, pkg?.priceMonthly, 'Proxy');

  useEffect(() => {
    Promise.all([
      api.get(`/api/marketplace/packages/${encodeURIComponent(slug)}`).then((d) => d.package || null).catch(() => null),
      api.get('/api/marketplace/proxy711').catch(() => ({ products: [] })),
    ])
      .then(([p, feed]) => {
        setPkg(p);
        if (p) setStock((feed.products || []).find((x) => x.id === p.id) || null);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  async function buy() {
    if (!user) {
      router.push(`/auth/login?next=${encodeURIComponent(`/marketplace/proxy711/${slug}`)}`);
      return;
    }
    // qty>1 → N separate CDKey orders, paid together via the cart's pay-group.
    if (qty > 1) {
      addItem({
        packageId: pkg.id, slug: pkg.slug || pkg.id, name: pkg.name,
        fulfillmentType: 'PROXY_711', productType: pkg.productType,
        billingCycle: 'MONTHLY', unitPrice, qty,
      });
      router.push('/cart');
      return;
    }
    trackInitiateCheckout({ ids: [pkg.id], value: unitPrice });
    setBuying(true);
    try {
      const r = await api.post('/api/buyer/orders', { packageId: pkg.id, billingCycle: 'MONTHLY', expectedAmount: unitPrice });
      addToast(t('orderCreated'), 'success');
      router.push(`/buyer/orders/${r.order.orderNumber || r.order.id}`);
    } catch (e) {
      const priceErr = ['PRICE_CHANGED', 'PROMO_SOLD_OUT', 'PROMO_ENDED_DURING_CHECKOUT', 'PROMO_BUYER_LIMIT'].includes(e.code);
      addToast(priceErr ? promoErr(e.code, e.message, { amount: rupiah(e.data?.amount || 0) }) : (e.message || t('orderFailed')), 'error');
      if (priceErr) api.get(`/api/marketplace/packages/${encodeURIComponent(slug)}`).then((d) => setPkg(d.package || null)).catch(() => {});
    } finally {
      setBuying(false);
    }
  }

  if (loading) return <div style={{ textAlign: 'center', padding: 60 }}><div className="spinner" /></div>;

  if (!pkg || pkg.fulfillmentType !== 'PROXY_711') {
    return (
      <div style={{ maxWidth: 1000, margin: '0 auto', textAlign: 'center', padding: 60 }}>
        <Globe size={40} color="#cbd5e1" style={{ marginBottom: 10 }} />
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{t('notFound')}</div>
        <Link href="/marketplace/proxy" className="btn btn-primary btn-sm" style={{ marginTop: 16, display: 'inline-flex' }}>
          {t('seeAll')}
        </Link>
      </div>
    );
  }

  const cfg = pkg.proxyConfig || {};
  const isIp = cfg.poolKind === 'RESIDENTIAL_IP';
  const price = Number(pkg.priceMonthly);
  const savings = stock?.savingsIdr > 0 ? stock.savingsIdr : null;
  const outOfStock = stock ? !stock.inStock : false;
  const cardStyle = { background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14 };

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <Link href="/marketplace/proxy" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: TEAL, textDecoration: 'none', fontSize: 14, fontWeight: 600, marginBottom: 16 }}>
        <ArrowLeft size={16} /> {t('allProxies')}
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
            {pkg.images?.[0]?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img data-product-cover src={absUrl(pkg.images[0].url)} alt={pkg.name} style={{ width: '100%', aspectRatio: PRODUCT_IMAGE_ASPECT_RATIO, objectFit: 'contain', display: 'block' }} />
            ) : (
              <div style={{ width: '100%', aspectRatio: PRODUCT_IMAGE_ASPECT_RATIO, background: 'linear-gradient(135deg, var(--tint-accent-bg) 0%, var(--tint-cyan-bg) 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Globe size={64} color={TEAL} strokeWidth={1.5} />
              </div>
            )}
          </div>

          <div style={{ ...cardStyle, padding: 22 }}>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>{pkg.name}</h1>
            <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 3 }}>711Proxy · Residential</div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 7, margin: '16px 0 0' }}>
              <span style={{ fontSize: 32, fontWeight: 800, color: TEAL, lineHeight: 1 }}>{cfg.qty}</span>
              <span style={{ fontSize: 14, color: 'var(--text-tertiary)', fontWeight: 600 }}>{cfg.unit} residential</span>
            </div>

            {pkg.description && (
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: '14px 0 0', lineHeight: 1.6 }}>{pkg.description}</p>
            )}

            <ul style={{ listStyle: 'none', padding: 0, margin: '18px 0 0', display: 'flex', flexDirection: 'column', gap: 9 }}>
              {proxy711Features(cfg.unit).map((k) => (
                <li key={k} style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  <Check size={16} color={TEAL} style={{ flexShrink: 0, marginTop: 1 }} /> {tf(k)}
                </li>
              ))}
            </ul>
          </div>

          {/* The expectation-setting note. IP buyers MUST see this before paying. */}
          {isIp && (
            <div style={{ display: 'flex', gap: 8, background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 12, padding: '12px 14px', fontSize: 12.5, color: 'var(--tw-amber-900)', lineHeight: 1.55 }}>
              <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                {t.rich('ipQuotaNote', { qty: cfg.qty, b: (c) => <strong>{c}</strong> })}
              </span>
            </div>
          )}
        </div>

        {/* ── Right: purchase box ── */}
        <div>
          <div style={{ ...cardStyle, padding: 20, position: 'sticky', top: 80 }}>
            <h3 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 14px' }}>{t('summary')}</h3>

            <SummaryRow label={t('product')} value={pkg.name} />
            <SummaryRow label={t('quota')} value={`${cfg.qty} ${cfg.unit}`} />
            <SummaryRow label={t('validity')} value={isIp ? t('unlimited') : t('days30')} />
            <SummaryRow label={t('delivery')} value={t('instantCdkey')} />

            {(() => {
              const maxQty = Math.max(1, Math.min(20, Number(stock?.maxOrderable ?? 20) || 20));
              return (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '7px 0' }}>
                  <span style={{ color: 'var(--text-tertiary)', fontSize: 13.5 }}>{tc('quantity')}</span>
                  <QuantityStepper value={qty} onChange={setQty} max={maxQty} availableLabel={stock ? tc('available', { n: maxQty }) : null} />
                </div>
              );
            })()}

            <div style={{ borderTop: '1px solid var(--border-color)', margin: '14px 0', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, fontSize: 15 }}>{t('total')}</span>
              <span style={{ fontWeight: 800, fontSize: 20, color: promoCut > 0 ? 'var(--accent-deal)' : TEAL, textAlign: 'right' }}>
                {promoCut > 0 && <s style={{ fontSize: 13, color: 'var(--text-tertiary)', fontWeight: 500, marginRight: 6 }}>{rupiah(price * qty)}</s>}
                {rupiah(unitPrice * qty)}<span style={{ fontSize: 13, color: 'var(--text-tertiary)', fontWeight: 600 }}> {tf('oneTime')}</span>
              </span>
            </div>
            {livePromo && <PromoBanner entry={livePromo} style={{ marginBottom: 10 }} />}
            {Array.isArray(pkg.vouchers) && pkg.vouchers.length > 0 && <VoucherChips vouchers={pkg.vouchers} style={{ marginBottom: 10 }} />}

            {savings && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, fontSize: 12.5, color: 'var(--tw-green-700)', fontWeight: 700 }}>
                <ShieldCheck size={14} style={{ flexShrink: 0 }} /> {t('savings', { amount: rupiah(savings) })}
              </div>
            )}

            {stock && stock.maxOrderable > 0 && stock.maxOrderable <= 3 && (
              <div style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--tw-amber-800)', background: 'var(--tw-amber-100)', border: '1px solid var(--tw-amber-200)', borderRadius: 8, padding: '6px 9px' }}>
                {t('limitedStock', { n: stock.maxOrderable })}
              </div>
            )}

            <button
              onClick={buy}
              disabled={buying || outOfStock}
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              {outOfStock
                ? (stock?.outOfStockReason || t('outOfStock'))
                : buying
                  ? <><Loader2 size={16} className="pxSpin" /> {t('processing')}</>
                  : <><Zap size={16} /> {user ? (qty > 1 ? tc('orderNUnits', { n: qty }) : t('buyNow')) : t('loginToOrder')}</>}
            </button>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7, marginTop: 12, fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.5 }}>
              <ShieldCheck size={14} color={TEAL} style={{ flexShrink: 0, marginTop: 1 }} />
              {t('afterPay')}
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
