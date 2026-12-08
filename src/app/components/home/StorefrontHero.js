'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight, Check, Cloud, Globe2, Layers3, Network, Server, ShieldCheck } from 'lucide-react';
import s from './storefront.module.css';

export default function StorefrontHero({ config, stats, kinds }) {
  const t = useTranslations('homeStorefront');
  const locale = useLocale();
  const copy = config.heroCopy?.[locale] || {};
  const price = Number(kinds?.vps?.minPrice);
  const number = value => new Intl.NumberFormat(locale).format(value);
  const facts = [['products', 'factProducts'], ['sellers', 'factSellers'], ['locations', 'factLocations']];

  return <section className={s.hero} aria-labelledby="storefront-title">
    <div className={`${s.container} ${s.heroGrid}`}>
      <div className={s.heroCopy}>
        <span className={s.eyebrow}><span className={s.signal} />{t('eyebrow')}</span>
        <h1 id="storefront-title">{copy.title || <>{t('title')}<span>{t('titleAccent')}</span></>}</h1>
        <p className={s.heroDescription}>{copy.subtitle || t('description')}</p>
        <ul className={s.heroChecks}>
          {['trustProviders', 'trustPayment', 'trustControl'].map(key => <li key={key}><Check size={16} aria-hidden="true" />{t(key)}</li>)}
        </ul>
        {price > 0 && <p className={s.startingPrice}><span>{t('vpsFrom')}</span><strong>Rp {new Intl.NumberFormat('id-ID').format(price)}</strong><span>{t('perMonth')}</span></p>}
        <div className={s.heroActions}>
          <Link href={config.sections.includes('products') ? '#products' : '/marketplace'} className={`${s.button} ${s.buttonMint}`}>{t('browse')}<ArrowRight size={18} aria-hidden="true" /></Link>
          <Link href="#features" className={`${s.button} ${s.buttonGhost}`}>{t('explore')}</Link>
        </div>
        <dl className={s.facts}>
          {facts.filter(([key]) => stats[key] != null).map(([key, label]) => <div key={key}><dt>{t(label)}</dt><dd>{number(stats[key])}</dd></div>)}
        </dl>
      </div>

      <div className={s.heroVisual}>
        <div className={s.photoFrame}>
          <Image src="/design/aisle.webp" width={1000} height={558} alt={t('photoAlt')}
            sizes="(min-width: 1440px) 560px, (min-width: 1024px) 44vw, 90vw" loading="eager" fetchPriority="high" />
          <div className={s.photoCaption}><span className={s.photoMark}><Layers3 size={18} aria-hidden="true" />NodeKPT</span><span>{t('illustration')}</span></div>
        </div>
        <div className={s.visualNote}><ShieldCheck size={20} aria-hidden="true" /><span>{t('visualNote')}<strong>{t('visualNoteStrong')}</strong></span></div>
        <div className={s.controlCard}>
          <div className={s.controlHeading}><span className={s.controlLogo}><Layers3 size={18} aria-hidden="true" /></span><div><strong>{t('visualTitle')}</strong><span>{t('visualSubtitle')}</span></div></div>
          <div className={s.controlServices}>
            {[[Cloud, 'Cloud VPS'], [Server, 'Bare Metal'], [Network, 'Proxy']].map(([Icon, label]) => <span key={label}><Icon size={17} aria-hidden="true" />{label}<Check size={14} aria-hidden="true" /></span>)}
          </div>
          <div className={s.controlFooter}><Globe2 size={14} aria-hidden="true" /><span>Linux &amp; Windows</span><span>SSH / RDP</span></div>
        </div>
      </div>
    </div>
    <div className={s.heroBaseline} aria-hidden="true" />
  </section>;
}
