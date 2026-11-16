'use client';

/**
 * QuickMenu — mobile/tablet primary-nav access (Lovable pattern). A prominent
 * "Quick Menu" bar sits under the InfoTicker; tapping it opens a bottom sheet
 * with the nav rendered as icon tiles. Replaces the old hamburger panel.
 *
 * Nav data comes from the admin-managed navTree (getNav → toNavTree), so it
 * stays in sync with the header's desktop nav. Hidden on desktop via CSS.
 */
import { useState, useEffect, useCallback, useRef, useId } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import {
  Menu, ChevronUp, Store, Wrench, Sparkles, Handshake,
  Cloud, Server, Network, Download, Monitor, Layers, X,
} from 'lucide-react';
import { useBranding } from './BrandingContext';
import { getNav, toNavTree } from '../lib/siteContent';
import styles from './QuickMenu.module.css';

// Best-effort icon per nav label — keeps the sheet visual like Lovable without
// requiring the admin nav to carry icons.
function iconFor(label) {
  const s = (label || '').toLowerCase();
  if (s.includes('vps') || s.includes('cloud')) return Cloud;
  if (s.includes('bare') || s.includes('metal') || s.includes('dedicated')) return Server;
  if (s.includes('proxy')) return Network;
  if (s.includes('winstaller') || s.includes('windows')) return Download;
  if (s.includes('hypervisor') || s.includes('install')) return Monitor;
  if (s.includes('market')) return Store;
  if (s.includes('tool')) return Wrench;
  if (s.includes('feature')) return Sparkles;
  if (s.includes('seller') || s.includes('become')) return Handshake;
  return Layers;
}

export default function QuickMenu() {
  const branding = useBranding();
  const locale = useLocale();
  const t = useTranslations('landing');
  const tc = useTranslations('common');
  const navTree = toNavTree(getNav(branding, locale));
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const sheetRef = useRef(null);
  const sheetId = useId();

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return undefined;
    const sheet = sheetRef.current;
    const trigger = triggerRef.current;
    const focusable = () => Array.from(sheet.querySelectorAll('a[href], button:not([disabled])'));
    focusable()[0]?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key !== 'Tab') return;
      const targets = focusable();
      const first = targets[0], last = targets[targets.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    const onResize = () => { if (window.matchMedia('(min-width: 769px)').matches) close(); };
    window.addEventListener('resize', onResize);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      trigger?.focus({ preventScroll: true });
    };
  }, [open, close]);

  return (
    <section className={`${styles.wrap} ${open ? styles.wrapOpen : ''}`} aria-label={t('quickMenu')}>
      <div className="container">
        <button ref={triggerRef} aria-controls={open ? sheetId : undefined} aria-haspopup="dialog" type="button" className={styles.trigger} onClick={() => setOpen(true)} aria-expanded={open}>
          <span className={styles.triggerLeft}>
            <span className={styles.triggerIcon}><Menu size={18} strokeWidth={2} /></span>
            <span className={styles.triggerLabel}>{t('quickMenu')}</span>
          </span>
          <span className={styles.triggerRight}>
            <span className={styles.triggerHint}>{t('quickMenuTap')}</span>
            <ChevronUp size={16} className={open ? styles.chevronOpen : ''} />
          </span>
        </button>
      </div>

      {open && (
        <>
          <div className={styles.overlay} onClick={close} role="presentation" />
          <div ref={sheetRef} id={sheetId} className={styles.sheet} role="dialog" aria-modal="true" aria-label={t('quickMenu')}>
            <div className={styles.sheetHead}>
              <span className={styles.handle} aria-hidden="true" />
              <div className={styles.sheetTitleRow}>
                <span className={styles.sheetTitle}>{t('quickMenu')}</span>
                <button type="button" className={styles.sheetClose} onClick={close} aria-label={tc('close')}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <nav className={styles.nav}>
              {navTree.map((item) => {
                const GroupIcon = iconFor(item.label);
                if (item.children && item.children.length) {
                  return (
                    <div key={item.href + item.label} className={styles.group}>
                      <div className={styles.groupLabel}>
                        <GroupIcon size={15} strokeWidth={2} />
                        {item.label}
                      </div>
                      <div className={`${styles.grid} ${item.children.length >= 3 ? styles.grid3 : styles.grid2}`}>
                        {item.children.map((c) => {
                          const CIcon = iconFor(c.label);
                          return (
                            <Link key={c.href + c.label} href={c.href} onClick={close} className={styles.tile}>
                              <span className={styles.tileIcon}><CIcon size={20} strokeWidth={1.8} /></span>
                              <span className={styles.tileLabel}>{c.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  );
                }
                return (
                  <Link key={item.href + item.label} href={item.href} onClick={close} className={styles.row}>
                    <span className={styles.rowIcon}><GroupIcon size={20} strokeWidth={1.8} /></span>
                    <span className={styles.rowLabel}>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </>
      )}
    </section>
  );
}
