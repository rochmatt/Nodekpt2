'use client';

/**
 * Admin → Pembayaran QRIS (QRIS ShopeePay fallback while iPaymu is down, 2026-11-20).
 * Bills buyers opened, notifications the owner's phone forwarded, and the phone setup.
 * "Konfirmasi lunas" settles a bill through the same pipeline as a gateway payment, so only
 * press it after seeing the money in the ShopeePay app — never on a buyer's screenshot.
 */
import { useEffect, useState } from 'react';
import { QrCode, RefreshCw, CheckCircle2, XCircle, KeyRound, Smartphone, AlertTriangle, Copy } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';

const card = { background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 7, padding: 16, marginBottom: 16 };
const th = { textAlign: 'left', padding: '8px 10px', fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 600, borderBottom: '1px solid var(--border-color)', whiteSpace: 'nowrap' };
const td = { padding: '8px 10px', fontSize: 13, borderBottom: '1px solid var(--border-color)', verticalAlign: 'top' };
const btn = { display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', borderRadius: 7, fontSize: 12, fontWeight: 600, cursor: 'pointer', border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', whiteSpace: 'nowrap' };
const primary = { ...btn, background: 'var(--accent-primary)', borderColor: 'var(--accent-primary)', color: 'var(--text-inverse)' };

const BILL = { OPEN: ['Menunggu', 'var(--tw-amber-700)'], PAID: ['Lunas', 'var(--tw-emerald-700)'], CANCELLED: ['Dibatalkan', 'var(--text-tertiary)'] };
const NOTE = {
  MATCHED: ['Cocok otomatis', 'var(--tw-emerald-700)'], RESOLVED: ['Dicocokkan admin', 'var(--tw-emerald-700)'],
  UNMATCHED: ['Belum cocok', 'var(--tw-red-600)'], NO_AMOUNT: ['Tanpa nominal', 'var(--text-tertiary)'],
  IGNORED: ['Bukan dana masuk', 'var(--text-tertiary)'], DUPLICATE: ['Duplikat', 'var(--text-tertiary)'], DISMISSED: ['Diabaikan admin', 'var(--text-tertiary)'],
};
const NEEDS_ACTION = ['UNMATCHED', 'NO_AMOUNT', 'IGNORED'];
const rp = (v) => (v == null ? '-' : `Rp ${Number(v).toLocaleString('id-ID')}`);
const wib = (d) => (d ? `${new Date(d).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'short', timeStyle: 'short' })}` : '-');
const Badge = ({ map, value }) => <span style={{ fontWeight: 700, fontSize: 12, color: (map[value] || [])[1] }}>{(map[value] || [value])[0]}</span>;
const fetchData = () => api.get('/api/admin/qris-payments');

