'use client';

/**
 * PublicShell — lightweight storefront chrome for guests browsing the
 * marketplace (no dashboard sidebar, no login required). Logged-in users get
 * the full DashboardLayout instead; this shell is only rendered for guests.
 *
 * Header layout:
 *   desktop (≥769px): logo · Marketplace · …cart · auth buttons
 *   mobile (≤768px):  logo · cart · hamburger
 *                     (slide-down panel: Marketplace + Login + Daftar)
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { LayoutDashboard, Menu, X, Mail, Phone, Search, ChevronDown } from 'lucide-react';
import { useAuth } from './AuthProvider';
import BrandLogo from './BrandLogo';
import ChatBell from './ChatBell';
import HeaderCart from './HeaderCart';
import LanguageSwitcher from './LanguageSwitcher';
import ThemeToggle from './ThemeToggle';

function dashPath(role) {
  // Sellers land in the Client Area by default; Seller Centre is reached via
  // the in-dashboard context switch (Shopee-style "everyone is a buyer first").
  if (role === 'ADMIN') return '/admin';
  return '/buyer';
}

export default function PublicShell({ children }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const menuTrigger = useRef(null);
  const menuPanel = useRef(null);
  const [searchQ, setSearchQ] = useState('');
  const router = useRouter();
  const t = useTranslations('nav');
  const th = useTranslations('header');
  const tps = useTranslations('publicShell');

  // Grouped nav — mirrors the front-page (HomeClient) header: a Marketplace ▾
  // dropdown for the product categories + a Tools ▾ dropdown, instead of a flat
  // row of links. Parents are still clickable; children reveal on hover.
  const navTree = [
    {
      label: t('marketplace'), href: '/marketplace',
      children: [
        { label: t('vps'), href: '/marketplace?cat=vps' },
        { label: t('proxy'), href: '/marketplace/proxy' },
        { label: t('bareMetal'), href: '/marketplace/bare-metal' },
        { label: t('dedicatedServer'), href: '/marketplace/dedicated' },
      ],
    },
    {
      label: t('tools'), href: '/winstaller',
      children: [
        { label: t('winstaller'), href: '/winstaller' },
        { label: t('installHypervisor'), href: '/install-hypervisor' },
      ],
    },
  ];

  function onSearch(e) {
    e.preventDefault();
    const q = searchQ.trim();
    router.push(q ? `/marketplace?search=${encodeURIComponent(q)}` : '/marketplace');
  }

  // Body scroll lock + close-on-resize: stop the page from drifting behind
  // the panel, and snap the panel shut when the viewport crosses past the
  // mobile breakpoint (e.g. portrait → landscape on tablet).
  useEffect(() => {
    if (!open) return;
    const trigger = menuTrigger.current;
    menuPanel.current?.querySelector('a, button')?.focus();
    const onKey = event => { if (event.key === 'Escape') { event.preventDefault(); setOpen(false); } };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onResize = () => { if (window.innerWidth > 768) setOpen(false); };
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKey);
      trigger?.focus();
      document.body.style.overflow = prev;
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary, #f8fafc)' }}>
      <style>{`
        .ps-header {
          position: sticky; top: 0; z-index: 50;
          background: var(--bg-card); border-bottom: 1px solid var(--border-color);
        }
        .ps-row {
          max-width: 1200px; margin: 0 auto;
          padding: 12px 20px;
          display: flex; align-items: center; gap: 18px;
        }
        .ps-nav      { display: flex; align-items: center; gap: 18px; }
        .ps-navLink  {
          font-size: 14px; font-weight: 600; color: var(--text-secondary);
          text-decoration: none; white-space: nowrap; transition: color .15s ease;
        }
        .ps-navLink:hover { color: var(--accent-primary); }
        /* Grouped dropdown (Marketplace ▾ / Tools ▾) — same hover-reveal pattern as
           the front-page header. Panel is a child of the trigger so hovering it keeps
           the menu open; flush top:100% leaves no dead gap. */
        .ps-navHasSub { position: relative; display: inline-flex; align-items: center; }
        .ps-navHasSub > .ps-navSub {
          position: absolute; top: 100%; left: 0; min-width: 190px;
          background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 10px;
          box-shadow: 0 10px 30px rgba(15,23,42,.12); padding: 6px;
          display: none; z-index: 100;
        }
        .ps-navHasSub:hover > .ps-navSub, .ps-navHasSub:focus-within > .ps-navSub { display: block; }
        .ps-navSubLink {
          display: block; padding: 8px 12px; border-radius: 7px;
          font-size: 13.5px; color: var(--text-secondary); text-decoration: none; white-space: nowrap;
        }
        .ps-navSubLink:hover { background: var(--tint-accent-bg); color: var(--tint-accent-fg-soft); }
        /* Utility strip (cart · theme · lang) reads as one tight group; the divider
           then gives generous separation before the account actions. */
        .ps-actions  { display: flex; align-items: center; gap: 8px; }
        .ps-divider  { flex: none; width: 1px; height: 22px; background: var(--border-color); margin: 0 4px; }
        /* grow:0 so the auto left-margin can push the field right WITHOUT collapsing it
           (flex:1 + margin-left:auto fights and shrinks the input to the icon). Basis 300,
           shrinks under pressure on narrower desktops; min-width:0 lets it shrink cleanly. */
        .ps-search   { flex: 0 1 300px; min-width: 0; margin: 0 20px 0 auto; position: relative; }
        .ps-search input {
          width: 100%; box-sizing: border-box;
          padding: 8px 12px 8px 34px; height: 36px;
          border: 1px solid var(--border-color); border-radius: 7px;
          font-size: 13px; outline: none; background: var(--bg-card); color: var(--text-primary);
          font-family: inherit;
        }
        .ps-search input::placeholder { color: var(--text-tertiary); }
        .ps-search input:focus { border-color: var(--accent-primary); box-shadow: 0 0 0 3px rgba(13,148,136,.15); }
        .ps-search svg { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: var(--text-tertiary); pointer-events: none; }
        .ps-mobileQuick { display: none; margin-left: auto; align-items: center; gap: 8px; }

        .ps-iconBtn {
          /* Naked icon — no box. Matches the chat / notification glyphs
             alongside it so the action row reads as a clean strip of icons. */
          position: relative; display: inline-flex; align-items: center; justify-content: center;
          width: 36px; height: 36px; border-radius: 7px;
          border: none; background: transparent; color: var(--text-primary);
        }
        .ps-iconBtn:hover { color: var(--accent-primary); }
        /* Match cart icon height (36px) so cart + auth buttons align on one
           neat baseline. Btn-sm padding alone yields ~32px which floats
           visually low next to the 40px icon box. */
        .ps-actions .btn-sm,
        .ps-mobileQuick .btn-sm {
          height: 36px; padding-top: 0; padding-bottom: 0;
        }
        .ps-iconBadge {
          position: absolute; top: -6px; right: -6px;
          min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px;
          background: var(--accent-primary); color: var(--text-inverse); font-size: 11px; font-weight: 700;
          display: flex; align-items: center; justify-content: center;
        }

        .ps-hamburger {
          display: flex; align-items: center; justify-content: center;
          width: 36px; height: 36px; border-radius: 7px;
          border: 1px solid var(--border-color); background: var(--bg-card); color: var(--text-primary);
          cursor: pointer;
        }

        .ps-backdrop {
          position: fixed; inset: 64px 0 0 0;
          background: rgba(15,23,42,.4); backdrop-filter: blur(2px);
          z-index: 49;
          animation: psFade .2s ease-out;
        }
        @keyframes psFade { from { opacity: 0; } to { opacity: 1; } }

        .ps-panel {
          position: absolute; top: 100%; left: 0; right: 0;
          background: var(--bg-card); border-bottom: 1px solid var(--border-color);
          box-shadow: 0 12px 32px rgba(15,23,42,.12);
          transform: translateY(-12px); opacity: 0; pointer-events: none;
          transition: transform .22s ease, opacity .22s ease;
          z-index: 50;
        }
        .ps-panel--open {
          transform: translateY(0); opacity: 1; pointer-events: auto;
        }
        .ps-panelInner {
          padding: 14px 18px 18px;
          display: flex; flex-direction: column; gap: 16px;
        }
        .ps-panelLink {
          padding: 12px 8px; font-size: .95rem; font-weight: 600;
          color: var(--text-primary); text-decoration: none;
          border-bottom: 1px solid var(--bg-secondary);
        }
        .ps-panelContact {
          display: flex; flex-direction: column; gap: 8px;
          padding-top: 12px; border-top: 1px solid var(--bg-secondary);
        }
        .ps-panelContactLabel {
          font-size: 10px; color: var(--text-tertiary); font-weight: 700;
          letter-spacing: .6px; margin-bottom: 2px;
        }
        .ps-panelContactRow {
          display: inline-flex; align-items: center; gap: 8px;
          padding: 8px 10px; font-size: 13px; color: var(--text-primary);
          text-decoration: none;
          background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: 8px;
        }
        .ps-panelContactRow:hover {
          background: var(--tint-accent-bg); border-color: var(--accent-primary); color: var(--tint-accent-fg-soft);
        }

        .ps-panelAuth {
          display: flex; flex-direction: column; gap: 8px;
          padding-top: 12px; border-top: 1px solid var(--bg-secondary);
        }
        .ps-panelAuth .btn {
          width: 100%; justify-content: center;
        }

        @media (max-width: 768px) {
          .ps-nav, .ps-actions, .ps-search { display: none; }
          .ps-mobileQuick { display: flex; }
          .ps-row { padding: 12px 16px; gap: 12px; }
        }
        @media (min-width: 769px) {
          .ps-backdrop, .ps-panel { display: none; }
        }
        @media (max-width: 380px) {
          .ps-row { padding: 10px 12px; }
          .ps-mobileQuick { gap: 6px; }
        }
      `}</style>

      <header className="ps-header">
        <a href="#public-content" className="skip-link">{tps('skipContent')}</a>
        <div className="ps-row">
          <Link href="/" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }} onClick={close}>
            <BrandLogo size={34} />
          </Link>

          {/* Desktop nav — grouped dropdowns (Marketplace ▾ / Tools ▾), matching
              the front-page header. Parent links navigate; children reveal on hover. */}
          <nav className="ps-nav" aria-label="Primary">
            {navTree.map((it) => (
              it.children && it.children.length ? (
                <div key={it.label} className="ps-navHasSub">
                  <Link href={it.href} className="ps-navLink" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    {it.label}<ChevronDown size={13} />
                  </Link>
                  <div className="ps-navSub">
                    {it.children.map((c) => (
                      <Link key={c.href + c.label} href={c.href} className="ps-navSubLink" onClick={close}>{c.label}</Link>
                    ))}
                  </div>
                </div>
              ) : (
                <Link key={it.label} href={it.href} className="ps-navLink">{it.label}</Link>
              )
            ))}
          </nav>

          {/* Search — desktop only. Submitting bounces to the marketplace with
              ?search= so existing filter logic picks it up. */}
          <form onSubmit={onSearch} className="ps-search" role="search">
            <Search size={15} />
            <input
              type="search"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={tps('searchPh')}
              aria-label={tps('searchAria')}
            />
          </form>

          {/* Desktop actions */}
          <div className="ps-actions">
            {user && <ChatBell user={user} />}
            <HeaderCart iconClassName="ps-iconBtn" badgeClassName="ps-iconBadge" ariaLabel="Keranjang" />
            <ThemeToggle />
            <LanguageSwitcher />
            <span className="ps-divider" aria-hidden="true" />
            {user ? (
              <Link href={dashPath(user.role)} className="btn btn-primary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <LayoutDashboard size={15} /> {t('dashboard')}
              </Link>
            ) : (
              <>
                <Link href="/auth/login"    className="btn btn-secondary btn-sm">{th('login')}</Link>
                <Link href="/auth/register" className="btn btn-primary btn-sm">{th('register')}</Link>
              </>
            )}
          </div>

          {/* Mobile: cart + hamburger always visible. Profile/dashboard button
              lives in the slide-down panel so the row stays tight. */}
          <div className="ps-mobileQuick">
            {user && <ChatBell user={user} />}
            <HeaderCart iconClassName="ps-iconBtn" badgeClassName="ps-iconBadge" ariaLabel="Keranjang" />
            <button
              type="button"
              ref={menuTrigger}
              className="ps-hamburger"
              aria-controls="public-mobile-menu"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? tps('closeMenu') : tps('openMenu')}
              aria-expanded={open}
            >
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {open && <div className="ps-backdrop" onClick={close} aria-hidden="true" />}
        <div id="public-mobile-menu" ref={menuPanel} inert={!open} className={`ps-panel ${open ? 'ps-panel--open' : ''}`}>
          <div className="ps-panelInner">
            <Link href="/marketplace" className="ps-panelLink" onClick={close}>{t('marketplace')}</Link>
            <Link href="/marketplace/proxy" className="ps-panelLink" onClick={close}>{t('proxy')}</Link>
            <Link href="/marketplace/bare-metal" className="ps-panelLink" onClick={close}>{t('bareMetal')}</Link>
            <Link href="/marketplace/dedicated" className="ps-panelLink" onClick={close}>{t('dedicatedServer')}</Link>
            <Link href="/winstaller" className="ps-panelLink" onClick={close}>{t('winstaller')}</Link>
            <Link href="/install-hypervisor" className="ps-panelLink" onClick={close}>{t('installHypervisor')}</Link>
            <Link href="/contact"    className="ps-panelLink" onClick={close}>{t('contact')}</Link>
            <Link href="/about"      className="ps-panelLink" onClick={close}>{t('about')}</Link>

            <div className="ps-panelLang" style={{ padding: '6px 0' }}>
              <LanguageSwitcher />
            </div>

            {/* Surface support contact directly in the panel so a user who
                opened the menu specifically for help finds it immediately. */}
            <div className="ps-panelContact">
              <div className="ps-panelContactLabel">{th('needHelp')}</div>
              <a href="mailto:support@nodekpt.com" className="ps-panelContactRow" onClick={close}>
                <Mail size={14} /> support@nodekpt.com
              </a>
              <a href="tel:+6287778678031" className="ps-panelContactRow" onClick={close}>
                <Phone size={14} /> +62 877-7867-8031
              </a>
            </div>

            <div className="ps-panelAuth">
              {user ? (
                <Link href={dashPath(user.role)} className="btn btn-primary btn-md" onClick={close} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <LayoutDashboard size={15} /> {t('dashboard')}
                </Link>
              ) : (
                <>
                  <Link href="/auth/login"    className="btn btn-secondary btn-md" onClick={close}>{th('login')}</Link>
                  <Link href="/auth/register" className="btn btn-primary btn-md"   onClick={close}>{th('register')}</Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main id="public-content" tabIndex={-1} style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 20px' }}>
        {children}
      </main>
    </div>
  );
}

