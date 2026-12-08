'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { RefreshCw, Server, UserPlus, UserMinus, Loader2, Clock, X, ArrowRightLeft, Check, Copy, ShieldAlert, SlidersHorizontal, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../../../../lib/api';
import { inventoryVmAddress } from '../../../../lib/vmAddress.mjs';
import { osLabel } from '../../../../lib/osIcon';
import { useToast } from '../../../../components/Toast';
import styles from '../../../../components/dashboard.module.css';
import EscapeToClose from '../../../../components/EscapeToClose';
import SellerVmCreate from '../../../../components/SellerVmCreate';
import SellerVmResizeModal from '../../../../components/SellerVmResizeModal';
import AssignModal from '../../../../components/SellerVmAssignModal';
import SellerVmTerminateModal from '../../../../components/SellerVmTerminateModal';
import ServerQuickActions from '../../../../components/ServerQuickActions';
import useStatusLabel from '../../../../lib/useStatusLabel';
import v from '../../../../buyer/vps/vpsList.module.css';
import ds from '../../../../components/vpsDashboard.module.css';

// Same dot/badge tones as the buyer's My VPS list.
const TONE = { RUNNING: 'ok', CREATING: 'warn', PAUSED: 'warn', STOPPED: 'bad', ERROR: 'bad' };

