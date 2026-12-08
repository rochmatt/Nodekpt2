'use client';

/**
 * BackupPanel — buyer-facing Snapshot & Backup management UI.
 *
 * Props:
 *   vpsId — the VPS instance id
 *   backupEnabled — boolean from Package
 *   maxSnapshots — quota from Package
 *   backupRetainDays — quota from Package
 *
 * Layout:
 *   [Snapshots panel] | [Backups panel]
 *   [Schedule editor]
 */
import { useCallback, useEffect, useState } from 'react';
import {
  Camera, HardDriveDownload, RotateCcw, Trash2, Plus, Loader2,
  Calendar, Clock, AlertTriangle, Info, X, Play, Shield, Layers, CheckCircle2,
} from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import EscapeToClose from './EscapeToClose';
import { useTranslations } from 'next-intl';

function fmtBytes(n) {
  const b = Number(n || 0);
  if (b < 1048576) return (b / 1024).toFixed(0) + ' KB';
  if (b < 1073741824) return (b / 1048576).toFixed(1) + ' MB';
  return (b / 1073741824).toFixed(2) + ' GB';
}

function StatusBadge({ status }) {
  const t = useTranslations('backupPanel');
  // Labels live in i18n ns `backupPanel` as st_<STATUS>.
  const known = {
    CREATING:  { bg: 'var(--tw-amber-100)', fg: 'var(--tw-amber-800)' },
    READY:     { bg: 'var(--tw-emerald-100)', fg: 'var(--tw-emerald-800)' },
    DELETING:  { bg: 'var(--tw-indigo-100)', fg: 'var(--tw-indigo-800)' },
    FAILED:    { bg: 'var(--tw-red-100)', fg: 'var(--tw-red-800)' },
    QUEUED:    { bg: 'var(--bg-tertiary)', fg: 'var(--tw-slate-600)' },
    RUNNING:   { bg: 'var(--tw-blue-100)', fg: 'var(--tw-blue-700)' },
    EXPIRED:   { bg: 'var(--tw-gray-100)', fg: '#6b7280' },
  }[status];
  const cfg = known ? { ...known, label: t(`st_${status}`) } : { bg: 'var(--bg-tertiary)', fg: 'var(--tw-slate-600)', label: status };
  return (
    <span style={{
      padding: '2px 8px', fontSize: 10, fontWeight: 600,
      borderRadius: 999, background: cfg.bg, color: cfg.fg, whiteSpace: 'nowrap',
    }}>{cfg.label}</span>
  );
}

