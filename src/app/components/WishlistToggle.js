'use client';

/**
 * Heart button. Outlined when the product is NOT saved, solid pink when it IS.
 * Placed inside an anchor (the card) → stopPropagation/preventDefault on click
 * to keep the link from firing under it.
 */

import { Heart } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useWishlist } from '../lib/wishlist';

export default function WishlistToggle({ product, style }) {
  const { has, toggle } = useWishlist();
  const t = useTranslations('common');
  if (!product) return null;

  const key = product.packageId || product.id;
  const active = has(key);

  function onClick(e) {
    e.preventDefault();
    e.stopPropagation();
    toggle(product);
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={active ? t('wishlistRemove') : t('wishlistSave')}
      aria-label={active ? t('wishlistRemove') : t('wishlistSave')}
      aria-pressed={active}
      style={{
        background: active ? '#ec4899' : 'var(--glass-96)',
        color: active ? '#fff' : 'var(--tw-slate-600)',
        border: `1px solid ${active ? '#ec4899' : 'var(--border-color-hover)'}`,
        borderRadius: 999,
        width: 32, height: 32, padding: 0,
        cursor: 'pointer',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: active ? '0 4px 10px rgba(236,72,153,0.3)' : '0 2px 6px rgba(15,23,42,0.12)',
        transition: 'background 120ms ease, color 120ms ease, transform 120ms ease',
        ...(style || {}),
      }}
    >
      <Heart size={15} strokeWidth={2.2} fill={active ? '#fff' : 'none'} />
    </button>
  );
}
