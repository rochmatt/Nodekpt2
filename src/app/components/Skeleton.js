'use client';
import { useTranslations } from 'next-intl';

/**
 * Loading skeleton primitives. The base <Skeleton/> renders a single
 * shimmer-animated block; the composed pieces below (ProductCardSkeleton
 * etc.) snap the primitives into product-shaped placeholders so each list
 * surface in the app gets a "ghost" of its eventual content while loading.
 *
 * Why over a spinner: perceived performance jumps when the layout is
 * already painted at first paint and the user only waits for the content
 * to "fill in" — no jumpy reflow, no ambiguous loading message.
 *
 * Accessibility:
 *   - role="status" + aria-busy advertises the loading state to AT.
 *   - The shimmer animation is paused under `prefers-reduced-motion`
 *     so motion-sensitive users see a static grey block, not a strobe.
 */

const BASE = 'var(--skel-base)';
const HIGHLIGHT = 'var(--skel-hi)';

export function Skeleton({
  width = '100%',
  height = 14,
  radius = 6,
  style,
  inline = false,
}) {
  const px = (v) => (typeof v === 'number' ? `${v}px` : v);
  return (
    <span
      aria-hidden="true"
      style={{
        display: inline ? 'inline-block' : 'block',
        width: px(width),
        height: px(height),
        borderRadius: radius,
        background: `linear-gradient(90deg, ${BASE} 0%, ${HIGHLIGHT} 50%, ${BASE} 100%)`,
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.4s ease-in-out infinite',
        ...style,
      }}
    />
  );
}

/* ---------- Composed skeletons ---------- */

/**
 * One ghost VPS card — matches the marketplace card layout (16:10 cover,
 * title, seller, price, spec row, button). Drop this in a grid to mimic
 * the loading state of /marketplace, the landing rail, the wishlist page,
 * etc. Render N of them inside the same grid the real cards live in so
 * the column count + gap stays identical.
 */
export function ProductCardSkeleton() {
  const t = useTranslations('skeleton');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('product')}
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: 12,
        padding: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <Skeleton height={0} style={{ aspectRatio: '16 / 10', borderRadius: 8 }} />
      <Skeleton width="70%" height={14} />
      <Skeleton width="40%" height={11} />
      <Skeleton width="50%" height={20} />
      <div style={{ display: 'flex', gap: 6 }}>
        <Skeleton width={60} height={12} radius={999} />
        <Skeleton width={60} height={12} radius={999} />
        <Skeleton width={60} height={12} radius={999} />
      </div>
      <Skeleton height={32} radius={7} style={{ marginTop: 4 }} />
    </div>
  );
}

/**
 * Repeat a ProductCardSkeleton N times. Lives outside of the card so the
 * caller can wrap it in whatever grid styles their list uses.
 */
export function ProductGridSkeleton({ count = 6 }) {
  return Array.from({ length: count }, (_, i) => <ProductCardSkeleton key={i} />);
}

/**
 * Generic horizontal row — for table-style listings (orders, subscriptions,
 * VPS). Matches the average table row height; the parent caps the column
 * count via flex/grid.
 */
export function TableRowSkeleton({ cols = 4 }) {
  const t = useTranslations('skeleton');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('row')}
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, 1fr)`,
        gap: 12,
        padding: '14px 16px',
        background: 'var(--bg-card)',
        borderBottom: '1px solid var(--tw-slate-100)',
        alignItems: 'center',
      }}
    >
      {Array.from({ length: cols }, (_, i) => (
        <Skeleton key={i} height={12} width={i === 0 ? '60%' : '80%'} />
      ))}
    </div>
  );
}

/**
 * Product detail page placeholder. Two columns on desktop (image carousel
 * on the left, purchase sidebar on the right); single column on mobile
 * via the wrapping CSS at the caller.
 */
export function DetailPageSkeleton() {
  const t = useTranslations('skeleton');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('detail')}
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)',
        gap: 24,
        padding: 16,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Skeleton height={0} style={{ aspectRatio: '16 / 9', borderRadius: 10 }} />
        <div style={{ display: 'flex', gap: 8 }}>
          <Skeleton width={70} height={50} radius={6} />
          <Skeleton width={70} height={50} radius={6} />
          <Skeleton width={70} height={50} radius={6} />
        </div>
        <Skeleton width="50%" height={26} style={{ marginTop: 12 }} />
        <Skeleton width="30%" height={14} />
        <Skeleton width="100%" height={12} />
        <Skeleton width="95%" height={12} />
        <Skeleton width="92%" height={12} />
      </div>
      <div style={{
        background: 'var(--bg-card)', border: '1px solid var(--border-color)',
        borderRadius: 12, padding: 16, display: 'flex',
        flexDirection: 'column', gap: 12,
      }}>
        <Skeleton width="40%" height={12} />
        <Skeleton width="70%" height={32} />
        <Skeleton width="100%" height={36} radius={7} />
        <Skeleton width="100%" height={36} radius={7} />
        <Skeleton width="100%" height={48} radius={7} style={{ marginTop: 12 }} />
      </div>
    </div>
  );
}

/**
 * Page-level utility — full-width container with N stacked TableRowSkeletons,
 * for screens that surface a single list (orders, support tickets, etc).
 */
/**
 * Generic full-page loading placeholder — a header bar over a card of list rows.
 *
 * Drop-in for the old `<div className={styles.loading}><div className="spinner" /></div>` full-page
 * spinner. Content-agnostic on purpose: it reads as "content loading" for the admin/account tables,
 * lists and forms alike, so it can replace the spinner everywhere without per-page shape tuning. A
 * skeleton that hints at the coming layout feels faster than a spinner that hints at nothing.
 */
export function PageSkeleton({ rows = 6 }) {
  const t = useTranslations('skeleton');
  return (
    <div role="status" aria-busy="true" aria-label={t('generic')} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <Skeleton height={22} width={200} />
        <Skeleton height={34} width={120} radius={8} />
      </div>
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, overflow: 'hidden' }}>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} style={{ display: 'flex', gap: 14, padding: '15px 16px', borderBottom: i === rows - 1 ? 'none' : '1px solid var(--tw-slate-100)', alignItems: 'center' }}>
            <Skeleton height={12} width="24%" />
            <Skeleton height={12} width="30%" />
            <Skeleton height={12} width="16%" />
            <Skeleton height={12} width="14%" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ListSkeleton({ rows = 5, cols = 4 }) {
  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-color)',
      borderRadius: 12, overflow: 'hidden',
    }}>
      {Array.from({ length: rows }, (_, i) => <TableRowSkeleton key={i} cols={cols} />)}
    </div>
  );
}
