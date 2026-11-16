'use client';

/**
 * Store affiliate program: switch, default commission, click window, per-product rates and
 * the commissions ledger (who sold what, held / paid / voided).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { RefreshCw, Save, AlertTriangle } from 'lucide-react';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/Toast';
import styles from '../../../components/dashboard.module.css';
import { rupiah, fmtDateTime, StatusChip, ToolHeader, PausedNotice, fieldLabel, fieldHint, useSellerPromoError } from './common';

async function fetchAll(status) {
  const [prog, pk, list] = await Promise.all([
    api.get('/api/seller/promotions/affiliate'),
    api.get('/api/seller/promotions/packages'),
    api.get(`/api/seller/promotions/affiliate/commissions${status ? `?status=${status}` : ''}`),
  ]);
  return { ...prog, packages: pk.packages || [], commissions: list.commissions || [] };
}

export default function AffiliateManager() {
  const t = useTranslations('sellerPromo');
  const locale = useLocale();
  const { addToast } = useToast();
  const errText = useSellerPromoError();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [status, setStatus] = useState('');
  const [form, setForm] = useState(null);
  const [rates, setRates] = useState({});
  const [saving, setSaving] = useState(false);

  const hydrate = useCallback((d) => {
    setData(d);
    setForm({ isActive: !!d.program?.isActive, commissionPercent: String(d.program?.commissionPercent ?? 10), cookieDays: String(d.program?.cookieDays ?? 30) });
    setRates(Object.fromEntries((d.program?.rates || []).map((r) => [r.packageId, String(r.commissionPercent)])));
  }, []);

  useEffect(() => {
    let alive = true;
    fetchAll(status).then((d) => { if (alive) hydrate(d); }).catch((e) => { if (alive) setLoadError(e.message || '-'); });
    return () => { alive = false; };
  }, [status, hydrate]);
  const reload = useCallback(() => { fetchAll(status).then(hydrate).catch((e) => addToast(errText(e), 'error')); }, [status, hydrate, addToast, errText]);

  const eligible = useMemo(() => (data?.packages || []).filter((p) => p.promoEligible && p.isActive), [data]);

  async function saveProgram(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/api/seller/promotions/affiliate', { isActive: form.isActive, commissionPercent: Number(form.commissionPercent), cookieDays: Number(form.cookieDays) });
      addToast(t('toastProgramSaved'), 'success');
      reload();
    } catch (err) { addToast(errText(err), 'error'); } finally { setSaving(false); }
  }
  async function saveRates() {
    const current = Object.fromEntries((data.program?.rates || []).map((r) => [r.packageId, String(r.commissionPercent)]));
    const payload = [];
    for (const p of eligible) {
      const now = rates[p.id] ?? '';
      const before = current[p.id] ?? '';
      if (now !== before) payload.push({ packageId: p.id, commissionPercent: now === '' ? null : Number(now) });
    }
    if (!payload.length) { addToast(t('toastNothingChanged'), 'info'); return; }
    setSaving(true);
    try {
      await api.put('/api/seller/promotions/affiliate/rates', { rates: payload });
      addToast(t('toastRatesSaved'), 'success');
      reload();
    } catch (err) { addToast(errText(err), 'error'); } finally { setSaving(false); }
  }

  if (loadError) return <div className={styles.card} style={{ color: '#b91c1c' }}>{loadError === '-' ? t('err_generic') : loadError}</div>;
  if (!data || !form) return <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>{t('loading')}</div>;
  const lim = data.limits || {};
  const s = data.stats || {};

  return (
    <>
      <ToolHeader title={t('affiliateTitle')} subtitle={t('affiliateSubtitle', { days: lim.holdingDays ?? 3 })}
        action={<button type="button" onClick={reload} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><RefreshCw size={14} /> {t('refresh')}</button>} />
      {!data.platformEnabled && <PausedNotice text={t('pausedAffiliate')} />}

      <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 16 }}>
        <Stat label={t('affHeld')} value={rupiah(s.pendingAmount)}
          sub={s.waitingCount > 0 ? t('affHeldSub', { n: s.pendingCount || 0, waiting: s.waitingCount }) : t('affOrders', { n: s.pendingCount || 0 })} />
        <Stat label={t('affPaid')} value={rupiah(s.paidAmount)} sub={t('affOrders', { n: s.paidCount || 0 })} />
        <Stat label={t('affSales')} value={rupiah(s.salesAmount)} sub={t('affVoided', { n: s.voidCount || 0 })} />
        {s.flaggedPending > 0 && <Stat label={t('affFlagged')} value={String(s.flaggedPending)} sub={t('affFlaggedSub')} warn />}
      </div>

      <form onSubmit={saveProgram} className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginTop: 0 }}>{t('affProgram')}</h3>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 700, marginBottom: 12 }}>
          <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
          {t('affActive')}
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          <div>
            <label style={fieldLabel}>{t('affRate', { max: lim.maxCommissionPercent ?? 50 })}</label>
            <input type="number" step="0.5" min={1} max={lim.maxCommissionPercent ?? 50} className="form-input" style={{ width: '100%' }} required
              value={form.commissionPercent} onChange={(e) => setForm({ ...form, commissionPercent: e.target.value })} />
            <div style={fieldHint}>{t('affRateHint')}</div>
          </div>
          <div>
            <label style={fieldLabel}>{t('affCookie', { max: lim.maxCookieDays ?? 90 })}</label>
            <input type="number" min={1} max={lim.maxCookieDays ?? 90} className="form-input" style={{ width: '100%' }} required
              value={form.cookieDays} onChange={(e) => setForm({ ...form, cookieDays: e.target.value })} />
            <div style={fieldHint}>{t('affCookieHint')}</div>
          </div>
        </div>
        <div style={{ ...fieldHint, marginTop: 12, fontSize: 12 }}>{t('affMoneyNote', { days: lim.holdingDays ?? 3 })}</div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
          <button type="submit" disabled={saving} className="btn btn-sm" style={{ background: '#0d9488', color: '#fff', display: 'inline-flex', gap: 4, alignItems: 'center' }}><Save size={14} /> {t('saveProgram')}</button>
        </div>
      </form>

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <h3 className={styles.cardTitle} style={{ margin: 0 }}>{t('affRates')}</h3>
          <button type="button" onClick={saveRates} disabled={saving || !data.program} className="btn btn-sm btn-secondary" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Save size={14} /> {t('saveRates')}</button>
        </div>
        <p style={{ fontSize: 12, color: '#64748b', margin: '6px 0 10px' }}>{data.program ? t('affRatesHint', { rate: form.commissionPercent }) : t('affRatesNeedProgram')}</p>
        {eligible.length === 0 ? <div style={{ fontSize: 13, color: '#64748b' }}>{t('noEligible')}</div> : (
          <div style={{ overflowX: 'auto' }}>
            <table className={styles.table}>
              <thead><tr><th>{t('colProduct')}</th><th>{t('colPrice')}</th><th>{t('colRate')}</th><th>{t('colExample')}</th></tr></thead>
              <tbody>
                {eligible.map((p) => {
                  const own = rates[p.id] ?? '';
                  const effective = own === '' ? Number(form.commissionPercent) : Number(own);
                  const price = Number(p.prices?.MONTHLY || 0);
                  return (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td>{rupiah(price)}{t('perMonthShort')}</td>
                      <td>
                        <input type="number" step="0.5" min={0} max={lim.maxCommissionPercent ?? 50} className="form-input" style={{ width: 110, padding: '0.45rem 0.6rem' }} disabled={!data.program}
                          placeholder={`${form.commissionPercent} (${t('default')})`} value={own} onChange={(e) => setRates({ ...rates, [p.id]: e.target.value })} />
                      </td>
                      <td style={{ color: effective > 0 ? '#0f172a' : '#94a3b8' }}>{effective > 0 ? rupiah(Math.floor(price * effective / 100)) : t('excluded')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={styles.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
          <h3 className={styles.cardTitle} style={{ margin: 0 }}>{t('affCommissions')}</h3>
          <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: 180 }}>
            <option value="">{t('filterAll')}</option>
            <option value="PENDING">{t('filterPending')}</option>
            <option value="APPROVED">{t('filterPaid')}</option>
            <option value="VOID">{t('filterVoid')}</option>
          </select>
        </div>
        {data.commissions.length === 0 ? <div className={styles.emptyState}><div className={styles.emptyTitle}>{t('affNoCommissions')}</div></div> : (
          <div style={{ overflowX: 'auto' }}>
            <table className={styles.table}>
              <thead><tr><th>{t('colDate')}</th><th>{t('colOrder')}</th><th>{t('colProduct')}</th><th>{t('colAffiliate')}</th><th>{t('colOrderAmount')}</th><th>{t('colCommission')}</th><th>{t('colStatus')}</th></tr></thead>
              <tbody>
                {data.commissions.map((c) => (
                  <tr key={c.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(c.createdAt, locale)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}><code>{c.orderNumber || '—'}</code></td>
                    <td>{c.productName || '—'}</td>
                    <td><code>{c.affiliateCode}</code>{c.flagged && <span title={t('flagSameIp')} style={{ marginLeft: 6, color: '#b45309' }}><AlertTriangle size={13} /></span>}</td>
                    <td>{rupiah(c.orderAmount)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{c.commissionPercent}% · <b>{rupiah(c.paidAmount ?? c.commissionAmount)}</b></td>
                    <td>
                      <StatusChip status={c.stage} label={t(`stage_${c.stage}`)} />
                      {c.voidReason && <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{voidText(t, c.voidReason)}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

function Stat({ label, value, sub, warn }) {
  return (
    <div className={styles.statCard} style={warn ? { borderColor: '#fde68a', background: '#fffbeb' } : undefined}>
      <div className={styles.statValue}>{value}</div>
      <div className={styles.statLabel}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: '#94a3b8' }}>{sub}</div>}
    </div>
  );
}

/** Why a commission was voided, in the seller's language ("ADMIN: <reason>" keeps the admin's words). */
export function voidText(t, reason) {
  if (!reason) return '';
  if (reason.startsWith('ADMIN: ')) return t('void_ADMIN', { reason: reason.slice(7) });
  return t.has(`void_${reason}`) ? t(`void_${reason}`) : reason;
}
