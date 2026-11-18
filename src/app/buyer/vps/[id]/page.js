'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  KeyRound, Copy, Check, Eye, EyeOff, ServerCrash, AlertTriangle,
} from 'lucide-react';
import { api } from '../../../lib/api';
import { previewData } from '@/preview/api.mjs';
import { OsIcon, osLabel } from '../../../lib/osIcon';
import { LocationBadge } from '../../../lib/locationFlag';
import { useToast } from '../../../components/Toast';
import VpsDashboard from '../../../components/VpsDashboard';
import { PageSkeleton } from '../../../components/Skeleton';
import { applyServerOverride, generateDemoPassword, saveServerOverride } from '../demoStore';
import VpsGraphsTab from './tabs/VpsGraphsTab';
import VpsNetworkTab from './tabs/VpsNetworkTab';
import VpsFirewallTab from './tabs/VpsFirewallTab';
import VpsSnapshotsTab from './tabs/VpsSnapshotsTab';
import VpsConsoleTab from './tabs/VpsConsoleTab';
import VpsReinstallTab from './tabs/VpsReinstallTab';
import VpsUpgradeTab from './tabs/VpsUpgradeTab';
import VpsBillingTab from './tabs/VpsBillingTab';
import d from './detail.module.css';

export default function BuyerVpsDetailPage({ params }) {
  const { id } = use(params);
  const t = useTranslations('buyerVpsDetail');
  const tc = useTranslations('common');
  const td = useTranslations('vpsDashboard');
  const { addToast } = useToast();

  const [vps, setVps] = useState(
    () => previewData(`/api/buyer/vps/${id}`, { role: 'BUYER' })?.instance
      || previewData('/api/buyer/vps/demo-vps-1', { role: 'BUYER' })?.instance
      || null,
  );
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedField, setCopiedField] = useState(null);
  const [antiSpoof] = useState(() => previewData(`/api/buyer/vps/${id}/anti-spoof`, { role: 'BUYER' }));
  const [cluster] = useState(() => previewData(`/api/buyer/vps/${id}/cluster-info`, { role: 'BUYER' }));

  // Interactive demo power, refresh, password reset modal & live activity log
  const [busyAction, setBusyAction] = useState(null); // 'reboot' | 'start' | null
  const [refreshing, setRefreshing] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [activityLog, setActivityLog] = useState(
    () => previewData(`/api/buyer/vps/${id}/dashboard`, { role: 'BUYER' })?.activity || [],
  );

  const timersRef = useRef([]);
  useEffect(() => () => {
    timersRef.current.forEach((tid) => clearTimeout(tid));
  }, []);

  const prependActivity = useCallback((label, outcomeLabel = 'Confirmed') => {
    setActivityLog((prev) => [
      { id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, label, outcomeLabel, at: new Date().toISOString() },
      ...(prev || []),
    ]);
  }, []);

  // Hydrate any client-session demo overrides (e.g. toggled from /buyer/vps list) after mount
  useEffect(() => {
    let active = true;
    api.get(`/api/buyer/vps/${id}`).then((data) => {
      if (!active || !data?.instance) return;
      setVps(applyServerOverride(data.instance));
    }).catch(() => {});
    return () => { active = false; setLoading(false); };
  }, [id]);

  async function copyVal(text, fieldKey) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldKey);
      const tid = setTimeout(() => setCopiedField((cur) => (cur === fieldKey ? null : cur)), 1500);
      timersRef.current.push(tid);
      addToast(td('copied'), 'success');
    } catch {
      addToast(td('copyError'), 'error');
    }
  }

  function updateVpsPatch(patch) {
    setVps((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        ...patch,
        specs: patch.specs ? { ...prev.specs, ...patch.specs } : prev.specs,
        order: patch.order
          ? {
              ...prev.order,
              ...patch.order,
              package: patch.order.package ? { ...prev.order.package, ...patch.order.package } : prev.order?.package,
            }
          : prev.order,
      };
      saveServerOverride(next, patch);
      return next;
    });
  }

  function handleDemoReboot() {
    if (!vps || vps.status !== 'RUNNING' || busyAction) return;
    const host = vps.hostname || 'demo-cloud-01';
    setBusyAction('reboot');
    updateVpsPatch({ status: 'REBOOTING' });
    addToast(`Server ${host} is rebooting...`, 'info');

    const tid = setTimeout(() => {
      updateVpsPatch({ status: 'RUNNING' });
      setBusyAction(null);
      prependActivity('Reboot Server');
      addToast(`Server ${host} is back online`, 'success');
    }, 2500);
    timersRef.current.push(tid);
  }

  function handleDemoPowerOff() {
    if (!vps || vps.status !== 'RUNNING' || busyAction) return;
    updateVpsPatch({ status: 'STOPPED' });
    prependActivity('Power Off Server');
    addToast('Server powered off', 'info');
  }

  function handleDemoPowerOn() {
    if (!vps || vps.status !== 'STOPPED' || busyAction) return;
    const host = vps.hostname || 'demo-cloud-01';
    setBusyAction('start');
    updateVpsPatch({ status: 'STARTING' });
    addToast(`Starting server ${host}...`, 'info');

    const tid = setTimeout(() => {
      updateVpsPatch({ status: 'RUNNING' });
      setBusyAction(null);
      prependActivity('Power On Server');
      addToast(`Server ${host} is now running`, 'success');
    }, 2000);
    timersRef.current.push(tid);
  }

  function handleDemoRefreshStatus() {
    if (refreshing) return;
    setRefreshing(true);
    const tid = setTimeout(() => {
      setRefreshing(false);
      addToast('Data refreshed', 'success');
    }, 900);
    timersRef.current.push(tid);
  }

  function handleConfirmPasswordReset() {
    const newPassword = generateDemoPassword(12);
    updateVpsPatch({ rootPassword: newPassword });
    setShowPassword(true);
    setResetConfirmOpen(false);
    prependActivity('Password Reset', 'Confirmed');
    addToast('Root password reset successfully', 'success');
  }

  function handleRenameHostname(newHost) {
    updateVpsPatch({ hostname: newHost });
    prependActivity(`Hostname Renamed (${newHost})`);
    addToast(`Hostname updated to ${newHost}`, 'success');
  }

  function handleOsReinstalled({ osName, osTemplate, rootPassword, loginUsername }) {
    updateVpsPatch({ osName, osTemplate, rootPassword, loginUsername, status: 'RUNNING' });
    prependActivity(`OS Reinstalled (${osName})`);
  }

  function handlePlanUpgraded(plan) {
    updateVpsPatch({
      specs: { vcpu: plan.vcpu, ramMb: plan.ramMb, diskGb: plan.diskGb },
      order: {
        amount: plan.monthlyPrice,
        package: { name: plan.name, vcpu: plan.vcpu, ramMb: plan.ramMb, diskGb: plan.diskGb, priceMonthly: plan.monthlyPrice },
      },
    });
    prependActivity(`Plan Upgraded (${plan.name})`);
  }

  if (loading) return <PageSkeleton />;
  if (!vps) {
    return (
      <div className={d.emptyCard}>
        <ServerCrash size={34} color="#EF4444" />
        <div style={{ fontSize: 16, fontWeight: 600 }}>{t('notFound')}</div>
        <Link href="/buyer/vps" className={d.btnPrimaryDark}>{tc('back')}</Link>
      </div>
    );
  }

  const pkg = vps.order?.package;
  const deleted = vps.status === 'DELETED';
  const suspended = vps.status === 'SUSPENDED';
  const errored = vps.status === 'ERROR';
  const transitioning = vps.status === 'REBOOTING' || vps.status === 'STARTING';

  const publicIpDisplay = vps.publicAccess?.host
    ? `${vps.publicAccess.host}${vps.publicAccess.loginPort ? `:${vps.publicAccess.loginPort}` : ''}`
    : (vps.ipAddress || null);
  const locationText = pkg?.location || vps.node?.location || 'Unknown';

  return (
    <>
      <VpsDashboard
        key={vps.id}
        vps={vps}
        dashboardUrl={`/api/buyer/vps/${vps.id}/dashboard`}
        actionUrl={`/api/buyer/vps/${vps.id}/action`}
        backHref="/buyer/vps"
        demoPowerControls={{
          onReboot: handleDemoReboot,
          onPowerOff: handleDemoPowerOff,
          onPowerOn: handleDemoPowerOn,
          onRefreshStatus: handleDemoRefreshStatus,
          busyAction,
          refreshing,
        }}
        activityOverride={activityLog}
        onRenameHostname={handleRenameHostname}
      >
        {(tab) => (
          <>
            {/* ============ OVERVIEW LEFT COLUMN: SERVER DETAILS ============ */}
            {tab === 'overview' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {(deleted || suspended || errored) && (
                  <div className={deleted ? d.noticeDanger : d.noticeWarn}>
                    {deleted ? t('deletedMsg') : suspended ? t('suspendedMsg') : t.rich('erroredMsg', { b: (c) => <strong>{c}</strong> })}
                  </div>
                )}

                <section className={d.card}>
                  <div className={d.cardHeader}>
                    <h2 className={d.cardTitle}>{t('serverDetail')}</h2>
                    {vps.order?.orderNumber && (
                      <Link
                        href={`/buyer/invoices/order/${vps.order.orderNumber}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontSize: 12, fontWeight: 600, color: '#10B981', textDecoration: 'none' }}
                      >
                        {tc('invoice')} →
                      </Link>
                    )}
                  </div>

                  <div className={d.kvList}>
                    <div className={d.kvRow}>
                      <span className={d.kvLabel}>IPv4</span>
                      <span className={d.kvValue}>
                        <span className={d.mono}>
                          {publicIpDisplay || (vps.ipAddress ? t('waitingNat') : t('pending'))}
                        </span>
                        {publicIpDisplay && (
                          <button
                            type="button"
                            className={d.iconBtn}
                            onClick={() => copyVal(publicIpDisplay, 'ipv4')}
                            title={td('copy')}
                            aria-label={td('copy')}
                          >
                            {copiedField === 'ipv4' ? <Check size={13} color="#10B981" /> : <Copy size={13} />}
                          </button>
                        )}
                        {antiSpoof?.protected && <span className={d.tagOk} title={t('antiSpoofTip')}>Anti-Spoof</span>}
                      </span>
                    </div>

                    <div className={d.kvRow}>
                      <span className={d.kvLabel}>{td('privateIp')}</span>
                      <span className={`${d.kvValue} ${d.mono}`}>{vps.ipAddress || '—'}</span>
                    </div>

                    <div className={d.kvRow}>
                      <span className={d.kvLabel}>{td('ipv6')}</span>
                      <span className={`${d.kvValue} ${d.mono}`}>{vps.ipv6Address || '—'}</span>
                    </div>

                    <div className={d.kvRow}>
                      <span className={d.kvLabel}>{t('locationLabel')}</span>
                      <span className={d.kvValue}>
                        <LocationBadge location={locationText} />
                      </span>
                    </div>

                    <div className={d.kvRow}>
                      <span className={d.kvLabel}>Product</span>
                      <span className={d.kvValue}>Cloud VPS ({vps.node?.type || 'Compute'})</span>
                    </div>

                    <div className={d.kvRow}>
                      <span className={d.kvLabel}>{td('plan')}</span>
                      <span className={d.kvValue}>{pkg?.name || '—'}</span>
                    </div>

                    <div className={d.kvRow}>
                      <span className={d.kvLabel}>Image</span>
                      <span className={d.kvValue}>
                        {vps.osTemplate ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                            <OsIcon os={vps.osTemplate} size={16} />
                            <span>{vps.osName || osLabel(vps.osTemplate)}</span>
                          </span>
                        ) : '—'}
                      </span>
                    </div>

                    <div className={d.kvRow}>
                      <span className={d.kvLabel}>{t('lblVmId')}</span>
                      <span className={`${d.kvValue} ${d.mono}`}>{vps.vmId || t('pending')}</span>
                    </div>

                    <div className={d.kvRow}>
                      <span className={d.kvLabel}>{t('lblUsername')}</span>
                      <span className={d.kvValue}>
                        <span className={d.mono}>{vps.loginUsername || 'root'}</span>
                        <button
                          type="button"
                          className={d.iconBtn}
                          onClick={() => copyVal(vps.loginUsername || 'root', 'user')}
                          title={td('copy')}
                          aria-label={td('copy')}
                        >
                          {copiedField === 'user' ? <Check size={13} color="#10B981" /> : <Copy size={13} />}
                        </button>
                      </span>
                    </div>

                    <div className={d.kvRow}>
                      <span className={d.kvLabel}>Root Password</span>
                      <span className={d.kvValue}>
                        {vps.rootPassword ? (
                          <>
                            <span className={d.mono} style={{ color: showPassword ? '#10B981' : '#F0F6FC' }}>
                              {showPassword ? vps.rootPassword : '••••••••••••'}
                            </span>
                            <button
                              type="button"
                              className={d.iconBtn}
                              onClick={() => setShowPassword((v) => !v)}
                              title={showPassword ? t('hidePw') : t('showPw')}
                              aria-label={showPassword ? t('hidePw') : t('showPw')}
                            >
                              {showPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                            <button
                              type="button"
                              className={d.iconBtn}
                              onClick={() => copyVal(vps.rootPassword, 'pw')}
                              title={td('copy')}
                              aria-label={td('copy')}
                            >
                              {copiedField === 'pw' ? <Check size={13} color="#10B981" /> : <Copy size={13} />}
                            </button>
                          </>
                        ) : (
                          <span style={{ color: '#8B949E' }}>{t('ownPassword')}</span>
                        )}
                        <button
                          type="button"
                          className={d.resetInlineBtn}
                          disabled={transitioning}
                          onClick={() => setResetConfirmOpen(true)}
                        >
                          Reset
                        </button>
                      </span>
                    </div>

                    <div className={d.kvRow}>
                      <span className={d.kvLabel}>{t('lblSeller')}</span>
                      <span className={d.kvValue}>{vps.order?.seller?.storeName || '—'}</span>
                    </div>

                    <div className={d.kvRow}>
                      <span className={d.kvLabel}>{t('lblBilling')}</span>
                      <span className={d.kvValue}>
                        {vps.order?.billingCycle === 'MONTHLY' ? 'Monthly' : (vps.order?.billingCycle || 'Monthly')}
                      </span>
                    </div>

                    {vps.order?.expiresAt && (
                      <div className={d.kvRow}>
                        <span className={d.kvLabel}>{t('lblExpires')}</span>
                        <span className={`${d.kvValue} ${d.mono}`}>
                          {new Date(vps.order.expiresAt).toLocaleDateString('en-GB')}
                        </span>
                      </div>
                    )}

                    {vps.createdAt && (
                      <div className={d.kvRow}>
                        <span className={d.kvLabel}>{t('createdLabel')}</span>
                        <span className={d.kvValue}>
                          {new Date(vps.createdAt).toLocaleString('en-GB')}
                        </span>
                      </div>
                    )}
                  </div>
                </section>

                {cluster?.clusterMode && (cluster.migrationHistory?.length > 0 || cluster.haEnabled) && (
                  <section className={d.card}>
                    <div className={d.cardHeader}>
                      <h2 className={d.cardTitle}>{t('haTitle')}</h2>
                    </div>
                    <div className={d.haGrid}>
                      <div className={d.haBox}>
                        <div className={d.haBoxLabel}>{t('liveOn')}</div>
                        <div className={`${d.haBoxValue} ${d.mono}`} style={{ color: '#10B981' }}>
                          {cluster.currentMemberName || '—'}
                        </div>
                      </div>
                      <div className={d.haBox}>
                        <div className={d.haBoxLabel}>{t('haStatus')}</div>
                        <div className={d.haBoxValue} style={{ color: cluster.haEnabled ? '#10B981' : '#8B949E' }}>
                          {cluster.haEnabled ? t('haOn') : t('haOff')}
                        </div>
                        {cluster.haGroup && (
                          <div style={{ fontSize: 11, color: '#6E7681', marginTop: 2 }}>
                            {t('haGroup', { group: cluster.haGroup })}
                          </div>
                        )}
                      </div>
                      <div className={d.haBox}>
                        <div className={d.haBoxLabel}>{t('migrations')}</div>
                        <div className={d.haBoxValue}>{cluster.migrationCount}</div>
                        {cluster.lastMigratedAt && (
                          <div style={{ fontSize: 11, color: '#6E7681', marginTop: 2 }}>
                            {t('lastMigrated', { date: new Date(cluster.lastMigratedAt).toLocaleDateString('en-GB') })}
                          </div>
                        )}
                      </div>
                    </div>

                    {cluster.migrationHistory?.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#9CA3AF', marginBottom: 2 }}>
                          {t('migrationHistory')}
                        </div>
                        {cluster.migrationHistory.slice(0, 10).map((m, i) => (
                          <div key={i} className={d.haHistoryRow}>
                            <span className={d.mono}>
                              <span style={{ color: '#8B949E' }}>{m.from || '?'}</span>
                              {' → '}
                              <strong style={{ color: '#10B981' }}>{m.to}</strong>
                            </span>
                            <span style={{ color: '#6E7681', fontSize: 11.5 }}>
                              {m.trigger} · {new Date(m.at).toLocaleString('en-GB')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}
              </div>
            )}

            {/* ============ GRAPHS ============ */}
            {tab === 'graphs' && <VpsGraphsTab vps={vps} />}

            {/* ============ NETWORK ============ */}
            {tab === 'network' && <VpsNetworkTab vps={vps} onActivity={prependActivity} />}

            {/* ============ FIREWALL ============ */}
            {tab === 'firewall' && <VpsFirewallTab onActivity={prependActivity} />}

            {/* ============ SNAPSHOTS ============ */}
            {tab === 'snapshots' && <VpsSnapshotsTab vps={vps} onActivity={prependActivity} />}

            {/* ============ CONSOLE ============ */}
            {tab === 'console' && <VpsConsoleTab vps={vps} onActivity={prependActivity} />}

            {/* ============ REINSTALL ============ */}
            {tab === 'reinstall' && <VpsReinstallTab vps={vps} onReinstalled={handleOsReinstalled} />}

            {/* ============ UPGRADE ============ */}
            {tab === 'upgrade' && <VpsUpgradeTab vps={vps} onUpgraded={handlePlanUpgraded} />}

            {/* ============ BILLING ============ */}
            {tab === 'billing' && <VpsBillingTab vps={vps} onActivity={prependActivity} />}
          </>
        )}
      </VpsDashboard>

      {/* Reset Root Password Confirmation Modal */}
      {resetConfirmOpen && typeof document !== 'undefined' && createPortal(
        <div className={d.modalBackdrop} onClick={() => setResetConfirmOpen(false)}>
          <div className={d.modalPanel} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className={d.modalHeader}>
              <div className={d.modalIconDanger}>
                <KeyRound size={18} />
              </div>
              <h3 className={d.modalTitle}>Reset Root Password?</h3>
            </div>
            <p className={d.modalBody}>
              Are you sure you want to reset the root password? The existing password for{' '}
              <strong style={{ color: '#F0F6FC' }}>{vps.hostname || 'this server'}</strong> will be
              immediately replaced with a newly generated secure random password.
            </p>
            <div style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              padding: '10px 12px',
              borderRadius: 8,
              background: 'rgba(245, 158, 11, 0.10)',
              border: '1px solid rgba(245, 158, 11, 0.28)',
              fontSize: 12.5,
              color: '#FBBF24',
            }}>
              <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>The new password will be revealed automatically so you can copy it right away.</span>
            </div>
            <div className={d.modalFooter}>
              <button
                type="button"
                className={d.btnOutlineDark}
                onClick={() => setResetConfirmOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={d.btnDangerDark}
                onClick={handleConfirmPasswordReset}
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
