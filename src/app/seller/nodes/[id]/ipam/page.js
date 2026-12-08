'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Plus, Trash2, Network, Lock, AlertCircle,
  RefreshCw, X, Search, Pencil,
} from 'lucide-react';
import { api } from '../../../../lib/api';
import useStatusLabel from '../../../../lib/useStatusLabel';
import { useToast } from '../../../../components/Toast';
import styles from '../../../../components/dashboard.module.css';
import GatewayIpv4 from '../../../../components/GatewayIpv4';
import { PageSkeleton } from '../../../../components/Skeleton';

// Labels: sellerNodeIpam.st_<STATUS>.
const STATUS_COLOR = {
  FREE:      { bg: '#d1fae5', fg: '#065f46' },
  RESERVED:  { bg: '#fef3c7', fg: '#92400e' },
  EXCLUDED:  { bg: '#e2e8f0', fg: '#475569' },
  ALLOCATED: { bg: '#dbeafe', fg: '#1d4ed8' },
  COOLDOWN:  { bg: '#ede9fe', fg: '#5b21b6' },
};
const STATUSES = ['FREE', 'ALLOCATED', 'RESERVED', 'COOLDOWN', 'EXCLUDED'];

function StatusPill({ status }) {
  const t = useTranslations('sellerNodeIpam');
  const key = STATUS_COLOR[status] ? status : 'FREE';
  const c = STATUS_COLOR[key];
  return (
    // nowrap: in a phone-width table the pill used to break mid-word ("Allocate|d").
    <span style={{
      display: 'inline-block', whiteSpace: 'nowrap',
      padding: '2px 8px', fontSize: 11, fontWeight: 600, borderRadius: 999,
      background: c.bg, color: c.fg,
    }}>{t(`st_${key}`)}</span>
  );
}

function StatBar({ stats }) {
  const t = useTranslations('sellerNodeIpam');
  const total = stats.total || 1;
  const items = [
    { key: 'FREE',      pct: 100 * stats.FREE      / total, color: '#10b981' },
    { key: 'RESERVED',  pct: 100 * stats.RESERVED  / total, color: '#f59e0b' },
    { key: 'ALLOCATED', pct: 100 * stats.ALLOCATED / total, color: '#3b82f6' },
    { key: 'COOLDOWN',  pct: 100 * stats.COOLDOWN  / total, color: '#8b5cf6' },
    { key: 'EXCLUDED',  pct: 100 * stats.EXCLUDED  / total, color: '#94a3b8' },
  ];
  return (
    <div style={{
      display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden',
      background: '#f1f5f9', marginTop: 6,
    }}>
      {items.map((i) => i.pct > 0 && (
        <div key={i.key}
          title={`${t(`st_${i.key}`)}: ${i.pct.toFixed(1)}%`}
          style={{ width: `${i.pct}%`, background: i.color, transition: 'all 0.3s ease' }}
        />
      ))}
    </div>
  );
}

