'use client';

import { useState, useRef, useEffect } from 'react';
import { useTranslations } from 'next-intl';

/**
 * Footer payment-methods strip — renders official brand logos from
 * /public/payment-logos/*.png. Each image is constrained to a fixed height
 * so logos with very different aspect ratios still line up cleanly.
 *
 * "+ lainnya" sits on the right and, on click, expands a popover with the
 * remaining brands so the bar stays compact without hiding information.
 */

const LOGOS = [
  { src: '/payment-logos/qris.png',      alt: 'QRIS',      height: 26 },
  { src: '/payment-logos/dana.png',      alt: 'DANA',      height: 22 },
  { src: '/payment-logos/shopeepay.png', alt: 'ShopeePay', height: 22 },
  { src: '/payment-logos/bca.png',       alt: 'BCA',       height: 26 },
  { src: '/payment-logos/bri.png',       alt: 'BRI',       height: 22 },
];

const MORE = [
  { src: '/payment-logos/gopay.png',     alt: 'GoPay',     height: 24 },
  { src: '/payment-logos/ovo.png',       alt: 'OVO',       height: 22 },
  { src: '/payment-logos/bni.png',       alt: 'BNI',       height: 22 },
];

export default function PaymentMethodsBar() {
  const t = useTranslations('footer');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function onClick(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 24,
        justifyContent: 'flex-end',
        alignItems: 'center',
        padding: '6px 0',
        width: '100%',
      }}>
        {LOGOS.map((l) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={l.src}
            src={l.src}
            alt={l.alt}
            height={l.height}
            style={{ height: l.height, width: 'auto', objectFit: 'contain', opacity: 0.95 }}
          />
        ))}
        <div ref={ref} style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-haspopup="dialog"
            aria-expanded={open}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              height: 28,
              padding: '0 14px',
              borderRadius: 999,
              background: open ? 'var(--bg-tertiary)' : 'var(--bg-primary)',
              border: '1px solid var(--border-color-hover)',
              color: 'var(--text-muted-strong)',
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: 0.1,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              transition: 'background 0.15s, border-color 0.15s',
            }}
            onMouseEnter={(e) => { if (!open) e.currentTarget.style.background = '#f1f5f9'; }}
            onMouseLeave={(e) => { if (!open) e.currentTarget.style.background = '#f8fafc'; }}
          >
            {t('paymentMore')}
          </button>
          {open && (
            <div
              role="dialog"
              style={{
                position: 'absolute',
                bottom: 'calc(100% + 8px)',
                right: 0,
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 10,
                boxShadow: '0 12px 32px rgba(15,23,42,0.16)',
                padding: '14px 16px',
                minWidth: 220,
                zIndex: 50,
              }}
            >
              <div style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: 1.5,
                color: '#94a3b8',
                textTransform: 'uppercase',
                marginBottom: 10,
              }}>
                {t('paymentOtherTitle')}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', justifyContent: 'flex-start' }}>
                {MORE.map((l) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={l.src}
                    src={l.src}
                    alt={l.alt}
                    height={l.height}
                    style={{ height: l.height, width: 'auto', objectFit: 'contain' }}
                  />
                ))}
              </div>
              <div style={{
                marginTop: 12,
                paddingTop: 10,
                borderTop: '1px solid var(--tw-slate-100)',
                fontSize: 11,
                color: '#94a3b8',
                lineHeight: 1.5,
              }}>
                {t('paymentMoreList')}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
