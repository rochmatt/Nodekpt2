'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Wallet, Lock, Clock, ShoppingCart } from 'lucide-react';
import { api } from '../../lib/api';
import { previewData } from '@/preview/api.mjs';
import useStatusLabel from '../../lib/useStatusLabel';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';
import Link from 'next/link';
import SellerMoneyNav from '../../components/SellerMoneyNav';
import SellerStatements from '../../components/SellerStatements';
import m from '../../components/sellerMoney.module.css';

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

function statusClass(s) {
  return {
    PENDING: styles.statusPending,
    APPROVED: styles.statusInProgress,
    PROCESSING: styles.statusInProgress,
    REJECTED: styles.statusRejected,
    FAILED: styles.statusRejected,
    PAID: styles.statusApproved,
  }[s] || '';
}

export default function SellerFinancePage() {
  const t = useTranslations('sellerFinance');
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const tc = useTranslations('common');
  const [summary, setSummary] = useState(() => previewData('/api/seller/finance/summary', { role: 'SELLER' }));
  const [payouts, setPayouts] = useState(() => previewData('/api/seller/payouts', { role: 'SELLER' })?.payouts || []);
  const [reportRefresh, setReportRefresh] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const transferKey = useRef(null);
  const actionLock = useRef(false);
  const handledAnchor = useRef(null);
  const [reqAmount, setReqAmount] = useState('');
  const [method, setMethod] = useState(() => {
    const s = previewData('/api/seller/finance/summary', { role: 'SELLER' });
    return { payoutMethod: s?.payoutMethod || 'BCA', payoutAccount: s?.payoutAccount || '8810293841 a/n PT Demo Cloud Nusantara' };
  });
  const [savingMethod, setSavingMethod] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [xferAmount, setXferAmount] = useState('');
  const [transferring, setTransferring] = useState(false);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setError(false);
    try {
      const [s, p] = await Promise.all([
        api.get('/api/seller/finance/summary'),
        api.get('/api/seller/payouts'),
      ]);
      setSummary(s);
      setReportRefresh(v => v + 1);
      setPayouts(p.payouts || []);
      setMethod({ payoutMethod: s.payoutMethod || '', payoutAccount: s.payoutAccount || '' });
    } catch (e) {
      setError(true); addToast(e.message || t('loadError'), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast, t]);

  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);

  useEffect(() => {
    if (loading || !summary) return;
    const hash = window.location.hash.slice(1);
    if (!['payout-method', 'request-payout'].includes(hash) || handledAnchor.current === hash) return;
    handledAnchor.current = hash;
    const timer = setTimeout(() => document.getElementById(hash)?.scrollIntoView({ block: 'start' }), 0);
    return () => clearTimeout(timer);
  }, [loading, summary]);

  async function saveMethod(e) {
    e.preventDefault();
    setSavingMethod(true);
    try {
      await api.put('/api/seller/finance/payout-method', method);
      addToast(t('methodSaved'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('saveError'), 'error');
    } finally {
      setSavingMethod(false);
    }
  }

  async function requestPayout(e) {
    e.preventDefault();
    const amount = Number(reqAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > Number(summary?.availableForPayout || 0)) return addToast(t('invalidAmount'), 'error');
    if (actionLock.current) return;
    actionLock.current = true;
    setRequesting(true);
    try {
      await api.post('/api/seller/payouts', { amount });
      addToast(t('payoutRequested'), 'success');
      setReqAmount('');
      await load();
    } catch (e) {
      addToast(e.message || t('requestError'), 'error');
    } finally {
      actionLock.current = false; setRequesting(false);
    }
  }

  async function transferToWallet(e) {
    e.preventDefault();
    const amount = Number(xferAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > Number(summary?.availableForPayout || 0)) return addToast(t('invalidAmount'), 'error');
    if (actionLock.current) return;
    actionLock.current = true;
    if (!transferKey.current || transferKey.current.amount !== amount) transferKey.current = { amount, key: crypto.randomUUID() };
    setTransferring(true);
    try {
      const r = await api.post('/api/seller/finance/transfer-to-wallet', { amount, idempotencyKey: transferKey.current.key });
      addToast(t('transferDone', { amount: rupiah(r.amount) }), 'success');
      transferKey.current = null; setXferAmount('');
      await load();
    } catch (e) {
      addToast(e.message || t('transferError'), 'error');
    } finally {
      actionLock.current = false; setTransferring(false);
    }
  }

  if (loading) return <PageSkeleton />;
  if (!summary || error) return <><SellerMoneyNav /><div className={m.error} role="alert">{t('loadError')} <button className="btn btn-secondary" onClick={load}>{t('refresh')}</button></div></>;

  // API now returns availableForPayout pre-computed. Fall back to the
  // legacy formula for backwards-compat with old API responses.
  const available = Number(
    summary?.availableForPayout ?? (Number(summary?.balance || 0) - Number(summary?.pendingPayoutAmount || 0))
  );
  const pendingBalance = Number(summary?.pendingBalance || 0);
  const lockedByPayouts = Number(summary?.lockedByPayouts ?? summary?.pendingPayoutAmount ?? 0);
  const minPayout = Number(summary?.minPayout || 50000);
  const minTransfer = Number(summary?.minSellerTransfer || 10000);
  const holdingDays = Number(summary?.holdingDays ?? 3);

  return (
    <>
      <SellerMoneyNav />
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t('title')}</h1>
        <p className={styles.pageSubtitle}>{t('subtitle')}</p>
      </div>

      <section className={m.hero} style={{ marginBottom: 20 }}>
        <div><p className={m.eyebrow}>{t('statAvailable')}</p><div className={m.amount}>{rupiah(available)}</div>
          <p className={m.note}>{t('balanceBasis')}</p>
          <div className={m.toolbar} style={{ marginTop: 16 }}><Link className="btn btn-secondary btn-sm" href="/seller/earnings">{t('openEarnings')}</Link><Link className="btn btn-secondary btn-sm" href="/seller/wallet">{t('openWallet')}</Link><button className="btn btn-secondary btn-sm" onClick={load}>{t('refresh')}</button></div>
        </div>
        <dl className={m.receipt}>
          <dt>{t('releasedBalance')}</dt><dd>{rupiah(summary.balance)}</dd>
          <dt>{t('reservedPayout')}</dt><dd>− {rupiah(lockedByPayouts)}</dd>
          <dt>{t('personalWallet')}</dt><dd>{rupiah(summary.walletBalance)}</dd>
        </dl>
      </section>
      {summary.held && <div className={m.error} role="status">{t('heldNotice')} {summary.holdReason}</div>}
      <div className={m.metrics} style={{ marginBottom: 24 }}>
        <div className={m.metric}>
          <div className={styles.statIcon}><Wallet size={22} /></div>
          <div className={m.value}>{rupiah(summary.totalFunds)}</div>
          <div className={styles.statLabel}>{t('totalFunds')}</div>
        </div>
        <div className={m.metric} title={t('statHoldingTip', { days: holdingDays })}>
          <div className={styles.statIcon}><Lock size={22} /></div>
          <div className={m.value}>{rupiah(pendingBalance)}</div>
          <div className={styles.statLabel}>{t('statHolding', { days: holdingDays })}</div>
        </div>
        <div className={m.metric} title={t('statWithdrawingTip')}>
          <div className={styles.statIcon}><Clock size={22} /></div>
          <div className={m.value}>{rupiah(lockedByPayouts)}</div>
          <div className={styles.statLabel}>{t('statWithdrawing')}</div>
        </div>
        <div className={m.metric}>
          <div className={styles.statIcon}><ShoppingCart size={22} /></div>
          <div className={m.value}>{rupiah(summary.processingPayouts)}</div>
          <div className={styles.statLabel}>{t('processingPayout')}</div>
        </div>
      </div>

      {pendingBalance > 0 && (
        <div style={{
          background: '#fef3c7', border: '1px solid #fde68a', borderRadius: 10,
          padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#78350f',
        }}>
          {t.rich('holdBanner', { amount: rupiah(pendingBalance), days: holdingDays, b: (c) => <strong>{c}</strong> })}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '1.5rem', marginBottom: 24 }}>
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('methodTitle')}</h3>
          <form id="payout-method" style={{ scrollMarginTop: 100 }} onSubmit={saveMethod}>
            <div className="form-group" style={{ marginBottom: 12 }}>
              <label className="form-label">{t('methodLabel')}</label>
              <input className="form-input" value={method.payoutMethod} onChange={(e) => setMethod({ ...method, payoutMethod: e.target.value })} required minLength={2} maxLength={50} placeholder="BCA" />
            </div>
            <div className="form-group" style={{ marginBottom: 12 }}>
              <label className="form-label">{t('accountLabel')}</label>
              <input className="form-input" value={method.payoutAccount} onChange={(e) => setMethod({ ...method, payoutAccount: e.target.value })} required minLength={3} maxLength={200} placeholder={t('accountPlaceholder')} />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={savingMethod}>
              {savingMethod ? tc('saving') : t('saveMethod')}
            </button>
          </form>
        </div>

        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('requestTitle')}</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 12 }}>
            {t.rich('requestMin', { min: rupiah(minPayout), available: rupiah(available), b: (c) => <strong>{c}</strong> })}
          </p>
          <form id="request-payout" style={{ scrollMarginTop: 100 }} onSubmit={requestPayout}>
            <div className="form-group" style={{ marginBottom: 12 }}>
              <label className="form-label">{t('amountLabel')}</label>
              <input type="number" className="form-input" value={reqAmount} onChange={(e) => setReqAmount(e.target.value)} min={minPayout} step="0.01" max={available} required placeholder={String(minPayout * 2)} />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={requesting || transferring || available < minPayout}>
              {requesting ? t('requesting') : t('requestSubmit')}
            </button>
          </form>
        </div>

        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('transferTitle')}</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 12 }}>
            {t('transferDesc', { min: rupiah(minTransfer), available: rupiah(available) })}
          </p>
          <form onSubmit={transferToWallet}>
            <div className="form-group" style={{ marginBottom: 12 }}>
              <label className="form-label">{t('transferAmountLabel')}</label>
              <input type="number" className="form-input" value={xferAmount} onChange={(e) => setXferAmount(e.target.value)} min={minTransfer} step="0.01" max={available} required placeholder={String(minTransfer)} />
            </div>
            <button type="submit" className="btn btn-secondary btn-sm" disabled={transferring || requesting || available < minTransfer}>
              {transferring ? t('transferring') : t('transferSubmit')}
            </button>
          </form>
        </div>
      </div>

      <div className={styles.card} style={{ marginBottom: 24 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('historyTitle')}</h3>
        {payouts.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>{t('noPayouts')}</p>
        ) : (
          <ResponsiveTable
            data={payouts}
            rowKey={(p) => p.id}
            columns={[
              { key: 'amount', header: t('colAmount'), primary: true, render: (p) => rupiah(p.amount) },
              { key: 'status', header: t('colStatus'), mobileHeader: true, render: (p) => <span className={`${styles.statusBadge} ${statusClass(p.status)}`}>{sl(p.status)}</span> },
              { key: 'date', header: t('colDate'), render: (p) => new Date(p.requestedAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) },
              { key: 'method', header: t('colMethod'), render: (p) => p.method },
              { key: 'account', header: t('colAccount'), render: (p) => p.accountInfo },
              { key: 'note', header: t('colNote'), render: (p) => p.adminNote || '-' },
            ]}
          />
        )}
      </div>

      <SellerStatements view="balance" refreshKey={reportRefresh} />

    </>
  );
}
