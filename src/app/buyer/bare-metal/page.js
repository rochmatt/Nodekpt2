'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Server, Copy, Check, RefreshCw, Cpu, MemoryStick, HardDrive, Wallet, AlertTriangle, Power, Trash2, Plus, ChevronDown, ChevronRight, RotateCcw, Monitor, MonitorDown, Download, MousePointer2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import AskSeller from '../../components/AskSeller';
import OsSelect from '../../components/OsSelect';

const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n || 0));
const TEAL = '#0d9488';

const fmtSize = (bytes) => {
  const n = Number(bytes) || 0;
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} GB`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)} KB`;
  return `${n} B`;
};

// Absolute deadline, e.g. "17 Jun 2026, 20:30" / "17 Jun 2026, 20.30".
const fmtDateTime = (iso, locale) => iso
  ? new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
  : '';

// Relative countdown to a future ISO timestamp, e.g. "in 5h 12m" (t = buyerBareMetal).
const relativeTime = (iso, t) => {
  if (!iso) return '';
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return t('relOverdue');
  const mins = Math.floor(diff / 60_000);
  const h = Math.floor(mins / 60), m = mins % 60, d = Math.floor(h / 24);
  if (d >= 1) return t('relDays', { d, h: h % 24 });
  if (h >= 1) return t('relHours', { h, m });
  return t('relMins', { m });
};

const STATUS = {
  ORDERING: { labelKey: 'stOrdering', color: '#ca8a04' },
  PROVISIONING: { labelKey: 'stProvisioning', color: '#0891b2' },
  ACTIVE: { labelKey: 'stActive', color: '#16a34a' },
  SUSPENDED: { labelKey: 'stSuspended', color: '#ea580c' },
  CANCELLED: { labelKey: 'stCancelled', color: '#64748b' },
  FAILED: { labelKey: 'stFailed', color: 'var(--tw-red-600)' },
};

function CopyField({ label, value }) {
  const tc = useTranslations('common');
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
      <span style={{ color: 'var(--text-tertiary)', minWidth: 64 }}>{label}</span>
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

// Lightweight CSS-only 3D illustration for the "extend storage" tutorial: a
// tilted 3D disk slab whose C: partition (teal) grows to fill the striped
// "unallocated" space, on a loop. No dependency, no external asset (CSP-safe).
function StorageExtendVisual() {
  const t = useTranslations('buyerBareMetal');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, margin: '4px 0 16px' }}>
      <div style={{ perspective: 820 }}>
        <div className="dsx-disk">
          <div className="dsx-depth" />
          <div className="dsx-top">
            <div className="dsx-used" />
            <div className="dsx-free" />
            <div className="dsx-seam" />
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: '4px 14px', fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 11, height: 11, borderRadius: 3, background: '#0d9488' }} /> {t('legendUsed')}</span>
        <span style={{ color: '#94a3b8' }}>{t('legendExtend')}</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 11, height: 11, borderRadius: 3, background: 'repeating-linear-gradient(45deg,var(--border-color-hover),var(--border-color-hover) 3px,var(--bg-tertiary) 3px,var(--bg-tertiary) 6px)' }} /> {t('legendFree')}</span>
      </div>
      <style>{`
        .dsx-disk { position: relative; width: 300px; height: 54px; transform-style: preserve-3d;
          transform: rotateX(56deg) rotateZ(-7deg); animation: dsx-float 5s ease-in-out infinite; }
        .dsx-depth { position: absolute; inset: 0; border-radius: 9px; background: linear-gradient(#0b3a37,#062522);
          transform: translateZ(-18px); box-shadow: 0 30px 40px -16px rgba(13,148,136,0.55); }
        .dsx-top { position: absolute; inset: 0; border-radius: 9px; overflow: hidden; display: flex;
          border: 1px solid rgba(15,118,110,0.4); box-shadow: inset 0 2px 6px rgba(255,255,255,0.25); }
        .dsx-used { width: 46%; background: linear-gradient(90deg,#2dd4bf,#0d9488);
          box-shadow: inset -8px 0 14px -6px rgba(0,0,0,0.35); animation: dsx-grow 4.8s ease-in-out infinite; }
        .dsx-free { flex: 1; background: repeating-linear-gradient(45deg,#e2e8f0,#e2e8f0 8px,#f1f5f9 8px,#f1f5f9 16px); }
        :root[data-theme="dark"] .dsx-free { background: repeating-linear-gradient(45deg,#1e293b,#1e293b 8px,#2b3a52 8px,#2b3a52 16px); }
        .dsx-seam { position: absolute; top: 0; bottom: 0; left: 46%; width: 2px; background: rgba(255,255,255,0.55);
          animation: dsx-seam 4.8s ease-in-out infinite; }
        @keyframes dsx-grow { 0%,8% { width: 46%; } 55%,72% { width: 92%; } 100% { width: 46%; } }
        @keyframes dsx-seam { 0%,8% { left: 46%; } 55%,72% { left: 92%; } 100% { left: 46%; } }
        @keyframes dsx-float {
          0%,100% { transform: rotateX(56deg) rotateZ(-7deg) translateY(0); }
          50% { transform: rotateX(56deg) rotateZ(-7deg) translateY(-5px); }
        }
        @media (prefers-reduced-motion: reduce) {
          .dsx-disk { animation: none; }
          .dsx-used, .dsx-seam { animation: none; }
          .dsx-used { width: 78%; }
          .dsx-seam { left: 78%; }
        }
      `}</style>
    </div>
  );
}

// Disk Management step visual: shows the uploaded GIF (real screen recording)
// when present, else falls back to the CSS 3D illustration so the tutorial is
// never empty. Drop the GIF at frontend/public/docs/extend-disk.gif (served by
// nginx at /docs/extend-disk.gif) — no rebuild needed.
const EXTEND_GIF = '/docs/extend-disk.gif';
function DiskMgmtStep() {
  const t = useTranslations('buyerBareMetal');
  const [gifOk, setGifOk] = useState(true);
  if (!gifOk) return <DiskMgmtVisual />;
  return (
    <img src={EXTEND_GIF} alt={t('diskMgmtAlt')} onError={() => setGifOk(false)}
      style={{ display: 'block', width: '100%', maxWidth: 420, margin: '8px auto 14px', borderRadius: 10, border: '1px solid var(--border-color)', boxShadow: '0 8px 24px -12px rgba(15,23,42,0.25)' }} />
  );
}

