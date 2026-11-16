'use client';

import { useEffect, useState } from 'react';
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
import { useNow } from '../promo/PromoBits';
import RepositoryPromo from './RepositoryPromo';
import { hasRepositoryCards, repositoryProduct } from '../../lib/repositoryCards';
import { hasMobileCards } from '../../lib/mobileCatalog';
import { mobileCardConfig } from '../../lib/mobileCatalog';
import MobileCardPresentation from './MobileCardPresentation';
import './repository/cards/repository-cards.css';
import s from './repository-catalog.module.css';
import CompareToggle from '../CompareToggle';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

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

function Catalog({ items, config, folded = false, compactPromo = false, uniformCards = false, showCompare = false }) {
  const router = useRouter();
  const t = useTranslations('siteDesign');
  const mt = useTranslations('marketplace');
  const now = useNow();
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
      return <article key={product.id} className={s.item} role={showCompare && item.kind === 'pkg' ? undefined : 'link'} tabIndex={product.disabled || (showCompare && item.kind === 'pkg') ? undefined : 0}
        aria-label={product.name} aria-disabled={product.disabled || undefined} inert={product.disabled || undefined}
        data-repository-card={product.id} data-repository-href={product.href || ''} data-repository-price={product.rawPrice} data-repository-period={product.periodLabel}
        onKeyDown={event => { if (event.target === event.currentTarget && event.key === 'Enter') { event.preventDefault(); open(); } }}
        onErrorCapture={event => {
          if (event.target.tagName === 'IMG' && !event.target.dataset.fallback) {
            event.target.dataset.fallback = 'true'; event.target.src = product.fallbackImage;
          }
        }}>
        <div className={`nodekpt-repository-cards ${s.source}`} data-repository-card-theme={dark ? 'dark' : 'light'}>
          <Card product={product} billingPeriod="monthly" currency="IDR" onOrder={open}
            borderRadius={RADIUS[config.radius] || RADIUS[16]} accentColor={config.cardAccent || 'emerald'}
            showOrderButton={config.showOrderButton} variant={dark ? 'dark' : 'light'} discountStyle={config.discountStyle} compactPromo={compactPromo}
            promo={compactPromo && config.desktopCardStyle !== 'ryusan' ? <RepositoryPromo product={product} style={config.discountStyle} dark={dark} compact /> : undefined} />
        </div>
        {showCompare && item.kind === 'pkg' && <div data-catalog-compare className="nk:flex nk:flex-wrap nk:items-center nk:justify-between nk:gap-1"><Button asChild variant="link" size="sm"><Link href={product.href}>{mt('viewDetailsShort')}</Link></Button><CompareToggle product={item.pkg} /></div>}
        {!compactPromo && config.desktopCardStyle !== 'ryusan' && <RepositoryPromo product={product} style={config.discountStyle} dark={dark} />}
      </article>;
    })}
  </div>;
}

export default function RepositoryCatalog({ items, config, folded = false, surface = 'responsive', uniformCards = false, showCompare = false }) {
  if (surface === 'mobile') return <Catalog items={items} config={mobileCardConfig(config)} folded={folded} compactPromo showCompare={showCompare} />;
  if (surface === 'desktop' || hasMobileCards(config)) return <Catalog items={items} config={config} folded={folded} uniformCards={uniformCards} showCompare={showCompare} />;
  return <>
    <div className={s.desktopOnly}><Catalog items={items} config={config} folded={folded} uniformCards={uniformCards} showCompare={showCompare} /></div>
    <div className={s.mobileOnly}><MobileCardPresentation config={config}><Catalog items={items} config={mobileCardConfig(config)} folded={folded} compactPromo showCompare={showCompare} /></MobileCardPresentation></div>
  </>;
}
