'use client';

/**
 * Winstaller — public, universal "Linux VPS → Windows" tool.
 *
 * Point it at ANY KVM VPS you have root SSH on; it dd's a virtio Windows golden
 * image onto the disk and reboots into Windows (RDP). Independent of NodeKPT's
 * internal VPS flow — pure SSH, any provider. Backend: /api/winstaller/*.
 *
 * Flow: pick version → enter SSH creds → (optional) preflight go/no-go → confirm
 * destructive → deploy → live log polling → RDP + Administrator password.
 */
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import {
  MonitorDown, Server, Globe, Terminal, ShieldAlert, AlertTriangle,
  CheckCircle2, Copy, KeyRound, Cpu, HardDrive, Lock, ChevronRight, Clock,
} from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../components/Toast';
import { useAuth } from '../components/AuthProvider';

const TEAL = 'var(--accent-primary)';
const LAST_JOB_KEY = 'winstaller:lastJob';

export default function WinstallerPage() {
  const { addToast } = useToast();
  const { user } = useAuth();
  const t = useTranslations('winstaller');
  const locale = useLocale();

  const [history, setHistory] = useState([]);

  const [options, setOptions] = useState({ enabled: true, versions: [] });
  const [loadingOpts, setLoadingOpts] = useState(true);

  const [form, setForm] = useState({
    version: '',
    mode: 'live',          // 'live' | 'rescue'
    host: '',
    port: 22,
    username: 'root',
    authMode: 'password', // 'password' | 'key'
    password: '',
    privateKey: '',
    hostname: '',
    adminPassword: '',
    ip: '',
    gateway: '',
    dns1: '',
    dns2: '',
  });
  const [consent, setConsent] = useState(false);

  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState(null);
  const [deploying, setDeploying] = useState(false);
  const [job, setJob] = useState(null); // { id, status, logs[], rdp, error, adminPassword }

  const pollRef = useRef(null);
  const logEndRef = useRef(null);

  function update(patch) { setForm((f) => ({ ...f, ...patch })); }

  // Load available Windows versions + master-switch state.
  useEffect(() => {
    let alive = true;
    api.get('/api/winstaller/options')
      .then((d) => {
        if (!alive) return;
        setOptions(d);
        if (d.versions?.length) update({ version: d.versions[0].version });
      })
      .catch(() => { /* surfaced via the "no versions" UI */ })
      .finally(() => { if (alive) setLoadingOpts(false); });
    return () => { alive = false; };
  }, []);

  // Prefill the SSH host from ?host=<ip> (the "Install Windows" button on the
  // buyer's bare-metal server card links here with the server IP). Read from
  // window.location to avoid a useSearchParams Suspense boundary.
  useEffect(() => {
    try {
      const host = new URLSearchParams(window.location.search).get('host');
      if (host) update({ host });
    } catch { /* ignore */ }
  }, []);

  // Cleanup polling on unmount.
  useEffect(() => () => clearInterval(pollRef.current), []);

  // Resume the last job after a page reload (the browser would otherwise lose it).
  useEffect(() => {
    let lastId = null;
    try { lastId = localStorage.getItem(LAST_JOB_KEY); } catch { /* private mode */ }
    if (!lastId) return;
    api.get(`/api/winstaller/job/${lastId}`)
      .then((j) => {
        if (!j || !j.id) return;
        setJob({ id: j.id, status: j.status, rdp: j.rdp, error: j.error, adminPassword: j.adminPassword, host: j.host, logs: j.logs || [] });
        if (j.status === 'running') startPolling(j.id);
      })
      .catch(() => { try { localStorage.removeItem(LAST_JOB_KEY); } catch { /* noop */ } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load the logged-in user's conversion history.
  useEffect(() => {
    if (!user) { setHistory([]); return; }
    api.get('/api/winstaller/jobs').then((d) => setHistory(d.jobs || [])).catch(() => { /* noop */ });
  }, [user]);

  // Auto-scroll the console to the newest line.
  useEffect(() => { logEndRef.current?.scrollIntoView({ block: 'end' }); }, [job?.logs]);

  function credBody() {
    const base = { host: form.host.trim(), port: Number(form.port) || 22, username: form.username.trim() || 'root' };
    return form.authMode === 'key' ? { ...base, privateKey: form.privateKey } : { ...base, password: form.password };
  }

  function validCreds() {
    if (!form.host.trim()) { addToast('Host / IP wajib diisi', 'error'); return false; }
    if (form.authMode === 'password' && !form.password) { addToast('Password SSH wajib diisi', 'error'); return false; }
    if (form.authMode === 'key' && !form.privateKey.trim()) { addToast('Private key SSH wajib diisi', 'error'); return false; }
    return true;
  }

  async function handlePreflight() {
    if (!validCreds()) return;
    setChecking(true); setReport(null);
    try {
      const { report } = await api.post('/api/winstaller/preflight', credBody());
      setReport(report);
      if (report.ok) addToast('Target siap dikonversi', 'success');
      else addToast(report.blocker || report.error || t('pfNotEligible'), 'error');
    } catch (e) {
      addToast(e.message || t('pfFailed'), 'error');
    } finally { setChecking(false); }
  }

  function refreshHistory() {
    if (!user) return;
    api.get('/api/winstaller/jobs').then((d) => setHistory(d.jobs || [])).catch(() => {});
  }

  function startPolling(jobId) {
    clearInterval(pollRef.current);
    let since = 0;
    const tick = async () => {
      try {
        const j = await api.get(`/api/winstaller/job/${jobId}?since=${since}`);
        since = j.nextIndex ?? since;
        setJob((prev) => ({
          ...(prev || {}),
          id: j.id, status: j.status, rdp: j.rdp, error: j.error,
          host: j.host || (prev && prev.host),
          adminPassword: j.adminPassword || (prev && prev.adminPassword),
          logs: [...((prev && prev.logs) || []), ...(j.logs || [])],
        }));
        if (j.status === 'done' || j.status === 'error') { clearInterval(pollRef.current); refreshHistory(); }
      } catch { /* transient — keep polling */ }
    };
    tick();
    pollRef.current = setInterval(tick, 4000);
  }

  async function handleDeploy() {
    if (!validCreds()) return;
    if (!consent) { addToast(t('pfConsentFirst'), 'error'); return; }
    setDeploying(true);
    try {
      const body = {
        ...credBody(),
        version: form.version,
        mode: form.mode,
        hostname: form.hostname.trim() || undefined,
        adminPassword: form.adminPassword.trim() || undefined,
        network: form.ip.trim()
          ? { ip: form.ip.trim(), gateway: form.gateway.trim() || undefined, dns1: form.dns1.trim() || undefined, dns2: form.dns2.trim() || undefined }
          : undefined,
      };
      const r = await api.post('/api/winstaller/deploy', body);
      setJob({ id: r.jobId, status: 'running', logs: [], rdp: null, error: null, adminPassword: r.adminPassword, host: form.host.trim() });
      try { localStorage.setItem(LAST_JOB_KEY, r.jobId); } catch { /* private mode */ }
      startPolling(r.jobId);
      refreshHistory();
      addToast(t('convStarted'), 'success');
    } catch (e) {
      addToast(e.message || t('convFailed'), 'error');
    } finally { setDeploying(false); }
  }

  function copy(text, label) {
    try { navigator.clipboard.writeText(text); addToast(t('copiedLabel', { label }), 'success'); } catch { /* noop */ }
  }

  // Open a past conversion from history into the result view (recovers its
  // Administrator password); resume polling if it's still running.
  function viewHistoryJob(h) {
    clearInterval(pollRef.current);
    setJob({ id: h.id, status: h.status, host: h.host, rdp: h.rdp, error: h.error, adminPassword: h.adminPassword, mode: h.mode, logs: [] });
    try { localStorage.setItem(LAST_JOB_KEY, h.id); } catch { /* noop */ }
    if (h.status === 'running') startPolling(h.id);
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* noop */ }
  }

  const running = job && job.status === 'running';
  const noVersions = !loadingOpts && (!options.versions || options.versions.length === 0);

  return (
    <main className="flush-x-sm" style={{ maxWidth: 960, margin: '0 auto', padding: '24px 20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
        <MonitorDown size={28} color="#0d9488" />
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: 'var(--text-primary)' }}>{t('title')}</h1>
      </div>
      <p style={{ color: 'var(--text-tertiary)', fontSize: 14, margin: '0 0 24px', lineHeight: 1.6 }}>
        {t.rich('subtitle', { b: (chunks) => <b>{chunks}</b> })}
      </p>

      {/* Master switch OFF / no image configured */}
      {noVersions && (
        <Banner tone="warn" icon={<AlertTriangle size={16} />}>
          {options.enabled === false
            ? t.rich('notEnabled', { hint: () => t.rich('adminHint', { b: (chunks) => <b>{chunks}</b> }) })
            : t.rich('noImage',    { hint: () => t.rich('adminHint', { b: (chunks) => <b>{chunks}</b> }) })}
        </Banner>
      )}

      {/* Destructive warning */}
      <Banner tone="danger" icon={<ShieldAlert size={16} />}>
        {t.rich('destructive', { b: (chunks) => <b>{chunks}</b> })}
      </Banner>

      <fieldset disabled={noVersions || running} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        {/* ===== Windows version ===== */}
        <section style={card}>
          <CardHead icon={<MonitorDown size={18} color="#475569" />} title={t('versionSection')} />
          {loadingOpts ? (
            <div style={{ color: '#94a3b8', fontSize: 13 }}>{t('versionsLoading')}</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
              {(options.versions || []).map((v) => {
                const active = form.version === v.version;
                return (
                  <button type="button" key={v.version} onClick={() => update({ version: v.version })}
                    style={{
                      textAlign: 'left', cursor: 'pointer',
                      border: `2px solid ${active ? TEAL : 'var(--border-color)'}`,
                      background: active ? 'var(--tint-accent-bg)' : 'var(--bg-card)',
                      borderRadius: 10, padding: '14px 16px',
                    }}>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{v.label}</div>
                    <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 6 }}>
                      {v.eol ? <span style={{ color: 'var(--tw-amber-700)' }}>{t('eolWarning')}</span> : t('virtioImage')}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* ===== Installation method ===== */}
        <section style={card}>
          <CardHead icon={<HardDrive size={18} color="#475569" />} title={t('methodSection')} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            {[
              { id: 'live',   label: t('methodLive'),   badge: t('methodLiveBadge'),   desc: t('methodLiveDesc'),   rec: false },
              { id: 'rescue', label: t('methodRescue'), badge: t('methodRescueBadge'), desc: t('methodRescueDesc'), rec: true },
            ].map((m) => {
              const active = form.mode === m.id;
              return (
                <button type="button" key={m.id} onClick={() => update({ mode: m.id })}
                  style={{
                    textAlign: 'left', cursor: 'pointer',
                    border: `2px solid ${active ? TEAL : 'var(--border-color)'}`,
                    background: active ? 'var(--tint-accent-bg)' : 'var(--bg-card)',
                    borderRadius: 10, padding: '14px 16px',
                  }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{m.label}</span>
                    {m.rec && <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--tint-accent-fg)', background: 'var(--tint-accent-bd)', padding: '2px 7px', borderRadius: 999 }}>{t('recommended')}</span>}
                  </div>
                  <div style={{ fontSize: 11, color: TEAL, fontWeight: 600, marginBottom: 6 }}>{m.badge}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.5 }}>{m.desc}</div>
                </button>
              );
            })}
          </div>
          {form.mode === 'live'
            ? <Banner tone="warn" icon={<AlertTriangle size={15} />} compact>{t.rich('methodLiveWarn', { b: (chunks) => <b>{chunks}</b> })}</Banner>
            : <Banner tone="info" icon={<ShieldAlert size={15} />} compact>{t.rich('methodRescueSteps', { b: (chunks) => <b>{chunks}</b> })}</Banner>}
        </section>

        {/* ===== Target SSH ===== */}
        <section style={card}>
          <CardHead icon={<Globe size={18} color="#475569" />} title={t('targetSshSection')} />
          <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--text-tertiary)' }}>
            {t.rich('targetSshHelp', { b: (chunks) => <b>{chunks}</b> })}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
            <Field label={t('hostLabel')} required>
              <input className="form-input" placeholder="203.0.113.10"
                value={form.host} onChange={(e) => update({ host: e.target.value })} />
            </Field>
            <Field label={t('portLabel')}>
              <input className="form-input" type="number" min={1} max={65535}
                value={form.port} onChange={(e) => update({ port: e.target.value })} />
            </Field>
            <Field label={t('userLabel')}>
              <input className="form-input" placeholder="root"
                value={form.username} onChange={(e) => update({ username: e.target.value })} />
            </Field>
          </div>

          {/* Auth method toggle */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '14px 0 12px' }}>
            {[['password', t('authPassword')], ['key', t('authKey')]].map(([id, label]) => (
              <button type="button" key={id} onClick={() => update({ authMode: id })}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap',
                  padding: '7px 14px', borderRadius: 7, cursor: 'pointer',
                  border: `1px solid ${form.authMode === id ? TEAL : 'var(--border-color)'}`,
                  background: form.authMode === id ? 'var(--tint-accent-bg)' : 'var(--bg-card)',
                  color: form.authMode === id ? 'var(--tint-accent-fg)' : 'var(--text-muted-strong)',
                }}>
                {id === 'password' ? <Lock size={14} /> : <KeyRound size={14} />}{label}
              </button>
            ))}
          </div>

          {form.authMode === 'password' ? (
            <Field label={t('passwordLabel')} required>
              <input className="form-input" type="password" placeholder="••••••••" autoComplete="off"
                value={form.password} onChange={(e) => update({ password: e.target.value })} />
            </Field>
          ) : (
            <Field label={t('keyLabel')} required>
              <textarea className="form-input" rows={5} placeholder="-----BEGIN OPENSSH PRIVATE KEY-----" autoComplete="off"
                style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}
                value={form.privateKey} onChange={(e) => update({ privateKey: e.target.value })} />
            </Field>
          )}
        </section>

        {/* ===== Options ===== */}
        <section style={card}>
          <CardHead icon={<Server size={18} color="#475569" />} title={t('optionsSection')} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <Field label={t('hostnameLabel')} hint={t('hostnameHint')}>
              <input className="form-input" placeholder="winserver"
                value={form.hostname} onChange={(e) => update({ hostname: e.target.value })} />
            </Field>
            <Field label={t('adminPwLabel')} hint={t('adminPwHint')}>
              <input className="form-input" type="text" placeholder="(auto-generate)" autoComplete="off"
                value={form.adminPassword} onChange={(e) => update({ adminPassword: e.target.value })} />
            </Field>
          </div>
        </section>

        {/* ===== Network (optional static IP) ===== */}
        <section style={card}>
          <CardHead icon={<Globe size={18} color="#475569" />} title={t('networkSection')} />
          <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--text-tertiary)' }}>{t('networkHelp')}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
            <Field label={t('ipLabel')} hint={t('ipHint')}>
              <input className="form-input" placeholder="94.130.10.48"
                value={form.ip} onChange={(e) => update({ ip: e.target.value })} />
            </Field>
            <Field label={t('gatewayLabel')} hint={t('gatewayHint')}>
              <input className="form-input" placeholder="94.130.10.1"
                value={form.gateway} onChange={(e) => update({ gateway: e.target.value })} />
            </Field>
            <Field label={t('dns1Label')}>
              <input className="form-input" placeholder="8.8.8.8"
                value={form.dns1} onChange={(e) => update({ dns1: e.target.value })} />
            </Field>
            <Field label={t('dns2Label')}>
              <input className="form-input" placeholder="1.1.1.1"
                value={form.dns2} onChange={(e) => update({ dns2: e.target.value })} />
            </Field>
          </div>
          {form.ip.trim() && form.mode === 'live' && (
            <Banner tone="warn" icon={<AlertTriangle size={15} />} compact>{t.rich('networkNote', { b: (chunks) => <b>{chunks}</b> })}</Banner>
          )}
        </section>

        {/* Consent */}
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10, marginBottom: 16, cursor: 'pointer', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: 2, width: 16, height: 16, accentColor: TEAL }} />
          <span>{t.rich('consent', { b: (chunks) => <b>{chunks}</b> })}</span>
        </label>

        {/* Actions */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <button type="button" onClick={handlePreflight} disabled={checking}
            className="btn btn-secondary btn-md" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Cpu size={16} /> {checking ? t('btnChecking') : t('btnCheck')}
          </button>
          <button type="button" onClick={handleDeploy} disabled={deploying || !consent}
            className="btn btn-primary btn-md" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <MonitorDown size={16} /> {deploying ? t('btnStarting') : t('btnStart')} <ChevronRight size={16} />
          </button>
        </div>
      </fieldset>

      {/* ===== Preflight report ===== */}
      {report && <PreflightCard report={report} />}

      {/* ===== Job result + console ===== */}
      {job && (
        <section style={{ ...card, marginTop: 20 }}>
          <CardHead
            icon={<Terminal size={18} color="#475569" />}
            title={running ? t('jobRunning') : job.status === 'done' ? t('jobDone') : t('jobError')}
          />

          {/* Credentials box — Administrator password is shown only here, once. */}
          <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 10, padding: 14, marginBottom: 14 }}>
            <KvRow label={t('credHost')} value={job.host || form.host} onCopy={() => copy(job.host || form.host, t('credHost'))} />
            <KvRow label={t('credMode')} value={(job.mode || form.mode) === 'rescue' ? t('methodRescue') : t('methodLive')} />
            <KvRow label={t('credAdminPw')} value={job.adminPassword} mono onCopy={() => copy(job.adminPassword, t('credAdminPw'))} />
            {job.rdp && <KvRow label={t('credRdp')} value={job.rdp} mono onCopy={() => copy(job.rdp, t('credRdp'))} />}
            <div style={{ fontSize: 11, color: 'var(--tw-amber-700)', marginTop: 8, display: 'flex', gap: 6, alignItems: 'flex-start' }}>
              <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 1 }} />
              {t('savePwWarn')}
            </div>
          </div>

          {job.status === 'done' && (
            <Banner tone="ok" icon={<CheckCircle2 size={16} />}>
              {t.rich('jobReady', { addr: job.rdp || `${job.host || form.host}:3389`, b: (chunks) => <b>{chunks}</b> })}
            </Banner>
          )}
          {job.status === 'error' && (
            <Banner tone="danger" icon={<ShieldAlert size={16} />}>{job.error || t('jobErrorFallback')}</Banner>
          )}

          {/* Live console */}
          <div style={{
            background: '#0f172a', borderRadius: 10, padding: 14, maxHeight: 320, overflowY: 'auto',
            fontFamily: 'var(--font-mono)', fontSize: 12, lineHeight: 1.6,
          }}>
            {(job.logs || []).length === 0
              ? <div style={{ color: 'var(--text-tertiary)' }}>{t('waitOutput')}</div>
              : job.logs.map((l, i) => (
                <div key={i} style={{ color: logColor(l.kind), whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{l.line}</div>
              ))}
            <div ref={logEndRef} />
          </div>
        </section>
      )}

      {/* ===== History (logged-in users) — recover past conversions + passwords ===== */}
      {user && history.length > 0 && (
        <section style={{ ...card, marginTop: 20 }}>
          <CardHead icon={<Clock size={18} color="#475569" />} title={t('historySection')} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {history.map((h) => {
              const badge = h.status === 'done' ? { label: t('histDone'), c: 'var(--tw-green-700)', bg: 'var(--tw-green-50)' }
                : h.status === 'error' ? { label: t('histFailed'), c: 'var(--tw-red-700)', bg: 'var(--tw-red-50)' }
                : { label: t('histRunning'), c: 'var(--tint-accent-fg)', bg: 'var(--tint-accent-bg)' };
              return (
                <button type="button" key={h.id} onClick={() => viewHistoryJob(h)}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                    padding: '10px 12px', border: `1px solid ${job && job.id === h.id ? TEAL : 'var(--border-color)'}`,
                    borderRadius: 8, background: 'var(--bg-card)', cursor: 'pointer', textAlign: 'left',
                  }}>
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: 'block', fontWeight: 600, color: 'var(--text-primary)', fontSize: 13 }}>{h.host || '—'}</span>
                    <span style={{ display: 'block', fontSize: 11, color: '#94a3b8' }}>
                      {(h.versionLabel || h.version || '')}{(h.versionLabel || h.version) ? ' · ' : ''}{new Date(h.createdAt).toLocaleString(locale === 'en' ? 'en-GB' : 'id-ID')}
                    </span>
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: badge.c, background: badge.bg, padding: '3px 9px', borderRadius: 999, flexShrink: 0 }}>{badge.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Footnote: link to the internal flow for NodeKPT-hosted VPS */}
      <p style={{ fontSize: 12, color: '#94a3b8', margin: '20px 0 0', textAlign: 'center' }}>
        {t.rich('internalVpsFootnote', {
          link: (chunks) => <Link href="/buyer/vps" style={{ color: TEAL, fontWeight: 600 }}>{chunks}</Link>,
        })}
      </p>
    </main>
  );
}