// CSS-only 3D illustration of the Windows Disk Management step: a tilted
// context menu (as if you right-clicked C:) with "Extend Volume…" highlighted
// and a cursor tapping it. No dependency / external asset (CSP-safe).
function DiskMgmtVisual() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 14px' }}>
      <div style={{ perspective: 900 }}>
        <div className="dm3d-card">
          <div className="dm3d-bar">
            <div className="dm3d-used"><span>C:</span></div>
            <div className="dm3d-free" />
          </div>
          <div className="dm3d-menu">
            <div className="dm3d-item">Open</div>
            <div className="dm3d-item dm3d-hl">Extend Volume…</div>
            <div className="dm3d-item">Shrink Volume…</div>
            <div className="dm3d-item">Delete Volume…</div>
          </div>
          <div className="dm3d-cursor"><MousePointer2 size={18} fill="#fff" color="#0f172a" strokeWidth={1.5} /></div>
        </div>
      </div>
      <style>{`
        .dm3d-card { position: relative; width: 300px; transform-style: preserve-3d;
          transform: rotateY(-15deg) rotateX(9deg); animation: dm3d-float 5.5s ease-in-out infinite; }
        .dm3d-bar { display: flex; height: 26px; border: 1px solid var(--border-color-hover); border-bottom: none;
          border-radius: 7px 7px 0 0; overflow: hidden; }
        .dm3d-used { width: 40%; background: linear-gradient(90deg,#2dd4bf,#0d9488); display: flex;
          align-items: center; padding-left: 9px; color: #fff; font-size: 11px; font-weight: 800; }
        .dm3d-free { flex: 1; background: repeating-linear-gradient(45deg,#e2e8f0,#e2e8f0 7px,#f1f5f9 7px,#f1f5f9 14px); }
        :root[data-theme="dark"] .dm3d-free { background: repeating-linear-gradient(45deg,#1e293b,#1e293b 7px,#2b3a52 7px,#2b3a52 14px); }
        .dm3d-menu { background: var(--bg-card); border: 1px solid var(--border-color-hover); border-radius: 0 0 8px 8px; overflow: hidden;
          box-shadow: 0 26px 44px -18px rgba(15,23,42,0.45); }
        .dm3d-item { padding: 8px 14px; font-size: 12.5px; color: var(--tw-slate-700); border-bottom: 1px solid var(--tw-slate-100); text-align: left; }
        .dm3d-item:last-child { border-bottom: none; }
        .dm3d-hl { background: #0d9488; color: #fff; font-weight: 700; }
        .dm3d-cursor { position: absolute; right: 34px; top: 44px; transform: translateZ(30px);
          filter: drop-shadow(0 4px 6px rgba(15,23,42,0.3)); animation: dm3d-tap 2.6s ease-in-out infinite; }
        @keyframes dm3d-float {
          0%,100% { transform: rotateY(-15deg) rotateX(9deg) translateY(0); }
          50% { transform: rotateY(-15deg) rotateX(9deg) translateY(-5px); }
        }
        @keyframes dm3d-tap { 0%,60%,100% { transform: translateZ(30px) translate(0,0); } 72%,84% { transform: translateZ(30px) translate(-3px,-3px); } }
        @media (prefers-reduced-motion: reduce) { .dm3d-card, .dm3d-cursor { animation: none; } }
      `}</style>
    </div>
  );
}

