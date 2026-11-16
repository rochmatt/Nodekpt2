'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Upload, X, Send, ShieldCheck, Server, Paperclip, Clock } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import styles from './dashboard.module.css';
import { useTranslations } from 'next-intl';

/**
 * Hold clarification case — the same panel for seller, buyer, and admin.
 *
 * What you see is decided server-side (`holdCase.listFor`), so this component never has to reason about
 * who may read what. It renders exactly what the API returned.
 *
 * The wording is load-bearing: every party is told, on screen, that their submission goes only to the
 * admin. People write differently when they think their counterparty is reading, and the whole reason
 * the channel is split is to get evidence rather than argument.
 *
 * `source` picks the endpoint:
 *   { kind: 'mine' }                     — seller, own case
 *   { kind: 'order', orderId }           — buyer, from their order page
 *   { kind: 'seller', sellerId }         — admin
 */

// Role labels live in i18n ns `holdCase` as role_<ROLE>.
const ROLE_KEYS = ['SELLER', 'BUYER', 'ADMIN', 'SYSTEM'];
const ROLE_COLOR = { SELLER: '#0ea5e9', BUYER: '#8b5cf6', ADMIN: '#0d9488', SYSTEM: '#64748b' };

function fmt(d) { return d ? new Date(d).toLocaleString('id-ID') : ''; }
function mb(n) { return `${(n / 1048576).toFixed(1)} MB`; }

function Attachment({ a }) {
  const t = useTranslations('holdCase');
  const isVideo = String(a.mime || '').startsWith('video/');
  if (isVideo) {
    return (
      <video src={a.url} controls preload="metadata"
        style={{ maxWidth: 260, maxHeight: 180, borderRadius: 8, border: '1px solid var(--border-color)', background: '#000' }} />
    );
  }
  return (
    <a href={a.url} target="_blank" rel="noreferrer">
      <img src={a.url} alt={a.name || t('evidenceAlt')} loading="lazy"
        style={{ maxWidth: 200, maxHeight: 150, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border-color)' }} />
    </a>
  );
}

function Entry({ e }) {
  const t = useTranslations('holdCase');
  const color = ROLE_COLOR[e.authorRole] || '#64748b';
  const mine = e.authorRole !== 'SYSTEM';
  return (
    <div style={{ border: '1px solid var(--border-color)', borderLeft: `3px solid ${color}`, borderRadius: 8, padding: 11, marginBottom: 8, background: e.authorRole === 'SYSTEM' ? 'var(--bg-primary)' : 'var(--bg-card)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 5 }}>
        <span style={{ fontSize: 11.5, fontWeight: 800, color, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {ROLE_KEYS.includes(e.authorRole) ? t(`role_${e.authorRole}`) : e.authorRole}
        </span>
        {mine && e.author?.name && <span style={{ fontSize: 12, color: 'var(--tw-slate-600)' }}>{e.author.name}</span>}
        {e.orderNumber && (
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-slate-700)', background: 'var(--tw-slate-100)', padding: '1px 7px', borderRadius: 20 }}>
            {e.orderNumber}
          </span>
        )}
        <span style={{ fontSize: 11.5, color: '#94a3b8', marginLeft: 'auto' }}>{fmt(e.createdAt)}</span>
      </div>
      <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 13, color: 'var(--tw-slate-900)', lineHeight: 1.55 }}>{e.content}</div>
      {Array.isArray(e.attachments) && e.attachments.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 9 }}>
          {e.attachments.map((a, i) => <Attachment key={i} a={a} />)}
        </div>
      )}
    </div>
  );
}

