'use client';

/**
 * Add-on upgrade/downgrade store for a single VPS. Buyers pick how much
 * CPU/RAM/disk to add — or how much previously-bought CPU/RAM add-on to
 * REMOVE (steppers go negative down to the base spec) — and toggle the
 * backup add-on. The quote panel updates live; upgrades pay the prorated
 * rest-of-cycle amount from the wallet, downgrades are free and simply drop
 * the renewal price from the next cycle (no refund of the running cycle).
 * Disk can only grow (shrinking a qcow2/LVM disk destroys data).
 *
 * Pricing comes from /api/buyer/vps/:id/addons (seller-configured per-node).
 * If a resource has null pricing, the row is hidden — the seller hasn't
 * opted into that add-on yet. Downgrade rows appear whenever the VPS owns
 * add-on units, even if the seller has since unpriced the resource.
 */

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Cpu, MemoryStick, HardDrive, Shield, Sparkles, AlertCircle, Wallet } from 'lucide-react';
import { api } from '../../../../lib/api';
import { useToast } from '../../../../components/Toast';
import { Skeleton } from '../../../../components/Skeleton';
import VpsIpv4Panel from '../../../../components/VpsIpv4Panel';
import ds from '../../../../components/vpsDashboard.module.css';
import { useBreadcrumbNames } from '../../../../components/Breadcrumbs';

function rupiah(n) {
  return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
}

