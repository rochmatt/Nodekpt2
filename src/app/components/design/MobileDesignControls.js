'use client';

import { useTranslations } from 'next-intl';
import { MOBILE_CARD_STYLES, MOBILE_PRODUCT_COUNTS, MOBILE_MORE_STYLES, MOBILE_PRESENTATION_DEFAULTS } from '../../lib/mobileCatalog';
import { DISCOUNT_STYLES } from '../../lib/repositoryUpdate';
import s from '../../admin/site-design/studio.module.css';
import MobileProductSelection from './MobileProductSelection';

export default function MobileDesignControls({ config, disabled, onChange }) {
  const t = useTranslations('siteDesign');
  function change(key, value) {
    if (disabled) return;
    const patch = { [key]: value };
    if (key === 'mobileCardStyle' && value === 'two_grid_nobtn') patch.mobileOrderButton = 'hide';
    if (key === 'mobileOrderButton' && value === 'show' && config.mobileCardStyle === 'two_grid_nobtn') patch.mobileCardStyle = 'two_grid_ryusan';
    onChange(patch);
  }
  const select = (key, options) => <label className={s.field} key={key}>
    <span>{t(key)}</span>
    <select name={key} value={config[key] ?? MOBILE_PRESENTATION_DEFAULTS[key] ?? (key === 'mobileProductCount' ? 8 : 'inherit')} disabled={disabled} onChange={e => change(key, key === 'mobileProductCount' ? Number(e.target.value) : e.target.value)}>
      {options.map(value => <option value={value} key={value}>{key === 'mobileProductCount' ? t('mobileProductCountOption', { n: value }) : key === 'mobileDiscountStyle' && value !== 'inherit' ? t(`option_discountStyle_${value}`) : t(`option_${key}_${value}`)}</option>)}
    </select>
  </label>;
  return <section aria-label={t('mobilePanelLabel')} data-mobile-controls>
    <h2>{t('mobilePanelLabel')}</h2>
    {select('mobileHeaderStyle', ['inherit', 'classic', 'compact'])}
    <p className={s.hint}>{t('mobileHeaderHelp')}</p>
    {select('mobileQuickMenu', ['inherit', 'show', 'hide'])}
    <p className={s.hint}>{t('mobileQuickMenuHelp')}</p>
    {select('mobileCardStyle', ['inherit', ...MOBILE_CARD_STYLES])}
    {select('mobileTheme', ['inherit', 'light', 'dark'])}
    {select('mobileOrderButton', ['inherit', 'hide', 'show'])}
    <h3>{t('mobilePromoTitle')}</h3>
    {select('mobileDiscountStyle', ['inherit', 'none', ...DISCOUNT_STYLES])}
    <p className={s.hint}>{t('mobileDiscountHelp')}</p>
    <h3>{t('mobileThumbnailTitle')}</h3>
    {select('mobileImageSource', ['product', 'category', 'inherit'])}
    {select('mobileThumbnailFit', ['contain', 'cover'])}
    {select('mobileThumbnailRatio', ['landscape', 'square', 'model'])}
    <p className={s.hint}>{t('mobileThumbnailHelp')}</p>
    <h3>{t('mobileProductsTitle')}</h3>
    <MobileProductSelection config={config} disabled={disabled} onChange={onChange} />
    {select('mobileProductCount', MOBILE_PRODUCT_COUNTS)}
    {select('mobileMoreStyle', MOBILE_MORE_STYLES)}
    <p className={s.hint}>{t('mobileProductsHelp')}</p>
    {config.template !== 'studio' && <p role="status" className={s.hint}>{t('mobileNeedsStudio')}</p>}
    {config.mobileCardStyle === 'inherit' && <p role="status" className={s.hint}>{t('mobileInherited')}</p>}
  </section>;
}
