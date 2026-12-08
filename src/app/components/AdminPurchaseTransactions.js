'use client';

import { useEffect, useState } from 'react';
import { Receipt, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { api } from '../lib/api';
import styles from './dashboard.module.css';
import local from './adminPurchaseHistory.module.css';

export const purchaseMoney = n => n == null ? 'Belum terverifikasi' : `Rp ${Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2 })}`;
export const purchaseCycle = cycle => ({ HOURLY: 'Per jam', MONTHLY: 'Bulanan', QUARTERLY: 'Per 3 bulan', SEMIANNUAL: 'Per 6 bulan', YEARLY: 'Tahunan', BIENNIAL: 'Per 2 tahun' }[cycle] || cycle || '—');
const time = (value, group) => new Date(value).toLocaleString('id-ID', {
  timeZone: 'Asia/Jakarta', ...(group === 'month' ? { month: 'long', year: 'numeric' } : group === 'day' ? { dateStyle: 'medium' } : { dateStyle: 'medium', timeStyle: 'short' }),
});
const statusLabels = { SUCCESS: 'Berhasil', CHARGED: 'Ditagihkan', REFUNDED: 'Dikembalikan', FAILED: 'Gagal', FAILED_NO_FUNDS: 'Saldo tidak cukup', PENDING: 'Menunggu' };

export default function AdminPurchaseTransactions({ endpoint, title = 'Riwayat Transaksi Pembelian', initialGroup = 'entries', includeRenewals = false }) {
  const [group, setGroup] = useState(initialGroup);
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true); setError('');
      try {
        const query = new URLSearchParams({ page: String(page), limit: '20', group });
        if (from) query.set('from', from);
        if (to) query.set('to', to);
        const result = await api.get(`${endpoint}?${query}`);
        if (alive) setData(result);
      } catch (err) { if (alive) { setData(null); setError(err.message || 'Gagal memuat riwayat pembelian.'); } }
      finally { if (alive) setLoading(false); }
    }
    load();
    return () => { alive = false; };
  }, [endpoint, group, page, from, to, revision]);
  const summary = data?.summary;
  const updateFilter = (setter, value) => { setter(value); setPage(1); };
  return (
    <section className={`${styles.card} ${local.panel}`} aria-label={title} aria-busy={loading}>
      <div className={local.header}><h3 className={styles.cardTitle}><Receipt size={18} aria-hidden="true" /> {title}</h3>
        <button className="btn btn-secondary btn-sm" disabled={loading} onClick={() => setRevision(n => n + 1)}><RefreshCw size={14} /> Muat ulang</button></div>
      <p className={local.note}>Pembayaran dan pemakaian yang tercatat. Ringkasan periode mengikuti waktu pencatatan dalam WIB.</p>
      {includeRenewals && <p className={local.note}>Termasuk perpanjangan dalam langganan yang sama; nomor pesanan ditampilkan pada setiap transaksi.</p>}
      <div className={local.filters}>
        <label>Tampilan<select value={group} onChange={e => updateFilter(setGroup, e.target.value)} aria-label="Tampilan riwayat pembelian">
          <option value="entries">Rincian transaksi</option><option value="hour">Per jam</option><option value="day">Harian</option><option value="month">Bulanan</option>
        </select></label>
        <label>Dari tanggal<input type="date" value={from} onChange={e => updateFilter(setFrom, e.target.value)} /></label>
        <label>Sampai tanggal<input type="date" value={to} onChange={e => updateFilter(setTo, e.target.value)} /></label>
      </div>
      {loading ? <p className={local.note} role="status">Memuat riwayat pembelian…</p> : error ? <div role="alert" className={local.error}>{error}<button className="btn btn-secondary btn-sm" onClick={() => setRevision(n => n + 1)}>Coba lagi</button></div> : (
        <>
          {summary && <div className={local.summary}>
            <div><span>Total dibayar</span><strong>{purchaseMoney(summary.totalPaid)}</strong></div>
            <div><span>Dikembalikan</span><strong>{purchaseMoney(summary.totalRefunded)}</strong></div>
            <div><span>Setelah refund</span><strong>{purchaseMoney(summary.netPaid)}</strong></div>
            <div><span>Jam tercatat</span><strong>{Number(summary.billedHours).toLocaleString('id-ID')} jam</strong></div>
          </div>}
          {!data?.rows?.length ? <p className={local.note}>Belum ada transaksi pembelian pada periode ini.</p> : <div className={local.rows}>
            {data.rows.map(row => <article key={row.id} className={local.row}>
              <div className={local.identity}>
                <strong>{time(row.at, group)}{group === 'hour' ? ' WIB' : ''}</strong>
                {row.totals ? <p className={local.note}>{row.totals.recordCount} catatan · {Number(row.totals.billedHours).toLocaleString('id-ID')} jam tercatat</p> : <>
                  <div className={local.rowTitle}><span>{row.description}</span><span className={local.badge} data-status={row.status}>{statusLabels[row.status] || row.status}</span></div>
                  <p className={local.note}><Link href={`/admin/orders/${row.orderId}`}>{row.orderNumber || row.orderId}</Link> · {purchaseCycle(row.cycle)}{row.hours != null ? ` · ${Number(row.hours).toLocaleString('id-ID')} jam` : ''} · {row.gateway || '—'}</p>
                  {row.reference && <p className={local.note}>Referensi: {row.reference}</p>}
                </>}
              </div>
              <div className={local.amount}>
                {row.totals ? <><small>Total dibayar</small><strong>{purchaseMoney(row.totals.totalPaid)}</strong><small>Refund: {purchaseMoney(row.totals.totalRefunded)}</small><small>Setelah refund: {purchaseMoney(row.totals.netPaid)}</small></> : <><small>{row.type === 'REFUND' ? 'Pengembalian dana' : 'Nominal'}</small><strong>{purchaseMoney(row.amount)}</strong></>}
              </div>
            </article>)}
          </div>}
          <p className={local.note}>Transaksi gagal atau menunggu tidak masuk total. Catatan beberapa jam dalam satu penagihan tetap ditampilkan sesuai durasi aslinya; periode ringkasan bukan perkiraan biaya pemakaian.</p>
          {data?.pagination?.totalPages > 1 && <nav className={local.pagination} aria-label="Halaman transaksi pembelian">
            <button className={styles.pageBtn} disabled={page <= 1} onClick={() => setPage(n => n - 1)}>← Sebelumnya</button><span>Halaman {page} dari {data.pagination.totalPages}</span><button className={styles.pageBtn} disabled={page >= data.pagination.totalPages} onClick={() => setPage(n => n + 1)}>Berikutnya →</button>
          </nav>}
        </>
      )}
    </section>
  );
}
