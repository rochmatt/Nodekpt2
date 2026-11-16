'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { MobileTwoGridRyusanCard, MobileTwoGridNoButtonCard, MobileTwoGridCyberCard, MobileTwoGridEcommerceCard, MobileTwoGridSlateCard, MobileTwoGridScarcityCard } from './repository/mobile/MobileTwoGridCards';
import { MobileTapRowCard } from './repository/mobile/MobileTapRowCard';
import { MobileBentoCard } from './repository/mobile/MobileBentoCard';
import { MobileSwipeCard } from './repository/mobile/MobileSwipeCard';
import { MobileQuickAddCard } from './repository/mobile/MobileQuickAddCard';
import { useNow } from '../promo/PromoBits';
import RepositoryPromo from './RepositoryPromo';
import { hasMobileCards, mobileProduct, mobileAppearance, mobileCardConfig } from '../../lib/mobileCatalog';
import MobileCardPresentation from './MobileCardPresentation';
import './repository/mobile/repository-mobile.css';
import s from './mobile-catalog.module.css';
import CompareToggle from '../CompareToggle';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

const CARDS = { two_grid_ryusan: MobileTwoGridRyusanCard, two_grid_nobtn: MobileTwoGridNoButtonCard, two_grid_cyber: MobileTwoGridCyberCard, two_grid_ecom: MobileTwoGridEcommerceCard, two_grid_slate: MobileTwoGridSlateCard, two_grid_scarcity: MobileTwoGridScarcityCard, tap_row: MobileTapRowCard, bento: MobileBentoCard, swipe: MobileSwipeCard, quick_add: MobileQuickAddCard };
export default function MobileCatalog({ items, config, folded = false, showCompare = false }) {
  const router = useRouter();
  const mt = useTranslations('marketplace');
  const now = useNow();
  const [visitorDark, setVisitorDark] = useState(false);
  useEffect(() => {
    const sync = () => setVisitorDark(document.documentElement.dataset.theme === 'dark');
    sync(); const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  if (!hasMobileCards(config)) return null;
  const style = config.mobileCardStyle, Card = CARDS[style];
  const { dark, showOrderButton } = mobileAppearance(config, visitorDark);
  const presentation = mobileCardConfig(config);
  return <MobileCardPresentation config={config}><div className={`nodekpt-repository-mobile ${s.catalog} ${style.startsWith('two_grid') ? s.twoGrid : style === 'swipe' ? s.swipe : s.oneColumn} ${style === 'bento' ? s.bento : ''} ${folded && style !== 'swipe' ? s.folded : ''}`} data-mobile-style={style} data-mobile-theme={dark ? 'dark' : 'light'}>
    {items.map(item => {
      const product = mobileProduct(item, presentation, now);
      const open = () => { if (product.href && !product.disabled) router.push(product.href); };
      return <article key={product.id} data-mobile-card={product.id} data-mobile-href={product.href || ''} data-mobile-price={product.rawPrice} data-mobile-period={product.periodLabel}
        className={s.item} role={showCompare && item.kind === 'pkg' ? undefined : 'link'} tabIndex={product.disabled || (showCompare && item.kind === 'pkg') ? undefined : 0} aria-label={product.name} aria-disabled={product.disabled || undefined} inert={product.disabled || undefined}
        onKeyDown={e => { if (e.target === e.currentTarget && e.key === 'Enter') { e.preventDefault(); open(); } }}
        onErrorCapture={e => { if (e.target.tagName === 'IMG' && !e.target.dataset.fallback) { e.target.dataset.fallback = 'true'; e.target.src = product.fallbackImage; } }}>
        <Card product={product} billingPeriod="monthly" currency="IDR" onOrder={open} showOrderButton={showOrderButton} variant={dark ? 'dark' : 'light'}
          promo={<RepositoryPromo product={product} style={presentation.discountStyle} dark={dark} compact />} />
        {showCompare && item.kind === 'pkg' && <div data-catalog-compare className="nk:flex nk:flex-wrap nk:items-center nk:justify-between nk:gap-1"><Button asChild variant="link" size="sm"><Link href={product.href}>{mt('viewDetailsShort')}</Link></Button><CompareToggle product={item.pkg} /></div>}
      </article>;
    })}
  </div></MobileCardPresentation>;
}
