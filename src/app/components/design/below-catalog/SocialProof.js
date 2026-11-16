'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { BadgeCheck, MessageCircle, ShoppingBag, Star } from 'lucide-react';
import { Panel, ResourceNotice, Tabs, usePublicData } from './shared';
import s from '../below-catalog.module.css';

export default function SocialProof({ stats }) {
  const t = useTranslations('belowCatalog'), locale = useLocale();
  const remote = usePublicData('/api/public/site-design/showcase', 60000);
  const [filter, setFilter] = useState('all');
  const reviews = (remote.data?.reviews || []).filter(r => filter === 'all' || r.category === filter);
  const activity = (remote.data?.activity || []).filter(a => filter === 'all' || a.category === filter);
  return <Panel id="social_proof_wall" Icon={MessageCircle}>
    <div className={s.metrics}>{['products', 'sellers', 'locations'].map(key => <div key={key}><span>{t(`stat_${key}`)}</span><strong>{stats[key] == null ? '—' : Number(stats[key]).toLocaleString(locale)}</strong></div>)}</div>
    <Tabs options={['all', 'vps', 'bare', 'proxy'].map(key => [key, t(`category_${key}`)])} value={filter} onChange={setFilter} label={t('reviewCategories')} />
    <ResourceNotice resource={remote} />
    <div className={s.socialColumns}>
      <div><h3>{t('reviewsHeading')}</h3><div className={s.reviews}>{reviews.map(review => <article key={review.id} className={s.review}>
        <div className={s.reviewTop}><span className={s.avatar}>{review.buyer}</span><div><strong>{review.buyer}</strong><div className={s.stars} aria-label={t('stars', { rating: review.rating })}>{Array.from({ length: 5 }, (_, i) => <Star key={i} size={14} fill={i < review.rating ? 'currentColor' : 'none'} />)}</div></div></div>
        {review.verifiedPurchase && <span className={s.verified}><BadgeCheck size={14} />{t('verifiedPurchase')}</span>}
        <p>{review.comment || t('ratingOnly')}</p><Link href={review.product.href}>{review.product.name}</Link><time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString(locale, { timeZone: 'Asia/Jakarta' })}</time>
      </article>)}</div>{remote.data && !reviews.length && <p className={s.empty}>{t('noReviews')}</p>}</div>
      <aside className={s.activity}><div className={s.activityTitle}><span className={s.liveDot} /><h3>{t('activityHeading')}</h3></div><p className={s.note}>{t('activityNote')}</p>
        {activity.map(row => <div key={`${row.day}:${row.category}`} className={s.activityRow}><ShoppingBag size={18} /><div><strong>{t(`category_${row.category}`)}</strong><span>{t('activityCount', { count: row.count })}</span></div><time>{new Date(row.day + 'T00:00:00+07:00').toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' })}</time></div>)}
        {remote.data && !activity.length && <p className={s.empty}>{t('noActivity')}</p>}
        {remote.data?.generatedAt && <p className={s.note}>{t('updatedAt', { time: new Date(remote.data.generatedAt).toLocaleTimeString(locale, { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }) })}</p>}
      </aside>
    </div>
  </Panel>;
}
