'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight, Gift, Network, Server, Users } from 'lucide-react';
import { estimateCommission } from '../../../lib/belowCatalog';
import { OfferPrice, Panel } from './shared';
import s from '../below-catalog.module.css';

export default function Promo({ offers }) {
  const t = useTranslations('belowCatalog'), locale = useLocale();
  const [serverKey, setServerKey] = useState(''), [proxyKey, setProxyKey] = useState('');
  const [value, setValue] = useState(100000), [percent, setPercent] = useState(5), [count, setCount] = useState(25);
  const servers = offers.filter(o => o.category === 'vps' && o.billing === 'monthly'), proxies = offers.filter(o => o.category === 'proxy');
  const server = servers.find(o => o.key === serverKey) || servers[0], proxy = proxies.find(o => o.key === proxyKey) || proxies[0];
  const commission = estimateCommission(value, percent, count);
  return <Panel id="promo_affiliate_cta" Icon={Gift}>
    <div className={s.twoColumns}>
      <div className={s.bundle}><span className={s.eyebrow}>{t('bundleEyebrow')}</span><h3>{t('bundleTitle')}</h3><p className={s.note}>{t('bundleNote')}</p>
        {[[servers, server, setServerKey, Server, 'chooseServer'], [proxies, proxy, setProxyKey, Network, 'chooseProxy']].map(([options, selected, setter, Icon, label]) => <div className={s.bundleRow} key={label}><Icon size={25} /><div><label>{t(label)}<select value={selected?.key || ''} onChange={e => setter(e.target.value)}>{!options.length && <option value="">{t('noOffer')}</option>}{options.map(o => <option key={o.key} value={o.key}>{o.name}</option>)}</select></label>{selected && <><strong className={s.price}><OfferPrice offer={selected} /></strong><Link className={s.textLink} href={selected.href}>{t('viewPackage')}<ArrowRight size={14} /></Link></>}</div></div>)}
        <p className={s.note}>{t('separateBilling')}</p>
      </div>
      <div className={s.card}><span className={s.simulation}>{t('simulation')}</span><h3><Users size={20} /> {t('affiliateTitle')}</h3><p className={s.note}>{t('affiliateNote')}</p>
        <div className={s.formRow}><label>{t('averageOrder')}<input type="number" min="0" max="1000000000" value={value} onChange={e => setValue(e.target.value)} /></label><label>{t('commissionPercent')}<input type="number" min="0" max="100" step="0.1" value={percent} onChange={e => setPercent(e.target.value)} /></label></div>
        <label>{t('referralCount', { count })}<input type="range" min="0" max="500" step="1" value={count} onChange={e => setCount(Number(e.target.value))} /></label>
        <div className={s.commission} aria-live="polite"><span>{t('estimatedCommission')}</span><strong data-affiliate-estimate>{commission == null ? '—' : `Rp ${commission.toLocaleString(locale)}`}</strong></div>
        <Link className={s.action} href="/buyer/affiliate">{t('affiliateProgram')}<ArrowRight size={15} /></Link>
      </div>
    </div>
    <div className={s.closing}><div><h3>{t('closingTitle')}</h3><p>{t('closingDescription')}</p></div><Link className={s.action} href="/marketplace">{t('browseCatalog')}<ArrowRight size={16} /></Link></div>
  </Panel>;
}
