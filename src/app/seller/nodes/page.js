'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import {
  Plus, Pencil, Trash2, X, Stethoscope, Server, Cpu, MemoryStick,
  HardDrive, MapPin, Globe, KeyRound, Activity, RefreshCcw, Network, AlertTriangle,
  Wand2, CheckCircle2, XCircle, Clock, ChevronDown, ListChecks, Megaphone, PowerOff,
  Package, Monitor, Disc, ExternalLink, Plug, BookOpen,
  Search, RefreshCw, Copy, Check, Ellipsis, ArrowLeft, Users, Briefcase,
  UserPlus, Sparkles, Loader2, MonitorPlay, ShieldCheck, Terminal, Shield,
} from 'lucide-react';
import { RetireNodeModal, NotifyCustomersModal, RetirementBanner } from '../../components/NodeRetirement';
import { api } from '../../lib/api';
import { inventoryVmAddress } from '../../lib/vmAddress.mjs';
import useStatusLabel from '../../lib/useStatusLabel';
import { NODEKPT_EGRESS_V4, NODEKPT_EGRESS_V6 } from '../../lib/nodekptEgress';
import { LOW_IPV4 } from '../../lib/ipv4Plan';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import nodeStyles from '../../components/sellerNodes.module.css';
import { PageSkeleton } from '../../components/Skeleton';
import SellerVmCreate from '../../components/SellerVmCreate';
import SellerVmAssignModal from '../../components/SellerVmAssignModal';
import { OsIcon, osLabel } from '../../lib/osIcon';

// Rich-text tags for the long setup guides (i18n ns sellerNodes): <b>, <c> (code), <i>.
const RICH = { b: (c) => <strong>{c}</strong>, c: (c) => <code>{c}</code>, i: (c) => <em>{c}</em> };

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

