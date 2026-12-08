'use client';

import { use, useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import {
  Terminal, Sparkles, MonitorDown, KeyRound, Copy,
  AlertTriangle, Info, XCircle, ExternalLink, CalendarDays, Server, Activity, Receipt, Zap, ChevronDown, RefreshCw,
} from 'lucide-react';
import { api } from '../../../lib/api';
import useStatusLabel from '../../../lib/useStatusLabel';
import { canToggleAutoRenew, autoRenewOn, historyRows } from '../../../lib/vpsBilling.mjs';
import { OsIcon, osLabel } from '../../../lib/osIcon';
import { useToast } from '../../../components/Toast';
import s from '../../../components/vpsDashboard.module.css';
import VpsDashboard, { Unavailable } from '../../../components/VpsDashboard';
import HourlyVpsStop from '../../../components/HourlyVpsStop';
import UsagePanel from '../../../components/UsagePanel';
import BackupPanel from '../../../components/BackupPanel';
import ReinstallModal from '../../../components/ReinstallModal';
import RescuePanel from '../../../components/RescuePanel';
import WinstallModal from '../../../components/WinstallModal';
import ResetPasswordModal from '../../../components/ResetPasswordModal';
import PortMappingsPanel from '../../../components/PortMappingsPanel';
import VpsIpv4Panel from '../../../components/VpsIpv4Panel';
import SellerVmDialog from '../../../components/SellerVmDialog';
import TopupModal from '../../../components/TopupModal';
import styles from '../../../components/dashboard.module.css';
import { PageSkeleton } from '../../../components/Skeleton';

const formatIdr = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

// Same rule as the My VPS list: a VPS without a NAT endpoint whose address is
// private is still waiting for NAT; a public address IS the public IP.
function isPrivateIp(ip) {
  if (!ip) return false;
  return /^10\./.test(ip)
    || /^192\.168\./.test(ip)
    || /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
    || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip);
}

