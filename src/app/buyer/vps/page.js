'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import {
  Server, MapPin, Plus, Search, X, Terminal, RefreshCw, Settings2,
  Copy, Check, Eye, EyeOff, KeyRound, XCircle, AlertTriangle, Clock, Loader2, Disc, CheckCircle2, Receipt,
} from 'lucide-react';
import { api } from '../../lib/api';
import { CHIPS, bucketOf, countChips, applyChip } from '../../lib/vpsListFilter.mjs';
import useStatusLabel from '../../lib/useStatusLabel';
import { osLabel } from '../../lib/osIcon';
import { countryCodeFromLocation, countryOnly, regionName } from '../../lib/countryFlag';
import { useToast } from '../../components/Toast';
import ServerQuickActions from '../../components/ServerQuickActions';
import ExpiryReminder from '../../components/ExpiryReminder';
import ReinstallModal from '../../components/ReinstallModal';
import ResetPasswordModal from '../../components/ResetPasswordModal';
import WebHorizonReinstallModal from '../../components/WebHorizonReinstallModal';
import { ProductGridSkeleton } from '../../components/Skeleton';
import styles from '../../components/dashboard.module.css';
import v from './vpsList.module.css';
import ds from '../../components/vpsDashboard.module.css';

function getFeature(vps, key) {
  const f = vps?.order?.package?.features;
  if (f && typeof f[key] === 'boolean') return f[key];
  return true;
}

