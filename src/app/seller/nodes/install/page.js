'use client';

/**
 * Install Hypervisor — a guided wizard that installs Proxmox VE onto the
 * seller's own server over SSH, streaming the live console.
 *
 * Flow:
 *   connect form → preflight check → confirm (destructive) → live terminal
 *     → success (with control-panel URL) / failed (retry)
 *
 * The live log comes over a WebSocket (token issued by the API); on reconnect
 * we re-fetch a token and replay the persisted log so nothing is lost.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  HardDriveDownload, Server, KeyRound, Lock, ShieldAlert, CheckCircle2,
  AlertTriangle, XCircle, Terminal, Loader2, RotateCcw, Ban, ExternalLink,
  ChevronRight, Cpu, MemoryStick, HardDrive, Globe, History, Plus, Network, Copy, Check,
  Eye, EyeOff, Trash2, BookOpen,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/Toast';
import HetznerInstallGuide from '../../../components/HetznerInstallGuide';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const WS_BASE = API_BASE.replace(/^http/i, 'ws');

const EMPTY_FORM = {
  platform: 'PROXMOX',
  host: '',
  port: 22,
  sshUser: 'root',
  authMethod: 'key', // 'key' | 'password'
  privateKey: '',
  password: '',
  fqdn: '',
  ip: '',
  // Virtualizor
  email: '',
  license: '',
  // VirtFusion: what goes on the box + optional panel domain (Let's Encrypt)
  vfRole: 'allinone',
  vfDomain: '',
  // VM network: vmbr0 (public) is created by Proxmox automatically. vmbr1 is
  // an optional private NAT bridge — default off because most fresh installs
  // don't need it immediately and it's easy to add later.
  vmbr1Enabled: false,
  vmbr1Subnet: '10.0.0.0/24',
  vmbr1Gateway: '10.0.0.1',
  // NAT egress path for vmbr1 VMs: 'host' = Proxmox host iptables MASQUERADE
  // (free), 'chr' = install a MikroTik CHR router VM on its own public IP.
  vmbr1NatMode: 'host',
  // CHR mode fields (only used when vmbr1NatMode === 'chr').
  chrWanIp: '',        // dedicated public IPv4 in CIDR, e.g. 203.0.113.10/29
  chrWanGateway: '',   // upstream gateway for that IP
  chrVersion: '6.49.18',
  // Optional MAC for the CHR WAN NIC (net0 → vmbr0). Set only when the provider
  // binds the public IP to a specific MAC (e.g. Hetzner virtual / additional-IP
  // MAC); blank = Proxmox auto-generates one.
  chrWanMac: '',
  // CHR licensing is account-based (renew), not a pasted key: the CHR runs
  // `/system license renew account=… password=…` to pull an available license
  // from your MikroTik account onto its System ID. Optional.
  chrAccount: '',
  chrAccountPassword: '',
};

const STATUS_STYLE = {
  QUEUED:    { bg: '#e2e8f0', fg: '#475569', labelKey: 'statusQueued' },
  PREFLIGHT: { bg: '#dbeafe', fg: '#1e40af', labelKey: 'statusPreflight' },
  RUNNING:   { bg: '#ccfbf1', fg: '#0f766e', labelKey: 'statusRunning' },
  REBOOTING: { bg: '#fef3c7', fg: '#92400e', labelKey: 'statusRebooting' },
  SUCCESS:   { bg: '#d1fae5', fg: '#065f46', labelKey: 'statusSuccess' },
  FAILED:    { bg: '#fee2e2', fg: '#991b1b', labelKey: 'statusFailed' },
  CANCELLED: { bg: '#e2e8f0', fg: '#475569', labelKey: 'statusCancelled' },
};
const TERMINAL = new Set(['SUCCESS', 'FAILED', 'CANCELLED']);
const VF_ROLES = ['allinone', 'control', 'hypervisor'];

function StatusBadge({ status }) {
  const t = useTranslations('sellerNodeInstall');
  const s = STATUS_STYLE[status] || STATUS_STYLE.QUEUED;
  const spin = ['QUEUED', 'PREFLIGHT', 'RUNNING', 'REBOOTING'].includes(status);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700, background: s.bg, color: s.fg }}>
      {spin ? <Loader2 size={12} className="spin" /> : <span style={{ width: 7, height: 7, borderRadius: 999, background: s.fg }} />}
      {t(s.labelKey)}
    </span>
  );
}

function inferKind(line) {
  if (line.startsWith('› ')) return 'sys';
  if (line.startsWith('ERROR') || line.startsWith('[fail]') || line.startsWith('! ')) return 'err';
  return 'out';
}

const LINE_COLOR = { sys: '#5eead4', err: '#fca5a5', out: '#cbd5e1' };

export default function InstallHypervisorPage() {
  const { addToast } = useToast();
  const t = useTranslations('sellerNodeInstall');
  const [recipes, setRecipes] = useState([]);
  const [enabled, setEnabled] = useState(true);
  // Hydrate the form from any draft the visitor saved on the PUBLIC preview
  // page (/install-hypervisor) before registering. Only safe (non-secret)
  // fields are carried over; SSH password / private key are always re-entered
  // here. We use the lazy useState initializer so the read happens once.
  const [form, setForm] = useState(() => {
    if (typeof window === 'undefined') return EMPTY_FORM;
    try {
      const raw = sessionStorage.getItem('installHypervisorDraft');
      if (!raw) return EMPTY_FORM;
      const draft = JSON.parse(raw);
      // Discard stale drafts (>1h old) so a half-finished public-page visit
      // doesn't silently overwrite a fresh wizard load.
      if (draft.savedAt && Date.now() - draft.savedAt > 60 * 60_000) {
        sessionStorage.removeItem('installHypervisorDraft');
        return EMPTY_FORM;
      }
      sessionStorage.removeItem('installHypervisorDraft');
      return {
        ...EMPTY_FORM,
        platform: draft.platform || EMPTY_FORM.platform,
        host: draft.host || '',
        port: Number(draft.port) || EMPTY_FORM.port,
        sshUser: draft.sshUser || EMPTY_FORM.sshUser,
        fqdn: draft.fqdn || '',
        ip: draft.ip || '',
        vfRole: VF_ROLES.includes(draft.vfRole) ? draft.vfRole : EMPTY_FORM.vfRole,
        vfDomain: draft.vfDomain || '',
      };
    } catch {
      return EMPTY_FORM;
    }
  });
  const [preflight, setPreflight] = useState(null);
  const [checking, setChecking] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [starting, setStarting] = useState(false);

  // Unified storage state: one slider (localGb), one set of excluded sources,
  // one optional Mirror toggle. Everything else is derived from the inventory.
  const [storage, setStorage] = useState(null);
  const [storageOn, setStorageOn] = useState(true);
  const [storageLocalGb, setStorageLocalGb] = useState(0);
  const [excludedSources, setExcludedSources] = useState(new Set());
  const [mirror, setMirror] = useState(false);
  const [autoAdd, setAutoAdd] = useState(true);

  const [job, setJob] = useState(null);     // active/selected job
  const [lines, setLines] = useState([]);    // [{ kind, text }]
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  const wsRef = useRef(null);
  const termRef = useRef(null);
  const followRef = useRef(true);

  const view = job ? 'running' : 'form';

  // ---- data load ----
  const loadHistory = useCallback(async () => {
    try {
      const d = await api.get('/api/installer');
      setHistory(d.jobs || []);
    } catch { /* non-fatal */ }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const d = await api.get('/api/installer/recipes');
        setRecipes(d.recipes || []);
        setEnabled(d.enabled !== false);
      } catch { /* non-fatal */ }
    })();
    loadHistory();
  }, [loadHistory]);

  // ---- terminal autoscroll ----
  useEffect(() => {
    const el = termRef.current;
    if (el && followRef.current) el.scrollTop = el.scrollHeight;
  }, [lines]);

  function onTermScroll() {
    const el = termRef.current;
    if (!el) return;
    followRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
  }

  // ---- websocket ----
  const pushLine = useCallback((kind, text) => {
    setLines((prev) => [...prev, { kind, text }]);
  }, []);

  const closeWs = useCallback(() => {
    try { wsRef.current?.close(); } catch { /* noop */ }
    wsRef.current = null;
  }, []);

  const connectStream = useCallback((jobId, token, wsPath) => {
    closeWs();
    const url = `${WS_BASE}${wsPath}?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.t === 'replay') {
        const replayLines = (msg.log || '').split('\n').filter(Boolean).map((l) => ({ kind: inferKind(l), text: l }));
        setLines(replayLines);
        setJob((j) => (j ? { ...j, status: msg.status, currentStep: msg.currentStep, stepIndex: msg.stepIndex, totalSteps: msg.totalSteps } : j));
      } else if (msg.t === 'line') {
        pushLine(msg.kind || 'out', msg.kind === 'sys' ? `› ${msg.line}` : msg.line);
      } else if (msg.t === 'step') {
        setJob((j) => (j ? { ...j, currentStep: msg.label, stepIndex: msg.index, totalSteps: msg.total } : j));
      } else if (msg.t === 'status') {
        setJob((j) => (j ? { ...j, status: msg.status } : j));
      } else if (msg.t === 'done') {
        setJob((j) => (j ? {
          ...j,
          status: msg.status,
          // null = no panel on this box (VirtFusion hypervisor-only)
          accessUrl: msg.accessUrl !== undefined ? msg.accessUrl : j.accessUrl,
          hasPanelLogin: Boolean(msg.panelLogin || j.hasPanelLogin),
        } : j));
        if (msg.status === 'SUCCESS') addToast(t('installCompleted'), 'success');
        if (msg.status === 'FAILED') addToast(t('installFailedLog'), 'error');
        loadHistory();
        closeWs();
      } else if (msg.t === 'error') {
        pushLine('err', msg.message || t('streamError'));
      }
    };

    ws.onclose = () => {
      // Reconnect while the job is still in flight (token expiry, a network
      // blip, or the API restarting mid-install). Retry the token fetch a few
      // times so a short backend outage doesn't freeze the live console.
      const tryReconnect = (attempt) => {
        setJob((j) => {
          if (j && !TERMINAL.has(j.status)) {
            api.get(`/api/installer/${j.id}/stream-token`)
              .then((t) => connectStream(j.id, t.streamToken, t.wsPath))
              .catch(() => {
                if (attempt < 8) setTimeout(() => tryReconnect(attempt + 1), 4000);
              });
          }
          return j;
        });
      };
      tryReconnect(1);
    };
  }, [addToast, closeWs, loadHistory, pushLine, t]);

  useEffect(() => () => closeWs(), [closeWs]);

  // ---- actions ----
  function set(k, v) {
    setForm((f) => {
      const next = { ...f, [k]: v };
      // When the subnet changes, auto-suggest the gateway as the first usable
      // host address (network.X.X.1). User can override after.
      if (k === 'vmbr1Subnet') {
        const m = String(v).match(/^(\d{1,3}\.\d{1,3}\.\d{1,3})\.\d{1,3}\/\d{1,2}$/);
        if (m) next.vmbr1Gateway = `${m[1]}.1`;
      }
      return next;
    });
    setPreflight(null); setConfirm(false);
  }

  function credsPayload() {
    const base = { host: form.host.trim(), port: Number(form.port) || 22, sshUser: form.sshUser.trim() || 'root' };
    if (form.authMethod === 'key') base.privateKey = form.privateKey;
    else base.password = form.password;
    return base;
  }

  async function runPreflight() {
    if (!form.host.trim()) { addToast(t('errEnterHost'), 'error'); return; }
    if (form.authMethod === 'key' && !form.privateKey.trim()) { addToast(t('errPasteKey'), 'error'); return; }
    if (form.authMethod === 'password' && !form.password) { addToast(t('errEnterPassword'), 'error'); return; }
    setChecking(true);
    setPreflight(null);
    try {
      const result = await api.post('/api/installer/preflight', {
        platform: form.platform,
        ...(form.platform === 'VIRTFUSION' ? { role: form.vfRole } : {}),
        ...credsPayload(),
      });
      setPreflight(result);
      // Initialise the storage choice from what was detected on the box.
      const inv = result.storage?.inventory;
      setStorage(result.storage || null);
      // Defaults: include every source, no `local` carve-out (max local-lvm),
      // Mirror off. The user can tick devices off, drag the slider, or flip
      // Mirror — but the no-effort path produces the right answer.
      setStorageOn(Boolean(inv && (inv.sources || []).length > 0));
      setExcludedSources(new Set());
      setStorageLocalGb(0);
      setMirror(false);
      if (!result.reachable) addToast(t('errSshConnect'), 'error');
      else if (!result.ok) addToast(t('errPreflightBlocking'), 'error');
      else addToast(t('preflightPassed'), 'success');
    } catch (e) {
      addToast(e.message || t('preflightFailed'), 'error');
    } finally {
      setChecking(false);
    }
  }

  function storagePayload() {
    if (!storageOn || !storage?.inventory) return undefined;
    const inv = storage.inventory;
    const chosen = (inv.sources || []).filter((s) => !excludedSources.has(s.id));
    if (chosen.length === 0) return undefined;
    const pool = Math.floor(chosen.reduce((a, s) => a + (s.sizeGb || 0), 0));
    const localGb = Math.min(Math.max(0, Number(storageLocalGb) || 0), Math.max(0, pool - 1));
    const onlyBlock = chosen.every((s) => s.kind !== 'vg-free');
    return {
      mode: (mirror && inv.canMirror && onlyBlock) ? 'mirror' : 'pool',
      // Existing VG only when at least one vg-free source is included.
      ...(chosen.some((s) => s.kind === 'vg-free') ? { vg: inv.existingVg } : {}),
      sources: chosen.map((s) => ({ kind: s.kind, ref: s.ref })),
      localGb,
    };
  }

  async function startInstall() {
    const isVz = form.platform === 'VIRTUALIZOR';
    const isVf = form.platform === 'VIRTFUSION';
    if (isVz) {
      if (!form.email.trim()) { addToast(t('errVzEmail'), 'error'); return; }
    } else if (!isVf && !form.fqdn.trim()) { addToast(t('errFqdn'), 'error'); return; }
    setStarting(true);
    try {
      let params;
      if (isVf) {
        params = { role: form.vfRole, ...(form.vfDomain.trim() ? { domain: form.vfDomain.trim() } : {}) };
      } else if (isVz) {
        params = {
          email: form.email.trim(),
          ...(form.license.trim() ? { license: form.license.trim() } : {}),
          autoAddNode: autoAdd,
        };
      } else {
        const sp = storagePayload();
        const isChr = form.vmbr1NatMode === 'chr';
        const network = form.vmbr1Enabled ? {
          vmbr1: {
            enabled: true,
            subnet: form.vmbr1Subnet.trim(),
            gatewayIp: form.vmbr1Gateway.trim(),
            natMode: form.vmbr1NatMode,
            // Keep the legacy `nat` boolean so host-iptables installs are
            // unchanged; it's true only in host mode (CHR does NAT itself).
            nat: form.vmbr1NatMode === 'host',
            ...(isChr ? {
              chr: {
                wanIp: form.chrWanIp.trim(),
                wanGateway: form.chrWanGateway.trim(),
                version: form.chrVersion.trim() || '6.49.18',
                ...(form.chrWanMac.trim() ? { wanMac: form.chrWanMac.trim() } : {}),
                ...(form.chrAccount.trim() && form.chrAccountPassword ? {
                  account: form.chrAccount.trim(),
                  accountPassword: form.chrAccountPassword,
                } : {}),
              },
            } : {}),
          },
        } : undefined;
        params = {
          fqdn: form.fqdn.trim(),
          ...(form.ip.trim() ? { ip: form.ip.trim() } : {}),
          autoAddNode: autoAdd,
          ...(sp ? { storage: sp } : {}),
          ...(network ? { network } : {}),
        };
      }
      const body = { platform: form.platform, ...credsPayload(), params };
      const d = await api.post('/api/installer', body);
      setLines([]);
      followRef.current = true;
      setJob({ ...d.job, streamToken: d.streamToken, wsPath: d.wsPath });
      connectStream(d.job.id, d.streamToken, d.wsPath);
      loadHistory();
    } catch (e) {
      addToast(e.message || t('errStartInstall'), 'error');
    } finally {
      setStarting(false);
    }
  }

  async function openJob(j) {
    try {
      const d = await api.get(`/api/installer/${j.id}`);
      const replay = (d.job.log || '').split('\n').filter(Boolean).map((l) => ({ kind: inferKind(l), text: l }));
      setLines(replay);
      followRef.current = true;
      setJob({ ...d.job, streamToken: d.streamToken, wsPath: d.wsPath });
      if (!TERMINAL.has(d.job.status)) connectStream(d.job.id, d.streamToken, d.wsPath);
    } catch (e) {
      addToast(e.message || t('errLoadJob'), 'error');
    }
  }

  async function cancelJob() {
    if (!job) return;
    try {
      await api.post(`/api/installer/${job.id}/cancel`, {});
      setJob((j) => ({ ...j, status: 'CANCELLED' }));
      closeWs();
      loadHistory();
    } catch (e) {
      addToast(e.message || t('errCancel'), 'error');
    }
  }

  async function retryJob() {
    if (!job) return;
    const key = form.authMethod === 'key' ? form.privateKey : '';
    const pwd = form.authMethod === 'password' ? form.password : '';
    if (!key.trim() && !pwd) { addToast(t('errReenterCreds'), 'error'); setJob(null); return; }
    try {
      const body = form.authMethod === 'key' ? { privateKey: key } : { password: pwd };
      const d = await api.post(`/api/installer/${job.id}/retry`, body);
      setLines([]);
      followRef.current = true;
      setJob({ ...d.job, streamToken: d.streamToken, wsPath: d.wsPath });
      connectStream(d.job.id, d.streamToken, d.wsPath);
    } catch (e) {
      addToast(e.message || t('errRetry'), 'error');
    }
  }

  function newInstall() {
    closeWs();
    setJob(null);
    setLines([]);
    setPreflight(null);
    setConfirm(false);
  }

  // ===================================================================== UI
  return (
    <div style={{ maxWidth: 920, margin: '0 auto' }}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .spin { animation: spin 1s linear infinite; }
        .ih-card { background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:20px; margin-bottom:16px; }
        .ih-card h3 { margin:0 0 4px; font-size:15px; font-weight:700; color:#0f172a; display:flex; align-items:center; gap:8px; }
        .ih-card .sub { font-size:12.5px; color:#64748b; margin:0 0 16px; }
        .ih-label { display:block; font-size:12px; font-weight:600; color:#334155; margin:0 0 6px; }
        .ih-grid { display:grid; gap:14px; }
        .ih-grid > * { min-width: 0; }
        .ih-grid .form-input { width: 100%; }
        .ih-seg { display:inline-flex; border:1px solid #e2e8f0; border-radius:8px; overflow:hidden; }
        .ih-seg button { padding:8px 14px; font-size:13px; font-weight:600; border:0; background:#fff; color:#475569; cursor:pointer; display:inline-flex; align-items:center; gap:6px; }
        .ih-seg button.on { background:#0d9488; color:#fff; }
        .ih-row { display:flex; gap:8px; align-items:center; justify-content:space-between; padding:9px 0; border-bottom:1px solid #f1f5f9; font-size:13px; }
        .ih-row:last-child { border-bottom:0; }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 10 }}>
            <HardDriveDownload size={22} /> Install Hypervisor
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
            {t('pageSubtitle')}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowHistory((v) => !v)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <History size={15} /> {t('historyBtn')} {history.length ? `(${history.length})` : ''}
          </button>
          {view === 'running' && (
            <button className="btn btn-secondary btn-sm" onClick={newInstall} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Plus size={15} /> {t('newInstall')}
            </button>
          )}
        </div>
      </div>

      {!enabled && (
        <div className="ih-card" style={{ borderColor: '#fca5a5', background: '#fef2f2' }}>
          <h3 style={{ color: '#991b1b' }}><Ban size={16} /> {t('installerDisabled')}</h3>
          <p className="sub" style={{ margin: 0 }}>{t('installerDisabledDesc')}</p>
        </div>
      )}

      {showHistory && <HistoryList history={history} onOpen={openJob} activeId={job?.id} />}

      {view === 'form' ? (
        <>
        <HetznerInstallGuide />
        <FormView
          form={form} set={set} recipes={recipes} enabled={enabled}
          preflight={preflight} checking={checking} runPreflight={runPreflight}
          confirm={confirm} setConfirm={setConfirm} starting={starting} startInstall={startInstall}
          storageState={{
            detected: storage, on: storageOn, setOn: setStorageOn,
            localGb: storageLocalGb, setLocalGb: setStorageLocalGb,
            excluded: excludedSources, setExcluded: setExcludedSources,
            mirror, setMirror,
            autoAdd, setAutoAdd,
          }}
        />
        </>
      ) : (
        <RunView
          job={job} lines={lines} termRef={termRef} onTermScroll={onTermScroll}
          onCancel={cancelJob} onRetry={retryJob}
        />
      )}
    </div>
  );
}

// ----------------------------------------------------------------- Form view
function FormView({ form, set, recipes, enabled, preflight, checking, runPreflight, confirm, setConfirm, starting, startInstall, storageState }) {
  const t = useTranslations('sellerNodeInstall');
  const tc = useTranslations('common');
  const recipe = recipes.find((r) => r.platform === form.platform);
  // A rescue/live target can never host a real install — every downstream
  // control (storage, auto-add, Start) is meaningless there. One derived flag
  // gates them all and surfaces a single, unambiguous "go run installimage"
  // banner instead, so the user never sees an "empty disk" label they might
  // mistake for safety while sitting in rescue.
  const inRescue = Boolean(preflight?.reachable && (preflight.checks || []).some((c) => c.id === 'rescue' && c.level === 'fail'));
  const canStart = !inRescue && enabled && preflight && preflight.reachable && preflight.ok && confirm && (
    form.platform === 'VIRTUALIZOR' ? form.email.trim()
      : form.platform === 'VIRTFUSION' ? VF_ROLES.includes(form.vfRole)
        : form.fqdn.trim());

  return (
    <>
      {/* Platform */}
      <div className="ih-card">
        <h3><Server size={16} /> Platform</h3>
        <p className="sub">{t('platformSub')}</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 }}>
          <PlatformCard active={form.platform === 'PROXMOX'} title="Proxmox VE" sub={t('pveSub')} port={8006} onClick={() => set('platform', 'PROXMOX')} />
          <PlatformCard active={form.platform === 'VIRTUALIZOR'} title="Virtualizor" sub="AlmaLinux / Ubuntu (KVM)" port={4085} onClick={() => set('platform', 'VIRTUALIZOR')} />
          <PlatformCard active={form.platform === 'VIRTFUSION'} title="VirtFusion" sub="Debian / Ubuntu / Alma / Rocky" port={443} onClick={() => set('platform', 'VIRTFUSION')} />
          <PlatformCard title="SolusVM 2" sub={tc('comingSoon')} disabled />
        </div>
      </div>

      {/* Connection */}
      <div className="ih-card">
        <h3><Terminal size={16} /> {t('connTitle')}</h3>
        <p className="sub">{t('connSub')}</p>
        <div className="ih-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
          <div>
            <label className="ih-label">Host / IP</label>
            <input className="form-input" placeholder="203.0.113.10" value={form.host} onChange={(e) => set('host', e.target.value)} />
          </div>
          <div>
            <label className="ih-label">SSH port</label>
            <input className="form-input" type="number" value={form.port} onChange={(e) => set('port', e.target.value)} />
          </div>
          <div>
            <label className="ih-label">SSH user</label>
            <input className="form-input" value={form.sshUser} onChange={(e) => set('sshUser', e.target.value)} />
          </div>
        </div>

        {/* Authentication — full-width block, two tab buttons + input under */}
        <div style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '2px 10px', marginBottom: 8 }}>
            <label className="ih-label" style={{ margin: 0 }}>{t('authLabel')}</label>
            <span style={{ fontSize: 11.5, color: '#94a3b8' }}>{t('authHint')}</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0, marginBottom: 10, border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden' }}>
            {[
              { id: 'key', icon: <KeyRound size={15} />, label: 'SSH key' },
              { id: 'password', icon: <Lock size={15} />, label: 'Password' },
            ].map((opt, i) => {
              const active = form.authMethod === opt.id;
              return (
                <button
                  key={opt.id} type="button"
                  onClick={() => set('authMethod', opt.id)}
                  style={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    padding: '10px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                    background: active ? '#0d9488' : '#fff',
                    color: active ? '#fff' : '#475569',
                    border: 0,
                    borderLeft: i === 0 ? 0 : '1px solid #e2e8f0',
                    transition: 'background .15s ease',
                  }}
                >
                  {opt.icon} {opt.label}
                </button>
              );
            })}
          </div>

          {form.authMethod === 'key' ? (
            <textarea
              className="form-input" rows={6} spellCheck={false}
              placeholder={'-----BEGIN OPENSSH PRIVATE KEY-----\n...\n-----END OPENSSH PRIVATE KEY-----'}
              style={{ width: '100%', display: 'block', fontFamily: 'var(--font-mono)', fontSize: 12, lineHeight: 1.5, resize: 'vertical', minHeight: 140 }}
              value={form.privateKey} onChange={(e) => set('privateKey', e.target.value)}
            />
          ) : (
            <input
              className="form-input" type="password"
              placeholder="root password"
              style={{ width: '100%', display: 'block' }}
              value={form.password} onChange={(e) => set('password', e.target.value)}
            />
          )}
        </div>
      </div>

      {/* Proxmox config — only for Proxmox */}
      {form.platform === 'PROXMOX' && (
      <div className="ih-card">
        <h3><Globe size={16} /> {t('pveConfigTitle')}</h3>
        <p className="sub">{t('pveConfigSub')}</p>
        <div className="ih-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
          <div>
            <label className="ih-label">FQDN <span style={{ color: '#dc2626' }}>*</span></label>
            <input className="form-input" placeholder="pve01.example.com" value={form.fqdn} onChange={(e) => set('fqdn', e.target.value)} />
          </div>
          <div>
            <label className="ih-label">Primary IP <span style={{ color: '#94a3b8' }}>{t('optional')}</span></label>
            <input className="form-input" placeholder="auto-detect" value={form.ip} onChange={(e) => set('ip', e.target.value)} />
          </div>
        </div>
      </div>
      )}

      {/* Virtualizor config — only for Virtualizor */}
      {form.platform === 'VIRTUALIZOR' && (
      <div className="ih-card">
        <h3><Globe size={16} /> {t('vzConfigTitle')}</h3>
        <p className="sub">{t('vzConfigSub')}</p>
        <div className="ih-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
          <div>
            <label className="ih-label">License email <span style={{ color: '#dc2626' }}>*</span></label>
            <input className="form-input" placeholder="you@email.com" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </div>
          <div>
            <label className="ih-label">License key <span style={{ color: '#94a3b8' }}>{t('optional')}</span></label>
            <input className="form-input" placeholder="xxxxx-xxxxx-…" value={form.license} onChange={(e) => set('license', e.target.value)} />
          </div>
        </div>
        <p className="sub" style={{ marginTop: 10, marginBottom: 0 }}>{t('vzWarn')}</p>
      </div>
      )}

      {/* VirtFusion config — role + optional panel domain */}
      {form.platform === 'VIRTFUSION' && (
      <div className="ih-card">
        <h3><Globe size={16} /> {t('vfConfigTitle')}</h3>
        <p className="sub">{t('vfConfigSub')}</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          {[
            { id: 'allinone', title: t('vfRoleAllinone'), desc: t('vfRoleAllinoneDesc') },
            { id: 'control', title: t('vfRoleControl'), desc: t('vfRoleControlDesc') },
            { id: 'hypervisor', title: t('vfRoleHypervisor'), desc: t('vfRoleHypervisorDesc') },
          ].map((r) => {
            const active = form.vfRole === r.id;
            return (
              <button key={r.id} type="button" onClick={() => set('vfRole', r.id)}
                style={{
                  textAlign: 'left', cursor: 'pointer', borderRadius: 10, padding: '12px 14px',
                  border: `2px solid ${active ? '#0d9488' : '#e2e8f0'}`, background: active ? '#f0fdfa' : '#fff',
                }}>
                <div style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>{r.title}</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4, lineHeight: 1.5 }}>{r.desc}</div>
              </button>
            );
          })}
        </div>
        {form.vfRole !== 'hypervisor' && (
          <div style={{ marginTop: 14, maxWidth: 420 }}>
            <label className="ih-label">{t('vfDomainLabel')} <span style={{ color: '#94a3b8' }}>{t('optional')}</span></label>
            <input className="form-input" placeholder="cp.example.com" value={form.vfDomain} onChange={(e) => set('vfDomain', e.target.value)} />
            <p style={{ fontSize: 11.5, color: '#94a3b8', margin: '6px 2px 0', lineHeight: 1.5 }}>{t('vfDomainHint')}</p>
          </div>
        )}
        <p className="sub" style={{ marginTop: 12, marginBottom: 0 }}>⚠ {t('vfWarn')}</p>
        {/* New tab: keeps this half-filled form. */}
        <a href="/seller/nodes/virtfusion-guide" target="_blank" rel="noopener"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 10, fontSize: 12.5, fontWeight: 600, color: '#0f766e' }}>
          <BookOpen size={13} /> {t('vfGuideLink')} <ExternalLink size={12} />
        </a>
      </div>
      )}

      {/* VM network — Proxmox-only (vmbr1 NAT bridge). */}
      {form.platform === 'PROXMOX' && (
      <div className="ih-card">
        <h3><Network size={16} /> {t('vmNetTitle')}</h3>
        <p className="sub">
          {t.rich('vmNetSub', { b: (c) => <b>{c}</b> })}
        </p>

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, fontWeight: 600, color: '#0f172a', cursor: 'pointer' }}>
          <input type="checkbox" checked={form.vmbr1Enabled} onChange={(e) => set('vmbr1Enabled', e.target.checked)} style={{ marginTop: 2 }} />
          <span>
            {t('vmbr1CreateA')}<code>vmbr1</code>{t('vmbr1CreateB')}
            <span style={{ display: 'block', fontSize: 12, color: '#64748b', marginTop: 2, fontWeight: 400 }}>
              {t('vmbr1Hint')}
            </span>
          </span>
        </label>

        {form.vmbr1Enabled && (
          <div style={{ marginTop: 14, paddingLeft: 26 }}>
            <div className="ih-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
              <div>
                <label className="ih-label">{t('privSubnet')}</label>
                <input className="form-input" placeholder="10.0.0.0/24" value={form.vmbr1Subnet} onChange={(e) => set('vmbr1Subnet', e.target.value)} />
              </div>
              <div>
                <label className="ih-label">{t('gatewayIp')}</label>
                <input className="form-input" placeholder="10.0.0.1" value={form.vmbr1Gateway} onChange={(e) => set('vmbr1Gateway', e.target.value)} />
              </div>
            </div>
            {/* NAT egress mode — Host iptables (free) or MikroTik CHR router VM. */}
            <div style={{ marginTop: 14 }}>
              <label className="ih-label">{t('natModeLabel')}</label>
              <div className="ih-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginTop: 6 }}>
                {[
                  { v: 'host', title: t('natModeHost'), desc: t('natModeHostDesc') },
                  { v: 'chr', title: t('natModeChr'), desc: t('natModeChrDesc') },
                ].map((o) => {
                  const active = form.vmbr1NatMode === o.v;
                  return (
                    <button key={o.v} type="button" onClick={() => set('vmbr1NatMode', o.v)}
                      style={{ textAlign: 'left', padding: 12, borderRadius: 10, cursor: 'pointer',
                        background: active ? '#f0fdfa' : '#fff', border: `1.5px solid ${active ? '#0d9488' : '#e2e8f0'}` }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                        <span style={{ display: 'grid', placeItems: 'center', width: 16, height: 16, borderRadius: '50%', border: `1.5px solid ${active ? '#0d9488' : '#cbd5e1'}`, background: active ? '#0d9488' : '#fff' }}>
                          {active && <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff' }} />}
                        </span>
                        {o.title}
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 4, fontWeight: 400 }}>{o.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {form.vmbr1NatMode === 'chr' && (
              <div style={{ marginTop: 12, padding: 14, borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: 12.5, color: '#475569', marginBottom: 10, lineHeight: 1.5 }}>
                  {t('chrIntro')}
                </div>
                <div className="ih-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                  <div>
                    <label className="ih-label">{t('chrWanIp')} <span style={{ color: '#dc2626' }}>*</span></label>
                    <input className="form-input" placeholder="203.0.113.10/29" value={form.chrWanIp} onChange={(e) => set('chrWanIp', e.target.value)} />
                  </div>
                  <div>
                    <label className="ih-label">{t('chrWanGateway')} <span style={{ color: '#dc2626' }}>*</span></label>
                    <input className="form-input" placeholder="203.0.113.9" value={form.chrWanGateway} onChange={(e) => set('chrWanGateway', e.target.value)} />
                  </div>
                </div>
                <div className="ih-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', marginTop: 10 }}>
                  <div>
                    <label className="ih-label">{t('chrVersion')}</label>
                    <input className="form-input" placeholder="6.49.18" value={form.chrVersion} onChange={(e) => set('chrVersion', e.target.value)} />
                  </div>
                  <div>
                    <label className="ih-label">{t('chrWanMac')}</label>
                    <input className="form-input" placeholder="00:50:56:00:AB:CD" value={form.chrWanMac} onChange={(e) => set('chrWanMac', e.target.value)} />
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4, lineHeight: 1.5 }}>{t('chrWanMacHint')}</div>
                  </div>
                </div>
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed #e2e8f0' }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: '#0f172a' }}>{t('chrLicenseTitle')}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8', margin: '3px 0 8px', lineHeight: 1.5 }}>{t('chrLicenseHint')}</div>
                  <div className="ih-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                    <div>
                      <label className="ih-label">{t('chrAccount')}</label>
                      <input className="form-input" type="email" autoComplete="off" placeholder="you@example.com" value={form.chrAccount} onChange={(e) => set('chrAccount', e.target.value)} />
                    </div>
                    <div>
                      <label className="ih-label">{t('chrAccountPassword')}</label>
                      <input className="form-input" type="password" autoComplete="new-password" placeholder="••••••••" value={form.chrAccountPassword} onChange={(e) => set('chrAccountPassword', e.target.value)} />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Preflight */}
      <div className="ih-card">
        <h3><ShieldAlert size={16} /> {t('preflightTitle')}</h3>
        <p className="sub">{t('preflightSub')}</p>
        <button className="btn btn-secondary" onClick={runPreflight} disabled={checking} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          {checking ? <Loader2 size={15} className="spin" /> : <ShieldAlert size={15} />}
          {checking ? t('checking') : t('runPreflightBtn')}
        </button>
        {preflight && <PreflightResult result={preflight} />}
      </div>

      {/* In rescue / live: hide all install controls and explain what to do
          instead. Storage + Start would be misleading here (the whole machine
          gets wiped by installimage anyway, and "empty disk" would be read as
          a safety signal it isn't). */}
      {inRescue ? (
        <div className="ih-card" style={{ borderColor: '#fca5a5', background: '#fef2f2' }}>
          <h3 style={{ color: '#991b1b' }}><AlertTriangle size={16} /> {t('rescueTitle')}</h3>
          <p className="sub" style={{ color: '#991b1b', marginBottom: 12 }}>
            {t.rich('rescueDesc', { b: (c) => <b>{c}</b> })}
          </p>
          <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#7f1d1d', lineHeight: 1.7 }}>
            <li>{t.rich('rescueStep1', { b: (c) => <b>{c}</b> })}</li>
            <li>{t.rich('rescueStep2', { b: (c) => <b>{c}</b>, c: (ch) => <code>{ch}</code> })}</li>
            <li>{t('rescueStep3')}</li>
            <li>{t('rescueStep4')}</li>
          </ol>
        </div>
      ) : (
        <>
          {/* Storage + auto-add (only once we've seen the server) */}
          {form.platform === 'PROXMOX' && preflight && preflight.reachable && <StorageCard s={storageState} />}
          {preflight && preflight.reachable && (form.platform === 'VIRTFUSION' ? (
            <div className="ih-card">
              <h3><Server size={16} /> {t('vfNoAutoAddTitle')}</h3>
              <p className="sub" style={{ margin: 0 }}>{t('vfNoAutoAdd')}</p>
            </div>
          ) : <AutoAddCard s={storageState} host={form.host} />)}

          {/* Start */}
          <div className="ih-card" style={{ borderColor: '#fcd34d', background: '#fffbeb' }}>
            {/* Per platform: Proxmox swaps the kernel + reboots twice, Virtualizor once, VirtFusion never. */}
            <h3 style={{ color: '#92400e' }}><AlertTriangle size={16} /> {t(`reformatTitle${PLATFORM_SUFFIX[form.platform] || ''}`)}</h3>
            <p className="sub" style={{ color: '#92400e' }}>
              {t.rich(`reformatDesc${PLATFORM_SUFFIX[form.platform] || ''}`, { b: (c) => <b>{c}</b> })}
            </p>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: '#0f172a', cursor: 'pointer', marginBottom: 14 }}>
              <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} style={{ marginTop: 2, flexShrink: 0 }} />
              <span>{t.rich(`confirmCheck${PLATFORM_SUFFIX[form.platform] || ''}`, { b: (c) => <b>{c}</b>, host: form.host || t('targetServer') })}</span>
            </label>
            <button className="btn btn-primary" onClick={startInstall} disabled={!canStart || starting} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {starting ? <Loader2 size={15} className="spin" /> : <HardDriveDownload size={15} />}
              {t('startInstallBtn')}
            </button>
            {!preflight && <p style={{ fontSize: 12, color: '#92400e', margin: '10px 0 0' }}>{t('startHintPreflight')}</p>}
            {preflight && !preflight.ok && <p style={{ fontSize: 12, color: '#991b1b', margin: '10px 0 0' }}>{t('startHintBlocking')}</p>}
          </div>
        </>
      )}
    </>
  );
}

/** sellerNodeInstall key suffix for platform-specific texts (Proxmox uses the plain keys). */
const PLATFORM_SUFFIX = { VIRTUALIZOR: 'Vz', VIRTFUSION: 'Vf' };

function PlatformCard({ active, title, sub, port, disabled, onClick }) {
  return (
    <div onClick={disabled ? undefined : onClick} style={{
      border: `1.5px solid ${active ? '#0d9488' : '#e2e8f0'}`,
      background: active ? '#f0fdfa' : disabled ? '#f8fafc' : '#fff',
      borderRadius: 10, padding: '12px 14px', opacity: disabled ? 0.6 : 1,
      cursor: disabled || !onClick ? 'default' : 'pointer',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{title}</span>
        {active && <CheckCircle2 size={16} color="#0d9488" />}
      </div>
      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{sub}</div>
      {port && <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>Panel :{port}</div>}
    </div>
  );
}

function PreflightResult({ result }) {
  const t = useTranslations('sellerNodeInstall');
  const f = result.facts;
  const ICON = { pass: <CheckCircle2 size={15} color="#16a34a" />, warn: <AlertTriangle size={15} color="#d97706" />, fail: <XCircle size={15} color="#dc2626" /> };
  return (
    <div style={{ marginTop: 14, border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
      {f && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 12, fontSize: 12.5, color: '#475569' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Server size={14} /> {f.osName || `${f.osId} ${f.osVersion}`}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Cpu size={14} /> {f.arch}{f.cores ? ` · ${f.cores} ${t('cores')}` : ''}{f.cpuVirtCount > 0 ? ' · VT-x/AMD-V' : ` · ${t('noVirt')}`}</span>
          {f.ramMb != null && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><MemoryStick size={14} /> {(f.ramMb / 1024).toFixed(1)} GB</span>}
          {f.diskFreeGb != null && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><HardDrive size={14} /> {f.diskFreeGb} GB {t('free')}</span>}
        </div>
      )}
      {(() => {
        const checks = result.checks || [];
        // Rescue check overrides "OS = Debian 12" — in rescue the OS label
        // reflects the rescue image, not what's installed. Hide it so the
        // user doesn't see a green ✓ next to a red ✗ for the same fact.
        const rescued = checks.some((c) => c.id === 'rescue' && c.level === 'fail');
        return checks.filter((c) => !(rescued && c.id === 'os'));
      })().map((c, i) => (
        <div key={i} className="ih-row">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#0f172a', fontWeight: 600 }}>
            {ICON[c.level]} {c.label}
          </span>
          {c.detail && <span style={{ color: '#64748b', fontSize: 12, textAlign: 'right', maxWidth: 460 }}>{c.detail}</span>}
        </div>
      ))}
    </div>
  );
}


/**
 * Unified storage UX: one Inventory list + one slider + one optional Mirror
 * toggle. Replaces the old freevg / disk / combine / mirror tab maze — the
 * recipe figures out the LVM steps from whichever sources the user kept ticked.
 */
function StorageCard({ s }) {
  const t = useTranslations('sellerNodeInstall');
  const d = s.detected;
  const inv = d?.inventory;

  if (!inv || (inv.sources || []).length === 0) {
    return (
      <div className="ih-card">
        <h3><HardDrive size={16} /> {t('storageTitle')}</h3>
        <p className="sub">{t.rich('storageNothingFree', { c: (ch) => <code>{ch}</code> })}</p>
        {inv?.locked?.length > 0 && (
          <div style={{ fontSize: 12.5, color: '#475569', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
            {t('storageNoneUsable')}
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              {inv.locked.map((l, i) => (
                <li key={i}>/dev/{l.ref} ({l.sizeGb} GB) — {l.reason}</li>
              ))}
            </ul>
            <p style={{ margin: '8px 0 0' }}>{t.rich('storageFallback', { c: (ch) => <code>{ch}</code> })}</p>
          </div>
        )}
      </div>
    );
  }

  const sources = inv.sources;
  const chosen = sources.filter((src) => !s.excluded.has(src.id));
  const poolGb = Math.floor(chosen.reduce((a, src) => a + (src.sizeGb || 0), 0));
  const maxLocal = Math.max(0, poolGb - 1);
  const localGb = Math.min(Math.max(0, Number(s.localGb) || 0), maxLocal);
  const lvmGb = Math.max(0, poolGb - localGb);

  const onlyBlock = chosen.every((src) => src.kind !== 'vg-free') && chosen.length >= 2;
  const mirrorOffered = Boolean(inv.canMirror && onlyBlock);
  const isMirror = mirrorOffered && s.mirror;
  const effLvm = isMirror ? Math.floor(lvmGb / 2) : lvmGb;
  const effLocal = isMirror ? Math.floor(localGb / 2) : localGb;

  const toggle = (id) => {
    const next = new Set(s.excluded);
    if (next.has(id)) next.delete(id); else next.add(id);
    s.setExcluded(next);
    if (next.size !== s.excluded.size) {
      const newPool = Math.floor(sources.filter((src) => !next.has(src.id)).reduce((a, src) => a + (src.sizeGb || 0), 0));
      if ((Number(s.localGb) || 0) > newPool - 1) s.setLocalGb(Math.max(0, newPool - 1));
    }
  };

  return (
    <div className="ih-card">
      <h3><HardDrive size={16} /> Storage layout</h3>
      <p className="sub">
        {t.rich('storageSub', { c: (ch) => <code>{ch}</code> })}
      </p>

      <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 14 }}>
        {sources.map((src, i) => {
          const checked = !s.excluded.has(src.id);
          return (
            <label key={src.id} style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
              borderTop: i ? '1px solid #f1f5f9' : 0, cursor: 'pointer',
              background: checked ? '#fff' : '#f8fafc',
            }}>
              <input type="checkbox" checked={checked} onChange={() => toggle(src.id)} />
              <HardDrive size={14} color="#64748b" />
              <span style={{ fontSize: 13, fontWeight: 600, color: '#0f172a' }}>{src.label}</span>
              <span style={{ fontSize: 12, color: '#64748b' }}>{src.sizeGb} GB</span>
              <span style={{
                fontSize: 10, padding: '1px 6px', borderRadius: 4, fontWeight: 700,
                background: src.kind === 'vg-free' ? '#d1fae5' : src.kind === 'empty-disk' ? '#fef3c7' : '#dbeafe',
                color: src.kind === 'vg-free' ? '#065f46' : src.kind === 'empty-disk' ? '#92400e' : '#1e40af',
              }}>
                {src.kind === 'vg-free' ? t('badgeNoWipe') : src.kind === 'empty-disk' ? t('badgeWillWipe') : t('badgeEmptyPart')}
              </span>
              <span style={{ marginLeft: 'auto', fontSize: 11.5, color: '#94a3b8' }}>{src.note}</span>
            </label>
          );
        })}
      </div>

      {inv.locked?.length > 0 && (
        <details style={{ marginBottom: 14, fontSize: 12.5, color: '#64748b' }}>
          <summary style={{ cursor: 'pointer' }}>{t('storageWhyNotListed', { n: inv.locked.length })}</summary>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {inv.locked.map((l, i) => (
              <li key={i}>/dev/{l.ref} ({l.sizeGb} GB) — {l.reason}</li>
            ))}
          </ul>
        </details>
      )}

      {chosen.length === 0 ? (
        <p style={{ fontSize: 13, color: '#b91c1c' }}>{t('storageTickOne')}</p>
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
              {t('pool')}: {poolGb} GB{isMirror && <span style={{ color: '#dc2626', fontWeight: 600 }}> · {t('mirroredUsable', { gb: Math.floor(poolGb / 2) })}</span>}
            </span>
            <span style={{ fontSize: 12, color: '#64748b' }}>VG: {chosen.some((c) => c.kind === 'vg-free') ? inv.existingVg : inv.newVgName}</span>
          </div>

          <label className="ih-label">{t.rich('reserveLocal', { c: (ch) => <code>{ch}</code> })}</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <input type="range" min={0} max={maxLocal} value={localGb} onChange={(e) => s.setLocalGb(Number(e.target.value))} style={{ flex: 1 }} />
            <input type="number" min={0} max={maxLocal} value={localGb} onChange={(e) => s.setLocalGb(Number(e.target.value))} className="form-input" style={{ width: 110 }} />
            <span style={{ fontSize: 13, color: '#475569' }}>GB</span>
          </div>

          <div style={{ display: 'flex', gap: 3, marginTop: 12 }}>
            {localGb > 0 && (
              <div style={{ flex: localGb, height: 30, background: '#0ea5e9', borderRadius: '6px 0 0 6px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 11, fontWeight: 700, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}>
                local {isMirror ? `${effLocal}G` : `${localGb}G`}
              </div>
            )}
            <div style={{ flex: lvmGb || 0.0001, height: 30, background: '#0d9488', borderRadius: localGb > 0 ? '0 6px 6px 0' : 6, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 11, fontWeight: 700, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}>
              local-lvm {effLvm}G{isMirror ? ' · mirrored' : ''}
            </div>
          </div>

          <p style={{ fontSize: 12, color: '#64748b', margin: '8px 0 0' }}>
            {localGb === 0
              ? t.rich('poolWhole', { b: (c) => <b>{c}</b>, c: (ch) => <code>{ch}</code> })
              : t.rich('poolReserved', { b: (c) => <b>{c}</b>, gb: localGb })}
          </p>

          {mirrorOffered && (
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginTop: 14, padding: 10, borderRadius: 8, background: s.mirror ? '#fef2f2' : '#f8fafc', border: `1px solid ${s.mirror ? '#fca5a5' : '#e2e8f0'}`, cursor: 'pointer' }}>
              <input type="checkbox" checked={s.mirror} onChange={(e) => s.setMirror(e.target.checked)} style={{ marginTop: 2 }} />
              <span style={{ fontSize: 13, color: '#0f172a' }}>
                <b>{t('mirrorTitle')}</b>
                <span style={{ display: 'block', fontSize: 12, color: '#64748b', marginTop: 2 }}>
                  {t('mirrorHint', { gb: Math.floor(poolGb / 2) })}
                </span>
              </span>
            </label>
          )}

          {chosen.some((c) => c.kind === 'empty-disk') && (
            <p style={{ fontSize: 12, color: '#b91c1c', margin: '10px 0 0', display: 'flex', alignItems: 'flex-start', gap: 6 }}>
              <AlertTriangle size={13} style={{ marginTop: 2, flexShrink: 0 }} />
              {t('emptyDiskWarn', { disks: chosen.filter((c) => c.kind === 'empty-disk').map((c) => '/dev/' + c.ref).join(', ') })}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function AutoAddCard({ s, host }) {
  const t = useTranslations('sellerNodeInstall');
  return (
    <div className="ih-card">
      <h3><Server size={16} /> {t('autoAddTitle')}</h3>
      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: '#0f172a', cursor: 'pointer' }}>
        <input type="checkbox" checked={s.autoAdd} onChange={(e) => s.setAutoAdd(e.target.checked)} style={{ marginTop: 2 }} />
        <span>
          {t.rich('autoAddLabel', { b: (c) => <b>{c}</b>, host: host || t('thisServer') })}
          <span style={{ display: 'block', fontSize: 12, color: '#64748b', marginTop: 2 }}>
            {t.rich('autoAddHint', { b: (c) => <b>{c}</b> })}
          </span>
        </span>
      </label>
    </div>
  );
}

// ------------------------------------------------------------------ Run view
function RunView({ job, lines, termRef, onTermScroll, onCancel, onRetry }) {
  const t = useTranslations('sellerNodeInstall');
  const tc = useTranslations('common');
  const total = job.totalSteps || 10;
  const idx = (job.stepIndex || 0) + (TERMINAL.has(job.status) ? 0 : 1);
  const pct = job.status === 'SUCCESS' ? 100 : Math.min(100, Math.round((Math.min(idx, total) / total) * 100));
  const running = !TERMINAL.has(job.status);
  // null = no panel on this box (VirtFusion hypervisor-only); undefined = old job shape.
  const accessUrl = job.accessUrl !== undefined ? job.accessUrl : `https://${job.host}:8006`;

  return (
    <>
      <div className="ih-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <StatusBadge status={job.status} />
            <span style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{job.host}</span>
            <span style={{ fontSize: 12.5, color: '#64748b' }}>{job.platform}</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {running && (
              <button className="btn btn-secondary btn-sm" onClick={onCancel} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Ban size={14} /> {tc('cancel')}
              </button>
            )}
            {job.status === 'FAILED' && (
              <button className="btn btn-secondary btn-sm" onClick={onRetry} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <RotateCcw size={14} /> {t('retryBtn')}
              </button>
            )}
          </div>
        </div>

        {/* progress */}
        <div style={{ fontSize: 12.5, color: '#475569', marginBottom: 6, display: 'flex', justifyContent: 'space-between' }}>
          <span>{job.currentStep || t('preparing')}</span>
          {job.totalSteps ? <span>{t('step')} {Math.min((job.stepIndex || 0) + 1, job.totalSteps)}/{job.totalSteps}</span> : null}
        </div>
        <div style={{ height: 8, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
          <div style={{
            height: '100%', width: `${pct}%`,
            background: job.status === 'FAILED' ? '#dc2626' : job.status === 'SUCCESS' ? '#16a34a' : '#0d9488',
            transition: 'width .4s ease',
          }} />
        </div>
      </div>

      {/* success panel */}
      {job.status === 'SUCCESS' && job.platform === 'VIRTFUSION' && <VfSuccessCard job={job} accessUrl={accessUrl} />}
      {job.status === 'SUCCESS' && job.platform !== 'VIRTFUSION' && (
        <div className="ih-card" style={{ borderColor: '#86efac', background: '#f0fdf4' }}>
          <h3 style={{ color: '#065f46' }}><CheckCircle2 size={16} /> {t('successTitle')}</h3>
          <p className="sub" style={{ color: '#15803d' }}>{t('successSub')}</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a className="btn btn-primary btn-sm" href={accessUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ExternalLink size={14} /> {accessUrl}
            </a>
            <Link className="btn btn-secondary btn-sm" href="/seller/nodes" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {job.node ? t('viewNodes') : t('addAsNode')} <ChevronRight size={14} />
            </Link>
          </div>
          {job.node ? (
            <p style={{ fontSize: 12.5, color: '#15803d', margin: '12px 0 0', display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 size={14} /> {t.rich('addedAs', { b: (c) => <b>{c}</b>, name: job.node.name })}
              {job.node.healthOk === false ? t('healthPending') : t('readyToUse')}
            </p>
          ) : (
            <p style={{ fontSize: 12, color: '#15803d', margin: '12px 0 0' }}>
              {t.rich('nextManual', { b: (c) => <b>{c}</b> })}
            </p>
          )}
        </div>
      )}

      {/* MikroTik CHR config to paste (RouterOS 6.49 has no cloud-init) */}
      {job.chrConfig && <ChrConfigCard cfg={job.chrConfig} />}

      {/* terminal */}
      <div className="ih-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderBottom: '1px solid #1e293b', background: '#0b1220', color: '#94a3b8', fontSize: 12 }}>
          <Terminal size={14} /> Console
        </div>
        <div
          ref={termRef} onScroll={onTermScroll}
          style={{ background: '#0b1220', color: '#cbd5e1', fontFamily: 'var(--font-mono)', fontSize: 12.5, lineHeight: 1.6, padding: '12px 14px', height: 420, overflowY: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
        >
          {lines.length === 0 && <span style={{ color: '#475569' }}>{t('waitingOutput')}</span>}
          {lines.map((l, i) => (
            <div key={i} style={{ color: LINE_COLOR[l.kind] || '#cbd5e1' }}>{l.text}</div>
          ))}
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------ VirtFusion result + next steps
const VF_RICH = { c: (c) => <code>{c}</code>, b: (c) => <b>{c}</b> };

function VfSuccessCard({ job, accessUrl }) {
  const t = useTranslations('sellerNodeInstall');
  const { addToast } = useToast();
  const role = job.params?.role || 'allinone';
  const panel = role !== 'hypervisor';
  const [has, setHas] = useState(Boolean(job.hasPanelLogin));
  const [login, setLogin] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  useEffect(() => { setHas(Boolean(job.hasPanelLogin)); }, [job.hasPanelLogin]);

  async function toggleLogin() {
    if (login) { setLogin(null); return; }
    setBusy(true);
    try { setLogin(await api.get(`/api/installer/${job.id}/panel-login`)); }
    catch (e) { addToast(e.message || t('errLoadJob'), 'error'); }
    finally { setBusy(false); }
  }
  async function forgetLogin() {
    setBusy(true);
    try {
      await api.delete(`/api/installer/${job.id}/panel-login`);
      setLogin(null); setHas(false);
      addToast(t('vfForgot'), 'success');
    } catch (e) { addToast(e.message || t('errLoadJob'), 'error'); }
    finally { setBusy(false); }
  }
  function copy(value, key) {
    navigator.clipboard?.writeText(value).then(() => { setCopied(key); setTimeout(() => setCopied(''), 1500); }).catch(() => {});
  }

  const steps = panel
    ? [
      t('vfStepLicense'),
      role === 'allinone' ? t.rich('vfStepAddSelf', { ...VF_RICH, ip: job.host }) : t('vfStepAddOthers'),
      t('vfStepIp'),
      t('vfStepPackage'),
      t('vfStepToken'),
    ]
    : [t.rich('vfHvStepAdd', { ...VF_RICH, ip: job.host }), t('vfHvStepLimits'), t('vfHvStepSync')];

  return (
    <div className="ih-card" style={{ borderColor: '#86efac', background: '#f0fdf4' }}>
      <h3 style={{ color: '#065f46' }}><CheckCircle2 size={16} /> {t('vfSuccessTitle')}</h3>
      <p className="sub" style={{ color: '#15803d' }}>{panel ? t('vfSuccessSubPanel') : t('vfSuccessSubHv')}</p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {panel && accessUrl && (
          <a className="btn btn-primary btn-sm" href={accessUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ExternalLink size={14} /> {t('vfOpenPanel')} · {accessUrl.replace(/^https?:\/\//, '')}
          </a>
        )}
        <Link className="btn btn-secondary btn-sm" href="/seller/nodes" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {t('vfAddNode')} <ChevronRight size={14} />
        </Link>
      </div>

      {panel && (
        <div style={{ marginTop: 14, padding: 12, background: '#fff', border: '1px solid #bbf7d0', borderRadius: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 13, color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <KeyRound size={14} /> {t('vfLoginTitle')}
            </strong>
            {has && (
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={toggleLogin} disabled={busy} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {login ? <><EyeOff size={13} /> {t('vfHideLogin')}</> : <><Eye size={13} /> {t('vfShowLogin')}</>}
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={forgetLogin} disabled={busy} title={t('vfForgetLogin')} aria-label={t('vfForgetLogin')}>
                  <Trash2 size={13} />
                </button>
              </div>
            )}
          </div>
          {has ? (login && (
            <div style={{ marginTop: 10, display: 'grid', gap: 6 }}>
              {[['vfUser', login.username], ['vfPassword', login.password]].map(([k, v]) => (
                <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ width: 84, fontSize: 12, color: '#64748b' }}>{t(k)}</span>
                  <code style={{ flex: '1 1 180px', minWidth: 0, padding: '6px 8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, fontSize: 12.5, overflowWrap: 'anywhere' }}>{v}</code>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => copy(v, k)} aria-label={t('chrConfigCopy')} title={t('chrConfigCopy')}>
                    {copied === k ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                </div>
              ))}
            </div>
          )) : (
            <p style={{ margin: '8px 0 0', fontSize: 12, color: '#475569', lineHeight: 1.55 }}>{t.rich('vfNoLogin', VF_RICH)}</p>
          )}
          {has && <p style={{ margin: '10px 0 0', fontSize: 11.5, color: '#64748b', lineHeight: 1.55 }}>{t.rich('vfLoginNote', VF_RICH)}</p>}
        </div>
      )}

      <div style={{ marginTop: 14 }}>
        <strong style={{ fontSize: 13, color: '#065f46' }}>{t('vfNextTitle')}</strong>
        <ol style={{ margin: '6px 0 0', paddingLeft: 20, fontSize: 12.5, color: '#14532d', lineHeight: 1.65 }}>
          {steps.map((step, i) => <li key={i}>{step}</li>)}
        </ol>
        {/* New tab: this card holds the temporary admin login the guide's first step needs. */}
        <a href="/seller/nodes/virtfusion-guide" target="_blank" rel="noopener"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 10, fontSize: 12.5, fontWeight: 600, color: '#065f46' }}>
          <BookOpen size={13} /> {t('vfGuideLink')} <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}

// ------------------------------------------------- MikroTik CHR config to paste
function ChrConfigCard({ cfg }) {
  const t = useTranslations('sellerNodeInstall');
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cfg.rsc);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked — the user can still select the text manually */ }
  };
  return (
    <div className="ih-card" style={{ borderColor: '#fcd34d', background: '#fffbeb' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
        <h3 style={{ color: '#92400e', margin: 0 }}><Network size={16} /> {t('chrConfigTitle')}</h3>
        <button className="btn btn-secondary btn-sm" onClick={copy} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? t('chrConfigCopied') : t('chrConfigCopy')}
        </button>
      </div>
      <p className="sub" style={{ color: '#92400e', margin: '0 0 10px' }}>{t('chrConfigDesc')}</p>
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 12px', margin: '0 0 12px', fontSize: 12.5, color: '#92400e', lineHeight: 1.6 }}>
        {t.rich('chrConfigLoginNote', {
          b: (c) => <b>{c}</b>,
          code: (c) => <code style={{ color: '#0f172a' }}>{c}</code>,
        })}
      </div>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12.5, color: '#92400e', marginBottom: 10 }}>
        <span>{t('chrConfigApiUser')}: <code style={{ color: '#0f172a' }}>{cfg.apiUser}</code></span>
        {cfg.apiPassword && <span>{t('chrConfigApiPassword')}: <code style={{ color: '#0f172a' }}>{cfg.apiPassword}</code></span>}
        <span>{t('chrConfigWanIp')}: <code style={{ color: '#0f172a' }}>{cfg.wanIp}</code></span>
      </div>
      <pre style={{ margin: 0, background: '#0b1220', color: '#cbd5e1', fontFamily: 'var(--font-mono)', fontSize: 12.5, lineHeight: 1.6, padding: '12px 14px', borderRadius: 8, overflowX: 'auto', whiteSpace: 'pre' }}>{cfg.rsc}</pre>
      <p style={{ fontSize: 11.5, color: '#b45309', margin: '8px 0 0' }}>{t('chrConfigFileHint', { path: cfg.filePath })}</p>
    </div>
  );
}

// --------------------------------------------------------------- History list
function HistoryList({ history, onOpen, activeId }) {
  const t = useTranslations('sellerNodeInstall');
  if (!history.length) {
    return (
      <div className="ih-card">
        <p className="sub" style={{ margin: 0 }}>{t('noInstalls')}</p>
      </div>
    );
  }
  return (
    <div className="ih-card">
      <h3><History size={16} /> {t('recentInstalls')}</h3>
      <div style={{ marginTop: 6 }}>
        {history.map((j) => (
          <button key={j.id} onClick={() => onOpen(j)} style={{
            width: '100%', textAlign: 'left', border: 0, background: j.id === activeId ? '#f0fdfa' : 'transparent',
            borderBottom: '1px solid #f1f5f9', padding: '10px 6px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
          }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <StatusBadge status={j.status} />
              <span style={{ fontWeight: 600, color: '#0f172a', fontSize: 13 }}>{j.host}</span>
              <span style={{ fontSize: 12, color: '#94a3b8' }}>{j.platform}</span>
            </span>
            <span style={{ fontSize: 12, color: '#94a3b8' }}>{new Date(j.createdAt).toLocaleString()}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
