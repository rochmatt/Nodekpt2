'use client';

/**
 * Buyer-facing NAT port mappings panel.
 *
 * Shows:
 *   - Public IP + connection examples (SSH command + URLs)
 *   - Table of mappings with status, retry button for PENDING/FAILED
 *   - "Add port" form gated by maxAdditional setting
 *
 * No router bound → shows hint to contact seller (cleanest UX since the
 * decision isn't the buyer's).
 */

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Copy, Check, RefreshCcw, AlertTriangle, ExternalLink, Monitor, Globe, Lock, Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import { useToast } from './Toast';

const STATUS_STYLES = {
  ACTIVE:   { bg: 'var(--tw-emerald-100)', fg: 'var(--tw-emerald-800)', labelKey: 'stActive' },
  PENDING:  { bg: 'var(--tw-amber-100)', fg: 'var(--tw-amber-800)', labelKey: 'stPending' },
  REMOVING: { bg: 'var(--bg-tertiary)', fg: 'var(--tw-slate-600)', labelKey: 'stRemoving' },
  FAILED:   { bg: 'var(--tw-red-100)', fg: 'var(--tw-red-800)', labelKey: 'stFailed' },
};

function StatusPill({ status }) {
  const t = useTranslations('portMappings');
  const known = STATUS_STYLES[status];
  const s = known ? { ...known, label: t(known.labelKey) } : { bg: 'var(--bg-tertiary)', fg: 'var(--tw-slate-600)', label: status };
  return (
    <span style={{
      padding: '2px 8px', fontSize: 11, fontWeight: 600, borderRadius: 999,
      background: s.bg, color: s.fg, display: 'inline-block', whiteSpace: 'nowrap',
    }}>{s.label}</span>
  );
}

function CopyableCommand({ command, hint }) {
  const t = useTranslations('portMappings');
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(command).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px',
      background: '#0f172a', borderRadius: 8, fontFamily: 'var(--font-mono)',
      fontSize: 13, color: '#e2e8f0',
    }}>
      <span style={{ flex: 1, wordBreak: 'break-all' }}>$ {command}</span>
      {hint && <span style={{ fontSize: 11, color: '#64748b' }}>{hint}</span>}
      <button onClick={copy} className="btn btn-sm" style={{
        padding: '2px 8px', fontSize: 11, gap: 4, background: '#334155', color: '#fff',
      }} title={t('copy')}>
        {copied ? <><Check size={12} /> {t('copied')}</> : <><Copy size={12} /> {t('copy')}</>}
      </button>
    </div>
  );
}

