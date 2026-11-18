'use client';

import { useState } from 'react';
import { Camera, Plus, RotateCcw, Trash2, AlertTriangle, Loader2, HardDrive } from 'lucide-react';
import { useToast } from '../../../../components/Toast';
import d from '../detail.module.css';

export default function VpsSnapshotsTab({ vps, onActivity }) {
  const { addToast } = useToast();
  const maxQuota = vps?.order?.package?.maxSnapshots ?? 3;

  const [snapshots, setSnapshots] = useState([
    {
      id: 'snap-initial-1',
      name: 'pre-nginx-tls',
      note: 'Clean baseline before Nginx TLS update',
      sizeGb: 4.2,
      status: 'READY',
      createdAt: '2026-11-14T08:00:00Z',
    },
  ]);

  const [snapName, setSnapName] = useState('');
  const [snapNote, setSnapNote] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null); // { kind: 'restore' | 'delete', snap }

  const usedCount = snapshots.length;
  const quotaPct = Math.min(100, Math.round((usedCount / maxQuota) * 100));

  function handleCreate(e) {
    e.preventDefault();
    if (usedCount >= maxQuota) {
      addToast(`Snapshot limit reached (${usedCount}/${maxQuota})`, 'error');
      return;
    }
    const cleanName = (snapName.trim() || `snap-${new Date().toISOString().slice(0, 10)}`).replace(/\s+/g, '-');
    const newId = `snap-${Date.now()}`;
    const newItem = {
      id: newId,
      name: cleanName,
      note: snapNote.trim() || 'Manual point-in-time snapshot',
      sizeGb: Number((3.6 + Math.random() * 1.4).toFixed(1)),
      status: 'CREATING',
      createdAt: new Date().toISOString(),
    };

    setCreating(true);
    setSnapshots((prev) => [newItem, ...prev]);
    setSnapName('');
    setSnapNote('');
    addToast(`Creating snapshot "${cleanName}"...`, 'info');

    setTimeout(() => {
      setSnapshots((prev) => prev.map((s) => (s.id === newId ? { ...s, status: 'READY' } : s)));
      setCreating(false);
      addToast(`Snapshot "${cleanName}" created successfully`, 'success');
      onActivity?.(`Snapshot Created (${cleanName})`);
    }, 1200);
  }

  function confirmAction() {
    if (!confirmModal) return;
    const { kind, snap } = confirmModal;
    setConfirmModal(null);

    if (kind === 'restore') {
      addToast(`Restoring ${vps?.hostname || 'server'} from snapshot "${snap.name}"...`, 'info');
      setTimeout(() => {
        addToast(`Snapshot "${snap.name}" restored successfully`, 'success');
        onActivity?.(`Snapshot Restored (${snap.name})`);
      }, 1000);
    } else if (kind === 'delete') {
      setSnapshots((prev) => prev.filter((s) => s.id !== snap.id));
      addToast(`Snapshot "${snap.name}" deleted`, 'info');
      onActivity?.(`Snapshot Deleted (${snap.name})`);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Quota & Create Form */}
      <section className={d.card}>
        <div className={d.cardHeader}>
          <div>
            <h2 className={d.cardTitle}>
              <Camera size={16} color="#10B981" />
              <span>Instant Snapshots</span>
            </h2>
            <p className={d.cardSub}>Capture point-in-time disk states before updates or configuration changes.</p>
          </div>
          <span className={usedCount >= maxQuota ? d.tagWarn : d.tagOk}>
            {usedCount} / {maxQuota} Snapshots Used
          </span>
        </div>

        {/* Quota Progress */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ height: 6, borderRadius: 999, background: '#0f1318', border: '1px solid #262C36', overflow: 'hidden' }}>
            <div style={{ width: `${quotaPct}%`, height: '100%', background: usedCount >= maxQuota ? '#F59E0B' : '#10B981', transition: 'width 220ms ease' }} />
          </div>
        </div>

        {/* Inline Create Form */}
        <form
          onSubmit={handleCreate}
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(180px, 1.2fr) minmax(180px, 1.5fr) auto',
            gap: 10,
            alignItems: 'end',
            padding: 14,
            background: '#0f1318',
            border: '1px solid #262C36',
            borderRadius: 8,
          }}
        >
          <div>
            <label className={d.fieldLabel}>Snapshot Name</label>
            <input
              type="text"
              className={`${d.inputDark} ${d.mono}`}
              value={snapName}
              onChange={(e) => setSnapName(e.target.value)}
              placeholder="e.g. before-db-migration"
              disabled={usedCount >= maxQuota || creating}
            />
          </div>
          <div>
            <label className={d.fieldLabel}>Description (Optional)</label>
            <input
              type="text"
              className={d.inputDark}
              value={snapNote}
              onChange={(e) => setSnapNote(e.target.value)}
              placeholder="Pre-deployment backup point"
              disabled={usedCount >= maxQuota || creating}
            />
          </div>
          <button
            type="submit"
            className={d.btnPrimaryDark}
            disabled={usedCount >= maxQuota || creating}
          >
            {creating ? <Loader2 size={14} className={d.spin} /> : <Plus size={15} />}
            <span>Create Snapshot</span>
          </button>
        </form>
      </section>

      {/* Snapshots List */}
      <section className={d.card}>
        <div className={d.cardHeader}>
          <h3 className={d.cardTitle}>Saved Snapshots</h3>
        </div>

        {snapshots.length === 0 ? (
          <div className={d.emptyCard} style={{ padding: '32px 16px' }}>
            <Camera size={28} color="#6E7681" />
            <div style={{ fontSize: 14, fontWeight: 600 }}>No snapshots created yet</div>
            <div style={{ fontSize: 12.5, color: '#8B949E' }}>Create a snapshot above to protect your server state.</div>
          </div>
        ) : (
          <div className={d.tableWrap}>
            <table className={d.tableDark}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Status</th>
                  <th>Size</th>
                  <th>Created</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((snap) => (
                  <tr key={snap.id}>
                    <td>
                      <div className={d.mono} style={{ fontWeight: 600, color: '#F0F6FC' }}>{snap.name}</div>
                      {snap.note && <div style={{ fontSize: 11.5, color: '#8B949E', marginTop: 2 }}>{snap.note}</div>}
                    </td>
                    <td>
                      {snap.status === 'CREATING' ? (
                        <span className={d.tagWarn}>
                          <Loader2 size={11} className={d.spin} /> Creating...
                        </span>
                      ) : (
                        <span className={d.tagOk}>Ready</span>
                      )}
                    </td>
                    <td className={d.mono} style={{ color: '#C9D1D9' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <HardDrive size={12} color="#6E7681" /> {snap.sizeGb} GB
                      </span>
                    </td>
                    <td style={{ color: '#8B949E', fontSize: 12.5 }}>
                      {new Date(snap.createdAt).toLocaleString('en-GB')}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: 8 }}>
                        <button
                          type="button"
                          className={`${d.btnOutlineDark} ${d.btnSm}`}
                          disabled={snap.status !== 'READY'}
                          onClick={() => setConfirmModal({ kind: 'restore', snap })}
                        >
                          <RotateCcw size={12} color="#F59E0B" />
                          <span>Restore</span>
                        </button>
                        <button
                          type="button"
                          className={d.iconBtnDanger}
                          disabled={snap.status !== 'READY'}
                          onClick={() => setConfirmModal({ kind: 'delete', snap })}
                          title="Delete snapshot"
                          aria-label={`Delete snapshot ${snap.name}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Restore / Delete Confirmation Modal */}
      {confirmModal && (
        <div className={d.modalBackdrop} onClick={() => setConfirmModal(null)}>
          <div className={d.modalPanel} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className={d.modalHeader}>
              <div className={confirmModal.kind === 'delete' ? d.modalIconDanger : d.modalIconAmber}>
                <AlertTriangle size={18} />
              </div>
              <h3 className={d.modalTitle}>
                {confirmModal.kind === 'restore' ? 'Restore Snapshot?' : 'Delete Snapshot?'}
              </h3>
            </div>
            <p className={d.modalBody}>
              {confirmModal.kind === 'restore'
                ? <>Rolling back to <strong className={d.mono} style={{ color: '#F0F6FC' }}>{confirmModal.snap.name}</strong> will revert the server disk to its exact state from {new Date(confirmModal.snap.createdAt).toLocaleString('en-GB')}. Changes made after this snapshot will be lost.</>
                : <>Permanently delete snapshot <strong className={d.mono} style={{ color: '#F0F6FC' }}>{confirmModal.snap.name}</strong> ({confirmModal.snap.sizeGb} GB)? This frees 1 snapshot slot immediately.</>}
            </p>
            <div className={d.modalFooter}>
              <button type="button" className={d.btnOutlineDark} onClick={() => setConfirmModal(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={confirmModal.kind === 'delete' ? d.btnDangerDark : d.btnPrimaryDark}
                onClick={confirmAction}
              >
                {confirmModal.kind === 'restore' ? 'Confirm Restore' : 'Delete Snapshot'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