export default function SellerNodeVmsPage({ params }) {
  const { id: nodeId } = use(params);
  const t = useTranslations('sellerNodeVms');
  const tc = useTranslations('common');
  const tb = useTranslations('buyerVps');
  const tVm = useTranslations('sellerVmCreate');
  const td = useTranslations('vpsDashboard');
  const tt = useTranslations('sellerVmTerminate');
  const [terminateVm,setTerminateVm]=useState(null);
  const sl = useStatusLabel();
  const router = useRouter();
  const [vms, setVms] = useState([]);
  const [schedules, setSchedules] = useState({}); // vmId → pending/recent scheduled assign
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(null);
  const [assignVm, setAssignVm] = useState(null); // VM row being assigned
  const [unassigning, setUnassigning] = useState(null); // vmId currently being unassigned
  const [transferVm, setTransferVm] = useState(null); // managed VM row being transferred
  const [resizeVm, setResizeVm] = useState(null);     // VM row being resized (managed or not)
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const data = await api.get(`/api/seller/nodes/${nodeId}/vms`);
      setVms(data.vms || []);
      setSchedules(data.schedules || {});
    } catch (e) {
      setError(e.message || t('loadError'));
    } finally { setLoading(false); }
  }, [nodeId]);

  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);
  useEffect(() => { api.get('/api/seller/packages').then((d) => setPackages(d.packages || d || [])).catch(() => {}); }, []);

  // Release an adopted VM from its buyer (undo a mis-assignment). The VM keeps
  // running on the node — only the buyer link, NAT, and order are dropped.
  async function unassign(vm) {
    if (!confirm(t('unassignConfirm', { buyer: vm.managedBy?.buyer || 'buyer' }))) return;
    setUnassigning(vm.vmId);
    try {
      const r = await api.post(`/api/seller/nodes/${nodeId}/vms/${vm.vmId}/unassign`, { confirm: true });
      addToast(r.message || t('unassignSuccess'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('unassignError'), 'error');
    } finally { setUnassigning(null); }
  }

  async function cancelSchedule(vm) {
    if (!confirm(t('schedCancelConfirm'))) return;
    try {
      const r = await api.post(`/api/seller/nodes/${nodeId}/vms/${vm.vmId}/schedule-assign/cancel`);
      addToast(r.message || t('schedCancelled'), 'success');
      await load();
    } catch (e) { addToast(e.message, 'error'); }
  }

  async function copyIp(ip, key) {
    try { await navigator.clipboard.writeText(ip); setCopied(key); setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500); }
    catch { addToast(td('copyError'), 'error'); }
  }

  // Row click opens the VM, unless the click was on a control or ended a text selection (as on the buyer list).
  const openRow = (e, href) => {
    if (e.target.closest('a, button, input, label')) return;
    if (window.getSelection?.().toString()) return;
    router.push(href);
  };

  const unmanaged = vms.filter((vm) => !vm.managed).length;
  const fmtSched = (d) => new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const ipOf = inventoryVmAddress;
  const q = query.trim().toLowerCase();
  const shown = q ? vms.filter((vm) => [vm.name, vm.vmId, ipOf(vm), vm.managedBy?.buyer].some((x) => String(x || '').toLowerCase().includes(q))) : vms;

  return (
    <div className={ds.theme}>
      <div className={v.head}>
        <div>
          <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Server size={22} /> {t('vmsAtNode')}
          </h1>
          <p className={styles.pageSubtitle}>
            {t('subtitle', { total: vms.length, unassigned: unmanaged })}
          </p>
        </div>
        <div className={v.tools}>
          {vms.length > 0 && (
            <div className={v.search}>
              <Search size={15} className={v.searchIcon} aria-hidden="true" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tb('searchPlaceholder')} aria-label={tb('searchPlaceholder')} />
              {query && <button type="button" className={v.searchClear} onClick={() => setQuery('')} aria-label={tb('searchClear')}><X size={13} /></button>}
            </div>
          )}
          <button type="button" className={ds.iconButton} onClick={load} disabled={loading} aria-label={tc('refresh')} title={tc('refresh')}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} aria-hidden="true" />
          </button>
          <Link className={v.deploy} href={`/seller/nodes/${nodeId}/vms/create`}>
            <Plus size={16} strokeWidth={2.3} aria-hidden="true" />{tVm('title')}
          </Link>
        </div>
      </div>

      {terminateVm && <SellerVmTerminateModal nodeId={nodeId} vmId={terminateVm.vmId} hostname={terminateVm.sellerVm?.hostname || terminateVm.name} onClose={()=>setTerminateVm(null)} onDone={()=>{setTerminateVm(null);addToast(tt('accepted'),'success');load();}} />}
      <SellerVmCreate key={nodeId} nodeId={nodeId} onInventoryChange={load} />

      {error && <p role="alert" className={`${v.strip} ${v.red}`} style={{ margin: '0 0 10px' }}>{error}</p>}

      <div className={v.wrap}>
        <div className={v.table}>
          <div className={v.cols} aria-hidden="true">
            <span>{tb('colServer')}</span>
            <span>{t('colNetwork')}</span>
            <span>{t('colNodekptStatus')}</span>
            <span>{t('colAction')}</span>
          </div>
          {loading && !vms.length ? (
            <div className={v.empty} role="status"><Loader2 size={22} className="spin" aria-hidden="true" />{tc('loading')}</div>
          ) : !vms.length ? (
            <div className={v.empty}><Server size={28} aria-hidden="true" /><strong>{t('noVms')}</strong></div>
          ) : !shown.length ? (
            <div className={v.empty}><Search size={28} aria-hidden="true" /><strong>{tb('noMatchTitle')}</strong><span>{tb('noMatch', { q: query.trim() })}</span></div>
          ) : shown.map((vm) => {
            const href = `/seller/nodes/${nodeId}/vms/${vm.vmId}`;
            const tone = TONE[vm.status] || '';
            const ip = ipOf(vm);
            const sched = schedules[vm.vmId];
            const spec = [vm.cores ? `${vm.cores} vCPU` : null, vm.ramMb ? `${Math.round((vm.ramMb / 1024) * 10) / 10} GB RAM` : null, vm.diskGb ? `${vm.diskGb} GB` : null, `VMID ${vm.vmId}`, vm.sellerVm?.osTemplate ? osLabel(vm.sellerVm.osTemplate) : null].filter(Boolean).join(' · ');
            const items = [
              !vm.managed && vm.sellerVm?.canAssign && {key:'terminate',label:tt('title'),Icon:Trash2,danger:true,onClick:()=>setTerminateVm(vm)},
              { key: 'resize', label: t('resize'), Icon: SlidersHorizontal, onClick: () => setResizeVm(vm) },
              vm.managed && vm.managedBy?.vpsId && { key: 'transfer', label: t('transfer'), Icon: ArrowRightLeft, onClick: () => setTransferVm(vm) },
              !vm.managed && sched?.status === 'PENDING' && { key: 'schedCancel', label: t('schedCancel'), Icon: X, onClick: () => cancelSchedule(vm) },
              vm.managed && vm.managedBy?.adopted && { key: 'unassign', label: t('unassign'), Icon: UserMinus, danger: true, disabled: unassigning === vm.vmId, onClick: () => unassign(vm) },
            ].filter(Boolean);
            return (
              <div key={vm.vmId} className={v.item}>
                <div className={`${v.row} ${v.clickable}`} onClick={(e) => openRow(e, href)}>
                  <div className={v.server}>
                    <span className={v.dotWrap} title={sl(vm.status)}><span className={`${v.dot} ${v[tone] || ''}`} /></span>
                    <div className={v.ident}>
                      <div className={v.title}>
                        <Link href={href} className={v.host}>{vm.name}</Link>
                        <span className={`${v.badge} ${v[tone] || ''}`}>{sl(vm.status)}</span>
                      </div>
                      <div className={v.spec} title={spec}>{spec}</div>
                    </div>
                  </div>
                  <div className={v.net}>
                    <div className={v.ipLine}>
                      <span className={`${v.ip} ${ip ? '' : v.muted}`}>{ip || '—'}</span>
                      {ip && (
                        <button type="button" className={v.iconBtn} onClick={() => copyIp(ip, vm.vmId)} aria-label={tb('copyLabel', { label: 'IP' })} title={tb('copyLabel', { label: 'IP' })}>
                          {copied === vm.vmId ? <Check size={13} className={v.copied} /> : <Copy size={13} />}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className={v.assign}>
                    {vm.managed ? (
                      <>
                        <span className={`${v.badge} ${v.ok}`} style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}><Check size={12} aria-hidden="true" />{vm.managedBy?.buyer || t('managed')}</span>
                        {vm.managedBy?.orderNumber && <Link href={`/seller/orders/${vm.managedBy.orderNumber}`} className={v.link}>{vm.managedBy.orderNumber}</Link>}
                      </>
                    ) : sched && ['PENDING', 'RUNNING'].includes(sched.status) ? (
                      <span className={v.ends} style={{ whiteSpace: 'normal' }}>
                        <Clock size={12} aria-hidden="true" />
                        {sched.status === 'RUNNING' ? t('schedRunning') : `${t('schedFor', { buyer: sched.buyerEmail })} · ${fmtSched(sched.runAt)}`}
                      </span>
                    ) : sched?.status === 'FAILED' ? (
                      <span className={`${v.badge} ${v.bad}`} title={sched.lastError || ''}><ShieldAlert size={12} aria-hidden="true" />{t('schedFailed')}</span>
                    ) : (
                      <span className={v.price}>{t('notAssigned')}</span>
                    )}
                  </div>
                  <div className={v.colActions}>
                    {!vm.managed && (
                      <button type="button" className={v.btnPrimary} onClick={() => setAssignVm(vm)} disabled={vm.sellerVm && !vm.sellerVm.canAssign}>
                        <UserPlus size={13} aria-hidden="true" />{t('assignToBuyer')}
                      </button>
                    )}
                    {/* stopPropagation: the menu and its confirm dialog are portals, and React still bubbles their clicks to the row. */}
                    <div className={v.kebab} onClick={(e) => e.stopPropagation()}>
                      <ServerQuickActions endpoint={`/api/seller/nodes/${nodeId}/vms/${vm.vmId}/action`} status={vm.status} capabilities={vm.powerCapabilities || {}} hostname={vm.name} onRefresh={load} items={items} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {assignVm && (
        <AssignModal
          vm={assignVm}
          nodeId={nodeId}
          packages={packages}
          onClose={() => setAssignVm(null)}
          onDone={() => { setAssignVm(null); load(); }}
          addToast={addToast}
        />
      )}

      {transferVm && (
        <TransferModal
          vm={transferVm}
          nodeId={nodeId}
          onClose={() => setTransferVm(null)}
          onDone={() => { setTransferVm(null); load(); }}
          addToast={addToast}
        />
      )}

      {resizeVm && (
        <SellerVmResizeModal
          vm={resizeVm}
          nodeId={nodeId}
          onClose={() => setResizeVm(null)}
          onDone={() => { setResizeVm(null); load(); }}
          addToast={addToast}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// TransferModal — pick a target node, run the preflight checklist, confirm.
// The transfer itself runs in the background worker; we poll its status and
// toast the outcome.
function TransferModal({ vm, nodeId, onClose, onDone, addToast }) {
  const t = useTranslations('sellerNodeVms');
  const tc = useTranslations('common');
  const [nodes, setNodes] = useState([]);
  const [targetId, setTargetId] = useState('');
  const [pf, setPf] = useState(null);
  const [busy, setBusy] = useState(false);
  const [transferId, setTransferId] = useState(null);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    api.get('/api/seller/nodes').then((d) => {
      const list = (d.nodes || []).filter((n) => n.id !== nodeId && n.type === 'PROXMOX' && n.status === 'ACTIVE');
      setNodes(list);
      if (list[0]) setTargetId(list[0].id);
    }).catch(() => {});
  }, [nodeId]);

  // Poll the running transfer so the seller sees progress + the outcome.
  useEffect(() => {
    if (!transferId) return undefined;
    const iv = setInterval(async () => {
      try {
        const d = await api.get(`/api/seller/transfers/${transferId}`);
        setStatus(d.transfer);
        if (d.transfer.status === 'DONE') { clearInterval(iv); addToast(t('transferDone'), 'success'); onDone(); }
        if (d.transfer.status === 'FAILED') { clearInterval(iv); addToast(`${t('transferFailed')}: ${d.transfer.lastError || ''}`, 'error'); }
      } catch { /* transient */ }
    }, 5000);
    return () => clearInterval(iv);
  }, [transferId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function runPreflight() {
    if (!targetId) return;
    setBusy(true); setPf(null);
    try { setPf(await api.post(`/api/seller/vps/${vm.managedBy.vpsId}/transfer/preflight`, { targetNodeId: targetId })); }
    catch (e) { addToast(e.message, 'error'); }
    finally { setBusy(false); }
  }

  async function startTransfer() {
    setBusy(true);
    try {
      const r = await api.post(`/api/seller/vps/${vm.managedBy.vpsId}/transfer`, { targetNodeId: targetId });
      setTransferId(r.transfer.id);
      addToast(t('transferQueued'), 'success');
    } catch (e) { addToast(e.message, 'error'); setBusy(false); }
  }

  const inp = { width: '100%', padding: '8px 10px', borderRadius: 7, border: '1px solid var(--border)', fontSize: 14, marginTop: 4 };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
      <EscapeToClose onClose={() => !transferId && onClose()} />
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, maxWidth: 480, width: '100%', padding: 24, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}>
        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
          <ArrowRightLeft size={17} color="#0d9488" /> {t('transferTitle')} — <span style={{ fontFamily: 'var(--font-mono)' }}>{vm.vmId}</span>
        </h3>
        <p style={{ margin: '6px 0 14px', fontSize: 13, color: 'var(--text-muted)' }}>{t('transferDesc')}</p>

        {!transferId ? (
          <>
            <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{t('targetNode')}</label>
            <select style={inp} value={targetId} onChange={(e) => { setTargetId(e.target.value); setPf(null); }}>
              {nodes.map((n) => <option key={n.id} value={n.id}>{n.name}{n.totalRamMb ? ` — RAM ${Math.round((n.usedRamMb || 0) / n.totalRamMb * 100)}%` : ''}</option>)}
            </select>

            {pf && (
              <div style={{ marginTop: 14, border: '1px solid #f1f5f9', borderRadius: 10, padding: '10px 12px' }}>
                {pf.checks.map((c) => (
                  <div key={c.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '4px 0', fontSize: 12.5 }}>
                    {c.ok ? <Check size={14} color="#059669" style={{ flexShrink: 0, marginTop: 2 }} /> : <ShieldAlert size={14} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />}
                    <span style={{ color: c.ok ? '#334155' : '#991b1b' }}>
                      {c.label}{c.detail ? <span style={{ color: '#94a3b8' }}> — {c.detail}</span> : null}
                    </span>
                  </div>
                ))}
                <div style={{ marginTop: 8, fontSize: 12.5, fontWeight: 700, color: pf.ok ? '#059669' : '#dc2626' }}>
                  {pf.ok ? t('pfPassed') : t('pfFailed')}
                </div>
              </div>
            )}

            <p style={{ fontSize: 11.5, color: '#94a3b8', margin: '12px 0 0', lineHeight: 1.5 }}>{t('transferNote')}</p>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
              <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary btn-sm">{tc('cancel')}</button>
              {!pf?.ok ? (
                <button type="button" onClick={runPreflight} disabled={busy || !targetId} className="btn btn-primary btn-sm" style={{ gap: 5 }}>
                  {busy ? <><Loader2 size={13} className="spin" /> {t('checking')}</> : t('runCheck')}
                </button>
              ) : (
                <button type="button" onClick={startTransfer} disabled={busy} className="btn btn-primary btn-sm" style={{ gap: 5 }}>
                  {busy ? <Loader2 size={13} className="spin" /> : <ArrowRightLeft size={13} />} {t('startTransfer')}
                </button>
              )}
            </div>
          </>
        ) : (
          <div style={{ textAlign: 'center', padding: '16px 0 4px' }}>
            <Loader2 size={28} className="spin" color="#0d9488" style={{ marginBottom: 10 }} />
            <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{t('transferring')}</div>
            <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 6, minHeight: 18 }}>{status?.step || '…'}</div>
            <button type="button" onClick={onClose} className="btn btn-secondary btn-sm" style={{ marginTop: 14 }}>{tc('close') || 'Tutup'}</button>
          </div>
        )}
      </div>
    </div>
  );
}
