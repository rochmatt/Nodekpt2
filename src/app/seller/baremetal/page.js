'use client';

/**
 * Seller bare-metal dashboard. Two tabs:
 *  - Servers: register/edit physical boxes, publish them as sellable packages,
 *    deliver root access for an order, delete idle ones.
 *  - Requests: the semi-manual action-request inbox — buyers ask for power/
 *    reinstall/console, the seller fulfils by hand and marks DONE/REJECTED.
 * Mirrors the seller/customer-vps patterns (api client, toast, dashboard.module.css).
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Server, Cpu, Database, HardDrive, MapPin, Globe, Plus, Pencil, Trash2, Tag, KeyRound, X, Loader2, Inbox, Check, Ban, Play, RefreshCw, Zap, CheckCircle2, AlertTriangle, Package, Power, RotateCcw, Terminal, Copy, Eye, EyeOff, Send, ShieldAlert, Eraser, Info } from 'lucide-react';
import { api } from '../../lib/api';
import { osLabel } from '../../lib/osIcon';
import useStatusLabel from '../../lib/useStatusLabel';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import requestStyles from './actionRequests.module.css';

const STATUS_COLORS = {
  AVAILABLE: { bg: '#f0fdf4', bd: '#bbf7d0', fg: '#15803d' },
  ASSIGNED: { bg: '#eff6ff', bd: '#bfdbfe', fg: '#1d4ed8' },
  PROVISIONING: { bg: '#fefce8', bd: '#fde68a', fg: '#a16207' },
  ACTIVE: { bg: '#ecfdf5', bd: '#a7f3d0', fg: '#047857' },
  SUSPENDED: { bg: '#fff7ed', bd: '#fed7aa', fg: '#c2410c' },
  MAINTENANCE: { bg: '#f8fafc', bd: '#e2e8f0', fg: '#475569' },
  FAILED: { bg: '#fef2f2', bd: '#fecaca', fg: '#dc2626' },
  // Pool recycle states (Package.bareMetalPool). A dirty box is never AVAILABLE.
  RECLAIMING: { bg: '#faf5ff', bd: '#e9d5ff', fg: '#7c3aed' },
  WIPING: { bg: '#eff6ff', bd: '#bfdbfe', fg: '#1d4ed8' },
  NEEDS_WIPE: { bg: '#fff7ed', bd: '#fed7aa', fg: '#c2410c' },
};

const ORDER_STATUS_COLORS = {
  PENDING_PAYMENT: { bg: '#fefce8', bd: '#fde68a', fg: '#a16207' },
  PAID: { bg: '#eff6ff', bd: '#bfdbfe', fg: '#1d4ed8' },
  SELLER_REVIEW: { bg: '#fefce8', bd: '#fde68a', fg: '#a16207' },
  PROVISIONING: { bg: '#eff6ff', bd: '#bfdbfe', fg: '#1d4ed8' },
  ACTIVE: { bg: '#ecfdf5', bd: '#a7f3d0', fg: '#047857' },
  SUSPENDED: { bg: '#fff7ed', bd: '#fed7aa', fg: '#c2410c' },
  COMPLETED: { bg: '#f0fdf4', bd: '#bbf7d0', fg: '#15803d' },
  CANCELLED: { bg: '#f8fafc', bd: '#e2e8f0', fg: '#64748b' },
  EXPIRED: { bg: '#f8fafc', bd: '#e2e8f0', fg: '#64748b' },
  DISPUTE: { bg: '#fef2f2', bd: '#fecaca', fg: '#dc2626' },
};
const REQ_COLORS = {
  PENDING: { bg: '#fefce8', bd: '#fde68a', fg: '#a16207' },
  IN_PROGRESS: { bg: '#eff6ff', bd: '#bfdbfe', fg: '#1d4ed8' },
  DONE: { bg: '#ecfdf5', bd: '#a7f3d0', fg: '#047857' },
  REJECTED: { bg: '#f8fafc', bd: '#e2e8f0', fg: '#64748b' },
  FAILED: { bg: '#fef2f2', bd: '#fecaca', fg: '#dc2626' },
};

const EMPTY_SERVER = { label: '', location: '', cpu: '', ramGb: '', disks: '', bandwidth: '', hostname: '', ip: '', gateway: '', netmask: '', macAddress: '' };
const btnBase = { display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 11px', borderRadius: 7, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', border: '1px solid' };
const neutralBtn = { ...btnBase, borderColor: '#e2e8f0', background: '#fff', color: '#475569' };
const tealBtn = { ...btnBase, borderColor: '#0d9488', background: '#0d9488', color: '#fff' };

// A box is "rented" the moment it is attached to an order — from reservation through
// an active/suspended rental.
const RENTED_STATUSES = ['ASSIGNED', 'PROVISIONING', 'ACTIVE', 'SUSPENDED'];
const isRented = (s) => RENTED_STATUSES.includes(s.status);
/**
 * Should this box's power be driven through the SELLER-AS-OPERATOR path?
 *
 * The direct route (`/servers/:id/power`) hard-refuses a rented box with 409 — the seller
 * must not reset a live paid rental with no trail. So on a rental the card dispatches to
 * `/customer-servers/:orderId/action` instead: the same audited path /seller/customer-vps
 * uses, which files a ServerActionRequest the buyer can see in their order history.
 *
 * Restricted to ACTIVE/SUSPENDED + a bound order because that is exactly what
 * actionRequestService.createForSeller() accepts — anything else 409s, so we don't
 * render buttons that could only fail.
 */
const operatorMode = (s) => isRented(s) && !!s.assignedOrderId && ['ACTIVE', 'SUSPENDED'].includes(s.status);
// Reserved for an order whose access has not been sent yet: the seller is still preparing the box
// (e.g. installing the OS the buyer asked for). Power + reinstall are the seller's; no meter runs.
const isPreDelivery = (s) => s.status === 'ASSIGNED' && !!s.assignedOrderId && !s.deliveredAt;
const isOpenRequest = (r) => ['PENDING', 'IN_PROGRESS'].includes(r.status);

