'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { Server, RefreshCw, XCircle, Search, PauseCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import ResponsiveTable from '../../components/ResponsiveTable';
import HetznerInvoicesPanel from '../../components/HetznerInvoicesPanel';
import HetznerInvoiceMailSettings from '../../components/HetznerInvoiceMailSettings';
import HetznerAuditPanel from '../../components/HetznerAuditPanel';
import HetznerStandardCatalogPanel from '../../components/HetznerStandardCatalogPanel';
import HetznerTransactionsPanel from '../../components/HetznerTransactionsPanel';

const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n || 0));
// "12.13 WIB" — Jakarta time whatever the viewer's own timezone.
const timeWib = (iso) => `${new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })} WIB`;
const TEAL = '#0d9488';

const STATUS_COLOR = {
  ACTIVE: '#16a34a', PROVISIONING: '#0891b2', ORDERING: '#ca8a04',
  SUSPENDED: '#ea580c', FAILED: '#dc2626', CANCELLED: '#64748b',
};

/** "kurs beli Rp21.022 (+5%)" under a market-rate card; null while the status has no rate yet. */
function buyRateSub(r) {
  if (!r?.buy) return null;
  const p = Number(r.premiumPercent || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 });
  return `kurs beli ${rupiah(r.buy)} (+${p}%)`;
}

function Stat({ label, value, sub }) {
  return (
    <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', background: '#fff', minWidth: 150 }}>
      <div style={{ fontSize: 12, color: '#64748b' }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: '#94a3b8' }}>{sub}</div>}
    </div>
  );
}