function formatRAM(mb) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`;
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

const isWindows = (os, user) => user === 'Administrator' || /windows|win[\d_-]|server[-_ ]?20\d\d/i.test(os || '');

// Status → dot/badge tone (demo palette). Anything not listed (UNKNOWN) is neutral grey.
const TONE = { RUNNING: 'ok', ACTIVE: 'ok', CREATING: 'warn', PROCESSING: 'warn', PENDING: 'warn', STOPPED: 'bad', ERROR: 'bad', SUSPENDED: 'bad' };
const CHIP_TONE = { running: 'ok', stopped: 'bad', suspended: 'bad', setup: 'warn' };

/**
 * Reseller-line helpers. Each resold VPS carries a per-line boolean rather than a
 * discriminator field, and its id lives under a line-specific key. Deriving both
 * in ONE place keeps a new line from being wired into some UI blocks but not
 * others (which fails silently — a row with no buttons).
 */
const isResellerLine = (r) => !!(r.webhorizon || r.hosthatch || r.cloudeka || r.vultr || r.datalix);
const lineProvider = (r) => (r.cloudeka ? 'cloudeka' : r.hosthatch ? 'hosthatch' : r.vultr ? 'vultr' : r.datalix ? 'datalix' : 'webhorizon');
const lineServiceId = (r) => (r.cloudeka ? r.cloudekaServerId : r.hosthatch ? r.hosthatchServiceId : r.vultr ? r.vultrServiceId : r.datalix ? r.datalixServiceId : r.webhorizonServiceId);

/** "vCPU · RAM · disk · OS · store" — the spec line under the hostname. */
function specLine({ cpu, ram, disk, diskLabel, os, store }) {
  return [cpu ? `${cpu} vCPU` : null, ram ? `${formatRAM(ram)} RAM` : null, disk ? `${disk} ${diskLabel}` : null, os ? osLabel(os) : null, store || null]
    .filter(Boolean).join(' · ');
}

export default function BuyerVpsPage() {
  const t = useTranslations('buyerVps');
  const td = useTranslations('vpsDashboard');
  const sl = useStatusLabel(); // RUNNING / SUSPENDED → translated label
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const [instances, setInstances] = useState([]);
  const [qdeVps, setQdeVps] = useState([]);
  const [manualVps, setManualVps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState('all'); // status chip filter (combined with search)
  const [copiedKey, setCopiedKey] = useState(null); // which copy button shows a check mark
  const copiedTimer = useRef(null);
  // Per-row login panel + password visibility. Default = closed / hidden.
  const [loginOpen, setLoginOpen] = useState({});
  const [shownPasswords, setShownPasswords] = useState({});
  // Which VPS's reinstall modal is open (null = closed)
  const [reinstallVps, setReinstallVps] = useState(null);
  const [resetVps, setResetVps] = useState(null); // VPS whose password is being reset (null = closed)
  const [whReinstallFor, setWhReinstallFor] = useState(null); // WebHorizon row whose reinstall dialog is open
  const [openInv, setOpenInv] = useState([]); // open UNPAID renewal invoices
  const { addToast } = useToast();

  // Match an open renewal invoice to a row by subscriptionId or anchor order.
  const openFor = (subId, orderNum) => openInv.find((i) =>
    (i.subscriptionId && subId && i.subscriptionId === subId) ||
    (i.orderNumber && orderNum && i.orderNumber === orderNum)) || null;

  const toggle = (setter, key, def = false) => setter((cur) => ({ ...cur, [key]: !(cur[key] ?? def) }));
  const isLoginOpen = (row) => loginOpen[row.key] ?? !!row.loginDefault;

  useEffect(() => () => clearTimeout(copiedTimer.current), []);

  async function copyToClipboard(text, label, mark = null) {
    try {
      await navigator.clipboard.writeText(text);
      addToast(`${label} ✓`, 'success');
      if (mark) {
        setCopiedKey(mark);
        clearTimeout(copiedTimer.current);
        copiedTimer.current = setTimeout(() => setCopiedKey(null), 1500);
      }
    } catch {
      addToast(t('clipboardBlocked'), 'error');
    }
  }

  async function loadVps() {
    try {
      const data = await api.get('/api/buyer/vps');
      setInstances(data.instances || []);
      // Reseller services all share one lightweight row shape (the backend
      // gives each a uniquely prefixed qdeServiceId). VPSTTT is included so its
      // buyers can actually see what they paid for; it ships canControl:false
      // because that line has no upstream API.
      setQdeVps([
        ...(data.webhorizonVps || []),
        ...(data.hosthatchVps || []),
        ...(data.vpstttVps || []),
        ...(data.cloudekaVps || []),
        ...(data.vultrVps || []),
        ...(data.datalixVps || []),
      ]);
      // Manual-fulfillment VPS/RDP — the backend synthesises these lightweight
      // rows (no VpsInstance). They lapse at order.expiresAt with NO auto-renew,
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
  // so the row flips to the new password without a manual reload.
  const whReinstallRunning = qdeVps.some((r) => (r.webhorizon && ['BUILDING', 'RESETTING'].includes(r.reinstall?.status)) || (r.hosthatch && r.passwordReset?.active));
  useEffect(() => {
    if (!whReinstallRunning) return undefined;
    const timer = setInterval(loadVps, 20000);
    return () => clearInterval(timer);
  }, [whReinstallRunning]);

  /** WebHorizon (Linux): ask the panel for a new root password. The worker verifies it over SSH
   *  before it replaces the one on the row; the page polls while the reset runs. */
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

  /** HostHatch: Linux → new root password from the provider's guest agent; Windows → new
   *  Administrator password through our agent. The row shows it once confirmed (polled above). */
  async function handleHhResetPassword(serviceId, hostname, windows) {
    if (!confirm(t(windows ? 'hhResetPwConfirmWin' : 'hhResetPwConfirm', { host: hostname || 'VPS' }))) return;
    setActionLoading(`${serviceId}-resetpw`);
    try {
      await api.post(`/api/buyer/hosthatch/${serviceId}/reset-password`, { confirm: true });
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
   * also charge this cycle. 402 → insufficient balance. VPSTTT is prepaid (no
   * recurring charge) and never gets this action.
   */
  async function handleRenewNow(provider, serviceId, r) {
    // A multi-month term (HostHatch bought for 6 months) renews by that term, not one month.
    const months = Number(r?.termMonths) || 1;
    const msg = months > 1
      ? t('renewNowConfirmTerm', { months, amount: Number(r.termPriceIdr || 0).toLocaleString('id-ID') })
      : t('renewNowConfirm');
    if (!confirm(msg)) return;
    setActionLoading(`${serviceId}-renew`);
    try {
      await api.post(`/api/buyer/reseller/${provider}/${serviceId}/renew-now`, {});
      // No auto-renew → there is no "next charge"; the row's end date simply moves.
      addToast(r?.autoRenew === false ? t('renewNowSuccessEnding', { months }) : t('renewNowSuccess'), 'success');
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
  async function handleEnableAutoRenew(provider, serviceId, r) {
    const months = Number(r?.termMonths) || 1;
    const amount = Number(r?.termPriceIdr ?? r?.monthlyPriceIdr ?? 0).toLocaleString('id-ID');
    const date = new Date(r.currentPeriodEnd).toLocaleDateString('id-ID', { dateStyle: 'medium' });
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
  // cancel (not yet cancelled/expired). Drives the "Cancel" menu item.
  function canCancel(vps) {
    if (vps?.status === 'DELETED') return false;
    if (vps?.billingMode === 'HOURLY') return !['EXPIRED', 'CANCELLED', 'COMPLETED'].includes(vps.order?.status);
    const s = vps?.subscription;
    return !!s && !s.cancelledAt && s.status === 'ACTIVE';
  }

  const dateId = (d) => new Date(d).toLocaleDateString('id-ID');
  const dueLink = (due) => due && (
    <Link href="/buyer/invoices" className={v.due}>{tc('renewalDue')} · Rp {due.amount.toLocaleString('id-ID')} →</Link>
  );
  const invoiceLink = (orderNumber) => orderNumber && (
    <Link href={`/buyer/invoices/order/${orderNumber}`} target="_blank" rel="noopener noreferrer" className={v.link}>{tc('invoice')} →</Link>
  );
  const loginItem = (key, def = false) => ({ key: 'login', label: (loginOpen[key] ?? def) ? t('hideLoginDetails') : t('loginDetails'), Icon: KeyRound, onClick: () => toggle(setLoginOpen, key, def) });

  /** Hypervisor (node) VPS → one normalised row. */
  function nodeRow(vps) {
    // NAT'd VPS: buyer dials publicAccess.host:loginPort (router public IP +
    // forwarded port). Direct-public-IP VPS: publicAccess is null and the
    // raw ipAddress IS the public IP.
    const pa = vps.publicAccess;
    const hasPublic = !!(pa && pa.host && pa.loginPort);
    // A NAT VPS whose public endpoint isn't resolved yet must NOT show
    // its private IP (unreachable) — show a "provisioning" state instead.
    const natPrivate = !hasPublic && isPrivateIp(vps.ipAddress);
    const natPending = hasPublic && pa.pending;
    const displayHost = hasPublic ? pa.host : (natPrivate ? null : vps.ipAddress);
    const address = hasPublic ? `${pa.host}:${pa.loginPort}` : displayHost;
    const user = vps.loginUsername || 'root';
    const rdp = hasPublic ? pa.loginProtocol === 'RDP' : isWindows(vps.osTemplate, user);
    const sshCommand = displayHost && !rdp ? `ssh ${user}@${hasPublic ? `${pa.host} -p ${pa.loginPort}` : displayHost}` : null;
    const key = `vps-${vps.id}`;
    const busy = !!actionLoading;
    const items = [
      { key: 'details', label: t('manageServer'), Icon: Settings2, href: `/buyer/vps/${vps.order?.orderNumber || vps.id}` },
      vps.status === 'RUNNING' && vps.vmId && getFeature(vps, 'console') && { key: 'console', label: t('actConsole'), Icon: Terminal, href: `/buyer/vps/${vps.id}/console`, target: '_blank' },
      (displayHost || vps.rootPassword) && loginItem(key),
      vps.status === 'RUNNING' && vps.vmId && ['PROXMOX', 'VIRTFUSION'].includes(vps.node?.type) && { key: 'resetpw', label: t('actResetPw'), Icon: KeyRound, disabled: busy, onClick: () => setResetVps(vps) },
      getFeature(vps, 'reinstall') && { key: 'reinstall', label: vps.vmId ? t('actReinstall') : t('titleReinstallWait'), Icon: RefreshCw, danger: true, disabled: !vps.vmId || busy, onClick: () => setReinstallVps(vps) },
      // The Billing tab's Danger zone asks for a type + reason, so the menu opens it.
      canCancel(vps) && { key: 'cancel', label: vps.billingMode === 'HOURLY' ? t('endHourlyRental') : t('titleCancelSub'), Icon: XCircle, danger: true, href: `/buyer/vps/${vps.order?.orderNumber || vps.id}#billing` },
    ].filter(Boolean);
    return {
      key,
      tone: TONE[vps.status] || 'off',
      bucket: bucketOf({ status: vps.status }),
      due: !!(vps.order?.orderNumber && openFor(vps.subscription?.id, vps.order.orderNumber)),
      statusText: sl(vps.status),
      hostname: vps.hostname || vps.order?.package?.name || 'VPS',
      href: `/buyer/vps/${vps.order?.orderNumber || vps.id}`,
      hourly: vps.billingMode === 'HOURLY',
      // Use the provisioned spec snapshot (variant + add-ons), not the package
      // BASE — a buyer on the "Plan 8GB" variant must see 8GB, not the 2GB base.
      spec: specLine({
        cpu: ((vps.specs?.vcpu ?? vps.order?.package?.vcpu) || 0) + (vps.addonVcpu || 0),
        ram: ((vps.specs?.ramMb ?? vps.order?.package?.ramMb) || 0) + (vps.addonRamMb || 0),
        disk: ((vps.specs?.diskGb ?? vps.order?.package?.diskGb) || 0) + (vps.addonDiskGb || 0),
        diskLabel: 'GB SSD',
        os: vps.osTemplate,
        store: vps.order?.seller?.storeName,
      }),
      location: vps.order?.package?.location,
      address,
      addressText: address || (natPrivate ? t('natProvisioning') : t('ipPending')),
      nat: natPending || natPrivate,
      hint: sshCommand || (rdp && address ? `RDP ${user}@${address}` : null),
      hintCopy: sshCommand || address,
      login: (displayHost || vps.rootPassword) ? { user, password: vps.rootPassword, missing: !vps.rootPassword, ssh: vps.rootPassword ? sshCommand : null } : null,
      billing: (
        <>
          {vps.order?.expiresAt && <span>{t('validUntil', { date: dateId(vps.order.expiresAt) })}</span>}
          <div className={v.billLinks}>
            {vps.order?.orderNumber && dueLink(openFor(vps.subscription?.id, vps.order.orderNumber))}
            {invoiceLink(vps.order?.orderNumber)}
          </div>
        </>
      ),
      notices: vps.subscription?.cancelledAt ? [
        <div key="cancelled" className={`${v.strip} ${v.amber}`}>
          <span><AlertTriangle size={14} />{t('subCancelled', { date: vps.order?.expiresAt ? dateId(vps.order.expiresAt) : t('endOfPeriod') })}</span>
        </div>,
      ] : [],
      menu: { endpoint: `/api/buyer/vps/${vps.id}/action`, status: vps.status, providerType: vps.node?.type, features: { ...vps.order?.package?.features, restart: !vps.disputeLocked && getFeature(vps, 'restart') }, items },
      search: [vps.hostname, vps.ipAddress, address, vps.order?.package?.location, vps.order?.orderNumber],
    };
  }

  /** Reseller VPS (WebHorizon, HostHatch, VPSTTT, Cloudeka, Vultr, Datalix) → one normalised row. */
  function resellerRow(r) {
    const reseller = isResellerLine(r);
    const provider = reseller ? lineProvider(r) : null;
    const sid = reseller ? lineServiceId(r) : null;
    const key = r.qdeServiceId;
    const user = r.loginUsername || 'root';
    const rdp = isWindows(r.os, user);
    const notices = [];
    if (r.processing) {
      notices.push(<div key="processing" className={`${v.strip} ${v.amber}`}><span><Clock size={14} />{(r.qdeStatus === 'ACTIVE' && r.processingNote) || t('preparingVps')}</span></div>);
    }
    if (r.hosthatch && !r.processing && ['DONE', 'RESOLVED'].includes(r.passwordReset?.status)) {
      const ok = r.passwordReset.status === 'DONE';
      notices.push(<div key="hhpw" className={`${v.strip} ${ok ? v.green : v.amber}`}><span>{ok ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}{ok ? t('hhPwDone') : t('hhPwFailed')}</span></div>);
    }
    if (r.webhorizon && r.reinstall && !r.processing) {
      const st = r.reinstall.status;
      const running = st === 'BUILDING' || st === 'RESETTING';
      const pw = r.reinstall.kind === 'password'; // a password-only reset shares the run model
      const tone = st === 'DONE' ? v.green : st === 'FAILED' ? v.red : st === 'NEEDS_ATTENTION' ? v.amber : v.blue;
      notices.push(
        <div key="whrun" className={`${v.strip} ${tone}`}>
          <span>
            {running ? <Loader2 size={14} className="spin" /> : st === 'DONE' ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
            <span>
              {running && <><strong>{pw ? t('whPwRunning') : t('whRiRunning', { os: r.reinstall.os })}</strong><br />{pw ? t('whPwRunningHint') : t('whRiRunningHint')}</>}
              {st === 'DONE' && (pw ? t('whPwDone') : t('whRiDone', { os: r.reinstall.os }))}
              {st === 'FAILED' && (pw ? t('whPwFailed') : t('whRiFailed'))}
              {st === 'NEEDS_ATTENTION' && (pw ? t('whPwAttention') : t('whRiAttention'))}
            </span>
          </span>
        </div>,
      );
    }
    // Invoice-due renewal: reseller lines auto-charge from the wallet at currentPeriodEnd.
    const renewing = reseller && r.qdeStatus === 'ACTIVE' && r.currentPeriodEnd;
    const endDate = renewing ? new Date(r.currentPeriodEnd).toLocaleDateString(locale, { dateStyle: 'medium' }) : null;
    const canRenew = r.renewable !== false && Number(r.termPriceIdr ?? r.monthlyPriceIdr ?? 0) > 0;
    // Bought without auto-renew: the renewer TERMINATES it on this date, so never
    // say "Renews". Offer both ways to keep it (pay one term now / switch auto-renew
    // on) unless it is sold once (Vultr metal type) or has no price to charge.
    if (renewing && r.autoRenew === false) {
      notices.push(
        <div key="ending" className={`${v.strip} ${v.amber}`}>
          <span><AlertTriangle size={14} />{canRenew ? t('endsHint') : t('endsHintOnce')}</span>
          {canRenew && (
            <span className={v.stripBtns}>
              <button type="button" className={v.btn} disabled={!!actionLoading} onClick={() => handleEnableAutoRenew(provider, sid, r)}>
                {actionLoading === `${sid}-autorenew` ? <Loader2 size={13} className="spin" /> : <Clock size={13} />} {t('enableAutoRenew')}
              </button>
              <button type="button" className={v.btnPrimary} disabled={!!actionLoading} onClick={() => handleRenewNow(provider, sid, r)}>
                {actionLoading === `${sid}-renew` ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />} {t('renewNow')}
              </button>
            </span>
          )}
        </div>,
      );
    }
    // SUSPENDED (short balance) — pay from wallet to reactivate + power on.
    if (reseller && r.qdeStatus === 'SUSPENDED') {
      notices.push(
        <div key="suspended" className={`${v.strip} ${v.amber}`}>
          <span><AlertTriangle size={14} />{t('suspendedHint')}</span>
          <button type="button" className={v.btnPrimary} disabled={!!actionLoading}
            onClick={() => handleReactivate(provider, sid, r.termPriceIdr ?? r.monthlyPriceIdr, Number(r.termMonths) || 1)}>
            {actionLoading === `${sid}-reactivate` ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />} {t('reactivate')}
          </button>
        </div>,
      );
    }
    const busy = !!actionLoading;
    const items = [
      reseller && { key: 'details', label: t('manageServer'), Icon: Settings2, href: `/buyer/vps/provider/${provider}/${sid}` },
      (r.password || r.ipAddress) && !r.processing && loginItem(key, !!(r.webhorizon && r.reinstall?.status === 'DONE')),
      renewing && r.autoRenew !== false && { key: 'renew', label: t('renewNow'), Icon: RefreshCw, disabled: busy, onClick: () => handleRenewNow(provider, sid, r) },
      r.webhorizon && r.canControl && !r.processing && r.canReinstall && { key: 'whreinstall', label: t('whReinstallBtn'), Icon: Disc, danger: true, disabled: busy, onClick: () => setWhReinstallFor({ serviceId: r.webhorizonServiceId, hostname: r.hostname }) },
      r.webhorizon && r.canControl && !r.processing && r.canResetPassword && { key: 'whresetpw', label: t('whResetPwBtn'), Icon: KeyRound, disabled: busy, onClick: () => handleWhResetPassword(r.webhorizonServiceId, r.hostname) },
      r.hosthatch && !r.processing && r.canResetPassword && { key: 'hhresetpw', label: t('whResetPwBtn'), Icon: KeyRound, disabled: busy, onClick: () => handleHhResetPassword(r.hosthatchServiceId, r.hostname, rdp) },
    ].filter(Boolean);
    // Power menu only for a line that reports canControl. VPSTTT never does —
    // it is fulfilled by hand and has no upstream API to call.
    const power = reseller && r.canControl && !r.processing;
    const statusKey = r.processing ? 'PROCESSING' : r.status;
    const pkg = r.order?.package;
    return {
      key,
      tone: TONE[statusKey] || 'off',
      bucket: bucketOf({ status: statusKey }),
      due: !!(r.order?.orderNumber && openFor(null, r.order.orderNumber)),
      statusText: statusKey === 'UNKNOWN' ? td('powerUnknown') : sl(statusKey),
      hostname: r.hostname,
      href: reseller ? `/buyer/vps/provider/${provider}/${sid}` : null,
      spec: specLine({ cpu: pkg?.vcpu, ram: pkg?.ramMb, disk: pkg?.diskGb, diskLabel: `GB ${td('disk')}`, os: r.os, store: r.order?.seller?.storeName }),
      location: r.location,
      address: r.ipAddress,
      addressText: r.ipAddress || t('ipPending'),
      hint: r.ipAddress && !r.processing ? (rdp ? `RDP ${user}@${r.ipAddress}` : `ssh ${user}@${r.ipAddress}`) : null,
      hintCopy: rdp ? r.ipAddress : `ssh ${user}@${r.ipAddress}`,
      login: (r.password || r.ipAddress) && !r.processing ? { user, password: r.password, missing: !r.password, ssh: r.password && !rdp ? `ssh ${user}@${r.ipAddress}` : null } : null,
      loginDefault: !!(r.webhorizon && r.reinstall?.status === 'DONE'),
      billing: (
        <>
          {renewing && (r.autoRenew === false
            ? <span className={v.ends}><AlertTriangle size={13} />{t('endsOn', { date: endDate })}</span>
            : <span>{t('renewsOn', { date: endDate })}</span>)}
          <span className={v.price}>{Number(r.termMonths) > 1
            ? t('pricePerTerm', { price: Number(r.termPriceIdr || 0).toLocaleString('id-ID'), months: r.termMonths })
            : t('pricePerMonth', { price: Number(r.monthlyPriceIdr || 0).toLocaleString('id-ID') })}</span>
          <div className={v.billLinks}>
            {r.order?.orderNumber && dueLink(openFor(null, r.order.orderNumber))}
            {invoiceLink(r.order?.orderNumber)}
          </div>
        </>
      ),
      notices,
      menu: power
        ? { endpoint: `/api/buyer/${provider}/${sid}/action`, status: r.status, capabilities: { start: r.powerState !== 'running', stop: r.powerState !== 'stopped', restart: r.powerState !== 'stopped' }, actionMap: { start: 'boot', stop: 'shutdown' }, items }
        : { capabilities: {}, items },
      search: [r.hostname, r.ipAddress, r.location, r.order?.orderNumber],
    };
  }

  /** Manual-fulfillment VPS/RDP (seller delivers access by hand) → one normalised row. */
  function manualRow(m) {
    const pkg = m.order?.package;
    return {
      key: `manual-${m.orderId}`,
      tone: m.delivered ? 'ok' : 'warn',
      bucket: bucketOf({ manual: true, delivered: m.delivered }),
      statusText: m.delivered ? t('manualStatusActive') : t('manualStatusPending'),
      hostname: m.hostname,
      href: `/buyer/orders/${m.orderId}`,
      spec: specLine({ cpu: m.specs?.vcpu ?? pkg?.vcpu, ram: m.specs?.ramMb ?? pkg?.ramMb, disk: m.specs?.diskGb ?? pkg?.diskGb, diskLabel: `GB ${td('disk')}`, store: m.order?.seller?.storeName }),
      location: m.location,
      address: m.ipAddress,
      addressText: m.ipAddress || t('ipPending'),
      billing: (
        <>
          <ExpiryReminder expiresAt={m.order?.expiresAt} />
          <div className={v.billLinks}><Link href={`/buyer/orders/${m.orderId}`} className={v.link}>{t('manualAccess')} →</Link></div>
        </>
      ),
      notices: [],
      menu: { capabilities: {}, items: [{ key: 'access', label: t('manualAccess'), Icon: KeyRound, href: `/buyer/orders/${m.orderId}` }] },
      search: [m.hostname, m.ipAddress, m.location],
    };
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

  const rows = [...instances.map(nodeRow), ...qdeVps.map(resellerRow), ...manualVps.map(manualRow)];
  const counts = countChips(rows);
  const activeChip = counts[chip] ? chip : 'all'; // a chip that emptied after a refresh falls back to All
  const byChip = applyChip(rows, activeChip);
  const q = query.trim().toLowerCase();
  const shown = q ? byChip.filter((r) => r.search.some((s) => String(s || '').toLowerCase().includes(q))) : byChip;

  // Demo behaviour: a click anywhere on a row opens its detail page — but never
  // when the click was on a control, inside the row's menu/dialog, or ended a text selection.
  const openRow = (e, href) => {
    if (!href || e.target.closest('a, button, input, label')) return;
    if (window.getSelection?.().toString()) return;
    router.push(href);
  };

  return (
    <div className={ds.theme}>
      <div className={v.head}>
        <div>
          <h1 className={styles.pageTitle}>{t('title')}</h1>
          <p className={styles.pageSubtitle}>{t('subtitle')}</p>
        </div>
        <div className={v.tools}>
          {rows.length > 0 && (
            <div className={v.search}>
              <Search size={15} className={v.searchIcon} aria-hidden="true" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('searchPlaceholder')} aria-label={t('searchPlaceholder')} />
              {query && (
                <button type="button" className={v.searchClear} onClick={() => setQuery('')} aria-label={t('searchClear')}>
                  <X size={13} />
                </button>
              )}
            </div>
          )}
          <Link href="/marketplace" className={v.deploy}><Plus size={16} strokeWidth={2.3} aria-hidden="true" />{t('deployVps')}</Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Server size={40} color="#d1d5db" /></div>
            <div className={styles.emptyTitle}>{t('emptyTitle')}</div>
            <div className={styles.emptyDesc}>{t('emptyDesc')}</div>
          </div>
        </div>
      ) : (
        <div className={v.wrap}>
          <fieldset className={v.chips} data-vps-chips>
            <legend className="sr-only">{t('chips.legend')}</legend>
            {CHIPS.filter((k) => k === 'all' || counts[k] > 0).map((k) => (
              <label key={k} className={v.chip} data-vps-chip={k}>
                <input type="radio" name="vps-chip" value={k} checked={activeChip === k} onChange={() => setChip(k)} />
                {CHIP_TONE[k] && <span className={`${v.dot} ${v[CHIP_TONE[k]]}`} aria-hidden="true" />}
                {k === 'due' && <Receipt size={13} aria-hidden="true" />}
                {t(`chips.${k}`)}
                <span className={v.chipCount} data-count>{counts[k]}</span>
              </label>
            ))}
          </fieldset>
          <div className={v.table}>
            <div className={v.cols} aria-hidden="true">
              <span>{t('colServer')}</span>
              <span>{t('colLocation')}</span>
              <span>{t('colNetwork')}</span>
              <span>{t('colBilling')}</span>
            </div>
            {shown.length === 0 && (
              <div className={v.empty}>
                <Search size={28} aria-hidden="true" />
                <strong>{t('noMatchTitle')}</strong>
                <span>{t('noMatch', { q: query.trim() })}</span>
              </div>
            )}
            {shown.map((row) => (
              <div key={row.key} className={v.item} data-vps-row>
                <div className={`${v.row} ${row.href ? v.clickable : ''}`} onClick={(e) => openRow(e, row.href)}>
                  <div className={v.server}>
                    <span className={v.dotWrap} title={row.statusText}><span className={`${v.dot} ${v[row.tone]}`} /></span>
                    <div className={v.ident}>
                      <div className={v.title}>
                        {row.href ? <Link href={row.href} className={v.host} data-vps-host>{row.hostname}</Link> : <span className={v.host} data-vps-host>{row.hostname}</span>}
                        <span className={`${v.badge} ${v[row.tone]}`}>{row.statusText}</span>
                        {row.hourly && <span className={v.hourly} title={t('hourlyBadgeTitle')}><Clock size={11} />{t('hourlyBadge')}</span>}
                      </div>
                      {row.spec && <div className={v.spec} title={row.spec}>{row.spec}</div>}
                    </div>
                  </div>
                  <Location location={row.location} locale={locale} />
                  <div className={v.net}>
                    <div className={v.ipLine}>
                      <span className={`${v.ip} ${row.address ? '' : v.muted}`} title={row.addressText}>{row.addressText}</span>
                      {row.nat && <span className={v.nat} title={t('natSetupHint')}>{t('natSetup')}</span>}
                      {row.address && (
                        <button type="button" className={v.iconBtn} onClick={() => copyToClipboard(row.address, 'IP', `ip-${row.key}`)} aria-label={t('copyLabel', { label: 'IP' })} title={t('copyLabel', { label: 'IP' })}>
                          {copiedKey === `ip-${row.key}` ? <Check size={13} className={v.copied} /> : <Copy size={13} />}
                        </button>
                      )}
                      {row.login && (
                        <button type="button" className={v.iconBtn} onClick={() => toggle(setLoginOpen, row.key, !!row.loginDefault)} aria-expanded={isLoginOpen(row)} aria-label={t('loginDetails')} title={t('loginDetails')}>
                          <KeyRound size={13} />
                        </button>
                      )}
                    </div>
                    {row.hint && (
                      <button type="button" className={v.hint} onClick={() => copyToClipboard(row.hintCopy, row.hint.startsWith('ssh') ? 'SSH command' : 'RDP', `hint-${row.key}`)} title={row.hint.startsWith('ssh') ? t('copySsh') : t('copyLabel', { label: 'RDP' })}>
                        {copiedKey === `hint-${row.key}` ? t('copiedHint', { value: row.hint }) : row.hint}
                      </button>
                    )}
                  </div>
                  <div className={v.colActions}>
                    <div className={v.billing}>{row.billing}</div>
                    {/* stopPropagation: the menu and its confirm dialog are portals, and React
                        still bubbles their clicks through this cell up to the row link. */}
                    <div className={v.rowBtns}>
                      {row.href && <Link href={row.href} className={v.manage} data-vps-manage>{t('manage')}</Link>}
                      <div className={v.kebab} onClick={(e) => e.stopPropagation()}>
                        <ServerQuickActions {...row.menu} hostname={row.hostname} onRefresh={loadVps} />
                      </div>
                    </div>
                  </div>
                </div>
                {/* Login first: a finished reinstall notice says the new password is shown above. */}
                {row.login && isLoginOpen(row) && (
                  <div className={v.login}>
                    <div className={v.loginHead}><KeyRound size={11} /> {t('loginHeader')}</div>
                    <LoginRow label={t('userLabel')} value={row.login.user} onCopy={() => copyToClipboard(row.login.user, t('userLabel'))} />
                    {row.login.missing ? (
                      <LoginRow label={t('passwordLabel')} value={t('passwordUnavailable')} />
                    ) : (
                      <LoginRow
                        label={t('passwordLabel')}
                        value={shownPasswords[row.key] ? row.login.password : '••••••••••'}
                        onCopy={() => copyToClipboard(row.login.password, t('passwordLabel'))}
                        extra={(
                          <button type="button" className={v.iconBtn} onClick={() => toggle(setShownPasswords, row.key)}
                            aria-label={shownPasswords[row.key] ? t('hidePassword') : t('showPassword')} title={shownPasswords[row.key] ? t('hidePassword') : t('showPassword')}>
                            {shownPasswords[row.key] ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                        )}
                      />
                    )}
                    {row.login.ssh && <LoginRow label="SSH" value={row.login.ssh} onCopy={() => copyToClipboard(row.login.ssh, 'SSH command')} />}
                  </div>
                )}
                {row.notices}
              </div>
            ))}
          </div>
        </div>
      )}

      <ReinstallModal
        open={!!reinstallVps}
        accessFields
        vpsId={reinstallVps?.id}
        currentOs={reinstallVps?.osTemplate}
        currentHostname={reinstallVps?.hostname || ''}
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
    </div>
  );
}

