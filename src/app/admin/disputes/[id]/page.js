'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/Toast';
import { StatusBadge, ReasonChip, RESOLUTION_LABEL, isResolved } from '../../../components/disputeUtil';
import { MessageThread } from '../../../buyer/disputes/[id]/page';
import DisputeUploader from '../../../components/DisputeUploader';
import styles from '../../../components/dashboard.module.css';
import { PageSkeleton } from '../../../components/Skeleton';

export default function AdminDisputeDetailPage({ params }) {
  const { id } = use(params);
  const [dispute, setDispute] = useState(null);
  const [refundTx, setRefundTx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [showResolve, setShowResolve] = useState(false);
  const [draftAttachments, setDraftAttachments] = useState([]);
  const [uploadLimits, setUploadLimits] = useState({ maxMB: 25, maxFiles: 5 });
  const { addToast } = useToast();

  async function load() {
    try {
      const d = await api.get(`/api/admin/disputes/${id}`);
      setDispute(d.dispute);
      setRefundTx(d.refundTransaction || null);
      const num = d.dispute?.disputeNumber;
      if (num && num !== id && typeof window !== 'undefined') {
        window.history.replaceState(null, '', `/admin/disputes/${num}`);
      }
    } catch (e) {
      addToast(e.message || 'Gagal load', 'error');
    } finally { setLoading(false); }
  }

  useEffect(() => {
    load();
    api.get('/api/buyer/wallet')
      .then((d) => setUploadLimits({
        maxMB: Number(d.maxAttachmentMB ?? 25),
        maxFiles: Number(d.maxAttachmentsPerMsg ?? 5),
      }))
      .catch(() => {});
  }, [id]);

  async function claim() {
    try {
      await api.post(`/api/admin/disputes/${id}/claim`);
      addToast('Anda sekarang mediator dispute ini', 'success');
      await load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
  }

  async function sendReply() {
    if (!reply.trim() && draftAttachments.length === 0) return;
    setSending(true);
    try {
      await api.post(`/api/admin/disputes/${id}/message`, {
        content: reply || '(file terlampir)',
        attachments: draftAttachments.length > 0 ? draftAttachments : undefined,
      });
      setReply('');
      setDraftAttachments([]);
      await load();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setSending(false); }
  }

  if (loading) return <PageSkeleton />;
  if (!dispute) return <p>Tidak ditemukan</p>;

  const resolved = isResolved(dispute.status);
  const order = dispute.order;
  const vps = order?.vpsInstance;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>
            Mediasi {dispute.disputeNumber || dispute.id.slice(0, 8)}
          </h1>
          <p className={styles.pageSubtitle}>
            <Link href="/admin/disputes" style={{ color: 'var(--text-muted)' }}>← Semua Sengketa</Link>
            {' · '}<StatusBadge status={dispute.status} />
            {' · '}<ReasonChip reason={dispute.reason} />
          </p>
        </div>
      </div>

      {/* Action bar */}
      {!resolved && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          {!dispute.assignedAdmin && (
            <button onClick={claim} className="btn btn-primary btn-sm">
              ✋ Ambil sebagai Mediator
            </button>
          )}
          {dispute.assignedAdmin && (
            <span style={{
              padding: '6px 12px', background: '#dcfce7', color: '#166534',
              borderRadius: 6, fontSize: 12, fontWeight: 600,
            }}>
              ⚖️ Mediator: {dispute.assignedAdmin.name}
            </span>
          )}
          <button onClick={() => setShowResolve(!showResolve)} className="btn btn-sm"
            style={{ background: '#dc2626', color: '#fff' }}>
            🔨 Putuskan Resolusi
          </button>
        </div>
      )}

      {showResolve && !resolved && (
        <ResolveForm dispute={dispute} onClose={() => setShowResolve(false)} onResolved={load} addToast={addToast} />
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 16, marginBottom: 16 }}>
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 10 }}>Pihak Buyer</h3>
          <table className={styles.table}>
            <tbody>
              <tr><td style={{ fontWeight: 600 }}>Nama</td><td>{order?.buyer?.name}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>Email</td><td>{order?.buyer?.email}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>ID</td><td style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{order?.buyer?.id?.slice(0,12)}…</td></tr>
            </tbody>
          </table>
        </div>
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 10 }}>Pihak Seller</h3>
          <table className={styles.table}>
            <tbody>
              <tr><td style={{ fontWeight: 600 }}>Toko</td><td>{order?.seller?.storeName}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>Owner</td><td>{order?.seller?.user?.name}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>Email</td><td>{order?.seller?.user?.email}</td></tr>
            </tbody>
          </table>
        </div>
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 10 }}>Order & VPS</h3>
          <table className={styles.table}>
            <tbody>
              <tr><td style={{ fontWeight: 600 }}>No. Order</td><td><Link href={`/admin/orders/${order?.id}`}>{order?.orderNumber}</Link></td></tr>
              <tr><td style={{ fontWeight: 600 }}>Paket</td><td>{order?.package?.name}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>Spek</td><td style={{ fontSize: 12 }}>{
                order?.package?.fulfillmentType === 'BAREMETAL'
                  ? (order?.bareMetalSpec ? ([order.bareMetalSpec.cpu, order.bareMetalSpec.ramGb ? `${order.bareMetalSpec.ramGb} GB` : null, order.bareMetalSpec.disks].filter(Boolean).join(' · ') || '—') : '—')
                  // Spec the buyer bought (API-resolved), not the package's cheapest-variant summary.
                  : (() => { const sp = order?.orderedSpec || order?.package || {}; return `${sp.vcpu || '-'} vCPU · ${sp.ramMb || '-'} MB · ${sp.diskGb || '-'} GB`; })()
              }</td></tr>
              <tr><td style={{ fontWeight: 600 }}>Nilai</td><td>Rp {Number(order?.amount || 0).toLocaleString('id-ID')}</td></tr>
              {vps && (
                <>
                  <tr><td style={{ fontWeight: 600 }}>VPS</td><td>{vps.hostname || '-'} ({vps.ipAddress || '-'})</td></tr>
                  <tr><td style={{ fontWeight: 600 }}>VMID</td><td>{vps.vmId || '-'}</td></tr>
                  <tr><td style={{ fontWeight: 600 }}>Status VPS</td><td>{vps.status}</td></tr>
                  <tr><td style={{ fontWeight: 600 }}>Lock</td>
                    <td>{vps.disputeLocked ? <span style={{ color: '#dc2626' }}>🔒 Throttled</span> : 'Normal'}</td></tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {resolved && (
        <div className={styles.card} style={{ marginBottom: 16, borderLeft: '4px solid #0d9488' }}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 10 }}>Hasil Resolusi</h3>
          <table className={styles.table}>
            <tbody>
              <tr><td style={{ fontWeight: 600 }}>Tipe</td><td>{RESOLUTION_LABEL[dispute.resolution] || dispute.status}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>Refund</td><td>Rp {Number(dispute.refundAmount || 0).toLocaleString('id-ID')}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>VPS</td><td>{dispute.vpsAction === 'TERMINATE' ? '🗑️ Di-terminate (cancel)' : dispute.vpsAction === 'KEEP' ? '▶️ Dibiarkan jalan' : '—'}</td></tr>
              {dispute.resolutionNote && <tr><td style={{ fontWeight: 600 }}>Catatan</td><td>{dispute.resolutionNote}</td></tr>}
              <tr><td style={{ fontWeight: 600 }}>Diputus oleh</td><td>{dispute.resolvedBy?.name || '-'}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>Tanggal</td><td>{dispute.resolvedAt && new Date(dispute.resolvedAt).toLocaleString('id-ID')}</td></tr>
            </tbody>
          </table>

          {refundTx && (
            <div style={{
              marginTop: 12, padding: 12, background: '#ecfdf5',
              borderRadius: 8, border: '1px solid #6ee7b7',
            }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#065f46', marginBottom: 8 }}>
                💸 Ledger Refund (Transaction {refundTx.id.slice(0, 8)})
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, fontSize: 13 }}>
                <LedgerRow label="Kredit Buyer" amount={refundTx.amount} color="#065f46" sign="+" />
                <LedgerRow
                  label="Debit Seller"
                  amount={refundTx.metadata?.sellerClawback || 0}
                  color="#991b1b" sign="−"
                />
                <LedgerRow
                  label="Platform Loss"
                  amount={refundTx.metadata?.platformLoss || refundTx.platformFee || 0}
                  color="#6b7280" sign="−"
                />
              </div>
              <div style={{ marginTop: 8, fontSize: 11, color: '#6b7280' }}>
                Rasio refund: {((refundTx.metadata?.ratio || 0) * 100).toFixed(1)}% dari nilai order.
                Buyer wallet sudah dikreditkan; bisa dipakai untuk pesanan berikutnya.
              </div>
            </div>
          )}
        </div>
      )}

      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Percakapan</h3>
        <MessageThread messages={dispute.messages || []} myUserId={null} />
      </div>

      {!resolved && (
        <div className={styles.card} style={{ marginTop: 16 }}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 8 }}>Komentar Mediator</h3>
          <textarea value={reply} onChange={(e) => setReply(e.target.value)}
            rows={4} placeholder="Pertanyaan klarifikasi, request bukti, dll..."
            className="form-input"
            style={{ width: '100%', resize: 'vertical', fontFamily: 'inherit' }} />
          <div style={{ marginTop: 10 }}>
            <DisputeUploader
              disputeId={id}
              maxMB={uploadLimits.maxMB}
              maxFiles={uploadLimits.maxFiles}
              attachments={draftAttachments}
              onChange={setDraftAttachments}
            />
          </div>
          <button className="btn btn-primary btn-sm" onClick={sendReply}
            disabled={sending || (!reply.trim() && draftAttachments.length === 0)}
            style={{ marginTop: 12 }}>
            {sending ? 'Mengirim...' : '📨 Kirim'}
          </button>
        </div>
      )}
    </>
  );
}

