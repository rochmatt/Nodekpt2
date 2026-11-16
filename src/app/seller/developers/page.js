'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Key, Webhook, Plus, Copy, Check, Trash2, RefreshCw, Send, Eye, EyeOff,
  BookOpen, ChevronDown, ChevronRight, AlertTriangle, ShieldCheck, X,
} from 'lucide-react';
import { api } from '../../lib/api';
import useStatusLabel from '../../lib/useStatusLabel';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import EscapeToClose from '../../components/EscapeToClose';

// ---------------------------------------------------------------------------
// Small UI helpers
// ---------------------------------------------------------------------------

function CopyBtn({ value, label }) {
  const t = useTranslations('sellerDevelopers');
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); } catch {}
      }}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', fontSize: 12,
        border: '1px solid var(--border, #e2e8f0)', borderRadius: 6, background: '#fff', cursor: 'pointer' }}
    >
      {done ? <Check size={13} /> : <Copy size={13} />} {done ? t('copied') : (label || t('copy'))}
    </button>
  );
}

function Modal({ title, onClose, children, wide }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', zIndex: 1000,
      display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '6vh 16px', overflowY: 'auto' }}>
      <EscapeToClose onClose={onClose} />
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, width: '100%',
        maxWidth: wide ? 640 : 480, boxShadow: '0 20px 60px rgba(0,0,0,.25)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px',
          borderBottom: '1px solid var(--border, #e2e8f0)' }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h3>
          <button onClick={onClose} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}><X size={18} /></button>
        </div>
        <div style={{ padding: 20 }}>{children}</div>
      </div>
    </div>
  );
}

// One-time secret reveal box (key plaintext / webhook secret).
function SecretReveal({ title, value, hint }) {
  return (
    <div style={{ background: '#ecfdf5', border: '1px solid #6ee7b7', borderRadius: 10, padding: 14, marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: '#047857', marginBottom: 6 }}>
        <ShieldCheck size={16} /> {title}
      </div>
      <div style={{ fontSize: 12, color: '#065f46', marginBottom: 8 }}>{hint}</div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <code style={{ flex: 1, fontSize: 12, wordBreak: 'break-all', background: '#fff', padding: '8px 10px',
          borderRadius: 6, border: '1px solid #a7f3d0' }}>{value}</code>
        <CopyBtn value={value} />
      </div>
    </div>
  );
}

const STATUS_COLORS = {
  SUCCESS: { bg: '#dcfce7', fg: '#15803d' },
  FAILED:  { bg: '#fee2e2', fg: '#b91c1c' },
  PENDING: { bg: '#fef9c3', fg: '#a16207' },
};
function DeliveryBadge({ status }) {
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const c = STATUS_COLORS[status] || STATUS_COLORS.PENDING;
  return <span style={{ background: c.bg, color: c.fg, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999 }}>{sl(status)}</span>;
}

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

