'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../lib/api';
import AdminPurchaseTransactions, { purchaseMoney, purchaseCycle } from './AdminPurchaseTransactions';
import styles from './dashboard.module.css';
import local from './adminPurchaseHistory.module.css';

export default function AdminUserPurchaseHistory({ userId }) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true); setError('');
      try {
        const result = await api.get(`/api/admin/users/${encodeURIComponent(userId)}/orders?page=${page}&limit=20`);
        if (alive) setData(result);
      } catch (err) { if (alive) { setData(null); setError(err.message || 'Gagal memuat pembelian.'); } }
      finally { if (alive) setLoading(false); }
    }
    load(); return () => { alive = false; };
  }, [userId, page, revision]);
  return <>
    <section className={`${styles.card} ${local.panel}`} aria-label="Riwayat Pembelian" aria-busy={loading}>
      <div className={local.header}><h3 className={styles.cardTitle}>Riwayat Pembelian{!loading && data?.pagination ? ` (${data.pagination.total})` : ''}</h3><button className="btn btn-secondary btn-sm" disabled={loading} onClick={() => setRevision(n => n + 1)}>Muat ulang pembelian</button></div>
      <p className={local.note}>Total pembayaran tercatat untuk setiap pesanan, termasuk pemakaian per jam. Tarif ditampilkan terpisah.</p>
      {loading ? <p role="status" className={local.note}>Memuat pembelian…</p> : error ? <div role="alert" className={local.error}>{error}<button className="btn btn-secondary btn-sm" onClick={() => setRevision(n => n + 1)}>Coba lagi</button></div> : !data?.orders?.length ? <p className={local.note}>Belum ada pembelian.</p> : <div className={local.rows}>
        {data.orders.map(order => {
          const s = order.purchaseSummary;
          const ip = order.vpsInstance?.ipAddress || order.hetznerServer?.ip;
          return <Link className={local.row} key={order.id} href={`/admin/orders/${order.id}`}>
            <div className={local.identity}>
              <div className={local.rowTitle}><strong>{order.orderNumber || order.id}</strong><span className={local.badge} data-status={order.status}>{order.status.replaceAll('_', ' ')}</span></div>
              <p className={local.note}>{order.package?.name}{order.specSnapshot?.cpu ? ` · ${order.specSnapshot.cpu}` : ''}</p>
              <p className={local.note}>{ip ? `${ip} · ` : ''}{new Date(order.createdAt).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium' })} · {purchaseCycle(s?.cycle || order.billingMode)}{order.seller?.storeName ? ` · ${order.seller.storeName}` : ''}</p>
              <p className={local.note}>{s?.cycle === 'HOURLY' ? `${purchaseMoney(s.hourlyRate)} / jam · ${Number(s.billedHours).toLocaleString('id-ID')} jam tercatat` : `Harga pesanan: ${purchaseMoney(order.amount)}`}</p>
            </div>
            <div className={local.amount}><small>Total dibayar</small><strong>{s ? purchaseMoney(s.totalPaid) : 'Belum terverifikasi'}</strong>
              {s && <><small>Hari ini: {purchaseMoney(s.todayPaid)}</small><small>Bulan ini: {purchaseMoney(s.monthPaid)}</small>{Number(s.totalRefunded) > 0 && <small>Refund: {purchaseMoney(s.totalRefunded)}</small>}</>}
              <span className={local.note}>Detail →</span>
            </div>
          </Link>;
        })}
      </div>}
      {!loading && !error && data?.pagination?.totalPages > 1 && <nav className={local.pagination} aria-label="Halaman pembelian"><button className={styles.pageBtn} disabled={page <= 1} onClick={() => setPage(n => n - 1)}>← Sebelumnya</button><span>Halaman {page} dari {data.pagination.totalPages}</span><button className={styles.pageBtn} disabled={page >= data.pagination.totalPages} onClick={() => setPage(n => n + 1)}>Berikutnya →</button></nav>}
    </section>
    <AdminPurchaseTransactions key={userId} endpoint={`/api/admin/users/${encodeURIComponent(userId)}/purchase-history`} title="Rincian Pembelian" initialGroup="day" />
  </>;
}
