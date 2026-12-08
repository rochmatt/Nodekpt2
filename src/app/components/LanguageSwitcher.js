'use client';

import { useState, useRef, useEffect, useTransition, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Globe, Check, ChevronDown, X } from 'lucide-react';
import styles from './LanguageSwitcher.module.css';

const OPTIONS = [
  { code: 'en', chip: 'GB', labelKey: 'english' },
  { code: 'id', chip: 'ID', labelKey: 'indonesian' },
];

const COOKIE_NAME = 'NEXT_LOCALE';
const ONE_YEAR = 60 * 60 * 24 * 365;

export default function LanguageSwitcher() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('languageSwitcher');
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isPending, startTransition] = useTransition();
  const ref = useRef(null);

  // Detect mobile viewport once, listen for width changes. Mobile → bottom
  // sheet; desktop → dropdown menu.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(max-width: 768px)');
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  // Desktop only — close on outside click.
  useEffect(() => {
    if (isMobile) return undefined;
    function onClick(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [isMobile]);

  // Escape closes the sheet on mobile + lock body scroll while open.
  useEffect(() => {
    if (!open || !isMobile) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, isMobile]);

  const choose = useCallback((code) => {
    setOpen(false);
    if (code === locale) return;
    // eslint-disable-next-line react-hooks/immutability -- document.cookie is a browser API
    document.cookie = `${COOKIE_NAME}=${code}; path=/; max-age=${ONE_YEAR}; SameSite=Lax`;
    startTransition(() => {
      router.refresh();
    });
  }, [locale, router]);

  const current = OPTIONS.find((o) => o.code === locale) || OPTIONS[0];

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`${t('label')}: ${current.code.toUpperCase()}`}
        aria-haspopup={isMobile ? 'dialog' : 'menu'}
        aria-expanded={open}
        disabled={isPending}
        className="hdr-icon-btn is-text"
        style={{ opacity: isPending ? 0.6 : 1 }}
      >
        <Globe size={15} />
        {/* On mobile the trigger keeps just the globe (matches the header
            screenshot); desktop still shows the code + chevron. */}
        {!isMobile && (
          <>
            <span style={{ textTransform: 'uppercase', fontWeight: 600, letterSpacing: 0.3 }}>{current.code}</span>
            <ChevronDown size={15} strokeWidth={2.5} style={{ marginLeft: 2, transition: 'transform 0.15s', transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }} />
          </>
        )}
      </button>

      {/* Desktop dropdown */}
      {open && !isMobile && (
        <div
          role="menu"
          style={{
            position: 'absolute', right: 0, top: 'calc(100% + 6px)',
            background: 'var(--bg-card)', border: '1px solid var(--border-color, #e2e8f0)',
            borderRadius: 8, minWidth: 200, padding: 6,
            boxShadow: '0 12px 28px rgba(15,23,42,0.12)',
            zIndex: 100,
          }}
        >
          {OPTIONS.map((opt) => {
            const active = opt.code === locale;
            return (
              <button
                key={opt.code}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => choose(opt.code)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  width: '100%', padding: '8px 10px',
                  background: active ? 'var(--bg-tertiary)' : 'transparent',
                  border: 'none', borderRadius: 6,
                  cursor: 'pointer', color: 'var(--text-primary, #0f172a)',
                  fontSize: 13, textAlign: 'left',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = 'var(--bg-tertiary)'; }}
                onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = 'transparent'; }}
              >
                <span className={styles.chip} style={{ minWidth: 30 }}>{opt.chip}</span>
                <span style={{ flex: 1 }}>{t(opt.labelKey)}</span>
                {active && <Check size={14} color="var(--accent-primary, #0d9488)" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Mobile bottom sheet — rendered via portal into document.body so it
          escapes any header/sticky stacking context and reliably paints on
          top of the floating bottom bar (which also lives on <body>). */}
      {open && isMobile && typeof document !== 'undefined' && createPortal(
        <>
          <div className={styles.overlay} onClick={() => setOpen(false)} role="presentation" />
          <div
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="lang-sheet-title"
          >
            <span className={styles.handle} aria-hidden="true" />
            <div className={styles.head}>
              <h2 id="lang-sheet-title" className={styles.title}>{t('chooseTitle')}</h2>
              <button
                type="button"
                className={styles.close}
                onClick={() => setOpen(false)}
                aria-label={t('close')}
              >
                <X size={16} strokeWidth={2} />
              </button>
            </div>
            <div className={styles.sublabel}>{t('label')}</div>
            <div className={styles.list}>
              {OPTIONS.map((opt) => {
                const active = opt.code === locale;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={() => choose(opt.code)}
                    className={`${styles.item} ${active ? styles.itemActive : ''}`}
                  >
                    <span className={styles.chip}>{opt.chip}</span>
                    <span className={styles.itemLabel}>{t(opt.labelKey)}</span>
                    {active && <Check size={18} className={styles.itemCheck} strokeWidth={2.5} />}
                  </button>
                );
              })}
            </div>
          </div>
        </>,
        document.body,
      )}
    </div>
  );
}
