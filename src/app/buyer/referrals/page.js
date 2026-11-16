'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Gift, Copy, Check, Users, Wallet, Clock, Share2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

const STATUS_LABEL = {
  PENDING: { labelKey: 'statusPending', color: '#d97706', bg: 'var(--tw-amber-100)' },
  GRANTED: { labelKey: 'statusGranted', color: 'var(--tw-green-800)', bg: 'var(--tw-green-100)' },
  VOID:    { labelKey: 'statusVoid', color: 'var(--tw-red-800)', bg: 'var(--tw-red-100)' },
};

export default function BuyerReferralsPage() {
  const t = useTranslations('buyerReferrals');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState('');
  const { addToast } = useToast();

  useEffect(() => {
    api.get('/api/buyer/referrals')
      .then(setData)
      .catch((e) => addToast(e.message || t('loadError'), 'error'))
      .finally(() => setLoading(false));
  }, []);

  function copy(text, key) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(''), 1500);
    });
  }

  if (loading) return <div className="spinner" />;
  if (!data) return <div className={styles.card}>{t('loadDataError')}</div>;

  const shareLink = typeof window !== 'undefined'
    ? `${window.location.origin}/auth/register?ref=${data.code}`
    : '';

  if (!data.enabled) {
    return (
      <>
        <div className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>{t('title')}</h1>
        </div>
        <div className={styles.card} style={{ textAlign: 'center', padding: 40 }}>
          <Gift size={42} color="#94a3b8" style={{ marginBottom: 10 }} />
          <p style={{ color: 'var(--text-muted)' }}>{t('inactive')}</p>
        </div>
      </>
    );
  }

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>
          <Gift size={20} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {t('heroTitle')}
        </h1>
        <p className={styles.pageSubtitle}>
          {t('heroSubtitle', { min: rupiah(data.minPurchase), referrer: rupiah(data.bonusReferrer), referee: rupiah(data.bonusReferee) })}
        </p>
      </div>

      {/* Hero: code + share */}
      <div className={styles.card} style={{ marginBottom: 16, background: 'linear-gradient(135deg, var(--tw-blue-50), var(--tw-purple-50))' }}>
        <div style={{ display: 'grid', gap: 12 }}>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>{t('yourCode')}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <code style={{ fontSize: 28, fontWeight: 800, letterSpacing: 3, color: 'var(--tw-blue-800)', fontFamily: 'var(--font-mono)' }}>
                {data.code}
              </code>
              <button className="btn btn-sm" onClick={() => copy(data.code, 'code')}>
                {copied === 'code' ? <><Check size={13} /> {t('copied')}</> : <><Copy size={13} /> {t('copyCode')}</>}
              </button>
            </div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>{t('inviteLink')}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <code style={{ flex: 1, minWidth: 220, fontSize: 12, padding: '8px 10px', background: 'var(--bg-card)', borderRadius: 8, border: '1px solid var(--border-color)', wordBreak: 'break-all' }}>
                {shareLink}
              </code>
              <button className="btn btn-primary btn-sm" onClick={() => copy(shareLink, 'link')}>
                {copied === 'link' ? <><Check size={13} /> {t('copied')}</> : <><Share2 size={13} /> {t('copyLink')}</>}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 16 }}>
        <div className={styles.card} style={{ padding: 16 }}>
          <Users size={18} color="#3b82f6" />
          <div style={{ fontSize: 24, fontWeight: 700, marginTop: 6 }}>{data.refereeCount}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t('statFriends')}</div>
        </div>
        <div className={styles.card} style={{ padding: 16, borderLeft: '4px solid var(--tw-green-800)' }}>
          <Wallet size={18} color="#166534" />
          <div style={{ fontSize: 24, fontWeight: 700, marginTop: 6, color: 'var(--tw-green-800)' }}>{rupiah(data.earned)}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t('statEarned')}</div>
        </div>
        <div className={styles.card} style={{ padding: 16, borderLeft: '4px solid #d97706' }}>
          <Clock size={18} color="#d97706" />
          <div style={{ fontSize: 24, fontWeight: 700, marginTop: 6, color: '#d97706' }}>{rupiah(data.pending)}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t('statPending')}</div>
        </div>
      </div>

      {/* Reward history */}
      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('historyTitle', { count: data.rewards?.length || 0 })}</h3>
        {(!data.rewards || data.rewards.length === 0) ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 20 }}>
            {t('noRewards')}
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                <th style={{ padding: '8px 6px' }}>{t('colFriend')}</th>
                <th style={{ padding: '8px 6px' }}>{t('colBonus')}</th>
                <th style={{ padding: '8px 6px' }}>{t('colStatus')}</th>
                <th style={{ padding: '8px 6px' }}>{t('colDate')}</th>
              </tr>
            </thead>
            <tbody>
              {data.rewards.map((r, i) => {
                const s = STATUS_LABEL[r.status] || STATUS_LABEL.PENDING;
                return (
                  <tr key={i} style={{ borderBottom: '1px solid var(--bg-secondary)' }}>
                    <td style={{ padding: '8px 6px' }}>{r.refereeName}</td>
                    <td style={{ padding: '8px 6px', fontWeight: 600 }}>{rupiah(r.bonusReferrer)}</td>
                    <td style={{ padding: '8px 6px' }}>
                      <span style={{ padding: '2px 8px', fontSize: 11, fontWeight: 600, borderRadius: 999, background: s.bg, color: s.color }}>
                        {t(s.labelKey)}
                      </span>
                    </td>
                    <td style={{ padding: '8px 6px', fontSize: 12, color: 'var(--text-muted)' }}>
                      {new Date(r.grantedAt || r.createdAt).toLocaleDateString('id-ID')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        )}
      </div>
    </>
  );
}
