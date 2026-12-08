'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Cpu, Database, HardDrive, MapPin, Globe, User, Search, Clock, Loader2, Play, Power, RotateCcw, RefreshCw, Eye, Terminal, Wallet, Recycle, CalendarClock } from 'lucide-react';
import { api } from '../../lib/api';
import useStatusLabel from '../../lib/useStatusLabel';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import EscapeToClose from '../../components/EscapeToClose';
import ServerDetailsModal from '../customer-vps/ServerDetailsModal';

const fmtIdr = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
const HOURS_PER_MONTH = 624;

export default function SellerCustomerBaremetalPage() {
  const t = useTranslations('sellerCustomerVps');
  const tp = useTranslations('sellerCustomerBaremetal');
  const sl = useStatusLabel();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const [acting, setActing] = useState(null);
  const [bmServers, setBmServers] = useState([]);
  const [loadedAt, setLoadedAt] = useState(0);
  const [bmDetailsOrderId, setBmDetailsOrderId] = useState(null);
  const [bmPower, setBmPower] = useState({}); // orderId → 'on' | 'off' | null (live BMC state)
  const loadBm = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const d = await api.get('/api/seller/baremetal/customer-servers');
      setBmServers(d.servers || []);
      setLoadedAt(Date.now());
    } catch (e) { setError(e.message || tp('loadFailed')); }
    finally { setLoading(false); }
  }, [tp]);

  // Add-IPv4 modal: seller records an extra IPv4 on a customer's bare-metal rental. The API folds the
  // recurring price into the subscription and issues a prorated invoice the buyer pays.
  const [ipv4For, setIpv4For] = useState(null); // the bare-metal customer server (sv) or null
  const [ipv4Ip, setIpv4Ip] = useState('');
  const [ipv4Prefix, setIpv4Prefix] = useState(32); // 32 = single IP; 24..31 = subnet block
  const [ipv4Busy, setIpv4Busy] = useState(false);
  const openIpv4 = (sv) => { setIpv4For(sv); setIpv4Ip(''); setIpv4Prefix(sv.ipv4Options?.[0]?.prefix || 32); };
  async function submitIpv4() {
    if (!ipv4For) return;
    // Accept a pasted CIDR ("178.83.163.40/29") — the block size comes from the dropdown, so drop
    // any trailing /NN and keep just the network address.
    const ip = ipv4Ip.trim().split('/')[0].trim();
    if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip) || ip.split('.').some((o) => Number(o) > 255)) { addToast(t('bmIpv4Invalid'), 'error'); return; }
    setIpv4Busy(true);
    try {
      const r = await api.post(`/api/seller/baremetal/customer-servers/${ipv4For.orderId}/ipv4`, { ip, prefix: ipv4Prefix });
      addToast(t('bmIpv4Added', { ip: r.ip, amount: fmtIdr(r.monthlyDelta) }), 'success');
      setIpv4For(null); setIpv4Ip('');
      loadBm();
    } catch (e) { addToast(e.message || t('bmIpv4Failed'), 'error'); }
    finally { setIpv4Busy(false); }
  }


  useEffect(() => {
    const timer = setTimeout(loadBm, 0);
    return () => clearTimeout(timer);
  }, [loadBm]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return bmServers.filter((sv) => !query || [sv.server?.label, sv.server?.productId, sv.server?.ip, sv.orderNumber, sv.buyer?.name, sv.buyer?.email].some((value) => String(value || '').toLowerCase().includes(query)));
  }, [bmServers, q]);
  // ---- bare-metal operator power (seller drives a customer's RENTED dedicated box) ----
  async function doBmPower(sv, action) {
    const name = sv.server.label || 'server';
    const isNk = sv.powerModel === 'BUTTON' || sv.server.bmcProtocol === 'NANOKVM';
    if (action === 'STOP' && !window.confirm(t(isNk ? 'bmNkConfirmForceOff' : 'confirmStop', { name }))) return;
    if (action === 'RESTART' && !window.confirm(t('confirmRestart', { name }))) return;
    if (action === 'POWER_CYCLE' && !window.confirm(t('bmConfirmPowerCycle', { name }))) return;
    setActing(`bm:${sv.orderId}:${action}`);
    try {
      const r = await api.post(`/api/seller/baremetal/customer-servers/${sv.orderId}/action`, { action });
      if (r.powerState) setBmPower((p) => ({ ...p, [sv.orderId]: r.powerState }));
      addToast(t('actionOk'), 'success');
    } catch (e) { addToast(e.message || t('actionFailed'), 'error'); }
    finally { setActing(null); }
  }
  async function refreshBmPower(sv) {
    setActing(`bmread:${sv.orderId}`);
    try {
      const r = await api.get(`/api/seller/baremetal/customer-servers/${sv.orderId}/power`);
      setBmPower((p) => ({ ...p, [sv.orderId]: r.powerState || null }));
    } catch (e) { addToast(e.message || t('actionFailed'), 'error'); }
    finally { setActing(null); }
  }
  // Seller reclaims a SUSPENDED box now (skip the grace window) → back to the pool.
  async function doBmRelease(sv) {
    const name = sv.server.label || 'server';
    if (!window.confirm(t('bmConfirmRelease', { name }))) return;
    setActing(`bmrelease:${sv.orderId}`);
    try {
      await api.post(`/api/seller/baremetal/customer-servers/${sv.orderId}/release`, {});
      addToast(t('bmReleaseOk'), 'success');
      loadBm();
    } catch (e) { addToast(e.message || t('bmReleaseFailed'), 'error'); }
    finally { setActing(null); }
  }
  function bmConsoleUrl(sv) {
    const s = sv.server;
    if (!s.bmcHost) return null;
    if (s.bmcProtocol === 'VPRO_AMT') return `http://${s.bmcHost}:${s.bmcPort || 16992}`;
    return `https://${s.bmcHost}${s.bmcPort ? `:${s.bmcPort}` : ''}`;
  }
  function openBmConsole(sv) {
    const url = bmConsoleUrl(sv);
    if (!url) { addToast(t('bmConsoleNoHost'), 'error'); return; }
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  // Bare-metal customer server card — operator power (Boot/Restart/Shutdown/Power
  // cycle) + Console (opens the device's own web UI). Only full-auto-eligible boxes
  // get power buttons; others show a note pointing to the Bare Metal request inbox.
  function renderBmCard(sv) {
    const s = sv.server;
    const st = bmPower[sv.orderId];
    const busy = typeof acting === 'string' && (acting.startsWith(`bm:${sv.orderId}:`) || acting === `bmread:${sv.orderId}`);
    const spin = (a) => acting === `bm:${sv.orderId}:${a}`;
    const base = { display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: busy ? 'default' : 'pointer', border: '1px solid', opacity: busy ? 0.65 : 1 };
    const stColor = { AVAILABLE: '#15803d', ASSIGNED: '#1d4ed8', PROVISIONING: '#a16207', ACTIVE: '#047857', SUSPENDED: '#c2410c' }[s.status] || '#475569';
    const url = bmConsoleUrl(sv);
    // NanoKVM = button-presser, no reliable power-state → hide the live pill and use
    // honest press labels (tap / force-off / reset). Redfish/AMT keep the state pill.
    const isNk = sv.powerModel === 'BUTTON' || s.bmcProtocol === 'NANOKVM';
    const lbl = (a) => (isNk
      ? { START: t('bmNkPowerTap'), STOP: t('bmNkForceOff'), RESTART: t('bmNkReset'), POWER_CYCLE: t('bmActionPowerCycle') }[a]
      : { START: t('bmActionBoot'), STOP: t('actionStop'), RESTART: t('actionRestart'), POWER_CYCLE: t('bmActionPowerCycle') }[a]);
    // Active period: monthly → expiry date; hourly → rented hours, rolled into
    // months at 624 h = 1 month.
    let activeText;
    // Monthly rentals whose paid period has passed: flag them overdue on the card
    // (the box itself may still be ACTIVE, but the rental lapsed — the seller needs
    // to see it to renew/reclaim). Hourly boxes never "expire" this way.
    const bmOverdue = sv.billingMode !== 'HOURLY' && ((sv.expiresAt && new Date(sv.expiresAt).getTime() < loadedAt) || !!sv.releaseAt);
    if (sv.billingMode === 'HOURLY') {
      const h = sv.rentedHours || 0;
      if (h < HOURS_PER_MONTH) activeText = t('bmRentedHours', { hours: h });
      else {
        const months = Math.floor(h / HOURS_PER_MONTH); const remH = h % HOURS_PER_MONTH;
        activeText = remH ? t('bmRentedMonthsHours', { months, hours: remH }) : t('bmRentedMonths', { months });
      }
    } else if (sv.releaseAt) {
      // Unpaid at the due date → suspended; the rental ends (box comes back) on releaseAt.
      activeText = t('bmDueReleaseOn', {
        due: sv.expiresAt ? new Date(sv.expiresAt).toLocaleDateString('id-ID') : '-',
        date: new Date(sv.releaseAt).toLocaleString('id-ID', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      });
    } else {
      activeText = sv.expiresAt
        ? t(bmOverdue ? 'bmExpiredOn' : 'bmActiveUntil', { date: new Date(sv.expiresAt).toLocaleDateString('id-ID') })
        : t('bmActiveOngoing');
    }
    return (
      <div key={sv.orderId} className={styles.vpsCard}>
        <div className={styles.vpsHeader}>
          <div style={{ minWidth: 0 }}>
            <span className={styles.vpsName}>{s.label}</span>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 1 }}>
              {s.productId && <><span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0d9488', letterSpacing: 0.2 }}>{s.productId}</span> · </>}
              {sv.orderNumber} · {sv.buyer.name || sv.buyer.email || '-'}
            </div>
          </div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 9px', borderRadius: 20, fontSize: 11.5, fontWeight: 700, color: stColor, background: '#f8fafc', border: '1px solid #e2e8f0' }}>{sl(s.status)}</span>
        </div>
        <div className={styles.vpsSpecs}>
          <div className={styles.vpsSpec}><Cpu size={12} color="#9ca3af" />{s.cpu || '-'}</div>
          <div className={styles.vpsSpec}><Database size={12} color="#9ca3af" />{s.ramGb ? `${s.ramGb} GB` : '-'}</div>
          <div className={styles.vpsSpec}><HardDrive size={12} color="#9ca3af" />{s.disks || '-'}</div>
          <div className={styles.vpsSpec}><MapPin size={12} color="#9ca3af" />{s.location || '-'}</div>
          <div className={styles.vpsSpec}><Globe size={12} color="#9ca3af" />{s.ip || t('ipPending')}</div>
          <div className={styles.vpsSpec}><User size={12} color="#9ca3af" />{sv.buyer.email || '-'}</div>
        </div>
        {/* Earnings (net, per box) + active period (monthly expiry / hourly rented, 624 h = 1 mo). */}
        <div style={{ marginTop: 10, padding: '8px 11px', borderRadius: 8, background: '#f8fafc', border: '1px solid #eef2f6', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
            <Wallet size={14} color="#0d9488" />
            <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15, minWidth: 0 }}>
              <span style={{ fontSize: 13.5, fontWeight: 800, color: '#0f766e' }}>{fmtIdr(sv.earningsIdr)}</span>
              {(sv.earningsMonthIdr || 0) > 0 && (
                <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600 }}>{t('earningsThisMonth', { amount: fmtIdr(sv.earningsMonthIdr) })}</span>
              )}
            </span>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, color: bmOverdue ? '#dc2626' : '#475569' }}>
            <Clock size={12} color={bmOverdue ? '#dc2626' : '#94a3b8'} /> {activeText}
          </span>
        </div>
        {/* Hourly rental the buyer asked to stop when its paid time runs out: when the box comes back. */}
        {sv.rentalEndsAt && (
          <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 8, background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: 11.5, fontWeight: 700 }}>
            <CalendarClock size={13} /> {t('bmRentalEndsAt', { date: `${new Date(sv.rentalEndsAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })} WIB` })}
          </div>
        )}

        {sv.canPower ? (
          <>
            {!isNk && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12, marginBottom: 8 }}>
                <button type="button" disabled={acting === `bmread:${sv.orderId}`} onClick={() => refreshBmPower(sv)} title={t('bmPwrCheck')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 9px', borderRadius: 20, fontSize: 11, fontWeight: 700, cursor: 'pointer',
                    background: st === 'on' ? '#ecfdf5' : '#fff', border: `1px solid ${st === 'on' ? '#a7f3d0' : '#e2e8f0'}`,
                    color: st === 'on' ? '#047857' : st === 'off' ? '#64748b' : '#94a3b8' }}>
                  {acting === `bmread:${sv.orderId}` ? <Loader2 size={11} className="spin" /> : <span style={{ width: 7, height: 7, borderRadius: '50%', background: st === 'on' ? '#10b981' : st === 'off' ? '#94a3b8' : '#cbd5e1' }} />}
                  {st === 'on' ? t('bmPwrOn') : st === 'off' ? t('bmPwrOff') : t('bmPwrUnknown')}
                </button>
              </div>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: isNk ? 12 : 0 }}>
              {sv.actions.includes('START') && (
                <button type="button" disabled={busy} onClick={() => doBmPower(sv, 'START')} style={{ ...base, borderColor: '#bbf7d0', background: '#f0fdf4', color: '#15803d' }}>
                  {spin('START') ? <Loader2 size={13} className="spin" /> : <Play size={13} />} {lbl('START')}
                </button>
              )}
              {sv.actions.includes('RESTART') && (
                <button type="button" disabled={busy} onClick={() => doBmPower(sv, 'RESTART')} style={{ ...base, borderColor: '#e2e8f0', background: '#fff', color: '#475569' }}>
                  {spin('RESTART') ? <Loader2 size={13} className="spin" /> : <RotateCcw size={13} />} {lbl('RESTART')}
                </button>
              )}
              {sv.actions.includes('STOP') && (
                <button type="button" disabled={busy} onClick={() => doBmPower(sv, 'STOP')} style={{ ...base, borderColor: '#fed7aa', background: '#fff7ed', color: '#c2410c' }}>
                  {spin('STOP') ? <Loader2 size={13} className="spin" /> : <Power size={13} />} {lbl('STOP')}
                </button>
              )}
              {sv.actions.includes('POWER_CYCLE') && (
                <button type="button" disabled={busy} onClick={() => doBmPower(sv, 'POWER_CYCLE')} style={{ ...base, borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626' }}>
                  {spin('POWER_CYCLE') ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />} {lbl('POWER_CYCLE')}
                </button>
              )}
              <button type="button" onClick={() => openBmConsole(sv)} style={{ ...base, borderColor: '#e2e8f0', background: '#fff', color: '#475569', opacity: 1, cursor: 'pointer' }}>
                <Terminal size={13} /> {t('actionConsole')}
              </button>
              {/* Reinstall lives on the Bare Metal page, not here: it erases the buyer's disk and
                  carries a warning + explicit acknowledgement that must exist in exactly ONE place.
                  Deep-link straight to this box's dialog rather than keeping a second copy. */}
              {isNk && (
                <Link href={`/seller/baremetal?reinstall=${sv.server.id}`} style={{ ...base, borderColor: '#fed7aa', background: '#fff7ed', color: '#c2410c', opacity: 1, cursor: 'pointer', textDecoration: 'none' }}>
                  <HardDrive size={13} /> {t('bmActionReinstall')}
                </Link>
              )}
            </div>
            {isNk && <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8', lineHeight: 1.45 }}>{t('bmNkNote')}</div>}
          </>
        ) : (
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
            <div style={{ fontSize: 11.5, color: '#94a3b8', background: '#f8fafc', border: '1px solid #eef2f6', borderRadius: 8, padding: '7px 10px' }}>{t('bmSemiNote')}</div>
            {url && (
              <button type="button" onClick={() => openBmConsole(sv)} style={{ ...base, borderColor: '#e2e8f0', background: '#fff', color: '#475569', opacity: 1, cursor: 'pointer' }}>
                <Terminal size={13} /> {t('actionConsole')}
              </button>
            )}
          </div>
        )}
        {/* Seller: add an extra IPv4 (recurring price folds into the subscription; buyer gets a prorated invoice).
            Release now (SUSPENDED only): reclaim a payment-lapsed box back to the pool without waiting out grace. */}
        <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 7, justifyContent: 'flex-start' }}>
          <button type="button" data-server-details={sv.orderId} onClick={() => setBmDetailsOrderId(sv.orderId)}
            style={{ ...base, borderColor: '#99f6e4', background: '#f0fdfa', color: '#0f766e', opacity: 1, cursor: 'pointer' }}>
            <Eye size={13} /> {t('bmViewDetails')}
          </button>
          <button type="button" onClick={() => openIpv4(sv)}
            style={{ ...base, borderColor: '#c7d2fe', background: '#eef2ff', color: '#4338ca', opacity: 1, cursor: 'pointer' }}>
            <Globe size={13} /> {t('bmAddIpv4')}
          </button>
          {s.status === 'SUSPENDED' && (
            <button type="button" disabled={busy} onClick={() => doBmRelease(sv)} title={t('bmReleaseHint')}
              style={{ ...base, borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626' }}>
              {acting === `bmrelease:${sv.orderId}` ? <Loader2 size={13} className="spin" /> : <Recycle size={13} />} {t('bmReleaseNow')}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, fontWeight: 800, margin: 0 }}><HardDrive size={24} color="#0d9488" /> {tp('title')}</h1>
          <p style={{ color: 'var(--text-muted, #64748b)', fontSize: 14, margin: '6px 0 0' }}>{tp('subtitle')}</p>
        </div>
        <Link href="/seller/baremetal" className="btn btn-secondary btn-sm">{tp('inventory')}</Link>
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 18 }}>
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 420 }}>
          <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tp('search')} aria-label={tp('search')}
            style={{ width: '100%', padding: '10px 12px 10px 36px', borderRadius: 9, border: '1px solid #e2e8f0', fontSize: 14, boxSizing: 'border-box' }} />
        </div>
        <button type="button" onClick={loadBm} disabled={loading} className="btn btn-secondary btn-sm"><RefreshCw size={14} /> {tp('refresh')}</button>
      </div>
      {loading ? <div className={styles.card} role="status">{tp('loading')}</div>
        : error ? <div className={styles.card} role="alert"><p>{error}</p><button type="button" onClick={loadBm} className="btn btn-secondary btn-sm">{tp('retry')}</button></div>
        : filtered.length === 0 ? <div className={styles.card}><div className={styles.emptyState}>
          <HardDrive size={40} color="#d1d5db" />
          <div className={styles.emptyTitle}>{bmServers.length ? tp('noMatch') : tp('emptyTitle')}</div>
          <div className={styles.emptyDesc}>{bmServers.length ? tp('noMatchDesc') : tp('emptyDesc')}</div>
        </div></div>
        : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 14, alignItems: 'start' }}>{filtered.map(renderBmCard)}</div>}
      {bmDetailsOrderId && <ServerDetailsModal key={bmDetailsOrderId} orderId={bmDetailsOrderId} onClose={() => setBmDetailsOrderId(null)} />}
      {ipv4For && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <EscapeToClose onClose={() => !ipv4Busy && setIpv4For(null)} />
          <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 440, boxShadow: '0 20px 60px rgba(0,0,0,0.25)', overflow: 'hidden' }}>
            <div style={{ padding: '18px 20px 10px' }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Globe size={18} color="#4338ca" /> {t('bmIpv4Title')}
              </h3>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: '#64748b', lineHeight: 1.5 }}>
                {t('bmIpv4Desc', { name: ipv4For.server?.label || 'server', buyer: ipv4For.buyer?.email || '' })}
              </p>
            </div>
            {/* Size: single /32 or a configured subnet block, each with its own price. */}
            <div style={{ padding: '4px 20px 8px' }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#475569', marginBottom: 6 }}>{t('bmIpv4Size')}</label>
              {(ipv4For.ipv4Options?.length || 0) === 0 ? (
                <div style={{ fontSize: 12.5, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 10px', lineHeight: 1.5 }}>{t('bmIpv4NoPrice')}</div>
              ) : (
                <select value={ipv4Prefix} onChange={(e) => setIpv4Prefix(Number(e.target.value))}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 9, border: '1px solid #e2e8f0', fontSize: 14, outline: 'none', boxSizing: 'border-box', background: '#fff' }}>
                  {ipv4For.ipv4Options.map((o) => (
                    <option key={o.prefix} value={o.prefix}>
                      {o.prefix === 32 ? t('bmIpv4OptSingle', { price: fmtIdr(o.priceMonthly) }) : t('bmIpv4OptBlock', { prefix: o.prefix, count: o.count, price: fmtIdr(o.priceMonthly) })}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div style={{ padding: '4px 20px 8px' }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#475569', marginBottom: 6 }}>{ipv4Prefix === 32 ? t('bmIpv4Label') : t('bmIpv4LabelBlock', { prefix: ipv4Prefix })}</label>
              <input value={ipv4Ip} onChange={(e) => setIpv4Ip(e.target.value)} placeholder="103.133.222.59" inputMode="decimal"
                style={{ width: '100%', padding: '10px 12px', borderRadius: 9, border: '1px solid #e2e8f0', fontSize: 15, outline: 'none', boxSizing: 'border-box', fontVariantNumeric: 'tabular-nums' }} />
              <p style={{ margin: '8px 0 0', fontSize: 11.5, color: '#94a3b8', lineHeight: 1.5 }}>{ipv4Prefix === 32 ? t('bmIpv4Hint') : t('bmIpv4HintBlock', { prefix: ipv4Prefix })}</p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '10px 20px 18px' }}>
              <button type="button" onClick={() => setIpv4For(null)} disabled={ipv4Busy}
                style={{ padding: '9px 16px', borderRadius: 9, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>{t('cancel')}</button>
              {(() => { const noOpt = (ipv4For.ipv4Options?.length || 0) === 0; const dis = ipv4Busy || !ipv4Ip.trim() || noOpt; return (
              <button type="button" onClick={submitIpv4} disabled={dis}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 16px', borderRadius: 9, border: 'none', background: dis ? '#a5b4fc' : '#4338ca', color: '#fff', fontSize: 13, fontWeight: 700, cursor: dis ? 'default' : 'pointer' }}>
                {ipv4Busy ? <Loader2 size={15} className="spin" /> : <Globe size={15} />} {ipv4Busy ? t('bmIpv4Submitting') : t('bmIpv4Submit')}
              </button>
              ); })()}
            </div>
          </div>
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } } .spin { animation: spin 1s linear infinite; }`}</style>
    </div>
  );
}
