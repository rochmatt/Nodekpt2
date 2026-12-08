'use client';

/**
 * ReinstallModal — OS reinstall form (buyer VPS tab + list modal, seller customer-VPS tab).
 *
 * One form (2026-12-02): OS family → version, hostname + SSH keys (buyer on Proxmox only),
 * password with generator, and a summary with an "I understand" checkbox before the red button.
 * POST {baseUrl}/reinstall → logId, then poll {logBaseUrl}/:logId every 5 s until done.
 * The server re-checks every field (services/reinstallInput.js); a refusal keeps the form filled.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Disc, X, Loader2, AlertTriangle, AlertCircle, CheckCircle2, XCircle, Lightbulb, Eye, EyeOff, WandSparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import { useToast } from './Toast';

import { OsIcon } from '../lib/osIcon';
import {
  groupOsOptions, pickVersion, isWindowsOs, normalizeHostname, hostnameError, parseSshKeys,
  passwordError, generatePassword, buildReinstallBody,
} from '../lib/reinstallForm.mjs';
import f from './reinstallForm.module.css';

// The family to open with: the one holding the current OS, else the popular one, else the first.
const startGroup = (groups) => groups.find((g) => g.options.some((o) => o.isCurrent)) || groups.find((g) => g.options.some((o) => o.isDefault)) || groups[0];

export default function ReinstallModal({
  open, inline = false, vpsId, currentOs, nodeType, onClose, onCompleted,
  baseUrl = `/api/buyer/vps/${vpsId}`, logBaseUrl = '/api/buyer/reinstall-logs',
  accessFields = false, currentHostname = '', footer = null,
}) {
  // inline: the form is the page content itself (VPS Reinstall tab), not an overlay.
  const shown = inline || open;
  // A Proxmox reinstall deletes the VM, and every snapshot goes with it (owner decision 2026-12-01).
  // Virtualizor and VirtFusion rebuild in place. VirtFusion also picks the root password itself.
  const deletesSnapshots = nodeType !== 'VIRTUALIZOR' && nodeType !== 'VIRTFUSION';
  const panelPassword = nodeType === 'VIRTFUSION';
  const access = accessFields && nodeType === 'PROXMOX';
  const t = useTranslations('reinstall');
  const tc = useTranslations('common');
  const { addToast } = useToast();
  const id = useId();
  const [options, setOptions] = useState([]);
  // false for a VM from the seller's inventory: it reinstalls normally, but Winstaller (the footer) is refused for it.
  const [winstall, setWinstall] = useState(true);
  const [loading, setLoading] = useState(true);
  const [familyKey, setFamilyKey] = useState(null);
  const [slug, setSlug] = useState(null);
  // null = not edited: follows currentHostname (the page reloads it after a rename).
  const [hostEdit, setHostEdit] = useState(null);
  const hostname = hostEdit ?? (currentHostname || '');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [sshKeys, setSshKeys] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState('form'); // form | running | done | error
  const [logId, setLogId] = useState(null);
  const [log, setLog] = useState(null);
  const [doneHostname, setDoneHostname] = useState(null);
  const inFlight = useRef(false);
  const dialogRef = useRef(null);
  useEffect(() => {
    if (!shown || inline) return;
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, [shown, inline]);

  const groups = useMemo(() => groupOsOptions(options), [options]);
  const group = groups.find((g) => g.family === familyKey);
  const picked = options.find((o) => o.slug === slug) || null;
  const windows = isWindowsOs(picked);
  const showSsh = access && !windows;
  const keyList = parseSshKeys(sshKeys);
  const errors = {
    // Empty is fine only when the VPS has no hostname yet (the server keeps its vm-… name).
    hostname: access && (hostname.trim() || currentHostname) ? hostnameError(hostname) : null,
    password: panelPassword ? null : passwordError(password, { windows, username: picked?.defaultUsername }),
    sshKeys: showSsh ? keyList.error : null,
  };
  const shownError = (k) => ((touched[k] || submitted) && errors[k]) || null;
  const errorText = (e) => (typeof e === 'object' ? t(e.key, { line: e.line }) : t(e));

  const load = useCallback(async () => {
    try {
      const r = await api.get(`${baseUrl}/reinstall/options`);
      const list = r.options || [];
      setOptions(list); setWinstall(r.winstall !== false);
      const g = startGroup(groupOsOptions(list));
      setFamilyKey(g?.family ?? null); setSlug(g ? pickVersion(g).slug : null);
    } catch (e) {
      addToast(e.message || t('loadFailed'), 'error');
    } finally { setLoading(false); }
  }, [baseUrl, addToast, t]);

  function clearForm() {
    setHostEdit(null); setPassword(''); setShowPw(false); setGenerated(false); setSshKeys('');
    setUnderstood(false); setTouched({}); setSubmitted(false);
    setPhase('form'); setLogId(null); setLog(null); setDoneHostname(null); setWinstall(true); setLoading(true);
  }
  // Opening starts from a clean form (adjusted during render, not in an effect); the effect only fetches.
  const [wasShown, setWasShown] = useState(false);
  if (shown !== wasShown) { setWasShown(shown); if (shown) clearForm(); }
  useEffect(() => {
    if (!shown) return undefined;
    const timer = setTimeout(load, 0); // same deferred fetch as ResellerVpsDashboard (no setState inside the effect body)
    return () => clearTimeout(timer);
  }, [shown, load]);
  const reset = () => { clearForm(); load(); };
  // Inline there is nothing to close: Cancel / Finish start over (and refresh the "current" badge).
  const close = inline ? reset : () => { dialogRef.current?.close(); onClose?.(); };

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
      } catch { /* keep polling */ }
    }, 5000);
    return () => clearInterval(timer);
  }, [phase, logBaseUrl, logId, addToast, onCompleted, t]);

  function chooseFamily(g) { setFamilyKey(g.family); setSlug(pickVersion(g).slug); }
  const touch = (k) => setTouched((s) => (s[k] ? s : { ...s, [k]: true }));

  async function submit(e) {
    e.preventDefault();
    if (inFlight.current || !picked || !understood) return;
    setSubmitted(true);
    const first = ['hostname', 'password', 'sshKeys'].find((k) => errors[k]);
    if (first) { document.getElementById(`${id}-${first}`)?.focus(); return; }
    inFlight.current = true; setBusy(true);
    const body = buildReinstallBody({ option: picked, password, hostname, currentHostname, sshKeys, accessFields, nodeType });
    try {
      const r = await api.post(`${baseUrl}/reinstall`, body);
      setDoneHostname(body.hostname || null);
      setLogId(r.logId); setPhase('running');
    } catch (err) {
      addToast(err.code === 'REINSTALL_RUNNING' ? t('alreadyRunning') : (err.message || t('triggerFailed')), 'error');
    } finally { inFlight.current = false; setBusy(false); }
  }

  if (!shown) return null;

  // Ids for label / hint / error wiring; an error id is listed in aria-describedby only while shown.
  const describe = (k, hint) => [hint && `${id}-${k}-hint`, shownError(k) && `${id}-${k}-err`].filter(Boolean).join(' ') || undefined;
  const fieldError = (k) => shownError(k) && (
    <div id={`${id}-${k}-err`} className={f.error}><AlertCircle size={13} role="img" aria-label={t('errorPrefix')} /><span>{errorText(shownError(k))}</span></div>
  );
  const newName = access ? normalizeHostname(hostname) : '';
  const renamed = !!newName && !errors.hostname && newName !== normalizeHostname(currentHostname);
  const pwSummary = panelPassword ? t('pwPanel') : password ? t(generated ? 'pwGenerated' : 'pwCustom') : t('pwAuto');

  const form = (
    <div className={f.wrap}>
      <form className={f.grid} onSubmit={submit} noValidate data-reinstall aria-label={t('title')}>
        <div className={f.fields} data-fields>
          <fieldset className={f.group}>
            <legend className={f.legend}>{t('stepOs')}</legend>
            <div className={f.families}>
              {groups.map((g) => (
                <label key={g.family} className={`${f.family} ${g.family === familyKey ? f.on : ''}`}>
                  <input className={f.vh} type="radio" name="reinstall-family" value={g.family} checked={g.family === familyKey} onChange={() => chooseFamily(g)} />
                  <OsIcon os={`${g.family} ${g.options[0]?.name || ''}`} size={28} />
                  <span>{g.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {group && (
            <fieldset className={f.group}>
              <legend className={f.legend}>{t('stepVersion')}</legend>
              <div className={f.versions}>
                {group.options.map((o) => (
                  <label key={o.slug} className={`${f.version} ${o.slug === slug ? f.on : ''}`}>
                    <input type="radio" name="reinstall-version" value={o.slug} checked={o.slug === slug} onChange={() => setSlug(o.slug)} />
                    <span style={{ flex: 1 }}>{o.name}</span>
                    {o.isCurrent && <span className={`${f.badge} ${f.current}`}>{t('current')}</span>}
                    {o.isDefault && !o.isCurrent && <span className={`${f.badge} ${f.popular}`}>{t('popular')}</span>}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset className={f.group}>
            <legend className={f.legend}>{t('stepAccess')}</legend>
            {access && (
              <div className={f.field}>
                <label className={f.label} htmlFor={`${id}-hostname`}>{t('hostnameLabel')}</label>
                <span id={`${id}-hostname-hint`} className={f.hint}>{t('hostnameHint')}{windows && <> {t('hostnameWindowsHint')}</>}</span>
                <input id={`${id}-hostname`} name="hostname" className={`form-input ${f.mono} ${shownError('hostname') ? f.invalid : ''}`}
                  value={hostname} onChange={(e) => setHostEdit(e.target.value)} onBlur={() => touch('hostname')}
                  autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={253}
                  aria-invalid={shownError('hostname') ? 'true' : 'false'} aria-describedby={describe('hostname', true)} />
                {fieldError('hostname')}
              </div>
            )}

            <div className={f.field}>
              <label className={f.label} htmlFor={`${id}-password`}>{t('pwLabel')}</label>
              {panelPassword ? (
                <p className={f.hint} style={{ margin: 0 }}>{t('passwordByPanel')}</p>
              ) : (<>
                <span id={`${id}-password-hint`} className={f.hint}>{generated ? t('generatedNote') : t('passwordHint')}</span>
                <div className={f.pwRow}>
                  <input id={`${id}-password`} name="password" type={showPw ? 'text' : 'password'}
                    className={`form-input ${f.mono} ${shownError('password') ? f.invalid : ''}`}
                    value={password} onChange={(e) => { setPassword(e.target.value); setGenerated(false); }} onBlur={() => touch('password')}
                    autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                    aria-invalid={shownError('password') ? 'true' : 'false'} aria-describedby={describe('password', true)} />
                  <button type="button" className={`btn btn-sm btn-secondary ${f.iconBtn}`} aria-pressed={showPw} onClick={() => setShowPw((v) => !v)}>
                    {showPw ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}{t(showPw ? 'hide' : 'show')}
                  </button>
                  <button type="button" className={`btn btn-sm btn-secondary ${f.iconBtn}`} onClick={() => { setPassword(generatePassword()); setGenerated(true); setShowPw(true); }}>
                    <WandSparkles size={14} aria-hidden="true" />{t('generate')}
                  </button>
                </div>
                {fieldError('password')}
              </>)}
            </div>

            {showSsh && (
              <div className={f.field}>
                <label className={f.label} htmlFor={`${id}-sshKeys`}>{t('sshLabel')}</label>
                <span id={`${id}-sshKeys-hint`} className={f.hint}>{t('sshHint')}</span>
                <textarea id={`${id}-sshKeys`} name="sshKeys" rows={3}
                  className={`form-input ${f.mono} ${f.keys} ${shownError('sshKeys') ? f.invalid : ''}`}
                  value={sshKeys} onChange={(e) => setSshKeys(e.target.value)} onBlur={() => touch('sshKeys')}
                  placeholder="ssh-ed25519 AAAA… user@laptop" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                  aria-invalid={shownError('sshKeys') ? 'true' : 'false'} aria-describedby={describe('sshKeys', true)} />
                {fieldError('sshKeys')}
              </div>
            )}
          </fieldset>
        </div>

        <aside className={f.summary} aria-labelledby={`${id}-sum`} data-summary>
          <h3 id={`${id}-sum`} className={f.summaryTitle}>{t('summaryTitle')}</h3>
          <dl className={f.dl}>
            <dt>{t('sumOs')}</dt><dd>{picked?.name || '—'}</dd>
            <dt>{t('sumUser')}</dt><dd><code>{picked?.defaultUsername || 'root'}</code></dd>
            {access && <><dt>{t('sumHostname')}</dt><dd>{renamed ? `${currentHostname || '—'} → ${newName}` : (currentHostname || '—')}</dd></>}
            <dt>{t('sumPassword')}</dt><dd>{pwSummary}</dd>
            {showSsh && <><dt>{t('sumSshKeysLabel')}</dt><dd>{t('sumSshKeys', { count: keyList.error ? 0 : keyList.keys.length })}</dd></>}
            <dt>{t('sumIp')}</dt><dd>{t('ipUnchanged')}</dd>
          </dl>
          <div className={f.warn} role="note">
            <AlertTriangle size={16} aria-hidden="true" />
            <span>{t(deletesSnapshots ? 'eraseWarning' : 'eraseWarningNoSnap')}</span>
          </div>
          <label className={f.check}>
            <input type="checkbox" name="understand" required checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
            <span>{t('understand')}</span>
          </label>
          <div className={f.actions}>
            {!inline && <button type="button" onClick={close} className="btn btn-sm btn-secondary">{tc('cancel')}</button>}
            <button type="submit" className={`btn btn-sm ${f.danger}`} disabled={!understood || !picked || busy} aria-busy={busy || undefined}>
              {busy && <Loader2 size={14} className="spin" aria-hidden="true" />}{t('reinstallNow')}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );

  const body = (<>
    {phase === 'form' && (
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
      ) : form
    )}
    {phase === 'form' && !loading && winstall && footer}

    {phase === 'running' && (
      <div style={{ padding: 24, textAlign: 'center' }} role="status">
        <Loader2 size={40} className="spin" color="var(--accent-primary)" />
        <div style={{ marginTop: 16, fontWeight: 600, fontSize: 14 }}>{t('running')}</div>
        <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 8 }}>
          {t('stage', { stage: log?.status || t('starting') })}
        </div>
        <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>{t('runningNote')}</div>
      </div>
    )}

    {phase === 'done' && (
      <div style={{ padding: 24, textAlign: 'center' }} role="status">
        <CheckCircle2 size={48} color="#059669" />
        <div style={{ marginTop: 12, fontWeight: 700, fontSize: 16 }}>{t('doneTitle')}</div>
        <div style={{ fontSize: 13, color: 'var(--text-muted-strong)', marginTop: 8 }}>
          {t.rich('doneBody', { os: picked?.name || '', b: (c) => <strong>{c}</strong> })}
          {doneHostname && <> {t.rich('doneHostname', { hostname: doneHostname, b: (c) => <strong>{c}</strong> })}</>}
        </div>
        <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 8 }}>{t('doneNote')}</div>
        <button onClick={close} className="btn btn-sm" style={{ background: 'var(--accent-primary)', color: 'var(--text-inverse)', marginTop: 16 }}>
          {t('finish')}
        </button>
      </div>
    )}

    {phase === 'error' && (
      <div style={{ padding: 24, textAlign: 'center' }} role="alert">
        <XCircle size={48} color="#dc2626" />
        <div style={{ marginTop: 12, fontWeight: 700, fontSize: 16, color: 'var(--tw-red-800)' }}>{t('errorTitle')}</div>
        <div style={{ fontSize: 12, color: 'var(--tw-red-900)', marginTop: 8, padding: 10, background: 'var(--tw-red-50)', borderRadius: 6 }}>
          {log?.errorCode === 'SERVER_ERROR' ? t('serverError') : (log?.errorMsg || t('unknownError'))}
        </div>
        {log?.preSnapshotName && (
          <div style={{ fontSize: 12, color: 'var(--tw-slate-600)', marginTop: 10, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', gap: 6 }}>
            <Lightbulb size={13} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{t.rich('rollbackHint', { name: log.preSnapshotName, code: (c) => <code>{c}</code> })}</span>
          </div>
        )}
        <button onClick={close} className="btn btn-sm btn-secondary" style={{ marginTop: 16 }}>{tc('close')}</button>
      </div>
    )}
    <style>{`
      @keyframes spin { to { transform: rotate(360deg); } }
      .spin { animation: spin 1s linear infinite; }
    `}</style>
  </>);

  if (inline) return <div>{body}</div>;

  return (
    <dialog ref={dialogRef} className={f.dialog} aria-labelledby={`${id}-title`}
      closedBy={phase === 'running' || busy ? 'none' : 'closerequest'}
      onCancel={event => { event.preventDefault(); if (phase !== 'running' && !busy) close(); }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Disc size={22} color="var(--accent-primary)" />
            <h3 id={`${id}-title`} style={{ margin: 0, fontSize: 18 }}>{t('title')}</h3>
          </div>
          {phase !== 'running' && !busy && (
            <button onClick={close} aria-label={tc('close')} style={{ background: 'none', border: 'none', cursor: 'pointer', minWidth: 44, minHeight: 44, flexShrink: 0 }}>
              <X size={20} />
            </button>
          )}
        </div>
        {body}
    </dialog>
  );
}