function HealthBadge({ node }) {
  const t = useTranslations('sellerNodes');
  const pill = { display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 8px', fontSize: 11, fontWeight: 600, borderRadius: 999, whiteSpace: 'nowrap' };
  const dot = (c) => <span style={{ width: 7, height: 7, borderRadius: '50%', background: c, flexShrink: 0 }} />;
  if (!node.healthCheckedAt) {
    return <span style={{ ...pill, background: '#e2e8f0', color: '#475569' }}>{dot('#94a3b8')}{t('healthUnchecked')}</span>;
  }
  if (node.healthOk) {
    return (
      <span style={{ ...pill, background: '#d1fae5', color: '#065f46' }}
        title={t('healthLastCheck', { ago: timeAgo(node.healthCheckedAt, t) })}>{dot('#10b981')}{t('healthOk')}</span>
    );
  }
  return <span style={{ ...pill, background: '#fee2e2', color: '#991b1b' }} title={node.healthError || 'unknown'}>{dot('#ef4444')}{t('healthDown')}</span>;
}


export default function SellerNodesPage() {
  const t = useTranslations('sellerNodes');
  const tc = useTranslations('common');
  const [nodes, setNodes] = useState([]);
  const [routers, setRouters] = useState([]); // for MikroTik bind picker
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingNode, setEditingNode] = useState(null);
  const [storageNode, setStorageNode] = useState(null); // Virtualizor storage setup
  const [retireNode, setRetireNode] = useState(null);   // node being set up for retirement
  const [notify, setNotify] = useState(null);           // { node, template } — customer notice composer
  const [autoSetupNode, setAutoSetupNode] = useState(null); // Proxmox SSH auto-setup
  const [busyId, setBusyId] = useState(null);
  const { addToast, toastPromise } = useToast();
  const tw = useTranslations('sellerNodeWs');

  // List view
  const [nodeSearch, setNodeSearch] = useState('');
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const [copiedIp, setCopiedIp] = useState(null);
  // Workspace view. Kept in the URL (?node=&tab=) so a VM detail page can link back to the tab it came from.
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    function handleClickOutside(e) {
      if (!e.target.closest?.(`.${nodeStyles.dropdownWrap}`)) setOpenDropdownId(null);
    }
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const load = useCallback(async () => {
    try {
      const [nodeData, routerData] = await Promise.all([
        api.get('/api/seller/nodes'),
        // Routers list is non-critical — empty array if seller hasn't set up any.
        api.get('/api/seller/nat-routers').catch(() => ({ routers: [] })),
      ]);
      setNodes(nodeData.nodes || []);
      setRouters(routerData.routers || []);
    } catch (e) {
      addToast(e.message || t('loadFailed'), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast, t]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = new URLSearchParams(window.location.search);
      if (q.get('node')) {
        setSelectedNodeId(q.get('node'));
        if (WS_TABS.includes(q.get('tab'))) setActiveTab(q.get('tab'));
      }
      load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  function openWorkspace(id, tab = 'overview') {
    setSelectedNodeId(id);
    setActiveTab(tab);
    setOpenDropdownId(null);
    const url = new URL(window.location.href);
    if (id) { url.searchParams.set('node', id); url.searchParams.set('tab', tab); }
    else { url.searchParams.delete('node'); url.searchParams.delete('tab'); }
    window.history.replaceState(null, '', url);
  }

  async function handleSyncAll() {
    if (isSyncingAll || nodes.length === 0) return;
    setIsSyncingAll(true);
    try {
      const results = await Promise.allSettled(nodes.map((n) => api.post(`/api/seller/nodes/${n.id}/sync`)));
      // Same rule as a single sync: ok with warnings (nothing usable came back) is not a success.
      const failed = nodes.filter((n, i) => results[i].status === 'rejected' || !results[i].value?.ok || results[i].value?.warnings?.length);
      if (failed.length) addToast(tw('syncAllPartial', { ok: nodes.length - failed.length, total: nodes.length, names: failed.map((n) => n.name).join(', ') }), 'error');
      else addToast(tw('syncAllDone', { n: nodes.length }), 'success');
      await load();
    } finally {
      setIsSyncingAll(false);
    }
  }

  async function handleSync(node) {
    setBusyId(node.id);
    try {
      await toastPromise(
        api.post(`/api/seller/nodes/${node.id}/sync`),
        {
          loading: t('syncing', { name: node.name }),
          // A sync that worked but found nothing usable says why (sellerNodes.syncWarn_<code>).
          success: (r) => (r.ok && !r.warnings?.length)
            ? t('syncOk', { cpuUsed: r.node?.usedCpu ?? '-', cpuTotal: r.node?.totalCpu ?? '-', ramUsed: Math.round((r.node?.usedRamMb || 0)/1024), ramTotal: Math.round((r.node?.totalRamMb || 0)/1024) })
            : null,
          error: (e, r) => (r?.ok && r.warnings?.length
            ? (t.has(`syncWarn_${r.warnings[0]}`) ? t(`syncWarn_${r.warnings[0]}`) : t('syncFailed'))
            : (r?.error || e?.message || t('syncFailed'))),
        }
      );
      load();
    } catch { /* handled */ }
    finally { setBusyId(null); }
  }

  async function handleRecheck(node) {
    setBusyId(node.id);
    try {
      await toastPromise(
        api.post(`/api/seller/nodes/${node.id}/healthcheck`),
        {
          loading: t('checking', { name: node.name }),
          success: (r) => r.ok ? t('checkOk', { ms: r.latency }) : null,
          error: (e, r) => r?.error || r?.node?.healthError || e?.message || t('checkNoResponse'),
        }
      );
      load();
    } catch { /* handled */ }
    finally { setBusyId(null); }
  }

  async function handleDelete(node) {
    if (!confirm(t('deleteConfirm', { name: node.name }))) return;
    setBusyId(node.id);
    const leave = () => { if (String(selectedNodeId) === String(node.id)) openWorkspace(null); };
    try {
      await api.delete(`/api/seller/nodes/${node.id}`);
      addToast(t('deleted'), 'success');
      leave();
      load();
    } catch (e) {
      // Node punya VPS / paket aktif — server menolak dengan 409 + rincian.
      // Tawarkan force delete dengan pesan jelas tentang apa yang akan ikut
      // hilang. Tetap eksplisit — bukan otomatis cascade.
      if (e.code === 'NODE_HAS_DEPENDENTS' && e.details) {
        const { vpsInstances = 0, packages = 0 } = e.details;
        const lines = [
          t('deleteInUse', { name: node.name }),
          vpsInstances ? t('deleteInUseVps', { count: vpsInstances }) : null,
          packages ? t('deleteInUsePackages', { count: packages }) : null,
          '',
          t('deleteForceAsk'),
        ].filter(Boolean).join('\n');
        if (!confirm(lines)) { setBusyId(null); return; }
        try {
          await toastPromise(
            api.delete(`/api/seller/nodes/${node.id}?force=true`),
            { loading: t('forceDeleting'), success: t('forceDeleted'), error: (err) => t('failedWith', { error: err.message || 'unknown' }) },
          );
          leave();
          load();
        } catch { /* toast handles error */ }
      } else {
        addToast(t('deleteFailed', { error: e.message || 'unknown' }), 'error');
      }
    } finally { setBusyId(null); }
  }

  async function handleBindRouter(node, routerId) {
    setBusyId(node.id);
    try {
      const r = await api.put(`/api/seller/nodes/${node.id}/nat-router`, {
        natRouterId: routerId || null,
      });
      // VirtFusion: existing private-IP VPS get their forwards in the background (backfill.vps).
      const backfill = Number(r?.backfill?.vps) || 0;
      addToast(routerId ? (backfill > 0 ? t('routerBoundBackfill', { n: backfill }) : t('routerBound')) : t('routerUnbound'), 'success');
      load();
    } catch (e) {
      addToast(e.code === 'NAT_IP_IS_HOST_IP' ? t('natHostIpRefused', { ip: e.details?.ip || '' }) : (e.message || t('bindFailed')), 'error');
    } finally {
      setBusyId(null);
    }
  }

  const filteredNodes = nodes.filter((node) => {
    const q = nodeSearch.trim().toLowerCase();
    return !q || [node.name, node.hostname, node.cpuModel, node.location].some((x) => x && x.toLowerCase().includes(q));
  });

  if (loading) return <PageSkeleton />;

  // Node dialogs live here so both the list and the workspace can open them.
  const modals = (
    <>
      {editingNode && (
        <NodeEditModal
          node={editingNode}
          onClose={() => setEditingNode(null)}
          onSaved={() => { setEditingNode(null); load(); }}
        />
      )}
      {autoSetupNode && (
        <ProxmoxAutoSetupModal
          node={autoSetupNode}
          onClose={() => setAutoSetupNode(null)}
          onDone={() => { setAutoSetupNode(null); load(); }}
        />
      )}
      {storageNode && (
        <StorageSetupModal
          node={storageNode}
          onClose={() => setStorageNode(null)}
          onDone={() => { setStorageNode(null); load(); }}
        />
      )}
      {retireNode && (
        <RetireNodeModal
          node={retireNode}
          onClose={() => setRetireNode(null)}
          onDone={() => { setRetireNode(null); load(); }}
        />
      )}
      {notify && (
        <NotifyCustomersModal
          node={notify.node}
          defaultTemplate={notify.template}
          onClose={() => { setNotify(null); load(); }}
        />
      )}
    </>
  );

  const selectedNode = selectedNodeId ? nodes.find((n) => String(n.id) === String(selectedNodeId)) : null;
  if (selectedNode) {
    return (
      <>
        {modals}
        <NodeWorkspace
          key={selectedNode.id}
          node={selectedNode}
          routers={routers}
          busy={busyId === selectedNode.id}
          tab={activeTab}
          onTab={(tab) => openWorkspace(selectedNode.id, tab)}
          onBack={() => openWorkspace(null)}
          onSync={() => handleSync(selectedNode)}
          onRecheck={() => handleRecheck(selectedNode)}
          onEdit={() => setEditingNode(selectedNode)}
          onAutoSetup={() => setAutoSetupNode(selectedNode)}
          onStorage={() => setStorageNode(selectedNode)}
          onRetire={() => setRetireNode(selectedNode)}
          onNotify={(template) => setNotify({ node: selectedNode, template: template || 'maintenance' })}
          onDelete={() => handleDelete(selectedNode)}
          onBindRouter={(routerId) => handleBindRouter(selectedNode, routerId)}
          onRetirementChanged={load}
        />
      </>
    );
  }

  // ==========================================================================
  // VIEW 1: DAFTAR NODE HYPERVISOR (ULTRA-CLEAN LIST)
  // ==========================================================================
  return (
    <div className={nodeStyles.page}>
      <div className={nodeStyles.header}>
        <div>
          <h1 className={nodeStyles.title}>{t('title')}</h1>
          <p className={nodeStyles.subtitle}>{t('subtitle')}</p>
        </div>
        <div className={nodeStyles.headerControls}>
          <div className={nodeStyles.searchWrap}>
            <Search size={15} className={nodeStyles.searchIcon} />
            <input
              type="text"
              value={nodeSearch}
              onChange={(e) => setNodeSearch(e.target.value)}
              placeholder={tw('searchNodes')}
              aria-label={tw('searchNodes')}
              className={nodeStyles.searchInput}
            />
          </div>
          <button
            type="button"
            onClick={handleSyncAll}
            disabled={isSyncingAll || nodes.length === 0}
            className={nodeStyles.btnSync}
            title={tw('syncAllTitle')}
          >
            <RefreshCw size={14} className={isSyncingAll ? 'animate-spin' : ''} />
            {isSyncingAll ? tw('syncingAll') : tw('syncAll')}
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className={nodeStyles.btnAdd}
          >
            {showForm ? <X size={15} /> : <Plus size={15} />}
            {showForm ? tc('cancel') : t('addNode')}
          </button>
        </div>
      </div>

      {showForm && (
        <NodeForm
          mode="create"
          onCancel={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); load(); }}
        />
      )}

      {modals}

      {filteredNodes.length === 0 && !showForm ? (
        <div className={nodeStyles.tableCard}>
          <div className={nodeStyles.emptyState}>
            <div className={nodeStyles.emptyIcon}>
              <Server size={32} />
            </div>
            <div className={nodeStyles.emptyTitle}>{t('emptyTitle')}</div>
            <div className={nodeStyles.emptySubtitle}>{t('emptyDesc')}</div>
          </div>
        </div>
      ) : (
        <div className={nodeStyles.tableCard}>
          <div className={nodeStyles.tableHeader}>
            <div style={{ gridColumn: 'span 2' }}>{tw('colHostname')}</div>
            <div style={{ gridColumn: 'span 2' }}>{tw('colIp')}</div>
            <div style={{ gridColumn: 'span 3' }}>{tw('colCpu')}</div>
            <div style={{ gridColumn: 'span 1', textAlign: 'center' }}>{tw('colVms')}</div>
            <div style={{ gridColumn: 'span 2' }}>{tw('colRam')}</div>
            <div style={{ gridColumn: 'span 2', textAlign: 'right' }}>{tw('colAction')}</div>
          </div>
          <div className={nodeStyles.tableBody}>
            {filteredNodes.map((node) => (
              <NodeRow
                key={node.id}
                node={node}
                routers={routers}
                busy={busyId === node.id}
                isDropdownOpen={openDropdownId === node.id}
                onToggleDropdown={(e) => {
                  e?.stopPropagation();
                  setOpenDropdownId(openDropdownId === node.id ? null : node.id);
                }}
                copiedIp={copiedIp}
                onCopyIp={(ip, e) => {
                  e?.stopPropagation();
                  navigator.clipboard?.writeText(ip);
                  setCopiedIp(ip);
                  setTimeout(() => setCopiedIp(null), 2000);
                }}
                onManage={(n) => openWorkspace(n.id)}
                onManageTab={(n, tabKey) => openWorkspace(n.id, tabKey)}
                onEdit={() => setEditingNode(node)}
                onDelete={() => handleDelete(node)}
                onRecheck={() => handleRecheck(node)}
                onSync={() => handleSync(node)}
                onStorage={() => setStorageNode(node)}
                onAutoSetup={() => setAutoSetupNode(node)}
                onBindRouter={(routerId) => handleBindRouter(node, routerId)}
                onRetire={() => setRetireNode(node)}
                onNotify={(template) => setNotify({ node, template: template || 'maintenance' })}
                onRetirementChanged={load}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
// ============================================================================
// Node workspace (owner 2026-11-20: Hypervisor Manager design). Every number,
// row and button here comes from the real node APIs; nothing is sample data.
// ============================================================================
const WS_TABS = ['overview', 'vms', 'seller-vms', 'ipam', 'os'];
const VM_DOT = { RUNNING: '#10b981', STOPPED: '#ef4444' };
const IP_PILL = { FREE: 'statusPill', ALLOCATED: 'ipPillUsed', RESERVED: 'tabAlertBadge' };
const pctOf = (used, total) => (total > 0 ? Math.min(100, Math.round(((used || 0) * 100) / total)) : null);
const fillClass = (pct) => (pct >= 85 ? nodeStyles.statFillDanger : pct >= 65 ? nodeStyles.statFillWarning : nodeStyles.statFillNormal);
const toGb = (mb) => (mb ? Math.round((mb / 1024) * 10) / 10 : 0);
const vmIp = inventoryVmAddress;
const osBusy = (o) => o.buildStatus === 'QUEUED' || o.buildStatus === 'BUILDING';

function vmSpec(vm) {
  const os = vm.managedBy?.osTemplate || vm.sellerVm?.osTemplate;
  return [vm.cores ? `${vm.cores} vCPU` : null, vm.ramMb ? `${toGb(vm.ramMb)} GB RAM` : null, vm.diskGb ? `${vm.diskGb} GB` : null, `VMID ${vm.vmId}`, os ? osLabel(os) : null].filter(Boolean).join(' · ');
}

function StatCard({ Icon, label, pct, used, total, unit, foot }) {
  return (
    <div className={nodeStyles.statCard}>
      <div className={nodeStyles.statTop}>
        <span className={nodeStyles.statLabel}><Icon size={16} color="#059669" aria-hidden="true" /> {label}</span>
        <span className={`${nodeStyles.statPct} ${pct >= 85 ? nodeStyles.statPctHigh : ''}`}>{pct == null ? '—' : `${pct}%`}</span>
      </div>
      <div className={nodeStyles.statVal}>{pct == null ? '—' : used} <span className={nodeStyles.statTotal}>/ {pct == null ? '—' : total} {unit}</span></div>
      <div className={nodeStyles.statTrack}><div className={fillClass(pct || 0)} style={{ height: '100%', width: `${pct ? Math.max(pct, 2) : 0}%` }} /></div>
      <p className={nodeStyles.statFoot}>{foot}</p>
    </div>
  );
}

function CopyChip({ value, copied, onCopy, label }) {
  return (
    <span className={nodeStyles.ipBox}>
      <span>{value}</span>
      <button type="button" className={nodeStyles.btnCopy} onClick={() => onCopy(value)} aria-label={label} title={label}>
        {copied === value ? <Check size={13} color="#059669" aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
      </button>
    </span>
  );
}

function TableNote({ cols, children, error }) {
  return <tr><td colSpan={cols} className={error ? nodeStyles.tableNoteError : nodeStyles.tableNote} role={error ? 'alert' : undefined}>{children}</td></tr>;
}

function NodeWorkspace({ node, routers, busy, tab, onTab, onBack, onSync, onRecheck, onEdit, onAutoSetup, onStorage, onRetire, onNotify, onDelete, onBindRouter, onRetirementChanged }) {
  const tw = useTranslations('sellerNodeWs');
  const t = useTranslations('sellerNodes');
  const tv = useTranslations('sellerNodeVms');
  const ti = useTranslations('sellerNodeIpam');
  const to = useTranslations('sellerNodeOsImages');
  const sl = useStatusLabel();
  const locale = useLocale();
  const { addToast, toastPromise } = useToast();
  const isVf = node.type === 'VIRTFUSION';
  const isProxmox = node.type === 'PROXMOX';
  const retiring = node.retirement?.status === 'ACTIVE';
  const [copied, setCopied] = useState(null);
  const [vmState, setVmState] = useState({ loading: true, error: null, vms: [], schedules: {} });
  const [packages, setPackages] = useState([]);
  const [vmQuery, setVmQuery] = useState('');
  const [assignVm, setAssignVm] = useState(null);
  const [ipam, setIpam] = useState({ loading: true, error: null, blocks: [] });
  const [blockId, setBlockId] = useState(null);
  const [addrs, setAddrs] = useState({ loading: false, error: null, list: [] });
  const [ipQuery, setIpQuery] = useState('');
  const [ipFilter, setIpFilter] = useState('ALL');
  const [osState, setOsState] = useState({ loading: true, error: null, items: [], hasSsh: true, buildSupported: true, reason: null });
  const [osQuery, setOsQuery] = useState('');
  const [osFilter, setOsFilter] = useState('ALL');
  const [rescanning, setRescanning] = useState(false);
  const [buildingAll, setBuildingAll] = useState(false);

  const date = (d) => (d ? new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const fmtSched = (d) => new Date(d).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const fullPage = (sub) => `/seller/nodes/${node.id}/${sub}`;

  const loadVms = useCallback(async () => {
    try {
      const d = await api.get(`/api/seller/nodes/${node.id}/vms`);
      setVmState({ loading: false, error: null, vms: d.vms || [], schedules: d.schedules || {} });
    } catch (e) { setVmState({ loading: false, error: e.message || tv('loadError'), vms: [], schedules: {} }); }
  }, [node.id, tv]);
  // Refresh the monthly counter even when the inventory stays open overnight.
  useEffect(() => {
    if (!vmState.vms.some((vm) => vm.managedBy?.hourlyUsage)) return undefined;
    const now = new Date();
    const nextMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
    const timer = setTimeout(loadVms, Math.min(nextMonth - now.getTime() + 250, 2147483647));
    return () => clearTimeout(timer);
  }, [loadVms, vmState.vms]);
  const loadIpam = useCallback(async () => {
    try {
      const d = await api.get(`/api/seller/nodes/${node.id}/ipblocks`);
      const blocks = d.blocks || [];
      setIpam({ loading: false, error: null, blocks });
      setBlockId((cur) => (blocks.some((b) => b.id === cur) ? cur : blocks[0]?.id || null));
    } catch (e) { setIpam({ loading: false, error: e.message || ti('loadBlockError'), blocks: [] }); }
  }, [node.id, ti]);
  const loadAddrs = useCallback(async (id) => {
    if (!id) return;
    setAddrs((a) => ({ ...a, loading: true, error: null }));
    try {
      const d = await api.get(`/api/seller/ipblocks/${id}/addresses`);
      setAddrs({ loading: false, error: null, list: d.addresses || [] });
    } catch (e) { setAddrs({ loading: false, error: e.message || ti('loadIpError'), list: [] }); }
  }, [ti]);
  const loadOs = useCallback(async () => {
    try {
      const d = await api.get(`/api/seller/nodes/${node.id}/os-images`);
      setOsState({ loading: false, error: null, items: d.items || [], hasSsh: d.hasSsh !== false, buildSupported: d.buildSupported !== false, reason: d.buildUnsupportedReason || null });
    } catch (e) { setOsState((s) => ({ ...s, loading: false, error: e.message || to('loadError') })); }
  }, [node.id, to]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadVms(); loadOs();
      if (!isVf) loadIpam();
      api.get('/api/seller/packages').then((d) => setPackages(d.packages || d || [])).catch(() => {});
    }, 0);
    return () => clearTimeout(timer);
  }, [loadVms, loadOs, loadIpam, isVf]);
  useEffect(() => {
    const timer = setTimeout(() => loadAddrs(blockId), 0);
    return () => clearTimeout(timer);
  }, [blockId, loadAddrs]);
  // While a template is queued/building, poll so its status updates live (same as the OS images page).
  const osActive = osState.items.some(osBusy);
  useEffect(() => {
    if (!osActive) return undefined;
    const timer = setInterval(loadOs, 5000);
    return () => clearInterval(timer);
  }, [osActive, loadOs]);

  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied(null), 1500);
    } catch { addToast(tw('copyFailed'), 'error'); }
  }

  async function toggleReserve(a) {
    const next = a.status === 'RESERVED' ? 'FREE' : 'RESERVED';
    try {
      await api.patch(`/api/seller/ipaddresses/${a.id}`, { status: next });
      addToast(next === 'RESERVED' ? ti('ipReserved') : ti('ipReleased'), 'success');
      loadAddrs(blockId);
      loadIpam();
    } catch (e) { addToast(e.message || ti('genericError'), 'error'); }
  }

  async function buildOs(o) {
    try {
      await api.post(`/api/seller/nodes/${node.id}/os-images/${o.id}/build`);
      addToast(to('buildStarted', { name: o.name }), 'success');
      setOsState((s) => ({ ...s, items: s.items.map((x) => (x.id === o.id ? { ...x, buildStatus: 'QUEUED', buildError: null } : x)) }));
      loadOs();
    } catch (e) { addToast(e?.code === 'NO_SSH' ? tw('osNeedsSsh') : (e?.message || to('buildStartError')), 'error'); }
  }

  const missingBuildable = osState.items.filter((o) => !o.detected && o.buildable && !osBusy(o));
  async function buildAll() {
    setBuildingAll(true);
    const failed = [];
    for (const o of missingBuildable) {
      try { await api.post(`/api/seller/nodes/${node.id}/os-images/${o.id}/build`); }
      catch (e) { failed.push(`${o.name}: ${e.message}`); if (e?.code === 'NO_SSH') break; }
    }
    if (failed.length) addToast(tw('buildAllPartial', { ok: missingBuildable.length - failed.length, total: missingBuildable.length, error: failed[0] }), 'error');
    else addToast(tw('buildAllStarted', { n: missingBuildable.length }), 'success');
    await loadOs();
    setBuildingAll(false);
  }

  async function rescan() {
    setRescanning(true);
    try {
      await toastPromise(api.post(`/api/seller/nodes/${node.id}/sync-os-images`), {
        loading: to('rescanLoading'),
        success: (r) => (r.skipped ? null : to('syncDone', { detected: r.detected, total: r.total })),
        error: (e, r) => (r?.reason ? to('skipped', { reason: r.reason }) : (e?.message || to('syncFailed'))),
      });
      await loadOs();
    } catch { /* the toast already shows the error */ } finally { setRescanning(false); }
  }

  // ---- derived data ----
  const buyerVms = vmState.vms.filter((vm) => vm.managed);
  const sellerVms = vmState.vms.filter((vm) => !vm.managed);
  const q = vmQuery.trim().toLowerCase();
  const matchVm = (vm) => !q || [vm.name, vm.vmId, vmIp(vm), vm.managedBy?.buyer, vm.managedBy?.orderNumber].some((x) => x && String(x).toLowerCase().includes(q));
  const block = ipam.blocks.find((b) => b.id === blockId) || null;
  const iq = ipQuery.trim().toLowerCase();
  const shownIps = addrs.list.filter((a) => (ipFilter === 'ALL' || a.status === ipFilter) && (!iq || a.address.includes(iq) || (a.vpsInstance?.hostname || '').toLowerCase().includes(iq)));
  const osReady = osState.items.filter((o) => o.detected).length;
  const osMissing = osState.items.length - osReady;
  const osPct = osState.items.length ? Math.round((osReady * 100) / osState.items.length) : 0;
  const oq = osQuery.trim().toLowerCase();
  const shownOs = osState.items.filter((o) => (osFilter === 'ALL' || (osFilter === 'READY' ? o.detected : !o.detected)) && (!oq || [o.name, o.templateName, o.version, o.buildVmid].some((x) => x && String(x).toLowerCase().includes(oq))));
  const cpuPct = pctOf(node.usedCpu, node.totalCpu), ramPct = pctOf(node.usedRamMb, node.totalRamMb), diskPct = pctOf(node.usedDiskGb, node.totalDiskGb);
  const endpoint = `${node.hostname}${node.port ? `:${node.port}` : ''}`;
  const tabIcon = (key, Icon) => <Icon size={16} color={tab === key ? '#059669' : '#94a3b8'} aria-hidden="true" />;
  const vmCount = (n) => (vmState.loading || vmState.error ? null : <span className={nodeStyles.tabCountBadge}>{n}</span>);

  const searchBox = (value, set, placeholder) => (
    <div className={nodeStyles.searchWrap} style={{ width: 240 }}>
      <Search size={14} className={nodeStyles.searchIcon} aria-hidden="true" />
      <input type="search" value={value} onChange={(e) => set(e.target.value)} placeholder={placeholder} aria-label={placeholder} className={nodeStyles.searchInput} />
    </div>
  );
  const vmRows = (list, cols, render, emptyText) => {
    if (vmState.loading) return <TableNote cols={cols}>{tw('loading')}</TableNote>;
    if (vmState.error) return <TableNote cols={cols} error>{vmState.error}</TableNote>;
    if (list.length === 0) return <TableNote cols={cols}>{emptyText}</TableNote>;
    const shown = list.filter(matchVm);
    return shown.length ? shown.map(render) : <TableNote cols={cols}>{tw('noMatch', { q: vmQuery })}</TableNote>;
  };
  const vmName = (vm) => (
    <div className={nodeStyles.vmIdent}>
      <span className={nodeStyles.vmDot} style={{ background: VM_DOT[vm.status] || '#f59e0b' }} title={sl(vm.status)} />
      <div style={{ minWidth: 0 }}>
        <div className={nodeStyles.vmTitle}>
          <Link href={fullPage(`vms/${vm.vmId}`)} className={nodeStyles.vmName}>{vm.name}</Link>
          <span className={nodeStyles.vmStatus} style={{ color: VM_DOT[vm.status] || '#b45309' }}>{sl(vm.status)}</span>
          {vm.managedBy?.planName && <span className={nodeStyles.hypervisorTag} style={{ fontSize: 10 }}>{vm.managedBy.planName}</span>}
        </div>
        <p className={nodeStyles.vmSpec}>{vmSpec(vm)}</p>
      </div>
    </div>
  );
  const ipCell = (vm) => (vmIp(vm) ? <CopyChip value={vmIp(vm)} copied={copied} onCopy={copy} label={tw('copyIp')} /> : '—');

  return (
    <div className={nodeStyles.workspace}>
      <div className={nodeStyles.workspaceHeader}>
        <div>
          <button type="button" onClick={onBack} className={nodeStyles.workspaceBreadcrumb}><ArrowLeft size={14} aria-hidden="true" /> {tw('allNodes')}</button>
          <div className={nodeStyles.workspaceTitleWrap}>
            <h1 className={nodeStyles.workspaceTitle}>{tw('nodeTitle', { name: node.name })}</h1>
            <span className={nodeStyles.hypervisorTag}>{isVf ? 'VirtFusion' : node.type}</span>
            <span className={node.status === 'ACTIVE' ? nodeStyles.statusPill : `${nodeStyles.statusPill} ${nodeStyles.statusPillOffline}`}>
              <span className={nodeStyles.statusDotPulse} style={node.status === 'ACTIVE' ? undefined : { background: '#94a3b8' }} /> {sl(node.status)}
            </span>
            <span className={nodeStyles.workspaceIpChip}>{endpoint}</span>
          </div>
        </div>
        <div className={nodeStyles.workspaceActions}>
          <button type="button" onClick={onSync} disabled={busy} className={nodeStyles.btnSync}>
            <RefreshCw size={14} className={busy ? 'animate-spin' : ''} aria-hidden="true" /> {tw('syncNode')}
          </button>
          {isProxmox && (
            <Link href={fullPage('vms/create')} className={nodeStyles.btnAdd}>
              <Plus size={15} aria-hidden="true" /> {t('createVm')}
            </Link>
          )}
        </div>
      </div>

      <div className={nodeStyles.tabBarWrap}>
        <div className={nodeStyles.tabBar} role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'overview'} onClick={() => onTab('overview')} className={`${nodeStyles.tabButton} ${tab === 'overview' ? nodeStyles.tabButtonActive : ''}`}>
            {tabIcon('overview', Activity)} {tw('tabOverview')}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'vms'} onClick={() => onTab('vms')} className={`${nodeStyles.tabButton} ${tab === 'vms' ? nodeStyles.tabButtonActive : ''}`}>
            {tabIcon('vms', Users)} {tw('tabBuyerVms')} {vmCount(buyerVms.length)}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'seller-vms'} onClick={() => onTab('seller-vms')} className={`${nodeStyles.tabButton} ${tab === 'seller-vms' ? nodeStyles.tabButtonActive : ''}`}>
            {tabIcon('seller-vms', Briefcase)} {tw('tabSellerVms')} {vmCount(sellerVms.length)}
          </button>
          {isVf ? (
            <Link href={fullPage('ipv4')} className={nodeStyles.tabButton}>{tabIcon('ipam', Network)} {t('vfIpv4Btn')}</Link>
          ) : (
            <button type="button" role="tab" aria-selected={tab === 'ipam'} onClick={() => onTab('ipam')} className={`${nodeStyles.tabButton} ${tab === 'ipam' ? nodeStyles.tabButtonActive : ''}`}>
              {tabIcon('ipam', Network)} {tw('tabIpam')}
            </button>
          )}
          <button type="button" role="tab" aria-selected={tab === 'os'} onClick={() => onTab('os')} className={`${nodeStyles.tabButton} ${tab === 'os' ? nodeStyles.tabButtonActive : ''}`}>
            {tabIcon('os', Disc)} {tw('tabOs')}
            {!osState.loading && !osState.error && osMissing > 0 && <span className={nodeStyles.tabAlertBadge}>{tw('missingCount', { n: osMissing })}</span>}
          </button>
        </div>
      </div>

      {tab === 'overview' && (
        <div className={nodeStyles.wsStack}>
          <div className={nodeStyles.statsGrid}>
            <StatCard Icon={Cpu} label={tw('cpuUsage')} pct={cpuPct} used={node.usedCpu} total={node.totalCpu} unit={tw('coreUnit')}
              foot={node.cpuModel ? `${node.cpuSockets > 1 ? `${node.cpuSockets}× ` : ''}${node.cpuModel}` : '—'} />
            <StatCard Icon={MemoryStick} label={tw('ramUsage')} pct={ramPct} used={toGb(node.usedRamMb)} total={toGb(node.totalRamMb)} unit="GB"
              foot={ramPct == null ? '—' : tw('ramFree', { n: toGb((node.totalRamMb || 0) - (node.usedRamMb || 0)) })} />
            <StatCard Icon={HardDrive} label={tw('diskUsage')} pct={diskPct} used={node.usedDiskGb} total={node.totalDiskGb} unit="GB"
              foot={diskPct == null ? '—' : tw('diskFree', { n: (node.totalDiskGb || 0) - (node.usedDiskGb || 0) })} />
          </div>
          {cpuPct == null && ramPct == null && diskPct == null && (
            <p className={nodeStyles.wsNote}>
              {node.lastSyncAt ? t('syncedNoCapacity', { ago: timeAgo(node.lastSyncAt, t) }) : t.rich('notSynced', RICH)}
              {node.lastSyncAt && isVf && <span style={{ display: 'block', marginTop: 4 }}>{t.rich('vfNoCapacityHint', RICH)}</span>}
            </p>
          )}

          <div className={nodeStyles.overviewLowerGrid}>
            <div className={nodeStyles.nodeInfoCard}>
              <div>
                <h3 className={nodeStyles.cardSectionTitle}>{tw('infoTitle')}</h3>
                <p className={nodeStyles.cardSectionSub}>{tw('infoSub')}</p>
              </div>
              <table className={nodeStyles.infoTable}>
                <tbody>
                  <tr className={nodeStyles.infoTr}><td className={nodeStyles.infoTdLabel}>{tw('hypervisor')}</td><td className={nodeStyles.infoTdValue}>{isVf ? 'VirtFusion' : node.type}</td></tr>
                  <tr className={nodeStyles.infoTr}><td className={nodeStyles.infoTdLabel}>{tw('endpoint')}</td><td className={nodeStyles.infoTdValue}><CopyChip value={endpoint} copied={copied} onCopy={copy} label={tw('copyIp')} /></td></tr>
                  <tr className={nodeStyles.infoTr}><td className={nodeStyles.infoTdLabel}>{tw('location')}</td><td className={nodeStyles.infoTdValue}>{node.location || '—'}</td></tr>
                  <tr className={nodeStyles.infoTr}><td className={nodeStyles.infoTdLabel}>{tw('health')}</td><td className={nodeStyles.infoTdValue}><HealthBadge node={node} /></td></tr>
                  <tr className={nodeStyles.infoTr}><td className={nodeStyles.infoTdLabel}>{tw('services')}</td><td className={nodeStyles.infoTdValue}>{t('packagesCount', { count: node._count?.packages || 0 })} · {t('vpsCount', { count: node._count?.vpsInstances || 0 })}</td></tr>
                  <tr className={nodeStyles.infoTr}><td className={nodeStyles.infoTdLabel}>{tw('limits')}</td><td className={nodeStyles.infoTdValue}>{node.maxConcurrent ?? '—'} {t('concurrentUnit')} · {node.rateLimitPerMinute ?? '—'}{t('perMinute')}</td></tr>
                  <tr className={nodeStyles.infoTr}><td className={nodeStyles.infoTdLabel}>{tw('lastSync')}</td><td className={nodeStyles.infoTdValue}>{node.lastSyncAt ? timeAgo(node.lastSyncAt, t) : '—'}</td></tr>
                </tbody>
              </table>
              {!node.healthOk && node.healthError && <div className={nodeStyles.wsError} role="alert"><strong>Error:</strong> {node.healthError}</div>}
              {isVf && node.panelConfig && (
                <p className={nodeStyles.wsNote}>{t.rich('vfPanelLine', { ...RICH, group: node.panelConfig.groupName || `#${node.panelConfig.hypervisorGroupId}`, pkg: node.panelConfig.packageName || `#${node.panelConfig.packageId}` })}</p>
              )}
              {isVf && (<><VfIpv4Stock free={node.freeIpv4} /><VfNatGate node={node} /><p className={nodeStyles.wsNote}>{t('vfIpNote')}</p></>)}
              <NatRouterBinder node={node} routers={routers} busy={busy} onBind={onBindRouter} />
              <CredentialRotationBanner node={node} />
              {node.type === 'VMWARE' && <EsxiSetupChecklist node={node} />}
            </div>

            <div className={nodeStyles.quickActionsCard}>
              <div>
                <h3 className={nodeStyles.cardSectionTitle}>{tw('actionsTitle')}</h3>
                <p className={nodeStyles.cardSectionSub}>{tw('actionsSub')}</p>
              </div>
              <div className={nodeStyles.quickGrid}>
                <button type="button" onClick={onRecheck} disabled={busy} className={nodeStyles.btnQuick}><Stethoscope size={15} color="#059669" aria-hidden="true" /> {tw('checkConnection')}</button>
                {isProxmox && <button type="button" onClick={onAutoSetup} disabled={busy} className={nodeStyles.btnQuick}><Wand2 size={15} color="#059669" aria-hidden="true" /> {tw('autoSetup')}</button>}
                {node.type === 'VIRTUALIZOR' && <button type="button" onClick={onStorage} disabled={busy} className={nodeStyles.btnQuick}><HardDrive size={15} color="#059669" aria-hidden="true" /> {tw('storageSetup')}</button>}
                {isVf && (
                  <a href={`https://${node.hostname}${node.port && node.port !== 443 ? `:${node.port}` : ''}/admin`} target="_blank" rel="noopener noreferrer" className={nodeStyles.btnQuick}>
                    <ExternalLink size={15} color="#059669" aria-hidden="true" /> {t('vfOpenPanel')}
                  </a>
                )}
                <button type="button" onClick={onEdit} disabled={busy} className={nodeStyles.btnQuick}><Pencil size={15} color="#64748b" aria-hidden="true" /> {tw('editNode')}</button>
                {!retiring && <button type="button" onClick={() => onNotify('maintenance')} disabled={busy} className={nodeStyles.btnQuick}><Megaphone size={15} color="#64748b" aria-hidden="true" /> {t('notifyButton')}</button>}
              </div>
              <div className={nodeStyles.retireActionRow}>
                {!retiring && <button type="button" onClick={onRetire} disabled={busy} className={nodeStyles.btnRetireNode}><PowerOff size={14} aria-hidden="true" /> {t('retireButton')}</button>}
                <button type="button" onClick={onDelete} disabled={busy} className={nodeStyles.btnDeleteNode} aria-label={tw('deleteNode')} title={tw('deleteNode')}><Trash2 size={16} aria-hidden="true" /></button>
              </div>
              <RetirementBanner node={node} onChanged={onRetirementChanged} onNotify={onNotify} />
            </div>
          </div>
        </div>
      )}

      {tab === 'vms' && (
        <div className={nodeStyles.vmCard}>
          <div className={nodeStyles.vmHeader}>
            <div>
              <div className={nodeStyles.wsTitleRow}>
                <h2 className={nodeStyles.cardSectionTitle}>{tw('buyerVmsTitle')}</h2>
                {!vmState.loading && !vmState.error && <span className={nodeStyles.statusPill}>{tw('activeServices', { n: buyerVms.length })}</span>}
              </div>
              <p className={nodeStyles.cardSectionSub}>{tw.rich('buyerVmsSub', { ...RICH, node: node.name })}</p>
            </div>
            <div className={nodeStyles.wsTools}>
              {searchBox(vmQuery, setVmQuery, tw('searchBuyerVms'))}
              <button type="button" onClick={loadVms} className={nodeStyles.btnSync} aria-label={tw('refresh')} title={tw('refresh')}><RefreshCw size={14} aria-hidden="true" /></button>
              <Link href={fullPage('vms')} className={nodeStyles.btnSync}>{tw('fullInventory')}</Link>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className={nodeStyles.cleanTable}>
              <thead>
                <tr className={nodeStyles.cleanTheadTr}>
                  <th className={nodeStyles.cleanTh}>{tw('colServerPlan')}</th>
                  <th className={nodeStyles.cleanTh}>{tv('colNetwork')}</th>
                  <th className={nodeStyles.cleanTh}>{tw('colBuyerOrder')}</th>
                  <th className={nodeStyles.cleanTh}>{tw('colExpires')}</th>
                  <th className={nodeStyles.cleanTh} style={{ textAlign: 'right' }}>{tw('colAction')}</th>
                </tr>
              </thead>
              <tbody>
                {vmRows(buyerVms, 5, (vm) => (
                  <tr key={vm.vmId} className={nodeStyles.cleanTr}>
                    <td className={nodeStyles.cleanTd}>{vmName(vm)}</td>
                    <td className={nodeStyles.cleanTd}>{ipCell(vm)}</td>
                    <td className={nodeStyles.cleanTd}>
                      <div className={nodeStyles.buyerCell}>
                        <span><CheckCircle2 size={13} color="#059669" aria-hidden="true" /> {vm.managedBy?.buyer || tv('managed')}</span>
                        {vm.managedBy?.orderNumber && <Link href={`/seller/orders/${vm.managedBy.orderNumber}`} className={nodeStyles.orderLink}>{vm.managedBy.orderNumber}</Link>}
                      </div>
                    </td>
                    <td className={nodeStyles.cleanTd} style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>
                      {vm.managedBy?.hourlyUsage ? (
                        <div title={tw('hourlyUsageHint')}>
                          <strong>{tw('hourlyUsage', { hours: vm.managedBy.hourlyUsage.hoursThisMonth })}</strong>
                          <div style={{ marginTop: 4 }}>{tw('hourlyReset', { date: new Date(vm.managedBy.hourlyUsage.resetsAt).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }) })}</div>
                        </div>
                      ) : date(vm.managedBy?.expiresAt)}
                    </td>
                    <td className={nodeStyles.cleanTd} style={{ textAlign: 'right' }}><Link href={fullPage(`vms/${vm.vmId}`)} className={nodeStyles.btnManage}>{tw('manageVm')}</Link></td>
                  </tr>
                ), tw('noBuyerVms'))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'seller-vms' && (
        <div className={nodeStyles.wsStack}>
          <SellerVmCreate nodeId={node.id} onInventoryChange={loadVms} />
          <div className={nodeStyles.vmCard}>
            <div className={nodeStyles.vmHeader}>
              <div>
                <div className={nodeStyles.wsTitleRow}>
                  <h2 className={nodeStyles.cardSectionTitle}>{tw('sellerVmsTitle')}</h2>
                  {!vmState.loading && !vmState.error && <span className={nodeStyles.hypervisorTag}>{tw('internalCount', { n: sellerVms.length })}</span>}
                </div>
                <p className={nodeStyles.cardSectionSub}>{tw('sellerVmsSub')}</p>
              </div>
              <div className={nodeStyles.wsTools}>
                {searchBox(vmQuery, setVmQuery, tw('searchSellerVms'))}
                <button type="button" onClick={loadVms} className={nodeStyles.btnSync} aria-label={tw('refresh')} title={tw('refresh')}><RefreshCw size={14} aria-hidden="true" /></button>
                {isProxmox && <Link href={fullPage('vms/create')} className={nodeStyles.btnAdd}><Plus size={14} aria-hidden="true" /> {t('createVm')}</Link>}
              </div>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className={nodeStyles.cleanTable}>
                <thead>
                  <tr className={nodeStyles.cleanTheadTr}>
                    <th className={nodeStyles.cleanTh}>{tw('colServer')}</th>
                    <th className={nodeStyles.cleanTh}>{tv('colNetwork')}</th>
                    <th className={nodeStyles.cleanTh}>{tv('colNodekptStatus')}</th>
                    <th className={nodeStyles.cleanTh} style={{ textAlign: 'right' }}>{tw('colAction')}</th>
                  </tr>
                </thead>
                <tbody>
                  {vmRows(sellerVms, 4, (vm) => {
                    const sched = vmState.schedules[vm.vmId];
                    const scheduled = sched && ['PENDING', 'RUNNING'].includes(sched.status);
                    return (
                      <tr key={vm.vmId} className={nodeStyles.cleanTr}>
                        <td className={nodeStyles.cleanTd}>{vmName(vm)}</td>
                        <td className={nodeStyles.cleanTd}>{ipCell(vm)}</td>
                        <td className={nodeStyles.cleanTd}>
                          {scheduled ? (
                            <span className={nodeStyles.schedNote}><Clock size={12} aria-hidden="true" /> {sched.status === 'RUNNING' ? tv('schedRunning') : `${tv('schedFor', { buyer: sched.buyerEmail })} · ${fmtSched(sched.runAt)}`}</span>
                          ) : sched?.status === 'FAILED' ? (
                            <span className={nodeStyles.tabAlertBadge} title={sched.lastError || ''}>{tv('schedFailed')}</span>
                          ) : (
                            <span className={nodeStyles.tabCountBadge}>{tv('notAssigned')}</span>
                          )}
                        </td>
                        <td className={nodeStyles.cleanTd} style={{ textAlign: 'right' }}>
                          <div className={nodeStyles.rowActions}>
                            {!scheduled && (
                              <button type="button" onClick={() => setAssignVm(vm)} disabled={!!vm.sellerVm && !vm.sellerVm.canAssign} className={nodeStyles.btnAssign}>
                                <UserPlus size={13} aria-hidden="true" /> {tw('assign')}
                              </button>
                            )}
                            <Link href={fullPage(`vms/${vm.vmId}`)} className={nodeStyles.btnManage}>{tw('manageVm')}</Link>
                          </div>
                        </td>
                      </tr>
                    );
                  }, tw('noSellerVms'))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'ipam' && !isVf && (
        <div className={nodeStyles.ipamLayout}>
          <div className={nodeStyles.ipamSidebar}>
            <div className={nodeStyles.wsTitleRow} style={{ justifyContent: 'space-between' }}>
              <h3 className={nodeStyles.cardSectionTitle}>{tw('ipamTitle')}</h3>
              <Link href={fullPage('ipam')} className={nodeStyles.btnAdd} style={{ fontSize: 12, padding: '0.4rem 0.75rem' }}><Plus size={13} aria-hidden="true" /> {ti('addBlock')}</Link>
            </div>
            {ipam.loading ? <p className={nodeStyles.wsNote}>{tw('loading')}</p>
              : ipam.error ? <div className={nodeStyles.wsError} role="alert">{ipam.error}</div>
              : ipam.blocks.length === 0 ? <div className={nodeStyles.subnetCard}><strong>{ti('noBlocks')}</strong><p className={nodeStyles.wsNote}>{ti('noBlocksDesc')}</p></div>
              : ipam.blocks.map((b) => {
                const st = b.stats || {};
                const used = (st.usable || 0) - (st.FREE || 0);
                const pct = pctOf(used, st.usable);
                return (
                  <button type="button" key={b.id} onClick={() => setBlockId(b.id)} className={`${nodeStyles.subnetCard} ${b.id === blockId ? nodeStyles.subnetCardActive : ''}`} aria-pressed={b.id === blockId}>
                    <span className={nodeStyles.subnetTop}>
                      <span className={nodeStyles.subnetCidr}>{b.cidr}</span>
                      <span className={nodeStyles.hypervisorTag}>{b.kind === 'PUBLIC' ? tw('kindPublic') : 'NAT'}</span>
                    </span>
                    <span className={nodeStyles.subnetMeta}>GW: {b.gateway} · {b.bridge}{b.vlanTag ? ` · VLAN ${b.vlanTag}` : ''}</span>
                    <span className={nodeStyles.statTrack} style={{ height: 6 }}><span className={fillClass(pct || 0)} style={{ display: 'block', height: '100%', width: `${pct || 0}%` }} /></span>
                    <span className={nodeStyles.subnetStats}>
                      <span style={{ color: '#059669', fontWeight: 700 }}>{st.FREE || 0} {ti('statFree')}</span>
                      <span>{used} {ti('statUsed')} · {st.total || 0} {ti('statTotal')}</span>
                    </span>
                  </button>
                );
              })}
          </div>

          <div className={nodeStyles.ipamMain}>
            {block ? (
              <>
                <div className={nodeStyles.vmHeader}>
                  <div>
                    <h3 className={nodeStyles.cardSectionTitle} style={{ fontFamily: 'monospace' }}>{block.cidr}</h3>
                    <p className={nodeStyles.cardSectionSub}>{tw('blockMeta', { gateway: block.gateway, dns: block.dnsServers || '—' })}</p>
                  </div>
                  <div className={nodeStyles.wsTools}>
                    <button type="button" onClick={() => { loadAddrs(block.id); loadIpam(); }} className={nodeStyles.btnSync}><RefreshCw size={13} aria-hidden="true" /> {tw('refresh')}</button>
                    <Link href={fullPage('ipam')} className={nodeStyles.btnSync}>{tw('manageBlock')}</Link>
                  </div>
                </div>
                <div className={nodeStyles.ipFilterBar}>
                  {searchBox(ipQuery, setIpQuery, ti('searchIp'))}
                  <div className={nodeStyles.pillGroup}>
                    {['ALL', 'FREE', 'ALLOCATED', 'RESERVED'].map((st) => (
                      <button key={st} type="button" onClick={() => setIpFilter(st)} aria-pressed={ipFilter === st} className={`${nodeStyles.filterPill} ${ipFilter === st ? nodeStyles.filterPillActive : ''}`}>
                        {st === 'ALL' ? tw('all') : ti(`st_${st}`)}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table className={nodeStyles.cleanTable}>
                    <thead>
                      <tr className={nodeStyles.cleanTheadTr}>
                        <th className={nodeStyles.cleanTh}>{ti('colIp')}</th>
                        <th className={nodeStyles.cleanTh}>{tw('colStatus')}</th>
                        <th className={nodeStyles.cleanTh}>{ti('colUsedBy')}</th>
                        <th className={nodeStyles.cleanTh}>{ti('colNote')}</th>
                        <th className={nodeStyles.cleanTh} style={{ textAlign: 'right' }}>{ti('colAction')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {addrs.loading ? <TableNote cols={5}>{tw('loading')}</TableNote>
                        : addrs.error ? <TableNote cols={5} error>{addrs.error}</TableNote>
                        : shownIps.length === 0 ? <TableNote cols={5}>{ti('noIpMatch')}</TableNote>
                        : shownIps.slice(0, 500).map((a) => (
                          <tr key={a.id} className={nodeStyles.cleanTr}>
                            <td className={nodeStyles.cleanTd} style={{ fontFamily: 'monospace', fontWeight: 700 }}>{a.address}</td>
                            <td className={nodeStyles.cleanTd}><span className={nodeStyles[IP_PILL[a.status] || 'hypervisorTag']}>{ti(`st_${a.status}`)}</span></td>
                            <td className={nodeStyles.cleanTd} style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-secondary)' }}>
                              {a.vpsInstance ? (a.vpsInstance.hostname || a.vpsInstance.id.slice(0, 8)) : a.allocatedAt ? ti('cooldownSince', { date: new Date(a.releasedAt || a.allocatedAt).toLocaleString(locale) }) : '—'}
                            </td>
                            <td className={nodeStyles.cleanTd} style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{a.note || '—'}</td>
                            <td className={nodeStyles.cleanTd} style={{ textAlign: 'right' }}>
                              {a.status === 'ALLOCATED' || a.status === 'COOLDOWN' ? <span className={nodeStyles.wsMuted}>{ti('locked')}</span>
                                : a.status === 'EXCLUDED' ? <span className={nodeStyles.wsMuted}>{ti('autoExcluded')}</span>
                                : <button type="button" onClick={() => toggleReserve(a)} className={nodeStyles.btnAssign} style={{ fontSize: 11, padding: '3px 8px' }}>{a.status === 'RESERVED' ? ti('release') : ti('markReserved')}</button>}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                {shownIps.length > 500 && <p className={nodeStyles.wsNote}>{ti('showingRows', { n: shownIps.length })}</p>}
              </>
            ) : (
              <p className={nodeStyles.wsNote}>{ipam.loading ? tw('loading') : ti('noBlocksDesc')}</p>
            )}
          </div>
        </div>
      )}

      {tab === 'os' && (
        <div className={nodeStyles.wsStack}>
          {osState.error && <div className={nodeStyles.wsError} role="alert">{osState.error}</div>}
          <div className={nodeStyles.osCardsGrid}>
            <div className={nodeStyles.osReadinessCard}>
              <div className={nodeStyles.wsTitleRow} style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <span className={nodeStyles.wsLabel}>{tw('osReadiness')}</span>
                  <div className={nodeStyles.wsTitleRow} style={{ alignItems: 'baseline', marginTop: 4 }}>
                    <span className={nodeStyles.osBig}>{osPct}%</span>
                    <span className={nodeStyles.wsMuted}>{tw('osReadyOf', { ready: osReady, total: osState.items.length })}</span>
                  </div>
                </div>
                <span className={osMissing === 0 ? nodeStyles.statusPill : nodeStyles.tabAlertBadge}>{osMissing === 0 ? tw('osComplete') : tw('missingCount', { n: osMissing })}</span>
              </div>
              <div className={nodeStyles.statTrack}><div className={nodeStyles.statFillNormal} style={{ height: '100%', width: `${osPct}%` }} /></div>
              <span className={nodeStyles.wsMuted}>{osState.hasSsh ? tw('sshReady') : tw('sshMissing')}</span>
            </div>
            <button type="button" onClick={() => setOsFilter(osFilter === 'READY' ? 'ALL' : 'READY')} aria-pressed={osFilter === 'READY'} className={`${nodeStyles.osFilterCard} ${osFilter === 'READY' ? nodeStyles.osFilterCardActive : ''}`}>
              <span className={nodeStyles.wsLabel}><CheckCircle2 size={16} color="#059669" aria-hidden="true" /> {to('available')}</span>
              <span className={nodeStyles.osBig}>{osReady}</span>
            </button>
            <button type="button" onClick={() => setOsFilter(osFilter === 'MISSING' ? 'ALL' : 'MISSING')} aria-pressed={osFilter === 'MISSING'} className={`${nodeStyles.osFilterCard} ${nodeStyles.osFilterCardWarning} ${osFilter === 'MISSING' ? nodeStyles.osFilterCardWarningActive : ''}`}>
              <span className={nodeStyles.wsLabel}><AlertTriangle size={16} color="#d97706" aria-hidden="true" /> {tw('notBuilt')}</span>
              <span className={nodeStyles.osBig} style={{ color: '#b45309' }}>{osMissing}</span>
            </button>
          </div>

          {!osState.buildSupported && <p className={nodeStyles.wsNote}>{osState.reason || to('buildUnavailable')}</p>}
          {osState.buildSupported && missingBuildable.length > 0 && osState.hasSsh && (
            <div className={nodeStyles.osMissingAlert}>
              <div className={nodeStyles.wsTitleRow}>
                <AlertTriangle size={18} color="#d97706" style={{ flexShrink: 0 }} aria-hidden="true" />
                <span>{tw.rich('osMissingAlert', { ...RICH, n: missingBuildable.length, node: node.name })}</span>
              </div>
              <button type="button" onClick={buildAll} disabled={buildingAll} className={nodeStyles.btnBuildAll}>
                {buildingAll ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Wand2 size={13} aria-hidden="true" />} {tw('buildAll', { n: missingBuildable.length })}
              </button>
            </div>
          )}

          <div className={nodeStyles.vmCard}>
            <div className={nodeStyles.vmHeader}>
              <div>
                <h3 className={nodeStyles.cardSectionTitle}>{tw('osTitle')}</h3>
                <p className={nodeStyles.cardSectionSub}>{tw('osSub')}</p>
              </div>
              <div className={nodeStyles.wsTools}>
                <Link href={fullPage('os-images')} className={nodeStyles.btnSync}><ShieldCheck size={14} aria-hidden="true" /> {tw('sshSetup')}</Link>
                <button type="button" onClick={rescan} disabled={rescanning} className={nodeStyles.btnAdd}>
                  <RefreshCw size={14} className={rescanning ? 'animate-spin' : ''} aria-hidden="true" /> {to('rescan')}
                </button>
              </div>
            </div>
            <div className={nodeStyles.ipFilterBar}>
              {searchBox(osQuery, setOsQuery, tw('searchOs'))}
              <div className={nodeStyles.pillGroup}>
                {[['ALL', tw('all')], ['READY', to('available')], ['MISSING', to('missing')]].map(([key, label]) => (
                  <button key={key} type="button" onClick={() => setOsFilter(key)} aria-pressed={osFilter === key} className={`${nodeStyles.filterPill} ${osFilter === key ? nodeStyles.filterPillActive : ''}`}>{label}</button>
                ))}
              </div>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className={nodeStyles.cleanTable}>
                <thead>
                  <tr className={nodeStyles.cleanTheadTr}>
                    <th className={nodeStyles.cleanTh}>{tw('colOs')}</th>
                    <th className={nodeStyles.cleanTh}>{to('colTemplate')}</th>
                    <th className={nodeStyles.cleanTh}>{tw('colStatus')}</th>
                    <th className={nodeStyles.cleanTh}>{to('colLastCheck')}</th>
                    <th className={nodeStyles.cleanTh} style={{ textAlign: 'right' }}>{to('colAction')}</th>
                  </tr>
                </thead>
                <tbody>
                  {osState.loading ? <TableNote cols={5}>{tw('loading')}</TableNote>
                    : shownOs.length === 0 ? <TableNote cols={5}>{osState.items.length ? tw('noMatch', { q: osQuery }) : tw('noOs')}</TableNote>
                    : shownOs.map((o) => (
                      <tr key={o.id} className={nodeStyles.cleanTr}>
                        <td className={nodeStyles.cleanTd}>
                          <div className={nodeStyles.wsTitleRow}>
                            <span className={nodeStyles.osIconBox}><OsIcon os={o.slug || o.name} size={18} /></span>
                            <div>
                              <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{o.name}</div>
                              {o.version && <div className={nodeStyles.wsMuted}>{o.version}</div>}
                            </div>
                          </div>
                        </td>
                        <td className={nodeStyles.cleanTd}>
                          <div style={{ fontFamily: 'monospace', fontSize: 12 }}>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{o.detectedAs || o.templateName || '—'}</div>
                            {o.buildVmid && <div className={nodeStyles.wsMuted}>VMID {o.buildVmid}</div>}
                          </div>
                        </td>
                        <td className={nodeStyles.cleanTd}>
                          {osBusy(o) ? <span className={nodeStyles.ipPillUsed}><Loader2 size={11} className="animate-spin" aria-hidden="true" /> {o.buildStatus === 'QUEUED' ? to('queued') : to('building2')}</span>
                            : o.detected ? <span className={nodeStyles.statusPill}>{to('available')}</span>
                            : o.buildStatus === 'FAILED' ? <span className={nodeStyles.tabAlertBadge} title={o.buildError || ''}>{to('failed')}</span>
                            : <span className={nodeStyles.tabAlertBadge}>{to('missing')}</span>}
                        </td>
                        <td className={nodeStyles.cleanTd} style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{o.lastCheckAt ? timeAgo(o.lastCheckAt, t) : to('never')}</td>
                        <td className={nodeStyles.cleanTd} style={{ textAlign: 'right' }}>
                          {!osState.buildSupported || osBusy(o) ? <span className={nodeStyles.wsMuted}>—</span>
                            : !o.buildable ? (o.detected ? null : <Link href={fullPage('os-images')} className={nodeStyles.btnSync} style={{ fontSize: 11, padding: '4px 10px' }}>{tw('openSetup')}</Link>)
                            : !osState.hasSsh ? <Link href={fullPage('os-images')} className={nodeStyles.btnSync} style={{ fontSize: 11, padding: '4px 10px' }}>{to('addSshBtn')}</Link>
                            : (
                              <button type="button" onClick={() => buildOs(o)} title={o.buildError || ''} className={o.detected ? nodeStyles.btnSync : nodeStyles.btnAdd} style={{ fontSize: 11, padding: '4px 10px' }}>
                                {o.detected ? <><RefreshCw size={12} aria-hidden="true" /> {tw('rebuild')}</> : <><Wand2 size={12} aria-hidden="true" /> {o.buildStatus === 'FAILED' ? to('retry') : tw('build')}</>}
                              </button>
                            )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {assignVm && (
        <SellerVmAssignModal vm={assignVm} nodeId={node.id} packages={packages} onClose={() => setAssignVm(null)}
          onDone={() => { setAssignVm(null); loadVms(); }} addToast={addToast} />
      )}
    </div>
  );
}

// ============================================================================
// NodeCard
// ============================================================================
function NatRouterBinder({ node, routers, busy, onBind }) {
  const t = useTranslations('sellerNodes');
  // Three states:
  //   - bound to existing router       → show name + unbind
  //   - bound but router missing       → show warning (router was deleted)
  //   - no router bound                → picker (or hint if no routers exist)
  // VirtFusion: a router is optional (only private IP blocks need one), so its texts differ.
  const vf = node.type === 'VIRTFUSION';
  const current = node.natRouterId
    ? routers.find((r) => r.id === node.natRouterId)
    : null;

  if (current) {
    return (
      <div style={{
        background: '#ecfdf5', border: '1px solid #6ee7b7', borderRadius: 8,
        padding: '8px 10px', fontSize: 12, display: 'flex', alignItems: 'center',
        gap: 8, justifyContent: 'space-between', flexWrap: 'wrap',
      }}>
        <span style={{ color: '#065f46' }}>
          <Network size={12} style={{ verticalAlign: 'middle' }} /> Public NAT: <strong>{current.name}</strong>
          <span style={{ color: '#047857', marginLeft: 4 }}>({current.publicIp})</span>
        </span>
        <button className="btn btn-sm" disabled={busy}
          onClick={() => { if (confirm(t(vf ? 'vfNatUnbindConfirm' : 'natUnbindConfirm'))) onBind(null); }}
          style={{ fontSize: 11, padding: '2px 8px' }}>
          Unbind
        </button>
      </div>
    );
  }

  if (node.natRouterId) {
    return (
      <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 8, fontSize: 11, color: '#991b1b' }}>
        <AlertTriangle size={12} style={{ verticalAlign: 'middle' }} /> {t('natRouterDeleted')}
      </div>
    );
  }

  if (routers.length === 0) {
    // VirtFusion: optional, so a neutral hint (VfNatGate warns when private blocks need one).
    if (vf) {
      return (
        <div style={{ background: 'var(--bg-secondary, #f8fafc)', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: 8, padding: 8, fontSize: 11, color: 'var(--text-secondary)' }}>
          <Network size={12} style={{ verticalAlign: 'middle' }} /> {t('vfNatNoRouter')}
          <a href="/seller/nat-routers" style={{ marginLeft: 4, fontWeight: 600 }}>{t('natSetupRouter')}</a>
        </div>
      );
    }
    return (
      <div style={{ background: '#fef3c7', border: '1px solid #fde68a', borderRadius: 8, padding: 8, fontSize: 11, color: '#78350f' }}>
        <AlertTriangle size={12} style={{ verticalAlign: 'middle' }} /> {t('natNoRouter')}
        <a href="/seller/nat-routers" style={{ marginLeft: 4, fontWeight: 600 }}>{t('natSetupRouter')}</a>
      </div>
    );
  }

  return (
    <select
      className="form-input"
      disabled={busy}
      value=""
      onChange={(e) => { if (e.target.value) onBind(e.target.value); }}
      style={{ fontSize: 12, padding: '6px 8px' }}
    >
      <option value="">{t('natBindPh')}</option>
      {routers.map((r) => (
        <option key={r.id} value={r.id}>{r.name} ({r.publicIp})</option>
      ))}
    </select>
  );
}

/** Storage row: a host with no mounted VM datastore can hold neither a golden
 *  nor any VPS (e.g. an ESXi installed under QEMU leaves datastore1 unmounted). */
function datastoreCheck(p, host, t) {
  const s = p.storage || {};
  const mountable = (s.unresolved || []).find((v) => v.canMount);
  const best = (s.datastores || [])[0];
  const row = { id: 'datastore', label: t('esxiDatastoreLabel'), tutorial: null };
  if (!s.tested) return { ...row, status: 'pending', detail: t('esxiDatastoreWaitSsh') };
  if (s.ok && best) return { ...row, status: 'ok', detail: t('esxiDatastoreOk', { name: best.name, free: best.freeGb }) };
  if (s.error) return { ...row, status: 'blocked', detail: t('esxiDatastoreError', { error: s.error }) };
  if (mountable) {
    return {
      ...row, status: 'blocked', detail: t('esxiDatastoreUnmounted', { name: mountable.name }),
      tutorial: [t('esxiDatastoreTutMount1'), t('esxiDatastoreTutMount2', { name: mountable.name }), t('esxiDatastoreTutMount3')],
    };
  }
  return {
    ...row, status: 'blocked', detail: t('esxiDatastoreNone'),
    tutorial: [t('esxiDatastoreTutNone1', { host }), t('esxiDatastoreTutNone2')],
  };
}

/** Turn the raw readiness probes into an ordered checklist with per-step tutorials. */
function deriveEsxiChecks(p, data, t) {
  const host = data.hostname;
  const rows = [
    {
      id: 'api',
      label: t('esxiApiLabel'),
      status: p.api.reachable ? (p.soapHealthy ? 'ok' : 'warn') : 'blocked',
      detail: p.api.reachable
        ? (p.soapHealthy ? `${t('esxiApiOk', { port: p.api.port })}${p.api.ms != null ? ` (${p.api.ms}ms)` : ''}` : t('esxiApiSoapWarn', { port: p.api.port }))
        : t('esxiApiUnreachable', { port: p.api.port, error: String(p.api.error ?? '') }),
      tutorial: p.api.reachable ? null : [
        t('esxiApiTut1', { host }),
        t('esxiApiTut2', { port: p.api.port }),
      ],
    },
    {
      id: 'ssh_port',
      label: t('esxiSshLabel'),
      status: p.ssh.reachable ? 'ok' : 'blocked',
      detail: p.ssh.reachable
        ? t('esxiSshOpen', { port: p.ssh.port })
        : t('esxiSshClosed', { port: p.ssh.port, error: String(p.ssh.error ?? '') }),
      tutorial: p.ssh.reachable ? null : [
        t('esxiSshTut1', { host }),
        t('esxiSshTut2'),
        t('esxiSshTut3'),
        t('esxiSshTut4'),
        t('esxiSshTut5', { port: p.ssh.port }),
        t('esxiSshTut6'),
      ],
    },
    {
      id: 'ssh_creds',
      label: t('esxiCredsLabel'),
      status: p.sshAuth.ok ? 'ok' : (!p.ssh.reachable ? 'pending' : (p.sshCredsStored ? 'blocked' : 'pending')),
      detail: p.sshAuth.ok
        ? (p.sshAuth.isRoot ? t('esxiRootOk') : t('esxiLoginNotRoot'))
        : (!p.ssh.reachable ? t('esxiWaitSsh')
          : (p.sshCredsStored ? t('esxiSshAuthFailed', { error: p.sshAuth.error || t('esxiCheckRootPw') }) : t('esxiNoCreds'))),
      tutorial: (!p.sshAuth.ok && p.ssh.reachable) ? (
        p.sshCredsStored ? [
          t('esxiCredTutA1'),
          t('esxiCredTutA2'),
          t('esxiCredTutA3', { user: data.sshUser || 'root' }),
        ] : [
          t('esxiCredTutB1'),
          t('esxiCredTutB2', { user: data.sshUser || 'root' }),
          t('esxiCredTutB3'),
        ]
      ) : null,
    },
    datastoreCheck(p, host, t),
    {
      id: 'golden',
      label: t('esxiGoldenLabel'),
      status: p.goldenCount > 0 ? 'ok' : 'pending',
      detail: p.goldenCount > 0 ? t('esxiGoldenOk', { count: p.goldenCount }) : t('esxiGoldenNone'),
      tutorial: p.goldenCount === 0
        ? [t('esxiGoldenTut1'), t('esxiGoldenTut2'), t('esxiGoldenTut3'), t('esxiGoldenTut4')]
        : null,
    },
  ];
  if (!p.authRejected) return rows;

  // Saved root password rejected although it worked before → ESXi has most likely
  // locked root (bots guessing it over SSH). Explain that instead of the generic
  // "wrong key location" tips, which lead sellers into more failed logins — each
  // one restarts the 15-minute lock. The backend already paused its SSH probe.
  const lockTutorial = [
    t('esxiLockedTut1'),
    t('esxiLockedTut2', { host, ip: p.platformIp || '—' }),
    t('esxiLockedTut3'),
    t('esxiLockedTut4'),
    t('esxiLockedTut5'),
  ];
  return rows.map((r) => {
    if (r.id === 'api' && p.api.reachable) return { ...r, status: 'blocked', detail: t('esxiLockedDetail'), tutorial: lockTutorial };
    if (r.id === 'ssh_creds' && p.ssh.reachable) return { ...r, status: 'pending', detail: t('esxiSshPaused'), tutorial: null };
    return r;
  });
}

const CHECK_ICON = {
  ok:      { Icon: CheckCircle2, color: '#15803d' },
  warn:    { Icon: AlertTriangle, color: '#b45309' },
  blocked: { Icon: XCircle, color: '#dc2626' },
  pending: { Icon: Clock, color: '#94a3b8' },
};

/** VMware/ESXi setup checklist — live probes + step-by-step tutorial per required
 *  action (e.g. "SSH masih mati → cara nyalakan"). Only shown for VMWARE nodes. */
function EsxiSetupChecklist({ node }) {
  const t = useTranslations('sellerNodes');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [openId, setOpenId] = useState(null);
  // Collapsed by default: the checklist is 5 rows + action buttons, which made
  // the ESXi node card roughly twice as tall as every other node card in the
  // grid. The header keeps the status summary ("Siap ✅" / "N aksi diperlukan"),
  // so nothing is hidden — you just open it when you need the detail.
  const [expanded, setExpanded] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  const [autoPw, setAutoPw] = useState('');
  const [autoBusy, setAutoBusy] = useState(false);
  const [autoMsg, setAutoMsg] = useState(null); // { ok, text }
  const [mountBusy, setMountBusy] = useState(false);
  const [mountMsg, setMountMsg] = useState(null); // { ok, text }

  const load = (soft) => {
    if (soft) setChecking(true); else setLoading(true);
    return api.get(`/api/seller/nodes/${node.id}/esxi-readiness`)
      .then(setData).catch(() => {}).finally(() => { setLoading(false); setChecking(false); });
  };

  // One-click ESXi onboarding: seller enters root password once → backend
  // verifies SOAP + installs a managed SSH key to /etc/ssh/keys-root itself.
  const runAutoSetup = async () => {
    if (!autoPw) { setAutoMsg({ ok: false, text: t('esxiAutoPwRequired') }); return; }
    setAutoBusy(true); setAutoMsg(null);
    try {
      const r = await api.post(`/api/seller/nodes/${node.id}/auto-setup-esxi`, {
        password: autoPw,
        sshUser: data?.sshUser || 'root',
        sshPort: data?.probes?.ssh?.port || 22,
      });
      setAutoPw('');
      setAutoMsg({ ok: !!r.healthOk, text: r.message || t('esxiAutoDone') });
      await load(true);
      if (r.healthOk) setAutoOpen(false);
    } catch (e) {
      setAutoMsg({ ok: false, text: e.message || t('esxiAutoFailed') });
    } finally { setAutoBusy(false); }
  };

  // Mount a datastore ESXi left unmounted as an "unresolved snapshot" volume.
  const runMount = async (uuid) => {
    setMountBusy(true); setMountMsg(null);
    try {
      const r = await api.post(`/api/seller/nodes/${node.id}/esxi-mount-datastore`, { uuid });
      setMountMsg({ ok: !!r.ok, text: r.message });
      await load(true);
    } catch (e) {
      setMountMsg({ ok: false, text: e.message || t('esxiMountFailed') });
    } finally { setMountBusy(false); }
  };
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [node.id]);

  if (loading && !data) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, fontSize: 12.5, color: '#64748b' }}>
        <Activity size={14} className="spin" /> {t('esxiChecking')}
      </div>
    );
  }
  if (!data?.probes) return null;

  const checks = deriveEsxiChecks(data.probes, data, t);
  const mountable = data.probes.storage?.ok ? null : (data.probes.storage?.unresolved || []).find((v) => v.canMount);
  const pendingCount = checks.filter((c) => c.status !== 'ok').length;
  const allOk = pendingCount === 0;

  return (
    <div style={{ background: '#fff', border: `1px solid ${allOk ? '#bbf7d0' : '#fde68a'}`, borderRadius: 12, overflow: 'hidden' }}>
      <button type="button" onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        title={expanded ? t('esxiHideDetail') : t('esxiShowDetail')}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px',
          background: allOk ? '#f0fdf4' : '#fffbeb',
          borderBottom: expanded ? `1px solid ${allOk ? '#bbf7d0' : '#fde68a'}` : 'none',
          border: 'none', borderRadius: 0, cursor: 'pointer', textAlign: 'left', font: 'inherit',
        }}>
        <ListChecks size={15} color={allOk ? '#15803d' : '#b45309'} />
        <span style={{ fontWeight: 700, fontSize: 12.5, color: '#0f172a' }}>{t('esxiReadiness')}</span>
        <span style={{ marginLeft: 'auto', fontSize: 11.5, fontWeight: 700, color: allOk ? '#15803d' : '#b45309' }}>
          {allOk ? t('esxiReady') : t('esxiActionsNeeded', { n: pendingCount })}
        </span>
        <ChevronDown size={14} color={allOk ? '#15803d' : '#b45309'}
          style={{ flexShrink: 0, transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
      </button>
      {expanded && (
      <>
      <div style={{ padding: '4px 12px 8px' }}>
        {checks.map((c) => {
          const { Icon, color } = CHECK_ICON[c.status] || CHECK_ICON.pending;
          const hasTut = Array.isArray(c.tutorial) && c.tutorial.length > 0;
          const open = openId === c.id;
          return (
            <div key={c.id} style={{ padding: '8px 0', borderBottom: '1px solid #f5f7fa' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <Icon size={15} color={color} style={{ marginTop: 1, flexShrink: 0 }} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: '#0f172a' }}>{c.label}</div>
                  <div style={{ fontSize: 11.5, color: c.status === 'blocked' ? '#b91c1c' : '#64748b', marginTop: 1, lineHeight: 1.45 }}>{c.detail}</div>
                </div>
                {hasTut && (
                  <button type="button" onClick={() => setOpenId(open ? null : c.id)}
                    style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11, fontWeight: 600, color: '#0d9488', background: 'transparent', border: 'none', cursor: 'pointer', padding: '2px 4px' }}>
                    {t('esxiHow')} <ChevronDown size={12} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
                  </button>
                )}
              </div>
              {hasTut && open && (
                <ol style={{ margin: '8px 0 2px 30px', padding: 0, fontSize: 11.5, color: '#475569', lineHeight: 1.6, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {c.tutorial.map((step, i) => <li key={i} style={{ marginLeft: 4 }}>{step}</li>)}
                </ol>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ padding: '2px 12px 10px' }}>
        {autoOpen && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 8, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 8 }}>
            <div style={{ fontSize: 11.5, color: '#475569', lineHeight: 1.5 }}>
              {t.rich('esxiAutoIntro', RICH)}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input type="password" value={autoPw} onChange={(e) => setAutoPw(e.target.value)} placeholder={t('esxiRootPwPh')} autoComplete="new-password"
                style={{ flex: 1, minWidth: 0, fontSize: 12, padding: '6px 8px', border: '1px solid #cbd5e1', borderRadius: 7 }}
                onKeyDown={(e) => { if (e.key === 'Enter') runAutoSetup(); }} />
              <button type="button" onClick={runAutoSetup} disabled={autoBusy} className="btn btn-primary btn-sm" style={{ gap: 4, whiteSpace: 'nowrap' }}>
                {autoBusy ? <RefreshCcw size={12} className="spin" /> : <KeyRound size={12} />} {t('esxiRun')}
              </button>
            </div>
            {autoMsg && <div style={{ fontSize: 11.5, color: autoMsg.ok ? '#15803d' : '#b91c1c', lineHeight: 1.5 }}>{autoMsg.text}</div>}
          </div>
        )}
        {mountMsg && (
          <div style={{ fontSize: 11.5, color: mountMsg.ok ? '#15803d' : '#b91c1c', lineHeight: 1.5, marginBottom: 6 }}>{mountMsg.text}</div>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, flexWrap: 'wrap' }}>
          {!data.probes.sshAuth?.ok && data.probes.ssh?.reachable && (
            <button type="button" onClick={() => { setAutoOpen((o) => !o); setAutoMsg(null); }}
              className="btn btn-secondary btn-sm" style={{ gap: 4 }}>
              <KeyRound size={12} /> Auto-setup SSH
            </button>
          )}
          {mountable && (
            <button type="button" onClick={() => runMount(mountable.uuid)} disabled={mountBusy}
              className="btn btn-primary btn-sm" style={{ gap: 4 }}>
              {mountBusy ? <RefreshCcw size={12} className="spin" /> : <HardDrive size={12} />} {t('esxiMountButton')}
            </button>
          )}
          <button type="button" onClick={() => load(true)} disabled={checking}
            className="btn btn-secondary btn-sm" style={{ gap: 4 }}>
            <RefreshCcw size={12} className={checking ? 'spin' : undefined} /> {t('esxiRecheck')}
          </button>
        </div>
      </div>
      </>
      )}
    </div>
  );
}

/**
 * VirtFusion node stock: free IPv4 in the group's IP blocks (Node.freeIpv4, kept by resourceSync
 * and the IPv4 page). 0 = its plans read as sold out; null = not read yet (never blocks orders).
 */
function VfIpv4Stock({ free }) {
  const t = useTranslations('sellerNodes');
  const tone = free === 0 ? ['#fef2f2', '#fecaca', '#991b1b']
    : free != null && free <= LOW_IPV4 ? ['#fffbeb', '#fde68a', '#92400e']
      : ['var(--bg-secondary, #f8fafc)', 'var(--border-color, #e2e8f0)', 'var(--text-secondary)'];
  const text = free == null ? t('vfIpv4Unknown')
    : free === 0 ? t('vfIpv4SoldOut')
      : free <= LOW_IPV4 ? `${t('vfIpv4Free', { n: free })} · ${t('vfIpv4Low')}`
        : t('vfIpv4Free', { n: free });
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, padding: '6px 10px', borderRadius: 7, background: tone[0], border: `1px solid ${tone[1]}`, color: tone[2] }}>
      <Network size={14} style={{ flexShrink: 0 }} />
      <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{text}</span>
    </div>
  );
}

/**
 * Why a VirtFusion node with no router reads stock 0: asks the IPv4 summary (which also re-stores
 * the stock) only in that case, and names the cause when private (NAT) blocks lack a NAT router.
 */
function VfNatGate({ node }) {
  const t = useTranslations('sellerNodes');
  const [blocked, setBlocked] = useState(false);
  const ask = node.freeIpv4 === 0 && !node.natRouterId;
  useEffect(() => {
    if (!ask) return undefined;
    let alive = true;
    api.get(`/api/seller/nodes/${node.id}/virtfusion/ipv4`)
      .then((d) => { if (alive) setBlocked(!!d?.nat?.blocked); })
      .catch(() => { /* the stock line already says "open IPv4 to see why" */ });
    return () => { alive = false; };
  }, [ask, node.id]);
  if (!ask || !blocked) return null;
  return (
    <div role="alert" style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: 12, lineHeight: 1.5, padding: '6px 10px', borderRadius: 7, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b' }}>
      <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
      <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{t('vfNatBlocked')}</span>
    </div>
  );
}

function NodeRow({
  node,
  routers = [],
  busy,
  onManage,
  onManageTab,
  isDropdownOpen,
  onToggleDropdown,
  copiedIp,
  onCopyIp,
  onEdit,
  onDelete,
  onRecheck,
  onSync,
  onStorage,
  onAutoSetup,
  onBindRouter,
  onRetire,
  onNotify,
  onRetirementChanged,
}) {
  const t = useTranslations('sellerNodes');
  const tw = useTranslations('sellerNodeWs');
  const sl = useStatusLabel();
  const retiring = node.retirement?.status === 'ACTIVE';
  const cpuPct = node.totalCpu && node.totalCpu > 0 ? Math.round(((node.usedCpu || 0) * 100) / node.totalCpu) : null;
  const ramPct = node.totalRamMb && node.totalRamMb > 0 ? Math.round(((node.usedRamMb || 0) * 100) / node.totalRamMb) : 0;
  const isRamHigh = ramPct >= 85;
  const ramUsedGb = Math.round((node.usedRamMb || 0) / 1024);
  const ramTotalGb = Math.round((node.totalRamMb || 0) / 1024);

  return (
    <div className={nodeStyles.tableRow}>
      {/* Col 1: Hostname */}
      <div className={nodeStyles.colHostname}>
        <div className={nodeStyles.nodeIconBox}>
          <Server size={16} />
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button type="button" onClick={() => onManage && onManage(node)} className={nodeStyles.nodeNameText} title={node.name}>
              {node.name}
            </button>
            <span
              className={`${nodeStyles.statusDot} ${
                node.healthOk ? nodeStyles.dotHealthy : node.healthCheckedAt ? nodeStyles.dotDown : nodeStyles.dotUnchecked
              }`}
              title={node.healthOk ? t('healthOk') : node.healthError || t('healthUnchecked')}
            />
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
            {sl(node.status)} • {node.type === 'VIRTFUSION' ? 'VirtFusion' : node.type || 'Node'}
          </div>
        </div>
      </div>

      {/* Col 2: IP Address */}
      <div className={nodeStyles.colIp}>
        <span className={nodeStyles.ipChip}>{node.hostname || '-'}</span>
        {node.hostname && (
          <button
            type="button"
            className={nodeStyles.btnCopy}
            onClick={(e) => onCopyIp(node.hostname, e)}
            title={tw('copyIp')}
            aria-label={tw('copyIp')}
          >
            {copiedIp === node.hostname ? <Check size={13} color="#059669" /> : <Copy size={13} />}
          </button>
        )}
      </div>

      {/* Col 3: Processor */}
      <div className={nodeStyles.colCpu}>
        <Cpu size={14} style={{ flexShrink: 0, color: 'var(--text-tertiary)' }} />
        <span className={nodeStyles.cpuText} title={node.cpuModel || '-'}>
          {node.cpuSockets > 1 ? `${node.cpuSockets}× ` : ''}{node.cpuModel || node.location || '-'}
        </span>
      </div>

      {/* Col 4: Jumlah VM */}
      <div className={nodeStyles.colVm}>
        <span className={nodeStyles.vmBadge}>
          {node._count?.vpsInstances || 0} VM
        </span>
      </div>

      {/* Col 5: RAM Indicator */}
      <div className={nodeStyles.colRam}>
        <div className={nodeStyles.ramTop}>
          <span className={nodeStyles.ramUsedTotal}>{ramUsedGb}/{ramTotalGb} GB</span>
          <span className={`${nodeStyles.ramPct} ${isRamHigh ? nodeStyles.ramPctHigh : nodeStyles.ramPctNormal}`}>
            {ramPct}%
          </span>
        </div>
        <div className={nodeStyles.ramTrack}>
          <div
            className={`${nodeStyles.ramFill} ${isRamHigh ? nodeStyles.ramFillHigh : nodeStyles.ramFillNormal}`}
            style={{ width: `${Math.min(ramPct, 100)}%` }}
          />
        </div>
      </div>

      {/* Col 6: Actions */}
      <div className={nodeStyles.colActions}>
        <button
          type="button"
          onClick={() => onManage && onManage(node)}
          className={nodeStyles.btnManage}
        >
          {tw('manage')}
        </button>
        <div className={nodeStyles.dropdownWrap}>
          <button
            type="button"
            className={nodeStyles.btnDots}
            onClick={onToggleDropdown}
            title={tw('moreOptions')}
            aria-label={tw('moreOptions')}
          >
            <Ellipsis size={16} />
          </button>
          {isDropdownOpen && (
            <div className={nodeStyles.dropdownMenu}>
              <button
                type="button"
                className={nodeStyles.dropdownItem}
                onClick={() => onManageTab && onManageTab(node, 'overview')}
              >
                <Stethoscope size={14} /> {tw('tabOverview')}
              </button>
              <button
                type="button"
                className={nodeStyles.dropdownItem}
                disabled={busy}
                onClick={onSync}
              >
                <RefreshCcw size={14} /> {tw('syncNode')}
              </button>
              <button
                type="button"
                className={nodeStyles.dropdownItem}
                onClick={() => onManageTab && onManageTab(node, 'vms')}
              >
                <Monitor size={14} /> {tw('tabBuyerVms')}
              </button>
              <button
                type="button"
                className={nodeStyles.dropdownItem}
                onClick={() => onManageTab && onManageTab(node, 'seller-vms')}
              >
                <Briefcase size={14} /> {tw('tabSellerVms')}
              </button>
              {node.type !== 'VIRTFUSION' ? (
                <button
                  type="button"
                  className={nodeStyles.dropdownItem}
                  onClick={() => onManageTab && onManageTab(node, 'ipam')}
                >
                  <Network size={14} /> {tw('tabIpam')}
                </button>
              ) : (
                <Link
                  href={`/seller/nodes/${node.id}/ipv4`}
                  className={nodeStyles.dropdownItem}
                >
                  <Network size={14} /> {t('vfIpv4Btn')}
                </Link>
              )}
              <button
                type="button"
                className={nodeStyles.dropdownItem}
                onClick={() => onManageTab && onManageTab(node, 'os')}
              >
                <Disc size={14} /> {tw('tabOs')}
              </button>
              {node.type === 'PROXMOX' && (
                <button
                  type="button"
                  className={nodeStyles.dropdownItem}
                  disabled={busy}
                  onClick={onAutoSetup}
                >
                  <Wand2 size={14} /> {tw('autoSetupProxmox')}
                </button>
              )}
              {node.type === 'VIRTUALIZOR' && (
                <button
                  type="button"
                  className={nodeStyles.dropdownItem}
                  disabled={busy}
                  onClick={onStorage}
                >
                  <HardDrive size={14} /> {tw('storageSetup')}
                </button>
              )}
              {node.type === 'VIRTFUSION' && (
                <a
                  href={`https://${node.hostname}${node.port && node.port !== 443 ? `:${node.port}` : ''}/admin`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={nodeStyles.dropdownItem}
                >
                  <ExternalLink size={14} /> {t('vfOpenPanel')}
                </a>
              )}
              <button
                type="button"
                className={nodeStyles.dropdownItem}
                disabled={busy}
                onClick={onEdit}
              >
                <Pencil size={14} /> {tw('editNode')}
              </button>
              <div className={nodeStyles.dropdownDivider} />
              {!retiring && (
                <button
                  type="button"
                  className={nodeStyles.dropdownItem}
                  disabled={busy}
                  onClick={onRetire}
                >
                  <PowerOff size={14} /> {t('retireButton')}
                </button>
              )}
              <button
                type="button"
                className={`${nodeStyles.dropdownItem} ${nodeStyles.dropdownItemDanger}`}
                disabled={busy}
                onClick={onDelete}
              >
                <Trash2 size={14} /> {tw('deleteNode')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Row context alerts if present */}
      {!node.healthOk && node.healthError && (
        <div style={{ gridColumn: 'span 12', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 8, fontSize: 11, color: '#991b1b', marginTop: 4 }}>
          <strong>Error:</strong> {node.healthError}
        </div>
      )}
      {node.type === 'VMWARE' && (
        <div style={{ gridColumn: 'span 12', marginTop: 4 }}>
          <EsxiSetupChecklist node={node} />
        </div>
      )}
      <div style={{ gridColumn: 'span 12' }}>
        <RetirementBanner node={node} onChanged={onRetirementChanged} onNotify={onNotify} />
      </div>
    </div>
  );
}

function NodeCard({ node, routers = [], busy, onEdit, onDelete, onRecheck, onSync, onStorage, onAutoSetup, onBindRouter, onRetire, onNotify, onRetirementChanged }) {
  const t = useTranslations('sellerNodes');
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const retiring = node.retirement?.status === 'ACTIVE';
  const cpuPct = node.totalCpu && node.totalCpu > 0 ? Math.round((node.usedCpu || 0) * 100 / node.totalCpu) : null;
  const ramPct = node.totalRamMb && node.totalRamMb > 0 ? Math.round((node.usedRamMb || 0) * 100 / node.totalRamMb) : null;
  const diskPct = node.totalDiskGb && node.totalDiskGb > 0 ? Math.round((node.usedDiskGb || 0) * 100 / node.totalDiskGb) : null;

  return (
    <div className={styles.vpsCard} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          {/* A long node name ("SERVER_E52680v4_002") wraps instead of running under the
              status badges; the icon never shrinks (it vanished on a phone). */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <Server size={16} color="var(--accent-primary)" style={{ flexShrink: 0 }} />
            <span style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)', minWidth: 0, overflowWrap: 'anywhere' }}>{node.name}</span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)', overflowWrap: 'anywhere' }}>
            {node.hostname}:{node.port}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
          <span style={{
            padding: '3px 8px', fontSize: 11, fontWeight: 600, borderRadius: 999,
            background: node.status === 'ACTIVE' ? '#d1fae5' : node.status === 'MAINTENANCE' ? '#fef3c7' : '#e2e8f0',
            color:      node.status === 'ACTIVE' ? '#065f46' : node.status === 'MAINTENANCE' ? '#92400e' : '#475569',
          }}>{sl(node.status)}</span>
          <HealthBadge node={node} />
        </div>
      </div>

      {/* Meta */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12, color: 'var(--text-secondary)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Globe size={12} /> {node.type === 'VIRTFUSION' ? 'VirtFusion' : node.type}
        </span>
        {node.location && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <MapPin size={12} /> {node.location}
          </span>
        )}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Package size={12} /> {t('packagesCount', { count: node._count?.packages || 0 })}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Monitor size={12} /> {t('vpsCount', { count: node._count?.vpsInstances || 0 })}
        </span>
      </div>

      {/* VirtFusion: which hypervisor group / base package new servers use */}
      {node.type === 'VIRTFUSION' && node.panelConfig && (
        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', padding: '6px 10px', background: 'var(--bg-secondary, #f8fafc)', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: 7 }}>
          {t.rich('vfPanelLine', {
            ...RICH,
            group: node.panelConfig.groupName || `#${node.panelConfig.hypervisorGroupId}`,
            pkg: node.panelConfig.packageName || `#${node.panelConfig.packageId}`,
          })}
        </div>
      )}

      {/* Processor model (from sync) */}
      {node.cpuModel && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 10, padding: '6px 10px', background: 'var(--bg-secondary, #f8fafc)', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: 7 }}>
          <Cpu size={14} style={{ flexShrink: 0 }} />
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {node.cpuSockets > 1 ? `${node.cpuSockets}× ` : ''}{node.cpuModel}
          </span>
        </div>
      )}

      {/* Resource usage bars (if synced) */}
      {(cpuPct !== null || ramPct !== null || diskPct !== null) ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {cpuPct !== null && <UsageBar Icon={Cpu} label="CPU" used={node.usedCpu} total={node.totalCpu} unit="" pct={cpuPct} />}
          {ramPct !== null && <UsageBar Icon={MemoryStick} label="RAM" used={Math.round(node.usedRamMb / 1024)} total={Math.round(node.totalRamMb / 1024)} unit=" GB" pct={ramPct} />}
          {diskPct !== null && <UsageBar Icon={HardDrive} label="Disk" used={node.usedDiskGb} total={node.totalDiskGb} unit=" GB" pct={diskPct} />}
          {node.lastSyncAt && (
            <div style={{ fontSize: 10, color: 'var(--text-tertiary)', textAlign: 'right' }}>
              {t('lastSync', { ago: timeAgo(node.lastSyncAt, t) })}
            </div>
          )}
        </div>
      ) : (
        <div style={{
          padding: '8px 10px', background: 'var(--bg-secondary)',
          borderRadius: 6, fontSize: 11, color: 'var(--text-tertiary)',
          textAlign: 'center',
        }}>
          {/* Synced but nothing usable came back (VirtFusion: no hypervisor takes servers, no limits). */}
          {node.lastSyncAt ? (
            <>
              {t('syncedNoCapacity', { ago: timeAgo(node.lastSyncAt, t) })}
              {node.type === 'VIRTFUSION' && <div style={{ marginTop: 4, lineHeight: 1.5 }}>{t.rich('vfNoCapacityHint', RICH)}</div>}
            </>
          ) : t.rich('notSynced', { b: (c) => <strong>{c}</strong> })}
        </div>
      )}

      {/* Capacity tuning */}
      <div style={{
        background: 'var(--bg-secondary)', padding: 10, borderRadius: 8,
        display: 'flex', gap: 12, fontSize: 12, color: 'var(--text-secondary)',
      }}>
        <div>
          <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.06, color: 'var(--text-tertiary)', fontWeight: 600 }}>Concurrent</div>
          <strong style={{ color: 'var(--text-primary)' }}>{node.maxConcurrent}</strong> {t('concurrentUnit')}
        </div>
        <div style={{ width: 1, background: 'var(--border-color)' }} />
        <div>
          <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.06, color: 'var(--text-tertiary)', fontWeight: 600 }}>Rate Limit</div>
          <strong style={{ color: 'var(--text-primary)' }}>{node.rateLimitPerMinute}</strong>{t('perMinute')}
        </div>
      </div>

      {/* Health error message */}
      {!node.healthOk && node.healthError && (
        <div style={{
          background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8,
          padding: 8, fontSize: 11, color: '#991b1b',
        }}>
          <strong>Error:</strong> {node.healthError}
        </div>
      )}

      {/* NAT router binding — controls whether VPS on this node get
          public-port NAT or are limp-mode (noVNC only). */}
      {node.type === 'VIRTFUSION' && (
        <>
          <VfIpv4Stock free={node.freeIpv4} />
          <VfNatGate node={node} />
          <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', lineHeight: 1.5 }}>{t('vfIpNote')}</div>
        </>
      )}
      <NatRouterBinder node={node} routers={routers} busy={busy} onBind={onBindRouter} />

      {/* Credential rotation reminder */}
      <CredentialRotationBanner node={node} />

      {/* VMware/ESXi setup checklist — required actions + tutorials (SSH, golden image…) */}
      {node.type === 'VMWARE' && <EsxiSetupChecklist node={node} />}

      {/* Retirement state (retiring / retired) + details, notice, cancel */}
      <RetirementBanner node={node} onChanged={onRetirementChanged} onNotify={onNotify} />

      {/* Actions */}
      <div style={{ display: 'flex', gap: 6, marginTop: 'auto', flexWrap: 'wrap' }}>
        <button className="btn btn-secondary btn-sm" disabled={busy} onClick={onRecheck} style={{ gap: 4 }}>
          <Stethoscope size={12} /> {t('checkButton')}
        </button>
        <button className="btn btn-secondary btn-sm" disabled={busy} onClick={onSync} style={{ gap: 4 }}>
          <RefreshCcw size={12} /> Sync
        </button>
        {node.type !== 'VIRTFUSION' ? (
          <Link href={`/seller/nodes/${node.id}/ipam`} className="btn btn-secondary btn-sm" style={{ gap: 4 }}>
            <Network size={12} /> IPAM
          </Link>
        ) : (
          <Link href={`/seller/nodes/${node.id}/ipv4`} className="btn btn-secondary btn-sm" style={{ gap: 4 }}>
            <Network size={12} /> {t('vfIpv4Btn')}
          </Link>
        )}
        <Link href={`/seller/nodes/${node.id}/os-images`} className="btn btn-secondary btn-sm" style={{ gap: 4 }}>
          <Disc size={12} /> OS
        </Link>
        {node.type === 'VIRTFUSION' ? (
          <a href={`https://${node.hostname}${node.port && node.port !== 443 ? `:${node.port}` : ''}/admin`}
            target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm" style={{ gap: 4 }}>
            <ExternalLink size={12} /> {t('vfOpenPanel')}
          </a>
        ) : (
          <Link href={`/seller/nodes/${node.id}/vms`} className="btn btn-secondary btn-sm" style={{ gap: 4 }}>
            <Monitor size={12} /> VM
          </Link>
        )}
        {node.type === 'PROXMOX' && <Link href={`/seller/nodes/${node.id}/vms/create`} className="btn btn-primary btn-sm" style={{ gap: 4 }}><Plus size={12} /> {t('createVm')}</Link>}
        {node.type === 'VIRTUALIZOR' && (
          <button className="btn btn-secondary btn-sm" disabled={busy} onClick={onStorage} style={{ gap: 4 }}>
            <HardDrive size={12} /> Storage
          </button>
        )}
        {node.type === 'PROXMOX' && (
          <button
            className="btn btn-secondary btn-sm"
            disabled={busy}
            onClick={onAutoSetup}
            title="Auto-setup user + role + token Proxmox via SSH"
            style={{ gap: 4 }}
          >
            <Wand2 size={12} /> Auto-Setup
          </button>
        )}
        <button className="btn btn-secondary btn-sm" disabled={busy} onClick={onEdit} style={{ gap: 4 }}>
          <Pencil size={12} /> Edit
        </button>
        {!retiring && (
          <>
            <button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => onNotify?.('maintenance')} style={{ gap: 4 }}>
              <Megaphone size={12} /> {t('notifyButton')}
            </button>
            <button className="btn btn-secondary btn-sm" disabled={busy} onClick={onRetire} style={{ gap: 4, color: '#b45309' }}>
              <PowerOff size={12} /> {t('retireButton')}
            </button>
          </>
        )}
        <button className="btn btn-sm" disabled={busy} onClick={onDelete} style={{ color: '#b91c1c', gap: 4, marginLeft: 'auto' }}>
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// StorageSetupModal — Virtualizor only.
// Dry-run preview (which disks get wiped, resulting pool size) → confirm →
// pool spare disks/VG-free into one LVM VG and register it into Virtualizor.
// ============================================================================
function StorageSetupModal({ node, onClose, onDone }) {
  const t = useTranslations('sellerNodes');
  const tc = useTranslations('common');
  const { addToast } = useToast();
  const [phase, setPhase] = useState('loading'); // loading | plan | running | done | error
  const [plan, setPlan] = useState(null);
  const [log, setLog] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await api.post(`/api/seller/nodes/${node.id}/virtualizor/storage`, { dryRun: true });
        if (!alive) return;
        setPlan(r.plan || null);
        setLog(r.log || []);
        setPhase('plan');
      } catch (e) {
        if (!alive) return;
        setError(e.message || t('ssCheckFailed'));
        setLog(e.log || []);
        setPhase('error');
      }
    })();
    return () => { alive = false; };
  }, [node.id, t]);

  async function run() {
    setPhase('running');
    setError(null);
    try {
      const r = await api.post(`/api/seller/nodes/${node.id}/virtualizor/storage`);
      setLog(r.log || []);
      setPhase('done');
      addToast(r.message || t('ssReady'), 'success');
    } catch (e) {
      setError(e.message || t('ssFailed'));
      setLog(e.log || []);
      setPhase('error');
    }
  }

  const wipe = plan?.wipeDisks || [];
  const done = phase === 'done';
  const errored = phase === 'error';

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)',
      display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
      paddingTop: 40, zIndex: 9000, backdropFilter: 'blur(2px)', overflowY: 'auto',
    }} onClick={phase === 'running' ? undefined : onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: '#fff', borderRadius: 14, padding: 24,
        maxWidth: 580, width: '95%', boxShadow: '0 24px 48px rgba(15,23,42,0.2)', marginBottom: 40,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
              <HardDrive size={18} color="var(--accent-primary)" /> {t('ssTitle')}
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
              {node.name} · {node.hostname}
            </p>
          </div>
          {phase !== 'running' && (
            <button onClick={onClose} className="btn btn-sm btn-secondary" style={{ padding: '4px 8px' }}>
              <X size={14} />
            </button>
          )}
        </div>

        {phase === 'loading' && (
          <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <div className="spinner" style={{ margin: '0 auto 12px' }} />
            {t('ssChecking')}
          </div>
        )}

        {phase === 'plan' && plan && (
          <>
            <div style={{ background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 10, padding: 14, marginBottom: 14, fontSize: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                <span style={{ color: '#475569' }}>Volume group</span>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>{plan.vg}{' '}
                  <span style={{ fontWeight: 400, color: '#64748b' }}>({plan.mode === 'extend-existing' ? 'extend' : t('ssNew')})</span>
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                <span style={{ color: '#475569' }}>{t('ssPoolEstimate')}</span>
                <strong>~{plan.estimatedPoolGb} GB</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                <span style={{ color: '#475569' }}>{t('ssStorageName')}</span>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>{plan.storageName}</strong>
              </div>
            </div>

            {wipe.length > 0 ? (
              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: 12, marginBottom: 14, fontSize: 12.5, color: '#92400e', display: 'flex', gap: 8 }}>
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  {t.rich('ssWipeWarn', RICH)}
                  <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, marginTop: 4 }}>{wipe.join(', ')}</div>
                  <div style={{ marginTop: 4 }}>{t('ssOsSafe')}</div>
                </div>
              </div>
            ) : (
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 14 }}>
                {t('ssNoWipe')}
              </p>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn btn-secondary btn-sm" onClick={onClose}>{tc('cancel')}</button>
              <button className="btn btn-primary btn-sm" onClick={run} style={{ gap: 4 }}>
                <HardDrive size={14} /> {t('ssSetupButton')}
              </button>
            </div>
          </>
        )}

        {phase === 'running' && (
          <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <div className="spinner" style={{ margin: '0 auto 12px' }} />
            {t('ssRunning')}
          </div>
        )}

        {(done || errored) && (
          <div style={{
            borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 13, fontWeight: 600,
            display: 'flex', alignItems: 'center', gap: 8,
            background: done ? '#f0fdf4' : '#fef2f2',
            border: `1px solid ${done ? '#bbf7d0' : '#fecaca'}`,
            color: done ? '#166534' : '#991b1b',
          }}>
            {done ? <><Activity size={16} /> {t('ssDone')}</> : <><AlertTriangle size={16} /> {error}</>}
          </div>
        )}

        {log.length > 0 && (done || errored) && (
          <div style={{
            background: '#0f172a', color: '#e2e8f0', borderRadius: 8, padding: 12,
            fontFamily: 'var(--font-mono)', fontSize: 11.5, lineHeight: 1.6,
            maxHeight: 260, overflowY: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
          }}>
            {log.map((l, i) => (
              <div key={i} style={{ color: l.kind === 'err' ? '#fca5a5' : '#cbd5e1' }}>{l.text}</div>
            ))}
          </div>
        )}

        {(done || errored) && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
            {errored && <button className="btn btn-secondary btn-sm" onClick={run}>{t('ssRetry')}</button>}
            <button className="btn btn-primary btn-sm" onClick={done ? onDone : onClose}>
              {done ? t('ssFinish') : tc('close')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function CredentialRotationBanner({ node }) {
  const t = useTranslations('sellerNodes');
  // Only show for nodes with credentials configured
  const [days] = useState(() => node.credentialUpdatedAt ? Math.floor((Date.now() - new Date(node.credentialUpdatedAt).getTime()) / (1000 * 60 * 60 * 24)) : 0);
  if (!node.credentialUpdatedAt || days < 90) return null;
  return (
    <div style={{
      background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 8,
      padding: '8px 10px', fontSize: 11, color: '#78350f',
      display: 'flex', gap: 6, alignItems: 'center',
    }}>
      <AlertTriangle size={12} />
      <span>
        {t.rich('credRotate', { ...RICH, days })}
      </span>
    </div>
  );
}

function UsageBar({ Icon, label, used, total, unit, pct }) {
  const color = pct >= 90 ? '#ef4444' : pct >= 70 ? '#f59e0b' : '#10b981';
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-secondary)', marginBottom: 2 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Icon size={11} /> {label}
        </span>
        <span style={{ fontFamily: 'var(--font-mono)' }}>
          {used || 0}{unit} / {total}{unit} ({pct}%)
        </span>
      </div>
      <div style={{ height: 4, background: '#e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{
          width: '100%', height: '100%', background: color, transformOrigin: 'left',
          transform: `scaleX(${Math.max(0, Math.min(100, Number(pct) || 0)) / 100})`, transition: 'transform 0.3s',
        }} />
      </div>
    </div>
  );
}

