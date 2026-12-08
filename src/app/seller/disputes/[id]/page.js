'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Lock, Send } from 'lucide-react';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/Toast';
import { StatusBadge, ReasonChip, useResolutionLabel, isResolved } from '../../../components/disputeUtil';
import { MessageThread } from '../../../buyer/disputes/[id]/page';
import DisputeUploader from '../../../components/DisputeUploader';
import styles from '../../../components/dashboard.module.css';
import { PageSkeleton } from '../../../components/Skeleton';
import { useBreadcrumbTitle } from '../../../components/Breadcrumbs';

export default function SellerDisputeDetailPage({ params }) {
  const { id } = use(params);
  const t = useTranslations('disputeDetail');
  const resolutionLabel = useResolutionLabel();
  const [dispute, setDispute] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [draftAttachments, setDraftAttachments] = useState([]);
  const [uploadLimits, setUploadLimits] = useState({ maxMB: 25, maxFiles: 5 });
  const { addToast } = useToast();

  async function load() {
    try {
      const d = await api.get(`/api/seller/disputes/${id}`);
      setDispute(d.dispute);
      const num = d.dispute?.disputeNumber;
      if (num && num !== id && typeof window !== 'undefined') {
        window.history.replaceState(null, '', `/seller/disputes/${num}`);
      }
    } catch (e) {
      addToast(e.message || t('sellerLoadFailed'), 'error');
    } finally { setLoading(false); }
  }

  useEffect(() => {
    load();
    // Wallet endpoint exposes attachment limits as public settings.
    api.get('/api/buyer/wallet')
      .then((d) => setUploadLimits({
        maxMB: Number(d.maxAttachmentMB ?? 25),
        maxFiles: Number(d.maxAttachmentsPerMsg ?? 5),
      }))
      .catch(() => {});
  }, [id]);

  async function sendReply() {
    if (!reply.trim() && draftAttachments.length === 0) return;
    setSending(true);
    try {
      await api.post(`/api/seller/disputes/${id}/message`, {
        content: reply || '(file terlampir)',
        attachments: draftAttachments.length > 0 ? draftAttachments : undefined,
      });
      setReply('');
      setDraftAttachments([]);
      await load();
      addToast(t('responseSent'), 'success');
    } catch (e) { addToast(e.message || t('failed'), 'error'); }
    finally { setSending(false); }
  }

  useBreadcrumbTitle(dispute?.order?.orderNumber);
  if (loading) return <PageSkeleton />;
  if (!dispute) return <p>{t('notFoundShort')}</p>;

  const resolved = isResolved(dispute.status);
  const order = dispute.order;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>
            {t('title', { number: dispute.disputeNumber || dispute.id.slice(0, 8) })}
          </h1>
          <p className={styles.pageSubtitle}>
            <Link href="/seller/disputes" style={{ color: 'var(--text-muted)' }}>{t('backAll')}</Link>
            {' · '}<StatusBadge status={dispute.status} />
            {' · '}<ReasonChip reason={dispute.reason} />
          </p>
        </div>
      </div>

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 10 }}>{t('orderAndBuyer')}</h3>
        <div style={{ overflowX: 'auto' }}>
        <table className={styles.table}>
          <tbody>
            <tr><td style={{ fontWeight: 600 }}>{t('orderNo')}</td><td>{order?.orderNumber}</td></tr>
            <tr><td style={{ fontWeight: 600 }}>{t('buyer')}</td><td>{order?.buyer?.name} ({order?.buyer?.email})</td></tr>
            <tr><td style={{ fontWeight: 600 }}>{t('package')}</td><td>{order?.package?.name}</td></tr>
            <tr><td style={{ fontWeight: 600 }}>{t('value')}</td><td>Rp {Number(order?.amount || 0).toLocaleString('id-ID')}</td></tr>
            {order?.vpsInstance && (
              <tr><td style={{ fontWeight: 600 }}>VPS</td>
                <td>{order.vpsInstance.hostname} ({order.vpsInstance.ipAddress})
                  {order.vpsInstance.disputeLocked && <span style={{ marginLeft: 8, color: '#dc2626', display: 'inline-flex', alignItems: 'center', gap: 4 }}><Lock size={12} /> {t('throttledShort')}</span>}
                </td></tr>
            )}
          </tbody>
        </table>
        </div>
      </div>

      {resolved && (
        <div className={styles.card} style={{ marginBottom: 16, borderLeft: '4px solid #0d9488' }}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 10 }}>{t('mediationResult')}</h3>
          <div style={{ overflowX: 'auto' }}>
          <table className={styles.table}>
            <tbody>
              <tr><td style={{ fontWeight: 600 }}>{t('resolution')}</td><td>{resolutionLabel(dispute.resolution) || dispute.status}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>{t('refund')}</td><td>Rp {Number(dispute.refundAmount || 0).toLocaleString('id-ID')}</td></tr>
              {dispute.resolutionNote && <tr><td style={{ fontWeight: 600 }}>{t('note')}</td><td>{dispute.resolutionNote}</td></tr>}
            </tbody>
          </table>
          </div>
        </div>
      )}

      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('conversation')}</h3>
        <MessageThread messages={dispute.messages || []} myUserId={null} />
      </div>

      {!resolved && (
        <div className={styles.card} style={{ marginTop: 16 }}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 8 }}>{t('yourResponse')}</h3>
          <p style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8 }}>
            {t('respondHint')}
          </p>
          <textarea value={reply} onChange={(e) => setReply(e.target.value)}
            rows={5} placeholder={t('respondPlaceholder')}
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
            {sending ? t('sending') : <><Send size={13} /> {t('sendResponse')}</>}
          </button>
        </div>
      )}
    </>
  );
}
