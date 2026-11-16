'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Pencil, Trash2, X, Ticket, Power, Users, Boxes, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import EscapeToClose from '../../components/EscapeToClose';

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

const EMPTY = {
  code: '', description: '', type: 'PERCENT', value: 10,
  minOrderAmount: 0, maxDiscount: '', validFrom: '', validUntil: '',
  maxUses: '', perUserLimit: 1, isActive: true,
  applicablePackageIds: [],
};

function CouponModal({ initial, onClose, onSaved }) {
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState(initial ? {
    ...EMPTY, ...initial,
    value: Number(initial.value),
    minOrderAmount: Number(initial.minOrderAmount || 0),
    maxDiscount: initial.maxDiscount != null ? Number(initial.maxDiscount) : '',
    maxUses: initial.maxUses ?? '',
    perUserLimit: initial.perUserLimit ?? '',
    validFrom: initial.validFrom ? initial.validFrom.slice(0, 16) : '',
    validUntil: initial.validUntil ? initial.validUntil.slice(0, 16) : '',
    applicablePackageIds: Array.isArray(initial.applicablePackageIds) ? initial.applicablePackageIds : [],
  } : EMPTY);
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();

  // Product-scope picker: load the full package list once when the modal opens.
  const [pkgs, setPkgs] = useState([]);
  const [pkgSearch, setPkgSearch] = useState('');
  useEffect(() => {
    let active = true;
    api.get('/api/admin/coupons/packages')
      .then((d) => { if (active) setPkgs(d.packages || []); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  function togglePkg(id) {
    setForm((f) => {
      const set = new Set(f.applicablePackageIds || []);
      if (set.has(id)) set.delete(id); else set.add(id);
      return { ...f, applicablePackageIds: [...set] };
    });
  }

  const selectedIds = form.applicablePackageIds || [];
  const q = pkgSearch.trim().toLowerCase();
  const visiblePkgs = q
    ? pkgs.filter((p) => p.name.toLowerCase().includes(q) || (p.sellerName || '').toLowerCase().includes(q))
    : pkgs;

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        description: form.description || undefined,
        value: Number(form.value),
        minOrderAmount: Number(form.minOrderAmount) || 0,
        maxDiscount: form.maxDiscount !== '' ? Number(form.maxDiscount) : null,
        validFrom: form.validFrom ? new Date(form.validFrom).toISOString() : null,
        validUntil: form.validUntil ? new Date(form.validUntil).toISOString() : null,
        maxUses: form.maxUses !== '' ? Number(form.maxUses) : null,
        perUserLimit: form.perUserLimit !== '' ? Number(form.perUserLimit) : null,
        applicablePackageIds: Array.isArray(form.applicablePackageIds) ? form.applicablePackageIds : [],
        isActive: form.isActive,
      };
      if (isEdit) {
        await api.put(`/api/admin/coupons/${initial.id}`, payload);
        addToast('Kupon diperbarui', 'success');
      } else {
        await api.post('/api/admin/coupons', { ...payload, code: form.code, type: form.type });
        addToast('Kupon dibuat', 'success');
      }
      onSaved();
    } catch (e) {
      addToast(e.message || 'Gagal', 'error');
    } finally { setBusy(false); }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.4)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <EscapeToClose onClose={onClose} />
      <form onClick={(e) => e.stopPropagation()} onSubmit={save} style={{ background: '#fff', borderRadius: 12, padding: 24, maxWidth: 520, width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>{isEdit ? 'Edit Kupon' : 'Buat Kupon'}</h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
        </div>

        {!isEdit && (
          <div className="form-group" style={{ marginBottom: 10 }}>
            <label className="form-label">Kode Kupon</label>
            <input className="form-input" required value={form.code} maxLength={40}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="HEMAT10" style={{ fontFamily: 'var(--font-mono)', textTransform: 'uppercase' }} />
          </div>
        )}

        <div className="form-group" style={{ marginBottom: 10 }}>
          <label className="form-label">Deskripsi (opsional)</label>
          <input className="form-input" value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Diskon kemerdekaan" maxLength={255} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <div className="form-group">
            <label className="form-label">Tipe</label>
            <select className="form-input" value={form.type} disabled={isEdit}
              onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="PERCENT">Persen (%)</option>
              <option value="FIXED">Nominal (Rp)</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">{form.type === 'PERCENT' ? 'Nilai (%)' : 'Nilai (Rp)'}</label>
            <input className="form-input" type="number" required value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
              min={1} max={form.type === 'PERCENT' ? 100 : undefined} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <div className="form-group">
            <label className="form-label">Min. Order (Rp)</label>
            <input className="form-input" type="number" value={form.minOrderAmount}
              onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })} min={0} />
          </div>
          {form.type === 'PERCENT' && (
            <div className="form-group">
              <label className="form-label">Max Diskon (Rp, opsional)</label>
              <input className="form-input" type="number" value={form.maxDiscount}
                onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
                placeholder="tanpa batas" />
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <div className="form-group">
            <label className="form-label">Total Kuota (opsional)</label>
            <input className="form-input" type="number" value={form.maxUses}
              onChange={(e) => setForm({ ...form, maxUses: e.target.value })} placeholder="unlimited" />
          </div>
          <div className="form-group">
            <label className="form-label">Limit per User (opsional)</label>
            <input className="form-input" type="number" value={form.perUserLimit}
              onChange={(e) => setForm({ ...form, perUserLimit: e.target.value })} placeholder="unlimited" />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <div className="form-group">
            <label className="form-label">Berlaku Dari (opsional)</label>
            <input className="form-input" type="datetime-local" value={form.validFrom}
              onChange={(e) => setForm({ ...form, validFrom: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Berlaku Sampai (opsional)</label>
            <input className="form-input" type="datetime-local" value={form.validUntil}
              onChange={(e) => setForm({ ...form, validUntil: e.target.value })} />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Boxes size={14} /> Berlaku untuk produk
          </label>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '0 0 8px' }}>
            {selectedIds.length === 0
              ? 'Kosong = kupon berlaku untuk semua produk.'
              : `Kupon hanya berlaku untuk ${selectedIds.length} produk terpilih.`}
          </p>
          <div style={{ position: 'relative', marginBottom: 8 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input className="form-input" style={{ paddingLeft: 30 }} placeholder="Cari nama produk atau seller…"
              value={pkgSearch} onChange={(e) => setPkgSearch(e.target.value)} />
          </div>
          {selectedIds.length > 0 && (
            <button type="button" className="btn btn-sm" style={{ marginBottom: 8 }}
              onClick={() => setForm({ ...form, applicablePackageIds: [] })}>
              Hapus pilihan (berlaku semua)
            </button>
          )}
          <div style={{ maxHeight: 180, overflowY: 'auto', border: '1px solid var(--border, #e2e8f0)', borderRadius: 7, padding: 6 }}>
            {pkgs.length === 0 ? (
              <p style={{ fontSize: 12, color: 'var(--text-muted)', padding: 8, margin: 0 }}>Memuat produk…</p>
            ) : visiblePkgs.length === 0 ? (
              <p style={{ fontSize: 12, color: 'var(--text-muted)', padding: 8, margin: 0 }}>Tidak ada produk cocok.</p>
            ) : visiblePkgs.map((p) => (
              <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 6px', fontSize: 13, cursor: 'pointer', borderRadius: 6 }}>
                <input type="checkbox" checked={selectedIds.includes(p.id)} onChange={() => togglePkg(p.id)} />
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.name}
                  <span style={{ color: 'var(--text-muted)', marginLeft: 6, fontSize: 11 }}>· {p.sellerName}</span>
                  {!p.isActive && <span style={{ color: '#ef4444', marginLeft: 6, fontSize: 11 }}>(nonaktif)</span>}
                </span>
              </label>
            ))}
          </div>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, fontSize: 13 }}>
          <input type="checkbox" checked={form.isActive}
            onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
          Aktif
        </label>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
        </div>
      </form>
    </div>
  );
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.get('/api/admin/coupons');
      setCoupons(d.coupons || []);
    } catch (e) {
      addToast(e.message || 'Gagal memuat', 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  async function del(c) {
    if (!confirm(`Hapus kupon ${c.code}?`)) return;
    try {
      await api.delete(`/api/admin/coupons/${c.id}`);
      addToast('Kupon dihapus', 'success');
      await load();
    } catch (e) {
      addToast(e.message || 'Gagal', 'error');
    }
  }

  async function toggleActive(c) {
    try {
      await api.put(`/api/admin/coupons/${c.id}`, { isActive: !c.isActive });
      await load();
    } catch (e) {
      addToast(e.message || 'Gagal', 'error');
    }
  }

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>
          <Ticket size={20} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Kupon Promo
        </h1>
        <p className={styles.pageSubtitle}>
          Kupon platform-funded — diskon ditanggung platform, seller tetap dapat earning penuh.
          {' '}Voucher toko buatan seller (ditanggung seller) dipantau di{' '}
          <Link href="/admin/promotions" style={{ color: '#0d9488', fontWeight: 600 }}>Promosi Seller &amp; Afiliasi</Link>.
        </p>
      </div>

      <div style={{ marginBottom: 14 }}>
        <button className="btn btn-primary btn-sm" onClick={() => setModal({})}>
          <Plus size={14} /> Buat Kupon
        </button>
      </div>

      {loading ? <div className="spinner" /> : coupons.length === 0 ? (
        <div className={styles.card} style={{ textAlign: 'center', padding: 40 }}>
          <Ticket size={42} color="#94a3b8" style={{ marginBottom: 10 }} />
          <p style={{ color: 'var(--text-muted)' }}>Belum ada kupon. Buat kupon pertama untuk kampanye marketing.</p>
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }} className={styles.card}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                <th style={{ padding: '8px 6px' }}>Kode</th>
                <th style={{ padding: '8px 6px' }}>Diskon</th>
                <th style={{ padding: '8px 6px' }}>Min Order</th>
                <th style={{ padding: '8px 6px' }}>Pemakaian</th>
                <th style={{ padding: '8px 6px' }}>Berlaku</th>
                <th style={{ padding: '8px 6px' }}>Status</th>
                <th style={{ padding: '8px 6px' }}></th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px 6px' }}>
                    <code style={{ fontWeight: 700 }}>{c.code}</code>
                    {c.description && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.description}</div>}
                    {Array.isArray(c.applicablePackageIds) && c.applicablePackageIds.length > 0 && (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3, marginTop: 3, fontSize: 10, fontWeight: 600, color: '#0f766e', background: '#ccfbf1', padding: '1px 6px', borderRadius: 5 }}>
                        <Boxes size={9} /> {c.applicablePackageIds.length} produk
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '8px 6px' }}>
                    {c.type === 'PERCENT' ? `${Number(c.value)}%` : rupiah(c.value)}
                    {c.maxDiscount && <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>max {rupiah(c.maxDiscount)}</div>}
                  </td>
                  <td style={{ padding: '8px 6px' }}>{Number(c.minOrderAmount) > 0 ? rupiah(c.minOrderAmount) : '-'}</td>
                  <td style={{ padding: '8px 6px' }}>
                    {c._count?.redemptions || 0}{c.maxUses ? ` / ${c.maxUses}` : ''}
                    {c.perUserLimit && <div style={{ fontSize: 10, color: 'var(--text-muted)' }}><Users size={9} style={{ verticalAlign: 'middle' }} /> {c.perUserLimit}/user</div>}
                  </td>
                  <td style={{ padding: '8px 6px', fontSize: 11 }}>
                    {c.validUntil ? `s/d ${new Date(c.validUntil).toLocaleDateString('id-ID')}` : 'selamanya'}
                  </td>
                  <td style={{ padding: '8px 6px' }}>
                    <button onClick={() => toggleActive(c)} className="btn btn-sm" style={{ padding: '2px 8px', fontSize: 11, background: c.isActive ? '#dcfce7' : '#f1f5f9', color: c.isActive ? '#166534' : '#64748b' }}>
                      <Power size={10} /> {c.isActive ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  <td style={{ padding: '8px 6px', whiteSpace: 'nowrap' }}>
                    <button className="btn btn-sm" onClick={() => setModal(c)} style={{ padding: '2px 8px' }}><Pencil size={12} /></button>
                    <button className="btn btn-sm" onClick={() => del(c)} style={{ padding: '2px 8px', color: '#b91c1c', marginLeft: 4 }}><Trash2 size={12} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <CouponModal
          initial={modal.id ? modal : null}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); load(); }}
        />
      )}
    </>
  );
}
