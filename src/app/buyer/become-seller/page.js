'use client';

/**
 * Self-service buyer → seller upgrade. KYC was removed (2026-06), so the
 * upgrade is instant + auto-approved, matching register?role=seller.
 *
 * On success we hard-navigate to /seller (window.location) rather than
 * router.push + refreshUser: activation flips the account role BUYER→SELLER, so
 * a full load is what re-mounts the /seller route-group layout with a fresh
 * /api/auth/me reflecting the new role (the in-memory AuthProvider is per
 * route-group and would otherwise carry the stale BUYER role). The AUP consent
 * (the `agree` checkbox) is sent to + recorded by the backend, not client-only.
 */

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Store, Server, ShoppingCart, Wallet, CheckCircle2, ArrowRight, Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { setPortalPref } from '../../lib/portalPref';
import { useAuth } from '../../components/AuthProvider';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';

const PERKS = [
  { Icon: Server,       key: 'Sell' },
  { Icon: Wallet,       key: 'Withdraw' },
  { Icon: ShoppingCart, key: 'Manage' },
];

export default function BecomeSellerPage() {
  const t = useTranslations('buyerBecomeSeller');
  const tc = useTranslations('common');
  const { user } = useAuth();
  const { addToast } = useToast();
  const [storeName, setStoreName] = useState(null); // null = untouched → show account name; a string (incl. '') = user's own value
  const [agree, setAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Show the account name until the user edits the field. Once storeName is a
  // string (even ''), we respect it — so the field can be cleared instead of
  // snapping back to the account name on every empty keystroke.
  const effectiveName = storeName === null ? (user?.name || '') : storeName;

  async function submit(e) {
    e.preventDefault();
    if (!agree) { addToast(t('agreeRequired'), 'error'); return; }
    if (effectiveName.trim().length < 3) { addToast(t('nameMin'), 'error'); return; }
    setSubmitting(true);
    try {
      await api.post('/api/buyer/become-seller', { storeName: effectiveName.trim(), acceptAup: agree });
      addToast(t('success'), 'success');
      // New seller → make the Seller Centre the browser-wide mode so every tab
      // follows into it (matches the cross-tab context-follow behaviour).
      setPortalPref('SELLER');
      // Hard navigate so the seller layout mounts with a fresh auth fetch.
      setTimeout(() => { window.location.href = '/seller'; }, 600);
    } catch (err) {
      addToast(err.message || t('upgradeError'), 'error');
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className={styles.pageHeader}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.14em', color: 'var(--accent-primary)', marginBottom: 4 }}>{t('eyebrow')}</div>
        <h1 className={styles.pageTitle} style={{ margin: 0 }}>{t('title')}</h1>
        <p className={styles.pageSubtitle}>{t('subtitle')}</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 420px)', gap: 20, alignItems: 'start' }} className="bsGrid">
        {/* Perks */}
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Store size={18} strokeWidth={1.8} color="#0d9488" /> {t('perksTitle')}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {PERKS.map((p) => (
              <div key={p.key} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, flexShrink: 0, background: 'rgba(13,148,136,0.1)', color: 'var(--accent-primary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  <p.Icon size={20} strokeWidth={1.9} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--text-primary)' }}>{t(`perk${p.key}Title`)}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 2, lineHeight: 1.5 }}>{t(`perk${p.key}Desc`)}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 18, padding: '12px 14px', background: 'var(--tw-green-50)', border: '1px solid var(--tw-green-200)', borderRadius: 10, fontSize: 13, color: 'var(--tw-green-800)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={16} strokeWidth={2} /> {t('dataSafe')}
          </div>
        </div>

        {/* Form */}
        <div className={styles.card}>
          <form onSubmit={submit}>
            <label className="form-label" style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>{t('storeNameLabel')}</label>
            <input
              className="form-input"
              value={effectiveName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder={t('storeNamePlaceholder')}
              maxLength={100}
              style={{ width: '100%' }}
            />
            <p style={{ fontSize: 12, color: '#94a3b8', margin: '6px 0 16px' }}>{t('storeNameHint')}</p>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: 'var(--text-muted-strong)', cursor: 'pointer', lineHeight: 1.5 }}>
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ marginTop: 3, flexShrink: 0 }} />
              <span>{t.rich('agree', { a: (c) => <a href="/legal/tos" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{c}</a> })}</span>
            </label>

            <button type="submit" disabled={submitting} className="btn btn-primary"
              style={{ width: '100%', marginTop: 18, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              {submitting ? <><Loader2 size={16} className="bsSpin" /> {tc('processing')}</> : <>{t('activate')} <ArrowRight size={16} /></>}
            </button>
          </form>
        </div>
      </div>

      <style>{`
        .bsSpin { animation: bsspin 1s linear infinite; }
        @keyframes bsspin { to { transform: rotate(360deg); } }
        @media (max-width: 820px) { .bsGrid { grid-template-columns: 1fr !important; } }
      `}</style>
    </>
  );
}