export default function AdminHetznerPage() {
  const { addToast } = useToast();
  const [status, setStatus] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [servers, setServers] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [ordersPausedUntil, setOrdersPausedUntil] = useState({}); // { USD|EUR: ISO | null } — checkout refuses that currency until then
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('inventory');
  const invoiceMailRef = useRef(null);
  const [acctForm, setAcctForm] = useState(null); // null | { id?, currency, label, username, apiKey, priority, enabled }
  const [acctBusy, setAcctBusy] = useState(false);
  const [adoptForm, setAdoptForm] = useState(null); // null | { serverNo, currency, accountId, buyerEmail, monthlyNative, os, hostname }
  const [unmanaged, setUnmanaged] = useState(null);  // null=not loaded; []=none
  const [adoptPreview, setAdoptPreview] = useState(null);
  const [adoptBusy, setAdoptBusy] = useState(false);
  // CPU filter: distinct CPUs from auction + which are currently blocked
  const [cpuFilter, setCpuFilter] = useState(null);   // null=not loaded; { cpus:[], blockedCsv, staleTokens:[] }
  const [cpuChecks, setCpuChecks] = useState(null);   // null=not loaded; Map<cpuLower, boolean>
  const [cpuBusy, setCpuBusy] = useState(false);
  const [repriceBusy, setRepriceBusy] = useState(false);
  // Server tab search. Server-side (the list endpoint returns only the newest 300),
  // so older boxes stay findable; `serverTotal` = every match.
  const [serverQuery, setServerQuery] = useState('');
  const [serverStatus, setServerStatus] = useState('');
  const [serverTotal, setServerTotal] = useState(null);
  const [serverSearching, setServerSearching] = useState(false);
  const serverFilterRef = useRef({ q: '', status: '' }); // what load() re-fetches after an action

  const serversUrl = ({ q, status: st }) => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (st) p.set('status', st);
    const qs = p.toString();
    return `/api/admin/hetzner/servers${qs ? `?${qs}` : ''}`;
  };

  const load = useCallback(async () => {
    try {
      const [s, inv, srv, acc] = await Promise.all([
        api.get('/api/admin/hetzner/status'),
        api.get('/api/admin/hetzner/inventory?available=true'),
        api.get(serversUrl(serverFilterRef.current)),
        api.get('/api/admin/hetzner/accounts'),
      ]);
      setStatus(s); setInventory(inv.inventory || []); setServers(srv.servers || []); setServerTotal(srv.total ?? null); setAccounts(acc.accounts || []); setOrdersPausedUntil(acc.ordersPausedUntil || {});
    } catch (e) {
      addToast(e.message || 'Gagal memuat', 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  // Debounced server search: refetch only the server list as the filter changes.
  useEffect(() => {
    const f = { q: serverQuery.trim(), status: serverStatus };
    serverFilterRef.current = f;
    if (loading) return undefined; // the initial load() already fetched with this filter
    const t = setTimeout(async () => {
      setServerSearching(true);
      try {
        const r = await api.get(serversUrl(f));
        if (serverFilterRef.current === f) { setServers(r.servers || []); setServerTotal(r.total ?? null); }
      } catch (e) { addToast(e.message || 'Search failed', 'error'); }
      finally { setServerSearching(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [serverQuery, serverStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  const repriceActive = async () => {
    if (!confirm('Hitung ulang tarif SEMUA server aktif ke margin sekarang (Settings → Hetzner), dan beri tahu tiap buyer yang tarifnya berubah?\n\nKurs & fee tetap terkunci — hanya margin. Berlaku mulai jam tagihan berikutnya. Tak bisa dibatalkan otomatis.')) return;
    setRepriceBusy(true);
    try {
      const r = await api.post('/api/admin/hetzner/reprice-active', {});
      addToast(`${r.repriced} server di-reprice · ${r.notified} buyer diberi tahu · ${r.unchanged} tak berubah${r.skipped ? ` · ${r.skipped} dilewati` : ''}.`, 'success');
      load();
    } catch (e) { addToast(e.message || 'Gagal re-price', 'error'); }
    finally { setRepriceBusy(false); }
  };

  const openAcctForm = (a) => setAcctForm(a
    ? { id: a.id, currency: a.currency, label: a.label, username: a.username, apiKey: '', priority: a.priority, enabled: a.enabled, ordersEnabled: a.ordersEnabled !== false }
    : { currency: 'USD', label: '', username: '', apiKey: '', priority: 100, enabled: true, ordersEnabled: true });
  const saveAcct = async () => {
    if (!acctForm.label || !acctForm.username || (!acctForm.id && !acctForm.apiKey)) { addToast('Label, username, dan API key wajib.', 'error'); return; }
    setAcctBusy(true);
    try {
      if (acctForm.id) await invoiceMailRef.current?.saveIfChanged();
      if (acctForm.id) await api.put(`/api/admin/hetzner/accounts/${acctForm.id}`, acctForm);
      else await api.post('/api/admin/hetzner/accounts', acctForm);
      addToast('Akun disimpan.', 'success'); setAcctForm(null); load();
    } catch (e) { addToast(e.message || 'Gagal menyimpan', 'error'); } finally { setAcctBusy(false); }
  };
  const testAcct = async (id) => {
    try {
      const r = await api.post(`/api/admin/hetzner/accounts/${id}/test`);
      if (r.ok) addToast(`Koneksi OK — ${r.count ?? 0} listing kebaca.`, 'success');
      else addToast(`Test gagal: ${r.error || 'tidak diketahui'}`, 'error');
    } catch (e) { addToast(e.message || 'Test gagal', 'error'); }
  };
  const toggleAcct = async (a) => {
    try { await api.put(`/api/admin/hetzner/accounts/${a.id}`, { enabled: !a.enabled }); load(); }
    catch (e) { addToast(e.message || 'Gagal', 'error'); }
  };
  const delAcct = async (id) => {
    if (!confirm('Hapus akun Hetzner ini?')) return;
    try { await api.delete(`/api/admin/hetzner/accounts/${id}`); addToast('Akun dihapus.', 'success'); load(); }
    catch (e) { addToast(e.message || 'Gagal menghapus', 'error'); }
  };

  async function retry(id) {
    // The backend refuses a retry that would re-debit the buyer unless we pass
    // confirmRecharge. It answers 409 RECHARGE_CONFIRM_REQUIRED with the exact
    // amount, so we can ask with a real number instead of a vague warning —
    // this is money coming back out of a wallet that was already refunded.
    try {
      await api.post(`/api/admin/hetzner/servers/${id}/retry`);
      addToast('Retry di-enqueue', 'success'); load();
    } catch (e) {
      const due = e?.details?.recharge;
      if (e?.code !== 'RECHARGE_CONFIRM_REQUIRED' || !due) { addToast(e.message, 'error'); return; }
      const ok = window.confirm(
        `Retry order ini akan MENAGIH ULANG buyer Rp ${Number(due).toLocaleString('id-ID')}.\n\n`
        + 'Refund yang sudah diberikan akan didebit balik dari wallet-nya, lalu server dipesan ulang.\n\n'
        + 'Pastikan buyer memang masih menginginkan server ini. Lanjutkan?'
      );
      if (!ok) return;
      try {
        await api.post(`/api/admin/hetzner/servers/${id}/retry`, { confirmRecharge: true });
        addToast('Retry di-enqueue', 'success'); load();
      } catch (e2) { addToast(e2.message, 'error'); }
    }
  }
  async function cancel(id, refund) {
    const msg = refund
      ? 'Batalkan server ini di Hetzner DAN kembalikan dana order ke buyer?\n\nServer beserta datanya akan dihapus permanen, termasuk server adopted. Refund berlaku walaupun server sudah dikirim.'
      : 'Batalkan server ini di Hetzner? Pemakaian terakhir akan diselesaikan. Server beserta datanya akan dihapus permanen, termasuk server adopted.';
    if (!confirm(msg)) return;
    try {
      const r = await api.post(`/api/admin/hetzner/servers/${id}/cancel`, { refund: !!refund });
      addToast(Number(r?.refunded) > 0 ? `Server dibatalkan — refund Rp ${Number(r.refunded).toLocaleString('id-ID')} ke buyer` : 'Server dibatalkan', 'success');
      load();
    } catch (e) { addToast(e.message, 'error'); await load(); }
  }
  const openAdopt = async () => {
    setAdoptForm({ serverNo: '', currency: 'EUR', accountId: null, buyerEmail: '', monthlyNative: '', hourlyNative: '', os: 'debian-12', hostname: '', runAt: '' });
    setAdoptPreview(null);
    setUnmanaged(null);
    try {
      const r = await api.get('/api/admin/hetzner/servers/unmanaged');
      setUnmanaged(r.servers || []);
      if (r.errors?.length) addToast(`Sebagian akun gagal di-list: ${r.errors[0].error}`, 'error');
    } catch (e) { setUnmanaged([]); addToast(e.message || 'Gagal memuat server', 'error'); }
  };
  const pickUnmanaged = (sNo) => {
    const s = (unmanaged || []).find((x) => String(x.serverNo) === String(sNo));
    if (s) setAdoptForm((f) => ({ ...f, serverNo: s.serverNo, currency: s.currency, accountId: s.accountId, hostname: s.name || `adopted-${s.serverNo}` }));
    else setAdoptForm((f) => ({ ...f, serverNo: sNo }));
  };
  const previewAdopt = async (monthlyNative, hourlyNative, currency) => {
    if (!monthlyNative || Number(monthlyNative) <= 0) { setAdoptPreview(null); return; }
    try { setAdoptPreview(await api.get(`/api/admin/hetzner/adopt/preview?monthlyNative=${monthlyNative}&hourlyNative=${hourlyNative || ''}&currency=${currency}`)); }
    catch { setAdoptPreview(null); }
  };
  const submitAdopt = async () => {
    const f = adoptForm;
    if (!f.serverNo) { addToast('Pilih atau isi nomor server', 'error'); return; }
    if (!f.buyerEmail) { addToast('Isi email buyer', 'error'); return; }
    if (!f.monthlyNative || Number(f.monthlyNative) <= 0) { addToast('Isi biaya bulanan native (dari invoice Hetzner)', 'error'); return; }
    setAdoptBusy(true);
    try {
      const r = await api.post('/api/admin/hetzner/servers/adopt', {
        serverNo: f.serverNo, currency: f.currency, accountId: f.accountId,
        buyerEmail: f.buyerEmail, monthlyNative: f.monthlyNative, hourlyNative: f.hourlyNative, os: f.os, hostname: f.hostname,
        ...(f.runAt ? { runAt: new Date(f.runAt).toISOString() } : {}),
      });
      if (r.scheduled) {
        addToast(`Adopt server #${r.schedule.serverNo} dijadwalkan — dieksekusi otomatis pada waktunya`, 'success');
      } else {
        addToast(`Server #${r.serverNo} di-adopt → ${r.orderNumber} (Rp ${Number(r.hourlyRateIdr).toLocaleString('id-ID')}/jam)`, 'success');
      }
      setAdoptForm(null); load(); loadAdoptSchedules();
    } catch (e) { addToast(e.message || 'Gagal adopt', 'error'); } finally { setAdoptBusy(false); }
  }

  const [adoptSchedules, setAdoptSchedules] = useState([]);
  const loadAdoptSchedules = async () => {
    try { const r = await api.get('/api/admin/hetzner/adopt/schedules'); setAdoptSchedules(r.schedules || []); }
    catch { /* panel stays empty */ }
  };
  useEffect(() => { loadAdoptSchedules(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const cancelAdoptSchedule = async (id) => {
    if (!confirm('Batalkan jadwal adopt ini?')) return;
    try { await api.post(`/api/admin/hetzner/adopt/schedules/${id}/cancel`); addToast('Jadwal adopt dibatalkan', 'success'); loadAdoptSchedules(); }
    catch (e) { addToast(e.message || 'Gagal membatalkan', 'error'); }
  };

  const loadCpuFilter = useCallback(async () => {
    try {
      const r = await api.get('/api/admin/hetzner/cpus');
      setCpuFilter(r);
      const m = new Map();
      for (const c of r.cpus || []) m.set(c.cpu, !!c.blocked);
      setCpuChecks(m);
    } catch (e) { addToast(e.message || 'Gagal memuat daftar CPU', 'error'); }
  }, [addToast]);
  const openTab = (t) => {
    setTab(t);
    // Lazy-load CPU list on first open of the tab (avoid fetching at mount for users who never use it).
    if (t === 'cpu-filter' && cpuFilter === null) loadCpuFilter();
  };

  const toggleCpuCheck = (cpu) => {
    setCpuChecks((m) => { const n = new Map(m); n.set(cpu, !n.get(cpu)); return n; });
  };
  const saveCpuFilter = async () => {
    if (!cpuChecks) return;
    // Build CSV from checked CPUs (lowercased so apiOrderable's substring match
    // is case-insensitive and stable across future inventory casing changes).
    const tokens = [...cpuChecks.entries()].filter(([, on]) => on).map(([cpu]) => cpu.toLowerCase());
    const csv = tokens.join(',');
    setCpuBusy(true);
    try {
      await api.put('/api/admin/settings', { values: { 'hetzner.ltdBlockedCpus': csv } });
      addToast(tokens.length ? `${tokens.length} CPU disembunyikan dari marketplace.` : 'Filter CPU dibersihkan.', 'success');
      setCpuFilter(null); // force re-fetch so the blocked flag matches saved state
    } catch (e) { addToast(e.message || 'Gagal menyimpan', 'error'); } finally { setCpuBusy(false); }
  };

  if (loading) return <div style={{ textAlign: 'center', padding: 60 }}><div className="spinner" /></div>;

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, fontWeight: 800, color: '#0f172a', margin: 0 }}>
          <Server size={24} color={TEAL} /> Hetzner Servers
        </h1>
        <button className="btn btn-secondary btn-sm" onClick={load}><RefreshCw size={14} /> Refresh</button>
      </div>

      {/* Status */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
        <Stat label="Reselling" value={status?.enabled ? 'AKTIF' : 'OFF'} sub={status?.enabled ? null : 'aktifkan di Settings'} />
        <Stat label="Akun USD" value={status?.accounts?.USD?.configured ? '✓' : '—'} />
        <Stat label="Akun EUR" value={status?.accounts?.EUR?.configured ? '✓' : '—'} />
        <Stat label="Kurs USD→IDR (pasar)" value={status?.fx?.usdToIdr ? rupiah(status.fx.usdToIdr) : '—'} sub={buyRateSub(status?.fx?.rates?.USD)} />
        <Stat label="Kurs EUR→IDR (pasar)" value={status?.fx?.eurToIdr ? rupiah(status.fx.eurToIdr) : '—'} sub={buyRateSub(status?.fx?.rates?.EUR)} />
        <Stat label="Inventory live" value={status?.counts?.availableInventory ?? 0} />
        <Stat label="Server aktif" value={status?.counts?.activeServers ?? 0} />
        <Stat label="Gagal" value={status?.counts?.failedServers ?? 0} sub={`margin ${status?.pricing?.marginPercent}% · fee ${status?.pricing?.feePercent}%`} />
      </div>
      <p style={{ fontSize: 12, color: '#94a3b8', margin: '0 0 18px' }}>
        Kredensial & margin diatur di <Link href="/admin/settings" style={{ color: TEAL }}>Settings → Hetzner Servers</Link>.
      </p>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        {['inventory', 'standard', 'servers', 'accounts', 'transactions', 'invoices', 'audit', 'cpu-filter'].map((t) => (
          <button key={t} className={`btn btn-sm ${tab === t ? 'btn-primary' : 'btn-secondary'}`} onClick={() => openTab(t)}>
            {t === 'inventory' ? `Inventory (${inventory.length})`
              : t === 'standard' ? 'Server Baru (katalog)'
              : t === 'servers' ? `Server (${serverTotal ?? servers.length})`
              : t === 'accounts' ? `Akun (${accounts.length})`
              : t === 'transactions' ? 'Riwayat Transaksi'
              : t === 'invoices' ? 'Tagihan & Untung/Rugi'
              : t === 'audit' ? 'Audit Server'
              : 'Filter CPU'}
          </button>
        ))}
      </div>

      {tab === 'standard' ? (
        <HetznerStandardCatalogPanel />
      ) : tab === 'transactions' ? (
        <HetznerTransactionsPanel accounts={accounts} />
      ) : tab === 'audit' ? (
        <HetznerAuditPanel />
      ) : tab === 'invoices' ? (
        <HetznerInvoicesPanel accounts={accounts} />
      ) : tab === 'accounts' ? (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
            <p style={{ fontSize: 13, color: '#64748b', margin: 0, maxWidth: 720 }}>
              Beberapa akun Robot per mata uang. Saat satu akun kena rate-limit Hetzner, order otomatis <strong>failover</strong> ke akun lain dengan mata uang yang sama. Server yang sudah ke-order tetap dikelola oleh akun yang memesannya.
            </p>
            <button className="btn btn-primary btn-sm" onClick={() => openAcctForm(null)}>+ Tambah akun</button>
          </div>

          {acctForm && (
            <div style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: 14, background: '#f8fafc', marginBottom: 12, display: 'grid', gap: 10 }}>
              <div style={{ fontWeight: 700, color: '#0f172a' }}>{acctForm.id ? 'Edit akun' : 'Akun baru'}</div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <label style={{ fontSize: 12, color: '#64748b' }}>Mata uang
                  <select value={acctForm.currency} onChange={(e) => setAcctForm({ ...acctForm, currency: e.target.value })}
                    style={{ display: 'block', marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, background: '#fff' }}>
                    <option value="USD">USD</option><option value="EUR">EUR</option>
                  </select>
                </label>
                <label style={{ fontSize: 12, color: '#64748b', flex: 1, minWidth: 160 }}>Label
                  <input value={acctForm.label} onChange={(e) => setAcctForm({ ...acctForm, label: e.target.value })} placeholder="cth: Backup USD"
                    style={{ display: 'block', width: '100%', marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, boxSizing: 'border-box' }} />
                </label>
                <label style={{ fontSize: 12, color: '#64748b' }}>Prioritas
                  <input type="number" value={acctForm.priority} onChange={(e) => setAcctForm({ ...acctForm, priority: e.target.value })} title="lebih kecil = dicoba lebih dulu"
                    style={{ display: 'block', width: 90, marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7 }} />
                </label>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <label style={{ fontSize: 12, color: '#64748b', flex: 1, minWidth: 180 }}>Username (webservice)
                  <input value={acctForm.username} onChange={(e) => setAcctForm({ ...acctForm, username: e.target.value })} placeholder="#ws+..."
                    style={{ display: 'block', width: '100%', marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, boxSizing: 'border-box' }} />
                </label>
                <label style={{ fontSize: 12, color: '#64748b', flex: 1, minWidth: 180 }}>Password webservice {acctForm.id && <span style={{ color: '#94a3b8' }}>(kosongkan = tetap)</span>}
                  <input type="password" value={acctForm.apiKey} onChange={(e) => setAcctForm({ ...acctForm, apiKey: e.target.value })} placeholder={acctForm.id ? '••••••••' : 'password webservice (bukan password login)'}
                    style={{ display: 'block', width: '100%', marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, boxSizing: 'border-box' }} />
                </label>
              </div>
              <label style={{ fontSize: 13, color: '#334155', display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <input type="checkbox" checked={acctForm.enabled} onChange={(e) => setAcctForm({ ...acctForm, enabled: e.target.checked })} /> Akun aktif
                <span style={{ fontSize: 11, color: '#94a3b8' }}>(matikan = akun di-pause total — tidak dipakai untuk apa pun)</span>
              </label>
              <label style={{ fontSize: 13, color: '#334155', display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <input type="checkbox" checked={acctForm.ordersEnabled} onChange={(e) => setAcctForm({ ...acctForm, ordersEnabled: e.target.checked })} /> Boleh menerima order baru dari marketplace
                <span style={{ fontSize: 11, color: '#94a3b8' }}>(matikan untuk akun &quot;adopt only&quot; — server existing di akun ini tetap bisa di-adopt + assign ke buyer dari menu Adopt, tapi order baru dari marketplace tidak akan ke akun ini)</span>
              </label>
              {acctForm.id && <HetznerInvoiceMailSettings key={acctForm.id} accountId={acctForm.id} saveRef={invoiceMailRef} disabled={acctBusy} />}
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" disabled={acctBusy} onClick={saveAcct}>{acctBusy ? 'Menyimpan…' : 'Simpan'}</button>
                <button className="btn btn-secondary btn-sm" disabled={acctBusy} onClick={() => setAcctForm(null)}>Batal</button>
              </div>
            </div>
          )}

          {Object.entries(ordersPausedUntil).filter(([, until]) => until).map(([cur, until]) => (
            <div key={cur} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 10, padding: '10px 12px', borderRadius: 7, background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', fontSize: 13 }}>
              <PauseCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                <strong>Order {cur} dijeda sampai sekitar {timeWib(until)}.</strong> Semua akun {cur} yang menerima order sudah kena limit order harian Hetzner (20 request order per akun per hari), jadi checkout {cur} menolak order baru sebelum buyer ditagih. Tambah akun {cur} untuk menambah kapasitas.
              </span>
            </div>
          ))}

          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead><tr style={{ background: '#f8fafc', textAlign: 'left', color: '#475569' }}>
                {['Label', 'Mata uang', 'Username', 'Key', 'Prioritas', 'Status', 'Server aktif', ''].map((h) => <th key={h} style={{ padding: '8px 10px' }}>{h}</th>)}
              </tr></thead>
              <tbody>
                {accounts.map((a) => {
                  // Set by the backend only while the account sits in the order-limit cooldown (the same rule the
                  // order paths use), so the badge never disagrees with checkout; limited accounts are tried last.
                  const cooling = !!a.orderLimitedUntil;
                  return (
                    <tr key={a.id} style={{ borderTop: '1px solid #f1f5f9', opacity: a.enabled ? 1 : 0.55 }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600, color: '#0f172a' }}>{a.label}</td>
                      <td style={{ padding: '8px 10px' }}>{a.currency}</td>
                      <td style={{ padding: '8px 10px', fontFamily: 'monospace', fontSize: 12 }}>{a.username}</td>
                      <td style={{ padding: '8px 10px', fontFamily: 'monospace', fontSize: 12, color: '#94a3b8' }}>{a.apiKeyMask}</td>
                      <td style={{ padding: '8px 10px' }}>{a.priority}</td>
                      <td style={{ padding: '8px 10px' }}>
                        <span style={{ fontWeight: 700, color: a.enabled ? '#16a34a' : '#94a3b8' }}>{a.enabled ? 'Aktif' : 'Mati'}</span>
                        {a.enabled && a.ordersEnabled === false && <span title="akun ini tidak menerima order baru dari marketplace — server existing tetap bisa di-adopt + assign ke buyer" style={{ marginLeft: 6, fontSize: 11, color: '#0891b2', fontWeight: 700 }}>· adopt-only</span>}
                        {cooling && <span title={`Kena limit order harian Hetzner (20 request order per akun per hari). Akun ini dicoba paling akhir sampai ${timeWib(a.orderLimitedUntil)}.`} style={{ marginLeft: 6, fontSize: 11, color: '#ea580c', fontWeight: 700 }}>· limit order s/d {timeWib(a.orderLimitedUntil)}</span>}
                      </td>
                      <td style={{ padding: '8px 10px' }}>{a.activeServers}</td>
                      <td style={{ padding: '8px 10px', whiteSpace: 'nowrap', display: 'flex', gap: 6 }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => testAcct(a.id)}>Test</button>
                        <button className="btn btn-secondary btn-sm" onClick={() => openAcctForm(a)}>Edit</button>
                        <button className="btn btn-secondary btn-sm" onClick={() => toggleAcct(a)}>{a.enabled ? 'Matikan' : 'Aktifkan'}</button>
                        <button className="btn btn-sm" onClick={() => delAcct(a.id)} style={{ background: 'transparent', color: '#dc2626', border: '1px solid #fecaca' }}>Hapus</button>
                      </td>
                    </tr>
                  );
                })}
                {accounts.length === 0 && <tr><td colSpan={8} style={{ padding: 20, textAlign: 'center', color: '#94a3b8' }}>Belum ada akun. Tambahkan minimal satu per mata uang.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'cpu-filter' ? (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
            <p style={{ fontSize: 13, color: '#64748b', margin: 0, maxWidth: 760 }}>
              Centang CPU yang ingin <strong>disembunyikan</strong> dari marketplace (mis. server LTD Hetzner yang tidak bisa diorder via API → 412 PRECO). Yang tidak dicentang tetap tampil normal. Daftar diambil dari inventory live yang sedang available.
            </p>
            <button className="btn btn-primary btn-sm" disabled={cpuBusy || !cpuChecks} onClick={saveCpuFilter}>
              {cpuBusy ? 'Menyimpan…' : 'Simpan filter'}
            </button>
          </div>

          {cpuFilter === null ? (
            <div style={{ padding: 30, textAlign: 'center', color: '#94a3b8', border: '1px solid #e2e8f0', borderRadius: 10 }}>Memuat daftar CPU…</div>
          ) : (cpuFilter.cpus || []).length === 0 ? (
            <div style={{ padding: 30, textAlign: 'center', color: '#94a3b8', border: '1px solid #e2e8f0', borderRadius: 10 }}>Belum ada inventory. Tunggu sync worker.</div>
          ) : (
            <>
              {cpuFilter.staleTokens && cpuFilter.staleTokens.length > 0 && (
                <div style={{ fontSize: 12, color: '#92400e', background: '#fef3c7', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 12px', marginBottom: 10 }}>
                  Token yang sudah tidak ada di inventory aktif: <strong>{cpuFilter.staleTokens.join(', ')}</strong>. Akan dipertahankan saat simpan — edit manual di Settings → Hetzner kalau ingin dibuang.
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: 8, border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
                {cpuFilter.cpus.map((c) => {
                  const checked = !!cpuChecks?.get(c.cpu);
                  return (
                    <label key={c.cpu} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 7, cursor: 'pointer', background: checked ? '#fef2f2' : 'transparent', border: `1px solid ${checked ? '#fecaca' : 'transparent'}` }}>
                      <input type="checkbox" checked={checked} onChange={() => toggleCpuCheck(c.cpu)} style={{ accentColor: '#dc2626', width: 16, height: 16 }} />
                      <span style={{ fontSize: 13, color: checked ? '#991b1b' : '#0f172a', flex: 1, textDecoration: checked ? 'line-through' : 'none' }}>{c.cpu}</span>
                      <span style={{ fontSize: 11, color: '#94a3b8' }}>{c.count}×</span>
                    </label>
                  );
                })}
              </div>
              <p style={{ fontSize: 11, color: '#94a3b8', marginTop: 8 }}>
                Disimpan ke setting <code>hetzner.ltdBlockedCpus</code> (CSV lowercase). Bisa juga edit langsung di <Link href="/admin/settings?category=hetzner" style={{ color: TEAL }}>Settings → Hetzner</Link>.
              </p>
            </>
          )}
        </div>
      ) : tab === 'inventory' ? (
        <ResponsiveTable
          data={inventory}
          rowKey={(r) => r.id}
          empty="Belum ada inventory. Worker sync jalan tiap beberapa menit setelah kredensial diisi."
          columns={[
            { key: 'cpu', header: 'CPU', primary: true, render: (r) => r.cpu || r.name },
            { key: 'account', header: 'Akun', mobileHeader: true, render: (r) => <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: '#f1f5f9', color: '#475569' }}>{r.account}</span> },
            { key: 'ram', header: 'RAM', render: (r) => (r.ramGb ? `${r.ramGb} GB` : '—') },
            { key: 'disk', header: 'Disk', render: (r) => r.diskText || '—' },
            { key: 'location', header: 'Lokasi', render: (r) => r.location || '—' },
            { key: 'price', header: 'Harga/bln (native)', align: 'right', render: (r) => `${r.currency} ${Number(r.priceMonthlyNative).toFixed(2)}` },
          ]}
        />
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
            <p style={{ fontSize: 13, color: '#64748b', margin: 0, maxWidth: 720 }}>Server yang sudah ada di akun Hetzner-mu (di-order di luar NodeKPT) bisa di-<strong>adopt</strong> & di-assign ke buyer. Harga diisi manual (Hetzner API tak mengembalikan harga); sistem hitung tarif IDR + pantau margin otomatis.</p>
            <button className="btn btn-primary btn-sm" onClick={openAdopt}>+ Adopt server existing</button>
          </div>

          {adoptForm && (
            <div style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: 14, background: '#f8fafc', marginBottom: 12, display: 'grid', gap: 10 }}>
              <div style={{ fontWeight: 700, color: '#0f172a' }}>Adopt server existing → assign ke buyer</div>
              <style>{`@media (max-width: 640px) { .adoptGrid { grid-template-columns: 1fr !important; } .adoptGrid > * { grid-column: auto !important; } }`}</style>
              <div className="adoptGrid" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 12, alignItems: 'start' }}>
                <label style={{ gridColumn: 'span 8', fontSize: 12, color: '#64748b', display: 'flex', flexDirection: 'column' }}>Server belum dikelola
                  {unmanaged === null ? (
                    <div style={{ marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, background: '#fff', color: '#94a3b8', fontSize: 13 }}>Memuat daftar server…</div>
                  ) : (
                    <select value={adoptForm.serverNo} onChange={(e) => pickUnmanaged(e.target.value)}
                      style={{ marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, background: '#fff', width: '100%', boxSizing: 'border-box', fontSize: 13 }}>
                      <option value="">— pilih server —</option>
                      {unmanaged.map((s) => <option key={s.serverNo} value={s.serverNo}>#{s.serverNo} · {s.currency} · {s.product} · {s.ip || 'no-ip'} · {s.dc}</option>)}
                    </select>
                  )}
                  {unmanaged && unmanaged.length === 0 && <span style={{ fontSize: 11, color: '#94a3b8', marginTop: 3 }}>Semua server sudah dikelola — atau ketik No. manual di samping.</span>}
                </label>
                <label style={{ gridColumn: 'span 2', fontSize: 12, color: '#64748b', display: 'flex', flexDirection: 'column' }}>atau No. manual
                  <input value={adoptForm.serverNo} onChange={(e) => setAdoptForm({ ...adoptForm, serverNo: e.target.value })} placeholder="3025879"
                    style={{ marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, width: '100%', boxSizing: 'border-box', fontSize: 13 }} />
                </label>
                <label style={{ gridColumn: 'span 2', fontSize: 12, color: '#64748b', display: 'flex', flexDirection: 'column' }}>Mata uang
                  <select value={adoptForm.currency} onChange={(e) => { setAdoptForm({ ...adoptForm, currency: e.target.value }); previewAdopt(adoptForm.monthlyNative, adoptForm.hourlyNative, e.target.value); }}
                    style={{ marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, background: '#fff', width: '100%', boxSizing: 'border-box', fontSize: 13 }}>
                    <option value="EUR">EUR</option><option value="USD">USD</option>
                  </select>
                </label>

                <label style={{ gridColumn: 'span 4', fontSize: 12, color: '#64748b', display: 'flex', flexDirection: 'column' }}>Email buyer
                  <input value={adoptForm.buyerEmail} onChange={(e) => setAdoptForm({ ...adoptForm, buyerEmail: e.target.value })} placeholder="buyer@email.com"
                    style={{ marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, width: '100%', boxSizing: 'border-box', fontSize: 13 }} />
                </label>
                <label style={{ gridColumn: 'span 2', fontSize: 12, color: '#64748b', display: 'flex', flexDirection: 'column' }}>Maks/bln ({adoptForm.currency})
                  <input type="number" step="0.01" value={adoptForm.monthlyNative} onChange={(e) => { setAdoptForm({ ...adoptForm, monthlyNative: e.target.value }); previewAdopt(e.target.value, adoptForm.hourlyNative, adoptForm.currency); }} placeholder="49.90"
                    style={{ marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, width: '100%', boxSizing: 'border-box', fontSize: 13 }} />
                </label>
                <label style={{ gridColumn: 'span 2', fontSize: 12, color: '#64748b', display: 'flex', flexDirection: 'column' }}>Per jam ({adoptForm.currency})
                  <input type="number" step="0.0001" value={adoptForm.hourlyNative} onChange={(e) => { setAdoptForm({ ...adoptForm, hourlyNative: e.target.value }); previewAdopt(adoptForm.monthlyNative, e.target.value, adoptForm.currency); }} placeholder="0.0799"
                    style={{ marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, width: '100%', boxSizing: 'border-box', fontSize: 13 }} />
                </label>
                <label style={{ gridColumn: 'span 2', fontSize: 12, color: '#64748b', display: 'flex', flexDirection: 'column' }}>OS terpasang
                  <select value={adoptForm.os} onChange={(e) => setAdoptForm({ ...adoptForm, os: e.target.value })}
                    style={{ marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, background: '#fff', width: '100%', boxSizing: 'border-box', fontSize: 13 }}>
                    {['debian-12', 'ubuntu-2404', 'ubuntu-2204', 'almalinux-9', 'rocky-9', 'windows-2022', 'windows-2019', 'windows-10-pro'].map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </label>
                <label style={{ gridColumn: 'span 2', fontSize: 12, color: '#64748b', display: 'flex', flexDirection: 'column' }}>Hostname
                  <input value={adoptForm.hostname} onChange={(e) => setAdoptForm({ ...adoptForm, hostname: e.target.value })} placeholder="opsional"
                    style={{ marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, width: '100%', boxSizing: 'border-box', fontSize: 13 }} />
                </label>

                <label style={{ gridColumn: 'span 4', fontSize: 12, color: '#64748b', display: 'flex', flexDirection: 'column' }}>Jadwalkan adopt (opsional)
                  <input type="datetime-local" value={adoptForm.runAt} onChange={(e) => setAdoptForm({ ...adoptForm, runAt: e.target.value })}
                    min={new Date(Date.now() + 5 * 60_000 - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16)}
                    style={{ marginTop: 4, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, background: '#fff', width: '100%', boxSizing: 'border-box', fontSize: 13 }} />
                </label>

                <span style={{ gridColumn: '1 / -1', fontSize: 11, color: '#94a3b8', lineHeight: 1.5 }}>
                  <strong>Maks/bln</strong> &amp; <strong>Per jam</strong> diisi dari halaman order Hetzner (per-jam kosong = maks/bln÷730, kurang akurat). <strong>OS terpasang</strong> hanya label untuk panel buyer — server <strong>tidak</strong> di-reinstall, pilih OS yang sekarang sudah jalan.
                  {' '}<strong>Jadwalkan</strong> kosong = adopt langsung; diisi = adopt + billing dimulai otomatis pada waktu tersebut (min. 2 menit dari sekarang).
                </span>
              </div>
              {adoptPreview && adoptPreview.hourlyRateIdr > 0 && (
                <div style={{ fontSize: 13, color: '#065f46', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 8, padding: '8px 12px' }}>
                  Tarif buyer: <strong>{rupiah(adoptPreview.hourlyRateIdr)}/jam</strong> (cap {rupiah(adoptPreview.monthlyCapIdr)}/bln) · kurs {adoptPreview.fxRateIdr ? Number(adoptPreview.fxRateIdr).toLocaleString('id-ID') : '—'}.
                  {adoptPreview.capHours > 0 && <> Cap tercapai di ~<strong>{adoptPreview.capHours} jam</strong> (~{(adoptPreview.capHours / 24).toFixed(1)} hari), sisanya gratis.</>}
                  {' '}Billing per jam mulai sekarang dari wallet buyer.
                  {!adoptForm.hourlyNative && <div style={{ color: '#b45309', marginTop: 4 }}>⚠ Per-jam dikira dari maks/bln÷730 — lebih murah dari hourly asli Hetzner. Isi “Per jam native” biar akurat.</div>}
                </div>
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" disabled={adoptBusy} onClick={submitAdopt}>
                  {adoptBusy ? 'Memproses…' : (adoptForm.runAt ? '🕒 Jadwalkan adopt' : 'Adopt + assign')}
                </button>
                <button className="btn btn-secondary btn-sm" disabled={adoptBusy} onClick={() => setAdoptForm(null)}>Batal</button>
              </div>
            </div>
          )}

          {adoptSchedules.length > 0 && (
            <div style={{ border: '1px solid #fde68a', borderRadius: 10, padding: 12, background: '#fffbeb', marginBottom: 12 }}>
              <div style={{ fontWeight: 700, color: '#92400e', fontSize: 13, marginBottom: 8 }}>🕒 Jadwal adopt</div>
              <div style={{ display: 'grid', gap: 6 }}>
                {adoptSchedules.map((s) => (
                  <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>#{s.serverNo}</span>
                    <span style={{ color: '#475569' }}>→ {s.buyerEmail}</span>
                    <span style={{ color: '#64748b' }}>{new Date(s.runAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                    <span style={{ color: '#64748b' }}>{s.monthlyNative} {s.currency}/bln</span>
                    {s.status === 'PENDING' && <span style={{ fontSize: 11, fontWeight: 700, color: '#b45309' }}>MENUNGGU</span>}
                    {s.status === 'RUNNING' && <span style={{ fontSize: 11, fontWeight: 700, color: '#0891b2' }}>BERJALAN…</span>}
                    {s.status === 'DONE' && <span style={{ fontSize: 11, fontWeight: 700, color: '#059669' }}>SELESAI</span>}
                    {s.status === 'FAILED' && <span title={s.lastError || ''} style={{ fontSize: 11, fontWeight: 700, color: '#dc2626', cursor: 'help' }}>GAGAL ⓘ</span>}
                    {s.status === 'PENDING' && (
                      <button className="btn btn-secondary btn-sm" style={{ padding: '2px 10px', fontSize: 11 }} onClick={() => cancelAdoptSchedule(s.id)}>Batalkan</button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', flex: '1 1 420px' }}>
            <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 420 }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
              <input type="search" className="form-input" value={serverQuery}
                onChange={(e) => setServerQuery(e.target.value)}
                placeholder="Search order, buyer email, IP, server #, CPU, OS…"
                aria-label="Search servers" style={{ paddingLeft: 32, width: '100%' }} />
            </div>
            <select className="form-input" value={serverStatus} onChange={(e) => setServerStatus(e.target.value)}
              aria-label="Filter by status" style={{ width: 'auto', minWidth: 150 }}>
              <option value="">All statuses</option>
              {['ACTIVE', 'SUSPENDED', 'PROVISIONING', 'ORDERING', 'FAILED', 'CANCELLED'].map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            {serverSearching && <span style={{ fontSize: 12, color: '#94a3b8' }}>Searching…</span>}
          </div>
          <button className="btn btn-secondary btn-sm" onClick={repriceActive} disabled={repriceBusy}
            title="Hitung ulang tarif semua server aktif ke margin sekarang (Settings → Hetzner) + kirim notifikasi ke tiap buyer yang tarifnya berubah. Kurs & fee tetap terkunci.">
            <RefreshCw size={13} /> {repriceBusy ? 'Memproses…' : 'Re-price ke margin sekarang + beri tahu buyer'}
          </button>
        </div>
        {serverTotal != null && serverTotal > servers.length && (
          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>
            Showing the newest {servers.length} of {serverTotal} {serverQuery.trim() || serverStatus ? 'matches' : 'servers'} — search to find older ones.
          </div>
        )}

        <ResponsiveTable
          data={servers}
          rowKey={(s) => s.id}
          empty={serverQuery.trim() || serverStatus ? 'No servers match your search.' : 'Belum ada server yang di-order.'}
          columns={[
            { key: 'order', header: 'Order', primary: true, render: (s) => (
              <div>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Link href={`/admin/orders/${s.orderId}`} target="_blank" title="Lihat detail pembelian buyer" style={{ color: TEAL, fontWeight: 700, textDecoration: 'none' }}>{s.order?.orderNumber || s.orderId.slice(0, 8)}</Link>
                  {s.priceSnapshot?.adopted && <span style={{ fontSize: 10, fontWeight: 700, color: '#7c3aed', background: '#ede9fe', padding: '1px 6px', borderRadius: 999 }}>adopted</span>}
                </span>
                {s.order?.buyer?.email && <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{s.order.buyer.email}</div>}
              </div>
            ) },
            { key: 'status', header: 'Status', mobileHeader: true, render: (s) => <span style={{ fontWeight: 700, color: STATUS_COLOR[s.status] || '#475569' }}>{['PENDING', 'UPSTREAM_DONE'].includes(s.priceSnapshot?.termination?.state) ? 'Pembatalan diproses' : s.status}{s.lastError && <div style={{ fontSize: 11, color: '#dc2626' }} title={s.lastError}>{s.lastError.slice(0, 40)}</div>}</span> },
            { key: 'ip', header: 'IP', render: (s) => s.ip || '—' },
            { key: 'cpu', header: 'CPU', render: (s) => s.cpu || <span style={{ color: '#94a3b8' }}>—</span> },
            { key: 'os', header: 'OS', render: (s) => (s.osLabel ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ fontSize: 13 }}>{s.osType === 'windows' ? '🪟' : '🐧'}</span>{s.osLabel}</span> : <span style={{ color: '#94a3b8' }}>—</span>) },
            { key: 'rate', header: 'Rate/jam', render: (s) => rupiah(s.hourlyRateIdr) },
            { key: 'created', header: 'Dibuat', render: (s) => new Date(s.createdAt).toLocaleString('id-ID') },
            { key: 'action', header: '', mobileFullWidth: true, cellStyle: { whiteSpace: 'nowrap' }, render: (s) => (
              <>
                {s.status === 'FAILED' && !s.priceSnapshot?.termination && <button className="btn btn-secondary btn-sm" onClick={() => retry(s.id)}>Retry</button>}
                {['ACTIVE', 'SUSPENDED', 'PROVISIONING'].includes(s.status) && (
                  <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => cancel(s.id, false)}><XCircle size={13} /> Cancel di Hetzner</button>
                    <button className="btn btn-secondary btn-sm" onClick={() => cancel(s.id, true)} title="Batalkan di Hetzner dan kembalikan dana order ke buyer"><XCircle size={13} /> Cancel + Refund</button>
                  </span>
                )}
              </>
            ) },
          ]}
        />
        </>
      )}
    </div>
  );
}
