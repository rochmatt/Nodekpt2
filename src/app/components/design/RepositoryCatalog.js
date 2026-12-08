'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { RyusanCard } from './repository/cards/RyusanCard';
import { ThumbnailTopBannerCard } from './repository/cards/ThumbnailTopBannerCard';
import { ThumbnailBentoGridCard } from './repository/cards/ThumbnailBentoGridCard';
import { ThumbnailCyberHudCard } from './repository/cards/ThumbnailCyberHudCard';
import { ThumbnailCleanEnterpriseCard } from './repository/cards/ThumbnailCleanEnterpriseCard';
import { ThumbnailGamingRdpCard } from './repository/cards/ThumbnailGamingRdpCard';
import { ThumbnailSplitCard } from './repository/cards/ThumbnailSplitCard';
import { ThumbnailFloatingCard } from './repository/cards/ThumbnailFloatingCard';
import { ThumbnailEcommerceCard } from './repository/cards/ThumbnailEcommerceCard';
import { Style1CyberSlate } from './repository/cards/Style1CyberSlate';
import { Style2ImmersiveBackdrop } from './repository/cards/Style2ImmersiveBackdrop';
import { Style3EnterpriseSpec } from './repository/cards/Style3EnterpriseSpec';
import { Style4CompactMarketplace } from './repository/cards/Style4CompactMarketplace';
import { useDealEndNow } from '../promo/PromoBits';
import RepositoryPromo from './RepositoryPromo';
import { hasRepositoryCards, repositoryProduct } from '../../lib/repositoryCards';
import { hasMobileCards } from '../../lib/mobileCatalog';
import { mobileCardConfig } from '../../lib/mobileCatalog';
import MobileCardPresentation from './MobileCardPresentation';
import './repository/cards/repository-cards.css';
import s from './repository-catalog.module.css';

const CARDS = {
  ryusan: RyusanCard,
  thumb_top: ThumbnailTopBannerCard,
  thumb_bento: ThumbnailBentoGridCard,
  thumb_cyber_hud: ThumbnailCyberHudCard,
  thumb_clean_ent: ThumbnailCleanEnterpriseCard,
  thumb_gaming_rdp: ThumbnailGamingRdpCard,
  thumb_split: ThumbnailSplitCard,
  thumb_floating: ThumbnailFloatingCard,
  thumb_ecommerce: ThumbnailEcommerceCard,
  style1: Style1CyberSlate,
  style2: Style2ImmersiveBackdrop,
  style3: Style3EnterpriseSpec,
  style4: Style4CompactMarketplace,
};
const RADIUS = { 8: 'rounded-lg', 16: 'rounded-2xl', 24: 'rounded-3xl' };

function Catalog({ items, config, folded = false, compactPromo = false, uniformCards = false }) {
  const router = useRouter();
  const t = useTranslations('siteDesign');
  const now = useDealEndNow(items.map(item => (item.data || item.pkg || item.region || item.card || item.plan)?.deal));
  const [visitorDark, setVisitorDark] = useState(false);
  useEffect(() => {
    const sync = () => setVisitorDark(document.documentElement.dataset.theme === 'dark');
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  if (!hasRepositoryCards(config)) return null;
  const Card = CARDS[config.desktopCardStyle];
  const dark = config.theme === 'dark' || (config.theme === 'visitor' && visitorDark);
  const desktopColumns = Number.isInteger(config.desktopColumns) && config.desktopColumns >= 1 && config.desktopColumns <= 6 ? config.desktopColumns : 'auto';
  const fixedColumns = desktopColumns !== 'auto';
  const exactColumns = fixedColumns && config.desktopColumnsMode === 'fixed';
  return <div className={`${s.catalog} ${uniformCards ? s.uniformCards : ''} ${config.desktopCardStyle === 'thumb_split' ? s.split : ''} ${fixedColumns ? s.fixedColumns : ''} ${exactColumns ? s.exactColumns : ''} ${folded ? s.folded : ''} ${hasMobileCards(config) ? s.desktopOnly : ''}`}
    data-repository-card-catalog data-repository-card-style={config.desktopCardStyle} data-repository-card-theme={dark ? 'dark' : 'light'}
    data-desktop-grid data-desktop-columns={desktopColumns} data-desktop-column-mode={exactColumns ? 'fixed' : undefined} style={{ '--repository-columns': fixedColumns ? desktopColumns : undefined }}
    role={fixedColumns ? 'region' : undefined} tabIndex={fixedColumns ? 0 : undefined} aria-label={fixedColumns ? t('desktopGridLabel') : undefined}>
    {items.map(item => {
      const product = repositoryProduct(item, config, now);
      const open = () => { if (product.href && !product.disabled) router.push(product.href); };
      return <article key={product.id} className={s.item} inert={product.disabled || undefined}
        data-repository-card={product.id} data-repository-href={product.href || ''} data-repository-price={product.rawPrice} data-repository-period={product.periodLabel}
        onErrorCapture={event => {
          if (event.target.tagName === 'IMG' && !event.target.dataset.fallback) {
            event.target.dataset.fallback = 'true'; event.target.removeAttribute('srcset'); event.target.removeAttribute('sizes'); event.target.src = product.fallbackImage;
          }
        }}>
        <div className={`nodekpt-repository-cards ${s.source}`} data-repository-card-theme={dark ? 'dark' : 'light'}>
          <Card product={product} billingPeriod="monthly" currency="IDR" onOrder={open}
            borderRadius={RADIUS[config.radius] || RADIUS[16]} accentColor={config.cardAccent || 'emerald'}
            showOrderButton={config.showOrderButton} variant={dark ? 'dark' : 'light'} discountStyle={config.discountStyle} compactPromo={compactPromo}
            promo={compactPromo && config.desktopCardStyle !== 'ryusan' ? <RepositoryPromo product={product} style={config.discountStyle} dark={dark} compact /> : undefined} />
        </div>
        {!compactPromo && config.desktopCardStyle !== 'ryusan' && <RepositoryPromo product={product} style={config.discountStyle} dark={dark} />}
        {product.href && !product.disabled && <Link data-product-link prefetch={false} href={product.href} className={s.cardLink} aria-label={product.name} />}
      </article>;
    })}
  </div>;
}

export default function RepositoryCatalog({ items, config, folded = false, surface = 'responsive', uniformCards = false }) {
  if (surface === 'mobile') return <Catalog items={items} config={mobileCardConfig(config)} folded={folded} compactPromo />;
  if (surface === 'desktop' || hasMobileCards(config)) return <Catalog items={items} config={config} folded={folded} uniformCards={uniformCards} />;
  return <>
    <div className={s.desktopOnly}><Catalog items={items} config={config} folded={folded} uniformCards={uniformCards} /></div>
    <div className={s.mobileOnly}><MobileCardPresentation config={config}><Catalog items={items} config={mobileCardConfig(config)} folded={folded} compactPromo /></MobileCardPresentation></div>
  </>;
}
