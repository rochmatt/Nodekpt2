'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRight, ChevronDown, CircleCheck, PackageCheck, Star, Wallet } from 'lucide-react';
import { buyerOrderMenuCounts } from '../lib/buyerOrderNavigation';
import s from './buyerOrderMenu.module.css';

export default function BuyerOrderMenu({ orders, onRetry, retrying = false }) {
  const t = useTranslations('buyerDash.orderMenu');
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const counts = buyerOrderMenuCounts(orders);
  const count = value => <span className={s.count} aria-label={value == null ? t('unknownCount') : t('orderCount', { count: value })}>{value == null ? '—' : value}</span>;

  return <nav className={s.menu} aria-label={t('label')}>
    <div className={s.heading}>
      <h2>{t('title')}</h2>
      <Link href="/buyer/orders">{t('allOrders')}<ArrowRight size={15} aria-hidden="true" /></Link>
    </div>
    <div className={s.grid}>
      <Link href="/buyer/orders?status=pending" className={s.card}>
        <span className={s.cardTop}><span className={s.icon}><Wallet size={22} aria-hidden="true" /></span>{count(counts.unpaid)}</span>
        <span className={s.title}>{t('unpaid')}</span><span className={s.hint}>{t('unpaidHint')}</span>
      </Link>
      <button type="button" className={s.card} aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpanded(value => !value)}>
        <span className={s.cardTop}><span className={s.icon}><PackageCheck size={22} aria-hidden="true" /></span>{count(counts.delivered)}</span>
        <span className={s.title}>{t('delivered')}<ChevronDown size={17} className={s.chevron} aria-hidden="true" /></span><span className={s.hint}>{t('deliveredHint')}</span>
      </button>
    </div>
    <div id={panelId} className={s.panel} hidden={!expanded}>
      <div className={s.heading}><h3>{t('deliveredTitle')}</h3><Link href="/buyer/orders?status=delivered">{t('allDelivered')}<ArrowRight size={15} aria-hidden="true" /></Link></div>
      <div className={s.grid}>
        <Link href="/buyer/orders?status=completed" className={`${s.card} ${s.subcard}`}>
          <span className={s.cardTop}><CircleCheck size={22} aria-hidden="true" />{count(counts.completed)}</span>
          <span className={s.title}>{t('completed')}</span><span className={s.hint}>{t('completedHint')}</span>
        </Link>
        <Link href="/buyer/orders?review=ready" className={`${s.card} ${s.subcard}`}>
          <span className={s.cardTop}><Star size={22} aria-hidden="true" />{count(counts.ready)}</span>
          <span className={s.title}>{t('rate')}</span><span className={s.hint}>{counts.ready == null ? t('reviewUnavailable') : t('rateHint')}</span>
        </Link>
      </div>
    </div>
    {orders == null && <div className={s.error} role="status"><p>{t('unavailable')}</p><button type="button" onClick={onRetry} disabled={retrying}>{t(retrying ? 'loading' : 'retry')}</button></div>}
  </nav>;
}
