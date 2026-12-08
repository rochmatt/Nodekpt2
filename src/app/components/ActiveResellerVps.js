'use client';

/**
 * Active customer VPS list for a reseller line's admin fulfillment page.
 *
 * The per-line "Pending" queue only shows orders still being fulfilled; this
 * shows the DELIVERED fleet (ACTIVE + SUSPENDED) so the operator sees who holds
 * what — IP, hostname, status, renewal date — without leaving for the buyer
 * dashboard. Backend: GET /api/admin/<line>/active.
 *
 * For VPSTTT only, each row also carries bandwidth usage (entered by hand from
 * the order.vpsttt.com panel — that line hands us no API), with an inline form to
 * record it; recording ≥80%/100% warns the buyer. Pass showBandwidth for that.
 *
 * HostHatch rows also carry the supplier's side (`upstream`, `renewal` from the API's
 * billing.next_due + state): a banner and a per-row note say which boxes the buyer has
 * renewed but HostHatch is still waiting to be paid for (or already suspended), with a
 * link to the invoice list on console.hosthatch.com; "Kontrol" opens the buyer's control box
 * (login, power, renewal) for the admin.
 */
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Server, RefreshCw, Activity, AlertTriangle, ChevronDown, ChevronRight, KeyRound, Copy, MonitorDown, Receipt, ExternalLink, Link2, SlidersHorizontal, Play, Square, RotateCcw, Eye, EyeOff, Loader2, CheckCircle2, Disc } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import HostHatchReinstallSection from './HostHatchReinstallSection';
import EscapeToClose from './EscapeToClose';