// ============================================================================
// NodeForm (create new node)
// ============================================================================
/**
 * Realm validator + auto-fix hint.
 * Common typo: user pilih realm "Linux PAM standard auth" di Proxmox
 * tapi ketik @pve di marketplace (atau sebaliknya). Helper ini deteksi
 * + suggest fix.
 */
function RealmHint({ apiUser, onAutoFix }) {
  const t = useTranslations('sellerNodes');
  if (!apiUser || !apiUser.includes('@')) {
    return (
      <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
        {t.rich('rhFormat', RICH)}
      </p>
    );
  }

  // Validate format
  const m = apiUser.match(/^([\w-]+)@([\w-]+)(!([\w-]+))?$/);
  if (!m) {
    return (
      <p style={{ fontSize: 11, color: '#dc2626', margin: '4px 0 0' }}>
        {t.rich('rhInvalid', RICH)}
      </p>
    );
  }

  const realm = m[2];
  const knownRealms = ['pam', 'pve', 'ad', 'ldap', 'oidc'];

  // Common typos
  const typoFixes = {
    pms: 'pam', pma: 'pam',
    epv: 'pve', pev: 'pve',
    'pam.pve': 'pam', 'pve.pam': 'pve',
  };

  if (typoFixes[realm]) {
    const fixed = apiUser.replace(`@${realm}`, `@${typoFixes[realm]}`);
    return (
      <div style={{
        marginTop: 6, padding: 8, background: '#fffbeb',
        border: '1px solid #fde68a', borderRadius: 6, fontSize: 11, color: '#92400e',
      }}>
        {t.rich('rhTypo', { ...RICH, realm })}{' '}
        <button type="button"
          onClick={() => onAutoFix(fixed)}
          style={{
            background: '#0d9488', color: '#fff', border: 'none',
            padding: '2px 8px', borderRadius: 4, cursor: 'pointer', fontWeight: 600,
          }}>
          {t('rhFixTo')} <code style={{ color: '#fff' }}>@{typoFixes[realm]}</code>
        </button>
      </div>
    );
  }

  if (!knownRealms.includes(realm)) {
    return (
      <p style={{ fontSize: 11, color: '#d97706', margin: '4px 0 0' }}>
        {t.rich('rhNonStd', { ...RICH, realm })}
      </p>
    );
  }

  return (
    <p style={{ fontSize: 11, color: '#065f46', margin: '4px 0 0' }}>
      {t.rich('rhValid', { ...RICH, realm })}
      {realm === 'pam' && ' (Linux PAM standard auth)'}
      {realm === 'pve' && ' (Proxmox VE auth server)'}
    </p>
  );
}

