'use client';

/**
 * Vultr reseller-marketplace admin panel (Phase 2). Lives inside /admin/vultr,
 * below the Phase-1 account console. Three tools:
 *   1. Reseed — re-sync the Vultr catalogue + rebuild the enabled packages.
 *   2. Plan on/off browser — the admin CHOOSES which plans list in the marketplace
 *      (filter by region/kind/search, toggle one or bulk-toggle the filtered set).
 *   3. Orders — pending (deploy/deliver) + active customer VPS (cancel/retry).
 */
import { useCallback, useEffect, useState } from 'react';
import {
  RotateCw, Search, Power, Server, Cpu, RefreshCw, Send, XCircle, Loader2, CheckCircle2, CircleSlash,
} from 'lucide-react';
import { api } from '../../lib/api';

const teal = '#0f766e';
const card = { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, marginTop: 16 };
const btn = { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 7, border: '1px solid transparent', fontSize: 13, fontWeight: 700, cursor: 'pointer' };
const smallBtn = { ...btn, padding: '6px 10px', fontSize: 12 };
const input = { padding: '7px 9px', border: '1px solid #cbd5e1', borderRadius: 7, fontSize: 12.5, color: '#0f172a', background: '#fff' };
const idr = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const gb = (mb) => (mb == null ? '—' : (mb >= 1024 ? `${+(mb / 1024).toFixed(mb % 1024 ? 1 : 0)} GB` : `${mb} MB`));

function Toggle({ on, busy, onClick }) {
  return (
    <button type="button" role="switch" aria-checked={!!on} onClick={onClick} disabled={busy} title={on ? 'Tampil di marketplace — klik untuk sembunyikan' : 'Klik untuk tampilkan di marketplace'}
      style={{ width: 40, height: 22, flexShrink: 0, borderRadius: 999, border: 'none', cursor: 'pointer', position: 'relative', background: on ? teal : '#cbd5e1', opacity: busy ? 0.5 : 1, transition: 'background .15s' }}>
      <span style={{ position: 'absolute', top: 2, left: on ? 20 : 2, width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'left .15s' }} />
    </button>
  );
}

