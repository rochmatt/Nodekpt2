'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { applySellerVmPlan, validateSellerVmForm } from '../lib/sellerVmForm.mjs';
import styles from './sellerVmCreate.module.css';

export default function SellerVmForm({ nodeId, options, plans = [], onClose, onCreated }) {
  const t = useTranslations('sellerVmCreate');
  const templates = options.templates || [];
  const blocks = options.blocks || [];
  const limits = options.limits || {};
  const [planKey, setPlanKey] = useState(plans[0]?.key || 'custom');
  const [form, setForm] = useState(() => {
    const initial = {hostname:'',osImageId:templates[0]?.id || '',ipBlockId:blocks.find(b=>b.free>0)?.id || '',vcpu:1,ramMb:Math.max(1024,templates[0]?.minRamMb || 512),diskGb:Math.max(20,templates[0]?.minDiskGb || 20)};
    return plans[0] ? applySellerVmPlan(initial, plans[0]) : initial;
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const intent = useRef(null);
  const submitting = useRef(false);
  const [uncertain, setUncertain] = useState(false);
  const template = templates.find(x=>x.id===form.osImageId);
  const block = blocks.find(x=>x.id===form.ipBlockId);
  const plan = plans.find(x=>x.key===planKey);
  const resourceErrors = validateSellerVmForm(form,options).errors;
  const incompatiblePlan = !!plan && ['vcpu','ramMb','diskGb'].some(key=>resourceErrors[key]);
  function choosePlan(key) {
    setPlanKey(key);
    const selected = plans.find(x=>x.key===key);
    if (selected) setForm(f=>applySellerVmPlan(f,selected));
    setErrors({});setError('');
  }
  function update(key, value) {
    setForm(f=>{
      const selected=key==='osImageId' && !plan ? templates.find(x=>x.id===value) : null;
      return {...f,[key]:value,...(selected?{ramMb:Math.max(Number(f.ramMb),selected.minRamMb || 512),diskGb:Math.max(Number(f.diskGb),selected.minDiskGb || 1)}:{})};
    });setErrors({});setError('');
  }
  async function submit(e) {
    e.preventDefault();
    if (submitting.current) return;
    const result = validateSellerVmForm(form, options);
    setErrors(result.errors);
    if (Object.keys(result.errors).length) return;
    const fingerprint = JSON.stringify(result.value);
    if (!intent.current || intent.current.fingerprint !== fingerprint) intent.current = { fingerprint, requestKey:crypto.randomUUID() };
    submitting.current = true;setBusy(true);setError('');
    try {
      const data = await api.post(`/api/seller/nodes/${nodeId}/seller-vms`, {...result.value,requestKey:intent.current.requestKey});
      onCreated(data.job);
    } catch (err) {
      // A lost response may follow a successful create. Freeze the intent until the
      // same key is retried; editing and sending a new key could create another VM.
      setUncertain(!err.status || err.status >= 500);
      setError(err.message || t('requestFailed'));
    } finally { submitting.current=false;setBusy(false); }
  }
  const fieldError = name => errors[name] && <span id={`create-${name}-error`} className={styles.fieldError}>{t(errors[name])}</span>;
  const number = (name,label,min,max) => <label className={styles.field} key={name}><span>{label}</span>
    <input type="number" name={name} min={min} max={max} step="1" required readOnly={!!plan} value={form[name]} onChange={e=>update(name,e.target.value)} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `create-${name}-error` : undefined} />
    <small>{t('range',{min,max:max ?? '—'})}</small>{fieldError(name)}</label>;
  return <section className={styles.panel} aria-label={t('configuration')}>
    <form onSubmit={submit}>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {uncertain && <p role="alert" className={styles.notice}>{t('uncertain')}</p>}
      {errors.form && <p role="alert" className={styles.error}>{t(errors.form)}</p>}
      <fieldset disabled={busy || uncertain} className={styles.fields}>
        <label className={styles.field}><span>{t('package')}</span>
          <select name="planKey" value={planKey} onChange={e=>choosePlan(e.target.value)}>
            {plans.map(p=><option key={p.key} value={p.key}>{p.name} · {t('summary',{cpu:p.vcpu,ram:p.ramMb,disk:p.diskGb})}</option>)}
            <option value="custom">{t('customResources')}</option>
          </select>
          <small>{plans.length ? t('packageHint') : t('noPackages')}</small>
        </label>
        {incompatiblePlan && <p role="alert" className={styles.error}>{t('incompatiblePlan')}</p>}
        <label className={styles.field}><span>{t('hostname')}</span><input name="hostname" required maxLength={63} autoComplete="off" placeholder="seller-vm-01" value={form.hostname} onChange={e=>update('hostname',e.target.value)} aria-invalid={!!errors.hostname} aria-describedby={errors.hostname ? 'create-hostname-error' : undefined} />{fieldError('hostname')}</label>
        <label className={styles.field}><span>{t('os')}</span><select name="osImageId" value={form.osImageId} onChange={e=>update('osImageId',e.target.value)} required><option value="">{t('chooseOs')}</option>{templates.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select>{fieldError('osImageId')}</label>
        {template && <p className={styles.muted}>{t('templateInfo',{disk:template.minDiskGb,username:template.username || '—'})}</p>}
        <div className={styles.specGrid}>{number('vcpu',t('cpu'),1,limits.maxVcpu)}{number('ramMb',t('ram'),template?.minRamMb || 512,limits.maxRamMb)}{number('diskGb',t('disk'),template?.minDiskGb || 1,limits.maxDiskGb)}</div>
        <label className={styles.field}><span>{t('network')}</span><select name="ipBlockId" value={form.ipBlockId} onChange={e=>update('ipBlockId',e.target.value)} required><option value="">{t('chooseNetwork')}</option>{blocks.map(b=><option value={b.id} key={b.id} disabled={!b.free}>{b.cidr} · {b.kind === 'NAT' ? t('private') : t('public')} · {t('freeIps',{count:b.free})}</option>)}</select>{fieldError('ipBlockId')}</label>
      </fieldset>
      {template?.family === 'windows' && <p className={styles.notice}>{t('windowsNotice')}</p>}
      {block?.kind === 'NAT' && <p className={styles.notice}>{t('natNotice')}</p>}
      <p className={styles.muted}>{t('passwordNotice')}</p>
      <div className={styles.links}><Link href="/seller/packages">{t('managePackages')}</Link><Link href={`/seller/nodes/${nodeId}/os-images`}>{t('manageOs')}</Link><Link href={`/seller/nodes/${nodeId}/ipam`}>{t('manageIps')}</Link></div>
      <div className={styles.summary} aria-live="polite">{plan && <strong>{plan.name}<br /></strong>}{t('summary',{cpu:form.vcpu,ram:form.ramMb,disk:form.diskGb})}</div>
      <div className={styles.actions}><button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>{t('backToVms')}</button><button type="submit" className="btn btn-primary" disabled={busy || incompatiblePlan || !options.supported || !templates.length || !blocks.some(b=>b.free>0)}>{busy && <Loader2 size={16} className="spin" />}{busy ? t('submitting') : uncertain ? t('retryRequest') : t('submit')}</button></div>
    </form>
  </section>;
}
