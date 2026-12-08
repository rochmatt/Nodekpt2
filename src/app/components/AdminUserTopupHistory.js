'use client';

import { useEffect, useState } from 'react';
import { Wallet, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import styles from './dashboard.module.css';
import local from './adminUserTopupHistory.module.css';

const statuses = {
  PENDING_PAYMENT: { label: 'Menunggu pembayaran', bg: '#fef3c7', color: '#92400e' },
  PAID: { label: 'Dibayar', bg: '#dbeafe', color: '#1d4ed8' },
  APPLIED: { label: 'Saldo masuk', bg: '#d1fae5', color: '#065f46' },
  FAILED: { label: 'Gagal', bg: '#fee2e2', color: '#991b1b' },
  CANCELLED: { label: 'Dibatalkan', bg: '#f1f5f9', color: '#475569' },
  REFUNDED: { label: 'Dikembalikan', bg: '#ede9fe', color: '#5b21b6' },
};
const money = (amount) => amount == null ? 'Belum terverifikasi' : `Rp ${Number(amount).toLocaleString('id-ID', { maximumFractionDigits: 2 })}`;
const date = (value) => value ? new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export default function AdminUserTopupHistory({ userId }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const query = new URLSearchParams({ page: String(page), limit: '20' });
        if (status) query.set('status', status);
        const data = await api.get(`/api/admin/users/${encodeURIComponent(userId)}/topups?${query}`);
        if (!cancelled) setResult(data);
      } catch (err) {
        if (!cancelled) { setError(err.message || 'Gagal memuat riwayat topup.'); setResult(null); }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [userId, page, status, revision]);

  const pagination = result?.pagination;
  return (
    <section className={`${styles.card} ${local.panel}`} aria-labelledby="topup-history-title" aria-busy={loading}>
      <div className={local.header}>
        <div>
          <h3 id="topup-history-title" className={styles.cardTitle}><Wallet size={19} aria-hidden="true" /> Riwayat Topup{!loading && pagination ? ` (${pagination.total})` : ''}</h3>
          <p className={local.hint}>Pengisian saldo wallet pengguna, dari yang terbaru.</p>
        </div>
        <div className={local.controls}>
          <div className={local.filter}>
            <label htmlFor="topup-history-status">Status</label>
            <select id="topup-history-status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="">Semua status</option>
              {Object.entries(statuses).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
            </select>
          </div>
          <button className="btn btn-secondary btn-sm" disabled={loading} onClick={() => setRevision((n) => n + 1)} aria-label="Muat ulang riwayat topup"><RefreshCw size={15} /> Muat ulang</button>
        </div>
      </div>

      {loading ? <p className={local.hint} role="status">Memuat riwayat topup…</p> : error ? (
        <div role="alert" className={local.error}>{error} <button className="btn btn-secondary btn-sm" onClick={() => setRevision((n) => n + 1)}>Coba lagi</button></div>
      ) : !result?.topups?.length ? (
        <p className={local.hint}>{status ? 'Tidak ada topup dengan status ini.' : 'Belum ada riwayat topup.'}</p>
      ) : (
        <>
          <div className={local.rows}>
            {result.topups.map((topup) => {
              const badge = statuses[topup.status] || { label: topup.status, bg: '#f1f5f9', color: '#475569' };
              return (
                <article className={local.row} key={topup.id}>
                  <div className={local.identity}>
                    <div className={local.rowTitle}><span className={local.id}>TOPUP-{topup.id}</span><span className={local.badge} style={{ background: badge.bg, color: badge.color }}>{badge.label}</span></div>
                    <div className={local.meta}>{date(topup.createdAt)} · {topup.paymentGateway || 'Gateway belum tersedia'}{topup.paymentMethod ? ` · ${topup.paymentMethod}` : ''}</div>
                    <div className={local.meta}>Referensi: <span className={local.reference}>{topup.paymentRef || '—'}</span></div>
                    {topup.paidAt && <div className={local.meta}>Dibayar: {date(topup.paidAt)}</div>}
                    {topup.appliedAt && <div className={local.meta}>Saldo masuk: {date(topup.appliedAt)}</div>}
                  </div>
                  <dl className={local.amounts}>
                    <div><dt>Nominal tagihan</dt><dd>{money(topup.amount)}</dd></div>
                    <div><dt>Saldo dikreditkan</dt><dd className={local.credit}>{money(topup.creditedAmount)}</dd></div>
                  </dl>
                </article>
              );
            })}
          </div>
          <p className={local.hint}>Saldo dikreditkan mengikuti transaksi topup yang berhasil; nilainya dapat berbeda dari tagihan. Pengembalian dana ditampilkan melalui status.</p>
        </>
      )}
      {!loading && !error && pagination?.totalPages > 1 && (
        <nav className={local.pagination} aria-label="Halaman riwayat topup">
          <button className={styles.pageBtn} disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>← Sebelumnya</button>
          <span>Halaman {pagination.page} dari {pagination.totalPages}</span>
          <button className={styles.pageBtn} disabled={page >= pagination.totalPages} onClick={() => setPage((n) => n + 1)}>Berikutnya →</button>
        </nav>
      )}
    </section>
  );
}
