'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Search, Plus, Copy, Check, MoreVertical, Terminal, RotateCcw,
  Power, Play, Trash2, Server, Loader2, AlertTriangle, X, Settings2,
} from 'lucide-react';
import { api } from '../../lib/api';
import { previewData } from '@/preview/api.mjs';
import useStatusLabel from '../../lib/useStatusLabel';
import { useToast } from '../../components/Toast';
import { LocationBadge } from '../../lib/locationFlag';
import { ProductGridSkeleton } from '../../components/Skeleton';
import {
  applyServerOverride,
  isServerDeleted,
  markServerDeleted,
  resetAllDemoServers,
  saveServerOverride,
} from './demoStore';
import obs from './obsidian.module.css';

function formatRAM(mb) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`;
}

function isPrivateIp(ip) {
  if (!ip) return false;
  return /^10\./.test(ip)
    || /^192\.168\./.test(ip)
    || /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
    || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip);
}

function statusDotClass(status) {
  if (status === 'RUNNING') return obs.dotRunning;
  if (status === 'REBOOTING' || status === 'STARTING' || status === 'CREATING' || status === 'PROVISIONING') return obs.dotCreating;
  if (status === 'STOPPED' || status === 'ERROR' || status === 'SUSPENDED') return obs.dotStopped;
  return obs.dotMuted;
}

function statusTextClass(status) {
  if (status === 'REBOOTING' || status === 'STARTING' || status === 'CREATING' || status === 'PROVISIONING') return obs.statusTagCreating;
  if (status === 'STOPPED' || status === 'ERROR' || status === 'SUSPENDED') return obs.statusTagStopped;
  return '';
}

function formatStatusLabel(status, sl) {
  if (status === 'REBOOTING') return 'Rebooting...';
  if (status === 'STARTING') return 'Starting...';
  if (status === 'STOPPED') return 'Stopped';
  if (status === 'RUNNING') return 'Running';
  return sl(status);
}

export default function BuyerVpsPage() {
  const router = useRouter();
  const t = useTranslations('buyerVps');
  const td = useTranslations('vpsDashboard');
  const sl = useStatusLabel();
  const tc = useTranslations('common');
  const { addToast } = useToast();

  const [instances, setInstances] = useState(() => previewData('/api/buyer/vps', { role: 'BUYER' })?.instances || []);
  const [qdeVps, setQdeVps] = useState([]);
  const [manualVps, setManualVps] = useState([]);
  const [openInv, setOpenInv] = useState(() => previewData('/api/buyer/renewal-invoices/open', { role: 'BUYER' })?.invoices || []);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState(null);

  // Interactive demo action & modal states
  const [busyServers, setBusyServers] = useState({}); // { [id]: 'reboot' | 'start' | 'delete' }
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Floating kebab portal state
  const [menuState, setMenuState] = useState(null); // { id, vps, top, left }
  const menuRef = useRef(null);
  const triggerRefs = useRef({});
  const timersRef = useRef([]);

  useEffect(() => () => {
    timersRef.current.forEach((id) => clearTimeout(id));
  }, []);

  const openFor = (subId, orderNum) => openInv.find((i) =>
    (i.subscriptionId && subId && i.subscriptionId === subId)
    || (i.orderNumber && orderNum && i.orderNumber === orderNum)) || null;

  async function copyToClipboard(text, label, key) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      const tId = setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1500);
      timersRef.current.push(tId);
      addToast(`${label} copied`, 'success');
    } catch {
      addToast(t('clipboardBlocked'), 'error');
    }
  }

  const loadVps = useCallback(async () => {
    try {
      const data = await api.get('/api/buyer/vps');
      const raw = data.instances || [];
      const hydrated = raw.filter((v) => !isServerDeleted(v)).map(applyServerOverride);
      setInstances(hydrated);
      setQdeVps([
        ...(data.webhorizonVps || []),
        ...(data.hosthatchVps || []),
        ...(data.vpstttVps || []),
        ...(data.cloudekaVps || []),
        ...(data.vultrVps || []),
        ...(data.datalixVps || []),
      ]);
      setManualVps(data.manualVps || []);
      api.get('/api/buyer/renewal-invoices/open').then((d) => setOpenInv(d.invoices || [])).catch(() => {});
    } catch {
      // keep existing state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadVps, 0);
    return () => clearTimeout(timer);
  }, [loadVps]);

  // Close kebab menu on outside click, Escape, or scroll
  useEffect(() => {
    if (!menuState) return undefined;
    const onPointer = (e) => {
      const trig = triggerRefs.current[menuState.id];
      if (!menuRef.current?.contains(e.target) && !trig?.contains(e.target)) {
        setMenuState(null);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuState(null);
    };
    const onScroll = () => setMenuState(null);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [menuState]);

  function openKebab(e, id, vps) {
    e.stopPropagation();
    if (menuState?.id === id) {
      setMenuState(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const estHeight = 230;
    const left = Math.max(12, Math.min(rect.right - 210, window.innerWidth - 222));
    const top = rect.bottom + estHeight + 8 < window.innerHeight ? rect.bottom + 6 : Math.max(12, rect.top - estHeight - 6);
    setMenuState({ id, vps, top, left });
  }

  function updateServerStatus(vpsId, newStatus) {
    setInstances((prev) => prev.map((item) => {
      if (item.id !== vpsId) return item;
      const updated = { ...item, status: newStatus };
      saveServerOverride(updated, { status: newStatus });
      return updated;
    }));
  }

  function handleDemoReboot(vps) {
    const host = vps.hostname || vps.order?.package?.name || 'VPS';
    setMenuState(null);
    setBusyServers((prev) => ({ ...prev, [vps.id]: 'reboot' }));
    updateServerStatus(vps.id, 'REBOOTING');
    addToast(`Server ${host} is rebooting...`, 'info');

    const tId = setTimeout(() => {
      updateServerStatus(vps.id, 'RUNNING');
      setBusyServers((prev) => {
        const next = { ...prev };
        delete next[vps.id];
        return next;
      });
      addToast(`Server ${host} is back online`, 'success');
    }, 2500);
    timersRef.current.push(tId);
  }

  function handleDemoPowerOff(vps) {
    const host = vps.hostname || vps.order?.package?.name || 'VPS';
    setMenuState(null);
    updateServerStatus(vps.id, 'STOPPED');
    addToast(`Server ${host} powered off`, 'info');
  }

  function handleDemoPowerOn(vps) {
    const host = vps.hostname || vps.order?.package?.name || 'VPS';
    setMenuState(null);
    setBusyServers((prev) => ({ ...prev, [vps.id]: 'start' }));
    updateServerStatus(vps.id, 'STARTING');
    addToast(`Starting server ${host}...`, 'info');

    const tId = setTimeout(() => {
      updateServerStatus(vps.id, 'RUNNING');
      setBusyServers((prev) => {
        const next = { ...prev };
        delete next[vps.id];
        return next;
      });
      addToast(`Server ${host} is now running`, 'success');
    }, 2000);
    timersRef.current.push(tId);
  }

  function confirmDeleteServer() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const host = target.hostname || target.order?.package?.name || 'VPS';
    setDeleteBusy(true);
    const tId = setTimeout(() => {
      markServerDeleted(target);
      setInstances((prev) => prev.filter((item) => item.id !== target.id));
      setDeleteBusy(false);
      setDeleteTarget(null);
      addToast(`Server ${host} has been terminated`, 'success');
    }, 550);
    timersRef.current.push(tId);
  }

  function restoreDemoServers() {
    resetAllDemoServers();
    const fresh = previewData('/api/buyer/vps', { role: 'BUYER' })?.instances || [];
    setInstances(fresh);
    addToast('Demo servers restored', 'success');
  }

  const query = search.trim().toLowerCase();
  const filteredInstances = useMemo(() => {
    if (!query) return instances;
    return instances.filter((v) => {
      const hay = [
        v.hostname,
        v.ipAddress,
        v.publicAccess?.host,
        v.order?.package?.name,
        v.order?.package?.location,
        v.order?.orderNumber,
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(query);
    });
  }, [instances, query]);

  const filteredQde = useMemo(() => {
    if (!query) return qdeVps;
    return qdeVps.filter((v) => [v.hostname, v.ipAddress, v.location].filter(Boolean).join(' ').toLowerCase().includes(query));
  }, [qdeVps, query]);

  const filteredManual = useMemo(() => {
    if (!query) return manualVps;
    return manualVps.filter((v) => [v.hostname, v.ipAddress, v.location].filter(Boolean).join(' ').toLowerCase().includes(query));
  }, [manualVps, query]);

  if (loading) {
    return (
      <div className={obs.pageShell}>
        <ProductGridSkeleton count={3} />
      </div>
    );
  }

  const totalCount = instances.length + qdeVps.length + manualVps.length;
  const visibleCount = filteredInstances.length + filteredQde.length + filteredManual.length;

  return (
    <div className={obs.pageShell}>
      {/* Top Controls Bar */}
      <div className={obs.headerBar}>
        <div className={obs.headerTitleBlock}>
          <h1 className={obs.pageTitle}>{t('title')}</h1>
          <p className={obs.pageSubtitle}>{t('subtitle')}</p>
        </div>

        <div className={obs.headerActions}>
          <div className={obs.searchWrap}>
            <Search size={15} className={obs.searchIcon} aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by hostname or IP..."
              aria-label="Search by hostname or IP"
              className={obs.searchInput}
            />
            {search && (
              <button
                type="button"
                className={obs.searchClear}
                onClick={() => setSearch('')}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <Link href="/marketplace" className={obs.deployBtn}>
            <Plus size={16} strokeWidth={2.3} />
            <span>Deploy VPS</span>
          </Link>
        </div>
      </div>

      {/* Empty State */}
      {totalCount === 0 ? (
        <div className={obs.emptyBox}>
          <Server size={36} color="#6E7681" />
          <div className={obs.emptyTitle}>{t('emptyTitle')}</div>
          <div className={obs.emptyDesc}>{t('emptyDesc')}</div>
          <div style={{ display: 'flex', gap: 10, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link href="/marketplace" className={obs.deployBtn}>
              <Plus size={15} />
              <span>Deploy VPS</span>
            </Link>
            <button type="button" className={obs.btnGhostDark} onClick={restoreDemoServers}>
              <RotateCcw size={14} style={{ marginRight: 6, verticalAlign: '-2px' }} />
              Restore Demo Servers
            </button>
          </div>
        </div>
      ) : visibleCount === 0 ? (
        <div className={obs.emptyBox}>
          <Search size={30} color="#6E7681" />
          <div className={obs.emptyTitle}>No matching servers</div>
          <div className={obs.emptyDesc}>No VPS matches &ldquo;{search}&rdquo;. Try another hostname or IP address.</div>
        </div>
      ) : (
        <>
          {/* Primary Cloud & KVM Instances List */}
          {filteredInstances.length > 0 && (
            <div className={obs.listContainer}>
              <div className={obs.listHeader}>
                <span>Server</span>
                <span>Location</span>
                <span>Network &amp; SSH</span>
                <span style={{ textAlign: 'right' }}>Billing &amp; Actions</span>
              </div>

              {filteredInstances.map((vps) => {
                const detailHref = `/buyer/vps/${vps.order?.orderNumber || vps.id}`;
                const pa = vps.publicAccess;
                const hasPublic = !!(pa && pa.host && pa.loginPort);
                const natPrivate = !hasPublic && isPrivateIp(vps.ipAddress);
                const displayHost = hasPublic ? pa.host : (natPrivate ? null : vps.ipAddress);
                const displayValue = hasPublic ? `${pa.host}:${pa.loginPort}` : (natPrivate ? t('natProvisioning') : (vps.ipAddress || t('ipPending')));
                const sshHost = hasPublic ? `${pa.host} -p ${pa.loginPort}` : vps.ipAddress;
                const sshUser = vps.loginUsername || 'root';
                const sshCommand = (hasPublic || (!natPrivate && vps.ipAddress)) ? `ssh ${sshUser}@${sshHost}` : null;

                const vcpu = (((vps.specs?.vcpu ?? vps.order?.package?.vcpu) || 0) + (vps.addonVcpu || 0)) || '-';
                const ramMb = ((vps.specs?.ramMb ?? vps.order?.package?.ramMb) || 0) + (vps.addonRamMb || 0);
                const diskGb = (((vps.specs?.diskGb ?? vps.order?.package?.diskGb) || 0) + (vps.addonDiskGb || 0)) || '-';
                const osName = vps.osName || vps.osTemplate || 'Linux';
                const sellerName = vps.order?.seller?.storeName;
                const locationName = vps.order?.package?.location || vps.node?.location || 'Unknown';
                const due = vps.order?.orderNumber ? openFor(vps.subscription?.id, vps.order?.orderNumber) : null;
                const validDate = vps.order?.expiresAt
                  ? new Date(vps.order.expiresAt).toLocaleDateString('en-GB')
                  : null;
                const rowBusy = !!busyServers[vps.id];

                return (
                  <div
                    key={vps.id}
                    className={obs.serverRow}
                    onClick={() => router.push(detailHref)}
                    role="link"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && e.target === e.currentTarget) router.push(detailHref);
                    }}
                  >
                    {/* Col 1: Status & Identity */}
                    <div className={obs.colIdentity}>
                      <span className={obs.statusDotWrap} title={formatStatusLabel(vps.status, sl)}>
                        <span className={`${obs.statusDot} ${statusDotClass(vps.status)}`} />
                      </span>
                      <div className={obs.identityText}>
                        <div className={obs.hostnameRow}>
                          <Link
                            href={detailHref}
                            className={obs.hostnameLink}
                            onClick={(e) => e.stopPropagation()}
                          >
                            {vps.hostname || vps.order?.package?.name || 'VPS'}
                          </Link>
                          <span className={`${obs.statusTag} ${statusTextClass(vps.status)}`}>
                            {(vps.status === 'REBOOTING' || vps.status === 'STARTING') && (
                              <Loader2 size={11} className="spin" />
                            )}
                            {formatStatusLabel(vps.status, sl)}
                          </span>
                          {vps.billingMode === 'HOURLY' && (
                            <span className={obs.hourlyTag}>{t('hourlyBadge')}</span>
                          )}
                        </div>
                        <div className={obs.specsLine}>
                          {vcpu} vCPU · {ramMb ? formatRAM(ramMb) : '-'} RAM · {diskGb} GB SSD · {osName}
                          {sellerName ? ` · ${sellerName}` : ''}
                        </div>
                      </div>
                    </div>

                    {/* Col 2: Location */}
                    <div className={obs.colLocation}>
                      <LocationBadge location={locationName} />
                    </div>

                    {/* Col 3: Network & Quick SSH */}
                    <div className={obs.colNetwork}>
                      <div className={obs.ipLine}>
                        <span className={obs.ipMono}>{displayValue}</span>
                        {displayHost && (
                          <button
                            type="button"
                            className={obs.copyIconBtn}
                            onClick={(e) => {
                              e.stopPropagation();
                              copyToClipboard(displayValue, 'IP', `ip-${vps.id}`);
                            }}
                            title={t('copyLabel', { label: 'IP' })}
                            aria-label={t('copyLabel', { label: 'IP' })}
                          >
                            {copiedKey === `ip-${vps.id}` ? <Check size={13} color="#10B981" /> : <Copy size={13} />}
                          </button>
                        )}
                      </div>
                      {sshCommand && (
                        <button
                          type="button"
                          className={obs.sshBtn}
                          onClick={(e) => {
                            e.stopPropagation();
                            copyToClipboard(sshCommand, 'SSH command', `ssh-${vps.id}`);
                          }}
                          title={t('copySsh')}
                        >
                          <span>{copiedKey === `ssh-${vps.id}` ? `Copied: ${sshCommand}` : sshCommand}</span>
                        </button>
                      )}
                    </div>

                    {/* Col 4: Billing & Actions */}
                    <div className={obs.colActions}>
                      <div className={obs.billingMeta}>
                        {validDate && (
                          <span className={obs.validDate}>
                            {t('validUntil', { date: validDate })}
                          </span>
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {due && (
                            <Link
                              href="/buyer/invoices"
                              className={obs.dueLink}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {tc('renewalDue')} · Rp {due.amount.toLocaleString('id-ID')}
                            </Link>
                          )}
                          {vps.order?.orderNumber && (
                            <Link
                              href={`/buyer/invoices/order/${vps.order.orderNumber}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={obs.invoiceLink}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {tc('invoice')} →
                            </Link>
                          )}
                        </div>
                      </div>

                      <button
                        ref={(el) => { triggerRefs.current[`inst-${vps.id}`] = el; }}
                        type="button"
                        className={obs.kebabBtn}
                        aria-label={td('actionsFor', { name: vps.hostname || 'VPS' })}
                        aria-haspopup="menu"
                        aria-expanded={menuState?.id === `inst-${vps.id}`}
                        disabled={rowBusy}
                        onClick={(e) => openKebab(e, `inst-${vps.id}`, vps)}
                      >
                        {rowBusy ? <Loader2 size={15} className="spin" /> : <MoreVertical size={16} />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Reseller Cloud VPS Rows (if any) */}
          {filteredQde.length > 0 && (
            <div>
              <div className={obs.sectionLabel}>Provider Cloud Instances</div>
              <div className={obs.listContainer}>
                {filteredQde.map((v) => {
                  const detailHref = `/buyer/vps/${v.order?.orderNumber || v.qdeServiceId}`;
                  return (
                    <div key={v.qdeServiceId} className={obs.serverRow} onClick={() => router.push(detailHref)}>
                      <div className={obs.colIdentity}>
                        <span className={obs.statusDotWrap}>
                          <span className={`${obs.statusDot} ${statusDotClass(v.status)}`} />
                        </span>
                        <div className={obs.identityText}>
                          <div className={obs.hostnameRow}>
                            <span className={obs.hostnameLink}>{v.hostname}</span>
                            <span className={obs.statusTag}>{v.status}</span>
                          </div>
                          <div className={obs.specsLine}>{v.loginUsername || 'root'}</div>
                        </div>
                      </div>
                      <div className={obs.colLocation}><LocationBadge location={v.location} /></div>
                      <div className={obs.colNetwork}><span className={obs.ipMono}>{v.ipAddress || '—'}</span></div>
                      <div className={obs.colActions} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Manual VPS Rows (if any) */}
          {filteredManual.length > 0 && (
            <div>
              <div className={obs.sectionLabel}>Managed / Manual Servers</div>
              <div className={obs.listContainer}>
                {filteredManual.map((v) => (
                  <div
                    key={v.orderId}
                    className={obs.serverRow}
                    onClick={() => router.push(`/buyer/orders/${v.orderId}`)}
                    role="link"
                    tabIndex={0}
                  >
                    <div className={obs.colIdentity}>
                      <span className={obs.statusDotWrap}>
                        <span className={`${obs.statusDot} ${v.delivered ? obs.dotRunning : obs.dotCreating}`} />
                      </span>
                      <div className={obs.identityText}>
                        <div className={obs.hostnameRow}>
                          <Link href={`/buyer/orders/${v.orderId}`} className={obs.hostnameLink} onClick={(e) => e.stopPropagation()}>
                            {v.hostname}
                          </Link>
                          <span className={`${obs.statusTag} ${v.delivered ? '' : obs.statusTagCreating}`}>
                            {v.delivered ? t('manualStatusActive') : t('manualStatusPending')}
                          </span>
                        </div>
                        <div className={obs.specsLine}>{v.order?.seller?.storeName || 'Managed Server'}</div>
                      </div>
                    </div>

                    <div className={obs.colLocation}>
                      <LocationBadge location={v.location} />
                    </div>

                    <div className={obs.colNetwork}>
                      <span className={obs.ipMono}>{v.ipAddress || 'Pending'}</span>
                    </div>

                    <div className={obs.colActions}>
                      <Link
                        href={`/buyer/orders/${v.orderId}`}
                        className={obs.invoiceLink}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {t('manualAccess')} →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Floating Three-dot Action Dropdown Portal */}
      {menuState && typeof document !== 'undefined' && createPortal(
        (() => {
          const vps = menuState.vps;
          const detailHref = `/buyer/vps/${vps.order?.orderNumber || vps.id}`;
          const isStopped = vps.status === 'STOPPED';
          const isTransitioning = vps.status === 'REBOOTING' || vps.status === 'STARTING';

          return (
            <div
              ref={menuRef}
              role="menu"
              className={obs.dropdownMenu}
              style={{ top: menuState.top, left: menuState.left }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                role="menuitem"
                className={obs.menuItem}
                onClick={() => {
                  setMenuState(null);
                  router.push(detailHref);
                }}
              >
                <Settings2 size={14} color="#10B981" />
                <span>Manage Server</span>
              </button>

              <button
                type="button"
                role="menuitem"
                className={`${obs.menuItem} ${obs.menuItemAmber}`}
                disabled={isStopped || isTransitioning}
                onClick={() => handleDemoReboot(vps)}
              >
                <RotateCcw size={14} />
                <span>Reboot Server</span>
              </button>

              {isStopped ? (
                <button
                  type="button"
                  role="menuitem"
                  className={obs.menuItem}
                  disabled={isTransitioning}
                  onClick={() => handleDemoPowerOn(vps)}
                >
                  <Play size={14} color="#10B981" />
                  <span>Power On</span>
                </button>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  className={obs.menuItem}
                  disabled={isTransitioning}
                  onClick={() => handleDemoPowerOff(vps)}
                >
                  <Power size={14} />
                  <span>Power Off</span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                className={obs.menuItem}
                disabled={isStopped || isTransitioning}
                onClick={() => {
                  setMenuState(null);
                  router.push(`${detailHref}#console`);
                }}
              >
                <Terminal size={14} />
                <span>Console</span>
              </button>

              <div className={obs.menuDivider} />

              <button
                type="button"
                role="menuitem"
                className={`${obs.menuItem} ${obs.menuItemDanger}`}
                disabled={isTransitioning}
                onClick={() => {
                  setMenuState(null);
                  setDeleteTarget(vps);
                }}
              >
                <Trash2 size={14} />
                <span>Terminate Server</span>
              </button>
            </div>
          );
        })(),
        document.body,
      )}

      {/* Terminate Server Confirmation Modal */}
      {deleteTarget && typeof document !== 'undefined' && createPortal(
        <div
          className={obs.modalBackdrop}
          onClick={() => !deleteBusy && setDeleteTarget(null)}
        >
          <div className={obs.modalPanel} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className={obs.modalHeader}>
              <div className={obs.modalIconDanger}>
                <AlertTriangle size={18} />
              </div>
              <h3 className={obs.modalTitle}>Terminate Server?</h3>
            </div>
            <p className={obs.modalBody}>
              This will permanently terminate{' '}
              <strong style={{ color: '#F0F6FC' }}>{deleteTarget.hostname || 'this VPS'}</strong>{' '}
              (<span style={{ fontFamily: 'var(--font-mono)', color: '#C9D1D9' }}>{deleteTarget.ipAddress}</span>) and erase all disk data &amp; snapshots. This action cannot be undone.
            </p>
            <div className={obs.modalFooter}>
              <button
                type="button"
                className={obs.btnGhostDark}
                onClick={() => setDeleteTarget(null)}
                disabled={deleteBusy}
              >
                {tc('cancel')}
              </button>
              <button
                type="button"
                className={obs.btnDangerDark}
                onClick={confirmDeleteServer}
                disabled={deleteBusy}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, opacity: deleteBusy ? 0.7 : 1 }}
              >
                {deleteBusy ? <Loader2 size={14} className="spin" /> : <Trash2 size={14} />}
                <span>{deleteBusy ? 'Terminating...' : 'Confirm Terminate'}</span>
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      <style jsx global>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .spin { animation: spin 0.9s linear infinite; }
      `}</style>
    </div>
  );
}