/**
 * Inline screenshot helper. Renders gracefully if image is missing
 * (e.g. admin hasn't uploaded the docs yet).
 */
function ScreenshotBlock({ src, caption }) {
  const [errored, setErrored] = useState(false);
  if (errored) return null;
  return (
    <div style={{
      marginTop: 8, marginBottom: 4, padding: 6,
      background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8,
      display: 'inline-block', maxWidth: '100%',
    }}>
      <img
        src={src}
        alt={caption || ''}
        onError={() => setErrored(true)}
        style={{
          maxWidth: '100%', maxHeight: 320, display: 'block',
          borderRadius: 4,
        }}
      />
      {caption && (
        <div style={{
          marginTop: 4, fontSize: 10, color: '#64748b',
          fontStyle: 'italic', textAlign: 'center',
        }}>
          {caption}
        </div>
      )}
    </div>
  );
}

function TokenSetupGuide({ type }) {
  const t = useTranslations('sellerNodes');
  const [open, setOpen] = useState(false);
  return (
    <div style={{
      background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 10,
      marginBottom: 16, padding: 0, overflow: 'hidden',
    }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          width: '100%', textAlign: 'left', padding: '12px 14px',
          background: 'transparent', border: 'none', cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 8,
          fontSize: 13, fontWeight: 600, color: '#0f766e',
        }}
      >
        <KeyRound size={15} style={{ flexShrink: 0 }} /> {t('tgTitle', {
          type: type === 'PROXMOX' ? 'Proxmox VE' :
            type === 'VIRTUALIZOR' ? 'Virtualizor' :
            type === 'VIRTFUSION' ? 'VirtFusion' :
            'VMware vSphere',
        })}
        <span style={{ marginLeft: 'auto', fontSize: 11 }}>{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div style={{ padding: '0 16px 14px', fontSize: 12, color: '#1e293b', lineHeight: 1.6 }}>
          {type === 'VIRTFUSION' ? (
            <>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('tgVf1')}</div>
              <div style={{ marginBottom: 8, paddingLeft: 12 }}>{t.rich('tgVf1Body', RICH)}</div>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('tgVf2')}</div>
              <div style={{ marginBottom: 8, paddingLeft: 12 }}>{t.rich('tgVf2Body', RICH)}</div>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('tgVf3')}</div>
              <div style={{ marginBottom: 8, paddingLeft: 12 }}>{t.rich('tgVf3Body', RICH)}</div>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('tgVf4')}</div>
              <div style={{ paddingLeft: 12 }}>{t.rich('tgVf4Body', { ...RICH, ip4: NODEKPT_EGRESS_V4, ip6: NODEKPT_EGRESS_V6 })}</div>
              {/* New tab: the seller is mid-way through this form. */}
              <a href="/seller/nodes/virtfusion-guide" target="_blank" rel="noopener"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 12, fontWeight: 600, color: '#0f766e' }}>
                <BookOpen size={13} /> {t('tgVfFullGuide')} <ExternalLink size={12} />
              </a>
            </>
          ) : type === 'VIRTUALIZOR' ? (
            <>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('tgV1')}</div>
              <div style={{ marginBottom: 8, paddingLeft: 12 }}>
                {t.rich('tgV1Body', { ...RICH, url: 'https://<ip-server>:4085' })}
              </div>

              <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('tgV2')}</div>
              <div style={{ marginBottom: 8, paddingLeft: 12 }}>
                <code style={{ fontSize: 11, background: '#fff', padding: '1px 6px', borderRadius: 4 }}>Configuration → API Configuration</code>
                <br/>{t.rich('tgV2Body1', RICH)}
                <br/>{t('tgV2Body2')}
              </div>

              <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('tgV3')}</div>
              <div style={{ marginBottom: 8, paddingLeft: 12 }}>
                {t.rich('tgV3Body1', RICH)}
                <br/>{t.rich('tgV3Body2', { ...RICH, ip: '136.243.154.208' })}
              </div>

              <div style={{
                marginTop: 12, padding: 10, background: '#fef3c7',
                border: '1px solid #fcd34d', borderRadius: 6,
              }}>
                <strong style={{ color: '#92400e' }}>{t('tgFillForm')}</strong>
                <br/>• {t.rich('tgVF1', { ...RICH, ip: '136.243.175.61' })}
                <br/>• <strong>Port</strong>: <code>4085</code> (admin API)
                <br/>• {t.rich('tgVF3', RICH)}
                <br/>• {t.rich('tgVF4', RICH)}
              </div>
            </>
          ) : type === 'PROXMOX' ? (
            <>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('tgP1')}</div>
              <div style={{ marginBottom: 8, paddingLeft: 12 }}>
                <code style={{ fontSize: 11, background: '#fff', padding: '1px 6px', borderRadius: 4 }}>Datacenter → Permissions → Users → Add</code>
                <br /> {t.rich('tgP1Body', RICH)}
                <ScreenshotBlock src="/docs/proxmox/01-add-user.png"
                  caption="Add User — username: nodekpt, realm: Linux PAM standard auth, Enabled ✓" />
              </div>

              <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('tgP2')}</div>
              <div style={{ marginBottom: 8, paddingLeft: 12 }}>
                <code style={{ fontSize: 11, background: '#fff', padding: '1px 6px', borderRadius: 4 }}>Datacenter → Permissions → Roles → Create</code>
                <br /> {t.rich('tgP2Body', RICH)}
                <div style={{
                  marginTop: 6, fontFamily: 'var(--font-mono)', fontSize: 11,
                  background: '#fff', padding: '10px', borderRadius: 6, border: '1px solid #e2e8f0',
                }}>
                  <div style={{ marginBottom: 6, fontWeight: 700, color: '#0d9488' }}>📋 VM Lifecycle:</div>
                  ✓ VM.Allocate · VM.Audit · VM.Clone · VM.Console<br/>
                  ✓ VM.Config.CDROM · VM.Config.CPU · VM.Config.Cloudinit<br/>
                  ✓ VM.Config.Disk · VM.Config.HWType · VM.Config.Memory<br/>
                  ✓ VM.Config.Network · VM.Config.Options<br/>
                  ✓ VM.PowerMgmt · VM.Migrate · VM.Backup · VM.Snapshot
                  <div style={{ marginTop: 8, marginBottom: 6, fontWeight: 700, color: '#0d9488' }}>💾 Storage:</div>
                  ✓ Datastore.Allocate · Datastore.AllocateSpace · Datastore.Audit
                  <div style={{ marginTop: 8, marginBottom: 6, fontWeight: 700, color: '#0d9488' }}>{t('tgPrivSystem')}</div>
                  ✓ Sys.Audit · Sys.Modify
                  {/* SDN.Use is not optional. PVE 8+ puts even a plain vmbrN bridge under the
                      auto-created `localnetwork` SDN zone, and clone checks the SOURCE TEMPLATE's
                      NIC — so a role without it 403s on every clone. It was missing from this
                      checklist, which is how nodes got registered that could never provision. */}
                  <div style={{ marginTop: 8, marginBottom: 6, fontWeight: 700, color: '#0d9488' }}>{t('tgPrivSdn')}</div>
                  ✓ SDN.Use
                  {/* Guest-agent privilege is VERSION-SPECIFIC: VM.Monitor on PVE ≤8, but PVE 9
                      renamed it to VM.GuestAgent.Audit/Unrestricted. Naming the wrong one makes
                      `pveum role add` reject the whole list ("invalid privilege"). Auto-Setup
                      picks the right one per version; manual setup must match the node's PVE. */}
                  <div style={{ marginTop: 8, marginBottom: 6, fontWeight: 700, color: '#0d9488' }}>{t('tgPrivGuest')}</div>
                  ✓ VM.Monitor <span style={{ color: '#64748b' }}>{t('tgPrivPve8')}</span><br/>
                  ✓ VM.GuestAgent.Audit · VM.GuestAgent.Unrestricted <span style={{ color: '#64748b' }}>{t('tgPrivPve9')}</span>
                  <div style={{ marginTop: 8, marginBottom: 6, fontWeight: 700, color: '#0d9488' }}>{t('tgPrivPool')}</div>
                  ✓ Pool.Allocate
                </div>
                <div style={{
                  marginTop: 8, padding: 8, background: '#fef2f2',
                  border: '1px solid #fecaca', borderRadius: 6, fontSize: 11, color: '#991b1b', lineHeight: 1.5,
                }}>
                  {t.rich('tgSdnWarn', { ...RICH, err: 'Permission check failed (/sdn/zones/localnetwork/vmbr0, SDN.Use)' })}
                </div>
                <div style={{
                  marginTop: 8, padding: 8, background: '#fffbeb',
                  border: '1px solid #fde68a', borderRadius: 6, fontSize: 11, color: '#92400e',
                }}>
                  {t.rich('tgSysAudit1', RICH)}
                  <br/>
                  {t.rich('tgSysAudit2', RICH)}
                </div>
                <ScreenshotBlock src="/docs/proxmox/02-create-role-dropdown.png"
                  caption={t('tgShot2')} />
                <ScreenshotBlock src="/docs/proxmox/03-create-role-done.png"
                  caption={t('tgShot3')} />
              </div>

              <div style={{ fontWeight: 600, marginBottom: 6 }}>3. Assign Permission</div>
              <div style={{ marginBottom: 8, paddingLeft: 12 }}>
                <code style={{ fontSize: 11, background: '#fff', padding: '1px 6px', borderRadius: 4 }}>Datacenter → Permissions → Add → User Permission</code>
                <br /> {t.rich('tgP3Body', RICH)}
                <ScreenshotBlock src="/docs/proxmox/04-add-permission.png"
                  caption="Add User Permission — Path /, User nodekpt@pam, Role NodeKPTMarketplace, Propagate ✓" />
              </div>

              <div style={{ fontWeight: 600, marginBottom: 6 }}>4. Generate API Token</div>
              <div style={{ marginBottom: 8, paddingLeft: 12 }}>
                <code style={{ fontSize: 11, background: '#fff', padding: '1px 6px', borderRadius: 4 }}>Datacenter → Permissions → API Tokens → Add</code>
                <br /> {t.rich('tgP4Body', RICH)}
                <br /><br /> {t.rich('tgP4Save', RICH)}
              </div>

              <div style={{
                marginTop: 12, padding: 10, background: '#fef3c7',
                border: '1px solid #fcd34d', borderRadius: 6,
              }}>
                <strong style={{ color: '#92400e' }}>{t('tgFillFormMkpl')}</strong>
                <br/>• <strong>API User</strong>: <code>nodekpt@pam!mkpl</code>
                <br/>• {t.rich('tgPF2', { ...RICH, uuid: '12345678-abcd-ef01-2345-6789abcdef01' })}
              </div>
            </>
          ) : (
            <>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('tgW1')}</div>
              <div style={{ marginBottom: 8, paddingLeft: 12 }}>
                Administration → Single Sign On → Users and Groups → Add User<br/>
                Domain: <code>vsphere.local</code> · Username: <code>nodekpt</code>
              </div>

              <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('tgW2')}</div>
              <div style={{ marginBottom: 8, paddingLeft: 12 }}>
                Administration → Roles → New Role<br/>
                {t('tgW2Body')}
                <div style={{
                  marginTop: 6, fontFamily: 'var(--font-mono)', fontSize: 11,
                  background: '#fff', padding: '8px 10px', borderRadius: 6, border: '1px solid #e2e8f0',
                }}>
                  Virtual Machine → Configuration (all)<br/>
                  Virtual Machine → Interaction → Power on/off, Reset, Console<br/>
                  Virtual Machine → Provisioning → Clone, Deploy template<br/>
                  Resource → Assign VM to resource pool<br/>
                  Datastore → Allocate space
                </div>
              </div>

              <div style={{ fontWeight: 600, marginBottom: 6 }}>{t('tgW3')}</div>
              <div style={{ marginBottom: 8, paddingLeft: 12 }}>
                {t.rich('tgW3Body', RICH)}
              </div>

              <div style={{
                marginTop: 12, padding: 10, background: '#fef3c7',
                border: '1px solid #fcd34d', borderRadius: 6,
              }}>
                <strong style={{ color: '#92400e' }}>{t('tgFillFormShort')}</strong>
                <br/>• <strong>API User</strong>: <code>nodekpt@vsphere.local</code>
                <br/>• {t.rich('tgWF2', RICH)}
              </div>
            </>
          )}

          {/* Least-privilege tip names Proxmox/vSphere users — not VirtFusion tokens. */}
          {type !== 'VIRTFUSION' && (
            <div style={{
              marginTop: 12, padding: 10, background: '#fff',
              border: '1px dashed #cbd5e1', borderRadius: 6,
              fontSize: 11, color: 'var(--text-secondary)',
            }}>
              {t.rich('tgLeastPriv', RICH)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * VirtFusion hypervisor-group + base-package pickers (add form and edit modal).
 * onChange receives { groupId } or { packageId }.
 */
function VirtfusionPicker({ groups, packages, groupId, packageId, onChange, disabled }) {
  const t = useTranslations('sellerNodes');
  const gb = (mb) => (mb == null ? '?' : `${Math.round((Number(mb) / 1024) * 10) / 10} GB`);
  return (
    <>
      <div className="form-group">
        <label className="form-label">{t('vfGroup')}</label>
        <select className="form-input" value={groupId || ''} disabled={disabled} required
          onChange={(e) => onChange({ groupId: Number(e.target.value) || null })}>
          <option value="">{t('vfChoose')}</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id} disabled={!g.enabled}>
              {g.name}{g.default ? ` (${t('vfDefaultTag')})` : ''}{!g.enabled ? ` (${t('vfDisabledTag')})` : ''}
            </option>
          ))}
        </select>
      </div>
      <div className="form-group">
        <label className="form-label">{t('vfPackage')}</label>
        <select className="form-input" value={packageId || ''} disabled={disabled} required
          onChange={(e) => onChange({ packageId: Number(e.target.value) || null })}>
          <option value="">{t('vfChoose')}</option>
          {packages.map((p) => (
            <option key={p.id} value={p.id} disabled={!p.enabled}>
              {p.name} — {p.cpuCores ?? '?'} vCPU / {gb(p.memoryMb)} / {p.storageGb ?? '?'} GB{!p.enabled ? ` (${t('vfDisabledTag')})` : ''}
            </option>
          ))}
        </select>
        <p style={{ margin: '6px 2px 0', fontSize: 11.5, color: '#94a3b8', lineHeight: 1.5 }}>{t('vfPackageHint')}</p>
      </div>
    </>
  );
}

