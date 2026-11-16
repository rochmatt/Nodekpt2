'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft, RefreshCw, Server, UserPlus, UserMinus, Loader2, Clock, X, ArrowRightLeft, Check, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import { api } from '../../../../lib/api';
import { useToast } from '../../../../components/Toast';
import styles from '../../../../components/dashboard.module.css';
import EscapeToClose from '../../../../components/EscapeToClose';
import SellerVmCreate from '../../../../components/SellerVmCreate';
import vmStyles from '../../../../components/sellerVmCreate.module.css';
import ResponsiveTable from '../../../../components/ResponsiveTable';
import ServerQuickActions from '../../../../components/ServerQuickActions';
import useStatusLabel from '../../../../lib/useStatusLabel';

export default function SellerNodeVmsPage({ params }) {
  const { id: nodeId } = use(params);
  const t = useTranslations('sellerNodeVms');
  const tc = useTranslations('common');
  const tVm = useTranslations('sellerVmCreate');
  const sl = useStatusLabel();
  const [vms, setVms] = useState([]);
  const [schedules, setSchedules] = useState({}); // vmId → pending/recent scheduled assign
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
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
  async function unassign(v) {
    if (!confirm(t('unassignConfirm', { buyer: v.managedBy?.buyer || 'buyer' }))) return;
    setUnassigning(v.vmId);
    try {
      const r = await api.post(`/api/seller/nodes/${nodeId}/vms/${v.vmId}/unassign`, { confirm: true });
      addToast(r.message || t('unassignSuccess'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('unassignError'), 'error');
    } finally { setUnassigning(null); }
  }

  async function cancelSchedule(v) {
    if (!confirm(t('schedCancelConfirm'))) return;
    try {
      const r = await api.post(`/api/seller/nodes/${nodeId}/vms/${v.vmId}/schedule-assign/cancel`);
      addToast(r.message || t('schedCancelled'), 'success');
      await load();
    } catch (e) { addToast(e.message, 'error'); }
  }

  const unmanaged = vms.filter((v) => !v.managed).length;
  const fmtSched = (d) => new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Server size={22} /> {t('vmsAtNode')}
          </h1>
          <p className={styles.pageSubtitle}>
            <Link href="/seller/nodes" style={{ color: 'var(--text-muted)' }}><ArrowLeft size={13} style={{ verticalAlign: 'middle' }} /> {t('manageNode')}</Link>
            {' · '}{t('subtitle', { total: vms.length, unassigned: unmanaged })}
          </p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={load} disabled={loading} style={{ gap: 4 }}>
          <RefreshCw size={14} className={loading ? 'spin' : ''} /> {tc('refresh')}
        </button>
      </div>

      <SellerVmCreate key={nodeId} nodeId={nodeId} onInventoryChange={load} />

      {error && <div className={styles.card} style={{ borderColor: '#fecaca', background: '#fef2f2', color: '#991b1b' }}>{error}</div>}

      <div className={vmStyles.inventoryHeading}><h2>{tVm('inventoryTitle')}</h2><p>{tVm('inventoryIntro')}</p></div>

      {/* Table on desktop, one card per VM on phones (six columns squeezed the VM names
          letter by letter). */}
      {loading && !vms.length ? (
        <div className={styles.card} style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}><Loader2 size={16} className="spin" /> {tc('loading')}</div>
      ) : (
        <ResponsiveTable
          data={vms}
          rowKey={(v) => v.vmId}
          empty={<div style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>{t('noVms')}</div>}
          columns={[
            { key: 'name', header: t('colName'), primary: true, cellStyle: { fontWeight: 600, whiteSpace: 'nowrap' }, render: (v) => <Link href={`/seller/nodes/${nodeId}/vms/${v.vmId}`} style={{ overflowWrap: 'anywhere', color: 'var(--accent-primary)' }}>{v.name}</Link> },
            { key: 'vmid', header: 'VMID', headerStyle: { width: 60 }, render: (v) => <span style={{ fontFamily: 'var(--font-mono)' }}>{v.vmId}</span> },
            {
              key: 'status', header: t('colStatus'), mobileHeader: true,
              render: (v) => (
                <span className={styles.statusBadge} style={{ background: v.status === 'RUNNING' ? '#f0fdf4' : '#f1f5f9', color: v.status === 'RUNNING' ? '#166534' : '#64748b', whiteSpace: 'nowrap' }}>
                  {v.status === 'RUNNING' ? `● ${sl('RUNNING')}` : sl(v.status)}
                </span>
              ),
            },
            { key: 'spec', header: t('colSpec'), cellStyle: { whiteSpace: 'nowrap' }, render: (v) => <span style={{ fontSize: 12, color: '#64748b' }}>{v.cores || '?'}c · {v.ramMb ? Math.round(v.ramMb / 1024) + 'G' : '?'} · {v.diskGb || '?'}G</span> },
            {
              key: 'nodekpt', header: t('colNodekptStatus'),
              render: (v) => (v.managed ? (
                <span style={{ fontSize: 12, color: '#0d9488' }}>✓ {v.managedBy?.buyer || t('managed')}</span>
              ) : schedules[v.vmId] && ['PENDING', 'RUNNING'].includes(schedules[v.vmId].status) ? (
                <span style={{ fontSize: 12, color: '#b45309', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={12} />
                  {schedules[v.vmId].status === 'RUNNING'
                    ? t('schedRunning')
                    : `${t('schedFor', { buyer: schedules[v.vmId].buyerEmail })} · ${fmtSched(schedules[v.vmId].runAt)}`}
                </span>
              ) : schedules[v.vmId]?.status === 'FAILED' ? (
                <span style={{ fontSize: 12, color: '#dc2626' }} title={schedules[v.vmId].lastError || ''}>⚠ {t('schedFailed')}</span>
              ) : (
                <span style={{ fontSize: 12, color: '#94a3b8' }}>{t('notAssigned')}</span>
              )),
            },
            {
              key: 'action', header: t('colAction'), align: 'right', mobileFullWidth: true,
              render: (v) => (!v.managed ? (
                <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                  {schedules[v.vmId]?.status === 'PENDING' && (
                    <button className={styles.actionBtn} onClick={() => cancelSchedule(v)} style={{ gap: 4 }}>
                      <X size={13} /> {t('schedCancel')}
                    </button>
                  )}
                  <button className={styles.actionBtn} onClick={() => setResizeVm(v)} style={{ gap: 4 }}>
                    <SlidersHorizontal size={13} /> {t('resize')}
                  </button>
                  <button className={`${styles.actionBtn} ${styles.actionBtnSuccess}`} onClick={() => setAssignVm(v)} disabled={v.sellerVm && !v.sellerVm.canAssign} style={{ gap: 4 }}>
                    <UserPlus size={13} /> {t('assignToBuyer')}
                  </button>
                </span>
              ) : (
                <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                  <button className={styles.actionBtn} onClick={() => setResizeVm(v)} style={{ gap: 4 }}>
                    <SlidersHorizontal size={13} /> {t('resize')}
                  </button>
                  {v.managedBy?.vpsId && (
                    <button className={styles.actionBtn} onClick={() => setTransferVm(v)} style={{ gap: 4 }}>
                      <ArrowRightLeft size={13} /> {t('transfer')}
                    </button>
                  )}
                  {v.managedBy?.adopted && (
                    <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} onClick={() => unassign(v)} disabled={unassigning === v.vmId} style={{ gap: 4 }}>
                      {unassigning === v.vmId ? <Loader2 size={13} className="spin" /> : <UserMinus size={13} />} {t('unassign')}
                    </button>
                  )}
                </span>
              )),
            },
            { key: 'quickActions', header: '', align: 'right', render: v => <ServerQuickActions endpoint={`/api/seller/nodes/${nodeId}/vms/${v.vmId}/action`} status={v.status} capabilities={v.powerCapabilities || {}} hostname={v.name} onRefresh={load} /> },
          ]}
        />
      )}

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
        <ResizeModal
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
// ResizeModal — set the VM's vCPU/RAM (up OR down) and grow the disk. A node
// management tool: applies straight to the hypervisor, never touches buyer
// billing (the paid path is the buyer's add-on store). Disk can't shrink.
function ResizeModal({ vm, nodeId, onClose, onDone, addToast }) {
  const t = useTranslations('sellerNodeVms');
  const tc = useTranslations('common');
  const curRamGb = vm.ramMb ? Math.round((vm.ramMb / 1024) * 10) / 10 : 1;
  const [form, setForm] = useState({ vcpu: vm.cores || 1, ramGb: curRamGb, diskGb: vm.diskGb || '', restartNow: false });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const down = Number(form.vcpu) < (vm.cores || 0) || Number(form.ramGb) < curRamGb;
  const running = vm.status === 'RUNNING';

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { vcpu: Number(form.vcpu), ramGb: Number(form.ramGb), restartNow: running && form.restartNow };
      if (form.diskGb !== '' && Number(form.diskGb) !== (vm.diskGb || 0)) body.diskGb = Number(form.diskGb);
      const r = await api.post(`/api/seller/nodes/${nodeId}/vms/${vm.vmId}/resize`, body);
      addToast(r.message || t('resizeSuccess'), 'success');
      if (r.restarted) addToast(t('resizeRestarted'), 'info');
      else if (r.restartError) addToast(t('resizeRestartFailed', { error: r.restartError }), 'error');
      else if (r.restartNeeded && running) addToast(t('resizeRestartNote'), 'info');
      onDone();
    } catch (err) {
      addToast(err.message || t('resizeError'), 'error');
      setBusy(false);
    }
  }

  const inp = { width: '100%', padding: '8px 10px', borderRadius: 7, border: '1px solid var(--border)', fontSize: 14, marginTop: 4 };
  const lbl = { fontSize: 13, fontWeight: 600, color: 'var(--text)', display: 'block', marginTop: 12 };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
      <EscapeToClose onClose={() => !busy && onClose()} />
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} style={{ background: '#fff', borderRadius: 12, maxWidth: 420, width: '100%', padding: 24, boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}>
        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
          <SlidersHorizontal size={17} color="#0d9488" /> {t('resizeTitle')} — <span style={{ fontFamily: 'var(--font-mono)' }}>{vm.vmId}</span>
        </h3>
        <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
          {t('resizeDesc', { spec: `${vm.cores || '?'}c · ${curRamGb}G · ${vm.diskGb || '?'}G` })}
        </p>

        <div style={{ display: 'flex', gap: 10 }}>
          <div style={{ flex: 1 }}>
            <label style={lbl}>vCPU</label>
            <input style={inp} type="number" min={1} max={128} step={1} value={form.vcpu} onChange={(e) => set('vcpu', e.target.value)} required />
          </div>
          <div style={{ flex: 1 }}>
            <label style={lbl}>RAM (GB)</label>
            <input style={inp} type="number" min={0.5} max={1024} step={0.5} value={form.ramGb} onChange={(e) => set('ramGb', e.target.value)} required />
          </div>
        </div>

        <label style={lbl}>{t('resizeDiskLabel')}</label>
        <input style={inp} type="number" min={vm.diskGb || 1} step={1} value={form.diskGb} onChange={(e) => set('diskGb', e.target.value)}
          placeholder={vm.diskGb ? `${vm.diskGb}` : '—'} />
        <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '4px 0 0' }}>{t('resizeDiskNote', { current: vm.diskGb || '?' })}</p>

        {down && !form.restartNow && (
          <p style={{ fontSize: 12, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 7, padding: '8px 10px', margin: '12px 0 0', lineHeight: 1.5 }}>
            {t('resizeDownWarn')}
          </p>
        )}

        {running && (
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginTop: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={form.restartNow} onChange={(e) => set('restartNow', e.target.checked)}
              style={{ width: 16, height: 16, accentColor: '#0d9488', marginTop: 2 }} />
            <span style={{ fontSize: 13 }}>
              <span style={{ fontWeight: 600, color: 'var(--text)' }}>{t('resizeRestartNow')}</span>
              <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.5 }}>{t('resizeRestartNowHint')}</span>
            </span>
          </label>
        )}
        {vm.managed && (
          <p style={{ fontSize: 11.5, color: '#0f766e', background: '#f0fdfa', border: '1px solid #ccfbf1', borderRadius: 7, padding: '8px 10px', margin: '10px 0 0', lineHeight: 1.5 }}>
            {t('resizeManagedNote', { buyer: vm.managedBy?.buyer || 'buyer' })}
          </p>
        )}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary btn-sm">{tc('cancel')}</button>
          <button type="submit" disabled={busy} className="btn btn-primary btn-sm" style={{ gap: 5 }}>
            {busy ? <><Loader2 size={13} className="spin" /> {t('resizing')}</> : <><SlidersHorizontal size={13} /> {t('resizeApply')}</>}
          </button>
        </div>
      </form>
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