function PreflightCard({ report }) {
  const t = useTranslations('winstaller');
  const ok = report.ok;
  return (
    <section style={{ ...card, marginTop: 4, borderColor: ok ? 'var(--tint-accent-line)' : 'var(--tw-red-200)' }}>
      <CardHead
        icon={ok ? <CheckCircle2 size={18} color="#0d9488" /> : <ShieldAlert size={18} color="#dc2626" />}
        title={ok ? t('pfReady') : t('pfNotReady')}
      />
      {!report.reachable && (
        <div style={{ fontSize: 13, color: 'var(--tw-red-600)', overflowWrap: 'anywhere' }}>{t('pfUnreachable', { error: report.error || t('pfSshFailed') })}</div>
      )}
      {report.reachable && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 10, marginBottom: report.warnings?.length || report.blocker ? 12 : 0 }}>
            <Stat icon={<HardDrive size={14} />} label="Disk" value={report.disk ? `${report.disk} · ${report.diskGb}GB` : '—'} />
            <Stat icon={<Cpu size={14} />} label="RAM" value={report.ramMb ? `${report.ramMb} MB` : '—'} />
            <Stat icon={<Server size={14} />} label={t('pfVirt')} value={report.virt || '—'} />
            <Stat icon={<Terminal size={14} />} label="Boot" value={(report.boot || '—').toUpperCase()} />
            <Stat icon={<MonitorDown size={14} />} label={t('pfOs')} value={report.os || '—'} />
            <Stat icon={<KeyRound size={14} />} label={t('pfRoot')} value={report.isRoot ? t('yes') : t('no')} />
          </div>
          {report.blocker && <Banner tone="danger" icon={<ShieldAlert size={15} />} compact>{report.blocker}</Banner>}
          {(report.warnings || []).map((w, i) => (
            <Banner key={i} tone="warn" icon={<AlertTriangle size={15} />} compact>{w}</Banner>
          ))}
        </>
      )}
    </section>
  );
}

