'use client';

import { CheckCircle2, Layers } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { BELOW_CONCEPTS } from '../../lib/belowCatalog';
import s from './below-catalog-picker.module.css';

export default function BelowCatalogPicker({ value, disabled, onChange }) {
  const t = useTranslations('belowCatalog');
  return <section className={s.picker} aria-label={t('pickerTitle')} data-below-catalog-picker>
    <div className={s.heading}><div><span className={s.kicker}><Layers size={17} />{t('pickerEyebrow')}</span><h2>{t('pickerTitle')}</h2><p>{t('pickerDescription')}</p></div>
      <span className={s.active} role="status">{t('activeMode', { mode: t(`mode_${value}`) })}</span>
    </div>
    <div className={s.grid} role="group" aria-label={t('pickerTitle')}>
      {BELOW_CONCEPTS.map(id => <button key={id} type="button" className={s.choice} aria-pressed={value === id} data-below-choice={id} disabled={disabled} onClick={() => onChange(id)}>
        <span className={s.badge}>{t(`badge_${id}`)}{value === id && <CheckCircle2 size={15} />}</span>
        <strong>{t(`mode_${id}`)}</strong><p>{t(`description_${id}`)}</p>
      </button>)}
    </div>
    <button className={s.reset} type="button" aria-pressed={value === 'inherit'} disabled={disabled} onClick={() => onChange('inherit')}>{t('mode_inherit')}</button>
  </section>;
}
