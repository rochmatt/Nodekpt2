'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Lock, Wallet, Send, ShoppingCart, Store, Scale, Bot } from 'lucide-react';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/Toast';
import { StatusBadge, ReasonChip, useResolutionLabel, isResolved } from '../../../components/disputeUtil';
import DisputeUploader, { AttachmentPreview } from '../../../components/DisputeUploader';
import styles from '../../../components/dashboard.module.css';
import { PageSkeleton } from '../../../components/Skeleton';
import { useBreadcrumbTitle } from '../../../components/Breadcrumbs';

export default function BuyerDisputeDetailPage({ params }) {
  const { id } = use(params);
  const t = useTranslations('disputeDetail');
  const resolutionLabel = useResolutionLabel();
  const [dispute, setDispute] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [draftAttachments, setDraftAttachments] = useState([]);
  // Upload limits pulled from public settings via /api/buyer/wallet response
  const [uploadLimits, setUploadLimits] = useState({ maxMB: 25, maxFiles: 5 });
  const { addToast } = useToast();

  async function load() {
    try {
      const d = await api.get(`/api/buyer/disputes/${id}`);
      setDispute(d.dispute);
      // Canonicalize address bar to the SEO dispute number (DSP-NNNN) when
      // opened via a raw UUID (old bookmark / external link).
      const num = d.dispute?.disputeNumber;
      if (num && num !== id && typeof window !== 'undefined') {
        window.history.replaceState(null, '', `/buyer/disputes/${num}`);
      }
    } catch (e) {
      addToast(e.message || t('loadFailed'), 'error');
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

  async function sendReply() {
    if (!reply.trim() && draftAttachments.length === 0) return;
    setSending(true);
    try {
      await api.post(`/api/buyer/disputes/${id}/message`, {
        content: reply || '(file terlampir)',
        attachments: draftAttachments.length > 0 ? draftAttachments : undefined,
      });
      setReply('');
      setDraftAttachments([]);
      await load();
      addToast(t('sent'), 'success');
    } catch (e) {
      addToast(e.message || t('sendFailed'), 'error');
    } finally { setSending(false); }
  }

  async function cancelDispute() {
    if (!confirm(t('cancelConfirm'))) return;
    try {
      await api.post(`/api/buyer/disputes/${id}/cancel`);
      addToast(t('cancelled'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('failed'), 'error');
    }
  }

  useBreadcrumbTitle(dispute?.order?.orderNumber);
  if (loading) return <PageSkeleton />;
  if (!dispute) return <p>{t('notFound')}</p>;

  const resolved = isResolved(dispute.status);
  const order = dispute.order;
  const vps = order?.vpsInstance;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>
            {t('title', { number: dispute.disputeNumber || dispute.id.slice(0, 8) })}
          </h1>
          <p className={styles.pageSubtitle}>
            <Link href="/buyer/disputes" style={{ color: 'var(--text-muted)' }}>{t('backAll')}</Link>
            {' · '}
            <StatusBadge status={dispute.status} />
            {' · '}<ReasonChip reason={dispute.reason} />
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 16 }}>
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('orderDetails')}</h3>
          <table className={styles.table}>
            <tbody>
              <tr><td style={{ fontWeight: 600 }}>{t('orderNo')}</td>
                <td><Link href={`/buyer/orders/${order?.orderNumber || order?.id}`}>{order?.orderNumber || '-'}</Link></td></tr>
              <tr><td style={{ fontWeight: 600 }}>{t('package')}</td><td>{order?.package?.name || '-'}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>{t('seller')}</td><td>{order?.seller?.storeName || '-'}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>{t('orderValue')}</td><td>Rp {Number(order?.amount || 0).toLocaleString('id-ID')}</td></tr>
              {vps && (
                <>
                  <tr><td style={{ fontWeight: 600 }}>VPS</td>
                    <td><Link href={`/buyer/vps/${vps.id}`}>{vps.hostname || vps.id.slice(0, 8)}</Link></td></tr>
                  <tr><td style={{ fontWeight: 600 }}>{t('lockStatus')}</td>
                    <td>
                      {vps.disputeLocked ? (
                        <span style={{ color: 'var(--tw-red-600)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Lock size={13} /> {t('throttled')}
                        </span>
                      ) : (
                        <span style={{ color: '#65a30d' }}>{t('normal')}</span>
                      )}
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>

        {resolved && (
          <div className={styles.card}>
            <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('resolution')}</h3>
            <table className={styles.table}>
              <tbody>
                <tr><td style={{ fontWeight: 600 }}>{t('outcome')}</td>
                  <td>{resolutionLabel(dispute.resolution) || dispute.status}</td></tr>
                {dispute.refundAmount != null && Number(dispute.refundAmount) > 0 && (
                  <tr><td style={{ fontWeight: 600 }}>{t('refund')}</td>
                    <td>
                      <span style={{ color: 'var(--tw-emerald-800)', fontWeight: 700 }}>
                        +Rp {Number(dispute.refundAmount).toLocaleString('id-ID')}
                      </span>
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Wallet size={12} /> {t('refundCredited')}
                      </div>
                    </td></tr>
                )}
                {dispute.resolutionNote && (
                  <tr><td style={{ fontWeight: 600 }}>{t('mediatorNote')}</td>
                    <td>{dispute.resolutionNote}</td></tr>
                )}
                {dispute.resolvedAt && (
                  <tr><td style={{ fontWeight: 600 }}>{t('resolvedAt')}</td>
                    <td>{new Date(dispute.resolvedAt).toLocaleString('id-ID')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={styles.card} style={{ marginTop: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('conversation')}</h3>
        <MessageThread messages={dispute.messages || []} myUserId={dispute.openedById} />
      </div>

      {!resolved && (
        <div className={styles.card} style={{ marginTop: 16 }}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 8 }}>{t('sendReply')}</h3>
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder={t('replyPlaceholder')}
            rows={4}
            className="form-input"
            style={{ width: '100%', resize: 'vertical', fontFamily: 'inherit' }}
          />
          <div style={{ marginTop: 10 }}>
            <DisputeUploader
              disputeId={id}
              maxMB={uploadLimits.maxMB}
              maxFiles={uploadLimits.maxFiles}
              attachments={draftAttachments}
              onChange={setDraftAttachments}
            />
          </div>
          <div style={{ marginTop: 12, display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <button className="btn btn-primary btn-sm" onClick={sendReply}
              disabled={sending || (!reply.trim() && draftAttachments.length === 0)}>
              {sending ? t('sending') : <><Send size={13} /> {t('send')}</>}
            </button>
            <button className="btn btn-sm" onClick={cancelDispute}
              style={{ background: 'var(--border-color)', color: 'var(--text-muted-strong)' }}>
              {t('withdraw')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function MessageThread({ messages, myUserId }) {
  const t = useTranslations('disputes');
  if (messages.length === 0) {
    return <p style={{ color: '#94a3b8' }}>{t('noMessages')}</p>;
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {messages.map((m) => {
        const role = m.authorRole;
        const cfg = roleCfg(role);
        const RoleIcon = cfg.Icon;
        const roleLabel = ROLE_KEYS.includes(role) ? t(`role_${role}`) : cfg.label;
        const mine = myUserId && m.authorId === myUserId;
        return (
          <div key={m.id} style={{
            display: 'flex', flexDirection: mine ? 'row-reverse' : 'row',
            gap: 8, alignItems: 'flex-start',
          }}>
            <div style={{
              minWidth: 36, height: 36, borderRadius: '50%',
              background: cfg.color, color: 'var(--text-inverse)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 16, fontWeight: 700, flexShrink: 0,
            }}>{RoleIcon ? <RoleIcon size={17} strokeWidth={2} /> : '?'}</div>
            <div style={{
              maxWidth: '75%', minWidth: 0, boxSizing: 'border-box', padding: '10px 14px', borderRadius: 12,
              background: mine ? 'var(--tw-blue-100)' : 'var(--bg-secondary)',
              border: `1px solid ${mine ? 'var(--tw-blue-200)' : 'var(--border-color)'}`,
            }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: cfg.color, marginBottom: 4 }}>
                {m.author?.name || roleLabel}
                <span style={{ color: '#94a3b8', fontWeight: 400, marginLeft: 8 }}>
                  · {new Date(m.createdAt).toLocaleString('id-ID')}
                </span>
              </div>
              <div style={{
                fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                color: role === 'SYSTEM' ? 'var(--text-tertiary)' : 'var(--text-primary)',
                fontStyle: role === 'SYSTEM' ? 'italic' : 'normal',
              }}>
                {m.content}
              </div>
              {Array.isArray(m.attachments) && m.attachments.length > 0 && (
                <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {m.attachments.map((a, idx) => (
                    <AttachmentPreview key={`${a.url}-${idx}`} attachment={a} />
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const ROLE_KEYS = ['BUYER', 'SELLER', 'ADMIN', 'SYSTEM'];

function roleCfg(role) {
  return {
    BUYER:  { Icon: ShoppingCart, color: '#0ea5e9', label: 'Buyer' },
    SELLER: { Icon: Store,        color: '#f97316', label: 'Seller' },
    ADMIN:  { Icon: Scale,        color: '#9333ea', label: 'Admin Mediator' },
    SYSTEM: { Icon: Bot,          color: '#64748b', label: 'System' },
  }[role] || { Icon: null, color: '#64748b', label: role };
}
