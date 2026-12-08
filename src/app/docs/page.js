'use client';

import Link from 'next/link';
import { ShoppingCart, Store, ArrowRight, Server, Shield, HardDriveDownload, Disc, Zap, Network, Activity, Wallet, Code2 } from 'lucide-react';

export default function DocsLandingPage() {
  return (
    <>
      <h1 style={{ margin: '0 0 8px 0', fontSize: 28 }}>Selamat datang di Dokumentasi NodeKPT</h1>
      <p style={{ color: 'var(--text-muted-strong)', fontSize: 15, marginTop: 0 }}>
        Panduan lengkap untuk pengguna marketplace VPS multi-tenant kami. Pilih peran Anda di bawah.
      </p>

      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
        gap: 16, marginTop: 24,
      }}>
        <CategoryCard
          href="/docs/buyer"
          icon={ShoppingCart}
          title="Panduan Buyer"
          description="Cara membeli VPS, mengelola server, reinstall OS, backup, top-up bandwidth, dan lainnya."
          color="var(--accent-link)"
          items={[
            'Registrasi & beli VPS',
            'Kontrol VPS (start/stop/restart)',
            'NoVNC Console dari browser',
            'Reinstall OS self-service',
            'Backup & Snapshot',
            'Top-up bandwidth',
            'HA & Auto-migration info',
          ]}
        />

        <CategoryCard
          href="/docs/seller"
          icon={Store}
          title="Panduan Seller"
          description="Cara onboard, setup Proxmox, IPAM, cluster, backup tiering, OS sync, paket, dan payout."
          color="#7c3aed"
          items={[
            'KYC onboarding',
            'Setup Proxmox + API Token',
            'IP Address Management',
            'Cluster Mode + HA',
            'Backup Storage Tiering',
            'OS Sync Script',
            'Buat paket + Top-up override',
            'Finance & Payout',
          ]}
        />

        <CategoryCard
          href="/docs/api"
          icon={Code2}
          title="API NodeKPT"
          description="REST API resmi: kelola pesanan + VPS lewat kode. Bearer key, start/stop/restart, install ulang OS + set password."
          color="#0369a1"
          items={[
            'API Key + Bearer auth',
            'Scopes (izin per key)',
            'Baca pesanan & VPS',
            'Start / stop / restart',
            'Install ulang OS + set password',
            'Verifikasi signature webhook',
          ]}
        />
      </div>

      <div style={{ marginTop: 32 }}>
        <h2 style={{ fontSize: 18, marginBottom: 12 }}>🔑 Fitur Utama Platform</h2>
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 12,
        }}>
          <FeatureTile icon={Server} label="VPS Provisioning" desc="Multi-tenant Proxmox + VMware" />
          <FeatureTile icon={Network} label="HA Cluster" desc="Auto-migrate saat node down" />
          <FeatureTile icon={Shield} label="Anti-Spoof" desc="Firewall + IP filter VM-level" />
          <FeatureTile icon={HardDriveDownload} label="Backup Tiering" desc="Hot → Warm → Cold" />
          <FeatureTile icon={Disc} label="OS Catalog" desc="Self-service reinstall" />
          <FeatureTile icon={Zap} label="Top-up Bandwidth" desc="Beli kuota tambahan instan" />
          <FeatureTile icon={Activity} label="Live Monitoring" desc="CPU/RAM/Disk/Net realtime" />
          <FeatureTile icon={Wallet} label="Multi-Gateway" desc="Midtrans/Xendit/Duitku" />
        </div>
      </div>
    </>
  );
}

function CategoryCard({ href, icon: Icon, title, description, color, items }) {
  return (
    <Link href={href} style={{
      display: 'block', padding: 20, borderRadius: 12,
      background: 'var(--bg-card)', border: `2px solid color-mix(in srgb, ${color} 20%, transparent)`,
      textDecoration: 'none', color: 'inherit',
      transition: 'all 0.2s',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <div style={{
          padding: 10, background: `color-mix(in srgb, ${color} 8%, transparent)`, borderRadius: 10,
          color, display: 'flex', alignItems: 'center',
        }}>
          <Icon size={24} />
        </div>
        <div>
          <h2 style={{ margin: 0, fontSize: 17, color: 'var(--text-primary)' }}>{title}</h2>
          <div style={{ fontSize: 11, color: 'var(--text-muted-strong)', marginTop: 2 }}>{items.length} topik</div>
        </div>
      </div>
      <p style={{ fontSize: 13, color: 'var(--text-muted-strong)', marginTop: 0 }}>{description}</p>
      <ul style={{ fontSize: 12, color: 'var(--text-tertiary)', paddingLeft: 18, margin: '12px 0' }}>
        {items.slice(0, 5).map((it) => <li key={it}>{it}</li>)}
        {items.length > 5 && <li style={{ color: 'var(--text-muted-strong)', fontStyle: 'italic' }}>+ {items.length - 5} lainnya</li>}
      </ul>
      <div style={{
        display: 'inline-flex', alignItems: 'center', gap: 4,
        color: 'var(--accent-link)', fontWeight: 600, fontSize: 13, marginTop: 8,
      }}>
        Baca panduan <ArrowRight size={14} />
      </div>
    </Link>
  );
}

function FeatureTile({ icon: Icon, label, desc }) {
  return (
    <div style={{
      padding: 12, background: 'var(--bg-card)', borderRadius: 10,
      border: '1px solid var(--border-color)',
    }}>
      <Icon size={20} color="var(--accent-link)" />
      <div style={{ fontWeight: 600, fontSize: 13, marginTop: 6 }}>{label}</div>
      <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{desc}</div>
    </div>
  );
}
