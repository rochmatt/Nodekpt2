'use client';

/**
 * Hak Data Pribadi (UU PDP) page. Two actions:
 *   1. Download personal data — JSON file with everything we hold about the
 *      user (Pasal 6 — Hak Akses).
 *   2. Request account deletion — flag for admin review (Pasal 9 — Hak Hapus).
 *      Not instant: open VPS / disputes / payouts must clear first.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Download, Trash2, AlertTriangle, Shield, Check } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

export default function UserAccountPage() {
  const t = useTranslations('buyerAccount');
  const tc = useTranslations('common');
  const [status, setStatus] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();

  async function load() {
    try {
      const d = await api.get('/api/user/account');
      setStatus(d);
    } catch (e) {
      addToast(e.message || t('loadError'), 'error');
    }
  }

  useEffect(() => { load(); }, []);

  function downloadExport() {
    // Triggered as a hyperlink with credentials — cookie is sent automatically;
    // the API streams the JSON as an attachment. No XHR-roundtrip avoids the
    // browser building up a large string in memory before "saving".
    window.location.href = `${API_BASE}/api/user/account/export`;
  }

  async function requestDeletion() {
    if (!confirm(t('deleteConfirm'))) return;
    setBusy(true);
    try {
      await api.post('/api/user/account/deletion-request', { reason });
      addToast(t('requestSent'), 'success');
      load();
    } catch (e) { addToast(e.message || t('genericError'), 'error'); }
    finally { setBusy(false); }
  }

  async function cancelDeletion() {
    setBusy(true);
    try {
      await api.delete('/api/user/account/deletion-request');
      addToast(t('requestCancelled'), 'success');
      setReason('');
      load();
    } catch (e) { addToast(e.message || t('genericError'), 'error'); }
    finally { setBusy(false); }
  }

  if (!status) {
    return <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div>;
  }

  return (
    <div className="flush-x-sm" style={{ maxWidth: 720, margin: '0 auto', padding: '24px 20px' }}>
      <header style={{ marginBottom: 24 }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, margin: 0, fontSize: 24 }}>
          <Shield size={22} color="#0d9488" /> {t('title')}
        </h1>
        <p style={{ color: 'var(--text-muted-strong)', fontSize: 13, marginTop: 6 }}>
          {t.rich('intro', { b: (c) => <strong>{c}</strong> })}
        </p>
      </header>

      {/* Export data */}
      <Card>
        <CardHead Icon={Download} color="#0d9488" title={t('exportTitle')} subtitle={t('exportSubtitle')} />
        <p style={{ fontSize: 13, color: 'var(--text-muted-strong)', lineHeight: 1.6 }}>
          {t('exportDesc')}
        </p>
        <button
          onClick={downloadExport}
          style={{
            background: 'var(--accent-primary)', color: 'var(--text-inverse)', border: 'none',
            borderRadius: 8, padding: '10px 18px', fontSize: 13, fontWeight: 600,
            cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
          }}
        >
          <Download size={14} /> {t('exportBtn')}
        </button>
      </Card>

      {/* Account deletion */}
      <Card>
        <CardHead Icon={Trash2} color="#dc2626" title={t('deleteTitle')} subtitle={t('deleteSubtitle')} />

        {status.deletionRequestedAt ? (
          <>
            <div style={{
              background: 'var(--tw-amber-100)', border: '1px solid var(--tw-yellow-300)',
              borderRadius: 8, padding: 12, marginBottom: 14,
              color: 'var(--tw-yellow-800)', fontSize: 13, lineHeight: 1.6,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, fontWeight: 700 }}>
                <Check size={14} /> {t('requestRecorded')}
              </div>
              {t('requestedOn', { date: new Date(status.deletionRequestedAt).toLocaleString('id-ID') })}
              {status.deletionReason && (
                <div style={{ marginTop: 6, fontSize: 12 }}>
                  <strong>{t('yourReason')}</strong> {status.deletionReason}
                </div>
              )}
            </div>
            <button
              onClick={cancelDeletion}
              disabled={busy}
              style={{
                background: 'var(--bg-card)', color: 'var(--accent-primary)',
                border: '1px solid var(--accent-primary)', borderRadius: 8,
                padding: '9px 14px', fontSize: 13, fontWeight: 600,
                cursor: busy ? 'default' : 'pointer',
              }}
            >
              {t('cancelRequest')}
            </button>
          </>
        ) : (
          <>
            <div style={{
              background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)',
              borderRadius: 8, padding: 12, marginBottom: 14,
              color: 'var(--tw-red-800)', fontSize: 13, lineHeight: 1.6,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, fontWeight: 700 }}>
                <AlertTriangle size={14} /> {t('irreversible')}
              </div>
              {t('deleteWarning')}
            </div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted-strong)', marginBottom: 6 }}>
              {t('reasonLabel')}
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder={t('reasonPlaceholder')}
              style={{
                width: '100%', padding: '10px 12px',
                border: '1px solid var(--border-color)', borderRadius: 8,
                fontSize: 13, fontFamily: 'inherit', resize: 'vertical',
              }}
            />
            <button
              onClick={requestDeletion}
              disabled={busy}
              style={{
                marginTop: 12,
                background: '#dc2626', color: 'var(--text-inverse)', border: 'none',
                borderRadius: 8, padding: '10px 18px', fontSize: 13, fontWeight: 600,
                cursor: busy ? 'default' : 'pointer',
                display: 'inline-flex', alignItems: 'center', gap: 6,
              }}
            >
              <Trash2 size={14} /> {t('submitDeletion')}
            </button>
          </>
        )}
      </Card>
    </div>
  );
}

function Card({ children }) {
  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-color)',
      borderRadius: 12, padding: 20, marginBottom: 16,
    }}>{children}</div>
  );
}

function CardHead({ Icon, color, title, subtitle }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
      <div style={{
        width: 38, height: 38, borderRadius: 10,
        background: 'var(--bg-secondary)', color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Icon size={18} strokeWidth={2.2} />
      </div>
      <div>
        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</div>
        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, marginTop: 1 }}>{subtitle}</div>
      </div>
    </div>
  );
}
