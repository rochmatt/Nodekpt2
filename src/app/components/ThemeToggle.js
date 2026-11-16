'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Sun, Moon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { isDarkReady, getPref, setPref, applyTheme } from '../lib/theme';

/**
 * Sun/Moon theme toggle, styled like the other header icon buttons.
 * Renders ONLY on dark-ready routes so an unstyled dark mode is never
 * reachable. Sits beside LanguageSwitcher in each shell.
 */
export default function ThemeToggle({ style }) {
  const pathname = usePathname();
  const t = useTranslations('common');
  const [mounted, setMounted] = useState(false);
  const [dark, setDark] = useState(false);

  // Read preference only after mount so server and first client render match
  // (both null) — no hydration mismatch.
  useEffect(() => { setMounted(true); setDark(getPref() === 'dark'); }, [pathname]);

  if (!mounted || !isDarkReady(pathname)) return null;

  function toggle() {
    const next = dark ? 'light' : 'dark';
    setPref(next);
    setDark(!dark);
    applyTheme(pathname);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? t('themeLight') : t('themeDark')}
      title={dark ? t('themeLight') : t('themeDark')}
      className="hdr-icon-btn"
      style={style}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
