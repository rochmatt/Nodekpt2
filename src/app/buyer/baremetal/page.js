'use client';

/**
 * Buyer view of the seller-owned dedicated servers they rent. Shows access
 * (root password decrypted for the owner) + action buttons (power / reinstall /
 * console) filtered to what the seller enabled. Every action becomes a request
 * (202) the buyer polls to completion — identical whether the seller fulfils it
 * by hand (semi-manual) or a BMC executes it (full-auto).
 *
 * NOTE: distinct from /buyer/bare-metal (with hyphen) = the Hetzner/Kimsufi
 * reseller servers. This page is seller-owned bare-metal only.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Server, Cpu, Database, HardDrive, MapPin, Globe, Clock, Eye, EyeOff, Copy, Play, Power, RotateCcw, RefreshCw, Terminal, Loader2, CheckCircle2, XCircle, MemoryStick, Plus, X, CircleStop, CalendarClock } from 'lucide-react';
import { api } from '../../lib/api';
import { osLabel } from '../../lib/osIcon';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import StopRentalModal, { useWibDate } from '../../components/StopRentalModal';
import BareMetalBillingStatus from '../../components/BareMetalBillingStatus';

const STATUS = {
  ACTIVE: { bg: 'var(--tw-emerald-50)', bd: 'var(--tw-emerald-200)', fg: 'var(--tw-emerald-700)', dot: '●' },
  SUSPENDED: { bg: 'var(--tw-orange-50)', bd: 'var(--tw-orange-200)', fg: 'var(--tw-orange-700)', dot: '●' },
  ASSIGNED: { bg: 'var(--tw-blue-50)', bd: 'var(--tw-blue-200)', fg: 'var(--tw-blue-700)', dot: '○' },
  PROVISIONING: { bg: 'var(--tw-yellow-50)', bd: 'var(--tw-amber-200)', fg: 'var(--tw-yellow-700)', dot: '○' },
};
const ACTION_ICON = { START: Play, STOP: Power, RESTART: RotateCcw, POWER_CYCLE: RotateCcw, REINSTALL: RefreshCw, CONSOLE: Terminal };
const btnBase = { display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 11px', borderRadius: 7, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', border: '1px solid' };

export default function BuyerBareMetalPage() {
  const t = useTranslations('buyerBaremetal');
  const tc = useTranslations('common');
  const { addToast } = useToast();
  const [servers, setServers] = useState([]);
  const [openInv, setOpenInv] = useState([]); // open UNPAID renewal invoices
  const openFor = (orderNum) => openInv.find((i) => i.orderNumber && orderNum && i.orderNumber === orderNum) || null;
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const loadInFlight = useRef(false);
  const [reveal, setReveal] = useState(() => new Set());
  const [pending, setPending] = useState({});  // orderId → { action, requestId, status }
  const [upgradeFor, setUpgradeFor] = useState(null); // server whose hardware upgrade modal is open
  const [stopFor, setStopFor] = useState(null); // orderId whose "Stop renting" dialog is open
  const fmtWib = useWibDate();
  const pollers = useRef({});

  const load = useCallback(async () => {
    if (loadInFlight.current) return true;
    loadInFlight.current = true;
    setRefreshing(true);
    try {
      const d = await api.get('/api/buyer/baremetal/my-servers');
      const list = d.servers || [];
      // Attach each server's recent requests so an in-flight one shows on reload.
      await Promise.all(list.map(async (s) => {
        try { const r = await api.get(`/api/buyer/baremetal/${s.orderId}/requests`); s.requests = r.requests || []; } catch { s.requests = []; }
      }));
      setServers(list);
      // Restore pending state for any still-open request.
      const p = {};
      for (const s of list) {
        const open = (s.requests || []).find((r) => ['PENDING', 'IN_PROGRESS'].includes(r.status));
        if (open) p[s.orderId] = { action: open.action, requestId: open.id, status: open.status };
      }
      setPending(p);
      api.get('/api/buyer/renewal-invoices/open').then((r) => setOpenInv(r.invoices || [])).catch(() => {});
      return true;
    } catch { return false; /* Keep the last known service state if a refresh fails. */ }
    finally { loadInFlight.current = false; setRefreshing(false); }
  }, []);

  useEffect(() => {
    const timers = pollers.current;
    const start = setTimeout(() => { load().finally(() => setLoading(false)); }, 0);
    return () => { clearTimeout(start); Object.values(timers).forEach(clearInterval); };
  }, [load]);

  const awaitingActivation = servers.some(s => s.server?.accessWithheld === 'PAYMENT_OVERDUE');
  useEffect(() => {
    const refreshVisible = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('focus', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    const timer = awaitingActivation ? setInterval(refreshVisible, 15000) : null;
    return () => { if (timer) clearInterval(timer); window.removeEventListener('focus', refreshVisible); document.removeEventListener('visibilitychange', refreshVisible); };
  }, [awaitingActivation, load]);

  const toggleReveal = (id) => setReveal((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const copy = (txt) => { navigator.clipboard?.writeText(txt).then(() => addToast(t('copied'), 'success')).catch(() => {}); };

  function startPoll(orderId, requestId) {
    clearInterval(pollers.current[orderId]);
    pollers.current[orderId] = setInterval(async () => {
      try {
        const { request } = await api.get(`/api/buyer/baremetal/requests/${requestId}`);
        setPending((p) => ({ ...p, [orderId]: { ...p[orderId], status: request.status } }));
        if (['DONE', 'REJECTED', 'FAILED'].includes(request.status)) {
          clearInterval(pollers.current[orderId]);
          addToast(t(`done_${request.status}`), request.status === 'DONE' ? 'success' : 'error');
          setPending((p) => { const n = { ...p }; delete n[orderId]; return n; });
          await load();
        }
      } catch { clearInterval(pollers.current[orderId]); }
    }, 3500);
  }

  async function doAction(s, action) {
    if (action === 'REINSTALL' && !window.confirm(t('confirmReinstall'))) return;
    if (action === 'STOP' && !window.confirm(t('confirmStop'))) return;
    const params = {};
    if (action === 'REINSTALL') { const os = window.prompt(t('reinstallOsPrompt')); if (os) params.osSlug = os; }
    try {
      const { requestId } = await api.post(`/api/buyer/baremetal/${s.orderId}/action`, { action, params });
      setPending((p) => ({ ...p, [s.orderId]: { action, requestId, status: 'PENDING' } }));
      startPoll(s.orderId, requestId);
      addToast(t('requestSent'), 'success');
    } catch (e) { addToast(e.message || t('genericError'), 'error'); }
  }

  // Request cancellation of an undelivered order — the SELLER must approve.
  async function cancelOrder(s) {
    if (!window.confirm(t('confirmCancel'))) return;
    try {
      await api.post(`/api/buyer/orders/${s.orderId}/cancel-request`, {});
      addToast(t('cancelRequested'), 'success');
      load();
    } catch (e) { addToast(e.message || t('genericError'), 'error'); }
  }

  function card(s) {
    const sv = s.server;
    const st = STATUS[sv.status] || STATUS.ASSIGNED;
    const pend = pending[s.orderId];
    const revealed = reveal.has(sv.id);
    return (
      <div key={s.orderId} className={styles.vpsCard}>
        <div className={styles.vpsHeader} style={s.orderNumber ? { marginBottom: 6 } : undefined}>
          <div style={{ minWidth: 0 }}>
            <span className={styles.vpsName}>{sv.label}</span>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 1 }}>{s.orderNumber}</div>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {s.freeUntil && new Date(s.freeUntil) > new Date() && (
              <span style={{ display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap', flexShrink: 0, gap: 4, padding: '2px 9px', borderRadius: 20, fontSize: 11.5, fontWeight: 700, background: 'var(--tw-green-50)', border: '1px solid var(--tw-green-200)', color: 'var(--tw-green-700)' }}>
                {t('freeUntil', { date: new Date(s.freeUntil).toLocaleDateString('id-ID') })}
              </span>
            )}
            <span style={{ display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap', flexShrink: 0, gap: 5, padding: '2px 9px', borderRadius: 20, fontSize: 11.5, fontWeight: 700, background: st.bg, border: `1px solid ${st.bd}`, color: st.fg }}>
              {st.dot} {t(`status_${sv.status}`)}
            </span>
          </div>
        </div>
        {/* Invoice + renewal-due row at full card width — beside the status badge the pill
            broke over two lines on a phone. */}
        {s.orderNumber && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: '1rem' }}>
            <Link href={`/buyer/invoices/order/${s.orderNumber}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--accent-primary)', textDecoration: 'none' }}>{tc('invoice')} →</Link>
            {openFor(s.orderNumber) && <Link href="/buyer/invoices" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: 'var(--tw-amber-800)', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 999, padding: '2px 9px', textDecoration: 'none', whiteSpace: 'nowrap' }}>{tc('renewalDue')} · Rp {openFor(s.orderNumber).amount.toLocaleString('id-ID')} →</Link>}
          </div>
        )}
        <div className={styles.vpsSpecs}>
          <div className={styles.vpsSpec}><Cpu size={12} color="#9ca3af" />{sv.cpu || '-'}</div>
          <div className={styles.vpsSpec}><Database size={12} color="#9ca3af" />{sv.ramGb ? `${sv.ramGb} GB` : '-'}</div>
          <div className={styles.vpsSpec}><HardDrive size={12} color="#9ca3af" />{sv.disks || '-'}</div>
          <div className={styles.vpsSpec}><MapPin size={12} color="#9ca3af" />{sv.location || '-'}</div>
          <div className={styles.vpsSpec}><Globe size={12} color="#9ca3af" />{sv.ip || t('ipPending')}</div>
          <div className={styles.vpsSpec}><Server size={12} color="#9ca3af" />{sv.os ? osLabel(sv.os) : '-'}</div>
        </div>

        {/* Installed hardware add-ons — the spec above already INCLUDES them (read-time overlay). */}
        {s.addons && (s.addons.ramGb > 0 || s.addons.diskGb > 0) && (
          <div style={{ marginTop: 9, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', borderRadius: 20, fontSize: 11.5, fontWeight: 700, background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-line)', color: 'var(--tint-accent-fg-soft)' }}>
            <MemoryStick size={12} />
            {[s.addons.ramGb > 0 ? `+${s.addons.ramGb} GB RAM` : null, s.addons.diskGb > 0 ? `+${s.addons.diskGb} GB storage` : null].filter(Boolean).join(' · ')}
          </div>
        )}

        {/* Access withheld while suspended for non-payment — explain instead of showing nothing. */}
        <BareMetalBillingStatus renewal={s.renewal} onRefresh={async () => { if (!await load()) addToast(t('renewalRefreshFailed'), 'error'); }} refreshing={refreshing} formatDate={fmtWib} />
        {sv.accessWithheld === 'PAYMENT_OVERDUE' && !s.renewal && (
          <div style={{ marginTop: 12, padding: '9px 12px', background: 'var(--tw-orange-50)', border: '1px solid var(--tw-orange-200)', borderRadius: 9, fontSize: 12.5, color: 'var(--tw-orange-700)', lineHeight: 1.45 }}>
            {t('accessWithheldOverdue')}
          </div>
        )}

        {/* Access panel */}
        {(sv.ip || sv.rootPassword) && (
          <div style={{ marginTop: 12, padding: '10px 12px', background: 'var(--bg-primary)', borderRadius: 9, border: '1px solid var(--bg-secondary)', fontSize: 12.5 }}>
            {sv.hostname && <Row label={t('hostname')} value={sv.hostname} onCopy={() => copy(sv.hostname)} />}
            {sv.ip && <Row label={t('ip')} value={sv.ip} onCopy={() => copy(sv.ip)} />}
            {sv.gateway && <Row label={t('gateway')} value={sv.gateway} />}
            {sv.netmask && <Row label={t('netmask')} value={sv.netmask} />}
            {sv.accessUser && <Row label={t('accessUser')} value={sv.accessUser} onCopy={() => copy(sv.accessUser)} />}
            {sv.rootPassword && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
                <span style={{ color: 'var(--text-tertiary)' }}>{t('rootPassword')}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontFamily: 'monospace', color: 'var(--text-primary)' }}>
                  {revealed ? sv.rootPassword : '••••••••••'}
                  {/* 26px hit areas (negative margin keeps the row height): bare icons were ~13px wide. */}
                  <button type="button" onClick={() => toggleReveal(sv.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 6, margin: '-6px -3px', display: 'inline-flex' }}>{revealed ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                  <button type="button" onClick={() => copy(sv.rootPassword)} aria-label={tc('copyToClipboard')} title={tc('copyToClipboard')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 6, margin: '-6px -3px', display: 'inline-flex' }}><Copy size={14} /></button>
                </span>
              </div>
            )}
          </div>
        )}

        {/* Pending request banner */}
        {pend && (
          <div style={{ marginTop: 12, padding: '9px 12px', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 9, fontSize: 12.5, color: 'var(--tw-yellow-700)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Loader2 size={14} className="spin" /> {t('pendingBanner', { action: t(`action_${pend.action}`), status: t(`reqStatus_${pend.status}`) })}
          </div>
        )}

        {/* Action buttons — only what the seller enabled + the driver supports */}
        {s.actions?.length > 0 && sv.status !== 'ASSIGNED' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 12 }}>
            {s.actions.map((a) => {
              const Icon = ACTION_ICON[a] || Play;
              const danger = a === 'REINSTALL' || a === 'STOP';
              const style = danger
                ? { ...btnBase, borderColor: 'var(--tw-red-200)', background: 'var(--tw-red-50)', color: 'var(--tw-red-600)' }
                : { ...btnBase, borderColor: 'var(--border-color)', background: 'var(--bg-card)', color: 'var(--tw-slate-600)' };
              return (
                <button key={a} type="button" disabled={!!pend} style={{ ...style, opacity: pend ? 0.5 : 1, cursor: pend ? 'default' : 'pointer' }} onClick={() => doAction(s, a)}>
                  <Icon size={13} /> {t(`action_${a}`)}
                </button>
              );
            })}
          </div>
        )}

        {/* Hardware upgrade (extra RAM / storage the seller physically installs). Only on a live
            rental; the modal itself hides the option when the seller does not sell any. */}
        {['ACTIVE', 'SUSPENDED'].includes(sv.status) && (
          <div style={{ marginTop: 9 }}>
            <button type="button" style={{ ...btnBase, borderColor: 'var(--accent-primary)', background: 'var(--accent-primary)', color: 'var(--text-inverse)' }} onClick={() => setUpgradeFor(s)}>
              <Plus size={13} /> {t('upgradeBtn')}
            </button>
          </div>
        )}

        {/* Not delivered yet → let the buyer back out (seller not ready / never sent access). */}
        {sv.status === 'ASSIGNED' && (
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--bg-secondary)' }}>
            <div style={{ fontSize: 11.5, color: '#94a3b8', marginBottom: 7 }}>{t('awaitingDelivery')}</div>
            <button type="button" onClick={() => cancelOrder(s)}
              style={{ ...btnBase, borderColor: 'var(--tw-red-200)', background: 'var(--tw-red-50)', color: 'var(--tw-red-600)' }}>
              <XCircle size={13} /> {t('cancelOrder')}
            </button>
          </div>
        )}

        {/* Hourly rental: the buyer's own way out ("Stop renting"). A scheduled end (prepaid block,
            stop when the paid time runs out) is shown here with the date the server goes back. */}
        {s.billingMode === 'HOURLY' && s.orderStatus === 'ACTIVE' && ['ACTIVE', 'SUSPENDED'].includes(sv.status) && (
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--bg-secondary)' }}>
            {s.rentalEndRequestedAt && s.paidThrough && (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7, marginBottom: 8, padding: '8px 11px', borderRadius: 9, background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', color: 'var(--tw-amber-800)', fontSize: 12, lineHeight: 1.45 }}>
                <CalendarClock size={14} style={{ flexShrink: 0, marginTop: 1 }} /> {t('stopEndsOn', { date: fmtWib(s.paidThrough) })}
              </div>
            )}
            <button type="button" onClick={() => setStopFor(s.orderId)}
              style={{ ...btnBase, borderColor: 'var(--tw-red-200)', background: 'var(--tw-red-50)', color: 'var(--tw-red-600)' }}>
              {s.rentalEndRequestedAt ? <CalendarClock size={13} /> : <CircleStop size={13} />} {s.rentalEndRequestedAt ? t('stopManage') : t('stopBtn')}
            </button>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--bg-secondary)', fontSize: 11.5, color: '#94a3b8' }}>
          {s.expiresAt
            ? <><Clock size={12} /> {t('validUntil', { date: new Date(s.expiresAt).toLocaleDateString('id-ID') })}</>
            : (s.prepaidBlock && s.paidThrough && new Date(s.paidThrough) > new Date())
              ? <><Clock size={12} /> {t('paidUntil', { date: fmtWib(s.paidThrough) })}</>
              : <span>{s.mode === 'FULL_AUTO' ? t('modeFullAuto') : t('modeSemiManual')}</span>}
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

      {loading ? (
        <div className={styles.card}><div className="spinner" /></div>
      ) : servers.length === 0 ? (
        <div className={styles.card}><div className={styles.emptyState}>
          <div className={styles.emptyIcon}><Server size={40} color="#d1d5db" /></div>
          <div className={styles.emptyTitle}>{t('empty')}</div>
          <div className={styles.emptyDesc}>{t('emptyDesc')}</div>
        </div></div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 14, alignItems: 'start' }}>{servers.map(card)}</div>
      )}

      {stopFor && (
        <StopRentalModal
          orderId={stopFor}
          onClose={() => setStopFor(null)}
          onDone={async (msg) => { setStopFor(null); addToast(msg, 'success'); await load(); }}
        />
      )}

      {upgradeFor && (
        <UpgradeModal
          t={t} entry={upgradeFor}
          onClose={() => setUpgradeFor(null)}
          onDone={async (msg) => { setUpgradeFor(null); await load(); addToast(msg, 'success'); }}
          onError={(m) => addToast(m, 'error')}
        />
      )}
    </div>
  );
}

/**
 * Order extra RAM / storage. The seller physically installs it, so this is a REQUEST, not an instant
 * purchase: the money is HELD now and only reaches the seller when they confirm it is fitted. If they
 * decline or miss their install window the hold is refunded in full. Mirrors the backend contract in
 * services/baremetal/addonService.js.
 */
function UpgradeModal({ t, entry, onClose, onDone, onError }) {
  const [store, setStore] = useState(null);
  const [qty, setQty] = useState({ RAM: 0, DISK: 0 });
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const orderId = entry.orderId;

  useEffect(() => {
    api.get(`/api/buyer/baremetal/${orderId}/addons`)
      .then(setStore)
      .catch((e) => { setStore({ items: [], available: false }); onError(e.message || 'Error'); });
  }, [orderId, onError]);

  // Live quote, debounced — the backend is the single source of truth for price + headroom.
  useEffect(() => {
    if (!qty.RAM && !qty.DISK) { setQuote(null); setErr(null); return undefined; }
    setQuoting(true);
    const id = setTimeout(() => {
      api.post(`/api/buyer/baremetal/${orderId}/addons/quote`, { ramGb: qty.RAM, diskGb: qty.DISK })
        .then((q) => { setQuote(q); setErr(null); })
        .catch((e) => { setQuote(null); setErr(e.message || 'Error'); })
        .finally(() => setQuoting(false));
    }, 400);
    return () => clearTimeout(id);
  }, [orderId, qty]);

  const rp = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;
  const step = (kind, item, dir) => setQty((p) => {
    const next = Math.max(0, Math.min(item.remainingGb, p[kind] + dir * item.stepGb));
    return { ...p, [kind]: next };
  });

  async function submit() {
    if (!quote) return;
    setBusy(true);
    try {
      const r = await api.post(`/api/buyer/baremetal/${orderId}/addons`, { ramGb: qty.RAM, diskGb: qty.DISK });
      onDone(t('upgradeRequested', { amount: Number(r.held).toLocaleString('id-ID'), hours: r.leadTimeHours }));
    } catch (e) { onError(e.message || 'Error'); setBusy(false); }
  }

  const items = store?.items || [];
  const isHourly = quote?.billingMode === 'HOURLY' || store?.billingMode === 'HOURLY';

  return (
    // Backdrop is inert on purpose: this is a form (quantities + reason), and a stray click outside
    // used to discard it silently. Close via the X or Cancel only. Same rule as the seller modals.
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
      <div style={{ background: 'var(--bg-card)', borderRadius: 14, padding: 20, width: '100%', maxWidth: 460, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 6 }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'var(--text-primary)' }}>{t('upgradeTitle', { label: entry.server.label })}</h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={18} /></button>
        </div>

        {!store ? (
          <div style={{ padding: '24px 0', textAlign: 'center' }}><Loader2 size={20} className="spin" /></div>
        ) : !store.available || items.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-tertiary)', padding: '14px 0' }}>{t('upgradeNone')}</div>
        ) : (
          <>
            <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', margin: '0 0 14px', lineHeight: 1.5 }}>
              {t('upgradeIntro', { hours: store.leadTimeHours })}
            </p>

            {items.map((it) => (
              <div key={it.kind} style={{ border: '1px solid var(--border-color)', borderRadius: 10, padding: '11px 12px', marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>{t(it.kind === 'RAM' ? 'addonRam' : 'addonDisk')}</div>
                    <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>
                      {rp(it.pricePerGbMonthly)}/GB/{t('perMonth')} · {t('addonRemaining', { gb: it.remainingGb })}
                      {it.installedGb > 0 ? ` · ${t('addonInstalled', { gb: it.installedGb })}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <button type="button" onClick={() => step(it.kind, it, -1)} disabled={qty[it.kind] <= 0}
                      style={{ width: 28, height: 28, borderRadius: 7, border: '1px solid var(--border-color)', background: 'var(--bg-card)', cursor: 'pointer', color: 'var(--text-muted-strong)', fontSize: 16, lineHeight: 1 }}>−</button>
                    <span style={{ minWidth: 58, textAlign: 'center', fontWeight: 700, fontSize: 13.5, color: 'var(--text-primary)' }}>{qty[it.kind]} GB</span>
                    <button type="button" onClick={() => step(it.kind, it, 1)} disabled={qty[it.kind] >= it.remainingGb}
                      style={{ width: 28, height: 28, borderRadius: 7, border: '1px solid var(--border-color)', background: 'var(--bg-card)', cursor: 'pointer', color: 'var(--text-muted-strong)', fontSize: 16, lineHeight: 1 }}>+</button>
                  </div>
                </div>
              </div>
            ))}

            {err && <div style={{ fontSize: 12.5, color: 'var(--tw-red-600)', marginBottom: 10 }}>{err}</div>}

            {quote && (
              <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 10, padding: '11px 12px', marginBottom: 12, fontSize: 12.5 }}>
                {isHourly ? (
                  <>
                    <QRow label={t('quoteHourlyAdd')} value={`+${rp(quote.hourlyTotal)}/${t('perHour')}`} strong />
                    <QRow label={t('quoteCapAdd')} value={`+${rp(quote.capIncreaseIdr)}/${t('perMonth')}`} />
                    {/* Hourly debits NOTHING up front — the meter collects the raised rate hour by
                        hour. This line is a balance requirement, not a charge. */}
                    <QRow label={t('quoteBalanceNeeded', { hours: quote.holdHours })} value={rp(quote.requiredBalance)} />
                  </>
                ) : (
                  <>
                    <QRow label={t('quoteMonthlyAdd')} value={`+${rp(quote.monthlyTotal)}/${t('perMonth')}`} strong />
                    <QRow label={t('quoteProrated', { days: quote.daysRemaining })} value={rp(quote.proratedTotal)} strong />
                  </>
                )}
                <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 8, lineHeight: 1.45 }}>{isHourly ? t('quoteHourlyNote') : t('quoteHoldNote')}</div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9 }}>
              <button type="button" onClick={onClose} style={{ ...btnBase, borderColor: 'var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-muted-strong)', padding: '9px 16px', fontSize: 14 }}>{t('cancel')}</button>
              <button type="button" disabled={!quote || busy || quoting} onClick={submit}
                style={{ ...btnBase, borderColor: 'var(--accent-primary)', background: 'var(--accent-primary)', color: 'var(--text-inverse)', padding: '9px 16px', fontSize: 14, opacity: (!quote || busy || quoting) ? 0.55 : 1 }}>
                {busy || quoting ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />} {t('upgradeConfirm')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function QRow({ label, value, strong }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 3 }}>
      <span style={{ color: 'var(--text-tertiary)' }}>{label}</span>
      <span style={{ color: 'var(--text-primary)', fontWeight: strong ? 800 : 600 }}>{value}</span>
    </div>
  );
}

function Row({ label, value, onCopy }) {
  const tc = useTranslations('common');
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
      <span style={{ color: 'var(--text-tertiary)' }}>{label}</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontFamily: 'monospace', color: 'var(--text-primary)' }}>
        {value}
        {onCopy && <button type="button" onClick={onCopy} aria-label={tc('copyToClipboard')} title={tc('copyToClipboard')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 6, margin: '-6px -3px', display: 'inline-flex' }}><Copy size={13} /></button>}
      </span>
    </div>
  );
}
