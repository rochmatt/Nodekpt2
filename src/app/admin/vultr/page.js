'use client';

/**
 * Admin Vultr console (Phase 1: manage account + control instances).
 *
 * Connect a Vultr API key, read the account balance/pending charges, and drive
 * the instances on that account directly via the Vultr v2 API: deploy, power
 * (start/stop/reboot), reinstall, destroy. Instances are read live from Vultr —
 * there is no local DB record and no marketplace/buyer flow here (that would be
 * a later reseller phase). Gated to `vultr.manage` (SUPER).
 */
import { useEffect, useMemo, useState } from 'react';
import {
  Cloud, RefreshCw, Plus, Power, PowerOff, RotateCcw, RotateCw, Trash2, Copy,
  Wifi, Wallet, Loader2, Save, X, Server, KeyRound, Check,
} from 'lucide-react';
import { api } from '../../lib/api';
import ResellerPanel from './ResellerPanel';

const teal = '#0f766e';
const inputStyle = { width: '100%', padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 7, fontSize: 13, color: '#0f172a', background: '#fff', boxSizing: 'border-box' };
const btn = { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 7, border: '1px solid transparent', fontSize: 13, fontWeight: 700, cursor: 'pointer' };
const smallBtn = { ...btn, padding: '6px 10px', fontSize: 12 };
const card = { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, boxShadow: '0 1px 2px rgba(15,23,42,0.04)' };
const labelStyle = { fontSize: 12, color: '#475569', fontWeight: 600, display: 'block' };

const usd = (n) => (n == null ? '—' : '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const gb = (mb) => (mb == null ? '—' : (mb >= 1024 ? `${+(mb / 1024).toFixed(mb % 1024 ? 1 : 0)} GB` : `${mb} MB`));
// Spec summary — cloud plans have vcpu; bare-metal plans have cpuCores/cpuThreads.
const planSpec = (p) => (p.kind === 'metal'
  ? `${p.cpuCores || p.cpuCount || '?'}C/${p.cpuThreads || '?'}T · ${gb(p.ramMb)} · ${p.diskGb} GB`
  : `${p.vcpu} vCPU · ${gb(p.ramMb)} · ${p.diskGb} GB`);

const TONES = {
  green: { bg: '#dcfce7', fg: '#166534' },
  amber: { bg: '#fef3c7', fg: '#92400e' },
  slate: { bg: '#f1f5f9', fg: '#475569' },
  red: { bg: '#fee2e2', fg: '#991b1b' },
  teal: { bg: '#ccfbf1', fg: '#0f766e' },
};
function Pill({ children, tone }) {
  const t = TONES[tone] || TONES.slate;
  return <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: t.bg, color: t.fg }}>{children}</span>;
}

const EMPTY_DEPLOY = { region: '', plan: '', osId: '', label: '', hostname: '', enableIpv6: true };

