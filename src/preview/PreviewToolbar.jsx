'use client';

import { createContext, useContext, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutGrid, User, Store, ShieldCheck, LogIn, Home, ShoppingBag,
  Server, Package, Wallet, Clock, ArrowUpRight, ArrowLeft,
  ArrowRight, CheckCircle2, AlertTriangle, Scale, Users, Ticket,
  Mail, Lock, Eye, EyeOff, Sparkles, Minimize2, KeyRound, Ban,
  Activity, Wrench, MapPin, Receipt, TrendingUp, Settings, Palette,
  Megaphone, Terminal, RotateCw, Power, Plus, Check, HardDrive,
  ChevronRight,
} from 'lucide-react';

const PortalNavContext = createContext(null);

function PortalLink({ to, style, children, title }) {
  const nav = useContext(PortalNavContext);
  if (nav && nav.canHandle(to)) {
    return (
      <a
        href={to}
        title={title}
        onClick={(e) => {
          e.preventDefault();
          nav.openFullRoute(to);
        }}
        style={{ cursor: 'pointer', ...style }}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={to} title={title} style={style}>
      {children}
    </Link>
  );
}

const PORTAL_SUBLINKS = {
  buyer: [
    ['/buyer', 'Dashboard Buyer'],
    ['/buyer/vps', 'VPS Saya'],
    ['/buyer/vps/demo-vps-1', 'Detail VPS'],
    ['/buyer/orders', 'Pesanan'],
    ['/buyer/orders/demo-order', 'Detail Order'],
    ['/buyer/wallet', 'Saldo & Wallet'],
    ['/buyer/invoices', 'Invoices'],
    ['/buyer/support', 'Support'],
    ['/buyer/profile', 'Profil'],
  ],
  seller: [
    ['/seller', 'Dashboard Seller'],
    ['/seller/nodes', 'Kelola Node'],
    ['/seller/packages', 'Kelola Paket'],
    ['/seller/orders', 'Pesanan Masuk'],
    ['/seller/customer-vps', 'VPS Pelanggan'],
    ['/seller/finance', 'Keuangan & Tarik Dana'],
    ['/seller/promotions', 'Promosi'],
    ['/seller/profile', 'Profil Toko'],
  ],
  admin: [
    ['/admin', 'Dashboard Admin'],
    ['/admin/orders', 'Semua Order'],
    ['/admin/finance', 'Keuangan Platform'],
    ['/admin/disputes', 'Mediasi Sengketa'],
    ['/admin/users', 'Kelola Users'],
    ['/admin/tickets', 'Support Tickets'],
    ['/admin/site-design', 'Desain Situs'],
    ['/admin/settings', 'Pengaturan'],
  ],
  login: [
    ['/auth/login', 'Halaman Login'],
    ['/auth/register', 'Halaman Daftar'],
    ['/auth/forgot-password', 'Lupa Password'],
    ['/auth/verify-email', 'Verifikasi Email'],
  ],
};

export const BUYER_SECTIONS = [
  { key: 'dashboard', label: 'Dashboard', route: '/buyer', icon: Home, group: 'Utama' },
  { key: 'vps', label: 'VPS Saya', route: '/buyer/vps', icon: Server, count: 2, group: 'Layanan Cloud' },
  { key: 'vps-detail', label: 'Console & Detail VPS', route: '/buyer/vps/demo-vps-1', icon: Terminal, group: 'Layanan Cloud' },
  { key: 'orders', label: 'Pesanan Saya', route: '/buyer/orders', icon: Package, count: 3, group: 'Layanan Cloud' },
  { key: 'order-detail', label: 'Detail Order', route: '/buyer/orders/demo-order', icon: Receipt, group: 'Layanan Cloud' },
  { key: 'wallet', label: 'Saldo & Wallet', route: '/buyer/wallet', icon: Wallet, group: 'Billing & Akun' },
  { key: 'invoices', label: 'Tagihan & Invoice', route: '/buyer/invoices', icon: Receipt, count: 3, group: 'Billing & Akun' },
  { key: 'support', label: 'Tiket Support', route: '/buyer/support', icon: Ticket, count: 2, group: 'Billing & Akun' },
  { key: 'profile', label: 'Profil & Keamanan 2FA', route: '/buyer/profile', icon: User, group: 'Billing & Akun' },
];

export const SELLER_SECTIONS = [
  { key: 'dashboard', label: 'Dashboard Toko', route: '/seller', icon: Store, group: 'Utama' },
  { key: 'nodes', label: 'Kelola Node', route: '/seller/nodes', icon: Server, count: 2, group: 'Infrastruktur' },
  { key: 'packages', label: 'Kelola Paket VPS', route: '/seller/packages', icon: Package, count: 6, group: 'Infrastruktur' },
  { key: 'orders', label: 'Pesanan Masuk', route: '/seller/orders', icon: ShoppingBag, count: 3, group: 'Operasional' },
  { key: 'vps', label: 'VPS Pelanggan', route: '/seller/customer-vps', icon: Users, count: 2, group: 'Operasional' },
  { key: 'finance', label: 'Saldo & Tarik Dana', route: '/seller/finance', icon: Wallet, group: 'Keuangan & Toko' },
  { key: 'promotions', label: 'Kupon & Promosi', route: '/seller/promotions', icon: Megaphone, count: 2, group: 'Keuangan & Toko' },
  { key: 'profile', label: 'Profil & KYC Toko', route: '/seller/profile', icon: Settings, group: 'Keuangan & Toko' },
];

export const ADMIN_SECTIONS = [
  { key: 'dashboard', label: 'Overview Platform', route: '/admin', icon: Activity, group: 'Utama' },
  { key: 'orders', label: 'Semua Order', route: '/admin/orders', icon: Package, count: 342, group: 'Operasional' },
  { key: 'finance', label: 'Keuangan & Escrow', route: '/admin/finance', icon: Wallet, group: 'Operasional' },
  { key: 'disputes', label: 'Mediasi Sengketa', route: '/admin/disputes', icon: Scale, count: 1, alert: true, group: 'Moderasi' },
  { key: 'users', label: 'Kelola Users', route: '/admin/users', icon: Users, count: 148, group: 'Moderasi' },
  { key: 'tickets', label: 'Support Tickets', route: '/admin/tickets', icon: Ticket, count: 2, group: 'Moderasi' },
  { key: 'site-design', label: 'Desain & Tema Situs', route: '/admin/site-design', icon: Palette, group: 'Sistem' },
  { key: 'settings', label: 'Pengaturan Global', route: '/admin/settings', icon: Settings, group: 'Sistem' },
];

export const AUTH_SECTIONS = [
  { key: 'login', label: 'Masuk Akun (Login)', route: '/auth/login', icon: LogIn, group: 'Autentikasi' },
  { key: 'register', label: 'Daftar Akun Baru', route: '/auth/register', icon: User, group: 'Autentikasi' },
  { key: 'forgot', label: 'Reset Password', route: '/auth/forgot-password', icon: KeyRound, group: 'Pemulihan' },
  { key: 'verify', label: 'Verifikasi OTP Email', route: '/auth/verify-email', icon: Mail, group: 'Pemulihan' },
];

export function BuyerPortalBody({ section, setSection, expanded = false, onAction }) {
  const [orderTab, setOrderTab] = useState('active');
  const [powerState, setPowerState] = useState({ 'demo-vps-1': 'RUNNING', 'demo-vps-2': 'RUNNING' });

  const togglePower = (id, label) => {
    setPowerState((prev) => ({ ...prev, [id]: label }));
    if (onAction) onAction(`Perintah ${label} dikirim ke instance ${id} (Sandbox Preview)`);
  };

  if (section === 'vps') {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 style={{ fontSize: expanded ? 22 : 17, fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>VPS Saya (2 Instance Aktif)</h3>
            <p style={{ fontSize: expanded ? 13.5 : 12, color: '#64748b', margin: '4px 0 0' }}>Kelola power, noVNC console HTML5, rebuild OS, dan pantau penggunaan bandwidth.</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={() => setSection('vps-detail')} style={expanded ? tealBtnMd : tealBtnSm}>
              <Terminal size={14} /> Buka Console & Detail VPS #1
            </button>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: expanded ? 'repeat(auto-fit, minmax(360px, 1fr))' : '1fr', gap: 14 }}>
          {[
            { id: 'demo-vps-1', host: 'demo-cloud-01', ip: '192.0.2.10', os: 'Ubuntu 24.04 LTS', spec: '2 vCPU · 2 GB RAM · 40 GB NVMe', loc: 'Jakarta, Indonesia', bw: '170 GB / 1000 GB (17%)', node: 'JKT-KVM-01', cpu: '14%', ram: '32%' },
            { id: 'demo-vps-2', host: 'demo-fra-nvme-02', ip: '192.0.2.24', os: 'Debian 12 Bookworm', spec: '4 vCPU · 4 GB RAM · 80 GB NVMe', loc: 'Frankfurt, Germany', bw: '240 GB / 1000 GB (24%)', node: 'FRA-NVME-02', cpu: '22%', ram: '48%' },
          ].map((v) => (
            <div key={v.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: expanded ? 20 : 14, boxShadow: '0 4px 12px rgba(15,23,42,0.03)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: expanded ? 16 : 14, color: '#0f172a' }}>{v.host}</strong>
                    <span style={{ fontSize: 12, fontFamily: 'monospace', color: '#0f766e', fontWeight: 700, background: '#f0fdfa', border: '1px solid #99f6e4', padding: '2px 8px', borderRadius: 6 }}>{v.ip}</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{v.loc} · Node <code>{v.node}</code></div>
                </div>
                <span style={statusGreen}>{powerState[v.id] || 'RUNNING'}</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, padding: '10px 12px', background: '#f8fafc', borderRadius: 10, border: '1px solid #f1f5f9', marginBottom: 14, fontSize: 12 }}>
                <div><div style={{ color: '#64748b', fontSize: 11 }}>Spesifikasi</div><strong style={{ color: '#0f172a' }}>{v.spec.split(' · ')[0]} / {v.spec.split(' · ')[1]}</strong></div>
                <div><div style={{ color: '#64748b', fontSize: 11 }}>Sistem Operasi</div><strong style={{ color: '#0f172a' }}>{v.os}</strong></div>
                <div><div style={{ color: '#64748b', fontSize: 11 }}>Utilisasi</div><strong style={{ color: '#0d9488' }}>CPU {v.cpu} · RAM {v.ram}</strong></div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" onClick={() => setSection('vps-detail')} style={tealBtnSm}>
                  Panel Kontrol VPS <ArrowRight size={12} />
                </button>
                <button type="button" onClick={() => togglePower(v.id, 'REBOOTING')} style={outlineBtnSm}>
                  <RotateCw size={12} /> Reboot
                </button>
                <button type="button" onClick={() => togglePower(v.id, 'RUNNING')} style={outlineBtnSm}>
                  <Power size={12} /> Power On
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'vps-detail') {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" onClick={() => setSection('vps')} style={outlineBtnSm}><ArrowLeft size={12} /> Daftar VPS</button>
              <h3 style={{ fontSize: expanded ? 20 : 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>demo-cloud-01 (192.0.2.10)</h3>
              <span style={statusGreen}>RUNNING</span>
            </div>
            <p style={{ fontSize: 12.5, color: '#64748b', margin: '4px 0 0' }}>Node: JKT-KVM-01 (Proxmox VE) · Jakarta, Indonesia · Ubuntu 24.04 LTS</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => onAction && onAction('Reboot instance demo-cloud-01 berhasil dikirim')} style={outlineBtnSm}><RotateCw size={12} /> Reboot</button>
            <button type="button" onClick={() => onAction && onAction('Reinstall OS Ubuntu 24.04 LTS disimulasikan')} style={outlineBtnSm}><HardDrive size={12} /> Rebuild OS</button>
            <button type="button" onClick={() => onAction && onAction('Membuka sesi noVNC Console HTML5')} style={tealBtnSm}><Terminal size={12} /> Buka noVNC Console</button>
          </div>
        </div>

        <div style={expanded ? kpiGrid4Expanded : kpiGrid4}>
          <div style={expanded ? kpiBoxExpanded : kpiBox}><div style={kpiLbl}>CPU Usage</div><div style={expanded ? kpiValExpanded : kpiVal}>14.2%</div><div style={{ fontSize: 11.5, color: '#10b981', fontWeight: 600, marginTop: 4 }}>2 vCPU Dedicated</div></div>
          <div style={expanded ? kpiBoxExpanded : kpiBox}><div style={kpiLbl}>RAM Usage</div><div style={expanded ? kpiValExpanded : kpiVal}>640 MB / 2 GB</div><div style={{ fontSize: 11.5, color: '#0284c7', fontWeight: 600, marginTop: 4 }}>31% Memory Aktif</div></div>
          <div style={expanded ? kpiBoxExpanded : kpiBox}><div style={kpiLbl}>NVMe Storage</div><div style={expanded ? kpiValExpanded : kpiVal}>8.4 GB / 40 GB</div><div style={{ fontSize: 11.5, color: '#7c3aed', fontWeight: 600, marginTop: 4 }}>RAID-10 Enterprise</div></div>
          <div style={expanded ? kpiBoxExpanded : kpiBox}><div style={kpiLbl}>Bandwidth Bulanan</div><div style={expanded ? kpiValExpanded : kpiVal}>170 GB / 1 TB</div><div style={{ fontSize: 11.5, color: '#d97706', fontWeight: 600, marginTop: 4 }}>Reset 12 Des 2026</div></div>
        </div>

        <div style={{ background: '#0f172a', color: '#e2e8f0', borderRadius: 14, padding: expanded ? 18 : 14, fontFamily: 'monospace', fontSize: expanded ? 13 : 12, lineHeight: 1.65, marginTop: 14, border: '1px solid #1e293b' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', borderBottom: '1px solid #1e293b', paddingBottom: 8, marginBottom: 10 }}>
            <span>noVNC / SSH Terminal Preview — root@demo-cloud-01:~</span>
            <span style={{ color: '#2dd4bf', fontWeight: 700 }}>CONNECTED · TLS 1.3</span>
          </div>
          <div>Welcome to Ubuntu 24.04.1 LTS (GNU/Linux 6.8.0-45-generic x86_64)</div>
          <div>System load: 0.14, 0.09, 0.05 · Processes: 112 · IPv4: 192.0.2.10</div>
          <div style={{ color: '#5eead4', marginTop: 6 }}>root@demo-cloud-01:~# uptime && free -h</div>
          <div> 08:42:19 up 14 days, 6:18, 1 user, load average: 0.14, 0.09, 0.05</div>
          <div>              total        used        free      shared  buff/cache   available</div>
          <div>Mem:          2.0Gi       640Mi       890Mi        12Mi       470Mi       1.3Gi</div>
        </div>
      </div>
    );
  }

  if (section === 'orders') {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h3 style={{ fontSize: expanded ? 22 : 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>Riwayat Pesanan (3 Order)</h3>
            <p style={{ fontSize: expanded ? 13.5 : 12, color: '#64748b', margin: '3px 0 0' }}>Daftar pesanan VPS dan status perpanjangan layanan Anda.</p>
          </div>
          <Link href="/marketplace" style={tealBtnSm}><ShoppingBag size={13} /> Pesan Server Baru</Link>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            { id: 'demo-order', no: 'KPT-DEMO', pkg: 'Demo Cloud 2 (Jakarta)', spec: '2 vCPU · 2 GB RAM · 40 GB NVMe', price: 'Rp 100.000/bln', st: 'ACTIVE', exp: '12 Des 2026' },
            { id: 'demo-order-2', no: 'KPT-DEMO-2', pkg: 'Demo Cloud 4 (Frankfurt)', spec: '4 vCPU · 4 GB RAM · 80 GB NVMe', price: 'Rp 150.000/bln', st: 'ACTIVE', exp: '14 Des 2026' },
            { id: 'demo-order-3', no: 'KPT-DEMO-3', pkg: 'Demo Cloud 1 (Indonesia)', spec: '1 vCPU · 1 GB RAM · 20 GB NVMe', price: 'Rp 75.000/bln', st: 'PAID', exp: '15 Des 2026' },
          ].map((o) => (
            <div key={o.id} style={{ ...rowItemLink, background: '#fff', padding: expanded ? '14px 18px' : 12, borderRadius: 12 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: expanded ? 14.5 : 13, color: '#0f172a' }}>{o.pkg}</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Order #{o.no} · {o.spec} · Aktif s/d {o.exp}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 800, fontSize: expanded ? 14.5 : 13, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{o.price}</div>
                  <span style={o.st === 'ACTIVE' ? statusGreen : statusAmber}>{o.st}</span>
                </div>
                <button type="button" onClick={() => setSection('order-detail')} style={outlineBtnSm}>Detail</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'order-detail') {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button type="button" onClick={() => setSection('orders')} style={outlineBtnSm}><ArrowLeft size={12} /> Kembali ke Pesanan</button>
            <h3 style={{ fontSize: expanded ? 20 : 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>Detail Order #KPT-DEMO</h3>
            <span style={statusGreen}>ACTIVE</span>
          </div>
          <button type="button" onClick={() => setSection('vps-detail')} style={tealBtnSm}>Kelola VPS Terkait <ArrowRight size={12} /></button>
        </div>
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: expanded ? 22 : 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 16 }}>
            <div><div style={kpiLbl}>Paket Layanan</div><strong style={{ fontSize: 14, color: '#0f172a' }}>Demo Cloud 2 — Jakarta KVM</strong></div>
            <div><div style={kpiLbl}>Seller / Toko</div><strong style={{ fontSize: 14, color: '#0d9488' }}>Demo Cloud (Verified)</strong></div>
            <div><div style={kpiLbl}>Metode Pembayaran</div><strong style={{ fontSize: 14, color: '#0f172a' }}>QRIS Instan (Lunas)</strong></div>
            <div><div style={kpiLbl}>Total Tagihan</div><strong style={{ fontSize: 14, color: '#0f172a' }}>Rp 100.000 / bulan</strong></div>
          </div>
          <div style={{ padding: 14, background: '#f8fafc', borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12.5, color: '#334155' }}>
            <strong>Informasi Provisioning:</strong> Hostname <code>demo-cloud-01</code> · IPv4 <code>192.0.2.10</code> · OS <code>Ubuntu 24.04 LTS</code> · Perpanjangan berikutnya: <strong>12 Des 2026</strong>.
          </div>
        </div>
      </div>
    );
  }

  if (section === 'wallet') {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h3 style={{ fontSize: expanded ? 22 : 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>Saldo & Wallet</h3>
            <p style={{ fontSize: expanded ? 13.5 : 12, color: '#64748b', margin: '3px 0 0' }}>Top-up instan via QRIS & Virtual Account atau tarik saldo ke rekening bank.</p>
          </div>
        </div>
        <div style={{ ...walletBannerStyle, padding: expanded ? '20px 24px' : '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#0f766e', letterSpacing: 0.5 }}>SALDO TERSEDIA</div>
            <div style={{ fontSize: expanded ? 28 : 22, fontWeight: 800, color: '#0f172a', margin: '4px 0', fontVariantNumeric: 'tabular-nums' }}>Rp 250.000</div>
            <div style={{ fontSize: 12, color: '#475569' }}>Total Top-Up: Rp 500.000 · Total Belanja: Rp 250.000</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={() => onAction && onAction('Simulasi Top-Up QRIS Rp 100.000 dibuka')} style={expanded ? tealBtnMd : tealBtnSm}><Plus size={14} /> Top Up QRIS</button>
            <button type="button" onClick={() => onAction && onAction('Simulasi Penarikan Saldo Wallet dibuka')} style={expanded ? outlineBtnMd : outlineBtnSm}>Tarik Saldo</button>
          </div>
        </div>
        <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[
            { desc: 'Top-up Saldo via QRIS Instan', amt: '+ Rp 500.000', date: '10 Nov 2026', pos: true },
            { desc: 'Pembayaran Order #KPT-DEMO (Demo Cloud 2)', amt: '- Rp 100.000', date: '12 Nov 2026', pos: false },
            { desc: 'Pembayaran Order #KPT-DEMO-2 (Demo Cloud 4)', amt: '- Rp 150.000', date: '14 Nov 2026', pos: false },
          ].map((tx, idx) => (
            <div key={idx} style={{ ...rowItemLink, background: '#fff', padding: expanded ? '14px 18px' : 12, borderRadius: 12 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>{tx.desc}</div>
                <div style={{ fontSize: 11.5, color: '#64748b' }}>{tx.date} · Status: SUCCESS</div>
              </div>
              <strong style={{ fontSize: 13.5, color: tx.pos ? '#059669' : '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{tx.amt}</strong>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'invoices') {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h3 style={{ fontSize: expanded ? 22 : 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>Tagihan & Invoices (3 Dokumen)</h3>
            <p style={{ fontSize: expanded ? 13.5 : 12, color: '#64748b', margin: '3px 0 0' }}>Unduh bukti pembayaran resmi dan kelola tagihan perpanjangan.</p>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            { inv: 'MINV-2026-1103', title: 'Perpanjangan Demo Cloud 1 — Jakarta', amt: 'Rp 75.000', st: 'UNPAID' },
            { inv: 'INV-2026-1102', title: 'Demo Cloud 4 — Frankfurt NVMe (Order #KPT-DEMO-2)', amt: 'Rp 150.000', st: 'PAID' },
            { inv: 'INV-2026-1101', title: 'Demo Cloud 2 — Jakarta KVM (Order #KPT-DEMO)', amt: 'Rp 100.000', st: 'PAID' },
          ].map((inv) => (
            <div key={inv.inv} style={{ ...rowItemLink, background: '#fff', padding: expanded ? '14px 18px' : 12, borderRadius: 12 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', fontFamily: 'monospace' }}>{inv.inv}</div>
                <div style={{ fontSize: 12, color: '#64748b' }}>{inv.title}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 800, fontSize: 13.5, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{inv.amt}</div>
                  <span style={inv.st === 'PAID' ? statusGreen : statusAmber}>{inv.st}</span>
                </div>
                {inv.st === 'UNPAID' && (
                  <button type="button" onClick={() => onAction && onAction(`Tagihan ${inv.inv} dibayar menggunakan Saldo Wallet`)} style={tealBtnSm}>Bayar</button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'support') {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h3 style={{ fontSize: expanded ? 22 : 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>Tiket Bantuan Support (2 Tiket)</h3>
            <p style={{ fontSize: expanded ? 13.5 : 12, color: '#64748b', margin: '3px 0 0' }}>Hubungi tim teknis & billing untuk bantuan konfigurasi server.</p>
          </div>
          <button type="button" onClick={() => onAction && onAction('Form Buat Tiket Support baru dibuka')} style={tealBtnSm}><Plus size={13} /> Buat Tiket Baru</button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            { no: 'TKT-2026-101', sub: 'Permintaan setup rDNS / PTR Record untuk IP 192.0.2.10', cat: 'TECHNICAL · HIGH', st: 'IN_PROGRESS' },
            { no: 'TKT-2026-094', sub: 'Konfirmasi Faktur Pajak PPN Bulan November', cat: 'BILLING · MEDIUM', st: 'RESOLVED' },
          ].map((t) => (
            <div key={t.no} style={{ ...rowItemLink, background: '#fff', padding: expanded ? '14px 18px' : 12, borderRadius: 12 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>{t.sub}</div>
                <div style={{ fontSize: 11.5, color: '#64748b' }}>#{t.no} · {t.cat}</div>
              </div>
              <span style={t.st === 'RESOLVED' ? statusGreen : statusAmber}>{t.st}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'profile') {
    return (
      <div>
        <h3 style={{ fontSize: expanded ? 22 : 17, fontWeight: 800, color: '#0f172a', margin: '0 0 14px' }}>Profil Akun & Keamanan 2FA</h3>
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: expanded ? 22 : 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
          <div><div style={kpiLbl}>Nama Lengkap</div><strong style={{ fontSize: 14.5, color: '#0f172a' }}>Demo Customer</strong></div>
          <div><div style={kpiLbl}>Email Terverifikasi</div><strong style={{ fontSize: 14.5, color: '#0d9488' }}>demo@example.invalid ✓</strong></div>
          <div><div style={kpiLbl}>Nomor WhatsApp</div><strong style={{ fontSize: 14.5, color: '#0f172a' }}>+62 812-3456-7890</strong></div>
          <div><div style={kpiLbl}>Autentikasi 2FA (TOTP)</div><span style={statusGreen}>AKTIF (Google Authenticator)</span></div>
        </div>
      </div>
    );
  }

  // Default: 'dashboard'
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: expanded ? 20 : 12 }}>
        <div>
          <span style={{ fontSize: expanded ? 11 : 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, color: '#0d9488', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Sparkles size={12} /> CLIENT AREA
          </span>
          <h3 style={{ fontSize: expanded ? 24 : 17, fontWeight: 800, color: '#0f172a', margin: '3px 0', letterSpacing: '-0.02em' }}>
            Selamat datang kembali, <span style={{ color: '#0d9488' }}>Demo</span>.
          </h3>
          <p style={{ fontSize: expanded ? 13.5 : 12, color: '#64748b', margin: 0 }}>Kelola server aktif, pantau pesanan, dan top-up saldo instan.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {expanded && (
            <button type="button" onClick={() => setSection('wallet')} style={outlineBtnMd}>
              <Wallet size={14} /> Top Up Saldo
            </button>
          )}
          <Link href="/marketplace" style={expanded ? tealBtnMd : tealBtnSm}><ShoppingBag size={expanded ? 14 : 13} /> Belanja VPS <ArrowUpRight size={12} /></Link>
        </div>
      </div>

      <div style={expanded ? kpiGrid4Expanded : kpiGrid4}>
        <div style={expanded ? kpiBoxExpanded : kpiBox} onClick={() => setSection('vps')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={kpiIcon('#0284c7', '#e0f2fe', expanded)}><Server size={expanded ? 17 : 14} /></span>
            <span style={{ fontSize: 10.5, fontWeight: 700, color: '#059669', background: '#ecfdf5', padding: '2px 7px', borderRadius: 999 }}>ONLINE</span>
          </div>
          <div style={expanded ? kpiValExpanded : kpiVal}>2</div>
          <div style={kpiLbl}>VPS Aktif</div>
          {expanded && <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 3 }}>Jakarta & Frankfurt NVMe</div>}
        </div>
        <div style={expanded ? kpiBoxExpanded : kpiBox} onClick={() => setSection('orders')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={kpiIcon('#d97706', '#fef3c7', expanded)}><Package size={expanded ? 17 : 14} /></span>
            <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0d9488', background: '#f0fdfa', padding: '2px 7px', borderRadius: 999 }}>+3 minggu ini</span>
          </div>
          <div style={expanded ? kpiValExpanded : kpiVal}>3</div>
          <div style={kpiLbl}>Total Pesanan</div>
          {expanded && <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 3 }}>2 aktif · 1 dibayar</div>}
        </div>
        <div style={expanded ? kpiBoxExpanded : kpiBox} onClick={() => setSection('orders')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={kpiIcon('#ea580c', '#ffedd5', expanded)}><Clock size={expanded ? 17 : 14} /></span>
            {expanded && <span style={{ fontSize: 10.5, fontWeight: 700, color: '#d97706' }}>PROVISIONING</span>}
          </div>
          <div style={expanded ? kpiValExpanded : kpiVal}>1</div>
          <div style={kpiLbl}>Menunggu Provisioning</div>
          {expanded && <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 3 }}>Estimasi aktif &lt; 3 menit</div>}
        </div>
        <div style={expanded ? kpiBoxExpanded : kpiBox} onClick={() => setSection('wallet')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={kpiIcon('#0d9488', '#ccfbf1', expanded)}><Wallet size={expanded ? 17 : 14} /></span>
            {expanded && <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0d9488' }}>AUTO-RENEW</span>}
          </div>
          <div style={{ ...(expanded ? kpiValExpanded : kpiVal), fontSize: expanded ? 22 : 15 }}>Rp 250.000</div>
          <div style={kpiLbl}>Saldo Wallet</div>
          {expanded && <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 3 }}>Siap checkout instan</div>}
        </div>
      </div>

      <div
        style={{
          ...walletBannerStyle,
          padding: expanded ? '18px 22px' : '10px 12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#0f766e', textTransform: 'uppercase', letterSpacing: 0.5 }}>SALDO WALLET AKTIF</div>
          <div style={{ fontSize: expanded ? 26 : 20, fontWeight: 800, color: '#0f172a', margin: '2px 0', fontVariantNumeric: 'tabular-nums' }}>Rp 250.000</div>
          <div style={{ fontSize: expanded ? 12.5 : 11.5, color: '#475569' }}>Siap digunakan untuk perpanjangan otomatis & checkout instan tanpa antre verifikasi</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => setSection('wallet')} style={expanded ? tealBtnMd : tealBtnSm}>Top Up Saldo <ArrowRight size={13} /></button>
          <button type="button" onClick={() => setSection('vps-detail')} style={expanded ? outlineBtnMd : outlineBtnSm}>Kelola VPS #1</button>
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: expanded ? 14 : 10, padding: expanded ? 18 : 12, marginTop: expanded ? 16 : 10, boxShadow: expanded ? '0 2px 10px rgba(15,23,42,0.03)' : 'none' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: expanded ? 14 : 8, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <strong style={{ fontSize: expanded ? 15 : 12.5, color: '#0f172a' }}>Instance VPS Saya & Pesanan Terbaru</strong>
            {expanded && <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Klik pada instance atau pesanan untuk membuka kontrol penuh</div>}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" onClick={() => setOrderTab('active')} style={tabChip(orderTab === 'active')}>VPS Aktif (2)</button>
            <button type="button" onClick={() => setOrderTab('orders')} style={tabChip(orderTab === 'orders')}>Pesanan (3)</button>
          </div>
        </div>

        {orderTab === 'active' ? (
          <div style={{ display: 'grid', gridTemplateColumns: expanded ? 'repeat(auto-fit, minmax(300px, 1fr))' : '1fr', gap: expanded ? 12 : 8 }}>
            {[
              { id: 'demo-vps-1', host: 'demo-cloud-01', ip: '192.0.2.10', os: 'Ubuntu 24.04 LTS', spec: '2 vCPU · 2 GB RAM · 40 GB NVMe', loc: 'Jakarta, ID', cpu: '14%', ram: '32%' },
              { id: 'demo-vps-2', host: 'demo-fra-nvme-02', ip: '192.0.2.24', os: 'Debian 12', spec: '4 vCPU · 4 GB RAM · 80 GB NVMe', loc: 'Frankfurt, DE', cpu: '22%', ram: '48%' },
            ].map((v) => (
              <div key={v.id} onClick={() => setSection('vps-detail')} style={{ ...rowItemLink, padding: expanded ? '14px 16px' : '7px 10px', borderRadius: expanded ? 12 : 8, background: expanded ? '#f8fafc' : '#f8fafc', cursor: 'pointer' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: expanded ? 14 : 12.5, color: '#0f172a' }}>{v.host}</span>
                    {expanded && <span style={{ fontSize: 11, color: '#0f766e', background: '#ccfbf1', padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>{v.os}</span>}
                  </div>
                  <div style={{ fontSize: expanded ? 12 : 11.5, color: '#64748b', marginTop: 2 }}>{v.spec} · {v.loc}</div>
                  {expanded && <div style={{ fontSize: 11, color: '#0d9488', fontWeight: 600, marginTop: 4 }}>Load: CPU {v.cpu} · RAM {v.ram}</div>}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={statusGreen}>RUNNING</span>
                  <div style={{ fontSize: expanded ? 12 : 11, fontFamily: 'monospace', color: '#334155', fontWeight: 600, marginTop: 4 }}>{v.ip}</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: expanded ? 'repeat(auto-fit, minmax(260px, 1fr))' : '1fr', gap: expanded ? 10 : 6 }}>
            {[
              { id: 'demo-order', no: 'KPT-DEMO', pkg: 'Demo Cloud 2 (Jakarta)', price: 'Rp 100.000', st: 'ACTIVE' },
              { id: 'demo-order-2', no: 'KPT-DEMO-2', pkg: 'Demo Cloud 4 (Germany)', price: 'Rp 150.000', st: 'ACTIVE' },
              { id: 'demo-order-3', no: 'KPT-DEMO-3', pkg: 'Demo Cloud 1 (Indonesia)', price: 'Rp 75.000', st: 'PAID' },
            ].map((o) => (
              <div key={o.no} onClick={() => setSection('order-detail')} style={{ ...rowItemLink, padding: expanded ? '12px 14px' : '7px 10px', cursor: 'pointer' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: expanded ? 13.5 : 12.5, color: '#0f172a' }}>{o.pkg}</div>
                  <div style={{ fontSize: 11.5, color: '#64748b' }}>Order #{o.no} · Demo Cloud</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, fontSize: expanded ? 13.5 : 12.5, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{o.price}</div>
                  <span style={o.st === 'ACTIVE' ? statusGreen : statusAmber}>{o.st}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export function BuyerPreviewCard({ fullPage = false }) {
  const [section, setSection] = useState('dashboard');
  const currentMeta = BUYER_SECTIONS.find((s) => s.key === section) || BUYER_SECTIONS[0];

  return (
    <section style={cardShellStyle} aria-label="Preview UI Buyer">
      <header style={{ ...cardHeaderStyle, background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={roleIconBadge}><User size={16} /></span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: 14, color: '#fff' }}>1. Buyer Portal (Client Area)</strong>
              <span style={pillBadge}>ROLE: BUYER</span>
            </div>
            <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.85)' }}>Rute: <code>{currentMeta.route}</code> · Akun: demo@example.invalid</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <PortalLink to={currentMeta.route} style={openRouteBtn}>Buka {currentMeta.route} <ArrowUpRight size={13} /></PortalLink>
        </div>
      </header>

      <div style={{ ...miniLayoutStyle, gridTemplateColumns: fullPage ? '210px 1fr' : '155px 1fr' }}>
        <aside style={miniSidebarStyle}>
          <div style={miniBrandStyle}><span style={miniDot('#0d9488')} /> NodeKPT Client</div>
          {BUYER_SECTIONS.slice(0, fullPage ? 9 : 6).map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSection(item.key)}
                style={{
                  ...miniNavItem,
                  ...(active ? miniNavActive : {}),
                  border: 'none',
                  background: active ? '#f0fdfa' : 'transparent',
                  width: '100%',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <Icon size={13} /> {item.label}
                {item.count != null && <span style={miniCount}>{item.count}</span>}
              </button>
            );
          })}
          <div style={{ marginTop: 'auto', paddingTop: 8, borderTop: '1px solid #f1f5f9' }}>
            <PortalLink to={currentMeta.route} style={{ ...tealBtnSm, width: '100%', justifyContent: 'center', fontSize: 11 }}>
              Halaman Penuh <ArrowUpRight size={11} />
            </PortalLink>
          </div>
        </aside>

        <div style={{ ...miniMainStyle, padding: fullPage ? 22 : 14 }}>
          <BuyerPortalBody section={section} setSection={setSection} expanded={fullPage} />
        </div>
      </div>
    </section>
  );
}

export function SellerPortalBody({ section, setSection, expanded = false, onAction }) {
  const [viewTab, setViewTab] = useState('nodes');
  const currentMeta = SELLER_SECTIONS.find((s) => s.key === section) || SELLER_SECTIONS[0];

  if (section !== 'dashboard') {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h3 style={{ fontSize: expanded ? 22 : 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>{currentMeta.label} — Demo Cloud</h3>
            <p style={{ fontSize: expanded ? 13.5 : 12, color: '#64748b', margin: '3px 0 0' }}>Manajemen operasional toko & hypervisor ({currentMeta.route}).</p>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" onClick={() => setSection('dashboard')} style={outlineBtnSm}><ArrowLeft size={12} /> Dashboard</button>
            {onAction && (
              <button type="button" onClick={() => onAction(`Aksi tambah data pada ${currentMeta.label} berhasil disimulasikan`)} style={skyBtnSm}>
                <Plus size={12} /> Tambah Baru
              </button>
            )}
          </div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: expanded ? 20 : 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {section === 'nodes' && [
            { name: 'JKT-KVM-01 (pve-jkt01.demo.invalid:8006)', sub: 'Proxmox VE 8.2 · Jakarta, Indonesia · 18/32 VM Aktif · Uptime 99.98%', st: 'ACTIVE' },
            { name: 'FRA-NVME-02 (vf-fra02.demo.invalid:443)', sub: 'VirtFusion · Frankfurt, Germany · 12/24 VM Aktif · Uptime 99.95%', st: 'ACTIVE' },
          ].map((n) => (
            <div key={n.name} style={{ ...rowItemLink, padding: expanded ? '14px 16px' : 10 }}>
              <div><strong style={{ fontSize: 13.5, color: '#0f172a' }}>{n.name}</strong><div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{n.sub}</div></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={statusGreen}>{n.st}</span>
                <button type="button" onClick={() => onAction && onAction(`Ping & Test API Node ${n.name}: OK (12ms)`)} style={outlineBtnSm}>Test Koneksi</button>
              </div>
            </div>
          ))}
          {section === 'packages' && [
            { name: 'Demo Cloud 1', sub: '1 vCPU · 1 GB RAM · 20 GB NVMe · Indonesia (JKT-KVM-01)', price: 'Rp 75.000/bln', stock: '14 slot' },
            { name: 'Demo Cloud 2', sub: '2 vCPU · 2 GB RAM · 40 GB NVMe · Germany (FRA-NVME-02)', price: 'Rp 100.000/bln', stock: '12 slot' },
            { name: 'Demo Cloud 3', sub: '3 vCPU · 3 GB RAM · 60 GB NVMe · Indonesia (JKT-KVM-01)', price: 'Rp 125.000/bln', stock: '9 slot' },
            { name: 'Demo Cloud 4', sub: '4 vCPU · 4 GB RAM · 80 GB NVMe · Germany (FRA-NVME-02)', price: 'Rp 150.000/bln', stock: '8 slot' },
          ].map((p) => (
            <div key={p.name} style={{ ...rowItemLink, padding: expanded ? '14px 16px' : 10 }}>
              <div><strong style={{ fontSize: 13.5, color: '#0f172a' }}>{p.name}</strong><div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{p.sub} · Stok: {p.stock}</div></div>
              <strong style={{ fontSize: 13.5, color: '#0284c7', fontVariantNumeric: 'tabular-nums' }}>{p.price}</strong>
            </div>
          ))}
          {section === 'orders' && [
            { no: 'KPT-DEMO', sub: 'Demo Customer · Demo Cloud 2 (2 vCPU / 2 GB)', price: 'Rp 100.000', st: 'ACTIVE' },
            { no: 'KPT-DEMO-2', sub: 'Demo Customer · Demo Cloud 4 (4 vCPU / 4 GB)', price: 'Rp 150.000', st: 'ACTIVE' },
            { no: 'KPT-DEMO-3', sub: 'Demo Customer · Demo Cloud 1 (1 vCPU / 1 GB)', price: 'Rp 75.000', st: 'PAID' },
          ].map((o) => (
            <div key={o.no} style={{ ...rowItemLink, padding: expanded ? '14px 16px' : 10 }}>
              <div><strong style={{ fontSize: 13.5, color: '#0f172a' }}>Order #{o.no}</strong><div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{o.sub}</div></div>
              <div style={{ textAlign: 'right' }}><strong style={{ fontSize: 13.5, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{o.price}</strong><div><span style={statusGreen}>{o.st}</span></div></div>
            </div>
          ))}
          {section === 'vps' && [
            { host: 'demo-cloud-01 (192.0.2.10)', sub: 'Buyer: Demo Customer · JKT-KVM-01 · Ubuntu 24.04 LTS', st: 'RUNNING' },
            { host: 'demo-fra-nvme-02 (192.0.2.24)', sub: 'Buyer: Demo Customer · FRA-NVME-02 · Debian 12', st: 'RUNNING' },
          ].map((v) => (
            <div key={v.host} style={{ ...rowItemLink, padding: expanded ? '14px 16px' : 10 }}>
              <div><strong style={{ fontSize: 13.5, color: '#0f172a' }}>{v.host}</strong><div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{v.sub}</div></div>
              <span style={statusGreen}>{v.st}</span>
            </div>
          ))}
          {section === 'finance' && (
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>Saldo Siap Tarik: Rp 500.000 · Pending Hold (3 Hari): Rp 150.000</div>
              <div style={{ fontSize: 12.5, color: '#475569', marginBottom: 14 }}>Rekening Tujuan: BCA · 8810293841 a/n PT Demo Cloud Nusantara</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" onClick={() => onAction && onAction('Permintaan pencairan Rp 500.000 ke BCA 8810293841 berhasil dikirim')} style={skyBtnSm}>
                  Cairkan Rp 500.000 Sekarang <ArrowRight size={12} />
                </button>
                <button type="button" onClick={() => setSection('orders')} style={outlineBtnSm}>Lihat Riwayat Mutasi</button>
              </div>
            </div>
          )}
          {section === 'promotions' && [
            { code: 'CLOUDHEMAT20', desc: 'Diskon 20% pembelian bulan pertama Demo Cloud 2 & 4', used: '18 / 50 kuota' },
            { code: 'MIGRASIKPT', desc: 'Potongan Rp 25.000 untuk pelanggan baru', used: '9 / 100 kuota' },
          ].map((c) => (
            <div key={c.code} style={{ ...rowItemLink, padding: expanded ? '14px 16px' : 10 }}>
              <div><strong style={{ fontSize: 13.5, color: '#0284c7', fontFamily: 'monospace' }}>{c.code}</strong><div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{c.desc}</div></div>
              <span style={statusGreen}>{c.used}</span>
            </div>
          ))}
          {section === 'profile' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
              <div><div style={kpiLbl}>Nama Toko</div><strong style={{ fontSize: 14.5 }}>Demo Cloud</strong></div>
              <div><div style={kpiLbl}>Slug URL</div><strong style={{ fontSize: 14.5, color: '#0284c7' }}>/store/demo-cloud</strong></div>
              <div><div style={kpiLbl}>Status Verifikasi</div><span style={statusGreen}>KYC APPROVED</span></div>
              <div><div style={kpiLbl}>Rating Toko</div><strong style={{ fontSize: 14.5 }}>4.9 ★ (28 Ulasan)</strong></div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: expanded ? 20 : 12 }}>
        <div>
          <span style={{ fontSize: expanded ? 11 : 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, color: '#0284c7', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Sparkles size={12} /> SELLER CENTRE · VERIFIED STORE
          </span>
          <h3 style={{ fontSize: expanded ? 24 : 17, fontWeight: 800, color: '#0f172a', margin: '3px 0', letterSpacing: '-0.02em' }}>
            Selamat datang kembali, <span style={{ color: '#0284c7' }}>Demo Cloud</span>.
          </h3>
          <p style={{ fontSize: expanded ? 13.5 : 12, color: '#64748b', margin: 0 }}>Pantau node hypervisor Proxmox/VirtFusion, paket VPS, dan pencairan dana.</p>
        </div>
        <button type="button" onClick={() => setSection('packages')} style={expanded ? skyBtnMd : skyBtnSm}><Package size={expanded ? 14 : 13} /> Kelola Paket <ArrowUpRight size={12} /></button>
      </div>

      <div style={expanded ? kpiGrid4Expanded : kpiGrid4}>
        <div style={expanded ? kpiBoxExpanded : kpiBox} onClick={() => setSection('finance')}>
          <span style={kpiIcon('#0d9488', '#ccfbf1', expanded)}><Wallet size={expanded ? 17 : 14} /></span>
          <div style={{ ...(expanded ? kpiValExpanded : kpiVal), fontSize: expanded ? 22 : 15 }}>Rp 500.000</div>
          <div style={kpiLbl}>Saldo Tersedia</div>
        </div>
        <div style={expanded ? kpiBoxExpanded : kpiBox} onClick={() => setSection('orders')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={kpiIcon('#d97706', '#fef3c7', expanded)}><TrendingUp size={expanded ? 17 : 14} /></span>
            <span style={{ fontSize: 10.5, fontWeight: 700, color: '#059669', background: '#ecfdf5', padding: '2px 7px', borderRadius: 999 }}>+3 minggu ini</span>
          </div>
          <div style={expanded ? kpiValExpanded : kpiVal}>14</div>
          <div style={kpiLbl}>Total Penjualan</div>
        </div>
        <div style={expanded ? kpiBoxExpanded : kpiBox} onClick={() => setSection('packages')}>
          <span style={kpiIcon('#7c3aed', '#ede9fe', expanded)}><Package size={expanded ? 17 : 14} /></span>
          <div style={expanded ? kpiValExpanded : kpiVal}>6</div>
          <div style={kpiLbl}>Paket Aktif</div>
        </div>
        <div style={expanded ? kpiBoxExpanded : kpiBox} onClick={() => setSection('orders')}>
          <span style={kpiIcon('#ea580c', '#ffedd5', expanded)}><Clock size={expanded ? 17 : 14} /></span>
          <div style={expanded ? kpiValExpanded : kpiVal}>1</div>
          <div style={kpiLbl}>Pesanan Perlu Proses</div>
        </div>
      </div>

      <div
        style={{
          ...walletBannerStyle,
          background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
          borderColor: '#bae6fd',
          padding: expanded ? '18px 22px' : '10px 12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#0369a1', textTransform: 'uppercase', letterSpacing: 0.5 }}>PENGHASILAN TOKO SIAP CAIR</div>
          <div style={{ fontSize: expanded ? 26 : 20, fontWeight: 800, color: '#0f172a', margin: '2px 0', fontVariantNumeric: 'tabular-nums' }}>
            Rp 500.000 <span style={{ fontSize: 12.5, fontWeight: 600, color: '#64748b' }}>(Total Revenue: Rp 1.850.000)</span>
          </div>
          <div style={{ fontSize: expanded ? 12.5 : 11.5, color: '#475569' }}>Bebas hold & reservasi · Pencairan otomatis ke rekening bank / e-wallet</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" onClick={() => setSection('finance')} style={expanded ? skyBtnMd : skyBtnSm}>Tarik Dana <ArrowRight size={12} /></button>
          <button type="button" onClick={() => setSection('nodes')} style={expanded ? outlineBtnMd : outlineBtnSm}>Kelola Node</button>
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: expanded ? 14 : 10, padding: expanded ? 18 : 12, marginTop: expanded ? 16 : 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: expanded ? 14 : 8 }}>
          <strong style={{ fontSize: expanded ? 15 : 12.5, color: '#0f172a' }}>Infrastruktur Node & Katalog Paket</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" onClick={() => setViewTab('nodes')} style={tabChip(viewTab === 'nodes')}>Node Server (2)</button>
            <button type="button" onClick={() => setViewTab('packages')} style={tabChip(viewTab === 'packages')}>Paket VPS (6)</button>
          </div>
        </div>

        {viewTab === 'nodes' ? (
          <div style={{ display: 'grid', gridTemplateColumns: expanded ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr', gap: expanded ? 12 : 8 }}>
            {[
              { name: 'JKT-KVM-01', type: 'PROXMOX', loc: 'Jakarta, Indonesia', vms: '18 / 32 VM aktif' },
              { name: 'FRA-NVME-02', type: 'VIRTFUSION', loc: 'Frankfurt, Germany', vms: '12 / 24 VM aktif' },
            ].map((n) => (
              <div key={n.name} onClick={() => setSection('nodes')} style={{ ...rowItemLink, padding: expanded ? '14px 16px' : '7px 10px', cursor: 'pointer' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: expanded ? 14 : 12.5, color: '#0f172a' }}>{n.name}</div>
                  <div style={{ fontSize: 11.5, color: '#64748b', display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                    <Wrench size={11} /> {n.type} · <MapPin size={11} /> {n.loc}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={statusGreen}>ACTIVE</span>
                  <div style={{ fontSize: 11, color: '#475569', marginTop: 3 }}>{n.vms}</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: expanded ? 'repeat(auto-fit, minmax(240px, 1fr))' : '1fr', gap: expanded ? 10 : 6 }}>
            {[
              { name: 'Demo Cloud 1', spec: '1 vCPU · 1 GB · 20 GB', price: 'Rp 75.000/bln', loc: 'Indonesia' },
              { name: 'Demo Cloud 2', spec: '2 vCPU · 2 GB · 40 GB', price: 'Rp 100.000/bln', loc: 'Germany' },
              { name: 'Demo Cloud 3', spec: '3 vCPU · 3 GB · 60 GB', price: 'Rp 125.000/bln', loc: 'Indonesia' },
            ].map((p) => (
              <div key={p.name} onClick={() => setSection('packages')} style={{ ...rowItemLink, padding: expanded ? '12px 14px' : '7px 10px', cursor: 'pointer' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: expanded ? 13.5 : 12, color: '#0f172a' }}>{p.name}</div>
                  <div style={{ fontSize: 11.5, color: '#64748b' }}>{p.spec} · {p.loc}</div>
                </div>
                <span style={{ fontWeight: 700, fontSize: 12.5, color: '#0284c7', fontVariantNumeric: 'tabular-nums' }}>{p.price}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export function SellerPreviewCard({ fullPage = false }) {
  const [section, setSection] = useState('dashboard');
  const currentMeta = SELLER_SECTIONS.find((s) => s.key === section) || SELLER_SECTIONS[0];

  return (
    <section style={cardShellStyle} aria-label="Preview UI Seller">
      <header style={{ ...cardHeaderStyle, background: 'linear-gradient(135deg, #0369a1 0%, #0ea5e9 100%)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={roleIconBadge}><Store size={16} /></span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: 14, color: '#fff' }}>2. Seller Centre (Toko & Node)</strong>
              <span style={pillBadge}>ROLE: SELLER</span>
            </div>
            <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.85)' }}>Rute: <code>{currentMeta.route}</code> · Toko: Demo Cloud (KYC Approved)</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <PortalLink to={currentMeta.route} style={openRouteBtn}>Buka {currentMeta.route} <ArrowUpRight size={13} /></PortalLink>
        </div>
      </header>

      <div style={{ ...miniLayoutStyle, gridTemplateColumns: fullPage ? '210px 1fr' : '155px 1fr' }}>
        <aside style={miniSidebarStyle}>
          <div style={miniBrandStyle}><span style={miniDot('#0ea5e9')} /> Seller Centre</div>
          {SELLER_SECTIONS.slice(0, fullPage ? 8 : 6).map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSection(item.key)}
                style={{
                  ...miniNavItem,
                  ...(active ? { background: '#f0f9ff', color: '#0284c7', fontWeight: 700 } : {}),
                  border: 'none',
                  background: active ? '#f0f9ff' : 'transparent',
                  width: '100%',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <Icon size={13} /> {item.label}
                {item.count != null && <span style={miniCount}>{item.count}</span>}
              </button>
            );
          })}
          <div style={{ marginTop: 'auto', paddingTop: 8, borderTop: '1px solid #f1f5f9' }}>
            <PortalLink to={currentMeta.route} style={{ ...skyBtnSm, width: '100%', justifyContent: 'center', fontSize: 11 }}>
              Halaman Penuh <ArrowUpRight size={11} />
            </PortalLink>
          </div>
        </aside>

        <div style={{ ...miniMainStyle, padding: fullPage ? 22 : 14 }}>
          <SellerPortalBody section={section} setSection={setSection} expanded={fullPage} />
        </div>
      </div>
    </section>
  );
}

export function AdminPortalBody({ section, setSection, expanded = false, onAction }) {
  const [adminTab, setAdminTab] = useState('balances');
  const currentMeta = ADMIN_SECTIONS.find((s) => s.key === section) || ADMIN_SECTIONS[0];

  if (section !== 'dashboard') {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h3 style={{ fontSize: expanded ? 22 : 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>Admin Console — {currentMeta.label}</h3>
            <p style={{ fontSize: expanded ? 13.5 : 12, color: '#64748b', margin: '3px 0 0' }}>Kontrol operasional platform NodeKPT ({currentMeta.route}).</p>
          </div>
          <button type="button" onClick={() => setSection('dashboard')} style={outlineBtnSm}><ArrowLeft size={12} /> Kembali ke Overview</button>
        </div>

        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: expanded ? 20 : 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {section === 'orders' && [
            { no: 'KPT-DEMO', buyer: 'demo@example.invalid', seller: 'Demo Cloud', pkg: 'Demo Cloud 2 (Jakarta)', amt: 'Rp 100.000', st: 'ACTIVE' },
            { no: 'KPT-DEMO-2', buyer: 'demo@example.invalid', seller: 'Demo Cloud', pkg: 'Demo Cloud 4 (Frankfurt)', amt: 'Rp 150.000', st: 'ACTIVE' },
            { no: 'KPT-DEMO-3', buyer: 'demo@example.invalid', seller: 'Demo Cloud', pkg: 'Demo Cloud 1 (Indonesia)', amt: 'Rp 75.000', st: 'PAID' },
          ].map((o) => (
            <div key={o.no} style={{ ...rowItemLink, padding: expanded ? '14px 16px' : 10 }}>
              <div><strong style={{ fontSize: 13.5, color: '#0f172a' }}>#{o.no} · {o.pkg}</strong><div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Buyer: {o.buyer} · Seller: {o.seller}</div></div>
              <div style={{ textAlign: 'right' }}><strong style={{ fontSize: 13.5, fontVariantNumeric: 'tabular-nums' }}>{o.amt}</strong><div><span style={statusGreen}>{o.st}</span></div></div>
            </div>
          ))}
          {section === 'finance' && (
            <div>
              <div style={expanded ? kpiGrid4Expanded : kpiGrid4}>
                <div style={expanded ? kpiBoxExpanded : kpiBox}><div style={kpiLbl}>Platform Revenue</div><div style={expanded ? kpiValExpanded : kpiVal}>Rp 18,45 Jt</div></div>
                <div style={expanded ? kpiBoxExpanded : kpiBox}><div style={kpiLbl}>Kewajiban Wallet Buyer</div><div style={expanded ? kpiValExpanded : kpiVal}>Rp 250.000</div></div>
                <div style={expanded ? kpiBoxExpanded : kpiBox}><div style={kpiLbl}>Saldo Seller Siap Cair</div><div style={expanded ? kpiValExpanded : kpiVal}>Rp 500.000</div></div>
                <div style={expanded ? kpiBoxExpanded : kpiBox}><div style={kpiLbl}>Escrow Hold (3 Hari)</div><div style={expanded ? kpiValExpanded : kpiVal}>Rp 150.000</div></div>
              </div>
              <div style={{ fontSize: 13, color: '#475569' }}>Semua pencairan seller dan rekonsiliasi gateway QRIS / Virtual Account berjalan normal.</div>
            </div>
          )}
          {section === 'disputes' && (
            <div style={{ ...rowItemLink, background: '#fef2f2', borderColor: '#fecaca', padding: 14 }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 13.5, color: '#991b1b', fontFamily: 'monospace' }}>DSP-2026-019 · SERVICE_DOWN</div>
                <div style={{ fontSize: 12, color: '#7f1d1d', marginTop: 2 }}>Buyer: Demo Customer vs Seller: Demo Cloud · Order #KPT-DEMO (Rp 100.000)</div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" onClick={() => onAction && onAction('Keputusan Mediasi: Refund penuh ke Wallet Buyer disetujui')} style={indigoBtnSm}>Refund Buyer</button>
                <button type="button" onClick={() => onAction && onAction('Keputusan Mediasi: Dana diteruskan ke Seller')} style={outlineBtnSm}>Lepaskan ke Seller</button>
              </div>
            </div>
          )}
          {section === 'users' && [
            { name: 'Demo Customer', email: 'demo@example.invalid', role: 'BUYER', bal: 'Rp 250.000' },
            { name: 'Demo Cloud Owner', email: 'seller@example.invalid', role: 'SELLER', bal: 'Rp 650.000' },
            { name: 'Demo Super Admin', email: 'admin@example.invalid', role: 'ADMIN', bal: 'Full Access (*)' },
          ].map((u) => (
            <div key={u.email} style={{ ...rowItemLink, padding: expanded ? '14px 16px' : 10 }}>
              <div><strong style={{ fontSize: 13.5, color: '#0f172a' }}>{u.name}</strong><div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{u.email} · Role: {u.role}</div></div>
              <strong style={{ fontSize: 13, color: '#4f46e5', fontVariantNumeric: 'tabular-nums' }}>{u.bal}</strong>
            </div>
          ))}
          {section === 'tickets' && [
            { no: 'TKT-2026-101', sub: 'Permintaan setup rDNS / PTR Record untuk IP 192.0.2.10', prio: 'HIGH · SLA BREACHED' },
            { no: 'TKT-2026-094', sub: 'Konfirmasi Faktur Pajak PPN Bulan November', prio: 'MEDIUM · RESOLVED' },
          ].map((t) => (
            <div key={t.no} style={{ ...rowItemLink, padding: expanded ? '14px 16px' : 10 }}>
              <div><strong style={{ fontSize: 13.5, color: '#0f172a' }}>#{t.no} · {t.sub}</strong><div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{t.prio}</div></div>
              <button type="button" onClick={() => onAction && onAction(`Balasan admin untuk tiket #${t.no} terkirim`)} style={indigoBtnSm}>Balas Tiket</button>
            </div>
          ))}
          {(section === 'site-design' || section === 'settings') && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong style={{ fontSize: 14, color: '#0f172a' }}>Konfigurasi Global NodeKPT ({currentMeta.label})</strong>
                <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>Tema: Light/Dark Tokenized · Komisi Platform: 5% · Hold Escrow: 72 Jam</div>
              </div>
              <button type="button" onClick={() => onAction && onAction('Pengaturan platform berhasil disimpan (Sandbox Preview)')} style={indigoBtnSm}>
                <Check size={13} /> Simpan Perubahan
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: expanded ? '12px 16px' : '8px 10px', marginBottom: expanded ? 16 : 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={15} color="#dc2626" />
          <span style={{ fontSize: 12.5, fontWeight: 700, color: '#991b1b' }}>Sedang Berkasus (1):</span>
          <span style={{ fontSize: 12.5, color: '#7f1d1d' }}>Tiket #demo-ticket-1 lewat SLA (Permintaan setup rDNS PTR Record VPS Jakarta)</span>
        </div>
        <button type="button" onClick={() => setSection('tickets')} style={{ border: 'none', background: 'none', fontSize: 12, fontWeight: 700, color: '#dc2626', cursor: 'pointer' }}>Buka Tiket →</button>
      </div>

      <div style={expanded ? kpiGrid4Expanded : kpiGrid4}>
        <div style={expanded ? kpiBoxExpanded : kpiBox} onClick={() => setSection('users')}>
          <span style={kpiIcon('#0d9488', '#ccfbf1', expanded)}><Users size={expanded ? 17 : 14} /></span>
          <div style={expanded ? kpiValExpanded : kpiVal}>148</div>
          <div style={kpiLbl}>Total Users (18 Seller)</div>
        </div>
        <div style={expanded ? kpiBoxExpanded : kpiBox} onClick={() => setSection('orders')}>
          <span style={kpiIcon('#10b981', '#d1fae5', expanded)}><Server size={expanded ? 17 : 14} /></span>
          <div style={expanded ? kpiValExpanded : kpiVal}>215</div>
          <div style={kpiLbl}>VPS Aktif</div>
        </div>
        <div style={expanded ? kpiBoxExpanded : kpiBox} onClick={() => setSection('finance')}>
          <span style={kpiIcon('#4f46e5', '#e0e7ff', expanded)}><Wallet size={expanded ? 17 : 14} /></span>
          <div style={{ ...(expanded ? kpiValExpanded : kpiVal), fontSize: expanded ? 22 : 14.5 }}>Rp 18,45 Jt</div>
          <div style={kpiLbl}>Platform Revenue</div>
        </div>
        <div style={expanded ? kpiBoxExpanded : kpiBox} onClick={() => setSection('disputes')}>
          <span style={kpiIcon('#dc2626', '#fee2e2', expanded)}><Scale size={expanded ? 17 : 14} /></span>
          <div style={expanded ? kpiValExpanded : kpiVal}>1</div>
          <div style={kpiLbl}>Sengketa Tunggu Admin</div>
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: expanded ? 14 : 10, padding: expanded ? 18 : 12, marginTop: expanded ? 16 : 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: expanded ? 14 : 8 }}>
          <strong style={{ fontSize: expanded ? 15 : 12.5, color: '#0f172a' }}>Monitor Saldo Client & Mediasi Sengketa</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" onClick={() => setAdminTab('balances')} style={tabChip(adminTab === 'balances')}>Saldo Client (Rp 900.000)</button>
            <button type="button" onClick={() => setAdminTab('disputes')} style={tabChip(adminTab === 'disputes')}>Antrian Sengketa (1)</button>
          </div>
        </div>

        {adminTab === 'balances' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: '#f8fafc', borderRadius: 8, fontSize: 12, color: '#475569' }}>
              <span>Subtotal Kewajiban: <strong style={{ color: '#0f172a' }}>Rp 900.000</strong></span>
              <span>Wallet Buyer: <strong>Rp 250.000</strong> · Seller: <strong>Rp 500.000</strong> · Pending: <strong>Rp 150.000</strong></span>
            </div>
            <div onClick={() => setSection('finance')} style={{ ...rowItemLink, padding: expanded ? '12px 16px' : '7px 10px', cursor: 'pointer' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>Demo Cloud Owner · <span style={{ color: '#0284c7' }}>SELLER</span></div>
                <div style={{ fontSize: 11.5, color: '#64748b' }}>seller@example.invalid · Toko: Demo Cloud</div>
              </div>
              <div style={{ textAlign: 'right', fontSize: 12.5 }}>
                <strong style={{ color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>Rp 650.000</strong>
                <div style={{ fontSize: 11, color: '#64748b' }}>Bebas hold: Rp 500.000</div>
              </div>
            </div>
            <div onClick={() => setSection('users')} style={{ ...rowItemLink, padding: expanded ? '12px 16px' : '7px 10px', cursor: 'pointer' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>Demo Customer · <span style={{ color: '#0d9488' }}>BUYER</span></div>
                <div style={{ fontSize: 11.5, color: '#64748b' }}>demo@example.invalid · Status: Aktif</div>
              </div>
              <div style={{ textAlign: 'right', fontSize: 12.5 }}>
                <strong style={{ color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>Rp 250.000</strong>
                <div style={{ fontSize: 11, color: '#64748b' }}>Wallet Belanja</div>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div onClick={() => setSection('disputes')} style={{ ...rowItemLink, background: '#fef2f2', borderColor: '#fecaca', padding: expanded ? '12px 16px' : '7px 10px', cursor: 'pointer' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#991b1b', fontFamily: 'monospace' }}>DSP-2026-019 · SERVICE_DOWN</div>
                <div style={{ fontSize: 12, color: '#7f1d1d' }}>Demo Customer vs Demo Cloud · Menunggu keputusan moderator</div>
              </div>
              <span style={{ ...statusAmber, background: '#fee2e2', color: '#dc2626' }}>AWAITING_ADMIN</span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export function AdminPreviewCard({ fullPage = false }) {
  const [section, setSection] = useState('dashboard');
  const currentMeta = ADMIN_SECTIONS.find((s) => s.key === section) || ADMIN_SECTIONS[0];

  return (
    <section style={cardShellStyle} aria-label="Preview UI Admin">
      <header style={{ ...cardHeaderStyle, background: 'linear-gradient(135deg, #312e81 0%, #4f46e5 100%)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={roleIconBadge}><ShieldCheck size={16} /></span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: 14, color: '#fff' }}>3. Admin Console (Platform Control)</strong>
              <span style={pillBadge}>ROLE: ADMIN</span>
            </div>
            <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.85)' }}>Rute: <code>{currentMeta.route}</code> · Sub-role: Demo Admin (Full Permissions <code>*</code>)</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <PortalLink to={currentMeta.route} style={openRouteBtn}>Buka {currentMeta.route} <ArrowUpRight size={13} /></PortalLink>
        </div>
      </header>

      <div style={{ ...miniLayoutStyle, gridTemplateColumns: fullPage ? '210px 1fr' : '155px 1fr' }}>
        <aside style={miniSidebarStyle}>
          <div style={miniBrandStyle}><span style={miniDot('#4f46e5')} /> Admin Console</div>
          {ADMIN_SECTIONS.slice(0, fullPage ? 8 : 6).map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSection(item.key)}
                style={{
                  ...miniNavItem,
                  ...(active ? { background: '#eef2ff', color: '#4f46e5', fontWeight: 700 } : {}),
                  border: 'none',
                  background: active ? '#eef2ff' : 'transparent',
                  width: '100%',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <Icon size={13} /> {item.label}
                {item.count != null && (
                  <span style={item.alert ? { ...miniCount, background: '#fee2e2', color: '#dc2626' } : miniCount}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
          <div style={{ marginTop: 'auto', paddingTop: 8, borderTop: '1px solid #f1f5f9' }}>
            <PortalLink to={currentMeta.route} style={{ ...indigoBtnSm, width: '100%', justifyContent: 'center', fontSize: 11 }}>
              Halaman Penuh <ArrowUpRight size={11} />
            </PortalLink>
          </div>
        </aside>

        <div style={{ ...miniMainStyle, padding: fullPage ? 22 : 14 }}>
          <AdminPortalBody section={section} setSection={setSection} expanded={fullPage} />
        </div>
      </div>
    </section>
  );
}

export function LoginPortalBody({ authPage = 'login', setAuthPage, expanded = false, onAction }) {
  const [email, setEmail] = useState('demo@example.invalid');
  const [password, setPassword] = useState('••••••••••••');
  const [name, setName] = useState('Demo Customer');
  const [showPass, setShowPass] = useState(false);
  const [simMode, setSimMode] = useState('normal'); // 'normal' | '2fa' | 'banned'
  const [totp, setTotp] = useState('482910');

  return (
    <div style={{ padding: expanded ? 28 : 14, background: 'linear-gradient(180deg, #f0fdfa 0%, #f8fafc 100%)', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>Simulasi State UI Login:</span>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => { setAuthPage && setAuthPage('login'); setSimMode('normal'); }} style={tabChip(authPage === 'login' && simMode === 'normal')}>
            <LogIn size={11} /> Form Login
          </button>
          <button type="button" onClick={() => { setAuthPage && setAuthPage('login'); setSimMode('2fa'); }} style={tabChip(authPage === 'login' && simMode === '2fa')}>
            <KeyRound size={11} /> Step 2FA TOTP
          </button>
          <button type="button" onClick={() => { setAuthPage && setAuthPage('login'); setSimMode('banned'); }} style={tabChip(authPage === 'login' && simMode === 'banned')}>
            <Ban size={11} /> Akun Diblokir
          </button>
          {setAuthPage && (
            <>
              <button type="button" onClick={() => setAuthPage('register')} style={tabChip(authPage === 'register')}>Daftar Akun</button>
              <button type="button" onClick={() => setAuthPage('forgot')} style={tabChip(authPage === 'forgot')}>Lupa Password</button>
            </>
          )}
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: expanded ? 28 : 18, boxShadow: '0 10px 28px rgba(15, 23, 42, 0.06)', maxWidth: 480, width: '100%', margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 15, color: '#0f172a' }}>
            <span style={miniDot('#0d9488')} /> NodeKPT
          </div>
          <h4 style={{ fontSize: expanded ? 20 : 17, fontWeight: 800, color: '#0f172a', margin: '4px 0 2px' }}>
            {authPage === 'register' ? 'Buat Akun NodeKPT Baru' : authPage === 'forgot' ? 'Reset Password Akun' : authPage === 'verify' ? 'Verifikasi Alamat Email' : 'Masuk ke Akun Anda'}
          </h4>
          <p style={{ fontSize: 12.5, color: '#64748b', margin: 0 }}>
            {authPage === 'register' ? 'Daftar gratis untuk memesan Cloud VPS & Bare Metal instan' : 'Kelola Cloud VPS, Bare Metal, dan toko Anda dalam satu portal'}
          </p>
        </div>

        {authPage === 'register' ? (
          <div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>Nama Lengkap</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} style={{ width: '100%', padding: '9px 11px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>Alamat Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ width: '100%', padding: '9px 11px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>Password Baru</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ width: '100%', padding: '9px 11px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
            </div>
            <button type="button" onClick={() => onAction ? onAction('Pendaftaran akun berhasil disimulasikan! Silakan masuk.') : (setAuthPage && setAuthPage('login'))} style={{ ...tealBtnSm, width: '100%', justifyContent: 'center', padding: '10px 12px' }}>
              Daftar Sekarang & Masuk Portal
            </button>
          </div>
        ) : authPage === 'forgot' ? (
          <div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>Masukkan Email Terdaftar</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ width: '100%', padding: '9px 11px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
            </div>
            <button type="button" onClick={() => onAction && onAction(`Tautan reset password telah dikirim ke ${email}`)} style={{ ...tealBtnSm, width: '100%', justifyContent: 'center', padding: '10px 12px' }}>
              Kirim Tautan Reset Password
            </button>
          </div>
        ) : authPage === 'verify' ? (
          <div style={{ textAlign: 'center' }}>
            <div style={{ padding: 12, background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 8, fontSize: 12.5, color: '#0f766e', marginBottom: 12 }}>
              Kode OTP 6-digit telah dikirim ke <strong>{email}</strong>
            </div>
            <PortalLink to="/buyer" style={{ ...tealBtnSm, width: '100%', justifyContent: 'center', padding: '10px 12px' }}>
              Verifikasi & Lanjut ke Dashboard Buyer
            </PortalLink>
          </div>
        ) : simMode === 'banned' ? (
          <div>
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 10, marginBottom: 10 }}>
              <strong style={{ fontSize: 12.5, color: '#b91c1c' }}>Akun Dinonaktifkan Sementara</strong>
              <p style={{ fontSize: 11.5, color: '#7f1d1d', margin: '4px 0 0' }}>Alasan: Aktivitas login mencurigakan terdeteksi oleh sistem keamanan.</p>
            </div>
            <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#334155', marginBottom: 4 }}>Ajukan Banding (Appeal)</label>
            <textarea
              readOnly
              value="Halo tim Admin, ini adalah aktivitas saya sendiri saat bepergian. Mohon aktifkan kembali akun saya."
              rows={2}
              style={{ width: '100%', padding: 8, borderRadius: 7, border: '1px solid #cbd5e1', fontSize: 12, color: '#0f172a', marginBottom: 8 }}
            />
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" onClick={() => { if (onAction) onAction('Banding berhasil dikirim ke tim Admin Moderasi'); setSimMode('normal'); }} style={{ ...tealBtnSm, flex: 1, justifyContent: 'center' }}>Kirim Banding</button>
              <button type="button" onClick={() => setSimMode('normal')} style={outlineBtnSm}>Kembali</button>
            </div>
          </div>
        ) : (
          <div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>Alamat Email</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', background: '#f8fafc' }}>
                <Mail size={14} color="#64748b" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ border: 'none', outline: 'none', background: 'transparent', width: '100%', fontSize: 13, color: '#0f172a' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <label style={{ fontWeight: 600, color: '#334155' }}>Password</label>
                <PortalLink to="/auth/forgot-password" style={{ color: '#0d9488', textDecoration: 'none', fontWeight: 600 }}>Lupa password?</PortalLink>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', background: '#f8fafc' }}>
                <Lock size={14} color="#64748b" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ border: 'none', outline: 'none', background: 'transparent', width: '100%', fontSize: 13, color: '#0f172a' }}
                />
                <button type="button" onClick={() => setShowPass((v) => !v)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b', display: 'flex' }}>
                  {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            {simMode === '2fa' && (
              <div style={{ marginBottom: 10, padding: 10, background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, color: '#0f766e', marginBottom: 4 }}>
                  <span>Kode Autentikator 2FA (TOTP 6 Digit)</span>
                  <span>Gunakan Backup Code</span>
                </div>
                <input
                  type="text"
                  value={totp}
                  onChange={(e) => setTotp(e.target.value)}
                  maxLength={6}
                  style={{ width: '100%', padding: '6px 10px', textAlign: 'center', letterSpacing: 4, fontFamily: 'monospace', fontSize: 14, fontWeight: 700, borderRadius: 6, border: '1px solid #14b8a6' }}
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: '#475569', marginBottom: 12 }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <input type="checkbox" defaultChecked /> Ingat saya & simpan email
              </label>
              <PortalLink to="/auth/register" style={{ color: '#0d9488', fontWeight: 600, textDecoration: 'none' }}>Daftar akun baru</PortalLink>
            </div>

            <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', marginBottom: 6, textAlign: 'center' }}>
              Klik untuk Masuk & Buka Portal Secara Langsung:
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              <PortalLink to="/buyer" style={{ ...tealBtnSm, justifyContent: 'center' }}>Masuk Buyer</PortalLink>
              <PortalLink to="/seller" style={{ ...skyBtnSm, justifyContent: 'center' }}>Masuk Seller</PortalLink>
              <PortalLink to="/admin" style={{ ...indigoBtnSm, justifyContent: 'center' }}>Masuk Admin</PortalLink>
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 14, fontSize: 12 }}>
        <PortalLink to="/auth/login" style={{ color: '#0f766e', fontWeight: 700 }}>Halaman Login Penuh →</PortalLink>
        <PortalLink to="/auth/register" style={{ color: '#475569', fontWeight: 600 }}>Halaman Register →</PortalLink>
        <PortalLink to="/auth/forgot-password" style={{ color: '#475569', fontWeight: 600 }}>Reset Password →</PortalLink>
      </div>
    </div>
  );
}

export function LoginPreviewCard({ fullPage = false }) {
  const [authPage, setAuthPage] = useState('login');
  return (
    <section style={cardShellStyle} aria-label="Preview UI Login">
      <header style={{ ...cardHeaderStyle, background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={roleIconBadge}><LogIn size={16} /></span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: 14, color: '#fff' }}>4. Auth & Login Portal</strong>
              <span style={pillBadge}>GUEST / AUTH</span>
            </div>
            <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.85)' }}>Rute: <code>/auth/login</code> · Mendukung Password, 2FA TOTP & Banding Banned</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <PortalLink to="/auth/login" style={openRouteBtn}>Buka /auth/login <ArrowUpRight size={13} /></PortalLink>
        </div>
      </header>
      <LoginPortalBody authPage={authPage} setAuthPage={setAuthPage} expanded={fullPage} />
    </section>
  );
}

/**
 * Maps any portal route (/buyer/*, /seller/*, /admin/*, /auth/*) to its portal + section key.
 */
export function parseFullRoute(route) {
  const clean = String(route || '/buyer').split('?')[0];
  if (clean.startsWith('/seller')) {
    if (clean.startsWith('/seller/nodes')) return { portal: 'seller', section: 'nodes', route: clean };
    if (clean.startsWith('/seller/packages')) return { portal: 'seller', section: 'packages', route: clean };
    if (clean.startsWith('/seller/orders')) return { portal: 'seller', section: 'orders', route: clean };
    if (clean.startsWith('/seller/customer-vps')) return { portal: 'seller', section: 'vps', route: clean };
    if (clean.startsWith('/seller/finance') || clean.startsWith('/seller/earnings') || clean.startsWith('/seller/analytics')) {
      return { portal: 'seller', section: 'finance', route: clean };
    }
    if (clean.startsWith('/seller/promotions')) return { portal: 'seller', section: 'promotions', route: clean };
    if (clean.startsWith('/seller/profile')) return { portal: 'seller', section: 'profile', route: clean };
    return { portal: 'seller', section: 'dashboard', route: '/seller' };
  }
  if (clean.startsWith('/admin')) {
    if (clean.startsWith('/admin/orders')) return { portal: 'admin', section: 'orders', route: clean };
    if (clean.startsWith('/admin/finance')) return { portal: 'admin', section: 'finance', route: clean };
    if (clean.startsWith('/admin/disputes')) return { portal: 'admin', section: 'disputes', route: clean };
    if (clean.startsWith('/admin/users')) return { portal: 'admin', section: 'users', route: clean };
    if (clean.startsWith('/admin/tickets')) return { portal: 'admin', section: 'tickets', route: clean };
    if (clean.startsWith('/admin/site-design')) return { portal: 'admin', section: 'site-design', route: clean };
    if (clean.startsWith('/admin/settings')) return { portal: 'admin', section: 'settings', route: clean };
    return { portal: 'admin', section: 'dashboard', route: '/admin' };
  }
  if (clean.startsWith('/auth')) {
    if (clean.startsWith('/auth/register')) return { portal: 'login', section: 'register', route: clean };
    if (clean.startsWith('/auth/forgot-password') || clean.startsWith('/auth/reset-password')) return { portal: 'login', section: 'forgot', route: clean };
    if (clean.startsWith('/auth/verify-email')) return { portal: 'login', section: 'verify', route: clean };
    return { portal: 'login', section: 'login', route: '/auth/login' };
  }
  if (clean.startsWith('/buyer/vps/')) return { portal: 'buyer', section: 'vps-detail', route: clean };
  if (clean.startsWith('/buyer/vps')) return { portal: 'buyer', section: 'vps', route: clean };
  if (clean.startsWith('/buyer/orders/')) return { portal: 'buyer', section: 'order-detail', route: clean };
  if (clean.startsWith('/buyer/orders')) return { portal: 'buyer', section: 'orders', route: clean };
  if (clean.startsWith('/buyer/wallet')) return { portal: 'buyer', section: 'wallet', route: clean };
  if (clean.startsWith('/buyer/invoices')) return { portal: 'buyer', section: 'invoices', route: clean };
  if (clean.startsWith('/buyer/support')) return { portal: 'buyer', section: 'support', route: clean };
  if (clean.startsWith('/buyer/profile') || clean.startsWith('/buyer/account')) return { portal: 'buyer', section: 'profile', route: clean };
  return { portal: 'buyer', section: 'dashboard', route: '/buyer' };
}

/**
 * Full-Viewport Enterprise SaaS Portal Workspace (Restored previous full layout + upgraded visual polish).
 */
function FullPagePortalOverlay({ fullRoute, onClose, onNavigate }) {
  const parsed = parseFullRoute(fullRoute);
  const [toastMsg, setToastMsg] = useState(null);

  const triggerToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const portalMeta = {
    buyer: {
      title: 'Buyer Portal (Client Area)',
      roleBadge: 'BUYER',
      accent: '#0d9488',
      accentSoft: '#f0fdfa',
      accentBorder: '#99f6e4',
      sections: BUYER_SECTIONS,
      accountName: 'Demo Customer',
      accountSub: 'demo@example.invalid · Saldo Rp 250.000',
    },
    seller: {
      title: 'Seller Centre (Toko & Node)',
      roleBadge: 'SELLER',
      accent: '#0284c7',
      accentSoft: '#f0f9ff',
      accentBorder: '#bae6fd',
      sections: SELLER_SECTIONS,
      accountName: 'Demo Cloud',
      accountSub: 'KYC Approved · Saldo Rp 500.000',
    },
    admin: {
      title: 'Admin Console (Platform Control)',
      roleBadge: 'ADMIN',
      accent: '#4f46e5',
      accentSoft: '#eef2ff',
      accentBorder: '#c7d2fe',
      sections: ADMIN_SECTIONS,
      accountName: 'Super Admin',
      accountSub: 'Full Permissions (*)',
    },
    login: {
      title: 'Auth & Login Portal',
      roleBadge: 'AUTH',
      accent: '#0d9488',
      accentSoft: '#f0fdfa',
      accentBorder: '#99f6e4',
      sections: AUTH_SECTIONS,
      accountName: 'Guest / Auth Flow',
      accountSub: 'Password · 2FA TOTP · Appeal',
    },
  }[parsed.portal];

  const activeSecObj = portalMeta.sections.find((s) => s.key === parsed.section) || portalMeta.sections[0];

  const handleSelectSection = (newKey) => {
    const target = portalMeta.sections.find((s) => s.key === newKey);
    if (target) onNavigate(target.route);
  };

  // Group sidebar items by their `group` label for a clean SaaS sidebar
  const groupedSections = portalMeta.sections.reduce((acc, item) => {
    const g = item.group || 'Menu';
    if (!acc[g]) acc[g] = [];
    acc[g].push(item);
    return acc;
  }, {});

  return (
    <div
      role="region"
      aria-label={`Halaman Penuh ${portalMeta.title}`}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: '#f8fafc',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'var(--font-primary, system-ui, -apple-system, sans-serif)',
      }}
    >
      {/* Top Preview Control Bar */}
      <div
        style={{
          background: '#0f172a',
          color: '#fff',
          padding: '8px 20px',
          borderBottom: '1px solid #1e293b',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 8,
              border: '1px solid #14b8a6',
              background: '#0d9488',
              color: '#fff',
              fontWeight: 700,
              fontSize: 12.5,
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={13} /> Kembali ke Preview 4 Portal
          </button>

          <div style={{ display: 'flex', gap: 4, background: '#1e293b', padding: 3, borderRadius: 9 }}>
            {[
              ['/buyer', 'Buyer Portal', 'buyer'],
              ['/seller', 'Seller Centre', 'seller'],
              ['/admin', 'Admin Console', 'admin'],
              ['/auth/login', 'Login UI', 'login'],
            ].map(([href, label, pKey]) => {
              const active = parsed.portal === pKey;
              return (
                <button
                  key={pKey}
                  type="button"
                  onClick={() => onNavigate(href)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 7,
                    border: 'none',
                    background: active ? '#2dd4bf' : 'transparent',
                    color: active ? '#0f172a' : '#cbd5e1',
                    fontWeight: active ? 800 : 600,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 12, color: '#94a3b8' }}>
            Rute Aktif: <code style={{ color: '#5eead4', fontWeight: 700 }}>{activeSecObj.route}</code>
          </span>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '5px 11px',
              borderRadius: 7,
              border: '1px solid #475569',
              background: 'rgba(255,255,255,0.04)',
              color: '#e2e8f0',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Tutup Halaman Penuh ✕
          </button>
        </div>
      </div>

      {/* Main Full-Page Dashboard Workspace */}
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '264px 1fr', minHeight: 0, overflow: 'hidden' }}>
        {/* Left Sidebar */}
        <aside
          style={{
            background: '#ffffff',
            borderRight: '1px solid #e2e8f0',
            padding: '18px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            overflowY: 'auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 10px 16px', borderBottom: '1px solid #f1f5f9', marginBottom: 8 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: `linear-gradient(135deg, ${portalMeta.accent} 0%, #0f172a 140%)`,
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: 16,
                boxShadow: '0 4px 10px rgba(13, 148, 136, 0.2)',
              }}
            >
              N
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: '#0f172a', letterSpacing: '-0.02em' }}>NodeKPT</div>
              <div style={{ fontSize: 11, fontWeight: 700, color: portalMeta.accent }}>{portalMeta.roleBadge} WORKSPACE</div>
            </div>
          </div>

          {Object.entries(groupedSections).map(([groupName, items]) => (
            <div key={groupName} style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.7, color: '#94a3b8', padding: '4px 10px 6px' }}>
                {groupName}
              </div>
              {items.map((item) => {
                const Icon = item.icon;
                const active = parsed.section === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectSection(item.key)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '9px 12px',
                      borderRadius: 9,
                      border: 'none',
                      background: active ? portalMeta.accentSoft : 'transparent',
                      color: active ? portalMeta.accent : '#475569',
                      fontWeight: active ? 700 : 600,
                      fontSize: 13,
                      width: '100%',
                      textAlign: 'left',
                      cursor: 'pointer',
                      marginBottom: 2,
                      transition: 'all 120ms ease',
                    }}
                  >
                    <Icon size={16} />
                    <span style={{ flex: 1 }}>{item.label}</span>
                    {item.count != null && (
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '1px 7px',
                          borderRadius: 999,
                          background: item.alert ? '#fee2e2' : active ? '#fff' : '#f1f5f9',
                          color: item.alert ? '#dc2626' : active ? portalMeta.accent : '#475569',
                        }}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}

          <div style={{ marginTop: 'auto', paddingTop: 14, borderTop: '1px solid #f1f5f9' }}>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 30, height: 30, borderRadius: '50%', background: portalMeta.accent, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 12 }}>
                  {portalMeta.accountName.charAt(0)}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{portalMeta.accountName}</div>
                  <div style={{ fontSize: 11, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{portalMeta.accountSub}</div>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Right Main Content Area */}
        <main style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
          {/* Top Workspace Subheader */}
          <header
            style={{
              background: '#ffffff',
              borderBottom: '1px solid #e2e8f0',
              padding: '14px 32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              position: 'sticky',
              top: 0,
              zIndex: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#64748b' }}>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>{portalMeta.title}</span>
              <ChevronRight size={14} />
              <span style={{ fontWeight: 700, color: portalMeta.accent }}>{activeSecObj.label}</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Link href="/marketplace" style={outlineBtnSm}>
                <ShoppingBag size={13} /> Katalog Marketplace
              </Link>
              <button
                type="button"
                onClick={onClose}
                style={{
                  ...outlineBtnSm,
                  color: '#475569',
                }}
              >
                Lihat Halaman Asli Di Bawah
              </button>
            </div>
          </header>

          <div style={{ padding: '28px 32px', maxWidth: 1280, width: '100%', margin: '0 auto', flex: 1 }}>
            {toastMsg && (
              <div
                style={{
                  marginBottom: 18,
                  padding: '12px 16px',
                  borderRadius: 12,
                  background: '#ecfdf5',
                  border: '1px solid #6ee7b7',
                  color: '#065f46',
                  fontSize: 13,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span>✓ {toastMsg}</span>
                <button type="button" onClick={() => setToastMsg(null)} style={{ border: 'none', background: 'none', color: '#065f46', cursor: 'pointer', fontWeight: 800 }}>✕</button>
              </div>
            )}

            {parsed.portal === 'buyer' && (
              <BuyerPortalBody
                section={parsed.section}
                setSection={handleSelectSection}
                expanded
                onAction={triggerToast}
              />
            )}
            {parsed.portal === 'seller' && (
              <SellerPortalBody
                section={parsed.section}
                setSection={handleSelectSection}
                expanded
                onAction={triggerToast}
              />
            )}
            {parsed.portal === 'admin' && (
              <AdminPortalBody
                section={parsed.section}
                setSection={handleSelectSection}
                expanded
                onAction={triggerToast}
              />
            )}
            {parsed.portal === 'login' && (
              <LoginPortalBody
                authPage={parsed.section}
                setAuthPage={handleSelectSection}
                expanded
                onAction={triggerToast}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

/** Full document navigation or instant full-page portal overlay. */
export default function PreviewToolbar() {
  const pathname = usePathname() || '/';
  const [openForPath, setOpenForPath] = useState('/');
  const [focusPortal, setFocusPortal] = useState('all'); // 'all' | 'buyer' | 'seller' | 'admin' | 'login'
  const [fullPageRoute, setFullPageRoute] = useState(null);
  const showcaseOpen = openForPath === pathname;

  const canHandlePortalRoute = (to) => {
    if (!to || typeof to !== 'string') return false;
    return (
      to === '/buyer' || to.startsWith('/buyer/')
      || to === '/seller' || to.startsWith('/seller/')
      || to === '/admin' || to.startsWith('/admin/')
      || to === '/auth' || to.startsWith('/auth/')
    );
  };

  const openFullRoute = (to) => {
    setFullPageRoute(to);
  };

  const activeGroup = fullPageRoute
    ? parseFullRoute(fullPageRoute).portal
    : pathname.startsWith('/buyer')
      ? 'buyer'
      : pathname.startsWith('/seller')
        ? 'seller'
        : pathname.startsWith('/admin')
          ? 'admin'
          : pathname.startsWith('/auth')
            ? 'login'
            : null;

  const sublinks = activeGroup ? PORTAL_SUBLINKS[activeGroup] : null;

  return (
    <PortalNavContext.Provider value={{ canHandle: canHandlePortalRoute, openFullRoute }}>
      {fullPageRoute && (
        <FullPagePortalOverlay
          fullRoute={fullPageRoute}
          onClose={() => setFullPageRoute(null)}
          onNavigate={(nextRoute) => setFullPageRoute(nextRoute)}
        />
      )}

      <nav
        aria-label="UI preview"
        data-preview-toolbar
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 9999,
          background: '#0f172a',
          color: '#fff',
          font: '13px system-ui, -apple-system, sans-serif',
          borderBottom: '1px solid #1e293b',
          boxShadow: '0 4px 12px rgba(2, 6, 23, 0.25)',
        }}
      >
        <div
          style={{
            maxWidth: 1440,
            margin: '0 auto',
            padding: '8px 16px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px 16px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 10px' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 10px',
                borderRadius: 999,
                background: 'rgba(20, 184, 166, 0.18)',
                color: '#5eead4',
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              <CheckCircle2 size={13} /> Preview UI · Data Contoh
            </span>

            {[
              ['/', 'Home'],
              ['/marketplace', 'Katalog'],
              ['/buyer', 'Buyer'],
              ['/seller', 'Seller'],
              ['/admin', 'Admin'],
              ['/auth/login', 'Login'],
            ].map(([href, label]) => {
              const isCurrent = fullPageRoute
                ? (href !== '/' && (fullPageRoute === href || fullPageRoute.startsWith(`${href}/`)))
                : (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`));
              if (href === '/') {
                return (
                  <Link
                    key={href}
                    href="/"
                    onClick={() => setFullPageRoute(null)}
                    style={{
                      color: isCurrent ? '#0f172a' : '#e2e8f0',
                      background: isCurrent ? '#2dd4bf' : 'rgba(255,255,255,0.07)',
                      padding: '5px 11px',
                      borderRadius: 7,
                      fontWeight: isCurrent ? 700 : 600,
                      textDecoration: 'none',
                      fontSize: 12.5,
                      transition: 'all 150ms ease',
                    }}
                  >
                    {label}
                  </Link>
                );
              }
              return (
                <PortalLink
                  key={href}
                  to={href}
                  style={{
                    color: isCurrent ? '#0f172a' : '#e2e8f0',
                    background: isCurrent ? '#2dd4bf' : 'rgba(255,255,255,0.07)',
                    padding: '5px 11px',
                    borderRadius: 7,
                    fontWeight: isCurrent ? 700 : 600,
                    textDecoration: 'none',
                    fontSize: 12.5,
                    transition: 'all 150ms ease',
                  }}
                >
                  {label}
                </PortalLink>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                setFullPageRoute(null);
                setFocusPortal('all');
                setOpenForPath(showcaseOpen ? null : pathname);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 12px',
                borderRadius: 7,
                border: '1px solid #14b8a6',
                background: showcaseOpen ? '#0d9488' : 'rgba(13, 148, 136, 0.2)',
                color: '#fff',
                fontWeight: 700,
                fontSize: 12.5,
                cursor: 'pointer',
              }}
            >
              {showcaseOpen ? <Minimize2 size={13} /> : <LayoutGrid size={13} />}
              {showcaseOpen ? 'Tutup Panel 4 Portal' : 'Tampilkan 4 Portal (Buyer · Seller · Admin · Login)'}
            </button>
          </div>
        </div>

        {/* Contextual sub-route bar when viewing Buyer, Seller, Admin, or Login */}
        {sublinks && (
          <div
            style={{
              background: '#1e293b',
              borderTop: '1px solid #334155',
              padding: '6px 16px',
            }}
          >
            <div
              style={{
                maxWidth: 1440,
                margin: '0 auto',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: 11.5, color: '#94a3b8', fontWeight: 700, marginRight: 4 }}>
                Sub-halaman {activeGroup.toUpperCase()}:
              </span>
              {sublinks.map(([href, label]) => {
                const active = (fullPageRoute || pathname) === href;
                return (
                  <PortalLink
                    key={href}
                    to={href}
                    style={{
                      fontSize: 12,
                      padding: '3px 9px',
                      borderRadius: 6,
                      textDecoration: 'none',
                      fontWeight: active ? 700 : 500,
                      color: active ? '#5eead4' : '#cbd5e1',
                      background: active ? 'rgba(20, 184, 166, 0.16)' : 'transparent',
                    }}
                  >
                    {label}
                  </PortalLink>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Multi-Portal UI Preview Hub (Buyer, Seller, Admin, Login) */}
      {showcaseOpen && (
        <section
          aria-label="Preview UI Buyer Seller Admin Login"
          style={{
            background: '#f1f5f9',
            borderBottom: '2px solid #cbd5e1',
            padding: '20px 16px 28px',
            fontFamily: 'var(--font-primary, system-ui, sans-serif)',
          }}
        >
          <div style={{ maxWidth: 1400, margin: '0 auto' }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 16,
                background: '#fff',
                padding: '14px 18px',
                borderRadius: 14,
                border: '1px solid #e2e8f0',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      background: '#0d9488',
                      color: '#fff',
                      fontSize: 11,
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: 999,
                      letterSpacing: 0.4,
                    }}
                  >
                    LIVE SANDBOX
                  </span>
                  <h2 style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', margin: 0 }}>
                    Preview UI NodeKPT — Buyer, Seller, Admin & Login
                  </h2>
                </div>
                <p style={{ fontSize: 12.5, color: '#475569', margin: '4px 0 0' }}>
                  Lihat keempat antarmuka sekaligus di bawah ini, pilih tab fokus per role, atau klik <strong>Buka /buyer</strong>, <strong>/seller</strong>, <strong>/admin</strong>, <strong>/auth/login</strong> untuk membuka halaman penuh.
                </p>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  ['all', 'Semua 4 Portal (Grid)', LayoutGrid],
                  ['buyer', 'Buyer UI', User],
                  ['seller', 'Seller UI', Store],
                  ['admin', 'Admin UI', ShieldCheck],
                  ['login', 'Login UI', LogIn],
                ].map(([key, label, Icon]) => {
                  const active = focusPortal === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFocusPortal(key)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '7px 12px',
                        borderRadius: 8,
                        border: active ? '1px solid #0d9488' : '1px solid #cbd5e1',
                        background: active ? '#0d9488' : '#f8fafc',
                        color: active ? '#fff' : '#334155',
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <Icon size={14} /> {label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setOpenForPath(null)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '7px 11px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#fff',
                    color: '#64748b',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Lihat Halaman di Bawah ↓
                </button>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: focusPortal === 'all' ? 'repeat(auto-fit, minmax(min(100%, 580px), 1fr))' : '1fr',
                gap: 18,
              }}
            >
              {(focusPortal === 'all' || focusPortal === 'buyer') && <BuyerPreviewCard fullPage={focusPortal === 'buyer'} />}
              {(focusPortal === 'all' || focusPortal === 'seller') && <SellerPreviewCard fullPage={focusPortal === 'seller'} />}
              {(focusPortal === 'all' || focusPortal === 'admin') && <AdminPreviewCard fullPage={focusPortal === 'admin'} />}
              {(focusPortal === 'all' || focusPortal === 'login') && <LoginPreviewCard fullPage={focusPortal === 'login'} />}
            </div>
          </div>
        </section>
      )}
    </PortalNavContext.Provider>
  );
}

const cardShellStyle = {
  background: '#ffffff',
  borderRadius: 16,
  border: '1px solid #cbd5e1',
  boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.07)',
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
};

const cardHeaderStyle = {
  padding: '12px 16px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 10,
  flexWrap: 'wrap',
};

const roleIconBadge = {
  width: 32,
  height: 32,
  borderRadius: 9,
  background: 'rgba(255, 255, 255, 0.2)',
  color: '#fff',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const pillBadge = {
  fontSize: 10,
  fontWeight: 800,
  padding: '2px 7px',
  borderRadius: 999,
  background: 'rgba(255, 255, 255, 0.22)',
  color: '#fff',
  letterSpacing: 0.4,
};

const openRouteBtn = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
  padding: '6px 11px',
  borderRadius: 8,
  background: '#ffffff',
  color: '#0f172a',
  fontSize: 12,
  fontWeight: 700,
  textDecoration: 'none',
  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.12)',
};

const miniLayoutStyle = {
  display: 'grid',
  gridTemplateColumns: '155px 1fr',
  minHeight: 370,
  background: '#f8fafc',
};

const miniSidebarStyle = {
  background: '#ffffff',
  borderRight: '1px solid #e2e8f0',
  padding: '12px 8px',
  display: 'flex',
  flexDirection: 'column',
  gap: 3,
};

const miniBrandStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  fontWeight: 800,
  fontSize: 12.5,
  color: '#0f172a',
  padding: '4px 8px 10px',
  borderBottom: '1px solid #f1f5f9',
  marginBottom: 4,
};

const miniDot = (bg) => ({
  width: 9,
  height: 9,
  borderRadius: '50%',
  background: bg,
  display: 'inline-block',
});

const miniNavItem = {
  display: 'flex',
  alignItems: 'center',
  gap: 7,
  padding: '6px 8px',
  borderRadius: 7,
  fontSize: 12,
  fontWeight: 600,
  color: '#475569',
  textDecoration: 'none',
};

const miniNavActive = {
  background: '#f0fdfa',
  color: '#0d9488',
  fontWeight: 700,
};

const miniCount = {
  marginLeft: 'auto',
  fontSize: 10.5,
  fontWeight: 700,
  background: '#f1f5f9',
  color: '#334155',
  padding: '1px 6px',
  borderRadius: 999,
};

const miniMainStyle = {
  padding: 14,
  display: 'flex',
  flexDirection: 'column',
};

const kpiGrid4 = {
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  gap: 8,
  marginBottom: 10,
};

const kpiGrid4Expanded = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
  gap: 14,
  marginBottom: 18,
};

const kpiBox = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: 10,
  padding: '8px 10px',
  cursor: 'pointer',
};

const kpiBoxExpanded = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: 14,
  padding: '16px 18px',
  cursor: 'pointer',
  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
};

const kpiIcon = (color, bg, expanded = false) => ({
  width: expanded ? 36 : 26,
  height: expanded ? 36 : 26,
  borderRadius: expanded ? 10 : 7,
  background: bg,
  color,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: expanded ? 8 : 4,
});

const kpiVal = {
  fontSize: 17,
  fontWeight: 800,
  color: '#0f172a',
  lineHeight: 1.2,
  fontVariantNumeric: 'tabular-nums',
};

const kpiValExpanded = {
  fontSize: 26,
  fontWeight: 800,
  color: '#0f172a',
  lineHeight: 1.15,
  letterSpacing: '-0.02em',
  fontVariantNumeric: 'tabular-nums',
};

const kpiLbl = {
  fontSize: 11.5,
  color: '#64748b',
  fontWeight: 600,
};

const walletBannerStyle = {
  background: 'linear-gradient(135deg, #f0fdfa 0%, #ccfbf1 100%)',
  border: '1px solid #99f6e4',
  borderRadius: 12,
  padding: '10px 12px',
};

const tealBtnSm = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
  padding: '6px 10px',
  borderRadius: 7,
  background: '#0d9488',
  color: '#fff',
  fontSize: 11.5,
  fontWeight: 700,
  textDecoration: 'none',
  border: 'none',
  cursor: 'pointer',
};

const tealBtnMd = {
  ...tealBtnSm,
  padding: '9px 15px',
  borderRadius: 9,
  fontSize: 12.5,
};

const skyBtnSm = {
  ...tealBtnSm,
  background: '#0284c7',
};

const skyBtnMd = {
  ...tealBtnMd,
  background: '#0284c7',
};

const indigoBtnSm = {
  ...tealBtnSm,
  background: '#4f46e5',
};

const outlineBtnSm = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
  padding: '6px 10px',
  borderRadius: 7,
  background: '#fff',
  color: '#334155',
  border: '1px solid #cbd5e1',
  fontSize: 11.5,
  fontWeight: 600,
  textDecoration: 'none',
  cursor: 'pointer',
};

const outlineBtnMd = {
  ...outlineBtnSm,
  padding: '9px 15px',
  borderRadius: 9,
  fontSize: 12.5,
};

const tabChip = (active) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '5px 10px',
  borderRadius: 7,
  fontSize: 11.5,
  fontWeight: 700,
  border: active ? '1px solid #0d9488' : '1px solid #e2e8f0',
  background: active ? '#f0fdfa' : '#f8fafc',
  color: active ? '#0f766e' : '#64748b',
  cursor: 'pointer',
});

const rowItemLink = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  padding: '7px 10px',
  borderRadius: 8,
  border: '1px solid #e2e8f0',
  background: '#f8fafc',
  textDecoration: 'none',
};

const statusGreen = {
  display: 'inline-block',
  fontSize: 10,
  fontWeight: 800,
  padding: '2px 7px',
  borderRadius: 999,
  background: '#d1fae5',
  color: '#065f46',
};

const statusAmber = {
  display: 'inline-block',
  fontSize: 10,
  fontWeight: 800,
  padding: '2px 7px',
  borderRadius: 999,
  background: '#fef3c7',
  color: '#92400e',
};
