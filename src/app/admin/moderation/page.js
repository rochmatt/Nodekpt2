'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Shield, ListChecks, AlertTriangle, FlaskConical, CheckCircle2, ScrollText, ShieldOff,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import RulesTab from './RulesTab';
import QueueTab from './QueueTab';
import StrikesTab from './StrikesTab';
import TestTab from './TestTab';
import WhitelistTab from './WhitelistTab';
import LogsTab from './LogsTab';

const TABS = [
  { key: 'rules',     label: 'Rules',      Icon: ListChecks },
  { key: 'queue',     label: 'Queue',      Icon: AlertTriangle },
  { key: 'strikes',   label: 'Strikes',    Icon: ShieldOff },
  { key: 'whitelist', label: 'Whitelist',  Icon: CheckCircle2 },
  { key: 'logs',      label: 'Logs',       Icon: ScrollText },
  { key: 'test',      label: 'Test',       Icon: FlaskConical },
];

function ModerationInner() {
  const sp = useSearchParams();
  const initialTab = TABS.find((t) => t.key === sp.get('tab')) ? sp.get('tab') : 'rules';
  const [tab, setTab] = useState(initialTab);
  const [status, setStatus] = useState(null);
  const { addToast } = useToast();

  const loadStatus = useCallback(async () => {
    try {
      const r = await api.get('/api/admin/moderation/status');
      setStatus(r.engine);
    } catch (e) {
      addToast(e.message || 'Gagal memuat status', 'error');
    }
  }, [addToast]);

  useEffect(() => { loadStatus(); }, [loadStatus]);

  async function reloadEngine() {
    try {
      await api.post('/api/admin/moderation/reload', {});
      addToast('Engine reloaded', 'success');
      await loadStatus();
    } catch (e) { addToast(e.message || 'Reload gagal', 'error'); }
  }

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}><Shield size={20} style={{ verticalAlign: -3, marginRight: 6 }} /> Content Moderation</h1>
        <p className={styles.pageSubtitle}>Kelola rule kata kotor, anti-kontak, queue review, dan strike user.</p>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          Engine: <strong style={{ color: status ? '#15803d' : '#dc2626' }}>{status ? `${status.ruleCount} rule, ${status.whitelistCount} whitelist` : 'unknown'}</strong>
          {status?.loadedAt ? <span> · loaded {new Date(status.loadedAt).toLocaleTimeString('id-ID')}</span> : null}
        </div>
        <button className="btn btn-sm" onClick={reloadEngine} style={{ marginLeft: 'auto' }}>
          Reload engine
        </button>
      </div>

      <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--border)', marginBottom: 16, flexWrap: 'wrap' }}>
        {TABS.map(({ key, label, Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className="btn btn-sm"
            style={{
              borderRadius: '7px 7px 0 0',
              borderBottom: tab === key ? '2px solid #0d9488' : '2px solid transparent',
              background: tab === key ? '#f0fdfa' : 'transparent',
              color: tab === key ? '#0d9488' : 'var(--text-secondary)',
              fontWeight: tab === key ? 700 : 500,
            }}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {tab === 'rules'     && <RulesTab />}
      {tab === 'queue'     && <QueueTab />}
      {tab === 'strikes'   && <StrikesTab />}
      {tab === 'whitelist' && <WhitelistTab />}
      {tab === 'logs'      && <LogsTab />}
      {tab === 'test'      && <TestTab />}
    </>
  );
}

export default function ModerationPage() {
  return (
    <Suspense fallback={<div className="spinner" />}>
      <ModerationInner />
    </Suspense>
  );
}