export default function MyBareMetalPage() {
  const t = useTranslations('buyerBareMetal');
  const tc = useTranslations('common');
  const locale = useLocale();
  const { addToast } = useToast();
  const [servers, setServers] = useState([]);
  const [kimsufiServers, setKimsufiServers] = useState([]); // monthly (OVH) servers
  const [openInv, setOpenInv] = useState([]); // open UNPAID renewal invoices
  const openFor = (orderNum) => openInv.find((i) => i.orderNumber && orderNum && i.orderNumber === orderNum) || null;
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(null); // { id, action: 'cancel' } — cancel confirm
  const [busy, setBusy] = useState(null);        // server id mid-action
  const [kPending, setKPending] = useState(null); // kimsufi server id awaiting cancel confirm
  const [kBusy, setKBusy] = useState(null);       // kimsufi server id mid-action
  const [vultrServers, setVultrServers] = useState([]); // Vultr bare-metal (monthly)
  const [vBusy, setVBusy] = useState(null);       // vultr server id mid-action

  const [refreshing, setRefreshing] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  // Official (super-admin) store to chat with about a specific server — bare
  // metal has no per-seller store. Resolved once; reused for every card.
  const [supportSeller, setSupportSeller] = useState(null);
  // GPU driver installers the admin uploaded — shown on Windows server cards
  // (the Hetzner Windows image ships without the machine's GPU driver).
  const [gpuDrivers, setGpuDrivers] = useState([]);
  useEffect(() => { api.get('/api/drivers?category=gpu').then((d) => setGpuDrivers(d.drivers || [])).catch(() => {}); }, []);

  const load = useCallback(async () => {
    try {
      const [h, k, v] = await Promise.all([
        api.get('/api/metal/my-servers').catch(() => ({ servers: [] })),
        api.get('/api/kimsufi/my-servers').catch(() => ({ servers: [] })),
        api.get('/api/vultr/my-servers').catch(() => ({ servers: [] })),
      ]);
      setServers(h.servers || []);
      setKimsufiServers(k.servers || []);
      setVultrServers(v.servers || []);
      api.get('/api/buyer/renewal-invoices/open').then((d) => setOpenInv(d.invoices || [])).catch(() => {});
    } catch (e) { addToast(e.message || t('loadError'), 'error'); } finally { setLoading(false); }
  }, [addToast]);

  async function cancelKimsufi(s) {
    setKBusy(s.id);
    try {
      await api.post(`/api/kimsufi/my-servers/${s.id}/cancel`, { confirm: true });
      setKPending(null);
      await load();
    } catch (e) { addToast(e.message || t('loadError'), 'error'); } finally { setKBusy(null); }
  }

  async function openKimsufiIpmi(s) {
    setKBusy(s.id);
    try {
      const r = await api.post(`/api/kimsufi/my-servers/${s.id}/ipmi`, {});
      if (r?.url) window.open(r.url, '_blank', 'noopener'); else throw new Error(t('ipmiUrlEmpty'));
    } catch (e) { addToast(e.message || t('loadError'), 'error'); } finally { setKBusy(null); }
  }

  // Pay the next monthly cycle EARLY from the wallet (invoice-due Phase 2). Same
  // single-debit path the hourly renewer uses, so it never double-charges.
  async function renewKimsufi(s) {
    if (!confirm(t('renewNowConfirm'))) return;
    setKBusy(s.id);
    try {
      await api.post(`/api/buyer/reseller/kimsufi/${s.id}/renew-now`, {});
      addToast(t('renewNowSuccess'), 'success');
      await load();
    } catch (e) { addToast(e.message || t('renewNowFailed'), 'error'); } finally { setKBusy(null); }
  }

  // Reactivate a SUSPENDED server from the wallet (charge owed cycle + flip ACTIVE).
  async function reactivateKimsufi(s) {
    if (!confirm(t('reactivateConfirm', { amount: Number(s.monthlyPriceIdr || 0).toLocaleString('id-ID') }))) return;
    setKBusy(s.id);
    try {
      await api.post(`/api/buyer/reseller/kimsufi/${s.id}/reactivate`, {});
      addToast(t('reactivateSuccess'), 'success');
      await load();
    } catch (e) { addToast(e.message || t('reactivateFailed'), 'error'); } finally { setKBusy(null); }
  }

  const renderKimsufiCard = (s) => {
    const isDryRun = s.status === 'FAILED' && /dry-run/i.test(s.lastError || '');
    const st = isDryRun ? { labelKey: 'stDryRun', color: '#0891b2' } : (STATUS[s.status] || { labelKey: null, color: 'var(--text-muted-strong)' });
    const canCancel = ['ORDERING', 'PROVISIONING', 'ACTIVE', 'SUSPENDED'].includes(s.status);
    const renewDate = s.currentPeriodEnd ? new Date(s.currentPeriodEnd).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
    return (
      <div key={s.id} style={{ border: '1px solid var(--border-color)', borderRadius: 12, padding: 16, background: 'var(--bg-card)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 15 }}>{s.cpu || s.planCode}</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 3, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {s.ramGb ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><MemoryStick size={13} color={TEAL} />{s.ramGb} GB</span> : null}
              {s.disk ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><HardDrive size={13} color={TEAL} />{s.disk}</span> : null}
              {s.datacenter ? <span style={{ textTransform: 'uppercase' }}>{s.datacenter}</span> : null}
            </div>
          </div>
          {st.labelKey && (
            <span style={{ fontSize: 11.5, fontWeight: 700, color: st.color, background: `color-mix(in srgb, ${st.color} 8%, transparent)`, padding: '3px 10px', borderRadius: 999, whiteSpace: 'nowrap' }}>{t(st.labelKey)}</span>
          )}
        </div>

        <div style={{ marginTop: 10, display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, color: 'var(--text-primary)' }}>
            <Wallet size={14} color={TEAL} />{rupiah(s.monthlyPriceIdr)}<span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-tertiary)' }}>{t('perMonth')}</span>
          </span>
          {s.status === 'ACTIVE' && renewDate && <span style={{ fontSize: 12, color: '#94a3b8' }}>· {t('nextRenewal', { date: renewDate })}</span>}
          {s.status === 'ACTIVE' && (
            <button className="btn btn-sm" disabled={kBusy === s.id} onClick={() => renewKimsufi(s)}
              style={{ background: TEAL, border: `1px solid ${TEAL}`, color: 'var(--text-inverse)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <RefreshCw size={13} /> {kBusy === s.id ? '…' : t('renewNow')}
            </button>
          )}
          {s.status === 'SUSPENDED' && (
            <button className="btn btn-sm" disabled={kBusy === s.id} onClick={() => reactivateKimsufi(s)}
              style={{ background: TEAL, border: `1px solid ${TEAL}`, color: 'var(--text-inverse)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <RefreshCw size={13} /> {kBusy === s.id ? '…' : t('reactivate')}
            </button>
          )}
          {s.orderNumber && openFor(s.orderNumber) && <Link href="/buyer/invoices" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 700, color: 'var(--tw-amber-800)', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 999, padding: '3px 10px', textDecoration: 'none' }}>{tc('renewalDue')} · {rupiah(openFor(s.orderNumber).amount)} →</Link>}
          {s.orderNumber && <Link href={`/buyer/invoices/order/${s.orderNumber}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-primary)', textDecoration: 'none' }}>{tc('invoice')} →</Link>}
        </div>

        {['ACTIVE', 'SUSPENDED'].includes(s.status) && (s.ip || s.rootPassword) && (
          <div style={{ marginTop: 12, display: 'grid', gap: 7, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 10, padding: 12 }}>
            <CopyField label="IP" value={s.ip} />
            <CopyField label={s.accessUser || 'root'} value={s.rootPassword} />
          </div>
        )}

        {s.status === 'ACTIVE' && s.ip && (
          <div style={{ marginTop: 10 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-secondary btn-sm" disabled={kBusy === s.id} onClick={() => openKimsufiIpmi(s)}>
                <Monitor size={14} /> {kBusy === s.id ? t('ipmiOpening') : t('ipmiBtn')}
              </button>
              {/* Free Windows path: order stays Linux, buyer converts via the
                  existing public Winstaller (dd image). Only for Linux servers. */}
              {s.osType !== 'windows' && (
                <Link href={`/winstaller?host=${encodeURIComponent(s.ip)}`} className="btn btn-secondary btn-sm" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <MonitorDown size={14} /> {t('installWindows')}
                </Link>
              )}
            </div>
            {s.osType !== 'windows' && (
              <div style={{ marginTop: 7, fontSize: 11.5, color: 'var(--text-tertiary)', lineHeight: 1.5 }}>
                {t('installWindowsHint')}
              </div>
            )}
          </div>
        )}

        {isDryRun && (
          <div style={{ marginTop: 12, fontSize: 12.5, color: 'var(--tw-cyan-700)', background: 'var(--tint-cyan-bg)', border: '1px solid var(--tw-cyan-100)', borderRadius: 8, padding: '9px 12px' }}>
            {t('stDryRun')} — {s.lastError}
          </div>
        )}
        {s.status === 'FAILED' && !isDryRun && s.lastError && (
          <div style={{ marginTop: 12, fontSize: 12.5, color: 'var(--tw-red-700)', background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)', borderRadius: 8, padding: '9px 12px' }}>
            {s.lastError}
          </div>
        )}

        {canCancel && (
          <div style={{ marginTop: 12 }}>
            {kPending === s.id ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--tw-orange-50)', border: '1px solid var(--tw-orange-200)', borderRadius: 10, padding: 12 }}>
                <div style={{ fontSize: 12.5, color: 'var(--tw-orange-800)', display: 'flex', alignItems: 'flex-start', gap: 7 }}>
                  <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} /> {t('cancelConfirmMonthly')}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-sm" disabled={kBusy === s.id} onClick={() => setKPending(null)}
                    style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--tw-slate-600)' }}>{t('cancelKeep')}</button>
                  <button className="btn btn-sm" disabled={kBusy === s.id} onClick={() => cancelKimsufi(s)}
                    style={{ background: '#dc2626', border: 'none', color: 'var(--text-inverse)' }}>{kBusy === s.id ? '…' : t('cancelYes')}</button>
                </div>
              </div>
            ) : (
              <button className="btn btn-sm" disabled={kBusy === s.id} onClick={() => setKPending(s.id)}
                style={{ background: 'transparent', color: 'var(--tw-red-600)', border: '1px solid var(--tw-red-200)' }}>
                <Trash2 size={14} /> {t('cancelServer')}
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  // ── Vultr bare-metal (monthly reseller box) — power via /api/buyer/vultr, renew/
  //    reactivate via /api/buyer/reseller/vultr. No IPMI / post-hoc Winstaller: Vultr
  //    metal Windows is ordered as Windows directly.
  async function renewVultr(s) {
    if (!confirm(t('renewNowConfirm'))) return;
    setVBusy(s.id);
    try { await api.post(`/api/buyer/reseller/vultr/${s.id}/renew-now`, {}); addToast(t('renewNowSuccess'), 'success'); await load(); }
    catch (e) { addToast(e.message || t('renewNowFailed'), 'error'); } finally { setVBusy(null); }
  }
  async function reactivateVultr(s) {
    if (!confirm(t('reactivateConfirm', { amount: Number(s.monthlyPriceIdr || 0).toLocaleString('id-ID') }))) return;
    setVBusy(s.id);
    try { await api.post(`/api/buyer/reseller/vultr/${s.id}/reactivate`, {}); addToast(t('reactivateSuccess'), 'success'); await load(); }
    catch (e) { addToast(e.message || t('reactivateFailed'), 'error'); } finally { setVBusy(null); }
  }
  async function powerVultr(s, action) {
    setVBusy(s.id);
    try { await api.post(`/api/buyer/vultr/${s.id}/action`, { action }); addToast('Perintah power dikirim.', 'success'); setTimeout(load, 2500); }
    catch (e) { addToast(e.message || t('loadError'), 'error'); } finally { setVBusy(null); }
  }

  const renderVultrCard = (s) => {
    const st = STATUS[s.status] || { labelKey: null, color: 'var(--text-muted-strong)' };
    const renewDate = s.currentPeriodEnd ? new Date(s.currentPeriodEnd).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
    const isWin = s.osType === 'windows';
    return (
      <div key={s.id} style={{ border: '1px solid var(--border-color)', borderRadius: 12, padding: 16, background: 'var(--bg-card)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 15 }}>{s.cpu || s.planCode}</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 3, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {s.ramGb ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><MemoryStick size={13} color={TEAL} />{s.ramGb} GB</span> : null}
              {s.disk ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><HardDrive size={13} color={TEAL} />{s.disk}</span> : null}
              {s.datacenter ? <span style={{ textTransform: 'uppercase' }}>{s.datacenter}</span> : null}
              {isWin ? <span style={{ fontWeight: 700, color: 'var(--tw-blue-600)' }}>Windows</span> : null}
            </div>
          </div>
          {st.labelKey && (
            <span style={{ fontSize: 11.5, fontWeight: 700, color: st.color, background: `color-mix(in srgb, ${st.color} 8%, transparent)`, padding: '3px 10px', borderRadius: 999, whiteSpace: 'nowrap' }}>{t(st.labelKey)}</span>
          )}
        </div>

        <div style={{ marginTop: 10, display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, color: 'var(--text-primary)' }}>
            <Wallet size={14} color={TEAL} />{rupiah(s.monthlyPriceIdr)}<span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-tertiary)' }}>{t('perMonth')}</span>
          </span>
          {s.status === 'ACTIVE' && renewDate && (s.renewable === false
            ? <span style={{ fontSize: 12, color: 'var(--tw-amber-700)', fontWeight: 600 }}>· Berakhir {renewDate} (tidak dapat diperpanjang)</span>
            : <span style={{ fontSize: 12, color: '#94a3b8' }}>· {t('nextRenewal', { date: renewDate })}</span>
          )}
          {s.status === 'ACTIVE' && s.renewable !== false && (
            <button className="btn btn-sm" disabled={vBusy === s.id} onClick={() => renewVultr(s)}
              style={{ background: TEAL, border: `1px solid ${TEAL}`, color: 'var(--text-inverse)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <RefreshCw size={13} /> {vBusy === s.id ? '…' : t('renewNow')}
            </button>
          )}
          {s.status === 'SUSPENDED' && s.renewable !== false && (
            <button className="btn btn-sm" disabled={vBusy === s.id} onClick={() => reactivateVultr(s)}
              style={{ background: TEAL, border: `1px solid ${TEAL}`, color: 'var(--text-inverse)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <RefreshCw size={13} /> {vBusy === s.id ? '…' : t('reactivate')}
            </button>
          )}
          {s.orderNumber && <Link href={`/buyer/invoices/order/${s.orderNumber}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-primary)', textDecoration: 'none' }}>{tc('invoice')} →</Link>}
        </div>

        {s.processing && (
          <div style={{ marginTop: 12, fontSize: 12.5, color: 'var(--tw-cyan-700)', background: 'var(--tint-cyan-bg)', border: '1px solid var(--tw-cyan-100)', borderRadius: 8, padding: '9px 12px' }}>
            {isWin ? t('preparingWin') : t('preparing')}
          </div>
        )}

        {['ACTIVE', 'SUSPENDED'].includes(s.status) && (s.ip || s.rootPassword) && (
          <div style={{ marginTop: 12, display: 'grid', gap: 7, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 10, padding: 12 }}>
            <CopyField label="IP" value={s.ip} />
            <CopyField label={s.accessUser || 'root'} value={s.rootPassword} />
          </div>
        )}

        {s.status === 'ACTIVE' && s.canControl && (
          <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-secondary btn-sm" disabled={vBusy === s.id} onClick={() => powerVultr(s, 'reboot')}><RefreshCw size={14} /> Reboot</button>
            <button className="btn btn-secondary btn-sm" disabled={vBusy === s.id} onClick={() => powerVultr(s, 'shutdown')}>Matikan</button>
            <button className="btn btn-secondary btn-sm" disabled={vBusy === s.id} onClick={() => powerVultr(s, 'boot')}>Nyalakan</button>
          </div>
        )}

        {s.status === 'FAILED' && s.lastError && (
          <div style={{ marginTop: 12, fontSize: 12.5, color: 'var(--tw-red-700)', background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)', borderRadius: 8, padding: '9px 12px' }}>
            {s.lastError}
          </div>
        )}
      </div>
    );
  };

  useEffect(() => {
    api.get('/api/metal/support-seller')
      .then((d) => { if (d?.sellerId) setSupportSeller(d); })
      .catch(() => {});
  }, []);

  const doRefresh = useCallback(async () => { setRefreshing(true); try { await load(); } finally { setRefreshing(false); } }, [load]);

  const [powerFor, setPowerFor] = useState(null);   // server id whose power panel is open
  const [powerData, setPowerData] = useState(null); // { available, operatingStatus, actions }
  const [powerConfirm, setPowerConfirm] = useState(null); // action being confirmed

  const openPower = useCallback(async (id) => {
    setPowerFor(id); setPowerData(null); setPowerConfirm(null);
    try { setPowerData(await api.get(`/api/metal/my-servers/${id}/power-options`)); }
    catch { setPowerData({ available: false }); }
  }, []);
  const closePower = useCallback(() => { setPowerFor(null); setPowerData(null); setPowerConfirm(null); }, []);

  const doPower = useCallback(async (s, action) => {
    setBusy(s.id);
    try {
      await api.post(`/api/metal/my-servers/${s.id}/reset`, { type: action.type });
      addToast(t('powerSent', { action: action.label }), 'success');
      closePower();
    } catch (e) { addToast(e.message || t('powerError'), 'error'); }
    finally { setBusy(null); }
  }, [addToast, closePower]);

  const doCancel = useCallback(async (s) => {
    setPending(null); setBusy(s.id);
    try {
      const r = await api.post(`/api/metal/my-servers/${s.id}/cancel`, { confirm: true });
      const extra = r?.settled?.charged ? t('lastCharge', { amount: rupiah(r.settled.charged) }) : '';
      addToast(t('serverCancelled', { extra }), 'success');
      await load();
    } catch (e) { addToast(e.message || t('cancelError'), 'error'); await load(); }
    finally { setBusy(null); }
  }, [addToast, load]);

  const [ipForm, setIpForm] = useState(null); // server id whose add-IP form is open
  const [ipReason, setIpReason] = useState('');
  const [ipQuote, setIpQuote] = useState(null); // { available, options:[...], taxPercent }
  const [ipChoice, setIpChoice] = useState(null); // selected productId

  const [reinstallFor, setReinstallFor] = useState(null); // server id whose reinstall form is open
  const [osOptions, setOsOptions] = useState(null);       // { options:[...], defaultOs } (loaded once)
  const [riOs, setRiOs] = useState('');                   // chosen OS id
  const [riHost, setRiHost] = useState('');               // chosen hostname

  const openReinstall = useCallback(async (s) => {
    setReinstallFor(s.id); setRiHost(s.hostname || ''); setRiOs(s.os || '');
    if (!osOptions) {
      try {
        const d = await api.get('/api/metal/os-options');
        setOsOptions(d);
        if (!s.os) setRiOs(d.defaultOs || (d.options?.[0]?.id || ''));
      } catch { setOsOptions({ options: [], defaultOs: '' }); }
    } else if (!s.os) { setRiOs(osOptions.defaultOs || (osOptions.options?.[0]?.id || '')); }
  }, [osOptions]);

  const closeReinstall = useCallback(() => { setReinstallFor(null); }, []);

  const doReinstall = useCallback(async (s) => {
    if (!riOs) { addToast(t('pickOs'), 'error'); return; }
    setBusy(s.id);
    try {
      const r = await api.post(`/api/metal/my-servers/${s.id}/reinstall`, { os: riOs, hostname: riHost });
      addToast(t('reinstallStarted', { os: r.osLabel, fee: r.installFeeIdr ? t('reinstallFee', { amount: rupiah(r.installFeeIdr) }) : '' }), 'success');
      closeReinstall(); await load();
    } catch (e) { addToast(e.message || t('reinstallError'), 'error'); }
    finally { setBusy(null); }
  }, [riOs, riHost, addToast, load, closeReinstall]);

  // The reinstall form panel (OS picker + hostname). Inlined into both the ACTIVE
  // action chain and the FAILED-retry branch, so it's a helper to avoid dupes.
  const reinstallPanel = (s) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 7, padding: '12px 14px' }}>
      <span style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
        {t.rich('reinstallWarn', { b: (c) => <strong style={{ color: 'var(--tw-red-700)' }}>{c}</strong> })}
      </span>
      {osOptions === null ? (
        <span style={{ fontSize: 12, color: '#94a3b8' }}>{t('loadingOs')}</span>
      ) : (
        <>
          <div>
            <div id={`bm-os-label-${s.id}`} style={{ fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: 5 }}>{t('osLabel')}</div>
            <OsSelect
              value={riOs}
              onChange={setRiOs}
              options={(osOptions.options || []).map((o) => ({ value: o.id, label: o.label, os: o.label, windows: o.type === 'windows' }))}
              ariaLabelledBy={`bm-os-label-${s.id}`}
              radius={7}
            />
          </div>
          {(() => {
            const sel = (osOptions.options || []).find((o) => o.id === riOs);
            const fee = Number(osOptions.windowsInstallFeeIdr || 0);
            return sel?.type === 'windows' && fee > 0 ? (
              <div style={{ fontSize: 12, color: 'var(--tw-amber-800)', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 7, padding: '8px 10px' }}>
                {t.rich('winFeeNote', { fee: rupiah(fee), b: (c) => <strong>{c}</strong> })}
              </div>
            ) : null;
          })()}
          <label style={{ fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 600 }}>Hostname
            <input value={riHost} onChange={(e) => setRiHost(e.target.value)} placeholder={`nodekpt-bm-${s.ip || 'server'}`}
              style={{ display: 'block', width: '100%', marginTop: 5, fontSize: 14, padding: '9px 11px', border: '1px solid var(--border-color-hover)', borderRadius: 7, color: 'var(--text-primary)', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-sm" disabled={busy === s.id || !riOs} onClick={() => doReinstall(s)}
              style={{ background: '#dc2626', color: 'var(--text-inverse)', border: 'none', opacity: !riOs ? 0.5 : 1 }}>
              {busy === s.id ? t('starting') : t('reinstallNow')}
            </button>
            <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={closeReinstall}>{tc('cancel')}</button>
          </div>
        </>
      )}
    </div>
  );

  const openIpForm = useCallback(async (id) => {
    setIpForm(id); setIpReason(''); setIpQuote(null); setIpChoice(null);
    try {
      const q = await api.get(`/api/metal/my-servers/${id}/ip-quote`);
      setIpQuote(q);
      if (q.available && q.options?.length) setIpChoice(q.options[0].productId);
    } catch { setIpQuote({ available: false }); }
  }, []);

  const closeIpForm = useCallback(() => { setIpForm(null); setIpReason(''); setIpQuote(null); setIpChoice(null); }, []);

  const doAddIp = useCallback(async (s) => {
    if (!ipChoice) { addToast(t('pickIp'), 'error'); return; }
    if (ipReason.trim().length < 8) { addToast(t('ipReasonMin'), 'error'); return; }
    setBusy(s.id);
    try {
      await api.post(`/api/metal/my-servers/${s.id}/add-ip`, { productId: ipChoice, reason: ipReason.trim() });
      addToast(t('ipRequestSent'), 'success');
      closeIpForm(); await load();
    } catch (e) { addToast(e.message || t('addIpError'), 'error'); }
    finally { setBusy(null); }
  }, [ipChoice, ipReason, addToast, load, closeIpForm]);

  useEffect(() => {
    load();
    const t = setInterval(load, 15_000); // refresh while provisioning
    return () => clearInterval(t);
  }, [load]);

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, gap: 12, flexWrap: 'wrap' }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
          <Server size={24} color={TEAL} /> {t('title')}
        </h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary btn-sm" onClick={doRefresh} disabled={refreshing}>
            <RefreshCw size={14} style={{ animation: refreshing ? 'spin 0.8s linear infinite' : 'none' }} /> {refreshing ? tc('loading') : tc('refresh')}
          </button>
          <Link href="/marketplace/bare-metal" className="btn btn-primary btn-sm">{t('rentServer')}</Link>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}><div className="spinner" /></div>
      ) : (servers.length === 0 && kimsufiServers.length === 0 && vultrServers.length === 0) ? (
        <div style={{ textAlign: 'center', padding: 50, color: 'var(--text-tertiary)', border: '1px dashed var(--border-color)', borderRadius: 12 }}>
          {t('noServers')} <Link href="/marketplace/bare-metal" style={{ color: TEAL }}>{t('rentNow')}</Link>
        </div>
      ) : (
        <>
        {servers.length > 0 && (() => {
        const ACTIVE_STATES = ['ORDERING', 'PROVISIONING', 'ACTIVE', 'SUSPENDED'];
        const live = servers.filter((s) => ACTIVE_STATES.includes(s.status));
        const archived = servers.filter((s) => !ACTIVE_STATES.includes(s.status));
        const renderCard = (s) => {
            const isDryRun = s.status === 'FAILED' && /dry-run/i.test(s.lastError || '');
            const st = s.terminationPending ? { labelKey: 'stCancelling', color: '#b45309' } : isDryRun
              ? { labelKey: 'stDryRun', color: '#0891b2' }
              : (STATUS[s.status] || { labelKey: null, color: 'var(--text-muted-strong)' });
            return (
              <div key={s.id} style={{ border: '1px solid var(--border-color)', borderRadius: 12, padding: 16, background: 'var(--bg-card)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{s.cpu || 'Dedicated Server'}</div>
                    <div style={{ fontSize: 12, color: '#94a3b8' }}>{s.orderNumber} · {s.currency}</div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, marginLeft: 'auto' }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: st.color, background: `color-mix(in srgb, ${st.color} 8%, transparent)`, padding: '4px 10px', borderRadius: 999 }}>{st.labelKey ? t(st.labelKey) : s.status}</span>
                    {supportSeller?.sellerId && (
                      <AskSeller
                        sellerId={supportSeller.sellerId}
                        sellerName={supportSeller.sellerName || 'NodeKPT'}
                        packageName={`${s.cpu || 'Dedicated Server'} · ${s.orderNumber}`}
                        triggerLabel={t('chatAdmin')}
                        triggerStyle={{ width: 'auto', padding: '6px 12px', fontSize: 12.5, borderColor: '#0d9488', background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)' }}
                      />
                    )}
                  </div>
                </div>

                {s.terminationPending && <p role="status" style={{ color: '#b45309', fontSize: 13 }}>{t('cancellationPendingNote')}</p>}

                {!s.terminationPending && s.status === 'SUSPENDED' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', background: 'var(--tw-orange-50)', border: '1px solid var(--tw-orange-200)', borderRadius: 7, padding: '10px 12px', marginTop: 12 }}>
                    <AlertTriangle size={18} color="#ea580c" style={{ flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 220, fontSize: 13, color: 'var(--tw-orange-800)', lineHeight: 1.45 }}>
                      <strong style={{ color: 'var(--tw-orange-900)' }}>{t('susTitle')}</strong>{' '}
                      {s.graceUntil ? t.rich('susBefore', {
                        date: fmtDateTime(s.graceUntil, locale),
                        rel: relativeTime(s.graceUntil, t),
                        b: (c) => <strong style={{ color: 'var(--tw-orange-900)' }}>{c}</strong>,
                        r: (c) => <span style={{ color: 'var(--tw-orange-700)', fontWeight: 600 }}>{c}</span>,
                      }) : t('susNoDate')}
                    </div>
                    <Link href="/buyer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid #ea580c', color: 'var(--tw-orange-700)', background: 'transparent', borderRadius: 7, padding: '7px 14px', fontSize: 13, fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap', flexShrink: 0 }}>
                      <Wallet size={14} /> {t('susTopup')}
                    </Link>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--text-muted-strong)', margin: '10px 0' }}>
                  {s.cpu && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Cpu size={14} color={TEAL} />{s.cpu}</span>}
                  {s.ramGb && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><MemoryStick size={14} color={TEAL} />{s.ramGb} GB</span>}
                  {s.disk && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><HardDrive size={14} color={TEAL} />{s.disk}</span>}
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Wallet size={14} color={TEAL} />{rupiah(s.hourlyRateIdr)}{t('perHr')}</span>
                </div>

                {['ACTIVE', 'SUSPENDED'].includes(s.status) && Number(s.monthlyCapIdr) > 0 && (() => {
                  const used = Number(s.usedThisMonthIdr || 0);
                  const cap = Number(s.monthlyCapIdr || 0);
                  const pct = cap > 0 ? Math.min(100, Math.round((used / cap) * 100)) : 0;
                  const near = pct >= 80;
                  return (
                    <div style={{ margin: '2px 0 12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, fontSize: 12, marginBottom: 6 }}>
                        <span style={{ color: 'var(--text-tertiary)' }}>{t('usageMonth')}</span>
                        <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                          {rupiah(used)} / {rupiah(cap)}
                        </span>
                      </div>
                      <div style={{ height: 7, borderRadius: 7, background: 'var(--bg-secondary)', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', borderRadius: 7, background: near ? '#ea580c' : TEAL, transition: 'width .3s ease' }} />
                      </div>
                      <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 5 }}>
                        {t('capNote', { pct })}
                      </div>
                    </div>
                  );
                })()}

                {!s.terminationPending && ['ACTIVE', 'SUSPENDED'].includes(s.status) && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid var(--bg-secondary)', paddingTop: 10 }}>
                    <CopyField label="IP" value={s.ip} />
                    <CopyField label="User" value={s.accessUser || 'root'} />
                    <CopyField label="Password" value={s.rootPassword} />
                    {(s.addons || []).map((a) => {
                      const badge = a.status === 'ACTIVE' ? { labelKey: 'addonActive', c: '#16a34a' } : a.status === 'FAILED' ? { labelKey: 'addonFailed', c: 'var(--tw-red-600)' } : { labelKey: 'addonProcessing', c: '#ca8a04' };
                      return a.ip ? (
                        <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <CopyField label={t('extraIp')} value={a.ip} />
                          <span style={{ fontSize: 11, fontWeight: 700, color: badge.c, background: `color-mix(in srgb, ${badge.c} 8%, transparent)`, padding: '2px 8px', borderRadius: 999, whiteSpace: 'nowrap' }}>{t(badge.labelKey)}{a.status === 'ACTIVE' && a.configState === 'MANUAL' ? t('configManual') : ''}</span>
                        </div>
                      ) : (
                        <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                          <span style={{ color: 'var(--text-tertiary)', minWidth: 64 }}>{t('extraIp')}</span>
                          <span style={{ color: '#94a3b8', flex: 1 }}>{t('awaitingAssign')}</span>
                          <span style={{ fontSize: 11, fontWeight: 700, color: badge.c, background: `color-mix(in srgb, ${badge.c} 8%, transparent)`, padding: '2px 8px', borderRadius: 999 }}>{t(badge.labelKey)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* GPU driver downloads — Windows servers don't ship the GPU driver. */}
                {s.osType === 'windows' && ['ACTIVE', 'SUSPENDED'].includes(s.status) && gpuDrivers.length > 0 && (
                  <div style={{ borderTop: '1px solid var(--bg-secondary)', paddingTop: 10, marginTop: 10 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Cpu size={14} color={TEAL} /> {t('gpuDriverTitle')}
                    </div>
                    <p style={{ margin: '4px 0 8px', fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.5 }}>{t('gpuDriverNote')}</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {gpuDrivers.map((d) => (
                        <a key={d.id} href={d.downloadUrl}
                          {...(d.isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : { download: true })}
                          style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 11px', border: '1px solid var(--border-color)', borderRadius: 8, textDecoration: 'none', background: 'var(--bg-card)' }}>
                          <Download size={15} color={TEAL} style={{ flexShrink: 0 }} />
                          <span style={{ minWidth: 0, flex: 1 }}>
                            <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{d.label}</span>
                            {d.description && <span style={{ display: 'block', fontSize: 11.5, color: '#94a3b8', marginTop: 1 }}>{d.description}</span>}
                          </span>
                          {d.sizeBytes ? <span style={{ fontSize: 11.5, color: '#94a3b8', whiteSpace: 'nowrap', flexShrink: 0 }}>{fmtSize(d.sizeBytes)}</span> : null}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {!s.terminationPending && ['ACTIVE', 'SUSPENDED'].includes(s.status) && (
                  <div style={{ borderTop: '1px solid var(--bg-secondary)', paddingTop: 10, marginTop: 10 }}>
                    {reinstallFor === s.id ? reinstallPanel(s)
                    : ipForm === s.id ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 7, padding: '10px 12px' }}>
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{t('ipIntro')}</span>
                        {ipQuote === null ? (
                          <span style={{ fontSize: 12, color: '#94a3b8' }}>{t('loadingPrices')}</span>
                        ) : ipQuote.available ? (
                          <>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 230, overflowY: 'auto' }}>
                              {ipQuote.options.map((o) => {
                                const label = o.type === 'subnet_ipv4' ? t('subnetLabel', { prefix: o.prefix, n: o.ipCount }) : t('oneExtraIp');
                                const sel = ipChoice === o.productId;
                                return (
                                  <label key={o.productId} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 10px', border: `1px solid ${sel ? TEAL : 'var(--border-color)'}`, borderRadius: 7, cursor: 'pointer', background: sel ? 'var(--tint-accent-bg)' : 'var(--bg-card)' }}>
                                    <input type="radio" name={`ipopt-${s.id}`} checked={sel} onChange={() => setIpChoice(o.productId)} style={{ accentColor: TEAL }} />
                                    <span style={{ flex: 1, fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>{label}</span>
                                    <span style={{ fontSize: 12, color: 'var(--text-muted-strong)', textAlign: 'right' }}>
                                      setup <strong>{rupiah(o.setupIdr)}</strong><br />+ {rupiah(o.hourlyIdr)}/jam
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                            <span style={{ fontSize: 11, color: '#94a3b8' }}>{t('ipSetupNote')}</span>
                          </>
                        ) : (
                          <span style={{ fontSize: 12, color: 'var(--tw-red-600)' }}>{t('ipUnavailable')}</span>
                        )}
                        <textarea value={ipReason} onChange={(e) => setIpReason(e.target.value)} rows={2}
                          placeholder={t('ipReasonPlaceholder')}
                          style={{ width: '100%', fontSize: 13, padding: '8px 10px', border: '1px solid var(--border-color)', borderRadius: 7, resize: 'vertical', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button className="btn btn-sm" disabled={busy === s.id || !(ipQuote && ipQuote.available) || !ipChoice} onClick={() => doAddIp(s)} style={{ background: TEAL, color: 'var(--text-inverse)', border: 'none', opacity: (!(ipQuote && ipQuote.available) || !ipChoice) ? 0.5 : 1 }}>
                            {busy === s.id ? t('sending') : t('sendRequest')}
                          </button>
                          <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={closeIpForm}>{tc('cancel')}</button>
                        </div>
                      </div>
                    ) : powerFor === s.id ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 7, padding: '10px 12px' }}>
                        {powerData?.operatingStatus === 'running' && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#16a34a', fontWeight: 600 }}><span style={{ width: 8, height: 8, borderRadius: 999, background: '#16a34a' }} /> {t('serverOn')}</span>
                        )}
                        {powerData?.operatingStatus === 'shut off' && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#94a3b8', fontWeight: 600 }}><span style={{ width: 8, height: 8, borderRadius: 999, background: '#94a3b8' }} /> {t('serverOff')}</span>
                        )}
                        {powerData === null ? (
                          <span style={{ fontSize: 12, color: '#94a3b8' }}>{t('loadingPower')}</span>
                        ) : powerConfirm ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <span style={{ flex: 1, minWidth: 200, fontSize: 13, color: 'var(--text-secondary)' }}>{t.rich('powerConfirmQ', { label: powerConfirm.label, b: (c) => <strong>{c}</strong> })}</span>
                            <button className="btn btn-sm" disabled={busy === s.id} onClick={() => doPower(s, powerConfirm)} style={{ background: TEAL, color: 'var(--text-inverse)', border: 'none' }}>{busy === s.id ? t('sending') : t('yesRun')}</button>
                            <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => setPowerConfirm(null)}>{tc('cancel')}</button>
                          </div>
                        ) : powerData.available ? (
                          <>
                            <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('powerActionsLabel')}</span>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                              {powerData.actions.map((a) => (
                                <button key={a.type} disabled={busy === s.id} onClick={() => setPowerConfirm(a)}
                                  style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', textAlign: 'left', background: '#eef2f7', border: '1px solid var(--border-color)', borderRadius: 8, padding: '10px 13px', cursor: busy === s.id ? 'default' : 'pointer', opacity: busy === s.id ? 0.6 : 1 }}>
                                  <Power size={15} color={TEAL} style={{ flexShrink: 0 }} />
                                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>{a.label}</span>
                                  <span style={{ fontSize: 12, color: '#94a3b8', fontWeight: 400 }}>— {a.desc}</span>
                                </button>
                              ))}
                            </div>
                          </>
                        ) : (
                          <span style={{ fontSize: 12, color: 'var(--tw-red-600)' }}>{t('noPowerActions')}</span>
                        )}
                        <div><button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={closePower}>{t('close')}</button></div>
                      </div>
                    ) : pending && pending.id === s.id ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)', borderRadius: 7, padding: '10px 12px' }}>
                        <span style={{ flex: 1, minWidth: 220, fontSize: 13, color: 'var(--tw-red-800)', lineHeight: 1.45 }}>
                          {t.rich('cancelConfirm', { b: (c) => <strong>{c}</strong> })}
                        </span>
                        <button className="btn btn-sm" disabled={busy === s.id} onClick={() => doCancel(s)} style={{ background: '#dc2626', color: 'var(--text-inverse)', border: 'none' }}>
                          {busy === s.id ? tc('processing') : t('yesCancelPerm')}
                        </button>
                        <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => setPending(null)}>{tc('cancel')}</button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {s.status === 'ACTIVE' && (
                          <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => openPower(s.id)}>
                            <Power size={14} /> Power
                          </button>
                        )}
                        {s.status === 'ACTIVE' && (
                          <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => openIpForm(s.id)}>
                            <Plus size={14} /> {t('addIp')}
                          </button>
                        )}
                        {s.status === 'ACTIVE' && (
                          <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => openReinstall(s)}>
                            <RotateCcw size={14} /> Reinstall OS
                          </button>
                        )}
                        <button className="btn btn-sm" disabled={busy === s.id} onClick={() => setPending({ id: s.id, action: 'cancel' })}
                          style={{ background: 'transparent', color: 'var(--tw-red-600)', border: '1px solid var(--tw-red-200)' }}>
                          <Trash2 size={14} /> {t('cancelServer')}
                        </button>
                      </div>
                    )}
                  </div>
                )}
                {['ORDERING', 'PROVISIONING'].includes(s.status) && (
                  <div style={{ fontSize: 13, color: '#0891b2', borderTop: '1px solid var(--bg-secondary)', paddingTop: 10 }}>{t('provisioningNote')}</div>
                )}
                {s.status === 'FAILED' && (
                  <div style={{ borderTop: '1px solid var(--bg-secondary)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ fontSize: 12, color: isDryRun ? '#0891b2' : '#94a3b8' }}>
                      {isDryRun ? t('dryRunMsg') : s.lastError}
                    </div>
                    {/* A FAILED server that still has a real Hetzner box (e.g. a reinstall
                        that failed) can be retried or terminated. Dry-run/refunded
                        failures (no box) just show the message above. */}
                    {!s.terminationPending && !isDryRun && s.ip && (
                      reinstallFor === s.id ? reinstallPanel(s)
                      : pending && pending.id === s.id ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', background: 'var(--tw-red-50)', border: '1px solid var(--tw-red-200)', borderRadius: 7, padding: '10px 12px' }}>
                          <span style={{ flex: 1, minWidth: 220, fontSize: 13, color: 'var(--tw-red-800)', lineHeight: 1.45 }}>
                            {t.rich('cancelConfirmFailed', { b: (c) => <strong>{c}</strong> })}
                          </span>
                          <button className="btn btn-sm" disabled={busy === s.id} onClick={() => doCancel(s)} style={{ background: '#dc2626', color: 'var(--text-inverse)', border: 'none' }}>
                            {busy === s.id ? tc('processing') : t('yesCancelPerm')}
                          </button>
                          <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => setPending(null)}>{tc('cancel')}</button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => openReinstall(s)}>
                            <RotateCcw size={14} /> Reinstall OS
                          </button>
                          <button className="btn btn-sm" disabled={busy === s.id} onClick={() => setPending({ id: s.id, action: 'cancel' })}
                            style={{ background: 'transparent', color: 'var(--tw-red-600)', border: '1px solid var(--tw-red-200)' }}>
                            <Trash2 size={14} /> {t('cancelServer')}
                          </button>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            );
        };
        return (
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
        );
      })()}
        {kimsufiServers.length > 0 && (
          <div style={{ marginTop: servers.length > 0 ? 26 : 0 }}>
            <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-muted-strong)', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Server size={16} color={TEAL} /> {t('kimsufiSection')}
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>{kimsufiServers.map(renderKimsufiCard)}</div>
          </div>
        )}
        {vultrServers.length > 0 && (
          <div style={{ marginTop: (servers.length > 0 || kimsufiServers.length > 0) ? 26 : 0 }}>
            <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-muted-strong)', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Server size={16} color={TEAL} /> Vultr Bare Metal
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>{vultrServers.map(renderVultrCard)}</div>
          </div>
        )}
        </>
      )}

      {/* Short tutorial: extend the disk/partition after install (C: often
          doesn't use the whole disk on a freshly-imaged Windows server). */}
      {(servers.length > 0 || kimsufiServers.length > 0) && (
        <details style={{ marginTop: 26, background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, padding: '4px 2px' }}>
          <summary style={{ cursor: 'pointer', listStyle: 'none', padding: '12px 16px', fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <HardDrive size={16} color={TEAL} /> {t('storageTutTitle')}
          </summary>
          <div style={{ padding: '0 16px 16px', fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            <p style={{ marginTop: 0, color: 'var(--text-tertiary)' }}>{t('storageTutIntro')}</p>

            <StorageExtendVisual />

            <div style={{ fontWeight: 700, color: 'var(--text-primary)', margin: '12px 0 4px' }}>🪟 {t('storageTutWinTitle')}</div>
            <DiskMgmtStep />
            <ol style={{ margin: 0, paddingLeft: 18 }}>
              <li>{t('storageTutWin1')}</li>
              <li>{t('storageTutWin2')}</li>
              <li>{t('storageTutWin3')}</li>
            </ol>
            <p style={{ margin: '8px 0 4px', fontSize: 12.5, color: 'var(--text-tertiary)' }}>{t('storageTutDiskpart')}</p>
            <pre style={{ background: '#0f172a', color: '#e2e8f0', padding: 12, borderRadius: 8, overflowX: 'auto', fontSize: 12, margin: 0 }}>{`diskpart
list disk
select disk 0
list partition
select partition 2   ${t('storageTutPartHint')}
extend`}</pre>

            <div style={{ fontWeight: 700, color: 'var(--text-primary)', margin: '14px 0 4px' }}>🐧 {t('storageTutLinuxTitle')}</div>
            <p style={{ margin: '0 0 4px', fontSize: 12.5, color: 'var(--text-tertiary)' }}>{t('storageTutLinuxNote')}</p>
            <pre style={{ background: '#0f172a', color: '#e2e8f0', padding: 12, borderRadius: 8, overflowX: 'auto', fontSize: 12, margin: 0 }}>{`# ext4
growpart /dev/sda 1 && resize2fs /dev/sda1
# xfs
growpart /dev/sda 1 && xfs_growfs /`}</pre>
          </div>
        </details>
      )}
    </div>
  );
}
