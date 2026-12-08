'use client';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Clock, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import EscapeToClose from './EscapeToClose';

// Link a VM on a seller node to a buyer (adopt). Shared by the node inventory page and the Manage Nodes workspace.
export default function AssignModal({ vm, nodeId, packages, onClose, onDone, addToast }) {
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
