'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRight, Cloud, Cpu, Network, Server } from 'lucide-react';
import s from './storefront.module.css';

const SERVICES = [
  { key: 'vps', Icon: Cloud, name: 'Cloud VPS', href: '/marketplace?cat=vps' },
  { key: 'baremetal', Icon: Cpu, name: 'Bare Metal', href: '/marketplace/bare-metal' },
  { key: 'dedicated', Icon: Server, name: 'Dedicated Server', href: '/marketplace/dedicated' },
  { key: 'proxy', Icon: Network, name: 'Proxy', href: '/marketplace/proxy' },
];

export default function StorefrontServices({ kinds }) {
  const t = useTranslations('homeStorefront');
  return <section className={s.services} aria-labelledby="storefront-services">
    <div className={s.container}>
      <div className={s.sectionHeading}>
        <div><span className={s.sectionLabel}>{t('servicesLabel')}</span><h2 id="storefront-services">{t('servicesTitle')}</h2></div>
        <p>{t('servicesDescription')}</p>
      </div>
      <div className={s.serviceGrid}>
        {SERVICES.map(({ key, Icon, name, href }) => <Link href={href} key={key} className={s.serviceCard}>
          <span className={`${s.serviceIcon} ${s[key]}`}><Icon size={26} strokeWidth={1.6} aria-hidden="true" /></span>
          <h3>{name}</h3><p>{t(`${key}Description`)}</p>
          <span className={s.servicePrice}>{Number(kinds?.[key]?.minPrice) > 0 ? <><span>{t('from')}</span><strong>Rp {new Intl.NumberFormat('id-ID').format(kinds[key].minPrice)}</strong><small>{t(key === 'proxy' ? 'oneTime' : 'perMonth')}</small></> : <span>{t('viewOptions')}</span>}</span>
          <span className={s.serviceLink}>{t('viewPlans')}<ArrowRight size={17} aria-hidden="true" /></span>
        </Link>)}
      </div>
    </div>
  </section>;
}