function NodeForm({ onCancel, onSaved }) {
  // For Proxmox: register via SSH (we mint the API token on the box). For
  // Virtualizor/VMware: stay manual (paste API key/password from the panel).
  const [form, setForm] = useState({
    name: '', type: 'PROXMOX', hostname: '', port: 8006, location: '',
    // Manual creds path (Virtualizor / VMware)
    apiUser: '', apiCredentials: '',
    // SSH auto-setup path (Proxmox)
    sshUser: 'root', sshPort: 22, sshAuthMode: 'password', sshPassword: '', sshKey: '',
    // VirtFusion: API token + the group/package picked after "Connect"
    vfToken: '', vfSelfSigned: false, vfGroupId: null, vfPackageId: null,
  });
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(''); // step label during 2-step Proxmox submit
  const [vfDisc, setVfDisc] = useState(null);   // { groups, packages } from the panel
  const [vfBusy, setVfBusy] = useState(false);
  const { addToast } = useToast();
  const t = useTranslations('sellerNodes');
  const tc = useTranslations('common');

  const isProxmox = form.type === 'PROXMOX';
  const isVmware = form.type === 'VMWARE';
  const isVirtfusion = form.type === 'VIRTFUSION';

  // VirtFusion: check the address + token and load the groups/packages to pick from.
  async function vfConnect() {
    if (!form.hostname.trim() || !form.vfToken.trim()) { addToast(t('vfConnectFirst'), 'error'); return; }
    setVfBusy(true);
    try {
      const r = await api.post('/api/seller/nodes/virtfusion/discover', {
        hostname: form.hostname.trim(), port: parseInt(form.port, 10) || undefined,
        apiToken: form.vfToken.trim(), allowSelfSigned: !!form.vfSelfSigned,
      });
      setVfDisc(r);
      const enabledPkgs = r.packages.filter((p) => p.enabled);
      const defGroup = r.groups.find((g) => g.default && g.enabled) || r.groups.find((g) => g.enabled);
      setForm((f) => ({
        ...f, hostname: r.hostname, port: r.port,
        vfGroupId: f.vfGroupId || defGroup?.id || null,
        vfPackageId: f.vfPackageId || (enabledPkgs.length === 1 ? enabledPkgs[0].id : null),
      }));
    } catch (e) {
      setVfDisc(null);
      addToast(e.message || t('nfAddFailed'), 'error');
    } finally { setVfBusy(false); }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (isProxmox) {
        // 2-step: create node shell → auto-setup via SSH (mints user/role/token).
        // If auto-setup fails the node row remains (INACTIVE) so the seller can
        // retry from its card without losing the form values they typed.
        if (form.sshAuthMode === 'password' && !form.sshPassword) {
          addToast(t('nfSshPwRequired'), 'error'); setBusy(false); return;
        }
        if (form.sshAuthMode === 'key' && !form.sshKey.trim()) {
          addToast(t('nfSshKeyRequired'), 'error'); setBusy(false); return;
        }
        setProgress(t('nfRegistering'));
        const created = await api.post('/api/seller/nodes', {
          name: form.name, type: 'PROXMOX', hostname: form.hostname,
          port: parseInt(form.port, 10) || 8006, location: form.location || undefined,
        });
        const nodeId = created.node.id;

        setProgress(t('nfSshSetup'));
        const setupBody = { sshUser: form.sshUser || 'root', sshPort: parseInt(form.sshPort, 10) || 22 };
        if (form.sshAuthMode === 'password') setupBody.password = form.sshPassword;
        else setupBody.privateKey = form.sshKey;
        const r = await api.post(`/api/seller/nodes/${nodeId}/auto-setup-proxmox`, setupBody);

        // Wipe local copies of the SSH secret material now that it's done.
        setForm((f) => ({ ...f, sshPassword: '', sshKey: '' }));
        addToast(r.healthOk ? t('nfConnected') : t('nfTokenCheckHealth'), r.healthOk ? 'success' : 'error');
        onSaved();
      } else if (isVirtfusion) {
        // One step: the server checks the panel, activates the node and syncs
        // its OS templates + capacity (activation in the response).
        if (!vfDisc || !form.vfGroupId || !form.vfPackageId) {
          addToast(t('vfConnectFirst'), 'error'); setBusy(false); return;
        }
        setProgress(t('nfRegistering'));
        const g = vfDisc.groups.find((x) => x.id === form.vfGroupId);
        const p = vfDisc.packages.find((x) => x.id === form.vfPackageId);
        const created = await api.post('/api/seller/nodes', {
          name: form.name, type: 'VIRTFUSION', hostname: form.hostname.trim(),
          port: parseInt(form.port, 10) || 443, apiCredentials: form.vfToken.trim(),
          location: form.location || undefined,
          panelConfig: {
            hypervisorGroupId: form.vfGroupId, packageId: form.vfPackageId,
            groupName: g?.name || null, packageName: p?.name || null,
            allowSelfSigned: !!form.vfSelfSigned,
          },
        });
        setForm((f) => ({ ...f, vfToken: '' }));
        const a = created.activation;
        if (a?.healthOk) addToast(t('vfAdded', { detected: a.osImages?.detected ?? 0 }), 'success');
        else addToast(t('vfAddedUnhealthy', { error: a?.error || '—' }), 'error');
        onSaved();
      } else if (isVmware) {
        // VMware / standalone ESXi (hybrid): the root credential serves BOTH the
        // SOAP API (port 443 — VM lifecycle) AND SSH (build / golden image), like
        // Proxmox. Steps: create node (API creds) → store SSH (same password,
        // best-effort — needs ESXi SSH enabled) → healthcheck to verify SOAP.
        if (!form.apiCredentials) {
          addToast(t('nfRootPwRequired'), 'error'); setBusy(false); return;
        }
        setProgress(t('nfRegistering'));
        const created = await api.post('/api/seller/nodes', {
          name: form.name, type: 'VMWARE', hostname: form.hostname,
          port: parseInt(form.port, 10) || 443,
          apiUser: form.sshUser || 'root', apiCredentials: form.apiCredentials,
          location: form.location || undefined,
        });
        const nodeId = created.node.id;

        let sshOk = false, sshErr = '';
        try {
          setProgress(t('nfVerifySsh'));
          await api.post(`/api/seller/nodes/${nodeId}/ssh`, {
            username: form.sshUser || 'root', port: parseInt(form.sshPort, 10) || 22,
            password: form.apiCredentials,
          });
          sshOk = true;
        } catch (e) { sshErr = e.message || ''; }

        try {
          setProgress(t('nfCheckSoap'));
          await api.post(`/api/seller/nodes/${nodeId}/healthcheck`, {});
        } catch { /* stays INACTIVE — seller can retry health from the node card */ }

        setForm((f) => ({ ...f, apiCredentials: '' }));
        addToast(
          sshOk ? t('nfVmwareOk')
                : t('nfVmwareSshMissing', { reason: sshErr || t('nfVmwareSshHint') }),
          sshOk ? 'success' : 'error',
        );
        onSaved();
      } else {
        // Manual API-credential path (Virtualizor).
        await api.post('/api/seller/nodes', {
          name: form.name, type: form.type, hostname: form.hostname,
          port: parseInt(form.port, 10), apiUser: form.apiUser,
          apiCredentials: form.apiCredentials, location: form.location || undefined,
        });
        addToast(t('nfAdded'), 'success');
        onSaved();
      }
    } catch (e) {
      addToast(e.message || t('nfAddFailed'), 'error');
    } finally {
      setBusy(false); setProgress('');
    }
  }

  return (
    <div className={styles.card} style={{ marginBottom: 16 }}>
      <h3 className={styles.cardTitle} style={{ marginBottom: 16 }}>{t('nfTitle')}</h3>

      {/* Mode hint — switches between SSH auto-setup (Proxmox) vs manual paste (others). */}
      {isProxmox ? (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: 12, background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 10, marginBottom: 14, fontSize: 12.5, color: '#0f766e', lineHeight: 1.55 }}>
          <Wand2 size={16} style={{ marginTop: 2, flexShrink: 0 }} />
          <div>
            {t.rich('nfProxmoxHint', RICH)}
          </div>
        </div>
      ) : isVirtfusion ? (
        <>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: 12, background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 10, marginBottom: 14, fontSize: 12.5, color: '#0f766e', lineHeight: 1.55 }}>
            <Plug size={16} style={{ marginTop: 2, flexShrink: 0 }} />
            <div>
              {t.rich('vfHint', RICH)}
              {' '}
              {/* New tab: the seller is mid-way through this form. */}
              <a href="/seller/nodes/virtfusion-guide" target="_blank" rel="noopener"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600, color: '#0f766e', textDecoration: 'underline', textUnderlineOffset: 2 }}>
                <BookOpen size={12} /> {t('tgVfFullGuide')}
              </a>
            </div>
          </div>
          <TokenSetupGuide type="VIRTFUSION" />
        </>
      ) : isVmware ? (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: 12, background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 10, marginBottom: 14, fontSize: 12.5, color: '#0f766e', lineHeight: 1.55 }}>
          <Wand2 size={16} style={{ marginTop: 2, flexShrink: 0 }} />
          <div>
            {t.rich('nfVmwareHint', RICH)}
          </div>
        </div>
      ) : (
        <TokenSetupGuide type={form.type} />
      )}

      <form onSubmit={submit}>
        <div className={styles.formGrid}>
          <div className="form-group">
            <label className="form-label">{t('nfName')}</label>
            <input className="form-input" placeholder={t('nfNamePh')}
              value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              required minLength={2} disabled={busy} />
          </div>
          <div className="form-group">
            <label className="form-label">{t('nfType')}</label>
            <select className="form-input" value={form.type} disabled={busy}
              onChange={(e) => {
                const ty = e.target.value;
                const port = ty === 'PROXMOX' ? 8006 : ty === 'VIRTUALIZOR' ? 4085 : 443;
                setForm({ ...form, type: ty, port });
                setVfDisc(null);
              }}>
              <option value="PROXMOX">Proxmox VE</option>
              <option value="VIRTUALIZOR">Virtualizor (KVM)</option>
              <option value="VIRTFUSION">VirtFusion</option>
              <option value="VMWARE">VMware vSphere</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">{isVirtfusion ? t('vfPanelUrl') : 'Hostname / IP'}</label>
            <input className="form-input" placeholder={isVirtfusion ? t('vfPanelUrlPh') : '192.168.1.100'}
              value={form.hostname} onChange={(e) => { setForm({ ...form, hostname: e.target.value }); if (isVirtfusion) setVfDisc(null); }}
              required disabled={busy} />
          </div>
          <div className="form-group">
            <label className="form-label">Port {isProxmox && <span style={{ color: '#94a3b8', fontWeight: 400 }}>(panel)</span>}{isVmware && <span style={{ color: '#94a3b8', fontWeight: 400 }}>(API/SOAP)</span>}</label>
            <input className="form-input" type="number" disabled={busy}
              value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} />
          </div>

          {/* SSH path (Proxmox) */}
          {isProxmox ? (
            <>
              <div className="form-group">
                <label className="form-label">SSH user</label>
                <input className="form-input" value={form.sshUser} disabled={busy}
                  onChange={(e) => setForm({ ...form, sshUser: e.target.value })}
                  placeholder="root" autoComplete="off" />
              </div>
              <div className="form-group">
                <label className="form-label">SSH port</label>
                <input className="form-input" type="number" min={1} max={65535} disabled={busy}
                  value={form.sshPort} onChange={(e) => setForm({ ...form, sshPort: e.target.value })} />
              </div>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">{t('nfSshAuth')}</label>
                <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
                  <button type="button" disabled={busy}
                    onClick={() => setForm({ ...form, sshAuthMode: 'password' })}
                    className={`btn btn-sm ${form.sshAuthMode === 'password' ? 'btn-primary' : 'btn-secondary'}`}>
                    Password
                  </button>
                  <button type="button" disabled={busy}
                    onClick={() => setForm({ ...form, sshAuthMode: 'key' })}
                    className={`btn btn-sm ${form.sshAuthMode === 'key' ? 'btn-primary' : 'btn-secondary'}`}>
                    Private key
                  </button>
                </div>
                {form.sshAuthMode === 'password' ? (
                  <input className="form-input" type="password" placeholder={t('nfRootPw')} disabled={busy}
                    value={form.sshPassword} onChange={(e) => setForm({ ...form, sshPassword: e.target.value })}
                    autoComplete="new-password" />
                ) : (
                  <textarea className="form-input" rows={5}
                    placeholder={'-----BEGIN OPENSSH PRIVATE KEY-----\n...\n-----END OPENSSH PRIVATE KEY-----'}
                    disabled={busy}
                    value={form.sshKey} onChange={(e) => setForm({ ...form, sshKey: e.target.value })}
                    style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }} />
                )}
              </div>
            </>
          ) : isVirtfusion ? (
            <>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">{t('vfToken')}</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input className="form-input" type="password" placeholder={t('vfTokenPh')} disabled={busy || vfBusy}
                    value={form.vfToken} onChange={(e) => { setForm({ ...form, vfToken: e.target.value }); setVfDisc(null); }}
                    autoComplete="new-password" required style={{ flex: '1 1 260px', minWidth: 0, fontFamily: 'var(--font-mono)' }} />
                  <button type="button" className="btn btn-secondary btn-sm" onClick={vfConnect} disabled={busy || vfBusy}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {vfBusy ? <RefreshCcw size={13} className="spin" /> : <Plug size={13} />} {vfBusy ? t('vfConnecting') : t('vfConnect')}
                  </button>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
                  <input type="checkbox" checked={!!form.vfSelfSigned} disabled={busy || vfBusy}
                    onChange={(e) => { setForm({ ...form, vfSelfSigned: e.target.checked }); setVfDisc(null); }} />
                  {t('vfSelfSigned')}
                </label>
                {vfDisc ? (
                  <p style={{ margin: '8px 2px 0', fontSize: 12, color: '#15803d', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <CheckCircle2 size={13} /> {t('vfConnectedInfo', { groups: vfDisc.groups.length, packages: vfDisc.packages.length })}
                  </p>
                ) : (
                  <p style={{ margin: '8px 2px 0', fontSize: 11.5, color: '#94a3b8' }}>{t('vfConnectFirst')}</p>
                )}
              </div>
              {vfDisc && (
                <VirtfusionPicker groups={vfDisc.groups} packages={vfDisc.packages}
                  groupId={form.vfGroupId} packageId={form.vfPackageId} disabled={busy}
                  onChange={(v) => setForm((f) => ({
                    ...f,
                    ...(v.groupId !== undefined ? { vfGroupId: v.groupId } : {}),
                    ...(v.packageId !== undefined ? { vfPackageId: v.packageId } : {}),
                  }))} />
              )}
            </>
          ) : isVmware ? (
            <>
              {/* VMware / standalone ESXi — root creds serve BOTH SOAP API (443) and SSH (build). */}
              <div className="form-group">
                <label className="form-label">Root user</label>
                <input className="form-input" value={form.sshUser} disabled={busy}
                  onChange={(e) => setForm({ ...form, sshUser: e.target.value })}
                  placeholder="root" autoComplete="off" />
              </div>
              <div className="form-group">
                <label className="form-label">SSH port</label>
                <input className="form-input" type="number" min={1} max={65535} disabled={busy}
                  value={form.sshPort} onChange={(e) => setForm({ ...form, sshPort: e.target.value })} />
              </div>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">{t('nfRootPw')}</label>
                <input className="form-input" type="password" placeholder={t('nfEsxiPwPh')} disabled={busy}
                  value={form.apiCredentials} onChange={(e) => setForm({ ...form, apiCredentials: e.target.value })}
                  autoComplete="new-password" required />
                <p style={{ margin: '6px 2px 0', fontSize: 11.5, color: '#94a3b8', lineHeight: 1.5 }}>
                  {t('nfEsxiPwNote', { apiPort: form.port || 443, sshPort: form.sshPort || 22 })}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="form-group">
                <label className="form-label">API Key</label>
                <input className="form-input"
                  placeholder={t('nfApiKeyPh')}
                  value={form.apiUser} onChange={(e) => setForm({ ...form, apiUser: e.target.value })}
                  autoComplete="off" disabled={busy} required />
              </div>
              <div className="form-group">
                <label className="form-label">API Password</label>
                <input className="form-input" type="password"
                  placeholder="32-char API Password"
                  value={form.apiCredentials} onChange={(e) => setForm({ ...form, apiCredentials: e.target.value })}
                  autoComplete="new-password" disabled={busy} required />
              </div>
            </>
          )}

          <div className="form-group">
            <label className="form-label">{t('nfLocation')}</label>
            <input className="form-input" placeholder="Jakarta, Indonesia" disabled={busy}
              value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </div>
        </div>

        {progress && (
          <div style={{ marginTop: 14, padding: 10, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13, color: '#475569', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={14} className="spin" /> {progress}
          </div>
        )}

        <div className={styles.formActions}>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {busy
              ? (isProxmox ? t('nfPreparing') : t('nfSaving'))
              : (isProxmox ? <><Wand2 size={14} /> {t('nfConnectSsh')}</> : t('nfSave'))}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel} disabled={busy}>{tc('cancel')}</button>
        </div>
      </form>

      <style>{`
        .spin { animation: nfSp 1s linear infinite; }
        @keyframes nfSp { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}

// ============================================================================
// NodeEditModal (edit existing — config, credential, capacity)
// ============================================================================
function NodeEditModal({ node, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: node.name || '',
    location: node.location || '',
    status: node.status || 'ACTIVE',
    maxConcurrent: node.maxConcurrent || 2,
    rateLimitPerMinute: node.rateLimitPerMinute || 5,
    maxRamPercent: node.maxRamPercent ?? '', // '' = platform default (90%)
    apiUser: node.apiUser || '',
    apiCredentials: '',  // empty = don't rotate
    clusterMode: !!node.clusterMode,
    preferredMember: node.preferredMember || '',
    haEnabled: !!node.haEnabled,
    defaultHaGroup: node.defaultHaGroup || '',
    // Add-on store pricing. Empty string = "don't sell this add-on" (server stores NULL).
    addonPriceVcpu: node.addonPriceVcpu ?? '',
    addonPriceRamGb: node.addonPriceRamGb ?? '',
    addonPriceDiskGb: node.addonPriceDiskGb ?? '',
    addonPriceBackup: node.addonPriceBackup ?? '',
    addonPriceIpv4: node.addonPriceIpv4 ?? '',
    addonMaxIpv4: node.addonMaxIpv4 ?? '',
    // Public uptime board opt-out (default true).
    publishUptime: node.publishUptime !== false,
    // VirtFusion: group / base package / TLS policy (panelConfig)
    vfGroupId: node.panelConfig?.hypervisorGroupId ?? null,
    vfPackageId: node.panelConfig?.packageId ?? null,
    vfSelfSigned: !!node.panelConfig?.allowSelfSigned,
  });
  const [busy, setBusy] = useState(false);
  const [vfOpts, setVfOpts] = useState(null); // { groups, packages } read with the stored token
  const [vfLoading, setVfLoading] = useState(false);
  const { addToast } = useToast();
  const t = useTranslations('sellerNodes');
  const tc = useTranslations('common');

  async function loadVfOptions() {
    setVfLoading(true);
    try { setVfOpts(await api.get(`/api/seller/nodes/${node.id}/virtfusion/options`)); }
    catch (e) { addToast(e.message || t('neSaveFailed'), 'error'); }
    finally { setVfLoading(false); }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {
        name: form.name,
        location: form.location || null,
        status: form.status,
        maxConcurrent: parseInt(form.maxConcurrent, 10),
        rateLimitPerMinute: parseInt(form.rateLimitPerMinute, 10),
        maxRamPercent: form.maxRamPercent === '' ? null : parseInt(form.maxRamPercent, 10),
      };
      // Cluster/HA fields only apply to hypervisors with native cluster support.
      // For VIRTUALIZOR they're hidden in the form and must not be sent (server
      // would otherwise persist stale toggles from the loaded row).
      if (node.type === 'PROXMOX' || node.type === 'VMWARE') {
        body.clusterMode = !!form.clusterMode;
        body.preferredMember = form.preferredMember || null;
        body.haEnabled = !!form.haEnabled;
        body.defaultHaGroup = form.defaultHaGroup || null;
      }
      // Update API User kalau berubah (untuk fix typo realm tanpa rotate token)
      if (form.apiUser && form.apiUser !== node.apiUser) {
        body.apiUser = form.apiUser.trim();
      }
      if (form.apiCredentials) body.apiCredentials = form.apiCredentials;
      // Add-on pricing — empty string disables the add-on (server stores NULL,
      // which the buyer storefront uses as the "hide row" signal).
      body.addonPriceVcpu = form.addonPriceVcpu === '' ? null : Number(form.addonPriceVcpu);
      body.addonPriceRamGb = form.addonPriceRamGb === '' ? null : Number(form.addonPriceRamGb);
      body.addonPriceDiskGb = form.addonPriceDiskGb === '' ? null : Number(form.addonPriceDiskGb);
      body.addonPriceBackup = form.addonPriceBackup === '' ? null : Number(form.addonPriceBackup);
      if (node.type === 'PROXMOX') {
        body.addonPriceIpv4 = form.addonPriceIpv4 === '' ? null : Number(form.addonPriceIpv4);
        body.addonMaxIpv4 = form.addonMaxIpv4 === '' ? null : Number(form.addonMaxIpv4);
      }
      body.publishUptime = !!form.publishUptime;
      if (node.type === 'VIRTFUSION') {
        const pc = node.panelConfig || {};
        const changed = form.vfGroupId !== (pc.hypervisorGroupId ?? null)
          || form.vfPackageId !== (pc.packageId ?? null)
          || !!form.vfSelfSigned !== !!pc.allowSelfSigned;
        if (changed && form.vfGroupId && form.vfPackageId) {
          const g = vfOpts?.groups.find((x) => x.id === form.vfGroupId);
          const p = vfOpts?.packages.find((x) => x.id === form.vfPackageId);
          body.panelConfig = {
            hypervisorGroupId: form.vfGroupId, packageId: form.vfPackageId,
            groupName: g?.name ?? (form.vfGroupId === pc.hypervisorGroupId ? pc.groupName ?? null : null),
            packageName: p?.name ?? (form.vfPackageId === pc.packageId ? pc.packageName ?? null : null),
            allowSelfSigned: !!form.vfSelfSigned,
          };
        }
      }
      await api.put(`/api/seller/nodes/${node.id}`, body);
      addToast(t('neSaved'), 'success');
      onSaved();
    } catch (e) {
      addToast(e.message || t('neSaveFailed'), 'error');
    } finally { setBusy(false); }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)',
      display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
      paddingTop: 40, zIndex: 9000, backdropFilter: 'blur(2px)',
      overflowY: 'auto',
    }}>
      <div
        style={{
          background: '#fff', borderRadius: 14, padding: 24,
          maxWidth: 600, width: '95%', boxShadow: '0 24px 48px rgba(15,23,42,0.2)',
          marginBottom: 40,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, overflowWrap: 'anywhere' }}>{t('neTitle', { name: node.name })}</h3>
            <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
              {t('neIdentityNote')}
            </p>
          </div>
          <button onClick={onClose} aria-label={tc('close')} className="btn btn-sm btn-secondary" style={{ padding: '4px 8px', flexShrink: 0 }}>
            <X size={14} />
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, marginBottom: 16 }}>
            <div className="form-group">
              <label className="form-label">{t('nfName')}</label>
              <input className="form-input" value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-input" value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">{t('neStatusActive')}</option>
                <option value="MAINTENANCE">{t('neStatusMaint')}</option>
                <option value="INACTIVE">{t('neStatusInactive')}</option>
              </select>
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">{t('nfLocation')}</label>
              <input className="form-input" value={form.location || ''}
                onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Jakarta, Indonesia" />
            </div>
          </div>

          {/* Public uptime board opt-in */}
          <div style={{
            background: '#f8fafc', border: '1px solid #e2e8f0',
            borderRadius: 10, padding: 14, marginBottom: 16,
          }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={!!form.publishUptime}
                onChange={(e) => setForm({ ...form, publishUptime: e.target.checked })}
                style={{ marginTop: 2 }}
              />
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a' }}>
                  {t('nePublishUptime')}
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                  {t.rich('nePublishUptimeDesc', { cs: (c) => <code style={{ background: '#e2e8f0', padding: '1px 5px', borderRadius: 4 }}>{c}</code> })}
                </div>
              </div>
            </label>
          </div>

          {/* Capacity tuning panel */}
          <div style={{
            background: '#f0fdfa', border: '1px solid #99f6e4',
            borderRadius: 10, padding: 14, marginBottom: 16,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <Activity size={16} color="#0f766e" />
              <strong style={{ color: '#0f766e' }}>Capacity Tuning</strong>
            </div>
            <p style={{ fontSize: 12, color: '#475569', margin: '0 0 12px' }}>
              {t('neCapacityDesc')}
            </p>
            <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Max Concurrent (1-20)</label>
                <input className="form-input" type="number" min={1} max={20}
                  value={form.maxConcurrent}
                  onChange={(e) => setForm({ ...form, maxConcurrent: e.target.value })} required />
                <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
                  {t('neMaxConcDesc')}
                </p>
              </div>
              <div className="form-group">
                <label className="form-label">{t('neRateLimit')}</label>
                <input className="form-input" type="number" min={1} max={100}
                  value={form.rateLimitPerMinute}
                  onChange={(e) => setForm({ ...form, rateLimitPerMinute: e.target.value })} required />
                <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
                  {t('neRateLimitDesc')}
                </p>
              </div>
              <div className="form-group">
                <label className="form-label">{t('neRamLimit')}</label>
                <input className="form-input" type="number" min={50} max={100}
                  value={form.maxRamPercent} placeholder="90"
                  onChange={(e) => setForm({ ...form, maxRamPercent: e.target.value })} />
                <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
                  {t('neRamLimitDesc')}
                </p>
              </div>
            </div>
          </div>

          {/* Cluster & HA — only for hypervisors with a real cluster concept.
              Virtualizor groups slave servers via panel-side settings, not via
              this row, so the section would be misleading. */}
          {(node.type === 'PROXMOX' || node.type === 'VMWARE') && (
          <div style={{
            padding: 12, marginBottom: 16, background: '#f0fdfa', borderRadius: 8,
            border: '1px solid #99f6e4',
          }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#0d9488', marginBottom: 8 }}>
              🌐 Cluster & High-Availability
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, fontSize: 13 }}>
              <input type="checkbox" checked={!!form.clusterMode}
                onChange={(e) => setForm({ ...form, clusterMode: e.target.checked })} />
              {t('neClusterMode', { kind: node.type === 'PROXMOX' ? 'Proxmox' : 'vCenter' })}
            </label>
            {form.clusterMode && (
              <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: 11 }}>Preferred Member ({node.type === 'PROXMOX' ? 'PVE node name' : 'ESXi host'})</label>
                  <input className="form-input" type="text" placeholder={node.type === 'PROXMOX' ? 'pve01' : 'esxi-01.local'}
                    value={form.preferredMember}
                    onChange={(e) => setForm({ ...form, preferredMember: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: 11 }}>{t('neHaGroup')}</label>
                  <input className="form-input" type="text" placeholder="ha-group-1"
                    value={form.defaultHaGroup}
                    onChange={(e) => setForm({ ...form, defaultHaGroup: e.target.value })} />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                    <input type="checkbox" checked={!!form.haEnabled}
                      onChange={(e) => setForm({ ...form, haEnabled: e.target.checked })} />
                    {t('neHaEnabled')}
                  </label>
                </div>
              </div>
            )}
          </div>
          )}

          {/* API credential fields — labels & hints differ per hypervisor.
              PROXMOX:    user@realm!tokenId  + token-secret (UUID)
              VMWARE:     user@vsphere.local  + password
              VIRTUALIZOR: 32-char apikey     + 32-char apipass (both from Admin → API) */}
          {node.type === 'VIRTFUSION' && (
            <div style={{ background: 'var(--bg-secondary, #f8fafc)', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: 10, padding: 14, marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}><Plug size={14} /> {t('vfEditTitle')}</strong>
                <button type="button" className="btn btn-secondary btn-sm" onClick={loadVfOptions} disabled={busy || vfLoading}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <RefreshCcw size={12} className={vfLoading ? 'spin' : undefined} /> {vfLoading ? t('vfLoading') : t('vfLoadOptions')}
                </button>
              </div>
              {vfOpts ? (
                <div className={styles.formGrid}>
                  <VirtfusionPicker groups={vfOpts.groups} packages={vfOpts.packages}
                    groupId={form.vfGroupId} packageId={form.vfPackageId} disabled={busy}
                    onChange={(v) => setForm((f) => ({
                      ...f,
                      ...(v.groupId !== undefined ? { vfGroupId: v.groupId } : {}),
                      ...(v.packageId !== undefined ? { vfPackageId: v.packageId } : {}),
                    }))} />
                </div>
              ) : (
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  {t.rich('vfPanelLine', {
                    ...RICH,
                    group: node.panelConfig?.groupName || `#${node.panelConfig?.hypervisorGroupId ?? '?'}`,
                    pkg: node.panelConfig?.packageName || `#${node.panelConfig?.packageId ?? '?'}`,
                  })}
                </div>
              )}
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)', marginTop: 10 }}>
                <input type="checkbox" checked={!!form.vfSelfSigned} disabled={busy}
                  onChange={(e) => setForm({ ...form, vfSelfSigned: e.target.checked })} />
                {t('vfSelfSigned')}
              </label>
            </div>
          )}

          {node.type !== 'VIRTFUSION' && (
          <div className="form-group" style={{ marginBottom: 12 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <KeyRound size={13} /> {node.type === 'VIRTUALIZOR' ? 'API Key' : 'API User'}
            </label>
            <input className="form-input" type="text"
              placeholder={
                node.type === 'VIRTUALIZOR' ? t('nfApiKeyPh') :
                node.type === 'VMWARE' ? 'nodekpt@vsphere.local' :
                'nodekpt@pam!mkpl'
              }
              value={form.apiUser}
              onChange={(e) => setForm({ ...form, apiUser: e.target.value })}
              style={{ fontFamily: 'var(--font-mono)' }} />
            {node.type === 'PROXMOX' && (
              <RealmHint apiUser={form.apiUser}
                onAutoFix={(fixed) => setForm({ ...form, apiUser: fixed })} />
            )}
            {node.type === 'VIRTUALIZOR' && (
              <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
                {t('neVirtKeyHint')}
              </p>
            )}
          </div>
          )}

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <KeyRound size={13} /> {t('neRotate', {
                what: node.type === 'VIRTUALIZOR' ? 'API Password' :
                  node.type === 'VMWARE' ? 'API Password' :
                  'API Token',
              })}
            </label>
            <input className="form-input" type="password" autoComplete="new-password"
              placeholder={t('neRotatePh')}
              value={form.apiCredentials}
              onChange={(e) => setForm({ ...form, apiCredentials: e.target.value })} />
            <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
              {node.type === 'VIRTUALIZOR'
                ? t('neRotateVirt')
                : node.type === 'VMWARE'
                  ? t('neRotateVmw')
                  : node.type === 'VIRTFUSION'
                    ? t('neRotateVf')
                    : t('neRotatePve')}
            </p>
          </div>

          {/* Add-on store pricing panel — kosongkan field untuk men-disable
              add-on. Buyer storefront menyembunyikan baris yang null. */}
          <div style={{
            background: '#fef9c3', border: '1px solid #fde047',
            borderRadius: 10, padding: 14, marginBottom: 16,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <strong style={{ color: '#854d0e' }}>Add-on Store Pricing</strong>
            </div>
            <p style={{ fontSize: 12, color: '#713f12', margin: '0 0 12px' }}>
              {t('neAddonDesc')}
            </p>
            <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">{t('nePriceVcpu')}</label>
                <input className="form-input" type="number" min={0} step={100}
                  placeholder={t('neExample', { n: 15000 })}
                  value={form.addonPriceVcpu}
                  onChange={(e) => setForm({ ...form, addonPriceVcpu: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">{t('nePriceRam')}</label>
                <input className="form-input" type="number" min={0} step={100}
                  placeholder={t('neExample', { n: 10000 })}
                  value={form.addonPriceRamGb}
                  onChange={(e) => setForm({ ...form, addonPriceRamGb: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">{t('nePriceDisk')}</label>
                <input className="form-input" type="number" min={0} step={100}
                  placeholder={t('neExample', { n: 500 })}
                  value={form.addonPriceDiskGb}
                  onChange={(e) => setForm({ ...form, addonPriceDiskGb: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">{t('nePriceBackup')}</label>
                <input className="form-input" type="number" min={0} step={1000}
                  placeholder={t('neExample', { n: 25000 })}
                  value={form.addonPriceBackup}
                  onChange={(e) => setForm({ ...form, addonPriceBackup: e.target.value })} />
              </div>
              {node.type === 'PROXMOX' && <>
                <div className="form-group">
                  <label className="form-label" htmlFor="node-ipv4-price">{t('nePriceIpv4')}</label>
                  <input id="node-ipv4-price" className="form-input" type="number" min={1} max={10000000} step={1}
                    value={form.addonPriceIpv4} onChange={(e) => setForm({ ...form, addonPriceIpv4: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="node-ipv4-max">{t('neMaxIpv4')}</label>
                  <input id="node-ipv4-max" className="form-input" type="number" min={1} max={16} step={1}
                    value={form.addonMaxIpv4} onChange={(e) => setForm({ ...form, addonMaxIpv4: e.target.value })} />
                </div>
                <p style={{ gridColumn: '1 / -1', fontSize: 12, color: '#713f12', margin: 0 }}>{t('neIpv4Hint')}</p>
              </>}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>{tc('cancel')}</button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
              {busy ? t('neSaving') : t('neSaveChanges')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ProxmoxAutoSetupModal — SSH-driven token provisioning. Replaces the manual
// pveum flow with one form: seller hands over root SSH once, we create the
// dedicated user/role/permission/token on the box and rotate the credential
// into the node row. SSH creds are submitted, used in-memory by the backend,
// and discarded on success — never stored.
function ProxmoxAutoSetupModal({ node, onClose, onDone }) {
  const [authMode, setAuthMode] = useState('password'); // 'password' | 'key'
  const [sshUser, setSshUser] = useState('root');
  const [sshPort, setSshPort] = useState(22);
  const [password, setPassword] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // { ok, healthOk, error, ... }
  const { addToast } = useToast();
  const t = useTranslations('sellerNodes');
  const tc = useTranslations('common');

  async function submit(e) {
    e.preventDefault();
    if (authMode === 'password' && !password) return addToast(t('nfSshPwRequired'), 'error');
    if (authMode === 'key' && !privateKey.trim()) return addToast(t('nfSshKeyRequired'), 'error');
    setBusy(true);
    setResult(null);
    try {
      const body = { sshUser: sshUser.trim() || 'root', sshPort: Number(sshPort) || 22 };
      if (authMode === 'password') body.password = password;
      else body.privateKey = privateKey;
      const r = await api.post(`/api/seller/nodes/${node.id}/auto-setup-proxmox`, body);
      // Wipe local copies of the secret material now that the request landed.
      setPassword(''); setPrivateKey('');
      setResult({ ok: true, ...r });
      addToast(r.healthOk ? t('asSuccess') : t('asTokenHealthFail'), r.healthOk ? 'success' : 'error');
    } catch (err) {
      setResult({ ok: false, error: err.message });
      addToast(err.message || t('asFailed'), 'error');
    } finally {
      setBusy(false);
    }
  }

  // Wipe secrets when the dialog closes — defense in depth against keeping the
  // user's root password in a React state slot longer than necessary.
  function closeAndWipe() {
    setPassword(''); setPrivateKey('');
    if (result?.ok) onDone(); else onClose();
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 16,
    }}>
      <div style={{
        background: '#fff', borderRadius: 14, maxWidth: 540, width: '100%',
        maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,.25)',
      }}>
        <div style={{ padding: '18px 22px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Wand2 size={20} color="#0d9488" />
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#0f172a' }}>Auto-Setup Proxmox</h2>
          <button onClick={closeAndWipe} aria-label={tc('close')} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: 22 }}>
          {result?.ok ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <div style={{ width: 36, height: 36, borderRadius: 999, background: result.healthOk ? '#d1fae5' : '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Stethoscope size={18} color={result.healthOk ? '#065f46' : '#92400e'} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>{result.healthOk ? t('asDoneTitle') : t('asTokenTitle')}</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    {result.healthOk ? t('asDoneDesc') : t('asHealthDesc')}
                  </div>
                </div>
              </div>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 12, fontSize: 13, color: '#475569' }}>
                <div><b>API User:</b> <code style={{ fontFamily: 'var(--font-mono)' }}>{result.apiUser}</code></div>
                {result.nodeName && <div><b>Node name:</b> <code style={{ fontFamily: 'var(--font-mono)' }}>{result.nodeName}</code></div>}
                {result.healthError && <div style={{ marginTop: 8, color: '#b45309' }}><b>Health error:</b> {result.healthError}</div>}
              </div>
              <button onClick={onDone} className="btn btn-primary" style={{ width: '100%', marginTop: 16, justifyContent: 'center' }}>
                {t('asCloseRefresh')}
              </button>
            </div>
          ) : (
            <form onSubmit={submit}>
              <div style={{ marginBottom: 16, padding: 12, background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 8, fontSize: 12.5, color: '#0f766e', lineHeight: 1.55 }}>
                {t.rich('asIntro', { ...RICH, host: node.hostname })}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 100px', gap: 10, marginBottom: 12 }}>
                <Field label="SSH user">
                  <input className="autoIpt" value={sshUser} onChange={(e) => setSshUser(e.target.value)} placeholder="root" disabled={busy} />
                </Field>
                <Field label="Port">
                  <input className="autoIpt" type="number" min={1} max={65535} value={sshPort} onChange={(e) => setSshPort(e.target.value)} disabled={busy} />
                </Field>
              </div>

              <div style={{ marginBottom: 10, display: 'flex', gap: 6 }}>
                <button type="button" onClick={() => setAuthMode('password')} disabled={busy} className={`btn btn-sm ${authMode === 'password' ? 'btn-primary' : 'btn-secondary'}`}>Password</button>
                <button type="button" onClick={() => setAuthMode('key')} disabled={busy} className={`btn btn-sm ${authMode === 'key' ? 'btn-primary' : 'btn-secondary'}`}>Private key</button>
              </div>

              {authMode === 'password' ? (
                <Field label={t('nfRootPw')}>
                  <input className="autoIpt" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" disabled={busy} autoComplete="off" />
                </Field>
              ) : (
                <Field label="Private key (OpenSSH / PEM)">
                  <textarea className="autoIpt" rows={6} value={privateKey} onChange={(e) => setPrivateKey(e.target.value)} placeholder="-----BEGIN OPENSSH PRIVATE KEY-----&#10;...&#10;-----END OPENSSH PRIVATE KEY-----" disabled={busy} style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }} />
                </Field>
              )}

              {result?.error && (
                <div style={{ marginTop: 10, padding: 10, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, fontSize: 13, color: '#991b1b' }}>
                  <AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
                  {result.error}
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
                <button type="submit" disabled={busy} className="btn btn-primary" style={{ flex: 1, justifyContent: 'center', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {busy ? <><Activity size={15} className="spin" /> {t('asRunning')}</> : <><Wand2 size={15} /> {t('asRun')}</>}
                </button>
                <button type="button" onClick={closeAndWipe} disabled={busy} className="btn btn-secondary">{tc('cancel')}</button>
              </div>
            </form>
          )}
        </div>

        <style>{`
          .autoIpt { width: 100%; box-sizing: border-box; border: 1px solid #cbd5e1; border-radius: 7px; padding: 8px 10px; font-size: 13px; outline: none; font-family: inherit; }
          .autoIpt:focus { border-color: #0d9488; box-shadow: 0 0 0 3px rgba(13,148,136,.15); }
          .autoIpt:disabled { background: #f1f5f9; cursor: not-allowed; }
          .spin { animation: asSp 1s linear infinite; }
          @keyframes asSp { to { transform: rotate(360deg); } }
        `}</style>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label style={{ display: 'block' }}>
      <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 5 }}>{label}</span>
      {children}
    </label>
  );
}
