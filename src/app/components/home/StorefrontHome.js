'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRight, BookOpen, LifeBuoy } from 'lucide-react';
import StorefrontHero from './StorefrontHero';
import StorefrontServices from './StorefrontServices';
import StorefrontFeatures from './StorefrontFeatures';
import RepositoryBelowCatalog from '../design/RepositoryBelowCatalog';
import s from './storefront.module.css';

/** The reference-led desktop treatment for the active studio presentation. */
export default function StorefrontHome({ config, stats, locations, kinds, products, sections }) {
  const t = useTranslations('homeStorefront');
  return <main className={s.main} id="main-content" tabIndex={-1}>
    <StorefrontHero config={config} stats={stats} kinds={kinds} />
    {config.sections.includes('categories') && <StorefrontServices kinds={kinds} />}
    {config.sections.includes('products') && <div className={s.catalog} data-home-section="products">
      <div className={`${s.container} ${s.catalogEyebrow}`}><span className={s.sectionLabel}>{t('catalogLabel')}</span></div>
      {sections.products}
      <div className={s.catalogMore}><Link href="/marketplace" className={`${s.button} ${s.buttonPrimary}`}>{t('allProducts')}<ArrowRight size={17} aria-hidden="true" /></Link><p>{t('catalogNote')}</p></div>
    </div>}
    <StorefrontFeatures />
    {config.sections.includes('products') && config.belowCatalogStyle !== 'inherit' && <div className={s.recommendations}>
      <RepositoryBelowCatalog config={config} products={products} locations={locations} stats={stats} />
    </div>}
    {config.sections.filter(key => !['categories', 'products', 'benefits', 'steps'].includes(key)).map(key => <div key={key} id={key} className={s.section} data-home-section={key}>{sections[key]}</div>)}
    <section className={s.help} aria-labelledby="storefront-help">
      <div className={`${s.container} ${s.helpInner}`}>
        <div><span className={s.sectionLabel}>{t('helpLabel')}</span><h2 id="storefront-help">{t('helpTitle')}</h2><p>{t('helpDescription')}</p></div>
        <div className={s.helpActions}><Link href="/contact" className={`${s.button} ${s.buttonMint}`}><LifeBuoy size={18} aria-hidden="true" />{t('contact')}</Link><Link href="/docs" className={`${s.button} ${s.buttonGhost}`}><BookOpen size={18} aria-hidden="true" />{t('docs')}</Link></div>
      </div>
    </section>
  </main>;
}
