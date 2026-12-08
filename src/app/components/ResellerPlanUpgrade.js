'use client';
// Upgrade tab of a resold (HostHatch) VPS: bigger in-stock plans with the prorated invoice amount, then the paid
// upgrade's progress and the buyer's "Reboot to apply" (backend services/hosthatch/upgrade.js).
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { AlertTriangle, CheckCircle2, Info, Loader2, RotateCw } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import SellerVmDialog from './SellerVmDialog';
import s from './vpsDashboard.module.css';

const formatIdr = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const POLL = ['processing', 'rebooting'];

export default function ResellerPlanUpgrade({ serviceId, onChanged }) {
  const t = useTranslations('buyerVpsDetail');
  const tv = useTranslations('buyerVps');
  const locale = useLocale();
  const router = useRouter();
  const { addToast } = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [pick, setPick] = useState(null);
  const [rebootOpen, setRebootOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const url = `/api/buyer/hosthatch/${serviceId}/plan-upgrades`;

  const load = useCallback(() => api.get(url).then((d) => { setData(d); setError(null); }).catch((e) => setError(e.message || t('upgradeLoadError'))), [url, t]);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);
  // While the upgrade is being prepared or the reboot runs, refresh on its own.
  const status = data?.run?.status;
  useEffect(() => {
    if (!POLL.includes(status)) return undefined;
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [status, load]);

  async function createInvoice() {
    setBusy(true);
    try {
      const r = await api.post(url, { productId: pick.productId });
      router.push(`/buyer/invoices/${r.invoiceNumber}`);
    } catch (e) {
      addToast(e.message || t('upgradeLoadError'), 'error');
      setBusy(false);
    }
  }
  async function reboot() {
    setBusy(true);
    try {
      await api.post(`${url}/reboot`, { confirm: true });
      setRebootOpen(false);
      addToast(t('hhUpgradeRebootStarted'), 'success');
      await load();
      onChanged?.();
    } catch (e) {
      addToast(e.message || t('upgradeLoadError'), 'error');
    } finally { setBusy(false); }
  }

  if (error) return <div role="alert" className={`${s.callout} ${s.calloutBad}`}><AlertTriangle size={16} aria-hidden="true" />{error}</div>;
  if (!data) return <section className={s.panel}><p className={s.muted} style={{ margin: 0 }}>{t('upgradeLoading')}</p></section>;

  const gb = (mb) => (Number(mb) / 1024).toLocaleString(locale, { maximumFractionDigits: 1 });
  const spec = (p) => t('upgradeSpec', { cpu: p.vcpu, ram: gb(p.ramMb), disk: p.diskGb });
  const per = data.cycle && t.has(`per_${data.cycle}`) ? t(`per_${data.cycle}`) : '';
  const disk = t(`hhUpgradeDisk_${data.disk === 'auto' || data.disk === 'manual' ? data.disk : 'linux'}`);
  const run = data.run;
  const vars = { plan: run?.toName || '', amount: formatIdr(run?.amount) };
  const open = data.openInvoice;

  return (
    <>
      {run && run.status === 'processing' && <div role="status" className={`${s.callout} ${s.calloutInfo}`}><Loader2 size={16} aria-hidden="true" />{t('hhUpgradeProcessing', vars)}</div>}
      {run && run.status === 'rebooting' && <div role="status" className={`${s.callout} ${s.calloutInfo}`}><Loader2 size={16} aria-hidden="true" />{t('hhUpgradeRebooting', vars)}</div>}
      {run && run.status === 'done' && <div role="status" className={`${s.callout} ${s.calloutInfo}`}><CheckCircle2 size={16} aria-hidden="true" /><span>{t('hhUpgradeDone', vars)} {disk}</span></div>}
      {run && run.status === 'refunded' && <div role="status" className={`${s.callout} ${s.calloutWarn}`}><Info size={16} aria-hidden="true" />{t('hhUpgradeRefunded', vars)}</div>}
      {run && run.status === 'ready' && (
        <section className={s.panel}>
          <div className={`${s.callout} ${run.rebootFailed ? s.calloutWarn : s.calloutInfo}`} style={{ marginBottom: 12 }}>
            <Info size={16} aria-hidden="true" /><span>{t(run.rebootFailed ? 'hhUpgradeRebootFailed' : 'hhUpgradeReady', vars)}</span>
          </div>
          <div className={s.actions} style={{ marginTop: 0 }}>
            <button type="button" className={`${s.button} ${s.primary}`} onClick={() => setRebootOpen(true)}><RotateCw size={14} aria-hidden="true" />{t('hhUpgradeReboot')}</button>
          </div>
        </section>
      )}

      {open && (
        <div role="status" className={`${s.callout} ${s.calloutInfo}`} style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span>{t('upgradeOpenInvoice', { number: open.invoiceNumber, amount: formatIdr(open.amount), plan: open.toName || '' })}</span>
          <Link href={`/buyer/invoices/${open.invoiceNumber}`} className={`${s.button} ${s.primary}`}>{t('upgradePayInvoice')}</Link>
        </div>
      )}

      {data.blocked ? (
        data.blocked !== 'in-progress' && (
          <section className={s.panel}>
            <div className={`${s.callout} ${s.calloutWarn}`} style={{ margin: 0 }}><Info size={16} aria-hidden="true" />{t.has(`hhUpgradeBlocked_${data.blocked}`) ? t(`hhUpgradeBlocked_${data.blocked}`) : t('upgradeBlocked')}</div>
          </section>
        )
      ) : (
        <>
          <div className={s.plans}>
            <article className={`${s.plan} ${s.planCurrent}`}>
              <span className={s.planBadge}>{t('currentPlan')}</span>
              <h3>{data.current.name || '—'}</h3>
              <div className={s.planPrice}>{formatIdr(data.current.amount)}<small>{per}</small></div>
              <p className={s.planSpec}>{spec(data.current)}</p>
              <button type="button" className={s.button} disabled>{t('currentPlan')}</button>
            </article>
            {data.plans.map((p) => (
              <article key={p.productId} className={s.plan}>
                <h3>{p.name}</h3>
                <div className={s.planPrice}>{formatIdr(p.newAmount)}<small>{per}</small></div>
                <p className={s.planSpec}>{spec(p)}</p>
                <button type="button" className={`${s.button} ${s.primary}`} onClick={() => setPick(p)} aria-label={t('upgradeTo', { plan: p.name })}>{t('upgradeNow')}</button>
              </article>
            ))}
          </div>
          <section className={s.panel}>
            {data.plans.length === 0 && <p style={{ margin: '0 0 8px', fontWeight: 600 }}>{t('upgradeNone')}</p>}
            <p className={s.muted} style={{ margin: 0 }}>{t('hhUpgradeNote')}</p>
          </section>
        </>
      )}

      {pick && (
        <SellerVmDialog title={t('upgradeConfirmTitle', { plan: pick.name })} closeLabel={tv('cancelKeep')} busy={busy} onClose={() => setPick(null)}>
          <dl className={s.sum}>
            <dt>{t('upgradePayNow')}</dt><dd>{formatIdr(pick.amount)}</dd>
            <dt>{t('upgradeDaysLeft')}</dt><dd>{t('hhUpgradeDaysLeft', { left: data.daysRemaining, date: new Date(data.periodEnd).toLocaleDateString(locale, { dateStyle: 'medium' }) })}</dd>
            <dt>{t('upgradeNextRenewal')}</dt><dd>{formatIdr(pick.newAmount)}{per}</dd>
            <dt>{t('upgradeNewSpec')}</dt><dd>{spec(pick)}</dd>
          </dl>
          <p className={s.muted} style={{ margin: '0 0 8px' }}>{t('hhUpgradeConfirmText')}</p>
          <p className={s.muted} style={{ margin: '0 0 16px' }}>{disk}</p>
          <div className={s.actions} style={{ justifyContent: 'flex-end' }}>
            <button type="button" className={s.button} disabled={busy} onClick={() => setPick(null)}>{t('upgradeBack')}</button>
            <button type="button" className={`${s.button} ${s.primary}`} disabled={busy} onClick={createInvoice}>{busy ? t('upgradeCreating') : t('upgradeCreate')}</button>
          </div>
        </SellerVmDialog>
      )}

      {rebootOpen && (
        <SellerVmDialog title={t('hhUpgradeRebootTitle', vars)} closeLabel={tv('cancelKeep')} busy={busy} onClose={() => setRebootOpen(false)}>
          <p className={s.muted} style={{ margin: '0 0 8px' }}>{t('hhUpgradeRebootText')}</p>
          <p className={s.muted} style={{ margin: '0 0 16px' }}>{disk}</p>
          <div className={s.actions} style={{ justifyContent: 'flex-end' }}>
            <button type="button" className={s.button} disabled={busy} onClick={() => setRebootOpen(false)}>{t('upgradeBack')}</button>
            <button type="button" className={`${s.button} ${s.primary}`} disabled={busy} onClick={reboot}>{busy ? t('hhUpgradeRebootBusy') : t('hhUpgradeReboot')}</button>
          </div>
        </SellerVmDialog>
      )}
    </>
  );
}