const inputStyle = { width: '100%', padding: '7px 9px', border: '1px solid #cbd5e1', borderRadius: 7, fontSize: 13, color: '#0f172a', background: '#fff', boxSizing: 'border-box' };
const dt = (v) => (v ? new Date(v).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
// Date + time in WIB, for deadlines the worker acts on to the hour.
const dtWib = (v) => (v ? `${new Date(v).toLocaleString('en-GB', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })} WIB` : '—');

function StatusPill({ status }) {
  const active = status === 'ACTIVE';
  return (
    <span style={{
      fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999,
      background: active ? '#dcfce7' : '#fef3c7', color: active ? '#15803d' : '#b45309',
    }}>{status}</span>
  );
}

/**
 * Why a HostHatch row is SUSPENDED. Only the renewer suspends this line, when the BUYER's
 * monthly renewal to NodeKPT failed on a short wallet — NodeKPT's side, not HostHatch's, so
 * paying HostHatch does not lift it. The box is powered off; a top-up before graceEndsAt
 * brings it back, otherwise the renewer terminates it and cancels the box at HostHatch.
 */
function SuspendNote({ it }) {
  return (
    <div title="Perpanjangan bulanan gagal karena saldo wallet client kurang, jadi VPS dimatikan. Kalau client top-up sebelum batas ini, VPS aktif lagi otomatis. Kalau tidak, layanan dihentikan dan server dibatalkan di HostHatch. Membayar HostHatch tidak mengaktifkan VPS ini."
      style={{ marginTop: 5, fontSize: 11, lineHeight: 1.4, color: '#92400e', maxWidth: 200, whiteSpace: 'normal', cursor: 'help' }}>
      <div style={{ fontWeight: 700 }}>Client belum bayar perpanjangan</div>
      {it.graceEndsAt && <div>Batal otomatis ±{dtWib(it.graceEndsAt)}</div>}
    </div>
  );
}

/** VPSTTT bandwidth cell: bar + %, and an inline "record usage" form. */
function BandwidthCell({ line, item, onSaved }) {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(item.bwUsedGb != null ? String(item.bwUsedGb) : '');
  const [total, setTotal] = useState(item.bwTotalGb != null ? String(item.bwTotalGb) : '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const pct = item.bwPercent;
  const barColor = pct == null ? '#e2e8f0' : pct >= 100 ? '#dc2626' : pct >= 80 ? '#d97706' : '#0d9488';

  async function save() {
    setErr(null);
    const u = Number(used); const t = Number(total);
    if (!(u >= 0) || !(t > 0)) { setErr('Enter used ≥ 0 and total > 0 (GB).'); return; }
    setBusy(true);
    try {
      const r = await api.post(`/api/admin/${line}/${item.id}/bandwidth`, { usedGb: u, totalGb: t });
      setOpen(false);
      onSaved?.(r);
    } catch (e) { setErr(e.message || 'Failed to save.'); }
    finally { setBusy(false); }
  }

  return (
    <div style={{ minWidth: 150 }}>
      {pct == null ? (
        <div style={{ fontSize: 12, color: '#94a3b8' }}>no data</div>
      ) : (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#475569', marginBottom: 3 }}>
            <span>{item.bwUsedGb}/{item.bwTotalGb} GB</span>
            <strong style={{ color: barColor }}>{pct}%</strong>
          </div>
          <div style={{ height: 6, borderRadius: 999, background: '#f1f5f9', overflow: 'hidden' }}>
            <div style={{ width: `${Math.min(100, pct)}%`, height: '100%', background: barColor }} />
          </div>
          {item.bwCheckedAt && <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>updated {dt(item.bwCheckedAt)}</div>}
        </div>
      )}
      {!open ? (
        <button onClick={() => setOpen(true)} style={{ marginTop: 5, fontSize: 11, fontWeight: 600, color: '#0d9488', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
          {pct == null ? 'Record usage' : 'Update'}
        </button>
      ) : (
        <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', gap: 5 }}>
            <input style={{ ...inputStyle, fontSize: 12, padding: '5px 7px' }} placeholder="used GB" value={used} onChange={(e) => setUsed(e.target.value)} disabled={busy} />
            <input style={{ ...inputStyle, fontSize: 12, padding: '5px 7px' }} placeholder="total GB" value={total} onChange={(e) => setTotal(e.target.value)} disabled={busy} />
          </div>
          {err && <div style={{ fontSize: 11, color: '#dc2626' }}>{err}</div>}
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={save} disabled={busy} style={{ fontSize: 12, fontWeight: 700, padding: '5px 10px', borderRadius: 6, border: 'none', background: '#0d9488', color: '#fff', cursor: busy ? 'default' : 'pointer' }}>{busy ? 'Saving…' : 'Save & warn if ≥80%'}</button>
            <button onClick={() => { setOpen(false); setErr(null); }} disabled={busy} style={{ fontSize: 12, fontWeight: 600, padding: '5px 10px', borderRadius: 6, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', cursor: 'pointer' }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

const money = (n, cur) => (n == null ? '' : `${cur === 'EUR' ? '€' : '$'}${Number(n).toFixed(2).replace(/\.00$/, '')}`);
// HostHatch bills each box on its own cycle; `recurring` is per that cycle, not per month.
const HH_CYCLE_LABEL = { monthly: 'bln', quarterly: '3 bln', semiannually: '6 bln', annually: '12 bln', biennially: '24 bln' };
const perCycle = (up) => `/${HH_CYCLE_LABEL[up?.cycle] || 'bln'}`;
const upCost = (up) => (up?.recurring != null ? `${money(up.recurring, up.currency)}${perCycle(up)}` : '');
const NEEDS_PAY = ['due', 'overdue', 'suspended'];
// The renewal invoice is matched by the backend (console API); the list is the fallback, and
// `invoiceLookup` (services/hosthatch/upstreamBilling.js invoiceInfo) says why there is no direct link.
const HH_INVOICES_URL = 'https://console.hosthatch.com/billing/invoices/';
const hhInvoiceHref = (up) => up?.invoice?.url || HH_INVOICES_URL;
const hhInvoiceLabel = (up) => {
  if (up?.invoice) return `Invoice HostHatch #${up.invoice.id}`;
  if (up?.invoiceLookup === 'not_issued') return `Invoice HostHatch belum terbit${up.invoiceExpectedOn ? ` (±${dt(up.invoiceExpectedOn)})` : ''}`;
  if (up?.invoiceLookup === 'not_found') return 'Invoice server ini tidak ditemukan · daftar invoice HostHatch';
  return 'Daftar invoice HostHatch';
};
const HH_INVOICE_TITLE = {
  not_issued: 'HostHatch belum menerbitkan invoice perpanjangan server ini (biasanya terbit 14 hari sebelum jatuh tempo). Link ini membuka daftar invoice HostHatch.',
  not_found: 'Tidak ada invoice HostHatch belum-dibayar yang menyebut server ini, padahal biasanya sudah terbit. Link ini membuka daftar invoice HostHatch: cek manual.',
};
const hhInvoiceTitle = (up) => (up?.invoice
  ? `Buka invoice perpanjangan server ini di HostHatch (#${up.invoice.id})`
  : HH_INVOICE_TITLE[up?.invoiceLookup] || 'Data invoice HostHatch tidak terbaca, jadi invoice server ini tidak bisa dicari. Link ini membuka daftar invoice HostHatch.');

/** The supplier's side of one row: paid up to when, and what the operator must do. */
function UpstreamNote({ it, onLink, linking }) {
  const r = it.renewal;
  const up = it.upstream;
  if (!r) return null;
  const base = { marginTop: 5, display: 'inline-flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', fontSize: 11, fontWeight: 600, borderRadius: 6, padding: '3px 7px', lineHeight: 1.35, whiteSpace: 'normal', maxWidth: 260 };
  const payLink = up?.panelUrl && (
    <a href={hhInvoiceHref(up)} title={hhInvoiceTitle(up)} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'inherit', fontWeight: 800, textDecoration: 'underline', textUnderlineOffset: 2 }}>
      {hhInvoiceLabel(up)} <ExternalLink size={10} />
    </a>
  );
  const linkBtn = up && up.matchedBy !== 'id' && !it.hhServerId && (
    <button type="button" onClick={() => onLink(it, up)} disabled={linking}
      title={`Server HostHatch #${up.id} cocok dengan VPS ini lewat ${up.matchedBy === 'ip' ? 'IP' : 'hostname'} — simpan supaya tombol power aktif`}
      style={{ marginTop: 5, display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: '#1e40af', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 6, padding: '3px 7px', cursor: linking ? 'default' : 'pointer' }}>
      <Link2 size={11} /> Tautkan server #{up.id}
    </button>
  );
  let note = null;
  if (r.state === 'suspended') {
    note = <span style={{ ...base, color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca' }}><AlertTriangle size={11} /> Client sudah bayar s/d {dt(it.currentPeriodEnd)} · Disuspend HostHatch (tagihan {dt(up?.nextDue)} belum dibayar) · {payLink}</span>;
  } else if (r.state === 'lapsed') {
    // HostHatch suspended its own unpaid invoice, but the client has not paid us past it
    // either — nothing to pay at HostHatch until the client pays (no pay link on purpose).
    note = <span style={{ ...base, color: '#475569', background: '#f8fafc', border: '1px solid #e2e8f0' }}><AlertTriangle size={11} /> Disuspend HostHatch · client juga belum bayar, jangan bayar HostHatch dulu</span>;
  } else if (r.state === 'overdue' || r.state === 'due') {
    const late = r.state === 'overdue';
    note = (
      <span style={{ ...base, color: late ? '#b91c1c' : '#92400e', background: late ? '#fef2f2' : '#fffbeb', border: `1px solid ${late ? '#fecaca' : '#fde68a'}` }}>
        <AlertTriangle size={11} /> Client sudah bayar s/d {dt(it.currentPeriodEnd)} · HostHatch {late ? 'lewat jatuh tempo' : 'jatuh tempo'} {dt(up?.nextDue)}{up?.recurring != null ? ` (${upCost(up)})` : ''} · {payLink}
      </span>
    );
  } else if (r.state === 'ok' && up) {
    note = <span style={{ ...base, flexWrap: 'nowrap', whiteSpace: 'nowrap', maxWidth: 'none', fontWeight: 500, color: '#047857', background: 'none', padding: 0 }}><CheckCircle2 size={11} style={{ flexShrink: 0 }} /> HostHatch lunas s/d {dt(up.nextDue)}{up.cycle && up.cycle !== 'monthly' ? ` · per ${HH_CYCLE_LABEL[up.cycle] || up.cycle}` : ''}</span>;
  } else if (r.state === 'unlinked') {
    note = <span style={{ ...base, whiteSpace: 'nowrap', maxWidth: 'none', fontWeight: 500, color: '#64748b', background: 'none', padding: 0 }}>Tidak ditemukan di HostHatch</span>;
  }
  return <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>{note}{linkBtn}</div>;
}

/** Top-of-list reminder: every box the buyer renewed that HostHatch still waits for. */
// The box's latest plan upgrade (backend services/hosthatch/upgrade.js): where it stands at HostHatch and the
// admin's actions. A finished or refunded one stays visible for a week (`visible`, set by the backend).
const UPGRADE_LABEL = {
  QUEUED: 'menunggu dipesan ke HostHatch', READY: 'selesai di HostHatch, menunggu buyer reboot', REBOOTING: 'sedang reboot',
  DONE: 'selesai', REFUNDED: 'dibatalkan, buyer di-refund', ATTENTION: 'perlu dicek admin',
};
function UpgradeNote({ it, onDone }) {
  const { addToast } = useToast();
  const [busy, setBusy] = useState(false);
  const u = it.upgrade;
  if (!u?.visible) return null;
  async function act(op) {
    if (op === 'refund' && !window.confirm(`Refund Rp ${Number(u.amount || 0).toLocaleString('id-ID')} ke wallet buyer dan tutup upgrade ini?${u.orderId ? ` Order HostHatch #${u.orderId} jangan dibayar; minta support HostHatch membatalkannya.` : ''}`)) return;
    setBusy(true);
    try { await api.post(`/api/admin/hosthatch/${it.id}/upgrade/${op}`, op === 'refund' ? { confirm: true } : {}); addToast('Upgrade diperbarui', 'success'); onDone?.(); }
    catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(false); }
  }
  const tone = u.status === 'ATTENTION' || (u.status === 'ORDERED' && u.orderStatus === 'awaiting_payment')
    ? { color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a' }
    : { color: '#1e3a8a', background: '#eff6ff', border: '1px solid #bfdbfe' };
  const label = u.status === 'ORDERED'
    ? (u.orderStatus === 'awaiting_payment' ? 'menunggu invoice HostHatch dibayar' : `order #${u.orderId}: ${u.orderStatus || 'diproses'}`)
    : UPGRADE_LABEL[u.status] || u.status;
  const btn = { fontSize: 11, fontWeight: 700, borderRadius: 6, padding: '2px 7px', cursor: busy ? 'default' : 'pointer', background: '#fff', border: '1px solid #cbd5e1', color: '#0f172a' };
  return (
    <div style={{ marginTop: 5, display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start', minWidth: 220, maxWidth: 300, whiteSpace: 'normal', fontSize: 11, fontWeight: 600, lineHeight: 1.35, borderRadius: 6, padding: '4px 7px', ...tone }}>
      <span>Upgrade {u.fromName} → {u.toName} ({u.invoiceNumber}, Rp {Number(u.amount || 0).toLocaleString('id-ID')}): {label}</span>
      {u.hhInvoice?.url && u.status === 'ORDERED' && (
        <a href={u.hhInvoice.url} target="_blank" rel="noreferrer" style={{ color: 'inherit', fontWeight: 800, textDecoration: 'underline', textUnderlineOffset: 2 }}>
          Invoice HostHatch #{u.hhInvoice.id}{u.hhInvoice.total ? ` (${u.hhInvoice.total} ${u.hhInvoice.currency || ''})` : ''} <ExternalLink size={10} />
        </a>
      )}
      {(u.error || u.refundReason || u.lastError) && <span style={{ fontWeight: 500 }}>{u.error || u.refundReason || u.lastError}</span>}
      {(u.canReboot || u.canRetry || u.canRefund) && (
        <span style={{ display: 'inline-flex', gap: 5, flexWrap: 'wrap' }}>
          {u.canReboot && <button type="button" disabled={busy} style={btn} onClick={() => act('reboot')} title="Reboot lewat API HostHatch untuk menerapkan paket baru (restart paksa)">Reboot</button>}
          {u.canRetry && <button type="button" disabled={busy} style={btn} onClick={() => act('retry')}>Coba lagi</button>}
          {u.canRefund && <button type="button" disabled={busy} style={btn} onClick={() => act('refund')}>Refund</button>}
        </span>
      )}
    </div>
  );
}

function UpstreamBanner({ items }) {
  const todo = (items || []).filter((it) => NEEDS_PAY.includes(it.renewal?.state))
    .sort((a, b) => NEEDS_PAY.indexOf(b.renewal.state) - NEEDS_PAY.indexOf(a.renewal.state));
  if (!todo.length) return null;
  const urgent = todo.some((it) => it.renewal.state !== 'due');
  return (
    <div role="status" style={{ margin: '12px 16px 0', padding: '11px 13px', borderRadius: 10, background: urgent ? '#fef2f2' : '#fffbeb', border: `1px solid ${urgent ? '#fecaca' : '#fde68a'}`, color: urgent ? '#7f1d1d' : '#78350f', fontSize: 13 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 800, marginBottom: 6 }}>
        <AlertTriangle size={15} /> {todo.length} VPS sudah dibayar client, tapi HostHatch belum dibayar
      </div>
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 5 }}>
        {todo.map((it) => (
          <li key={it.id} style={{ lineHeight: 1.45 }}>
            <b style={{ fontFamily: 'var(--font-mono)' }}>{it.orderNumber || it.id.slice(0, 8)}</b>
            {' '}({it.ip || it.hostname || '—'}) — client sudah bayar s/d <b>{dt(it.currentPeriodEnd)}</b>, {it.renewal.state === 'suspended'
              ? <>HostHatch baru dibayar s/d {dt(it.upstream?.nextDue)} dan sudah <b>disuspend</b>.</>
              : <>HostHatch {it.renewal.state === 'overdue' ? 'lewat jatuh tempo' : 'jatuh tempo'} <b>{dt(it.upstream?.nextDue)}</b>{it.upstream?.recurring != null ? ` (${upCost(it.upstream)})` : ''}.</>}
            {' '}{it.upstream?.panelUrl && (
              <a href={hhInvoiceHref(it.upstream)} title={hhInvoiceTitle(it.upstream)} target="_blank" rel="noreferrer" style={{ color: 'inherit', fontWeight: 800, textDecoration: 'underline', textUnderlineOffset: 2, whiteSpace: 'nowrap' }}>
                {hhInvoiceLabel(it.upstream)} <ExternalLink size={11} style={{ verticalAlign: -1 }} />
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ActiveResellerVps({ line, showBandwidth = false }) {
  const { addToast } = useToast();
  const [items, setItems] = useState(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(true);
  const [resendFor, setResendFor] = useState(null); // VPS whose login is being (re)sent
  const [convertFor, setConvertFor] = useState(null); // hosthatch Windows re-convert (after reinstall)
  const [controlFor, setControlFor] = useState(null); // hosthatch control box (the buyer's view)
  const [linking, setLinking] = useState(false);
  const [upstreamError, setUpstreamError] = useState(null);

  // Refresh button (event handler — flipping loading synchronously is fine here).
  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get(`/api/admin/${line}/active?fresh=1`); setItems(r.items || []); setUpstreamError(r.upstreamError || null); }
    catch { setItems([]); }
    finally { setLoading(false); }
  }, [line]);

  async function linkUpstream(it, up) {
    if (!window.confirm(`Tautkan ${it.orderNumber || it.id.slice(0, 8)} (${it.ip || '—'}) ke server HostHatch #${up.id} (${up.hostname || 'cocok lewat ' + up.matchedBy})?\n\nSetelah ditautkan, tombol power di dashboard buyer dan di kotak Kontrol admin langsung aktif.`)) return;
    setLinking(true);
    try {
      await api.post(`/api/admin/${line}/${it.id}/link-upstream`, { serverId: up.id });
      addToast(`Tertaut ke server HostHatch #${up.id}.`, 'success');
      load();
    } catch (e) { addToast(e.message || 'Gagal menautkan server.', 'error'); }
    finally { setLinking(false); }
  }

  // Initial fetch: state is set only inside .then/.catch (after the await, never
  // synchronously during the effect run) so react-hooks/set-state-in-effect stays
  // happy. `loading` already starts true, so the first spinner shows regardless.
  useEffect(() => {
    let alive = true;
    api.get(`/api/admin/${line}/active`)
      .then((r) => { if (alive) { setItems(r.items || []); setUpstreamError(r.upstreamError || null); setLoading(false); } })
      .catch(() => { if (alive) { setItems([]); setLoading(false); } });
    return () => { alive = false; };
  }, [line]);

  const count = items?.length ?? 0;

  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, marginTop: 20, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '12px 16px', borderBottom: open ? '1px solid #e2e8f0' : 'none' }}>
        <button onClick={() => setOpen((v) => !v)} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', cursor: 'pointer', fontSize: 15, fontWeight: 700, color: '#0f172a', padding: 0, textAlign: 'left', minWidth: 0 }}>
          {open ? <ChevronDown size={17} style={{ flexShrink: 0 }} /> : <ChevronRight size={17} style={{ flexShrink: 0 }} />}
          <Server size={16} style={{ flexShrink: 0 }} /> <span>Active customer VPS <span style={{ fontSize: 13, color: '#64748b', fontWeight: 600, whiteSpace: 'nowrap' }}>({count})</span></span>
        </button>
        <button onClick={() => load()} disabled={loading} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 600, color: '#475569', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 7, padding: '5px 10px', cursor: loading ? 'default' : 'pointer' }}>
          <RefreshCw size={13} style={loading ? { animation: 'spin 1s linear infinite' } : undefined} /> Refresh
        </button>
      </div>

      {open && line === 'hosthatch' && <UpstreamBanner items={items} />}
      {open && upstreamError && (
        <div style={{ margin: '12px 16px 0', fontSize: 12, color: '#92400e' }}>Data tagihan HostHatch tidak terbaca: {upstreamError}</div>
      )}
      {open && (
        loading && !items ? (
          <div style={{ padding: 20, color: '#94a3b8', fontSize: 13 }}>Loading…</div>
        ) : count === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8', fontSize: 13, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <Activity size={22} strokeWidth={1.5} /> No active customer VPS on this line yet.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: showBandwidth ? 900 : 720 }}>
              <thead>
                <tr style={{ textAlign: 'left', color: '#64748b', fontSize: 12, background: '#f8fafc' }}>
                  <th style={{ padding: '9px 12px', fontWeight: 600 }}>Order</th>
                  <th style={{ padding: '9px 12px', fontWeight: 600 }}>Buyer</th>
                  <th style={{ padding: '9px 12px', fontWeight: 600 }}>IP</th>
                  <th style={{ padding: '9px 12px', fontWeight: 600 }}>Hostname</th>
                  <th style={{ padding: '9px 12px', fontWeight: 600 }}>Status</th>
                  <th style={{ padding: '9px 12px', fontWeight: 600 }}>Renews</th>
                  {showBandwidth && <th style={{ padding: '9px 12px', fontWeight: 600 }}>Bandwidth</th>}
                  <th style={{ padding: '9px 12px', fontWeight: 600 }} />
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it.id} style={{ borderTop: '1px solid #f1f5f9', verticalAlign: 'top' }}>
                    <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap' }}>{it.orderNumber || it.id.slice(0, 8)}</td>
                    <td style={{ padding: '10px 12px' }}>
                      <div style={{ color: '#0f172a' }}>{it.buyer?.name || '—'}</div>
                      <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{it.buyer?.email || ''}</div>
                    </td>
                    <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', color: '#334155' }}>{it.ip || '—'}</td>
                    <td style={{ padding: '10px 12px', color: '#334155' }}>
                      <div>{it.hostname || '—'}</div>
                      {it.winPassword && (
                        <div style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 5, padding: '2px 6px' }} title="Password Administrator (Windows)">
                          <KeyRound size={10} style={{ color: '#065f46', flexShrink: 0 }} />
                          <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#065f46', userSelect: 'all' }}>{it.winPassword}</code>
                          <button type="button" onClick={() => { navigator.clipboard?.writeText(it.winPassword); addToast('Password disalin', 'success'); }} title="Salin password" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#065f46', padding: 0, display: 'inline-flex' }}><Copy size={11} /></button>
                        </div>
                      )}
                      {it.lastError && it.lastError.includes('⚠') && (
                        <div title={it.lastError} style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10.5, fontWeight: 700, color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 5, padding: '2px 6px', cursor: 'help' }}>
                          <AlertTriangle size={10} style={{ flexShrink: 0 }} /> Inject NTFS gagal — cek konsol
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <StatusPill status={it.status} />
                      {line === 'hosthatch' && it.status === 'SUSPENDED' && <SuspendNote it={it} />}
                    </td>
                    <td style={{ padding: '10px 12px', color: 'var(--text-muted-strong)', whiteSpace: 'nowrap' }}>
                      {dt(it.currentPeriodEnd)}
                      {Number(it.termMonths) > 1 && (
                        <span title={`Client membeli term ${it.termMonths} bulan: perpanjangan berikutnya juga ${it.termMonths} bulan (Rp ${Number(it.termPriceIdr || 0).toLocaleString('id-ID')})`}
                          style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 700, color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 5, padding: '1px 5px' }}>
                          {it.termMonths} bln
                        </span>
                      )}
                      {line === 'hosthatch' && <UpstreamNote it={it} onLink={linkUpstream} linking={linking} />}
                      {line === 'hosthatch' && it.upgrade && <UpgradeNote it={it} onDone={load} />}
                    </td>
                    {showBandwidth && (
                      <td style={{ padding: '10px 12px' }}>
                        <BandwidthCell line={line} item={it} onSaved={load} />
                      </td>
                    )}
                    <td style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {(line === 'hosthatch' || line === 'webhorizon') && (
                        <button type="button" onClick={() => setControlFor(it)} title={line === 'webhorizon' ? 'Kotak kontrol VPS seperti yang dilihat buyer (login, status daya, power, reinstall, reset password)' : 'Kotak kontrol VPS seperti yang dilihat buyer (login, power, perpanjangan)'}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, color: '#fff', background: '#0f766e', border: '1px solid #0f766e', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', marginRight: 6 }}>
                          <SlidersHorizontal size={13} /> Kontrol
                        </button>
                      )}
                      {(it.orderNumber || it.orderId) && (
                        <Link href={`/admin/orders/invoice/${it.orderNumber || it.orderId}`} title="Lihat invoice order ini"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: '#4338ca', background: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', marginRight: 6, textDecoration: 'none' }}>
                          <Receipt size={13} /> Invoice
                        </Link>
                      )}
                      {line === 'hosthatch' && (
                        <button onClick={() => setConvertFor(it)}
                          title={it.isWindows
                            ? 'Convert ulang Ubuntu → Windows (setelah reinstall). Butuh IP + root password Ubuntu.'
                            : 'Ganti OS Linux → Windows: reinstall box ke Ubuntu dulu di panel HostHatch, lalu isi IP + root password.'}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: '#1e40af', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 7, padding: '5px 9px', cursor: 'pointer', marginRight: 6 }}>
                          <MonitorDown size={13} /> {it.isWindows ? 'Convert ke Windows' : 'Ganti ke Windows'}
                        </button>
                      )}
                      <button onClick={() => setResendFor(it)} title="Kirim / perbarui data login ke buyer (mis. setelah reinstall)"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: '#0d9488', background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 7, padding: '5px 9px', cursor: 'pointer' }}>
                        <KeyRound size={13} /> Kirim login
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {resendFor && (
        <ResendLoginModal key={resendFor.id} line={line} item={resendFor}
          onClose={() => setResendFor(null)} onDone={() => { setResendFor(null); load(); }} />
      )}
      {convertFor && (
        <ConvertWindowsModal key={convertFor.id} item={convertFor}
          onClose={() => setConvertFor(null)} onDone={() => { setConvertFor(null); load(); }} />
      )}
      {controlFor && (
        <ControlModal key={controlFor.id} line={line} item={controlFor} onClose={() => setControlFor(null)} onLinked={load} />
      )}
    </div>
  );
}

/**
 * Modal to (re)send a VPS's login details to the buyer — the tool for handing over
 * new credentials after a reinstall, since the delivery form only exists while the
 * order is still pending. Any field left blank is kept as-is; only what you type is
 * updated. Posts to /api/admin/<line>/<id>/resend-login, which updates credentials
 * (never status/billing) and notifies the buyer.
 */
function ResendLoginModal({ line, item, onClose, onDone }) {
  // Seeded from `item` at mount; the parent remounts this via `key={item.id}` for a
  // new VPS, so no reset-in-effect is needed (that would trip set-state-in-effect).
  const [ip, setIp] = useState(item.ip || '');
  const [ipv6, setIpv6] = useState(item.ipv6 || '');
  const [password, setPassword] = useState('');
  const [hostname, setHostname] = useState(item.hostname || '');
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();

  // Escape-to-close only — never touches state, so it stays effect-safe.
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const nothing = !ip.trim() && !ipv6.trim() && !password && !hostname.trim();

  async function submit() {
    if (nothing || busy) return;
    setBusy(true);
    try {
      const r = await api.post(`/api/admin/${line}/${item.id}/resend-login`, {
        ip: ip.trim() || undefined, ipv6: ipv6.trim() || undefined,
        password: password || undefined, hostname: hostname.trim() || undefined,
      });
      addToast(`Data login terkirim ke buyer${r.passwordChanged ? ' (password baru)' : ''}.`, 'success');
      onDone?.();
    } catch (e) { addToast(e.message || 'Gagal mengirim data login.', 'error'); }
    finally { setBusy(false); }
  }

  const field = { width: '100%', boxSizing: 'border-box', padding: '9px 11px', fontSize: 13, border: '1px solid #cbd5e1', borderRadius: 8, color: '#0f172a', outline: 'none' };
  const lbl = { display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 5 };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <EscapeToClose onClose={() => !busy && onClose()} />
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" style={{ width: '100%', maxWidth: 440, background: '#fff', borderRadius: 16, overflow: 'hidden', boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '18px 18px 0' }}>
          <div style={{ width: 42, height: 42, borderRadius: 11, flexShrink: 0, background: '#f0fdfa', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <KeyRound size={20} color="#0d9488" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', color: '#64748b', textTransform: 'uppercase' }}>{item.orderNumber || item.id.slice(0, 8)}</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>Kirim data login ke buyer</div>
          </div>
          <button onClick={onClose} disabled={busy} aria-label="Tutup" style={{ border: 'none', background: '#f1f5f9', color: '#475569', cursor: busy ? 'not-allowed' : 'pointer', padding: 6, borderRadius: 8 }}>✕</button>
        </div>
        <div style={{ padding: '14px 18px 0' }}>
          <p style={{ fontSize: 12.5, color: '#64748b', lineHeight: 1.5, margin: '0 0 14px' }}>
            Untuk mengirim credential baru setelah reinstall. Kolom yang dikosongkan tetap seperti sebelumnya — isi hanya yang berubah. Buyer diberi tahu otomatis.
          </p>
          <div style={{ display: 'grid', gap: 11 }}>
            <div><label style={lbl}>IP</label><input style={field} value={ip} onChange={(e) => setIp(e.target.value)} disabled={busy} placeholder="103.167.151.86" /></div>
            <div><label style={lbl}>Root password baru <span style={{ fontWeight: 400, color: '#94a3b8' }}>(kosongkan jika tidak berubah)</span></label><input style={field} value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} placeholder="password root dari panel" /></div>
            <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 11 }}>
              <div><label style={lbl}>Hostname</label><input style={field} value={hostname} onChange={(e) => setHostname(e.target.value)} disabled={busy} /></div>
              <div><label style={lbl}>IPv6 <span style={{ fontWeight: 400, color: '#94a3b8' }}>(opsional)</span></label><input style={field} value={ipv6} onChange={(e) => setIpv6(e.target.value)} disabled={busy} /></div>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, padding: '16px 18px 18px' }}>
          <button onClick={onClose} disabled={busy} style={{ flex: 1, padding: '10px 14px', borderRadius: 9, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: 14, fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer' }}>Batal</button>
          <button onClick={submit} disabled={busy || nothing} style={{ flex: 1.6, padding: '10px 14px', borderRadius: 9, border: 'none', background: nothing ? '#99f6e4' : '#0d9488', color: '#fff', fontSize: 13.5, fontWeight: 700, cursor: busy || nothing ? 'not-allowed' : 'pointer' }}>
            {busy ? 'Mengirim…' : 'Kirim ke buyer'}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Re-convert a delivered HostHatch VPS Ubuntu→Windows (after the owner reinstalled
 * Ubuntu on a botched box). Uses the PROVEN rampivot path (POST convert-windows),
 * not the standalone /winstaller "Live" mode. Collects the current IP (prefilled)
 * + the Ubuntu root password (panel-only) + optional hostname. No backdrop-close.
 */
const WIN_EDITIONS = [
  { id: 'win-2022', label: 'Windows Server 2022' },
  { id: 'win-2019', label: 'Windows Server 2019' },
];

function ConvertWindowsModal({ item, onClose, onDone }) {
  const [ip, setIp] = useState(item.ip || '');
  // A Linux order is switched to the chosen edition by the server (recorded on the service once
  // SSH is verified); a Windows order defaults to the edition it already has.
  const [edition, setEdition] = useState(WIN_EDITIONS.some((e) => e.id === String(item.os || '').toLowerCase()) ? String(item.os).toLowerCase() : 'win-2022');
  const editionLabel = WIN_EDITIONS.find((e) => e.id === edition)?.label || edition;
  const [rootPassword, setRootPassword] = useState('');
  const [hostname, setHostname] = useState(item.hostname || '');
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const canGo = !!(ip.trim() && rootPassword && !busy);

  async function submit() {
    if (!canGo) return;
    if (!window.confirm(`Konversi ${item.orderNumber || item.id.slice(0, 8)} (${ip}) Ubuntu → ${editionLabel}?${item.isWindows ? '' : `\nOS order diganti dari ${item.os || 'Linux'} ke ${editionLabel}.`}\n\nDESTRUKTIF (dd, ~10 menit). Pastikan box SUDAH di-reinstall ke Ubuntu, dan IP + root password benar.`)) return;
    setBusy(true);
    try {
      const r = await api.post(`/api/admin/hosthatch/${item.id}/convert-windows`, {
        ip: ip.trim(), rootPassword, hostname: hostname.trim() || undefined, os: edition,
      });
      addToast(`Konversi dimulai. Password Administrator: ${r.adminPassword || '(lihat kartu)'}`, 'success');
      onDone?.();
    } catch (e) { addToast(e.message || 'Gagal memulai konversi Windows.', 'error'); setBusy(false); }
  }

  const field = { width: '100%', boxSizing: 'border-box', padding: '9px 11px', fontSize: 13, border: '1px solid #cbd5e1', borderRadius: 8, color: '#0f172a', outline: 'none' };
  const lbl = { display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 5 };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div role="dialog" aria-modal="true" style={{ width: '100%', maxWidth: 440, background: '#fff', borderRadius: 16, overflow: 'hidden', boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '18px 18px 0' }}>
          <div style={{ width: 42, height: 42, borderRadius: 11, flexShrink: 0, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <MonitorDown size={20} color="#1e40af" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', color: '#64748b', textTransform: 'uppercase' }}>{item.orderNumber || item.id.slice(0, 8)}</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>{item.isWindows ? 'Convert ulang ke Windows' : 'Ganti OS ke Windows'}</div>
          </div>
          <button onClick={onClose} disabled={busy} aria-label="Tutup" style={{ border: 'none', background: '#f1f5f9', color: '#475569', cursor: busy ? 'not-allowed' : 'pointer', padding: 6, borderRadius: 8 }}>✕</button>
        </div>
        <div style={{ padding: '14px 18px 0' }}>
          <p style={{ fontSize: 12.5, color: '#64748b', lineHeight: 1.5, margin: '0 0 14px' }}>
            Untuk box yang sudah di-reinstall ke Ubuntu. Sistem SSH ke root Ubuntu lalu dd Ubuntu → Windows (RAM-pivot) + set password + RDP. Destruktif (~10 menit).
            {' '}Selesai konversi, login <b>Administrator</b> + password baru otomatis dikirim ke dashboard VPS buyer.
          </p>
          {!item.isWindows && (
            <p style={{ fontSize: 12.5, color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, lineHeight: 1.5, padding: '8px 10px', margin: '0 0 14px' }}>
              Order ini dipesan dengan <b>{item.os || 'Linux'}</b> — OS-nya diganti ke edisi Windows di bawah. Biaya install Windows tidak ditagih otomatis (pakai Invoice Manual bila perlu).
            </p>
          )}
          <div style={{ display: 'grid', gap: 11 }}>
            <div>
              <label style={lbl} htmlFor="hh-win-edition">Edisi Windows</label>
              <select id="hh-win-edition" style={field} value={edition} onChange={(e) => setEdition(e.target.value)} disabled={busy}>
                {WIN_EDITIONS.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
              </select>
            </div>
            <div><label style={lbl}>IP publik</label><input style={field} value={ip} onChange={(e) => setIp(e.target.value)} disabled={busy} placeholder="85.155.180.88" /></div>
            <div><label style={lbl}>Root password VM Ubuntu <span style={{ fontWeight: 400, color: '#94a3b8' }}>(dari panel HostHatch)</span></label><input style={field} value={rootPassword} onChange={(e) => setRootPassword(e.target.value)} disabled={busy} placeholder="password root Ubuntu" /></div>
            <div><label style={lbl}>Hostname <span style={{ fontWeight: 400, color: '#94a3b8' }}>(opsional)</span></label><input style={field} value={hostname} onChange={(e) => setHostname(e.target.value)} disabled={busy} /></div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, padding: '16px 18px 18px' }}>
          <button onClick={onClose} disabled={busy} style={{ flex: 1, padding: '10px 14px', borderRadius: 9, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: 14, fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer' }}>Batal</button>
          <button onClick={submit} disabled={!canGo} style={{ flex: 1.6, padding: '10px 14px', borderRadius: 9, border: 'none', background: canGo ? '#1e40af' : '#bfdbfe', color: '#fff', fontSize: 13.5, fontWeight: 700, cursor: canGo ? 'pointer' : 'not-allowed' }}>
            {busy ? 'Memulai…' : 'Convert ke Windows'}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * The buyer's VPS control box, for the admin: hostname + live power state, login
 * (user + password with reveal/copy), Boot / Restart / Shutdown through the admin power
 * endpoint, and the renewal picture (buyer paid up to vs HostHatch paid up to). Opened
 * from "Kontrol" on a HostHatch row. No backdrop-close (Esc or ✕ only).
 */
const POWER_LABEL = { online: 'Online', running: 'Online', offline: 'Mati', stopped: 'Mati', suspended: 'Disuspend', installing: 'Install…' };

const PROVIDER = { hosthatch: 'HostHatch', webhorizon: 'WebHorizon' };

function ControlModal({ line, item, onClose, onLinked }) {
  const { addToast } = useToast();
  const provider = PROVIDER[line] || line;
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(null); // power action in flight
  const [show, setShow] = useState(false);

  const fetchControl = useCallback(() => api.get(`/api/admin/${line}/${item.id}/control`), [line, item.id]);
  useEffect(() => {
    let alive = true;
    fetchControl().then((r) => { if (alive) setD(r); }).catch((e) => { if (alive) setErr(e.message || 'Gagal memuat.'); });
    return () => { alive = false; };
  }, [fetchControl]);

  async function power(action) {
    const name = { boot: 'menyalakan', reboot: 'me-restart', shutdown: 'mematikan' }[action];
    if (action !== 'boot' && !window.confirm(`Yakin ${name} VPS ${d?.orderNumber || ''} (${d?.ip || ''})? Buyer ikut terdampak.`)) return;
    setBusy(action);
    try {
      await api.post(`/api/admin/${line}/${item.id}/power`, { action });
      addToast(`Perintah ${name} terkirim ke ${provider}.`, 'success');
      setTimeout(() => { fetchControl().then(setD).catch(() => {}); }, 4000);
    } catch (e) { addToast(e.message || 'Aksi power gagal.', 'error'); }
    finally { setBusy(null); }
  }

  const st = String(d?.power || '').toLowerCase();
  const stTone = st === 'online' || st === 'running' ? ['#dcfce7', '#166534'] : st === 'suspended' ? ['#fee2e2', '#991b1b'] : st ? ['#f1f5f9', '#334155'] : ['#fef3c7', '#92400e'];
  const row = { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, fontSize: 13, color: '#334155' };
  const key = { color: '#64748b', fontWeight: 600, minWidth: 74 };
  const code = { fontFamily: 'var(--font-mono)', fontSize: 12.5, color: '#0f172a', overflowWrap: 'anywhere' };
  const pbtn = (bg, bd, fg) => ({ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 700, padding: '7px 12px', borderRadius: 7, cursor: busy || !d?.canControl ? 'default' : 'pointer', background: bg, border: `1px solid ${bd}`, color: fg, opacity: !d?.canControl ? 0.5 : 1 });
  const r = d?.renewal;
  const up = d?.upstream;
  const needsPay = r && NEEDS_PAY.includes(r.state);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <EscapeToClose onClose={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Kontrol VPS" style={{ width: '100%', maxWidth: 480, maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', background: '#fff', borderRadius: 16, boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 11, padding: '18px 18px 0' }}>
          <div style={{ width: 42, height: 42, borderRadius: 11, flexShrink: 0, background: '#f0fdfa', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Server size={20} color="#0f766e" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', color: '#64748b', textTransform: 'uppercase' }}>{item.orderNumber || item.id.slice(0, 8)} · tampilan buyer</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', overflowWrap: 'anywhere' }}>{d?.hostname || item.hostname || 'VPS'}</div>
            {d?.buyer && <div style={{ fontSize: 12, color: '#64748b' }}>{d.buyer.name} · {d.buyer.email}</div>}
          </div>
          <button onClick={onClose} aria-label="Tutup" style={{ border: 'none', background: '#f1f5f9', color: '#475569', cursor: 'pointer', padding: 6, borderRadius: 8 }}>✕</button>
        </div>

        <div style={{ padding: '14px 18px 18px', display: 'grid', gap: 14 }}>
          {err && <div style={{ fontSize: 13, color: '#b91c1c' }}>{err}</div>}
          {!d && !err && <div style={{ fontSize: 13, color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: 6 }}><Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> Memuat status dari {provider}…</div>}
          {d && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: stTone[0], color: stTone[1] }}>
                  {d.power ? (POWER_LABEL[st] || d.power) : (line === 'webhorizon' ? d.vfServerId : d.hhServerId) ? 'Status tidak terbaca' : `Belum tertaut ke ${provider}`}
                  {line === 'hosthatch' && d.power && !d.hhServerId ? ' · belum tertaut' : ''}
                </span>
                <span style={{ fontSize: 12, color: '#64748b' }}>{d.productName || d.planCode}{d.location ? ` · ${d.location}` : ''}</span>
              </div>

              <div style={{ display: 'grid', gap: 7, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '11px 12px' }}>
                <div style={row}><span style={key}>IP</span><code style={code}>{d.ip || '—'}</code></div>
                {d.ipv6 && <div style={row}><span style={key}>IPv6</span><code style={code}>{d.ipv6}</code></div>}
                <div style={row}><span style={key}>User</span><code style={code}>{d.loginUsername}</code></div>
                <div style={row}>
                  <span style={key}>Password</span>
                  {d.password ? (
                    <>
                      <code style={code}>{show ? d.password : '••••••••••'}</code>
                      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#0f766e', display: 'inline-flex', padding: 0 }}>{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>
                      <button type="button" onClick={() => { navigator.clipboard?.writeText(d.password); addToast('Password disalin', 'success'); }} aria-label="Salin password" style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#0f766e', display: 'inline-flex', padding: 0 }}><Copy size={14} /></button>
                    </>
                  ) : <span style={{ color: '#94a3b8' }}>tidak tersimpan</span>}
                </div>
                {d.os && <div style={row}><span style={key}>OS</span><span>{d.os}</span></div>}
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 7 }}>Power</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button type="button" disabled={!!busy || !d.canControl} onClick={() => power('boot')} style={pbtn('#ecfdf5', '#a7f3d0', '#047857')}>{busy === 'boot' ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <Play size={13} />} Nyalakan</button>
                  <button type="button" disabled={!!busy || !d.canControl} onClick={() => power('reboot')} style={pbtn('#eff6ff', '#bfdbfe', '#1d4ed8')}>{busy === 'reboot' ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <RotateCcw size={13} />} Restart</button>
                  <button type="button" disabled={!!busy || !d.canControl} onClick={() => power('shutdown')} style={pbtn('#fef2f2', '#fecaca', '#b91c1c')}>{busy === 'shutdown' ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <Square size={13} />} Matikan</button>
                </div>
                {!d.canControl && (
                  <p style={{ margin: '7px 0 0', fontSize: 12, color: '#92400e' }}>
                    {d.status !== 'ACTIVE' ? 'Tombol power hanya untuk VPS ACTIVE.'
                      : line === 'webhorizon'
                        ? (['BUILDING', 'RESETTING', 'NEEDS_ATTENTION'].includes(d.reinstall?.status) ? 'Reinstall sedang berjalan atau perlu tindakan — tombol power kembali setelah selesai.' : 'Server ID VirtFusion belum diisi untuk VPS ini, jadi tombol power mati (juga di dashboard buyer).')
                        : 'Server HostHatch belum tertaut ke VPS ini, jadi tombol power mati (juga di dashboard buyer). Pakai tombol "Tautkan server" di kolom Renews.'}
                  </p>
                )}
                {d.powerError && <p style={{ margin: '7px 0 0', fontSize: 12, color: '#b91c1c' }}>Status power tidak terbaca: {d.powerError}</p>}
              </div>

              <div style={{ display: 'grid', gap: 5, fontSize: 13, color: '#334155', borderTop: '1px solid #f1f5f9', paddingTop: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span style={{ color: '#64748b' }}>Dibayar client s/d</span><b>{dt(d.currentPeriodEnd)}</b></div>
                {line === 'hosthatch' && <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span style={{ color: '#64748b' }}>Dibayar ke HostHatch s/d</span><b style={{ color: needsPay ? '#b91c1c' : '#0f172a' }}>{up ? dt(up.nextDue) : '—'}{up?.recurring != null ? ` · ${upCost(up)}` : ''}</b></div>}
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span style={{ color: '#64748b' }}>Harga ke client</span><span>Rp {Number(d.monthlyPriceIdr || 0).toLocaleString('id-ID')}/bln{Number(d.termMonths) > 1 ? ` · term ${d.termMonths} bln = Rp ${Number(d.termPriceIdr || 0).toLocaleString('id-ID')}` : ''}</span></div>
                {line === 'hosthatch' && d.status === 'SUSPENDED' && (
                  <div style={{ marginTop: 4, fontSize: 12.5, fontWeight: 600, color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 10px', lineHeight: 1.45 }}>
                    Ditangguhkan NodeKPT: perpanjangan client gagal karena saldo wallet kurang, jadi VPS dimatikan.
                    {d.graceEndsAt ? ` Kalau client belum top-up sampai ±${dtWib(d.graceEndsAt)}, layanan dihentikan dan server dibatalkan di HostHatch.` : ''}
                    {' '}Membayar HostHatch tidak mengaktifkan VPS ini.
                  </div>
                )}
                {needsPay && (
                  <div style={{ marginTop: 4, fontSize: 12.5, fontWeight: 600, color: r.state === 'due' ? '#92400e' : '#b91c1c', background: r.state === 'due' ? '#fffbeb' : '#fef2f2', border: `1px solid ${r.state === 'due' ? '#fde68a' : '#fecaca'}`, borderRadius: 8, padding: '8px 10px', lineHeight: 1.45 }}>
                    {r.state === 'suspended'
                      ? `HostHatch sudah men-suspend server ini padahal client sudah bayar s/d ${dt(d.currentPeriodEnd)}. Bayar invoice-nya di HostHatch untuk menghidupkan kembali.`
                      : `Client sudah bayar s/d ${dt(d.currentPeriodEnd)}. Silakan bayar perpanjangannya di HostHatch sebelum ${dt(up?.nextDue)}.`}
                  </div>
                )}
                {r?.state === 'lapsed' && (
                  <div style={{ marginTop: 4, fontSize: 12.5, fontWeight: 600, color: '#334155', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px', lineHeight: 1.45 }}>
                    HostHatch men-suspend server ini karena tagihannya belum dibayar, dan client juga belum membayar perpanjangan ke NodeKPT. Jangan bayar HostHatch dulu: kalau client membayar, sistem mengirim notifikasi untuk memperpanjang di HostHatch.
                  </div>
                )}
                {line === 'webhorizon' && d.panelUrl && (
                  <a href={d.panelUrl} target="_blank" rel="noreferrer" style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 6, alignSelf: 'flex-start', fontSize: 12.5, fontWeight: 700, color: '#0f766e', textDecoration: 'none' }}>
                    Buka server di panel WebHorizon <ExternalLink size={13} />
                  </a>
                )}
                {up?.panelUrl && (
                  <a href={hhInvoiceHref(up)} title={hhInvoiceTitle(up)} target="_blank" rel="noreferrer" style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 6, alignSelf: 'flex-start', fontSize: 12.5, fontWeight: 700, color: '#0f766e', textDecoration: 'none' }}>
                    {hhInvoiceLabel(up)} <ExternalLink size={13} />
                  </a>
                )}
              </div>
              {line === 'hosthatch' && <HostHatchReinstallSection item={item} d={d} onChanged={() => fetchControl().then(setD).catch(() => {})} />}
              {line === 'webhorizon' && (
                <WhReinstallSection item={item} d={d} onChanged={() => fetchControl().then(setD).catch(() => {})} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * WebHorizon only: reinstall the customer's VPS on their behalf (Linux template + optional SSH key,
 * the order number typed to confirm) and reset the root password through the panel API. The run is
 * the buyer's own flow (build → reset → password on the buyer card); this box just starts and watches it.
 */
const WH_RUN_LABEL = { BUILDING: 'Sedang build', RESETTING: 'Menerapkan password', NEEDS_ATTENTION: 'Perlu tindakan', FAILED: 'Gagal', DONE: 'Selesai' };

function WhReinstallSection({ item, d, onChanged }) {
  const { addToast } = useToast();
  const [open, setOpen] = useState(false);
  const [templates, setTemplates] = useState(null);
  const [templateId, setTemplateId] = useState('');
  const [sshKey, setSshKey] = useState('');
  const [confirmNo, setConfirmNo] = useState('');
  const [busy, setBusy] = useState(null); // 'reinstall' | 'reset'
  const run = d.reinstall;
  const running = run && (run.status === 'BUILDING' || run.status === 'RESETTING');
  const orderNo = d.orderNumber || item.id.slice(0, 8);

  // Refresh the box while a run is in progress.
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(onChanged, 20000);
    return () => clearInterval(timer);
  }, [running, onChanged]);

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    api.get(`/api/admin/webhorizon/${item.id}/reinstall-options`)
      .then((r) => { if (alive) setTemplates(r.templates || []); })
      .catch((e) => { if (alive) { setTemplates([]); addToast(e.message || 'Gagal memuat daftar OS', 'error'); } });
    return () => { alive = false; };
  }, [open, item.id, addToast]);

  async function startReinstall() {
    setBusy('reinstall');
    try {
      await api.post(`/api/admin/webhorizon/${item.id}/reinstall`, { templateId: Number(templateId), sshPublicKey: sshKey.trim() || undefined, confirmOrderNumber: confirmNo.trim() });
      addToast(`Reinstall ${orderNo} dimulai. Buyer sudah diberi tahu; password baru muncul di kartu buyer saat selesai.`, 'success');
      setOpen(false); setConfirmNo(''); setSshKey(''); setTemplateId('');
      onChanged();
    } catch (e) { addToast(e.message || 'Reinstall gagal dimulai', 'error'); }
    finally { setBusy(null); }
  }

  async function resetPassword() {
    if (!window.confirm(`Reset password root VPS ${orderNo} lewat API panel WebHorizon?\n\nPassword lama tidak berlaku lagi. Password baru otomatis tampil di kartu VPS buyer.`)) return;
    setBusy('reset');
    try {
      const r = await api.post(`/api/admin/webhorizon/${item.id}/reset-password`);
      addToast(r.status === 'RESETTING' ? 'Reset dikirim. Password tampil ke buyer setelah panel menerapkannya (±1–3 menit).' : 'Password baru tersimpan dan tampil di kartu buyer.', 'success');
      onChanged();
    } catch (e) { addToast(e.message || 'Reset password gagal', 'error'); }
    finally { setBusy(null); }
  }

  const canReset = d.status === 'ACTIVE' && !!d.vfServerId && !running;
  const btnStyle = (bg, bd, fg, disabled) => ({ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 700, padding: '7px 12px', borderRadius: 7, cursor: disabled ? 'default' : 'pointer', background: bg, border: `1px solid ${bd}`, color: fg, opacity: disabled ? 0.5 : 1 });
  const ready = !!templateId && confirmNo.trim().toUpperCase() === orderNo.toUpperCase() && busy !== 'reinstall';

  return (
    <div style={{ display: 'grid', gap: 9, borderTop: '1px solid #f1f5f9', paddingTop: 12 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>Reinstall &amp; password</div>
      {run && (
        <div style={{ fontSize: 12.5, lineHeight: 1.5, padding: '8px 10px', borderRadius: 8,
          background: run.status === 'DONE' ? '#f0fdf4' : run.status === 'FAILED' ? '#fef2f2' : run.status === 'NEEDS_ATTENTION' ? '#fffbeb' : '#eff6ff',
          border: `1px solid ${run.status === 'DONE' ? '#bbf7d0' : run.status === 'FAILED' ? '#fecaca' : run.status === 'NEEDS_ATTENTION' ? '#fde68a' : '#bfdbfe'}`,
          color: run.status === 'DONE' ? '#166534' : run.status === 'FAILED' ? '#991b1b' : run.status === 'NEEDS_ATTENTION' ? '#92400e' : '#1e40af' }}>
          <b>Reinstall terakhir: {WH_RUN_LABEL[run.status] || run.status}</b> · {run.os} · {dtWib(run.startedAt)}
          {running && <span style={{ display: 'block' }}><Loader2 size={12} style={{ animation: 'spin 1s linear infinite', verticalAlign: -2 }} /> Diperbarui otomatis tiap 20 detik.</span>}
          {run.error && <span style={{ display: 'block', color: '#64748b' }}>{run.error}</span>}
          {run.status === 'NEEDS_ATTENTION' && <span style={{ display: 'block' }}>OS sudah terpasang ulang tapi password belum sampai ke buyer. Cek server di panel, lalu klik Reset password.</span>}
        </div>
      )}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button type="button" disabled={!d.canReinstall || !!busy} onClick={() => setOpen((v) => !v)} style={btnStyle('#fef2f2', '#fecaca', '#b91c1c', !d.canReinstall || !!busy)}>
          <Disc size={13} /> Reinstall OS
        </button>
        <button type="button" disabled={!canReset || !!busy} onClick={resetPassword} style={btnStyle('#f8fafc', '#cbd5e1', '#334155', !canReset || !!busy)}>
          {busy === 'reset' ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <KeyRound size={13} />} Reset password
        </button>
      </div>
      {!d.buyerReinstallEnabled && (
        <p style={{ margin: 0, fontSize: 11.5, color: '#64748b', lineHeight: 1.45 }}>
          Saklar reinstall untuk buyer masih mati (buyer tidak melihat tombolnya). Reinstall dari sini tetap bisa, tapi alurnya belum diuji di server buang — pantau hasilnya di panel WebHorizon.
        </p>
      )}
      {open && (
        <div style={{ display: 'grid', gap: 8, padding: '11px 12px', border: '1px solid #fecaca', borderRadius: 10, background: '#fffafa' }}>
          <div style={{ display: 'flex', gap: 7, fontSize: 12.5, fontWeight: 600, color: '#991b1b', lineHeight: 1.45 }}>
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
            Menghapus SEMUA data di VPS buyer ini. Lakukan hanya atas permintaan buyer.
          </div>
          {templates === null ? (
            <div style={{ fontSize: 12.5, color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: 6 }}><Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> Memuat daftar OS…</div>
          ) : (
            <select value={templateId} onChange={(e) => setTemplateId(e.target.value)} style={inputStyle}>
              <option value="">Pilih OS…</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
          <textarea rows={2} value={sshKey} onChange={(e) => setSshKey(e.target.value)} spellCheck={false}
            placeholder="SSH public key buyer (opsional), mis. ssh-ed25519 AAAA…" style={{ ...inputStyle, fontFamily: 'var(--font-mono)', fontSize: 12, resize: 'vertical' }} />
          <input value={confirmNo} onChange={(e) => setConfirmNo(e.target.value)} placeholder={`Ketik ${orderNo} untuk konfirmasi`} style={inputStyle} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
            <button type="button" onClick={() => setOpen(false)} disabled={busy === 'reinstall'} style={btnStyle('#fff', '#cbd5e1', '#475569', busy === 'reinstall')}>Batal</button>
            <button type="button" onClick={startReinstall} disabled={!ready} style={btnStyle('#b91c1c', '#b91c1c', '#fff', !ready)}>
              {busy === 'reinstall' ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <Disc size={13} />} Reinstall sekarang
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

