'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Cpu, Database, HardDrive, MapPin,
  Play, RotateCcw, Square, Terminal, RefreshCw,
  Globe, BarChart2, Package, Sparkles, MonitorDown, KeyRound,
} from 'lucide-react';
import { api } from '../../../lib/api';
import { OsIcon, osLabel } from '../../../lib/osIcon';
import useStatusLabel from '../../../lib/useStatusLabel';
import { useToast } from '../../../components/Toast';
import dashboardStyles from '../../../components/vpsDashboard.module.css';
import VpsDashboard, { Unavailable } from '../../../components/VpsDashboard';
import UsagePanel from '../../../components/UsagePanel';
import BackupPanel from '../../../components/BackupPanel';
import ReinstallModal from '../../../components/ReinstallModal';
import WinstallModal from '../../../components/WinstallModal';
import ResetPasswordModal from '../../../components/ResetPasswordModal';
import PortMappingsPanel from '../../../components/PortMappingsPanel';
import styles from '../../../components/dashboard.module.css';
import { PageSkeleton } from '../../../components/Skeleton';

function statusClass(s) {
  return {
    RUNNING: styles.statusRunning || styles.statusActive,
    STOPPED: styles.statusStopped || styles.statusSuspended,
    CREATING: styles.statusCreating || styles.statusPending,
    ERROR: styles.statusFailed || styles.statusRejected,
    DELETED: styles.statusExpired,
  }[s] || '';
}

const formatIdr = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

