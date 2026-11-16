'use client';

import { useCallback, useEffect, useState } from 'react';
import { Zap, Plus, Pencil, Trash2, RefreshCw, TrendingUp, DollarSign, X } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import EscapeToClose from '../../components/EscapeToClose';

function fmtPrice(p) { return 'Rp ' + Number(p || 0).toLocaleString('id-ID'); }
function fmtGb(gb) { if (gb >= 1024) return (gb / 1024).toFixed(0) + ' TB'; return gb.toFixed(0) + ' GB'; }

export default function AdminTopupPackagesPage() {
  const [packages, setPackages] = useState([]);
  const [revenue, setRevenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pkgs, rev] = await Promise.all([
        api.get('/api/admin/topup-packages'),
        api.get('/api/admin/topup/revenue'),
      ]);
      setPackages(pkgs.packages || []);
      setRevenue(rev);
    } catch (e) {
      addToast(e.message || 'Gagal memuat', 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  async function save(form) {
    try {
      if (editing?.id) {
        await api.put(`/api/admin/topup-packages/${editing.id}`, form);
        addToast('Paket diupdate', 'success');
      } else {
        await api.post('/api/admin/topup-packages', form);
        addToast('Paket dibuat', 'success');
      }
      setEditing(null);
      await load();
    } catch (e) {
      addToast(e.message || 'Gagal simpan', 'error');
    }
  }

  async function remove(id) {
    if (!confirm('Hapus paket platform ini? Order yang sudah ada tetap valid.')) return;
    try {
      await api.delete(`/api/admin/topup-packages/${id}`);
      addToast('Paket dihapus', 'success');
      await load();
    } catch (e) {
      addToast(e.message || 'Gagal hapus', 'error');
    }
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Memuat…</div>;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Paket Top-up Platform Default</h1>
          <p className={styles.pageSubtitle}>Paket yang dipakai semua VPS — seller bisa override dengan pricing sendiri</p>
        </div>
        <button onClick={load} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {revenue && (
        <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 16 }}>
          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ background: '#d1fae5', color: '#047857' }}><DollarSign size={18} /></div>
            <div className={styles.statValue}>{fmtPrice(revenue.all.platformRevenue)}</div>
            <div className={styles.statLabel}>Platform Fee (Lifetime)</div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>{revenue.all.count} order applied</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ background: '#dbeafe', color: '#1d4ed8' }}><TrendingUp size={18} /></div>
            <div className={styles.statValue}>{fmtPrice(revenue.last30Days.platformRevenue)}</div>
            <div className={styles.statLabel}>Fee (30 hari)</div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>{revenue.last30Days.count} order</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ background: '#f3e8ff', color: '#7c3aed' }}><Zap size={18} /></div>
            <div className={styles.statValue}>{fmtPrice(revenue.all.totalAmount)}</div>
            <div className={styles.statLabel}>Total GMV Top-up</div>
          </div>
        </div>
      )}

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 className={styles.cardTitle} style={{ margin: 0 }}>Paket Aktif</h3>
          <button onClick={() => setEditing('new')} className="btn btn-sm"
            style={{ background: '#0d9488', color: '#fff', display: 'inline-flex', gap: 4, alignItems: 'center' }}>
            <Plus size={12} /> Buat Paket
          </button>
        </div>
        {packages.length === 0 ? (
          <div className={styles.emptyState}><div className={styles.emptyTitle}>Belum ada paket</div></div>
        ) : (
          <ResponsiveTable
            data={packages}
            rowKey={(p) => p.id}
            columns={[
              { key: 'label', header: 'Label', primary: true, render: (p) => p.label },
              { key: 'status', header: 'Status', mobileHeader: true, render: (p) => <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 600, borderRadius: 999, background: p.isActive ? '#d1fae5' : '#fee2e2', color: p.isActive ? '#065f46' : '#991b1b' }}>{p.isActive ? 'Active' : 'Inactive'}</span> },
              { key: 'sort', header: 'Sort', cellStyle: { color: '#94a3b8' }, render: (p) => p.sortOrder },
              { key: 'quota', header: 'Kuota', render: (p) => fmtGb(p.bytesGb) },
              { key: 'price', header: 'Harga', render: (p) => fmtPrice(p.price) },
              {
                key: 'action', header: 'Aksi', align: 'right', mobileFullWidth: true,
                render: (p) => (
                  <>
                    <button onClick={() => setEditing(p)} className="btn btn-sm" style={{ background: '#3b82f6', color: '#fff', marginRight: 4 }}><Pencil size={11} /> Edit</button>
                    <button onClick={() => remove(p.id)} className="btn btn-sm" style={{ background: '#ef4444', color: '#fff' }}><Trash2 size={11} /> Hapus</button>
                  </>
                ),
              },
            ]}
          />
        )}
      </div>

      {revenue?.recent?.length > 0 && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Order Top-up Terbaru</h3>
          <ResponsiveTable
            data={revenue.recent}
            rowKey={(o) => o.id}
            columns={[
              { key: 'order', header: 'Order', primary: true, cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 11 }, render: (o) => <span style={{ fontFamily: 'var(--font-mono)' }}>{o.id.slice(0, 8)}</span> },
              { key: 'status', header: 'Status', mobileHeader: true, render: (o) => <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 600, borderRadius: 999, background: o.status === 'APPLIED' ? '#d1fae5' : o.status === 'FAILED' ? '#fee2e2' : '#fef3c7', color: o.status === 'APPLIED' ? '#065f46' : o.status === 'FAILED' ? '#991b1b' : '#92400e' }}>{o.status}</span> },
              { key: 'vps', header: 'VPS', cellStyle: { fontFamily: 'var(--font-mono)' }, render: (o) => o.hostname },
              { key: 'bytes', header: 'Bytes', render: (o) => `${(Number(o.bytesGranted) / 1073741824).toFixed(0)} GB` },
              { key: 'amount', header: 'Amount', render: (o) => fmtPrice(o.amount) },
              { key: 'gateway', header: 'Gateway', render: (o) => o.gateway || '-' },
              { key: 'date', header: 'Tanggal', cellStyle: { fontSize: 11, color: '#64748b' }, render: (o) => new Date(o.createdAt).toLocaleString('id-ID') },
            ]}
          />
        </div>
      )}

      <EditorModal
        open={!!editing}
        initial={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
        onSave={save}
      />
    </>
  );
}

