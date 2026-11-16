'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight, Cloud, Server, Network, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import s from './storefrontHero.module.css';

const SERVICES = [
  { key: 'vps', Icon: Cloud, label: 'qVps', desc: 'railVpsDesc', href: '/marketplace?cat=vps' },
  { key: 'dedicated', Icon: Server, label: 'qDedicated', desc: 'railDedicatedDesc', href: '/marketplace/dedicated' },
  { key: 'proxy', Icon: Network, label: 'qProxy', desc: 'railProxyDesc', href: '/marketplace/proxy' },
];

/** Presentation only: counts and minimum prices come from the existing SSR feed. */
export default function StorefrontHero({ config, stats = {}, kinds, compact = false, catalogAnchor = '#products' }) {
  const t = useTranslations('homeV2');
  const d = useTranslations('siteDesign');
  const locale = useLocale();
  const copy = config?.heroCopy?.[locale] || {};
  const fmt = n => new Intl.NumberFormat(locale).format(n);
  return <section className={`${s.hero} ${compact ? s.compact : ''}`} data-ui-refresh="home">
    <div className={s.inner}>
      <div className={s.copy}>
        <Badge className="nk:bg-accent nk:text-accent-foreground nk:border-transparent"><Globe size={14} aria-hidden="true" />NodeKPT / {d('heroEyebrow')}</Badge>
        <h1>{copy.title || <>{t('heroTitle1')} <span>{t('heroTitle2')}</span></>}</h1>
        <p className={s.description}>{copy.subtitle || t('heroSubPlain')}</p>
        <div className={s.actions}>
          <Button asChild size="lg" className="nk:min-h-[calc(48px/var(--ui-page-scale,1))]"><Link href="/marketplace">{t('productsAll')}<ArrowRight aria-hidden="true" /></Link></Button>
          <Button asChild variant="outline" size="lg" className="nk:min-h-[calc(48px/var(--ui-page-scale,1))]"><a href={compact ? '#mobile-catalog-products' : catalogAnchor}>{d('searchLabel')}</a></Button>
        </div>
        {!compact && <dl className={s.facts}>
          {[['products', 'statProducts'], ['sellers', 'statSellers'], ['locations', 'statLocations']].filter(([key]) => stats[key] != null).map(([key, label]) => <div key={key}><dt>{t(label)}</dt><dd>{fmt(stats[key])}</dd></div>)}
        </dl>}
      </div>
      {!compact && <Card className={s.services}>
        <div className={s.servicesHeader}><span>01 / {t('productsAll')}</span><Globe size={17} aria-hidden="true" /></div>
        {SERVICES.map(({ key, Icon, label, desc, href }, index) => <Link href={href} className={s.service} key={key}>
          <span className={s.icon}><Icon size={22} aria-hidden="true" /></span>
          <div><span className={s.serviceNumber}>0{index + 1}</span><h2>{t(label)}</h2><p>{t(desc)}</p>
            {Number(kinds?.[key]?.minPrice) > 0 && <span className={s.price}>{t('priceFrom')} <strong>Rp {new Intl.NumberFormat('id-ID').format(kinds[key].minPrice)}</strong></span>}
          </div><ArrowRight size={18} className={s.arrow} aria-hidden="true" />
        </Link>)}
      </Card>}
    </div>
  </section>;
}