export default function BuyerVpsDetailPage({ params }) {
  const { id } = use(params);
  const t = useTranslations('buyerVpsDetail');
  const tc = useTranslations('common');
  const td = useTranslations('vpsDashboard');
  const tv = useTranslations('buyerVps'); // action labels shared with the VPS list
  const th = useTranslations('hourlyVpsStop');
  const locale = useLocale();
  const [vps, setVps] = useState(null);
  const [hourly, setHourly] = useState(null);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [antiSpoof, setAntiSpoof] = useState(null);
  const [cluster, setCluster] = useState(null);
  const [openInvoice, setOpenInvoice] = useState(null);
  const [winstallOpen, setWinstallOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    try {
      // `id` from the URL may be the SEO order number (KPT-NNNN) OR the raw
      // VpsInstance UUID — the detail endpoint resolves both. Every OTHER
      // sub-call (action/console/usage/anti-spoof/…) is keyed by the real
      // VpsInstance UUID, so use the resolved `instance.id` for those.
      const data = await api.get(`/api/buyer/vps/${id}`);
      setVps(data.instance);
      setHourly(data.hourly || null);
      const realId = data.instance?.id;
      if (realId) {
        api.get(`/api/buyer/vps/${realId}/anti-spoof`).then(setAntiSpoof).catch(() => {});
        api.get(`/api/buyer/vps/${realId}/cluster-info`).then(setCluster).catch(() => {});
      }
      const subId = data.instance?.subscription?.id;
      if (subId) {
        api.get('/api/buyer/renewal-invoices/open')
          .then((d) => setOpenInvoice((d.invoices || []).find((i) => i.subscriptionId === subId) || null))
          .catch(() => {});
      }
    } catch (e) {
      addToast(e.message || t('loadError'), 'error');
    } finally {
      setLoading(false);
    }
  }, [id, addToast, t]);

  useEffect(() => { const task = setTimeout(load, 0); return () => clearTimeout(task); }, [load]);

  async function switchToMonthly() {
    if (!hourly) return;
    if (!confirm(t('switchConfirm', { price: formatIdr(hourly.monthlyPriceIdr) }))) return;
    setSwitching(true);
    try {
      const r = await api.post(`/api/buyer/vps/${vps.id}/switch-to-monthly`, {});
      addToast(r.message || t('switchOk'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('switchError'), 'error');
    } finally {
      setSwitching(false);
    }
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); addToast(td('copied'), 'success'); } catch { addToast(td('copyError'), 'error'); }
  }

  if (loading) return <PageSkeleton />;
  if (!vps) return (
    <div className={styles.card}>
      <div className={styles.emptyState}>
        <div className={styles.emptyIcon}>❌</div>
        <div className={styles.emptyTitle}>{t('notFound')}</div>
        <Link href="/buyer/vps" className="btn btn-primary btn-sm">{tc('back')}</Link>
      </div>
    </div>
  );

  const pkg = vps.order?.package;
  const planName = vps.subscription?.package?.name || pkg?.name; // a plan upgrade moves the subscription, not the order
  const running = vps.status === 'RUNNING';
  const deleted = vps.status === 'DELETED';
  const suspended = vps.status === 'SUSPENDED';
  const errored = vps.status === 'ERROR';
  const leaseEnded = hourly && ['EXPIRED', 'CANCELLED', 'COMPLETED'].includes(vps.order?.status);
  const blocked = deleted || suspended || leaseEnded;
  // Owner 2026-12-01: a wallet-suspended hourly VPS is final (deleted after the grace hours).
  const walletHeld = !!hourly && suspended && vps.suspendReason === 'PAYMENT_OVERDUE';
  const feat = (key) => {
    const f = pkg?.features;
    return f && typeof f[key] === 'boolean' ? f[key] : true;
  };
  const consoleSupported = feat('console') && ['PROXMOX', 'VIRTUALIZOR', 'VIRTFUSION'].includes(vps.node?.type);
  const consoleReady = !!vps.vmId && running;
  const dateText = (d, withTime = false) => new Date(d).toLocaleString(locale, withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' });

  const pa = vps.publicAccess;
  const directPublic = !pa?.host && vps.ipAddress && !isPrivateIp(vps.ipAddress);
  const publicAddress = pa?.host ? `${pa.host}${pa.loginPort ? `:${pa.loginPort}` : ''}` : (directPublic ? vps.ipAddress : null);
  const publicIp = (
    <span className={s.value}>
      <span className={s.mono}>{publicAddress || (vps.ipAddress ? t('waitingNat') : t('pending'))}</span>
      {pa?.loginProtocol && <span className={s.muted}>({pa.loginProtocol})</span>}
      {pa?.pending && <span className={`${s.tag} ${s.tagWarn}`} title={t('natSetupHint')}>{t('natSetup')}</span>}
      {antiSpoof?.protected && <span className={`${s.tag} ${s.tagOk}`} title={t('antiSpoofTip')}>Anti-Spoof</span>}
      {antiSpoof?.suspendedForSecurity && <span className={`${s.tag} ${s.tagBad}`} title={t('suspendedSecTip')}>{t('suspendedSec')}</span>}
    </span>
  );

  const sub = vps.subscription;
  // No subscription (seller-assigned, auto-renew off) can still be deleted now; hourly has its own flow.
  const canTerminate = !deleted && !hourly && (!sub || !['CANCELLED', 'EXPIRED'].includes(sub.status));
  const cycle = vps.order?.billingCycle ? (t.has(`cycle_${vps.order.billingCycle}`) ? t(`cycle_${vps.order.billingCycle}`) : vps.order.billingCycle) : '-';
  const billingText = hourly
    ? <><strong style={{ color: 'var(--tint-accent-fg)' }}>{t('billHourly')}</strong> · {formatIdr(hourly.rateIdr)}{t('perHourSuffix')}</>
    : cycle;

  // State notices replace the old "VPS Controls" card header.
  const notices = (
    <>
      {blocked && <div role="status" className={`${s.callout} ${deleted ? s.calloutBad : s.calloutWarn}`}><AlertTriangle size={16} aria-hidden="true" />{deleted ? t('deletedMsg') : walletHeld ? (hourly.deleteAt ? t('hourlyWalletHeldDeleteMsg', { date: dateText(hourly.deleteAt, true) }) : t('hourlyWalletHeldMsg')) : t('suspendedMsg')}</div>}
      {!blocked && errored && <div role="status" className={`${s.callout} ${s.calloutWarn}`}><AlertTriangle size={16} aria-hidden="true" /><span>{t.rich('erroredMsg', { b: (c) => <strong>{c}</strong> })}</span></div>}
      {!vps.vmId && <div role="status" className={`${s.callout} ${s.calloutInfo}`}><Info size={16} aria-hidden="true" />{t('provisioningMsg')}</div>}
    </>
  );

  const row = (label, value) => <div key={label} style={{ display: 'contents' }}><dt>{label}</dt><dd>{value}</dd></div>;
  // Rendered by ReinstallModal under its form only, so it hides with the form (seller inventory VM, run in progress).
  const winAlt = (
    <div className={s.altAction}>
      <span className={s.muted}>{t('winAlt')}</span>
      <button type="button" className={`${s.button} ${s.risky}`} disabled={!vps.vmId} onClick={() => setWinstallOpen(true)}
        title={!vps.vmId ? t('consoleNotProvisioned') : t('winInstallTitle')}>
        <MonitorDown size={14} aria-hidden="true" />{tv('actInstallWindows')}
      </button>
    </div>
  );

  return (
    <div className={s.theme}>
      <VpsDashboard key={vps.id} vps={vps} powerNotice={hourly ? th('powerNotice') : null} headerActions={hourly && !deleted && !leaseEnded ? <a className={`${s.button} ${s.destructive}`} href="#billing">{th('action')}</a> : null} dashboardUrl={`/api/buyer/vps/${vps.id}/dashboard`} readinessUrl={`/api/buyer/vps/${vps.id}/readiness`} actionUrl={`/api/buyer/vps/${vps.id}/action`} onRefresh={load}>{tab => <>
      {tab === 'overview' && hourly && !deleted && !leaseEnded && <section className={s.panel}><p>{th('powerNotice')}</p><a className={s.button} href="#billing">{th('action')}</a></section>}
      {hourly && (tab === 'billing' || leaseEnded || deleted) && <HourlyVpsStop vps={vps} onChanged={load} />}
      {['overview', 'console', 'reinstall', 'upgrade'].includes(tab) && notices}

      {tab === 'overview' && <section className={s.panel}>
        <h2>{t('serverDetail')}</h2>
        <dl className={s.details}>
          {row(t('lblHostname'), <span className={s.mono}>{vps.hostname || '-'}</span>)}
          {row(t('publicIp'), publicIp)}
          {row(td('ipv6'), vps.ipv6Address || '—')}
          {row(t('lblOsTemplate'), vps.osTemplate ? <span className={s.value}><OsIcon os={vps.osTemplate} size={16} />{osLabel(vps.osTemplate)}</span> : '-')}
          {row(t('lblUsername'), <span className={s.mono}>{vps.loginUsername || 'root'}</span>)}
          {row(t('lblPassword'), vps.rootPassword ? (
            <span className={s.value}>
              <span className={s.mono}>{showPassword ? vps.rootPassword : '••••••••'}</span>
              <button type="button" className={s.button} onClick={() => setShowPassword(!showPassword)}>{showPassword ? t('hidePw') : t('showPw')}</button>
              {showPassword && <button type="button" className={s.button} onClick={() => copy(vps.rootPassword)}><Copy size={13} aria-hidden="true" />{td('copy')}</button>}
              {['PROXMOX', 'VIRTFUSION'].includes(vps.node?.type) && !blocked && (
                <button type="button" className={s.button} disabled={!vps.vmId || !running} onClick={() => setResetOpen(true)}
                  title={!vps.vmId ? t('consoleNotProvisioned') : !running ? t('consoleNotRunning') : t('resetPwTitle')}>
                  <KeyRound size={13} aria-hidden="true" />{tv('actResetPw')}
                </button>
              )}
            </span>
          ) : (
            <span className={s.value}>
              <span className={s.muted}>{t('ownPassword')}</span>
              {['PROXMOX', 'VIRTFUSION'].includes(vps.node?.type) && !blocked && (
                <button type="button" className={s.button} disabled={!vps.vmId || !running} onClick={() => setResetOpen(true)}
                  title={!vps.vmId ? t('consoleNotProvisioned') : !running ? t('consoleNotRunning') : t('resetPwTitle')}>
                  <KeyRound size={13} aria-hidden="true" />{tv('actResetPw')}
                </button>
              )}
            </span>
          ))}
          {row(t('lblSeller'), vps.order?.seller?.storeName || '-')}
          {row(t('lblBilling'), billingText)}
          {!hourly && vps.order?.expiresAt && row(t('lblExpires'), dateText(vps.order.expiresAt, true))}
          {row(t('createdLabel'), dateText(vps.createdAt, true))}
        </dl>
      </section>}

      {tab === 'overview' && cluster?.clusterMode && (cluster.migrationHistory?.length > 0 || cluster.haEnabled) && (
        <section className={s.panel}>
          <h2>{t('haTitle')}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 12 }}>
            <div style={{ padding: 12, background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 7 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t('liveOn')}</div>
              <div style={{ fontSize: 16, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{cluster.currentMemberName || '—'}</div>
            </div>
            <div style={{ padding: 12, background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 7 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t('haStatus')}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: cluster.haEnabled ? 'var(--tw-green-700)' : 'var(--text-secondary)' }}>
                {cluster.haEnabled ? t('haOn') : t('haOff')}
              </div>
              {cluster.haGroup && <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{t('haGroup', { group: cluster.haGroup })}</div>}
            </div>
            <div style={{ padding: 12, background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 7 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t('migrations')}</div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{cluster.migrationCount}</div>
              {cluster.lastMigratedAt && (
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{t('lastMigrated', { date: dateText(cluster.lastMigratedAt, true) })}</div>
              )}
            </div>
          </div>
          {cluster.migrationHistory?.length > 0 && (
            <>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{t('migrationHistory')}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {cluster.migrationHistory.slice(0, 10).map((m, i) => (
                  <div key={i} style={{ padding: '6px 10px', background: 'var(--bg-secondary)', borderRadius: 6, fontSize: 12, display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>{m.from || '?'}</span>{' → '}<strong style={{ color: 'var(--accent-primary)' }}>{m.to}</strong>
                    </span>
                    <span style={{ color: 'var(--text-secondary)', fontSize: 11 }}>{m.trigger} · {dateText(m.at, true)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {tab === 'graphs' && <section className={s.panel}>
        <UsagePanel
          vpsId={vps.id}
          fetchUrl={`/api/buyer/vps/${vps.id}/usage`}
          refreshUrl={`/api/buyer/vps/${vps.id}/refresh-stats`}
        />
      </section>}

      {tab === 'network' && <>
        <section className={s.panel}>
          <h2>{t('ipAddresses')}</h2>
          <dl className={s.details}>
            {row(<>{t('publicIp')} <span className={`${s.tag} ${s.tagAccent}`}>{t('primary')}</span></>, (
              <span className={s.value}>
                {publicIp}
                {publicAddress && <button type="button" className={s.button} onClick={() => copy(publicAddress)} aria-label={tv('copyLabel', { label: t('publicIp') })}><Copy size={13} aria-hidden="true" /></button>}
              </span>
            ))}
            {row(td('ipv6'), <span className={s.mono}>{vps.ipv6Address || '—'}</span>)}
          </dl>
        </section>
        <section className={s.panel}>
          <h2>{t('natTitle')}</h2>
          <PortMappingsPanel vpsId={vps.id} />
        </section>
        <VpsIpv4Panel vpsId={vps.id} />
      </>}

      {tab === 'snapshots' && (
        <section style={{ marginBottom: 20 }}>
          <BackupPanel
            vpsId={vps.id}
            nodeType={vps.node?.type}
            backupEnabled={!!pkg?.backupEnabled}
            maxSnapshots={pkg?.maxSnapshots ?? 3}
            backupRetainDays={pkg?.backupRetainDays ?? 7}
          />
        </section>
      )}

      {tab === 'console' && !blocked && (consoleSupported ? (
        <section className={`${s.panel} ${s.empty}`}>
          <span className={s.emptyIcon}><Terminal size={22} aria-hidden="true" /></span>
          <h3>{t('consoleCardTitle')}</h3>
          <p className={s.muted}>{t('consoleCardText')}</p>
          <div className={s.actions}>
            {consoleReady
              ? <Link href={`/buyer/vps/${vps.id}/console`} target="_blank" rel="noreferrer" className={`${s.button} ${s.primary}`}><ExternalLink size={14} aria-hidden="true" />{t('consoleOpen')}</Link>
              : <span className={`${s.button} ${s.primary}`} aria-disabled="true"><ExternalLink size={14} aria-hidden="true" />{t('consoleOpen')}</span>}
          </div>
          {!consoleReady && <p className={s.muted} style={{ marginTop: 10 }}>{!vps.vmId ? t('consoleNotProvisioned') : t('consoleNotRunning')}</p>}
        </section>
      ) : <Unavailable />)}
      {tab === 'console' && !blocked && consoleSupported && vps.node?.type === 'PROXMOX' && vps.vmId && <RescuePanel vpsId={vps.id} onChanged={() => load()} />}

      {tab === 'reinstall' && !blocked && (feat('reinstall') ? (
        <section className={s.panel}>
          {vps.vmId
            ? <ReinstallModal inline accessFields vpsId={vps.id} currentOs={vps.osTemplate} currentHostname={vps.hostname || ''} nodeType={vps.node?.type} onCompleted={() => load()} footer={winAlt} />
            : <><p className={s.muted} style={{ margin: 0 }}>{t('consoleNotProvisioned')}</p>{winAlt}</>}
        </section>
      ) : <Unavailable />)}

      {tab === 'upgrade' && !blocked && <PlanUpgrade vpsId={vps.id} />}

      {tab === 'billing' && <BillingCard vps={vps} hourly={hourly} openInvoice={openInvoice} planName={planName} blocked={blocked} onChanged={load} />}
      {tab === 'billing' && vps.subscription?.id && <BillingHistory subId={vps.subscription.id} />}

      {tab === 'billing' && hourly && !deleted && !leaseEnded && !walletHeld && (() => {
        const short = Number(hourly.walletBalance) < Number(hourly.monthlyPriceIdr);
        return (
          <section className={s.panel}>
            <h2>{t('hourlyBillingTitle')}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 14 }}>
              <HourlyStat label={t('hourlyRate')} value={`${formatIdr(hourly.rateIdr)}${t('perHourSuffix')}`} />
              <HourlyStat label={t('hourlySpentMonth')} value={formatIdr(hourly.spentThisMonthIdr)} sub={t('hourlyHoursUsed', { hours: hourly.hoursThisMonth })} />
              <HourlyStat label={t('hourlyCapMonth')} value={formatIdr(hourly.monthlyCapIdr)} />
              <HourlyStat label={t('walletBalanceLabel')} value={formatIdr(hourly.walletBalance)} danger={short} />
            </div>
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 7, padding: 14 }}>
              <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>{t('switchTitle')}</div>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '6px 0 12px', lineHeight: 1.55 }}>
                {t('switchExplain', { price: formatIdr(hourly.monthlyPriceIdr) })}
              </p>
              {short && (
                <p style={{ fontSize: 12.5, color: 'var(--tw-red-700)', margin: '0 0 10px' }}>
                  {t('switchShort', { price: formatIdr(hourly.monthlyPriceIdr) })} <a href="/buyer/wallet" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{t('topUp')}</a>
                </p>
              )}
              <button type="button" className={`${s.button} ${s.primary}`} onClick={switchToMonthly} disabled={switching || short}>
                {switching ? t('switching') : t('switchBtn', { price: formatIdr(hourly.monthlyPriceIdr) })}
              </button>
            </div>
          </section>
        );
      })()}

      {tab === 'billing' && canTerminate && <DangerZone vps={vps} onCancelled={load} />}
      </>}</VpsDashboard>

      <WinstallModal
        open={winstallOpen}
        vpsId={vps.id}
        onClose={() => setWinstallOpen(false)}
        onCompleted={() => load()}
      />

      <ResetPasswordModal
        open={resetOpen}
        endpoint={`/api/buyer/vps/${vps.id}/reset-password`}
        windows={/windows|win[\d_-]|server[-_ ]?20\d\d/i.test(vps.osTemplate || '')}
        panelGenerated={vps.node?.type === 'VIRTFUSION'}
        username={vps.loginUsername || undefined}
        onClose={() => setResetOpen(false)}
        onCompleted={() => load()}
      />
    </div>
  );
}

function HourlyStat({ label, value, sub, danger = false }) {
  return (
    <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 7, padding: '10px 12px' }}>
      <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 17, fontWeight: 700, color: danger ? 'var(--tw-red-700)' : 'var(--text-primary)', marginTop: 3 }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

// Upgrade tab: the current plan and the plans the seller allows (services/planUpgrade.js). Choosing
// one issues an UPGRADE invoice; the plan changes once it is paid.
function PlanUpgrade({ vpsId }) {
  const t = useTranslations('buyerVpsDetail');
  const tv = useTranslations('buyerVps');
  const locale = useLocale();
  const router = useRouter();
  const { addToast } = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [pick, setPick] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    api.get(`/api/buyer/vps/${vpsId}/plan-upgrades`)
      .then((d) => { if (active) setData(d); })
      .catch((e) => { if (active) setError(e.message || t('upgradeLoadError')); });
    return () => { active = false; };
  }, [vpsId, t]);

  async function createInvoice() {
    setBusy(true);
    try {
      const r = await api.post(`/api/buyer/vps/${vpsId}/plan-upgrades`, { packageId: pick.packageId, variantId: pick.variantId });
      router.push(`/buyer/invoices/${r.invoiceNumber}`);
    } catch (e) {
      addToast(e.message || t('upgradeLoadError'), 'error');
      setBusy(false);
    }
  }

  const gb = (mb) => (Number(mb) / 1024).toLocaleString(locale, { maximumFractionDigits: 1 });
  const spec = (p) => t('upgradeSpec', { cpu: p.vcpu, ram: gb(p.ramMb), disk: p.diskGb });
  const per = data?.cycle && t.has(`per_${data.cycle}`) ? t(`per_${data.cycle}`) : '';
  const addons = (
    <div className={s.altAction}>
      <span className={s.muted}>{t('upgradeAddonsText')}</span>
      <Link href={`/buyer/vps/${vpsId}/upgrade`} className={s.button}><Sparkles size={14} aria-hidden="true" />{t('upgradeAddons')}</Link>
    </div>
  );

  if (error) return <div role="alert" className={`${s.callout} ${s.calloutBad}`}><AlertTriangle size={16} aria-hidden="true" />{error}</div>;
  if (!data) return <section className={s.panel}><p className={s.muted} style={{ margin: 0 }}>{t('upgradeLoading')}</p></section>;

  const open = data.openInvoice;
  return (
    <>
      {open && (
        <div role="status" className={`${s.callout} ${s.calloutInfo}`} style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span>{t('upgradeOpenInvoice', { number: open.invoiceNumber, amount: formatIdr(open.amount), plan: open.toName || '' })}</span>
          <Link href={`/buyer/invoices/${open.invoiceNumber}`} className={`${s.button} ${s.primary}`}>{t('upgradePayInvoice')}</Link>
        </div>
      )}
      {data.blocked ? (
        <section className={s.panel}>
          <div className={`${s.callout} ${s.calloutWarn}`} style={{ margin: 0 }}><Info size={16} aria-hidden="true" />{t.has(`upgradeBlocked_${data.blocked}`) ? t(`upgradeBlocked_${data.blocked}`) : t('upgradeBlocked')}</div>
          {addons}
        </section>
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
              <article key={`${p.packageId}:${p.variantId || ''}`} className={s.plan}>
                <h3>{p.name}</h3>
                <div className={s.planPrice}>{formatIdr(p.newAmount)}<small>{per}</small></div>
                <p className={s.planSpec}>{spec(p)}</p>
                {p.publicIpFree && <p className={s.planSpec} style={{ fontWeight: 600, color: 'var(--accent-strong)' }}>{t('upgradePublicIpFree')}</p>}
                <button type="button" className={`${s.button} ${s.primary}`} onClick={() => setPick(p)} aria-label={t('upgradeTo', { plan: p.name })}>
                  {t('upgradeNow')}
                </button>
              </article>
            ))}
          </div>
          <section className={s.panel}>
            {data.plans.length === 0 && <p style={{ margin: '0 0 8px', fontWeight: 600 }}>{t('upgradeNone')}</p>}
            <p className={s.muted} style={{ margin: 0 }}>{t('upgradeNote')}</p>
            {addons}
          </section>
        </>
      )}

      {pick && (
        <SellerVmDialog title={t('upgradeConfirmTitle', { plan: pick.name })} closeLabel={tv('cancelKeep')} busy={busy} onClose={() => setPick(null)}>
          <dl className={s.sum}>
            <dt>{t('upgradePayNow')}</dt><dd>{formatIdr(pick.amount)}</dd>
            <dt>{t('upgradeDaysLeft')}</dt><dd>{t('upgradeDays', { left: data.daysRemaining, total: data.daysInCycle })}</dd>
            <dt>{t('upgradeNextRenewal')}</dt><dd>{formatIdr(pick.newAmount)}{per}</dd>
            <dt>{t('upgradeNewSpec')}</dt><dd>{spec(pick)}</dd>
          </dl>
          <p className={s.muted} style={{ margin: '0 0 16px' }}>{t('upgradeConfirmText')}</p>
          <div className={s.actions} style={{ justifyContent: 'flex-end' }}>
            <button type="button" className={s.button} disabled={busy} onClick={() => setPick(null)}>{t('upgradeBack')}</button>
            <button type="button" className={`${s.button} ${s.primary}`} disabled={busy} onClick={createInvoice}>{busy ? t('upgradeCreating') : t('upgradeCreate')}</button>
          </div>
        </SellerVmDialog>
      )}
    </>
  );
}

