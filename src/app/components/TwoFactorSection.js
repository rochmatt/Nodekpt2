'use client';

/**
 * Two-factor authentication management section. Drop-in for any profile
 * page (buyer/seller/admin).
 *
 * States the component handles:
 *   - IDLE                — load status, show enable button or "active" panel
 *   - ENROLL_QR           — backend issued a fresh secret, show QR + manual code
 *   - ENROLL_VERIFY       — user typed code, await response
 *   - SHOW_BACKUP_CODES   — 2FA just enabled, present 10 one-time codes
 *   - REGEN_PROMPT        — confirm password + TOTP to regenerate codes
 *   - DISABLE_PROMPT      — confirm password to turn off
 *
 * Backup codes are shown EXACTLY ONCE. We make it loud (copy + download)
 * and require the user to tick "saya sudah simpan" before closing — common
 * footgun to skip and forget.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  Shield, ShieldCheck, ShieldAlert, Copy, Check, Download, KeyRound,
  AlertTriangle, RefreshCcw, X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import { useToast } from './Toast';
import { useAuth } from './AuthProvider';

function CopyBlock({ text, label }) {
  const t = useTranslations('twoFactor');
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: 'var(--bg-secondary)', borderRadius: 8 }}>
      <code style={{ flex: 1, fontFamily: 'var(--font-mono)', fontSize: 13, wordBreak: 'break-all' }}>{text}</code>
      <button onClick={copy} className="btn btn-sm" style={{ padding: '2px 8px', fontSize: 11, gap: 4 }} title={t('copyLabel', { label })}>
        {copied ? <><Check size={12} /> {t('copied')}</> : <><Copy size={12} /> {t('copy')}</>}
      </button>
    </div>
  );
}

export default function TwoFactorSection() {
  const { refreshUser } = useAuth();
  const t = useTranslations('twoFactor');
  const tc = useTranslations('common');
  const [status, setStatus] = useState(null);    // { enabled, backupCodesRemaining, backupCodesTotal }
  const [view, setView] = useState('IDLE');
  const [enrolling, setEnrolling] = useState(null); // { secret, otpauth, qrDataUrl }
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [backupCodes, setBackupCodes] = useState(null);
  const [savedAck, setSavedAck] = useState(false);
  const { addToast } = useToast();

  const refresh = useCallback(async () => {
    try {
      const s = await api.get('/api/auth/2fa/status');
      setStatus(s);
    } catch (e) { /* ignore — banner will show */ }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  async function startEnroll() {
    setBusy(true);
    try {
      const data = await api.post('/api/auth/2fa/enroll', {});
      setEnrolling(data);
      setView('ENROLL_QR');
    } catch (e) {
      addToast(e.message || t('enrollFailed'), 'error');
    } finally { setBusy(false); }
  }

  async function verifyEnroll(e) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) return addToast(t('codeSixDigits'), 'error');
    setBusy(true);
    try {
      const data = await api.post('/api/auth/2fa/verify', { totp: code.trim() });
      setBackupCodes(data.backupCodes);
      setView('SHOW_BACKUP_CODES');
      setCode('');
      setEnrolling(null);
      setSavedAck(false);
    } catch (e) {
      addToast(e.message || t('wrongCode'), 'error');
    } finally { setBusy(false); }
  }

  async function disable(e) {
    e.preventDefault();
    if (!password) return addToast(t('passwordRequired'), 'error');
    setBusy(true);
    try {
      await api.post('/api/auth/2fa/disable', { password });
      addToast(t('disabled'), 'success');
      setPassword('');
      setView('IDLE');
      await refresh();
    } catch (e) {
      addToast(e.message || t('failed'), 'error');
    } finally { setBusy(false); }
  }

  async function regenerate(e) {
    e.preventDefault();
    if (!password || !/^\d{6}$/.test(code.trim())) {
      return addToast(t('passwordAndCode'), 'error');
    }
    setBusy(true);
    try {
      const data = await api.post('/api/auth/2fa/regenerate-backup-codes', {
        password, totp: code.trim(),
      });
      setBackupCodes(data.backupCodes);
      setView('SHOW_BACKUP_CODES');
      setPassword('');
      setCode('');
      setSavedAck(false);
      await refresh();
    } catch (e) {
      addToast(e.message || t('failed'), 'error');
    } finally { setBusy(false); }
  }

  function downloadCodes() {
    if (!backupCodes) return;
    const body =
      `${t('fileHeader')}\n` +
      `${t('fileGenerated', { date: new Date().toLocaleString('id-ID') })}\n\n` +
      `${t('fileNote')}\n\n` +
      backupCodes.join('\n') + '\n';
    const blob = new Blob([body], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nodekpt-backup-codes-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function dismissBackupCodes() {
    if (!savedAck) {
      return addToast(t('ackFirst'), 'error');
    }
    setBackupCodes(null);
    setView('IDLE');
    refresh();
    // Refreshing auth remounts the protected page. Wait until backup codes are saved
    // so they remain visible, then update the profile, banner and finance menu.
    refreshUser();
  }

  // ============ Render ============

  if (status === null) {
    return (
      <div style={{ padding: 16, background: 'var(--bg-primary)', borderRadius: 10 }}>
        <div className="spinner" style={{ display: 'inline-block', marginRight: 8 }} />
        {t('loading')}
      </div>
    );
  }

  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12,
      padding: 18, marginBottom: 16,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        {status.enabled ? <ShieldCheck size={22} color="#059669" /> : <Shield size={22} color="#94a3b8" />}
        <div>
          <h3 style={{ margin: 0, fontSize: 16 }}>{t('title')}</h3>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--text-muted)' }}>
            {t('subtitle')}
          </p>
        </div>
      </div>

      {/* ============ IDLE ============ */}
      {view === 'IDLE' && (
        status.enabled ? (
          <div>
            <div style={{
              padding: 12, background: 'var(--tw-emerald-50)', border: '1px solid var(--tw-emerald-300)', borderRadius: 8,
              fontSize: 13, color: 'var(--tw-emerald-800)', display: 'flex', alignItems: 'center', gap: 10,
              marginBottom: 12,
            }}>
              <Check size={16} style={{ flexShrink: 0 }} /> <span>{t.rich('activeNote', { b: (c) => <strong>{c}</strong> })}</span>
            </div>
            <div style={{ marginBottom: 12, fontSize: 13 }}>
              {t.rich('codesLeft', { left: status.backupCodesRemaining, total: status.backupCodesTotal, b: (c) => <strong>{c}</strong> })}
              {status.backupCodesRemaining <= 2 && status.backupCodesTotal > 0 && (
                <span style={{ marginLeft: 8, color: 'var(--tw-amber-700)', fontSize: 12 }}>
                  <AlertTriangle size={12} style={{ verticalAlign: 'middle' }} /> {t('regenSoon')}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-sm" onClick={() => setView('REGEN_PROMPT')}>
                <RefreshCcw size={13} /> {t('regenButton')}
              </button>
              <button className="btn btn-sm" style={{ color: 'var(--tw-red-700)' }} onClick={() => setView('DISABLE_PROMPT')}>
                <ShieldAlert size={13} /> {t('disableButton')}
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div style={{
              padding: 12, background: 'var(--tw-amber-100)', border: '1px solid var(--tw-amber-200)', borderRadius: 8,
              fontSize: 13, color: 'var(--tw-amber-900)', marginBottom: 12,
            }}>
              <AlertTriangle size={14} style={{ verticalAlign: 'middle' }} /> {t.rich('inactiveNote', { b: (c) => <strong>{c}</strong> })}
            </div>
            <button className="btn btn-primary btn-sm" onClick={startEnroll} disabled={busy}>
              <Shield size={13} /> {t('enableNow')}
            </button>
          </div>
        )
      )}

      {/* ============ ENROLL QR ============ */}
      {view === 'ENROLL_QR' && enrolling && (
        <div>
          <p style={{ fontSize: 13, marginBottom: 10 }}>
            {t.rich('step1', { b: (c) => <strong>{c}</strong> })}
          </p>
          <div style={{ textAlign: 'center', padding: 14, background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10, marginBottom: 12 }}>
            <img src={enrolling.qrDataUrl} alt="2FA QR" style={{ maxWidth: 'min(220px, 100%)', display: 'inline-block' }} />
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
            {t('cantScan')}
          </p>
          <CopyBlock text={enrolling.secret} label="secret" />

          <p style={{ fontSize: 13, marginTop: 14, marginBottom: 6 }}>
            {t.rich('step2', { b: (c) => <strong>{c}</strong> })}
          </p>
          <form onSubmit={verifyEnroll}>
            <input
              className="form-input"
              type="text"
              inputMode="numeric"
              maxLength={6}
              pattern="\d{6}"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              style={{ fontFamily: 'var(--font-mono)', fontSize: 18, letterSpacing: 4, textAlign: 'center' }}
              required
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-sm" onClick={() => { setView('IDLE'); setEnrolling(null); setCode(''); }}>
                {tc('cancel')}
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy || code.length !== 6}>
                {busy ? t('verifying') : t('verifyEnable')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ============ SHOW BACKUP CODES ============ */}
      {view === 'SHOW_BACKUP_CODES' && backupCodes && (
        <div>
          <div style={{
            padding: 12, background: 'var(--tw-amber-100)', border: '2px solid #f59e0b', borderRadius: 8,
            fontSize: 13, color: 'var(--tw-amber-900)', marginBottom: 14,
          }}>
            <AlertTriangle size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            {t.rich('onceWarn', { b: (c) => <strong>{c}</strong> })}
          </div>

          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6,
            padding: 14, background: '#0f172a', borderRadius: 10, marginBottom: 12,
          }}>
            {backupCodes.map((c, i) => (
              <div key={i} style={{
                fontFamily: 'var(--font-mono)', fontSize: 14, color: '#e2e8f0',
                padding: '6px 10px', background: '#1e293b', borderRadius: 6,
                display: 'flex', alignItems: 'center', gap: 6,
              }}>
                <span style={{ color: '#64748b', fontSize: 10, minWidth: 18 }}>{String(i + 1).padStart(2, '0')}</span>
                <span>{c}</span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
            <button className="btn btn-sm" onClick={() => {
              navigator.clipboard.writeText(backupCodes.join('\n'));
              addToast(t('allCopied'), 'success');
            }}>
              <Copy size={13} /> {t('copyAll')}
            </button>
            <button className="btn btn-sm" onClick={downloadCodes}>
              <Download size={13} /> {t('download')}
            </button>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 10 }}>
            <input type="checkbox" checked={savedAck} onChange={(e) => setSavedAck(e.target.checked)} />
            {t('savedAck')}
          </label>
          <button className="btn btn-primary btn-sm" onClick={dismissBackupCodes} disabled={!savedAck}>
            <Check size={13} /> {t('done')}
          </button>
        </div>
      )}

      {/* ============ DISABLE PROMPT ============ */}
      {view === 'DISABLE_PROMPT' && (
        <form onSubmit={disable}>
          <p style={{ fontSize: 13, color: 'var(--tw-red-700)', marginBottom: 10 }}>
            <ShieldAlert size={14} style={{ verticalAlign: 'middle' }} /> {t.rich('disableConfirm', { b: (c) => <strong>{c}</strong> })}
          </p>
          <div className="form-group">
            <label className="form-label">{t('passwordConfirm')}</label>
            <input className="form-input" type="password" autoFocus required
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-sm" onClick={() => { setView('IDLE'); setPassword(''); }}>
              {tc('cancel')}
            </button>
            <button type="submit" className="btn btn-sm" style={{ background: '#dc2626', color: 'var(--text-inverse)' }} disabled={busy}>
              {busy ? t('processing') : t('yesDisable')}
            </button>
          </div>
        </form>
      )}

      {/* ============ REGEN PROMPT ============ */}
      {view === 'REGEN_PROMPT' && (
        <form onSubmit={regenerate}>
          <p style={{ fontSize: 13, marginBottom: 10 }}>
            <RefreshCcw size={14} style={{ verticalAlign: 'middle' }} /> {t('regenIntro')}
          </p>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input className="form-input" type="password" autoFocus required
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">{t('totpNow')}</label>
            <input className="form-input" type="text" inputMode="numeric" maxLength={6} required
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              style={{ fontFamily: 'var(--font-mono)', fontSize: 16, letterSpacing: 4, textAlign: 'center' }} />
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-sm" onClick={() => { setView('IDLE'); setPassword(''); setCode(''); }}>
              {tc('cancel')}
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
              {busy ? t('processing') : t('generateNew')}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
