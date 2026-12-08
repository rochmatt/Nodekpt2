'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import dashboard from './vpsDashboard.module.css';
import s from './SellerVmControls.module.css';

const portValid = value => /^\d+$/.test(String(value)) && Number(value) >= 1 && Number(value) <= 65535;
const ruleId = value => encodeURIComponent(String(value));

function useResource(url) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const generation = useRef(0);
  const invalidate = useCallback(() => { generation.current++; }, []);
  const refresh = useCallback(async () => {
    const version = ++generation.current;
    setLoading(true); setError('');
    try {
      const result = await api.get(url);
      if (version === generation.current) setData(result);
      return result;
    } catch (err) {
      if (version === generation.current) setError(err.message);
      return null;
    } finally { if (version === generation.current) setLoading(false); }
  }, [url]);
  useEffect(() => {
    const timer = setTimeout(() => { setData(null); refresh(); }, 0);
    return () => { clearTimeout(timer); invalidate(); };
  }, [refresh, invalidate]);
  const replace = useCallback(value => {
    generation.current++;
    setData(value); setError(''); setLoading(false);
  }, []);
  return { data, error, loading, refresh, replace };
}

function ErrorNotice({ message, retry, t }) {
  if (!message) return null;
  return <div className={s.error} role="alert"><p>{message}</p>{retry && <button type="button" className={dashboard.button} onClick={retry}>{t('retry')}</button>}</div>;
}

function ResourceState({ resource, t }) {
  if (resource.error) return <ErrorNotice message={resource.error} retry={resource.refresh} t={t} />;
  if (resource.loading) return <p role="status" className={s.muted}>{t('loading')}</p>;
  if (!resource.data?.supported) return <p className={s.muted}>{resource.data?.reason || t('unsupported')}</p>;
  return null;
}

function ConfirmDialog({ message, busy, onConfirm, onCancel, t }) {
  const ref = useRef(null);
  const titleId = useId();
  const textId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog.showModal();
    return () => { dialog.close(); previous?.focus?.(); };
  }, []);
  return <dialog ref={ref} className={s.dialog} aria-labelledby={titleId} aria-describedby={textId} onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}>
    <h3 id={titleId}>{t('confirm')}</h3><p id={textId}>{message}</p>
    <div className={s.actions}>
      <button type="button" className={dashboard.button} onClick={onCancel} disabled={busy} autoFocus>{t('cancel')}</button>
      <button type="button" className={`${dashboard.button} ${dashboard.primary}`} onClick={onConfirm} disabled={busy}>{busy ? t('saving') : t('confirm')}</button>
    </div>
  </dialog>;
}

export function NetworkPanel({ base, onChanged }) {
  const t = useTranslations('sellerVmControls');
  const resource = useResource(`${base}/network`);
  const [publicPort, setPublicPort] = useState('');
  const [privatePort, setPrivatePort] = useState('');
  const [protocol, setProtocol] = useState('tcp');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [removing, setRemoving] = useState(null);
  const hint = useId();
  async function mutate(operation) {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await operation(); setRemoving(null); setPublicPort(''); setPrivatePort('');
      setNotice(t('saved')); await resource.refresh(); onChanged?.();
    } catch (err) { setRemoving(null); setError(err.message); }
    finally { setBusy(false); }
  }
  function add(event) {
    event.preventDefault();
    if (!portValid(publicPort) || !portValid(privatePort)) { setError(t('portInvalid')); return; }
    mutate(() => api.post(`${base}/network/ports`, { publicPort: Number(publicPort), privatePort: Number(privatePort), protocol }));
  }
  return <section className={dashboard.panel}>
    <h2>{t('networkTitle')}</h2><p className={s.muted}>{t('networkLead')}</p>
    <ResourceState resource={resource} t={t} />
    {!resource.loading && !resource.error && resource.data?.supported && <>
      <div className={s.ruleList}>
        {!resource.data.rules?.length && <p className={s.muted}>{t('noPorts')}</p>}
        {(resource.data.rules || []).map(rule => <div className={s.rule} key={rule.id}>
          <div><strong className={s.mono}>{String(rule.protocol).toUpperCase()} {rule.publicPort} → {rule.privatePort}</strong>
            <div className={s.muted}>{resource.data.publicHost || '—'} → {resource.data.privateIp || '—'}</div>
          </div>
          {rule.removable ? <button type="button" className={`${dashboard.button} ${dashboard.risky}`} disabled={busy} onClick={() => setRemoving(rule)} aria-label={`${t('remove')} ${String(rule.protocol).toUpperCase()} ${rule.publicPort}`}>{t('remove')}</button> : <span className={s.badge}>{t('managed')}</span>}
        </div>)}
      </div>
      <form onSubmit={add} className={s.form}>
        <fieldset disabled={busy}><legend>{t('addPort')}</legend><div className={s.fields}>
          <label>{t('publicPort')}<input type="number" min="1" max="65535" step="1" required value={publicPort} onChange={e => setPublicPort(e.target.value)} aria-describedby={hint} /></label>
          <label>{t('privatePort')}<input type="number" min="1" max="65535" step="1" required value={privatePort} onChange={e => setPrivatePort(e.target.value)} /></label>
          <label>{t('protocol')}<select value={protocol} onChange={e => setProtocol(e.target.value)}><option value="tcp">TCP</option><option value="udp">UDP</option></select></label>
        </div><p className={s.muted} id={hint}>{t('portHint')}</p>
        <button className={`${dashboard.button} ${dashboard.primary}`} type="submit">{busy ? t('saving') : t('addPort')}</button></fieldset>
      </form>
    </>}
    <ErrorNotice message={error} t={t} />{notice && <p className={s.muted} role="status">{notice}</p>}
    {removing && <ConfirmDialog t={t} busy={busy} message={t('removePort', { protocol: String(removing.protocol).toUpperCase(), publicPort: removing.publicPort, privatePort: removing.privatePort })} onCancel={() => setRemoving(null)} onConfirm={() => mutate(() => api.delete(`${base}/network/ports/${ruleId(removing.id)}`))} />}
  </section>;
}

