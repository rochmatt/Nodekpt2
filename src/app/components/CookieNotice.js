'use client';

/**
 * One-time cookie notice on public pages that load the Meta Pixel (Meta's Business
 * Tools terms ask for a notice on each such page, linking to how data is used and how
 * to opt out — the Privacy Policy). Notice only: tracking does not wait for a click.
 *
 * Dismissal is a per-browser convenience in localStorage (falls back to memory when
 * storage is blocked). The server snapshot says "dismissed", so the server HTML never
 * contains the bar and hydration cannot mismatch; it appears right after hydration.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Cookie } from 'lucide-react';
import styles from './CookieNotice.module.css';

const KEY = 'nodekpt:cookieNotice';
const EVENT = 'nodekpt:cookie-notice';
let dismissedInMemory = false;

function subscribe(onChange) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

function getSnapshot() {
  if (dismissedInMemory) return true;
  try { return window.localStorage.getItem(KEY) === '1'; } catch { return false; }
}

const getServerSnapshot = () => true;

function dismiss() {
  dismissedInMemory = true;
  try { window.localStorage.setItem(KEY, '1'); } catch { /* private mode: memory only */ }
  window.dispatchEvent(new Event(EVENT));
}

export default function CookieNotice() {
  const t = useTranslations('cookieNotice');
  const dismissed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const barRef = useRef(null);
  useEffect(() => {
    if (dismissed || !barRef.current) return;
    const bar = barRef.current;
    const sync = () => document.documentElement.style.setProperty('--cookie-notice-height', `${Math.ceil(bar.getBoundingClientRect().height)}px`);
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(bar);
    return () => { observer.disconnect(); document.documentElement.style.removeProperty('--cookie-notice-height'); };
  }, [dismissed]);
  if (dismissed) return null;
  return (
    <div ref={barRef} data-cookie-notice className={styles.bar} role="region" aria-label={t('label')}>
      <Cookie size={18} className={styles.icon} aria-hidden="true" />
      <p className={styles.text}>
        {t('text')}{' '}
        <Link href="/legal/privacy" className={styles.link}>{t('more')}</Link>
      </p>
      <button type="button" className={styles.ok} onClick={dismiss}>{t('ok')}</button>
    </div>
  );
}
