'use client';

/**
 * ResetPasswordModal — NON-DESTRUCTIVE VPS password reset / account unlock.
 *
 * Unlike ReinstallModal (which wipes the disk), this changes the OS account
 * password without data loss. Two mechanisms, chosen by the backend:
 *   - LIVE via qemu-guest-agent — instant, no reboot (when the agent is running).
 *   - REBOOT re-key — when the agent is down and the user opts in (allowReboot):
 *     the new password is applied on the next boot (~1–2 min downtime).
 * Modes:
 *   - Reset  : set a new password (auto-generated, or one the user types).
 *   - Unlock : (Windows only) re-apply the CURRENT password to clear a
 *              bad-password lockout (error 0xd07) WITHOUT changing it.
 *
 * Parameterized by `endpoint` so the buyer panel and the seller Customer-VPS
 * panel share one component. All user-facing strings go through next-intl
 * (namespace `vpsResetPassword`) so the language switcher works.
 */
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  KeyRound, X, Loader2, AlertTriangle, CheckCircle2, XCircle, Copy, Check, Lock, ShieldCheck, RotateCcw,
} from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import EscapeToClose from './EscapeToClose';

function CopyField({ label, value }) {
  const [copied, setCopied] = useState(false);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 8, marginTop: 8 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.4 }}>{label}</div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 14, color: 'var(--text-primary)', wordBreak: 'break-all' }}>{value}</div>
      </div>
      <button type="button" className="btn btn-sm btn-secondary" style={{ padding: '4px 8px', flexShrink: 0 }}
        onClick={() => {
          try {
            navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch { /* clipboard blocked — value is visible to select manually */ }
        }}>
        {copied ? <Check size={13} color="#059669" /> : <Copy size={13} />}
      </button>
    </div>
  );
}