function LedgerRow({ label, amount, color, sign }) {
  return (
    <div style={{
      padding: '6px 10px', background: '#fff',
      borderRadius: 6, display: 'flex',
      flexDirection: 'column', gap: 2,
    }}>
      <span style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</span>
      <span style={{ fontSize: 14, fontWeight: 700, color, fontFamily: 'var(--font-mono)' }}>
        {sign}Rp {Number(amount).toLocaleString('id-ID')}
      </span>
    </div>
  );
}

function ResolveForm({ dispute, onClose, onResolved, addToast }) {
  const [resolution, setResolution] = useState('');
  const [vpsAction, setVpsAction] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Set on a submit with a section still unpicked → that section gets a red
  // outline next to the toast. (The button used to be silently disabled
  // instead, which looked clickable but did nothing.)
  const [tried, setTried] = useState(false);
  const missingOutline = (missing) => (tried && missing
    ? { outline: '2px solid #fca5a5', outlineOffset: 4, borderRadius: 10 } : {});

  const o = dispute.order || {};
  const orderAmount = Number(o.amount || 0);
  const platformFee = Number(o.platformFee || 0);
  const sellerEarning = orderAmount - platformFee;
  const isHourly = o.billingMode === 'HOURLY';

  // Fulfillment type decides what "Terminate" actually does.
  const vpsType = o.vpsInstance?.id ? 'node' : o.bareMetalServer?.id ? 'baremetal' : 'reseller';
  const ff = o.package?.fulfillmentType || '';
  const terminateDesc =
    vpsType === 'node' ? 'VM dihancurkan, IP & NAT dilepas, langganan dihentikan.' :
    vpsType === 'baremetal' ? 'Box seller di-release (hardware TIDAK dihancurkan), langganan dihentikan.' :
    `Order di-CANCELLED — layanan${ff ? ` ${ff}` : ''} di provider perlu di-cancel MANUAL (otomatis belum didukung untuk tipe ini).`;

  // Live preview of the refund split as admin types.
  const previewRefund =
    resolution === 'REFUND_FULL' ? orderAmount :
    resolution === 'REFUND_PARTIAL' ? Math.min(Number(refundAmount) || 0, orderAmount) :
    0;
  const ratio = orderAmount > 0 ? previewRefund / orderAmount : 0;
  const previewSellerClawback = Math.round(sellerEarning * ratio * 100) / 100;
  const previewPlatformLoss = Math.round(platformFee * ratio * 100) / 100;

  // Guardrail: full money back while the VPS keeps running is unusual.
  const riskyCombo = resolution === 'REFUND_FULL' && vpsAction === 'KEEP';

  async function submit(e) {
    e.preventDefault();
    if (!resolution || !vpsAction) setTried(true);
    if (!resolution) { addToast('Pilih hasil dana / refund', 'error'); return; }
    if (!vpsAction) { addToast('Pilih aksi VPS (Terminate / Biarkan)', 'error'); return; }
    setSubmitting(true);
    try {
      const body = { resolution, vpsAction, note };
      if (resolution === 'REFUND_PARTIAL') body.refundAmount = Number(refundAmount);
      await api.post(`/api/admin/disputes/${dispute.id}/resolve`, body);
      addToast('Resolusi diterapkan', 'success');
      onClose();
      await onResolved();
    } catch (e) {
      addToast(e.message || 'Gagal', 'error');
    } finally { setSubmitting(false); }
  }

  const REFUND_OPTS = [
    { key: 'REFUND_FULL', label: '✅ Refund Penuh (Buyer Menang)', desc: isHourly ? 'Refund seluruh pemakaian ter-meter ke wallet buyer' : `Refund Rp ${orderAmount.toLocaleString('id-ID')} ke wallet buyer` },
    { key: 'REFUND_PARTIAL', label: '🤝 Refund Sebagian', desc: 'Tentukan nominal refund ke wallet buyer' },
    { key: 'NO_REFUND', label: '❌ Tanpa Refund (Seller Menang)', desc: 'Tidak ada dana yang dikembalikan' },
  ];
  const VPS_OPTS = [
    { key: 'TERMINATE', label: '🗑️ Terminate VPS (cancel)', desc: terminateDesc },
    { key: 'KEEP', label: '▶️ Biarkan jalan', desc: 'VPS tetap aktif, order tetap ACTIVE.' },
  ];

  const radioCard = (opt, selected, onPick) => (
    <label key={opt.key} style={{
      display: 'flex', gap: 8, padding: 10, borderRadius: 8, cursor: 'pointer',
      background: selected ? '#fef2f2' : '#fff',
      border: `1px solid ${selected ? '#dc2626' : '#e2e8f0'}`,
    }}>
      <input type="radio" checked={selected} onChange={() => onPick(opt.key)} />
      <div>
        <div style={{ fontWeight: 600, fontSize: 13 }}>{opt.label}</div>
        <div style={{ fontSize: 11, color: '#64748b' }}>{opt.desc}</div>
      </div>
    </label>
  );

  return (
    <form onSubmit={submit} className={styles.card} style={{ marginBottom: 16, borderLeft: '4px solid #dc2626' }}>
      <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>🔨 Putuskan Resolusi</h3>

      <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>1. Dana / Refund</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8, marginBottom: 12, ...missingOutline(!resolution) }}>
        {REFUND_OPTS.map((opt) => radioCard(opt, resolution === opt.key, setResolution))}
      </div>
      {resolution === 'REFUND_PARTIAL' && (
        <div style={{ marginBottom: 12 }}>
          <label className="form-label">Jumlah Refund (max Rp {orderAmount.toLocaleString('id-ID')})</label>
          <input type="number" className="form-input" value={refundAmount}
            onChange={(e) => setRefundAmount(e.target.value)}
            min={1} max={orderAmount || undefined} required style={{ width: 200 }} />
        </div>
      )}

      <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>2. Aksi VPS / Layanan</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8, marginBottom: 12, ...missingOutline(!vpsAction) }}>
        {VPS_OPTS.map((opt) => radioCard(opt, vpsAction === opt.key, setVpsAction))}
      </div>

      {riskyCombo && (
        <div style={{ marginBottom: 12, padding: 10, background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, fontSize: 12, color: '#92400e' }}>
          ⚠ Buyer mendapat <strong>refund penuh</strong> tetapi VPS <strong>tetap jalan</strong>. Pastikan ini memang yang Anda mau (umumnya refund penuh dipasangkan dengan Terminate).
        </div>
      )}

      {previewRefund > 0 && (
        <div style={{
          marginBottom: 12, padding: 12,
          background: '#eff6ff', borderRadius: 8, border: '1px solid #bfdbfe',
        }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: '#1e40af', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            🧮 Preview Split Refund
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
            <LedgerRow label="Kredit ke Buyer" amount={previewRefund} color="#065f46" sign="+" />
            <LedgerRow label="Klaw-back Seller" amount={previewSellerClawback} color="#991b1b" sign="−" />
            <LedgerRow label="Platform Loss" amount={previewPlatformLoss} color="#6b7280" sign="−" />
          </div>
          <div style={{ marginTop: 8, fontSize: 11, color: '#1e40af', lineHeight: 1.5 }}>
            {isHourly
              ? 'Order per-jam: nominal refund aktual dihitung server dari pemakaian ter-meter — preview ini memakai Order.amount sebagai perkiraan saja.'
              : <>Refund proporsional: {(ratio * 100).toFixed(1)}% dari total order. Buyer dapat penuh {previewRefund.toLocaleString('id-ID')}; seller kehilangan komisi proporsional; platform absorb sisa. <strong>Seller balance boleh negatif</strong>; finance reconcile saat payout berikutnya.</>}
          </div>
        </div>
      )}

      <div style={{ marginBottom: 12 }}>
        <label className="form-label">Catatan Resolusi (untuk audit & buyer/seller)</label>
        <textarea className="form-input" value={note} onChange={(e) => setNote(e.target.value)}
          rows={3} placeholder="Penjelasan keputusan..." style={{ width: '100%' }} />
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" className="btn btn-sm" disabled={submitting}
          style={{ background: '#dc2626', color: '#fff' }}>
          {submitting ? 'Menerapkan...' : '🔨 Terapkan Resolusi'}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Batal</button>
      </div>
    </form>
  );
}