function Stat({ icon, label, value }) {
  return (
    <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '10px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: 4 }}>{icon}{label}</div>
      <div style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600, wordBreak: 'break-word' }}>{value}</div>
    </div>
  );
}

function KvRow({ label, value, mono, onCopy }) {
  const t = useTranslations('winstaller');
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '4px 0' }}>
      <span style={{ fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 600 }}>{label}</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <code style={{ fontFamily: mono ? 'var(--font-mono)' : 'inherit', fontSize: 13, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value || '—'}</code>
        {value && onCopy && (
          <button type="button" onClick={onCopy} title={t('copy')} aria-label={t('copy')} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8', display: 'inline-flex' }}>
            <Copy size={14} />
          </button>
        )}
      </span>
    </div>
  );
}

function Field({ label, hint, required, children }) {
  return (
    <div className="form-group">
      <label className="form-label">{label}{required && <span style={{ color: 'var(--tw-red-600)', marginLeft: 3 }}>*</span>}</label>
      {children}
      {hint && <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

function CardHead({ icon, title }) {
  return <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>{icon}<strong style={{ fontSize: 15 }}>{title}</strong></div>;
}

const TONES = {
  info:   { bg: 'var(--tint-accent-bg)', border: 'var(--tint-accent-line)', color: 'var(--tint-accent-fg)' },
  ok:     { bg: 'var(--tw-green-50)', border: 'var(--tw-green-200)', color: 'var(--tw-green-700)' },
  warn:   { bg: 'var(--tw-amber-50)', border: 'var(--tw-amber-200)', color: 'var(--tw-amber-800)' },
  danger: { bg: 'var(--tw-red-50)', border: 'var(--tw-red-200)', color: 'var(--tw-red-700)' },
};
function Banner({ tone = 'info', icon, children, compact }) {
  const t = TONES[tone] || TONES.info;
  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: 10,
      padding: compact ? '9px 12px' : '12px 16px',
      background: t.bg, border: `1px solid ${t.border}`, borderRadius: 10,
      marginBottom: compact ? 8 : 16, marginTop: compact ? 8 : 0,
      fontSize: 13, color: t.color, lineHeight: 1.55,
    }}>
      <span style={{ flexShrink: 0, marginTop: 1 }}>{icon}</span>
      <div>{children}</div>
    </div>
  );
}

function logColor(kind) {
  if (kind === 'error') return 'var(--tw-red-300)';
  if (kind === 'ok') return 'var(--tw-green-300)';
  if (kind === 'sys') return '#7dd3fc';
  return '#cbd5e1';
}

const card = { background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, padding: 20, marginBottom: 16 };
