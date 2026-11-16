'use client';

/**
 * 711Proxy storefront — residential proxies sold by GB or by IP, ONE-TIME.
 *
 * Two things here are load-bearing, not decoration:
 *
 * 1. STOCK IS REAL. `inStock` / `maxOrderable` come from the upstream pool, not
 *    from Package.stock (a sentinel on this line). A SKU the pool can't satisfy
 *    is shown disabled instead of letting the buyer pay for an order that is
 *    certain to fail.
 *
 * 2. THE 6-HOUR IP RULE IS SHOWN UP FRONT. One extracted IP is usable for about
 *    six hours; after that it costs another count. A buyer who reads "1000 IP"
 *    as "1000 permanent IPs" will burn through the quota and — reasonably — ask
 *    for a refund. That is an expectation bug, and it costs the same as a
 *    technical one, so the rule sits next to the price rather than in a FAQ.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Info } from 'lucide-react';
import { api } from '../../lib/api';
import styles from '../../components/dashboard.module.css';
import Proxy711ProductCard from '../../components/Proxy711ProductCard';
import { useTranslations } from 'next-intl';

export default function Proxy711Page() {
  const t = useTranslations('proxy711');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/marketplace/proxy711')
      .then(setData)
      .catch(() => setData({ products: [], pools: {} }))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className={styles.loading}><div className="spinner" /></div>;

  const products = data?.products || [];

  // The line is either switched off or has no active SKU — say so plainly rather
  // than render an empty grid that looks broken.
  if (!products.length) {
    return (
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '32px 16px', textAlign: 'center' }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8 }}>711Proxy Residential</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
          {t('emptyDesc')}
        </p>
        <Link href="/marketplace/proxy" className="btn btn-secondary btn-sm">{t('seeOther')}</Link>
      </div>
    );
  }

  const hasIp = products.some((p) => p.unit === 'IP');

  return (
    <div className="flush-x-sm" style={{ maxWidth: 1100, margin: '0 auto', padding: '24px 16px 48px' }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>711Proxy Residential</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 6, maxWidth: 760, lineHeight: 1.6 }}>
          {t('intro')}
        </p>
      </div>

      {/* The expectation-setting note. IP buyers MUST see this before paying. */}
      {hasIp && (
        <div style={{ display: 'flex', gap: 8, background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 10, padding: '10px 12px', marginBottom: 16, fontSize: 12.5, color: 'var(--tw-amber-900)', lineHeight: 1.55 }}>
          <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>
            {t.rich('ipNote', { b: (c) => <strong>{c}</strong>, i: (c) => <em>{c}</em> })}
          </span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: 14, marginBottom: 24 }}>
        {products.map((p) => <Proxy711ProductCard key={p.id} product={p} />)}
      </div>

      <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 12, padding: 14, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
        {t.rich('howItWorks', { h: (c) => <strong style={{ color: 'var(--text-primary)' }}>{c}</strong>, b: (c) => <strong>{c}</strong> })}
      </div>
    </div>
  );
}
