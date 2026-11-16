'use client';

import { useCallback, useEffect, useState } from 'react';
import { Calendar, Download, FileText, Building2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function AdminTaxPage() {
  const [month, setMonth] = useState(currentMonth());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.get(`/api/admin/tax/report?month=${month}`);
      setData(d);
    } catch (e) {
      addToast(e.message || 'Gagal memuat', 'error');
    } finally { setLoading(false); }
  }, [month, addToast]);

  useEffect(() => { load(); }, [load]);

  function downloadCsv() {
    // Direct browser navigation = browser handles file save dialog
    window.location.href = `/api/admin/tax/report?month=${month}&format=csv`;
  }

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>
          <FileText size={20} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Laporan Pajak
        </h1>
        <p className={styles.pageSubtitle}>
          Agregat PPN dipungut + PPh dipotong per bulan. Data dibaca dari Order.taxBreakdown (frozen snapshot) — historis tidak berubah meskipun rate diubah.
        </p>
      </div>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14 }}>
        <Calendar size={16} />
        <input
          type="month"
          className="form-input"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          style={{ maxWidth: 180 }}
        />
        <button className="btn btn-sm" onClick={load} disabled={loading}>
          {loading ? 'Memuat…' : 'Muat Ulang'}
        </button>
        <button className="btn btn-primary btn-sm" onClick={downloadCsv} style={{ marginLeft: 'auto' }}>
          <Download size={13} /> Export CSV
        </button>
      </div>

      {/* Summary cards */}
      {data && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 20 }}>
          <div className={styles.card} style={{ padding: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Jumlah Order</div>
            <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{data.summary?.orderCount || 0}</div>
          </div>
          <div className={styles.card} style={{ padding: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Gross Total (buyer pays)</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>{rupiah(data.summary?.grossTotal)}</div>
          </div>
          <div className={styles.card} style={{ padding: 14, borderLeft: '4px solid #f59e0b' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>PPN dipungut</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4, color: '#b45309' }}>{rupiah(data.summary?.ppnTotal)}</div>
          </div>
          <div className={styles.card} style={{ padding: 14, borderLeft: '4px solid #8b5cf6' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>PPh 23 dipotong</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4, color: '#6d28d9' }}>{rupiah(data.summary?.pphTotal)}</div>
          </div>
        </div>
      )}

      {/* Detail table */}
      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 10 }}>Detail Transaksi ({data?.orders?.length || 0})</h3>
        {!data?.orders || data.orders.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 20 }}>
            Tidak ada transaksi dengan tax breakdown di periode ini.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            {/* Eight columns: scroll sideways at a readable width instead of breaking the
                invoice number at every hyphen. */}
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, minWidth: 720 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '8px 6px' }}>Invoice</th>
                  <th style={{ padding: '8px 6px' }}>Tgl</th>
                  <th style={{ padding: '8px 6px' }}>Buyer</th>
                  <th style={{ padding: '8px 6px' }}>Seller</th>
                  <th style={{ padding: '8px 6px', textAlign: 'right' }}>Subtotal</th>
                  <th style={{ padding: '8px 6px', textAlign: 'right' }}>PPN</th>
                  <th style={{ padding: '8px 6px', textAlign: 'right' }}>PPh</th>
                  <th style={{ padding: '8px 6px', textAlign: 'right' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {data.orders.map((o, i) => {
                  const tb = o.taxBreakdown || {};
                  return (
                    <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '6px', fontFamily: 'var(--font-mono)', fontSize: 11, whiteSpace: 'nowrap' }}>
                        {o.invoiceNumber || '-'}
                      </td>
                      <td style={{ padding: '6px', whiteSpace: 'nowrap' }}>
                        {new Date(o.paidAt).toLocaleDateString('id-ID')}
                      </td>
                      <td style={{ padding: '6px' }}>
                        {o.buyer?.npwpName || o.buyer?.name || '-'}
                        {o.buyer?.npwpName && <Building2 size={10} style={{ marginLeft: 4, verticalAlign: 'middle', color: '#3b82f6' }} />}
                      </td>
                      <td style={{ padding: '6px' }}>
                        {o.seller?.storeName}
                        {o.seller?.isPkp && <span style={{ marginLeft: 4, fontSize: 9, padding: '1px 4px', background: '#dcfce7', color: '#166534', borderRadius: 3 }}>PKP</span>}
                      </td>
                      <td style={{ padding: '6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                        {rupiah(tb.subtotal)}
                      </td>
                      <td style={{ padding: '6px', textAlign: 'right', fontFamily: 'var(--font-mono)', color: tb.ppnEnabled ? '#b45309' : '#94a3b8' }}>
                        {tb.ppnEnabled ? rupiah(tb.ppnAmount) : '-'}
                      </td>
                      <td style={{ padding: '6px', textAlign: 'right', fontFamily: 'var(--font-mono)', color: tb.pphEnabled ? '#6d28d9' : '#94a3b8' }}>
                        {tb.pphEnabled ? rupiah(tb.pphAmount) : '-'}
                      </td>
                      <td style={{ padding: '6px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                        {rupiah(tb.buyerPays)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
