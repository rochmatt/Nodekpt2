'use client';
import { useEffect, useState, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Star } from 'lucide-react';
import { api } from '../lib/api';
import PurchaseReviewDialog from './PurchaseReviewDialog';
import styles from './purchaseReview.module.css';

// Pure entry point for batched list metadata: never fetches per card.
export function ReviewEntry({ data, loading, error, onOpen, onRetry }) {
  const t = useTranslations('purchaseReview');
  if (loading) return <div className={styles.skeleton} role="status">{t('loading')}</div>;
  if (error || !data || data.reason === 'refresh_required') return <div className={styles.entry}><span>{t('unavailable')}</span><button type="button" className={styles.button} onClick={onRetry}>{t('retry')}</button></div>;
  if (!data.eligible && !data.existingReview) {
    return data.reason === 'too_early' ? <p className={styles.waiting}>{t('waitDays', { count: data.daysLeft })}</p> : null;
  }
  return <div className={styles.entry}>
    <span className={styles.entryLabel}><Star size={16} aria-hidden="true" />{data.existingReview ? t('reviewed') : t('notReviewed')}</span>
    <button type="button" className={styles.button} onClick={onOpen}>{t(data.existingReview ? 'view' : 'write')}</button>
  </div>;
}

// Compatibility entry for the order detail and product page.
export default function ReviewForm(props) {
  return <ReviewFormContent key={props.orderId} {...props} />;
}
function ReviewFormContent({ orderId, order, onChange }) {
  const t = useTranslations('purchaseReview');
  const [state, setState] = useState({ loading: true, data: null, error: false });
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  useEffect(() => {
    let active = true;
    api.get(`/api/buyer/orders/${orderId}/review`).then(data => {
      if (active) setState({ loading: false, data, error: false });
    }).catch(() => { if (active) setState({ loading: false, data: null, error: true }); });
    return () => { active = false; };
  }, [orderId, version]);
  const retry = () => { setState({ loading: true, data: null, error: false }); setVersion(n => n + 1); };
  return <section className={styles.shortcut} aria-label={t('section')}>
    <ReviewEntry {...state} onRetry={retry} onOpen={event => { triggerRef.current = event.currentTarget; setOpen(true); }} />
    {open && <PurchaseReviewDialog key={orderId} orderId={orderId} order={order} triggerRef={triggerRef} onClose={() => setOpen(false)} onChange={data => { setState({ loading: false, data, error: false }); onChange?.(data); }} />}
  </section>;
}
