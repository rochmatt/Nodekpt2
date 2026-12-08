'use client';

/**
 * One 711Proxy product card — shared by the unified /marketplace/proxy storefront
 * and the standalone /marketplace/proxy711 page so both stay identical. Buying
 * happens on the product detail page (/marketplace/proxy711/[slug]); an out-of-
 * stock SKU renders disabled rather than letting a buyer pay for a doomed order.
 */
import Link from 'next/link';
import { Globe, ShieldCheck, Check } from 'lucide-react';
import { useTranslations } from 'next-intl';

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);

/**
 * Selling points (proxy711Card i18n keys) shown on every 711Proxy card + the detail page.
 * Only claims that hold for what we sell: "lifetime" is true for IP packs (static
 * residential IPs never expire) but not for GB quota (30 days, proxy711.validityDays);
 * "bulk discounts" and "resale rights" were dropped — our 711 packs are priced flat per IP
 * and resale was never confirmed.
 */
export function proxy711Features(unit) {
  return unit === 'GB' ? ['feat3', 'feat4', 'feat5'] : ['feat0', 'feat3', 'feat4', 'feat5'];
}

export default function Proxy711ProductCard({ product: p }) {
  const t = useTranslations('proxy711Card');
  const disabled = !p.inStock;
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 10, opacity: disabled ? 0.6 : 1 }}>
      {/* Cover thumbnail — bleeds to the card edges, same 16:10 as the 9proxy line. */}
      {p.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={absUrl(p.image)} alt={p.name}
          style={{ width: 'calc(100% + 32px)', maxWidth: 'none' /* globals cap img at 100% → no bleed on the right */, margin: '-16px -16px 0', aspectRatio: '16 / 10', objectFit: 'cover', display: 'block', borderTopLeftRadius: 12, borderTopRightRadius: 12 }} />
      ) : (
        <div style={{ width: 'calc(100% + 32px)', margin: '-16px -16px 0', aspectRatio: '16 / 10', background: 'linear-gradient(135deg, var(--tint-accent-bg) 0%, var(--tint-cyan-bg) 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', borderTopLeftRadius: 12, borderTopRightRadius: 12 }}>
          <Globe size={52} color="#0d9488" strokeWidth={1.5} />
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'var(--tint-proxy-bg)', color: 'var(--tint-proxy-fg)', fontSize: 12, fontWeight: 600, padding: '3px 10px', borderRadius: 999 }}>
          <Globe size={13} /> Residential {p.unit}
        </span>
        {p.promo && (
          <span style={{ background: 'var(--tw-red-100)', color: 'var(--tw-red-700)', fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 999, whiteSpace: 'nowrap' }}>-{p.promo.percent}%</span>
        )}
      </div>

      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--tw-slate-900)', lineHeight: 1.3 }}>{p.name}</div>

      {p.description && (
        <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.55, margin: 0 }}>{p.description}</p>
      )}

      <ul style={{ listStyle: 'none', padding: 0, margin: '2px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {proxy711Features(p.unit).map((k) => (
          <li key={k} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, color: 'var(--text-muted-strong)' }}>
            <Check size={14} color="#0d9488" style={{ flexShrink: 0 }} /> {t(k)}
          </li>
        ))}
      </ul>

      <div style={{ borderTop: '1px solid var(--tw-slate-100)', margin: '2px 0' }} />

      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 22, fontWeight: 800, color: 'var(--tw-slate-900)' }}>{rupiah(p.priceMonthly)}</span>
        <span style={{ fontSize: 12, color: '#94a3b8' }}>{t('oneTime')}</span>
      </div>

      {p.savingsIdr > 0 && (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--tw-green-700)', fontWeight: 700 }}>
          <ShieldCheck size={13} style={{ flexShrink: 0 }} /> {t('save', { amount: rupiah(p.savingsIdr) })}
        </div>
      )}

      {disabled ? (
        <button className="btn btn-secondary btn-sm" disabled style={{ marginTop: 2, cursor: 'not-allowed' }}>{p.outOfStockReason || t('outOfStock')}</button>
      ) : (
        <Link href={`/marketplace/proxy711/${p.slug || p.id}`} className="btn btn-primary btn-sm" style={{ marginTop: 2, textAlign: 'center', justifyContent: 'center' }}>{t('buyNow')}</Link>
      )}
    </div>
  );
}