export function FirewallPanel({ base }) {
  const t = useTranslations('sellerVmControls');
  const resource = useResource(`${base}/firewall`);
  const [action, setAction] = useState('ACCEPT');
  const [protocol, setProtocol] = useState('tcp');
  const [port, setPort] = useState('');
  const [source, setSource] = useState('');
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const hint = useId();
  const actionLabel = value => value === 'ACCEPT' ? t('accept') : value === 'DROP' ? t('drop') : value;
  const describe = rule => ({ action: actionLabel(rule.action), protocol: String(rule.protocol || '—').toUpperCase(), port: rule.port || t('anyPort'), source: rule.source || t('allSources') });
  async function confirm() {
    if (busy || !pending) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (pending.kind === 'toggle') await api.put(`${base}/firewall`, { enabled: pending.enabled, acknowledgePolicy: true });
      else if (pending.kind === 'remove') await api.delete(`${base}/firewall/rules/${ruleId(pending.rule.id)}`);
      else { await api.post(`${base}/firewall/rules`, pending.rule); setPort(''); setSource(''); }
      setPending(null); setNotice(t('saved')); await resource.refresh();
    } catch (err) { setPending(null); setError(err.message); }
    finally { setBusy(false); }
  }
  function add(event) {
    event.preventDefault(); setError('');
    if (protocol !== 'icmp' && !portValid(port)) { setError(t('portInvalid')); return; }
    const rule = { action, protocol, ...(protocol !== 'icmp' ? { port: Number(port) } : {}), source: source.trim() };
    setPending({ kind: 'add', rule, message: t('confirmRule', describe(rule)) });
  }
  return <section className={dashboard.panel}>
    <h2>{t('firewallTitle')}</h2><p className={s.muted}>{t('firewallLead')}</p>
    <ResourceState resource={resource} t={t} />
    {!resource.loading && !resource.error && resource.data?.supported && <>
      <div className={s.rule}>
        <strong>{resource.data.enabled ? t('enabled') : t('disabled')}</strong>
        <button type="button" className={dashboard.button} disabled={busy || (resource.data.enabled && resource.data.canDisable === false)} onClick={() => setPending({ kind: 'toggle', enabled: !resource.data.enabled, message: t('toggleFirewall', { state: resource.data.enabled ? t('disabled') : t('enabled') }) })}>{resource.data.enabled ? t('disableFirewall') : t('enableFirewall')}</button>
      </div>
      {resource.data.reason && <p className={s.muted}>{resource.data.reason}</p>}
      <div className={s.ruleList}>
        {!resource.data.rules?.length && <p className={s.muted}>{t('noRules')}</p>}
        {(resource.data.rules || []).map(rule => <div className={s.rule} key={rule.id}>
          <div><strong>{actionLabel(rule.action)} · <span className={s.mono}>{String(rule.protocol || '—').toUpperCase()} {rule.port || t('anyPort')}</span></strong>
            <div className={s.muted}>{rule.source || t('allSources')} · {rule.enabled ? t('enabled') : t('disabled')}{rule.direction ? ` · ${rule.direction}` : ''}</div>
          </div>
          {rule.removable ? <button type="button" className={`${dashboard.button} ${dashboard.risky}`} disabled={busy} onClick={() => setPending({ kind: 'remove', rule, message: t('removeRule', describe(rule)) })} aria-label={`${t('remove')} ${actionLabel(rule.action)} ${rule.protocol || ''} ${rule.port || ''}`}>{t('remove')}</button> : <span className={s.badge}>{t('managed')}</span>}
        </div>)}
      </div>
      <form onSubmit={add} className={s.form}><fieldset disabled={busy}><legend>{t('addRule')}</legend>
        <div className={s.fields}>
          <label>{t('action')}<select value={action} onChange={e => setAction(e.target.value)}><option value="ACCEPT">{t('accept')}</option><option value="DROP">{t('drop')}</option></select></label>
          <label>{t('protocol')}<select value={protocol} onChange={e => setProtocol(e.target.value)}><option value="tcp">TCP</option><option value="udp">UDP</option><option value="icmp">ICMP</option></select></label>
          <label>{t('port')}<input type="number" min="1" max="65535" step="1" required={protocol !== 'icmp'} disabled={protocol === 'icmp'} value={protocol === 'icmp' ? '' : port} onChange={e => setPort(e.target.value)} /></label>
          <label>{t('source')}<input type="text" maxLength={64} value={source} onChange={e => setSource(e.target.value)} placeholder="192.0.2.0/24" aria-describedby={hint} /></label>
        </div><p className={s.muted} id={hint}>{t('sourceHint')}</p>
        <button type="submit" className={`${dashboard.button} ${dashboard.primary}`}>{busy ? t('saving') : t('addRule')}</button>
      </fieldset></form>
    </>}
    <ErrorNotice message={error} t={t} />{notice && <p role="status" className={s.muted}>{notice}</p>}
    {pending && <ConfirmDialog t={t} busy={busy} message={pending.message} onCancel={() => setPending(null)} onConfirm={confirm} />}
  </section>;
}