function ConfirmModal({ open, title, message, confirmLabel, danger, onConfirm, onClose }) {
  const t = useTranslations('backupPanel');
  const tc = useTranslations('common');
  if (!open) return null;
  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: 'var(--bg-card)', borderRadius: 12, padding: 24,
        maxWidth: 460, width: '90%', boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
      }}>
        <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
          <AlertTriangle size={28} color={danger ? '#dc2626' : 'var(--accent-primary)'} style={{ flexShrink: 0 }} />
          <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>{title}</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted-strong)', lineHeight: 1.5 }}>{message}</div>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button onClick={onClose} className="btn btn-sm btn-secondary">{tc('cancel')}</button>
          <button onClick={onConfirm}
            className="btn btn-sm"
            style={{
              background: danger ? '#dc2626' : 'var(--accent-primary)',
              color: 'var(--text-inverse)', fontWeight: 600,
            }}>
            {confirmLabel || t('confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function BackupPanel({ vpsId, nodeType, backupEnabled, maxSnapshots = 3, backupRetainDays = 7 }) {
  const [snapshots, setSnapshots] = useState([]);
  const [backups, setBackups] = useState([]);
  const [schedule, setSchedule] = useState(null);
  const [policyInfo, setPolicyInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [showNewSnap, setShowNewSnap] = useState(false);
  const [showNewBackup, setShowNewBackup] = useState(false);
  const { addToast } = useToast();
  const t = useTranslations('backupPanel');

  // Snapshot is permanently unsupported on Virtualizor (LVM block disks, no VZ
  // snapshot API) and backup is not yet wired for VZ or VirtFusion (its own
  // Backup Manager runs in the seller's panel) — so skip the fetches and
  // render an informational note instead of broken Create buttons.
  const isVZ = nodeType === 'VIRTUALIZOR' || nodeType === 'VIRTFUSION';

  const load = useCallback(async () => {
    if (isVZ) { setLoading(false); return; }
    setLoading(true);
    try {
      const [a, b, c, d] = await Promise.all([
        api.get(`/api/buyer/vps/${vpsId}/snapshots`),
        backupEnabled ? api.get(`/api/buyer/vps/${vpsId}/backups`) : Promise.resolve({ backups: [] }),
        backupEnabled ? api.get(`/api/buyer/vps/${vpsId}/backup-schedule`) : Promise.resolve({ schedule: null }),
        api.get(`/api/buyer/vps/${vpsId}/policy`).catch(() => null),
      ]);
      setSnapshots(a.snapshots || []);
      setBackups(b.backups || []);
      setSchedule(c.schedule || null);
      setPolicyInfo(d || null);
    } catch (e) {
      addToast(e.message || t('loadFailed'), 'error');
    } finally {
      setLoading(false);
    }
  }, [vpsId, backupEnabled, addToast, isVZ, t]);

  useEffect(() => { load(); }, [load]);

  // Auto-poll while there are in-flight items
  useEffect(() => {
    const inFlight =
      snapshots.some((s) => ['CREATING', 'DELETING'].includes(s.status)) ||
      backups.some((b) => ['QUEUED', 'RUNNING'].includes(b.status));
    if (!inFlight) return;
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [snapshots, backups, load]);

  async function createSnapshot(form) {
    setActing('new-snap');
    try {
      await api.post(`/api/buyer/vps/${vpsId}/snapshots`, form);
      addToast(t('snapCreated'), 'success');
      setShowNewSnap(false);
      await load();
    } catch (e) {
      addToast(e.message || t('snapFailed'), 'error');
    } finally { setActing(null); }
  }

  async function rollbackSnapshot(sid, name) {
    setActing(sid);
    try {
      await api.post(`/api/buyer/vps/${vpsId}/snapshots/${sid}/rollback`);
      addToast(t('rollbackStarted', { name }), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('rollbackFailed'), 'error');
    } finally { setActing(null); setConfirm(null); }
  }

  async function deleteSnapshot(sid) {
    setActing(sid);
    try {
      await api.delete(`/api/buyer/vps/${vpsId}/snapshots/${sid}`);
      addToast(t('snapDeleted'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('deleteFailed'), 'error');
    } finally { setActing(null); setConfirm(null); }
  }

  async function createBackup(form) {
    setActing('new-backup');
    try {
      await api.post(`/api/buyer/vps/${vpsId}/backups`, form);
      addToast(t('backupStarted'), 'success');
      setShowNewBackup(false);
      await load();
    } catch (e) {
      addToast(e.message || t('backupFailed'), 'error');
    } finally { setActing(null); }
  }

  async function restoreBackup(bid) {
    setActing(bid);
    try {
      await api.post(`/api/buyer/vps/${vpsId}/backups/${bid}/restore`, {});
      addToast(t('restoreStarted'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('restoreFailed'), 'error');
    } finally { setActing(null); setConfirm(null); }
  }

  async function deleteBackup(bid) {
    setActing(bid);
    try {
      await api.delete(`/api/buyer/vps/${vpsId}/backups/${bid}`);
      addToast(t('backupDeleted'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('deleteFailed'), 'error');
    } finally { setActing(null); setConfirm(null); }
  }

  async function saveSchedule(form) {
    setActing('schedule');
    try {
      await api.put(`/api/buyer/vps/${vpsId}/backup-schedule`, form);
      addToast(t('scheduleSaved'), 'success');
      await load();
    } catch (e) {
      addToast(e.message || t('scheduleFailed'), 'error');
    } finally { setActing(null); }
  }

  if (loading) {
    return <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>{t('loading')}</div>;
  }

  const activeSnaps = snapshots.filter((s) => !s.deletedAt && s.status !== 'FAILED');
  const snapUsage = activeSnaps.length;

  // Virtualizor: hide the snapshot/backup controls (unsupported / not yet
  // available) and show a short explanation instead of broken Create buttons.
  if (isVZ) {
    return (
      <div style={{
        padding: 16, background: 'var(--bg-primary)', border: '1px solid var(--border-color)',
        borderRadius: 10, fontSize: 13, color: 'var(--text-muted-strong)',
        display: 'flex', alignItems: 'flex-start', gap: 10,
      }}>
        <Camera size={18} color="#94a3b8" style={{ flexShrink: 0, marginTop: 1 }} />
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>
            {t('vzTitle')}
          </div>
          {t.rich('vzBody', { c: (ch) => <code>{ch}</code> })}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Policy Trust Badge */}
      {policyInfo?.policy && (
        <PolicyBadge info={policyInfo} />
      )}

      {/* Two-column: Snapshots + Backups */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 20 }}>

        {/* === Snapshots === */}
        <div style={{ background: 'var(--bg-card, #ffffff)', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: 16, padding: 24, boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: 'color-mix(in srgb, var(--accent-primary) 12%, var(--bg-card))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Camera size={18} color="var(--accent-primary)" />
              </div>
              <h4 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>Snapshots</h4>
              <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
                {snapUsage}/{maxSnapshots} slot
              </span>
            </div>
            <button
              onClick={() => setShowNewSnap(true)}
              disabled={snapUsage >= maxSnapshots}
              className="btn"
              style={{
                background: 'var(--accent-primary-dark)', color: '#ffffff', padding: '7px 16px', borderRadius: 12,
                fontWeight: 600, fontSize: 13, border: 0, boxShadow: '0 1px 2px 0 rgba(249, 115, 22, 0.25)',
                cursor: snapUsage >= maxSnapshots ? 'not-allowed' : 'pointer',
                opacity: snapUsage >= maxSnapshots ? 0.5 : 1,
                display: 'inline-flex', alignItems: 'center', gap: 6, transition: 'all 0.15s ease',
              }}>
              <Plus size={14} /> {t('create')}
            </button>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 16, lineHeight: 1.5 }}>
            {t('snapDesc')}
          </div>
          {snapshots.length === 0 ? (
            <div style={{
              border: '2px dashed var(--border-color, #e2e8f0)',
              borderRadius: 16,
              padding: '36px 20px',
              textAlign: 'center',
              background: 'color-mix(in srgb, var(--bg-secondary, #f8fafc) 50%, var(--bg-card, #ffffff))',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: 4,
            }}>
              <Camera size={38} color="#94a3b8" style={{ marginBottom: 12 }} />
              <h4 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 4px' }}>
                {t('noSnapshots')}
              </h4>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {snapshots.filter((s) => !s.deletedAt).map((s) => (
                <div key={s.id} style={{
                  padding: 10, background: 'var(--bg-primary)', borderRadius: 6, border: '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: 13, overflowWrap: 'anywhere', minWidth: 0 }}>
                      {s.name}
                    </span>
                    <StatusBadge status={s.status} />
                  </div>
                  {s.description && (
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{s.description}</div>
                  )}
                  <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>
                    {new Date(s.createdAt).toLocaleString('id-ID')}
                  </div>
                  {s.errorMsg && (
                    <div style={{ fontSize: 11, color: 'var(--tw-red-600)', marginTop: 4 }}>⚠ {s.errorMsg}</div>
                  )}
                  {s.status === 'READY' && (
                    <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
                      <button
                        onClick={() => setConfirm({
                          kind: 'rollback', target: s,
                          run: () => rollbackSnapshot(s.id, s.name),
                        })}
                        disabled={!!acting}
                        className="btn btn-sm"
                        style={{ background: '#f59e0b', color: 'var(--text-inverse)', fontSize: 11, padding: '3px 8px' }}>
                        <RotateCcw size={10} /> Rollback
                      </button>
                      <button
                        onClick={() => setConfirm({
                          kind: 'delete-snap', target: s,
                          run: () => deleteSnapshot(s.id),
                        })}
                        disabled={!!acting}
                        className="btn btn-sm"
                        style={{ background: '#ef4444', color: 'var(--text-inverse)', fontSize: 11, padding: '3px 8px' }}>
                        <Trash2 size={10} /> {t('delete')}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* === Backups === */}
        <div style={{ background: 'var(--bg-card, #ffffff)', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: 16, padding: 24, boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: 'color-mix(in srgb, #3b82f6 12%, var(--bg-card))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <HardDriveDownload size={18} color="#3b82f6" />
              </div>
              <h4 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>Backups</h4>
              <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
                {t('retainDays', { n: backupRetainDays })}
              </span>
            </div>
            {backupEnabled && (
              <button onClick={() => setShowNewBackup(true)}
                disabled={!!acting}
                className="btn"
                style={{ background: '#2563eb', color: '#ffffff', padding: '7px 16px', borderRadius: 12, fontWeight: 600, fontSize: 13, border: 0, boxShadow: '0 1px 2px 0 rgba(37, 99, 235, 0.25)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, transition: 'all 0.15s ease' }}>
                <Plus size={14} /> Backup
              </button>
            )}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 16, lineHeight: 1.5 }}>
            {t('backupDesc')}
          </div>
          {!backupEnabled ? (
            <div style={{
              padding: '14px 16px', background: 'var(--tw-amber-50)', borderRadius: 12, border: '1px solid var(--tw-amber-200)',
              color: 'var(--tw-amber-800)', fontSize: 13, display: 'flex', gap: 10, alignItems: 'flex-start', lineHeight: 1.5, marginTop: 4,
            }}>
              <Info size={16} color="var(--tw-amber-700)" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>{t('noBackupFeature')}</div>
            </div>
          ) : backups.length === 0 ? (
            <div style={{
              border: '2px dashed var(--border-color, #e2e8f0)',
              borderRadius: 16,
              padding: '36px 20px',
              textAlign: 'center',
              background: 'color-mix(in srgb, var(--bg-secondary, #f8fafc) 50%, var(--bg-card, #ffffff))',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: 4,
            }}>
              <HardDriveDownload size={38} color="#94a3b8" style={{ marginBottom: 12 }} />
              <h4 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 4px' }}>
                {t('noBackups')}
              </h4>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {backups.map((b) => (
                <div key={b.id} style={{
                  padding: 10, background: 'var(--bg-primary)', borderRadius: 6, border: '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: 12, overflowWrap: 'anywhere', minWidth: 0 }}>
                      {b.name}
                    </span>
                    <StatusBadge status={b.status} />
                    {b.tier && (
                      <span style={{
                        padding: '1px 6px', fontSize: 9, fontWeight: 700,
                        borderRadius: 4, textTransform: 'uppercase',
                        background: b.tier === 'hot' ? 'var(--tw-amber-100)' : b.tier === 'warm' ? 'var(--tw-blue-100)' : 'var(--tw-purple-100)',
                        color: b.tier === 'hot' ? 'var(--tw-amber-800)' : b.tier === 'warm' ? 'var(--tw-blue-700)' : 'var(--tw-violet-600)',
                      }}>{b.tier}</span>
                    )}
                    {b.trigger !== 'MANUAL' && (
                      <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>· {b.trigger.toLowerCase()}</span>
                    )}
                  </div>
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>
                    {new Date(b.createdAt).toLocaleString('id-ID')}
                    {b.sizeBytes && ` · ${fmtBytes(b.sizeBytes)}`}
                  </div>
                  {b.retainUntil && b.status === 'READY' && (
                    <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>
                      {t('autoDelete', { date: new Date(b.retainUntil).toLocaleDateString('id-ID') })}
                    </div>
                  )}
                  {b.errorMsg && (
                    <div style={{ fontSize: 11, color: 'var(--tw-red-600)', marginTop: 4 }}>⚠ {b.errorMsg}</div>
                  )}
                  {b.status === 'READY' && (
                    <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
                      <button
                        onClick={() => setConfirm({
                          kind: 'restore', target: b,
                          run: () => restoreBackup(b.id),
                        })}
                        disabled={!!acting}
                        className="btn btn-sm"
                        style={{ background: '#f59e0b', color: 'var(--text-inverse)', fontSize: 11, padding: '3px 8px' }}>
                        <RotateCcw size={10} /> Restore
                      </button>
                      <button
                        onClick={() => setConfirm({
                          kind: 'delete-backup', target: b,
                          run: () => deleteBackup(b.id),
                        })}
                        disabled={!!acting}
                        className="btn btn-sm"
                        style={{ background: '#ef4444', color: 'var(--text-inverse)', fontSize: 11, padding: '3px 8px' }}>
                        <Trash2 size={10} /> {t('delete')}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Schedule editor */}
      {backupEnabled && (
        <div style={{ background: 'var(--bg-card, #ffffff)', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: 16, padding: 24, boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Calendar size={18} color="#8b5cf6" />
            <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>{t('scheduleTitle')}</h4>
          </div>
          <ScheduleEditor
            schedule={schedule}
            onSave={saveSchedule}
            disabled={!!acting}
            defaultRetainCount={Math.max(1, Math.floor(backupRetainDays / 2))}
          />
        </div>
      )}

      {/* === New Snapshot modal === */}
      <NewSnapshotModal
        open={showNewSnap}
        onClose={() => setShowNewSnap(false)}
        onSubmit={createSnapshot}
        loading={acting === 'new-snap'}
      />
      <NewBackupModal
        open={showNewBackup}
        onClose={() => setShowNewBackup(false)}
        onSubmit={createBackup}
        loading={acting === 'new-backup'}
      />

      {/* === Confirm modal === */}
      <ConfirmModal
        open={!!confirm}
        title={
          confirm?.kind === 'rollback' ? t('cRollbackTitle')
          : confirm?.kind === 'restore' ? t('cRestoreTitle')
          : confirm?.kind === 'delete-snap' ? t('cDelSnapTitle')
          : t('cDelBackupTitle')
        }
        message={
          confirm?.kind === 'rollback' ?
            t('cRollbackMsg', { name: confirm?.target?.name ?? '' })
          : confirm?.kind === 'restore' ?
            t('cRestoreMsg', { name: confirm?.target?.name ?? '' })
          : confirm?.kind === 'delete-snap' ?
            t('cDelSnapMsg', { name: confirm?.target?.name ?? '' })
          : t('cDelBackupMsg', { name: confirm?.target?.name ?? '' })
        }
        confirmLabel={
          confirm?.kind === 'rollback' ? 'Rollback'
          : confirm?.kind === 'restore' ? 'Restore'
          : t('delete')
        }
        danger
        onConfirm={() => confirm?.run?.()}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function NewSnapshotModal({ open, onClose, onSubmit, loading }) {
  const t = useTranslations('backupPanel');
  const tc = useTranslations('common');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [includeRam, setIncludeRam] = useState(false);

  useEffect(() => {
    if (open) {
      setName(`snap_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`);
      setDescription(''); setIncludeRam(false);
    }
  }, [open]);

  if (!open) return null;
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
    }}>
      <EscapeToClose onClose={onClose} />
      <form onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onSubmit({ name, description, includeRam }); }}
        style={{
          background: 'var(--bg-card)', borderRadius: 12, padding: 24,
          maxWidth: 460, width: '90%', boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
        }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>{t('newSnapTitle')}</h3>
          <button type="button" onClick={onClose} aria-label={tc('close')} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>
        <label style={{ fontSize: 12, fontWeight: 600 }}>{t('snapNameLabel')}</label>
        <input value={name} onChange={(e) => setName(e.target.value)}
          required maxLength={40} pattern="^[A-Za-z][A-Za-z0-9_]*$"
          className="input" style={{ width: '100%', marginBottom: 12, fontFamily: 'var(--font-mono)' }} />
        <label style={{ fontSize: 12, fontWeight: 600 }}>{t('descOptional')}</label>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)}
          maxLength={200} rows={2}
          className="input" style={{ width: '100%', marginBottom: 12 }} />
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, marginBottom: 16 }}>
          <input type="checkbox" checked={includeRam} onChange={(e) => setIncludeRam(e.target.checked)} />
          {t('includeRam')}
        </label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" onClick={onClose} className="btn btn-sm btn-secondary">{tc('cancel')}</button>
          <button type="submit" disabled={loading} className="btn btn-sm"
            style={{ background: 'var(--accent-primary)', color: 'var(--text-inverse)' }}>
            {loading ? <Loader2 size={12} className="spin" /> : <Camera size={12} />} {t('create')}
          </button>
        </div>
      </form>
    </div>
  );
}

function NewBackupModal({ open, onClose, onSubmit, loading }) {
  const t = useTranslations('backupPanel');
  const tc = useTranslations('common');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState('SNAPSHOT');

  useEffect(() => {
    if (open) {
      setName(`manual-${new Date().toISOString().slice(0, 10)}`);
      setDescription(''); setMode('SNAPSHOT');
    }
  }, [open]);

  if (!open) return null;
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
    }}>
      <EscapeToClose onClose={onClose} />
      <form onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onSubmit({ name, description, mode }); }}
        style={{
          background: 'var(--bg-card)', borderRadius: 12, padding: 24,
          maxWidth: 460, width: '90%', boxShadow: '0 20px 50px rgba(0,0,0,0.2)',
        }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>{t('newBackupTitle')}</h3>
          <button type="button" onClick={onClose} aria-label={tc('close')} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>
        <label style={{ fontSize: 12, fontWeight: 600 }}>{t('name')}</label>
        <input value={name} onChange={(e) => setName(e.target.value)}
          required maxLength={60}
          className="input" style={{ width: '100%', marginBottom: 12 }} />
        <label style={{ fontSize: 12, fontWeight: 600 }}>{t('mode')}</label>
        <select value={mode} onChange={(e) => setMode(e.target.value)}
          className="input" style={{ width: '100%', marginBottom: 12 }}>
          <option value="SNAPSHOT">{t('modeSnapshot')}</option>
          <option value="SUSPEND">{t('modeSuspend')}</option>
          <option value="STOP">{t('modeStop')}</option>
        </select>
        <label style={{ fontSize: 12, fontWeight: 600 }}>{t('descOptional')}</label>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)}
          maxLength={200} rows={2}
          className="input" style={{ width: '100%', marginBottom: 16 }} />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" onClick={onClose} className="btn btn-sm btn-secondary">{tc('cancel')}</button>
          <button type="submit" disabled={loading} className="btn btn-sm"
            style={{ background: '#3b82f6', color: 'var(--text-inverse)' }}>
            {loading ? <Loader2 size={12} className="spin" /> : <Play size={12} />} {t('startBackup')}
          </button>
        </div>
      </form>
    </div>
  );
}

function ScheduleEditor({ schedule, onSave, disabled, defaultRetainCount }) {
  const t = useTranslations('backupPanel');
  const [enabled, setEnabled] = useState(schedule?.enabled ?? false);
  const [frequency, setFrequency] = useState(schedule?.frequency || 'daily');
  const [hourUtc, setHourUtc] = useState(schedule?.hourUtc ?? 2);
  const [dayOfWeek, setDayOfWeek] = useState(schedule?.dayOfWeek ?? 0);
  const [dayOfMonth, setDayOfMonth] = useState(schedule?.dayOfMonth ?? 1);
  const [retainCount, setRetainCount] = useState(schedule?.retainCount ?? defaultRetainCount);
  const [mode, setMode] = useState(schedule?.mode || 'SNAPSHOT');

  useEffect(() => {
    if (schedule) {
      setEnabled(schedule.enabled);
      setFrequency(schedule.frequency);
      setHourUtc(schedule.hourUtc);
      setDayOfWeek(schedule.dayOfWeek ?? 0);
      setDayOfMonth(schedule.dayOfMonth ?? 1);
      setRetainCount(schedule.retainCount);
      setMode(schedule.mode);
    }
  }, [schedule]);

  return (
    <div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        <span style={{ fontSize: 13, fontWeight: 600 }}>{t('enableAuto')}</span>
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: 8 }}>
        <div>
          <label style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('frequency')}</label>
          <select value={frequency} onChange={(e) => setFrequency(e.target.value)} className="input">
            <option value="daily">{t('daily')}</option>
            <option value="weekly">{t('weekly')}</option>
            <option value="monthly">{t('monthly')}</option>
          </select>
        </div>
        <div>
          <label style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('hourUtc')}</label>
          <select value={hourUtc} onChange={(e) => setHourUtc(+e.target.value)} className="input">
            {Array.from({ length: 24 }, (_, i) => (
              <option key={i} value={i}>{String(i).padStart(2, '0')}:00</option>
            ))}
          </select>
        </div>
        {frequency === 'weekly' && (
          <div>
            <label style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('day')}</label>
            <select value={dayOfWeek} onChange={(e) => setDayOfWeek(+e.target.value)} className="input">
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <option key={i} value={i}>{t(`dow${i}`)}</option>
              ))}
            </select>
          </div>
        )}
        {frequency === 'monthly' && (
          <div>
            <label style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('dayOfMonth')}</label>
            <select value={dayOfMonth} onChange={(e) => setDayOfMonth(+e.target.value)} className="input">
              {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('retainCount')}</label>
          <input type="number" min={1} max={30} value={retainCount}
            onChange={(e) => setRetainCount(+e.target.value)} className="input" />
        </div>
        <div>
          <label style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('mode')}</label>
          <select value={mode} onChange={(e) => setMode(e.target.value)} className="input">
            <option value="SNAPSHOT">Snapshot</option>
            <option value="SUSPEND">Suspend</option>
            <option value="STOP">Stop</option>
          </select>
        </div>
      </div>

      {schedule?.nextRunAt && enabled && (
        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 10 }}>
          <Clock size={11} style={{ display: 'inline', marginRight: 4 }} />
          {t('nextBackup', { date: new Date(schedule.nextRunAt).toLocaleString('id-ID') })}
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <button
          onClick={() => onSave({
            enabled, frequency, hourUtc, dayOfWeek, dayOfMonth, retainCount, mode,
          })}
          disabled={disabled}
          className="btn btn-sm"
          style={{ background: '#8b5cf6', color: 'var(--text-inverse)', fontWeight: 600 }}>
          {disabled ? t('saving') : t('saveSchedule')}
        </button>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .spin { animation: spin 1s linear infinite; }
      `}</style>
    </div>
  );
}

function PolicyBadge({ info }) {
  const t = useTranslations('backupPanel');
  const p = info.policy;
  const ok = info.compliance?.compliant !== false;
  const color = p.badgeColor || '#0d9488';

  return (
    <div style={{
      padding: 12, borderRadius: 10,
      background: `linear-gradient(135deg, ${color}11, ${color}05)`,
      border: `1px solid color-mix(in srgb, ${color} 20%, transparent)`,
      display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
    }}>
      <Shield size={28} color={color} style={{ flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 'min(200px, 100%)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 700, fontSize: 14, color }}>
            {t('protectedBy', { name: p.name })}
          </span>
          {ok ? (
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 3,
              padding: '2px 8px', fontSize: 10, fontWeight: 600, borderRadius: 999,
              background: 'var(--tw-emerald-100)', color: 'var(--tw-emerald-800)',
            }}>
              <CheckCircle2 size={10} /> {t('compliant')}
            </span>
          ) : (
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 3,
              padding: '2px 8px', fontSize: 10, fontWeight: 600, borderRadius: 999,
              background: 'var(--tw-red-100)', color: 'var(--tw-red-800)',
            }}>
              <AlertTriangle size={10} /> {t('actionNeeded')}
            </span>
          )}
        </div>
        <div style={{ fontSize: 12, color: 'var(--tw-slate-600)', marginTop: 4 }}>
          {p.minFrequency === 'daily' ? t('polDaily') : p.minFrequency === 'weekly' ? t('polWeekly') : t('polMonthly')}
          {' · '}{t('polMinSlots', { n: p.minRetainCount })}
          {' · '}{t('retainDays', { n: p.minRetainDays })}
        </div>
        {info.compliance && !ok && info.compliance.reasons?.length > 0 && (
          <ul style={{ margin: '6px 0 0 18px', padding: 0, fontSize: 11, color: 'var(--tw-red-800)' }}>
            {info.compliance.reasons.map((r, i) => (
              <li key={i}>{r.message}</li>
            ))}
          </ul>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--tw-slate-600)' }}>
        <Layers size={12} />
        <span style={{ padding: '2px 6px', background: 'var(--tw-amber-100)', color: 'var(--tw-amber-800)', borderRadius: 4, fontWeight: 600 }}>Hot</span>
        {p.hotTierDays > 0 && (
          <>
            <span style={{ color: '#94a3b8' }}>→</span>
            <span style={{ padding: '2px 6px', background: 'var(--tw-blue-100)', color: 'var(--tw-blue-700)', borderRadius: 4, fontWeight: 600 }}>Warm</span>
          </>
        )}
        {p.warmTierDays > 0 && p.warmTierDays > p.hotTierDays && (
          <>
            <span style={{ color: '#94a3b8' }}>→</span>
            <span style={{ padding: '2px 6px', background: 'var(--tw-purple-100)', color: 'var(--tw-violet-600)', borderRadius: 4, fontWeight: 600 }}>Cold</span>
          </>
        )}
      </div>
    </div>
  );
}