// ============================================================================
// Main page
// ============================================================================
export default function SellerNodeIpamPage({ params }) {
  const { id: nodeId } = use(params);
  const t = useTranslations('sellerNodeIpam');
  const sl = useStatusLabel(); // ACTIVE / SELLER_REVIEW → translated label
  const tc = useTranslations('common');
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [selectedBlockId, setSelectedBlockId] = useState(null);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get(`/api/seller/nodes/${nodeId}/ipblocks`);
      setBlocks(data.blocks || []);
      if (!selectedBlockId && data.blocks?.length > 0) setSelectedBlockId(data.blocks[0].id);
    } catch (e) {
      addToast(e.message || t('loadBlockError'), 'error');
    } finally {
      setLoading(false);
    }
  }, [nodeId, selectedBlockId, addToast]);

  useEffect(() => { load(); }, [load]);

  async function handleDeleteBlock(block) {
    if (!confirm(t('deleteBlockConfirm', { cidr: block.cidr }))) return;
    try {
      await api.delete(`/api/seller/ipblocks/${block.id}`);
      addToast(t('blockDeleted'), 'success');
      if (selectedBlockId === block.id) setSelectedBlockId(null);
      load();
    } catch (e) {
      addToast(e.message || t('deleteError'), 'error');
    }
  }

  if (loading && blocks.length === 0) return <PageSkeleton />;

  return (
    <>
      <style>{`@media (max-width: 768px) { .ipamLayout { grid-template-columns: minmax(0, 1fr) !important; } }`}</style>

      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{t('title')}</h1>
          <p className={styles.pageSubtitle}>
            {t('subtitle')}
          </p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setShowForm((v) => !v)} style={{ gap: 6 }}>
          {showForm ? <><X size={14} /> {tc('cancel')}</> : <><Plus size={14} /> {t('addBlock')}</>}
        </button>
      </div>

      <GatewayIpv4 nodeId={nodeId} blocks={blocks} onReady={load} />

      {showForm && (
        <NewBlockForm
          nodeId={nodeId}
          onCancel={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); load(); }}
        />
      )}

      {blocks.length === 0 && !showForm ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>
              <Network size={48} strokeWidth={1.5} color="#94a3b8" />
            </div>
            <div className={styles.emptyTitle}>{t('noBlocks')}</div>
            <div className={styles.emptyDesc}>
              {t('noBlocksDesc')}
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => setShowForm(true)} style={{ gap: 6, marginTop: 12 }}>
              <Plus size={14} /> {t('addFirstBlock')}
            </button>
          </div>
        </div>
      ) : (
        <div className="ipamLayout" style={{ display: 'grid', gridTemplateColumns: 'minmax(min(100%, 280px), 320px) minmax(0, 1fr)', gap: 16 }}>
          {/* Blocks sidebar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {blocks.map((b) => (
              <button
                key={b.id}
                onClick={() => setSelectedBlockId(b.id)}
                style={{
                  textAlign: 'left', padding: 14,
                  background: selectedBlockId === b.id ? '#f0fdfa' : '#fff',
                  border: '1px solid',
                  borderColor: selectedBlockId === b.id ? 'var(--accent-primary)' : 'var(--border-color)',
                  borderRadius: 12, cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <code style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>{b.cidr}</code>
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    <span style={{
                      padding: '2px 6px', fontSize: 10, fontWeight: 600, borderRadius: 4,
                      background: b.kind === 'PUBLIC' ? '#dbeafe' : '#f3e8ff',
                      color:      b.kind === 'PUBLIC' ? '#1e40af' : '#6b21a8',
                    }}>{b.kind === 'PUBLIC' ? 'PUBLIC' : 'NAT'}</span>
                    <span style={{
                      padding: '2px 6px', fontSize: 10, fontWeight: 600, borderRadius: 4,
                      background: b.status === 'ACTIVE' ? '#d1fae5' : '#fef3c7',
                      color:      b.status === 'ACTIVE' ? '#065f46' : '#92400e',
                    }}>{sl(b.status)}</span>
                  </div>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                  GW: {b.gateway} · {b.bridge}{b.vlanTag ? ` · VLAN ${b.vlanTag}` : ''}
                </div>
                {b.description && (
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{b.description}</div>
                )}
                <StatBar stats={b.stats} />
                <div style={{
                  display: 'flex', gap: 8, fontSize: 11, marginTop: 6, color: 'var(--text-secondary)',
                }}>
                  <span style={{ fontWeight: 700, color: '#10b981' }}>{b.stats.FREE}</span> {t('statFree')} ·
                  <span style={{ fontWeight: 700, color: '#3b82f6' }}>{b.stats.ALLOCATED}</span> {t('statUsed')} ·
                  <span style={{ color: 'var(--text-tertiary)' }}>{b.stats.total} {t('statTotal')}</span>
                </div>
              </button>
            ))}
          </div>

          {/* Block detail */}
          <div>
            {selectedBlockId && (
              <BlockDetail
                blockId={selectedBlockId}
                onChanged={load}
                onDeleted={() => handleDeleteBlock(blocks.find((b) => b.id === selectedBlockId))}
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ============================================================================
// NewBlockForm
// ============================================================================
// One-line summary of a detected bridge: address, gateway, ports, who uses it.
function bridgeFacts(b, t) {
  const f = [b.cidr ? t(b.private ? 'bf_private' : 'bf_public', { cidr: b.cidr }) : t('bf_noIp')];
  if (b.gateway) f.push(t('bf_gateway', { gw: b.gateway }));
  f.push(b.ports.length ? t('bf_ports', { ports: b.ports.join(', ') }) : t('bf_noPort'));
  if (b.routers.length) f.push(t('bf_router', { names: b.routers.join(', ') }));
  if (b.blocks.length) f.push(t('bf_blocks', { list: b.blocks.join(', ') }));
  if (!b.active) f.push(t('bf_inactive'));
  if (b.comment) f.push(`"${b.comment}"`);
  return f.join(' · ');
}

function NewBlockForm({ nodeId, onCancel, onSaved }) {
  const t = useTranslations('sellerNodeIpam');
  const tc = useTranslations('common');
  const [form, setForm] = useState({
    cidr: '', gateway: '', vlanTag: '', dnsServers: '8.8.8.8,1.1.1.1', description: '',
    kind: 'NAT', bridge: '',
  });
  // Live bridge read from the node's hypervisor; null while loading.
  const [det, setDet] = useState(null);
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();

  const detect = useCallback(async () => {
    setDet(null);
    let d;
    try { d = await api.get(`/api/seller/nodes/${nodeId}/bridges`); }
    catch (e) { d = { supported: true, live: false, error: e.message || 'request failed', bridges: [], suggested: {} }; }
    setDet(d);
    // Only a live read may preselect; otherwise the field stays as the seller left it.
    if (d.live) setForm((f) => ({ ...f, bridge: d.suggested?.[f.kind]?.name || '' }));
  }, [nodeId]);

  useEffect(() => { detect(); }, [detect]);

  const pickList = det?.live && det.bridges.length > 0;
  const selected = pickList ? det.bridges.find((b) => b.name === form.bridge) : null;
  const suggestion = det?.suggested?.[form.kind];
  const kindLabel = form.kind === 'PUBLIC' ? 'Public' : 'NAT';

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {
        cidr: form.cidr.trim(),
        gateway: form.gateway.trim(),
        kind: form.kind,
        bridge: form.bridge.trim(),
        dnsServers: form.dnsServers.trim() || null,
        description: form.description.trim() || null,
      };
      if (form.vlanTag) body.vlanTag = parseInt(form.vlanTag, 10);
      await api.post(`/api/seller/nodes/${nodeId}/ipblocks`, body);
      addToast(t('blockAdded'), 'success');
      onSaved();
    } catch (e) {
      addToast(e.message || t('addBlockError'), 'error');
    } finally { setBusy(false); }
  }

  return (
    <div className={styles.card} style={{ marginBottom: 16 }}>
      <h3 className={styles.cardTitle} style={{ marginBottom: 16 }}>{t('addBlockTitle')}</h3>
      <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: '0 0 16px' }}>
        {t('addBlockDesc')}
      </p>
      <form onSubmit={submit}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 16 }}>
          <div className="form-group">
            <label className="form-label">Tipe IP</label>
            <select
              className="form-input"
              value={form.kind}
              onChange={(e) => {
                const kind = e.target.value;
                // Re-pick from the node's real config; keep a typed value when detection failed.
                setForm({ ...form, kind, bridge: det?.live ? (det.suggested?.[kind]?.name || '') : form.bridge });
              }}
            >
              <option value="NAT">{t('kindNat')}</option>
              <option value="PUBLIC">{t('kindPublic')}</option>
            </select>
            <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
              {t('kindHint')}
            </p>
          </div>
          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Bridge (vmbr)</span>
              {det?.supported !== false && (
                <button type="button" onClick={detect} disabled={!det} title={t('bridgeRedetect')} aria-label={t('bridgeRedetect')}
                  style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'var(--text-tertiary)', display: 'inline-flex' }}>
                  <RefreshCw size={13} />
                </button>
              )}
            </label>
            {!det ? (
              <select className="form-input" disabled><option>{t('bridgeDetecting')}</option></select>
            ) : pickList ? (
              <select
                className="form-input" style={{ fontFamily: 'var(--font-mono)' }} required
                value={form.bridge} onChange={(e) => setForm({ ...form, bridge: e.target.value })}
              >
                <option value="">{t('bridgeChoose')}</option>
                {det.bridges.map((b) => (
                  <option key={b.name} value={b.name} disabled={!b.active}>{b.name} — {bridgeFacts(b, t)}</option>
                ))}
              </select>
            ) : (
              <input
                className="form-input" style={{ fontFamily: 'var(--font-mono)' }} required maxLength={20}
                value={form.bridge} onChange={(e) => setForm({ ...form, bridge: e.target.value })}
              />
            )}
            {det && (
              <p style={{ fontSize: 11, color: pickList ? 'var(--text-tertiary)' : '#b45309', margin: '4px 0 0' }}>
                {det.supported === false ? t('bridgeNotSupported')
                  : !det.live ? t('bridgeDetectFailed', { error: det.error || '?' })
                  : !pickList ? t('bridgeNoneReported')
                  : selected && selected.name !== suggestion?.name ? `${selected.name}: ${bridgeFacts(selected, t)}`
                  : !suggestion ? t('bridgeNoSuggestion', { kind: kindLabel })
                  : t('bridgeSuggested', { name: suggestion.name, kind: kindLabel, why: suggestion.reasons.map((r) => t(`br_${r}`)).join(' · ') })}
              </p>
            )}
            {det && !det.live && det.cached?.names?.length > 0 && (
              <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '2px 0 0' }}>
                {t('bridgeLastSeen', {
                  date: det.cached.syncedAt ? new Date(det.cached.syncedAt).toLocaleString() : '?',
                  list: det.cached.names.join(', '),
                })}
              </p>
            )}
          </div>
          <div className="form-group">
            <label className="form-label">CIDR</label>
            <input
              className="form-input" placeholder="203.0.113.0/24"
              style={{ fontFamily: 'var(--font-mono)' }}
              value={form.cidr} onChange={(e) => setForm({ ...form, cidr: e.target.value })}
              required minLength={9}
            />
            <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
              {t.rich('cidrHint', { c: (ch) => <code>{ch}</code> })}
            </p>
          </div>
          <div className="form-group">
            <label className="form-label">Gateway</label>
            <input
              className="form-input" placeholder="203.0.113.1"
              style={{ fontFamily: 'var(--font-mono)' }}
              value={form.gateway} onChange={(e) => setForm({ ...form, gateway: e.target.value })}
              required
            />
            <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
              {t('gatewayHint')}
            </p>
          </div>
          <div className="form-group">
            <label className="form-label">DNS Servers</label>
            <input
              className="form-input" placeholder="8.8.8.8,1.1.1.1"
              style={{ fontFamily: 'var(--font-mono)' }}
              value={form.dnsServers} onChange={(e) => setForm({ ...form, dnsServers: e.target.value })}
            />
            <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
              {t('dnsHint')}
            </p>
          </div>
          <div className="form-group">
            <label className="form-label">{t('vlanLabel')}</label>
            <input
              className="form-input" type="number" min={1} max={4094} placeholder="100"
              value={form.vlanTag} onChange={(e) => setForm({ ...form, vlanTag: e.target.value })}
            />
            <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
              {t('vlanHint')}
            </p>
          </div>
          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">{t('descLabel')}</label>
            <input
              className="form-input" placeholder={t('descPlaceholder')}
              value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>{tc('cancel')}</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
            {busy ? tc('saving') : t('saveBlock')}
          </button>
        </div>
      </form>
    </div>
  );
}

