'use client';
import { useId, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRight, ChevronDown, ShieldCheck } from 'lucide-react';
import { Panel, Tabs } from './shared';
import s from '../below-catalog.module.css';

const questions = [[1, 'general'], [2, 'order'], [3, 'billing'], [4, 'support'], [5, 'order'], [6, 'general']];
export default function Faq() {
  const t = useTranslations('belowCatalog'), faq = useTranslations('homeV2');
  const [category, setCategory] = useState('all'), [open, setOpen] = useState(1);
  const instance = useId();
  return <Panel id="faq_sla_guarantee" Icon={ShieldCheck}>
    <div className={s.twoColumns}><div className={s.stack}>
      <Tabs options={['all', 'general', 'order', 'billing', 'support'].map(id => [id, t(`faqCategory_${id}`)])} value={category} onChange={setCategory} label={t('faqCategories')} />
      <div className={s.faq}>{questions.filter(([, cat]) => category === 'all' || cat === category).map(([id]) => <div key={id}>
        <button type="button" aria-expanded={open === id} aria-controls={`${instance}-${id}`} onClick={() => setOpen(open === id ? null : id)}>{faq(`faq${id}q`)}<ChevronDown size={17} /></button>
        <div id={`${instance}-${id}`} hidden={open !== id}><p>{faq(`faq${id}a`)}</p></div>
      </div>)}</div>
    </div><aside className={s.guarantee}><ShieldCheck size={42} /><span className={s.eyebrow}>{t('policyEyebrow')}</span><h3>{t('policyTitle')}</h3><p>{t('policyDescription')}</p>
      <ul>{['policyOrders', 'policySupport', 'policyRefund'].map(key => <li key={key}><ShieldCheck size={17} aria-hidden="true" />{t(key)}</li>)}</ul>
      <Link className={s.action} href="/legal/tos">{t('terms')}<ArrowRight size={15} /></Link><Link className={s.textLink} href="/legal/refund-policy">{t('refundPolicy')}<ArrowRight size={15} /></Link><p className={s.note}>{t('slaNote')}</p>
    </aside></div>
  </Panel>;
}
