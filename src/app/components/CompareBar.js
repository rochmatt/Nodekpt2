'use client';

/**
 * Floating compare bar + modal. Mounted once at the root layout — it watches
 * the global compare store and reveals itself when the user has added at
 * least 2 items to compare. Clicking "Compare Now" opens a full-screen
 * side-by-side modal so the user can scan specs/prices without leaving the
 * marketplace listing.
 *
 * Mobile note: bar sits above the mobile bottom action bar (env safe-area
 * accounted for) so neither overlaps the other.
 */

import { useState, useRef } from 'react';
import Link from 'next/link';
import { X, Scale, Trash2, ArrowRight, Server, Cpu, MemoryStick, HardDrive, MapPin, BadgeCheck, Star } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { hidesMobileNavigation } from '../lib/mobileNavigation';
import { useMobileLayer } from '../lib/mobileLayers';
import { useMobileBottomSlot } from '../lib/mobileBottomSlot';
import { useTranslations } from 'next-intl';
import { useCompare } from '../lib/compare';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

function absUrl(u) {
  if (!u) return '';
  return u.startsWith('http') ? u : `${API_BASE}${u}`;
}

function formatPrice(n) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n) || 0);
}

function formatRam(mb) {
  if (!mb) return '—';
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`;
}

export default function CompareBar() {
  const t = useTranslations('compareBar');
  const { items, count, remove, clear } = useCompare();
  const [open, setOpen] = useState(false);

  const path = usePathname();
  const barRef = useRef(null), compareRef = useRef(null);
  const hidden = hidesMobileNavigation(path);
  useMobileBottomSlot(barRef, count > 0 && !hidden);

  // Hide the bar when there's nothing useful to compare. 1 item is still
  // "compare to what?" — wait for the 2nd item before nudging the user.
  if (count === 0 || hidden) return null;

  return (
    <>
      <div ref={barRef} data-mobile-action-bar style={{
        position: 'fixed',
        left: '50%',
        transform: 'translateX(-50%)',
        // Sit above the mobile bottom action bar (which is ~64px tall + safe-area).
        bottom: `calc(env(safe-area-inset-bottom, 0px) + var(--compare-bottom-offset, 80px))`,
        zIndex: 900,
        background: 'var(--text-primary)',
        color: 'var(--text-inverse)',
        borderRadius: 14,
        padding: '10px 14px',
        boxShadow: '0 14px 32px rgba(15,23,42,0.35)',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        maxWidth: 'calc(100vw - 24px)',
        flexWrap: 'wrap',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
          <Scale size={16} />
          <span>{t('ready', { count })}</span>
        </div>

        {/* Mini thumbnails so the user remembers which products they queued. */}
        <div style={{ display: 'flex', gap: 6 }}>
          {items.map((it) => (
            <div key={it.packageId} style={{
              position: 'relative',
              width: 36, height: 36,
              borderRadius: 8,
              background: '#1e293b',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              overflow: 'hidden',
            }}>
              {it.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={absUrl(it.image)} alt={it.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <Server size={16} color="#94a3b8" />
              )}
              <button
                onClick={() => remove(it.packageId)}
                aria-label={t('removeItem', { name: it.name })}
                style={{
                  position: 'absolute', top: -4, right: -4,
                  width: 16, height: 16, borderRadius: '50%',
                  background: '#ef4444', color: 'var(--text-inverse)',
                  border: '1.5px solid var(--text-primary)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', padding: 0, fontSize: 0, lineHeight: 0,
                }}
              >
                <X size={9} strokeWidth={3} />
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
          <button
            onClick={clear}
            title={t('clearAll')}
            style={{
              background: 'transparent', color: 'var(--border-color-hover)',
              border: '1px solid var(--text-secondary)', borderRadius: 7,
              minHeight: 44, padding: '7px 10px', fontSize: 12, cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center', gap: 4,
            }}
          >
            <Trash2 size={13} /> {t('clear')}
          </button>
          <button
            ref={compareRef} onClick={() => setOpen(true)}
            disabled={count < 2}
            style={{
              background: count < 2 ? 'var(--text-secondary)' : 'var(--accent-primary)',
              color: 'var(--text-inverse)', border: 'none', borderRadius: 7,
              minHeight: 44, padding: '7px 14px', fontSize: 13, fontWeight: 600,
              cursor: count < 2 ? 'not-allowed' : 'pointer',
              display: 'inline-flex', alignItems: 'center', gap: 6,
            }}
          >
            {count < 2 ? t('pickTwo') : t('compare')} {count >= 2 && <ArrowRight size={14} />}
          </button>
        </div>
      </div>

      {open && <CompareModal triggerRef={compareRef} items={items} onClose={() => setOpen(false)} onRemove={remove} />}
    </>
  );
}

/* ---------- Modal ---------- */

function CompareModal({ items, onClose, onRemove, triggerRef }) {
  const panelRef = useRef(null);
  useMobileLayer({open: true, panelRef, triggerRef, onClose});
  const t = useTranslations('compareBar');
  const tc = useTranslations('common');
  // Identify "best in row" per spec so we can highlight winners. For prices
  // lower is better; for everything else higher is better. Ratings need
  // both rating + reviewCount before they're meaningful.
  const lowestPrice = Math.min(...items.map((i) => i.priceMonthly || Infinity));
  const highestVcpu = Math.max(...items.map((i) => i.vcpu || 0));
  const highestRam = Math.max(...items.map((i) => i.ramMb || 0));
  const highestDisk = Math.max(...items.map((i) => i.diskGb || 0));
  const highestRating = Math.max(...items.map((i) => (i.reviewCount > 0 ? i.rating : 0)));

  return (
    <div data-shell-overlay
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0,
        background: 'rgba(15,23,42,0.75)',
        zIndex: 2000,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16,
        overflow: 'auto',
      }}
    >
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label={t('title')} tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--bg-card)', borderRadius: 14,
          maxWidth: 1100, width: '100%',
          maxHeight: '92vh', overflow: 'auto',
          boxShadow: '0 24px 60px rgba(0,0,0,0.35)',
        }}
      >
        {/* Header */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 1,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Scale size={20} color="#0d9488" />
            <h3 style={{ margin: 0, fontSize: 17 }}>{t('title')}</h3>
            <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{t('items', { count: items.length })}</span>
          </div>
          <button onClick={onClose} aria-label={tc('close')} style={{
            background: 'none', border: 'none', cursor: 'pointer',
            padding: 4, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', display: 'flex',
          }}>
            <X size={20} />
          </button>
        </div>

        {/* Table — horizontally scrollable on mobile so spec column stays sticky. */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{
            width: '100%', minWidth: 600,
            borderCollapse: 'separate', borderSpacing: 0,
            fontSize: 13,
          }}>
            <thead>
              <tr>
                <th style={thLabel}></th>
                {items.map((it) => (
                  <th key={it.packageId} style={thCol}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 10px' }}>
                      {it.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={absUrl(it.image)}
                          alt={it.name}
                          style={{ width: '100%', aspectRatio: '16/10', objectFit: 'cover', borderRadius: 8 }}
                        />
                      ) : (
                        <div style={{ width: '100%', aspectRatio: '16/10', background: 'var(--bg-secondary)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Server size={28} color="#94a3b8" />
                        </div>
                      )}
                      <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)', textAlign: 'left' }}>
                        {it.name}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)', textAlign: 'left' }}>
                        {it.sellerName || '—'}
                        {it.sellerKyc === 'APPROVED' && <BadgeCheck size={11} color="#0d9488" style={{ marginLeft: 4, verticalAlign: 'middle' }} />}
                      </div>
                      <button
                        onClick={() => onRemove(it.packageId)}
                        style={{
                          background: 'var(--tw-red-100)', color: 'var(--tw-red-700)',
                          border: 'none', borderRadius: 6, padding: '4px 8px',
                          fontSize: 11, cursor: 'pointer',
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                        }}
                      >
                        <Trash2 size={11} /> {t('remove')}
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <Row icon={null} label={t('pricePerMonth')} cells={items.map((it) => ({
                value: formatPrice(it.priceMonthly),
                winner: it.priceMonthly === lowestPrice,
                bold: true,
              }))} />
              <Row icon={<Cpu size={13} />} label="vCPU" cells={items.map((it) => ({
                value: it.vcpu ? `${it.vcpu} vCPU` : '—',
                winner: it.vcpu === highestVcpu && highestVcpu > 0,
              }))} />
              <Row icon={<MemoryStick size={13} />} label="RAM" cells={items.map((it) => ({
                value: formatRam(it.ramMb),
                winner: it.ramMb === highestRam && highestRam > 0,
              }))} />
              <Row icon={<HardDrive size={13} />} label="Disk" cells={items.map((it) => ({
                value: it.diskGb ? `${it.diskGb} GB SSD` : '—',
                winner: it.diskGb === highestDisk && highestDisk > 0,
              }))} />
              <Row icon={<MapPin size={13} />} label={t('location')} cells={items.map((it) => ({
                value: (it.location || '—').split(',')[0],
              }))} />
              <Row icon={<Star size={13} />} label={t('rating')} cells={items.map((it) => ({
                value: it.reviewCount > 0 ? `${it.rating.toFixed(1)} (${it.reviewCount})` : t('noReviews'),
                winner: it.reviewCount > 0 && it.rating === highestRating,
              }))} />
              <Row icon={null} label={t('stock')} cells={items.map((it) => ({
                value: it.stock > 0 ? t('inStock', { count: it.stock }) : t('soldOut'),
              }))} />
              <tr>
                <td style={tdLabel}></td>
                {items.map((it) => (
                  <td key={it.packageId} style={{ ...tdCell, paddingBottom: 16 }}>
                    <Link
                      href={`/marketplace/${it.slug || it.packageId}`}
                      onClick={onClose}
                      style={{
                        display: 'block',
                        background: 'var(--accent-primary)', color: 'var(--text-inverse)',
                        padding: '8px 12px', borderRadius: 7,
                        textAlign: 'center', textDecoration: 'none',
                        fontSize: 12, fontWeight: 600,
                      }}
                    >
                      {t('viewBuy')}
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Row({ icon, label, cells }) {
  return (
    <tr>
      <td style={tdLabel}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {icon}
          {label}
        </span>
      </td>
      {cells.map((c, i) => (
        <td key={i} style={{
          ...tdCell,
          fontWeight: c.bold || c.winner ? 600 : 400,
          color: c.winner ? 'var(--accent-primary)' : 'var(--text-primary)',
          background: c.winner ? 'rgba(13,148,136,0.08)' : 'transparent',
        }}>
          {c.value}
          {c.winner && <span style={{ marginLeft: 4, fontSize: 11 }}>★</span>}
        </td>
      ))}
    </tr>
  );
}

const thLabel = {
  textAlign: 'left',
  padding: '10px 14px',
  fontSize: 11,
  fontWeight: 600,
  color: 'var(--text-tertiary)',
  textTransform: 'uppercase',
  letterSpacing: 0.4,
  background: 'var(--bg-primary)',
  borderBottom: '1px solid var(--border-color)',
  position: 'sticky', left: 0,
  width: 130,
};

const thCol = {
  textAlign: 'left',
  background: 'var(--bg-primary)',
  borderBottom: '1px solid var(--border-color)',
  borderLeft: '1px solid var(--border-color)',
  minWidth: 180,
  verticalAlign: 'top',
};

const tdLabel = {
  padding: '10px 14px',
  fontSize: 12,
  color: 'var(--text-secondary)',
  background: 'var(--bg-primary)',
  borderBottom: '1px solid var(--bg-secondary)',
  position: 'sticky', left: 0,
  fontWeight: 500,
};

const tdCell = {
  padding: '10px 14px',
  borderBottom: '1px solid var(--bg-secondary)',
  borderLeft: '1px solid var(--bg-secondary)',
  verticalAlign: 'middle',
};
