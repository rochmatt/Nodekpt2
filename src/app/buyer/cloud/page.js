'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Cloud, Copy, Check, RefreshCw, Cpu, MemoryStick, HardDrive, Wallet, AlertTriangle, Power, Trash2, ChevronDown, ChevronRight, RotateCcw, KeyRound, MapPin } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import OsSelect from '../../components/OsSelect';

const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n || 0));
const TEAL = 'var(--accent-primary)';

const fmtDateTime = (iso) => iso
  ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
  : '';

const relativeTime = (iso) => {
  if (!iso) return '';
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return 'overdue';
  const mins = Math.floor(diff / 60_000);
  const h = Math.floor(mins / 60), m = mins % 60, d = Math.floor(h / 24);
  if (d >= 1) return `in ${d}d ${h % 24}h`;
  if (h >= 1) return `in ${h}h ${m}m`;
  return `in ${m}m`;
};

const STATUS = {
  ORDERING: { labelKey: 'stOrdering', color: '#ca8a04' },
  PROVISIONING: { labelKey: 'stProvisioning', color: '#0891b2' },
  ACTIVE: { labelKey: 'stActive', color: '#16a34a' },
  SUSPENDED: { labelKey: 'stSuspended', color: '#ea580c' },
  CANCELLED: { labelKey: 'stCancelled', color: '#64748b' },
  FAILED: { labelKey: 'stFailed', color: 'var(--tw-red-600)' },
};

const POWER_ACTIONS = [
  { type: 'poweron', labelKey: 'pwOn', descKey: 'pwOnDesc' },
  { type: 'reboot', labelKey: 'pwReboot', descKey: 'pwRebootDesc' },
  { type: 'shutdown', labelKey: 'pwShutdown', descKey: 'pwShutdownDesc' },
  { type: 'poweroff', labelKey: 'pwOff', descKey: 'pwOffDesc' },
  { type: 'reset', labelKey: 'pwReset', descKey: 'pwResetDesc' },
];

function CopyField({ label, value }) {
  const tc = useTranslations('common');
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
      <span style={{ color: 'var(--text-tertiary)', minWidth: 72 }}>{label}</span>
      <code style={{ background: 'var(--bg-secondary)', padding: '3px 8px', borderRadius: 6, color: 'var(--text-primary)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</code>
      {/* 32px hit area: the bare 15px icon was a hard target on a phone. */}
      <button type="button" aria-label={tc('copyToClipboard')} title={tc('copyToClipboard')}
        onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1200); }}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: copied ? '#16a34a' : '#94a3b8', minWidth: 32, minHeight: 32, padding: 6, margin: '-6px 0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {copied ? <Check size={15} /> : <Copy size={15} />}
      </button>
    </div>
  );
}

