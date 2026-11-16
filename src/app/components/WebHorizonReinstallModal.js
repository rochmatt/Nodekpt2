'use client';

/**
 * WebHorizonReinstallModal — buyer reinstall of a resold WebHorizon VPS.
 *
 * Lists the Linux templates this server offers, takes an optional SSH public key and an explicit
 * "erase everything" confirmation, then starts the run. The run continues server-side (panel build →
 * password reset); the VPS card shows progress and, when done, the new root password.
 */
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Disc, X, Loader2, AlertTriangle, KeyRound, Info } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import EscapeToClose from './EscapeToClose';

// Backend error codes → buyerVps i18n keys (the raw message is English-only).
const ERR_KEYS = {
  REINSTALL_DISABLED: 'whRiErrDisabled',
  REINSTALL_RUNNING: 'whRiErrRunning',
  BAD_SSH_KEY: 'whRiErrSshKey',
  BAD_TEMPLATE: 'whRiErrTemplate',
  UPSTREAM_AUTH: 'whRiErrUpstream',
  NOT_ACTIVE: 'whRiErrNotActive',
  CONFIRM_REQUIRED: 'whRiErrConfirm',
};

export default function WebHorizonReinstallModal({ serviceId, hostname, onClose, onStarted }) {
  const t = useTranslations('buyerVps');
  const tc = useTranslations('common');
  const { addToast } = useToast();
  const [templates, setTemplates] = useState(null); // null = loading
  const [loadError, setLoadError] = useState(null);
  const [templateId, setTemplateId] = useState('');
  const [sshKey, setSshKey] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    api.get(`/api/buyer/webhorizon/${serviceId}/reinstall-options`)
      .then((d) => { if (live) setTemplates(d.templates || []); })
      .catch((e) => {
        if (!live) return;
        setTemplates([]);
        setLoadError(e?.code && ERR_KEYS[e.code] ? t(ERR_KEYS[e.code]) : (e?.message || t('whRiErrGeneric')));
      });
    return () => { live = false; };
  }, [serviceId, t]);

  async function submit() {
    if (!templateId || !confirmed || busy) return;
    setBusy(true);
    try {
      await api.post(`/api/buyer/webhorizon/${serviceId}/reinstall`, {
        templateId: Number(templateId),
        sshPublicKey: sshKey.trim() || undefined,
        confirm: true,
      });
      addToast(t('whRiStarted'), 'success');
      onStarted();
    } catch (e) {
      addToast(e?.code && ERR_KEYS[e.code] ? t(ERR_KEYS[e.code]) : (e?.message || t('whRiErrGeneric')), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div onClick={busy ? undefined : onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
    }}>
      <EscapeToClose onClose={busy ? undefined : onClose} />
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} style={{
        background: 'var(--bg-card)', borderRadius: 12, padding: 22,
        maxWidth: 520, width: '100%', maxHeight: '90vh', overflowY: 'auto',
        boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 16, color: 'var(--text-primary)', minWidth: 0 }}>
            <Disc size={20} color="#0d9488" style={{ flexShrink: 0 }} />
            <span style={{ overflowWrap: 'anywhere' }}>{t('whRiTitle', { host: hostname })}</span>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label={tc('close')}
            style={{ border: 'none', background: 'none', cursor: busy ? 'default' : 'pointer', color: 'var(--text-tertiary)', display: 'inline-flex' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, padding: '10px 12px', borderRadius: 8, background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)', color: 'var(--tw-red-800)', fontSize: 13, lineHeight: 1.5, marginBottom: 14 }}>
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{t('whRiWarn')}</span>
        </div>

        <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{t('whRiOs')}</label>
        {templates === null ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 14 }}>
            <Loader2 size={15} className="spin" /> {t('whRiLoading')}
          </div>
        ) : templates.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--tw-red-700)', marginBottom: 14 }}>{loadError || t('whRiNoOs')}</div>
        ) : (
          <select className="input" value={templateId} onChange={(e) => setTemplateId(e.target.value)} style={{ width: '100%', marginBottom: 14 }}>
            <option value="">{t('whRiPickOs')}</option>
            {templates.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        )}

        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
          <KeyRound size={13} /> {t('whRiSshKey')}
        </label>
        <textarea className="input" rows={3} value={sshKey} onChange={(e) => setSshKey(e.target.value)} spellCheck={false}
          placeholder="ssh-ed25519 AAAA… you@laptop"
          style={{ width: '100%', fontFamily: 'var(--font-mono)', fontSize: 12, resize: 'vertical' }} />
        <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', margin: '4px 0 14px' }}>{t('whRiSshKeyHint')}</div>

        <div style={{ display: 'flex', gap: 8, padding: '9px 11px', borderRadius: 8, background: 'var(--tw-blue-50)', border: '1px solid var(--tw-blue-200)', color: 'var(--tw-blue-800)', fontSize: 12.5, lineHeight: 1.5, marginBottom: 14 }}>
          <Info size={15} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{t('whRiPasswordNote')}</span>
        </div>

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: 'var(--text-primary)', cursor: 'pointer', marginBottom: 16 }}>
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} style={{ marginTop: 3 }} />
          <span>{t('whRiConfirm', { host: hostname })}</span>
        </label>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-sm btn-secondary">{tc('cancel')}</button>
          <button type="button" onClick={submit} disabled={!templateId || !confirmed || busy} className="btn btn-sm"
            style={{ background: 'var(--tw-red-600)', borderColor: 'var(--tw-red-600)', color: '#fff', opacity: (!templateId || !confirmed || busy) ? 0.55 : 1, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {busy ? <Loader2 size={14} className="spin" /> : <Disc size={14} />} {t('whRiSubmit')}
          </button>
        </div>
      </div>
    </div>
  );
}
