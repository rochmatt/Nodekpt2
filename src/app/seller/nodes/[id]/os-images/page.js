'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, RefreshCw, CheckCircle2, AlertCircle, Terminal, Copy, Hammer, KeyRound, Loader2, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../../../../lib/api';
import { useToast } from '../../../../components/Toast';
import styles from '../../../../components/dashboard.module.css';
import EscapeToClose from '../../../../components/EscapeToClose';
import ResponsiveTable from '../../../../components/ResponsiveTable';

const FAMILY_EMOJI = {
  ubuntu: '🟧', debian: '🌀', alma: '🐂', centos: '🌐', rocky: '🪨', windows: '🪟', custom: '💿',
};

export default function SellerNodeOsImagesPage({ params }) {
  const { id: nodeId } = use(params);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [hasSsh, setHasSsh] = useState(true);
  const [showInstructions, setShowInstructions] = useState(false);
  const [showWindowsSetup, setShowWindowsSetup] = useState(false);
  const [showSshForm, setShowSshForm] = useState(false);
  // Mode "managed" = NodeKPT generates an ed25519 keypair, seller installs the
  // pubkey on their server. Password/key kept as legacy fallback.
  const [sshForm, setSshForm] = useState({ username: 'root', port: 22, password: '', privateKey: '', mode: 'managed' });
  const [savingSsh, setSavingSsh] = useState(false);
  // After /provision-key returns, we hold the pubkey + install command here
  // so the seller can copy + run, then click "Verify" to live-check.
  const [provisioned, setProvisioned] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [buildSupported, setBuildSupported] = useState(true);
  const [buildBlockedReason, setBuildBlockedReason] = useState(null);
  const [nodeType, setNodeType] = useState(null);
  const { addToast, toastPromise } = useToast();
  const t = useTranslations('sellerNodeOsImages');
  const tc = useTranslations('common');

  const load = useCallback(async () => {
    try {
      const r = await api.get(`/api/seller/nodes/${nodeId}/os-images`);
      setItems(r.items || []);
      setHasSsh(r.hasSsh !== false);
      // VMware/ESXi has no template recipe yet — hide Build/Retry instead of
      // offering a button that always fails. Default true so older API shapes
      // (or a cached response) don't accidentally hide the button everywhere.
      setBuildSupported(r.buildSupported !== false);
      setBuildBlockedReason(r.buildUnsupportedReason || null);
      setNodeType(r.nodeType || null);
    } catch (e) {
      addToast(e.message || t('loadError'), 'error');
    } finally { setLoading(false); }
  }, [nodeId, addToast]);

  useEffect(() => { load(); }, [load]);

  // While any template is queued/building, poll so progress updates live.
  useEffect(() => {
    const active = items.some((i) => i.buildStatus === 'QUEUED' || i.buildStatus === 'BUILDING');
    if (!active) return undefined;
    const t = setInterval(() => { load(); }, 5000);
    return () => clearInterval(t);
  }, [items, load]);

  async function buildOs(o) {
    if (!hasSsh) { setShowSshForm(true); return; }
    try {
      await api.post(`/api/seller/nodes/${nodeId}/os-images/${o.id}/build`);
      addToast(t('buildStarted', { name: o.name }), 'success');
      setItems((prev) => prev.map((x) => (x.id === o.id ? { ...x, buildStatus: 'QUEUED', buildError: null } : x)));
      load();
    } catch (e) {
      if (e?.code === 'NO_SSH' || /SSH/i.test(e?.message || '')) { setShowSshForm(true); return; }
      addToast(e?.message || t('buildStartError'), 'error');
    }
  }

  async function submitSsh(e) {
    e.preventDefault();
    setSavingSsh(true);
    try {
      if (sshForm.mode === 'managed') {
        // Ask backend to generate an ed25519 keypair for this node and
        // return the pubkey + install command. Privkey stays in the DB
        // (encrypted, AAD-bound to node.id), never returned to UI.
        const r = await api.post(`/api/seller/nodes/${nodeId}/provision-key`);
        setProvisioned({
          fingerprint: r.fingerprint,
          publicKeyLine: r.publicKeyLine,
          installCommand: r.installCommand,
        });
        addToast(t('keypairCreated'), 'success');
      } else {
        const body = { username: sshForm.username || 'root', port: Number(sshForm.port) || 22 };
        if (sshForm.mode === 'key') body.privateKey = sshForm.privateKey;
        else body.password = sshForm.password;
        if (!body.password && !body.privateKey) {
          addToast(t('fillCred'), 'error');
          return;
        }
        await api.post(`/api/seller/nodes/${nodeId}/ssh`, body);
        addToast(t('sshSaved'), 'success');
        setShowSshForm(false);
        setSshForm((f) => ({ ...f, password: '', privateKey: '' }));
        setHasSsh(true);
        load();
      }
    } catch (err) {
      addToast(err?.message || t('sshError'), 'error');
    } finally { setSavingSsh(false); }
  }

  /** After the seller has run the install command on their server, this
   *  pings the backend which tries a real SSH connect with the managed key. */
  async function verifySsh() {
    setVerifying(true);
    try {
      const r = await api.get(`/api/seller/nodes/${nodeId}/ssh-fingerprint`);
      if (r.connected) {
        addToast(t('sshVerified'), 'success');
        setProvisioned(null);
        setShowSshForm(false);
        setHasSsh(true);
        load();
      } else {
        addToast(t('notConnected', { err: r.connectError || t('pubkeyNotInstalled') }), 'error');
      }
    } catch (err) {
      addToast(err?.message || t('verifyError'), 'error');
    } finally { setVerifying(false); }
  }

  async function copyInstall() {
    if (!provisioned?.installCommand) return;
    try {
      await navigator.clipboard.writeText(provisioned.installCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast(t('clipboardBlocked'), 'error');
    }
  }

  // Windows WITHOUT a downloadUrl → the manual instruction modal. Windows WITH a downloadUrl
  // (vzdump backup hosted somewhere) uses the unified Build branch so it auto-restores like Linux.
  function osAction(o) {
    if (o.family === 'windows' && !o.buildable) {
      if (o.detected) return null;
      return proxmoxScripts ? (
        <button onClick={() => setShowWindowsSetup(true)} className="btn btn-sm"
          style={{ background: '#0d9488', color: '#fff', padding: '4px 10px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {t('setupAuto')}
        </button>
      ) : <span style={{ fontSize: 11, color: '#94a3b8' }}>—</span>;
    }
    if (!buildSupported) return <span style={{ fontSize: 11, color: '#94a3b8' }}>—</span>;
    if (!o.buildable) return null;
    if (o.buildStatus === 'QUEUED' || o.buildStatus === 'BUILDING') {
      return (
        <span style={{ fontSize: 11, color: '#1d4ed8', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Loader2 size={12} className="spin" /> {o.buildStatus === 'QUEUED' ? t('queued') : t('building2')}
        </span>
      );
    }
    return (
      <button onClick={() => buildOs(o)} className="btn btn-sm" title={o.buildError || ''}
        style={{
          background: o.detected ? '#fff' : '#0d9488', color: o.detected ? '#0d9488' : '#fff',
          border: o.detected ? '1px solid #0d9488' : 'none', padding: '4px 10px', fontSize: 11,
          display: 'inline-flex', alignItems: 'center', gap: 4,
        }}>
        <Hammer size={12} /> {o.detected ? 'Rebuild' : (o.buildStatus === 'FAILED' ? t('retry') : 'Build')}
      </button>
    );
  }

  function statusBadge(o) {
    const base = { display: 'inline-flex', alignItems: 'center', gap: 3, padding: '2px 8px', borderRadius: 999, fontSize: 10, fontWeight: 600, whiteSpace: 'nowrap' };
    if (o.buildStatus === 'QUEUED' || o.buildStatus === 'BUILDING') {
      return <span style={{ ...base, background: '#dbeafe', color: '#1d4ed8' }}><Loader2 size={10} className="spin" /> {o.buildStatus === 'QUEUED' ? t('queued') : t('building')}</span>;
    }
    if (o.detected) return <span style={{ ...base, background: '#d1fae5', color: '#065f46' }}><CheckCircle2 size={10} /> {t('available')}</span>;
    if (o.buildStatus === 'FAILED') return <span style={{ ...base, background: '#fee2e2', color: '#991b1b' }} title={o.buildError || ''}><XCircle size={10} /> {t('failed')}</span>;
    return <span style={{ ...base, background: '#fee2e2', color: '#991b1b' }}><AlertCircle size={10} /> {t('missing')}</span>;
  }

  async function manualSync() {
    setSyncing(true);
    try {
      await toastPromise(
        api.post(`/api/seller/nodes/${nodeId}/sync-os-images`),
        {
          loading: t('rescanLoading'),
          success: (r) => r.skipped
            ? null  // skipped = soft error
            : t('syncDone', { detected: r.detected, total: r.total }),
          error: (e, r) => r?.reason
            ? t('skipped', { reason: r.reason })
            : (e?.message || t('syncFailed')),
        }
      );
      await load();
    } catch { /* handled */ }
    finally { setSyncing(false); }
  }

  function copyScript() {
    const cmd = 'curl -fsSL https://nodekpt.com/api/public/seller-iso-sync.sh | bash';
    navigator.clipboard?.writeText(cmd);
    addToast(t('cmdCopied'), 'success');
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>{tc('loading')}</div>;

  const detected = items.filter((i) => i.detected);
  const missing = items.filter((i) => !i.detected);
  // A template build that FAILED on SSH auth means the stored creds are stale
  // (node password/key changed). Detect it to prompt a credential rotation.
  const authFailed = items.some((i) => i.buildStatus === 'FAILED'
    && /authentication|permission denied|all configured auth|auth method|publickey|password/i.test(i.buildError || ''));
  // The Sync Script and the Windows auto-setup script drive Proxmox (qm, its VNC
  // console) — hide them on ESXi/other nodes. An older API shape without nodeType
  // keeps showing them, as before.
  const proxmoxScripts = !nodeType || nodeType === 'PROXMOX';

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <Link href="/seller/nodes" style={{ fontSize: 12, color: 'var(--text-muted)', textDecoration: 'none' }}>
            <ArrowLeft size={12} style={{ display: 'inline', marginRight: 4 }} /> {t('allNodes')}
          </Link>
          <h1 className={styles.pageTitle}>{t('title')}</h1>
          <p className={styles.pageSubtitle}>{t('subtitle')}</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {/* Always available so the seller can ROTATE SSH creds after changing
              the node's password/key — not just when none are stored yet. */}
          <button onClick={() => setShowSshForm(true)} className="btn btn-secondary btn-sm"
            style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
            <KeyRound size={14} /> {hasSsh ? t('updateSshBtn') : t('addSshBtn')}
          </button>
          {proxmoxScripts && (
            <button onClick={() => setShowInstructions(true)} className="btn btn-secondary btn-sm"
              style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
              <Terminal size={14} /> Sync Script
            </button>
          )}
          <button onClick={manualSync} disabled={syncing} className="btn btn-sm"
            style={{ background: '#0d9488', color: '#fff', display: 'inline-flex', gap: 4, alignItems: 'center' }}>
            <RefreshCw size={14} className={syncing ? 'spin' : ''} />
            {syncing ? t('syncing') : t('rescan')}
          </button>
        </div>
      </div>

      {/* Three short counters: one row at every width (a phone stacked them into ~450px). */}
      <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 16, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#d1fae5', color: '#047857' }}>
            <CheckCircle2 size={18} />
          </div>
          <div className={styles.statValue}>{detected.length}</div>
          <div className={styles.statLabel}>{t('available')}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fef3c7', color: '#92400e' }}>
            <AlertCircle size={18} />
          </div>
          <div className={styles.statValue}>{missing.length}</div>
          <div className={styles.statLabel}>{t('missing')}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#dbeafe', color: '#1d4ed8' }}>
            💿
          </div>
          <div className={styles.statValue}>{items.length}</div>
          <div className={styles.statLabel}>{t('totalCatalog')}</div>
        </div>
      </div>

      {missing.length > 0 && (
        <div style={{
          marginBottom: 16, padding: 12,
          background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8,
        }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#92400e', marginBottom: 4 }}>
            {t('osNotAvailable', { n: missing.length })}
          </div>
          <div style={{ fontSize: 12, color: '#78350f' }}>
            {t.rich('osNotAvailableDesc', { b: (c) => <strong>{c}</strong> })}
          </div>
        </div>
      )}

      {!buildSupported && nodeType === 'VIRTFUSION' && (
        <div style={{ marginBottom: 16, padding: 14, background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 8, fontSize: 12.5, color: '#0f766e', lineHeight: 1.55 }}>
          <strong>{t('vfTemplatesTitle')}</strong> {t('vfTemplatesBody', { button: t('rescan') })}
        </div>
      )}

      {!buildSupported && nodeType !== 'VIRTFUSION' && (
        <div style={{ marginBottom: 16, padding: 14, background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <AlertCircle size={20} style={{ color: '#b45309', flexShrink: 0, marginTop: 1 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#92400e' }}>{t('buildUnavailable')}</div>
            <div style={{ fontSize: 12, color: '#92400e', lineHeight: 1.55, marginTop: 2 }}>
              {buildBlockedReason || t('buildUnavailableReason')}
            </div>
          </div>
        </div>
      )}

      {!buildSupported ? null : !hasSsh && (
        <div style={{ marginBottom: 16, padding: 14, background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <KeyRound size={20} style={{ color: '#1d4ed8', flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#1e40af' }}>{t('addSshTitle')}</div>
            <div style={{ fontSize: 12, color: '#1e40af' }}>{t('addSshDesc')}</div>
          </div>
          <button onClick={() => setShowSshForm(true)} className="btn btn-sm" style={{ background: '#1d4ed8', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <KeyRound size={14} /> {t('addSshBtn')}
          </button>
        </div>
      )}

      {/* SSH auth failure — creds ARE stored but stale (e.g. node password
          changed). hasSsh is true so the "add SSH" banner above won't show;
          surface a rotate prompt so the build can be retried. */}
      {hasSsh && authFailed && (
        <div style={{ marginBottom: 16, padding: 14, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <AlertCircle size={20} style={{ color: '#b91c1c', flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#991b1b' }}>{t('sshStaleTitle')}</div>
            <div style={{ fontSize: 12, color: '#b91c1c' }}>{t('sshStaleDesc')}</div>
          </div>
          <button onClick={() => setShowSshForm(true)} className="btn btn-sm" style={{ background: '#dc2626', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <KeyRound size={14} /> {t('updateSshBtn')}
          </button>
        </div>
      )}

      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{t('statusPerOs')}</h3>
        {/* Table on desktop, one card per OS on phones (six columns squeezed the OS name
            into a column of single letters). */}
        <ResponsiveTable
          data={items}
          rowKey={(o) => o.slug}
          columns={[
            {
              key: 'os', header: 'OS', primary: true, cellStyle: { whiteSpace: 'nowrap' },
              render: (o) => (
                <>
                  <span style={{ fontSize: 16, marginRight: 6 }}>{FAMILY_EMOJI[o.family] || '💿'}</span>
                  <strong>{o.name}</strong>
                  <span style={{ fontSize: 10, color: '#94a3b8', marginLeft: 6 }}>v{o.version}</span>
                </>
              ),
            },
            { key: 'template', header: t('colTemplate'), cellStyle: { fontFamily: 'var(--font-mono)', fontSize: 11 }, render: (o) => <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, overflowWrap: 'anywhere' }}>{o.templateName || '—'}</span> },
            {
              key: 'status', header: 'Status', mobileHeader: true,
              render: (o) => (
                <>
                  {statusBadge(o)}
                  {/* VirtFusion: offered only from this plan size (services/osRequirements) */}
                  {o.needs && (
                    <div style={{ fontSize: 10.5, color: '#0f766e', marginTop: 4, whiteSpace: 'normal' }}>
                      {t('needsPlan', { ram: o.needs.ramMb >= 1024 ? `${Math.round(o.needs.ramMb / 1024)} GB` : `${o.needs.ramMb} MB`, disk: o.needs.diskGb, vcpu: o.needs.vcpu })}
                    </div>
                  )}
                </>
              ),
            },
            { key: 'detected', header: t('colDetectedAs'), render: (o) => <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{o.detectedAs || '-'}</span> },
            { key: 'lastCheck', header: t('colLastCheck'), render: (o) => <span style={{ fontSize: 11, color: '#64748b' }}>{o.lastCheckAt ? new Date(o.lastCheckAt).toLocaleString('id-ID') : t('never')}</span> },
            { key: 'action', header: t('colAction'), align: 'right', mobileFullWidth: true, render: (o) => osAction(o) },
          ]}
        />
      </div>

      {/* Sync script instructions modal */}
      {showInstructions && (
        <div onClick={() => setShowInstructions(false)} style={{
          position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
        }}>
          <div onClick={(e) => e.stopPropagation()} style={{
            background: '#fff', borderRadius: 12, padding: 24,
            maxWidth: 600, width: '100%', maxHeight: '90vh', overflowY: 'auto',
            boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
          }}>
            <h3 style={{ margin: '0 0 12px 0' }}>📜 OS Image Sync Script</h3>
            <p style={{ fontSize: 13, color: '#475569' }}>
              {t('syncScriptIntro')}
            </p>
            <ol style={{ fontSize: 12, color: '#475569', lineHeight: 1.6 }}>
              <li>{t('syncStep1')}</li>
              <li>{t('syncStep2')}</li>
              <li>{t('syncStep3')}</li>
              <li>{t('syncStep4')}</li>
              <li>{t('syncStep5')}</li>
            </ol>
            <div style={{
              padding: 12, background: '#0f172a', borderRadius: 8,
              fontFamily: 'var(--font-mono)', fontSize: 12, color: '#fff',
              position: 'relative', marginTop: 12,
            }}>
              <code>curl -fsSL https://nodekpt.com/api/public/seller-iso-sync.sh | bash</code>
              <button onClick={copyScript} style={{
                position: 'absolute', top: 8, right: 8,
                background: '#334155', color: '#fff', border: 'none',
                padding: '4px 8px', borderRadius: 4, cursor: 'pointer',
                display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11,
              }}>
                <Copy size={10} /> Copy
              </button>
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 8 }}>
              {t('syncScriptSafe')}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button onClick={() => setShowInstructions(false)} className="btn btn-sm">{tc('close')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Windows Setup modal */}
      {showWindowsSetup && (
        <div onClick={() => setShowWindowsSetup(false)} style={{
          position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
        }}>
          <div onClick={(e) => e.stopPropagation()} style={{
            background: '#fff', borderRadius: 12, padding: 24,
            maxWidth: 680, width: '100%', maxHeight: '90vh', overflowY: 'auto',
            boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
          }}>
            <h3 style={{ margin: '0 0 8px 0' }}>{t('winSetupTitle')}</h3>
            <p style={{ fontSize: 13, color: '#475569', marginTop: 0 }}>
              {t.rich('winSetupIntro', { b: (c) => <strong>{c}</strong> })}
            </p>

            <div style={{
              padding: 12, background: '#fef3c7', border: '1px solid #fde68a',
              borderRadius: 8, fontSize: 12, color: '#92400e', marginTop: 12,
            }}>
              {t.rich('winEvalWarning', { b: (c) => <strong>{c}</strong> })}
            </div>

            <h4 style={{ fontSize: 14, marginTop: 16, marginBottom: 8 }}>{t('winStepsTitle')}</h4>
            <ol style={{ fontSize: 12, color: '#475569', lineHeight: 1.7, paddingLeft: 20, margin: 0 }}>
              <li>{t('winStep1')}</li>
              <li>{t('winStep2')}</li>
              <li>{t('winStep3a')}<code>autounattend.xml</code>{t('winStep3b')}</li>
              <li>{t('winStep4')}</li>
              <li>{t('winStep5')}</li>
              <li>{t('winStep6')}</li>
              <li>{t('winStep7')}</li>
              <li>{t('winStep8a')}<code>nodekpt-windows-2022</code></li>
            </ol>

            <h4 style={{ fontSize: 14, marginTop: 16, marginBottom: 8 }}>{t('howToRun')}</h4>
            <p style={{ fontSize: 12, color: '#475569', marginTop: 0 }}>
              {t.rich('howToRunDesc', { b: (c) => <strong>{c}</strong> })}
            </p>

            <div style={{
              padding: 12, background: '#0f172a', borderRadius: 8,
              fontFamily: 'var(--font-mono)', fontSize: 12, color: '#fff',
              position: 'relative', marginTop: 8,
            }}>
              <code style={{ wordBreak: 'break-all' }}>
                curl -fsSL https://nodekpt.com/api/public/seller-windows-2022-setup.sh | bash
              </code>
              <button onClick={() => {
                navigator.clipboard?.writeText('curl -fsSL https://nodekpt.com/api/public/seller-windows-2022-setup.sh | bash');
                addToast(t('cmdCopied'), 'success');
              }} style={{
                position: 'absolute', top: 8, right: 8,
                background: '#334155', color: '#fff', border: 'none',
                padding: '4px 8px', borderRadius: 4, cursor: 'pointer',
                display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11,
              }}>
                <Copy size={10} /> Copy
              </button>
            </div>

            <h4 style={{ fontSize: 14, marginTop: 16, marginBottom: 8 }}>{t('customization')}</h4>
            <p style={{ fontSize: 12, color: '#475569', marginTop: 0, marginBottom: 6 }}>
              {t('customizationDesc')}
            </p>
            <pre style={{
              fontSize: 11, background: '#f1f5f9', padding: 8, borderRadius: 6,
              overflowX: 'auto', margin: 0,
            }}>
{`# ${t('customStorage')}
STORAGE=mypool bash <(curl -fsSL https://nodekpt.com/api/public/seller-windows-2022-setup.sh)

# ${t('customDisk')}
DISK_GB=80 bash <(curl -fsSL https://...)

# ${t('customVmid')}
TEMPLATE_VMID=9998 bash <(curl -fsSL https://...)`}
            </pre>

            <h4 style={{ fontSize: 14, marginTop: 16, marginBottom: 8 }}>{t('monitoringTitle')}</h4>
            <ul style={{ fontSize: 12, color: '#475569', paddingLeft: 20, margin: 0 }}>
              <li>{t('monStep1')}</li>
              <li>{t('monStep2a')}<strong>Proxmox VNC console</strong>{t('monStep2b')}</li>
              <li>{t('monStep3')}</li>
              <li>{t('monStep4a')}<strong>Re-scan Node</strong>{t('monStep4b')}</li>
            </ul>

            <div style={{
              padding: 10, background: '#eff6ff', border: '1px solid #bfdbfe',
              borderRadius: 8, marginTop: 12, fontSize: 11, color: '#1e40af',
            }}>
              💡 <strong>{t('tipLabel')}</strong> {t('tipScreen')}<code>screen</code>{t('tipScreen2')}<code>tmux</code>{t('tipScreen3')}
              <pre style={{ marginTop: 4, marginBottom: 0, background: 'transparent', padding: 0, overflowX: 'auto' }}>
{`screen -S winsetup
bash <(curl -fsSL https://nodekpt.com/api/public/seller-windows-2022-setup.sh)
# ${t('tipDetach')}`}
              </pre>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button onClick={() => setShowWindowsSetup(false)} className="btn btn-sm">{tc('close')}</button>
            </div>
          </div>
        </div>
      )}

      {/* SSH access form modal */}
      {showSshForm && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
        }}>
          <EscapeToClose onClose={() => setShowSshForm(false)} />
          <form onClick={(e) => e.stopPropagation()} onSubmit={submitSsh} style={{
            background: '#fff', borderRadius: 12, padding: 24, maxWidth: 460, width: '100%',
            maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
          }}>
            <h3 style={{ margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: 6 }}>
              <KeyRound size={18} /> {t('sshFormTitle')}
            </h3>
            <p style={{ fontSize: 12, color: '#64748b', marginTop: 0 }}>
              {t('sshFormDesc')}
            </p>

            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <div style={{ flex: 2 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: '#475569' }}>User</label>
                <input value={sshForm.username} onChange={(e) => setSshForm((f) => ({ ...f, username: e.target.value }))}
                  style={{ width: '100%', padding: '7px 10px', border: '1px solid #cbd5e1', borderRadius: 6, fontSize: 13, boxSizing: 'border-box' }} placeholder="root" />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: '#475569' }}>Port</label>
                <input value={sshForm.port} onChange={(e) => setSshForm((f) => ({ ...f, port: e.target.value }))}
                  style={{ width: '100%', padding: '7px 10px', border: '1px solid #cbd5e1', borderRadius: 6, fontSize: 13, boxSizing: 'border-box' }} placeholder="22" />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
              {[
                { id: 'managed', label: 'NodeKPT-managed', recommended: true },
                { id: 'password', label: 'Password' },
                { id: 'key', label: 'Private Key' },
              ].map((m) => (
                <button type="button" key={m.id} onClick={() => { setSshForm((f) => ({ ...f, mode: m.id })); setProvisioned(null); }}
                  className="btn btn-sm" style={{
                    flex: 1, background: sshForm.mode === m.id ? '#0d9488' : '#f1f5f9',
                    color: sshForm.mode === m.id ? '#fff' : '#475569', border: 'none',
                    fontSize: 11, padding: '6px 4px',
                  }}>
                  {m.label}{m.recommended && ' ★'}
                </button>
              ))}
            </div>

            {sshForm.mode === 'managed' ? (
              !provisioned ? (
                <div style={{ marginBottom: 12, padding: 12, background: '#f0fdfa', borderRadius: 8, border: '1px solid #99f6e4', fontSize: 12, color: '#0f766e' }}>
                  {t.rich('managedRec', { b: (c) => <strong>{c}</strong> })}
                  <div style={{ marginTop: 8, fontSize: 11, color: '#475569' }}>
                    {t.rich('managedSteps', { b: (c) => <strong>{c}</strong> })}
                  </div>
                </div>
              ) : (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ padding: 10, background: '#ecfdf5', border: '1px solid #6ee7b7', borderRadius: 8, marginBottom: 10 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#065f46', marginBottom: 4 }}>{t('keypairCreatedShort')}</div>
                    <div style={{ fontSize: 11, color: '#475569', fontFamily: 'var(--font-mono)' }}>{provisioned.fingerprint}</div>
                  </div>
                  <label style={{ fontSize: 11, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
                    {t('installCmdLabel')}
                  </label>
                  <div style={{ position: 'relative', marginBottom: 8 }}>
                    <textarea readOnly value={provisioned.installCommand}
                      rows={5}
                      style={{ width: '100%', padding: '8px 10px', paddingRight: 78, border: '1px solid #cbd5e1', borderRadius: 6, fontFamily: 'var(--font-mono)', fontSize: 10, boxSizing: 'border-box', background: '#f8fafc' }} />
                    <button type="button" onClick={copyInstall}
                      style={{ position: 'absolute', top: 6, right: 6, padding: '4px 8px', background: copied ? '#10b981' : '#0d9488', color: '#fff', border: 'none', borderRadius: 4, fontSize: 11, cursor: 'pointer' }}>
                      {copied ? '✓ Copied' : 'Copy'}
                    </button>
                  </div>
                  <div style={{ fontSize: 11, color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', padding: 8, borderRadius: 6, marginBottom: 8 }}>
                    {t.rich('afterRun', { b: (c) => <strong>{c}</strong> })}
                  </div>
                </div>
              )
            ) : sshForm.mode === 'password' ? (
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: '#475569' }}>{t('passwordRoot')}</label>
                <input type="password" value={sshForm.password} onChange={(e) => setSshForm((f) => ({ ...f, password: e.target.value }))}
                  autoComplete="off" style={{ width: '100%', padding: '7px 10px', border: '1px solid #cbd5e1', borderRadius: 6, fontSize: 13, boxSizing: 'border-box' }} />
              </div>
            ) : (
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: '#475569' }}>{t('privateKeyPem')}</label>
                <textarea value={sshForm.privateKey} onChange={(e) => setSshForm((f) => ({ ...f, privateKey: e.target.value }))}
                  rows={5} placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                  style={{ width: '100%', padding: '7px 10px', border: '1px solid #cbd5e1', borderRadius: 6, fontFamily: 'var(--font-mono)', fontSize: 11, boxSizing: 'border-box' }} />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => { setShowSshForm(false); setProvisioned(null); }} className="btn btn-sm">
                {provisioned ? tc('close') : tc('cancel')}
              </button>
              {sshForm.mode === 'managed' && provisioned ? (
                <button type="button" disabled={verifying} onClick={verifySsh} className="btn btn-sm"
                  style={{ background: '#0d9488', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {verifying ? <><Loader2 size={14} className="spin" /> {t('verifying')}</> : t('verifySsh')}
                </button>
              ) : (
                <button type="submit" disabled={savingSsh} className="btn btn-sm"
                  style={{ background: '#0d9488', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {savingSsh ? <><Loader2 size={14} className="spin" /> {sshForm.mode === 'managed' ? t('generating') : t('verifyingForm')}</> : (sshForm.mode === 'managed' ? t('generateKey') : t('saveSsh'))}
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .spin { animation: spin 1s linear infinite; }
      `}</style>
    </>
  );
}
