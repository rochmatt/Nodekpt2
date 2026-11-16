'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Zap, Plus, Pencil, Trash2, RefreshCw, TrendingUp, Power, X } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import EscapeToClose from '../../components/EscapeToClose';

function fmtPrice(p) { return 'Rp ' + Number(p || 0).toLocaleString('id-ID'); }
function fmtGb(gb) {
  if (gb >= 1024) return (gb / 1024).toFixed(0) + ' TB';
  return gb.toFixed(0) + ' GB';
}

export default function SellerTopupPackagesPage() {
  const t = useTranslations('sellerTopup');
  const tc = useTranslations('common');
  const [overrides, setOverrides] = useState([]);
  const [defaults, setDefaults] = useState([]);
  const [revenue, setRevenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);   // null | 'new' | row
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pkgs, rev] = await Promise.all([
        api.get('/api/seller/topup-packages'),
        api.get('/api/seller/topup-revenue'),
      ]);
      setOverrides(pkgs.overrides || []);
      setDefaults(pkgs.platformDefaults || []);
      setRevenue(rev);
    } catch (e) {
      addToast(e.message || t('loadError'), 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  async function save(form) {
    try {
      if (editing?.id) {
        await api.put(`/api/seller/topup-packages/${editing.id}`, form);
        addToast(t('pkgUpdated'), 'success');
      } else {
        await api.post('/api/seller/topup-packages', form);
        addToast(t('pkgCreated'), 'success');
      }
      setEditing(null);
      await load();
    } catch (e) {
      addToast(e.message || t('saveError'), 'error');
    }
  }

  async function remove(id) {
    if (!confirm(t('deleteConfirm'))) return;
    try {
      await api.delete(`/api/seller/topup-packages/${id}`);
      addToast(t('pkgDeleted'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('deleteError'), 'error');
    }
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>{tc('loading')}</div>;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('title')}</h1>
          <p className={styles.pageSubtitle}>{t('subtitle')}</p>
        </div>
        <button onClick={load} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
          <RefreshCw size={14} /> {tc('refresh')}
        </button>
      </div>

      {/* Revenue summary */}
      {revenue && (
        <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 16 }}>
          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ background: '#d1fae5', color: '#047857' }}><TrendingUp size={18} /></div>
            <div className={styles.statValue}>{fmtPrice(revenue.all.netEarning)}</div>
            <div className={styles.statLabel}>{t('netLifetime')}</div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>{t('ordersCount', { count: revenue.all.count })}</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ background: '#dbeafe', color: '#1d4ed8' }}><Zap size={18} /></div>
            <div className={styles.statValue}>{fmtPrice(revenue.last30Days.netEarning)}</div>
            <div className={styles.statLabel}>{t('net30')}</div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>{t('ordersCount', { count: revenue.last30Days.count })}</div>
          </div>
        </div>
      )}

      {/* My overrides */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 className={styles.cardTitle} style={{ margin: 0 }}>{t('myPackages')}</h3>
          <button onClick={() => setEditing('new')} className="btn btn-sm"
            style={{ background: '#0d9488', color: '#fff', display: 'inline-flex', gap: 4, alignItems: 'center' }}>
            <Plus size={12} /> {t('createOverride')}
          </button>
        </div>
        {overrides.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyTitle}>{t('noOverrides')}</div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>{t('noOverridesDesc')}</div>
          </div>
        ) : (
          <ResponsiveTable
            data={overrides}
            rowKey={(p) => p.id}
            columns={[
              { key: 'label', header: t('colLabel'), primary: true, render: (p) => p.label },
              {
                key: 'status', header: t('colStatus'), mobileHeader: true,
                render: (p) => (
                  <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 600, borderRadius: 999, background: p.isActive ? '#d1fae5' : '#fee2e2', color: p.isActive ? '#065f46' : '#991b1b' }}>
                    {p.isActive ? t('statusActive') : t('statusInactive')}
                  </span>
                ),
              },
              { key: 'quota', header: t('colQuota'), render: (p) => fmtGb(p.bytesGb) },
              { key: 'price', header: t('colPrice'), render: (p) => fmtPrice(p.price) },
              {
                key: 'action', header: t('colAction'), align: 'right', mobileFullWidth: true,
                render: (p) => (
                  <>
                    <button onClick={() => setEditing(p)} className="btn btn-sm" style={{ background: '#3b82f6', color: '#fff', marginRight: 4 }}><Pencil size={11} /> {tc('edit')}</button>
                    <button onClick={() => remove(p.id)} className="btn btn-sm" style={{ background: '#ef4444', color: '#fff' }}><Trash2 size={11} /> {tc('delete')}</button>
                  </>
                ),
              },
            ]}
          />
        )}
      </div>

      {/* Platform defaults */}
      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 8 }}>Platform Default (Fallback)</h3>
        <p style={{ fontSize: 12, color: '#64748b', marginTop: 0, marginBottom: 12 }}>
          {t('platformDefaultDesc')}
        </p>
        {defaults.length === 0 ? (
          <div className={styles.emptyState}><div className={styles.emptyTitle}>{t('noPlatform')}</div></div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className={styles.table}>
              <thead><tr><th>{t('colLabel')}</th><th>{t('colQuota')}</th><th>{t('colPrice')}</th></tr></thead>
              <tbody>
                {defaults.map((p) => (
                  <tr key={p.id}>
                    <td>{p.label}</td>
                    <td>{fmtGb(p.bytesGb)}</td>
                    <td>{fmtPrice(p.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
  const t = useTranslations('sellerTopup');
  const tc = useTranslations('common');
  const [label, setLabel] = useState('');
  const [bytesGb, setBytesGb] = useState(100);
  const [price, setPrice] = useState(25000);
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (open) {
      setLabel(initial?.label || 'Top-up 100 GB');
      setBytesGb(initial?.bytesGb || 100);
      setPrice(initial?.price || 25000);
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
        onSubmit={(e) => { e.preventDefault(); onSave({ label, bytesGb: +bytesGb, price: +price, isActive }); }}
        style={{
          background: '#fff', borderRadius: 12, padding: 24,
          maxWidth: 440, width: '90%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
        }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>{initial ? t('modalEdit') : t('modalCreate')}</h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
        </div>
        <label style={{ fontSize: 12, fontWeight: 600 }}>{t('colLabel')}</label>
        <input value={label} onChange={(e) => setLabel(e.target.value)} required maxLength={80}
          className="input" style={{ width: '100%', marginBottom: 12 }} />
        <label style={{ fontSize: 12, fontWeight: 600 }}>{t('quotaGb')}</label>
        <input type="number" value={bytesGb} onChange={(e) => setBytesGb(e.target.value)} required min={1} max={102400}
          className="input" style={{ width: '100%', marginBottom: 12 }} />
        <label style={{ fontSize: 12, fontWeight: 600 }}>{t('priceRp')}</label>
        <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} required min={1}
          className="input" style={{ width: '100%', marginBottom: 12 }} />
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, marginBottom: 16 }}>
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          {t('activeShow')}
        </label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" onClick={onClose} className="btn btn-sm btn-secondary">{tc('cancel')}</button>
          <button type="submit" className="btn btn-sm" style={{ background: '#0d9488', color: '#fff' }}>{tc('save')}</button>
        </div>
      </form>
    </div>
  );
}