export default function SellerBareMetalPage() {
  const t = useTranslations('sellerBaremetal');
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const router = useRouter();
  const { addToast } = useToast();
  const [tab, setTab] = useState('servers');
  const [servers, setServers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [requestServerId, setRequestServerId] = useState(null);
  const [highlightedServerId, setHighlightedServerId] = useState(null);
  const requestListRef = useRef(null);
  const [power, setPower] = useState({}); // serverId → 'on' | 'off' | null (live BMC state)
  // modals
  const [form, setForm] = useState(null);        // { mode:'create'|'edit', data }
  const [publishFor, setPublishFor] = useState(null); // server being published
  const [deliverFor, setDeliverFor] = useState(null); // server being delivered (needs assignedOrderId)
  const [bmcFor, setBmcFor] = useState(null);         // server whose full-auto/BMC is being configured
  const [reinstallFor, setReinstallFor] = useState(null); // NanoKVM assisted-reinstall (ISO mount) modal
  const [grantFor, setGrantFor] = useState(null);         // "send to buyer" (grant) modal
  const [repriceFor, setRepriceFor] = useState(null);     // running rental whose price is being corrected
  const [poolModal, setPoolModal] = useState(false);      // "create pool" modal
  const [managePool, setManagePool] = useState(null);     // pool anchor whose members are being managed

  const loadServers = useCallback(() => api.get('/api/seller/baremetal/servers').then((d) => setServers(d.servers || [])).catch(() => setServers([])), []);
  const loadRequests = useCallback(() => api.get('/api/seller/baremetal/action-requests').then((d) => setRequests(d.requests || [])).catch(() => setRequests([])), []);
  const loadOrders = useCallback(() => api.get('/api/seller/baremetal/orders').then((d) => setOrders(d.orders || [])).catch(() => setOrders([])), []);

  useEffect(() => { Promise.all([loadServers(), loadRequests(), loadOrders()]).finally(() => setLoading(false)); }, [loadServers, loadRequests, loadOrders]);

  // Deep-links (fire once, after servers load):
  //   ?editListing=<serverId> — from Manage Packages, opens that box's listing editor
  //   ?reinstall=<serverId>   — from Customer VPS, opens the reinstall dialog for that box.
  //     Customer VPS links here rather than embedding its own copy: reinstall carries a
  //     destructive-action warning + ack flow that must exist in exactly ONE place.
  //   ?deliver=<orderId>      — from the seller Orders page, opens the Deliver dialog for the
  //     box assigned to that order (bare-metal orders are fulfilled here, not via VPS Approve).
  const searchParams = useSearchParams();
  const deepLinkDone = useRef(false);
  useEffect(() => {
    if (deepLinkDone.current || loading || servers.length === 0) return;
    const editId = searchParams.get('editListing');
    const reinstallId = searchParams.get('reinstall');
    const deliverOrderId = searchParams.get('deliver');
    if (!editId && !reinstallId && !deliverOrderId) return;
    deepLinkDone.current = true;
    if (deliverOrderId) {
      const box = servers.find((s) => s.assignedOrderId === deliverOrderId);
      if (box) { setTab('servers'); setDeliverFor(box); }
    } else {
      const srv = servers.find((s) => s.id === (editId || reinstallId));
      if (srv) {
        setTab('servers');
        if (editId) setPublishFor(srv);
        // Non-NanoKVM boxes have no dialog (reinstall is a console-guided manual job) — land
        // the seller on the card instead of opening a popup they didn't click for.
        else if (srv.bmcProtocol === 'NANOKVM') setReinstallFor(srv);
      }
    }
    // Strip the param so a page reload doesn't re-open the dialog.
    if (typeof window !== 'undefined') window.history.replaceState(null, '', window.location.pathname);
  }, [searchParams, loading, servers]);

  const pendingCount = useMemo(() => requests.filter((r) => r.status === 'PENDING').length, [requests]);
  const serversById = useMemo(() => new Map(servers.map((s) => [s.id, s])), [servers]);
  const openRequestsByServer = useMemo(() => {
    const counts = new Map();
    for (const r of requests) {
      if (isOpenRequest(r)) counts.set(r.bareMetalServerId, (counts.get(r.bareMetalServerId) || 0) + 1);
    }
    return counts;
  }, [requests]);
  const visibleRequests = useMemo(() => {
    const rows = requestServerId ? requests.filter((r) => r.bareMetalServerId === requestServerId) : requests;
    return [...rows].sort((a, b) => Number(isOpenRequest(b)) - Number(isOpenRequest(a)) || new Date(b.requestedAt) - new Date(a.requestedAt));
  }, [requests, requestServerId]);
  const requestFilterServer = serversById.get(requestServerId);

  useEffect(() => {
    if (loading || tab !== 'servers' || !highlightedServerId) return;
    const card = document.getElementById(`baremetal-server-${highlightedServerId}`);
    if (!card) return;
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, [tab, highlightedServerId, loading, servers]);

  useEffect(() => {
    if (loading || tab !== 'requests' || !requestServerId) return;
    const row = requestListRef.current?.querySelector('[data-request-row]');
    if (!row) return;
    row.focus({ preventScroll: true });
    row.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, [tab, requestServerId, loading]);

  function showServer(serverId) {
    if (!serversById.has(serverId)) { addToast(t('requestServerUnavailable'), 'info'); return; }
    setHighlightedServerId(serverId);
    setTab('servers');
  }

  function showServerRequests(serverId) {
    setRequestServerId(serverId);
    setTab('requests');
  }
  // Orders that still need action (assigned, not delivered, not closed).
  const openOrders = useMemo(() => orders.filter((o) => o.server && !o.server.delivered && !['CANCELLED', 'EXPIRED'].includes(o.status)).length, [orders]);

  // Cancel a bare-metal order the seller can't/won't fulfil (undelivered only).
  async function cancelOrder(o) {
    if (!window.confirm(t('confirmCancelOrder'))) return;
    setBusy(`cancel:${o.orderId}`);
    try {
      const r = await api.post(`/api/seller/baremetal/orders/${o.orderId}/cancel`, {});
      addToast(r.refundedIdr > 0 ? t('orderCancelledRefunded', { amount: new Intl.NumberFormat('id-ID').format(r.refundedIdr) }) : t('orderCancelled'), 'success');
      await Promise.all([loadOrders(), loadServers()]);
    } catch (e) { addToast(e.message || t('genericError'), 'error'); }
    finally { setBusy(null); }
  }

  function orderRow(o) {
    const s = o.server;
    const undelivered = s && !s.delivered && !['CANCELLED', 'EXPIRED'].includes(o.status);
    return (
      <div key={o.orderId} className={styles.card} style={{ padding: 14, marginBottom: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <code style={{ fontWeight: 700, fontSize: 13 }}>{o.orderNumber}</code>
              <Pill map={ORDER_STATUS_COLORS} value={o.status} label={sl(o.status)} />
              <span style={{ fontSize: 11, color: '#94a3b8' }}>{o.billingMode === 'HOURLY' ? t('billHourly') : t('billMonthly')}</span>
            </div>
            <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4 }}>{o.packageName} · {t('buyerLabel')}: {o.buyer.name || '-'} <span style={{ color: '#94a3b8' }}>({o.buyer.email || '-'})</span></div>
            <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>
              {s ? <>{t('serverLabel')}: {s.label} · {s.delivered ? t('deliveredYes') : t('deliveredNo')}{s.ip ? ` · ${s.ip}` : ''}</> : t('serverReleased')}
            </div>
            {(o.osRequested || o.additionalIpv4 > 0) && (
              <div style={{ marginTop: 6, display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, fontSize: 12, background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '5px 11px', color: '#92400e' }}>
                {o.osRequested && <span><strong>OS diminta:</strong> {o.osRequested}</span>}
                {o.osRequested && o.additionalIpv4 > 0 && <span style={{ color: '#fcd34d' }}>·</span>}
                {o.additionalIpv4 > 0 && <span><strong>IPv4 tambahan:</strong> {o.additionalIpv4}</span>}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: 7, flexShrink: 0, flexWrap: 'wrap' }}>
            {undelivered && s.installing && (
              <span title={t('deliverWaitInstall')} style={{ fontSize: 12, color: '#1d4ed8', display: 'inline-flex', alignItems: 'center', gap: 5 }}><Loader2 size={13} className="spin" /> {t('installingOs')}</span>
            )}
            {undelivered && !s.installing && (
              <>
                <button type="button" style={{ ...btnBase, borderColor: '#a7f3d0', background: '#ecfdf5', color: '#047857' }} onClick={() => setDeliverFor(s)}>
                  <KeyRound size={13} /> {t('deliver')}
                </button>
                <button type="button" disabled={busy === `cancel:${o.orderId}`} style={{ ...btnBase, borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626', opacity: busy === `cancel:${o.orderId}` ? 0.6 : 1 }} onClick={() => cancelOrder(o)}>
                  {busy === `cancel:${o.orderId}` ? <Loader2 size={13} className="spin" /> : <Ban size={13} />} {t('cancelOrder')}
                </button>
              </>
            )}
            {s && s.delivered && <span style={{ fontSize: 12, color: '#047857', display: 'inline-flex', alignItems: 'center', gap: 5 }}><CheckCircle2 size={14} /> {t('deliveredYes')}</span>}
            {/* Fix a mistyped price on a LIVE rental. Lower-only — raising a running rental needs
                buyer notice, so the backend refuses it (repriceService.js). */}
            {s && ['ACTIVE', 'SUSPENDED'].includes(o.status) && (
              <button type="button" style={neutralBtn} onClick={() => setRepriceFor(o)}>
                <Tag size={13} /> {t('repriceBtn')}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---- server CRUD ----
  async function saveServer() {
    const d = form.data;
    if (!d.label.trim()) { addToast(t('labelRequired'), 'error'); return; }
    setBusy('save');
    try {
      if (form.mode === 'edit') await api.patch(`/api/seller/baremetal/servers/${d.id}`, d);
      else await api.post('/api/seller/baremetal/servers', d);
      addToast(form.mode === 'edit' ? t('updated') : t('created'), 'success');
      setForm(null); await loadServers();
    } catch (e) { addToast(e.message || t('genericError'), 'error'); } finally { setBusy(null); }
  }
  async function deleteServer(s) {
    if (!window.confirm(t('confirmDelete', { label: s.label }))) return;
    setBusy(`del:${s.id}`);
    try { await api.delete(`/api/seller/baremetal/servers/${s.id}`); addToast(t('deleted'), 'success'); await loadServers(); }
    catch (e) { addToast(e.message || t('genericError'), 'error'); } finally { setBusy(null); }
  }
  // Manual stock toggle for a published listing: flip habis ↔ tersedia. Only
  // an AVAILABLE (unsold) box is togglable — a rented box's stock is 0 and
  // driven by the order, so the button is hidden there.
  async function toggleStock(s) {
    const inStock = !((s.listing?.stock || 0) > 0);
    setBusy(`stock:${s.id}`);
    try {
      await api.patch(`/api/seller/baremetal/servers/${s.id}/listing/stock`, { inStock });
      addToast(inStock ? t('stockNowAvailable') : t('stockNowHabis'), 'success');
      await loadServers();
    } catch (e) { addToast(e.message || t('genericError'), 'error'); } finally { setBusy(null); }
  }
  // Pool: confirm a returned box (NEEDS_WIPE) has been securely wiped → back to the
  // pool (AVAILABLE). The human gate that keeps a dirty box out of the pool.
  async function markWiped(s) {
    if (!window.confirm(t('confirmWiped', { label: s.label }))) return;
    setBusy(`wipe:${s.id}`);
    try {
      await api.post(`/api/seller/baremetal/servers/${s.id}/confirm-wiped`, {});
      addToast(t('wipedConfirmed'), 'success');
      await loadServers();
    } catch (e) { addToast(e.message || t('genericError'), 'error'); } finally { setBusy(null); }
  }
  // Actually wipe a returned box (1-click): triggers the NanoKVM recycle-reinstall on the backend.
  // Box goes WIPING → (verified) AVAILABLE automatically; no manual "Mark wiped" needed.
  async function doWipeNow(s) {
    if (!window.confirm(t('confirmWipeNow', { label: s.label }))) return;
    setBusy(`wipenow:${s.id}`);
    try {
      await api.post(`/api/seller/baremetal/servers/${s.id}/wipe-now`, {});
      addToast(t('wipeNowStarted'), 'success');
      await loadServers();
    } catch (e) { addToast(e.message || t('wipeNowFailed'), 'error'); } finally { setBusy(null); }
  }

  // ---- direct power control (seller operating their OWN full-auto box) ----
  // Read live power state on demand — NOT auto-polled per card, because each read
  // is a real BMC/NanoKVM login; hammering every device on page load would be slow
  // and rude to the hardware. The seller clicks the state pill to refresh.
  async function refreshPower(s) {
    setBusy(`pwr-read:${s.id}`);
    try {
      const r = operatorMode(s)
        ? await api.get(`/api/seller/baremetal/customer-servers/${s.assignedOrderId}/power`)
        : await api.get(`/api/seller/baremetal/servers/${s.id}/power`);
      setPower((p) => ({ ...p, [s.id]: r.powerState || null }));
    } catch (e) { addToast(e.message || t('genericError'), 'error'); }
    finally { setBusy(null); }
  }
  async function doPower(s, action) {
    const isNk = s.bmcProtocol === 'NANOKVM';
    const asOperator = operatorMode(s);
    if (action === 'STOP' && !window.confirm(t(isNk ? 'nkConfirmForceOff' : 'confirmShutdown', { label: s.label }))) return;
    if (action === 'POWER_CYCLE' && !window.confirm(t('confirmPowerCycle', { label: s.label }))) return;
    // Extra gate on a LIVE rental: every action here interrupts a paying buyer's
    // workload, so confirm even the ones that are harmless on idle inventory.
    if (asOperator && !window.confirm(t('confirmRentedAction', { label: s.label, action: t(`action_${action}`) }))) return;
    setBusy(`pwr:${s.id}:${action}`);
    try {
      const r = asOperator
        ? await api.post(`/api/seller/baremetal/customer-servers/${s.assignedOrderId}/action`, { action })
        : await api.post(`/api/seller/baremetal/servers/${s.id}/power`, { action });
      if (r.powerState) setPower((p) => ({ ...p, [s.id]: r.powerState }));
      addToast(t('powerDone', { action: t(`action_${action}`) }), 'success');
      // The operator path just wrote a ServerActionRequest — pull it into the inbox
      // so the seller sees the same trail the buyer does.
      if (asOperator) loadRequests();
    } catch (e) { addToast(e.message || t('genericError'), 'error'); }
    finally { setBusy(null); }
  }
  // The "console" for a seller-owned box is the device's OWN web UI (NanoKVM video,
  // iDRAC/iLO KVM, AMT WebUI). The seller owns the device, so opening it directly is
  // correct — this is NEVER exposed to buyers (they never see the KVM).
  function bmcConsoleUrl(s) {
    if (!s.bmcHost) return null;
    if (s.bmcProtocol === 'VPRO_AMT') return `http://${s.bmcHost}:${s.bmcPort || 16992}`;
    return `https://${s.bmcHost}${s.bmcPort ? `:${s.bmcPort}` : ''}`;
  }
  function openConsole(s) {
    const url = bmcConsoleUrl(s);
    if (!url) { addToast(t('consoleNoHost'), 'error'); return; }
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  // Bare-metal reinstall has NO automated executor yet — it means booting from an
  // ISO mounted through the console. Be honest: explain that and open the console
  // rather than pretend a one-click reinstall happened.
  function reinstallInfo(s) {
    addToast(t('reinstallManualNote'), 'info');
    const url = bmcConsoleUrl(s);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  }

  // ---- request inbox ----
  async function transition(req, status) {
    let note;
    if (status === 'REJECTED') { note = window.prompt(t('rejectReason')) ?? undefined; }
    setBusy(`req:${req.id}`);
    try { await api.patch(`/api/seller/baremetal/action-requests/${req.id}`, { status, note }); addToast(t('reqUpdated'), 'success'); await loadRequests(); }
    catch (e) { addToast(e.message || t('genericError'), 'error'); } finally { setBusy(null); }
  }

  function Pill({ map, value, label }) {
    const c = map[value] || map.MAINTENANCE || { bg: '#f8fafc', bd: '#e2e8f0', fg: '#475569' };
    return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 9px', borderRadius: 20, fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap', background: c.bg, border: `1px solid ${c.bd}`, color: c.fg }}>{label}</span>;
  }

  function serverCard(s) {
    const rented = isRented(s);
    // Rented box → power still available to the seller, but via the audited operator path.
    const asOperator = operatorMode(s);
    // PROVISIONING is a transitional rental state — the ~40 minutes a tenanted reinstall parks the
    // box there. Power and reinstall are disabled then, but the panel still renders: Console is
    // exactly what the seller needs to watch (or rescue) an install in flight. A box that is only
    // reserved (ASSIGNED, access not sent) is NOT in transition: the seller prepares it.
    const preDelivery = isPreDelivery(s);
    const installing = s.status === 'PROVISIONING';
    const inTransition = rented && !asOperator && !preDelivery && !!s.assignedOrderId;
    const powerEnabled = !rented || asOperator || preDelivery;
    // Box mid-return to a pool (dirty / wiping / awaiting a manual wipe confirm).
    const inRecycle = ['RECLAIMING', 'WIPING', 'NEEDS_WIPE'].includes(s.status);
    const isPool = !!s.listing?.bareMetalPool;
    // Direct power control shows only when this box is a VERIFIED full-auto BMC —
    // same gate the driver enforces server-side (mgmtMode + fullAutoEligible + capPower).
    const canPower = s.mgmtMode === 'FULL_AUTO' && s.fullAutoEligible && s.capPower;
    const st = power[s.id]; // 'on' | 'off' | null | undefined(=not checked yet)
    const pwrBusy = typeof busy === 'string' && (busy.startsWith(`pwr:${s.id}:`) || busy === `pwr-read:${s.id}`);
    // NanoKVM is a button-presser with no reliable power-state sense: hide the (would-
    // be misleading) live-state pill and use honest press labels (tap / force-off / reset).
    const isNk = s.bmcProtocol === 'NANOKVM';
    const powerLabel = (a) => (isNk
      ? { START: t('nkPowerShort'), STOP: t('nkForceOff'), RESTART: t('nkReset'), POWER_CYCLE: t('action_POWER_CYCLE') }[a]
      : t(`action_${a}`));
    return (
      <div key={s.id} id={`baremetal-server-${s.id}`} tabIndex={-1}
        className={`${styles.vpsCard} ${highlightedServerId === s.id ? requestStyles.serverTarget : ''}`}>
        <div className={styles.vpsHeader}>
          <div style={{ minWidth: 0 }}>
            <span className={styles.vpsName} style={{ overflowWrap: 'anywhere' }}>{s.label}</span>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 1, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {s.productId && <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0d9488', letterSpacing: 0.2 }}>{s.productId}</span>}
              {s.productId && <span>·</span>}
              <span>{t(s.mgmtMode === 'FULL_AUTO' ? 'modeFullAuto' : 'modeSemiManual')}</span>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5, flexShrink: 0 }}>
            <Pill map={STATUS_COLORS} value={s.status} label={t(`status_${s.status}`)} />
            {s.listing && isPool ? (
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 20, fontSize: 10.5, fontWeight: 700, whiteSpace: 'nowrap',
                background: (s.listing.poolFree || 0) > 0 ? '#f0fdfa' : '#fef2f2',
                border: `1px solid ${(s.listing.poolFree || 0) > 0 ? '#99f6e4' : '#fecaca'}`,
                color: (s.listing.poolFree || 0) > 0 ? '#0d9488' : '#dc2626',
              }}>
                <Package size={11} /> {t('poolFreeOfTotal', { free: s.listing.poolFree ?? 0, total: s.listing.poolSize ?? 0 })}
              </span>
            ) : (!isPool && s.listing) ? (
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 20, fontSize: 10.5, fontWeight: 700, whiteSpace: 'nowrap',
                background: (s.listing.stock || 0) > 0 ? '#ecfdf5' : '#fef2f2',
                border: `1px solid ${(s.listing.stock || 0) > 0 ? '#a7f3d0' : '#fecaca'}`,
                color: (s.listing.stock || 0) > 0 ? '#047857' : '#dc2626',
              }}>
                <Package size={11} /> {(s.listing.stock || 0) > 0 ? t('inStock') : t('habis')}
              </span>
            ) : null}
          </div>
        </div>
        {openRequestsByServer.has(s.id) && (
          <button type="button" className={requestStyles.actionBadge} onClick={() => showServerRequests(s.id)}
            aria-label={t('requestViewForServer', { server: s.productId || s.label })}>
            <Inbox size={14} aria-hidden="true" /> {t('requestOpenCount', { count: openRequestsByServer.get(s.id) })}
          </button>
        )}
        <div className={styles.vpsSpecs}>
          <div className={styles.vpsSpec}><Cpu size={12} color="#9ca3af" />{s.cpu || '-'}</div>
          <div className={styles.vpsSpec}><Database size={12} color="#9ca3af" />{s.ramGb ? `${s.ramGb} GB` : '-'}</div>
          <div className={styles.vpsSpec}><HardDrive size={12} color="#9ca3af" />{s.disks || '-'}</div>
          <div className={styles.vpsSpec}><MapPin size={12} color="#9ca3af" />{s.location || '-'}</div>
          <div className={styles.vpsSpec}><Globe size={12} color="#9ca3af" />{s.ip || t('ipPending')}</div>
          <div className={styles.vpsSpec}><Server size={12} color="#9ca3af" />{s.os ? osLabel(s.os) : '-'}</div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 12 }}>
          <button type="button" style={neutralBtn} onClick={() => setForm({ mode: 'edit', data: { ...EMPTY_SERVER, ...s, ramGb: s.ramGb ?? '' } })}><Pencil size={13} /> {t('edit')}</button>
          <button type="button" style={neutralBtn} onClick={() => setBmcFor(s)}><Zap size={13} /> {t('fullAuto')}</button>
          {s.listing ? (
            // Edit listing now lives on the unified package editor page (name,
            // price, hourly, add-ons, buyer buttons + media). Pool listings have
            // no single bound box to edit there, so they keep the inline modal.
            <button type="button" style={tealBtn} onClick={() => (s.listing.bareMetalPool ? setPublishFor(s) : router.push(`/seller/packages/editor/${s.listing.packageId}`))}><Tag size={13} /> {t('editListing')}</button>
          ) : s.status === 'AVAILABLE' && !s.poolPackageId ? (
            <button type="button" style={tealBtn} onClick={() => setPublishFor(s)}><Tag size={13} /> {t('publish')}</button>
          ) : null}
          {/* Manual habis ↔ tersedia toggle for a published single-box listing
              (pool stock is auto free-count; needs an AVAILABLE box + a listing). */}
          {!isPool && s.status === 'AVAILABLE' && s.listing && (
            <button type="button" style={neutralBtn} disabled={busy === `stock:${s.id}`} onClick={() => toggleStock(s)}>
              {busy === `stock:${s.id}` ? <Loader2 size={13} className="spin" /> : <Package size={13} />} {(s.listing.stock || 0) > 0 ? t('markHabis') : t('markAvailable')}
            </button>
          )}
          {/* Grant is a box-targeted hand-off — not offered on a pool anchor. */}
          {s.listing && s.status === 'AVAILABLE' && !isPool && (
            <button type="button" style={tealBtn} onClick={() => setGrantFor(s)}><Send size={13} /> {t('btnGrant')}</button>
          )}
          {isPool && (
            <button type="button" style={neutralBtn} onClick={() => setManagePool(s)}><Package size={13} /> {t('managePool')}</button>
          )}
          {s.status === 'NEEDS_WIPE' && (
            <>
              <button type="button" disabled={busy === `wipenow:${s.id}`} title={t('wipeNowHint')} style={{ ...btnBase, borderColor: '#fdba74', background: '#fff7ed', color: '#c2410c', opacity: busy === `wipenow:${s.id}` ? 0.6 : 1 }} onClick={() => doWipeNow(s)}>
                {busy === `wipenow:${s.id}` ? <Loader2 size={13} className="spin" /> : <Eraser size={13} />} {t('wipeNow')}
              </button>
              <button type="button" disabled={busy === `wipe:${s.id}`} style={{ ...btnBase, borderColor: '#0d9488', background: '#0d9488', color: '#fff', opacity: busy === `wipe:${s.id}` ? 0.6 : 1 }} onClick={() => markWiped(s)}>
                {busy === `wipe:${s.id}` ? <Loader2 size={13} className="spin" /> : <CheckCircle2 size={13} />} {t('markWiped')}
              </button>
            </>
          )}
          {rented && s.assignedOrderId && (
            <button type="button" disabled={installing} title={installing ? t('deliverWaitInstall') : undefined}
              style={{ ...btnBase, borderColor: '#a7f3d0', background: '#ecfdf5', color: '#047857', opacity: installing ? 0.5 : 1, cursor: installing ? 'default' : 'pointer' }}
              onClick={() => setDeliverFor(s)}><KeyRound size={13} /> {t('deliver')}</button>
          )}
          {/* Not deletable while rented, mid-recycle, or a pool member (take it out of the pool first). */}
          {!rented && !inRecycle && !s.poolPackageId && (
            <button type="button" disabled={busy === `del:${s.id}`} style={{ ...btnBase, borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626', opacity: busy === `del:${s.id}` ? 0.6 : 1 }} onClick={() => deleteServer(s)}>
              {busy === `del:${s.id}` ? <Loader2 size={13} className="spin" /> : <Trash2 size={13} />} {t('deleteBtn')}
            </button>
          )}
        </div>
        {preDelivery && (
          <div style={{ marginTop: 10, display: 'flex', gap: 8, padding: '9px 11px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 7, fontSize: 11.5, color: '#1e3a8a', lineHeight: 1.5 }}>
            <Info size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{t(canPower ? 'preDeliveryNoteAuto' : 'preDeliveryNote', { order: s.assignedOrder?.orderNumber || '—', os: s.assignedOrder?.osRequested || t('preDeliveryAnyOs') })}</span>
          </div>
        )}
        {canPower && (!rented || asOperator || inTransition || preDelivery) && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px dashed #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10.5, fontWeight: 700, color: '#0f766e', textTransform: 'uppercase', letterSpacing: 0.3 }}>
                <Zap size={12} /> {t('powerTitle')}
                {asOperator && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '1px 7px', borderRadius: 20, fontSize: 9.5, fontWeight: 700, background: '#fff7ed', border: '1px solid #fed7aa', color: '#c2410c', letterSpacing: 0 }}>
                    <ShieldAlert size={10} /> {t('powerRentedBadge')}
                  </span>
                )}
              </span>
              {/* Live-state pill only for BMCs that actually report state (Redfish/AMT).
                  NanoKVM's LED sense is unreliable, so we don't show a state it can't
                  back up — the operator uses Console to see the real state. */}
              {!isNk && (
                <button type="button" disabled={pwrBusy} onClick={() => refreshPower(s)} title={t('powerCheck')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 9px', borderRadius: 20, fontSize: 11, fontWeight: 700, cursor: 'pointer',
                    background: st === 'on' ? '#ecfdf5' : '#fff', border: `1px solid ${st === 'on' ? '#a7f3d0' : '#e2e8f0'}`,
                    color: st === 'on' ? '#047857' : st === 'off' ? '#64748b' : '#94a3b8' }}>
                  {busy === `pwr-read:${s.id}` ? <Loader2 size={11} className="spin" /> : <span style={{ width: 7, height: 7, borderRadius: '50%', background: st === 'on' ? '#10b981' : st === 'off' ? '#94a3b8' : '#cbd5e1' }} />}
                  {st === 'on' ? t('powerStateOn') : st === 'off' ? t('powerStateOff') : t('powerStateUnknown')}
                </button>
              )}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
              {[['START', Play, false], ['RESTART', RotateCcw, false], ['STOP', Power, true], ['POWER_CYCLE', RefreshCw, true]].map(([action, Icon, danger]) => {
                const bkey = `pwr:${s.id}:${action}`;
                const base = danger ? { ...btnBase, borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626' } : neutralBtn;
                return (
                  <button key={action} type="button" disabled={pwrBusy || !powerEnabled} title={powerEnabled ? undefined : t('powerTransitionNote')}
                    style={{ ...base, opacity: !powerEnabled ? 0.45 : (pwrBusy && busy !== bkey ? 0.5 : (busy === bkey ? 0.6 : 1)), cursor: (pwrBusy || !powerEnabled) ? 'default' : 'pointer' }} onClick={() => doPower(s, action)}>
                    {busy === bkey ? <Loader2 size={13} className="spin" /> : <Icon size={13} />} {powerLabel(action)}
                  </button>
                );
              })}
              <button type="button" style={neutralBtn} onClick={() => openConsole(s)}><Terminal size={13} /> {t('btnConsole')}</button>
              {/* Available on a rental too — that is how the seller fulfils "please reinstall my
                  server". The modal carries the warning + the explicit ack the backend requires;
                  the box stays bound to its rental throughout (never returns to inventory). */}
              <button type="button" disabled={!isNk && !powerEnabled} title={isNk ? t('riOpenProgress') : powerEnabled ? undefined : t('powerTransitionNote')}
                style={{ ...(asOperator ? { ...btnBase, borderColor: '#fed7aa', background: '#fff7ed', color: '#c2410c' } : neutralBtn), opacity: isNk || powerEnabled ? 1 : 0.45, cursor: isNk || powerEnabled ? 'pointer' : 'default' }}
                onClick={() => (isNk ? setReinstallFor(s) : reinstallInfo(s))}><HardDrive size={13} /> {t(isNk ? 'riOpenProgress' : 'btnReinstall')}</button>
            </div>
            {asOperator && <div style={{ marginTop: 8, fontSize: 11, color: '#c2410c', lineHeight: 1.45 }}>{t('powerRentedNote')}</div>}
            {inTransition && <div style={{ marginTop: 8, fontSize: 11, color: '#c2410c', lineHeight: 1.45 }}>{t('powerTransitionNote')}</div>}
            {isNk && <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8', lineHeight: 1.45 }}>{t('nkNoState')}</div>}
          </div>
        )}
      </div>
    );
  }

  function requestRow(r) {
    const b = busy === `req:${r.id}`;
    const open = isOpenRequest(r);
    const inventory = serversById.get(r.bareMetalServerId);
    const server = { ...inventory, ...r.server };
    const order = r.order || orders.find((o) => o.orderId === r.orderId);
    return (
      <div key={r.id} data-request-row={r.id} tabIndex={-1} className={requestStyles.requestRow}>
        <div className={requestStyles.requestInfo}>
          <div className={requestStyles.requestHeading}>
            <span style={{ fontWeight: 700, color: '#0f172a', fontSize: 14 }}>{t(`action_${r.action}`)}</span>
            <Pill map={REQ_COLORS} value={r.status} label={t(`reqStatus_${r.status}`)} />
          </div>
          <div className={requestStyles.serverName}>{server.label || t('serverLabel')}</div>
          <div className={requestStyles.identity}>
            <span><span className={requestStyles.fieldLabel}>{t('serverLabel')}</span> <code>{server.productId || r.bareMetalServerId}</code></span>
            <span><span className={requestStyles.fieldLabel}>{t('requestCurrentIp')}</span> <code>{server.ip || t('ipPending')}</code></span>
          </div>
          <div className={requestStyles.context}>
            <span>{t('requestOrder')}: <strong>{order?.orderNumber || r.orderId}</strong></span>
            <span>{t('buyerLabel')}: <strong>{order?.buyer?.name || t('requestBuyerUnknown')}</strong></span>
          </div>
          <div className={requestStyles.requestMeta}>{r.requestNumber || r.id} · {new Date(r.requestedAt).toLocaleString('id-ID')}</div>
          {r.note && <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>{r.note}</div>}
        </div>
        <div className={requestStyles.requestActions}>
          <button type="button" style={neutralBtn} onClick={() => showServer(r.bareMetalServerId)}><Server size={13} /> {t('requestViewServer')}</button>
          {open && <>
            {r.status === 'PENDING' && (
              <button type="button" disabled={b} style={neutralBtn} onClick={() => transition(r, 'IN_PROGRESS')}>{b ? <Loader2 size={13} className="spin" /> : <Play size={13} />} {t('markInProgress')}</button>
            )}
            <button type="button" disabled={b} style={{ ...btnBase, borderColor: '#a7f3d0', background: '#ecfdf5', color: '#047857' }} onClick={() => transition(r, 'DONE')}><Check size={13} /> {t('markDone')}</button>
            <button type="button" disabled={b} style={{ ...btnBase, borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626' }} onClick={() => transition(r, 'REJECTED')}><Ban size={13} /> {t('reject')}</button>
          </>}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 18, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, fontWeight: 800, color: 'var(--text-primary, #0f172a)', margin: 0 }}>
            <Server size={24} color="#0d9488" /> {t('title')}
          </h1>
          <p style={{ color: 'var(--text-muted, #64748b)', fontSize: 14, margin: '6px 0 0' }}>{t('subtitle')}</p>
        </div>
        {tab === 'servers' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" style={neutralBtn} onClick={() => setPoolModal(true)}><Package size={15} /> {t('createPool')}</button>
            <button type="button" style={tealBtn} onClick={() => setForm({ mode: 'create', data: { ...EMPTY_SERVER } })}><Plus size={15} /> {t('addServer')}</button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="tab-strip" style={{ display: 'flex', gap: 6, borderBottom: '1px solid #e2e8f0', marginBottom: 18 }}>
        {[['servers', Server, t('tabServers')], ['orders', Package, t('tabOrders')], ['requests', Inbox, t('tabRequests')]].map(([k, Icon, lbl]) => (
          <button key={k} type="button" onClick={() => setTab(k)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 14px', border: 'none', background: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 600, color: tab === k ? '#0d9488' : '#64748b', borderBottom: `2px solid ${tab === k ? '#0d9488' : 'transparent'}`, marginBottom: -1 }}>
            <Icon size={15} /> {lbl}
            {((k === 'requests' && pendingCount > 0) || (k === 'orders' && openOrders > 0)) && (
              <span style={{ minWidth: 18, height: 18, padding: '0 5px', borderRadius: 9, background: '#dc2626', color: '#fff', fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{k === 'requests' ? pendingCount : openOrders}</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className={styles.card}><div className="spinner" /></div>
      ) : tab === 'servers' ? (
        servers.length === 0 ? (
          <div className={styles.card}><div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Server size={40} color="#d1d5db" /></div>
            <div className={styles.emptyTitle}>{t('noServers')}</div>
            <div className={styles.emptyDesc}>{t('noServersDesc')}</div>
          </div></div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 14, alignItems: 'start' }}>{servers.map(serverCard)}</div>
        )
      ) : tab === 'orders' ? (
        orders.length === 0 ? (
          <div className={styles.card}><div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Package size={40} color="#d1d5db" /></div>
            <div className={styles.emptyTitle}>{t('ordEmpty')}</div>
            <div className={styles.emptyDesc}>{t('ordEmptyDesc')}</div>
          </div></div>
        ) : (
          <div>{orders.map(orderRow)}</div>
        )
      ) : (
        <div ref={requestListRef}>
          {requestServerId && <div className={requestStyles.filterBar}>
            <span>{t('requestFilter', { server: requestFilterServer?.productId || requestFilterServer?.label || requestServerId })}</span>
            <button type="button" style={neutralBtn} onClick={() => setRequestServerId(null)}>{t('requestShowAll')}</button>
          </div>}
          {visibleRequests.length === 0 ? (
          <div className={styles.card}><div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Inbox size={40} color="#d1d5db" /></div>
            <div className={styles.emptyTitle}>{t('reqEmpty')}</div>
            <div className={styles.emptyDesc}>{t('reqEmptyDesc')}</div>
          </div></div>
        ) : (
          <div>{visibleRequests.map(requestRow)}</div>
        )}
        </div>
      )}

      {form && <ServerFormModal t={t} form={form} setForm={setForm} busy={busy === 'save'} onSave={saveServer} />}
      {publishFor && <PublishModal t={t} server={publishFor} onClose={() => setPublishFor(null)} onDone={async (wasEdit) => { setPublishFor(null); await loadServers(); addToast(wasEdit ? t('listingUpdated') : t('published'), 'success'); }} onError={(m) => addToast(m, 'error')} />}
      {deliverFor && <DeliverModal t={t} server={deliverFor} onClose={() => setDeliverFor(null)} onDone={async () => { setDeliverFor(null); await Promise.all([loadServers(), loadOrders()]); addToast(t('delivered'), 'success'); }} onError={(m) => addToast(m, 'error')} />}
      {bmcFor && <BmcModal t={t} server={bmcFor} onClose={() => setBmcFor(null)} onChanged={loadServers} onOk={(m) => addToast(m, 'success')} onWarn={(m) => addToast(m, 'info')} onError={(m) => addToast(m, 'error')} />}
      {reinstallFor && <ReinstallAssistModal t={t} server={reinstallFor} onClose={() => { setReinstallFor(null); loadServers(); loadOrders(); }} onOk={(m) => addToast(m, 'success')} onError={(m) => addToast(m, 'error')} />}
      {grantFor && <GrantModal t={t} server={grantFor} onClose={() => setGrantFor(null)} onDone={async (msg) => { setGrantFor(null); await Promise.all([loadServers(), loadOrders()]); addToast(msg, 'success'); }} onError={(m) => addToast(m, 'error')} />}
      {repriceFor && <RepriceModal t={t} order={repriceFor} onClose={() => setRepriceFor(null)}
        onDone={async (msg) => { setRepriceFor(null); await loadOrders(); addToast(msg, 'success'); }}
        onError={(m) => addToast(m, 'error')} />}
      {poolModal && <CreatePoolModal t={t} servers={servers} onClose={() => setPoolModal(false)} onDone={async () => { setPoolModal(false); await loadServers(); addToast(t('poolCreated'), 'success'); }} onError={(m) => addToast(m, 'error')} />}
      {managePool && <ManagePoolModal t={t} anchor={managePool} servers={servers} onClose={() => setManagePool(null)} onChanged={loadServers} onOk={(m) => addToast(m, 'success')} onError={(m) => addToast(m, 'error')} />}
    </div>
  );
}

// ---- Modals ----------------------------------------------------------------

/**
 * Modal shell for every dialog on this page. Closing is DELIBERATE ONLY — the X in ModalHead, the
 * Cancel button, or Escape.
 *
 * The backdrop used to carry onClick={onClose}. These dialogs are long data-entry forms (Tambah
 * server has 11 fields), and a stray click just outside the card wiped everything typed with no
 * warning and no undo. Losing a filled form to a mis-click is never what the user meant, so the
 * backdrop is now inert. `onClose` is still passed through — the header X uses it.
 *
 * Escape is kept: unlike a stray click it is an unambiguous "I want out", and it keeps the dialog
 * dismissible by keyboard for anyone not using a mouse.
 */
function Overlay({ children, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.4)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '48px 16px', zIndex: 1000, overflowY: 'auto' }}>
      <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 520, padding: 22, boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>{children}</div>
    </div>
  );
}
const inputStyle = { width: '100%', padding: '9px 11px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13.5, outline: 'none', boxSizing: 'border-box' };
const label = { display: 'block', fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 5 };
function Field({ lbl, children }) { return <div style={{ marginBottom: 13 }}><label style={label}>{lbl}</label>{children}</div>; }
function ModalHead({ title, onClose }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
      <h2 style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', margin: 0 }}>{title}</h2>
      <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={20} /></button>
    </div>
  );
}
const saveBtn = { ...btnBase, borderColor: '#0d9488', background: '#0d9488', color: '#fff', padding: '9px 16px', fontSize: 14 };
const cancelBtn = { ...btnBase, borderColor: '#e2e8f0', background: '#fff', color: '#64748b', padding: '9px 16px', fontSize: 14 };

function ServerFormModal({ t, form, setForm, busy, onSave }) {
  const d = form.data;
  const set = (k, v) => setForm({ ...form, data: { ...d, [k]: v } });
  const fields = [['label', true], ['location'], ['cpu'], ['ramGb'], ['disks'], ['bandwidth'], ['hostname'], ['ip'], ['gateway'], ['netmask'], ['macAddress']];
  return (
    <Overlay onClose={() => setForm(null)}>
      <ModalHead title={form.mode === 'edit' ? t('editServer') : t('addServer')} onClose={() => setForm(null)} />
      <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 14px' }}>
        {fields.map(([k, req]) => (
          <div key={k} style={{ gridColumn: k === 'label' || k === 'disks' || k === 'bandwidth' ? '1 / -1' : 'auto' }}>
            <Field lbl={t(`f_${k}`) + (req ? ' *' : '')}>
              <input style={inputStyle} value={d[k] ?? ''} onChange={(e) => set(k, e.target.value)} placeholder={t(`ph_${k}`)} />
            </Field>
          </div>
        ))}
      </div>
      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, margin: '12px 0 2px', cursor: 'pointer', fontSize: 13 }}>
        <input type="checkbox" checked={!!d.holdForWipe} onChange={(e) => set('holdForWipe', e.target.checked)} style={{ marginTop: 2, flexShrink: 0 }} />
        <span>
          <span style={{ fontWeight: 700, color: '#334155' }}>{t('holdForWipe')}</span>
          <span style={{ display: 'block', color: '#64748b', fontSize: 12, marginTop: 2, lineHeight: 1.45 }}>{t('holdForWipeHint')}</span>
        </span>
      </label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9, marginTop: 6 }}>
        <button type="button" style={cancelBtn} onClick={() => setForm(null)}>{t('cancel')}</button>
        <button type="button" style={{ ...saveBtn, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={onSave}>{busy ? <Loader2 size={14} className="spin" /> : null} {t('save')}</button>
      </div>
    </Overlay>
  );
}

function PublishModal({ t, server, onClose, onDone, onError }) {
  // server.listing present → EDIT an existing bare-metal listing (PATCH);
  // otherwise this is the first publish (POST). Same fields either way.
  const existing = server.listing || null;
  const isEdit = !!existing;
  const feats = existing?.features || {};
  const [f, setF] = useState({
    name: existing?.name || server.label,
    priceMonthly: existing?.priceMonthly != null ? String(existing.priceMonthly) : '',
    hourlyBillingEnabled: !!existing?.hourlyBillingEnabled,
    priceHourly: existing?.priceHourly != null ? String(existing.priceHourly) : '',
    hourlyMinHours: existing?.hourlyMinHours != null ? String(existing.hourlyMinHours) : '',
    description: existing?.description || '',
    restart: feats.restart !== false, stop: feats.stop !== false, reinstall: feats.reinstall !== false, console: !!feats.console,
    // Hardware add-ons (extra RAM / storage the seller physically installs). Blank price = not sold.
    addonsEnabled: existing?.addonPriceRamGb != null || existing?.addonPriceDiskGb != null,
    addonPriceRamGb: existing?.addonPriceRamGb != null ? String(existing.addonPriceRamGb) : '',
    addonMaxRamGb: existing?.addonMaxRamGb != null ? String(existing.addonMaxRamGb) : '',
    addonStepRamGb: existing?.addonStepRamGb != null ? String(existing.addonStepRamGb) : '',
    addonPriceDiskGb: existing?.addonPriceDiskGb != null ? String(existing.addonPriceDiskGb) : '',
    addonMaxDiskGb: existing?.addonMaxDiskGb != null ? String(existing.addonMaxDiskGb) : '',
    addonStepDiskGb: existing?.addonStepDiskGb != null ? String(existing.addonStepDiskGb) : '',
    addonLeadTimeHours: existing?.addonLeadTimeHours != null ? String(existing.addonLeadTimeHours) : '',
  });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  async function submit() {
    if (!(Number(f.priceMonthly) > 0)) { onError(t('priceRequired')); return; }
    setBusy(true);
    const payload = {
      name: f.name,
      // In edit mode send the description verbatim so an emptied field CLEARS it
      // (backend: pkg.description||null); on create, omit when blank.
      description: isEdit ? f.description : (f.description || undefined),
      priceMonthly: Number(f.priceMonthly),
      hourlyBillingEnabled: f.hourlyBillingEnabled, priceHourly: f.hourlyBillingEnabled ? Number(f.priceHourly) : undefined,
      // Minimum rental length (hours). Empty/0 = no minimum. Only sent with hourly.
      hourlyMinHours: f.hourlyBillingEnabled ? (Math.max(0, Math.floor(Number(f.hourlyMinHours) || 0))) : undefined,
      features: { console: f.console, restart: f.restart, stop: f.stop, reinstall: f.reinstall },
      // Hardware add-ons. Unchecked → send blanks so the backend clears the prices (feature off).
      ...(f.addonsEnabled ? {
        addonPriceRamGb: f.addonPriceRamGb, addonMaxRamGb: f.addonMaxRamGb, addonStepRamGb: f.addonStepRamGb,
        addonPriceDiskGb: f.addonPriceDiskGb, addonMaxDiskGb: f.addonMaxDiskGb, addonStepDiskGb: f.addonStepDiskGb,
        addonLeadTimeHours: f.addonLeadTimeHours,
      } : {
        addonPriceRamGb: '', addonMaxRamGb: '', addonStepRamGb: '',
        addonPriceDiskGb: '', addonMaxDiskGb: '', addonStepDiskGb: '', addonLeadTimeHours: '',
      }),
    };
    try {
      if (isEdit) await api.patch(`/api/seller/baremetal/servers/${server.id}/listing`, payload);
      else await api.post(`/api/seller/baremetal/servers/${server.id}/publish`, payload);
      onDone(isEdit);
    } catch (e) { onError(e.message || t('genericError')); } finally { setBusy(false); }
  }
  return (
    <Overlay onClose={onClose}>
      <ModalHead title={isEdit ? t('editListingTitle', { label: server.label }) : t('publishTitle', { label: server.label })} onClose={onClose} />
      <Field lbl={t('listingName')}><input style={inputStyle} value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
      <Field lbl={t('descriptionLabel')}><textarea style={{ ...inputStyle, minHeight: 62, resize: 'vertical', fontFamily: 'inherit' }} rows={2} maxLength={500} value={f.description} onChange={(e) => set('description', e.target.value)} placeholder={t('descriptionPh')} /></Field>
      <Field lbl={t('priceMonthly') + ' *'}><input style={inputStyle} type="number" value={f.priceMonthly} onChange={(e) => set('priceMonthly', e.target.value)} placeholder="e.g. 1500000" /></Field>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#475569', marginBottom: 12, cursor: 'pointer' }}>
        <input type="checkbox" checked={f.hourlyBillingEnabled} onChange={(e) => set('hourlyBillingEnabled', e.target.checked)} /> {t('enableHourly')}
      </label>
      {f.hourlyBillingEnabled && (
        <>
          <Field lbl={t('priceHourly')}><input style={inputStyle} type="number" value={f.priceHourly} onChange={(e) => set('priceHourly', e.target.value)} placeholder="e.g. 2500" /></Field>
          <Field lbl={t('minHours')}>
            <input style={inputStyle} type="number" min="0" step="1" value={f.hourlyMinHours} onChange={(e) => set('hourlyMinHours', e.target.value)} placeholder={t('minHoursPh')} />
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 5, lineHeight: 1.4 }}>
              {Math.floor(Number(f.hourlyMinHours)) > 0
                ? t('minHoursHintActive', { hours: Math.floor(Number(f.hourlyMinHours)) })
                  + (Number(f.priceHourly) > 0 ? ' ' + t('minHoursHintBalance', { amount: (Math.floor(Number(f.hourlyMinHours)) * Number(f.priceHourly)).toLocaleString('id-ID') }) : '')
                : t('minHoursHintNone')}
            </div>
          </Field>
        </>
      )}
      {/* Hardware add-ons: extra RAM / storage the SELLER physically installs. A blank price
          hides that row from the buyer; a price REQUIRES a max (physical headroom) so a buyer
          can never order capacity that cannot be fitted. See docs/concepts/baremetal-addons.md. */}
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#475569', margin: '2px 0 10px', cursor: 'pointer' }}>
        <input type="checkbox" checked={f.addonsEnabled} onChange={(e) => set('addonsEnabled', e.target.checked)} /> {t('addonsEnable')}
      </label>
      {f.addonsEnabled && (
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 9, padding: '12px 13px 4px', marginBottom: 14, background: '#f8fafc' }}>
          <div style={{ fontSize: 11.5, color: '#64748b', marginBottom: 11, lineHeight: 1.45 }}>{t('addonsHint')}</div>
          {[
            { k: 'Ram', unit: 'GB RAM', ph: '25000', phMax: '64', phStep: '16' },
            { k: 'Disk', unit: 'GB storage', ph: '1500', phMax: '2048', phStep: '512' },
          ].map(({ k, unit, ph, phMax, phStep }) => (
            <div key={k} style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>{t(`addon${k}Title`)}</div>
              <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                <div>
                  <label style={{ ...label, fontSize: 11 }}>{t('addonPricePerGb')}</label>
                  <input style={inputStyle} type="number" min="0" value={f[`addonPrice${k}Gb`]} onChange={(e) => set(`addonPrice${k}Gb`, e.target.value)} placeholder={ph} />
                </div>
                <div>
                  <label style={{ ...label, fontSize: 11 }}>{t('addonMax')}</label>
                  <input style={inputStyle} type="number" min="0" value={f[`addonMax${k}Gb`]} onChange={(e) => set(`addonMax${k}Gb`, e.target.value)} placeholder={phMax} />
                </div>
                <div>
                  <label style={{ ...label, fontSize: 11 }}>{t('addonStep')}</label>
                  <input style={inputStyle} type="number" min="0" value={f[`addonStep${k}Gb`]} onChange={(e) => set(`addonStep${k}Gb`, e.target.value)} placeholder={phStep} />
                </div>
              </div>
              {Number(f[`addonPrice${k}Gb`]) > 0 && !(Number(f[`addonMax${k}Gb`]) > 0) && (
                <div style={{ fontSize: 11, color: '#c2410c', marginTop: 5 }}>{t('addonNeedsMax', { unit })}</div>
              )}
            </div>
          ))}
          <Field lbl={t('addonLeadTime')}>
            <input style={inputStyle} type="number" min="1" value={f.addonLeadTimeHours} onChange={(e) => set('addonLeadTimeHours', e.target.value)} placeholder="72" />
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 5, lineHeight: 1.4 }}>{t('addonLeadTimeHint')}</div>
          </Field>
        </div>
      )}
      <div style={{ margin: '4px 0 14px' }}>
        <div style={label}>{t('buttonsShown')}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          {[['restart', t('btnRestart')], ['stop', t('btnStop')], ['reinstall', t('btnReinstall')], ['console', t('btnConsole')]].map(([k, lbl]) => (
            <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#475569', cursor: 'pointer' }}>
              <input type="checkbox" checked={f[k]} onChange={(e) => set(k, e.target.checked)} /> {lbl}
            </label>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9 }}>
        <button type="button" style={cancelBtn} onClick={onClose}>{t('cancel')}</button>
        <button type="button" style={{ ...saveBtn, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={submit}>{busy ? <Loader2 size={14} className="spin" /> : <Tag size={14} />} {isEdit ? t('saveListing') : t('publish')}</button>
      </div>
    </Overlay>
  );
}

function DeliverModal({ t, server, onClose, onDone, onError }) {
  const [f, setF] = useState({ ip: server.ip || '', hostname: server.hostname || '', gateway: server.gateway || '', netmask: server.netmask || '', os: server.os || '', osType: server.osType || 'linux', password: '' });
  const [busy, setBusy] = useState(false);
  const dirty = useRef(false);
  const set = (k, v) => { dirty.current = true; setF((s) => ({ ...s, [k]: v })); };
  // The card's copy can predate a reinstall that just rewrote os/osType: re-read the box so a stale
  // "Ubuntu" is never sent back over the freshly installed OS (the seller's own edits win).
  useEffect(() => {
    let live = true;
    api.get('/api/seller/baremetal/servers')
      .then((d) => {
        const x = (d.servers || []).find((r) => r.id === server.id);
        if (!live || !x || dirty.current) return;
        setF((cur) => ({ ...cur, ip: x.ip || '', hostname: x.hostname || '', gateway: x.gateway || '', netmask: x.netmask || '', os: x.os || '', osType: x.osType || 'linux' }));
      })
      .catch(() => {});
    return () => { live = false; };
  }, [server.id]);
  async function submit() {
    setBusy(true);
    try { await api.post(`/api/seller/baremetal/orders/${server.assignedOrderId}/deliver`, f); onDone(); }
    catch (e) { onError(e.message || t('genericError')); } finally { setBusy(false); }
  }
  const fields = [['ip'], ['hostname'], ['gateway'], ['netmask'], ['os']];
  return (
    <Overlay onClose={onClose}>
      <ModalHead title={t('deliverTitle', { label: server.label })} onClose={onClose} />
      <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 14px' }}>{t('deliverHint')}</p>
      <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 14px' }}>
        {fields.map(([k]) => <Field key={k} lbl={t(`f_${k}`)}><input style={inputStyle} value={f[k]} onChange={(e) => set(k, e.target.value)} /></Field>)}
        <Field lbl={t('osType')}>
          <select style={inputStyle} value={f.osType} onChange={(e) => set('osType', e.target.value)}>
            <option value="linux">Linux</option><option value="windows">Windows</option>
          </select>
        </Field>
      </div>
      <Field lbl={t('rootPassword')}><input style={inputStyle} value={f.password} onChange={(e) => set('password', e.target.value)} placeholder={t('rootPasswordPh')} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9 }}>
        <button type="button" style={cancelBtn} onClick={onClose}>{t('cancel')}</button>
        <button type="button" style={{ ...saveBtn, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={submit}>{busy ? <Loader2 size={14} className="spin" /> : <KeyRound size={14} />} {t('deliverBtn')}</button>
      </div>
    </Overlay>
  );
}

// "Send to buyer" (grant): billing set upfront (monthly/hourly + locked price) + an initial period
// that is free or billed. At the end it rolls into normal billing (NOT release). See grantService.js.
function GrantModal({ t, server, onClose, onDone, onError }) {
  const [f, setF] = useState({
    buyerEmail: '', billingMode: 'MONTHLY', priceIdr: '', initialFree: true, initialDurationDays: 30, grantReason: 'TRIAL',
    os: server.os || '', osType: server.osType || 'linux', ip: server.ip || '', hostname: server.hostname || '', gateway: server.gateway || '', netmask: server.netmask || '', password: '',
  });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const price = Number(f.priceIdr) || 0;
  const dur = Number(f.initialDurationDays) || 0;
  const valid = f.buyerEmail.trim() && price > 0 && (!f.initialFree || dur > 0);
  async function submit() {
    if (!valid) return;
    setBusy(true);
    try {
      await api.post(`/api/seller/baremetal/servers/${server.id}/grant`, {
        buyerEmail: f.buyerEmail.trim(), billingMode: f.billingMode, priceIdr: price,
        initialFree: f.initialFree, initialDurationDays: dur, grantReason: f.grantReason,
        os: f.os, osType: f.osType, ip: f.ip, hostname: f.hostname, gateway: f.gateway, netmask: f.netmask, password: f.password,
      });
      onDone(t('grantOk'));
    } catch (e) { onError(e.message || t('genericError')); } finally { setBusy(false); }
  }
  const pill = (active) => ({ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, padding: '9px 11px', borderRadius: 9, cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#0f172a', border: `1.5px solid ${active ? '#0d9488' : '#e2e8f0'}`, background: active ? '#f0fdfa' : '#fff' });
  return (
    <Overlay onClose={onClose}>
      <ModalHead title={t('grantTitle', { label: server.label })} onClose={onClose} />
      <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 14px', lineHeight: 1.5 }}>{t('grantHint')}</p>

      <Field lbl={t('grantBuyerEmail')}>
        <input style={inputStyle} type="email" value={f.buyerEmail} onChange={(e) => set('buyerEmail', e.target.value)} placeholder="buyer@email.com" />
      </Field>

      <div style={{ ...label }}>{t('grantBilling')}</div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <label style={pill(f.billingMode === 'MONTHLY')}><input type="radio" name="g-mode" checked={f.billingMode === 'MONTHLY'} onChange={() => set('billingMode', 'MONTHLY')} />{t('grantMonthly')}</label>
        <label style={pill(f.billingMode === 'HOURLY')}><input type="radio" name="g-mode" checked={f.billingMode === 'HOURLY'} onChange={() => set('billingMode', 'HOURLY')} />{t('grantHourly')}</label>
      </div>
      <Field lbl={f.billingMode === 'HOURLY' ? t('grantPriceHourly') : t('grantPriceMonthly')}>
        <input style={inputStyle} type="number" min="0" value={f.priceIdr} onChange={(e) => set('priceIdr', e.target.value)} placeholder="0" />
      </Field>

      <div style={{ ...label }}>{t('grantInitial')}</div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <label style={pill(f.initialFree)}><input type="radio" name="g-free" checked={f.initialFree} onChange={() => set('initialFree', true)} />{t('grantFree')}</label>
        <label style={pill(!f.initialFree)}><input type="radio" name="g-free" checked={!f.initialFree} onChange={() => set('initialFree', false)} />{t('grantBilled')}</label>
      </div>
      {f.initialFree && (
        <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 14px' }}>
          <Field lbl={t('grantDuration')}><input style={inputStyle} type="number" min="1" value={f.initialDurationDays} onChange={(e) => set('initialDurationDays', e.target.value)} /></Field>
          <Field lbl={t('grantReasonLbl')}>
            <select style={inputStyle} value={f.grantReason} onChange={(e) => set('grantReason', e.target.value)}>
              <option value="TRIAL">Trial</option><option value="PROMO">Promo</option><option value="COMPENSATION">Compensation</option><option value="INTERNAL">Internal</option>
            </select>
          </Field>
        </div>
      )}

      <div style={{ ...label, marginTop: 4 }}>{t('grantAccess')}</div>
      <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 14px' }}>
        {['ip', 'hostname', 'gateway', 'netmask', 'os'].map((k) => <Field key={k} lbl={t(`f_${k}`)}><input style={inputStyle} value={f[k]} onChange={(e) => set(k, e.target.value)} /></Field>)}
        <Field lbl={t('osType')}>
          <select style={inputStyle} value={f.osType} onChange={(e) => set('osType', e.target.value)}><option value="linux">Linux</option><option value="windows">Windows</option></select>
        </Field>
      </div>
      <Field lbl={t('rootPassword')}><input style={inputStyle} value={f.password} onChange={(e) => set('password', e.target.value)} placeholder={t('rootPasswordPh')} /></Field>

      <div style={{ fontSize: 11.5, color: '#94a3b8', lineHeight: 1.45, margin: '0 0 14px' }}>{t('grantNote')}</div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9 }}>
        <button type="button" style={cancelBtn} onClick={onClose}>{t('cancel')}</button>
        <button type="button" style={{ ...saveBtn, opacity: (busy || !valid) ? 0.55 : 1 }} disabled={busy || !valid} onClick={submit}>{busy ? <Loader2 size={14} className="spin" /> : <Send size={14} />} {t('grantSubmit')}</button>
      </div>
    </Overlay>
  );
}

function BmcModal({ t, server, onClose, onChanged, onOk, onWarn, onError }) {
  const DEFAULT_PORT = { NANOKVM: 80, VPRO_AMT: 16992, REDFISH: 443 };
  const initProto = ['NANOKVM', 'VPRO_AMT'].includes(server.bmcProtocol) ? server.bmcProtocol : 'REDFISH';
  const [f, setF] = useState({ bmcProtocol: initProto, bmcHost: server.bmcHost || '', bmcPort: server.bmcPort || DEFAULT_PORT[initProto], user: '', password: '' });
  const isNano = f.bmcProtocol === 'NANOKVM';
  const isAmt = f.bmcProtocol === 'VPRO_AMT';
  const setProto = (proto) => setF((s) => ({ ...s, bmcProtocol: proto, bmcPort: DEFAULT_PORT[proto] }));
  const [caps, setCaps] = useState(server.fullAutoEligible ? { fullAutoEligible: true, bmcReachable: server.bmcReachable, capPower: server.capPower, capVirtualMedia: server.capVirtualMedia } : null);
  const [mode, setMode] = useState(server.mgmtMode);
  const [busy, setBusy] = useState(null);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const eligible = caps?.fullAutoEligible ?? server.fullAutoEligible;
  // EXPLICIT credential replacement, instead of guessing.
  //
  // The old design left the user/password inputs always visible with an empty
  // value meaning "keep the stored ones". Two things went wrong with that:
  //   1. Chrome autofilled them (a Google address landed in BMC user), and because
  //      autofill doesn't fire React's onChange the state stayed empty — so the
  //      PATCH omitted the password and serverService.js:300 (which writes creds
  //      only as a user+password PAIR) silently kept the OLD one. The seller saw a
  //      filled password field, saved, and the stored hash never changed.
  //   2. Reading the DOM instead would be worse: it would happily persist the
  //      autofilled Google password as the device credential.
  // So the ambiguity is removed: while credentials are stored, the fields are
  // hidden behind an explicit "replace" action. Fields shown = credentials WILL be
  // sent. Fields hidden = stored ones kept. No third state to misread.
  const [replaceCreds, setReplaceCreds] = useState(!server.hasBmcCredentials);
  const credsWillBeSent = replaceCreds && !!f.user.trim() && !!f.password;

  async function saveBmc() {
    if (!f.bmcHost) { onError(t('bmcHostRequired')); return; }
    const u = replaceCreds ? f.user.trim() : '';
    const pw = replaceCreds ? f.password : '';
    // Credentials are written only as a PAIR (backend requirement). Saying so
    // explicitly beats the old silent behaviour, where filling just one field
    // looked like it saved but changed nothing.
    if (replaceCreds && ((u && !pw) || (!u && pw))) { onError(t('bmcCredPairRequired')); return; }
    if (replaceCreds && !u && !pw) { onError(t('bmcCredPairRequired')); return; }
    setBusy('save');
    try {
      await api.patch(`/api/seller/baremetal/servers/${server.id}/bmc`, {
        bmcProtocol: f.bmcProtocol, bmcHost: f.bmcHost,
        bmcPort: Number(f.bmcPort) || DEFAULT_PORT[f.bmcProtocol],
        user: u || undefined, password: pw || undefined,
      });
      onOk(u && pw ? t('bmcSavedWithCreds') : t('bmcSaved'));
      setCaps(null); await onChanged();
    }
    catch (e) { onError(e.message || t('genericError')); } finally { setBusy(null); }
  }
  async function verify() {
    setBusy('verify');
    try {
      const { capabilities } = await api.post(`/api/seller/baremetal/servers/${server.id}/verify`);
      setCaps(capabilities);
      // THREE distinct outcomes — they must not share one success toast.
      // Previously every result used onOk(), so a failed probe showed a GREEN ✓
      // toast reading "Reached, but power control not available" even when the BMC
      // was never reached at all (e.g. wrong protocol → Redfish 404). That told the
      // seller the opposite of the truth. Surface bmcError here too, because it now
      // carries the actionable wrong-protocol hint from capabilities.sniffOtherProtocol.
      if (capabilities.fullAutoEligible) onOk(t('verifyOk'));
      else if (capabilities.bmcReachable) onWarn(capabilities.bmcError || t('verifyNoAuto'));
      else onError(capabilities.bmcError || t('verifyUnreachable'));
      await onChanged();
    }
    catch (e) { onError(e.message || t('genericError')); setCaps({ bmcReachable: false, bmcError: e.message }); } finally { setBusy(null); }
  }
  async function switchMode(m) {
    setBusy('mode');
    try { await api.post(`/api/seller/baremetal/servers/${server.id}/mode`, { mode: m }); setMode(m); onOk(t('modeChanged')); await onChanged(); }
    catch (e) { onError(e.message || t('genericError')); } finally { setBusy(null); }
  }
  const capRow = (labelKey, on) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, color: on ? '#047857' : '#94a3b8' }}>
      {on ? <CheckCircle2 size={14} /> : <X size={14} />} {t(labelKey)}
    </div>
  );

  return (
    <Overlay onClose={onClose}>
      <ModalHead title={t(isNano ? 'nkTitle' : 'bmcTitle', { label: server.label })} onClose={onClose} />
      <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 12px' }}>{isNano ? t('nkHint') : t('bmcHint')}</p>
      <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
        {[
          ['REDFISH', t('bmcProtoRedfish'), t('bmcProtoRedfishDesc')],
          ['NANOKVM', t('bmcProtoNanokvm'), t('bmcProtoNanokvmDesc')],
          ['VPRO_AMT', t('bmcProtoAmt'), t('bmcProtoAmtDesc')],
        ].map(([proto, name, desc]) => {
          const on = f.bmcProtocol === proto;
          return (
            <button key={proto} type="button" onClick={() => setProto(proto)}
              style={{ textAlign: 'left', padding: '9px 11px', borderRadius: 9, cursor: 'pointer', background: on ? '#f0fdfa' : '#fff', border: `1.5px solid ${on ? '#0d9488' : '#e2e8f0'}` }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: on ? '#0f766e' : '#334155' }}>{name}{on ? ' ✓' : ''}</div>
              <div style={{ fontSize: 10.5, color: '#94a3b8', marginTop: 2, lineHeight: 1.35 }}>{desc}</div>
            </button>
          );
        })}
      </div>
      <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0 14px' }}>
        <Field lbl={isNano ? t('nkHost') : t('bmcHost')}><input style={inputStyle} value={f.bmcHost} onChange={(e) => set('bmcHost', e.target.value)} placeholder={isNano ? 'e.g. 203.0.113.5 (NanoKVM)' : isAmt ? 'e.g. 203.0.113.5 (vPro/AMT)' : 'e.g. 10.0.0.5 (iDRAC/iLO)'} /></Field>
        <Field lbl={t('bmcPort')}><input style={inputStyle} type="number" value={f.bmcPort} onChange={(e) => set('bmcPort', e.target.value)} placeholder={isNano ? '80 / 443 / port forward' : '443'} /></Field>
        {/* autoComplete off + a non-credential-looking name: browsers otherwise
            autofill these with the SELLER'S OWN saved login (observed live: a
            Google address landed in BMC user), which is then saved as the device
            credential and fails with a confusing auth error. */}
        {replaceCreds && <Field lbl={isNano ? t('nkUser') : t('bmcUser')}><input style={inputStyle} name="bmc-device-user" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} value={f.user} onChange={(e) => set('user', e.target.value)} placeholder={isNano ? 'admin' : isAmt ? 'admin (AMT)' : 'root / ADMIN'} /></Field>}
        {replaceCreds && <Field lbl={isNano ? t('nkPass') : t('bmcPass')}><input style={inputStyle} name="bmc-device-secret" autoComplete="new-password" type="password" value={f.password} onChange={(e) => set('password', e.target.value)} placeholder="" /></Field>}
      </div>
      {/* Credential state — unambiguous. Either the stored creds are in use, or the
          fields are open and WILL be sent. This is what stops the "field looks
          filled but nothing was saved" trap. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12, fontSize: 12 }}>
        {server.hasBmcCredentials && !replaceCreds && (
          <>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#15803d', fontWeight: 600 }}>
              <CheckCircle2 size={14} /> {t('bmcCredStored')}
            </span>
            <button type="button" style={{ ...neutralBtn, padding: '4px 9px', fontSize: 11.5 }} onClick={() => { setReplaceCreds(true); set('user', ''); set('password', ''); }}>
              {t('bmcCredReplace')}
            </button>
          </>
        )}
        {replaceCreds && (
          <>
            <span style={{ color: credsWillBeSent ? '#15803d' : '#b45309', fontWeight: 600 }}>
              {credsWillBeSent ? t('bmcCredWillSave') : t('bmcCredFillBoth')}
            </span>
            {server.hasBmcCredentials && (
              <button type="button" style={{ ...neutralBtn, padding: '4px 9px', fontSize: 11.5 }} onClick={() => { setReplaceCreds(false); set('user', ''); set('password', ''); }}>
                {t('bmcCredCancelReplace')}
              </button>
            )}
          </>
        )}
      </div>
      {isNano && (
        <div style={{ background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 8, padding: '8px 10px', marginBottom: 12, fontSize: 11.5, color: '#0f766e', lineHeight: 1.5 }}>
          Port boleh apa saja (termasuk hasil port-forward) — HTTP/HTTPS dideteksi otomatis.
          User default NanoKVM biasanya <code>admin</code>; jangan pakai email/password akun NodeKPT kamu.
        </div>
      )}
      <div style={{ display: 'flex', gap: 9, marginBottom: 14 }}>
        <button type="button" style={{ ...cancelBtn, opacity: busy === 'save' ? 0.6 : 1 }} disabled={busy === 'save'} onClick={saveBmc}>{busy === 'save' ? <Loader2 size={14} className="spin" /> : null} {t('bmcSave')}</button>
        <button type="button" style={{ ...saveBtn, opacity: busy === 'verify' ? 0.6 : 1 }} disabled={busy === 'verify'} onClick={verify}>{busy === 'verify' ? <Loader2 size={14} className="spin" /> : <Zap size={14} />} {t('verifyBtn')}</button>
      </div>

      {caps && (
        <div style={{ padding: '12px 14px', background: eligible ? '#ecfdf5' : '#fef2f2', border: `1px solid ${eligible ? '#a7f3d0' : '#fecaca'}`, borderRadius: 10, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13.5, color: eligible ? '#047857' : '#dc2626', marginBottom: 8 }}>
            {eligible ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />} {t(eligible ? 'capEligible' : 'capNotEligible')}
          </div>
          {caps.bmcError ? <div style={{ fontSize: 12, color: '#dc2626' }}>{caps.bmcError}</div> : (
            <div style={{ display: 'grid', gap: 5 }}>
              {capRow('capReachable', caps.bmcReachable)}
              {capRow('capPowerLbl', caps.capPower)}
              {capRow('capVmedia', caps.capVirtualMedia)}
            </div>
          )}
        </div>
      )}

      <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 14 }}>
        <div style={{ ...label, marginBottom: 8 }}>{t('mgmtMode')}</div>
        <div style={{ display: 'flex', gap: 9 }}>
          {['SEMI_MANUAL', 'FULL_AUTO'].map((m) => {
            const active = mode === m;
            const disabled = (m === 'FULL_AUTO' && !eligible) || busy === 'mode';
            return (
              <button key={m} type="button" disabled={disabled || active} onClick={() => switchMode(m)}
                style={{ flex: 1, padding: '10px 12px', borderRadius: 9, border: `1px solid ${active ? '#0d9488' : '#e2e8f0'}`, background: active ? '#f0fdfa' : '#fff', color: active ? '#0d9488' : (disabled ? '#cbd5e1' : '#475569'), fontSize: 13, fontWeight: 700, cursor: disabled || active ? 'default' : 'pointer', textAlign: 'left' }}>
                <div>{t(m === 'FULL_AUTO' ? 'modeFullAuto' : 'modeSemiManual')}{active ? ' ✓' : ''}</div>
                <div style={{ fontSize: 11, fontWeight: 500, color: '#94a3b8', marginTop: 2 }}>{t(m === 'FULL_AUTO' ? 'modeFullAutoDesc' : 'modeSemiManualDesc')}</div>
              </button>
            );
          })}
        </div>
        {!eligible && <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 8 }}>{t('fullAutoLocked')}</div>}
      </div>
    </Overlay>
  );
}

/**
 * Assisted reinstall for a NanoKVM box: list ISOs already on the device SD, mount
 * one as virtual media, then finish the install through the KVM console + the card's
 * power buttons. Not fully hands-off — the operator drives the installer wizard.
 */
/**
 * Correct a mistyped price on a LIVE rental. Lower-only by design: a reduction needs no buyer
 * consent, a raise does — the backend refuses raises (services/baremetal/repriceService.js).
 */
function RepriceModal({ t, order, onClose, onDone, onError }) {
  const [info, setInfo] = useState(null);
  const [val, setVal] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const orderId = order.orderId;

  useEffect(() => {
    api.get(`/api/seller/baremetal/orders/${orderId}/price`)
      .then((d) => { setInfo(d); setVal(d.listingPrice && d.listingPrice < d.currentPrice ? String(d.listingPrice) : ''); })
      .catch((e) => onError(e.message || 'Error'));
  }, [orderId, onError]);

  const rp = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;
  const next = Math.round(Number(val) || 0);
  const hourly = info?.billingMode === 'HOURLY';
  const tooHigh = info && next > info.currentPrice;
  const valid = info && next > 0 && next < info.currentPrice;

  async function submit() {
    setBusy(true);
    try {
      const r = await api.patch(`/api/seller/baremetal/orders/${orderId}/price`, { newPrice: next, reason });
      onDone(t('repriceDone', { from: Number(r.from).toLocaleString('id-ID'), to: Number(r.to).toLocaleString('id-ID') }));
    } catch (e) { onError(e.message || 'Error'); setBusy(false); }
  }

  return (
    <Overlay onClose={onClose}>
      <ModalHead title={t('repriceTitle', { order: order.orderNumber || '' })} onClose={onClose} />
      {!info ? <div style={{ padding: '20px 0', textAlign: 'center' }}><Loader2 size={18} className="spin" /></div> : (
        <>
          <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 13px', lineHeight: 1.5 }}>{t('repriceHint')}</p>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 9, padding: '10px 12px', marginBottom: 13, fontSize: 12.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ color: '#64748b' }}>{t('repriceCurrent')}</span>
              <strong style={{ color: '#0f172a' }}>{rp(info.currentPrice)}/{hourly ? t('perHourShort') : t('perMonthShort')}</strong>
            </div>
            {info.listingPrice != null && (
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 3 }}>
                <span style={{ color: '#64748b' }}>{t('repriceListing')}</span>
                <span style={{ color: '#0f172a' }}>{rp(info.listingPrice)}</span>
              </div>
            )}
          </div>
          <Field lbl={t('repriceNew')}>
            <input style={inputStyle} type="number" min="1" value={val} onChange={(e) => setVal(e.target.value)} placeholder={String(info.listingPrice || '')} />
            {tooHigh && <div style={{ fontSize: 11.5, color: '#c2410c', marginTop: 5, lineHeight: 1.45 }}>{t('repriceOnlyLower')}</div>}
            {valid && hourly && (
              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 5, lineHeight: 1.45 }}>
                {t('repriceCapNote', { cap: (next * 624).toLocaleString('id-ID') })}
              </div>
            )}
          </Field>
          <Field lbl={t('repriceReason')}>
            <input style={inputStyle} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('repriceReasonPh')} />
          </Field>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9 }}>
            <button type="button" style={cancelBtn} onClick={onClose}>{t('cancel')}</button>
            <button type="button" disabled={!valid || busy} style={{ ...saveBtn, opacity: (!valid || busy) ? 0.55 : 1 }} onClick={submit}>
              {busy ? <Loader2 size={14} className="spin" /> : <Tag size={14} />} {t('repriceApply')}
            </button>
          </div>
        </>
      )}
    </Overlay>
  );
}

