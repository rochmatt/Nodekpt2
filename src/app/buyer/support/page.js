'use client';

import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { api } from '../../lib/api';
import { previewData } from '@/preview/api.mjs';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

function getStatusClass(status) {
  const map = {
    OPEN: styles.statusOpen,
    IN_PROGRESS: styles.statusInProgress,
    RESOLVED: styles.statusResolved,
    CLOSED: styles.statusClosed,
  };
  return map[status] || '';
}

function getPriorityColor(p) {
  const map = { LOW: '#55efc4', MEDIUM: '#fdcb6e', HIGH: '#e17055', URGENT: '#d63031' };
  return map[p] || 'var(--text-muted)';
}

export default function BuyerSupportPage() {
  const t = useTranslations('buyerSupport');
  const [tickets, setTickets] = useState(() => previewData('/api/support/tickets', { role: 'BUYER' })?.tickets || []);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ subject: '', message: '', priority: 'MEDIUM' });
  const [submitting, setSubmitting] = useState(false);
  const { addToast } = useToast();

  async function loadTickets() {
    try {
      const data = await api.get('/api/support/tickets');
      setTickets(data.tickets || []);
    } catch { /* empty */ } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadTickets(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/api/support/tickets', form);
      addToast(t('created'), 'success');
      setShowForm(false);
      setForm({ subject: '', message: '', priority: 'MEDIUM' });
      await loadTickets();
    } catch (err) {
      addToast(err.message || t('createError'), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <PageSkeleton />;

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t('title')}</h1>
        <p className={styles.pageSubtitle}>{t('subtitle')}</p>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <button className="btn btn-primary btn-sm" onClick={() => setShowForm(!showForm)}>
          {showForm ? t('cancelForm') : t('newTicket')}
        </button>
      </div>

      {showForm && (
        <div className={styles.card} style={{ marginBottom: '1.5rem' }}>
          <h3 className={styles.cardTitle} style={{ marginBottom: '1rem' }}>{t('newTicketTitle')}</h3>
          <form onSubmit={handleSubmit}>
            <div className={styles.formGrid}>
              <div className="form-group">
                <label className="form-label" htmlFor="ticket-subject">{t('subjectLabel')}</label>
                <input
                  id="ticket-subject"
                  className="form-input"
                  placeholder={t('subjectPlaceholder')}
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  required
                  minLength={5}
                  maxLength={200}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="ticket-priority">{t('priorityLabel')}</label>
                <select
                  id="ticket-priority"
                  className="form-input"
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
            </div>
            <div className="form-group" style={{ marginTop: '1rem' }}>
              <label className="form-label" htmlFor="ticket-message">{t('messageLabel')}</label>
              <textarea
                id="ticket-message"
                className="form-input"
                rows={4}
                placeholder={t('messagePlaceholder')}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                required
                minLength={10}
                maxLength={5000}
                style={{ resize: 'vertical' }}
              />
            </div>
            <div className={styles.formActions}>
              <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
                {submitting ? t('sending') : t('submitTicket')}
              </button>
            </div>
          </form>
        </div>
      )}

      {tickets.length === 0 && !showForm ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>🎫</div>
            <div className={styles.emptyTitle}>{t('emptyTitle')}</div>
            <div className={styles.emptyDesc}>{t('emptyDesc')}</div>
          </div>
        </div>
      ) : tickets.length > 0 && (
        <ResponsiveTable
          data={tickets}
          rowKey={(t) => t.id}
          columns={[
            {
              key: 'subject', header: t('colSubject'), primary: true, cellStyle: { fontWeight: 600 },
              render: (row) => <a href={`/buyer/support/${row.id}`} style={{ color: 'var(--primary, #6366f1)' }}>{row.subject}</a>,
            },
            {
              key: 'status', header: t('colStatus'), mobileHeader: true,
              render: (row) => (
                <span className={`${styles.statusBadge} ${getStatusClass(row.status)}`}>{row.status.replace(/_/g, ' ')}</span>
              ),
            },
            {
              key: 'priority', header: t('colPriority'),
              render: (row) => <span style={{ color: getPriorityColor(row.priority), fontWeight: 600, fontSize: '0.8rem' }}>{row.priority}</span>,
            },
            { key: 'created', header: t('colCreated'), render: (row) => new Date(row.createdAt).toLocaleDateString('id-ID') },
            { key: 'updated', header: t('colUpdated'), render: (row) => new Date(row.updatedAt).toLocaleDateString('id-ID') },
          ]}
        />
      )}
    </>
  );
}
