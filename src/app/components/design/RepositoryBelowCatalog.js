'use client';

import { useMemo } from 'react';
import { catalogOffers, BELOW_CONCEPTS } from '../../lib/belowCatalog';
import { useNow } from '../promo/PromoBits';
import { useRepositoryDark } from './RepositoryAppearance';
import Calculator from './below-catalog/Calculator';
import Network from './below-catalog/Network';
import OsPanel from './below-catalog/OsPanel';
import SocialProof from './below-catalog/SocialProof';
import Faq from './below-catalog/Faq';
import Promo from './below-catalog/Promo';
import s from './below-catalog.module.css';

function Content({ config, products = [], locations = [], stats = {} }) {
  const dark = useRepositoryDark(config);
  const now = useNow();
  const offers = useMemo(() => catalogOffers(products, now), [products, now]);
  const show = id => config.belowCatalogStyle === 'all_combined' || config.belowCatalogStyle === id;
  return <div className={s.root} data-below-catalog={config.belowCatalogStyle} data-below-theme={dark ? 'dark' : 'light'}>
    {show('calculator_compare') && <Calculator offers={offers} />}
    {show('network_benchmark') && <Network locations={locations} />}
    {show('os_control_panel') && <OsPanel />}
    {show('social_proof_wall') && <SocialProof stats={stats} />}
    {show('faq_sla_guarantee') && <Faq />}
    {show('promo_affiliate_cta') && <Promo offers={offers} />}
  </div>;
}
export default function RepositoryBelowCatalog(props) {
  return BELOW_CONCEPTS.includes(props.config?.belowCatalogStyle) ? <Content {...props} /> : null;
}
