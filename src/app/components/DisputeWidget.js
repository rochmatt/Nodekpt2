'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Scale, AlertTriangle, Clock, CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api';
import { StatusBadge, ReasonChip } from './disputeUtil';
import styles from './dashboard.module.css';

/**
 * Live dispute mediation widget for /admin dashboard.
 *
 * Surfaces three numbers the on-duty mediator cares about:
 *   - Tunggu Admin: must act, queue depth
 *   - SLA risk: idle 5+ days, will auto-escalate within 2 days
 *   - Resolved 30d: throughput
 * Plus the top 5 AWAITING_ADMIN disputes inline so the admin can claim
 * without leaving the dashboard.
 */
export default function DisputeWidget() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/admin/disputes/stats')
      .then((r) => setData(r.stats))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className={styles.card}>
        <div className={styles.loading}><div className="spinner" /></div>
      </div>
    );
  }
  if (!data) return null;

  const counts = data.statusCounts || {};
  const awaitingAdmin = counts.AWAITING_ADMIN || 0;
  const urgent = awaitingAdmin > 0 || data.slaRisk > 0;

  return (
    <div className={styles.card} style={{
      borderLeft: `4px solid ${urgent ? '#dc2626' : '#0d9488'}`,
      marginTop: '1.5rem',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <h3 className={styles.cardTitle} style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Scale size={18} strokeWidth={1.8} /> Mediasi Sengketa
        </h3>
        <Link href="/admin/disputes" className="btn btn-secondary btn-sm">
          Lihat Semua →
        </Link>
      </div>

      {/* Top metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 16 }}>
        <Metric
          Icon={AlertTriangle}
          color={awaitingAdmin > 0 ? '#dc2626' : '#94a3b8'}
          value={awaitingAdmin}
          label="Tunggu Admin"
          href="/admin/disputes?status=AWAITING_ADMIN"
          urgent={awaitingAdmin > 0}
        />
        <Metric
          Icon={Clock}
          color={data.slaRisk > 0 ? '#f59e0b' : '#94a3b8'}
          value={data.slaRisk}
          label="SLA Risk (≥5d)"
          tooltip="Sengketa idle 5+ hari — akan auto-escalate dalam ≤2 hari"
          urgent={data.slaRisk > 0}
        />
        <Metric
          Icon={CheckCircle2}
          color="#0d9488"
          value={data.resolved30d}
          label="Resolved (30d)"
          tooltip="Throughput mediasi 30 hari terakhir"
        />
        <Metric
          Icon={Scale}
          color="#6366f1"
          value={data.recent7d}
          label="Baru (7d)"
          tooltip="Sengketa baru dibuka 7 hari terakhir"
        />
      </div>

      {/* Per-status pills */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
        {[
          ['OPEN', 'Baru'],
          ['AWAITING_BUYER', 'Tunggu Buyer'],
          ['AWAITING_SELLER', 'Tunggu Seller'],
          ['AWAITING_ADMIN', 'Tunggu Admin'],
          ['RESOLVED_BUYER', 'Buyer Menang'],
          ['RESOLVED_SELLER', 'Seller Menang'],
          ['RESOLVED_PARTIAL', 'Partial'],
          ['RESOLVED_TIMEOUT', 'Timeout'],
          ['CANCELLED', 'Cancelled'],
        ].map(([key, label]) => {
          const n = counts[key] || 0;
          if (n === 0) return null;
          return (
            <Link
              key={key}
              href={`/admin/disputes?status=${key}`}
              style={{
                padding: '4px 10px', fontSize: 11, fontWeight: 600,
                borderRadius: 999, background: '#f1f5f9', color: '#475569',
                textDecoration: 'none',
                border: '1px solid #e2e8f0',
              }}>
              {label} <strong style={{ color: '#0f172a' }}>{n}</strong>
            </Link>
          );
        })}
        {Object.keys(counts).length === 0 && (
          <span style={{ color: '#94a3b8', fontSize: 13 }}>Belum ada sengketa.</span>
        )}
      </div>

      {/* Top 5 awaiting admin */}
      {data.recentAwaitingAdmin?.length > 0 && (
        <div>
          <div style={{
            fontSize: 12, fontWeight: 600, color: '#64748b',
            textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8,
          }}>
            Antrian Mediasi
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {data.recentAwaitingAdmin.map((d) => (
              <Link
                key={d.id}
                href={`/admin/disputes/${d.id}`}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '8px 12px', borderRadius: 8,
                  background: '#fef2f2', border: '1px solid #fecaca',
                  textDecoration: 'none', color: 'inherit',
                  gap: 10, flexWrap: 'wrap',
                }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: 13 }}>
                    {d.disputeNumber || d.id.slice(0, 8)}
                  </span>
                  <ReasonChip reason={d.reason} />
                  <span style={{ fontSize: 11, color: '#94a3b8' }}>
                    {d.order?.buyer?.name} vs {d.order?.seller?.storeName}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: '#64748b' }}>
                    {new Date(d.lastActivityAt).toLocaleDateString('id-ID')}
                  </span>
                  <StatusBadge status={d.status} />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({ Icon, color, value, label, href, urgent, tooltip }) {
  const inner = (
    <div
      title={tooltip}
      style={{
        padding: 12, borderRadius: 8,
        background: urgent ? '#fef2f2' : '#f8fafc',
        border: `1px solid ${urgent ? '#fecaca' : '#e2e8f0'}`,
        display: 'flex', flexDirection: 'column', gap: 4,
        cursor: href ? 'pointer' : 'default',
        transition: 'transform 0.15s',
      }}
      onMouseEnter={(e) => { if (href) e.currentTarget.style.transform = 'translateY(-1px)'; }}
      onMouseLeave={(e) => { if (href) e.currentTarget.style.transform = 'translateY(0)'; }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color }}>
        <Icon size={14} strokeWidth={2} />
        <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.4 }}>
          {label}
        </span>
      </div>
      <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a' }}>{value}</div>
    </div>
  );
  return href ? <Link href={href} style={{ textDecoration: 'none' }}>{inner}</Link> : inner;
}
