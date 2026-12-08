'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Heart, ShoppingCart, Trash2, X } from 'lucide-react';
import { useWishlist } from '../../lib/wishlist';
import { useCart } from '../../lib/cart';
import { useToast } from '../../components/Toast';
import { ProductGridSkeleton } from '../../components/Skeleton';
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

export default function WishlistPage() {
  const t = useTranslations('buyerWishlist');
  const { items, ready, remove, clear } = useWishlist();
  const { addItem } = useCart();
  const { addToast } = useToast();

  function quickAdd(p) {
    // Proxy products skip the cart — they go through their own catalog page.
    if (isProxyItem(p)) {
      addToast(t('proxyNote'), 'info');
      return;
    }
    addItem({
      packageId: p.packageId,
      variantId: null,
      billingCycle: 'MONTHLY',
      unitPrice: p.priceMonthly,
      name: p.name,
      qty: 1,
    });
    addToast(t('addedToCart', { name: p.name }), 'success');
  }

  return (
    <div className="flush-x-sm" style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Heart size={22} color="#ec4899" fill="#ec4899" />
            {t('title')}
          </h1>
          <p style={{ color: 'var(--text-tertiary)', margin: '4px 0 0', fontSize: 13 }}>
            {t('subtitle')}
          </p>
        </div>
        {items.length > 0 && (
          <button
            onClick={() => { if (confirm(t('confirmClear'))) clear(); }}
            style={{
              background: 'var(--bg-card)', color: 'var(--tw-red-700)',
              border: '1px solid var(--tw-red-200)', borderRadius: 7,
              padding: '7px 14px', fontSize: 13, fontWeight: 500,
              cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
            }}
          >
            <Trash2 size={14} /> {t('clearBtn')}
          </button>
        )}
      </div>

      {!ready ? (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
          gap: 16,
        }}>
          <ProductGridSkeleton count={6} />
        </div>
      ) : items.length === 0 ? (
        <div style={{
          background: 'var(--bg-card)', borderRadius: 12, padding: '3rem 1.5rem',
          textAlign: 'center', border: '1px solid var(--border-color)',
        }}>
          <Heart size={48} color="#cbd5e1" style={{ marginBottom: 12 }} />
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
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
          gap: 16,
        }}>
          {items.map((p) => (
            <div key={p.packageId} style={{
              background: 'var(--bg-card)', borderRadius: 12,
              border: '1px solid var(--border-color)',
              overflow: 'hidden', display: 'flex', flexDirection: 'column',
              position: 'relative',
            }}>
              {/* Remove pin */}
              <button
                onClick={() => remove(p.packageId)}
                title={t('removeTitle')}
                aria-label={t('removeTitle')}
                style={{
                  position: 'absolute', top: 10, right: 10, zIndex: 2,
                  background: 'rgba(255,255,255,0.95)',
                  border: '1px solid var(--border-color-hover)', borderRadius: 999,
                  width: 28, height: 28, padding: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={13} />
              </button>

              {/* Cover */}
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
                    color: '#94a3b8', fontSize: 12,
                  }}>
                    {t('noImage')}
                  </div>
                )}
              </Link>

              <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                <Link href={`/marketplace/${p.slug || p.packageId}`} style={{ textDecoration: 'none', color: 'var(--text-primary)' }}>
                  <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{p.name}</h3>
                </Link>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{p.sellerName || '—'}</div>

                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                  <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--accent-primary)' }}>
                    {formatPrice(p.priceMonthly)}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{isProxyItem(p) ? t('oneTime') : t('perMonth')}</span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 11, color: 'var(--text-muted-strong)' }}>
                  {p.fulfillmentType === 'BAREMETAL' ? (
                    // Dedicated box: vcpu/ramMb/diskGb are placeholders — show the real spec.
                    p.bareMetalSpec && (
                      <>
                        {p.bareMetalSpec.cpu && <span>{p.bareMetalSpec.cpu}</span>}
                        {p.bareMetalSpec.ramGb > 0 && <span>· {p.bareMetalSpec.ramGb} GB</span>}
                        {p.bareMetalSpec.disks && <span>· {p.bareMetalSpec.disks}</span>}
                      </>
                    )
                  ) : (
                    <>
                      {p.vcpu > 0 && <span>{p.vcpu} vCPU</span>}
                      {p.ramMb > 0 && <span>· {formatRam(p.ramMb)}</span>}
                      {p.diskGb > 0 && <span>· {p.diskGb} GB SSD</span>}
                    </>
                  )}
                  {p.location && <span>· {(p.location || '').split(',')[0]}</span>}
                </div>

                <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 8 }}>
                  {p.productType !== 'VARIANT' && p.stock > 0 && !isProxyItem(p) && (
                    <button
                      onClick={() => quickAdd(p)}
                      title={t('addToCartTitle')}
                      style={{
                        background: 'var(--bg-card)', color: 'var(--accent-primary)',
                        border: '1px solid var(--accent-primary)', borderRadius: 7,
                        padding: '6px 10px', fontSize: 12, fontWeight: 600,
                        cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4,
                      }}
                    >
                      <ShoppingCart size={13} />
                    </button>
                  )}
                  <Link
                    href={`/marketplace/${p.slug || p.packageId}`}
                    style={{
                      flex: 1, textAlign: 'center',
                      background: 'var(--accent-primary)', color: 'var(--text-inverse)',
                      padding: '7px 12px', borderRadius: 7,
                      textDecoration: 'none', fontSize: 12, fontWeight: 600,
                    }}
                  >
                    {t('viewDetail')}
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
