'use client';

/**
 * Horizontal rail showing the buyer's recently viewed products. Reads from
 * localStorage via useRecentlyViewed — fully client-side, no API calls. The
 * rail self-hides when there's nothing to show, so mounting it on every page
 * has zero visual cost on a fresh device.
 *
 * Props:
 *   - title:   custom heading (defaults to "Baru saja dilihat")
 *   - exclude: packageId to filter out (e.g., on a detail page so the current
 *              product isn't echoed back at the user)
 *   - limit:   how many cards to render (default 8)
 */

import Link from 'next/link';
import { Clock, X } from 'lucide-react';
import { useRecentlyViewed } from '../lib/recentlyViewed';
import { useTranslations } from 'next-intl';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

function absUrl(u) {
  if (!u) return '';
  return u.startsWith('http') ? u : `${API_BASE}${u}`;
}

function formatPrice(n) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n) || 0);
}

export default function RecentlyViewedRail({
  title: titleProp,
  exclude = null,
  limit = 8,
  showClear = true,
}) {
  const t = useTranslations('recentlyViewed');
  const title = titleProp || t('title');
  const { items, count, clear } = useRecentlyViewed({ exclude });
  if (count === 0) return null;
  const shown = items.slice(0, limit);

  return (
    <section style={{ padding: '24px 0' }}>
      <div className="container">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            fontSize: 18, fontWeight: 600, color: 'var(--text-primary)', margin: 0,
          }}>
            <Clock size={18} color="#0d9488" /> {title}
          </h2>
          {showClear && (
            <button
              onClick={clear}
              style={{
                background: 'transparent', color: 'var(--text-tertiary)',
                border: '1px solid var(--border-color)', borderRadius: 7,
                padding: '5px 10px', fontSize: 12, cursor: 'pointer',
                display: 'inline-flex', alignItems: 'center', gap: 4,
              }}
              title={t('clearTitle')}
            >
              <X size={12} /> {t('clear')}
            </button>
          )}
        </div>

        {/* Horizontal scroll rail — auto-fit cards on wide screens, swipe on mobile. */}
        <div style={{
          display: 'grid',
          gridAutoFlow: 'column',
          gridAutoColumns: 'minmax(180px, 1fr)',
          gap: 12,
          overflowX: 'auto',
          scrollSnapType: 'x mandatory',
          paddingBottom: 6,
          WebkitOverflowScrolling: 'touch',
        }}>
          {shown.map((p) => (
            <Link
              key={p.packageId}
              href={`/marketplace/${p.slug || p.packageId}`}
              style={{
                scrollSnapAlign: 'start',
                background: 'var(--bg-card)', border: '1px solid var(--border-color)',
                borderRadius: 10, padding: 10,
                textDecoration: 'none', color: 'inherit',
                display: 'flex', flexDirection: 'column', gap: 6,
              }}
            >
              {p.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={absUrl(p.image)}
                  alt={p.name}
                  style={{ width: '100%', aspectRatio: '16/10', objectFit: 'cover', borderRadius: 7 }}
                />
              ) : (
                <div style={{
                  width: '100%', aspectRatio: '16/10', borderRadius: 7,
                  background: 'var(--bg-secondary)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#94a3b8', fontSize: 11,
                }}>
                  (no image)
                </div>
              )}
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.3 }}>{p.name}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-primary)' }}>{formatPrice(p.priceMonthly)}<span style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 400 }}>{t('perMonthShort')}</span></div>
              <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{(p.location || '').split(',')[0]}</div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
