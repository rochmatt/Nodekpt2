'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Cpu, Database, HardDrive, MapPin, Globe, Building2, Server,
  Play, RotateCcw, Square, Terminal, RefreshCw,
  Copy, Eye, EyeOff, KeyRound, XCircle, AlertTriangle, Clock, Loader2, Disc, CheckCircle2, Power,
} from 'lucide-react';
import { api } from '../../lib/api';
import useStatusLabel from '../../lib/useStatusLabel';
import { useToast } from '../../components/Toast';
import ServerQuickActions from '../../components/ServerQuickActions';
import ExpiryReminder from '../../components/ExpiryReminder';
import ReinstallModal from '../../components/ReinstallModal';
import ResetPasswordModal from '../../components/ResetPasswordModal';
import WebHorizonReinstallModal from '../../components/WebHorizonReinstallModal';
import { ProductGridSkeleton } from '../../components/Skeleton';
import styles from '../../components/dashboard.module.css';

function getFeature(vps, key) {
  const f = vps?.order?.package?.features;
  if (f && typeof f[key] === 'boolean') return f[key];
  return true;
}

function formatRAM(mb) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`;
}

function getStatusClass(status) {
  const map = {
    RUNNING: styles.statusRunning,
    STOPPED: styles.statusStopped,
    CREATING: styles.statusCreating,
    ERROR: styles.statusError,
    DELETED: styles.statusCancelled,
  };
  return map[status] || '';
}

// RFC1918 + CGNAT — a private IP behind a NAT router that a buyer can NEVER
// connect to directly. Such a VPS must show its public NAT endpoint, not this.
function isPrivateIp(ip) {
  if (!ip) return false;
  return /^10\./.test(ip)
    || /^192\.168\./.test(ip)
    || /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
    || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip);
}


/**
 * Reseller-line helpers. Each resold VPS carries a per-line boolean rather than a
 * discriminator field, and its id lives under a line-specific key. Deriving both
 * in ONE place keeps a new line from being wired into some UI blocks but not
 * others (which fails silently — a card with no buttons).
 */
const isResellerLine = (v) => !!(v.webhorizon || v.hosthatch || v.cloudeka || v.vultr || v.datalix);
const lineProvider = (v) => (v.cloudeka ? 'cloudeka' : v.hosthatch ? 'hosthatch' : v.vultr ? 'vultr' : v.datalix ? 'datalix' : 'webhorizon');
const lineServiceId = (v) => (v.cloudeka ? v.cloudekaServerId : v.hosthatch ? v.hosthatchServiceId : v.vultr ? v.vultrServiceId : v.datalix ? v.datalixServiceId : v.webhorizonServiceId);

export default function BuyerVpsPage() {
  const t = useTranslations('buyerVps');
  const td = useTranslations('vpsDashboard');
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const tc = useTranslations('common');
  const [instances, setInstances] = useState([]);
  const [qdeVps, setQdeVps] = useState([]);
  const [manualVps, setManualVps] = useState([]);
  const [revealed, setRevealed] = useState({});
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  // Per-VPS toggle for password visibility. Default = all hidden.
  const [shownPasswords, setShownPasswords] = useState({});
  // Which VPS's reinstall modal is open (null = closed)
  const [reinstallVps, setReinstallVps] = useState(null);
  const [resetVps, setResetVps] = useState(null); // VPS whose password is being reset (null = closed)
  const [whReinstallFor, setWhReinstallFor] = useState(null); // WebHorizon card whose reinstall dialog is open
  // Which VPS's cancel-subscription confirm is open (null = closed)
  const [cancelVps, setCancelVps] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [openInv, setOpenInv] = useState([]); // open UNPAID renewal invoices
  const { addToast } = useToast();

  // Match an open renewal invoice to a card by subscriptionId or anchor order.
  const openFor = (subId, orderNum) => openInv.find((i) =>
    (i.subscriptionId && subId && i.subscriptionId === subId) ||
    (i.orderNumber && orderNum && i.orderNumber === orderNum)) || null;

  function togglePassword(vpsId) {
    setShownPasswords((cur) => ({ ...cur, [vpsId]: !cur[vpsId] }));
  }

  async function copyToClipboard(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      addToast(`${label} ✓`, 'success');
    } catch {
      addToast(t('clipboardBlocked'), 'error');
    }
  }

  async function loadVps() {
    try {
      const data = await api.get('/api/buyer/vps');
      setInstances(data.instances || []);
      // Reseller services all share one lightweight card shape (the backend
      // gives each a uniquely prefixed qdeServiceId) — render them with the same
      // block. VPSTTT is included so its buyers can actually see what they paid
      // for; it ships canControl:false because that line has no upstream API.
      setQdeVps([
        ...(data.webhorizonVps || []),
        ...(data.hosthatchVps || []),
        ...(data.vpstttVps || []),
        ...(data.cloudekaVps || []),
        ...(data.vultrVps || []),
        ...(data.datalixVps || []),
      ]);
      // Manual-fulfillment VPS/RDP — the backend synthesises these lightweight
      // cards (no VpsInstance). They lapse at order.expiresAt with NO auto-renew,
      // so the expiry reminder is the key thing to surface here.
      setManualVps(data.manualVps || []);
      api.get('/api/buyer/renewal-invoices/open').then((d) => setOpenInv(d.invoices || [])).catch(() => {});
    } catch {
      // empty
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { const timer = setTimeout(loadVps, 0); return () => clearTimeout(timer); }, []);

  // A WebHorizon reinstall finishes server-side (build → password reset): refresh every 20 s while one runs,
  // so the card flips to the new password without a manual reload.
  const whReinstallRunning = qdeVps.some((v) => v.webhorizon && ['BUILDING', 'RESETTING'].includes(v.reinstall?.status));
  useEffect(() => {
    if (!whReinstallRunning) return undefined;
    const timer = setInterval(loadVps, 20000);
    return () => clearInterval(timer);
  }, [whReinstallRunning]);


  /**
   * Reseller power control — Boot/Shutdown/Restart.
   *
   * `provider` selects the endpoint: WebHorizon proxies to VirtFusion, HostHatch
   * to cloud.hosthatch.com. Both take the BARE service uuid — never the prefixed
   * `qdeServiceId` (`wh-…`/`hh-…`), which the server would fail to match.
   */
  async function handleWhAction(serviceId, action, provider = 'webhorizon') {
    // Guard the disruptive power actions behind a confirm — one misclick otherwise
    // powers off / reboots a running server instantly. Boot is non-disruptive (skip).
    if (action === 'shutdown' && !confirm(t('shutdownConfirm'))) return;
    if (action === 'restart' && !confirm(t('restartConfirm'))) return;
    setActionLoading(`${serviceId}-${action}`);
    try {
      await api.post(`/api/buyer/${provider}/${serviceId}/action`, { action });
      addToast(t('actionSuccess', { action }), 'success');
      setTimeout(loadVps, 1500);
    } catch (err) {
      addToast(err.message || t('actionFailed'), 'error');
    } finally {
      setActionLoading(null);
    }
  }

  /** WebHorizon (Linux): ask the panel for a new root password. The worker verifies it over SSH
   *  before it replaces the one on the card; the card polls while the reset runs. */
  async function handleWhResetPassword(serviceId, hostname) {
    if (!confirm(t('whResetPwConfirm', { host: hostname || 'VPS' }))) return;
    setActionLoading(`${serviceId}-resetpw`);
    try {
      await api.post(`/api/buyer/webhorizon/${serviceId}/reset-password`, { confirm: true });
      addToast(t('whResetPwStarted'), 'success');
      loadVps();
    } catch (err) {
      addToast(err.message || t('whResetPwFailed'), 'error');
    } finally {
      setActionLoading(null);
    }
  }

  /**
   * Pay the next reseller renewal cycle EARLY from the wallet. Hits the shared
   * single-debit money path (same the hourly renewer uses), so the worker won't
   * also charge this cycle. 402 → insufficient balance. webhorizon/hosthatch
   * only — VPSTTT is prepaid (no recurring charge).
   */
  async function handleRenewNow(provider, serviceId, v) {
    // A multi-month term (HostHatch bought for 6 months) renews by that term, not one month.
    const months = Number(v?.termMonths) || 1;
    const msg = months > 1
      ? t('renewNowConfirmTerm', { months, amount: Number(v.termPriceIdr || 0).toLocaleString('id-ID') })
      : t('renewNowConfirm');
    if (!confirm(msg)) return;
    setActionLoading(`${serviceId}-renew`);
    try {
      await api.post(`/api/buyer/reseller/${provider}/${serviceId}/renew-now`, {});
      // No auto-renew → there is no "next charge"; the card's end date simply moves.
      addToast(v?.autoRenew === false ? t('renewNowSuccessEnding', { months }) : t('renewNowSuccess'), 'success');
      setTimeout(loadVps, 1200);
    } catch (err) {
      addToast(err.message || t('renewNowFailed'), 'error');
    } finally {
      setActionLoading(null);
    }
  }

  /**
   * Switch auto-renew ON for a reseller VPS bought without it (the renewer would
   * otherwise terminate it at its end date). ON only — the backend offers no "off".
   */
  async function handleEnableAutoRenew(provider, serviceId, v) {
    const months = Number(v?.termMonths) || 1;
    const amount = Number(v?.termPriceIdr ?? v?.monthlyPriceIdr ?? 0).toLocaleString('id-ID');
    const date = new Date(v.currentPeriodEnd).toLocaleDateString('id-ID', { dateStyle: 'medium' });
    if (!confirm(t('enableAutoRenewConfirm', { date, amount, months }))) return;
    setActionLoading(`${serviceId}-autorenew`);
    try {
      await api.post(`/api/buyer/reseller/${provider}/${serviceId}/auto-renew`, { on: true });
      addToast(t('enableAutoRenewSuccess', { date }), 'success');
      setTimeout(loadVps, 800);
    } catch (err) {
      addToast(err.message || t('enableAutoRenewFailed'), 'error');
    } finally {
      setActionLoading(null);
    }
  }

  /**
   * Reactivate a SUSPENDED reseller VPS from the wallet: charges the owed cycle,
   * flips ACTIVE, powers the box back on. 402 → insufficient balance (top up).
   */
  async function handleReactivate(provider, serviceId, priceIdr, months = 1) {
    const amount = Number(priceIdr || 0).toLocaleString('id-ID');
    if (!confirm(months > 1 ? t('reactivateConfirmTerm', { amount, months }) : t('reactivateConfirm', { amount }))) return;
    setActionLoading(`${serviceId}-reactivate`);
    try {
      await api.post(`/api/buyer/reseller/${provider}/${serviceId}/reactivate`, {});
      addToast(t('reactivateSuccess'), 'success');
      setTimeout(loadVps, 1500);
    } catch (err) {
      addToast(err.message || t('reactivateFailed'), 'error');
    } finally {
      setActionLoading(null);
    }
  }

  // True when this VPS has an active recurring subscription the buyer can still
  // cancel (not yet cancelled/expired). Drives the "Cancel" button visibility.
  function canCancel(vps) {
    const s = vps?.subscription;
    return !!s && !s.cancelledAt && s.status === 'ACTIVE';
  }

  async function handleCancel() {
    if (!cancelVps) return;
    setCancelLoading(true);
    try {
      const r = await api.post(`/api/buyer/vps/${cancelVps.id}/cancel`, { reason: 'buyer_manual' });
      addToast(r.message || t('cancelTitle'), 'success');
      setCancelVps(null);
      await loadVps();
    } catch (err) {
      addToast(err.message || t('cancelFailed'), 'error');
    } finally {
      setCancelLoading(false);
    }
  }

  if (loading) return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
      gap: 16,
      padding: 16,
    }}>
      <ProductGridSkeleton count={4} />
    </div>
  );

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t('title')}</h1>
        <p className={styles.pageSubtitle}>{t('subtitle')}</p>
      </div>

      {qdeVps.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 16, marginBottom: 20 }}>
          {qdeVps.map((v) => (
            <div key={v.qdeServiceId} style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, padding: 16, boxShadow: '0 1px 2px rgba(15,23,42,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 10 }}>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 15, display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Server size={16} color="#0d9488" /> {v.hostname}
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 999, ...(v.processing ? { background: 'var(--tw-amber-100)', color: 'var(--tw-amber-800)' } : v.status === 'RUNNING' ? { background: 'var(--tw-green-100)', color: 'var(--tw-green-800)' } : { background: 'var(--tw-red-100)', color: 'var(--tw-red-800)' }) }}>
                  {v.processing ? 'Diproses' : v.status === 'RUNNING' ? 'Aktif' : v.status}
                </span>
              </div>
              {v.processing ? (
                <div style={{ fontSize: 13, color: 'var(--tw-amber-800)', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 8, padding: '10px 12px', display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Clock size={15} /> {v.processingNote || t('preparingVps')}
                </div>
              ) : (
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div><span style={{ color: 'var(--text-tertiary)', fontWeight: 600 }}>IP:</span> <code>{v.ipAddress || '—'}</code></div>
                  <div><span style={{ color: 'var(--text-tertiary)', fontWeight: 600 }}>User:</span> <code>{v.loginUsername}</code></div>
                  {v.webhorizon && v.powerState && !v.reinstall?.status?.match(/^(BUILDING|RESETTING|NEEDS_ATTENTION)$/) && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ color: 'var(--text-tertiary)', fontWeight: 600 }}>{t('whPower')}:</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600, color: v.powerState === 'running' ? 'var(--tw-green-800)' : 'var(--tw-red-700)' }}>
                        <Power size={13} /> {v.powerState === 'running' ? t('whPowerRunning') : t('whPowerStopped')}
                      </span>
                    </div>
                  )}
                  {v.password && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flexWrap: 'wrap' }}>
                      <span style={{ color: 'var(--text-tertiary)', fontWeight: 600 }}>Password:</span>
                      <code style={{ overflowWrap: 'anywhere', wordBreak: 'break-all', minWidth: 0 }}>{revealed[v.qdeServiceId] ? v.password : '••••••••'}</code>
                      <button type="button" onClick={() => setRevealed((r) => ({ ...r, [v.qdeServiceId]: !r[v.qdeServiceId] }))} style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--accent-primary)', display: 'inline-flex' }} aria-label="toggle password">
                        {revealed[v.qdeServiceId] ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  )}
                </div>
              )}
              {v.webhorizon && v.reinstall && !v.processing && (() => {
                const st = v.reinstall.status;
                const tone = st === 'DONE' ? ['--tw-green-50', '--tw-green-200', '--tw-green-800']
                  : st === 'FAILED' ? ['--tw-red-50', '--tw-red-200', '--tw-red-800']
                    : st === 'NEEDS_ATTENTION' ? ['--tw-amber-50', '--tw-amber-200', '--tw-amber-800']
                      : ['--tw-blue-50', '--tw-blue-200', '--tw-blue-800'];
                const running = st === 'BUILDING' || st === 'RESETTING';
                const pw = v.reinstall.kind === 'password'; // a password-only reset shares the run model
                return (
                  <div style={{ marginTop: 10, display: 'flex', gap: 8, padding: '9px 11px', borderRadius: 8, fontSize: 12.5, lineHeight: 1.5, background: `var(${tone[0]})`, border: `1px solid var(${tone[1]})`, color: `var(${tone[2]})` }}>
                    {running ? <Loader2 size={15} className="spin" style={{ flexShrink: 0, marginTop: 1 }} />
                      : st === 'DONE' ? <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                        : <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />}
                    <span>
                      {running && <><strong>{pw ? t('whPwRunning') : t('whRiRunning', { os: v.reinstall.os })}</strong><br />{pw ? t('whPwRunningHint') : t('whRiRunningHint')}</>}
                      {st === 'DONE' && (pw ? t('whPwDone') : t('whRiDone', { os: v.reinstall.os }))}
                      {st === 'FAILED' && (pw ? t('whPwFailed') : t('whRiFailed'))}
                      {st === 'NEEDS_ATTENTION' && (pw ? t('whPwAttention') : t('whRiAttention'))}
                    </span>
                  </div>
                );
              })()}
              {isResellerLine(v) && <Link href={`/buyer/vps/provider/${lineProvider(v)}/${lineServiceId(v)}`} className="btn btn-secondary btn-sm">{td('details')}</Link>}
              {/* Any reseller line that reports canControl. VPSTTT never does —
                  it is fulfilled by hand and has no upstream API to call. */}
              {isResellerLine(v) && v.canControl && !v.processing && (
                <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--bg-secondary)', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <ServerQuickActions endpoint={`/api/buyer/${lineProvider(v)}/${lineServiceId(v)}/action`} status={v.status} capabilities={{ start: v.powerState !== 'running', stop: v.powerState !== 'stopped', restart: v.powerState !== 'stopped' }} hostname={v.hostname} actionMap={{ start: 'boot', stop: 'shutdown' }} onRefresh={loadVps} />
                  {!v.powerState && <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{td('powerUnknown')}</span>}
                  {v.webhorizon && v.canReinstall && (
                    <button type="button" disabled={!!actionLoading}
                      onClick={() => setWhReinstallFor({ serviceId: v.webhorizonServiceId, hostname: v.hostname })}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 600, padding: '6px 11px', borderRadius: 7, cursor: actionLoading ? 'default' : 'pointer', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>
                      <Disc size={13} /> {t('whReinstallBtn')}
                    </button>
                  )}
                  {v.webhorizon && v.canResetPassword && (
                    <button type="button" disabled={!!actionLoading}
                      onClick={() => handleWhResetPassword(v.webhorizonServiceId, v.hostname)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 600, padding: '6px 11px', borderRadius: 7, cursor: actionLoading ? 'default' : 'pointer', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>
                      {actionLoading === `${v.webhorizonServiceId}-resetpw` ? <Loader2 size={13} className="spin" /> : <KeyRound size={13} />} {t('whResetPwBtn')}
                    </button>
                  )}
                </div>
              )}
              {/* Invoice-due renewal (Phase 2) — reseller lines auto-charge from
                  the wallet at currentPeriodEnd; buyer can pay one cycle early.
                  webhorizon/hosthatch only — VPSTTT is prepaid (no recurring). */}
              {isResellerLine(v) && v.qdeStatus === 'ACTIVE' && v.currentPeriodEnd && (() => {
                const provider = lineProvider(v);
                const sid = lineServiceId(v);
                const busy = actionLoading === `${sid}-renew`;
                const endDate = new Date(v.currentPeriodEnd).toLocaleDateString('id-ID', { dateStyle: 'medium' });
                // Bought without auto-renew: the renewer TERMINATES it on this date, so never
                // say "Renews". Offer both ways to keep it (pay one term now / switch auto-renew
                // on) unless it is sold once (Vultr metal type) or has no price to charge.
                if (v.autoRenew === false) {
                  const canRenew = v.renewable !== false && Number(v.termPriceIdr ?? v.monthlyPriceIdr ?? 0) > 0;
                  const arBusy = actionLoading === `${sid}-autorenew`;
                  return (
                    <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', flexDirection: 'column', gap: 2 }}>
                        <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--tw-amber-700)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <AlertTriangle size={13} /> {t('endsOn', { date: endDate })}
                        </span>
                        <span style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>{canRenew ? t('endsHint') : t('endsHintOnce')}</span>
                      </span>
                      {canRenew && (
                        <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                          <button type="button" disabled={!!actionLoading}
                            onClick={() => handleEnableAutoRenew(provider, sid, v)}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 600, padding: '6px 12px', borderRadius: 7, cursor: actionLoading ? 'default' : 'pointer', background: 'transparent', border: '1px solid var(--accent-primary)', color: 'var(--accent-primary)', opacity: arBusy ? 0.6 : 1 }}>
                            {arBusy ? <Loader2 size={13} className="spin" /> : <Clock size={13} />} {t('enableAutoRenew')}
                          </button>
                          <button type="button" disabled={!!actionLoading}
                            onClick={() => handleRenewNow(provider, sid, v)}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 600, padding: '6px 12px', borderRadius: 7, cursor: actionLoading ? 'default' : 'pointer', background: 'var(--accent-primary)', border: '1px solid var(--accent-primary)', color: 'var(--text-inverse)', opacity: busy ? 0.6 : 1 }}>
                            {busy ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />} {t('renewNow')}
                          </button>
                        </span>
                      )}
                    </div>
                  );
                }
                return (
                  <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, color: 'var(--text-tertiary)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Clock size={13} /> {t('renewsOn', { date: endDate })}
                    </span>
                    <button type="button" disabled={!!actionLoading}
                      onClick={() => handleRenewNow(provider, sid, v)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 600, padding: '6px 12px', borderRadius: 7, cursor: actionLoading ? 'default' : 'pointer', background: 'var(--accent-primary)', border: '1px solid var(--accent-primary)', color: 'var(--text-inverse)', opacity: busy ? 0.6 : 1 }}>
                      {busy ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />} {t('renewNow')}
                    </button>
                  </div>
                );
              })()}
              {/* SUSPENDED (short balance) — pay from wallet to reactivate + power on. */}
              {isResellerLine(v) && v.qdeStatus === 'SUSPENDED' && (() => {
                const provider = lineProvider(v);
                const sid = lineServiceId(v);
                const busy = actionLoading === `${sid}-reactivate`;
                return (
                  <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, color: 'var(--tw-amber-700)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <AlertTriangle size={13} /> {t('suspendedHint')}
                    </span>
                    <button type="button" disabled={!!actionLoading}
                      onClick={() => handleReactivate(provider, sid, v.termPriceIdr ?? v.monthlyPriceIdr, Number(v.termMonths) || 1)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 600, padding: '6px 12px', borderRadius: 7, cursor: actionLoading ? 'default' : 'pointer', background: 'var(--accent-primary)', border: '1px solid var(--accent-primary)', color: 'var(--text-inverse)', opacity: busy ? 0.6 : 1 }}>
                      {busy ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />} {t('reactivate')}
                    </button>
                  </div>
                );
              })()}
              <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--bg-secondary)', fontSize: 12, color: '#94a3b8', display: 'flex', justifyContent: 'space-between' }}>
                <span>{v.location}</span>
                <span>{Number(v.termMonths) > 1
                  ? t('pricePerTerm', { price: Number(v.termPriceIdr || 0).toLocaleString('id-ID'), months: v.termMonths })
                  : `Rp ${Number(v.monthlyPriceIdr).toLocaleString('id-ID')}/bln`}</span>
              </div>
              {v.order?.orderNumber && (() => {
                const due = openFor(null, v.order?.orderNumber);
                return (
                  <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                    {due && <Link href="/buyer/invoices" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: 'var(--tw-amber-800)', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 999, padding: '2px 9px', textDecoration: 'none' }}>{tc('renewalDue')} · Rp {due.amount.toLocaleString('id-ID')} →</Link>}
                    <Link href={`/buyer/invoices/order/${v.order.orderNumber}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-primary)', textDecoration: 'none' }}>{tc('invoice')} →</Link>
                  </div>
                );
              })()}
            </div>
          ))}
        </div>
      )}

      {manualVps.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 16, marginBottom: 20 }}>
          {manualVps.map((v) => (
            <div key={v.orderId} style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, padding: 16, boxShadow: '0 1px 2px rgba(15,23,42,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 10 }}>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 15, display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                  <Server size={16} color="#0d9488" style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.hostname}</span>
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 999, flexShrink: 0, ...(v.delivered ? { background: 'var(--tw-green-100)', color: 'var(--tw-green-800)' } : { background: 'var(--tw-amber-100)', color: 'var(--tw-amber-800)' }) }}>
                  {v.delivered ? t('manualStatusActive') : t('manualStatusPending')}
                </span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {v.ipAddress && <div><Globe size={12} style={{ verticalAlign: 'middle', marginRight: 6, color: '#94a3b8' }} /><code>{v.ipAddress}</code></div>}
                {v.location && <div><MapPin size={12} style={{ verticalAlign: 'middle', marginRight: 6, color: '#94a3b8' }} />{v.location}</div>}
                {v.order?.seller?.storeName && <div><Building2 size={12} style={{ verticalAlign: 'middle', marginRight: 6, color: '#94a3b8' }} />{v.order.seller.storeName}</div>}
              </div>
              <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <ExpiryReminder expiresAt={v.order?.expiresAt} />
                <Link href={`/buyer/orders/${v.orderId}`} style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-primary)', textDecoration: 'none', whiteSpace: 'nowrap' }}>{t('manualAccess')} →</Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {instances.length === 0 && qdeVps.length === 0 && manualVps.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Server size={40} color="#d1d5db" /></div>
            <div className={styles.emptyTitle}>{t('emptyTitle')}</div>
            <div className={styles.emptyDesc}>{t('emptyDesc')}</div>
          </div>
        </div>
      ) : (
        <div className={styles.vpsGrid}>
          {instances.map((vps) => {
            // NAT'd VPS: buyer dials publicAccess.host:loginPort (router public IP +
            // forwarded port). Direct-public-IP VPS: publicAccess is null and the
            // raw ipAddress IS the public IP. Compose the display+SSH strings once.
            const pa = vps.publicAccess;
            const hasPublic = !!(pa && pa.host && pa.loginPort);
            // A NAT VPS whose public endpoint isn't resolved yet must NOT show
            // its private IP (unreachable) — show a "provisioning" state instead.
            const natPrivate = !hasPublic && isPrivateIp(vps.ipAddress);
            const natPending = hasPublic && pa.pending;
            const displayHost = hasPublic ? pa.host : (natPrivate ? null : vps.ipAddress);
            const displayValue = hasPublic ? `${pa.host}:${pa.loginPort}` : (natPrivate ? t('natProvisioning') : (vps.ipAddress || t('ipPending')));
            const sshHost = hasPublic ? `${pa.host} -p ${pa.loginPort}` : vps.ipAddress;
            const sshCommand = (hasPublic || (!natPrivate && vps.ipAddress)) ? `ssh ${vps.loginUsername || 'root'}@${sshHost}` : null;
            return (
            <div key={vps.id} className={styles.vpsCard}>
              <div className={styles.vpsHeader}>
                <a href={`/buyer/vps/${vps.order?.orderNumber || vps.id}`} className={styles.vpsName} style={{ color: 'var(--primary, #6366f1)', textDecoration: 'none' }}>
                  {vps.hostname || vps.order?.package?.name || 'VPS'}
                </a>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <ServerQuickActions endpoint={`/api/buyer/vps/${vps.id}/action`} status={vps.status} providerType={vps.node?.type} features={{ ...vps.order?.package?.features, restart: !vps.disputeLocked && getFeature(vps, 'restart') }} hostname={vps.hostname} onRefresh={loadVps} />
                  {vps.billingMode === 'HOURLY' && (
                    <span title={t('hourlyBadgeTitle')} style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', border: '1px solid var(--tint-accent-line)',
                      borderRadius: 999, padding: '2px 9px', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap',
                    }}>
                      <Clock size={11} />{t('hourlyBadge')}
                    </span>
                  )}
                  <span className={`${styles.statusBadge} ${getStatusClass(vps.status)}`}>
                    {['RUNNING', 'STOPPED'].includes(vps.status) ? `● ${sl(vps.status)}` : sl(vps.status)}
                  </span>
                </div>
              </div>

              <div className={styles.vpsSpecs}>
                {/* Use the provisioned spec snapshot (variant + add-ons), not the
                    package BASE — a buyer on the "Plan 8GB" variant must see 8GB,
                    not the package's 2GB base. specs is set at provision time. */}
                <div className={styles.vpsSpec}><Cpu size={12} color="#9ca3af" />{(((vps.specs?.vcpu ?? vps.order?.package?.vcpu) || 0) + (vps.addonVcpu || 0)) || '-'} vCPU</div>
                <div className={styles.vpsSpec}><Database size={12} color="#9ca3af" />{(() => { const r = ((vps.specs?.ramMb ?? vps.order?.package?.ramMb) || 0) + (vps.addonRamMb || 0); return r ? formatRAM(r) : '-'; })()}</div>
                <div className={styles.vpsSpec}><HardDrive size={12} color="#9ca3af" />{(((vps.specs?.diskGb ?? vps.order?.package?.diskGb) || 0) + (vps.addonDiskGb || 0)) || '-'} GB SSD</div>
                <div className={styles.vpsSpec}><MapPin size={12} color="#9ca3af" />{vps.order?.package?.location || '-'}</div>
                <div className={styles.vpsSpec}><Globe size={12} color="#9ca3af" />{displayValue}</div>
                <div className={styles.vpsSpec}><Building2 size={12} color="#9ca3af" />{vps.order?.seller?.storeName || '-'}</div>
              </div>

              {/* Login credentials — buyer needs quick access without digging
                  into the detail page. Password is masked by default with a
                  show/hide toggle + copy button. */}
              {(displayHost || vps.rootPassword) && (
                <div style={{
                  background: 'var(--bg-primary)', border: '1px solid var(--border-color)',
                  borderRadius: 8, padding: '0.6rem 0.75rem', marginBottom: '0.75rem',
                  fontSize: '0.78rem',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    <KeyRound size={11} color="#9ca3af" /> {t('loginHeader')}
                  </div>
                  <LoginRow
                    label={hasPublic ? `${pa.loginProtocol} (Public)` : 'IP'}
                    value={displayValue}
                    canCopy={!!displayHost}
                    onCopy={() => copyToClipboard(displayValue, 'Access')}
                    extra={(natPending || natPrivate) ? (
                      <span title={t('natSetupHint')} style={{ fontSize: 10, fontWeight: 600, color: 'var(--tw-amber-700)', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 6, padding: '1px 6px', whiteSpace: 'nowrap' }}>
                        {t('natSetup')}
                      </span>
                    ) : null} />
                  <LoginRow label={t('userLabel')} value={vps.loginUsername || 'root'} canCopy
                    onCopy={() => copyToClipboard(vps.loginUsername || 'root', t('userLabel'))} />
                  {vps.rootPassword ? (
                    <LoginRow
                      label={t('passwordLabel')}
                      value={shownPasswords[vps.id] ? vps.rootPassword : '••••••••••'}
                      canCopy
                      mono
                      extra={
                        <button
                          type="button"
                          onClick={() => togglePassword(vps.id)}
                          style={tinyBtn}
                          title={shownPasswords[vps.id] ? t('hidePassword') : t('showPassword')}
                        >
                          {shownPasswords[vps.id] ? <EyeOff size={10} /> : <Eye size={10} />}
                        </button>
                      }
                      onCopy={() => copyToClipboard(vps.rootPassword, t('passwordLabel'))}
                    />
                  ) : (
                    <LoginRow label={t('passwordLabel')} value={t('passwordUnavailable')} />
                  )}
                  {sshCommand && vps.rootPassword && (
                    <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed var(--border-color-hover)' }}>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(sshCommand, 'SSH command')}
                        style={{
                          ...tinyBtn,
                          width: '100%', padding: '4px 8px',
                          fontFamily: 'var(--font-mono, monospace)', fontSize: 11,
                          color: 'var(--text-muted-strong)',
                        }}
                        title={t('copySsh')}
                      >
                        <Copy size={10} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
                        {sshCommand}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {vps.order?.expiresAt && (
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                  {t('validUntil', { date: new Date(vps.order.expiresAt).toLocaleDateString('id-ID') })}
                </div>
              )}
              {vps.order?.orderNumber && (() => {
                const due = openFor(vps.subscription?.id, vps.order?.orderNumber);
                return (
                  <div style={{ marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <Link href={`/buyer/invoices/order/${vps.order.orderNumber}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--accent-primary)', textDecoration: 'none' }}>{tc('invoice')} →</Link>
                    {due && <Link href="/buyer/invoices" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.7rem', fontWeight: 700, color: 'var(--tw-amber-800)', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 999, padding: '2px 9px', textDecoration: 'none' }}>{tc('renewalDue')} · Rp {due.amount.toLocaleString('id-ID')} →</Link>}
                  </div>
                );
              })()}
              {vps.subscription?.cancelledAt && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', color: 'var(--tw-amber-700)', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 7, padding: '6px 10px', marginBottom: '0.75rem' }}>
                  <AlertTriangle size={13} />
                  {t('subCancelled', { date: vps.order?.expiresAt ? new Date(vps.order.expiresAt).toLocaleDateString('id-ID') : t('endOfPeriod') })}
                </div>
              )}

              <div className={styles.btnGroup}>
                {vps.status === 'RUNNING' && vps.vmId && getFeature(vps, 'console') && (
                  <Link
                    href={`/buyer/vps/${vps.id}/console`}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.actionBtn}
                    title={t('titleConsole')}
                  >
                    <Terminal size={13} />{t('actConsole')}
                  </Link>
                )}
                {vps.status === 'RUNNING' && vps.vmId && ['PROXMOX', 'VIRTFUSION'].includes(vps.node?.type) && (
                  <button
                    className={styles.actionBtn}
                    onClick={() => setResetVps(vps)}
                    disabled={!!actionLoading}
                    title={t('titleResetPw')}
                  >
                    <KeyRound size={13} />{t('actResetPw')}
                  </button>
                )}
                {getFeature(vps, 'reinstall') && (
                  <button
                    className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                    onClick={() => setReinstallVps(vps)}
                    disabled={!vps.vmId || !!actionLoading}
                    title={!vps.vmId ? t('titleReinstallWait') : t('titleReinstallReady')}
                  >
                    <RefreshCw size={13} />{t('actReinstall')}
                  </button>
                )}
                {canCancel(vps) && (
                  <button
                    className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                    onClick={() => setCancelVps(vps)}
                    disabled={!!actionLoading}
                    title={t('titleCancelSub')}
                  >
                    <XCircle size={13} />{t('actCancel')}
                  </button>
                )}
              </div>
            </div>
            );
          })}
        </div>
      )}

      {cancelVps && (
        <div
          onClick={() => !cancelLoading && setCancelVps(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: 'var(--bg-card)', borderRadius: 12, maxWidth: 420, width: '100%', padding: 24, boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <div style={{ width: 38, height: 38, borderRadius: 9, background: 'var(--tw-red-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <XCircle size={20} color="#dc2626" />
              </div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600, color: 'var(--text)' }}>{t('cancelTitle')}</h3>
            </div>
            <p style={{ margin: '0 0 18px', fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
              {t('cancelBodyA')} <strong style={{ color: 'var(--text)' }}>{cancelVps.hostname || cancelVps.order?.package?.name}</strong> {t('cancelBodyB')}{' '}
              <strong style={{ color: 'var(--text)' }}>{cancelVps.order?.expiresAt ? new Date(cancelVps.order.expiresAt).toLocaleDateString('id-ID') : t('endOfPeriod')}</strong>{t('cancelBodyC')}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                onClick={() => setCancelVps(null)}
                disabled={cancelLoading}
                style={{ padding: '8px 16px', borderRadius: 7, border: '1px solid var(--border)', background: 'var(--bg-card)', color: 'var(--text)', fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer' }}
              >
                {t('cancelKeep')}
              </button>
              <button
                onClick={handleCancel}
                disabled={cancelLoading}
                style={{ padding: '8px 16px', borderRadius: 7, border: 'none', background: '#dc2626', color: 'var(--text-inverse)', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer', opacity: cancelLoading ? 0.7 : 1 }}
              >
                {cancelLoading ? t('cancelLoading') : t('cancelConfirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      <ReinstallModal
        open={!!reinstallVps}
        vpsId={reinstallVps?.id}
        currentOs={reinstallVps?.osTemplate}
        nodeType={reinstallVps?.node?.type}
        onClose={() => setReinstallVps(null)}
        onCompleted={() => { setReinstallVps(null); loadVps(); }}
      />

      {whReinstallFor && (
        <WebHorizonReinstallModal
          serviceId={whReinstallFor.serviceId}
          hostname={whReinstallFor.hostname}
          onClose={() => setWhReinstallFor(null)}
          onStarted={() => { setWhReinstallFor(null); loadVps(); }}
        />
      )}

      <ResetPasswordModal
        open={!!resetVps}
        endpoint={resetVps ? `/api/buyer/vps/${resetVps.id}/reset-password` : ''}
        windows={/windows|win[\d_-]|server[-_ ]?20\d\d/i.test(resetVps?.osTemplate || '')}
        panelGenerated={resetVps?.node?.type === 'VIRTFUSION'}
        username={resetVps?.loginUsername || undefined}
        onClose={() => setResetVps(null)}
        onCompleted={() => { loadVps(); }}
      />
    </>
  );
}

const tinyBtn = {
  background: 'transparent', border: '1px solid var(--border-color-hover)',
  borderRadius: 4, padding: '2px 6px', cursor: 'pointer',
  fontSize: 11, lineHeight: 1, color: 'var(--text-muted-strong)',
};

function LoginRow({ label, value, canCopy = false, onCopy, mono = false, extra = null }) {
  const t = useTranslations('buyerVps');
  const td = useTranslations('vpsDashboard');
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3,
      fontSize: '0.78rem',
    }}>
      <span style={{ minWidth: 64, color: 'var(--text-tertiary)', fontWeight: 500 }}>{label}</span>
      <span style={{
        flex: 1, color: 'var(--text-primary)', fontWeight: 600,
        fontFamily: mono || label === 'IP' || label === 'Password' || label === 'User'
          ? 'var(--font-mono, monospace)' : 'inherit',
        wordBreak: 'break-all',
      }}>
        {value}
      </span>
      {extra}
      {canCopy && (
        <button
          type="button"
          onClick={onCopy}
          style={tinyBtn}
          title={t('copyLabel', { label: label.toLowerCase() })}
        >
          <Copy size={10} />
        </button>
      )}
    </div>
  );
}