const DAY_MS = 86_400_000;

// Billing tab: one card with an item per topic (schedule, product, bandwidth, order), each with
// its actions on the right (owner's reference, 2026-11-18).
function BillingCard({ vps, hourly, openInvoice, planName, blocked, onChanged }) {
  const t = useTranslations('buyerVpsDetail');
  const tc = useTranslations('common');
  const td = useTranslations('vpsDashboard');
  const locale = useLocale();
  const { addToast } = useToast();
  const [bw, setBw] = useState(undefined);
  const [topupOpen, setTopupOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const offDialog = useRef(null);
  const dialogId = useId();

  useEffect(() => {
    let active = true;
    api.get(`/api/buyer/vps/${vps.id}/usage`)
      .then((d) => { if (active) setBw(d?.bandwidth || null); })
      .catch(() => { if (active) setBw(null); });
    return () => { active = false; };
  }, [vps.id]);

  const sub = vps.subscription;
  const date = (d) => new Date(d).toLocaleDateString(locale, { dateStyle: 'medium' });
  const end = sub?.currentPeriodEnd || sub?.nextBillingAt || vps.order?.expiresAt;
  const cycle = sub?.billingCycle || vps.order?.billingCycle;
  const per = cycle && t.has(`per_${cycle}`) ? t(`per_${cycle}`) : '';
  const recurring = sub?.amount != null ? Number(sub.amount) : null;
  const size = (gbValue) => (gbValue >= 1024 ? `${(gbValue / 1024).toLocaleString(locale, { maximumFractionDigits: 2 })} TB` : `${gbValue.toLocaleString(locale, { maximumFractionDigits: 2 })} GB`);

  let schedule;
  if (hourly) schedule = t('schedHourly', { rate: formatIdr(hourly.rateIdr) });
  else if (!sub) schedule = end ? t('schedValidUntil', { date: date(end) }) : '—';
  else if (sub.cancelledAt) schedule = t('schedCancelled', { date: date(end) });
  else if (sub.autoRenew === false) schedule = t('schedAutoOff', { date: date(end) });
  else if (openInvoice) schedule = t.rich('schedNextVia', { date: date(end), amount: formatIdr(openInvoice.amount), number: openInvoice.invoiceNumber, link: (c) => <Link href={`/buyer/invoices/${openInvoice.invoiceNumber}`}>{c}</Link> });
  else schedule = t('schedNext', { date: date(end), amount: formatIdr(recurring) });

  // Auto-renew switch (2026-12-03). OFF also sets cancelledAt server-side = the VPS stops at
  // the period end, so it is confirmed in a dialog first; ON needs no confirmation.
  const showSwitch = canToggleAutoRenew({ sub, hourly, blocked });
  const renewOn = autoRenewOn(sub);
  async function setRenew(on) {
    setSaving(true);
    try {
      await api.put(`/api/buyer/subscriptions/${sub.id}/auto-renew`, { autoRenew: on });
      addToast(on ? t('autoRenewOnToast') : t('autoRenewOffToast', { date: date(end) }), 'success');
      await onChanged?.();
    } catch (e) {
      addToast(e.message || t('autoRenewFailed'), 'error');
    } finally {
      setSaving(false);
    }
  }
  const onSwitch = (e) => (e.target.checked ? setRenew(true) : offDialog.current?.showModal());
  const onDialogClose = (e) => {
    const choice = e.currentTarget.returnValue;
    e.currentTarget.returnValue = ''; // Esc leaves no value; never reuse a stale one
    if (choice === 'off') setRenew(false);
  };

  let bandwidth;
  if (bw === undefined) bandwidth = td('loading');
  else if (!bw) bandwidth = td('notAvailable');
  else if (bw.unmetered) bandwidth = t('bwUnmetered');
  else bandwidth = t('bwUsed', { used: size(Number(bw.usedBytes || 0) / 1073741824), quota: bw.quotaBytes ? size(Number(bw.quotaBytes) / 1073741824) : '—' });

  const item = (Icon, tone, title, text, actions) => (
    <div className={s.billItem}>
      <div className={s.billMain}>
        <span className={`${s.billIcon} ${tone}`}><Icon size={20} aria-hidden="true" /></span>
        <div>
          <h3>{title}</h3>
          <p>{text}</p>
        </div>
      </div>
      {actions && <div className={s.billActions}>{actions}</div>}
    </div>
  );

  return (
    <section className={s.panel}>
      <h2 style={{ marginBottom: 4 }}>{t('billingDetails')}</h2>
      <p className={s.muted} style={{ margin: '0 0 16px' }}>{td('leads.billing')}</p>
      <div className={s.billList}>
        {item(CalendarDays, '', t('paymentSchedule'), <>
          {schedule}
          {openInvoice && sub && (sub.cancelledAt || sub.autoRenew === false) && <> {t('schedVia')} <Link href={`/buyer/invoices/${openInvoice.invoiceNumber}`}>{t('schedInvoice', { number: openInvoice.invoiceNumber })}</Link>.</>}
        </>, openInvoice
          ? <Link href={`/buyer/invoices/${openInvoice.invoiceNumber}`} className={`${s.button} ${s.primary}`}>{t('payNow')}</Link>
          : sub && <Link href="/buyer/subscriptions" className={`${s.button} ${s.outline}`}>{t('manageRenewal')}</Link>)}
        {showSwitch && <div data-autorenew>{item(RefreshCw, renewOn ? s.billIconGreen : s.billIconSlate, t('autoRenewLabel'),
          renewOn ? t('autoRenewOnText', { date: date(end) }) : t('schedAutoOff', { date: date(end) }),
          <label className={s.switchLabel}>
            <input type="checkbox" role="switch" {...{ switch: '' }} className={s.switch} checked={renewOn} disabled={saving} onChange={onSwitch} aria-label={t('autoRenewLabel')} />
            <span aria-hidden="true">{renewOn ? t('autoRenewOn') : t('autoRenewOff')}</span>
          </label>)}</div>}
        {item(Server, s.billIconBlue, t('productTitle'), <>
          {planName || '—'}
          {hourly ? ` (${formatIdr(hourly.rateIdr)}${t('perHourSuffix')})` : recurring != null ? ` (${formatIdr(recurring)}${per})` : ''}
        </>, !blocked && <a href="#upgrade" className={`${s.button} ${s.outline}`}><Zap size={14} aria-hidden="true" style={{ color: 'var(--accent-primary)' }} />{t('upgradePlanBtn')}</a>)}
        {item(Activity, s.billIconGreen, t('bwTitle'), bandwidth,
          bw && !bw.unmetered && !blocked && <button type="button" className={`${s.button} ${s.outline}`} onClick={() => setTopupOpen(true)}>{t('bwBuy')}</button>)}
        {vps.order?.orderNumber && item(Receipt, s.billIconSlate, t('orderTitle', { number: vps.order.orderNumber }), t('orderDesc', { date: date(vps.createdAt) }), <>
          <Link href={`/buyer/invoices/order/${vps.order.orderNumber}`} target="_blank" rel="noopener noreferrer" className={`${s.button} ${s.outline}`}>{tc('invoice')}</Link>
          <Link href={`/buyer/orders/${vps.order.orderNumber}`} className={`${s.button} ${s.outline}`}>{t('viewOrder')}</Link>
        </>)}
      </div>
      <TopupModal open={topupOpen} vpsId={vps.id} onClose={() => setTopupOpen(false)} />
      {showSwitch && (
        <dialog ref={offDialog} className={s.confirmDialog} aria-labelledby={`${dialogId}-t`} aria-describedby={`${dialogId}-d`} onClose={onDialogClose} data-autorenew-dialog>
          <h1 id={`${dialogId}-t`}>{t('autoRenewOffTitle')}</h1>
          <p id={`${dialogId}-d`}>{t('autoRenewOffBody', { date: date(end) })}</p>
          {/* Keep is first, so showModal() focuses the safe choice. */}
          <form method="dialog" className={s.confirmActions}>
            <button type="submit" value="keep" className={`${s.button} ${s.primary}`}>{t('autoRenewKeep')}</button>
            <button type="submit" value="off" className={`${s.button} ${s.destructive}`}>{t('autoRenewTurnOff')}</button>
          </form>
        </dialog>
      )}
    </section>
  );
}

/** Billing tab: the subscription's newest orders (renewals included) with invoice links. */
function BillingHistory({ subId }) {
  const t = useTranslations('buyerVpsDetail');
  const tc = useTranslations('common');
  const td = useTranslations('vpsDashboard');
  const sl = useStatusLabel();
  const locale = useLocale();
  const [state, setState] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    api.get(`/api/buyer/subscriptions/${subId}`)
      .then((d) => { if (alive) setState(historyRows(d?.subscription?.orders)); })
      .catch(() => { if (alive) setState({ error: true }); });
    return () => { alive = false; };
  }, [subId, attempt]);
  const day = (at) => new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });

  return (
    <section className={s.panel} data-bill-history={state.rows ? '' : undefined}>
      <div className={s.histHead}>
        <h2>{t('historyTitle')}</h2>
        {state.rows?.length > 0 && <Link href={`/buyer/subscriptions/${subId}`} className={s.histAll} data-bill-history-all>{t('historyAll')} →</Link>}
      </div>
      {state.loading && <p className={s.muted} role="status">{td('loading')}</p>}
      {state.error && (
        <p className={s.muted} role="status" data-bill-history-error>
          {t('historyError')}{' '}
          <button type="button" className={s.button} onClick={() => { setState({ loading: true }); setAttempt((n) => n + 1); }}>{td('retry')}</button>
        </p>
      )}
      {state.rows?.length === 0 && <p className={s.muted}>{t('historyEmpty')}</p>}
      {state.rows?.length > 0 && (
        <div className={s.histWrap} role="region" aria-label={t('historyTitle')} tabIndex={0}>
          <table className={s.histTable}>
            <thead>
              <tr>
                <th scope="col">{t('colOrder')}</th>
                <th scope="col">{t('colDate')}</th>
                <th scope="col" className={s.histNum}>{t('colAmount')}</th>
                <th scope="col">{t('colStatus')}</th>
                <th scope="col"><span className="sr-only">{tc('invoice')}</span></th>
              </tr>
            </thead>
            <tbody>
              {state.rows.map((r) => (
                <tr key={r.id}>
                  <td className={s.mono}>{r.orderNumber}</td>
                  <td>{day(r.at)}</td>
                  <td className={s.histNum}>{formatIdr(r.amount)}</td>
                  <td>{sl(r.status)}</td>
                  <td><Link href={`/buyer/invoices/order/${r.orderNumber}`} target="_blank" rel="noopener noreferrer" className={s.histAll}>{tc('invoice')}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// Danger zone: cancel at the end of the period, or delete now (no refund, owner 2026-11-18).
// A reason is required for both.
function DangerZone({ vps, onCancelled }) {
  const t = useTranslations('buyerVpsDetail');
  const tv = useTranslations('buyerVps');
  const locale = useLocale();
  const router = useRouter();
  const { addToast } = useToast();
  const sub = vps.subscription;
  // Without a subscription (or once cancelled) the VPS already ends at the period end: only "now" is left.
  const noRenew = !sub || !!sub.cancelledAt;
  const [type, setType] = useState(noRenew ? 'immediate' : 'end_of_period');
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const end = sub?.currentPeriodEnd || sub?.nextBillingAt || vps.order?.expiresAt;
  const endText = end ? new Date(end).toLocaleDateString(locale, { dateStyle: 'medium' }) : tv('endOfPeriod');
  // Date.now() at render is fine here: the number is shown, not stored.
  // eslint-disable-next-line react-hooks/purity
  const daysLeft = end ? Math.max(0, Math.ceil((new Date(end).getTime() - Date.now()) / DAY_MS)) : 0;
  const ok = reason.trim().length >= 5;
  const host = vps.hostname || vps.order?.orderNumber || 'VPS';

  async function submit() {
    setBusy(true);
    try {
      const r = await api.post(`/api/buyer/vps/${vps.id}/cancel`, { type, reason: reason.trim() });
      if (type === 'immediate') {
        addToast(t('terminatedToast'), 'success');
        router.push('/buyer/vps');
        return;
      }
      addToast(r.message || tv('cancelTitle'), 'success');
      setConfirming(false);
      await onCancelled();
    } catch (e) {
      addToast(e.message || tv('cancelFailed'), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${s.panel} ${s.dangerZone}`}>
      <h2 style={{ marginBottom: 4 }}><AlertTriangle size={16} aria-hidden="true" />{t('dangerZone')}</h2>
      <p className={s.muted} style={{ margin: '0 0 16px' }}>{!sub ? t('termNoRenew', { date: endText }) : sub.cancelledAt ? t('termAlreadyCancelled', { date: endText }) : t('dangerZoneText')}</p>
      <div className={s.field}>
        <label htmlFor="term-type">{t('termType')}</label>
        <div className={s.selectWrap}>
          <select id="term-type" value={type} onChange={(e) => setType(e.target.value)}>
            {!noRenew && <option value="end_of_period">{t('termEnd', { date: endText })}</option>}
            <option value="immediate">{t('termNow')}</option>
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </div>
      </div>
      <div className={s.field}>
        <label htmlFor="term-reason">{t('termReason')}</label>
        <textarea id="term-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('termReasonPh')} aria-describedby="term-reason-hint" />
        <small id="term-reason-hint">{t('termReasonHint')}</small>
      </div>
      <button type="button" className={`${s.button} ${s.destructive}`} disabled={!ok} onClick={() => setConfirming(true)}>
        <XCircle size={15} aria-hidden="true" />{t('termRequest')}
      </button>

      {confirming && (
        <SellerVmDialog title={type === 'immediate' ? t('termConfirmNowTitle') : tv('cancelTitle')} closeLabel={tv('cancelKeep')} busy={busy} onClose={() => setConfirming(false)}>
          <p className={s.confirm}>
            {type === 'immediate'
              ? t('termConfirmNowBody', { host, days: daysLeft })
              : t('termConfirmEndBody', { host, date: endText })}
          </p>
          <div className={s.actions} style={{ justifyContent: 'flex-end' }}>
            <button type="button" className={s.button} disabled={busy} onClick={() => setConfirming(false)}>{tv('cancelKeep')}</button>
            <button type="button" className={`${s.button} ${s.destructive}`} disabled={busy} onClick={submit}>
              {busy ? t('terminating') : type === 'immediate' ? t('termConfirmNow') : t('termConfirmEnd')}
            </button>
          </div>
        </SellerVmDialog>
      )}
    </section>
  );
}