export default function ResellerPanel() {
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(null);

  const [summary, setSummary] = useState(null);
  const [filters, setFilters] = useState({ region: '', kind: '', enabled: '', q: '' });
  const [plans, setPlans] = useState(null);
  const [plansCount, setPlansCount] = useState(0);
  const [offset, setOffset] = useState(0);
  const LIMIT = 50;

  const [metalTypes, setMetalTypes] = useState(null);

  const [ordersTab, setOrdersTab] = useState('pending');
  const [orders, setOrders] = useState(null);
  const [forms, setForms] = useState({});

  const loadSummary = useCallback(() => {
    api.get('/api/admin/vultr/plans/summary').then(setSummary).catch(() => setSummary(null));
  }, []);

  const loadPlans = useCallback((off = 0) => {
    const p = new URLSearchParams();
    if (filters.region) p.set('region', filters.region);
    if (filters.kind) p.set('kind', filters.kind);
    if (filters.enabled) p.set('enabled', filters.enabled);
    if (filters.q) p.set('q', filters.q);
    p.set('limit', LIMIT); p.set('offset', off);
    api.get(`/api/admin/vultr/plans?${p.toString()}`)
      .then((d) => { setPlans(d.items || []); setPlansCount(d.count || 0); setOffset(off); })
      .catch(() => setPlans([]));
  }, [filters]);

  const loadMetalTypes = useCallback(() => {
    api.get('/api/admin/vultr/metal-types').then((d) => setMetalTypes(d.items || [])).catch(() => setMetalTypes([]));
  }, []);

  const loadOrders = useCallback((state) => {
    api.get(`/api/admin/vultr/orders?state=${state}`).then((d) => setOrders(d.items || [])).catch(() => setOrders([]));
  }, []);

  useEffect(() => { loadSummary(); }, [loadSummary]);
  useEffect(() => { loadPlans(0); }, [loadPlans]);
  useEffect(() => { loadMetalTypes(); }, [loadMetalTypes]);
  useEffect(() => { loadOrders(ordersTab); }, [ordersTab, loadOrders]);

  const reseed = async () => {
    setBusy('reseed');
    try { const r = await api.post('/api/admin/vultr/reseed', {}); setMsg({ type: 'ok', text: `Katalog di-reseed (${r.seeded} plan, ${r.regions ?? 0} region ter-listing).` }); loadSummary(); loadPlans(offset); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal reseed.' }); }
    finally { setBusy(null); }
  };

  const togglePlan = async (p) => {
    setBusy(p.productId);
    try {
      const r = await api.patch(`/api/admin/vultr/plans/${encodeURIComponent(p.productId)}`, { enabled: !p.enabled });
      setPlans((cur) => cur.map((x) => (x.productId === p.productId ? { ...x, enabled: r.enabled } : x)));
      loadSummary();
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal ubah status plan.' }); }
    finally { setBusy(null); }
  };

  // Operator-set sell price (IDR/month) for a METAL plan. Blank clears it. The
  // plan appears on /marketplace/bare-metal only when it's ON *and* priced.
  const savePrice = async (p, raw) => {
    const val = raw === '' || raw == null ? null : (Math.max(0, Math.floor(Number(raw))) || null);
    try {
      await api.patch(`/api/admin/vultr/plans/${encodeURIComponent(p.productId)}`, { priceMonthlyIdr: val });
      setMsg({ type: 'ok', text: `Harga "${p.name}" ${val ? 'disimpan (Rp ' + val.toLocaleString('id-ID') + '/bln) — berlaku semua negara' : 'dihapus'}.` });
      // A metal price fans out to every location of the type → refresh both views.
      loadMetalTypes(); loadSummary(); loadPlans(offset);
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal simpan harga.' }); }
  };

  // Metal price is per BOX TYPE (same in every country). Saving fans the price out
  // to every live location + opens ones that were "belum dijual". Auto-reloads.
  const saveTypePrice = async (t, raw) => {
    const val = raw === '' || raw == null ? null : (Math.max(0, Math.floor(Number(raw))) || null);
    // Always apply (no "unchanged" short-circuit): re-saving the same price must
    // still fan it out to every live location — including DCs added since, and
    // locations a legacy per-region price never reached.
    setBusy('mt-' + t.planCode);
    try {
      await api.patch(`/api/admin/vultr/metal-types/${encodeURIComponent(t.planCode)}`, { priceMonthlyIdr: val });
      setMsg({ type: 'ok', text: `Harga "${t.name}" ${val ? 'disimpan (Rp ' + val.toLocaleString('id-ID') + '/bln) — semua lokasi live' : 'dihapus'}.` });
      loadMetalTypes(); loadSummary(); loadPlans(offset);
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal simpan harga.' }); }
    finally { setBusy(null); }
  };
  const toggleType = async (t) => {
    setBusy('mt-' + t.planCode);
    try {
      await api.patch(`/api/admin/vultr/metal-types/${encodeURIComponent(t.planCode)}`, { enabled: !t.enabled });
      loadMetalTypes(); loadSummary(); loadPlans(offset);
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal ubah status.' }); }
    finally { setBusy(null); }
  };
  // Network port speed (Gbps) — not in Vultr's API, operator fills it from Vultr's
  // pricing page. Stored per type; shown on the buyer detail page. Auto-reloads.
  const saveNetwork = async (t, raw) => {
    const val = raw === '' || raw == null ? null : (Math.max(0, Math.floor(Number(raw))) || null);
    setBusy('mt-' + t.planCode);
    try {
      await api.patch(`/api/admin/vultr/metal-types/${encodeURIComponent(t.planCode)}`, { networkGbps: val });
      setMsg({ type: 'ok', text: `Network "${t.name}" ${val ? val + ' Gbps' : 'dikosongkan'}.` });
      loadMetalTypes();
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal simpan network.' }); }
    finally { setBusy(null); }
  };
  // Renewable per type. OFF = sold "sekali bayar" (Order.autoRenew frozen false at order
  // time → the renewer terminates it at period end). Only affects NEW orders; already-sold
  // boxes keep the flag they were bought with. Auto-reloads.
  const toggleRenewable = async (t) => {
    setBusy('mt-' + t.planCode);
    try {
      const r = await api.patch(`/api/admin/vultr/metal-types/${encodeURIComponent(t.planCode)}`, { renewable: !t.renewable });
      setMsg({ type: 'ok', text: `"${t.name}" ${r.renewable ? 'dapat diperpanjang bulanan' : 'sekali bayar (tidak diperpanjang)'}.` });
      loadMetalTypes();
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal ubah perpanjangan.' }); }
    finally { setBusy(null); }
  };

  const bulkToggle = async (enabled) => {
    if (!window.confirm(`${enabled ? 'Tampilkan' : 'Sembunyikan'} SEMUA plan yang cocok dengan filter saat ini di marketplace?`)) return;
    setBusy('bulk');
    try {
      const body = { enabled };
      if (filters.region) body.region = filters.region;
      if (filters.kind) body.kind = filters.kind;
      const r = await api.post('/api/admin/vultr/plans/bulk', body);
      setMsg({ type: 'ok', text: `${r.updated} plan ${enabled ? 'ditampilkan' : 'disembunyikan'}.` });
      loadSummary(); loadPlans(offset);
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal bulk-toggle.' }); }
    finally { setBusy(null); }
  };

  const setField = (id, k, v) => setForms((f) => ({ ...f, [id]: { ...(f[id] || {}), [k]: v } }));
  const deliver = async (o) => {
    const f = forms[o.id] || {};
    const payload = { ip: f.ip || o.ip || undefined, ipv6: f.ipv6 || undefined, password: f.password || undefined, hostname: f.hostname || o.hostname || undefined, vultrInstanceId: f.vultrInstanceId || o.vultrInstanceId || undefined };
    if (!payload.ip && !payload.password) { setMsg({ type: 'err', text: 'Isi minimal IP atau password.' }); return; }
    setBusy(o.id + 'deliver');
    try { await api.post(`/api/admin/vultr/orders/${o.id}/deliver`, payload); setMsg({ type: 'ok', text: 'VPS terkirim ke buyer — order jadi ACTIVE.' }); loadOrders(ordersTab); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal deliver.' }); }
    finally { setBusy(null); }
  };
  const cancelOrder = async (o) => {
    if (!window.confirm('Batalkan pesanan, destroy server di Vultr, dan refund buyer?')) return;
    setBusy(o.id + 'cancel');
    try { const r = await api.post(`/api/admin/vultr/orders/${o.id}/cancel`, {}); setMsg({ type: 'ok', text: r.already ? 'Sudah dibatalkan.' : `Dibatalkan + refund ${idr(r.refunded)}.` }); loadOrders(ordersTab); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal batal.' }); }
    finally { setBusy(null); }
  };
  const retryOrder = async (o) => {
    setBusy(o.id + 'retry');
    try { await api.post(`/api/admin/vultr/orders/${o.id}/retry`, {}); setMsg({ type: 'ok', text: 'Fulfilment di-retry — cek sebentar lagi.' }); loadOrders(ordersTab); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal retry.' }); }
    finally { setBusy(null); }
  };

  return (
    <div style={{ marginTop: 28 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Server size={18} color={teal} /> Marketplace Reseller
        </h2>
        <button onClick={reseed} disabled={busy === 'reseed'} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155', opacity: busy === 'reseed' ? 0.6 : 1 }}>
          {busy === 'reseed' ? <Loader2 size={15} className="spin" /> : <RotateCw size={15} />} Reseed katalog
        </button>
      </div>
      <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#64748b', lineHeight: 1.5 }}>
        Pilih plan mana yang tampil di marketplace (toggle di bawah). Hanya plan yang <b>ON</b> yang muncul & bisa dibeli. Reseed menarik katalog terbaru dari Vultr tanpa mengubah pilihan on/off.
        {' '}Plan <b>CLOUD</b> tampil sebagai paket region di grid VPS (harga otomatis). Plan <b>METAL</b> tampil di halaman <b>Bare Metal</b> (/marketplace/bare-metal) dengan harga yang <b>kamu tentukan</b> di kolom "Harga jual" — harus <b>ON + ada harga</b> untuk muncul.
      </p>

      {msg && (
        <div style={{ padding: '9px 13px', borderRadius: 8, margin: '12px 0 0', fontSize: 13, fontWeight: 600, background: msg.type === 'ok' ? '#f0fdf4' : '#fef2f2', color: msg.type === 'ok' ? '#166534' : '#991b1b', border: `1px solid ${msg.type === 'ok' ? '#bbf7d0' : '#fecaca'}` }}>{msg.text}</div>
      )}

      {/* Summary */}
      {summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10, marginTop: 12 }}>
          {[['Tampil di marketplace', summary.enabled, teal], ['Total plan', summary.total, '#334155'], ['Cloud', summary.cloud, '#1d4ed8'], ['Bare metal', summary.metal, '#7c3aed']].map(([k, v, c]) => (
            <div key={k} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '9px 12px' }}>
              <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>{k}</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: c, marginTop: 1 }}>{v}</div>
            </div>
          ))}
        </div>
      )}

      {/* Bare Metal — one uniform price per TYPE (same in every country) */}
      <div style={card}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <Server size={16} color="#7c3aed" />
          <b style={{ fontSize: 14, color: '#0f172a' }}>Bare Metal — harga per tipe</b>
          <span style={{ fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: '#f3e8ff', color: '#7c3aed' }}>METAL</span>
        </div>
        <p style={{ margin: '0 0 12px', fontSize: 12, color: '#64748b', lineHeight: 1.5 }}>
          Satu harga per tipe box, <b>sama untuk semua negara</b>. Isi kolom harga jual → tipe itu langsung dijual di <b>semua lokasi live</b> Vultr (baris per-negara dibuat otomatis, termasuk lokasi baru). Kosongkan untuk berhenti menjual. Kolom <b>Perpanjang</b>: <b>Bulanan</b> = pembeli bisa perpanjang; <b>Sekali bayar</b> = box otomatis berakhir di akhir periode (hanya berlaku untuk order baru).
        </p>
        {metalTypes == null ? (
          <div style={{ padding: 20, textAlign: 'center' }}><div className="spinner" /></div>
        ) : !metalTypes.length ? (
          <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>Belum ada tipe metal. Klik &quot;Reseed katalog&quot;.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead><tr style={{ textAlign: 'left', color: '#64748b', borderBottom: '1px solid #e2e8f0' }}>
                <th style={{ padding: '6px 8px' }}>Tampil</th><th style={{ padding: '6px 8px' }}>Tipe box</th><th style={{ padding: '6px 8px' }}>Spec</th><th style={{ padding: '6px 8px' }}>Network (Gbps)</th><th style={{ padding: '6px 8px' }}>Perpanjang</th><th style={{ padding: '6px 8px' }}>Lokasi live</th><th style={{ padding: '6px 8px' }}>Harga native</th><th style={{ padding: '6px 8px' }}>Harga jual (IDR) — semua negara</th>
              </tr></thead>
              <tbody>
                {metalTypes.map((t) => (
                  <tr key={t.planCode} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '7px 8px' }}><Toggle on={t.enabled} busy={busy === 'mt-' + t.planCode} onClick={() => toggleType(t)} /></td>
                    <td style={{ padding: '7px 8px' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{t.name}</div>
                      <code style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'var(--font-mono, monospace)' }}>{t.planCode}</code>
                    </td>
                    <td style={{ padding: '7px 8px', color: '#475569' }}>{t.vcpu} vCPU · {gb(t.ramMb)} · {t.diskGb} GB</td>
                    <td style={{ padding: '7px 8px' }}>
                      <input type="number" min={0} step={1} defaultValue={t.networkGbps ?? ''} placeholder="cth 10"
                        disabled={busy === 'mt-' + t.planCode}
                        onBlur={(e) => saveNetwork(t, e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                        title="Kecepatan port network (Gbps) dari halaman pricing Vultr. Kosong = baris kecepatan disembunyikan di halaman pembeli."
                        style={{ width: 78, padding: '4px 8px', fontSize: 12.5, borderRadius: 6, border: `1px solid ${t.networkGbps ? '#bfdbfe' : '#e2e8f0'}`, background: t.networkGbps ? '#eff6ff' : '#fff' }} />
                    </td>
                    <td style={{ padding: '7px 8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <Toggle on={t.renewable !== false} busy={busy === 'mt-' + t.planCode} onClick={() => toggleRenewable(t)} />
                        <span style={{ fontSize: 11.5, color: t.renewable === false ? '#b45309' : '#059669', whiteSpace: 'nowrap' }}>{t.renewable === false ? 'Sekali bayar' : 'Bulanan'}</span>
                      </div>
                    </td>
                    <td style={{ padding: '7px 8px', color: '#475569' }}>{t.liveLocations == null ? '—' : `${t.liveLocations} negara`}</td>
                    <td style={{ padding: '7px 8px', color: '#475569' }}>${t.priceMonthlyNative}/bln</td>
                    <td style={{ padding: '7px 8px' }}>
                      <input type="number" min={0} step={10000} defaultValue={t.priceMonthlyIdr ?? ''} placeholder="cth 3500000"
                        disabled={busy === 'mt-' + t.planCode}
                        onBlur={(e) => saveTypePrice(t, e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                        title="Harga jual per bulan (IDR), berlaku di SEMUA lokasi. Kosong = tidak dijual."
                        style={{ width: 140, padding: '4px 8px', fontSize: 12.5, borderRadius: 6, border: `1px solid ${t.priceMonthlyIdr ? '#a7f3d0' : '#e2e8f0'}`, background: t.priceMonthlyIdr ? '#f0fdf4' : '#fff' }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Plan on/off browser */}
      <div style={card}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <select style={input} value={filters.region} onChange={(e) => setFilters((f) => ({ ...f, region: e.target.value }))}>
            <option value="">Semua region</option>
            {(summary?.regions || []).map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <select style={input} value={filters.kind} onChange={(e) => setFilters((f) => ({ ...f, kind: e.target.value }))}>
            <option value="">Cloud + Metal</option>
            <option value="cloud">Cloud</option>
            <option value="metal">Bare metal</option>
          </select>
          <select style={input} value={filters.enabled} onChange={(e) => setFilters((f) => ({ ...f, enabled: e.target.value }))}>
            <option value="">Semua status</option>
            <option value="true">Hanya ON</option>
            <option value="false">Hanya OFF</option>
          </select>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, position: 'relative' }}>
            <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: 8 }} />
            <input style={{ ...input, paddingLeft: 26 }} placeholder="cari plan…" value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} />
          </span>
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
            <button onClick={() => bulkToggle(true)} disabled={busy === 'bulk'} style={{ ...smallBtn, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46' }}><CheckCircle2 size={13} /> Tampilkan filter ini</button>
            <button onClick={() => bulkToggle(false)} disabled={busy === 'bulk'} style={{ ...smallBtn, background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c' }}><CircleSlash size={13} /> Sembunyikan</button>
          </span>
        </div>

        {plans == null ? (
          <div style={{ padding: 24, textAlign: 'center' }}><div className="spinner" /></div>
        ) : !plans.length ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>Tidak ada plan cocok filter.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead><tr style={{ textAlign: 'left', color: '#64748b', borderBottom: '1px solid #e2e8f0' }}>
                <th style={{ padding: '6px 8px' }}>Tampil</th><th style={{ padding: '6px 8px' }}>Plan</th><th style={{ padding: '6px 8px' }}>Region</th><th style={{ padding: '6px 8px' }}>Spec</th><th style={{ padding: '6px 8px' }}>Harga native</th><th style={{ padding: '6px 8px' }}>Harga jual (IDR) — metal</th>
              </tr></thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.productId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '7px 8px' }}><Toggle on={p.enabled} busy={busy === p.productId} onClick={() => togglePlan(p)} /></td>
                    <td style={{ padding: '7px 8px' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{p.name}</div>
                      <code style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'var(--font-mono, monospace)' }}>{p.planCode}</code>
                      {p.kind === 'metal' && <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: '#f3e8ff', color: '#7c3aed' }}>METAL</span>}
                    </td>
                    <td style={{ padding: '7px 8px', color: '#475569' }}>{p.region}</td>
                    <td style={{ padding: '7px 8px', color: '#475569' }}>{p.vcpu} vCPU · {gb(p.ramMb)} · {p.diskGb} GB</td>
                    <td style={{ padding: '7px 8px', color: '#475569' }}>${p.priceMonthlyNative}/bln</td>
                    <td style={{ padding: '7px 8px' }}>
                      {p.kind === 'metal' ? (
                        <input type="number" min={0} step={10000} defaultValue={p.priceMonthlyIdr ?? ''} placeholder="cth 3500000"
                          onBlur={(e) => savePrice(p, e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                          title="Harga jual per bulan (IDR). Kosong = tidak dijual di halaman bare metal."
                          style={{ width: 128, padding: '4px 8px', fontSize: 12.5, borderRadius: 6, border: `1px solid ${p.priceMonthlyIdr ? '#a7f3d0' : '#e2e8f0'}`, background: p.priceMonthlyIdr ? '#f0fdf4' : '#fff' }} />
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: 11 }} title="Cloud dihargai otomatis (FX + margin)">otomatis</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {plansCount > LIMIT && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', marginTop: 12, fontSize: 12.5, color: '#64748b' }}>
                <button disabled={offset === 0} onClick={() => loadPlans(Math.max(0, offset - LIMIT))} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155', opacity: offset === 0 ? 0.5 : 1 }}>← Sebelumnya</button>
                <span>{offset + 1}–{Math.min(offset + LIMIT, plansCount)} dari {plansCount}</span>
                <button disabled={offset + LIMIT >= plansCount} onClick={() => loadPlans(offset + LIMIT)} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155', opacity: offset + LIMIT >= plansCount ? 0.5 : 1 }}>Berikutnya →</button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Orders */}
      <div style={card}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
          <Cpu size={16} color={teal} />
          <b style={{ fontSize: 14, color: '#0f172a' }}>Order pelanggan</b>
          <span style={{ display: 'inline-flex', gap: 4, marginLeft: 8 }}>
            {['pending', 'active'].map((s) => (
              <button key={s} onClick={() => setOrdersTab(s)} style={{ ...smallBtn, background: ordersTab === s ? teal : '#fff', color: ordersTab === s ? '#fff' : '#334155', border: `1px solid ${ordersTab === s ? teal : '#cbd5e1'}` }}>
                {s === 'pending' ? 'Menunggu deploy' : 'Aktif'}
              </button>
            ))}
          </span>
          <button onClick={() => loadOrders(ordersTab)} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155', marginLeft: 'auto' }}><RefreshCw size={13} /></button>
        </div>
        {orders == null ? (
          <div style={{ padding: 20, textAlign: 'center' }}><div className="spinner" /></div>
        ) : !orders.length ? (
          <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>Tidak ada order {ordersTab === 'pending' ? 'menunggu' : 'aktif'}.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {orders.map((o) => (
              <div key={o.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontWeight: 800, color: '#0f172a', fontSize: 14 }}>{o.orderNumber || o.orderId?.slice(0, 8)} <span style={{ fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: o.kind === 'metal' ? '#f3e8ff' : '#eff6ff', color: o.kind === 'metal' ? '#7c3aed' : '#1d4ed8' }}>{o.kind}</span></div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{o.buyer?.name || o.buyer?.email || '—'} · {o.planCode} @ {o.region} · {idr(o.monthlyPriceIdr)}/bln</div>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 999, height: 'fit-content', background: '#ccfbf1', color: teal }}>{o.status}</span>
                </div>
                {o.lastError && <div style={{ fontSize: 11.5, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 6, padding: '5px 8px', marginTop: 8 }}>{o.lastError}</div>}
                {ordersTab === 'pending' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 6, marginTop: 8 }}>
                    <input style={input} placeholder="IP publik" value={forms[o.id]?.ip || o.ip || ''} onChange={(e) => setField(o.id, 'ip', e.target.value)} />
                    <input style={input} placeholder="Password root" value={forms[o.id]?.password || ''} onChange={(e) => setField(o.id, 'password', e.target.value)} />
                    <input style={input} placeholder="Vultr instance id (opsional)" value={forms[o.id]?.vultrInstanceId || o.vultrInstanceId || ''} onChange={(e) => setField(o.id, 'vultrInstanceId', e.target.value)} />
                  </div>
                )}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                  {ordersTab === 'pending' && <button disabled={busy === o.id + 'deliver'} onClick={() => deliver(o)} style={{ ...smallBtn, background: teal, color: '#fff' }}><Send size={13} /> Kirim ke buyer</button>}
                  {ordersTab === 'pending' && <button disabled={busy === o.id + 'retry'} onClick={() => retryOrder(o)} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: teal }}><RefreshCw size={13} /> Retry</button>}
                  <button disabled={busy === o.id + 'cancel'} onClick={() => cancelOrder(o)} style={{ ...smallBtn, background: '#fff', border: '1px solid #fecaca', color: '#b91c1c', marginLeft: 'auto' }}><XCircle size={13} /> Batal + refund</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
