'use client';

import { useBranding } from './BrandingContext';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

/**
 * Brand logo — renders uploaded SVG/PNG if admin uploaded one,
 * otherwise falls back to a hex emoji + bold site name.
 *
 * Reads from BrandingContext (seeded server-side in layout.js) so the
 * first render already has the correct logo — no fetch, no flicker.
 *
 * Props:
 *  - size       : pixel height for the img (default 32)
 *  - showText   : when no logo uploaded, still render text fallback (default true)
 *  - iconStyle  : extra styles for the hex emoji fallback
 *  - textStyle  : extra styles for the text fallback
 *  - className  : passes-through
 */
export default function BrandLogo({
  size = 32,
  showText = true,
  iconStyle = {},
  textStyle = {},
  className = '',
}) {
  const branding = useBranding();
  const logoUrl = branding?.['branding.logoUrl'];
  const siteName = branding?.['branding.siteName'] || 'NodeKPT';
  const fullLogoUrl = logoUrl
    ? logoUrl.startsWith('http') ? logoUrl : `${API_BASE}${logoUrl}`
    : null;

  if (fullLogoUrl) {
    return (
      <img
        src={fullLogoUrl}
        alt={siteName}
        className={className}
        style={{
          height: size,
          maxWidth: '100%',
          width: 'auto',
          objectFit: 'contain',
          display: 'block',
        }}
      />
    );
  }

  // Fallback — hex icon + split text
  const m = siteName.match(/^([A-Za-z]+)(.*)$/);
  const left = m ? m[1] : siteName;
  const right = m ? m[2] : '';
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <span style={{ fontSize: size * 0.7, lineHeight: 1, color: 'var(--accent-primary)', ...iconStyle }}>⬡</span>
      {showText && (
        <span style={{
          fontSize: size * 0.55,
          fontWeight: 800,
          letterSpacing: '-0.02em',
          color: 'var(--text-primary)',
          ...textStyle,
        }}>
          {left}
          <span style={{ color: 'var(--accent-primary)' }}>{right}</span>
        </span>
      )}
    </span>
  );
}
