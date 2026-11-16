'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight, BadgeCheck, Calculator as CalculatorIcon } from 'lucide-react';
import { recommendOffer, WORKLOADS } from '../../../lib/belowCatalog';
import { Panel, OfferPrice, Tabs } from './shared';
import s from '../below-catalog.module.css';

export default function Calculator({ offers }) {
  const t = useTranslations('belowCatalog');
  const locale = useLocale();
  const format = value => typeof value === 'number' ? value.toLocaleString(locale, { maximumFractionDigits: 2 }) : value ?? '—';
  const [workload, setWorkload] = useState('website');
  const [scale, setScale] = useState(1);
  const [billing, setBilling] = useState('monthly');
  const [budget, setBudget] = useState(500000);
  const [compareKey, setCompareKey] = useState('');
  const recommended = recommendOffer(offers, { workload, scale, billing, budget });
  const comparisons = offers.filter(o => o.key !== recommended?.key && o.billing === (workload === 'proxy' ? 'once' : billing));
  const compare = comparisons.find(o => o.key === compareKey) || comparisons[0];
  const fields = ['seller', 'cpu', 'ramGb', 'diskGb', 'location'];
  return <Panel id="calculator_compare" Icon={CalculatorIcon}>
    <div className={s.twoColumns}>
      <div className={s.stack}>
        <h3>{t('chooseWorkload')}</h3>
        <div className={s.workloads}>{Object.keys(WORKLOADS).map(id => <button key={id} type="button" aria-pressed={workload === id} onClick={() => setWorkload(id)}><strong>{t(`workload_${id}`)}</strong><span>{t(`workloadHelp_${id}`)}</span></button>)}</div>
        <Tabs options={[[1, t('scaleStarter')], [2, t('scalePro')], [4, t('scaleHeavy')]]} value={scale} onChange={setScale} label={t('workloadScale')} />
        <div className={s.formRow}><label>{t('billing')}<select value={workload === 'proxy' ? 'once' : billing} disabled={workload === 'proxy'} onChange={e => { setBilling(e.target.value); setBudget(e.target.value === 'hourly' ? 10000 : 500000); }}>
          {workload === 'proxy' ? <option value="once">{t('billing_once')}</option> : <><option value="monthly">{t('billing_monthly')}</option><option value="hourly">{t('billing_hourly')}</option></>}
        </select></label><label>{t('budget')}<input type="number" min="1" max="50000000" step="1000" value={budget} onChange={e => setBudget(Number(e.target.value))} /></label></div>
        <div className={s.recommendation} data-below-recommendation>
          <span className={s.verified}><BadgeCheck size={16} />{t('catalogRecommendation')}</span>
          {recommended ? <><h3>{recommended.name}</h3><p>{format(recommended.cpu)} vCPU · {format(recommended.ramGb)} GB RAM · {format(recommended.diskGb)} GB · {recommended.location || '—'}</p><strong className={s.price}><OfferPrice offer={recommended} /></strong><Link className={s.action} href={recommended.href}>{t('viewPackage')}<ArrowRight size={16} /></Link></> : <><p>{t('noRecommendation')}</p><Link className={s.action} href="/marketplace">{t('browseCatalog')}<ArrowRight size={16} /></Link></>}
        </div><p className={s.note}>{t('recommendationNote')}</p>
      </div>
      <div className={s.card}>
        <h3>{t('compareHeading')}</h3><p className={s.note}>{t('compareNote')}</p>
        <label>{t('comparePackage')}<select value={compare?.key || ''} onChange={e => setCompareKey(e.target.value)}>{!comparisons.length && <option value="">{t('noComparison')}</option>}{comparisons.map(o => <option key={o.key} value={o.key}>{o.name}</option>)}</select></label>
        <div className={s.tableWrap}><table><caption className={s.srOnly}>{t('compareHeading')}</caption><thead><tr><th>{t('feature')}</th><th>{t('recommendation')}</th><th>{t('comparison')}</th></tr></thead><tbody>
          {fields.map(field => <tr key={field}><th>{t(`spec_${field}`)}</th><td>{format(recommended?.[field])}</td><td>{format(compare?.[field])}</td></tr>)}
          <tr><th>{t('price')}</th><td><OfferPrice offer={recommended} /></td><td><OfferPrice offer={compare} /></td></tr>
        </tbody></table></div>{compare && <Link className={s.textLink} href={compare.href}>{t('viewComparison')}<ArrowRight size={15} /></Link>}
      </div>
    </div>
  </Panel>;
}
