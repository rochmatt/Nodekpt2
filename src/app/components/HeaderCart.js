'use client';

/**
 * HeaderCart — dashboard header cart icon with a hover mini-cart preview.
 *
 *   - The icon is a Link to /cart, so a click still navigates to the full
 *     cart page.
 *   - On devices with a real mouse, hovering the icon opens a dropdown that
 *     previews the first few items + subtotal, mirroring the notification and
 *     chat bells on the same row.
 *   - Touch devices skip hover-open (a tap would otherwise pop the panel open
 *     under the finger); the Link still works.
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ShoppingCart, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCart, cartKey } from '../lib/cart';
import { CYCLE_BY_ID, labelForCycle } from '../lib/billingCycle';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (u) => (!u ? null : u.startsWith('http') ? u : `${API_BASE}${u}`);
const formatPrice = (p) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p || 0);

const MAX_PREVIEW = 4;

/**
 * `iconClassName` / `badgeClassName` let callers reuse this component across
 * different header styles. Defaults match DashboardLayout's `.hdr-icon-*`;
 * PublicShell passes its own `.ps-iconBtn` / `.ps-iconBadge`.
 * `ariaLabel` localizes the button (Cart / Keranjang).
 */
export default function HeaderCart({
  iconClassName = 'hdr-icon-btn',
  badgeClassName = 'hdr-icon-badge',
  ariaLabel = 'Cart',
}) {
  const t = useTranslations('miniCart');
  const tm = useTranslations('marketplace');
  const { items, count, subtotal, removeItem } = useCart();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const openTimer = useRef(null);
  const closeTimer = useRef(null);

  // Hover-to-open is mouse-only — touch screens synthesize mouseenter from a
  // tap, which would pop the panel under the finger. matchMedia runs after
  // mount to avoid an SSR/hydration mismatch.
  const [hoverable, setHoverable] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setHoverable(window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  }, []);

  function hoverOpen() {
    if (!hoverable) return;
    clearTimeout(closeTimer.current);
    openTimer.current = setTimeout(() => setOpen(true), 120);
  }
  function hoverClose() {
    if (!hoverable) return;
    clearTimeout(openTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 400);
  }

  // Close on outside click / touch.
  useEffect(() => {
    function onDown(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    if (open) {
      document.addEventListener('mousedown', onDown);
      document.addEventListener('touchstart', onDown);
    }
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open]);

  const preview = items.slice(0, MAX_PREVIEW);
  const extra = count - preview.reduce((n, i) => n + (i.qty || 1), 0);

  return (
    <div
      ref={ref}
      style={{ position: 'relative' }}
      onMouseEnter={hoverOpen}
      onMouseLeave={hoverClose}
    >
      <style>{`
        .hcPanel {
          position: absolute; top: calc(100% + 8px); right: 0;
          width: 340px; max-width: 90vw;
          background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 12px;
          box-shadow: 0 10px 40px rgba(0,0,0,.12); z-index: 200; overflow: hidden;
        }
        @media (max-width: 560px) {
          .hcPanel { position: fixed; top: 60px; left: 8px; right: 8px; width: auto; max-width: none; }
        }
        .hcRow { display: flex; gap: 10px; align-items: center; padding: 10px 14px; border-bottom: 1px solid var(--bg-primary); }
        .hcThumb { width: 46px; height: 34px; border-radius: 7px; overflow: hidden; flex-shrink: 0;
          background: var(--bg-secondary); display: flex; align-items: center; justify-content: center; }
        .hcDel { border: none; background: transparent; cursor: pointer; color: var(--border-color-hover); padding: 4px; display: inline-flex; }
        .hcDel:hover { color: var(--tw-red-600); }
      `}</style>

      {/* Icon — Link so a click still opens the full cart page. */}
      <Link href="/cart" aria-label={ariaLabel} title={ariaLabel} className={iconClassName}>
        <ShoppingCart size={19} strokeWidth={1.8} />
        {count > 0 && <span className={badgeClassName}>{count}</span>}
      </Link>

      {open && (
        <div className="hcPanel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderBottom: '1px solid var(--bg-secondary)' }}>
            <strong style={{ fontSize: 14 }}>{t('title')}</strong>
            <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('itemCount', { count })}</span>
          </div>

          {items.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 13 }}>
              <ShoppingCart size={28} color="#cbd5e1" />
              <div style={{ marginTop: 8 }}>{t('empty')}</div>
              <Link href="/marketplace" className="btn btn-primary btn-sm" style={{ marginTop: 12, display: 'inline-block' }}>
                {t('browse')}
              </Link>
            </div>
          ) : (
            <>
              <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                {preview.map((it) => {
                  const k = cartKey(it);
                  const qty = it.qty || 1;
                  return (
                    <div key={k} className="hcRow">
                      <div className="hcThumb">
                        {it.image
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={absUrl(it.image)} alt={it.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          : <ShoppingCart size={16} color="#0d9488" />}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <Link href={`/marketplace/${it.slug || it.packageId}`} style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', textDecoration: 'none', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {it.name}
                        </Link>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {it.variantName ? `${it.variantName} · ` : ''}{CYCLE_BY_ID[it.billingCycle] ? tm(`cycle${it.billingCycle}`) : labelForCycle(it.billingCycle)} · {qty}×
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-primary)', whiteSpace: 'nowrap' }}>
                          {formatPrice((it.unitPrice || 0) * qty)}
                        </div>
                      </div>
                      <button type="button" className="hcDel" onClick={() => removeItem(k)} aria-label={t('remove')} title={t('remove')}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })}
                {extra > 0 && (
                  <div style={{ padding: '8px 14px', fontSize: 12, color: 'var(--text-tertiary)', textAlign: 'center' }}>
                    {t('more', { n: extra })}
                  </div>
                )}
              </div>

              <div style={{ padding: '12px 14px', borderTop: '1px solid var(--bg-secondary)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{t('subtotal')}</span>
                  <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)' }}>{formatPrice(subtotal)}</span>
                </div>
                <Link href="/cart" className="btn btn-primary" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {t('viewCart')}
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