export default function BuyerVpsDetailPage({ params }) {
  const { id } = use(params);
  const t = useTranslations('buyerVpsDetail');
  const tc = useTranslations('common');
  const td = useTranslations('vpsDashboard');
  const tv = useTranslations('buyerVps'); // action labels shared with the VPS list
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const [vps, setVps] = useState(null);
  const [hourly, setHourly] = useState(null);
  const [loading, setLoading] = useState(true);
  const acting = null;
  const [switching, setSwitching] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [antiSpoof, setAntiSpoof] = useState(null);
  const [cluster, setCluster] = useState(null);
  const [reinstallOpen, setReinstallOpen] = useState(false);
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
  const running = vps.status === 'RUNNING';
  const stopped = vps.status === 'STOPPED';
  const deleted = vps.status === 'DELETED';
  const suspended = vps.status === 'SUSPENDED';
  const errored = vps.status === 'ERROR';
  // start/stop/restart/console only make sense in a normal running/stopped
  // state — block them for DELETED/SUSPENDED/ERROR/CREATING.
  const canControl = running || stopped;
  const feat = (key) => {
    const f = pkg?.features;
    return f && typeof f[key] === 'boolean' ? f[key] : true;
  };

  return (
    <>
      <VpsDashboard key={vps.id} vps={vps} dashboardUrl={`/api/buyer/vps/${vps.id}/dashboard`} actionUrl={`/api/buyer/vps/${vps.id}/action`} backHref="/buyer/vps" onRefresh={load}>{tab => <>
      {(tab === 'overview' || tab === 'reinstall' || tab === 'upgrade' || tab === 'console') && <>
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('controlTitle')}</h3>
        {(deleted || suspended) ? (
          <div style={{ padding: '10px 12px', borderRadius: 8, fontSize: '0.85rem',
            background: deleted ? 'var(--tw-red-50)' : 'var(--tw-amber-50)',
            color: deleted ? 'var(--tw-red-800)' : 'var(--tw-amber-800)',
            border: `1px solid ${deleted ? 'var(--tw-red-200)' : 'var(--tw-amber-200)'}` }}>
            {deleted ? t('deletedMsg') : t('suspendedMsg')}
          </div>
        ) : (<>
        <div className={styles.btnGroup}>
          {tab === 'console' && (!feat('console') || !['PROXMOX', 'VIRTUALIZOR', 'VIRTFUSION'].includes(vps.node?.type)) && <Unavailable />}
          {tab === 'reinstall' && !feat('reinstall') && <Unavailable />}
          {tab === 'console' && feat('console') && ['PROXMOX', 'VIRTUALIZOR', 'VIRTFUSION'].includes(vps.node?.type) && (
            <Link
              href={`/buyer/vps/${vps.id}/console`}
              target="_blank"
              rel="noreferrer"
              className={styles.actionBtn}
              style={{ pointerEvents: vps?.vmId && running ? 'auto' : 'none', opacity: vps?.vmId && running ? 1 : 0.4 }}
              title={!vps?.vmId ? t('consoleNotProvisioned') : !running ? t('consoleNotRunning') : t('consoleOpen')}
            >
              <Terminal size={13} />{tv('actConsole')}
            </Link>
          )}
          {tab === 'overview' && ['PROXMOX', 'VIRTFUSION'].includes(vps.node?.type) && (
            <button className={styles.actionBtn} disabled={!vps?.vmId || !running || !!acting}
              onClick={() => setResetOpen(true)}
              title={!vps?.vmId ? t('consoleNotProvisioned') : !running ? t('consoleNotRunning') : t('resetPwTitle')}>
              <KeyRound size={13} />{tv('actResetPw')}
            </button>
          )}
          {tab === 'reinstall' && feat('reinstall') && (
            <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} disabled={!vps?.vmId || !!acting}
              onClick={() => setReinstallOpen(true)}
              title={!vps?.vmId ? t('consoleNotProvisioned') : t('reinstallTitle')}>
              <RefreshCw size={13} />{tv('actReinstallOs')}
            </button>
          )}
          {tab === 'reinstall' && feat('reinstall') && (
            <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} disabled={!vps?.vmId || !!acting}
              onClick={() => setWinstallOpen(true)}
              title={!vps?.vmId ? t('consoleNotProvisioned') : t('winInstallTitle')}>
              <MonitorDown size={13} />{tv('actInstallWindows')}
            </button>
          )}
          {/* Upgrade store — surfaces add-on RAM/CPU/disk + backup. We
              show the button regardless of vmId so the buyer can pre-browse
              prices while the VPS is still provisioning. */}
          {tab === 'upgrade' && <Link
            href={`/buyer/vps/${vps.id}/upgrade`}
            className={styles.actionBtn}
            style={{ background: 'var(--accent-primary)', color: 'var(--text-inverse)', borderColor: 'var(--accent-primary)' }}
            title={t('upgradeTitle')}
          >
            <Sparkles size={13} /> {tv('actUpgrade')}
          </Link>}
        </div>
        {errored && (
          <p style={{ marginTop: 12, color: 'var(--tw-amber-700)', fontSize: '0.8rem' }}>
            {t.rich('erroredMsg', { b: (c) => <strong>{c}</strong> })}
          </p>
        )}
        </>)}
        {!vps.vmId && (
          <p style={{ marginTop: 12, color: '#94a3b8', fontSize: '0.8rem' }}>
            {t('provisioningMsg')}
          </p>
        )}
      </div>

      </>}
      {tab === 'overview' && <div>
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('serverDetail')}</h3>
          <table className={`${styles.table} ${styles.kvTable}`}>
            <tbody>
              <tr><td style={{ fontWeight: 600 }}>{t('lblHostname')}</td><td style={{ fontFamily: 'var(--font-mono)' }}>{vps.hostname || '-'}</td></tr>
              <tr>
                <td style={{ fontWeight: 600 }}>{t('publicIp')}</td>
                <td style={{ fontFamily: 'var(--font-mono)' }}>
                  {vps.publicAccess?.host
                    ? `${vps.publicAccess.host}${vps.publicAccess.loginPort ? `:${vps.publicAccess.loginPort}` : ''}`
                    : (vps.ipAddress ? t('waitingNat') : t('pending'))}
                  {vps.publicAccess?.loginProtocol && (
                    <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--text-muted)', fontFamily: 'inherit' }}>
                      ({vps.publicAccess.loginProtocol})
                    </span>
                  )}
                  {vps.publicAccess?.pending && (
                    <span title={t('natSetupHint')} style={{ marginLeft: 8, fontSize: 10, fontWeight: 600, color: 'var(--tw-amber-700)', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 4, padding: '1px 6px', fontFamily: 'inherit' }}>
                      {t('natSetup')}
                    </span>
                  )}
                  {antiSpoof?.protected && (
                    <span title={t('antiSpoofTip')}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 3,
                        marginLeft: 8, padding: '2px 8px', borderRadius: 4,
                        fontSize: 10, fontWeight: 600,
                        background: 'var(--tw-green-50)', color: 'var(--tw-green-800)', border: '1px solid var(--tw-green-200)',
                      }}>
                      Anti-Spoof
                    </span>
                  )}
                  {antiSpoof?.suspendedForSecurity && (
                    <span title={t('suspendedSecTip')}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 3,
                        marginLeft: 8, padding: '2px 8px', borderRadius: 4,
                        fontSize: 10, fontWeight: 600,
                        background: 'var(--tw-rose-50)', color: '#9f1239', border: '1px solid var(--tw-rose-200)',
                      }}>
                      {t('suspendedSec')}
                    </span>
                  )}
                </td>
              </tr>
              <tr><td>{td('privateIp')}</td><td>{vps.ipAddress || '—'}</td></tr>
              <tr><td>{td('ipv6')}</td><td>{vps.ipv6Address || '—'}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>{t('lblVmId')}</td><td>{vps.vmId || t('pending')}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>{t('lblOsTemplate')}</td><td>{vps.osTemplate ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><OsIcon os={vps.osTemplate} size={16} />{osLabel(vps.osTemplate)}</span> : '-'}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>{t('lblUsername')}</td>
                <td style={{ fontFamily: 'var(--font-mono)' }}>{vps.loginUsername || 'root'}</td></tr>
              <tr>
                <td style={{ fontWeight: 600 }}>{t('lblPassword')}</td>
                <td style={{ fontFamily: 'var(--font-mono)' }}>
                  {vps.rootPassword ? (
                    showPassword ? (
                      <>
                        {vps.rootPassword}{' '}
                        <button onClick={() => setShowPassword(false)} className={dashboardStyles.button}>{t('hidePw')}</button><button className={dashboardStyles.button} onClick={async () => { try { await navigator.clipboard.writeText(vps.rootPassword); addToast(td('copied'), 'success'); } catch { addToast(td('copyError'), 'error'); } }}>{td('copy')}</button>
                      </>
                    ) : (
                      <>
                        ••••••••{' '}
                        <button onClick={() => setShowPassword(true)} className={dashboardStyles.button}>{t('showPw')}</button>
                      </>
                    )
                  ) : <span style={{ fontFamily: 'var(--font-base)', fontSize: 13, color: 'var(--text-muted)' }}>{t('ownPassword')}</span>}
                </td>
              </tr>
              <tr><td style={{ fontWeight: 600 }}>{t('lblSeller')}</td><td>{vps.order?.seller?.storeName || '-'}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>{t('lblBilling')}</td><td>
                {hourly
                  ? <><strong style={{ color: 'var(--tint-accent-fg)' }}>{t('billHourly')}</strong> · {formatIdr(hourly.rateIdr)}{t('perHourSuffix')}</>
                  : (vps.order?.billingCycle ? (t.has(`cycle_${vps.order.billingCycle}`) ? t(`cycle_${vps.order.billingCycle}`) : vps.order.billingCycle) : '-')}
              </td></tr>
              {!hourly && vps.order?.expiresAt && <tr><td style={{ fontWeight: 600 }}>{t('lblExpires')}</td><td>{new Date(vps.order.expiresAt).toLocaleString('id-ID')}</td></tr>}
              <tr><td style={{ fontWeight: 600 }}>{t('createdLabel')}</td><td>{new Date(vps.createdAt).toLocaleString('id-ID')}</td></tr>
            </tbody>
          </table>
        </div>
      </div>}

      {tab === 'billing' && hourly && !deleted && (() => {
        const short = Number(hourly.walletBalance) < Number(hourly.monthlyPriceIdr);
        return (
          <div className={styles.card} style={{ marginTop: 16 }}>
            <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('hourlyBillingTitle')}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 14 }}>
              <HourlyStat label={t('hourlyRate')} value={`${formatIdr(hourly.rateIdr)}${t('perHourSuffix')}`} />
              <HourlyStat label={t('hourlySpentMonth')} value={formatIdr(hourly.spentThisMonthIdr)} sub={t('hourlyHoursUsed', { hours: hourly.hoursThisMonth })} />
              <HourlyStat label={t('hourlyCapMonth')} value={formatIdr(hourly.monthlyCapIdr)} />
              <HourlyStat label={t('walletBalanceLabel')} value={formatIdr(hourly.walletBalance)} danger={short} />
            </div>
            <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 10, padding: 14 }}>
              <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>{t('switchTitle')}</div>
              <p style={{ fontSize: 12.5, color: 'var(--text-muted-strong)', margin: '6px 0 12px', lineHeight: 1.55 }}>
                {t('switchExplain', { price: formatIdr(hourly.monthlyPriceIdr) })}
              </p>
              {short && (
                <p style={{ fontSize: 12, color: 'var(--tw-red-700)', margin: '0 0 10px' }}>
                  {t('switchShort', { price: formatIdr(hourly.monthlyPriceIdr) })} <a href="/buyer/wallet" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{t('topUp')}</a>
                </p>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={switchToMonthly}
                disabled={switching || short}
              >
                {switching ? t('switching') : t('switchBtn', { price: formatIdr(hourly.monthlyPriceIdr) })}
              </button>
            </div>
          </div>
        );
      })()}

      {tab === 'network' && <div className={styles.card} style={{ marginTop: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('natTitle')}</h3>
        <PortMappingsPanel vpsId={vps.id} />
      </div>}

      {tab === 'graphs' && <div className={styles.card} style={{ marginTop: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('usageTitle')}</h3>
        <UsagePanel
          vpsId={vps.id}
          fetchUrl={`/api/buyer/vps/${vps.id}/usage`}
          refreshUrl={`/api/buyer/vps/${vps.id}/refresh-stats`}
        />
      </div>}

      {tab === 'overview' && cluster?.clusterMode && (cluster.migrationHistory?.length > 0 || cluster.haEnabled) && (
        <div className={styles.card} style={{ marginTop: 16 }}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('haTitle')}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 12 }}>
            <div style={{ padding: 10, background: 'var(--bg-primary)', borderRadius: 8 }}>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('liveOn')}</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--accent-primary)', fontFamily: 'var(--font-mono)' }}>
                {cluster.currentMemberName || '—'}
              </div>
            </div>
            <div style={{ padding: 10, background: 'var(--bg-primary)', borderRadius: 8 }}>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('haStatus')}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: cluster.haEnabled ? 'var(--tw-green-800)' : '#94a3b8' }}>
                {cluster.haEnabled ? t('haOn') : t('haOff')}
              </div>
              {cluster.haGroup && <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{t('haGroup', { group: cluster.haGroup })}</div>}
            </div>
            <div style={{ padding: 10, background: 'var(--bg-primary)', borderRadius: 8 }}>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('migrations')}</div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{cluster.migrationCount}</div>
              {cluster.lastMigratedAt && (
                <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>
                  {t('lastMigrated', { date: new Date(cluster.lastMigratedAt).toLocaleString('id-ID') })}
                </div>
              )}
            </div>
          </div>
          {cluster.migrationHistory?.length > 0 && (
            <>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted-strong)', marginBottom: 6 }}>
                {t('migrationHistory')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {cluster.migrationHistory.slice(0, 10).map((m, i) => (
                  <div key={i} style={{
                    padding: '6px 10px', background: 'var(--bg-primary)', borderRadius: 6,
                    fontSize: 12, display: 'flex', justifyContent: 'space-between', gap: 8,
                  }}>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>
                      <span style={{ color: '#94a3b8' }}>{m.from || '?'}</span>
                      {' → '}
                      <strong style={{ color: 'var(--accent-primary)' }}>{m.to}</strong>
                    </span>
                    <span style={{ color: 'var(--text-tertiary)', fontSize: 11 }}>
                      {m.trigger} · {new Date(m.at).toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'snapshots' && <div className={styles.card} style={{ marginTop: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Backup & Snapshot</h3>
        <BackupPanel
          vpsId={vps.id}
          nodeType={vps.node?.type}
          backupEnabled={!!pkg?.backupEnabled}
          maxSnapshots={pkg?.maxSnapshots ?? 3}
          backupRetainDays={pkg?.backupRetainDays ?? 7}
        />
      </div>}

      {tab === 'firewall' && <Unavailable>{td('firewallInfo')}{antiSpoof?.protected ? ' · Anti-Spoof' : ''}</Unavailable>}
      {tab === 'billing' && <div style={{ marginTop: 16 }}>
        <Link href={`/buyer/orders/${vps.order?.orderNumber || vps.order?.id}`} className="btn btn-secondary btn-sm">{t('viewOrder')}</Link>
      </div>}
      </>}</VpsDashboard>

      <ReinstallModal
        open={reinstallOpen}
        vpsId={vps.id}
        currentOs={vps.osTemplate}
        nodeType={vps.node?.type}
        onClose={() => setReinstallOpen(false)}
        onCompleted={() => load()}
      />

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
    </>
  );
}

function HourlyStat({ label, value, sub, danger = false }) {
  return (
    <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 10, padding: '10px 12px' }}>
      <div style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.03em' }}>{label}</div>
      <div style={{ fontSize: 16, fontWeight: 700, color: danger ? 'var(--tw-red-700)' : 'var(--text-primary)', marginTop: 3 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}
