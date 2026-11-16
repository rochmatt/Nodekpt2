'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { api } from '../../lib/api';
import { loadMobileProductCatalog, mobileProductKey, MOBILE_PRODUCT_CATEGORIES, MOBILE_PRODUCT_SOURCES } from '../../lib/mobileCatalogSelection';
import s from '../../admin/site-design/studio.module.css';
import c from './mobile-product-selection.module.css';

export default function MobileProductSelection({ config, disabled, onChange }) {
  const t = useTranslations('siteDesign');
  const locale = useLocale();
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const source = config.mobileProductSource || 'inherit';
  const categories = config.mobileProductCategories || MOBILE_PRODUCT_CATEGORIES;
  const keys = config.mobileProductKeys || [];
  const needsCatalog = source === 'selected';
  useEffect(() => {
    if (!needsCatalog) return;
    let active = true;
    loadMobileProductCatalog(path => api.get(path)).then(rows => {
      if (active) { setCatalog(rows); setError(false); }
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [needsCatalog, retry]);
  const byKey = new Map((catalog || []).map(row => [mobileProductKey(row), row]));
  const filtered = (catalog || []).filter(row => (category === 'all' || row.kind === category)
    && `${row.name} ${row.location}`.toLocaleLowerCase(locale).includes(search.toLocaleLowerCase(locale)));
  function toggle(key) {
    if (disabled) return;
    onChange({ mobileProductKeys: keys.includes(key) ? keys.filter(value => value !== key) : [...keys, key].slice(0, 32) });
  }
  function move(index, offset) {
    const next = keys.slice();
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange({ mobileProductKeys: next });
  }
  function detail(row) {
    const hourly = row.kind === 'bare' && row.billing !== 'monthly';
    const amount = new Intl.NumberFormat(locale, { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(hourly ? row.hourlyIdr : row.priceMonthly) || 0);
    return [t(`mobileProductCategory_${row.kind}`), row.location,
      row.ramMb ? `${row.ramMb / 1024} GB RAM` : '', row.diskGb ? `${row.diskGb} GB` : '',
      `${amount} ${t(row.kind === 'proxy' ? 'mobileProductOnce' : hourly ? 'mobileProductHourly' : 'mobileProductMonthly')}`].filter(Boolean).join(' · ');
  }
  return <div data-mobile-product-selection>
    <label className={s.field}><span>{t('mobileProductSource')}</span>
      <select name="mobileProductSource" value={source} disabled={disabled} onChange={event => onChange({ mobileProductSource: event.target.value })}>
        {MOBILE_PRODUCT_SOURCES.map(value => <option key={value} value={value}>{t(`option_mobileProductSource_${value}`)}</option>)}
      </select>
    </label>
    {source === 'categories' && <fieldset className={c.fieldset} disabled={disabled}>
      <legend>{t('mobileProductCategories')}</legend>
      {MOBILE_PRODUCT_CATEGORIES.map(kind => <label className={c.check} key={kind}>
        <input type="checkbox" name="mobileProductCategories" value={kind} checked={categories.includes(kind)}
          disabled={categories.includes(kind) && categories.length === 1}
          onChange={() => onChange({ mobileProductCategories: categories.includes(kind) ? categories.filter(value => value !== kind) : [...categories, kind] })} />
        <span>{t(`mobileProductCategory_${kind}`)}</span>
      </label>)}
    </fieldset>}
    {source === 'selected' && <>
      <p className={s.hint}>{t('mobileProductSelectionHelp')}</p>
      <p className={s.hint} role="status">{t('mobileProductSelectedCount', { n: keys.length })}</p>
      {!keys.length && <p className={s.hint} role="status">{t('mobileProductChooseOne')}</p>}
      {keys.length > 0 && <ol className={c.selected} aria-label={t('mobileProductSelectedList')}>
        {keys.map((key, index) => <li key={key} data-selected-product={key}>
          <span>{byKey.get(key)?.name || (catalog && !error ? t('mobileProductUnavailable') : key)}</span>
          <div>
            <button type="button" disabled={disabled || index === 0} aria-label={t('mobileProductMoveUp', { n: index + 1 })} onClick={() => move(index, -1)}><ArrowUp size={14} /></button>
            <button type="button" disabled={disabled || index === keys.length - 1} aria-label={t('mobileProductMoveDown', { n: index + 1 })} onClick={() => move(index, 1)}><ArrowDown size={14} /></button>
            <button type="button" disabled={disabled} aria-label={t('mobileProductRemove', { n: index + 1 })} onClick={() => toggle(key)}><X size={14} /></button>
          </div>
        </li>)}
      </ol>}
      {error ? <div role="alert"><p className={s.hint}>{t('mobileProductCatalogError')}</p>
        <button type="button" disabled={disabled} onClick={() => { setError(false); setRetry(value => value + 1); }}>{t('mobileProductRetry')}</button></div>
        : !catalog ? <p className={s.hint} role="status">{t('mobileProductCatalogLoading')}</p>
          : <fieldset className={c.fieldset} disabled={disabled}>
            <legend>{t('mobileProductPicker')}</legend>
            <label className={s.field}><span>{t('mobileProductSearch')}</span><input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
            <label className={s.field}><span>{t('mobileProductFilter')}</span><select value={category} onChange={event => setCategory(event.target.value)}>
              <option value="all">{t('mobileProductAllCategories')}</option>
              {MOBILE_PRODUCT_CATEGORIES.map(kind => <option value={kind} key={kind}>{t(`mobileProductCategory_${kind}`)}</option>)}
            </select></label>
            <div className={c.results}>
              {filtered.map(row => { const key = mobileProductKey(row); return <label className={c.check} key={key}>
                <input type="checkbox" name="mobileProductKeys" value={key} checked={keys.includes(key)} disabled={!keys.includes(key) && keys.length >= 32} onChange={() => toggle(key)} />
                <span>{row.name}<small>{detail(row)}</small></span>
              </label>; })}
              {!filtered.length && <p className={s.hint}>{t('mobileProductSearchEmpty')}</p>}
            </div>
          </fieldset>}
    </>}
  </div>;
}
