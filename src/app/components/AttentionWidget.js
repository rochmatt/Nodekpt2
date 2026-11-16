'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle, ShieldAlert, ServerCrash, Ticket, CheckCircle2, ChevronRight,
} from 'lucide-react';
import { api } from '../lib/api';
import styles from './dashboard.module.css';

/**
 * "Yang sedang berkasus" — the open problems on the platform, on the admin landing page.
 *
 * Exists because every one of these already had a working detector and a notification, and every one
 * still went unnoticed: the KPT-0409 outage surfaced only when the buyer complained, and 86 tickets
 * blew their SLA while the bell quietly counted them. A detector nobody looks at is not monitoring.
 *
 * Rules this follows:
 *   - Every row links straight to the page that acts on it. Reading a problem you then have to go hunt
 *     for is how it gets postponed.
 *   - Sections the caller has no permission for are ABSENT from the payload, and absent here too. A
 *     hidden section must never render as "0 masalah" — that reads as verified-clean.
 *   - All-clear still renders, small and green. Silence is ambiguous; an explicit "no open cases" is not.
 */

const MAX_ROWS = 5;

function since(d) {
  if (!d) return '';
  const mins = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (mins < 60) return `${mins} menit`;
  const h = Math.round(mins / 60);
  if (h < 48) return `${h} jam`;
  return `${Math.round(h / 24)} hari`;
}

function Row({ href, tone, title, meta, badge }) {
  return (
    <Link
      href={href}
      style={{
        display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderRadius: 7,
        textDecoration: 'none', color: 'inherit', border: '1px solid #e2e8f0', marginBottom: 6,
        background: '#fff',
      }}
    >
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: tone, flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {title}
        </span>
        <span style={{ display: 'block', fontSize: 12, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {meta}
        </span>
      </span>
      {badge && (
        <span style={{ fontSize: 11, fontWeight: 700, color: badge.color, background: `color-mix(in srgb, ${badge.color} 10%, transparent)`, padding: '2px 7px', borderRadius: 20, whiteSpace: 'nowrap' }}>
          {badge.text}
        </span>
      )}
      <ChevronRight size={16} strokeWidth={1.8} color="#94a3b8" />
    </Link>
  );
}

function Group({ Icon, color, title, count, sub, allHref, allLabel, children }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
        <Icon size={16} strokeWidth={1.9} color={color} />
        <strong style={{ fontSize: 13.5, color: '#0f172a' }}>{title}</strong>
        <span style={{ fontSize: 12, fontWeight: 700, color, background: `color-mix(in srgb, ${color} 10%, transparent)`, padding: '1px 8px', borderRadius: 20 }}>
          {count}
        </span>
        {sub && <span style={{ fontSize: 12, color: '#64748b' }}>{sub}</span>}
        {allHref && (
          <Link href={allHref} style={{ marginLeft: 'auto', fontSize: 12, color: '#0d9488', textDecoration: 'none', fontWeight: 600 }}>
            {allLabel} →
          </Link>
        )}
      </div>
      {children}
    </div>
  );
}

export default function AttentionWidget() {
  const [sections, setSections] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/admin/attention')
      .then((r) => setSections(r.sections))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading || !sections) return null;

  const held = sections.heldSellers;
  const dead = sections.deadServices;
  const sla = sections.slaTickets;
  const total = (held?.total || 0) + (dead?.total || 0) + (sla?.total || 0);

  if (total === 0) {
    return (
      <div className={styles.card} style={{ borderLeft: '4px solid #10b981', display: 'flex', alignItems: 'center', gap: 10, marginBottom: '1.5rem' }}>
        <CheckCircle2 size={18} strokeWidth={1.9} color="#10b981" />
        <span style={{ fontSize: 13.5, color: '#0f172a', fontWeight: 600 }}>Tidak ada kasus terbuka</span>
        <span style={{ fontSize: 12.5, color: '#64748b' }}>
          Seller di-HOLD, layanan mati, dan tiket lewat SLA semuanya nol.
        </span>
      </div>
    );
  }

  return (
    <div className={styles.card} style={{ borderLeft: '4px solid #dc2626', marginBottom: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <AlertTriangle size={18} strokeWidth={1.9} color="#dc2626" />
        <h3 className={styles.cardTitle} style={{ margin: 0 }}>Sedang Berkasus</h3>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#dc2626', background: '#dc26261a', padding: '2px 9px', borderRadius: 20 }}>
          {total}
        </span>
        <span style={{ fontSize: 12.5, color: '#64748b' }}>Klik baris mana pun untuk langsung membukanya</span>
      </div>

      {dead?.total > 0 && (
        <Group
          Icon={ServerCrash} color="#dc2626" title="Layanan buyer mati" count={dead.total}
          sub="terdeteksi otomatis, bukan laporan"
        >
          {dead.items.slice(0, MAX_ROWS).map((d) => (
            <Row
              key={d.orderId}
              href={`/admin/orders?q=${encodeURIComponent(d.orderNumber || '')}`}
              tone="#dc2626"
              title={`${d.orderNumber} — ${d.endpoint}`}
              meta={`${d.sellerName || 'seller ?'} → ${d.buyerName || 'buyer ?'} · mati ${since(d.downSince)} · ${d.failCount}x gagal`}
              badge={d.sellerHeld ? { text: 'SELLER DI-HOLD', color: '#b45309' } : null}
            />
          ))}
          {dead.total > MAX_ROWS && (
            <div style={{ fontSize: 12, color: '#64748b' }}>+{dead.total - MAX_ROWS} lainnya</div>
          )}
        </Group>
      )}

      {held?.total > 0 && (
        <Group
          Icon={ShieldAlert} color="#b45309" title="Seller di-HOLD" count={held.total}
          sub={held.awaitingAdmin > 0 ? `${held.awaitingAdmin} sudah menjawab — menunggu kamu` : 'menunggu jawaban seller'}
        >
          {held.items.slice(0, MAX_ROWS).map((h) => (
            <Row
              key={h.id}
              href={`/admin/users/${h.userId}`}
              tone={h.holdRespondedAt ? '#0d9488' : '#b45309'}
              title={h.storeName}
              meta={`${h.holdOrderNumbers?.length ? `${h.holdOrderNumbers.join(', ')} · ` : ''}di-hold ${since(h.heldAt)} lalu${h.holdReason ? ` · ${h.holdReason}` : ''}`}
              badge={h.holdRespondedAt
                ? { text: 'PERLU DITINJAU', color: '#0d9488' }
                : { text: 'BELUM MENJAWAB', color: '#b45309' }}
            />
          ))}
        </Group>
      )}

      {sla?.total > 0 && (
        <Group
          Icon={Ticket} color="#ea580c" title="Tiket lewat SLA" count={sla.total}
          sub={sla.unassigned > 0 ? `${sla.unassigned} belum ada penanggung jawab` : null}
          allHref="/admin/tickets" allLabel="Semua tiket"
        >
          {sla.items.slice(0, MAX_ROWS).map((t) => (
            <Row
              key={t.id}
              href={`/admin/tickets/${t.id}`}
              tone="#ea580c"
              title={t.subject}
              meta={`${t.reporter || '-'} · dibuat ${since(t.createdAt)} lalu · ${t.priority}`}
              badge={t.assigned ? null : { text: 'BELUM DI-ASSIGN', color: '#ea580c' }}
            />
          ))}
          {sla.total > MAX_ROWS && (
            <div style={{ fontSize: 12, color: '#64748b' }}>
              +{sla.total - MAX_ROWS} tiket lainnya lewat SLA
            </div>
          )}
        </Group>
      )}
    </div>
  );
}