/** LOCATION cell: flag + country in the UI language, city underneath when the location names one. */
function Location({ location, locale }) {
  const cc = countryCodeFromLocation(location);
  const country = regionName(cc, locale) || countryOnly(location) || '—';
  const parts = String(location || '').split(',').map((s) => s.trim()).filter(Boolean);
  const city = parts.length > 1 ? parts.slice(0, -1).join(', ') : null;
  return (
    <div className={v.loc} title={location || undefined}>
      {cc
        ? <img src={`https://flagcdn.com/w40/${cc}.png`} srcSet={`https://flagcdn.com/w80/${cc}.png 2x`} alt="" loading="lazy" />
        : <MapPin size={16} aria-hidden="true" />}
      <span style={{ minWidth: 0 }}>{country}{city && <span className={v.city}>{city}</span>}</span>
    </div>
  );
}

function LoginRow({ label, value, onCopy, extra = null }) {
  const t = useTranslations('buyerVps');
  return (
    <div className={v.loginRow}>
      <span>{label}</span>
      <code>{value}</code>
      {extra}
      {onCopy && (
        <button type="button" className={v.iconBtn} onClick={onCopy} aria-label={t('copyLabel', { label })} title={t('copyLabel', { label })}>
          <Copy size={14} />
        </button>
      )}
    </div>
  );
}

