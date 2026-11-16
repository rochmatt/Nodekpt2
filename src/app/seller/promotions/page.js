'use client';

/**
 * Seller Promotion Center (Pusat Promosi) — hub: one card per tool with what is running now,
 * last-30-day results and the rules that decide who pays what.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Megaphone, ArrowRight, Info } from 'lucide-react';
import { api } from '../../lib/api';
import styles from '../../components/dashboard.module.css';
import { TOOLS, rupiah, PausedNotice } from './_components/common';

export default function SellerPromotionsHub() {
  const t = useTranslations('sellerPromo');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    api.get('/api/seller/promotions/overview')
      .then((d) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(e.message || '-'); });
    return () => { alive = false; };
  }, []);

  if (error) return <div className={styles.card} style={{ color: '#b91c1c' }}>{error === '-' ? t('err_generic') : error}</div>;
  if (!data) return <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>{t('loading')}</div>;

  const c = data.counts || {};
  const l = data.last30 || {};
  const sw = data.switches || {};
  const countLine = (key) => {
    if (key === 'vouchers') return t('hubVoucherCount', { active: c.vouchers?.active || 0, total: c.vouchers?.total || 0 });
    if (key === 'affiliate') return data.affiliate?.isActive ? t('hubAffiliateOn', { pct: data.affiliate.commissionPercent }) : t('hubAffiliateOff');
    const kind = TOOLS.find((x) => x.key === key)?.kind;
    const k = c[kind] || {};
    return t('hubPromoCount', { active: k.active || 0, scheduled: k.scheduled || 0 });
  };
  const pausedFor = (key) => (key === 'vouchers' ? !sw.vouchers : key === 'affiliate' ? !sw.affiliate : !sw.promotions);

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Megaphone size={22} /> {t('hubTitle')}</h1>
          <p className={styles.pageSubtitle}>{t('hubSubtitle')}</p>
        </div>
      </div>

      {(!sw.promotions || !sw.vouchers || !sw.affiliate) && <PausedNotice text={t('hubPaused')} />}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14, marginBottom: 18 }}>
        {TOOLS.map(({ key, href, Icon, color, bg }) => (
          <Link key={key} href={href} className={styles.card} style={{ textDecoration: 'none', color: 'inherit', display: 'flex', flexDirection: 'column', gap: 8, padding: 18, margin: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 38, height: 38, borderRadius: 10, background: bg, color, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Icon size={19} /></span>
              <span style={{ fontWeight: 800, fontSize: 15, color: '#0f172a' }}>{t(`${key}Title`)}</span>
            </div>
            <div style={{ fontSize: 12.5, color: '#64748b', lineHeight: 1.5, flex: 1 }}>{t(`${key}Card`)}</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 12.5 }}>
              <span style={{ fontWeight: 700, color: pausedFor(key) ? '#b45309' : '#0f172a' }}>{pausedFor(key) ? t('hubPausedShort') : countLine(key)}</span>
              <span style={{ color: '#0d9488', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>{t('manage')} <ArrowRight size={14} /></span>
            </div>
          </Link>
        ))}
      </div>

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginTop: 0 }}>{t('hubResults')}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <Result title={t('hubResPromo')} orders={l.promoOrders} cost={l.promoDiscount} revenue={l.promoRevenue} costLabel={t('hubCostDiscount')} t={t} />
          <Result title={t('hubResVoucher')} orders={l.voucherOrders} cost={l.voucherDiscount} revenue={l.voucherRevenue} costLabel={t('hubCostDiscount')} t={t} />
          <Result title={t('hubResAffiliate')} orders={l.affiliateOrders} cost={l.affiliateCommission} revenue={l.affiliateRevenue} costLabel={t('hubCostCommission')} t={t} />
        </div>
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}><Info size={16} /> {t('hubRulesTitle')}</h3>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#334155', lineHeight: 1.7 }}>
          <li>{t('rule1')}</li>
          <li>{t('rule2')}</li>
          <li>{t('rule3', { pct: data.limits?.maxPct ?? 90, min: rupiah(data.limits?.minFinal ?? 1000) })}</li>
          <li>{t('rule4')}</li>
          <li>{t('rule5')}</li>
          <li>{t('rule6')}</li>
        </ul>
      </div>
    </>
  );
}

function Result({ title, orders, cost, revenue, costLabel, t }) {
  return (
    <div style={{ padding: 12, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>{title}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>{t('hubOrders', { n: orders || 0 })}</div>
      <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{t('hubRevenue', { amount: rupiah(revenue || 0) })}</div>
      <div style={{ fontSize: 12, color: '#64748b' }}>{costLabel}: {rupiah(cost || 0)}</div>
    </div>
  );
}
