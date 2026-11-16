'use client';

/**
 * One manager for the three promotion kinds (Diskon Produk / Flash Sale / Bonus masa aktif):
 * list with results + create / edit / end / delete. Prices shown in the editor use the same
 * math as checkout (lib/promo priceDiscount with the platform limits).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Plus, Pencil, Square, Trash2, Copy, Search, ChevronDown, ChevronRight, RefreshCw } from 'lucide-react';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/Toast';
import styles from '../../../components/dashboard.module.css';
import { priceDiscount } from '../../../lib/promo';
import {
  rupiah, fmtDateTime, toLocalInput, fromLocalInput, StatusChip, ToolHeader, PausedNotice,
  FormModal, ConfirmDialog, fieldLabel, fieldHint, inputStyle, row2, useSellerPromoError,
} from './common';

const CYCLES = ['MONTHLY', 'QUARTERLY', 'SEMIANNUAL', 'YEARLY', 'BIENNIAL'];
const CYCLE_MONTHS = { MONTHLY: 1, QUARTERLY: 3, SEMIANNUAL: 6, YEARLY: 12, BIENNIAL: 24 };
const KIND_KEY = { DISCOUNT: 'discount', FLASH_SALE: 'flash', BONUS_PERIOD: 'bonus' };

async function fetchAll(kind) {
  const [ov, pk, list] = await Promise.all([
    api.get('/api/seller/promotions/overview'),
    api.get('/api/seller/promotions/packages'),
    api.get(`/api/seller/promotions/list?kind=${kind}`),
  ]);
  return { overview: ov, packages: pk.packages || [], promotions: list.promotions || [] };
}

export default function PromotionManager({ kind }) {
  const t = useTranslations('sellerPromo');
  const locale = useLocale();
  const { addToast } = useToast();
  const errText = useSellerPromoError();
  const k = KIND_KEY[kind];
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState('ACTIVE');
  const [editing, setEditing] = useState(null); // null | { mode: 'new' | 'edit' | 'copy', promo? }
  const [confirm, setConfirm] = useState(null); // { type: 'stop'|'delete', promo }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchAll(kind).then((d) => { if (alive) setData(d); }).catch((e) => { if (alive) setLoadError(e.message || '-'); });
    return () => { alive = false; };
  }, [kind]);

  const reload = useCallback(() => {
    fetchAll(kind).then(setData).catch((e) => addToast(errText(e), 'error'));
  }, [kind, addToast, errText]);

  const list = useMemo(() => (data?.promotions || []).filter((p) => (tab === 'ACTIVE' ? p.status === 'ACTIVE' : tab === 'SCHEDULED' ? p.status === 'SCHEDULED' : p.status === 'ENDED')), [data, tab]);
  const counts = useMemo(() => {
    const c = { ACTIVE: 0, SCHEDULED: 0, ENDED: 0 };
    for (const p of data?.promotions || []) c[p.status] = (c[p.status] || 0) + 1;
    return c;
  }, [data]);

  async function doConfirm() {
    if (!confirm) return;
    setBusy(true);
    try {
      if (confirm.type === 'stop') {
        await api.post(`/api/seller/promotions/${confirm.promo.id}/stop`, {});
        addToast(t('toastStopped'), 'success');
      } else {
        await api.delete(`/api/seller/promotions/${confirm.promo.id}`);
        addToast(t('toastDeleted'), 'success');
      }
      setConfirm(null);
      reload();
    } catch (e) {
      addToast(errText(e), 'error');
    } finally { setBusy(false); }
  }

  if (loadError) return <div className={styles.card} style={{ color: '#b91c1c' }}>{loadError === '-' ? t('err_generic') : loadError}</div>;
  if (!data) return <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>{t('loading')}</div>;

  const paused = !data.overview?.switches?.promotions;
  const limits = data.overview?.limits || {};

  return (
    <>
      <ToolHeader
        title={t(`${k}Title`)}
        subtitle={t(`${k}Subtitle`)}
        action={(
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={reload} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><RefreshCw size={14} /> {t('refresh')}</button>
            <button type="button" onClick={() => setEditing({ mode: 'new' })} disabled={paused} className="btn btn-sm"
              style={{ background: '#0d9488', color: '#fff', display: 'inline-flex', gap: 4, alignItems: 'center' }}>
              <Plus size={14} /> {t(`${k}Create`)}
            </button>
          </div>
        )}
      />
      {paused && <PausedNotice text={t('pausedPromotions')} />}

      <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
        {['ACTIVE', 'SCHEDULED', 'ENDED'].map((s) => (
          <button key={s} type="button" onClick={() => setTab(s)} className="btn btn-sm"
            style={{ background: tab === s ? '#0f172a' : '#fff', color: tab === s ? '#fff' : '#334155', border: '1px solid #cbd5e1' }}>
            {t(`tab${s}`)} ({counts[s] || 0})
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyTitle}>{t(`empty${tab}`)}</div>
            {tab === 'ACTIVE' && !paused && <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>{t(`${k}EmptyHint`)}</div>}
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {list.map((p) => (
            <PromotionCard key={p.id} p={p} kind={kind} locale={locale}
              onEdit={() => setEditing({ mode: 'edit', promo: p })}
              onCopy={() => setEditing({ mode: 'copy', promo: p })}
              onStop={() => setConfirm({ type: 'stop', promo: p })}
              onDelete={() => setConfirm({ type: 'delete', promo: p })} />
          ))}
        </div>
      )}

      {editing && (
        <PromotionEditor kind={kind} mode={editing.mode} promo={editing.promo} packages={data.packages} limits={limits}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); reload(); }} />
      )}
      {confirm && (
        <ConfirmDialog
          title={confirm.type === 'stop' ? t('confirmStopTitle') : t('confirmDeleteTitle')}
          body={confirm.type === 'stop' ? t('confirmStopBody', { name: confirm.promo.name }) : t('confirmDeleteBody', { name: confirm.promo.name })}
          confirmLabel={confirm.type === 'stop' ? t('stopNow') : t('delete')}
          cancelLabel={t('cancel')} danger busy={busy}
          onConfirm={doConfirm} onCancel={() => setConfirm(null)} />
      )}
    </>
  );
}

function PromotionCard({ p, kind, locale, onEdit, onCopy, onStop, onDelete }) {
  const t = useTranslations('sellerPromo');
  const used = p.usage?.orders || 0;
  return (
    <div className={styles.card} style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 800, fontSize: 15, color: '#0f172a' }}>{p.name}</span>
            <StatusChip status={p.status} label={t(`status${p.status}`)} />
            {kind === 'DISCOUNT' && <span data-discount-duration={p.discountDuration || 'FIRST_PERIOD'} style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 7, background: '#f0fdfa', color: '#0f766e' }}>{t(p.discountDuration === 'RECURRING' ? 'durationRecurring' : 'durationFirst')}</span>}
            {p.stoppedBy === 'admin' && <StatusChip status="DISABLED_BY_ADMIN" label={t('stoppedByAdmin')} />}
          </div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
            {fmtDateTime(p.startsAt, locale)} – {fmtDateTime(p.stoppedAt && new Date(p.stoppedAt) < new Date(p.endsAt) ? p.stoppedAt : p.endsAt, locale)}
          </div>
          {p.stopReason && <div style={{ fontSize: 12, color: '#b91c1c', marginTop: 4 }}>{t('stopReason', { reason: p.stopReason })}</div>}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          {p.status !== 'ENDED' && <button type="button" className="btn btn-sm btn-secondary" onClick={onEdit} style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Pencil size={12} /> {t('edit')}</button>}
          <button type="button" className="btn btn-sm btn-secondary" onClick={onCopy} style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Copy size={12} /> {t('duplicate')}</button>
          {p.status !== 'ENDED' && <button type="button" className="btn btn-sm btn-secondary" onClick={onStop} style={{ display: 'inline-flex', gap: 4, alignItems: 'center', color: '#b45309' }}><Square size={12} /> {t('stop')}</button>}
          {used === 0 && <button type="button" className="btn btn-sm btn-secondary" onClick={onDelete} style={{ display: 'inline-flex', gap: 4, alignItems: 'center', color: '#b91c1c' }}><Trash2 size={12} /> {t('delete')}</button>}
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
        {p.items.slice(0, 12).map((i) => (
          <span key={i.id} style={{ fontSize: 12, padding: '3px 8px', borderRadius: 7, background: '#f1f5f9', color: '#334155' }}>
            {i.packageName}{i.variantName ? ` · ${i.variantName}` : ` · ${t('allPlans')}`}{i.label ? <b style={{ color: '#dc2626', marginLeft: 6 }}>{i.label}</b> : null}
          </span>
        ))}
        {p.items.length > 12 && <span style={{ fontSize: 12, color: '#64748b' }}>{t('moreItems', { n: p.items.length - 12 })}</span>}
      </div>

      {kind === 'BONUS_PERIOD' && p.bonusRules && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          {Object.entries(p.bonusRules).map(([c, r]) => (
            <span key={c} style={{ fontSize: 12, padding: '3px 8px', borderRadius: 7, background: '#f0fdfa', color: '#0f766e', border: '1px solid #ccfbf1' }}>
              {t(`cycle_${c}`)}: {r.unit === 'MONTH' ? t('bonusMonths', { n: r.value }) : t('bonusDays', { n: r.value })}
            </span>
          ))}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, marginTop: 12, paddingTop: 12, borderTop: '1px solid #f1f5f9' }}>
        <Metric label={t('mOrders')} value={`${p.usage?.paidOrders || 0} / ${used}`} hint={t('mOrdersHint')} />
        {kind !== 'BONUS_PERIOD' && <Metric label={t('mDiscount')} value={rupiah(p.usage?.discount || 0)} />}
        <Metric label={t('mRevenue')} value={rupiah(p.usage?.revenue || 0)} />
        {p.quotaTotal != null && <Metric label={t('mQuota')} value={`${used} / ${p.quotaTotal}`} />}
        {p.perBuyerLimit != null && <Metric label={t('mPerBuyer')} value={String(p.perBuyerLimit)} />}
      </div>
      {p.discountDuration === 'RECURRING' && <div style={{ fontSize: 11, color: '#64748b', marginTop: 8 }}>{t('durationStatsNote')}</div>}
    </div>
  );
}

function Metric({ label, value, hint }) {
  return (
    <div title={hint || undefined}>
      <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>{value}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Editor
// ---------------------------------------------------------------------------

function itemKey(packageId, variantId) { return `${packageId}:${variantId || '*'}`; }

function initialForm(kind, mode, promo) {
  const now = new Date();
  const defaultEnd = new Date(now.getTime() + (kind === 'FLASH_SALE' ? 2 * 3600e3 : 7 * 86400e3));
  const base = {
    name: '', startsAt: '', endsAt: toLocalInput(defaultEnd),
    discountDuration: 'FIRST_PERIOD',
    quotaTotal: kind === 'FLASH_SALE' ? '10' : '', perBuyerLimit: kind === 'FLASH_SALE' ? '1' : '',
    bonusRules: Object.fromEntries(CYCLES.map((c) => [c, { on: c === 'YEARLY', value: '1', unit: 'MONTH' }])),
    items: {},
  };
  if (!promo) return base;
  const items = {};
  for (const i of promo.items) {
    items[itemKey(i.packageId, i.variantId)] = { packageId: i.packageId, variantId: i.variantId, discountType: i.discountType || 'PERCENT', discountValue: i.discountValue != null ? String(i.discountValue) : '' };
  }
  const rules = { ...base.bonusRules };
  if (promo.bonusRules) {
    for (const c of CYCLES) {
      const r = promo.bonusRules[c];
      rules[c] = r ? { on: true, value: String(r.value), unit: r.unit } : { on: false, value: '1', unit: 'MONTH' };
    }
  }
  if (mode === 'copy') {
    return { ...base, name: `${promo.name}`.slice(0, 74) + ' (2)', discountDuration: promo.discountDuration || 'FIRST_PERIOD', items, bonusRules: rules, quotaTotal: promo.quotaTotal != null ? String(promo.quotaTotal) : base.quotaTotal, perBuyerLimit: promo.perBuyerLimit != null ? String(promo.perBuyerLimit) : base.perBuyerLimit };
  }
  return {
    name: promo.name,
    discountDuration: promo.discountDuration || 'FIRST_PERIOD',
    startsAt: toLocalInput(promo.startsAt),
    endsAt: toLocalInput(promo.endsAt),
    quotaTotal: promo.quotaTotal != null ? String(promo.quotaTotal) : '',
    perBuyerLimit: promo.perBuyerLimit != null ? String(promo.perBuyerLimit) : '',
    bonusRules: rules,
    items,
  };
}

function PromotionEditor({ kind, mode, promo, packages, limits, onClose, onSaved }) {
  const t = useTranslations('sellerPromo');
  const { addToast } = useToast();
  const errText = useSellerPromoError();
  const [form, setForm] = useState(() => initialForm(kind, mode, promo));
  const [q, setQ] = useState('');
  const [open, setOpen] = useState({});
  const [bulk, setBulk] = useState({ discountType: 'PERCENT', discountValue: '' });
  const [saving, setSaving] = useState(false);
  const running = mode === 'edit' && promo?.status === 'ACTIVE';
  const isPrice = kind !== 'BONUS_PERIOD';
  const lim = { maxPct: limits.maxPct || 90, minFinal: limits.minFinal ?? 1000 };
  const eligible = packages.filter((p) => (isPrice ? p.promoEligible : p.bonusEligible) && p.isActive);
  const shown = eligible.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()));
  const selectedCount = Object.keys(form.items).length;

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  function toggleItem(pkg, variantId) {
    const key = itemKey(pkg.id, variantId);
    setForm((f) => {
      const items = { ...f.items };
      if (items[key]) { delete items[key]; return { ...f, items }; }
      // A whole-package pick replaces its plan picks and vice versa (they would collide).
      for (const k2 of Object.keys(items)) {
        const [pid, vid] = k2.split(':');
        if (pid === pkg.id && ((variantId == null) !== (vid === '*'))) delete items[k2];
      }
      items[key] = { packageId: pkg.id, variantId: variantId || null, discountType: bulk.discountType, discountValue: bulk.discountValue };
      return { ...f, items };
    });
  }
  function setItem(key, patch) {
    setForm((f) => ({ ...f, items: { ...f.items, [key]: { ...f.items[key], ...patch } } }));
  }
  function applyBulk() {
    setForm((f) => ({ ...f, items: Object.fromEntries(Object.entries(f.items).map(([key, it]) => [key, { ...it, discountType: bulk.discountType, discountValue: bulk.discountValue }])) }));
  }

  async function save(e) {
    e.preventDefault();
    const body = { name: form.name.trim(), endsAt: fromLocalInput(form.endsAt) };
    if (kind === 'DISCOUNT') body.discountDuration = form.discountDuration;
    if (!running && form.startsAt) body.startsAt = fromLocalInput(form.startsAt);
    if (kind === 'FLASH_SALE' || kind === 'DISCOUNT') {
      body.quotaTotal = form.quotaTotal === '' ? null : Number(form.quotaTotal);
      body.perBuyerLimit = form.perBuyerLimit === '' ? null : Number(form.perBuyerLimit);
    }
    if (kind === 'BONUS_PERIOD' && !running) {
      body.bonusRules = Object.fromEntries(Object.entries(form.bonusRules).filter(([, r]) => r.on).map(([c, r]) => [c, { value: Number(r.value), unit: r.unit }]));
    }
    if (!running) {
      body.items = Object.values(form.items).map((i) => (isPrice
        ? { packageId: i.packageId, variantId: i.variantId, discountType: i.discountType, discountValue: Number(i.discountValue) }
        : { packageId: i.packageId, variantId: i.variantId }));
    }
    setSaving(true);
    try {
      if (mode === 'edit') await api.put(`/api/seller/promotions/${promo.id}`, body);
      else await api.post('/api/seller/promotions', { ...body, kind });
      addToast(mode === 'edit' ? t('toastUpdated') : t('toastCreated'), 'success');
      onSaved();
    } catch (err) {
      addToast(errText(err), 'error');
    } finally { setSaving(false); }
  }

  function preview(prices, it) {
    const base = Number(prices?.MONTHLY || 0);
    if (!isPrice || !base) return null;
    const cut = priceDiscount({ discountType: it.discountType, discountValue: Number(it.discountValue) }, base, lim);
    if (!cut) return <span style={{ color: '#94a3b8' }}>{rupiah(base)}</span>;
    return <span><s style={{ color: '#94a3b8' }}>{rupiah(base)}</s> <b style={{ color: '#dc2626' }}>{rupiah(base - cut)}</b></span>;
  }

  const sample = Object.values(form.items).map(it => {
    const pkg = packages.find(p => p.id === it.packageId);
    const plan = it.variantId ? pkg?.variants.find(v => v.id === it.variantId) : pkg;
    const base = Number(plan?.prices?.MONTHLY || 0);
    const cut = priceDiscount({ discountType: it.discountType, discountValue: Number(it.discountValue) }, base, lim);
    return base && cut ? { name: [pkg?.name, it.variantId ? plan?.name : null].filter(Boolean).join(' · '), first: base - cut, renewal: form.discountDuration === 'RECURRING' ? base - cut : base } : null;
  }).find(Boolean);

  const title = mode === 'edit' ? t('editorEdit', { name: promo.name }) : t(`${KIND_KEY[kind]}Create`);
  return (
    <FormModal title={title} onClose={onClose} width={860}>
      <form onSubmit={save}>
        {running && <div style={{ padding: 10, borderRadius: 8, background: '#eff6ff', color: '#1e40af', fontSize: 12.5, marginBottom: 12 }}>{t('runningLocked')}</div>}

        {kind === 'DISCOUNT' && <div style={{ marginBottom: 14 }}>
          <label htmlFor="promo-discount-duration" style={fieldLabel}>{t('durationLabel')}</label>
          <select id="promo-discount-duration" className="form-select" style={{ ...inputStyle, maxWidth: '100%' }} value={form.discountDuration} disabled={running} onChange={e => set({ discountDuration: e.target.value })}>
            <option value="FIRST_PERIOD">{t('durationFirst')}</option>
            <option value="RECURRING">{t('durationRecurring')}</option>
          </select>
          <div style={fieldHint}>{t(form.discountDuration === 'RECURRING' ? 'durationRecurringHint' : 'durationFirstHint')}</div>
          {form.discountDuration === 'RECURRING' && <div style={fieldHint}>{t('durationSupportedHint')}</div>}
          {sample && <div data-discount-example style={{ ...fieldHint, marginTop: 6, overflowWrap: 'anywhere' }}>{t('durationExample', { name: sample.name, first: rupiah(sample.first), renewal: rupiah(sample.renewal) })}</div>}
        </div>}

        <div style={{ marginBottom: 12 }}>
          <label style={fieldLabel}>{t('fName')}</label>
          <input className="form-input" style={inputStyle} value={form.name} maxLength={80} required minLength={3}
            placeholder={t(`${KIND_KEY[kind]}NamePh`)} onChange={(e) => set({ name: e.target.value })} />
          <div style={fieldHint}>{t('fNameHint')}</div>
        </div>

        <div style={row2}>
          <div>
            <label style={fieldLabel}>{t('fStart')}</label>
            <input type="datetime-local" className="form-input" style={inputStyle} value={form.startsAt} disabled={running}
              onChange={(e) => set({ startsAt: e.target.value })} />
            <div style={fieldHint}>{t('fStartHint')}</div>
          </div>
          <div>
            <label style={fieldLabel}>{t('fEnd')}</label>
            <input type="datetime-local" className="form-input" style={inputStyle} value={form.endsAt} required
              onChange={(e) => set({ endsAt: e.target.value })} />
            <div style={fieldHint}>{t('fEndHint', { days: (limits.maxDays || {})[kind] || (kind === 'FLASH_SALE' ? 7 : kind === 'DISCOUNT' ? 90 : 180) })}</div>
          </div>
        </div>

        {kind !== 'BONUS_PERIOD' && (
          <div style={row2}>
            <div>
              <label style={fieldLabel}>{kind === 'FLASH_SALE' ? t('fQuotaRequired') : t('fQuotaOptional')}</label>
              <input type="number" min={1} max={100000} className="form-input" style={inputStyle} value={form.quotaTotal}
                required={kind === 'FLASH_SALE'} onChange={(e) => set({ quotaTotal: e.target.value })} />
              <div style={fieldHint}>{t('fQuotaHint')}{running && promo?.usage ? ` ${t('fQuotaUsed', { n: promo.usage.orders })}` : ''}</div>
            </div>
            <div>
              <label style={fieldLabel}>{t('fPerBuyer')}</label>
              <input type="number" min={1} max={100} className="form-input" style={inputStyle} value={form.perBuyerLimit}
                onChange={(e) => set({ perBuyerLimit: e.target.value })} />
              <div style={fieldHint}>{t('fPerBuyerHint')}</div>
            </div>
          </div>
        )}

        {kind === 'BONUS_PERIOD' && (
          <div style={{ marginBottom: 14 }}>
            <label style={fieldLabel}>{t('fBonusRules')}</label>
            <div style={{ display: 'grid', gap: 6 }}>
              {CYCLES.map((c) => {
                const r = form.bonusRules[c];
                return (
                  <div key={c} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '6px 10px', borderRadius: 8, background: r.on ? '#f0fdfa' : '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 140, fontSize: 13, fontWeight: 600 }}>
                      <input type="checkbox" checked={r.on} disabled={running}
                        onChange={(e) => set({ bonusRules: { ...form.bonusRules, [c]: { ...r, on: e.target.checked } } })} />
                      {t(`cycle_${c}`)}
                    </label>
                    {r.on && (
                      <>
                        <span style={{ fontSize: 12, color: '#475569' }}>{t('fBonusGet')}</span>
                        <input type="number" min={1} max={r.unit === 'MONTH' ? CYCLE_MONTHS[c] : CYCLE_MONTHS[c] * 31} className="form-input" style={{ width: 80, padding: '0.45rem 0.6rem' }}
                          value={r.value} disabled={running}
                          onChange={(e) => set({ bonusRules: { ...form.bonusRules, [c]: { ...r, value: e.target.value } } })} />
                        <select className="form-select" style={{ width: 110, padding: '0.45rem 0.6rem' }} value={r.unit} disabled={running}
                          onChange={(e) => set({ bonusRules: { ...form.bonusRules, [c]: { ...r, unit: e.target.value } } })}>
                          <option value="MONTH">{t('unitMonth')}</option>
                          <option value="DAY">{t('unitDay')}</option>
                        </select>
                        <span style={{ fontSize: 11, color: '#64748b' }}>{t('fBonusMax', { months: CYCLE_MONTHS[c] })}</span>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <div style={fieldHint}>{t('fBonusHint')}</div>
          </div>
        )}

        {/* Products */}
        <div style={{ marginBottom: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <label style={{ ...fieldLabel, marginBottom: 0 }}>{t('fProducts', { n: selectedCount })}</label>
          {!running && (
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 8, top: 9, color: '#94a3b8' }} />
              <input className="form-input" placeholder={t('searchProducts')} value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 28, width: 220 }} />
            </div>
          )}
        </div>
        <div style={fieldHint}>{isPrice ? t('fProductsHintPrice', { pct: lim.maxPct, min: rupiah(lim.minFinal) }) : t('fProductsHintBonus')}</div>

        {isPrice && !running && selectedCount > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', margin: '10px 0', padding: '8px 10px', borderRadius: 8, background: '#f8fafc', border: '1px dashed #cbd5e1' }}>
            <span style={{ fontSize: 12, fontWeight: 700 }}>{t('bulkSet')}</span>
            <select className="form-select" style={{ width: 90, padding: '0.45rem 0.6rem' }} value={bulk.discountType} onChange={(e) => setBulk({ ...bulk, discountType: e.target.value })}>
              <option value="PERCENT">%</option><option value="FIXED">Rp</option>
            </select>
            <input type="number" min={1} className="form-input" style={{ width: 120, padding: '0.45rem 0.6rem' }} value={bulk.discountValue} onChange={(e) => setBulk({ ...bulk, discountValue: e.target.value })} />
            <button type="button" className="btn btn-sm btn-secondary" onClick={applyBulk} disabled={!bulk.discountValue}>{t('bulkApply')}</button>
          </div>
        )}

        <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, maxHeight: 380, overflowY: 'auto', marginTop: 8 }}>
          {(running ? eligible.filter((p) => Object.keys(form.items).some((key) => key.startsWith(`${p.id}:`))) : shown).length === 0 && (
            <div style={{ padding: 16, fontSize: 13, color: '#64748b' }}>{eligible.length === 0 ? t('noEligible') : t('noMatch')}</div>
          )}
          {(running ? eligible.filter((p) => Object.keys(form.items).some((key) => key.startsWith(`${p.id}:`))) : shown).map((pkg) => {
            const wholeKey = itemKey(pkg.id, null);
            const whole = form.items[wholeKey];
            const hasPlans = pkg.variants.length > 0;
            const expanded = open[pkg.id] || Object.keys(form.items).some((key) => key.startsWith(`${pkg.id}:`) && key !== wholeKey);
            return (
              <div key={pkg.id} style={{ borderBottom: '1px solid #f1f5f9', padding: '8px 12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {hasPlans && (
                    <button type="button" onClick={() => setOpen({ ...open, [pkg.id]: !expanded })} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#475569' }}>
                      {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                    </button>
                  )}
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 200, fontSize: 13, fontWeight: 600 }}>
                    <input type="checkbox" checked={!!whole} disabled={running} onChange={() => toggleItem(pkg, null)} />
                    <span>{pkg.name}</span>
                    <span style={{ fontSize: 11, color: '#64748b', fontWeight: 500 }}>{hasPlans ? t('allPlansCount', { n: pkg.variants.length }) : rupiah(pkg.prices?.MONTHLY)}</span>
                  </label>
                  {whole && isPrice && <DiscountInputs it={whole} disabled={running} onChange={(patch) => setItem(wholeKey, patch)} />}
                  {whole && isPrice && !hasPlans && <span style={{ fontSize: 12 }}>{preview(pkg.prices, whole)}</span>}
                </div>
                {hasPlans && expanded && (
                  <div style={{ paddingLeft: 30, marginTop: 6, display: 'grid', gap: 6 }}>
                    {pkg.variants.map((v) => {
                      const key = itemKey(pkg.id, v.id);
                      const it = form.items[key];
                      const effective = it || whole;
                      return (
                        <div key={v.id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12.5 }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 180 }}>
                            <input type="checkbox" checked={!!it} disabled={running || !!whole} onChange={() => toggleItem(pkg, v.id)} />
                            <span>{v.name}</span>
                            <span style={{ color: '#64748b' }}>{rupiah(v.prices?.MONTHLY)}/bln</span>
                          </label>
                          {it && isPrice && <DiscountInputs it={it} disabled={running} onChange={(patch) => setItem(key, patch)} />}
                          {effective && isPrice && <span>{preview(v.prices, effective)}</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ ...fieldHint, marginTop: 10 }}>{t(kind === 'BONUS_PERIOD' ? 'bonusMoneyNote' : 'moneyNote')}</div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button type="button" className="btn btn-sm btn-secondary" onClick={onClose}>{t('cancel')}</button>
          <button type="submit" className="btn btn-sm" disabled={saving || (!running && selectedCount === 0)} style={{ background: '#0d9488', color: '#fff' }}>
            {saving ? t('saving') : mode === 'edit' ? t('saveChanges') : t('createNow')}
          </button>
        </div>
      </form>
    </FormModal>
  );
}

function DiscountInputs({ it, disabled, onChange }) {
  return (
    <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
      <select className="form-select" style={{ width: 70, padding: '0.45rem 0.6rem' }} value={it.discountType} disabled={disabled} onChange={(e) => onChange({ discountType: e.target.value })}>
        <option value="PERCENT">%</option><option value="FIXED">Rp</option>
      </select>
      <input type="number" min={1} className="form-input" style={{ width: 110, padding: '0.45rem 0.6rem' }} value={it.discountValue} disabled={disabled} required
        onChange={(e) => onChange({ discountValue: e.target.value })} />
    </span>
  );
}
