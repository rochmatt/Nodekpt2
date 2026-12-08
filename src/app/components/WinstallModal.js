'use client';

/**
 * WinstallModal — buyer self-service: convert a Linux VPS to Windows via dd
 * (node-side). Mirrors ReinstallModal; tracked with the same ReinstallLog so it
 * reuses the /reinstall-logs/:id polling endpoint.
 *
 * Flow:
 *   1. GET /api/buyer/vps/:id/winstall/options → configured Windows versions
 *   2. User picks a version (+ optional hostname)
 *   3. Confirmation (destructive!)
 *   4. POST /api/buyer/vps/:id/winstall → returns logId
 *   5. Poll /api/buyer/reinstall-logs/:logId every 5s until done
 */
import { useCallback, useEffect, useState } from 'react';
import { MonitorDown, X, Loader2, AlertTriangle, CheckCircle2, XCircle, Monitor, User, KeyRound, Tag, Lightbulb } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import { useToast } from './Toast';
import EscapeToClose from './EscapeToClose';

export default function WinstallModal({ open, vpsId, onClose, onCompleted }) {
  const t = useTranslations('winstall');
  const tr = useTranslations('reinstall'); // shared reinstall-log texts (serverError, alreadyRunning)
  const tc = useTranslations('common');
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState(null);
  const [hostname, setHostname] = useState('');
  const [phase, setPhase] = useState('select'); // select | confirm | running | done | error
  const [logId, setLogId] = useState(null);
  const [log, setLog] = useState(null);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get(`/api/buyer/vps/${vpsId}/winstall/options`);
      setVersions(r.versions || []);
    } catch (e) {
      addToast(e.message || t('loadFailed'), 'error');
    } finally { setLoading(false); }
  }, [vpsId, addToast, t]);

  useEffect(() => {
    if (open) {
      setPicked(null); setHostname(''); setPhase('select'); setLogId(null); setLog(null);
      load();
    }
  }, [open, load]);

  useEffect(() => {
    if (phase !== 'running' || !logId) return;
    const timer = setInterval(async () => {
      try {
        const r = await api.get(`/api/buyer/reinstall-logs/${logId}`);
        setLog(r.log);
        if (r.log.status === 'COMPLETED') {
          setPhase('done'); clearInterval(timer);
          addToast(t('success'), 'success');
          onCompleted?.();
        } else if (r.log.status === 'FAILED') {
          setPhase('error'); clearInterval(timer);
        }
      } catch (e) { /* keep polling */ }
    }, 5000);
    return () => clearInterval(timer);
  }, [phase, logId, addToast, onCompleted, t]);

  async function start() {
    setPhase('running');
    try {
      const r = await api.post(`/api/buyer/vps/${vpsId}/winstall`, {
        confirm: true, version: picked.version, hostname: hostname || undefined,
      });
      setLogId(r.logId);
    } catch (e) {
      addToast(e.code === 'REINSTALL_RUNNING' ? tr('alreadyRunning') : (e.message || t('triggerFailed')), 'error');
      setPhase('select');
    }
  }

  if (!open) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
    }}>
      <EscapeToClose onClose={phase === 'running' ? undefined : onClose} />
      <div onClick={(e) => e.stopPropagation()} style={{
        background: 'var(--bg-card)', borderRadius: 12, padding: 24,
        maxWidth: 560, width: '100%', maxHeight: '90vh', overflowY: 'auto',
        boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MonitorDown size={22} color="var(--accent-primary)" />
            <h3 style={{ margin: 0, fontSize: 18 }}>{t('title')}</h3>
          </div>
          {phase !== 'running' && (
            <button onClick={onClose} aria-label={tc('close')} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
              <X size={20} />
            </button>
          )}
        </div>

        {/* ============ select ============ */}
        {phase === 'select' && (
          loading ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
              <Loader2 size={20} className="spin" /> {t('loadingVersions')}
            </div>
          ) : versions.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8' }}>
              <MonitorDown size={32} style={{ opacity: 0.4 }} />
              <div style={{ marginTop: 8, fontSize: 14 }}>{t('noImage')}</div>
              <div style={{ fontSize: 12, marginTop: 4 }}>{t('contact')}</div>
            </div>
          ) : (
            <>
              <p style={{ fontSize: 13, color: 'var(--text-muted-strong)', margin: '0 0 12px 0' }}>
                {t.rich('pickIntro', { b: (c) => <strong>{c}</strong> })}
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 140px), 1fr))', gap: 8, marginBottom: 16 }}>
                {versions.map((v) => (
                  <button key={v.version} type="button" onClick={() => setPicked(v)}
                    style={{
                      padding: 12, borderRadius: 10,
                      border: `2px solid ${picked?.version === v.version ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                      background: picked?.version === v.version ? 'var(--tint-accent-bg)' : 'var(--bg-card)',
                      cursor: 'pointer', textAlign: 'center', position: 'relative',
                    }}>
                    <Monitor size={24} color="#0078d4" strokeWidth={1.8} style={{ display: 'block', margin: '0 auto' }} />
                    <div style={{ fontSize: 12, fontWeight: 700, marginTop: 4 }}>{v.label}</div>
                    {v.eol && (
                      <span style={{
                        position: 'absolute', top: 4, right: 4, padding: '1px 5px',
                        fontSize: 8, fontWeight: 700, borderRadius: 999, background: 'var(--tw-red-100)', color: 'var(--tw-red-800)',
                      }}>EOL</span>
                    )}
                  </button>
                ))}
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                  {t('hostnameLabel')}
                </label>
                <input type="text" value={hostname} onChange={(e) => setHostname(e.target.value)}
                  placeholder={t('hostnamePh')} className="input" style={{ width: '100%' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button onClick={onClose} className="btn btn-sm btn-secondary">{tc('cancel')}</button>
                <button onClick={() => setPhase('confirm')} disabled={!picked} className="btn btn-sm"
                  style={{ background: '#dc2626', color: 'var(--text-inverse)', opacity: picked ? 1 : 0.5 }}>{t('next')}</button>
              </div>
            </>
          )
        )}

        {/* ============ confirm ============ */}
        {phase === 'confirm' && picked && (
          <>
            <div style={{ padding: 16, background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)', borderRadius: 8, marginBottom: 12 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <AlertTriangle size={24} color="#dc2626" style={{ flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--tw-red-800)', fontSize: 14, marginBottom: 4 }}>
                    {t('confirmTitle')}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--tw-red-900)' }}>
                    {t.rich('confirmBody', { os: picked.label, b: (c) => <strong>{c}</strong> })}
                    {picked.eol && <div style={{ marginTop: 6, display: 'flex', alignItems: 'flex-start', gap: 5 }}><AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 2 }} /><span>{t.rich('eolWarn', { os: picked.label, b: (c) => <strong>{c}</strong> })}</span></div>}
                  </div>
                </div>
              </div>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted-strong)', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Monitor size={13} /> {t('sumOs')} <strong>{picked.label}</strong></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}><User size={13} /> {t('sumAccess')} <code>Administrator</code> {t('sumAccessVia')}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><KeyRound size={13} /> {t('sumPassword')} <em>{t('sumPasswordAuto')}</em></div>
              {hostname && <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Tag size={13} /> {t('sumHostname')} <code>{hostname}</code></div>}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <button onClick={() => setPhase('select')} className="btn btn-sm btn-secondary">{t('back')}</button>
              <button onClick={start} className="btn btn-sm" style={{ background: '#dc2626', color: 'var(--text-inverse)' }}>
                {t('installNow')}
              </button>
            </div>
          </>
        )}

        {/* ============ running ============ */}
        {phase === 'running' && (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <Loader2 size={40} className="spin" color="var(--accent-primary)" />
            <div style={{ marginTop: 16, fontWeight: 600, fontSize: 14 }}>{t('running')}</div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 8 }}>{t('stage', { stage: log?.status || t('starting') })}</div>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
              {t('runningNote')}
            </div>
          </div>
        )}

        {/* ============ done ============ */}
        {phase === 'done' && (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <CheckCircle2 size={48} color="#059669" />
            <div style={{ marginTop: 12, fontWeight: 700, fontSize: 16 }}>{t('doneTitle')}</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted-strong)', marginTop: 8 }}>
              {t.rich('doneBody', { os: picked?.label || '', b: (c) => <strong>{c}</strong>, code: (c) => <code>{c}</code> })}
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 8 }}>
              {t('doneNote')}
            </div>
            <button onClick={onClose} className="btn btn-sm" style={{ background: 'var(--accent-primary)', color: 'var(--text-inverse)', marginTop: 16 }}>
              {t('finish')}
            </button>
          </div>
        )}

        {/* ============ error ============ */}
        {phase === 'error' && (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <XCircle size={48} color="#dc2626" />
            <div style={{ marginTop: 12, fontWeight: 700, fontSize: 16, color: 'var(--tw-red-800)' }}>{t('errorTitle')}</div>
            <div style={{ fontSize: 12, color: 'var(--tw-red-900)', marginTop: 8, padding: 10, background: 'var(--tw-red-50)', borderRadius: 6 }}>
              {log?.errorCode === 'SERVER_ERROR' ? tr('serverError') : (log?.errorMsg || t('unknownError'))}
            </div>
            <div style={{ fontSize: 12, color: 'var(--tw-slate-600)', marginTop: 10, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', gap: 6 }}>
              <Lightbulb size={13} style={{ flexShrink: 0, marginTop: 2 }} /> <span>{t('rollbackHint')}</span>
            </div>
            <button onClick={onClose} className="btn btn-sm btn-secondary" style={{ marginTop: 16 }}>{tc('close')}</button>
          </div>
        )}

        <style>{`
          @keyframes spin { to { transform: rotate(360deg); } }
          .spin { animation: spin 1s linear infinite; }
        `}</style>
      </div>
    </div>
  );
}