export default function PortMappingsPanel({ vpsId }) {
  const t = useTranslations('portMappings');
  const tc = useTranslations('common');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ label: '', privatePort: '', protocol: 'TCP', preferredPublicPort: '' });
  const [submitting, setSubmitting] = useState(false);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    try {
      const d = await api.get(`/api/buyer/vps/${vpsId}/ports`);
      setData(d);
    } catch (e) {
      addToast(e.message || t('loadFailed'), 'error');
    } finally {
      setLoading(false);
    }
  }, [vpsId, addToast, t]);

  useEffect(() => { load(); }, [load]);

  async function addPort(e) {
    e.preventDefault();
    const privatePort = Number(form.privatePort);
    if (!privatePort || privatePort < 1 || privatePort > 65535) {
      return addToast(t('privatePortRange'), 'error');
    }
    setSubmitting(true);
    try {
      const payload = {
        label: form.label,
        privatePort,
        protocol: form.protocol,
      };
      if (form.preferredPublicPort) payload.preferredPublicPort = Number(form.preferredPublicPort);
      await api.post(`/api/buyer/vps/${vpsId}/ports`, payload);
      addToast(t('added'), 'success');
      setForm({ label: '', privatePort: '', protocol: 'TCP', preferredPublicPort: '' });
      setShowAdd(false);
      await load();
    } catch (e) {
      addToast(e.message || t('addFailed'), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function retryMapping(m) {
    setBusyId(m.id);
    try {
      await api.post(`/api/buyer/vps/${vpsId}/ports/${m.id}/retry`, {});
      addToast(t('retried'), 'success');
      await load();
    } catch (e) {
      // ROUTER_ERROR = the seller's NAT router refused it — only the seller can fix that.
      addToast(e.code === 'ROUTER_ERROR' ? t('retryFailedRouter') : (e.message || t('retryFailed')), 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function removeMapping(m) {
    if (!confirm(t('removeConfirm', { label: m.label, pub: m.publicPort, priv: m.privatePort }))) return;
    setBusyId(m.id);
    try {
      await api.delete(`/api/buyer/vps/${vpsId}/ports/${m.id}`);
      addToast(t('removed'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('removeFailed'), 'error');
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <div className="spinner" />;

  if (!data?.hasRouter) {
    return (
      <div style={{
        background: 'var(--tw-amber-100)', border: '1px solid var(--tw-amber-200)', borderRadius: 8,
        padding: 14, fontSize: 13, color: 'var(--tw-amber-900)',
      }}>
        <AlertTriangle size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
        {t('noRouter')}
      </div>
    );
  }

  const { publicIp, routerName, routerHealthy, mappings, additionalAllowed, maxAdditional } = data;
  // OS-aware quick-access widgets. We don't know the OS reliably from this
  // panel (would need to round-trip), so we show whichever default the
  // provisioner allocated. SSH for Linux, RDP for Windows — both possible.
  const sshMapping  = mappings.find((m) => m.privatePort === 22   && m.status === 'ACTIVE');
  const rdpMapping  = mappings.find((m) => m.privatePort === 3389 && m.status === 'ACTIVE');
  const httpMapping = mappings.find((m) => m.privatePort === 80   && m.status === 'ACTIVE');
  const httpsMapping = mappings.find((m) => m.privatePort === 443 && m.status === 'ACTIVE');

  // Quick-add presets — common ports buyers want to map without typing.
  // Filtered: only show if buyer hasn't already mapped that private port.
  const usedPrivatePorts = new Set(mappings.map((m) => `${m.protocol}:${m.privatePort}`));
  const QUICK_PRESETS = [
    { label: 'MySQL',      privatePort: 3306,  protocol: 'TCP' },
    { label: 'PostgreSQL', privatePort: 5432,  protocol: 'TCP' },
    { label: 'MongoDB',    privatePort: 27017, protocol: 'TCP' },
    { label: 'Redis',      privatePort: 6379,  protocol: 'TCP' },
    { label: 'Minecraft',  privatePort: 25565, protocol: 'TCP' },
    { label: 'cPanel',     privatePort: 2083,  protocol: 'TCP' },
    { label: 'Plesk',      privatePort: 8443,  protocol: 'TCP' },
    { label: 'Webmin',     privatePort: 10000, protocol: 'TCP' },
  ].filter((p) => !usedPrivatePorts.has(`${p.protocol}:${p.privatePort}`));

  async function quickAdd(preset) {
    if (additionalAllowed <= 0) {
      return addToast(t('quickLimit', { max: maxAdditional }), 'error');
    }
    setBusyId(`quick-${preset.privatePort}`);
    try {
      await api.post(`/api/buyer/vps/${vpsId}/ports`, {
        label: preset.label,
        privatePort: preset.privatePort,
        protocol: preset.protocol,
      });
      addToast(t('quickAdded', { label: preset.label }), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('quickFailed', { label: preset.label }), 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      {/* Health banner */}
      {!routerHealthy && (
        <div style={{
          background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)', borderRadius: 8,
          padding: 10, fontSize: 12, color: 'var(--tw-red-800)', marginBottom: 12,
        }}>
          <AlertTriangle size={12} style={{ verticalAlign: 'middle' }} /> {t.rich('routerDown', { name: routerName, b: (c) => <strong>{c}</strong> })}
        </div>
      )}

      {/* Public IP + quick commands */}
      <div style={{
        background: 'var(--tw-sky-50)', border: '1px solid var(--tw-sky-200)', borderRadius: 10,
        padding: 14, marginBottom: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
          <strong>Public IP:</strong>
          <code style={{ background: 'var(--bg-card)', padding: '2px 8px', borderRadius: 6, fontSize: 14, overflowWrap: 'anywhere' }}>{publicIp}</code>
          <span style={{ fontSize: 11, color: '#64748b' }}>{t('via', { name: routerName })}</span>
        </div>
        <div style={{ display: 'grid', gap: 6 }}>
          {sshMapping && (
            <CopyableCommand command={`ssh root@${publicIp} -p ${sshMapping.publicPort}`} hint="SSH (Linux)" />
          )}
          {rdpMapping && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '8px 10px', background: '#0f172a', borderRadius: 8, fontFamily: 'var(--font-mono)', fontSize: 13, color: '#e2e8f0' }}>
              <span style={{ flex: 1, display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0, overflowWrap: 'anywhere' }}><Monitor size={13} /> RDP: {publicIp}:{rdpMapping.publicPort}</span>
              <span style={{ fontSize: 11, color: '#64748b' }}>Remote Desktop (Windows)</span>
            </div>
          )}
          {httpMapping && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 13 }}>
              <Globe size={13} /> HTTP: <a href={`http://${publicIp}:${httpMapping.publicPort}`} target="_blank" rel="noreferrer" style={{ fontFamily: 'var(--font-mono)' }}>
                http://{publicIp}:{httpMapping.publicPort} <ExternalLink size={11} style={{ verticalAlign: 'middle' }} />
              </a>
            </div>
          )}
          {httpsMapping && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 13 }}>
              <Lock size={13} /> HTTPS: <a href={`https://${publicIp}:${httpsMapping.publicPort}`} target="_blank" rel="noreferrer" style={{ fontFamily: 'var(--font-mono)' }}>
                https://{publicIp}:{httpsMapping.publicPort} <ExternalLink size={11} style={{ verticalAlign: 'middle' }} />
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Quick-add presets for common services. Hidden when quota exhausted. */}
      {QUICK_PRESETS.length > 0 && additionalAllowed > 0 && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
            <Zap size={12} /> {t('quickAdd')}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {QUICK_PRESETS.map((p) => (
              <button key={`${p.protocol}-${p.privatePort}`}
                onClick={() => quickAdd(p)}
                disabled={busyId === `quick-${p.privatePort}`}
                className="btn btn-sm"
                style={{ padding: '4px 10px', fontSize: 11, gap: 4 }}
                title={t('quickTitle', { port: p.privatePort, protocol: p.protocol })}>
                + {p.label}
                <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 2 }}>:{p.privatePort}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Full mappings table */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
              <th style={{ padding: '8px 6px' }}>Label</th>
              <th style={{ padding: '8px 6px' }}>Public Port</th>
              <th style={{ padding: '8px 6px' }}>Private Port</th>
              <th style={{ padding: '8px 6px' }}>Protocol</th>
              <th style={{ padding: '8px 6px' }}>Status</th>
              <th style={{ padding: '8px 6px' }}></th>
            </tr>
          </thead>
          <tbody>
            {mappings.length === 0 && (
              <tr><td colSpan={6} style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>{t('empty')}</td></tr>
            )}
            {mappings.map((m) => (
              <tr key={m.id} style={{ borderBottom: '1px solid var(--tw-slate-100)' }}>
                <td style={{ padding: '8px 6px' }}>
                  {m.label}
                  {m.isDefault && <span style={{ marginLeft: 6, padding: '1px 6px', fontSize: 10, background: 'var(--tw-blue-100)', color: 'var(--tw-blue-800)', borderRadius: 4 }}>DEFAULT</span>}
                </td>
                <td style={{ padding: '8px 6px', fontFamily: 'var(--font-mono)' }}>{m.publicPort}</td>
                <td style={{ padding: '8px 6px', fontFamily: 'var(--font-mono)' }}>{m.privatePort}</td>
                <td style={{ padding: '8px 6px' }}>{m.protocol}</td>
                <td style={{ padding: '8px 6px' }}>
                  <StatusPill status={m.status} />
                  {m.lastError && (
                    <div style={{ fontSize: 10, color: 'var(--tw-red-800)', marginTop: 2, maxWidth: 220 }}>{m.lastError}</div>
                  )}
                </td>
                <td style={{ padding: '8px 6px', whiteSpace: 'nowrap' }}>
                  {(m.status === 'PENDING' || m.status === 'FAILED') && (
                    <button className="btn btn-sm" disabled={busyId === m.id} onClick={() => retryMapping(m)}
                      style={{ padding: '2px 8px', fontSize: 11 }}>
                      <RefreshCcw size={11} /> Retry
                    </button>
                  )}
                  {!m.isDefault && (
                    <button className="btn btn-sm" disabled={busyId === m.id} onClick={() => removeMapping(m)}
                      style={{ padding: '2px 8px', fontSize: 11, color: 'var(--tw-red-700)', marginLeft: 4 }}>
                      <Trash2 size={11} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add port */}
      <div style={{ marginTop: 14 }}>
        {showAdd ? (
          <form onSubmit={addPort} style={{
            background: 'var(--bg-secondary)', padding: 14, borderRadius: 10,
            display: 'grid', gap: 8,
          }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: 8 }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: 11 }}>Label</label>
                <input className="form-input" required value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                  placeholder="Game server" />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: 11 }}>Private port</label>
                <input className="form-input" type="number" required value={form.privatePort}
                  onChange={(e) => setForm({ ...form, privatePort: e.target.value })}
                  placeholder="25565" />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: 11 }}>Protocol</label>
                <select className="form-input" value={form.protocol}
                  onChange={(e) => setForm({ ...form, protocol: e.target.value })}>
                  <option>TCP</option>
                  <option>UDP</option>
                </select>
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: 11 }}>Public port (opt)</label>
                <input className="form-input" type="number" value={form.preferredPublicPort}
                  onChange={(e) => setForm({ ...form, preferredPublicPort: e.target.value })}
                  placeholder="auto" />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-sm" onClick={() => setShowAdd(false)}>{tc('cancel')}</button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
                {submitting ? t('adding') : t('add')}
              </button>
            </div>
          </form>
        ) : (
          <button className="btn btn-secondary btn-sm" onClick={() => setShowAdd(true)}
            disabled={additionalAllowed <= 0}>
            <Plus size={13} /> {t('addCustom')}
            <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--text-muted)' }}>
              {t('remaining', { left: additionalAllowed, max: maxAdditional })}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