// Create a rental POOL from ≥1 owned, AVAILABLE, unlisted, not-yet-pooled boxes.
function CreatePoolModal({ t, servers, onClose, onDone, onError }) {
  const candidates = servers.filter((s) => s.status === 'AVAILABLE' && !s.listing && !s.poolPackageId);
  const [sel, setSel] = useState([]);
  const [f, setF] = useState({ name: '', priceMonthly: '', hourlyBillingEnabled: false, priceHourly: '' });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const toggle = (id) => setSel((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  async function submit() {
    if (sel.length < 1) { onError(t('poolPickAtLeastOne')); return; }
    if (!(Number(f.priceMonthly) > 0)) { onError(t('priceRequired')); return; }
    setBusy(true);
    try {
      await api.post('/api/seller/baremetal/pools', {
        boxIds: sel,
        name: f.name || undefined,
        priceMonthly: Number(f.priceMonthly),
        hourlyBillingEnabled: !!f.hourlyBillingEnabled,
        priceHourly: f.hourlyBillingEnabled ? Number(f.priceHourly) : undefined,
      });
      onDone();
    } catch (e) { onError(e.message || t('genericError')); setBusy(false); }
  }
  return (
    <Overlay onClose={onClose}>
      <ModalHead title={t('createPoolTitle')} onClose={onClose} />
      <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 12px', lineHeight: 1.5 }}>{t('createPoolHint')}</p>
      <Field lbl={t('listingName')}><input style={inputStyle} value={f.name} onChange={(e) => set('name', e.target.value)} placeholder={t('poolNamePlaceholder')} /></Field>
      <Field lbl={t('poolMembersPick')}>
        {candidates.length === 0 ? (
          <div style={{ fontSize: 12.5, color: '#94a3b8', padding: '8px 2px' }}>{t('poolNoCandidates')}</div>
        ) : (
          <div style={{ maxHeight: 190, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
            {candidates.map((s) => (
              <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 11px', borderBottom: '1px solid #f1f5f9', cursor: 'pointer', fontSize: 13 }}>
                <input type="checkbox" checked={sel.includes(s.id)} onChange={() => toggle(s.id)} />
                <span style={{ fontWeight: 600, color: '#0f172a' }}>{s.label}</span>
                <span style={{ color: '#94a3b8', fontSize: 12, marginLeft: 'auto' }}>{s.cpu || '-'} · {s.ramGb ? `${s.ramGb} GB` : '-'}</span>
              </label>
            ))}
          </div>
        )}
      </Field>
      <Field lbl={t('priceMonthly') + ' *'}><input style={inputStyle} type="number" value={f.priceMonthly} onChange={(e) => set('priceMonthly', e.target.value)} placeholder="e.g. 1500000" /></Field>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#475569', margin: '2px 0 12px', cursor: 'pointer' }}>
        <input type="checkbox" checked={f.hourlyBillingEnabled} onChange={(e) => set('hourlyBillingEnabled', e.target.checked)} /> {t('enableHourly')}
      </label>
      {f.hourlyBillingEnabled && (
        <Field lbl={t('priceHourly')}><input style={inputStyle} type="number" value={f.priceHourly} onChange={(e) => set('priceHourly', e.target.value)} placeholder="e.g. 2500" /></Field>
      )}
      <button type="button" style={{ ...saveBtn, width: '100%', justifyContent: 'center', opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={submit}>
        {busy ? <Loader2 size={14} className="spin" /> : <Package size={14} />} {t('createPoolBtn', { n: sel.length })}
      </button>
    </Overlay>
  );
}

// Manage a pool's members: see current members, add an AVAILABLE box, remove an AVAILABLE one.
function ManagePoolModal({ t, anchor, servers, onClose, onChanged, onOk, onError }) {
  const packageId = anchor.listing?.packageId;
  const [busy, setBusy] = useState(null);
  const [addId, setAddId] = useState('');
  const members = servers.filter((s) => s.poolPackageId === packageId);
  const candidates = servers.filter((s) => s.status === 'AVAILABLE' && !s.listing && !s.poolPackageId);
  async function add() {
    if (!addId) return;
    setBusy('add');
    try { await api.post(`/api/seller/baremetal/pools/${packageId}/members`, { serverId: addId }); onOk(t('poolMemberAdded')); setAddId(''); await onChanged(); }
    catch (e) { onError(e.message || t('genericError')); } finally { setBusy(null); }
  }
  async function remove(id) {
    setBusy(`rm:${id}`);
    try { await api.delete(`/api/seller/baremetal/pools/${packageId}/members/${id}`); onOk(t('poolMemberRemoved')); await onChanged(); }
    catch (e) { onError(e.message || t('genericError')); } finally { setBusy(null); }
  }
  return (
    <Overlay onClose={onClose}>
      <ModalHead title={t('managePoolTitle', { label: anchor.label })} onClose={onClose} />
      <Field lbl={t('poolCurrentMembers') + ` (${members.length})`}>
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, maxHeight: 230, overflowY: 'auto' }}>
          {members.length === 0 ? (
            <div style={{ fontSize: 12.5, color: '#94a3b8', padding: '10px 11px' }}>—</div>
          ) : members.map((s) => {
            const c = STATUS_COLORS[s.status] || STATUS_COLORS.MAINTENANCE;
            return (
              <div key={s.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 11px', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
                <div style={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 600, color: '#0f172a' }}>{s.label}</span>
                  <span style={{ padding: '1px 7px', borderRadius: 12, fontSize: 10.5, fontWeight: 700, background: c.bg, border: `1px solid ${c.bd}`, color: c.fg }}>{t(`status_${s.status}`)}</span>
                  {s.id === anchor.id && <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0d9488' }}>{t('poolAnchor')}</span>}
                </div>
                {s.status === 'AVAILABLE' && (
                  <button type="button" disabled={busy === `rm:${s.id}`} style={{ ...btnBase, padding: '4px 9px', borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626', opacity: busy === `rm:${s.id}` ? 0.6 : 1 }} onClick={() => remove(s.id)}>
                    {busy === `rm:${s.id}` ? <Loader2 size={12} className="spin" /> : <X size={12} />} {t('removeMember')}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </Field>
      <Field lbl={t('poolAddMember')}>
        <div style={{ display: 'flex', gap: 8 }}>
          <select style={{ ...inputStyle, flex: 1 }} value={addId} onChange={(e) => setAddId(e.target.value)}>
            <option value="">{candidates.length ? t('poolAddPickPlaceholder') : t('poolNoCandidates')}</option>
            {candidates.map((s) => <option key={s.id} value={s.id}>{s.label} — {s.cpu || '-'} · {s.ramGb ? `${s.ramGb} GB` : '-'}</option>)}
          </select>
          <button type="button" disabled={!addId || busy === 'add'} style={{ ...tealBtn, opacity: (!addId || busy === 'add') ? 0.6 : 1 }} onClick={add}>
            {busy === 'add' ? <Loader2 size={13} className="spin" /> : <Plus size={13} />} {t('poolAddBtn')}
          </button>
        </div>
      </Field>
    </Overlay>
  );
}

const RI_STATUS_COLORS = {
  RUNNING: { bg: '#eff6ff', bd: '#bfdbfe', fg: '#1d4ed8' },
  DONE: { bg: '#ecfdf5', bd: '#a7f3d0', fg: '#047857' },
  FAILED: { bg: '#fef2f2', bd: '#fecaca', fg: '#dc2626' },
  PENDING: { bg: '#fefce8', bd: '#fde68a', fg: '#a16207' },
};
// OS grouping + access rules for the auto-reinstall picker (data-driven off the catalog family/postInstall):
//   linux  = a real Linux distro (Ubuntu/Debian/RHEL-family/SUSE/Fedora/Arch) → Password + SSH key
//   windows= family:'windows' → Password only (Administrator; no SSH-key access)
//   virt   = a hypervisor (Proxmox postInstall, or ESXi) → Proxmox supports keys; ESXi is password-only
const osGroup = (o) => (o?.family === 'windows' ? 'windows' : (o?.postInstall === 'PROXMOX' || o?.family === 'esxi') ? 'virt' : 'linux');
const osSupportsKey = (o) => !!o && o.family !== 'windows' && o.family !== 'esxi'; // SSH-key access: Linux + Proxmox only
const osAdminUser = (o) => (o?.family === 'windows' ? 'Administrator' : 'root'); // helper-text + creds label

function ReinstallAssistModal({ t, server, onClose, onOk, onError }) {
  // Reinstalling a LIVE rental erases a buyer's server, so it needs its own warning + ack and
  // the explicit `rentedAck` the backend demands. The assisted (ISO-mount) path has no such
  // escape hatch — mountImage still refuses a rented box — so it is called out below.
  const tenanted = operatorMode(server);
  const preDelivery = isPreDelivery(server);
  // The OS the buyer ordered (order.osTemplate — a catalog name, sometimes an id) is preselected.
  const requestedOs = server.assignedOrder?.osRequested || null;
  const normOs = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const matchRequested = (opts) => (requestedOs ? (opts || []).find((o) => normOs(o.name) === normOs(requestedOs) || normOs(o.id) === normOs(requestedOs))?.id : null) || null;
  const [mode, setMode] = useState(null);   // null(loading) | 'auto' | 'assisted'
  const [loading, setLoading] = useState(true);
  // auto (Phase-2) mode
  const [osOptions, setOsOptions] = useState([]);
  const [osId, setOsId] = useState('');
  const [ack, setAck] = useState(false);
  const [starting, setStarting] = useState(false);
  const [logData, setLogData] = useState(null); // persisted latest run, restored on reopen
  const [loadError, setLoadError] = useState('');
  const [pollError, setPollError] = useState('');
  const [pwShown, setPwShown] = useState(false); // reveal the root password on completion
  const [accessMode, setAccessMode] = useState('password'); // 'password' | 'key'
  const [sshKey, setSshKey] = useState('');
  const copyText = (v) => { try { navigator.clipboard?.writeText(String(v)); } catch { /* noop */ } };
  // assisted (Phase-1) mode
  const [images, setImages] = useState([]);
  const [selected, setSelected] = useState('');
  const [mounted, setMounted] = useState(null);
  const [busy, setBusy] = useState(null);
  const consoleUrl = server.bmcHost ? `https://${server.bmcHost}${server.bmcPort ? `:${server.bmcPort}` : ''}` : null;

  // Decide the mode from the platform flag, then load the right data. Promise-chain
  // (setState only inside .then) so calling it from an effect is safe under the
  // Next.js set-state-in-effect rule.
  const init = useCallback(() => api.get('/api/seller/baremetal/reinstall/os-catalog')
    .then((d) => {
      if (d.enabled) { setMode('auto'); setOsOptions(d.options || []); setOsId((cur) => cur || matchRequested(d.options) || (d.options?.[0]?.id || '')); return api.get(`/api/seller/baremetal/servers/${server.id}/reinstall-log/latest`).then((r) => { setLogData(r.log || null); setLoadError(''); }); }
      setMode('assisted');
      return api.get(`/api/seller/baremetal/servers/${server.id}/images`)
        .then((r) => { const imgs = r.images || []; setImages(imgs); setSelected((cur) => cur || (imgs[0]?.file || '')); });
    })
    .catch((e) => setLoadError(e.message || t('genericError')))
    .finally(() => setLoading(false)), [server.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { init(); }, [init]);
  useEffect(() => {
    if (!logData?.id || !['PENDING', 'RUNNING'].includes(logData.status)) return;
    let cancelled = false;
    let timer;
    const tick = async () => {
      try {
        const d = await api.get(`/api/seller/baremetal/servers/${server.id}/reinstall-log/${logData.id}`);
        if (cancelled) return;
        setLogData(d.log);
        setPollError('');
        if (!['PENDING', 'RUNNING'].includes(d.log?.status)) return;
      } catch {
        if (cancelled) return;
        setPollError(t('riPollError'));
      }
      if (!cancelled) timer = setTimeout(tick, 4000);
    };
    tick();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [server.id, logData?.id, logData?.status, t]);

  // ---- auto reinstall ----
  async function startAuto() {
    const keyMode = accessMode === 'key' && osSupportsKey(osOptions.find((o) => o.id === osId));
    if (!osId || !ack) return;
    if (keyMode && !sshKey.trim()) { onError(t('riAccessKeyRequired')); return; }
    if (!window.confirm(t('riWipeConfirm', { label: server.label }))) return;
    // Second, separate confirmation when the disk being erased belongs to a paying tenant.
    // The backend refuses a rented box outright unless `rentedAck` says the seller meant it.
    if (tenanted && !window.confirm(t('riRentedConfirm', { label: server.label }))) return;
    setStarting(true);
    try {
      const r = await api.post(`/api/seller/baremetal/servers/${server.id}/auto-reinstall`, { osId, accessMode, sshKey: keyMode ? sshKey.trim() : undefined, rentedAck: tenanted || undefined });
      onOk(t('riStarted'));
      setLogData({ id: r.logId, osId, status: 'RUNNING', step: 'queued', log: [] });
      setPollError('');
    } catch (e) { onError(e.message || t('genericError')); }
    finally { setStarting(false); }
  }

  // ---- assisted (ISO mount) ----
  async function mount() {
    if (!selected) { onError(t('riSelectFirst')); return; }
    setBusy('mount');
    try { await api.post(`/api/seller/baremetal/servers/${server.id}/mount`, { file: selected }); setMounted(selected); onOk(t('riMounted')); }
    catch (e) { onError(e.message || t('genericError')); } finally { setBusy(null); }
  }
  async function unmount() {
    setBusy('unmount');
    try { await api.post(`/api/seller/baremetal/servers/${server.id}/unmount`, {}); setMounted(null); onOk(t('riEjected')); }
    catch (e) { onError(e.message || t('genericError')); } finally { setBusy(null); }
  }
  const reloadImages = () => { setLoading(true); api.get(`/api/seller/baremetal/servers/${server.id}/images`).then((r) => { const imgs = r.images || []; setImages(imgs); setSelected((cur) => cur || (imgs[0]?.file || '')); }).catch((e) => onError(e.message || t('genericError'))).finally(() => setLoading(false)); };
  const openConsole = () => { if (consoleUrl) window.open(consoleUrl, '_blank', 'noopener,noreferrer'); };
  const nameOf = (f) => images.find((i) => i.file === f)?.name || f;

  const st = logData?.status;
  const stC = RI_STATUS_COLORS[st] || RI_STATUS_COLORS.PENDING;
  // Windows = RDP + Administrator; Linux = SSH + root. osId ('win10', 'win2022', …) is the OS just installed.
  const isWin = /^win/i.test(String(logData?.osId || '')) || String(server?.osType || '') === 'windows';
  // auto-reinstall OS-access sync: derive from the selected OS so the access options + helper text
  // change with the pick (Windows/ESXi = Password only; Linux/Proxmox = Password + SSH key).
  const selectedOs = osOptions.find((o) => o.id === osId) || null;
  const supportsKey = osSupportsKey(selectedOs);
  const adminUser = osAdminUser(selectedOs);

  return (
    <Overlay onClose={onClose}>
      <ModalHead title={t('riTitle', { label: server.label })} onClose={onClose} />

      {tenanted && (
        <div style={{ display: 'flex', gap: 9, padding: '11px 13px', marginBottom: 14, background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 9 }}>
          <ShieldAlert size={16} color="#c2410c" style={{ flexShrink: 0, marginTop: 1 }} />
          <div style={{ fontSize: 12, color: '#9a3412', lineHeight: 1.5 }}>{t('riRentedWarn')}</div>
        </div>
      )}
      {preDelivery && (
        <div style={{ display: 'flex', gap: 9, padding: '11px 13px', marginBottom: 14, background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 9 }}>
          <Info size={16} color="#1d4ed8" style={{ flexShrink: 0, marginTop: 1 }} />
          <div style={{ fontSize: 12, color: '#1e3a8a', lineHeight: 1.5 }}>{t('riPreDeliveryNote', { order: server.assignedOrder?.orderNumber || '—', os: requestedOs || t('preDeliveryAnyOs') })}</div>
        </div>
      )}

      {loading ? (
        <div style={{ padding: 22, textAlign: 'center' }}><Loader2 size={20} className="spin" color="#0d9488" /></div>
      ) : loadError ? (
        <div role="alert"><p>{loadError}</p><button type="button" style={neutralBtn} onClick={() => { setLoading(true); init(); }}>{t('riRetryStatus')}</button></div>
      ) : mode === 'auto' ? (
        logData ? (
          // ----- live progress -----
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 11px', borderRadius: 20, fontSize: 12, fontWeight: 700, background: stC.bg, border: `1px solid ${stC.bd}`, color: stC.fg }}>
                {st === 'RUNNING' ? <Loader2 size={13} className="spin" /> : st === 'DONE' ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                {st === 'DONE' ? t('riDone') : st === 'FAILED' ? t('riFailed') : t('riRunning')}
              </span>
              {logData.step && <span style={{ fontSize: 12.5, color: '#475569' }}>{logData.step}</span>}
            </div>
            {pollError && <p role="status" style={{ color: '#b45309', fontSize: 12 }}>{pollError}</p>}
            {logData.errorMsg && <div style={{ fontSize: 12, color: '#dc2626', marginBottom: 8 }}>{logData.errorMsg}</div>}
            <div style={{ background: '#0f172a', color: '#cbd5e1', borderRadius: 9, padding: '10px 12px', fontFamily: 'var(--font-mono, monospace)', fontSize: 11.5, lineHeight: 1.55, maxHeight: 260, overflowY: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              {(logData.log || []).length ? (logData.log || []).join('\n') : '…'}
            </div>
            {st === 'DONE' && logData.rootPassword && (
              <div style={{ marginTop: 12, padding: '11px 13px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 9 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 700, color: '#166534', marginBottom: 8 }}><KeyRound size={14} /> {t('riCredsTitle')}</div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                  <span style={{ color: '#64748b', fontSize: 12.5 }}>{isWin ? 'RDP' : 'SSH'}</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontFamily: 'monospace', fontSize: 12.5, color: '#0f172a' }}>
                    {isWin ? 'Administrator' : 'root'}@{logData.ip || server.ip}
                    <button type="button" title={t('copy')} onClick={() => copyText(`${isWin ? 'Administrator' : 'root'}@${logData.ip || server.ip}`)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 0 }}><Copy size={14} /></button>
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ color: '#64748b', fontSize: 12.5 }}>{t('rootPassword')}</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontFamily: 'monospace', fontSize: 12.5, color: '#0f172a' }}>
                    {pwShown ? logData.rootPassword : '••••••••••'}
                    <button type="button" onClick={() => setPwShown((v) => !v)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 0 }}>{pwShown ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                    <button type="button" title={t('copy')} onClick={() => copyText(logData.rootPassword)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 0 }}><Copy size={14} /></button>
                  </span>
                </div>
              </div>
            )}
            {st === 'DONE' && preDelivery && <div style={{ marginTop: 10, fontSize: 12, color: '#166534', lineHeight: 1.5 }}>{t('riPreDeliveryDone')}</div>}
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 9, marginTop: 12 }}>
              {['DONE', 'FAILED'].includes(st) && <button type="button" style={neutralBtn} onClick={() => { setLogData(null); setAck(false); setPwShown(false); }}>{t('riNewInstall')}</button>}
              <button type="button" style={cancelBtn} onClick={onClose}>{t('riClose')}</button>
            </div>
            {st === 'RUNNING' && <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 8 }}>{t('riRunningNote')}</div>}
          </div>
        ) : (
          // ----- OS picker -----
          <div>
            <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 12px', lineHeight: 1.5 }}>{t('riAutoIntro')}</p>
            <div style={{ ...label, marginBottom: 7 }}>{t('riChooseOs')}</div>
            <select value={osId}
              onChange={(e) => { const id = e.target.value; setOsId(id); if (!osSupportsKey(osOptions.find((o) => o.id === id))) setAccessMode('password'); }}
              style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 9, border: `1.5px solid ${osId ? '#0d9488' : '#e2e8f0'}`, background: osId ? '#f0fdfa' : '#fff', fontSize: 13, fontWeight: 600, color: '#0f172a', marginBottom: 14, cursor: 'pointer' }}>
              {[['linux', t('riGroupLinux')], ['windows', t('riGroupWindows')], ['virt', t('riGroupVirt')]].map(([key, lbl]) => {
                const items = osOptions.filter((o) => osGroup(o) === key);
                return items.length ? (
                  <optgroup key={key} label={lbl}>
                    {items.map((o) => <option key={o.id} value={o.id}>{o.name}{o.version ? ` (${o.version})` : ''}</option>)}
                  </optgroup>
                ) : null;
              })}
            </select>
            <div style={{ ...label, marginBottom: 7 }}>{t('riAccessTitle')}</div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              {(supportsKey ? [['password', t('riAccessPassword')], ['key', t('riAccessKey')]] : [['password', t('riAccessPassword')]]).map(([m, lbl]) => (
                <label key={m} style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, padding: '8px 11px', borderRadius: 9, cursor: 'pointer', border: `1.5px solid ${accessMode === m ? '#0d9488' : '#e2e8f0'}`, background: accessMode === m ? '#f0fdfa' : '#fff' }}>
                  <input type="radio" name="ri-access" checked={accessMode === m} onChange={() => setAccessMode(m)} />
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#0f172a' }}>{lbl}</span>
                </label>
              ))}
            </div>
            {supportsKey && accessMode === 'key' ? (
              <textarea value={sshKey} onChange={(e) => setSshKey(e.target.value)} placeholder={t('riAccessKeyPh')} rows={3}
                style={{ width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: 9, border: '1.5px solid #e2e8f0', fontSize: 12, fontFamily: 'monospace', marginBottom: 14, resize: 'vertical' }} />
            ) : (
              <p style={{ fontSize: 11.5, color: '#94a3b8', margin: '0 0 14px', lineHeight: 1.45 }}>{t('riAccessPwNote', { user: adminUser })}</p>
            )}
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 9, marginBottom: 14, cursor: 'pointer' }}>
              <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} style={{ marginTop: 2 }} />
              <span style={{ fontSize: 12.5, color: '#b91c1c', fontWeight: 600, lineHeight: 1.45 }}><AlertTriangle size={13} style={{ verticalAlign: '-2px' }} /> {t('riWipeAck')}</span>
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9 }}>
              <button type="button" style={cancelBtn} onClick={onClose}>{t('cancel')}</button>
              <button type="button" disabled={!osId || !ack || starting || (supportsKey && accessMode === 'key' && !sshKey.trim())} style={{ ...btnBase, borderColor: '#dc2626', background: (!osId || !ack || starting || (supportsKey && accessMode === 'key' && !sshKey.trim())) ? '#fca5a5' : '#dc2626', color: '#fff', padding: '9px 16px', fontSize: 14 }} onClick={startAuto}>
                {starting ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />} {t('riStartAuto')}
              </button>
            </div>
          </div>
        )
      ) : tenanted ? (
        // Assisted mode on a RENTED box: mountImage/unmountImage refuse it server-side, so say
        // that plainly instead of rendering buttons that can only 409. Only the automatic path
        // (which carries the rentedAck) can reinstall a live rental.
        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 9, padding: '12px 14px', fontSize: 12.5, color: '#92400e', lineHeight: 1.55 }}>
          {t('riRentedAssistedBlocked')}
        </div>
      ) : (
        // ----- assisted (Phase-1) ISO mount -----
        <div>
          <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 12px', lineHeight: 1.5 }}>{t('riIntro')}</p>
          {images.length === 0 ? (
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 9, padding: '11px 13px', fontSize: 12.5, color: '#92400e', lineHeight: 1.5, marginBottom: 12 }}>{t('riNoImages')}</div>
          ) : (
            <div style={{ display: 'grid', gap: 7, marginBottom: 12 }}>
              {images.map((im) => (
                <label key={im.file} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '9px 11px', borderRadius: 9, cursor: 'pointer', border: `1.5px solid ${selected === im.file ? '#0d9488' : '#e2e8f0'}`, background: selected === im.file ? '#f0fdfa' : '#fff' }}>
                  <input type="radio" name="iso" checked={selected === im.file} onChange={() => setSelected(im.file)} />
                  <HardDrive size={15} color="#0d9488" />
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', wordBreak: 'break-all' }}>{im.name}</span>
                </label>
              ))}
            </div>
          )}
          {mounted && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, color: '#047857', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 9, padding: '9px 11px', marginBottom: 12 }}>
              <CheckCircle2 size={15} /> {t('riMountedLabel', { name: nameOf(mounted) })}
            </div>
          )}
          <ol style={{ margin: '0 0 14px', paddingLeft: 18, fontSize: 12, color: '#64748b', lineHeight: 1.7 }}>
            <li>{t('riStep1')}</li><li>{t('riStep2')}</li><li>{t('riStep3')}</li><li>{t('riStep4')}</li>
          </ol>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9, alignItems: 'center' }}>
            <button type="button" style={{ ...saveBtn, opacity: (busy || !images.length) ? 0.6 : 1 }} disabled={!!busy || !images.length} onClick={mount}>
              {busy === 'mount' ? <Loader2 size={14} className="spin" /> : <HardDrive size={14} />} {t('riMountBtn')}
            </button>
            {consoleUrl && <button type="button" style={neutralBtn} onClick={openConsole}><Terminal size={14} /> {t('btnConsole')}</button>}
            <button type="button" style={{ ...neutralBtn, opacity: busy ? 0.6 : 1 }} disabled={!!busy} onClick={unmount}>
              {busy === 'unmount' ? <Loader2 size={14} className="spin" /> : <X size={14} />} {t('riEjectBtn')}
            </button>
            <button type="button" style={{ ...neutralBtn, marginLeft: 'auto' }} disabled={!!busy} onClick={reloadImages} title={t('riRefresh')}><RefreshCw size={13} /></button>
          </div>
        </div>
      )}
    </Overlay>
  );
}
