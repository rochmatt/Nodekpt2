'use client';

/**
 * Store vouchers (Voucher Toko): list with results + create / edit / on-off / delete.
 * After a voucher has been used its terms are locked (server rule) — the editor shows which
 * fields can still change.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Plus, Pencil, Trash2, Power, RefreshCw, Copy, Search } from 'lucide-react';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/Toast';
import styles from '../../../components/dashboard.module.css';
import {
  rupiah, fmtDateTime, toLocalInput, fromLocalInput, StatusChip, ToolHeader, PausedNotice,
  FormModal, ConfirmDialog, fieldLabel, fieldHint, inputStyle, row2, useSellerPromoError,
} from './common';

async function fetchAll() {
  const [ov, pk, list] = await Promise.all([
    api.get('/api/seller/promotions/overview'),
    api.get('/api/seller/promotions/packages'),
    api.get('/api/seller/promotions/vouchers'),
  ]);
  return { overview: ov, packages: pk.packages || [], vouchers: list.vouchers || [] };
}

export default function VoucherManager() {
  const t = useTranslations('sellerPromo');
  const locale = useLocale();
  const { addToast } = useToast();
  const errText = useSellerPromoError();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState(null); // null | { mode: 'new'|'edit', voucher? }
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchAll().then((d) => { if (alive) setData(d); }).catch((e) => { if (alive) setLoadError(e.message || '-'); });
    return () => { alive = false; };
  }, []);
  const reload = useCallback(() => { fetchAll().then(setData).catch((e) => addToast(errText(e), 'error')); }, [addToast, errText]);

  async function toggle(v) {
    try {
      await api.post(`/api/seller/promotions/vouchers/${v.id}/active`, { active: !v.isActive });
      addToast(v.isActive ? t('toastVoucherOff') : t('toastVoucherOn'), 'success');
      reload();
    } catch (e) { addToast(errText(e), 'error'); }
  }
  async function remove() {
    setBusy(true);
    try {
      const r = await api.delete(`/api/seller/promotions/vouchers/${confirm.id}`);
      addToast(r.deleted ? t('toastDeleted') : t('toastVoucherKept'), 'success');
      setConfirm(null);
      reload();
    } catch (e) { addToast(errText(e), 'error'); } finally { setBusy(false); }
  }

  if (loadError) return <div className={styles.card} style={{ color: '#b91c1c' }}>{loadError === '-' ? t('err_generic') : loadError}</div>;
  if (!data) return <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>{t('loading')}</div>;
  const paused = !data.overview?.switches?.vouchers;
  const pkgName = Object.fromEntries(data.packages.map((p) => [p.id, p.name]));

  return (
    <>
      <ToolHeader title={t('vouchersTitle')} subtitle={t('vouchersSubtitle')}
        action={(
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={reload} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><RefreshCw size={14} /> {t('refresh')}</button>
            <button type="button" onClick={() => setEditing({ mode: 'new' })} disabled={paused} className="btn btn-sm"
              style={{ background: '#0d9488', color: '#fff', display: 'inline-flex', gap: 4, alignItems: 'center' }}><Plus size={14} /> {t('vouchersCreate')}</button>
          </div>
        )} />
      {paused && <PausedNotice text={t('pausedVouchers')} />}

      {data.vouchers.length === 0 ? (
        <div className={styles.card}><div className={styles.emptyState}>
          <div className={styles.emptyTitle}>{t('vouchersEmpty')}</div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>{t('vouchersEmptyHint')}</div>
        </div></div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {data.vouchers.map((v) => (
            <div key={v.id} className={styles.card} style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <code style={{ fontWeight: 800, fontSize: 15, padding: '2px 8px', borderRadius: 6, background: '#f5f3ff', color: '#6d28d9' }}>{v.code}</code>
                    <span style={{ fontWeight: 700, color: '#0f172a' }}>{v.description}</span>
                    <StatusChip status={v.status} label={t(`vstatus_${v.status}`)} />
                    <StatusChip status={v.isPublic ? 'SCHEDULED' : 'OFF'} label={v.isPublic ? t('vPublic') : t('vPrivate')} />
                    {v.audience === 'NEW_BUYER' && <StatusChip status="HELD" label={t('vNewBuyer')} />}
                  </div>
                  <div style={{ fontSize: 13, color: '#334155', marginTop: 6 }}>
                    <b style={{ color: '#dc2626' }}>{v.type === 'PERCENT' ? t('vPercent', { v: v.value }) : t('vFixed', { amount: rupiah(v.value) })}</b>
                    {v.type === 'PERCENT' && v.maxDiscount ? ` · ${t('vMax', { amount: rupiah(v.maxDiscount) })}` : ''}
                    {v.minOrderAmount > 0 ? ` · ${t('vMin', { amount: rupiah(v.minOrderAmount) })}` : ''}
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                    {fmtDateTime(v.validFrom, locale)} – {fmtDateTime(v.validUntil, locale)} · {v.applicablePackageIds.length ? t('vProducts', { n: v.applicablePackageIds.length }) : t('vAllProducts')}
                  </div>
                  {v.applicablePackageIds.length > 0 && (
                    <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 3 }}>{v.applicablePackageIds.slice(0, 5).map((id) => pkgName[id] || '—').join(', ')}{v.applicablePackageIds.length > 5 ? ` …` : ''}</div>
                  )}
                  {v.disabledReason && <div style={{ fontSize: 12, color: '#b91c1c', marginTop: 4 }}>{t('vAdminDisabled', { reason: v.disabledReason })}</div>}
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-sm btn-secondary" title={t('copyCode')} onClick={() => { navigator.clipboard?.writeText(v.code).then(() => addToast(t('codeCopied'), 'success')).catch(() => {}); }}><Copy size={12} /></button>
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => setEditing({ mode: 'edit', voucher: v })} style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Pencil size={12} /> {t('edit')}</button>
                  {!v.disabledReason && <button type="button" className="btn btn-sm btn-secondary" onClick={() => toggle(v)} style={{ display: 'inline-flex', gap: 4, alignItems: 'center', color: v.isActive ? '#b45309' : '#047857' }}><Power size={12} /> {v.isActive ? t('turnOff') : t('turnOn')}</button>}
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => setConfirm(v)} style={{ display: 'inline-flex', gap: 4, alignItems: 'center', color: '#b91c1c' }}><Trash2 size={12} /> {t('delete')}</button>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, marginTop: 12, paddingTop: 12, borderTop: '1px solid #f1f5f9' }}>
                <Metric label={t('mUses')} value={`${v.currentUses}${v.maxUses != null ? ` / ${v.maxUses}` : ''}`} />
                <Metric label={t('mPaidOrders')} value={String(v.stats.paidOrders)} />
                <Metric label={t('mDiscount')} value={rupiah(v.stats.discount)} />
                <Metric label={t('mRevenue')} value={rupiah(v.stats.revenue)} />
                <Metric label={t('mPerBuyer')} value={v.perUserLimit != null ? String(v.perUserLimit) : '∞'} />
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && <VoucherEditor mode={editing.mode} voucher={editing.voucher} packages={data.packages} limits={data.overview?.limits || {}} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {confirm && (
        <ConfirmDialog title={t('confirmVoucherDeleteTitle')} body={confirm.currentUses > 0 ? t('confirmVoucherDeleteUsed', { code: confirm.code }) : t('confirmVoucherDelete', { code: confirm.code })}
          confirmLabel={t('delete')} cancelLabel={t('cancel')} danger busy={busy} onConfirm={remove} onCancel={() => setConfirm(null)} />
      )}
    </>
  );
}

function Metric({ label, value }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>{value}</div>
    </div>
  );
}

function VoucherEditor({ mode, voucher, packages, limits, onClose, onSaved }) {
  const t = useTranslations('sellerPromo');
  const { addToast } = useToast();
  const errText = useSellerPromoError();
  const locked = mode === 'edit' && voucher.currentUses > 0;
  const [saving, setSaving] = useState(false);
  const [q, setQ] = useState('');
  const [form, setForm] = useState(() => (voucher ? {
    code: voucher.code, description: voucher.description || '', type: voucher.type, value: String(voucher.value),
    maxDiscount: voucher.maxDiscount != null ? String(voucher.maxDiscount) : '', minOrderAmount: String(voucher.minOrderAmount || 0),
    validFrom: toLocalInput(voucher.validFrom), validUntil: toLocalInput(voucher.validUntil),
    maxUses: voucher.maxUses != null ? String(voucher.maxUses) : '', perUserLimit: voucher.perUserLimit != null ? String(voucher.perUserLimit) : '',
    audience: voucher.audience, isPublic: voucher.isPublic, scope: voucher.applicablePackageIds.length ? 'SOME' : 'ALL',
    ids: new Set(voucher.applicablePackageIds),
  } : {
    code: '', description: '', type: 'PERCENT', value: '10', maxDiscount: '', minOrderAmount: '0',
    validFrom: '', validUntil: toLocalInput(new Date(Date.now() + 30 * 86400e3)),
    maxUses: '100', perUserLimit: '1', audience: 'ALL', isPublic: true, scope: 'ALL', ids: new Set(),
  }));
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const eligible = useMemo(() => packages.filter((p) => p.promoEligible && p.isActive), [packages]);
  const shown = eligible.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()));

  async function save(e) {
    e.preventDefault();
    let body;
    if (locked) {
      body = {
        description: form.description.trim(), validUntil: fromLocalInput(form.validUntil),
        maxUses: form.maxUses === '' ? null : Number(form.maxUses), perUserLimit: form.perUserLimit === '' ? null : Number(form.perUserLimit),
        isPublic: form.isPublic,
      };
    } else {
      body = {
        code: form.code.trim().toUpperCase(), description: form.description.trim(), type: form.type, value: Number(form.value),
        maxDiscount: form.type === 'PERCENT' && form.maxDiscount !== '' ? Number(form.maxDiscount) : null,
        minOrderAmount: Number(form.minOrderAmount || 0),
        validUntil: fromLocalInput(form.validUntil),
        maxUses: form.maxUses === '' ? null : Number(form.maxUses), perUserLimit: form.perUserLimit === '' ? null : Number(form.perUserLimit),
        audience: form.audience, isPublic: form.isPublic,
        applicablePackageIds: form.scope === 'ALL' ? [] : [...form.ids],
      };
      if (form.validFrom) body.validFrom = fromLocalInput(form.validFrom);
    }
    setSaving(true);
    try {
      if (mode === 'edit') await api.put(`/api/seller/promotions/vouchers/${voucher.id}`, body);
      else await api.post('/api/seller/promotions/vouchers', body);
      addToast(mode === 'edit' ? t('toastUpdated') : t('toastCreated'), 'success');
      onSaved();
    } catch (err) { addToast(errText(err), 'error'); } finally { setSaving(false); }
  }

  return (
    <FormModal title={mode === 'edit' ? t('voucherEdit', { code: voucher.code }) : t('vouchersCreate')} onClose={onClose}>
      <form onSubmit={save}>
        {locked && <div style={{ padding: 10, borderRadius: 8, background: '#eff6ff', color: '#1e40af', fontSize: 12.5, marginBottom: 12 }}>{t('voucherLocked')}</div>}
        <div style={row2}>
          <div>
            <label style={fieldLabel}>{t('vfCode')}</label>
            <input className="form-input" style={{ ...inputStyle, textTransform: 'uppercase', fontFamily: 'var(--font-mono, monospace)' }} value={form.code} disabled={locked}
              required pattern="[A-Za-z0-9]{4,20}" maxLength={20} placeholder="HEMAT10" onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} />
            <div style={fieldHint}>{t('vfCodeHint')}</div>
          </div>
          <div>
            <label style={fieldLabel}>{t('vfName')}</label>
            <input className="form-input" style={inputStyle} value={form.description} required minLength={3} maxLength={80}
              placeholder={t('vfNamePh')} onChange={(e) => set({ description: e.target.value })} />
            <div style={fieldHint}>{t('vfNameHint')}</div>
          </div>
        </div>

        <div style={row2}>
          <div>
            <label style={fieldLabel}>{t('vfType')}</label>
            <select className="form-select" style={inputStyle} value={form.type} disabled={locked} onChange={(e) => set({ type: e.target.value })}>
              <option value="PERCENT">{t('vfTypePercent')}</option>
              <option value="FIXED">{t('vfTypeFixed')}</option>
            </select>
          </div>
          <div>
            <label style={fieldLabel}>{form.type === 'PERCENT' ? t('vfValuePercent', { max: limits.maxPct || 90 }) : t('vfValueFixed')}</label>
            <input type="number" min={1} max={form.type === 'PERCENT' ? (limits.maxPct || 90) : 100000000} className="form-input" style={inputStyle} value={form.value} disabled={locked} required onChange={(e) => set({ value: e.target.value })} />
            {/* A fixed cut can cover a product's whole price: that order is free and goes straight to processing. */}
            {form.type === 'FIXED' && <div style={fieldHint}>{t('vfFixedFreeHint')}</div>}
          </div>
          {form.type === 'PERCENT' && (
            <div>
              <label style={fieldLabel}>{t('vfMaxDiscount')}</label>
              <input type="number" min={1} className="form-input" style={inputStyle} value={form.maxDiscount} disabled={locked} onChange={(e) => set({ maxDiscount: e.target.value })} />
              <div style={fieldHint}>{t('vfMaxDiscountHint')}</div>
            </div>
          )}
          <div>
            <label style={fieldLabel}>{t('vfMinOrder')}</label>
            <input type="number" min={0} className="form-input" style={inputStyle} value={form.minOrderAmount} disabled={locked} onChange={(e) => set({ minOrderAmount: e.target.value })} />
            <div style={fieldHint}>{t('vfMinOrderHint')}</div>
          </div>
        </div>

        <div style={row2}>
          <div>
            <label style={fieldLabel}>{t('fStart')}</label>
            <input type="datetime-local" className="form-input" style={inputStyle} value={form.validFrom} disabled={locked} onChange={(e) => set({ validFrom: e.target.value })} />
            <div style={fieldHint}>{t('fStartHint')}</div>
          </div>
          <div>
            <label style={fieldLabel}>{t('fEnd')}</label>
            <input type="datetime-local" className="form-input" style={inputStyle} value={form.validUntil} required onChange={(e) => set({ validUntil: e.target.value })} />
            <div style={fieldHint}>{t('vfEndHint')}</div>
          </div>
        </div>

        <div style={row2}>
          <div>
            <label style={fieldLabel}>{t('vfMaxUses')}</label>
            <input type="number" min={1} className="form-input" style={inputStyle} value={form.maxUses} onChange={(e) => set({ maxUses: e.target.value })} />
            <div style={fieldHint}>{t('vfMaxUsesHint')}{locked ? ` ${t('fQuotaUsed', { n: voucher.currentUses })}` : ''}</div>
          </div>
          <div>
            <label style={fieldLabel}>{t('fPerBuyer')}</label>
            <input type="number" min={1} max={100} className="form-input" style={inputStyle} value={form.perUserLimit} onChange={(e) => set({ perUserLimit: e.target.value })} />
            <div style={fieldHint}>{t('vfPerBuyerHint')}</div>
          </div>
        </div>

        <div style={row2}>
          <div>
            <label style={fieldLabel}>{t('vfAudience')}</label>
            <select className="form-select" style={inputStyle} value={form.audience} disabled={locked} onChange={(e) => set({ audience: e.target.value })}>
              <option value="ALL">{t('vfAudienceAll')}</option>
              <option value="NEW_BUYER">{t('vfAudienceNew')}</option>
            </select>
          </div>
          <div>
            <label style={fieldLabel}>{t('vfVisibility')}</label>
            <select className="form-select" style={inputStyle} value={form.isPublic ? 'PUBLIC' : 'PRIVATE'} onChange={(e) => set({ isPublic: e.target.value === 'PUBLIC' })}>
              <option value="PUBLIC">{t('vfPublic')}</option>
              <option value="PRIVATE">{t('vfPrivate')}</option>
            </select>
            <div style={fieldHint}>{form.isPublic ? t('vfPublicHint') : t('vfPrivateHint')}</div>
          </div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={fieldLabel}>{t('vfScope')}</label>
          <div style={{ display: 'flex', gap: 14, fontSize: 13, marginBottom: 8 }}>
            <label><input type="radio" checked={form.scope === 'ALL'} disabled={locked} onChange={() => set({ scope: 'ALL' })} /> {t('vfScopeAll')}</label>
            <label><input type="radio" checked={form.scope === 'SOME'} disabled={locked} onChange={() => set({ scope: 'SOME' })} /> {t('vfScopeSome', { n: form.ids.size })}</label>
          </div>
          {form.scope === 'SOME' && (
            <>
              <div style={{ position: 'relative', marginBottom: 6 }}>
                <Search size={14} style={{ position: 'absolute', left: 8, top: 9, color: '#94a3b8' }} />
                <input className="form-input" placeholder={t('searchProducts')} value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 28, width: 240 }} />
              </div>
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, maxHeight: 220, overflowY: 'auto' }}>
                {shown.length === 0 && <div style={{ padding: 12, fontSize: 13, color: '#64748b' }}>{t('noMatch')}</div>}
                {shown.map((p) => (
                  <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 12px', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
                    <input type="checkbox" checked={form.ids.has(p.id)} disabled={locked}
                      onChange={() => { const ids = new Set(form.ids); if (ids.has(p.id)) ids.delete(p.id); else ids.add(p.id); set({ ids }); }} />
                    {p.name}
                  </label>
                ))}
              </div>
            </>
          )}
          <div style={fieldHint}>{t('vfScopeHint')}</div>
        </div>

        <div style={fieldHint}>{t('voucherMoneyNote')}</div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button type="button" className="btn btn-sm btn-secondary" onClick={onClose}>{t('cancel')}</button>
          <button type="submit" className="btn btn-sm" disabled={saving || (!locked && form.scope === 'SOME' && form.ids.size === 0)} style={{ background: '#0d9488', color: '#fff' }}>
            {saving ? t('saving') : mode === 'edit' ? t('saveChanges') : t('createNow')}
          </button>
        </div>
      </form>
    </FormModal>
  );
}