export default function AdminVultrPage() {
  const [config, setConfig] = useState(null);
  const [tokenInput, setTokenInput] = useState('');
  const [baseInput, setBaseInput] = useState('https://api.vultr.com/v2');
  const [enabledInput, setEnabledInput] = useState(false);

  const [account, setAccount] = useState(null);
  const [acctStats, setAcctStats] = useState(null); // { total, running, cloud, metal } live instance counts
  const [instances, setInstances] = useState(null);
  const [loadingInst, setLoadingInst] = useState(false);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(null);

  const [catalog, setCatalog] = useState(null);
  const [deployOpen, setDeployOpen] = useState(false);
  const [deployForm, setDeployForm] = useState(EMPTY_DEPLOY);
  // Windows-via-dd conversion progress (console): { instanceId, os, password, state, logs, ip, error }.
  const [convert, setConvert] = useState(null);

  // Multi-account: connected Vultr accounts + which one the console view targets.
  const [accounts, setAccounts] = useState([]);
  const [selAcct, setSelAcct] = useState(null); // account id shown/managed in the console (null = default)
  const [acctForm, setAcctForm] = useState(null); // { id?, label, apiBase, apiToken } while adding/editing; null = closed
  const acctQ = (sep = '?') => (selAcct ? `${sep}accountId=${selAcct}` : '');

  const loadAccounts = async () => {
    try { const d = await api.get('/api/admin/vultr/accounts'); setAccounts(d.accounts || []); return d.accounts || []; }
    catch { setAccounts([]); return []; }
  };

  const loadConfig = async () => {
    try {
      const c = await api.get('/api/admin/vultr/config');
      setConfig(c);
      setBaseInput(c.apiBase || 'https://api.vultr.com/v2');
      setEnabledInput(!!c.enabled);
      return c;
    } catch { setConfig({ apiTokenSet: false }); return null; }
  };

  const loadAccount = async () => {
    try { const r = await api.get('/api/admin/vultr/account' + acctQ()); setAccount(r.account); setAcctStats(r.instances || null); }
    catch (e) { setAccount(null); setMsg({ type: 'err', text: e?.message || 'Gagal membaca akun Vultr.' }); }
  };

  const loadInstances = () => {
    setLoadingInst(true);
    api.get('/api/admin/vultr/instances' + acctQ())
      .then((d) => setInstances(d.items || []))
      .catch((e) => { setInstances([]); setMsg({ type: 'err', text: e?.message || 'Gagal memuat instance.' }); })
      .finally(() => setLoadingInst(false));
  };

  useEffect(() => { (async () => { await loadConfig(); await loadAccounts(); })(); }, []);
  // (Re)load the selected account's balance + instances whenever the selection
  // changes or the connection first becomes available.
  useEffect(() => {
    if (config?.apiTokenSet || accounts.length) { loadAccount(); loadInstances(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selAcct, config?.apiTokenSet, accounts.length]);

  const saveConfig = async () => {
    setBusy('save');
    try {
      const body = { enabled: enabledInput, apiBase: baseInput };
      if (tokenInput && !tokenInput.startsWith('••••')) body.apiToken = tokenInput;
      const r = await api.put('/api/admin/vultr/config', body);
      setMsg({ type: 'ok', text: 'Konfigurasi Vultr disimpan.' });
      setTokenInput('');
      await loadConfig();
      if (r.apiTokenSet) { loadAccount(); loadInstances(); }
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal menyimpan konfigurasi.' }); }
    finally { setBusy(null); }
  };

  const testConn = async () => {
    setBusy('test');
    try { const r = await api.get('/api/admin/vultr/account' + acctQ()); setAccount(r.account); setAcctStats(r.instances || null); setMsg({ type: 'ok', text: 'Koneksi Vultr OK — akun terbaca.' }); }
    catch (e) { setAccount(null); setMsg({ type: 'err', text: e?.message || 'Koneksi gagal — cek API key & IP allowlist.' }); }
    finally { setBusy(null); }
  };

  // ── Multi-account CRUD ──────────────────────────────────────────────────────
  const saveAccount = async () => {
    const f = acctForm; if (!f) return;
    setBusy('acct-save');
    try {
      if (f.id) {
        const body = { label: f.label, apiBase: f.apiBase };
        if (f.apiToken && !f.apiToken.startsWith('••••')) body.apiToken = f.apiToken;
        await api.patch(`/api/admin/vultr/accounts/${f.id}`, body);
        setMsg({ type: 'ok', text: 'Akun diperbarui.' });
      } else {
        if (!f.apiToken) { setMsg({ type: 'err', text: 'API token wajib diisi.' }); setBusy(null); return; }
        await api.post('/api/admin/vultr/accounts', { label: f.label, apiBase: f.apiBase, apiToken: f.apiToken });
        setMsg({ type: 'ok', text: 'Akun ditambahkan.' });
      }
      setAcctForm(null);
      await loadAccounts();
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal menyimpan akun.' }); }
    finally { setBusy(null); }
  };

  const testAcct = async (a) => {
    setBusy('acct-test-' + (a?.id || 'new'));
    try {
      const r = a?.id
        ? await api.post(`/api/admin/vultr/accounts/${a.id}/test`, {})
        : await api.post('/api/admin/vultr/accounts/test', { apiToken: acctForm?.apiToken, apiBase: acctForm?.apiBase });
      setMsg({ type: 'ok', text: `Koneksi OK — ${r.email || r.name || 'akun terbaca'}.` });
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Koneksi gagal — cek token & IP allowlist.' }); }
    finally { setBusy(null); }
  };

  const setDefaultAcct = async (a) => {
    setBusy('acct-def-' + a.id);
    try { await api.patch(`/api/admin/vultr/accounts/${a.id}`, { makeDefault: true }); setMsg({ type: 'ok', text: `"${a.label}" jadi akun default untuk order baru.` }); await loadAccounts(); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal set default.' }); }
    finally { setBusy(null); }
  };

  const toggleAcct = async (a) => {
    setBusy('acct-en-' + a.id);
    try { await api.patch(`/api/admin/vultr/accounts/${a.id}`, { enabled: !a.enabled }); await loadAccounts(); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal ubah status akun.' }); }
    finally { setBusy(null); }
  };

  const deleteAcct = async (a) => {
    if (!window.confirm(`Hapus akun "${a.label}"? Pastikan tak ada server aktif di akun ini, dan bukan akun default.`)) return;
    setBusy('acct-del-' + a.id);
    try { await api.delete(`/api/admin/vultr/accounts/${a.id}`); if (selAcct === a.id) setSelAcct(null); setMsg({ type: 'ok', text: 'Akun dihapus.' }); await loadAccounts(); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal hapus akun.' }); }
    finally { setBusy(null); }
  };

  const power = async (id, action) => {
    setBusy(id + action);
    try { await api.post(`/api/admin/vultr/instances/${id}/power`, { action, accountId: selAcct || undefined }); setMsg({ type: 'ok', text: `Perintah ${action} terkirim.` }); setTimeout(loadInstances, 1500); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal mengirim perintah power.' }); }
    finally { setBusy(null); }
  };

  const reinstall = async (it) => {
    if (!window.confirm(`Reinstall ulang OS instance "${it.label || it.id}"? SEMUA DATA di disk akan HILANG dan tidak bisa dikembalikan.`)) return;
    setBusy(it.id + 'reinstall');
    try { await api.post(`/api/admin/vultr/instances/${it.id}/reinstall`, { accountId: selAcct || undefined }); setMsg({ type: 'ok', text: 'Reinstall dimulai — beberapa menit sampai siap.' }); setTimeout(loadInstances, 1500); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal reinstall.' }); }
    finally { setBusy(null); }
  };

  const destroy = async (it) => {
    if (!window.confirm(`HAPUS PERMANEN instance "${it.label || it.id}"${it.mainIp ? ` (${it.mainIp})` : ''}?\n\nTindakan ini TIDAK bisa dibatalkan dan langsung menghentikan tagihannya di Vultr.`)) return;
    setBusy(it.id + 'destroy');
    try { await api.delete(`/api/admin/vultr/instances/${it.id}` + acctQ()); setMsg({ type: 'ok', text: 'Instance dihapus di Vultr.' }); loadInstances(); }
    catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal menghapus instance.' }); }
    finally { setBusy(null); }
  };

  const copy = (t) => { try { navigator.clipboard?.writeText(t); setMsg({ type: 'ok', text: 'Disalin.' }); } catch { /* ignore */ } };

  const openDeploy = async () => {
    setDeployForm(EMPTY_DEPLOY);
    setDeployOpen(true);
    if (!catalog) {
      setBusy('catalog');
      try { setCatalog(await api.get('/api/admin/vultr/catalog' + acctQ())); }
      catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal memuat katalog.' }); }
      finally { setBusy(null); }
    }
  };

  const submitDeploy = async () => {
    const { region, plan, osId, label, hostname, enableIpv6 } = deployForm;
    if (!region || !plan || !osId) { setMsg({ type: 'err', text: 'Region, plan, dan OS wajib dipilih.' }); return; }
    // Windows (win-2022/win-2019) = deploy Ubuntu → dd-convert. Cloud only; the
    // backend re-checks (metal + windowsEnabled). Opens the conversion progress panel.
    const isWin = /^win/i.test(String(osId));
    setBusy('deploy');
    try {
      if (isWin) {
        const r = await api.post('/api/admin/vultr/instances/deploy-windows', { region, plan, os: osId, label, hostname, enableIpv6, accountId: selAcct || undefined });
        setDeployOpen(false);
        setDeployForm(EMPTY_DEPLOY);
        setConvert({ instanceId: String(r.item?.id), os: r.os, password: r.password, state: 'running', logs: [], ip: r.item?.mainIp || null, error: null });
        loadInstances();
      } else {
        await api.post('/api/admin/vultr/instances', { region, plan, osId: Number(osId), label, hostname, enableIpv6, accountId: selAcct || undefined });
        setMsg({ type: 'ok', text: 'Instance dibuat — beberapa menit sampai aktif. Klik Refresh untuk memantau.' });
        setDeployOpen(false);
        setDeployForm(EMPTY_DEPLOY);
        loadInstances();
      }
    } catch (e) { setMsg({ type: 'err', text: e?.message || 'Gagal deploy.' }); }
    finally { setBusy(null); }
  };

  // Poll the console Windows-conversion status while it runs (~20m: kexec → dd → RDP).
  useEffect(() => {
    if (!convert || convert.state !== 'running' || !convert.instanceId) return undefined;
    let alive = true;
    const tick = async () => {
      try {
        const st = await api.get(`/api/admin/vultr/instances/${convert.instanceId}/convert-windows`);
        if (!alive) return;
        setConvert((c) => (c ? { ...c, state: st.state, logs: st.logs || c.logs, password: st.password || c.password, ip: st.ip || c.ip, error: st.error || null } : c));
      } catch { /* transient — keep polling */ }
    };
    const h = setInterval(tick, 5000);
    tick();
    return () => { alive = false; clearInterval(h); };
  }, [convert?.instanceId, convert?.state]);

  const setD = (k, v) => setDeployForm((f) => ({ ...f, [k]: v, ...(k === 'region' ? { plan: '' } : {}) }));

  // Cloud plans grouped by type ("VPS · Regular/High Frequency/Dedicated/GPU/…")
  // plus a separate "Bare Metal" group, for the region.
  const planGroups = useMemo(() => {
    const region = deployForm.region;
    if (!region) return [];
    const groups = new Map();
    const add = (label, kind, p) => { if (!groups.has(label)) groups.set(label, { label, kind, plans: [] }); groups.get(label).plans.push(p); };
    for (const p of (catalog?.plans || [])) if ((p.locations || []).includes(region)) add(`VPS · ${p.typeLabel || p.type}`, 'cloud', p);
    for (const p of (catalog?.metalPlans || [])) if ((p.locations || []).includes(region)) add('Bare Metal', 'metal', p);
    return [...groups.values()]
      .map((g) => ({ ...g, plans: g.plans.slice().sort((a, b) => (a.monthlyCost || 0) - (b.monthlyCost || 0)) }))
      .sort((a, b) => (a.kind === 'metal' ? 1 : 0) - (b.kind === 'metal' ? 1 : 0) || a.label.localeCompare(b.label));
  }, [catalog, deployForm.region]);
  const planCount = useMemo(() => planGroups.reduce((n, g) => n + g.plans.length, 0), [planGroups]);
  const osOptions = useMemo(
    () => [...(catalog?.os || [])].sort((a, b) => String(a.name).localeCompare(String(b.name))),
    [catalog],
  );
  const regionOptions = useMemo(
    () => [...(catalog?.regions || [])].sort((a, b) => String(a.country + a.city).localeCompare(String(b.country + b.city))),
    [catalog],
  );
  // Windows-via-dd is cloud only → the OS picker hides it for a metal plan.
  const selectedPlanIsMetal = useMemo(
    () => (catalog?.metalPlans || []).some((p) => p.id === deployForm.plan),
    [catalog, deployForm.plan],
  );
  const canPickWindows = !!config?.windowsEnabled && !selectedPlanIsMetal;
  // If the plan switches to metal while a Windows OS is selected, drop the stale pick.
  useEffect(() => {
    if (selectedPlanIsMetal && /^win/i.test(String(deployForm.osId))) setDeployForm((f) => ({ ...f, osId: '' }));
  }, [selectedPlanIsMetal]); // eslint-disable-line react-hooks/exhaustive-deps

  const configured = accounts.length > 0 || !!config?.apiTokenSet;
  const smallGhost = { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, padding: '5px 9px', borderRadius: 6, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', cursor: 'pointer' };

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Cloud size={22} color={teal} /> Vultr — Konsol
        </h1>
        {configured && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={openDeploy} style={{ ...btn, background: teal, color: '#fff' }}>
              <Plus size={15} /> Deploy instance
            </button>
            <button onClick={loadInstances} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155' }}>
              <RefreshCw size={15} /> Refresh
            </button>
          </div>
        )}
      </div>
      <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#64748b', lineHeight: 1.5 }}>
        Kelola akun Vultr dan kontrol instance langsung (deploy, power, reinstall, hapus) via API v2.
        Instance dibaca langsung dari Vultr — belum masuk marketplace/billing (itu fase reseller berikutnya).
      </p>

      {msg && (
        <div style={{ padding: '10px 14px', borderRadius: 8, marginBottom: 14, fontSize: 13.5, fontWeight: 600, background: msg.type === 'ok' ? '#f0fdf4' : '#fef2f2', color: msg.type === 'ok' ? '#166534' : '#991b1b', border: `1px solid ${msg.type === 'ok' ? '#bbf7d0' : '#fecaca'}` }}>{msg.text}</div>
      )}

      {/* ── Accounts (multi-account) ─────────────────────────────────── */}
      <div style={{ ...card, marginBottom: 16 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <KeyRound size={17} color={teal} /> Akun Vultr
          {configured ? <Pill tone="green">terhubung</Pill> : <Pill tone="amber">belum diisi</Pill>}
          <span style={{ marginLeft: 'auto', fontSize: 12, color: '#64748b', fontWeight: 600 }}>{accounts.length} akun</span>
        </div>
        <p style={{ margin: '2px 0 12px', fontSize: 12.5, color: '#64748b', lineHeight: 1.5 }}>
          Sambungkan beberapa akun Vultr. Order baru dideploy ke akun <b>default</b>; tiap server ingat akunnya sendiri.
          <b> Wajib</b> allowlist IP publik server ini di tiap akun (Account → API → Access Control), atau panggilan API ditolak.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
          {accounts.length === 0 && <div style={{ fontSize: 13, color: '#94a3b8', padding: '6px 0' }}>Belum ada akun tersimpan.</div>}
          {accounts.map((a) => {
            const sel = selAcct ? selAcct === a.id : a.isDefault;
            return (
              <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '10px 12px', borderRadius: 8, border: `1px solid ${sel ? teal : '#e2e8f0'}`, background: sel ? '#f0fdfa' : '#fff' }}>
                <button onClick={() => setSelAcct(a.isDefault ? null : a.id)} title="Lihat & kelola instance akun ini" style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0, flex: '1 1 180px', textAlign: 'left', flexWrap: 'wrap' }}>
                  <span style={{ width: 13, height: 13, borderRadius: '50%', border: `2px solid ${sel ? teal : '#cbd5e1'}`, background: sel ? teal : '#fff', flexShrink: 0 }} />
                  <span style={{ fontWeight: 800, color: '#0f172a', fontSize: 14 }}>{a.label}</span>
                  {a.isDefault && <Pill tone="teal">default</Pill>}
                  {!a.enabled && <Pill tone="slate">nonaktif</Pill>}
                  <span style={{ fontSize: 12, color: '#94a3b8', fontFamily: 'monospace' }}>{a.tokenTail ? '••••' + a.tokenTail : '—'}</span>
                </button>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {!a.isDefault && a.enabled && <button onClick={() => setDefaultAcct(a)} disabled={busy === 'acct-def-' + a.id} style={smallGhost}>Jadikan default</button>}
                  <button onClick={() => testAcct(a)} disabled={busy === 'acct-test-' + a.id} style={smallGhost}>{busy === 'acct-test-' + a.id ? '…' : 'Test'}</button>
                  <button onClick={() => toggleAcct(a)} disabled={busy === 'acct-en-' + a.id} style={smallGhost}>{a.enabled ? 'Nonaktifkan' : 'Aktifkan'}</button>
                  <button onClick={() => setAcctForm({ id: a.id, label: a.label, apiBase: a.apiBase, apiToken: '' })} style={smallGhost}>Edit</button>
                  <button onClick={() => deleteAcct(a)} disabled={busy === 'acct-del-' + a.id} style={{ ...smallGhost, color: '#b91c1c', borderColor: '#fecaca' }}>Hapus</button>
                </div>
              </div>
            );
          })}
        </div>

        {acctForm ? (
          <div style={{ padding: 12, borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc', marginBottom: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a', marginBottom: 10 }}>{acctForm.id ? 'Edit akun' : 'Tambah akun'}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, marginBottom: 10 }}>
              <label style={labelStyle}>Label
                <input style={inputStyle} value={acctForm.label} onChange={(e) => setAcctForm((f) => ({ ...f, label: e.target.value }))} placeholder="mis. Akun 2" />
              </label>
              <label style={labelStyle}>API key {acctForm.id && <span style={{ color: '#94a3b8', fontWeight: 500 }}>· kosongkan = tetap</span>}
                <input type="password" style={inputStyle} value={acctForm.apiToken} onChange={(e) => setAcctForm((f) => ({ ...f, apiToken: e.target.value }))} placeholder="PAT dari Vultr" autoComplete="off" />
              </label>
              <label style={labelStyle}>API base URL
                <input style={inputStyle} value={acctForm.apiBase} onChange={(e) => setAcctForm((f) => ({ ...f, apiBase: e.target.value }))} placeholder="https://api.vultr.com/v2" />
              </label>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button onClick={() => testAcct(null)} disabled={busy === 'acct-test-new' || !acctForm.apiToken} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155', opacity: (busy === 'acct-test-new' || !acctForm.apiToken) ? 0.6 : 1 }}>{busy === 'acct-test-new' ? <Loader2 size={15} className="spin" /> : <Wifi size={15} />} Test</button>
              <button onClick={saveAccount} disabled={busy === 'acct-save'} style={{ ...btn, background: teal, color: '#fff', opacity: busy === 'acct-save' ? 0.6 : 1 }}>{busy === 'acct-save' ? <Loader2 size={15} className="spin" /> : <Save size={15} />} Simpan</button>
              <button onClick={() => setAcctForm(null)} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#64748b' }}>Batal</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setAcctForm({ label: '', apiBase: 'https://api.vultr.com/v2', apiToken: '' })} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155', marginBottom: 12 }}><Plus size={13} /> Tambah akun</button>
        )}

        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', borderTop: '1px solid #f1f5f9', paddingTop: 12 }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#334155', fontWeight: 600, cursor: 'pointer' }}>
            <input type="checkbox" checked={enabledInput} onChange={(e) => setEnabledInput(e.target.checked)} /> Integrasi aktif (master switch)
          </label>
          <button onClick={saveConfig} disabled={busy === 'save'} style={{ ...smallBtn, background: teal, color: '#fff', marginLeft: 'auto', opacity: busy === 'save' ? 0.6 : 1 }}>
            {busy === 'save' ? <Loader2 size={13} className="spin" /> : <Save size={13} />} Simpan switch
          </button>
        </div>
      </div>

      {/* ── Account ──────────────────────────────────────────────────── */}
      {account && (
        <div style={{ ...card, marginBottom: 16 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Wallet size={17} color={teal} /> Akun Vultr
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
            {[
              ['Saldo', usd(account.balance), (account.balance != null && account.balance < 0) ? '#b91c1c' : '#166534'],
              ['Tagihan berjalan', usd(account.pendingCharges), '#92400e'],
              ['Pembayaran terakhir', usd(account.lastPaymentAmount), '#334155'],
              ['Instance aktif', acctStats ? `${acctStats.total}${acctStats.metal ? ` · ${acctStats.metal} metal` : ''}` : '—', '#0d9488'],
              ['Email', account.email || '—', '#334155'],
            ].map(([k, v, color]) => (
              <div key={k} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 12px' }}>
                <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>{k}</div>
                <div style={{ fontSize: 15, fontWeight: 800, color, marginTop: 2, wordBreak: 'break-all' }}>{v}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Instances ────────────────────────────────────────────────── */}
      {configured && (
        loadingInst && instances == null ? (
          <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div>
        ) : !instances?.length ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8', background: '#fff', border: '1px dashed #e2e8f0', borderRadius: 12 }}>
            <Server size={30} style={{ opacity: 0.4 }} />
            <div style={{ marginTop: 8 }}>Belum ada instance di akun ini.</div>
            <button onClick={openDeploy} style={{ ...smallBtn, background: teal, color: '#fff', marginTop: 12 }}><Plus size={13} /> Deploy instance pertama</button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {instances.map((it) => {
              const running = it.powerStatus === 'running';
              const installing = it.serverStatus && it.serverStatus !== 'ok' && it.serverStatus !== 'none';
              return (
                <div key={it.id} style={card}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, color: '#0f172a', fontSize: 15 }}>{it.label || it.hostname || it.id?.slice(0, 8)}</div>
                      <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
                        {it.region || '—'} · {it.plan || '—'} · {it.vcpu || '?'} vCPU / {gb(it.ramMb)} / {it.diskGb || '?'} GB · {it.os || '—'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <Pill tone={it.status === 'active' ? 'teal' : 'amber'}>{it.status || '—'}</Pill>
                      <Pill tone={running ? 'green' : 'slate'}>{it.powerStatus || '—'}</Pill>
                      {installing && <Pill tone="amber">{it.serverStatus}</Pill>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 12.5, color: '#475569', marginBottom: 12 }}>
                    {it.mainIp ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <code style={{ fontFamily: 'var(--font-mono, monospace)', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: 5, padding: '2px 8px', userSelect: 'all' }}>{it.mainIp}</code>
                        <button type="button" onClick={() => copy(it.mainIp)} title="Salin IP" style={{ ...smallBtn, padding: '3px 6px', background: '#fff', border: '1px solid #e2e8f0', color: '#475569' }}><Copy size={12} /></button>
                      </span>
                    ) : <span style={{ color: '#94a3b8' }}>IP belum diberikan…</span>}
                    <span style={{ color: '#94a3b8', marginLeft: 'auto', fontFamily: 'var(--font-mono, monospace)', fontSize: 11 }}>{it.id}</span>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    {running ? (
                      <button disabled={busy === it.id + 'stop'} onClick={() => power(it.id, 'stop')} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#b45309' }}><PowerOff size={14} /> Stop</button>
                    ) : (
                      <button disabled={busy === it.id + 'start'} onClick={() => power(it.id, 'start')} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#166534' }}><Power size={14} /> Start</button>
                    )}
                    <button disabled={busy === it.id + 'reboot'} onClick={() => power(it.id, 'reboot')} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155' }}><RotateCcw size={14} /> Reboot</button>
                    <button disabled={busy === it.id + 'reinstall'} onClick={() => reinstall(it)} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#1e40af' }}><RotateCw size={14} /> Reinstall</button>
                    <button disabled={busy === it.id + 'destroy'} onClick={() => destroy(it)} style={{ ...smallBtn, background: '#fff', border: '1px solid #fecaca', color: '#b91c1c', marginLeft: 'auto' }}><Trash2 size={14} /> Hapus</button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* ── Phase 2 reseller marketplace admin (catalogue on/off + orders) ── */}
      {configured && <ResellerPanel />}

      {/* ── Deploy modal (no backdrop-close) ─────────────────────────── */}
      {deployOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 16 }}>
          <div style={{ ...card, width: 480, maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto', padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}><Plus size={17} color={teal} /> Deploy instance Vultr</div>
              <button onClick={() => setDeployOpen(false)} style={{ ...smallBtn, padding: 6, background: '#fff', border: '1px solid #e2e8f0', color: '#64748b' }}><X size={16} /></button>
            </div>

            {busy === 'catalog' ? (
              <div style={{ padding: 30, textAlign: 'center', color: '#64748b' }}><Loader2 size={20} className="spin" /><div style={{ marginTop: 8, fontSize: 13 }}>Memuat katalog…</div></div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <label style={labelStyle}>Region
                  <select style={inputStyle} value={deployForm.region} onChange={(e) => setD('region', e.target.value)}>
                    <option value="">— pilih region —</option>
                    {regionOptions.map((r) => <option key={r.id} value={r.id}>{r.city}, {r.country} ({r.id})</option>)}
                  </select>
                </label>
                <label style={labelStyle}>Plan {deployForm.region && <span style={{ color: '#94a3b8', fontWeight: 500 }}>· {planCount} tersedia (VPS + Bare Metal)</span>}
                  <select style={inputStyle} value={deployForm.plan} onChange={(e) => setD('plan', e.target.value)} disabled={!deployForm.region}>
                    <option value="">{deployForm.region ? '— pilih plan —' : 'pilih region dulu'}</option>
                    {planGroups.map((g) => (
                      <optgroup key={g.label} label={g.label}>
                        {g.plans.map((p) => (
                          <option key={p.id} value={p.id}>{p.id} · {planSpec(p)} · {usd(p.monthlyCost)}/bln</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
                <label style={labelStyle}>OS
                  <select style={inputStyle} value={deployForm.osId} onChange={(e) => setD('osId', e.target.value)}>
                    <option value="">— pilih OS —</option>
                    {canPickWindows && (
                      <optgroup label="Windows (via Ubuntu dd-convert)">
                        <option value="win-2022">Windows Server 2022 — dd-convert</option>
                        <option value="win-2019">Windows Server 2019 — dd-convert</option>
                      </optgroup>
                    )}
                    {osOptions.map((o) => <option key={o.id} value={o.id}>{o.name}{o.arch ? ` (${o.arch})` : ''}</option>)}
                  </select>
                  {/^win/i.test(String(deployForm.osId)) && (
                    <span style={{ fontSize: 11, color: '#b45309', fontWeight: 500, marginTop: 4, display: 'block' }}>
                      Deploy Ubuntu lalu konversi ke Windows (~20 menit). Password Administrator dibuat otomatis.
                    </span>
                  )}
                  {config?.windowsEnabled && selectedPlanIsMetal && (
                    <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 500, marginTop: 4, display: 'block' }}>
                      Windows tidak tersedia untuk Bare Metal — pilih plan Cloud.
                    </span>
                  )}
                </label>
                <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <label style={labelStyle}>Label (opsional)
                    <input style={inputStyle} value={deployForm.label} onChange={(e) => setD('label', e.target.value)} placeholder="mis. edge-sgp-1" />
                  </label>
                  <label style={labelStyle}>Hostname (opsional)
                    <input style={inputStyle} value={deployForm.hostname} onChange={(e) => setD('hostname', e.target.value)} placeholder="vps.example.com" />
                  </label>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#334155', fontWeight: 600, cursor: 'pointer' }}>
                  <input type="checkbox" checked={deployForm.enableIpv6} onChange={(e) => setD('enableIpv6', e.target.checked)} /> Aktifkan IPv6
                </label>

                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
                  <button onClick={() => setDeployOpen(false)} style={{ ...btn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155' }}>Batal</button>
                  <button onClick={submitDeploy} disabled={busy === 'deploy'} style={{ ...btn, background: teal, color: '#fff', opacity: busy === 'deploy' ? 0.6 : 1 }}>
                    {busy === 'deploy' ? <Loader2 size={15} className="spin" /> : <Plus size={15} />} {/^win/i.test(String(deployForm.osId)) ? 'Deploy + Konversi Windows' : 'Deploy'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Windows-conversion progress (console, no backdrop-close) ──────── */}
      {convert && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 16 }}>
          <div style={{ ...card, width: 560, maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto', padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                {convert.state === 'running' ? <Loader2 size={17} color={teal} className="spin" /> : convert.state === 'done' ? <Check size={17} color="#16a34a" /> : <X size={17} color="#dc2626" />}
                Konversi Windows {convert.os ? `(${convert.os})` : ''}
              </div>
              {convert.state !== 'running' && (
                <button onClick={() => setConvert(null)} style={{ ...smallBtn, padding: 6, background: '#fff', border: '1px solid #e2e8f0', color: '#64748b' }}><X size={16} /></button>
              )}
            </div>

            <div style={{ fontSize: 12.5, color: '#334155', display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
              <div>Instance: <b>{convert.instanceId}</b>{convert.ip ? <> · IP <b>{convert.ip}</b></> : null}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                Status:&nbsp;
                <Pill tone={convert.state === 'done' ? 'green' : convert.state === 'error' ? 'red' : 'amber'}>
                  {convert.state === 'running' ? 'Berjalan…' : convert.state === 'done' ? 'Selesai — RDP siap' : 'Gagal'}
                </Pill>
              </div>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div>Login: <b>Administrator</b> · Password: <code style={{ fontSize: 12.5 }}>{convert.password || '—'}</code></div>
                {convert.password && <button onClick={() => copy(convert.password)} style={{ ...smallBtn, background: '#fff', border: '1px solid #cbd5e1', color: '#334155' }}><Copy size={13} /> Salin</button>}
              </div>
              {convert.state === 'running' && <div style={{ color: '#b45309' }}>Proses ~20 menit (kexec → dd image → boot Windows). Password sudah aman — biarkan jendela ini terbuka untuk memantau, atau tutup nanti.</div>}
              {convert.error && <div style={{ color: '#dc2626', fontWeight: 600 }}>Error: {convert.error}</div>}
            </div>

            <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', marginBottom: 4 }}>Log</div>
            <div style={{ background: '#0f172a', color: '#e2e8f0', borderRadius: 8, padding: 10, fontFamily: 'var(--font-mono, monospace)', fontSize: 11.5, lineHeight: 1.55, maxHeight: 260, overflowY: 'auto', whiteSpace: 'pre-wrap' }}>
              {(convert.logs || []).length === 0
                ? <span style={{ color: '#64748b' }}>menunggu log…</span>
                : convert.logs.map((l, i) => (
                    <div key={i} style={{ color: l.kind === 'error' ? '#fca5a5' : l.kind === 'sys' ? '#7dd3fc' : '#cbd5e1' }}>
                      <span style={{ color: '#475569' }}>{String(l.t || '').slice(11, 19)}</span> {l.line}
                    </div>
                  ))}
            </div>

            {convert.state !== 'running' && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                <button onClick={() => { setConvert(null); loadInstances(); }} style={{ ...btn, background: teal, color: '#fff' }}>Tutup</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