function EditorModal({ open, initial, onClose, onSave }) {
  const [label, setLabel] = useState('');
  const [bytesGb, setBytesGb] = useState(100);
  const [price, setPrice] = useState(25000);
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (open) {
      setLabel(initial?.label || 'Top-up 100 GB');
      setBytesGb(initial?.bytesGb || 100);
      setPrice(initial?.price || 25000);
      setSortOrder(initial?.sortOrder || 0);
      setIsActive(initial?.isActive ?? true);
    }
  }, [open, initial]);

  if (!open) return null;
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
    }}>
      <EscapeToClose onClose={onClose} />
      <form onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onSave({ label, bytesGb: +bytesGb, price: +price, sortOrder: +sortOrder, isActive }); }}
        style={{
          background: '#fff', borderRadius: 12, padding: 24,
          maxWidth: 440, width: '90%', boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
        }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>{initial ? 'Edit' : 'Buat'} Paket Platform</h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
        </div>
        <label style={{ fontSize: 12, fontWeight: 600 }}>Label</label>
        <input value={label} onChange={(e) => setLabel(e.target.value)} required maxLength={80}
          className="input" style={{ width: '100%', marginBottom: 12 }} />
        <label style={{ fontSize: 12, fontWeight: 600 }}>Kuota (GB)</label>
        <input type="number" value={bytesGb} onChange={(e) => setBytesGb(e.target.value)} required min={1} max={102400}
          className="input" style={{ width: '100%', marginBottom: 12 }} />
        <label style={{ fontSize: 12, fontWeight: 600 }}>Harga (Rp)</label>
        <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} required min={1}
          className="input" style={{ width: '100%', marginBottom: 12 }} />
        <label style={{ fontSize: 12, fontWeight: 600 }}>Sort order (kecil → tampil dulu)</label>
        <input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)}
          className="input" style={{ width: '100%', marginBottom: 12 }} />
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, marginBottom: 16 }}>
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Aktif
        </label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" onClick={onClose} className="btn btn-sm btn-secondary">Batal</button>
          <button type="submit" className="btn btn-sm" style={{ background: '#0d9488', color: '#fff' }}>Simpan</button>
        </div>
      </form>
    </div>
  );
}