function ReinstallAccess({ selected, t }) {
  if (!selected) return null;
  const host = selected.access?.host;
  const endpoint = host && selected.access?.port
    ? `${host.includes(':') && !host.startsWith('[') ? `[${host}]` : host}:${selected.access.port}`
    : null;
  return <div className={s.progress} aria-live="polite">
    <strong>{t('accessAfterReinstall')}</strong>
    <p className={s.muted}>{t('loginUsername')}: <strong className={s.mono}>{selected.loginUsername || t('checkOverview')}</strong></p>
    <p className={s.muted}>{t('loginProtocol')}: <strong>{selected.loginProtocol || t('checkOverview')}</strong></p>
    <p className={s.muted}>{t('publicEndpoint')}: <strong className={s.mono}>{endpoint || t('accessUnavailable')}</strong></p>
    {selected.familyChange && <p className={s.muted}>{t('familyChangeHint')}</p>}
    <p className={s.muted}>{t('credentialsHint')}</p>
  </div>;
}

export function InventoryReinstallPanel({ base, hostname, currentOs, onCompleted }) {
  const t = useTranslations('sellerVmControls');
  const options = useResource(`${base}/reinstall/options`);
  const status = useResource(`${base}/reinstall/status`);
  const [osSlug, setOsSlug] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const posting = useRef(false);
  const observedRunning = useRef(false);
  const warningId = useId();
  const log = status.data?.log;
  const running = log?.status === 'RUNNING';
  const knownStatus = ['IDLE', 'RUNNING', 'COMPLETED', 'FAILED'].includes(log?.status);
  const selected = options.data?.options?.find(option => option.slug === osSlug);
  const locked = busy || running || status.loading || Boolean(status.error) || !knownStatus;
  const { refresh: refreshStatus } = status;
  const { refresh: refreshOptions } = options;

  useEffect(() => {
    if (!running || status.loading) return;
    const timer = setTimeout(refreshStatus, 3000);
    return () => clearTimeout(timer);
  }, [running, status.loading, refreshStatus]);

  useEffect(() => {
    if (running) observedRunning.current = true;
    else if (['COMPLETED', 'FAILED'].includes(log?.status) && observedRunning.current) {
      observedRunning.current = false;
      refreshOptions();
      if (log.status === 'COMPLETED') onCompleted?.();
    }
  }, [running, log?.status, refreshOptions, onCompleted]);

  function review(event) {
    event.preventDefault();
    if (locked || !hostname || !selected) return;
    setConfirmation(''); setAcknowledged(false); setError(''); setReviewing(true);
  }

  async function start(event) {
    event.preventDefault();
    if (posting.current || locked || !selected || !hostname || confirmation !== hostname || !acknowledged) return;
    posting.current = true;
    setBusy(true); setError('');
    try {
      const result = await api.post(`${base}/reinstall`, { osSlug: selected.slug, confirmHostname: confirmation, confirm: true });
      if (!result.logId) throw new Error(t('statusUnknown'));
      status.replace({ log: { id: result.logId, status: 'RUNNING' } });
      setReviewing(false); setConfirmation(''); setAcknowledged(false);
    } catch (err) {
      setError(err.message);
      // A lost response can still mean the server accepted the job.
      // Recover its status before allowing another destructive request.
      await refreshStatus();
    } finally { posting.current = false; setBusy(false); }
  }

  return <section className={dashboard.panel}>
    <h2>{t('reinstallTitle')}</h2>
    <p className={s.warning}>{t('reinstallLead')}</p>
    <p className={s.muted}>{t('currentOs')}: <strong>{currentOs || '—'}</strong></p>
    {!hostname && <ErrorNotice message={t('hostnameMissing')} t={t} />}
    {status.loading && !log && <p role="status" className={s.muted}>{t('loading')}</p>}
    {status.error && <ErrorNotice message={`${t('statusError')} ${status.error}`} retry={refreshStatus} t={t} />}
    {!status.loading && !status.error && !knownStatus && <ErrorNotice message={t('statusUnknown')} retry={refreshStatus} t={t} />}
    {log && log.status !== 'IDLE' && knownStatus && <div className={s.progress} role="status" aria-live="polite">
      <strong>{running ? t('running') : log.status === 'COMPLETED' ? t('completed') : t('failed')}</strong>
      {log.id && <p className={s.muted}>{t('job')}: <span className={s.mono}>{log.id}</span></p>}
      {log.stage && <p className={s.muted}>{t('stage')}: {log.stage}</p>}
      {log.error && <p className={s.errorText}>{log.error}</p>}
      <button type="button" className={dashboard.button} onClick={refreshStatus} disabled={status.loading || busy}>{t('checkStatus')}</button>
    </div>}
    {!running && <>
      {options.loading && <p role="status" className={s.muted}>{t('loading')}</p>}
      <ErrorNotice message={options.error} retry={refreshOptions} t={t} />
      {!options.loading && !options.error && <>
        {options.data?.reason && <p className={s.muted}>{options.data.reason}</p>}
        {!options.data?.options?.length ? <p className={s.muted}>{t('noOs')}</p> : <>
          {!reviewing ? <form onSubmit={review} className={s.form}>
            <fieldset disabled={locked || !hostname}><legend>{t('chooseOs')}</legend>
              <div className={s.fields}><label>{t('os')}<select required value={osSlug} onChange={event => setOsSlug(event.target.value)}>
                <option value="">{t('chooseOs')}</option>
                {options.data.options.map(option => <option key={option.slug} value={option.slug}>{option.name}{option.isCurrent ? ` (${t('current')})` : ''}</option>)}
              </select></label></div>
              {selected?.family && <p className={s.muted}>{t('family')}: {selected.family}</p>}
              <ReinstallAccess selected={selected} t={t} />
              <button type="submit" className={`${dashboard.button} ${dashboard.risky}`} disabled={!selected}>{t('reviewReinstall')}</button>
            </fieldset>
          </form> : <form onSubmit={start} className={s.form}>
            <fieldset disabled={locked}><legend>{t('confirmReinstall')}</legend>
              <p id={warningId} className={s.warning}>{t('reinstallWarning', { hostname: hostname || '—', os: selected?.name || osSlug })}</p>
              <ReinstallAccess selected={selected} t={t} />
              <div className={s.fields}><label>{t('typeHostname', { hostname: hostname || '—' })}<input type="text" required autoComplete="off" spellCheck={false} value={confirmation} onChange={event => setConfirmation(event.target.value)} aria-describedby={warningId} /></label></div>
              <label className={s.checkbox}><input type="checkbox" required checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} /><span>{t('acknowledge')}</span></label>
              <div className={s.actions}>
                <button type="button" className={dashboard.button} onClick={() => setReviewing(false)}>{t('reviewAgain')}</button>
                <button type="submit" className={`${dashboard.button} ${dashboard.destructive}`} disabled={!hostname || confirmation !== hostname || !acknowledged || !selected}>{busy ? t('saving') : t('startReinstall')}</button>
              </div>
            </fieldset>
          </form>}
        </>}
      </>}
    </>}
    <ErrorNotice message={error} t={t} />
  </section>;
}
