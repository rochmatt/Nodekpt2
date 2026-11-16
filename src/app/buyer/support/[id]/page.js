'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/Toast';
import styles from '../../../components/dashboard.module.css';

function statusClass(status) {
  return {
    OPEN: styles.statusOpen,
    IN_PROGRESS: styles.statusInProgress,
    RESOLVED: styles.statusResolved,
    CLOSED: styles.statusClosed,
  }[status] || '';
}

export default function BuyerTicketDetailPage({ params }) {
  const { id } = use(params);
  const t = useTranslations('buyerTicketDetail');
  const tc = useTranslations('common');
  const [ticket, setTicket] = useState(null);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const { addToast } = useToast();

  async function load() {
    try {
      const data = await api.get(`/api/support/tickets/${id}`);
      setTicket(data.ticket);
    } catch (e) {
      addToast(e.message || t('loadFailed'), 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [id]);

  async function handleReply(e) {
    e.preventDefault();
    if (!reply.trim()) return;
    setSending(true);
    try {
      await api.post(`/api/support/tickets/${id}/replies`, { message: reply });
      setReply('');
      addToast(t('replySent'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('replyFailed'), 'error');
    } finally {
      setSending(false);
    }
  }

  if (loading) return <div className={styles.card}>{tc('loading')}</div>;
  if (!ticket) return <div className={styles.card}>{t('notFound')}</div>;

  const closed = ticket.status === 'CLOSED';

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{ticket.subject}</h1>
          <p className={styles.pageSubtitle}>
            <Link href="/buyer/support" style={{ color: 'var(--text-muted)' }}>{t('backToList')}</Link>
            {'  ·  '}
            <span className={`${styles.statusBadge} ${statusClass(ticket.status)}`}>{ticket.status.replace(/_/g, ' ')}</span>
            {'  ·  '}{t('priority')} <strong>{ticket.priority}</strong>
          </p>
        </div>
      </div>

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <strong>{ticket.user?.name || t('you')}</strong>
          <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{new Date(ticket.createdAt).toLocaleString('id-ID')}</span>
        </div>
        <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{ticket.message}</p>
      </div>

      {(ticket.replies || []).map((r) => (
        <div key={r.id} className={styles.card} style={{ marginBottom: 12, borderLeft: r.isStaff ? '4px solid #6366f1' : '4px solid #444' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <strong>{r.user?.name}{r.isStaff ? t('staff') : ''}</strong>
            <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{new Date(r.createdAt).toLocaleString('id-ID')}</span>
          </div>
          <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{r.message}</p>
        </div>
      ))}

      {!closed ? (
        <form onSubmit={handleReply} className={styles.card}>
          {/* form-group stacks the label over a full-width textarea (bare, the two sat
              inline and the textarea kept its ~20-column intrinsic width). */}
          <div className="form-group">
            <label className="form-label" htmlFor="reply">{t('replyLabel')}</label>
            <textarea
              id="reply"
              className="form-input"
              rows={4}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder={t('replyPlaceholder')}
              required
              minLength={1}
              maxLength={5000}
              style={{ resize: 'vertical' }}
            />
          </div>
          <div style={{ marginTop: 12 }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={sending}>
              {sending ? t('sending') : t('sendReply')}
            </button>
          </div>
        </form>
      ) : (
        <div className={styles.card}>{t('closed')}</div>
      )}
    </>
  );
}
