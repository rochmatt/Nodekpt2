'use client';
import Link from 'next/link';
import { ArrowUpRight, Cloud, Network, Server } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { catalogImage } from './SiteDesignContext';
import s from './design.module.css';

/** Presentation only: price, availability, and href come from the existing catalog. */
export default function DesignCard({ p, config, href, price, spec, location, stock, extras, promo, eager = false }) {
  const t = useTranslations('homeV2');
  const d = useTranslations('siteDesign');
  const kind = p.kind === 'proxy' ? 'proxy' : p.kind === 'bare' ? 'bare' : 'vps';
  const Icon = { vps: Cloud, proxy: Network, bare: Server }[kind];
  return (
    <article className={`${s.card} ${s[`card_${config.cardStyle}`]}`}>
      {config.thumbnails && <div className={s.thumbnail} data-mobile-thumbnail="header">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img data-product-thumbnail src={catalogImage(p, config)} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" width="800" height="600" onError={e => {
          if (!e.currentTarget.dataset.fallback) { e.currentTarget.dataset.fallback = 'true'; e.currentTarget.src = config.images[kind]; }
        }} />
        <span className={s.imageLabel}><Icon size={12} />{t(kind === 'bare' ? 'kindBare' : kind === 'proxy' ? 'kindProxy' : 'kindVps')}</span>
        {(!config.useProductImages || (!p.images?.[0]?.url && !p.image)) && <span className={s.illustration}>{d('illustration')}</span>}
      </div>}
      <div className={s.cardBody}>
        <div className={s.cardLocation}>{location}</div>
        <h3 className={s.cardTitle}><Link href={href} className={s.cardLink}>{p.name}</Link></h3>
        {config.showSpecs && spec && <p className={s.cardSpecs}>{spec}</p>}
        <div className={s.cardMeta}>{stock}{extras}</div>
        {promo}
        <div className={s.cardBottom}>
          <div className={s.price}>{price}</div>
          {config.showOrderButton && <Link href={href} className={s.order} aria-label={`${t('order')}: ${p.name}`}>
            {t('order')}<ArrowUpRight size={15} />
          </Link>}
        </div>
      </div>
    </article>
  );
}