// ---------------------------------------------------------------------------
// API Reference (collapsible)
// ---------------------------------------------------------------------------
function ApiReference({ meta }) {
  const t = useTranslations('sellerDevelopers');
  const [open, setOpen] = useState(false);
  const base = meta?.apiBaseUrl || 'https://<API_URL>/api/v1';
  const verifySnippet = `// Node.js — verifikasi X-NodeKPT-Signature
const crypto = require('crypto');
function verify(rawBody, header, secret) {
  const parts = Object.fromEntries(header.split(',').map(kv => {
    const i = kv.indexOf('='); return [kv.slice(0, i), kv.slice(i + 1)];
  }));
  const expected = crypto.createHmac('sha256', secret)
    .update(parts.t + '.' + rawBody).digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(expected, 'hex'), Buffer.from(parts.v1, 'hex'));
}`;
  const endpoints = [
    ['GET',  '/me',                t('ep1')],
    ['GET',  '/orders',            t('ep2')],
    ['GET',  '/orders/:id',        t('ep3')],
    ['GET',  '/vps',               t('ep4')],
    ['GET',  '/vps/:id',           t('ep5')],
    // ep6/ep10 quote a JSON body — t.raw() skips ICU parsing, which would read `{…}` as an argument.
    ['POST', '/vps/:id/actions',   t.raw('ep6')],
    ['GET',  '/vps/:id/os',        t('ep9')],
    ['POST', '/vps/:id/reinstall', t.raw('ep10')],
    ['GET',  '/vps/:id/reinstall/:logId', t('ep11')],
    ['GET',  '/packages',          t('ep7')],
    ['GET',  '/webhooks',          t('ep8')],
  ];
  return (
    <div className={styles.card} style={{ marginTop: 20 }}>
      <button onClick={() => setOpen((v) => !v)} style={{ width: '100%', display: 'flex', alignItems: 'center',
        gap: 8, border: 'none', background: 'none', cursor: 'pointer', padding: 0, fontSize: 15, fontWeight: 700 }}>
        {open ? <ChevronDown size={18} style={{ flexShrink: 0 }} /> : <ChevronRight size={18} style={{ flexShrink: 0 }} />}
        <BookOpen size={18} style={{ flexShrink: 0 }} />
        <span style={{ textAlign: 'left' }}>{t('apiDocsTitle')}</span>
      </button>
      {open && (
        <div style={{ marginTop: 16, fontSize: 13, lineHeight: 1.6 }}>
          <p style={{ marginTop: 0 }}>
            {t('authPrefix')} <code>Authorization: Bearer &lt;api_key&gt;</code> {t('authSuffix')} <code>{base}</code>
          </p>
          <h4 style={{ margin: '14px 0 6px' }}>{t('endpointsTitle')}</h4>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead><tr><th>Method</th><th>Path</th><th>{t('colDesc')}</th></tr></thead>
              <tbody>
                {endpoints.map(([m, p, d]) => (
                  <tr key={m + p}>
                    <td><code style={{ fontWeight: 700 }}>{m}</code></td>
                    <td><code>{p}</code></td>
                    <td style={{ color: 'var(--text-muted)' }}>{d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h4 style={{ margin: '16px 0 6px' }}>{t('exampleTitle')}</h4>
          <pre style={{ background: '#0f172a', color: '#e2e8f0', padding: 14, borderRadius: 8, overflowX: 'auto', fontSize: 12 }}>
{`curl ${base}/orders?limit=10 \\
  -H "Authorization: Bearer nkpt_live_xxxxx"`}
          </pre>

          <h4 style={{ margin: '16px 0 6px' }}>{t('reinstallExampleTitle')}</h4>
          <p style={{ marginTop: 0, color: 'var(--text-muted)' }}>{t('reinstallExampleNote')}</p>
          <pre style={{ background: '#0f172a', color: '#e2e8f0', padding: 14, borderRadius: 8, overflowX: 'auto', fontSize: 12 }}>
{`# 1) list OS choices for this VPS
curl ${base}/vps/<VPS_ID>/os \\
  -H "Authorization: Bearer nkpt_live_xxxxx"

# 2) install the OS + set the password (destructive)
curl -X POST ${base}/vps/<VPS_ID>/reinstall \\
  -H "Authorization: Bearer nkpt_live_xxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{"osSlug":"ubuntu-22.04","password":"YourStrongP4ss!"}'
# → { "data": { "logId": "...", "status": "RUNNING" } }

# 3) poll until status = COMPLETED
curl ${base}/vps/<VPS_ID>/reinstall/<LOG_ID> \\
  -H "Authorization: Bearer nkpt_live_xxxxx"`}
          </pre>
          <h4 style={{ margin: '16px 0 6px' }}>{t('verifyTitle')}</h4>
          <p style={{ marginTop: 0, color: 'var(--text-muted)' }}>
            {t('verify1')} <code>X-NodeKPT-Signature: t=&lt;ts&gt;,v1=&lt;hmac&gt;</code>. {t('verify2')} <code>{'`${t}.${rawBody}`'}</code> {t('verify3')} <code>t</code> {t('verify4')}
          </p>
          <pre style={{ background: '#0f172a', color: '#e2e8f0', padding: 14, borderRadius: 8, overflowX: 'auto', fontSize: 12 }}>
{verifySnippet}
          </pre>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------
export default function DevelopersPage() {
  const t = useTranslations('sellerDevelopers');
  const tc = useTranslations('common');
  const { addToast } = useToast();
  const [meta, setMeta] = useState(null);
  const [keys, setKeys] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showKeyModal, setShowKeyModal] = useState(false);
  const [newKeySecret, setNewKeySecret] = useState(null);
  const [showHookModal, setShowHookModal] = useState(false);
  const [editHook, setEditHook] = useState(null);
  const [newHookSecret, setNewHookSecret] = useState(null);
  const [expandedHook, setExpandedHook] = useState(null);
  const [deliveries, setDeliveries] = useState({});
  const [revealed, setRevealed] = useState({});

  const load = useCallback(async () => {
    try {
      const [m, k, w] = await Promise.all([
        api.get('/api/seller/developers/meta'),
        api.get('/api/seller/developers/keys'),
        api.get('/api/seller/developers/webhooks'),
      ]);
      setMeta(m); setKeys(k.keys || []); setWebhooks(w.webhooks || []);
    } catch (e) {
      addToast(e.message || t('loadError'), 'error');
    } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  // ----- key actions -----
  async function revokeKey(id) {
    if (!confirm(t('revokeConfirm'))) return;
    try { await api.post(`/api/seller/developers/keys/${id}/revoke`); addToast(t('keyRevoked'), 'success'); load(); }
    catch (e) { addToast(e.message || t('genericError'), 'error'); }
  }

  // ----- webhook actions -----
  async function deleteHook(id) {
    if (!confirm(t('deleteHookConfirm'))) return;
    try { await api.delete(`/api/seller/developers/webhooks/${id}`); addToast(t('hookDeleted'), 'success'); load(); }
    catch (e) { addToast(e.message || t('genericError'), 'error'); }
  }
  async function toggleHook(h) {
    try { await api.put(`/api/seller/developers/webhooks/${h.id}`, { enabled: !h.enabled }); load(); }
    catch (e) { addToast(e.message || t('genericError'), 'error'); }
  }
  async function testHook(id) {
    try { const r = await api.post(`/api/seller/developers/webhooks/${id}/test`); addToast(r.message || t('testSent'), 'success'); setTimeout(() => loadDeliveries(id), 2500); }
    catch (e) { addToast(e.message || t('genericError'), 'error'); }
  }
  async function rotateSecret(id) {
    if (!confirm(t('rotateConfirm'))) return;
    try { const r = await api.post(`/api/seller/developers/webhooks/${id}/rotate-secret`); setRevealed((s) => ({ ...s, [id]: r.secret })); addToast(t('secretRotated'), 'success'); }
    catch (e) { addToast(e.message || t('genericError'), 'error'); }
  }
  async function revealSecret(id) {
    if (revealed[id]) { setRevealed((s) => { const c = { ...s }; delete c[id]; return c; }); return; }
    try { const r = await api.get(`/api/seller/developers/webhooks/${id}/secret`); setRevealed((s) => ({ ...s, [id]: r.secret })); }
    catch (e) { addToast(e.message || t('genericError'), 'error'); }
  }
  async function loadDeliveries(id) {
    try { const r = await api.get(`/api/seller/developers/webhooks/${id}/deliveries`); setDeliveries((d) => ({ ...d, [id]: r.deliveries || [] })); }
    catch (e) { addToast(e.message || t('genericError'), 'error'); }
  }
  function toggleExpand(id) {
    if (expandedHook === id) { setExpandedHook(null); return; }
    setExpandedHook(id); if (!deliveries[id]) loadDeliveries(id);
  }

  if (loading) return <div className={styles.loading}>{tc('loading')}</div>;

  const apiDisabled = meta && meta.enabled === false;

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('title')}</h1>
          <p className={styles.pageSubtitle}>
            {t('subtitle')}
          </p>
        </div>
      </div>

      {apiDisabled && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', background: '#fef2f2', border: '1px solid #fecaca',
          color: '#b91c1c', padding: 14, borderRadius: 10, marginBottom: 18 }}>
          <AlertTriangle size={18} /> {t('apiDisabled')}
        </div>
      )}

      {/* ====================== API KEYS ====================== */}
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h3 className={styles.cardTitle}><Key size={18} style={{ verticalAlign: -3, marginRight: 6 }} />API Keys</h3>
          <button className={styles.actionBtn} disabled={apiDisabled}
            onClick={() => { setNewKeySecret(null); setShowKeyModal(true); }}>
            <Plus size={15} /> {t('createKey')}
          </button>
        </div>
        {keys.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyTitle}>{t('noKeys')}</div>
            <div className={styles.emptyDesc}>{t('noKeysDesc', { base: meta?.apiBaseUrl || '/api/v1' })}</div>
          </div>
        ) : (
          <ResponsiveTable
            data={keys}
            rowKey={(k) => k.id}
            columns={[
              { key: 'label', header: 'Label', primary: true, cellStyle: { fontWeight: 600 }, render: (k) => k.label },
              {
                key: 'status', header: 'Status', mobileHeader: true,
                render: (k) => k.active
                  ? <span style={{ color: '#15803d', fontWeight: 700, fontSize: 12 }}>{t('statusActive')}</span>
                  : <span style={{ color: '#b91c1c', fontWeight: 700, fontSize: 12 }}>{k.revokedAt ? t('statusRevoked') : t('statusExpired')}</span>,
              },
              { key: 'prefix', header: 'Prefix', render: (k) => <code>{k.prefix}…</code> },
              { key: 'scopes', header: 'Scopes', cellStyle: { fontSize: 12 }, render: (k) => k.scopes.length ? k.scopes.join(', ') : <em style={{ color: '#64748b' }}>{t('readOnly')}</em> },
              { key: 'lastUsed', header: t('colLastUsed'), cellStyle: { fontSize: 12, color: 'var(--text-muted)' }, render: (k) => fmtDate(k.lastUsedAt) },
              {
                key: 'action', header: '', mobileFullWidth: true,
                render: (k) => k.active ? <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} onClick={() => revokeKey(k.id)} title={t('revoke')}><Trash2 size={14} /> {t('revoke')}</button> : null,
              },
            ]}
          />
        )}
      </div>

      {/* ====================== WEBHOOKS ====================== */}
      <div className={styles.card} style={{ marginTop: 20 }}>
        <div className={styles.cardHeader}>
          <h3 className={styles.cardTitle}><Webhook size={18} style={{ verticalAlign: -3, marginRight: 6 }} />Webhooks</h3>
          <button className={styles.actionBtn} disabled={apiDisabled}
            onClick={() => { setEditHook(null); setNewHookSecret(null); setShowHookModal(true); }}>
            <Plus size={15} /> {t('addWebhook')}
          </button>
        </div>
        {webhooks.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyTitle}>{t('noWebhooks')}</div>
            <div className={styles.emptyDesc}>{t('noWebhooksDesc')}</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {webhooks.map((h) => (
              <div key={h.id} style={{ border: '1px solid var(--border, #e2e8f0)', borderRadius: 10, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <code style={{ fontSize: 13, fontWeight: 600, wordBreak: 'break-all' }}>{h.url}</code>
                      {h.enabled
                        ? <span style={{ color: '#15803d', fontSize: 11, fontWeight: 700 }}>{t('hookActive')}</span>
                        : <span style={{ color: '#b91c1c', fontSize: 11, fontWeight: 700 }}>{t('hookInactive')}</span>}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      {h.events.length ? h.events.join(', ') : t('noEvents')} · {t('hookStats', { failures: h.failureCount, last: fmtDate(h.lastDeliveryAt) })}
                    </div>
                    {h.disabledReason && <div style={{ fontSize: 12, color: '#b91c1c', marginTop: 4 }}>{h.disabledReason}</div>}
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                    <button className={styles.actionBtn} onClick={() => testHook(h.id)} title={t('titleSendTest')}><Send size={14} /></button>
                    <button className={styles.actionBtn} onClick={() => revealSecret(h.id)} title={t('titleViewSecret')}>{revealed[h.id] ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                    <button className={styles.actionBtn} onClick={() => rotateSecret(h.id)} title={t('titleRotateSecret')}><RefreshCw size={14} /></button>
                    <button className={styles.actionBtn} onClick={() => { setEditHook(h); setNewHookSecret(null); setShowHookModal(true); }} title={tc('edit')}>{tc('edit')}</button>
                    <button className={styles.actionBtn} onClick={() => toggleHook(h)} title={t('titleToggle')}>{h.enabled ? 'Off' : 'On'}</button>
                    <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} onClick={() => deleteHook(h.id)} title={t('titleDelete')} aria-label={t('titleDelete')}><Trash2 size={14} /></button>
                  </div>
                </div>

                {revealed[h.id] && (
                  <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Signing secret:</span>
                    <code style={{ fontSize: 12, background: '#f8fafc', padding: '4px 8px', borderRadius: 6, border: '1px solid #e2e8f0', wordBreak: 'break-all' }}>{revealed[h.id]}</code>
                    <CopyBtn value={revealed[h.id]} />
                  </div>
                )}

                <button onClick={() => toggleExpand(h.id)} style={{ marginTop: 10, border: 'none', background: 'none',
                  cursor: 'pointer', color: 'var(--primary, #6366f1)', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {expandedHook === h.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />} {t('deliveryHistory')}
                </button>

                {expandedHook === h.id && (
                  <div className={styles.tableWrapper} style={{ marginTop: 8 }}>
                    {(deliveries[h.id] || []).length === 0 ? (
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: 8 }}>{t('noDeliveries')}</div>
                    ) : (
                      <table className={styles.table}>
                        <thead><tr><th>Event</th><th>Status</th><th>HTTP</th><th>{t('colAttempts')}</th><th>{t('colTime')}</th><th>Error</th></tr></thead>
                        <tbody>
                          {(deliveries[h.id] || []).map((d) => (
                            <tr key={d.id}>
                              <td><code style={{ fontSize: 12 }}>{d.eventType}</code></td>
                              <td><DeliveryBadge status={d.status} /></td>
                              <td style={{ fontSize: 12 }}>{d.responseStatus || '—'}</td>
                              <td style={{ fontSize: 12 }}>{d.attempts}</td>
                              <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{fmtDate(d.deliveredAt || d.createdAt)}</td>
                              <td style={{ fontSize: 12, color: '#b91c1c', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={d.errorMessage || ''}>{d.errorMessage || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ====================== API REFERENCE ====================== */}
      <ApiReference meta={meta} />

      {/* ====================== MODALS ====================== */}
      {showKeyModal && (
        <KeyModal
          meta={meta}
          secret={newKeySecret}
          onCreated={(plaintext) => { setNewKeySecret(plaintext); load(); }}
          onClose={() => { setShowKeyModal(false); setNewKeySecret(null); }}
        />
      )}
      {showHookModal && (
        <HookModal
          meta={meta}
          hook={editHook}
          secret={newHookSecret}
          onSaved={(secret) => { if (secret) setNewHookSecret(secret); load(); }}
          onClose={() => { setShowHookModal(false); setEditHook(null); setNewHookSecret(null); }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Create API Key modal
// ---------------------------------------------------------------------------
function KeyModal({ meta, secret, onCreated, onClose }) {
  const t = useTranslations('sellerDevelopers');
  const tc = useTranslations('common');
  const { addToast } = useToast();
  const [label, setLabel] = useState('');
  const [scopes, setScopes] = useState([]);
  const [expiresAt, setExpiresAt] = useState('');
  const [busy, setBusy] = useState(false);

  function toggle(id) { setScopes((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]); }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.post('/api/seller/developers/keys', {
        label: label.trim() || 'API Key',
        scopes,
        expiresAt: expiresAt || null,
      });
      addToast(t('keyCreated'), 'success');
      onCreated(r.plaintext);
    } catch (e) { addToast(e.message || t('genericError'), 'error'); }
    finally { setBusy(false); }
  }

  return (
    <Modal title={t('createKey')} onClose={onClose}>
      {secret ? (
        <>
          <SecretReveal title={t('saveKeyNow')} value={secret}
            hint={t('keyHint')} />
          <button className={styles.actionBtn} onClick={onClose} style={{ width: '100%', justifyContent: 'center' }}>
            <Check size={15} /> {t('savedIt')}
          </button>
        </>
      ) : (
        <form onSubmit={submit}>
          <label style={{ fontSize: 13, fontWeight: 600 }}>Label</label>
          <input className={styles.searchInput} value={label} onChange={(e) => setLabel(e.target.value)}
            placeholder={t('labelPlaceholder')} style={{ width: '100%', marginTop: 4, marginBottom: 14 }} />

          <label style={{ fontSize: 13, fontWeight: 600 }}>Scopes</label>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>{t('scopesHint')}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
            {(meta?.scopes || []).map((s) => (
              <label key={s.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', cursor: 'pointer' }}>
                <input type="checkbox" checked={scopes.includes(s.id)} onChange={() => toggle(s.id)} style={{ marginTop: 3 }} />
                <span>
                  <code style={{ fontSize: 12, fontWeight: 700 }}>{s.id}</code>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.desc}</div>
                </span>
              </label>
            ))}
          </div>

          <label style={{ fontSize: 13, fontWeight: 600 }}>{t('expiresLabel')}</label>
          <input type="date" className={styles.searchInput} value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)}
            style={{ width: '100%', marginTop: 4, marginBottom: 18 }} />

          <div className={styles.formActions}>
            <button type="button" className={styles.actionBtn} onClick={onClose}>{tc('cancel')}</button>
            <button type="submit" className={`${styles.actionBtn} ${styles.actionBtnSuccess}`} disabled={busy}>{busy ? t('creating') : t('createKeyBtn')}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Create/Edit Webhook modal
// ---------------------------------------------------------------------------
function HookModal({ meta, hook, secret, onSaved, onClose }) {
  const t = useTranslations('sellerDevelopers');
  const tc = useTranslations('common');
  const { addToast } = useToast();
  const isEdit = !!hook;
  const [url, setUrl] = useState(hook?.url || '');
  const [events, setEvents] = useState(hook?.events || []);
  const [description, setDescription] = useState(hook?.description || '');
  const [busy, setBusy] = useState(false);

  function toggle(id) { setEvents((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]); }

  async function submit(e) {
    e.preventDefault();
    if (!url.trim()) return addToast(t('urlRequired'), 'error');
    if (events.length === 0) return addToast(t('eventRequired'), 'error');
    setBusy(true);
    try {
      if (isEdit) {
        await api.put(`/api/seller/developers/webhooks/${hook.id}`, { url: url.trim(), events, description });
        addToast(t('hookUpdated'), 'success');
        onSaved(null); onClose();
      } else {
        const r = await api.post('/api/seller/developers/webhooks', { url: url.trim(), events, description });
        addToast(t('hookCreated'), 'success');
        onSaved(r.webhook?.secret);
      }
    } catch (e) { addToast(e.message || t('genericError'), 'error'); }
    finally { setBusy(false); }
  }

  return (
    <Modal title={isEdit ? t('editWebhook') : t('addWebhook')} onClose={onClose} wide>
      {secret ? (
        <>
          <SecretReveal title={t('hookSecretTitle')} value={secret}
            hint={t('hookSecretHint')} />
          <button className={styles.actionBtn} onClick={onClose} style={{ width: '100%', justifyContent: 'center' }}>
            <Check size={15} /> {t('done')}
          </button>
        </>
      ) : (
        <form onSubmit={submit}>
          <label style={{ fontSize: 13, fontWeight: 600 }}>{t('urlLabel')}</label>
          <input className={styles.searchInput} value={url} onChange={(e) => setUrl(e.target.value)}
            placeholder="https://app-kamu.com/webhook/nodekpt" style={{ width: '100%', marginTop: 4, marginBottom: 14 }} />

          <label style={{ fontSize: 13, fontWeight: 600 }}>{t('subscribedEvents')}</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8, margin: '8px 0 14px' }}>
            {(meta?.events || []).map((ev) => (
              <label key={ev.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', cursor: 'pointer',
                border: '1px solid var(--border, #e2e8f0)', borderRadius: 8, padding: 8 }}>
                <input type="checkbox" checked={events.includes(ev.id)} onChange={() => toggle(ev.id)} style={{ marginTop: 3 }} />
                <span>
                  <code style={{ fontSize: 12, fontWeight: 700 }}>{ev.id}</code>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{ev.desc}</div>
                </span>
              </label>
            ))}
          </div>

          <label style={{ fontSize: 13, fontWeight: 600 }}>{t('noteLabel')}</label>
          <input className={styles.searchInput} value={description} onChange={(e) => setDescription(e.target.value)}
            placeholder={t('notePlaceholder')} style={{ width: '100%', marginTop: 4, marginBottom: 18 }} />

          <div className={styles.formActions}>
            <button type="button" className={styles.actionBtn} onClick={onClose}>{tc('cancel')}</button>
            <button type="submit" className={`${styles.actionBtn} ${styles.actionBtnSuccess}`} disabled={busy}>{busy ? tc('saving') : (isEdit ? tc('save') : t('createWebhookBtn'))}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