export default function QrisPaymentsPage() {
  const { addToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [newKey, setNewKey] = useState(null);
  const [pick, setPick] = useState({});

  useEffect(() => {
    let alive = true;
    fetchData()
      .then((d) => { if (alive) setData(d); })
      .catch((e) => { if (alive) addToast(e.message, 'error'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [addToast]);

  async function refresh() {
    setLoading(true);
    try { setData(await fetchData()); } catch (e) { addToast(e.message, 'error'); } finally { setLoading(false); }
  }

  async function act(key, question, path, body = {}) {
    if (question && !window.confirm(question)) return;
    setBusy(key);
    try {
      const r = await api.post(`/api/admin/qris-payments${path}`, body);
      if (r && r.ok === false) addToast(`Tercatat lunas, tetapi penyaluran gagal (HTTP ${r.status}). Lihat kolom Penyaluran.`, 'error');
      else addToast('Berhasil', 'success');
      await refresh();
    } catch (e) {
      addToast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  }

  async function makeKey() {
    if (data?.setup?.hasKey && !window.confirm('Buat kunci baru? Kunci lama di HP langsung berhenti bekerja.')) return;
    setBusy('key');
    try { setNewKey((await api.post('/api/admin/qris-payments/key', {})).key); await refresh(); }
    catch (e) { addToast(e.message, 'error'); }
    finally { setBusy(null); }
  }

  const s = data?.setup;
  const bills = data?.bills || [];
  const notes = data?.notifications || [];
  const matchable = bills.filter((b) => b.status !== 'PAID');
  const copy = (text) => navigator.clipboard?.writeText(text).then(() => addToast('Disalin', 'success'));

  return (
    <div style={{ padding: 20, maxWidth: 1200 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 22, margin: 0 }}><QrCode size={22} /> Pembayaran QRIS ShopeePay</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
            Cadangan saat iPaymu down. Tiap tagihan punya nominal unik; lunas otomatis dari notifikasi HP, atau konfirmasi di sini setelah dana terlihat di aplikasi ShopeePay.
          </p>
        </div>
        <button type="button" style={btn} onClick={refresh} disabled={loading}><RefreshCw size={14} /> Muat ulang</button>
      </div>

      {s && (
        <div style={card}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, fontSize: 13 }}>
            <div><div style={{ color: 'var(--text-tertiary)' }}>Status</div><b>{s.enabled ? 'Aktif' : 'Nonaktif'}</b>{s.payloadError && <div style={{ color: 'var(--tw-red-600)' }}>Isi QRIS tidak valid: {s.payloadError}</div>}</div>
            <div><div style={{ color: 'var(--text-tertiary)' }}>Ditawarkan ke pembeli sekarang</div><b>{s.offeredNow ? 'Ya (iPaymu sedang down)' : 'Tidak'}</b></div>
            <div><div style={{ color: 'var(--text-tertiary)' }}>Nama penerima di QR</div><b>{s.merchantName || '-'}</b></div>
            <div><div style={{ color: 'var(--text-tertiary)' }}>Notifikasi HP terakhir</div><b>{wib(s.lastNotificationAt)}</b></div>
          </div>
          {!s.enabled && <p style={{ fontSize: 13, margin: '12px 0 0', color: 'var(--text-secondary)' }}>Aktifkan dan isi QRIS di Pengaturan → Payment → &quot;QRIS ShopeePay cadangan&quot;.</p>}

          <details style={{ marginTop: 14 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}><Smartphone size={14} /> Pasang deteksi otomatis di HP (MacroDroid)</summary>
            <ol style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text-secondary)', paddingLeft: 20 }}>
              <li>Pakai HP Android yang login aplikasi ShopeePay/Shopee Partner penerima dana. Pasang <b>MacroDroid</b> dari Play Store dan izinkan <i>Akses notifikasi</i>.</li>
              <li>Buat kunci di bawah ({s.hasKey ? 'kunci sudah ada; buat baru hanya kalau kunci lama hilang' : 'belum ada kunci'}).</li>
              <li>Macro baru → Pemicu: <b>Notifikasi → Notifikasi diterima</b> → pilih aplikasi ShopeePay/Shopee Partner.</li>
              <li>Aksi: <b>Koneksi → HTTP Request</b>. Metode <b>POST</b>, URL <code>{s.webhookUrl}</code> <button type="button" style={{ ...btn, padding: '1px 6px' }} onClick={() => copy(s.webhookUrl)}><Copy size={12} /></button></li>
              <li>Header: <code>X-NodeKPT-Key</code> = kunci. Body (application/json): <code>{'{"title":"<judul notifikasi>","text":"<teks notifikasi>"}'}</code>. Isi kedua nilai dengan magic text &quot;Notification title&quot; dan &quot;Notification text&quot; di MacroDroid.</li>
              <li>Matikan optimasi baterai untuk MacroDroid dan biarkan HP tetap online. Uji dengan &quot;Test actions&quot;: satu baris baru harus muncul di tabel notifikasi di bawah.</li>
            </ol>
            <button type="button" style={btn} onClick={makeKey} disabled={busy === 'key'}><KeyRound size={14} /> {s.hasKey ? 'Buat kunci baru' : 'Buat kunci'}</button>
            {newKey && (
              <div style={{ marginTop: 10, padding: 10, borderRadius: 7, background: 'var(--tint-accent-bg)', fontSize: 13 }}>
                Kunci (hanya ditampilkan sekali): <code style={{ wordBreak: 'break-all' }}>{newKey}</code>{' '}
                <button type="button" style={{ ...btn, padding: '1px 6px' }} onClick={() => copy(newKey)}><Copy size={12} /></button>
              </div>
            )}
          </details>
        </div>
      )}

      <div style={card}>
        <h2 style={{ fontSize: 16, margin: '0 0 10px' }}>Tagihan</h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>{['Dibuat (WIB)', 'Untuk', 'Pembeli', 'Total', 'Status', 'Klaim pembeli', 'Lunas', 'Penyaluran', ''].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>
              {bills.length === 0 && <tr><td style={td} colSpan={9}>{loading ? 'Memuat…' : 'Belum ada tagihan QRIS.'}</td></tr>}
              {bills.map((b) => (
                <tr key={b.id}>
                  <td style={td}>{wib(b.createdAt)}</td>
                  <td style={td}>{b.label || b.referenceId}<div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{b.kind}</div></td>
                  <td style={td}>{b.buyer ? <>{b.buyer.name}<div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{b.buyer.email}</div></> : '-'}</td>
                  <td style={td}><b>{rp(b.amount)}</b><div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{rp(b.baseAmount)} + kode {b.uniqueCode}</div></td>
                  <td style={td}><Badge map={BILL} value={b.status} /></td>
                  <td style={td}>{b.claimedAt ? <span style={{ color: 'var(--tw-amber-700)', fontWeight: 600 }}>{wib(b.claimedAt)}</span> : '-'}</td>
                  <td style={td}>{b.paidAt ? <>{wib(b.paidAt)}<div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{b.paidVia === 'phone' ? 'otomatis (HP)' : 'admin'}</div></> : '-'}</td>
                  <td style={td}>
                    {b.settledAt ? <span style={{ color: 'var(--tw-emerald-700)' }}><CheckCircle2 size={14} style={{ verticalAlign: -2 }} /> {wib(b.settledAt)}</span>
                      : b.settleError ? <span style={{ color: 'var(--tw-red-600)', fontSize: 12 }}><AlertTriangle size={13} style={{ verticalAlign: -2 }} /> {b.settleError}</span> : '-'}
                  </td>
                  <td style={{ ...td, whiteSpace: 'nowrap' }}>
                    {b.status !== 'PAID' && (
                      <button type="button" style={primary} disabled={!!busy}
                        onClick={() => act(b.id, `Konfirmasi LUNAS ${rp(b.amount)}?\n\nPastikan dana ${rp(b.amount)} sudah masuk di aplikasi ShopeePay. Jangan percaya screenshot pembeli.`, `/${b.id}/confirm`)}>
                        <CheckCircle2 size={13} /> Konfirmasi lunas
                      </button>
                    )}{' '}
                    {b.status === 'OPEN' && (
                      <button type="button" style={btn} disabled={!!busy} onClick={() => act(b.id, `Batalkan tagihan ${rp(b.amount)}? Kalau dana ternyata masuk nanti, notifikasinya muncul sebagai "Belum cocok".`, `/${b.id}/cancel`)}>
                        <XCircle size={13} /> Batalkan
                      </button>
                    )}
                    {b.status === 'PAID' && !b.settledAt && (
                      <button type="button" style={btn} disabled={!!busy} onClick={() => act(b.id, null, `/${b.id}/settle`)}><RefreshCw size={13} /> Salurkan ulang</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={card}>
        <h2 style={{ fontSize: 16, margin: '0 0 10px' }}>Notifikasi dari HP</h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>{['Diterima (WIB)', 'Nominal', 'Status', 'Teks / catatan', ''].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>
              {notes.length === 0 && <tr><td style={td} colSpan={5}>{loading ? 'Memuat…' : 'Belum ada notifikasi dari HP.'}</td></tr>}
              {notes.map((n) => {
                const choice = pick[n.id] ?? matchable.find((b) => n.amount != null && Number(b.amount) === Number(n.amount))?.id ?? '';
                return (
                  <tr key={n.id}>
                    <td style={td}>{wib(n.createdAt)}</td>
                    <td style={td}><b>{rp(n.amount)}</b></td>
                    <td style={td}><Badge map={NOTE} value={n.status} /></td>
                    <td style={{ ...td, maxWidth: 420 }}>
                      <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{n.text}</div>
                      {n.note && <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>{n.note}</div>}
                    </td>
                    <td style={{ ...td, whiteSpace: 'nowrap' }}>
                      {NEEDS_ACTION.includes(n.status) && (
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                          <select className="form-input" style={{ fontSize: 12, padding: '4px 6px', maxWidth: 220 }} value={choice} onChange={(e) => setPick((p) => ({ ...p, [n.id]: e.target.value }))}>
                            <option value="">Pilih tagihan…</option>
                            {matchable.map((b) => <option key={b.id} value={b.id}>{rp(b.amount)} · {b.label || b.referenceId.slice(0, 8)}{b.status === 'CANCELLED' ? ' (dibatalkan)' : ''}</option>)}
                          </select>
                          <button type="button" style={primary} disabled={!!busy || !choice}
                            onClick={() => act(n.id, 'Tandai tagihan terpilih LUNAS dengan dana dari notifikasi ini?', `/notifications/${n.id}/match`, { paymentId: choice })}>
                            Cocokkan
                          </button>
                          <button type="button" style={btn} disabled={!!busy} onClick={() => act(n.id, null, `/notifications/${n.id}/dismiss`)}>Abaikan</button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
