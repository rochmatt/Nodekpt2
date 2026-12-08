'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowUpRight, Check, CreditCard, LayoutDashboard, Layers3, Monitor, SlidersHorizontal, Terminal } from 'lucide-react';
import s from './storefront.module.css';

export default function StorefrontFeatures() {
  const t = useTranslations('homeStorefront');
  const features = [[SlidersHorizontal, 'compare'], [CreditCard, 'payment'], [LayoutDashboard, 'manage']];
  return <section id="features" className={s.features} aria-labelledby="storefront-features">
    <div className={`${s.container} ${s.featureGrid}`}>
      <div className={s.featureIntro}>
        <span className={s.sectionLabel}>{t('featuresLabel')}</span>
        <h2 id="storefront-features">{t('featuresTitle')}</h2>
        <p>{t('featuresDescription')}</p>
        <Link href="/docs/buyer" className={s.textLink}>{t('buyerGuide')}<ArrowUpRight size={17} aria-hidden="true" /></Link>
        <div className={s.featureSignature}><Layers3 size={28} strokeWidth={1.5} aria-hidden="true" /><span>{t('featureSignature')}</span></div>
      </div>
      <ol className={s.featureList}>
        {features.map(([Icon, key], index) => <li key={key}>
          <span className={s.featureNumber}>0{index + 1}</span><span className={s.featureIcon}><Icon size={22} strokeWidth={1.6} aria-hidden="true" /></span>
          <div><h3>{t(`${key}Title`)}</h3><p>{t(`${key}Description`)}</p></div><Check size={17} className={s.featureCheck} aria-hidden="true" />
        </li>)}
      </ol>
    </div>
    <div className={`${s.container} ${s.tools}`}>
      <div><span className={s.sectionLabel}>{t('toolsLabel')}</span><h3>{t('toolsTitle')}</h3></div>
      {[[Monitor, 'winstaller', '/winstaller'], [Terminal, 'hypervisor', '/install-hypervisor']].map(([Icon, key, href]) => <Link href={href} key={key} className={s.tool}>
        <Icon size={24} strokeWidth={1.6} aria-hidden="true" /><span><strong>{t(`${key}Title`)}</strong><span>{t(`${key}Description`)}</span></span><ArrowUpRight size={20} aria-hidden="true" />
      </Link>)}
    </div>
  </section>;
}
