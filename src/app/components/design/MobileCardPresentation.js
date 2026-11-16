'use client';

import { MOBILE_PRESENTATION_DEFAULTS, mobileCardConfig } from '../../lib/mobileCatalog';
import s from './mobile-card-presentation.module.css';

export default function MobileCardPresentation({ config, children }) {
  const fit = config.mobileThumbnailFit || MOBILE_PRESENTATION_DEFAULTS.mobileThumbnailFit;
  const ratio = config.mobileThumbnailRatio || MOBILE_PRESENTATION_DEFAULTS.mobileThumbnailRatio;
  return <div className={s.presentation} data-mobile-card-presentation data-mobile-discount-style={mobileCardConfig(config).discountStyle}
    data-mobile-thumbnail-fit={fit} data-mobile-thumbnail-ratio={ratio}
    style={{ '--mobile-thumbnail-fit': fit, '--design-ratio': ratio === 'square' ? '1' : ratio === 'model' ? undefined : '16 / 10' }}>
    {children}
  </div>;
}
