'use client';

/**
 * Header context switch for the "1 account, 2 contexts" model.
 *
 *   - In the Seller Centre (portal='SELLER')  → "Buyer Mode"  → /buyer
 *   - In the Client Area  (portal='BUYER'):
 *       · user can sell (SELLER/ADMIN)         → "Seller Centre" → /seller
 *       · pure buyer                            → "Start Selling" → /buyer/become-seller
 *   - Admin console (portal='ADMIN')            → nothing (returns null)
 *
 * Plain <Link> is enough: a SELLER/ADMIN already passes both the /buyer and
 * /seller route guards, so client navigation re-mounts the target route-group
 * layout (fresh /api/auth/me) without a hard reload. A hard reload is only
 * needed on an actual role CHANGE, which the become-seller page handles itself.
 */
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Store, ShoppingBag, Handshake } from 'lucide-react';
import { setPortalPref } from '../lib/portalPref';

export default function ContextSwitch({ portal, canSell }) {
  const t = useTranslations('header');
  if (portal === 'ADMIN') return null;

  let href;
  let label;
  let Icon;
  let primary;
  if (portal === 'SELLER') {
    href = '/buyer'; label = t('buyerMode'); Icon = ShoppingBag; primary = false;
  } else if (canSell) {
    href = '/seller'; label = t('sellerCentre'); Icon = Store; primary = true;
  } else {
    href = '/buyer/become-seller'; label = t('startSelling'); Icon = Handshake; primary = true;
  }

  return (
    <>
      <Link
        href={href}
        onClick={() => { if (href === '/seller') setPortalPref('SELLER'); else if (href === '/buyer') setPortalPref('BUYER'); }}
        className="ctxSwitch" data-primary={primary ? '1' : '0'} title={label}
      >
        <Icon size={16} strokeWidth={1.9} />
        <span className="ctxSwitchLabel">{label}</span>
      </Link>
      <style>{`
        .ctxSwitch {
          display: inline-flex; align-items: center; gap: 7px;
          padding: 7px 13px; border-radius: 7px; font-size: 13px; font-weight: 600;
          text-decoration: none; white-space: nowrap; transition: all .14s ease;
          border: 1px solid var(--border-color); color: var(--tw-slate-700); background: var(--bg-card);
        }
        .ctxSwitch:hover { background: var(--bg-primary); border-color: var(--border-color-hover); }
        .ctxSwitch[data-primary="1"] { border-color: var(--tint-accent-line); background: var(--tint-accent-bg); color: var(--tint-accent-fg); }
        .ctxSwitch[data-primary="1"]:hover { background: var(--tint-accent-bd); border-color: #5eead4; }
        @media (max-width: 768px) {
          .ctxSwitchLabel { display: none; }
          /* Icon-only on mobile, but keep a ≥40px square tap target. */
          .ctxSwitch { padding: 0; min-width: 40px; min-height: 40px; justify-content: center; }
        }
      `}</style>
    </>
  );
}
