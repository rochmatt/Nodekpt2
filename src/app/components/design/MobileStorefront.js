'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { mobileAppearance } from '../../lib/mobileCatalog';
import { MobileStorefrontHeader } from './repository/mobile/MobileStorefrontHeader';
import { PageScaleControls } from './HomePageScale';
import './repository/mobile/repository-mobile.css';
import s from './mobile-storefront.module.css';

// A visitor's theme toggle is local to this view. A new studio revision always
// previews its own saved theme rather than retaining an earlier visitor toggle.
export function useMobileStorefront(config) {
  const [override, setOverride] = useState(null);
  const [visitorDark, setVisitorDark] = useState(false);
  const revision = config;
  useEffect(() => {
    const sync = () => setVisitorDark(document.documentElement.dataset.theme === 'dark');
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  const mobileConfig = override?.revision === revision ? { ...config, mobileTheme: override.theme } : config;
  const { dark } = mobileAppearance(mobileConfig, visitorDark);
  return { mobileConfig, dark, setTheme: theme => setOverride({ revision, theme: theme === 'navy' ? 'dark' : 'light' }) };
}

export default function MobileStorefront({ dark, setTheme, category, onCategoryChange, categories, showHeader = true, headingAs = 'h1' }) {
  const locale = useLocale();
  const labels = locale === 'id'
    ? { light: 'Terang', dark: 'Navy', lightTheme: 'Tema Terang', darkTheme: 'Tema Navy', toggleTheme: 'Ganti tema layar HP' }
    : { light: 'Light', dark: 'Navy', lightTheme: 'Light theme', darkTheme: 'Navy theme', toggleTheme: 'Toggle phone theme' };
  const Heading = headingAs;
  return <div className={`nodekpt-repository-mobile ${s.header}`} data-mobile-storefront-header>
    <Heading className={s.title}>{locale === 'id' ? 'Katalog NodeKPT' : 'NodeKPT catalog'}</Heading>
    <MobileStorefrontHeader showHeader={showHeader} effectiveLight={!dark} setThemeOverride={setTheme}
      mobileCategory={category} setMobileCategory={onCategoryChange} categories={categories} labels={labels} />
    {showHeader && <PageScaleControls />}
  </div>;
}