export default function HoldCasePanel({ source, compact = false, onChanged }) {
  const t = useTranslations('holdCase');
  const { addToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [pending, setPending] = useState([]);      // uploaded-but-not-yet-submitted attachments
  const [busy, setBusy] = useState(false);
  const [openToParties, setOpenToParties] = useState(false);
  const fileRef = useRef(null);

  const path = source.kind === 'mine' ? '/api/hold-case/mine'
    : source.kind === 'order' ? `/api/hold-case/by-order/${source.orderId}`
      : `/api/hold-case/${source.sellerId}`;

  const load = useCallback(() => {
    setLoading(true);
    api.get(path)
      .then((r) => setData(r && r.case === null ? null : r))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [path]);

  useEffect(() => { load(); }, [load]);

  if (loading || !data) return null;

  const { role, held, reason, requirements = [], orders = [], entries = [], deadlineAt, sellerAnswered, escalatedAt, blocksSales } = data;

  // Countdown. Shown to everyone so nobody has to guess how long this can drag on — the seller sees
  // their remaining time, the buyer sees the case is on a clock, the admin sees when to step in.
  const dueMs = deadlineAt ? new Date(deadlineAt).getTime() - Date.now() : null;
  const overdue = dueMs !== null && dueMs <= 0 && !sellerAnswered;
  const dueText = dueMs === null ? null
    : overdue ? t('overdue')
      : dueMs < 3600_000 ? t('minsLeft', { n: Math.max(1, Math.round(dueMs / 60000)) })
        : dueMs < 86400_000 ? t('hoursLeft', { n: Math.round(dueMs / 3600_000) })
          : t('daysLeft', { n: Math.round(dueMs / 86400_000) });
  const canSubmit = held;

  async function pickFiles(ev) {
    const files = Array.from(ev.target.files || []);
    if (!files.length) return;
    setBusy(true);
    try {
      const fd = new FormData();
      files.forEach((f) => fd.append('files', f));
      const r = await api.post(`/api/hold-case/${data.seller.id}/upload`, fd);
      setPending((p) => [...p, ...(r.uploaded || [])]);
      addToast(t('uploaded', { n: (r.uploaded || []).length }), 'success');
    } catch (e) { addToast(e.message || t('uploadFailed'), 'error'); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  }

  async function submit() {
    if (text.trim().length < 10) { addToast(t('minChars'), 'error'); return; }
    setBusy(true);
    try {
      const r = await api.post(`/api/hold-case/${data.seller.id}/evidence`, {
        content: text.trim(),
        orderNumber: orderNumber || undefined,
        attachments: pending,
        visibleToParties: role === 'ADMIN' ? openToParties : undefined,
      });
      setData(r); setText(''); setPending([]); setOrderNumber('');
      addToast(t('sent'), 'success');
      onChanged?.();
    } catch (e) { addToast(e.message || t('sendFailed'), 'error'); }
    finally { setBusy(false); }
  }

  const isParty = role === 'SELLER' || role === 'BUYER';
  const tone = role === 'ADMIN' ? '#0d9488' : '#b45309';

  return (
    <div className={compact ? undefined : styles.card}
      style={{ borderLeft: `4px solid ${tone}`, marginBottom: compact ? 0 : '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        <AlertTriangle size={18} strokeWidth={1.9} color={tone} style={{ flexShrink: 0 }} />
        <h3 className={styles.cardTitle} style={{ margin: 0, minWidth: 0 }}>
          {role === 'SELLER' ? t('titleSeller')
            : role === 'BUYER' ? t('titleBuyer')
              : t('titleAdmin', { store: data.seller.storeName })}
        </h3>
        {!held && (
          <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--tw-emerald-700)', background: 'var(--tw-emerald-50)', padding: '2px 9px', borderRadius: 20 }}>
            {t('closedBadge')}
          </span>
        )}
      </div>

      {role === 'SELLER' && held && (
        <p style={{ fontSize: 12.5, lineHeight: 1.6, margin: '0 0 12px', padding: 11, borderRadius: 8,
          background: blocksSales ? 'var(--tw-red-50)' : 'var(--tw-amber-50)',
          border: `1px solid ${blocksSales ? 'var(--tw-red-200)' : 'var(--tw-amber-200)'}`,
          color: blocksSales ? 'var(--tw-red-900)' : 'var(--tw-amber-800)' }}>
          {t.rich('frozenLine', { what: blocksSales ? t('frozenSales') : t('frozenPayout'), b: (c) => <strong>{c}</strong> })}<br />
          {t.rich(blocksSales ? 'keepsRunningBlocked' : 'keepsRunningOpen', { b: (c) => <strong>{c}</strong> })}
        </p>
      )}

      {deadlineAt && held && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, marginBottom: 10,
          padding: '8px 11px', borderRadius: 8,
          background: overdue ? 'var(--tw-red-50)' : sellerAnswered ? 'var(--tw-emerald-50)' : 'var(--tw-amber-50)',
          border: `1px solid ${overdue ? 'var(--tw-red-200)' : sellerAnswered ? 'var(--tw-emerald-200)' : 'var(--tw-amber-200)'}`,
          color: overdue ? 'var(--tw-red-800)' : sellerAnswered ? 'var(--tw-emerald-800)' : 'var(--tw-amber-800)' }}>
          <Clock size={14} strokeWidth={1.9} style={{ flexShrink: 0 }} />
          <span>
            {sellerAnswered
              ? <>{t('answered')}</>
              : <>{t.rich('deadline', { date: fmt(deadlineAt), due: dueText, b: (c) => <strong>{c}</strong> })}{' '}
                {role === 'SELLER'
                  ? t('deadlineSeller')
                  : role === 'ADMIN'
                    ? (escalatedAt ? t('deadlineEscalated') : t('deadlineAdminAuto'))
                    : t('deadlineBuyer')}</>}
          </span>
        </div>
      )}

      {reason && (
        <div style={{ fontSize: 12.5, color: 'var(--tw-slate-700)', marginBottom: 8 }}>
          <strong>{t('reason')}</strong> {reason}
        </div>
      )}

      {requirements.length > 0 && (
        <div style={{ fontSize: 12.5, color: 'var(--tw-slate-700)', marginBottom: 10 }}>
          <strong>{t('requirements')}</strong>
          <ol style={{ margin: '4px 0 0 18px', padding: 0 }}>
            {requirements.map((r, i) => <li key={i} style={{ marginBottom: 2 }}>{r}</li>)}
          </ol>
        </div>
      )}

      {/* The platform's own probe, shown to everyone. Neither party has to be believed about whether the
          box answers — and the seller can watch it turn green when they actually fix it. */}
      {orders.length > 0 && (
        <div style={{ border: '1px solid var(--border-color)', borderRadius: 8, padding: 10, marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#64748b', marginBottom: 5 }}>
            <Server size={13} strokeWidth={1.9} /> {t('probeTitle')}
          </div>
          {orders.map((o) => (
            <div key={o.id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '3px 0', fontSize: 12.5 }}>
              <strong>{o.orderNumber}</strong>
              {o.probe ? (
                <>
                  <code style={{ color: '#64748b', overflowWrap: 'anywhere' }}>{o.probe.endpoint}</code>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700, color: o.probe.up ? 'var(--tw-emerald-700)' : 'var(--tw-red-700)' }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: o.probe.up ? '#10b981' : '#dc2626' }} />
                    {o.probe.up ? t('up') : t('down', { n: o.probe.failCount })}
                  </span>
                  <span style={{ color: '#94a3b8', fontSize: 11.5 }}>
                    {o.probe.up
                      ? (o.probe.lastOkAt ? t('lastOk', { date: fmt(o.probe.lastOkAt) }) : '')
                      : t('since', { date: fmt(o.probe.downSince) })}
                  </span>
                </>
              ) : <span style={{ color: '#94a3b8' }}>{t('notMonitored')}</span>}
            </div>
          ))}
        </div>
      )}

      {isParty && (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7, fontSize: 12, color: 'var(--tint-accent-fg)', background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-bd)', borderRadius: 8, padding: 10, marginBottom: 12 }}>
          <ShieldCheck size={15} strokeWidth={1.9} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>
            {t.rich('adminOnly', { other: role === 'SELLER' ? t('otherBuyer') : t('otherSeller'), b: (c) => <strong>{c}</strong> })}
          </span>
        </div>
      )}

      {entries.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted-strong)', marginBottom: 6 }}>
            {role === 'ADMIN' ? t('allEntries') : t('yourHistory')}
          </div>
          {entries.map((e) => <Entry key={e.id} e={e} />)}
        </div>
      )}

      {canSubmit ? (
        <>
          {orders.length > 1 && (
            <select className="form-input" value={orderNumber} onChange={(ev) => setOrderNumber(ev.target.value)}
              style={{ marginBottom: 8, maxWidth: 260 }}>
              <option value="">{t('forOrder')}</option>
              {orders.map((o) => <option key={o.id} value={o.orderNumber}>{o.orderNumber}</option>)}
            </select>
          )}

          <textarea className="form-input" rows={4} value={text} onChange={(ev) => setText(ev.target.value)} disabled={busy}
            placeholder={role === 'SELLER'
              ? t('phSeller')
              : role === 'BUYER'
                ? t('phBuyer')
                : t('phAdmin')}
            style={{ width: '100%', boxSizing: 'border-box' }} />

          {pending.length > 0 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0' }}>
              {pending.map((a, i) => (
                <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, background: 'var(--tw-slate-100)', borderRadius: 20, padding: '3px 9px', maxWidth: '100%', overflowWrap: 'anywhere' }}>
                  <Paperclip size={12} style={{ flexShrink: 0 }} /> {a.name} <span style={{ color: '#94a3b8' }}>{mb(a.sizeBytes)}</span>
                  <button type="button" aria-label={t('remove')} onClick={() => setPending((p) => p.filter((_, j) => j !== i))}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex' }}>
                    <X size={13} color="#64748b" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
            <input ref={fileRef} type="file" multiple accept="image/*,video/mp4,video/webm,video/quicktime,video/x-matroska"
              onChange={pickFiles} style={{ display: 'none' }} id="hold-evidence-files" />
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy}
              onClick={() => fileRef.current?.click()} style={{ gap: 6 }}>
              <Upload size={15} strokeWidth={1.9} /> {t('attach')}
            </button>
            {role === 'ADMIN' && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-muted-strong)' }}>
                <input type="checkbox" checked={openToParties} onChange={(ev) => setOpenToParties(ev.target.checked)} />
                {t('showBoth')}
              </label>
            )}
            <button type="button" className="btn btn-primary btn-sm" onClick={submit} disabled={busy} style={{ gap: 6, marginLeft: 'auto' }}>
              <Send size={15} strokeWidth={1.9} /> {busy ? t('sending') : t('sendToAdmin')}
            </button>
          </div>
          <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 6 }}>
            {t('limits')}
          </div>
        </>
      ) : (
        <div style={{ fontSize: 12.5, color: '#64748b' }}>
          {t('closedNote')}
        </div>
      )}
    </div>
  );
}
