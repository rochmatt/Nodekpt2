'use client';

/**
 * ReinstallModal — buyer self-service OS reinstall.
 *
 * Flow:
 *   1. GET /api/buyer/vps/:id/reinstall/options → list OS available on node
 *   2. User picks OS + password (or auto) + opt-in safety snapshot
 *   3. Confirmation modal (destructive!)
 *   4. POST /api/buyer/vps/:id/reinstall → returns logId
 *   5. Poll /api/buyer/reinstall-logs/:logId every 5s until done
 */
import { useCallback, useEffect, useState } from 'react';
import {
  Disc, X, Loader2, AlertTriangle, RefreshCw, Camera, CheckCircle2, XCircle,
  Package, User, KeyRound, Lightbulb,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import { useToast } from './Toast';
import EscapeToClose from './EscapeToClose';
import { OsIcon } from '../lib/osIcon';

export default function ReinstallModal({ open, vpsId, currentOs, nodeType, onClose, onCompleted, baseUrl = `/api/buyer/vps/${vpsId}`, logBaseUrl = "/api/buyer/reinstall-logs" }) {
  // Pre-reinstall snapshot is a Proxmox-only safety net. Virtualizor and
  // VirtFusion rebuild in place (no clone/snapshot), so the option is hidden +
  // forced off. VirtFusion also picks the new root password itself.
  const supportsSnapshot = nodeType !== 'VIRTUALIZOR' && nodeType !== 'VIRTFUSION';
  const panelPassword = nodeType === 'VIRTFUSION';
  const t = useTranslations('reinstall');
  const tc = useTranslations('common');
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState(null);
  const [password, setPassword] = useState('');
  const [createSnapshot, setCreateSnapshot] = useState(false);
  const [phase, setPhase] = useState('select'); // select | confirm | running | done | error
  const [logId, setLogId] = useState(null);
  const [log, setLog] = useState(null);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get(`${baseUrl}/reinstall/options`);
      setOptions(r.options || []);
    } catch (e) {
      addToast(e.message || t('loadFailed'), 'error');
    } finally { setLoading(false); }
  }, [baseUrl, addToast, t]);

  useEffect(() => {
    if (open) {
      setPicked(null); setPassword(''); setCreateSnapshot(false);
      setPhase('select'); setLogId(null); setLog(null);
      load();
    }
  }, [open, load]);

  // Poll log status
  useEffect(() => {
    if (phase !== 'running' || !logId) return;
    const timer = setInterval(async () => {
      try {
        const r = await api.get(`${logBaseUrl}/${logId}`);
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
  }, [phase, logBaseUrl, logId, addToast, onCompleted, t]);

  async function startReinstall() {
    setPhase('running');
    try {
      const r = await api.post(`${baseUrl}/reinstall`, {
        osSlug: picked.slug,
        password: password || undefined,
        createSnapshot,
      });
      setLogId(r.logId);
    } catch (e) {
      addToast(e.message || t('triggerFailed'), 'error');
      setPhase('select');
    }
  }

  if (!open) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
      padding: 16,
    }}>
      <EscapeToClose onClose={phase === 'running' ? undefined : onClose} />
      <div onClick={(e) => e.stopPropagation()} style={{
        background: 'var(--bg-card)', borderRadius: 12, padding: 24,
        maxWidth: 600, width: '100%', maxHeight: '90vh', overflowY: 'auto',
        boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Disc size={22} color="#0d9488" />
            <h3 style={{ margin: 0, fontSize: 18 }}>{t('title')}</h3>
          </div>
          {phase !== 'running' && (
            <button onClick={onClose} aria-label={tc('close')} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
              <X size={20} />
            </button>
          )}
        </div>

        {/* ============ Phase: select ============ */}
        {phase === 'select' && (
          loading ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
              <Loader2 size={20} className="spin" /> {t('loadingOs')}
            </div>
          ) : options.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8' }}>
              <Disc size={32} style={{ opacity: 0.4 }} />
              <div style={{ marginTop: 8, fontSize: 14 }}>{t('noOs')}</div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>{t('contactSeller')}</div>
            </div>
          ) : (
            <>
              <p style={{ fontSize: 13, color: 'var(--text-muted-strong)', margin: '0 0 12px 0' }}>
                {t.rich('pickIntro', { b: (c) => <strong>{c}</strong> })}
              </p>

              {/* OS grid */}
              <div style={{
                display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 130px), 1fr))',
                gap: 8, marginBottom: 16,
              }}>
                {options.map((o) => (
                  <button key={o.slug} type="button"
                    onClick={() => setPicked(o)}
                    style={{
                      padding: 12, borderRadius: 10,
                      border: `2px solid ${picked?.slug === o.slug ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                      background: picked?.slug === o.slug ? 'var(--tint-accent-bg)' : 'var(--bg-card)',
                      cursor: 'pointer', textAlign: 'center', transition: 'all 0.15s',
                      position: 'relative',
                    }}>
                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                      <OsIcon os={`${o.family || ''} ${o.name || ''}`} size={28} />
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 700, marginTop: 4 }}>{o.name}</div>
                    <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{o.version}</div>
                    {o.isCurrent && (
                      <span style={{
                        position: 'absolute', top: 4, right: 4,
                        padding: '1px 5px', fontSize: 8, fontWeight: 700, borderRadius: 999,
                        background: 'var(--tw-amber-100)', color: 'var(--tw-amber-800)',
                      }}>{t('current')}</span>
                    )}
                    {o.isDefault && !o.isCurrent && (
                      <span style={{
                        position: 'absolute', top: 4, right: 4,
                        padding: '1px 5px', fontSize: 8, fontWeight: 700, borderRadius: 999,
                        background: 'var(--tw-emerald-100)', color: 'var(--tw-emerald-800)',
                      }}>{t('popular')}</span>
                    )}
                  </button>
                ))}
              </div>

              {/* Password */}
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                  {t('passwordLabel')}
                </label>
                {panelPassword ? (
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted-strong)', lineHeight: 1.5 }}>{t('passwordByPanel')}</p>
                ) : (
                  <input type="text" value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('passwordPh')}
                    className="input" style={{ width: '100%', fontFamily: 'var(--font-mono)' }} />
                )}
              </div>

              {/* Safety snapshot opt-in — Proxmox only */}
              {supportsSnapshot && (
                <label style={{
                  display: 'flex', alignItems: 'flex-start', gap: 8, padding: 10,
                  background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 8,
                  marginBottom: 16, cursor: 'pointer',
                }}>
                  <input type="checkbox" checked={createSnapshot}
                    onChange={(e) => setCreateSnapshot(e.target.checked)}
                    style={{ marginTop: 2 }} />
                  <div style={{ fontSize: 12 }}>
                    <div style={{ fontWeight: 600, color: 'var(--tw-amber-800)' }}>
                      <Camera size={11} style={{ display: 'inline', marginRight: 4 }} />
                      {t('snapshotTitle')}
                    </div>
                    <div style={{ color: 'var(--tw-amber-900)', marginTop: 2 }}>
                      {t('snapshotDesc')}
                    </div>
                  </div>
                </label>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button onClick={onClose} className="btn btn-sm btn-secondary">{tc('cancel')}</button>
                <button onClick={() => setPhase('confirm')}
                  disabled={!picked}
                  className="btn btn-sm"
                  style={{ background: '#dc2626', color: 'var(--text-inverse)', opacity: picked ? 1 : 0.5 }}>
                  {t('next')}
                </button>
              </div>
            </>
          )
        )}

        {/* ============ Phase: confirm ============ */}
        {phase === 'confirm' && picked && (
          <>
            <div style={{
              padding: 16, background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)',
              borderRadius: 8, marginBottom: 12,
            }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <AlertTriangle size={24} color="#dc2626" style={{ flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--tw-red-800)', fontSize: 14, marginBottom: 4 }}>
                    {t('confirmTitle')}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--tw-red-900)' }}>
                    {t.rich('confirmBody', { os: picked.name, b: (c) => <strong>{c}</strong> })}
                  </div>
                </div>
              </div>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted-strong)', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Package size={13} /> {t('sumOs')} <strong>{picked.name}</strong></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><User size={13} /> {t('sumUser')} <code>{picked.defaultUsername || 'root'}</code></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><KeyRound size={13} /> {t('sumPassword')} {password ? <code>{t('custom')}</code> : <em>{t('auto')}</em>}</div>
              {supportsSnapshot && <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Camera size={13} /> {t('sumSnapshot')} {createSnapshot ? t('yes') : t('no')}</div>}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <button onClick={() => setPhase('select')} className="btn btn-sm btn-secondary">
                {t('back')}
              </button>
              <button onClick={startReinstall} className="btn btn-sm"
                style={{ background: '#dc2626', color: 'var(--text-inverse)' }}>
                {t('reinstallNow')}
              </button>
            </div>
          </>
        )}

        {/* ============ Phase: running ============ */}
        {phase === 'running' && (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <Loader2 size={40} className="spin" color="#0d9488" />
            <div style={{ marginTop: 16, fontWeight: 600, fontSize: 14 }}>{t('running')}</div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 8 }}>
              {t('stage', { stage: log?.status || t('starting') })}
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
              {t('runningNote')}
            </div>
          </div>
        )}

        {/* ============ Phase: done ============ */}
        {phase === 'done' && (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <CheckCircle2 size={48} color="#059669" />
            <div style={{ marginTop: 12, fontWeight: 700, fontSize: 16 }}>{t('doneTitle')}</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted-strong)', marginTop: 8 }}>
              {t.rich('doneBody', { os: picked?.name || '', b: (c) => <strong>{c}</strong> })}
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 8 }}>
              {t('doneNote')}
            </div>
            <button onClick={onClose} className="btn btn-sm"
              style={{ background: 'var(--accent-primary)', color: 'var(--text-inverse)', marginTop: 16 }}>
              {t('finish')}
            </button>
          </div>
        )}

        {/* ============ Phase: error ============ */}
        {phase === 'error' && (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <XCircle size={48} color="#dc2626" />
            <div style={{ marginTop: 12, fontWeight: 700, fontSize: 16, color: 'var(--tw-red-800)' }}>{t('errorTitle')}</div>
            <div style={{ fontSize: 12, color: 'var(--tw-red-900)', marginTop: 8, padding: 10, background: 'var(--tw-red-50)', borderRadius: 6 }}>
              {log?.errorMsg || t('unknownError')}
            </div>
            {log?.preSnapshotName && (
              <div style={{ fontSize: 12, color: 'var(--tw-slate-600)', marginTop: 10, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', gap: 6 }}>
                <Lightbulb size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{t.rich('rollbackHint', { name: log.preSnapshotName, code: (c) => <code>{c}</code> })}</span>
              </div>
            )}
            <button onClick={onClose} className="btn btn-sm btn-secondary" style={{ marginTop: 16 }}>
              {tc('close')}
            </button>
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
