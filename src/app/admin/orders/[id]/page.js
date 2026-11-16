'use client';

/**
 * Admin order-detail page — full read-only "detail lengkap" of one purchase,
 * for ANY buyer. Linked from the admin orders list (OrderIdCell) and the Hetzner
 * server cards (/admin/hetzner). Backed by GET /api/admin/orders/:id, which
 * accepts a UUID or an orderNumber (KPT-/ORD-…). No buyer actions, no secrets.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft, User, Package, Cpu, MemoryStick, HardDrive, MapPin, MonitorSmartphone,
  CreditCard, Server, Receipt, Clock, Hash, ExternalLink,
} from 'lucide-react';
import { api } from '../../../lib/api';
import { osLabel } from '../../../lib/osIcon';
import { useAuth } from '../../../components/AuthProvider';
import { PageSkeleton } from '../../../components/Skeleton';
import styles from '../../../components/dashboard.module.css';

const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n || 0));
const nativeAmt = (n, cur) => `${cur === 'EUR' ? '€' : '$'}${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n || 0))}`;
const dt = (d) => (d ? new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

const TINT = {
  teal: { bg: '#f0fdfa', fg: '#0d9488' }, blue: { bg: '#eff6ff', fg: '#2563eb' },
  amber: { bg: '#fffbeb', fg: '#d97706' }, violet: { bg: '#f5f3ff', fg: '#7c3aed' },
  emerald: { bg: '#ecfdf5', fg: '#059669' }, cyan: { bg: '#ecfeff', fg: '#0891b2' },
  slate: { bg: '#f1f5f9', fg: '#475569' },
};
const CARD_SHADOW = '0 1px 2px rgba(16,24,40,0.04), 0 1px 3px rgba(16,24,40,0.06)';

function statusClass(s) {
  const map = {
    PENDING_PAYMENT: styles.statusPendingPayment, PAID: styles.statusPaid, SELLER_REVIEW: styles.statusSellerReview,
    PROVISIONING: styles.statusProvisioning, ACTIVE: styles.statusActive, SUSPENDED: styles.statusSuspended,
    COMPLETED: styles.statusCompleted, CANCELLED: styles.statusCancelled, EXPIRED: styles.statusExpired,
  };
  return map[s] || '';
}
const STATUS_ACCENT = { ACTIVE: '#10b981', PROVISIONING: '#3b82f6', PAID: '#3b82f6', SELLER_REVIEW: '#3b82f6', PENDING_PAYMENT: '#f59e0b', SUSPENDED: '#ef4444', CANCELLED: '#94a3b8', EXPIRED: '#94a3b8', COMPLETED: '#10b981' };

function Card({ title, icon: Icon, tint = 'teal', children }) {
  const t = TINT[tint] || TINT.teal;
  return (
    <div style={{ background: '#fff', border: '1px solid #eef2f7', borderRadius: 14, boxShadow: CARD_SHADOW, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '13px 16px', borderBottom: '1px solid #f4f6fa' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: 9, background: t.bg, color: t.fg, flexShrink: 0 }}>{Icon && <Icon size={15} />}</span>
        <span style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>{title}</span>
      </div>
      <div style={{ padding: '6px 16px 12px' }}>{children}</div>
    </div>
  );
}

function Row({ label, value, mono, strong, accent }) {
  if (value == null || value === '' || value === '—') return null;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 16, padding: '9px 0', borderTop: '1px solid #f4f6fa' }}>
      <span style={{ color: '#64748b', fontSize: 12.5, flexShrink: 0 }}>{label}</span>
      <span style={{ color: accent || (strong ? '#0f172a' : '#334155'), fontWeight: strong ? 800 : 600, fontSize: strong ? 14 : 13, textAlign: 'right', fontFamily: mono ? 'var(--font-mono)' : 'inherit', wordBreak: 'break-word' }}>{value}</span>
    </div>
  );
}

function SpecTile({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div style={{ flex: '1 1 150px', minWidth: 150, border: '1px solid #eef2f7', borderRadius: 11, padding: '11px 13px', background: 'linear-gradient(180deg,#fbfcfe,#ffffff)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5, color: '#94a3b8', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{Icon && <Icon size={12} />}{label}</div>
      <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', marginTop: 4 }}>{value}</div>
    </div>
  );
}

function Stat({ label, value, mono, last }) {
  if (!value) return null;
  return (
    <div style={{ flex: '1 1 0', minWidth: 120, padding: '0 18px', borderRight: last ? 'none' : '1px solid #eef2f7' }}>
      <div style={{ fontSize: 10.5, color: '#94a3b8', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', marginTop: 3, fontFamily: mono ? 'var(--font-mono)' : 'inherit', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={typeof value === 'string' ? value : undefined}>{value}</div>
    </div>
  );
}

export default function AdminOrderDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  // Invoice doc = buyer tax PII → tax.read, same gate as its route + page (not orders.read).
  const { hasPermission } = useAuth();
  const canTax = hasPermission('tax.read');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api.get(`/api/admin/orders/${id}`)
      .then((d) => { if (alive) { setData(d); setErr(null); } })
      .catch((e) => { if (alive) setErr(e.message || 'Gagal memuat order'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [id]);

  if (loading) return <PageSkeleton />;

  if (err || !data?.order) {
    return (
      <div style={{ padding: 24, maxWidth: 640 }}>
        <Link href="/admin/orders" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#0d9488', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}><ArrowLeft size={15} /> Semua Order</Link>
        <div style={{ marginTop: 16, padding: 20, background: '#fff', border: '1px solid #fecaca', borderRadius: 12, color: '#b91c1c', fontSize: 14 }}>
          {err || 'Order tidak ditemukan.'}
        </div>
      </div>
    );
  }

  const o = data.order;
  const hs = o.hetznerServer;
  const vps = o.vpsInstance;
  const bm = data.bareMetalSpec;
  const spec = o.specSnapshot || {};
  const ps = hs?.priceSnapshot || {};
  const pkg = o.package || {};
  const adopted = !!spec.adopted || !!ps.adopted;

  // VPS spec the buyer bought (API-resolved: snapshot → variant → subscription's original
  // order). VPS snapshots carry `vcpu`, not `cpu`, so CPU used to fall through to the
  // package's cheapest-variant summary (KPT-1448: 1 vCPU instead of 2).
  const bought = o.orderedSpec || {};
  const gb = (mb) => `${Number((mb / 1024).toFixed(1))} GB`;
  const cpu = spec.cpu || bm?.cpu || (bought.vcpu ? `${bought.vcpu} vCPU` : pkg.vcpu ? `${pkg.vcpu} vCPU` : null);
  const ram = spec.ramGb ? `${spec.ramGb} GB`
    : bm?.ramGb ? `${bm.ramGb} GB`
    : bought.ramMb ? gb(bought.ramMb)
    : spec.ramMb ? gb(spec.ramMb)
    : pkg.ramMb ? gb(pkg.ramMb) : null;
  const disk = spec.disk || bm?.disks || (bought.diskGb ? `${bought.diskGb} GB` : spec.diskGb ? `${spec.diskGb} GB` : pkg.diskGb ? `${pkg.diskGb} GB` : null);
  const location = spec.location || pkg.location || bm?.location || null;
  const os = spec.os || hs?.os || null;

  const prettyFulfillment = (f) => ({
    HETZNER_ROBOT: 'Hetzner Dedicated', HETZNER_CLOUD: 'Hetzner Cloud', BAREMETAL: 'Bare Metal (seller)',
    MANUAL: 'Manual', AUTO: 'VPS Otomatis', PROXY_9PROXY: '9proxy', PROXY_711: '711Proxy',
  }[f] || f || '—');

  // Hero quick-stat strip — the facts an admin wants at a glance.
  const stats = (hs
    ? [
        { label: 'Akun Hetzner', value: hs.accountLabel || (hs.account ? `Akun ${hs.account}` : null) },
        { label: 'IP', value: hs.ip, mono: true },
        { label: 'Tarif / jam', value: rupiah(hs.hourlyRateIdr) },
        { label: 'Lokasi', value: location },
      ]
    : [
        { label: 'Harga', value: rupiah(o.amount) },
        { label: 'IP', value: vps?.ipAddress, mono: true },
        { label: 'Status', value: o.status },
        { label: 'Lokasi', value: location },
      ]
  ).filter((s) => s.value);
  const accent = STATUS_ACCENT[o.status] || '#94a3b8';

  // ---- Cards (declared once, arranged into a 2-column layout below so short
  // cards like "Waktu" stack tightly instead of floating in an orphan grid cell) ----
  const cardPembeli = (
    <Card title="Pembeli" icon={User} tint="blue">
      <Row
        label="Nama"
        value={o.buyer?.id
          ? <Link href={`/admin/users/${o.buyer.id}?tab=financial`} style={{ color: '#2563eb', fontWeight: 800, textDecoration: 'none' }}>{o.buyer?.name || '—'}</Link>
          : (o.buyer?.name || '—')}
        strong
      />
      <Row label="Email" value={o.buyer?.email} mono />
      <Row label="Penjual" value={o.seller?.storeName} />
      {o.buyer?.id && (
        <div style={{ marginTop: 11 }}>
          <Link href={`/admin/users/${o.buyer.id}?tab=financial`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#2563eb', textDecoration: 'none', background: '#eff6ff', border: '1px solid #dbeafe', borderRadius: 8, padding: '7px 12px' }}>
            <ExternalLink size={13} /> Lihat profil buyer
          </Link>
        </div>
      )}
    </Card>
  );

  const cardServer = (hs || vps) ? (
    <Card title="Server & Akses" icon={Server} tint="violet">
      {hs && (
        <>
          <Row label="Akun Hetzner" value={hs.accountLabel || (hs.account ? `Akun tunggal (${hs.account})` : null)} strong />
          <Row label="No. server Hetzner" value={hs.hetznerServerNo ? `#${hs.hetznerServerNo}` : '—'} mono />
          <Row label="IP" value={hs.ip} mono strong accent="#4338ca" />
          <Row label="Hostname" value={hs.hostname} mono />
          <Row label="Status server" value={hs.status} />
        </>
      )}
      {vps && (
        <>
          <Row label="VM ID" value={vps.vmId} mono />
          <Row label="IP" value={vps.ipAddress} mono strong accent="#4338ca" />
          <Row label="Hostname" value={vps.hostname} mono />
          {vps.publicAccess ? <Row label="Akses publik" value={`${vps.publicAccess.host}:${vps.publicAccess.port}`} mono /> : null}
          <Row label="User login" value={vps.loginUsername} mono />
          <Row label="Status VM" value={vps.status} />
        </>
      )}
    </Card>
  ) : null;

  const cardHarga = (
    <Card title="Harga & Tagihan" icon={CreditCard} tint="amber">
      {hs ? (
        <>
          <Row label="Tarif per jam" value={rupiah(hs.hourlyRateIdr)} strong accent="#b45309" />
          {ps.monthlyCapIdr ? <Row label="Cap per bulan" value={rupiah(ps.monthlyCapIdr)} /> : null}
          {ps.monthlyNative ? <Row label="Harga supplier" value={`${nativeAmt(ps.monthlyNative, ps.currency)} / bln`} /> : null}
          {ps.marginIdr ? <Row label="Margin (internal)" value={rupiah(ps.marginIdr)} /> : null}
          {Number(o.amount) > 0 ? <Row label="Ditagih di awal" value={rupiah(o.amount)} /> : null}
        </>
      ) : (
        <>
          <Row label="Harga" value={rupiah(o.amount)} strong />
          {Number(o.walletApplied) > 0 ? <Row label="Dibayar dari wallet" value={rupiah(o.walletApplied)} /> : null}
          {o.couponCode ? <Row label="Kupon" value={`${o.couponCode}${Number(o.discountAmount) > 0 ? ` (−${rupiah(o.discountAmount)})` : ''}`} /> : null}
        </>
      )}
      <Row label="Metode billing" value={o.billingMode === 'HOURLY' ? 'Per jam' : (o.billingCycle || o.billingMode)} />
      {o.subscription ? <Row label="Periode berakhir" value={dt(o.subscription.currentPeriodEnd)} /> : null}
      {o.subscription?.nextBillingAt ? <Row label="Tagihan berikutnya" value={dt(o.subscription.nextBillingAt)} /> : null}
    </Card>
  );

  // Paid orders always have an invoice: the INV-* is issued on first open, so offer the link
  // even before it exists (unpaid orders have none — the invoice route answers 409).
  const invoiceHref = `/admin/orders/invoice/${o.orderNumber || o.id}`;
  const canOpenInvoice = canTax && !!o.paidAt;
  const invoiceLink = canOpenInvoice ? (
    <Link href={invoiceHref} title="Lihat invoice order ini"
      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: '#4338ca', background: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: 7, padding: '5px 9px', textDecoration: 'none', whiteSpace: 'nowrap' }}>
      <Receipt size={13} /> Lihat invoice
    </Link>
  ) : null;
  const cardFaktur = (o.invoice || canOpenInvoice) ? (
    <Card title="Faktur" icon={Hash} tint="slate">
      {o.invoice ? (
        <>
          <Row label="No. faktur" value={o.invoice.invoiceNumber} mono strong />
          <Row label="Total" value={rupiah(o.invoice.totalAmount)} />
          <Row label="PPN" value={Number(o.invoice.ppnAmount) > 0 ? rupiah(o.invoice.ppnAmount) : null} />
          <Row label="Terbit" value={dt(o.invoice.issuedAt)} />
        </>
      ) : (
        <p style={{ fontSize: 12.5, color: '#64748b', margin: '2px 0 0', lineHeight: 1.5 }}>
          Invoice belum diterbitkan — otomatis terbit saat pertama kali dibuka.
        </p>
      )}
      {invoiceLink && <div style={{ marginTop: 10 }}>{invoiceLink}</div>}
    </Card>
  ) : null;

  const cardWaktu = (
    <Card title="Waktu" icon={Clock} tint="cyan">
      <Row label="Dibuat" value={dt(o.createdAt)} />
      {hs?.deliveredAt ? <Row label="Diserahkan" value={dt(hs.deliveredAt)} /> : null}
      {o.completedAt ? <Row label="Diselesaikan buyer" value={dt(o.completedAt)} /> : null}
      {o.expiresAt ? <Row label="Kedaluwarsa" value={dt(o.expiresAt)} /> : null}
      {hs?.cancelledAt ? <Row label="Dibatalkan" value={dt(hs.cancelledAt)} /> : null}
    </Card>
  );

  const colGap = { display: 'flex', flexDirection: 'column', gap: 16, flex: '1 1 340px', minWidth: 0 };

  return (
    <div style={{ padding: '20px 24px 40px', maxWidth: 1120, margin: '0 auto' }}>
      <Link href="/admin/orders" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#0d9488', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}><ArrowLeft size={15} /> Semua Order</Link>

      {/* Hero */}
      <div style={{ position: 'relative', marginTop: 12, background: 'linear-gradient(135deg,#f8fafc 0%,#ffffff 55%)', border: '1px solid #eef2f7', borderRadius: 16, boxShadow: CARD_SHADOW, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, background: accent }} />
        <div style={{ padding: '18px 22px 0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', margin: 0, fontFamily: 'var(--font-mono)', letterSpacing: '-0.01em' }}>{o.orderNumber || o.id?.slice(0, 8)}</h1>
            <span className={`${styles.statusBadge} ${statusClass(o.status)}`}>{o.status}</span>
            {adopted && <span style={{ fontSize: 11, fontWeight: 700, color: '#7c3aed', background: '#ede9fe', padding: '2px 9px', borderRadius: 999 }}>adopted</span>}
            {o.isRenewal && o.anchorOrderNumber && (
              <span style={{ fontSize: 11.5, color: '#64748b' }}>perpanjangan dari <Link href={`/admin/orders/${o.anchorOrderNumber}`} style={{ color: '#0d9488', fontWeight: 600 }}>{o.anchorOrderNumber}</Link></span>
            )}
            {invoiceLink && <div style={{ marginLeft: 'auto' }}>{invoiceLink}</div>}
          </div>
          <div style={{ fontSize: 13, color: '#64748b', marginTop: 6, fontWeight: 500 }}>
            <span style={{ fontWeight: 700, color: '#334155' }}>{pkg.name || '—'}</span> · {prettyFulfillment(pkg.fulfillmentType)}
          </div>
        </div>
        {stats.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', rowGap: 12, margin: '16px 0 0', padding: '14px 22px 16px', borderTop: '1px solid #f1f5f9', background: 'rgba(248,250,252,0.6)' }}>
            {stats.map((s, i) => <Stat key={s.label} label={s.label} value={s.value} mono={s.mono} last={i === stats.length - 1} />)}
          </div>
        )}
      </div>

      {/* Produk & spesifikasi — full width */}
      <div style={{ marginTop: 16 }}>
        <Card title="Produk & Spesifikasi" icon={Package} tint="teal">
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
            <SpecTile icon={Cpu} label="CPU" value={cpu} />
            <SpecTile icon={MemoryStick} label="RAM" value={ram} />
            <SpecTile icon={HardDrive} label="Storage" value={disk} />
            <SpecTile icon={MonitorSmartphone} label="OS" value={os ? osLabel(os) : os} />
            <SpecTile icon={MapPin} label="Lokasi" value={location} />
          </div>
        </Card>
      </div>

      {/* Two balanced columns — each stacks its cards tightly (no orphan gaps) */}
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start', marginTop: 16 }}>
        <div style={colGap}>
          {cardPembeli}
          {cardServer}
        </div>
        <div style={colGap}>
          {cardHarga}
          {cardFaktur}
          {cardWaktu}
        </div>
      </div>

      {/* Riwayat pembayaran — full width table (when present) */}
      {o.transactions?.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <Card title="Riwayat Pembayaran" icon={Receipt} tint="emerald">
            <div style={{ overflowX: 'auto', marginTop: 6 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 460 }}>
                <thead>
                  <tr style={{ color: '#94a3b8', textAlign: 'left', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                    <th style={{ padding: '4px 10px 8px', fontWeight: 700 }}>Tanggal</th>
                    <th style={{ padding: '4px 10px 8px', fontWeight: 700 }}>Jenis</th>
                    <th style={{ padding: '4px 10px 8px', textAlign: 'right', fontWeight: 700 }}>Jumlah</th>
                    <th style={{ padding: '4px 10px 8px', fontWeight: 700 }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {o.transactions.map((tx) => (
                    <tr key={tx.id} style={{ borderTop: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '9px 10px', color: '#64748b' }}>{dt(tx.createdAt)}</td>
                      <td style={{ padding: '9px 10px', color: '#334155' }}>{tx.type}</td>
                      <td style={{ padding: '9px 10px', textAlign: 'right', fontWeight: 700, color: tx.type === 'REFUND' ? '#dc2626' : '#0f172a' }}>{rupiah(tx.amount)}</td>
                      <td style={{ padding: '9px 10px', color: '#334155' }}>{tx.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
