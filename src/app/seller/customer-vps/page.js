'use client';

/**
 * Seller-scoped mirror of a buyer's VPS dashboard. Lists every VPS a customer
 * bought FROM THIS SELLER with the same status / spec / IP / login / port view
 * the buyer sees (WHMCS-style "view service"), PLUS power control — the seller
 * can start / shut down / restart and reinstall a customer's VPS. Backend scopes
 * every action by order.sellerId; the buyer's root password is never exposed.
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Server, Cpu, Database, HardDrive, MapPin, Globe, User, Search, Building2, Clock, Settings2, X, Check, Loader2, ChevronDown, Play, Power, RotateCcw, RefreshCw, AlertTriangle, Download, KeyRound, Eye, EyeOff, Copy, Terminal, Trash2, Wallet, Recycle, CalendarClock } from 'lucide-react';
import { api } from '../../lib/api';
import { previewData } from '@/preview/api.mjs';
import { osLabel } from '../../lib/osIcon';
import useStatusLabel from '../../lib/useStatusLabel';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import EscapeToClose from '../../components/EscapeToClose';
import ResetPasswordModal from '../../components/ResetPasswordModal';
import ServerQuickActions from '../../components/ServerQuickActions';
import ServerDetailsModal from './ServerDetailsModal';

// Compact IDR formatter for the bare-metal earnings stat (e.g. "Rp 1.234.567").
const fmtIdr = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
// Hours-per-month for hourly rentals — 624 h = 1 month (operator billing convention).
const HOURS_PER_MONTH = 624;

function formatRAM(mb) {
  if (!mb) return '-';
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`;
}

function getStatusClass(status) {
  const map = {
    RUNNING: styles.statusRunning,
    STOPPED: styles.statusStopped,
    CREATING: styles.statusCreating,
    ERROR: styles.statusError,
    SUSPENDED: styles.statusError,
  };
  return map[status] || '';
}

export default function SellerCustomerVpsPage() {
  const t = useTranslations('sellerCustomerVps');
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const { addToast } = useToast();
  const [instances, setInstances] = useState(() => previewData('/api/seller/customer-vps', { role: 'SELLER' })?.instances || []);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState('');
  const [portVps, setPortVps] = useState(null); // VPS whose ports are being edited (null = closed)
  const [draft, setDraft] = useState({});       // { [mappingId]: publicPort string }
  const [saving, setSaving] = useState(null);    // mappingId currently saving
  const [savingOs, setSavingOs] = useState(false); // OS-family toggle saving
  const [open, setOpen] = useState(() => new Set()); // expanded customer keys
  const toggleOpen = (key) => setOpen((s) => { const n = new Set(s); n.has(key) ? n.delete(key) : n.add(key); return n; });
  const [acting, setActing] = useState(null); // `${vpsId}:${action}` currently running
  // Reinstall modal
  const [reVps, setReVps] = useState(null);         // VPS being reinstalled (null = closed)
  const [reOptions, setReOptions] = useState([]);   // available OS images
  const [reLoadingOs, setReLoadingOs] = useState(false);
  const [reForm, setReForm] = useState({ osSlug: '', password: '', createSnapshot: false, ack: false });
  const [reBusy, setReBusy] = useState(false);
  const [ctVps, setCtVps] = useState(null);         // VPS being cancel+terminated (null = closed)
  const [ctPreview, setCtPreview] = useState(null); // refund basis/prorate from the API (null = loading)
  const [ctForm, setCtForm] = useState({ mode: 'PARTIAL', amount: '', ack: false });
  const [ctBusy, setCtBusy] = useState(false);
  const [resetVps, setResetVps] = useState(null);   // VPS whose password is being reset (null = closed)
  const [repushing, setRepushing] = useState(null); // vpsId whose pending NAT rules are being re-pushed
  const [churn, setChurn] = useState(null); // reseller VPS churn summary (null until loaded)
  const [revealed, setRevealed] = useState(() => new Set()); // vpsIds whose password is shown
  const toggleReveal = (id) => setRevealed((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const copyText = (v) => { try { navigator.clipboard?.writeText(String(v)); addToast(t('copied'), 'success'); } catch { /* ignore */ } };

  const load = useCallback(() => api.get('/api/seller/customer-vps')
    .then((d) => setInstances(d.instances || []))
    .catch(() => setInstances([])), []);

  // Bare-metal servers rented to customers (dedicated servers) — a separate list
  // from node-VPS. Gated by the same baremetal feature switch; a graceful [] on
  // any error so a seller without bare-metal (or without the feature) sees nothing.
  const [bmServers, setBmServers] = useState([]);
  const [bmDetailsOrderId, setBmDetailsOrderId] = useState(null);
  const [bmPower, setBmPower] = useState({}); // orderId → 'on' | 'off' | null (live BMC state)
  const loadBm = useCallback(() => api.get('/api/seller/baremetal/customer-servers')
    .then((d) => setBmServers(d.servers || []))
    .catch(() => setBmServers([])), []);

  // Add-IPv4 modal: seller records an extra IPv4 on a customer's bare-metal rental. The API folds the
  // recurring price into the subscription and issues a prorated invoice the buyer pays.
  const [ipv4For, setIpv4For] = useState(null); // the bare-metal customer server (sv) or null
  const [ipv4Ip, setIpv4Ip] = useState('');
  const [ipv4Prefix, setIpv4Prefix] = useState(32); // 32 = single IP; 24..31 = subnet block
  const [ipv4Busy, setIpv4Busy] = useState(false);
  const openIpv4 = (sv) => { setIpv4For(sv); setIpv4Ip(''); setIpv4Prefix(sv.ipv4Options?.[0]?.prefix || 32); };
  async function submitIpv4() {
    if (!ipv4For) return;
    // Accept a pasted CIDR ("178.83.163.40/29") — the block size comes from the dropdown, so drop
    // any trailing /NN and keep just the network address.
    const ip = ipv4Ip.trim().split('/')[0].trim();
    if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip) || ip.split('.').some((o) => Number(o) > 255)) { addToast(t('bmIpv4Invalid'), 'error'); return; }
    setIpv4Busy(true);
    try {
      const r = await api.post(`/api/seller/baremetal/customer-servers/${ipv4For.orderId}/ipv4`, { ip, prefix: ipv4Prefix });
      addToast(t('bmIpv4Added', { ip: r.ip, amount: fmtIdr(r.monthlyDelta) }), 'success');
      setIpv4For(null); setIpv4Ip('');
      loadBm();
    } catch (e) { addToast(e.message || t('bmIpv4Failed'), 'error'); }
    finally { setIpv4Busy(false); }
  }

  useEffect(() => { load().finally(() => setLoading(false)); }, [load]);
  useEffect(() => { loadBm(); }, [loadBm]);
  useEffect(() => { api.get('/api/seller/reseller-churn?days=30').then((d) => setChurn(d)).catch(() => {}); }, []);

  // ---- bare-metal operator power (seller drives a customer's RENTED dedicated box) ----
  async function doBmPower(sv, action) {
    const name = sv.server.label || 'server';
    const isNk = sv.powerModel === 'BUTTON' || sv.server.bmcProtocol === 'NANOKVM';
    if (action === 'STOP' && !window.confirm(t(isNk ? 'bmNkConfirmForceOff' : 'confirmStop', { name }))) return;
    if (action === 'RESTART' && !window.confirm(t('confirmRestart', { name }))) return;
    if (action === 'POWER_CYCLE' && !window.confirm(t('bmConfirmPowerCycle', { name }))) return;
    setActing(`bm:${sv.orderId}:${action}`);
    try {
      const r = await api.post(`/api/seller/baremetal/customer-servers/${sv.orderId}/action`, { action });
      if (r.powerState) setBmPower((p) => ({ ...p, [sv.orderId]: r.powerState }));
      addToast(t('actionOk'), 'success');
    } catch (e) { addToast(e.message || t('actionFailed'), 'error'); }
    finally { setActing(null); }
  }
  async function refreshBmPower(sv) {
    setActing(`bmread:${sv.orderId}`);
    try {
      const r = await api.get(`/api/seller/baremetal/customer-servers/${sv.orderId}/power`);
      setBmPower((p) => ({ ...p, [sv.orderId]: r.powerState || null }));
    } catch (e) { addToast(e.message || t('actionFailed'), 'error'); }
    finally { setActing(null); }
  }
  // Seller reclaims a SUSPENDED box now (skip the grace window) → back to the pool.
  async function doBmRelease(sv) {
    const name = sv.server.label || 'server';
    if (!window.confirm(t('bmConfirmRelease', { name }))) return;
    setActing(`bmrelease:${sv.orderId}`);
    try {
      await api.post(`/api/seller/baremetal/customer-servers/${sv.orderId}/release`, {});
      addToast(t('bmReleaseOk'), 'success');
      loadBm();
    } catch (e) { addToast(e.message || t('bmReleaseFailed'), 'error'); }
    finally { setActing(null); }
  }
  function bmConsoleUrl(sv) {
    const s = sv.server;
    if (!s.bmcHost) return null;
    if (s.bmcProtocol === 'VPRO_AMT') return `http://${s.bmcHost}:${s.bmcPort || 16992}`;
    return `https://${s.bmcHost}${s.bmcPort ? `:${s.bmcPort}` : ''}`;
  }
  function openBmConsole(sv) {
    const url = bmConsoleUrl(sv);
    if (!url) { addToast(t('bmConsoleNoHost'), 'error'); return; }
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function openPorts(vps) {
    const ports = vps.publicAccess?.ports || [];
    setDraft(Object.fromEntries(ports.map((p) => [p.id, String(p.publicPort)])));
    setPortVps(vps);
  }

  async function savePort(mappingId) {
    const val = parseInt(draft[mappingId], 10);
    if (!Number.isInteger(val) || val < 1 || val > 65535) { addToast(t('portInvalid'), 'error'); return; }
    setSaving(mappingId);
    try {
      await api.put(`/api/seller/customer-vps/${portVps.id}/ports/${mappingId}`, { publicPort: val });
      addToast(t('portSaved', { port: val }), 'success');
      await load();
      setPortVps(null);
    } catch (e) {
      addToast(e.message || t('portFailed'), 'error');
    } finally { setSaving(null); }
  }

  async function setOsFamily(family) {
    setSavingOs(true);
    try {
      await api.put(`/api/seller/customer-vps/${portVps.id}/os-family`, { osFamily: family });
      addToast(t('osSaved', { os: family === 'windows' ? 'Windows (RDP)' : 'Linux (SSH)' }), 'success');
      await load();
      setPortVps(null);
    } catch (e) {
      addToast(e.message || t('osFailed'), 'error');
    } finally { setSavingOs(false); }
  }

  // Re-push this VPS's PENDING NAT rules — for a seller who just fixed the router.
  async function repushPorts(vps) {
    setRepushing(vps.id);
    try {
      const { repushed: rp } = await api.post(`/api/seller/customer-vps/${vps.id}/ports/retry`, {});
      if (rp?.remaining > 0) addToast(t('natRepushFailed', { count: rp.remaining, error: rp.error || '' }), 'error');
      else if (rp?.pushed > 0) addToast(t('natRepushOk', { count: rp.pushed }), 'success');
      else addToast(t('natRepushNone'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('actionFailed'), 'error');
    } finally { setRepushing(null); }
  }

  // Power control — start / stop / restart the customer's VM.
  async function doAction(vps, action) {
    if (action === 'stop' && !window.confirm(t('confirmStop', { name: vps.hostname || 'VPS' }))) return;
    if (action === 'restart' && !window.confirm(t('confirmRestart', { name: vps.hostname || 'VPS' }))) return;
    setActing(`${vps.id}:${action}`);
    try {
      await api.post(`/api/seller/customer-vps/${vps.id}/action`, { action });
      addToast(t('actionOk'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('actionFailed'), 'error');
    } finally { setActing(null); }
  }

  async function openReinstall(vps) {
    setReVps(vps);
    setReForm({ osSlug: '', password: '', createSnapshot: false, ack: false });
    setReOptions([]);
    setReLoadingOs(true);
    try {
      const d = await api.get(`/api/seller/customer-vps/${vps.id}/reinstall/options`);
      const opts = d.options || [];
      setReOptions(opts);
      // Preselect the current OS if we can tell, else the default/first.
      const cur = opts.find((o) => o.isCurrent) || opts.find((o) => o.isDefault) || opts[0];
      if (cur) setReForm((f) => ({ ...f, osSlug: cur.slug }));
    } catch (e) {
      addToast(e.message || t('reinstallFailed'), 'error');
    } finally { setReLoadingOs(false); }
  }

  async function submitReinstall() {
    if (!reForm.osSlug || !reForm.ack) return;
    setReBusy(true);
    try {
      await api.post(`/api/seller/customer-vps/${reVps.id}/reinstall`, {
        osSlug: reForm.osSlug,
        password: reForm.password || undefined,
        createSnapshot: reForm.createSnapshot,
      });
      addToast(t('reinstallStarted'), 'success');
      setReVps(null);
      await load();
    } catch (e) {
      addToast(e.message || t('reinstallFailed'), 'error');
    } finally { setReBusy(false); }
  }

  async function openCancelTerminate(vps) {
    setCtVps(vps); setCtPreview(null); setCtForm({ mode: 'PARTIAL', amount: '', ack: false });
    try {
      const p = await api.get(`/api/seller/customer-vps/${vps.id}/cancel-terminate/preview`);
      setCtPreview(p);
      // Default: prorated partial (editable). Hourly VPS have no prepaid tail → no refund.
      setCtForm({ mode: p.billingMode === 'HOURLY' ? 'NONE' : 'PARTIAL', amount: String(p.proratedAmount ?? 0), ack: false });
    } catch (e) { addToast(e.message || t('ctLoadFailed'), 'error'); setCtVps(null); }
  }

  async function submitCancelTerminate() {
    if (!ctVps || !ctForm.ack) return;
    setCtBusy(true);
    try {
      const body = { confirm: true, refundMode: ctForm.mode };
      if (ctForm.mode === 'PARTIAL') body.refundAmount = Math.max(0, Number(ctForm.amount) || 0);
      const r = await api.post(`/api/seller/customer-vps/${ctVps.id}/cancel-terminate`, body);
      const refunded = Number(r.refundAmount || 0);
      addToast(refunded > 0 ? t('ctDoneRefund', { amount: refunded.toLocaleString('id-ID') }) : t('ctDone'), 'success');
      setCtVps(null);
      await load();
    } catch (e) {
      addToast(e.message || t('ctFailed'), 'error');
    } finally { setCtBusy(false); }
  }

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return instances;
    return instances.filter((v) => {
      const b = v.order?.buyer;
      return `${v.hostname || ''} ${v.ipAddress || ''} ${v.order?.orderNumber || ''} ${b?.name || ''} ${b?.email || ''} ${v.order?.package?.name || ''}`
        .toLowerCase().includes(s);
    });
  }, [instances, q]);

  // Group VPS by customer so each buyer's servers sit together (not mixed up).
  const groups = useMemo(() => {
    const map = new Map();
    for (const v of filtered) {
      const b = v.order?.buyer;
      const key = b?.id || b?.email || 'unknown';
      if (!map.has(key)) map.set(key, { key, buyer: b, vps: [] });
      map.get(key).vps.push(v);
    }
    const arr = Array.from(map.values());
    arr.forEach((g) => g.vps.sort((a, b) => String(a.hostname || '').localeCompare(String(b.hostname || ''))));
    arr.sort((a, b) => String(a.buyer?.name || a.buyer?.email || '').localeCompare(String(b.buyer?.name || b.buyer?.email || '')));
    return arr;
  }, [filtered]);

  function renderVmCard(vps) {
    const pa = vps.publicAccess;
    const displayValue = pa ? `${pa.host}:${pa.loginPort}` : (vps.ipAddress || t('ipPending'));
    return (
      <div key={vps.id} className={styles.vpsCard}>
        <div className={styles.vpsHeader}>
          <div style={{ minWidth: 0 }}>
            <Link href={`/seller/customer-vps/${vps.id}`} className={styles.vpsName}>{vps.hostname || vps.order?.package?.name || 'VPS'}</Link>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 1 }}>{vps.order?.orderNumber || ''}</div>
          </div>
          <span className={`${styles.statusBadge} ${getStatusClass(vps.status)}`}>
            {vps.status === 'RUNNING' ? '● Running' : vps.status === 'STOPPED' ? '● Stopped' : vps.status}
          </span>
        </div>
        <div className={styles.vpsSpecs}>
          <div className={styles.vpsSpec}><Cpu size={12} color="#9ca3af" />{(((vps.specs?.vcpu ?? vps.order?.package?.vcpu) || 0) + (vps.addonVcpu || 0)) || '-'} vCPU</div>
          <div className={styles.vpsSpec}><Database size={12} color="#9ca3af" />{formatRAM(((vps.specs?.ramMb ?? vps.order?.package?.ramMb) || 0) + (vps.addonRamMb || 0))}</div>
          <div className={styles.vpsSpec}><HardDrive size={12} color="#9ca3af" />{(((vps.specs?.diskGb ?? vps.order?.package?.diskGb) || 0) + (vps.addonDiskGb || 0)) || '-'} GB</div>
          <div className={styles.vpsSpec}><MapPin size={12} color="#9ca3af" />{vps.order?.package?.location || '-'}</div>
          <div className={styles.vpsSpec}><Globe size={12} color="#9ca3af" />{displayValue}</div>
          <div className={styles.vpsSpec}><User size={12} color="#9ca3af" />{vps.loginUsername || 'root'}</div>
          <div className={styles.vpsSpec}><Building2 size={12} color="#9ca3af" />{vps.node?.name || '-'}</div>
          <div className={styles.vpsSpec}><Server size={12} color="#9ca3af" />{vps.osTemplate ? osLabel(vps.osTemplate) : '-'}</div>
        </div>

        {/* NAT rule not on the router yet: the customer can't connect. Show what
            the router said and let the seller re-push once it's fixed. */}
        {pa?.pending && (
          <div style={{ marginTop: 10, display: 'flex', gap: 7, alignItems: 'flex-start', padding: '9px 11px', borderRadius: 8, background: '#fffbeb', border: '1px solid #fde68a', fontSize: 12.5, color: '#92400e' }}>
            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{t('natPending')}</div>
              {pa.lastError && (
                <div style={{ marginTop: 3, fontSize: 11.5, color: '#a16207', overflowWrap: 'anywhere' }}>{t('natPendingReason', { error: pa.lastError })}</div>
              )}
              <div style={{ marginTop: 3, fontSize: 11.5 }}>
                {t.rich('natPendingHint', { link: (c) => <Link href="/seller/nat-routers" style={{ color: '#92400e', fontWeight: 700, textDecoration: 'underline' }}>{c}</Link> })}
              </div>
              <button type="button" onClick={() => repushPorts(vps)} disabled={repushing === vps.id}
                style={{ marginTop: 8, display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', borderRadius: 7, border: '1px solid #fcd34d', background: '#fff', color: '#92400e', fontSize: 12, fontWeight: 700, cursor: repushing === vps.id ? 'default' : 'pointer', opacity: repushing === vps.id ? 0.7 : 1 }}>
                {repushing === vps.id ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />} {t('natRepush')}
              </button>
            </div>
          </div>
        )}

        {/* Root credential — the seller owns the node, so they get the full VM
            access (password + copy), same as the buyer. Only while RUNNING. */}
        {vps.status === 'RUNNING' && vps.rootPassword && (
          <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#334155', background: '#f8fafc', border: '1px solid #eef2f6', borderRadius: 8, padding: '7px 10px' }}>
            <KeyRound size={13} color="#9ca3af" style={{ flexShrink: 0 }} />
            <span style={{ color: '#64748b', flexShrink: 0 }}>{t('password')}:</span>
            <code style={{ fontFamily: 'var(--font-mono)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {revealed.has(vps.id) ? vps.rootPassword : '••••••••••••'}
            </code>
            <button type="button" onClick={() => toggleReveal(vps.id)} title={revealed.has(vps.id) ? 'Hide' : 'Show'}
              style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#0d9488', display: 'inline-flex', flexShrink: 0 }}>
              {revealed.has(vps.id) ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
            <button type="button" onClick={() => copyText(vps.rootPassword)} title="Copy"
              style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b', display: 'inline-flex', flexShrink: 0 }}>
              <Copy size={14} />
            </button>
          </div>
        )}

        {/* Billing / renewal status — the seller can now see whether the buyer
            is paying: upcoming renewal date, overdue, or suspended for non-pay. */}
        <BillingStatus vps={vps} t={t} />

        {/* Power control — seller can operate the customer's VM directly. */}
        {(() => {
          const busy = acting?.startsWith(`${vps.id}:`);
          const isRunning = vps.status === 'RUNNING';
          const isBusyState = vps.status === 'CREATING';
          const spin = (a) => acting === `${vps.id}:${a}`;
          const base = { display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: busy ? 'default' : 'pointer', border: '1px solid', opacity: busy ? 0.65 : 1 };
          return (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 12 }}>
              <ServerQuickActions endpoint={`/api/seller/customer-vps/${vps.id}/action`} status={vps.status} providerType={vps.node?.type} features={{ restart: !vps.disputeLocked }} hostname={vps.hostname} onRefresh={load} />
              {isRunning && ['PROXMOX', 'VIRTUALIZOR', 'VIRTFUSION'].includes(vps.node?.type) && (
                <Link href={`/seller/customer-vps/${vps.id}/console`} target="_blank" rel="noopener noreferrer"
                  style={{ ...base, textDecoration: 'none', borderColor: '#e2e8f0', background: '#fff', color: '#475569' }}>
                  <Terminal size={13} /> {t('actionConsole')}
                </Link>
              )}
              {isRunning && ['PROXMOX', 'VIRTFUSION'].includes(vps.node?.type) && (
                <button type="button" disabled={busy} onClick={() => setResetVps(vps)}
                  style={{ ...base, borderColor: '#99f6e4', background: '#f0fdfa', color: '#0f766e' }}>
                  <KeyRound size={13} /> {t('actionResetPw')}
                </button>
              )}
              <button type="button" disabled={busy || isBusyState} onClick={() => openReinstall(vps)}
                style={{ ...base, borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626' }}>
                <RefreshCw size={13} /> {t('actionReinstall')}
              </button>
              <button type="button" disabled={busy} onClick={() => openCancelTerminate(vps)}
                style={{ ...base, borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626' }}>
                <Trash2 size={13} /> {t('actionCancelTerminate')}
              </button>
            </div>
          );
        })()}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 12, paddingTop: 10, borderTop: '1px solid #f1f5f9' }}>
          {vps.order?.expiresAt ? (
            <span style={{ fontSize: 11.5, color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Clock size={12} /> {t('validUntil', { date: new Date(vps.order.expiresAt).toLocaleDateString('id-ID') })}
            </span>
          ) : <span />}
          {(vps.publicAccess?.ports?.length > 0) && (
            <button type="button" onClick={() => openPorts(vps)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: 12, fontWeight: 600, cursor: 'pointer', flexShrink: 0 }}>
              <Settings2 size={13} /> {t('managePorts')}
            </button>
          )}
        </div>
      </div>
    );
  }

  // Bare-metal customer server card — operator power (Boot/Restart/Shutdown/Power
  // cycle) + Console (opens the device's own web UI). Only full-auto-eligible boxes
  // get power buttons; others show a note pointing to the Bare Metal request inbox.
  function renderBmCard(sv) {
    const s = sv.server;
    const st = bmPower[sv.orderId];
    const busy = typeof acting === 'string' && (acting.startsWith(`bm:${sv.orderId}:`) || acting === `bmread:${sv.orderId}`);
    const spin = (a) => acting === `bm:${sv.orderId}:${a}`;
    const base = { display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: busy ? 'default' : 'pointer', border: '1px solid', opacity: busy ? 0.65 : 1 };
    const stColor = { AVAILABLE: '#15803d', ASSIGNED: '#1d4ed8', PROVISIONING: '#a16207', ACTIVE: '#047857', SUSPENDED: '#c2410c' }[s.status] || '#475569';
    const url = bmConsoleUrl(sv);
    // NanoKVM = button-presser, no reliable power-state → hide the live pill and use
    // honest press labels (tap / force-off / reset). Redfish/AMT keep the state pill.
    const isNk = sv.powerModel === 'BUTTON' || s.bmcProtocol === 'NANOKVM';
    const lbl = (a) => (isNk
      ? { START: t('bmNkPowerTap'), STOP: t('bmNkForceOff'), RESTART: t('bmNkReset'), POWER_CYCLE: t('bmActionPowerCycle') }[a]
      : { START: t('bmActionBoot'), STOP: t('actionStop'), RESTART: t('actionRestart'), POWER_CYCLE: t('bmActionPowerCycle') }[a]);
    // Active period: monthly → expiry date; hourly → rented hours, rolled into
    // months at 624 h = 1 month.
    let activeText;
    // Monthly rentals whose paid period has passed: flag them overdue on the card
    // (the box itself may still be ACTIVE, but the rental lapsed — the seller needs
    // to see it to renew/reclaim). Hourly boxes never "expire" this way.
    const bmOverdue = sv.billingMode !== 'HOURLY' && ((sv.expiresAt && new Date(sv.expiresAt).getTime() < Date.now()) || !!sv.releaseAt);
    if (sv.billingMode === 'HOURLY') {
      const h = sv.rentedHours || 0;
      if (h < HOURS_PER_MONTH) activeText = t('bmRentedHours', { hours: h });
      else {
        const months = Math.floor(h / HOURS_PER_MONTH); const remH = h % HOURS_PER_MONTH;
        activeText = remH ? t('bmRentedMonthsHours', { months, hours: remH }) : t('bmRentedMonths', { months });
      }
    } else if (sv.releaseAt) {
      // Unpaid at the due date → suspended; the rental ends (box comes back) on releaseAt.
      activeText = t('bmDueReleaseOn', {
        due: sv.expiresAt ? new Date(sv.expiresAt).toLocaleDateString('id-ID') : '-',
        date: new Date(sv.releaseAt).toLocaleString('id-ID', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      });
    } else {
      activeText = sv.expiresAt
        ? t(bmOverdue ? 'bmExpiredOn' : 'bmActiveUntil', { date: new Date(sv.expiresAt).toLocaleDateString('id-ID') })
        : t('bmActiveOngoing');
    }
    return (
      <div key={sv.orderId} className={styles.vpsCard}>
        <div className={styles.vpsHeader}>
          <div style={{ minWidth: 0 }}>
            <span className={styles.vpsName}>{s.label}</span>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 1 }}>
              {s.productId && <><span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0d9488', letterSpacing: 0.2 }}>{s.productId}</span> · </>}
              {sv.orderNumber} · {sv.buyer.name || sv.buyer.email || '-'}
            </div>
          </div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 9px', borderRadius: 20, fontSize: 11.5, fontWeight: 700, color: stColor, background: '#f8fafc', border: '1px solid #e2e8f0' }}>{sl(s.status)}</span>
        </div>
        <div className={styles.vpsSpecs}>
          <div className={styles.vpsSpec}><Cpu size={12} color="#9ca3af" />{s.cpu || '-'}</div>
          <div className={styles.vpsSpec}><Database size={12} color="#9ca3af" />{s.ramGb ? `${s.ramGb} GB` : '-'}</div>
          <div className={styles.vpsSpec}><HardDrive size={12} color="#9ca3af" />{s.disks || '-'}</div>
          <div className={styles.vpsSpec}><MapPin size={12} color="#9ca3af" />{s.location || '-'}</div>
          <div className={styles.vpsSpec}><Globe size={12} color="#9ca3af" />{s.ip || t('ipPending')}</div>
          <div className={styles.vpsSpec}><User size={12} color="#9ca3af" />{sv.buyer.email || '-'}</div>
        </div>
        {/* Earnings (net, per box) + active period (monthly expiry / hourly rented, 624 h = 1 mo). */}
        <div style={{ marginTop: 10, padding: '8px 11px', borderRadius: 8, background: '#f8fafc', border: '1px solid #eef2f6', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
            <Wallet size={14} color="#0d9488" />
            <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15, minWidth: 0 }}>
              <span style={{ fontSize: 13.5, fontWeight: 800, color: '#0f766e' }}>{fmtIdr(sv.earningsIdr)}</span>
              {(sv.earningsMonthIdr || 0) > 0 && (
                <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600 }}>{t('earningsThisMonth', { amount: fmtIdr(sv.earningsMonthIdr) })}</span>
              )}
            </span>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, color: bmOverdue ? '#dc2626' : '#475569' }}>
            <Clock size={12} color={bmOverdue ? '#dc2626' : '#94a3b8'} /> {activeText}
          </span>
        </div>
        {/* Hourly rental the buyer asked to stop when its paid time runs out: when the box comes back. */}
        {sv.rentalEndsAt && (
          <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 8, background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: 11.5, fontWeight: 700 }}>
            <CalendarClock size={13} /> {t('bmRentalEndsAt', { date: `${new Date(sv.rentalEndsAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })} WIB` })}
          </div>
        )}

        {sv.canPower ? (
          <>
            {!isNk && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12, marginBottom: 8 }}>
                <button type="button" disabled={acting === `bmread:${sv.orderId}`} onClick={() => refreshBmPower(sv)} title={t('bmPwrCheck')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 9px', borderRadius: 20, fontSize: 11, fontWeight: 700, cursor: 'pointer',
                    background: st === 'on' ? '#ecfdf5' : '#fff', border: `1px solid ${st === 'on' ? '#a7f3d0' : '#e2e8f0'}`,
                    color: st === 'on' ? '#047857' : st === 'off' ? '#64748b' : '#94a3b8' }}>
                  {acting === `bmread:${sv.orderId}` ? <Loader2 size={11} className="spin" /> : <span style={{ width: 7, height: 7, borderRadius: '50%', background: st === 'on' ? '#10b981' : st === 'off' ? '#94a3b8' : '#cbd5e1' }} />}
                  {st === 'on' ? t('bmPwrOn') : st === 'off' ? t('bmPwrOff') : t('bmPwrUnknown')}
                </button>
              </div>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: isNk ? 12 : 0 }}>
              {sv.actions.includes('START') && (
                <button type="button" disabled={busy} onClick={() => doBmPower(sv, 'START')} style={{ ...base, borderColor: '#bbf7d0', background: '#f0fdf4', color: '#15803d' }}>
                  {spin('START') ? <Loader2 size={13} className="spin" /> : <Play size={13} />} {lbl('START')}
                </button>
              )}
              {sv.actions.includes('RESTART') && (
                <button type="button" disabled={busy} onClick={() => doBmPower(sv, 'RESTART')} style={{ ...base, borderColor: '#e2e8f0', background: '#fff', color: '#475569' }}>
                  {spin('RESTART') ? <Loader2 size={13} className="spin" /> : <RotateCcw size={13} />} {lbl('RESTART')}
                </button>
              )}
              {sv.actions.includes('STOP') && (
                <button type="button" disabled={busy} onClick={() => doBmPower(sv, 'STOP')} style={{ ...base, borderColor: '#fed7aa', background: '#fff7ed', color: '#c2410c' }}>
                  {spin('STOP') ? <Loader2 size={13} className="spin" /> : <Power size={13} />} {lbl('STOP')}
                </button>
              )}
              {sv.actions.includes('POWER_CYCLE') && (
                <button type="button" disabled={busy} onClick={() => doBmPower(sv, 'POWER_CYCLE')} style={{ ...base, borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626' }}>
                  {spin('POWER_CYCLE') ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />} {lbl('POWER_CYCLE')}
                </button>
              )}
              <button type="button" onClick={() => openBmConsole(sv)} style={{ ...base, borderColor: '#e2e8f0', background: '#fff', color: '#475569', opacity: 1, cursor: 'pointer' }}>
                <Terminal size={13} /> {t('actionConsole')}
              </button>
              {/* Reinstall lives on the Bare Metal page, not here: it erases the buyer's disk and
                  carries a warning + explicit acknowledgement that must exist in exactly ONE place.
                  Deep-link straight to this box's dialog rather than keeping a second copy. */}
              {isNk && (
                <Link href={`/seller/baremetal?reinstall=${sv.server.id}`} style={{ ...base, borderColor: '#fed7aa', background: '#fff7ed', color: '#c2410c', opacity: 1, cursor: 'pointer', textDecoration: 'none' }}>
                  <HardDrive size={13} /> {t('bmActionReinstall')}
                </Link>
              )}
            </div>
            {isNk && <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8', lineHeight: 1.45 }}>{t('bmNkNote')}</div>}
          </>
        ) : (
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
            <div style={{ fontSize: 11.5, color: '#94a3b8', background: '#f8fafc', border: '1px solid #eef2f6', borderRadius: 8, padding: '7px 10px' }}>{t('bmSemiNote')}</div>
            {url && (
              <button type="button" onClick={() => openBmConsole(sv)} style={{ ...base, borderColor: '#e2e8f0', background: '#fff', color: '#475569', opacity: 1, cursor: 'pointer' }}>
                <Terminal size={13} /> {t('actionConsole')}
              </button>
            )}
          </div>
        )}
        {/* Seller: add an extra IPv4 (recurring price folds into the subscription; buyer gets a prorated invoice).
            Release now (SUSPENDED only): reclaim a payment-lapsed box back to the pool without waiting out grace. */}
        <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 7, justifyContent: 'flex-start' }}>
          <button type="button" data-server-details={sv.orderId} onClick={() => setBmDetailsOrderId(sv.orderId)}
            style={{ ...base, borderColor: '#99f6e4', background: '#f0fdfa', color: '#0f766e', opacity: 1, cursor: 'pointer' }}>
            <Eye size={13} /> {t('bmViewDetails')}
          </button>
          <button type="button" onClick={() => openIpv4(sv)}
            style={{ ...base, borderColor: '#c7d2fe', background: '#eef2ff', color: '#4338ca', opacity: 1, cursor: 'pointer' }}>
            <Globe size={13} /> {t('bmAddIpv4')}
          </button>
          {s.status === 'SUSPENDED' && (
            <button type="button" disabled={busy} onClick={() => doBmRelease(sv)} title={t('bmReleaseHint')}
              style={{ ...base, borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626' }}>
              {acting === `bmrelease:${sv.orderId}` ? <Loader2 size={13} className="spin" /> : <Recycle size={13} />} {t('bmReleaseNow')}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 18 }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, fontWeight: 800, color: 'var(--text-primary, #0f172a)', margin: 0 }}>
          <Server size={24} color="#0d9488" /> {t('title')}
        </h1>
        <p style={{ color: 'var(--text-muted, #64748b)', fontSize: 14, margin: '6px 0 0' }}>{t('subtitle')}</p>
      </div>

      <ChurnSummary churn={churn} t={t} />

      <div style={{ position: 'relative', maxWidth: 380, marginBottom: 18 }}>
        <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPlaceholder')}
          style={{ width: '100%', padding: '10px 12px 10px 36px', borderRadius: 9, border: '1px solid #e2e8f0', fontSize: 14, outline: 'none', boxSizing: 'border-box' }} />
      </div>

      {loading ? (
        <div className={styles.card}><div className="spinner" /></div>
      ) : filtered.length === 0 ? (
        // Don't show the "no customer VPS" empty card when the seller actually has
        // bare-metal rentals below — it would sit confusingly above a populated
        // Bare Metal section. (A search that matched nothing still shows "no match".)
        (instances.length === 0 && bmServers.length > 0) ? null : (
          <div className={styles.card}>
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}><Server size={40} color="#d1d5db" /></div>
              <div className={styles.emptyTitle}>{instances.length === 0 ? t('emptyTitle') : t('noMatch')}</div>
              <div className={styles.emptyDesc}>{instances.length === 0 ? t('emptyDesc') : t('noMatchDesc')}</div>
            </div>
          </div>
        )
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 14, alignItems: 'start' }}>
          {groups.map((g) => {
            const isOpen = open.has(g.key);
            const running = g.vps.filter((v) => v.status === 'RUNNING').length;
            const stopped = g.vps.length - running;
            return (
              <div key={g.key} style={{ gridColumn: isOpen ? '1 / -1' : 'auto' }}>
                {/* Clickable customer header — expands to reveal this buyer's VPS. */}
                <button type="button" onClick={() => toggleOpen(g.key)}
                  style={{ width: '100%', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 11, padding: '13px 15px', background: '#fff', border: `1px solid ${isOpen ? '#99f6e4' : '#e2e8f0'}`, borderRadius: 12, cursor: 'pointer', boxShadow: isOpen ? '0 1px 3px rgba(13,148,136,0.12)' : 'none' }}>
                  <span style={{ width: 38, height: 38, borderRadius: '50%', background: '#e0f2fe', color: '#0369a1', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontWeight: 800, fontSize: 14 }}>
                    {(g.buyer?.name || g.buyer?.email || '?').trim().charAt(0).toUpperCase()}
                  </span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--text-primary, #0f172a)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{g.buyer?.name || '-'}</div>
                    <div style={{ fontSize: 12, color: '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{g.buyer?.email || ''}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 5, fontSize: 11.5, fontWeight: 600 }}>
                      <span style={{ color: '#0f766e' }}>{t('vpsCount', { n: g.vps.length })}</span>
                      {running > 0 && <span style={{ color: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: 3 }}><span style={{ width: 7, height: 7, borderRadius: '50%', background: '#16a34a' }} />{running}</span>}
                      {stopped > 0 && <span style={{ color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: 3 }}><span style={{ width: 7, height: 7, borderRadius: '50%', background: '#cbd5e1' }} />{stopped}</span>}
                    </div>
                  </div>
                  <ChevronDown size={18} color="#94a3b8" style={{ flexShrink: 0, transition: 'transform 0.18s', transform: isOpen ? 'rotate(180deg)' : 'none' }} />
                </button>

                {isOpen && (
                  <div className={styles.vpsGrid} style={{ marginTop: 12 }}>
                    {g.vps.map(renderVmCard)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Bare Metal — dedicated servers rented to customers. Own section (their
          power model is BMC on/off, distinct from a VM's RUNNING/STOPPED). */}
      {bmServers.length > 0 && (
        <div style={{ marginTop: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <HardDrive size={20} color="#0d9488" />
            <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary, #0f172a)', margin: 0 }}>{t('bmTitle')}</h2>
          </div>
          <p style={{ color: 'var(--text-muted, #64748b)', fontSize: 13, margin: '5px 0 14px' }}>{t('bmSubtitle')}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 14, alignItems: 'start' }}>
            {bmServers.map(renderBmCard)}
          </div>
        </div>
      )}

      {bmDetailsOrderId && <ServerDetailsModal key={bmDetailsOrderId} orderId={bmDetailsOrderId} onClose={() => setBmDetailsOrderId(null)} />}

      {/* Port editor — change the public NAT port so it matches what customers know. */}
      {portVps && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <EscapeToClose onClose={() => !saving && setPortVps(null)} />
          <div onClick={(e) => e.stopPropagation()}
            style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 460, boxShadow: '0 20px 60px rgba(15,23,42,0.25)', overflow: 'hidden' }}>
            <div style={{ padding: '18px 20px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0d9488', textTransform: 'uppercase', letterSpacing: 0.4 }}>{t('managePorts')}</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>{portVps.hostname}</div>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>{portVps.order?.buyer?.email}</div>
              </div>
              <button onClick={() => !saving && setPortVps(null)} aria-label={t('close')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 2 }}><X size={18} /></button>
            </div>
            <p style={{ margin: '10px 20px 4px', fontSize: 12.5, color: '#64748b', lineHeight: 1.5 }}>{t('portsHint')}</p>
            {(() => {
              const ports = portVps.publicAccess?.ports || [];
              const curFamily = ports.some((p) => p.privatePort === 3389) ? 'windows'
                : ports.some((p) => p.privatePort === 22) ? 'linux' : null;
              return (
                <div style={{ margin: '6px 20px 2px', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12.5, color: '#64748b', fontWeight: 600 }}>{t('osLabel')}</span>
                  {['windows', 'linux'].map((f) => (
                    <button key={f} type="button" onClick={() => setOsFamily(f)} disabled={savingOs || curFamily === f}
                      style={{ padding: '5px 12px', borderRadius: 8, border: `1.5px solid ${curFamily === f ? '#0d9488' : '#e2e8f0'}`, background: curFamily === f ? '#f0fdfa' : '#fff', color: curFamily === f ? '#0f766e' : '#475569', fontSize: 12.5, fontWeight: 700, cursor: (savingOs || curFamily === f) ? 'default' : 'pointer' }}>
                      {f === 'windows' ? 'Windows · RDP' : 'Linux · SSH'}
                    </button>
                  ))}
                  {savingOs && <Loader2 size={14} className="spin" color="#0d9488" />}
                </div>
              );
            })()}
            <div style={{ padding: '8px 20px 16px', display: 'grid', gap: 10 }}>
              {(portVps.publicAccess?.ports || []).map((p) => (
                <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', border: '1px solid #eef2f6', borderRadius: 10, background: '#fbfcfd' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                      {p.label || p.protocol} <span style={{ fontWeight: 400, color: '#94a3b8' }}>→ :{p.privatePort}</span>
                      {p.status === 'PENDING' && (
                        <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 700, color: '#92400e', background: '#fef3c7', border: '1px solid #fde68a', borderRadius: 6, padding: '1px 6px' }}>{t('portPending')}</span>
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{portVps.publicAccess?.host}</div>
                  </div>
                  <span style={{ color: '#cbd5e1' }}>:</span>
                  <input type="number" min={1} max={65535} value={draft[p.id] ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, [p.id]: e.target.value }))}
                    style={{ width: 92, padding: '8px 10px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 14, fontWeight: 600, outline: 'none', textAlign: 'center' }} />
                  <button type="button" onClick={() => savePort(p.id)} disabled={saving === p.id || String(draft[p.id]) === String(p.publicPort)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '8px 12px', borderRadius: 8, border: 'none', background: (saving === p.id || String(draft[p.id]) === String(p.publicPort)) ? '#cbd5e1' : '#0d9488', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                    {saving === p.id ? <Loader2 size={14} className="spin" /> : <Check size={14} />} {t('save')}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Reset-password / unlock — NON-destructive, via qemu-guest-agent. */}
      <ResetPasswordModal
        open={!!resetVps}
        endpoint={resetVps ? `/api/seller/customer-vps/${resetVps.id}/reset-password` : ''}
        windows={/windows|win[\d_-]|server[-_ ]?20\d\d/i.test(resetVps?.osTemplate || '')}
        panelGenerated={resetVps?.node?.type === 'VIRTFUSION'}
        username={resetVps?.loginUsername || undefined}
        onClose={() => setResetVps(null)}
        onCompleted={() => load()}
      />

      {/* Reinstall modal — destructive: wipes the VPS and installs a fresh OS. */}
      {reVps && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <EscapeToClose onClose={() => !reBusy && setReVps(null)} />
          <div onClick={(e) => e.stopPropagation()}
            style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 520, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(15,23,42,0.25)' }}>
            <div style={{ padding: '18px 20px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#dc2626', textTransform: 'uppercase', letterSpacing: 0.4 }}>{t('reinstallTitle')}</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>{reVps.hostname}</div>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>{reVps.order?.buyer?.email}</div>
              </div>
              <button onClick={() => !reBusy && setReVps(null)} aria-label={t('close')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 2 }}><X size={18} /></button>
            </div>

            <div style={{ margin: '12px 20px', padding: '10px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, display: 'flex', gap: 9, alignItems: 'flex-start' }}>
              <AlertTriangle size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: 1 }} />
              <span style={{ fontSize: 12.5, color: '#b91c1c', lineHeight: 1.5 }}>{t('reinstallWarn', { name: reVps.hostname || 'VPS' })}</span>
            </div>

            <div style={{ padding: '0 20px 8px' }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#475569', marginBottom: 8 }}>{t('reinstallOsLabel')}</div>
              {reLoadingOs ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#94a3b8', fontSize: 13, padding: '12px 0' }}>
                  <Loader2 size={16} className="spin" /> …
                </div>
              ) : reOptions.length === 0 ? (
                <div style={{ fontSize: 13, color: '#94a3b8', padding: '8px 0' }}>{t('reinstallNoOs')}</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: 8 }}>
                  {reOptions.map((o) => {
                    const sel = reForm.osSlug === o.slug;
                    return (
                      <button key={o.slug} type="button" title={o.name} onClick={() => setReForm((f) => ({ ...f, osSlug: o.slug }))}
                        style={{ textAlign: 'left', display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 11px', borderRadius: 10, border: `1.5px solid ${sel ? '#0d9488' : '#e2e8f0'}`, background: sel ? '#f0fdfa' : '#fff', cursor: 'pointer' }}>
                        {o.iconUrl ? <img src={o.iconUrl} alt="" width={20} height={20} style={{ flexShrink: 0, marginTop: 1 }} /> : <Server size={18} color="#94a3b8" style={{ flexShrink: 0, marginTop: 1 }} />}
                        <span style={{ minWidth: 0, flex: 1 }}>
                          <span style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#0f172a', lineHeight: 1.3, wordBreak: 'break-word' }}>{o.name}</span>
                          {o.isCurrent && <span style={{ fontSize: 10.5, color: '#0d9488', fontWeight: 600 }}>{t('reinstallCurrent')}</span>}
                        </span>
                        {sel && <Check size={15} color="#0d9488" style={{ flexShrink: 0, marginTop: 1 }} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div style={{ padding: '4px 20px 0' }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#475569', marginBottom: 6 }}>{t('reinstallPwLabel')}</label>
              <input type="text" value={reForm.password} autoComplete="off"
                onChange={(e) => setReForm((f) => ({ ...f, password: e.target.value }))}
                style={{ width: '100%', padding: '9px 11px', borderRadius: 9, border: '1px solid #e2e8f0', fontSize: 14, outline: 'none', boxSizing: 'border-box' }} />
              <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 5 }}>{t('reinstallPwHint')}</div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 20px 4px', fontSize: 12.5, color: '#475569', cursor: 'pointer' }}>
              <input type="checkbox" checked={reForm.createSnapshot} onChange={(e) => setReForm((f) => ({ ...f, createSnapshot: e.target.checked }))} />
              {t('reinstallSnapshot')}
            </label>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '4px 20px 8px', fontSize: 12.5, color: '#b91c1c', fontWeight: 600, cursor: 'pointer' }}>
              <input type="checkbox" checked={reForm.ack} onChange={(e) => setReForm((f) => ({ ...f, ack: e.target.checked }))} style={{ marginTop: 2 }} />
              {t('reinstallAck')}
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '10px 20px 18px' }}>
              <button type="button" onClick={() => setReVps(null)} disabled={reBusy}
                style={{ padding: '9px 16px', borderRadius: 9, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>{t('cancel')}</button>
              <button type="button" onClick={submitReinstall} disabled={reBusy || !reForm.osSlug || !reForm.ack}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 16px', borderRadius: 9, border: 'none', background: (reBusy || !reForm.osSlug || !reForm.ack) ? '#fca5a5' : '#dc2626', color: '#fff', fontSize: 13, fontWeight: 700, cursor: (reBusy || !reForm.osSlug || !reForm.ack) ? 'default' : 'pointer' }}>
                {reBusy ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />} {reBusy ? t('reinstallRunning') : t('reinstallSubmit')}
              </button>
            </div>
          </div>
        </div>
      )}

      {ctVps && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <EscapeToClose onClose={() => !ctBusy && setCtVps(null)} />
          <div onClick={(e) => e.stopPropagation()}
            style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 480, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(15,23,42,0.25)' }}>
            <div style={{ padding: '18px 20px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#dc2626', textTransform: 'uppercase', letterSpacing: 0.4 }}>{t('ctTitle')}</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>{ctVps.hostname}</div>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>{ctVps.order?.orderNumber} · {ctVps.order?.buyer?.email}</div>
              </div>
              <button onClick={() => !ctBusy && setCtVps(null)} aria-label={t('close')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 2 }}><X size={18} /></button>
            </div>

            <div style={{ margin: '12px 20px', padding: '10px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, display: 'flex', gap: 9, alignItems: 'flex-start' }}>
              <AlertTriangle size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: 1 }} />
              <span style={{ fontSize: 12.5, color: '#b91c1c', lineHeight: 1.5 }}>{ctPreview?.adopted ? t('ctWarnAdopted') : t('ctWarn')}</span>
            </div>

            {!ctPreview ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#94a3b8', fontSize: 13, padding: '4px 20px 12px' }}>
                <Loader2 size={16} className="spin" /> …
              </div>
            ) : (
              <div style={{ padding: '0 20px 8px' }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#475569', marginBottom: 8 }}>{t('ctRefundLabel')}</div>
                {ctPreview.billingMode === 'HOURLY' ? (
                  <div style={{ fontSize: 12.5, color: '#64748b', padding: '2px 0 8px' }}>{t('ctHourlyNote')}</div>
                ) : (
                  <>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                      {[{ m: 'PARTIAL', label: t('ctPartial') }, { m: 'FULL', label: t('ctFull') }, { m: 'NONE', label: t('ctNone') }].map(({ m, label }) => {
                        const sel = ctForm.mode === m;
                        return (
                          <button key={m} type="button"
                            onClick={() => setCtForm((f) => ({ ...f, mode: m, amount: m === 'PARTIAL' ? String(ctPreview.proratedAmount ?? 0) : m === 'FULL' ? String(ctPreview.fullAmount) : '0' }))}
                            style={{ padding: '6px 14px', borderRadius: 8, border: `1.5px solid ${sel ? '#0d9488' : '#e2e8f0'}`, background: sel ? '#f0fdfa' : '#fff', color: sel ? '#0f766e' : '#475569', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    {ctForm.mode !== 'NONE' && (
                      <div>
                        <label style={{ display: 'block', fontSize: 12, color: '#64748b', marginBottom: 5 }}>{t('ctAmountLabel')}</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 13, color: '#94a3b8' }}>Rp</span>
                          <input type="number" min="0" max={ctPreview.fullAmount}
                            value={ctForm.mode === 'FULL' ? ctPreview.fullAmount : ctForm.amount}
                            disabled={ctForm.mode === 'FULL'}
                            onChange={(e) => setCtForm((f) => ({ ...f, amount: e.target.value }))}
                            style={{ flex: 1, padding: '8px 11px', borderRadius: 9, border: '1px solid #e2e8f0', fontSize: 14, outline: 'none', boxSizing: 'border-box', background: ctForm.mode === 'FULL' ? '#f8fafc' : '#fff' }} />
                        </div>
                        <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 5 }}>
                          {t('ctBasis', { full: Number(ctPreview.fullAmount).toLocaleString('id-ID'), prorated: Number(ctPreview.proratedAmount).toLocaleString('id-ID'), days: ctPreview.daysRemaining ?? '?', period: ctPreview.periodDays ?? '?' })}
                        </div>
                      </div>
                    )}
                  </>
                )}
                {ctPreview.alreadyRefunded && <div style={{ fontSize: 12, color: '#c2410c', marginTop: 8 }}>{t('ctAlreadyRefunded')}</div>}
              </div>
            )}

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '8px 20px', fontSize: 12.5, color: '#b91c1c', fontWeight: 600, cursor: 'pointer' }}>
              <input type="checkbox" checked={ctForm.ack} onChange={(e) => setCtForm((f) => ({ ...f, ack: e.target.checked }))} style={{ marginTop: 2 }} />
              {t('ctAck')}
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '4px 20px 18px' }}>
              <button type="button" onClick={() => setCtVps(null)} disabled={ctBusy}
                style={{ padding: '9px 16px', borderRadius: 9, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>{t('cancel')}</button>
              <button type="button" onClick={submitCancelTerminate} disabled={ctBusy || !ctForm.ack || !ctPreview}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 16px', borderRadius: 9, border: 'none', background: (ctBusy || !ctForm.ack || !ctPreview) ? '#fca5a5' : '#dc2626', color: '#fff', fontSize: 13, fontWeight: 700, cursor: (ctBusy || !ctForm.ack || !ctPreview) ? 'default' : 'pointer' }}>
                {ctBusy ? <Loader2 size={15} className="spin" /> : <Trash2 size={15} />} {ctBusy ? t('ctRunning') : t('ctSubmit')}
              </button>
            </div>
          </div>
        </div>
      )}

      {ipv4For && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <EscapeToClose onClose={() => !ipv4Busy && setIpv4For(null)} />
          <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 440, boxShadow: '0 20px 60px rgba(0,0,0,0.25)', overflow: 'hidden' }}>
            <div style={{ padding: '18px 20px 10px' }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Globe size={18} color="#4338ca" /> {t('bmIpv4Title')}
              </h3>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: '#64748b', lineHeight: 1.5 }}>
                {t('bmIpv4Desc', { name: ipv4For.server?.label || 'server', buyer: ipv4For.buyer?.email || '' })}
              </p>
            </div>
            {/* Size: single /32 or a configured subnet block, each with its own price. */}
            <div style={{ padding: '4px 20px 8px' }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#475569', marginBottom: 6 }}>{t('bmIpv4Size')}</label>
              {(ipv4For.ipv4Options?.length || 0) === 0 ? (
                <div style={{ fontSize: 12.5, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 10px', lineHeight: 1.5 }}>{t('bmIpv4NoPrice')}</div>
              ) : (
                <select value={ipv4Prefix} onChange={(e) => setIpv4Prefix(Number(e.target.value))}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 9, border: '1px solid #e2e8f0', fontSize: 14, outline: 'none', boxSizing: 'border-box', background: '#fff' }}>
                  {ipv4For.ipv4Options.map((o) => (
                    <option key={o.prefix} value={o.prefix}>
                      {o.prefix === 32 ? t('bmIpv4OptSingle', { price: fmtIdr(o.priceMonthly) }) : t('bmIpv4OptBlock', { prefix: o.prefix, count: o.count, price: fmtIdr(o.priceMonthly) })}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div style={{ padding: '4px 20px 8px' }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#475569', marginBottom: 6 }}>{ipv4Prefix === 32 ? t('bmIpv4Label') : t('bmIpv4LabelBlock', { prefix: ipv4Prefix })}</label>
              <input value={ipv4Ip} onChange={(e) => setIpv4Ip(e.target.value)} placeholder="103.133.222.59" inputMode="decimal"
                style={{ width: '100%', padding: '10px 12px', borderRadius: 9, border: '1px solid #e2e8f0', fontSize: 15, outline: 'none', boxSizing: 'border-box', fontVariantNumeric: 'tabular-nums' }} />
              <p style={{ margin: '8px 0 0', fontSize: 11.5, color: '#94a3b8', lineHeight: 1.5 }}>{ipv4Prefix === 32 ? t('bmIpv4Hint') : t('bmIpv4HintBlock', { prefix: ipv4Prefix })}</p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '10px 20px 18px' }}>
              <button type="button" onClick={() => setIpv4For(null)} disabled={ipv4Busy}
                style={{ padding: '9px 16px', borderRadius: 9, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>{t('cancel')}</button>
              {(() => { const noOpt = (ipv4For.ipv4Options?.length || 0) === 0; const dis = ipv4Busy || !ipv4Ip.trim() || noOpt; return (
              <button type="button" onClick={submitIpv4} disabled={dis}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 16px', borderRadius: 9, border: 'none', background: dis ? '#a5b4fc' : '#4338ca', color: '#fff', fontSize: 13, fontWeight: 700, cursor: dis ? 'default' : 'pointer' }}>
                {ipv4Busy ? <Loader2 size={15} className="spin" /> : <Globe size={15} />} {ipv4Busy ? t('bmIpv4Submitting') : t('bmIpv4Submit')}
              </button>
              ); })()}
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .spin { animation: spin 1s linear infinite; }
      `}</style>
    </div>
  );
}

/**
 * Renewal/billing status for one customer VPS. Reads the subscription fields the
 * endpoint now returns (status, autoRenew, nextBillingAt, failedAttempts) plus
 * the VpsInstance suspendReason, so the seller can tell a payment suspension from
 * an abuse/admin one and see who is due or overdue.
 */
function BillingStatus({ vps, t }) {
  const sub = vps.subscription;
  const overduePay = vps.status === 'SUSPENDED' && vps.suspendReason === 'PAYMENT_OVERDUE';
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('id-ID') : '-');

  // Suspended for non-payment — the most important state to surface.
  if (overduePay) {
    return (
      <div style={{ marginTop: 10, fontSize: 12, color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '7px 10px', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <AlertTriangle size={13} /> {t('billingSuspendedNonPay')}
      </div>
    );
  }
  if (!sub) return null;

  if (sub.status === 'PAST_DUE') {
    return (
      <div style={{ marginTop: 10, fontSize: 12, color: '#c2410c', background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 8, padding: '7px 10px', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <AlertTriangle size={13} /> {t('billingPastDue', { count: sub.failedAttempts || 0 })}
      </div>
    );
  }
  if (sub.status === 'ACTIVE') {
    return (
      <div style={{ marginTop: 10, fontSize: 11.5, color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <Clock size={12} />
        {sub.autoRenew
          ? (sub.amount
              ? t('billingAutoRenewPriced', { date: fmtDate(sub.nextBillingAt), amount: Number(sub.amount).toLocaleString('id-ID') })
              : t('billingAutoRenew', { date: fmtDate(sub.nextBillingAt) }))
          : t('billingEndsNoRenew', { date: fmtDate(sub.nextBillingAt) })}
      </div>
    );
  }
  return null;
}

/**
 * Reseller VPS churn summary (WebHorizon / HostHatch / Kimsufi). Hidden entirely
 * for sellers with no reseller fleet (all-zero) so a regular seller never sees an
 * empty panel. active/suspended/churned are authoritative; the non-payment vs
 * opt-out split is best-effort from the termination notice log.
 */
const CHURN_TONE = { teal: { bg: '#f0fdfa', fg: '#0f766e' }, amber: { bg: '#fffbeb', fg: '#b45309' }, red: { bg: '#fef2f2', fg: '#b91c1c' }, slate: { bg: '#f8fafc', fg: '#475569' } };
// Per-line colours for the stacked churn-trend bars.
const CHURN_LINE_COLORS = [
  { key: 'webhorizon', label: 'WebHorizon', color: '#0d9488' },
  { key: 'hosthatch', label: 'HostHatch', color: '#6366f1' },
  { key: 'kimsufi', label: 'Kimsufi', color: '#f59e0b' },
];
const monthShort = (ym) => {
  const [y, m] = String(ym).split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'short' });
};

// CSV cell: quote-wrap + escape quotes AND neutralize spreadsheet formula
// injection — a churned row carries buyer-controlled text (customer name), so a
// leading = + - @ (or tab/CR) must be prefixed with ' so Excel/Sheets can't
// execute it when the seller opens the file.
const csvSafe = (v) => {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

/** 6-month stacked churn-trend bars (div-based, no chart lib). */
function ChurnTrend({ trend, t }) {
  if (!Array.isArray(trend) || trend.length === 0) return null;
  const grand = trend.reduce((a, m) => a + (m.total || 0), 0);
  const maxTotal = Math.max(1, ...trend.map((m) => m.total || 0));
  const H = 96; // px, tallest bar
  return (
    <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #f1f5f9' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        <strong style={{ fontSize: 12.5, color: '#334155' }}>{t('churnTrendTitle')}</strong>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {CHURN_LINE_COLORS.map((l) => (
            <span key={l.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#64748b' }}>
              <span style={{ width: 9, height: 9, borderRadius: 2, background: l.color }} /> {l.label}
            </span>
          ))}
        </div>
      </div>
      {grand === 0 ? (
        <div style={{ fontSize: 12.5, color: '#94a3b8', padding: '10px 0' }}>{t('churnTrendEmpty')}</div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 'clamp(6px, 2vw, 18px)', height: H + 26 }}>
          {trend.map((m) => (
            <div key={m.month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 0 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: m.total ? '#0f172a' : '#cbd5e1', fontVariantNumeric: 'tabular-nums' }}>{m.total || 0}</div>
              <div title={`${m.month}: ${m.total || 0}`} style={{ width: '100%', maxWidth: 34, height: H, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', borderRadius: 5, overflow: 'hidden', background: '#f1f5f9' }}>
                {CHURN_LINE_COLORS.map((l) => {
                  const v = m[l.key] || 0;
                  if (!v) return null;
                  return <div key={l.key} style={{ height: `${(v / maxTotal) * 100}%`, background: l.color }} />;
                })}
              </div>
              <div style={{ fontSize: 10.5, color: '#94a3b8', textTransform: 'capitalize' }}>{monthShort(m.month)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ChurnKpi({ icon, tone, label, value, sub }) {
  const c = CHURN_TONE[tone];
  return (
    <div style={{ flex: '1 1 130px', minWidth: 130, background: c.bg, borderRadius: 10, padding: '11px 13px' }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 700, color: c.fg, textTransform: 'uppercase', letterSpacing: '0.03em' }}>{icon} {label}</div>
      <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', marginTop: 3, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      {sub ? <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 1 }}>{sub}</div> : null}
    </div>
  );
}

function ChurnSummary({ churn, t }) {
  const [exporting, setExporting] = useState(false);
  if (!churn?.totals) return null;
  const { totals, lines, periodDays } = churn;
  if (!(totals.active || totals.suspended || totals.churned)) return null; // no reseller fleet → hide
  const activeLines = (lines || []).filter((l) => l.active || l.suspended || l.churned);

  async function exportCsv() {
    setExporting(true);
    try {
      const d = await api.get(`/api/seller/reseller-churn/detail?days=${periodDays || 30}`);
      const head = [t('csvLine'), t('csvOrder'), t('csvCustomer'), t('csvEmail'), t('csvCancelledAt'), t('csvCause')];
      const body = (d.rows || []).map((r) => [
        r.line, r.orderNumber, r.buyerName, r.buyerEmail,
        r.cancelledAt ? new Date(r.cancelledAt).toLocaleString('id-ID') : '', r.cause,
      ]);
      // ﻿ BOM + CRLF for Excel; every cell formula-injection-guarded.
      const csv = '﻿' + [head, ...body].map((row) => row.map(csvSafe).join(',')).join('\r\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
      const a = document.createElement('a');
      a.href = url; a.download = `reseller-churn-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
      URL.revokeObjectURL(url);
    } catch { /* best-effort — the panel already shows the aggregate */ }
    finally { setExporting(false); }
  }

  return (
    <div className={styles.card} style={{ marginBottom: 18, padding: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <RefreshCw size={16} color="#0d9488" />
        <strong style={{ fontSize: 14.5, color: '#0f172a' }}>{t('churnTitle')}</strong>
        <span style={{ fontSize: 11.5, color: '#94a3b8' }}>· {t('churnPeriod', { days: periodDays })}</span>
        {totals.churned > 0 && (
          <button type="button" onClick={exportCsv} disabled={exporting}
            style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, padding: '5px 10px', borderRadius: 7, cursor: exporting ? 'default' : 'pointer', background: '#fff', border: '1px solid #e2e8f0', color: '#334155' }}>
            {exporting ? <Loader2 size={13} className="spin" /> : <Download size={13} />} {t('churnExport')}
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: activeLines.length ? 14 : 0 }}>
        <ChurnKpi icon={<Server size={13} />} tone="teal" label={t('churnActive')} value={totals.active} />
        <ChurnKpi icon={<AlertTriangle size={13} />} tone="amber" label={t('churnAtRisk')} value={totals.suspended} sub={t('churnAtRiskSub')} />
        <ChurnKpi icon={<AlertTriangle size={13} />} tone="red" label={t('churnChurned')} value={totals.churned} sub={t('churnRate', { pct: totals.churnRatePct })} />
        <ChurnKpi icon={<AlertTriangle size={13} />} tone="slate" label={t('churnCause')} value={`${totals.nonPayment} / ${totals.optOut}`} sub={t('churnCauseSub')} />
      </div>

      {activeLines.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 460 }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#64748b', fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                <th style={{ padding: '6px 8px', fontWeight: 700 }}>{t('churnLine')}</th>
                <th style={{ padding: '6px 8px', fontWeight: 700, textAlign: 'right' }}>{t('churnActive')}</th>
                <th style={{ padding: '6px 8px', fontWeight: 700, textAlign: 'right' }}>{t('churnAtRisk')}</th>
                <th style={{ padding: '6px 8px', fontWeight: 700, textAlign: 'right' }}>{t('churnChurned')}</th>
                <th style={{ padding: '6px 8px', fontWeight: 700, textAlign: 'right' }}>{t('churnNonPayment')}</th>
                <th style={{ padding: '6px 8px', fontWeight: 700, textAlign: 'right' }}>{t('churnOptOut')}</th>
              </tr>
            </thead>
            <tbody>
              {activeLines.map((l) => (
                <tr key={l.line} style={{ borderTop: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px', fontWeight: 600, color: '#0f172a' }}>{l.label}</td>
                  <td style={{ padding: '8px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{l.active}</td>
                  <td style={{ padding: '8px', textAlign: 'right', color: l.suspended ? '#b45309' : '#94a3b8', fontVariantNumeric: 'tabular-nums' }}>{l.suspended}</td>
                  <td style={{ padding: '8px', textAlign: 'right', color: l.churned ? '#b91c1c' : '#94a3b8', fontVariantNumeric: 'tabular-nums' }}>{l.churned}</td>
                  <td style={{ padding: '8px', textAlign: 'right', color: '#64748b', fontVariantNumeric: 'tabular-nums' }}>{l.nonPayment}</td>
                  <td style={{ padding: '8px', textAlign: 'right', color: '#64748b', fontVariantNumeric: 'tabular-nums' }}>{l.optOut}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ChurnTrend trend={churn.trend} t={t} />
    </div>
  );
}