// ============================================================================
// BlockDetail — IP table for selected block
// ============================================================================
function BlockDetail({ blockId, onChanged, onDeleted }) {
  const t = useTranslations('sellerNodeIpam');
  const tc = useTranslations('common');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = filter ? `?status=${filter}` : '';
      const d = await api.get(`/api/seller/ipblocks/${blockId}/addresses${qs}`);
      setData(d);
    } catch (e) {
      addToast(e.message || t('loadIpError'), 'error');
    } finally { setLoading(false); }
  }, [blockId, filter, addToast]);

  useEffect(() => { load(); }, [load]);

  async function toggleReserve(addr) {
    const newStatus = addr.status === 'RESERVED' ? 'FREE' : 'RESERVED';
    try {
      await api.patch(`/api/seller/ipaddresses/${addr.id}`, { status: newStatus });
      addToast(newStatus === 'RESERVED' ? t('ipReserved') : t('ipReleased'), 'success');
      load();
      onChanged?.();
    } catch (e) {
      addToast(e.message || t('genericError'), 'error');
    }
  }

  if (loading || !data) return <div className={styles.card}><div className="spinner" /></div>;

  const filtered = search
    ? data.addresses.filter((a) => a.address.includes(search.trim()))
    : data.addresses;

  return (
    <div className={styles.card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <div>
          <h3 className={styles.cardTitle} style={{ marginBottom: 4 }}>
            <code style={{ fontFamily: 'var(--font-mono)' }}>{data.block.cidr}</code>
          </h3>
          <p style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: 0 }}>
            Gateway: <code>{data.block.gateway}</code>
            {data.block.dnsServers && <> · DNS: <code>{data.block.dnsServers}</code></>}
            {data.block.vlanTag && <> · VLAN {data.block.vlanTag}</>}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn btn-sm btn-secondary" onClick={load} style={{ gap: 4 }}>
            <RefreshCw size={12} /> {tc('refresh')}
          </button>
          <button className="btn btn-sm" style={{ color: '#b91c1c' }} onClick={onDeleted}>
            <Trash2 size={12} /> {t('deleteBlockBtn')}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 240px', minWidth: 200 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
          <input
            className="form-input"
            placeholder={t('searchIp')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ paddingLeft: 32, fontFamily: 'var(--font-mono)' }}
          />
        </div>
        <select className={styles.filterSelect} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">{t('allStatus')}</option>
          {STATUSES.map((st) => <option key={st} value={st}>{t(`st_${st}`)}</option>)}
        </select>
      </div>

      {/* Address table */}
      <div className={styles.tableWrapper} style={{ maxHeight: 600, overflowY: 'auto' }}>
        <table className={styles.table}>
          <thead style={{ position: 'sticky', top: 0, background: 'var(--bg-secondary)' }}>
            <tr>
              <th>{t('colIp')}</th>
              <th>Status</th>
              <th className={styles.hideOnPhone}>{t('colUsedBy')}</th>
              <th className={styles.hideOnPhone}>{t('colNote')}</th>
              <th className={styles.hideOnPhone} style={{ textAlign: 'right' }}>{t('colAction')}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-tertiary)', padding: 24 }}>
                {t('noIpMatch')}
              </td></tr>
            ) : filtered.slice(0, 500).map((addr) => {
              const usedBy = addr.vpsInstance ? (
                <span>VPS: <code>{addr.vpsInstance.hostname || addr.vpsInstance.id.slice(0, 8)}</code></span>
              ) : addr.allocatedAt ? (
                <span style={{ color: 'var(--text-tertiary)' }}>{t('cooldownSince', { date: new Date(addr.releasedAt || addr.allocatedAt).toLocaleString('id-ID') })}</span>
              ) : null;
              const action = addr.status === 'ALLOCATED' || addr.status === 'COOLDOWN' ? (
                <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                  <Lock size={11} style={{ verticalAlign: 'middle' }} /> {t('locked')}
                </span>
              ) : addr.status === 'EXCLUDED' ? (
                <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('autoExcluded')}</span>
              ) : (
                <button
                  className="btn btn-sm btn-secondary"
                  onClick={() => toggleReserve(addr)}
                  style={{ padding: '3px 10px', fontSize: 11 }}
                >
                  {addr.status === 'RESERVED' ? t('release') : t('markReserved')}
                </button>
              );
              return (
                <tr key={addr.id}>
                  <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {addr.address}
                    {/* Phones: "used by" + the action fold under the IP (their columns are hidden),
                        so 254 rows stay a compact two-column list without sideways scrolling. */}
                    <div className={styles.showOnPhone} style={{ fontFamily: 'var(--font-base)', fontWeight: 400, fontSize: 12, whiteSpace: 'normal', marginTop: 4 }}>
                      {usedBy && <div style={{ marginBottom: 4 }}>{usedBy}</div>}
                      {action}
                    </div>
                  </td>
                  <td><StatusPill status={addr.status} /></td>
                  <td className={styles.hideOnPhone} style={{ fontSize: 12 }}>{usedBy || '—'}</td>
                  <td className={styles.hideOnPhone} style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{addr.note || ''}</td>
                  <td className={styles.hideOnPhone} style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{action}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filtered.length > 500 && (
          <p style={{ padding: 12, color: 'var(--text-tertiary)', fontSize: 12, textAlign: 'center' }}>
            {t('showingRows', { n: filtered.length })}
          </p>
        )}
      </div>
    </div>
  );
}