export default function ResetPasswordModal({ open, endpoint, windows = false, username, onClose, onCompleted, panelGenerated = false }) {
  const t = useTranslations('vpsResetPassword');
  const [phase, setPhase] = useState('form');       // form | running | done | error
  const [mode, setMode] = useState('reset');        // reset | unlock
  const [custom, setCustom] = useState(false);      // type-your-own vs auto
  const [password, setPassword] = useState('');
  const [result, setResult] = useState(null);       // { username, password, windows, changed, rebooted }
  const [errCode, setErrCode] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const { addToast } = useToast();

  useEffect(() => {
    if (open) {
      setPhase('form'); setMode('reset'); setCustom(false); setPassword('');
      setResult(null); setErrCode(''); setErrMsg('');
    }
  }, [open]);

  if (!open) return null;

  const unlockMode = mode === 'unlock';
  const acctUser = username || (windows ? 'Administrator' : 'root');
  const code = (chunks) => <code>{chunks}</code>;

  // viaReboot=true opts into the reboot fallback (used when the live guest-agent
  // path returned AGENT_UNAVAILABLE). The reboot re-key applies on next boot.
  async function submit(viaReboot = false) {
    // Client mirror of the server rule — fail fast with a friendly message.
    if (mode === 'reset' && custom) {
      if (password.length < 8 || password.length > 72) { addToast(t('valLength'), 'error'); return; }
      if (/[\s]/.test(password) || /[^\x21-\x7e]/.test(password)) { addToast(t('valChars'), 'error'); return; }
      if (password.startsWith('/')) { addToast(t('valSlash'), 'error'); return; }
    }
    setPhase('running');
    try {
      const body = unlockMode
        ? { unlock: true, allowReboot: viaReboot }
        : { password: custom ? password : undefined, allowReboot: viaReboot };
      const r = await api.post(endpoint, body);
      setResult(r);
      setPhase('done');
      addToast(r?.rebooted ? t('toastRebootScheduled') : (unlockMode ? t('toastUnlockOk') : t('toastResetOk')), 'success');
      onCompleted?.();
    } catch (e) {
      setErrCode(e.code || e.data?.code || '');
      setErrMsg(e.message || 'Request failed.');
      setPhase('error');
    }
  }

  const hint = {
    AGENT_UNAVAILABLE: t('hintAgentUnavailable'),
    NOT_RUNNING: t('hintNotRunning'),
    NO_STORED_PASSWORD: t('hintNoStoredPassword'),
    GUEST_CMD_FAILED: t('hintGuestCmdFailed'),
  }[errCode];

  const proto = windows ? 'RDP' : 'SSH';

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
      <EscapeToClose onClose={phase === 'running' ? undefined : onClose} />
      <div onClick={(e) => e.stopPropagation()} style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 24, maxWidth: 480, width: '100%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={20} color="var(--accent-primary)" />
            <h3 style={{ margin: 0, fontSize: 18 }}>{unlockMode ? t('titleUnlock') : t('titleReset')}</h3>
          </div>
          {phase !== 'running' && (
            <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
          )}
        </div>

        {/* ============ Phase: form ============ */}
        {phase === 'form' && (
          <>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: 10, background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-line)', borderRadius: 8, marginBottom: 14 }}>
              <ShieldCheck size={18} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: 1 }} />
              <div style={{ fontSize: 12.5, color: 'var(--tint-accent-fg)', lineHeight: 1.5 }}>{t('infoLive')}</div>
            </div>

            {/* Mode switch — Unlock only meaningful on Windows. A panel-managed
                node (VirtFusion) only offers a reset with the password it picks. */}
            {windows && !panelGenerated && (
              <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                <button type="button" onClick={() => setMode('reset')}
                  className="btn btn-sm" style={{ flex: 1, background: mode === 'reset' ? 'var(--accent-primary)' : 'var(--bg-secondary)', color: mode === 'reset' ? 'var(--text-inverse)' : 'var(--text-secondary)' }}>
                  {t('modeNewPassword')}
                </button>
                <button type="button" onClick={() => setMode('unlock')}
                  className="btn btn-sm" style={{ flex: 1, background: unlockMode ? 'var(--accent-primary)' : 'var(--bg-secondary)', color: unlockMode ? 'var(--text-inverse)' : 'var(--text-secondary)' }}>
                  <Lock size={12} style={{ marginRight: 4 }} /> {t('modeUnlock')}
                </button>
              </div>
            )}

            {unlockMode ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted-strong)', lineHeight: 1.55, margin: '0 0 16px' }}>
                {t.rich('unlockExplain', { user: acctUser, code })}
              </p>
            ) : (
              <>
                <div style={{ fontSize: 13, color: 'var(--text-muted-strong)', marginBottom: 10 }}>
                  {t.rich('pwForAccount', { user: acctUser, code })}
                </div>
                {panelGenerated ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted-strong)', lineHeight: 1.55, margin: '0 0 8px' }}>{t('autoGenerateOnly')}</p>
                ) : (
                  <>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 10, cursor: 'pointer' }}>
                      <input type="radio" checked={!custom} onChange={() => setCustom(false)} />
                      {t('autoGenerate')} — <span style={{ color: 'var(--text-tertiary)' }}>{t('recommended')}</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 8, cursor: 'pointer' }}>
                      <input type="radio" checked={custom} onChange={() => setCustom(true)} />
                      {t('setOwn')}
                    </label>
                  </>
                )}
                {custom && !panelGenerated && (
                  <input type="text" value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('pwPlaceholder')}
                    className="input" style={{ width: '100%', fontFamily: 'var(--font-mono)', marginBottom: 4 }} autoFocus />
                )}
              </>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
              <button onClick={onClose} className="btn btn-sm btn-secondary">{t('cancel')}</button>
              <button onClick={() => submit(false)} className="btn btn-sm" style={{ background: 'var(--accent-primary)', color: 'var(--text-inverse)' }}>
                {unlockMode ? t('doUnlock') : t('doReset')}
              </button>
            </div>
          </>
        )}

        {/* ============ Phase: running ============ */}
        {phase === 'running' && (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <Loader2 size={38} className="spin" color="var(--accent-primary)" />
            <div style={{ marginTop: 14, fontWeight: 600, fontSize: 14 }}>
              {unlockMode ? t('runningUnlock') : t('runningReset')}
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 6 }}>{t('runningSub')}</div>
          </div>
        )}

        {/* ============ Phase: done ============ */}
        {phase === 'done' && (
          <div style={{ padding: '8px 0' }}>
            <div style={{ textAlign: 'center', marginBottom: 6 }}>
              <CheckCircle2 size={44} color="#059669" />
              <div style={{ marginTop: 10, fontWeight: 700, fontSize: 16 }}>
                {result?.changed ? t('doneResetTitle') : t('doneUnlockTitle')} {result?.rebooted ? '' : '🎉'}
              </div>
            </div>
            {result?.rebooted && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: 10, background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 8, marginBottom: 10 }}>
                <RotateCcw size={16} color="#b45309" style={{ flexShrink: 0, marginTop: 1 }} />
                <div style={{ fontSize: 12.5, color: 'var(--tw-amber-800)', lineHeight: 1.5 }}>
                  {result?.changed ? t('rebootNoteChanged', { proto }) : t('rebootNoteUnlock', { proto })}
                </div>
              </div>
            )}
            {result?.changed ? (
              <>
                <p style={{ fontSize: 12.5, color: 'var(--text-muted-strong)', textAlign: 'center', margin: '4px 0 6px' }}>
                  {result?.rebooted ? t('credsHintReboot') : t('credsHint')}
                </p>
                <CopyField label={t('labelUsername')} value={result?.username || acctUser} />
                <CopyField label={t('labelNewPassword')} value={result?.password} />
              </>
            ) : (
              <p style={{ fontSize: 13, color: 'var(--text-muted-strong)', textAlign: 'center', margin: '6px 0' }}>
                {t.rich(result?.rebooted ? 'unlockedMsgReboot' : 'unlockedMsg', { user: result?.username || acctUser, code })}
              </p>
            )}
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
              <button onClick={onClose} className="btn btn-sm" style={{ background: 'var(--accent-primary)', color: 'var(--text-inverse)' }}>{t('done')}</button>
            </div>
          </div>
        )}

        {/* ============ Phase: error ============ */}
        {phase === 'error' && (
          <div style={{ padding: '8px 0' }}>
            <div style={{ textAlign: 'center' }}>
              <XCircle size={44} color="#dc2626" />
              <div style={{ marginTop: 10, fontWeight: 700, fontSize: 16, color: 'var(--tw-red-800)' }}>{t('failTitle')}</div>
            </div>
            <div style={{ fontSize: 13, color: 'var(--tw-red-900)', margin: '10px 0', padding: 12, background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)', borderRadius: 8 }}>
              {errMsg}
            </div>
            {hint && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12.5, color: 'var(--tw-slate-600)', padding: 10, background: 'var(--bg-primary)', borderRadius: 8 }}>
                <AlertTriangle size={15} color="#f59e0b" style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{hint}</span>
              </div>
            )}
            {errCode === 'AGENT_UNAVAILABLE' && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12.5, color: 'var(--tw-amber-800)', padding: 10, background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 8, marginTop: 10 }}>
                <RotateCcw size={15} color="#b45309" style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{t('rebootAltNote')}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
              <button onClick={onClose} className="btn btn-sm btn-secondary">{t('close')}</button>
              {errCode === 'AGENT_UNAVAILABLE' ? (
                <button onClick={() => submit(true)} className="btn btn-sm" style={{ background: 'var(--accent-primary)', color: 'var(--text-inverse)' }}>
                  <RotateCcw size={13} style={{ marginRight: 5 }} /> {t('resetViaReboot')}
                </button>
              ) : (
                <button onClick={() => setPhase('form')} className="btn btn-sm" style={{ background: 'var(--accent-primary)', color: 'var(--text-inverse)' }}>{t('retry')}</button>
              )}
            </div>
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