function formatRam(mb) {
  if (!mb) return '0 GB';
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`;
}

export default function VpsUpgradePage() {
  const { id } = useParams();
  const router = useRouter();
  const { addToast } = useToast();
  const t = useTranslations('buyerVpsUpgrade');
  const tc = useTranslations('common');

  const [store, setStore] = useState(null);
  useBreadcrumbNames({ [`/buyer/vps/${id}`]: store?.hostname });
  const [wallet, setWallet] = useState(0);
  // backupOff is an EXPLICIT flag (separate from backup:true) so the backend
  // can never mistake an untouched checkbox for "remove my paid backup".
  const [selection, setSelection] = useState({ vcpu: 0, ramGb: 0, diskGb: 0, backup: false, backupOff: false });
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');
  // Grow disk (2026-12-05): after a disk purchase the page stays here and shows how to use the new space.
  const [diskBought, setDiskBought] = useState(false);

  useEffect(() => {
    api.get(`/api/buyer/vps/${id}/addons`).then(setStore).catch((e) => setErr(e.message));
    api.get('/api/buyer/wallet').then((d) => setWallet(Number(d.spendableBalance ?? d.balance ?? 0))).catch(() => {});
  }, [id]);

  // Live quote: fire whenever the selection changes. Debounce by 250ms so a
  // user clicking +/- rapidly doesn't hammer the API.
  useEffect(() => {
    if (!store) return;
    const empty = selection.vcpu === 0 && selection.ramGb === 0 && selection.diskGb === 0 && !selection.backup && !selection.backupOff;
    if (empty) { setQuote(null); return; }
    const handle = setTimeout(async () => {
      setQuoting(true);
      try {
        const q = await api.post(`/api/buyer/vps/${id}/addons/quote`, selection);
        setQuote(q);
        setErr('');
      } catch (e) {
        setErr(e.message);
        setQuote(null);
      } finally {
        setQuoting(false);
      }
    }, 250);
    return () => clearTimeout(handle);
  }, [selection, store, id]);

  // While the server is still growing the disk, re-read the real size every 15 s.
  useEffect(() => {
    if (store?.disk?.state !== 'growing') return;
    const handle = setTimeout(() => api.get(`/api/buyer/vps/${id}/addons`).then(setStore).catch(() => {}), 15000);
    return () => clearTimeout(handle);
  }, [store, id]);

  async function submit() {
    if (!quote || quote.items.length === 0) return;
    setSubmitting(true);
    try {
      await api.post(`/api/buyer/vps/${id}/addons`, selection);
      addToast(t('purchased'), 'success');
      if (selection.diskGb > 0) {
        setDiskBought(true);
        setSelection({ vcpu: 0, ramGb: 0, diskGb: 0, backup: false, backupOff: false });
        setStore(await api.get(`/api/buyer/vps/${id}/addons`));
        setSubmitting(false);
        return;
      }
      router.push(`/buyer/vps/${id}`);
    } catch (e) {
      addToast(e.message || t('purchaseError'), 'error');
      setSubmitting(false);
    }
  }

  // Loading skeleton — same layout the loaded page has, so no jump.
  if (!store) {
    return (
      <div className="flush-x-sm" style={{ padding: 20, maxWidth: 960, margin: '0 auto' }}>
        <Skeleton width="40%" height={28} />
        <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 18, marginTop: 18 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Skeleton height={120} radius={10} />
            <Skeleton height={120} radius={10} />
            <Skeleton height={120} radius={10} />
          </div>
          <Skeleton height={300} radius={10} />
        </div>
      </div>
    );
  }

  const pricing = store.pricing;
  const current = store.current;
  const base = store.base;

  return (
    <div className={`flush-x-sm ${ds.theme}`} style={{ padding: 20, maxWidth: 1100, margin: '0 auto' }}>
      <h1 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 22, margin: '0 0 4px' }}>
        <Sparkles size={20} color="var(--accent-primary)" /> {t('title')}
      </h1>
      <p style={{ color: 'var(--text-tertiary)', fontSize: 13, margin: '0 0 20px' }}>
        {t.rich('intro', { hostname: store.hostname || id.slice(0, 8), b: (c) => <strong>{c}</strong> })}
      </p>

      {err && (
        <div style={{
          background: 'var(--tw-amber-100)', border: '1px solid var(--tw-amber-300)',
          borderRadius: 8, padding: '10px 12px',
          color: 'var(--tw-amber-800)', fontSize: 13, marginBottom: 14,
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <AlertCircle size={14} /> {err}
        </div>
      )}

      <style jsx>{`
        @media (max-width: 800px) {
          :global(.upgrade-grid) { grid-template-columns: 1fr !important; }
        }
      `}</style>

      <VpsIpv4Panel vpsId={id} />

      <div className="upgrade-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(min(100%, 280px), 1fr)', gap: 18, alignItems: 'start' }}>
        {/* Left: add-on rows */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Current spec card */}
          <div style={{
            background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-line)',
            borderRadius: 10, padding: 14, fontSize: 13, color: 'var(--tint-accent-fg-strong)',
          }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>{t('currentSpec')}</div>
            <div>
              {current.vcpu} vCPU · {formatRam(current.ramMb)} RAM · {current.diskGb} GB Disk
              {current.backup && t('backupActive')}
            </div>
            <div style={{ fontSize: 11, color: 'var(--tint-accent-fg)', marginTop: 4 }}>
              {t('baseLabel')} {base.vcpu} vCPU · {formatRam(base.ramMb)} · {base.diskGb} GB
              {(store.addons.vcpu > 0 || store.addons.ramMb > 0 || store.addons.diskGb > 0) && (
                t('addonsActive', { cpu: store.addons.vcpu, ram: formatRam(store.addons.ramMb), disk: store.addons.diskGb })
              )}
            </div>
            {store.disk?.state === 'ok' && (
              <div data-testid="disk-ok" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, marginTop: 8 }}>
                <HardDrive size={13} aria-hidden="true" /> {t('diskOnServer', { size: store.disk.sizeGb })}
              </div>
            )}
            {store.disk?.state === 'growing' && (
              <div data-testid="disk-growing" role="status" style={{
                display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: 12, marginTop: 8,
                background: 'var(--tw-amber-100)', border: '1px solid var(--tw-amber-300)', color: 'var(--tw-amber-800)',
                borderRadius: 7, padding: '8px 10px',
              }}>
                <AlertCircle size={13} aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }} />
                {t('diskGrowing', { from: store.disk.sizeGb, to: store.disk.targetGb })}
              </div>
            )}
          </div>

          {(diskBought || store.disk?.state === 'growing') && (
            <div data-testid="disk-guide" style={{
              border: '1px solid var(--border-default)', borderRadius: 10, padding: 14, fontSize: 13,
              background: 'var(--bg-secondary)', color: 'var(--text-secondary)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                <HardDrive size={15} aria-hidden="true" /> {t('diskUseTitle')}
              </div>
              {store.disk?.family !== 'windows' && <p style={{ margin: '0 0 4px' }}>{t('diskUseLinux')}</p>}
              {store.disk?.family !== 'linux' && <p style={{ margin: 0 }}>{t('diskUseWindows')}</p>}
            </div>
          )}

          {/* Steppers go NEGATIVE down to −(owned add-on units): buyers can
              return what they bought, never below the package's base spec. */}
          <AddonRow
            icon={<Cpu size={16} />}
            title="vCPU"
            description={t('descCpu')}
            unit="core"
            price={pricing.vcpu}
            removable={store.addons.vcpu || 0}
            value={selection.vcpu}
            min={-(store.addons.vcpu || 0)}
            max={8}
            step={1}
            onChange={(v) => setSelection((s) => ({ ...s, vcpu: v }))}
          />

          <AddonRow
            icon={<MemoryStick size={16} />}
            title="RAM"
            description={t('descRam')}
            unit="GB"
            price={pricing.ramGb}
            removable={Math.floor((store.addons.ramMb || 0) / 1024)}
            value={selection.ramGb}
            min={-Math.floor((store.addons.ramMb || 0) / 1024)}
            max={32}
            step={1}
            onChange={(v) => setSelection((s) => ({ ...s, ramGb: v }))}
          />

          <AddonRow
            icon={<HardDrive size={16} />}
            title="Disk"
            description={`${t('descDisk')} ${t('diskNoShrink')}`}
            unit="GB"
            price={pricing.diskGb}
            value={selection.diskGb}
            min={0}
            max={200}
            step={10}
            onChange={(v) => setSelection((s) => ({ ...s, diskGb: v }))}
          />

          {/* Backup toggle — separate UX from numeric rows. */}
          {pricing.backup !== null && (
            <div style={{
              background: 'var(--bg-card)', border: '1px solid var(--border-color)',
              borderRadius: 10, padding: 14,
              display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
            }}>
              <div style={{
                width: 36, height: 36, borderRadius: 8, flexShrink: 0,
                background: current.backup ? 'var(--accent-primary)' : 'var(--bg-secondary)',
                color: current.backup ? 'var(--text-inverse)' : 'var(--tw-slate-600)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Shield size={18} />
              </div>
              <div style={{ flex: '1 1 180px', minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{t('backupTitle')}</div>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                  {t('backupDesc')}
                </div>
                <div style={{ fontSize: 12, color: 'var(--accent-primary)', fontWeight: 600, marginTop: 4 }}>
                  {t('perMonth', { price: rupiah(pricing.backup) })}
                </div>
              </div>
              {current.backup ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, marginLeft: 'auto' }}>
                  <span className="badge badge-success" style={{ fontSize: 11 }}>{t('active')}</span>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={selection.backupOff}
                      onChange={(e) => setSelection((s) => ({ ...s, backupOff: e.target.checked, backup: false }))}
                      style={{ width: 16, height: 16, accentColor: 'var(--tw-red-600)' }}
                    />
                    <span style={{ fontSize: 12, color: 'var(--tw-red-600)' }}>{t('disableBackup')}</span>
                  </label>
                </div>
              ) : (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', marginLeft: 'auto' }}>
                  <input
                    type="checkbox"
                    checked={selection.backup}
                    onChange={(e) => setSelection((s) => ({ ...s, backup: e.target.checked, backupOff: false }))}
                    style={{ width: 18, height: 18, accentColor: 'var(--accent-primary)' }}
                  />
                  <span style={{ fontSize: 13 }}>{t('enable')}</span>
                </label>
              )}
            </div>
          )}

          {/* Show a hint when no addon pricing exists at all. */}
          {pricing.vcpu === null && pricing.ramGb === null && pricing.diskGb === null && pricing.backup === null && (
            <div style={{
              background: 'var(--bg-card)', border: '1px dashed var(--border-color-hover)',
              borderRadius: 10, padding: 20, textAlign: 'center',
              color: 'var(--text-tertiary)', fontSize: 13,
            }}>
              {t('noAddons')}
            </div>
          )}
        </div>

        {/* Right: live quote sidebar */}
        <div style={{
          background: 'var(--bg-card)', border: '1px solid var(--border-color)',
          borderRadius: 10, padding: 16,
          position: 'sticky', top: 80,
        }}>
          <div style={{ fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.4 }}>
            {t('summary')}
          </div>

          {!quote || quote.items.length === 0 ? (
            <div style={{ color: '#94a3b8', fontSize: 13, textAlign: 'center', padding: '24px 0' }}>
              {t('pickAddons')}
            </div>
          ) : (
            <>
              {quote.items.map((it, i) => (
                <div key={i} style={{
                  display: 'flex', justifyContent: 'space-between',
                  fontSize: 13, padding: '6px 0',
                  borderBottom: '1px dashed var(--bg-secondary)',
                }}>
                  <span style={{ color: 'var(--text-muted-strong)' }}>{it.label}</span>
                  <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{rupiah(it.prorated)}</span>
                </div>
              ))}

              <div style={{ marginTop: 12, padding: '10px 0', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>{t('totalNow')}</span>
                <span style={{ color: 'var(--accent-primary)' }}>{rupiah(quote.proratedTotal)}</span>
              </div>
              <div style={{ fontSize: 11, color: quote.monthlyDelta < 0 ? '#059669' : 'var(--text-tertiary)', display: 'flex', justifyContent: 'space-between' }}>
                <span>{t('subDelta')}</span>
                <span>{quote.monthlyDelta < 0 ? '−' : '+'}{rupiah(Math.abs(quote.monthlyDelta))}</span>
              </div>
              <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 6 }}>
                {t('prorateNote', { remaining: quote.daysRemaining, total: quote.daysInCycle })}
              </div>
              {quote.items.some((it) => it.monthlyDelta < 0) && (
                <div style={{ marginTop: 8, fontSize: 11, color: 'var(--tw-amber-800)', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 7, padding: '8px 10px', lineHeight: 1.5 }}>
                  {t('downgradeNote')}
                </div>
              )}

              {quote.newSpec && (
                <div style={{
                  marginTop: 12, padding: 10,
                  background: 'var(--bg-primary)', borderRadius: 7,
                  fontSize: 12, color: 'var(--text-primary)',
                }}>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>{t('specAfter')}</div>
                  <div>
                    {quote.newSpec.vcpu} vCPU · {formatRam(quote.newSpec.ramMb)} · {quote.newSpec.diskGb} GB
                    {quote.newSpec.backup && t('backupActive')}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Wallet status row + checkout button */}
          <div style={{
            marginTop: 14, padding: 10,
            background: 'var(--tint-accent-bg)', borderRadius: 7,
            display: 'flex', alignItems: 'center', gap: 6,
            fontSize: 12, color: 'var(--tint-accent-fg-strong)',
          }}>
            <Wallet size={13} style={{ flexShrink: 0 }} />
            <span>{t('walletBalance')} <strong>{rupiah(wallet)}</strong></span>
          </div>

          {quote && wallet < quote.proratedTotal && (
            <div style={{
              marginTop: 8, fontSize: 11, color: 'var(--tw-red-700)',
              display: 'flex', alignItems: 'center', gap: 4,
            }}>
              <AlertCircle size={11} /> {t('insufficient')}
            </div>
          )}

          <button
            disabled={!quote || quote.items.length === 0 || quoting || submitting || wallet < (quote?.proratedTotal || 0)}
            onClick={submit}
            style={{
              marginTop: 12, width: '100%',
              background: (!quote || wallet < (quote?.proratedTotal || 0)) ? 'var(--border-color-hover)' : 'var(--accent-primary)',
              color: 'var(--text-inverse)', border: 'none',
              borderRadius: 7, padding: '10px 14px',
              fontSize: 14, fontWeight: 600,
              cursor: (!quote || wallet < (quote?.proratedTotal || 0)) ? 'not-allowed' : 'pointer',
            }}
          >
            {submitting ? tc('processing') : quoting ? t('calculating') : (quote && quote.proratedTotal === 0 ? t('applyChanges') : t('payApply'))}
          </button>
        </div>
      </div>
    </div>
  );
}

function AddonRow({ icon, title, description, unit, price, value, min, max, step, onChange, removable = 0 }) {
  const t = useTranslations('buyerVpsUpgrade');
  const priced = !(price === null || price === undefined);
  // Hide the row only when there's nothing to do at all: the seller hasn't
  // priced this resource AND the buyer owns no removable add-on units.
  if (!priced && removable <= 0) return null;
  // Unpriced but removable → downgrade-only: cap additions at 0.
  const effMax = priced ? max : 0;

  function dec() { onChange(Math.max(min, value - step)); }
  function inc() { onChange(Math.min(effMax, value + step)); }

  return (
    // Wraps on a phone: the stepper drops under the text instead of squeezing it to a ~100px column.
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-color)',
      borderRadius: 10, padding: 14,
      display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
    }}>
      <div style={{
        width: 36, height: 36, borderRadius: 8, flexShrink: 0,
        background: value > 0 ? 'var(--accent-primary)' : value < 0 ? '#f59e0b' : 'var(--bg-secondary)',
        color: value !== 0 ? 'var(--text-inverse)' : 'var(--tw-slate-600)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>{icon}</div>
      <div style={{ flex: '1 1 180px', minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 14 }}>{title}</div>
        <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>{description}</div>
        {priced && (
          <div style={{ fontSize: 12, color: 'var(--accent-primary)', fontWeight: 600, marginTop: 4 }}>
            {t('perUnitMonth', { price: rupiah(price), unit })}
          </div>
        )}
        {removable > 0 && (
          <div style={{ fontSize: 11, color: 'var(--tw-amber-700)', marginTop: 3 }}>
            {t('removableHint', { n: removable, unit })}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
        <button
          onClick={dec}
          disabled={value <= min}
          style={stepperBtn(value <= min)}
        >−</button>
        <span style={{ minWidth: 32, textAlign: 'center', fontWeight: 600, color: value < 0 ? 'var(--tw-amber-700)' : 'var(--text-primary)' }}>{value > 0 ? `+${value}` : value}</span>
        <button
          onClick={inc}
          disabled={value >= effMax}
          style={stepperBtn(value >= effMax)}
        >+</button>
      </div>
    </div>
  );
}

function stepperBtn(disabled) {
  return {
    width: 28, height: 28, borderRadius: 7,
    border: '1px solid var(--border-color-hover)',
    background: disabled ? 'var(--bg-secondary)' : 'var(--bg-card)',
    color: disabled ? 'var(--border-color-hover)' : 'var(--text-primary)',
    cursor: disabled ? 'not-allowed' : 'pointer',
    fontSize: 16, fontWeight: 700,
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    padding: 0,
  };
}