function AssignModal({ vm, nodeId, packages, onClose, onDone, addToast }) {
  const ts = useTranslations('sellerVmCreate');
  const owned = vm.sellerVm;
  const t = useTranslations('sellerNodeVms');
  const tc = useTranslations('common');
  const [form, setForm] = useState({
    buyerEmail: '', packageId: packages[0]?.id || '', privateIp: owned?.ipAddress || '',
    username: owned?.loginUsername || 'root', credentialMode: owned ? 'stored' : 'input', password: '', hostname: owned?.hostname || vm.name, durationDays: 30,
    osTemplate: owned?.osTemplate || '', // drives the default login port (Windows→RDP, Linux→SSH) + username
    monthlyPriceIdr: '', // >0 = auto-billing subscription from period end; empty/0 = manual billing
    runAt: '', // datetime-local; empty = assign immediately
  });
  const [submitting, setSubmitting] = useState(false);
  const [osImages, setOsImages] = useState([]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    api.get(`/api/seller/nodes/${nodeId}/os-images`).then((d) => setOsImages(d.items || [])).catch(() => {});
  }, [nodeId]);

  // Picking the OS also flips the login user to the OS convention so the buyer
  // sees the right one (Administrator for Windows, root for Linux).
  function pickOs(slug) {
    const fam = osImages.find((o) => o.slug === slug)?.family || '';
    setForm((f) => ({ ...f, osTemplate: slug, username: fam === 'windows' ? 'Administrator' : (fam ? 'root' : f.username) }));
  }

  async function submit(e) {
    e.preventDefault();
    if (!form.buyerEmail || !form.packageId || (!['keep','stored'].includes(form.credentialMode) && !form.password)) { addToast(t('assignFieldsRequired'), 'error'); return; }
    setSubmitting(true);
    try {
      if (form.runAt) {
        const { runAt, ...rest } = form;
        const r = await api.post(`/api/seller/nodes/${nodeId}/vms/${vm.vmId}/schedule-assign`, {
          ...rest, runAt: new Date(runAt).toISOString(),
        });
        addToast(r.message || t('scheduleAssign'), 'success');
      } else {
        const r = await api.post(`/api/seller/nodes/${nodeId}/vms/${vm.vmId}/assign`, form);
        addToast(`${r.message}${r.nat?.allocated ? ` · ${r.nat.allocated} port NAT` : ''}`, 'success');
        if (r.note) addToast(r.note, 'info');
      }
      onDone();
    } catch (err) {
      addToast(err.message || t('assignError'), 'error');
    } finally { setSubmitting(false); }
  }

  const inp = { width: '100%', padding: '8px 10px', borderRadius: 7, border: '1px solid var(--border)', fontSize: 14, marginTop: 4 };
  const lbl = { fontSize: 13, fontWeight: 600, color: 'var(--text)', display: 'block', marginTop: 12 };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
      <EscapeToClose onClose={() => !submitting && onClose()} />
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} style={{ background: '#fff', borderRadius: 12, maxWidth: 460, width: '100%', padding: 24, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}>
        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600 }}>{t('assignVmPrefix')} <span style={{ fontFamily: 'var(--font-mono)' }}>{vm.vmId}</span> ({vm.name})</h3>
        <p style={{ margin: '6px 0 4px', fontSize: 13, color: 'var(--text-muted)' }}>{t('assignDesc')}</p>

        <label style={lbl}>{t('buyerEmail')}</label>
        <input style={inp} type="email" value={form.buyerEmail} onChange={(e) => set('buyerEmail', e.target.value)} placeholder="buyer@email.com" required />

        <label style={lbl}>{t('packageRef')}</label>
        <select style={inp} value={form.packageId} onChange={(e) => set('packageId', e.target.value)} required>
          <option value="">{t('selectPackage')}</option>
          {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '4px 0 0' }}>
          {t('specNote', { spec: `${vm.cores}c · ${vm.ramMb ? Math.round(vm.ramMb / 1024) + 'G' : '?'} · ${vm.diskGb || '?'}G` })}
        </p>

        <label style={lbl}>{t('osLabel')}</label>
        <select style={inp} value={form.osTemplate} onChange={(e) => pickOs(e.target.value)}>
          <option value="">{t('osUnknown')}</option>
          {osImages.map((o) => <option key={o.slug} value={o.slug}>{o.name}{o.family === 'windows' ? ' · RDP' : ''}</option>)}
        </select>
        <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '4px 0 0' }}>{t('osHint')}</p>

        <label style={lbl}>{t('privateIp')}</label>
        <input style={inp} value={form.privateIp} onChange={(e) => set('privateIp', e.target.value)} placeholder={t('privateIpPlaceholder')} />

        <div style={{ display: 'flex', gap: 10 }}>
          <div style={{ flex: 1 }}>
            <label style={lbl}>{t('userLogin')}</label>
            <input style={inp} value={form.username} onChange={(e) => set('username', e.target.value)} placeholder="root / Administrator" />
            <div style={{ display: 'flex', gap: 6, marginTop: 5 }}>
              <button type="button" onClick={() => set('username', 'root')} style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, border: '1px solid var(--border)', background: form.username === 'root' ? '#eef2ff' : '#fff', cursor: 'pointer' }}>root (Linux)</button>
              <button type="button" onClick={() => set('username', 'Administrator')} style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, border: '1px solid var(--border)', background: form.username === 'Administrator' ? '#eef2ff' : '#fff', cursor: 'pointer' }}>Administrator (Windows)</button>
            </div>
          </div>
          <div style={{ width: 120 }}>
            <label style={lbl}>{t('validDays')}</label>
            <input style={inp} type="number" min={1} value={form.durationDays} onChange={(e) => set('durationDays', e.target.value)} />
          </div>
        </div>

        <label style={lbl}>{t('monthlyPriceLabel')}</label>
        <input style={inp} type="number" min={0} step={1000} value={form.monthlyPriceIdr}
          onChange={(e) => set('monthlyPriceIdr', e.target.value)} placeholder="0" />
        <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '4px 0 0' }}>{t('monthlyPriceHint')}</p>

        <label style={lbl}>{t('credential')}</label>
        {owned ? <p style={{ fontSize: 13 }}>{ts('storedCredential')}<br /><small>{ts('storedCredentialNote')}</small></p> : <>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', marginTop: 6, fontSize: 13 }}>
          <label style={{ display: 'flex', gap: 5, cursor: 'pointer' }}>
            <input type="radio" checked={form.credentialMode === 'keep'} onChange={() => set('credentialMode', 'keep')} /> {t('credKeep')}
          </label>
          <label style={{ display: 'flex', gap: 5, cursor: 'pointer' }}>
            <input type="radio" checked={form.credentialMode === 'input'} onChange={() => set('credentialMode', 'input')} /> {t('credInput')}
          </label>
          <label style={{ display: 'flex', gap: 5, cursor: 'pointer' }}>
            <input type="radio" checked={form.credentialMode === 'reset'} onChange={() => set('credentialMode', 'reset')} /> {t('credReset')}
          </label>
        </div>
        {form.credentialMode === 'keep' ? (
          <p style={{ fontSize: 11, color: '#0d9488', margin: '6px 0 0', lineHeight: 1.5 }}>
            {t('credKeepNote')}
          </p>
        ) : (
          <>
            <input style={inp} type="text" value={form.password} onChange={(e) => set('password', e.target.value)}
              placeholder={form.credentialMode === 'input' ? t('pwInputPlaceholder') : t('pwResetPlaceholder')} required />
            {form.credentialMode === 'reset' && (
              <p style={{ fontSize: 11, color: '#b45309', margin: '4px 0 0' }}>{t('resetNote')}</p>
            )}
          </>
        )}

        </>}
        <label style={lbl}>{t('schedLabel')}</label>
        <input style={inp} type="datetime-local" value={form.runAt} onChange={(e) => set('runAt', e.target.value)}
          min={new Date(Date.now() + 5 * 60_000 - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16)} />
        <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '4px 0 0' }}>{t('schedHint')}</p>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18 }}>
          <button type="button" onClick={onClose} disabled={submitting} className="btn btn-secondary btn-sm">{tc('cancel')}</button>
          <button type="submit" disabled={submitting} className="btn btn-primary btn-sm" style={{ gap: 4 }}>
            {submitting
              ? <><Loader2 size={14} className="spin" /> {form.runAt ? t('scheduling') : t('assigning')}</>
              : (form.runAt ? <><Clock size={14} /> {t('scheduleAssign')}</> : t('assignToBuyer'))}
          </button>
        </div>
      </form>
    </div>
  );
}
