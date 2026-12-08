'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, SlidersHorizontal } from 'lucide-react';
import { api } from '../lib/api';
import EscapeToClose from './EscapeToClose';

// ---------------------------------------------------------------------------
// ResizeModal — set the VM's vCPU/RAM (up OR down) and grow the disk. A node
// management tool: applies straight to the hypervisor, never touches buyer
// billing (the paid path is the buyer's add-on store). Disk can't shrink.
export default function SellerVmResizeModal({ vm, nodeId, onClose, onDone, addToast }) {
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
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} style={{ background: 'var(--bg-card)', color: 'var(--text-primary)', borderRadius: 12, maxWidth: 420, width: '100%', padding: 24, boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}>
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
