'use client';

/**
 * Dedicated "Baru saja dilihat" page — Shopee-style. Pulls the localStorage
 * history maintained by lib/recentlyViewed.js and renders it as a full grid
 * with sort + clear. Self-hides into an empty-state when there's nothing,
 * so a fresh device that lands here doesn't see a useless skeleton.
 */

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Clock, Trash2, ArrowLeft, ShoppingCart } from 'lucide-react';
import { useRecentlyViewed } from '../../lib/recentlyViewed';
import { useCart } from '../../lib/cart';
import { useToast } from '../../components/Toast';
import { isProxyItem } from '../../lib/proxyLines';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

function absUrl(u) {
  if (!u) return '';
  return u.startsWith('http') ? u : `${API_BASE}${u}`;
}

function formatPrice(n) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n) || 0);
}

function formatRam(mb) {
  if (!mb) return '—';
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`;
}

export default function RecentlyViewedPage() {
  const { items, count, clear } = useRecentlyViewed();
  const { addItem } = useCart();
  const { addToast } = useToast();
  const t = useTranslations('recentlyViewed');
  // Default to "most recently viewed first" — the implicit order the
  // localStorage tail-bumps already give us. The dropdown can override.
  const [sortBy, setSortBy] = useState('recent');

  const sorted = useMemo(() => {
    const arr = [...items];
    switch (sortBy) {
      case 'price_asc': arr.sort((a, b) => a.priceMonthly - b.priceMonthly); break;
      case 'price_desc': arr.sort((a, b) => b.priceMonthly - a.priceMonthly); break;
      case 'name': arr.sort((a, b) => a.name.localeCompare(b.name)); break;
      // 'recent' — fall through, already in tail-bumped order.
    }
    return arr;
  }, [items, sortBy]);

  function quickAdd(p) {
    if (isProxyItem(p)) {
      addToast(t('proxyNote'), 'info');
      return;
    }
    addItem({
      packageId: p.packageId,
      slug: p.slug,
      name: p.name,
      image: p.image || null,
      sellerName: p.sellerName || '',
      productType: p.productType,
      fulfillmentType: p.fulfillmentType,
      variantId: null,
      variantName: null,
      billingCycle: 'MONTHLY',
      unitPrice: Number(p.priceMonthly),
    });
    addToast(t('addedToCart', { name: p.name }), 'success');
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {/* Top bar — mirrors the cart page so navigating between them feels
          consistent. Back link, page title, item count. */}
      <div style={{ background: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <Link href="/marketplace" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--accent-primary)', textDecoration: 'none', fontSize: 14, fontWeight: 600 }}>
            <ArrowLeft size={16} /> {t('marketplaceBack')}
          </Link>
          {/* space-between (not marginLeft:auto) so a wrapped title starts at the left edge on phones. */}
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-primary)' }}>
            <Clock size={20} color="#0d9488" /> {t('title')}
            {count > 0 && <span style={{ fontSize: 14, color: 'var(--text-tertiary)', fontWeight: 600 }}>({count})</span>}
          </h1>
        </div>
      </div>

      <div className="flush-x-sm" style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 20px' }}>

        {count === 0 ? (
          <div style={{
            background: 'var(--bg-card)', borderRadius: 12,
            padding: '48px 24px', textAlign: 'center',
            border: '1px solid var(--border-color)',
          }}>
            <Clock size={48} color="#cbd5e1" style={{ marginBottom: 12 }} />
            <h3 style={{ margin: '0 0 8px', fontSize: 18 }}>{t('emptyTitle')}</h3>
            <p style={{ color: 'var(--text-tertiary)', margin: '0 0 16px', fontSize: 13 }}>
              {t('emptyDesc')}
            </p>
            <Link href="/marketplace" style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: 'var(--accent-primary)', color: 'var(--text-inverse)',
              padding: '8px 16px', borderRadius: 7,
              textDecoration: 'none', fontSize: 13, fontWeight: 600,
            }}>
              {t('browseLink')}
            </Link>
          </div>
        ) : (
          <>
            {/* Toolbar — sort + clear. Single row, wraps on mobile. */}
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              gap: 10, marginBottom: 16, flexWrap: 'wrap',
            }}>
              <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>
                {t('maxNote')}
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  style={{
                    padding: '7px 10px', borderRadius: 7,
                    border: '1px solid var(--border-color-hover)', fontSize: 13,
                    background: 'var(--bg-card)', cursor: 'pointer',
                  }}
                >
                  <option value="recent">{t('sortRecent')}</option>
                  <option value="price_asc">{t('sortPriceAsc')}</option>
                  <option value="price_desc">{t('sortPriceDesc')}</option>
                  <option value="name">{t('sortName')}</option>
                </select>
                <button
                  onClick={() => { if (confirm(t('confirmClear'))) clear(); }}
                  style={{
                    background: 'var(--bg-card)', color: 'var(--tw-red-700)',
                    border: '1px solid var(--tw-red-200)', borderRadius: 7,
                    padding: '7px 12px', fontSize: 13, fontWeight: 500,
                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
                  }}
                >
                  <Trash2 size={13} /> {t('clearBtn')}
                </button>
              </div>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
              gap: 14,
            }}>
              {sorted.map((p) => (
                <div key={p.packageId} style={{
                  background: 'var(--bg-card)', borderRadius: 12,
                  border: '1px solid var(--border-color)',
                  overflow: 'hidden',
                  display: 'flex', flexDirection: 'column',
                }}>
                  <Link href={`/marketplace/${p.slug || p.packageId}`} style={{ display: 'block' }}>
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={absUrl(p.image)}
                        alt={p.name}
                        style={{ width: '100%', aspectRatio: '16/10', objectFit: 'cover', display: 'block' }}
                      />
                    ) : (
                      <div style={{
                        width: '100%', aspectRatio: '16/10',
                        background: 'var(--bg-secondary)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: 'var(--text-tertiary)', fontSize: 12,
                      }}>{t('noImage')}</div>
                    )}
                  </Link>
                  <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                    <Link
                      href={`/marketplace/${p.slug || p.packageId}`}
                      style={{
                        textDecoration: 'none', color: 'var(--text-primary)',
                        fontSize: 13, fontWeight: 600, lineHeight: 1.3,
                      }}
                    >{p.name}</Link>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{p.sellerName || '—'}</div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
                      <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent-primary)' }}>
                        {formatPrice(p.priceMonthly)}
                      </span>
                      <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{t('perMo')}</span>
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--text-secondary)', display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {p.vcpu > 0 && <span>{p.vcpu} vCPU</span>}
                      {p.ramMb > 0 && <span>· {formatRam(p.ramMb)}</span>}
                      {p.diskGb > 0 && <span>· {p.diskGb} GB</span>}
                      {p.location && <span>· {(p.location || '').split(',')[0]}</span>}
                    </div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 6 }}>
                      {p.productType !== 'VARIANT' && !isProxyItem(p) && (
                        <button
                          onClick={() => quickAdd(p)}
                          title={t('addToCartTitle')}
                          style={{
                            background: 'var(--bg-card)', color: 'var(--accent-primary)',
                            border: '1px solid var(--accent-primary)', borderRadius: 7,
                            padding: '6px 8px', fontSize: 12, fontWeight: 600,
                            cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4,
                          }}
                        >
                          <ShoppingCart size={12} />
                        </button>
                      )}
                      <Link
                        href={`/marketplace/${p.slug || p.packageId}`}
                        style={{
                          flex: 1, textAlign: 'center',
                          background: 'var(--accent-primary)', color: 'var(--text-inverse)',
                          padding: '6px 10px', borderRadius: 7,
                          textDecoration: 'none', fontSize: 11, fontWeight: 600,
                        }}
                      >
                        {t('viewLink')}
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