export default function MyCloudVpsPage() {
  const t = useTranslations('buyerCloud');
  const tc = useTranslations('common');
  const { addToast } = useToast();
  const [servers, setServers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [busy, setBusy] = useState(null);        // server id mid-action
  const [panel, setPanel] = useState(null);      // { id, kind: 'power'|'reinstall'|'cancel'|'resetpw' }
  const [powerConfirm, setPowerConfirm] = useState(null); // action type awaiting confirm
  const [images, setImages] = useState(null);    // OS list for reinstall
  const [riOs, setRiOs] = useState('');

  const load = useCallback(async () => {
    try {
      const d = await api.get('/api/cloud/my-servers');
      setServers(d.servers || []);
    } catch (e) { addToast(e.message || t('loadError'), 'error'); } finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => {
    load();
    const iv = setInterval(load, 15_000); // refresh while provisioning
    return () => clearInterval(iv);
  }, [load]);

  const doRefresh = useCallback(async () => { setRefreshing(true); try { await load(); } finally { setRefreshing(false); } }, [load]);

  const closePanel = useCallback(() => { setPanel(null); setPowerConfirm(null); }, []);

  const openReinstall = useCallback(async (s) => {
    setPanel({ id: s.id, kind: 'reinstall' }); setRiOs(s.image || '');
    if (!images) {
      try {
        const d = await api.get('/api/cloud/images');
        setImages(d);
        if (!s.image) setRiOs(d.defaultImage || d.images?.[0]?.id || '');
      } catch { setImages({ images: [], defaultImage: '' }); }
    }
  }, [images]);

  const doPower = useCallback(async (s, type) => {
    setBusy(s.id);
    try {
      await api.post(`/api/cloud/my-servers/${s.id}/power`, { action: type });
      addToast(t('powerSent'), 'success');
      closePanel();
    } catch (e) { addToast(e.message || t('powerError'), 'error'); }
    finally { setBusy(null); }
  }, [addToast, closePanel]);

  const doResetPassword = useCallback(async (s) => {
    setBusy(s.id);
    try {
      await api.post(`/api/cloud/my-servers/${s.id}/reset-password`, {});
      addToast(t('pwResetDone'), 'success');
      closePanel(); await load();
    } catch (e) { addToast(e.message || t('pwResetError'), 'error'); }
    finally { setBusy(null); }
  }, [addToast, closePanel, load]);

  const doReinstall = useCallback(async (s) => {
    if (!riOs) { addToast(t('pickOs'), 'error'); return; }
    setBusy(s.id);
    try {
      await api.post(`/api/cloud/my-servers/${s.id}/rebuild`, { image: riOs, confirm: true });
      addToast(t('reinstallStarted'), 'success');
      closePanel(); await load();
    } catch (e) { addToast(e.message || t('reinstallError'), 'error'); }
    finally { setBusy(null); }
  }, [riOs, addToast, closePanel, load]);

  const doCancel = useCallback(async (s) => {
    setBusy(s.id);
    try {
      await api.post(`/api/cloud/my-servers/${s.id}/cancel`, { confirm: true });
      addToast(t('serverCancelled'), 'success');
      closePanel(); await load();
    } catch (e) { addToast(e.message || t('cancelError'), 'error'); await load(); }
    finally { setBusy(null); }
  }, [addToast, closePanel, load]);

  const ACTIVE_STATES = ['ORDERING', 'PROVISIONING', 'ACTIVE', 'SUSPENDED'];
  const live = servers.filter((s) => ACTIVE_STATES.includes(s.status));
  const archived = servers.filter((s) => !ACTIVE_STATES.includes(s.status));

  const renderCard = (s) => {
    const isDryRun = s.status === 'FAILED' && /dry-run/i.test(s.lastError || '');
    const st = s.terminationPending ? { labelKey: 'stCancelling', color: '#b45309' } : isDryRun ? { labelKey: 'stDryRun', color: '#0891b2' } : (STATUS[s.status] || { labelKey: null, color: 'var(--text-muted-strong)' });
    const open = panel?.id === s.id ? panel.kind : null;
    return (
      <div key={s.id} style={{ border: '1px solid var(--border-color)', borderRadius: 12, padding: 16, background: 'var(--bg-card)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{s.planName} {s.hostname ? <span style={{ color: 'var(--text-tertiary)', fontWeight: 500 }}>· {s.hostname}</span> : null}</div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>{s.orderNumber} · {s.osLabel}</div>
            {s.orderNumber && <Link href={`/buyer/invoices/order/${s.orderNumber}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-primary)', textDecoration: 'none' }}>{tc('invoice')} →</Link>}
          </div>
          <span style={{ fontSize: 12, fontWeight: 700, color: st.color, background: `color-mix(in srgb, ${st.color} 8%, transparent)`, padding: '4px 10px', borderRadius: 999 }}>
            {st.labelKey ? t(st.labelKey) : s.status}
          </span>
        </div>

        {s.terminationPending && <p role="status" style={{ color: '#b45309', fontSize: 13 }}>{t('cancellationPendingNote')}</p>}

                {!s.terminationPending && s.status === 'SUSPENDED' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', background: 'var(--tw-orange-50)', border: '1px solid var(--tw-orange-200)', borderRadius: 7, padding: '10px 12px', marginTop: 12 }}>
            <AlertTriangle size={18} color="#ea580c" style={{ flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 220, fontSize: 13, color: 'var(--tw-orange-800)', lineHeight: 1.45 }}>
              <strong style={{ color: 'var(--tw-orange-900)' }}>{t('stSuspended')}</strong>
              {s.graceUntil ? (
                <> — {t('suspendedUntil')} <strong style={{ color: 'var(--tw-orange-900)' }}>{fmtDateTime(s.graceUntil)}</strong> <span style={{ color: 'var(--tw-orange-700)', fontWeight: 600 }}>({relativeTime(s.graceUntil)})</span></>
              ) : (
                <> — {t('suspendedTopup')}</>
              )}
            </div>
            <Link href="/buyer/wallet" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid #ea580c', color: 'var(--tw-orange-700)', background: 'transparent', borderRadius: 7, padding: '7px 14px', fontSize: 13, fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap', flexShrink: 0 }}>
              <Wallet size={14} /> {t('topupBtn')}
            </Link>
          </div>
        )}

        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--text-muted-strong)', margin: '10px 0' }}>
          {s.cores ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Cpu size={14} color={TEAL} />{s.cores} vCPU</span> : null}
          {s.ramGb ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><MemoryStick size={14} color={TEAL} />{s.ramGb} GB</span> : null}
          {s.diskGb ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><HardDrive size={14} color={TEAL} />{s.diskGb} GB</span> : null}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><MapPin size={14} color={TEAL} />{s.city || s.location}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Wallet size={14} color={TEAL} />{rupiah(s.hourlyRateIdr)}{t('perHourShort')}</span>
        </div>

        {['ACTIVE', 'SUSPENDED'].includes(s.status) && Number(s.monthlyCapIdr) > 0 && (() => {
          const used = Number(s.usedThisMonthIdr || 0);
          const cap = Number(s.monthlyCapIdr || 0);
          const pct = cap > 0 ? Math.min(100, Math.round((used / cap) * 100)) : 0;
          const near = pct >= 80;
          return (
            <div style={{ margin: '2px 0 12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, fontSize: 12, marginBottom: 6 }}>
                <span style={{ color: 'var(--text-tertiary)' }}>{t('usageLabel')}</span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{rupiah(used)} / {rupiah(cap)}</span>
              </div>
              <div style={{ height: 7, borderRadius: 7, background: 'var(--bg-secondary)', overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', borderRadius: 7, background: near ? '#ea580c' : TEAL, transition: 'width .3s ease' }} />
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 5 }}>{t('usageNote', { pct })}</div>
            </div>
          );
        })()}

        {!s.terminationPending && ['ACTIVE', 'SUSPENDED'].includes(s.status) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid var(--bg-secondary)', paddingTop: 10 }}>
            <CopyField label="IPv4" value={s.ip} />
            <CopyField label="IPv6" value={s.ipv6} />
            <CopyField label="User" value={s.accessUser || 'root'} />
            <CopyField label="Password" value={s.rootPassword} />
          </div>
        )}

        {!s.terminationPending && ['ACTIVE', 'SUSPENDED'].includes(s.status) && (
          <div style={{ borderTop: '1px solid var(--bg-secondary)', paddingTop: 10, marginTop: 10 }}>
            {open === 'power' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 7, padding: '10px 12px' }}>
                {powerConfirm ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ flex: 1, minWidth: 200, fontSize: 13, color: 'var(--text-secondary)' }}>
                      {t.rich('powerConfirmQ', { label: t(POWER_ACTIONS.find((a) => a.type === powerConfirm)?.labelKey || 'pwOn'), b: (c) => <strong>{c}</strong> })}
                    </span>
                    <button className="btn btn-sm" disabled={busy === s.id} onClick={() => doPower(s, powerConfirm)} style={{ background: TEAL, color: 'var(--text-inverse)', border: 'none' }}>{busy === s.id ? t('sending') : t('yesRun')}</button>
                    <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => setPowerConfirm(null)}>{tc('cancel')}</button>
                  </div>
                ) : (
                  <>
                    <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('powerActionsLabel')}</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      {POWER_ACTIONS.map((a) => (
                        <button key={a.type} disabled={busy === s.id} onClick={() => setPowerConfirm(a.type)}
                          style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', textAlign: 'left', background: 'var(--tw-slate-100)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '10px 13px', cursor: busy === s.id ? 'default' : 'pointer', opacity: busy === s.id ? 0.6 : 1 }}>
                          <Power size={15} color={TEAL} style={{ flexShrink: 0 }} />
                          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>{t(a.labelKey)}</span>
                          <span style={{ fontSize: 12, color: '#94a3b8', fontWeight: 400 }}>— {t(a.descKey)}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <div><button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={closePanel}>{t('close')}</button></div>
              </div>
            ) : open === 'resetpw' ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 7, padding: '10px 12px' }}>
                <span style={{ flex: 1, minWidth: 220, fontSize: 13, color: 'var(--text-secondary)' }}>{t('pwResetConfirm')}</span>
                <button className="btn btn-sm" disabled={busy === s.id} onClick={() => doResetPassword(s)} style={{ background: TEAL, color: 'var(--text-inverse)', border: 'none' }}>{busy === s.id ? t('sending') : t('yesRun')}</button>
                <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={closePanel}>{tc('cancel')}</button>
              </div>
            ) : open === 'reinstall' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 7, padding: '12px 14px' }}>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {t.rich('reinstallWarn', { b: (c) => <strong style={{ color: 'var(--tw-red-700)' }}>{c}</strong> })}
                </span>
                {images === null ? (
                  <span style={{ fontSize: 12, color: '#94a3b8' }}>{t('loadingOs')}</span>
                ) : (
                  <>
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: 5 }}>{t('osLabel')}</div>
                      <OsSelect
                        value={riOs}
                        onChange={setRiOs}
                        radius={7}
                        zIndex={1100}
                        ariaLabel={t('osLabel')}
                        options={(images.images || []).map((o) => ({ value: o.id, label: o.label, os: o.label, windows: /win/i.test(o.label || '') }))}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-sm" disabled={busy === s.id || !riOs} onClick={() => doReinstall(s)}
                        style={{ background: '#dc2626', color: 'var(--text-inverse)', border: 'none', opacity: !riOs ? 0.5 : 1 }}>
                        {busy === s.id ? t('starting') : t('reinstallNow')}
                      </button>
                      <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={closePanel}>{tc('cancel')}</button>
                    </div>
                  </>
                )}
              </div>
            ) : open === 'cancel' ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)', borderRadius: 7, padding: '10px 12px' }}>
                <span style={{ flex: 1, minWidth: 220, fontSize: 13, color: 'var(--tw-red-800)', lineHeight: 1.45 }}>
                  {t.rich('cancelConfirm', { b: (c) => <strong>{c}</strong> })}
                </span>
                <button className="btn btn-sm" disabled={busy === s.id} onClick={() => doCancel(s)} style={{ background: '#dc2626', color: 'var(--text-inverse)', border: 'none' }}>
                  {busy === s.id ? tc('processing') : t('yesCancelPerm')}
                </button>
                <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={closePanel}>{tc('cancel')}</button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {s.status === 'ACTIVE' && (
                  <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => { setPanel({ id: s.id, kind: 'power' }); setPowerConfirm(null); }}>
                    <Power size={14} /> Power
                  </button>
                )}
                {/* No reset for Windows: hcloud reset_password needs qemu-guest-agent,
                    which the dd'd Windows image lacks — it would store a password the
                    box never gets and lock the buyer out (backend refuses too). */}
                {s.status === 'ACTIVE' && s.osType !== 'windows' && (
                  <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => setPanel({ id: s.id, kind: 'resetpw' })}>
                    <KeyRound size={14} /> {t('resetPw')}
                  </button>
                )}
                {s.status === 'ACTIVE' && (
                  <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => openReinstall(s)}>
                    <RotateCcw size={14} /> {t('reinstall')}
                  </button>
                )}
                <button className="btn btn-sm" disabled={busy === s.id} onClick={() => setPanel({ id: s.id, kind: 'cancel' })}
                  style={{ background: 'transparent', color: 'var(--tw-red-600)', border: '1px solid var(--tw-red-200)' }}>
                  <Trash2 size={14} /> {t('cancelServer')}
                </button>
              </div>
            )}
          </div>
        )}

        {['ORDERING', 'PROVISIONING'].includes(s.status) && (
          <div style={{ fontSize: 13, color: '#0891b2', borderTop: '1px solid var(--bg-secondary)', paddingTop: 10 }}>{s.osType === 'windows' ? t('provisioningNoteWindows') : t('provisioningNote')}</div>
        )}
        {s.status === 'FAILED' && (
          <div style={{ borderTop: '1px solid var(--bg-secondary)', paddingTop: 10, fontSize: 12, color: isDryRun ? '#0891b2' : '#94a3b8' }}>
            {isDryRun ? t('dryRunMsg') : s.lastError}
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, gap: 12, flexWrap: 'wrap' }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
          <Cloud size={24} color={TEAL} /> {t('title')}
        </h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary btn-sm" onClick={doRefresh} disabled={refreshing}>
            <RefreshCw size={14} style={{ animation: refreshing ? 'spin 0.8s linear infinite' : 'none' }} /> {refreshing ? tc('loading') : tc('refresh')}
          </button>
          <Link href="/marketplace" className="btn btn-primary btn-sm">{t('rentServer')}</Link>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}><div className="spinner" /></div>
      ) : servers.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 50, color: 'var(--text-tertiary)', border: '1px dashed var(--border-color)', borderRadius: 12 }}>
          {t('noServers')} <Link href="/marketplace" style={{ color: TEAL }}>{t('rentNow')}</Link>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>{live.map(renderCard)}</div>
          {archived.length > 0 && (
            <div style={{ marginTop: 22 }}>
              <button onClick={() => setShowArchived((v) => !v)}
                style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', fontSize: 13, fontWeight: 600, padding: '4px 0' }}>
                {showArchived ? <ChevronDown size={15} /> : <ChevronRight size={15} />} {t('archivedToggle', { n: archived.length })}
              </button>
              {showArchived && <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 10, opacity: 0.85 }}>{archived.map(renderCard)}</div>}
            </div>
          )}
        </>
      )}
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
