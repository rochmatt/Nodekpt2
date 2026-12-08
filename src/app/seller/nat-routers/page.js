'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Plus, Pencil, Trash2, X, Network, KeyRound, Activity, Globe, RefreshCcw,
  AlertTriangle, ServerCog, Terminal, Cpu,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import NatSetupGuide from '../../components/NatSetupGuide';
import AdvancedNetworkRouting from '../../components/AdvancedNetworkRouting';
import styles from '../../components/dashboard.module.css';

function timeAgo(date, t) {
  if (!date) return null;
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return t('agoSec', { n: s });
  const m = Math.floor(s / 60);
  if (m < 60) return t('agoMin', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return t('agoHour', { n: h });
  return t('agoDay', { n: Math.floor(h / 24) });
}

function HealthBadge({ router }) {
  const t = useTranslations('sellerNatRouters');
  if (!router.healthCheckedAt) {
    return (
      <span style={{ padding: '3px 8px', fontSize: 11, fontWeight: 600, borderRadius: 999, background: '#e2e8f0', color: '#475569' }}>
        {t('notChecked')}
      </span>
    );
  }
  if (router.healthOk) {
    return (
      <span title={t('lastCheck', { ago: timeAgo(router.healthCheckedAt, t) })}
        style={{ padding: '3px 8px', fontSize: 11, fontWeight: 600, borderRadius: 999, background: '#d1fae5', color: '#065f46' }}>
        {t('healthy')}
      </span>
    );
  }
  return (
    <span title={router.healthError || 'unknown'}
      style={{ padding: '3px 8px', fontSize: 11, fontWeight: 600, borderRadius: 999, background: '#fee2e2', color: '#991b1b' }}>
      {t('down')}
    </span>
  );
}

function BackendBadge({ type }) {
  const isLinux = type === 'LINUX_IPTABLES';
  return (
    <span style={{
      padding: '2px 8px', fontSize: 10, fontWeight: 700, borderRadius: 4,
      background: isLinux ? '#fef3c7' : '#dbeafe',
      color: isLinux ? '#92400e' : '#1e40af',
      display: 'inline-flex', alignItems: 'center', gap: 4,
    }}>
      {isLinux ? <><Terminal size={10} /> LINUX</> : <><Cpu size={10} /> CHR</>}
    </span>
  );
}

const EMPTY_FORM = {
  name: '',
  backendType: 'LINUX_IPTABLES',
  host: '', port: '', useTls: true,
  username: 'root', password: '', sshPrivateKey: '',
  publicIp: '', privateSubnet: '10.0.0.0/24',
  portRangeStart: 30000, portRangeEnd: 65000,
};

export default function NatRoutersPage() {
  const t = useTranslations('sellerNatRouters');
  const tc = useTranslations('common');
  const [routers, setRouters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [testing, setTesting] = useState(null);
  // Guide tab is driven by the selector in the modal so seller jumping in
  // and picking a backend immediately sees the matching instructions.
  // Default = 'proxmox' (the prerequisite tab) for first-time visitors;
  // switches to 'linux' / 'mikrotik' when seller picks a backend in the modal.
  const [guideTab, setGuideTab] = useState('proxmox');
  const { addToast } = useToast();

  function openGuide(tab) {
    setGuideTab(tab);
    // Open the guide + scroll into view + briefly close the modal so the
    // seller can read without overlay
    const el = document.getElementById('nat-setup-guide');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // Best-effort: dispatch a synthetic click on the header to expand if
      // collapsed. Cleaner: lift `open` state up. Quick path: just focus
      // and let user click open if needed. Skipping for now.
    }
  }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/api/seller/nat-routers');
      setRouters(data.routers || []);
    } catch (e) {
      addToast(e.message || t('loadError'), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => { load(); }, [load]);

  function openCreate() {
    setForm({ ...EMPTY_FORM });
    setModal('create');
  }
  function openEdit(r) {
    setForm({
      name: r.name,
      backendType: r.backendType || 'MIKROTIK',
      host: r.host, port: r.port, useTls: r.useTls,
      username: r.username, password: '', sshPrivateKey: '',
      publicIp: r.publicIp, privateSubnet: r.privateSubnet || '',
      portRangeStart: r.portRangeStart, portRangeEnd: r.portRangeEnd,
    });
    setModal({ mode: 'edit', router: r });
  }

  function setField(field, value) {
    setForm((f) => {
      const next = { ...f, [field]: value };
      // Auto-adjust port + tls when seller toggles backend type
      if (field === 'backendType' && f.backendType !== value) {
        if (value === 'LINUX_IPTABLES') { next.port = 22; next.useTls = false; }
        else if (value === 'MIKROTIK_API') { next.port = 8728; next.useTls = false; }
        else { next.port = 443; next.useTls = true; }
      }
      return next;
    });
  }

  async function submit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = { ...form };
      if (!payload.password) delete payload.password;
      if (!payload.sshPrivateKey) delete payload.sshPrivateKey;
      if (payload.port === '' || payload.port == null) delete payload.port;
      else payload.port = Number(payload.port);
      payload.portRangeStart = Number(payload.portRangeStart);
      payload.portRangeEnd = Number(payload.portRangeEnd);
      if (payload.backendType !== 'LINUX_IPTABLES') delete payload.privateSubnet;
      else if (!payload.privateSubnet) delete payload.privateSubnet;

      if (modal === 'create') {
        await api.post('/api/seller/nat-routers', payload);
        addToast(t('created'), 'success');
      } else {
        await api.put(`/api/seller/nat-routers/${modal.router.id}`, payload);
        addToast(t('saved'), 'success');
      }
      setModal(null);
      await load();
    } catch (e) {
      addToast(e.message || t('saveError'), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function remove(r) {
    if (!confirm(t('deleteConfirm', { name: r.name }))) return;
    try {
      await api.delete(`/api/seller/nat-routers/${r.id}`);
      addToast(t('deleted'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('deleteError'), 'error');
    }
  }

  async function testConnection(r) {
    setTesting(r.id);
    try {
      const data = await api.post(`/api/seller/nat-routers/${r.id}/test-connection`, {});
      addToast(`Connected — ${data.info?.boardName || ''} ${data.info?.version || ''}`, 'success');
      // The backend re-pushes PENDING port mappings once the test passes.
      const rp = data.repushed;
      if (rp?.pushed > 0) addToast(t('repushedOk', { count: rp.pushed }), 'success');
      if (rp?.remaining > 0) addToast(t('repushedFailed', { count: rp.remaining, error: rp.error || '' }), 'error');
      await load();
    } catch (e) {
      // The actionable message can be long — show a concise toast (first
      // sentence) and let the persistent amber banner carry the full guidance.
      const short = e.code === 'ROUTER_AUTH_REJECTED'
        ? t('authRejected')
        : String(e.message || t('connFailed')).split(/\.\s/)[0];
      addToast(short, 'error');
      await load();
    } finally {
      setTesting(null);
    }
  }

  const isLinux = form.backendType === 'LINUX_IPTABLES';
  const isApi = form.backendType === 'MIKROTIK_API';

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>
          <Network size={22} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {t('title')}
        </h1>
        <p className={styles.pageSubtitle}>
          {t('subtitle')}
        </p>
      </div>

      {/* Setup guide — defaults expanded for first-time sellers (no routers
          yet), collapsed once at least one is configured so it stays out
          of the way. */}
      <NatSetupGuide
        defaultOpen={!loading && routers.length === 0}
        defaultTab={guideTab}
        onTabChange={setGuideTab}
      />

      <div style={{ marginBottom: 16 }}>
        <button className="btn btn-primary btn-sm" onClick={openCreate}>
          <Plus size={14} strokeWidth={2.2} /> {t('addRouter')}
        </button>
      </div>

      {loading ? <div className="spinner" /> : routers.length === 0 ? (
        <div className={styles.card} style={{ textAlign: 'center', padding: 40 }}>
          <Network size={42} color="#94a3b8" style={{ marginBottom: 10 }} />
          <p style={{ color: 'var(--text-muted)', marginBottom: 12 }}>
            {t('emptyDesc')}
          </p>
          <button className="btn btn-primary btn-sm" onClick={openCreate}>
            <Plus size={14} strokeWidth={2.2} /> {t('addFirst')}
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {routers.map((r) => (
            <div key={r.id} className={styles.card} style={{ padding: 16 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 240 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 15 }}>{r.name}</strong>
                    <BackendBadge type={r.backendType} />
                    <HealthBadge router={r} />
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'grid', gap: 4 }}>
                    <span><Globe size={12} style={{ verticalAlign: 'middle' }} /> Endpoint: <code>{r.backendType === 'LINUX_IPTABLES' ? 'ssh' : r.backendType === 'MIKROTIK_API' ? (r.useTls ? 'api-ssl' : 'api') : (r.useTls ? 'https' : 'http')}://{r.host}:{r.port}</code> (user {r.username})</span>
                    <span><ServerCog size={12} style={{ verticalAlign: 'middle' }} /> Public IP: <code>{r.publicIp}</code></span>
                    {r.privateSubnet && (
                      <span>🔗 Private subnet: <code>{r.privateSubnet}</code></span>
                    )}
                    <span><Activity size={12} style={{ verticalAlign: 'middle' }} /> Port range: <code>{r.portRangeStart}–{r.portRangeEnd}</code></span>
                    <span style={{ marginTop: 4 }}>
                      {t('boundCount', { nodes: r._count?.nodes ?? 0, mappings: r._count?.portMappings ?? 0 })}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button className="btn btn-sm" onClick={() => testConnection(r)} disabled={testing === r.id}>
                    <RefreshCcw size={13} strokeWidth={2.2} /> {testing === r.id ? t('testing') : t('testConnection')}
                  </button>
                  <button className="btn btn-sm" onClick={() => openEdit(r)}>
                    <Pencil size={13} strokeWidth={2.2} /> {tc('edit')}
                  </button>
                  <button className="btn btn-sm" style={{ color: '#b91c1c' }} onClick={() => remove(r)}
                    disabled={(r._count?.nodes ?? 0) > 0 || (r._count?.portMappings ?? 0) > 0}>
                    <Trash2 size={13} strokeWidth={2.2} /> {tc('delete')}
                  </button>
                </div>
              </div>
              <AdvancedNetworkRouting routerId={r.id} />
              {r.healthError && (
                <div style={{ marginTop: 10, padding: '8px 12px', background: '#fef3c7', borderRadius: 8, fontSize: 12, color: '#78350f' }}>
                  <AlertTriangle size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  {r.healthError}
                  {/* Login refused (REST 401 / binary-API CANTLOGIN): say how to fix it. */}
                  {/rejected NodeKPT's login|Unauthorized|password is invalid/i.test(r.healthError) && (
                    <div style={{ marginTop: 6, lineHeight: 1.5 }}>
                      {t.rich('authRejectedHint', { b: (c) => <strong>{c}</strong>, c: (ch) => <code>{ch}</code> })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {modal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,.4)', zIndex: 100,
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
        }} onClick={() => setModal(null)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={submit}
            style={{ background: '#fff', borderRadius: 12, padding: 24, maxWidth: 560, width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0 }}>{modal === 'create' ? t('addRouter') : t('modalEdit')}</h3>
              <button type="button" onClick={() => setModal(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <div className="form-group" style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <label className="form-label">Backend</label>
                <button type="button"
                  onClick={() => {
                    // Match the guide tab to the currently selected backend, then
                    // close the modal so seller can read without overlay.
                    setGuideTab(form.backendType.startsWith('MIKROTIK') ? 'mikrotik' : 'linux');
                    setModal(null);
                    // setTimeout to wait for modal close animation before scroll
                    setTimeout(() => {
                      const el = document.getElementById('nat-setup-guide');
                      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 100);
                  }}
                  style={{
                    background: 'none', border: 'none', color: '#3b82f6',
                    fontSize: 11, cursor: 'pointer', textDecoration: 'underline',
                    padding: 0,
                  }}>
                  {t('guideLink')}
                </button>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {[
                  { value: 'LINUX_IPTABLES', label: '🐧 Linux iptables', desc: t('optLinuxDesc'), recommend: true },
                  { value: 'MIKROTIK_API', label: '🔧 MikroTik API', desc: t('optApiDesc') },
                  { value: 'MIKROTIK', label: '🔧 MikroTik REST', desc: t('optRestDesc') },
                ].map((opt) => (
                  <label key={opt.value} style={{
                    flex: 1, padding: 10, border: '2px solid',
                    borderColor: form.backendType === opt.value ? '#3b82f6' : '#e2e8f0',
                    borderRadius: 8, cursor: modal?.mode === 'edit' ? 'not-allowed' : 'pointer',
                    background: form.backendType === opt.value ? '#eff6ff' : '#fff',
                    opacity: modal?.mode === 'edit' && form.backendType !== opt.value ? 0.5 : 1,
                  }}>
                    <input type="radio" name="backendType" value={opt.value}
                      checked={form.backendType === opt.value}
                      onChange={(e) => {
                        setField('backendType', e.target.value);
                        // Keep guide in sync with what seller is exploring
                        setGuideTab(e.target.value.startsWith('MIKROTIK') ? 'mikrotik' : 'linux');
                      }}
                      disabled={modal?.mode === 'edit'}
                      style={{ marginRight: 6 }} />
                    <strong style={{ fontSize: 13 }}>{opt.label}</strong>
                    {opt.recommend && <span style={{ marginLeft: 6, fontSize: 10, padding: '1px 6px', background: '#dcfce7', color: '#166534', borderRadius: 4 }}>{t('recommend')}</span>}
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{opt.desc}</div>
                  </label>
                ))}
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 10 }}>
              <label className="form-label">{t('nameLabel')}</label>
              <input className="form-input" required value={form.name}
                onChange={(e) => setField('name', e.target.value)}
                placeholder={isLinux ? 'NAT Box Jakarta DC1' : 'CHR Jakarta DC1'} />
            </div>

            <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
              <div className="form-group">
                <label className="form-label">{isLinux ? 'SSH Host / mgmt IP' : isApi ? 'API Host / mgmt IP' : 'REST Host / mgmt IP'}</label>
                <input className="form-input" required value={form.host}
                  onChange={(e) => setField('host', e.target.value)}
                  placeholder={isLinux ? '192.168.88.10' : '192.168.88.1'} />
              </div>
              <div className="form-group">
                <label className="form-label">{isLinux ? 'SSH Port' : isApi ? 'API Port' : 'REST Port'}</label>
                <input className="form-input" type="number" value={form.port}
                  onChange={(e) => setField('port', e.target.value)}
                  placeholder={isLinux ? '22' : isApi ? '8728' : '443'} />
              </div>
            </div>

            {!isLinux && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: 13 }}>
                <input type="checkbox" checked={form.useTls}
                  onChange={(e) => setField('useTls', e.target.checked)} />
                {isApi ? 'API-SSL (port 8729)' : 'HTTPS (self-signed OK)'}
              </label>
            )}

            <div className="form-group">
              <label className="form-label">Username</label>
              <input className="form-input" required value={form.username}
                onChange={(e) => setField('username', e.target.value)}
                placeholder={isLinux ? 'root' : 'admin'} />
            </div>

            <div className="form-group">
              <label className="form-label">
                <KeyRound size={12} style={{ verticalAlign: 'middle' }} /> Password
                {modal?.mode === 'edit' && <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--text-muted)' }}>{t('pwUnchanged')}</span>}
              </label>
              <input className="form-input" type="password" value={form.password}
                onChange={(e) => setField('password', e.target.value)}
                required={modal === 'create' && !form.sshPrivateKey && !isLinux}
                autoComplete="new-password" />
            </div>

            {isLinux && (
              <div className="form-group">
                <label className="form-label">
                  {t('sshKeyLabel')}
                  {modal?.mode === 'edit' &&<span style={{ marginLeft: 6, fontSize: 11, color: 'var(--text-muted)' }}>{t('pwUnchanged')}</span>}
                </label>
                <textarea className="form-input" value={form.sshPrivateKey}
                  onChange={(e) => setField('sshPrivateKey', e.target.value)}
                  rows={4}
                  placeholder="-----BEGIN OPENSSH PRIVATE KEY-----&#10;...&#10;-----END OPENSSH PRIVATE KEY-----"
                  style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }} />
                <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  {t('sshKeyHint')}
                </p>
              </div>
            )}

            <div className="form-group" style={{ marginBottom: 10 }}>
              <label className="form-label">{t('publicIpLabel')}</label>
              <input className="form-input" required value={form.publicIp}
                onChange={(e) => setField('publicIp', e.target.value)} placeholder="103.x.x.x" />
              <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                {t('publicIpHint')}
              </p>
            </div>

            {isLinux && (
              <div className="form-group" style={{ marginBottom: 10 }}>
                <label className="form-label">{t('privateSubnetLabel')}</label>
                <input className="form-input" value={form.privateSubnet}
                  onChange={(e) => setField('privateSubnet', e.target.value)}
                  placeholder="10.0.0.0/24" />
                <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  {t('privateSubnetHint')}
                </p>
              </div>
            )}

            <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="form-group">
                <label className="form-label">Port range start</label>
                <input className="form-input" type="number" required value={form.portRangeStart}
                  onChange={(e) => setField('portRangeStart', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Port range end</label>
                <input className="form-input" type="number" required value={form.portRangeEnd}
                  onChange={(e) => setField('portRangeEnd', e.target.value)} />
              </div>
            </div>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: -4, marginBottom: 14 }}>
              {t('portRangeHint')}
            </p>

            {isLinux && (
              <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 8, padding: 10, fontSize: 12, color: '#166534', marginBottom: 12 }}>
                {t.rich('autoBootstrap', { b: (c) => <strong>{c}</strong>, c: (ch) => <code>{ch}</code> })}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setModal(null)}>{tc('cancel')}</button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? tc('saving') : tc('save')}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
