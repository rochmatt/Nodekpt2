/** Standalone UI sandbox. This module never forwards requests to a real API. */
import { siteDesign } from './siteDesign.mjs';
export const previewPackages = Array.from({ length: 6 }, (_, i) => ({
  id: `demo-package-${i + 1}`, slug: `demo-cloud-${i + 1}`, name: `Demo Cloud ${i + 1}`,
  priceMonthly: 75000 + i * 25000, vcpu: i + 1, ramMb: (i + 1) * 1024,
  diskGb: (i + 1) * 20, bandwidthGb: 1000, stock: 8, stockLeft: 8, totalSold: 12 + i,
  location: i % 2 ? 'Germany' : 'Indonesia', fulfillmentType: 'AUTO', isActive: true,
  seller: { id: 'demo-seller', storeName: 'Demo Cloud', isVerified: true },
  images: [{ url: '/design/datacenter.webp' }],
}));
export const previewVps = {
  id: 'demo-vps-1', hostname: 'demo-cloud-01', status: 'RUNNING', ipAddress: '192.0.2.10',
  ipv6Address: '2001:db8:40::10',
  osName: 'Ubuntu 24.04 LTS', osTemplate: 'ubuntu-24.04', vmid: '1041', vmId: '1041',
  loginUsername: 'root', rootPassword: 'Kpt#Demo2026!Root',
  createdAt: '2026-11-12T10:05:00Z',
  specs: { vcpu: 2, ramMb: 2048, diskGb: 40 },
  node: { id: 'demo-node', name: 'Demo Jakarta', location: 'Jakarta', type: 'PROXMOX' },
  subscription: { id: 'sub-demo-1', status: 'ACTIVE', cancelledAt: null },
  order: { id: 'demo-order', orderNumber: 'KPT-DEMO', status: 'ACTIVE', amount: 100000, billingCycle: 'MONTHLY',
    currentPeriodEnd: '2026-12-12T10:00:00Z', expiresAt: '2026-12-12T10:00:00Z',
    package: { ...previewPackages[1], backupEnabled: true, maxSnapshots: 3, backupRetainDays: 7 },
    seller: { id: 'demo-seller', storeName: 'Demo Cloud' }, buyer: { id: 'demo-user', name: 'Demo Customer', email: 'demo@example.invalid' } },
};
const previewVps2 = {
  id: 'demo-vps-2', hostname: 'demo-fra-nvme-02', status: 'RUNNING', ipAddress: '192.0.2.24',
  ipv6Address: '2001:db8:de::24',
  osName: 'Debian 12 Bookworm', osTemplate: 'debian-12', vmid: '2088', vmId: '2088',
  loginUsername: 'root', rootPassword: 'Kpt#Fra2026!Root',
  createdAt: '2026-11-14T14:22:00Z',
  specs: { vcpu: 4, ramMb: 4096, diskGb: 80 },
  node: { id: 'demo-node-2', name: 'Demo Frankfurt', location: 'Germany', type: 'VIRTFUSION' },
  subscription: { id: 'sub-demo-2', status: 'ACTIVE', cancelledAt: null },
  order: { id: 'demo-order-2', orderNumber: 'KPT-DEMO-2', status: 'ACTIVE', amount: 150000, billingCycle: 'MONTHLY',
    currentPeriodEnd: '2026-12-14T14:20:00Z', expiresAt: '2026-12-14T14:20:00Z',
    package: { ...previewPackages[3], backupEnabled: true, maxSnapshots: 3, backupRetainDays: 7 },
    seller: { id: 'demo-seller', storeName: 'Demo Cloud' }, buyer: { id: 'demo-user', name: 'Demo Customer', email: 'demo@example.invalid' } },
};
const order = { id: 'demo-order', orderNumber: 'KPT-DEMO', status: 'ACTIVE', amount: 100000,
  totalAmount: 100000, billingCycle: 'MONTHLY', paymentMethod: 'QRIS',
  createdAt: '2026-11-12T10:00:00Z', paidAt: '2026-11-12T10:05:00Z', currentPeriodEnd: '2026-12-12T10:00:00Z', expiresAt: '2026-12-12T10:00:00Z',
  package: previewPackages[1], seller: { id: 'demo-seller', storeName: 'Demo Cloud' },
  buyer: { id: 'demo-user', name: 'Demo Customer', email: 'demo@example.invalid' },
  vpsInstance: previewVps, reviewEligibility: { eligible: true, reason: null } };
const order2 = { id: 'demo-order-2', orderNumber: 'KPT-DEMO-2', status: 'ACTIVE', amount: 150000,
  totalAmount: 150000, billingCycle: 'MONTHLY', paymentMethod: 'WALLET',
  createdAt: '2026-11-14T14:20:00Z', paidAt: '2026-11-14T14:22:00Z', currentPeriodEnd: '2026-12-14T14:20:00Z', expiresAt: '2026-12-14T14:20:00Z',
  package: previewPackages[3], seller: { id: 'demo-seller', storeName: 'Demo Cloud' },
  buyer: { id: 'demo-user', name: 'Demo Customer', email: 'demo@example.invalid' },
  vpsInstance: previewVps2, reviewEligibility: { eligible: false, reason: 'already_reviewed' } };
const order3 = { id: 'demo-order-3', orderNumber: 'KPT-DEMO-3', status: 'PAID', amount: 75000,
  totalAmount: 75000, billingCycle: 'MONTHLY', paymentMethod: 'WALLET',
  createdAt: '2026-11-15T09:15:00Z', paidAt: '2026-11-15T09:16:00Z', currentPeriodEnd: '2026-12-15T09:15:00Z', expiresAt: '2026-12-15T09:15:00Z',
  package: previewPackages[0], seller: { id: 'demo-seller', storeName: 'Demo Cloud' },
  buyer: { id: 'demo-user', name: 'Demo Customer', email: 'demo@example.invalid' },
  vpsInstance: null, reviewEligibility: { eligible: false, reason: 'not_active' } };
const demoOrders = [order, order2, order3];
const demoNodes = [
  { id: 'demo-node', name: 'JKT-KVM-01', type: 'PROXMOX', location: 'Jakarta, Indonesia', status: 'ACTIVE', isActive: true, healthOk: true, healthCheckedAt: '2026-11-15T14:00:00Z', totalVms: 18, maxVms: 32, host: 'pve-jkt01.demo.invalid', port: 8006, _count: { vpsInstances: 18, packages: 3 } },
  { id: 'demo-node-2', name: 'FRA-NVME-02', type: 'VIRTFUSION', location: 'Frankfurt, Germany', status: 'ACTIVE', isActive: true, healthOk: true, healthCheckedAt: '2026-11-15T14:00:00Z', totalVms: 12, maxVms: 24, host: 'vf-fra02.demo.invalid', port: 443, _count: { vpsInstances: 12, packages: 3 } },
];
const demoTickets = [
  {
    id: 'demo-ticket-1', ticketNumber: 'TKT-2026-101', subject: 'Permintaan setup rDNS / PTR Record untuk IP 192.0.2.10',
    category: 'TECHNICAL', priority: 'HIGH', status: 'IN_PROGRESS', createdAt: '2026-11-14T08:30:00Z', updatedAt: '2026-11-15T10:15:00Z',
    user: { id: 'demo-user', name: 'Demo Customer', email: 'demo@example.invalid', role: 'BUYER' },
    assignedAdmin: { id: 'demo-admin', name: 'Demo Admin', email: 'admin@example.invalid' },
    order: { id: 'demo-order', orderNumber: 'KPT-DEMO' },
    _count: { messages: 3 },
    messages: [
      { id: 'tm-1', senderRole: 'BUYER', sender: { name: 'Demo Customer', role: 'BUYER' }, body: 'Halo tim support, mohon bantuan arahkan PTR record 192.0.2.10 ke mail.demo-cloud.id. Terima kasih!', createdAt: '2026-11-14T08:30:00Z' },
      { id: 'tm-2', senderRole: 'ADMIN', sender: { name: 'Demo Admin', role: 'ADMIN' }, body: 'Halo Demo Customer, permintaan PTR record sedang kami teruskan ke upstream network Jakarta.', createdAt: '2026-11-15T10:15:00Z' },
    ],
  },
  {
    id: 'demo-ticket-2', ticketNumber: 'TKT-2026-094', subject: 'Konfirmasi Faktur Pajak PPN Bulan November',
    category: 'BILLING', priority: 'MEDIUM', status: 'RESOLVED', createdAt: '2026-11-10T04:00:00Z', updatedAt: '2026-11-11T09:20:00Z',
    user: { id: 'demo-user', name: 'Demo Customer', email: 'demo@example.invalid', role: 'BUYER' },
    assignedAdmin: { id: 'demo-admin', name: 'Demo Admin', email: 'admin@example.invalid' },
    order: { id: 'demo-order-2', orderNumber: 'KPT-DEMO-2' },
    _count: { messages: 2 },
    messages: [
      { id: 'tm-3', senderRole: 'BUYER', sender: { name: 'Demo Customer', role: 'BUYER' }, body: 'Apakah invoice #INV-2026-1102 sudah termasuk rincian PPN?', createdAt: '2026-11-10T04:00:00Z' },
      { id: 'tm-4', senderRole: 'ADMIN', sender: { name: 'Demo Admin', role: 'ADMIN' }, body: 'Sudah tersedia di menu Invoices -> Unduh PDF.', createdAt: '2026-11-11T09:20:00Z' },
    ],
  },
];
const demoDisputes = [
  {
    id: 'demo-dispute-1', disputeNumber: 'DSP-2026-019', reason: 'SERVICE_DOWN', status: 'AWAITING_ADMIN',
    description: 'Node sempat tidak merespons ping selama 25 menit saat jam sibuk, mohon pengecekan SLA.',
    createdAt: '2026-11-15T08:00:00Z', lastActivityAt: '2026-11-15T11:30:00Z',
    order: { id: 'demo-order', orderNumber: 'KPT-DEMO', amount: 100000, package: previewPackages[1], buyer: { id: 'demo-user', name: 'Demo Customer', email: 'demo@example.invalid' }, seller: { id: 'demo-seller', storeName: 'Demo Cloud' } },
    assignedAdmin: { id: 'demo-admin', name: 'Demo Admin' },
    messages: [
      { id: 'dm-1', senderRole: 'BUYER', sender: { name: 'Demo Customer' }, body: 'Mohon dibantu cek status jaringan node Jakarta.', createdAt: '2026-11-15T08:00:00Z' },
      { id: 'dm-2', senderRole: 'SELLER', sender: { name: 'Demo Cloud' }, body: 'Maintenance switch upstream sudah selesai dan trafik sudah kembali normal 100%.', createdAt: '2026-11-15T09:10:00Z' },
    ],
  },
  {
    id: 'demo-dispute-2', disputeNumber: 'DSP-2026-014', reason: 'SPEC_MISMATCH', status: 'RESOLVED_BUYER',
    description: 'Disk IO speed sudah disesuaikan ke profil NVMe penuh.',
    createdAt: '2026-11-06T10:00:00Z', lastActivityAt: '2026-11-07T15:00:00Z',
    order: { id: 'demo-order-2', orderNumber: 'KPT-DEMO-2', amount: 150000, package: previewPackages[3], buyer: { id: 'demo-user', name: 'Demo Customer', email: 'demo@example.invalid' }, seller: { id: 'demo-seller', storeName: 'Demo Cloud' } },
    assignedAdmin: { id: 'demo-admin', name: 'Demo Admin' },
    messages: [],
  },
];
const demoUsers = [
  { id: 'demo-user', name: 'Demo Customer', email: 'demo@example.invalid', role: 'BUYER', isVerified: true, is2faEnabled: true, isBanned: false, walletBalance: 250000, createdAt: '2026-02-10T08:00:00Z', lastLoginAt: '2026-11-15T13:30:00Z', seller: null, adminRole: null, _count: { orders: 3 } },
  { id: 'demo-seller-user', name: 'Demo Cloud Owner', email: 'seller@example.invalid', role: 'SELLER', isVerified: true, is2faEnabled: true, isBanned: false, walletBalance: 0, createdAt: '2026-01-15T09:00:00Z', lastLoginAt: '2026-11-15T12:00:00Z', seller: { id: 'demo-seller', storeName: 'Demo Cloud', isVerified: true, kycStatus: 'APPROVED', balance: 500000 }, adminRole: null, _count: { orders: 14 } },
  { id: 'demo-admin', name: 'Demo Admin', email: 'admin@example.invalid', role: 'ADMIN', isVerified: true, is2faEnabled: true, isBanned: false, walletBalance: 0, createdAt: '2026-01-01T00:00:00Z', lastLoginAt: '2026-11-15T14:00:00Z', seller: null, adminRole: { id: 'role-super', name: 'Super Admin' }, _count: { orders: 0 } },
];
const demoFinanceItems = [
  { id: 'po-demo-pending-1', revision: 1, type: 'seller', status: 'PENDING', displayName: 'Demo Cloud', email: 'seller@example.invalid', method: 'BCA', bankCode: 'BCA', accountNumber: '8810293841', accountHolder: 'PT Demo Cloud Nusantara', accountInfo: '8810293841 a/n PT Demo Cloud Nusantara', amount: 500000, fee: 0, transferAmount: 500000, roundingAdjustment: 0, sellerBalance: 500000, availableForRequest: 500000, openDisputes: 0, heldAt: null, requestedAt: '2026-11-15T10:30:00Z', processedAt: null, disbursementProvider: 'xendit', disbursementRef: null, actions: ['approve', 'claim', 'auto', 'reject'], adminAudit: { events: [] } },
  { id: 'wd-demo-pending-1', revision: 1, type: 'wallet', status: 'APPROVED', displayName: 'Demo Customer', email: 'demo@example.invalid', method: 'BRI', bankCode: 'BRI', accountNumber: '00192837465', accountHolder: 'Demo Customer', accountInfo: '00192837465 a/n Demo Customer', amount: 150000, fee: 5000, transferAmount: 145000, roundingAdjustment: 0, sellerBalance: null, availableForRequest: 250000, openDisputes: 0, heldAt: null, requestedAt: '2026-11-14T16:00:00Z', processedAt: null, disbursementProvider: 'manual', disbursementRef: null, actions: ['claim', 'paid', 'reject'], adminAudit: { events: [] } },
];
const locations = [{ name: 'Indonesia', count: 3 }, { name: 'Germany', count: 3 }];
const pagination = { page: 1, total: 1, totalPages: 1 };
export function previewRole(path = '') {
  return path.startsWith('/admin') ? 'ADMIN' : path.startsWith('/seller') ? 'SELLER' : 'BUYER';
}
export function previewData(input, { role = 'BUYER' } = {}) {
  const url = new URL(String(input), 'http://preview.invalid');
  const p = url.pathname;
  if (p === '/api/auth/me' || p === '/api/auth/login') return {
    user: { id: 'demo-user', name: 'Demo Customer', email: 'demo@example.invalid', role,
      phone: '+6281234567890', isVerified: true, twoFactorEnabled: true, is2faEnabled: true, onboardingEnforced: false,
      profileCompletedAt: '2026-11-01', adminRole: role === 'ADMIN' ? { name: 'Demo Admin' } : null },
    permissions: ['*'], session: { expiresAt: new Date(Date.now() + 86400000).toISOString(), idleMs: 86400000 },
  };
  if (p === '/api/auth/refresh') return { expiresAt: new Date(Date.now() + 86400000).toISOString() };
  if (p === '/api/auth/profile/completion') return { complete: true, missing: [] };
  if (p === '/api/legal/current') return {
    documents: [
      { id: 'doc-tos', kind: 'TERMS_OF_SERVICE', version: '2026.1', title: 'Syarat & Ketentuan Layanan NodeKPT', updatedAt: '2026-11-01T00:00:00Z' },
      { id: 'doc-privacy', kind: 'PRIVACY_POLICY', version: '2026.1', title: 'Kebijakan Privasi NodeKPT', updatedAt: '2026-11-01T00:00:00Z' },
    ],
    enforcedKinds: ['TERMS_OF_SERVICE', 'PRIVACY_POLICY'],
  };
  if (p === '/api/public/branding') return { branding: { 'branding.siteName': 'NodeKPT', 'seo.noindexSite': true } };
  if (p === '/api/public/site-design') return { config: siteDesign };
  if (p === '/api/marketplace/locations') return { locations };
  if (p === '/api/marketplace/stats') return { stats: { totalPackages: 327, totalSellers: 65, totalLocations: 24 } };
  if (p === '/api/marketplace/feed' || p === '/api/marketplace/packages') {
    let rows = previewPackages.filter(x => !url.searchParams.get('search') || x.name.toLowerCase().includes(url.searchParams.get('search').toLowerCase()));
    if (url.searchParams.get('location')) rows = rows.filter(x => url.searchParams.get('location').includes(x.location));
    const sort = url.searchParams.get('sortBy');
    if (sort === 'price_desc') rows = [...rows].reverse();
    return { items: rows.map(data => ({ kind: 'package', data })), packages: rows,
      pagination: { ...pagination, total: 327 }, facets: { locations, kinds: { vps: { count: 327, minPrice: 35000 } } } };
  }
  if (p.startsWith('/api/marketplace/packages/')) return { package: previewPackages.find(x => p.endsWith(x.slug) || p.endsWith(x.id)) || previewPackages[0] };
  if (p === '/api/buyer/orders' || p === '/api/seller/orders' || p === '/api/admin/orders') return {
    orders: demoOrders, pagination: { page: 1, total: demoOrders.length, totalPages: 1 },
    reviewSummary: { ready: 1, pending: 0, reviewed: 1 },
  };
  if (p.startsWith('/api/buyer/orders/') || p.startsWith('/api/seller/orders/') || p.startsWith('/api/admin/orders/')) {
    const found = demoOrders.find(x => p.endsWith(x.id) || p.endsWith(x.orderNumber)) || order;
    return { order: found, invoice: { invoiceNumber: `INV-${found.orderNumber}`, issuedAt: found.createdAt, paidAt: found.paidAt, total: found.amount, items: [{ description: found.package.name, amount: found.amount }] } };
  }
  if (p === '/api/buyer/vps' || p === '/api/seller/customer-vps') return { instances: [previewVps, previewVps2], pagination: { page: 1, total: 2, totalPages: 1 } };
  if (p === '/api/buyer/vps/demo-vps-1' || p === '/api/buyer/vps/KPT-DEMO') return { instance: previewVps };
  if (p === '/api/buyer/vps/demo-vps-2' || p === '/api/buyer/vps/KPT-DEMO-2') return { instance: previewVps2 };
  if (p.startsWith('/api/buyer/vps/') && p.endsWith('/dashboard')) {
    const isSecond = p.includes('demo-vps-2') || p.includes('KPT-DEMO-2');
    return {
      instance: isSecond ? previewVps2 : previewVps,
      bandwidth: { usedBytes: 182536110080, quotaBytes: 1073741824000, pct: 17, unmetered: false },
      capabilities: { start: true, stop: true, restart: true, rebuild: true, console: true },
      activity: [
        { id: 'act-2', action: 'restart', outcome: 'confirmed', at: '2026-11-14T18:30:00Z' },
        { id: 'act-1', action: 'vps.provisioned', outcome: 'confirmed', at: '2026-11-12T10:06:00Z' },
      ],
    };
  }
  if (p.startsWith('/api/buyer/vps/') && p.endsWith('/usage')) {
    const isSecond = p.includes('demo-vps-2') || p.includes('KPT-DEMO-2');
    const points = Array.from({ length: 18 }, (_, i) => ({
      at: new Date(Date.now() - (17 - i) * 3600000).toISOString(),
      cpu: Number((12 + Math.sin(i * 0.7) * 6 + (isSecond ? 4 : 0)).toFixed(1)),
      ramUsed: isSecond ? 1820 + (i % 4) * 35 : 880 + (i % 4) * 24,
      diskUsed: isSecond ? 18.4 : 11.4,
      rx: (i + 1) * 4200000000,
      tx: (i + 1) * 2400000000,
    }));
    return {
      series: { bucket: 'hourly', points },
      bandwidth: {
        usedBytes: 182536110080, quotaBytes: 1073741824000, pct: 17, unmetered: false,
        cycleStart: '2026-11-01T00:00:00Z', cycleEnd: '2026-12-01T00:00:00Z',
      },
      snapshot: {
        cpuPct: isSecond ? 21.4 : 14.8,
        ramUsedMb: isSecond ? 1880 : 940,
        diskUsedGb: isSecond ? 18.4 : 11.4,
        uptimeSec: isSecond ? 196200 : 368400,
        status: 'RUNNING',
        capturedAt: '2026-11-15T14:00:00Z',
      },
    };
  }
  if (p.startsWith('/api/buyer/vps/') && p.endsWith('/snapshots')) return {
    snapshots: [
      { id: 'snap-1', name: 'pre-nginx-tls', description: 'Clean baseline before Nginx TLS update', status: 'READY', sizeBytes: 4294967296, createdAt: '2026-11-14T08:00:00Z' },
    ],
  };
  if (p.startsWith('/api/buyer/vps/') && p.endsWith('/backups')) return {
    backups: [
      { id: 'bak-1', note: 'Automated daily snapshot', status: 'READY', sizeBytes: 5153960755, createdAt: '2026-11-15T02:00:00Z', expiresAt: '2026-11-22T02:00:00Z' },
    ],
  };
  if (p.startsWith('/api/buyer/vps/') && p.endsWith('/backup-schedule')) return {
    schedule: { enabled: true, frequency: 'DAILY', hourUtc: 2, retentionCount: 7, nextRunAt: '2026-11-16T02:00:00Z' },
  };
  if (p.startsWith('/api/buyer/vps/') && p.endsWith('/policy')) return {
    backupEnabled: true, maxSnapshots: 3, backupRetainDays: 7, retentionDays: 7,
  };
  if (p.startsWith('/api/buyer/vps/') && p.endsWith('/ports')) {
    const isSecond = p.includes('demo-vps-2') || p.includes('KPT-DEMO-2');
    const pubIp = isSecond ? '192.0.2.24' : '192.0.2.10';
    return {
      hasRouter: true, publicIp: pubIp, routerName: isSecond ? 'FRA-EDGE-02' : 'JKT-EDGE-01', routerHealthy: true,
      additionalAllowed: 8, maxAdditional: 10,
      mappings: [
        { id: 'pm-1', label: 'SSH', privatePort: 22, publicPort: 22, protocol: 'TCP', status: 'ACTIVE', isDefault: true },
        { id: 'pm-2', label: 'HTTPS', privatePort: 443, publicPort: 443, protocol: 'TCP', status: 'ACTIVE', isDefault: false },
      ],
    };
  }
  if (p.startsWith('/api/buyer/vps/') && p.endsWith('/anti-spoof')) return {
    protected: true, suspendedForSecurity: false, macLocked: true,
  };
  if (p.startsWith('/api/buyer/vps/') && p.endsWith('/cluster-info')) return {
    clusterMode: true, haEnabled: true, haGroup: 'JKT-HA-NVME', currentMemberName: 'pve-jkt-01',
    migrationCount: 1, lastMigratedAt: '2026-11-13T04:12:00Z',
    migrationHistory: [{ from: 'pve-jkt-02', to: 'pve-jkt-01', trigger: 'HA balance', at: '2026-11-13T04:12:00Z' }],
  };
  if (p.startsWith('/api/buyer/vps/') && p.endsWith('/reinstall/options')) return {
    options: [
      { slug: 'ubuntu-24.04', name: 'Ubuntu 24.04 LTS', version: 'Noble', family: 'ubuntu', isCurrent: true, isDefault: true },
      { slug: 'ubuntu-22.04', name: 'Ubuntu 22.04 LTS', version: 'Jammy', family: 'ubuntu' },
      { slug: 'debian-12', name: 'Debian 12', version: 'Bookworm', family: 'debian' },
      { slug: 'almalinux-9', name: 'AlmaLinux 9', version: '9.4', family: 'almalinux' },
      { slug: 'rockylinux-9', name: 'Rocky Linux 9', version: '9.4', family: 'rocky' },
    ],
  };
  if (p === '/api/buyer/wallet') return { balance: 250000, spendableBalance: 250000, heldBalance: 0, recentRefunds: [] };
  if (p === '/api/buyer/wallet/stats') return {
    balance: 250000, spendableBalance: 250000, availableBalance: 250000,
    totalTopup: 500000, totalSpent: 250000, avgPerMonth: 125000, totalRefund: 0, totalBonus: 25000,
    pendingTopup: 0, pendingTopupCount: 0, pendingTopups: 0, txThisWeek: 3,
    counts: { topup: 1, payment: 2, refund: 0, bonus: 1, affiliate: 0, withdrawal: 0 },
    trends: { balance: 12, topup: 20, spent: -5, avgPerMonth: 0 },
  };
  if (p === '/api/buyer/wallet/transactions') return { transactions: [
    { id: 'demo-tx-1', type: 'TOPUP', amount: 500000, balanceBefore: 0, balanceAfter: 500000, description: 'Top-up Saldo via QRIS Instan', gateway: 'QRIS', referenceId: 'TOPUP-2026-901', status: 'SUCCESS', createdAt: '2026-11-10T10:00:00Z' },
    { id: 'demo-tx-2', type: 'PAYMENT', amount: -100000, balanceBefore: 500000, balanceAfter: 400000, description: 'Pembayaran Order #KPT-DEMO (Demo Cloud 2)', gateway: 'WALLET', referenceId: 'KPT-DEMO', status: 'SUCCESS', createdAt: '2026-11-12T10:05:00Z' },
    { id: 'demo-tx-3', type: 'PAYMENT', amount: -150000, balanceBefore: 400000, balanceAfter: 250000, description: 'Pembayaran Order #KPT-DEMO-2 (Demo Cloud 4)', gateway: 'WALLET', referenceId: 'KPT-DEMO-2', status: 'SUCCESS', createdAt: '2026-11-14T14:22:00Z' },
  ], pagination: { page: 1, total: 3, totalPages: 1 } };
  if (p === '/api/buyer/wallet/withdrawals') return {
    withdrawals: [
      { id: 'wd-demo-1', amount: 100000, fee: 5000, netAmount: 95000, method: 'BCA', bankName: 'BCA', accountNumber: '1234567890', accountHolder: 'Demo Customer', status: 'PAID', requestedAt: '2026-11-05T10:00:00Z', createdAt: '2026-11-05T10:00:00Z' },
    ],
    config: { min: 50000, fee: 5000 },
  };
  if (p === '/api/buyer/payment/topup-gateways') return {
    gateways: [
      { id: 'ipaymu', name: 'QRIS & Virtual Account (Otomatis)', minAmountIdr: 10000 },
      { id: 'midtrans', name: 'Midtrans (BCA / Mandiri / BNI / BRI)', minAmountIdr: 10000 },
    ],
  };
  if (p === '/api/buyer/payment/channels') return {
    channels: [
      { code: 'QRIS', name: 'QRIS Instan (GoPay, OVO, DANA, ShopeePay, Mobile Banking)', category: 'QRIS', feeFlat: 0, feePercent: 0.7 },
      { code: 'BCA_VA', name: 'BCA Virtual Account', category: 'VIRTUAL_ACCOUNT', feeFlat: 4000, feePercent: 0 },
      { code: 'BNI_VA', name: 'BNI Virtual Account', category: 'VIRTUAL_ACCOUNT', feeFlat: 4000, feePercent: 0 },
    ],
  };
  if (p === '/api/buyer/invoices/summary') return {
    unpaidTotal: 75000, dueCount: 1, overdueCount: 0, paidYtd: 250000, totalCount: 3, year: 2026, unavailableCount: 0,
  };
  if (p === '/api/buyer/invoices') return {
    invoices: [
      { key: 'MINV-2026-1103', id: 'demo-inv-3', kind: 'RENEWAL', source: 'RENEWAL', ref: 'MINV-2026-1103', invoiceNumber: 'MINV-2026-1103', title: 'Perpanjangan Demo Cloud 1 — Jakarta', subtitle: 'Order #KPT-DEMO-3 · 1 vCPU / 1 GB RAM', status: 'UNPAID', total: 75000, totalAmount: 75000, amount: 75000, paymentMethod: 'WALLET', seller: { storeName: 'Demo Cloud' }, createdAt: '2026-11-15T09:00:00Z', issuedAt: '2026-11-15T09:00:00Z', paidAt: null, dueAt: '2026-11-22T09:00:00Z', dueDate: '2026-11-22T09:00:00Z', href: '/buyer/orders/demo-order-3', payHref: '/buyer/orders/demo-order-3' },
      { key: 'INV-KPT-DEMO-2', id: 'demo-inv-2', kind: 'ORDER', source: 'MANUAL', ref: 'INV-KPT-DEMO-2', invoiceNumber: 'INV-2026-1102', title: 'Demo Cloud 4 — Frankfurt NVMe', subtitle: 'Order #KPT-DEMO-2 · 4 vCPU / 4 GB RAM', status: 'PAID', total: 150000, totalAmount: 150000, amount: 150000, paymentMethod: 'WALLET', seller: { storeName: 'Demo Cloud' }, createdAt: '2026-11-14T14:20:00Z', issuedAt: '2026-11-14T14:20:00Z', paidAt: '2026-11-14T14:22:00Z', dueAt: '2026-11-15T14:20:00Z', dueDate: '2026-11-15T14:20:00Z', href: '/buyer/orders/demo-order-2', payHref: null },
      { key: 'INV-KPT-DEMO', id: 'demo-inv-1', kind: 'ORDER', source: 'MANUAL', ref: 'INV-KPT-DEMO', invoiceNumber: 'INV-2026-1101', title: 'Demo Cloud 2 — Jakarta KVM', subtitle: 'Order #KPT-DEMO · 2 vCPU / 2 GB RAM', status: 'PAID', total: 100000, totalAmount: 100000, amount: 100000, paymentMethod: 'QRIS', seller: { storeName: 'Demo Cloud' }, createdAt: '2026-11-12T10:00:00Z', issuedAt: '2026-11-12T10:00:00Z', paidAt: '2026-11-12T10:05:00Z', dueAt: '2026-11-13T10:00:00Z', dueDate: '2026-11-13T10:00:00Z', href: '/buyer/orders/demo-order', payHref: null },
    ],
    pagination: { page: 1, total: 3, totalPages: 1 },
    unavailableCount: 0,
  };
  if (p === '/api/buyer/renewal-invoices/open') return {
    invoices: [
      { id: 'demo-inv-3', invoiceNumber: 'MINV-2026-1103', status: 'UNPAID', amount: 75000, totalAmount: 75000, dueDate: '2026-11-22T09:00:00Z', orderNumber: 'KPT-DEMO-3', order: order3 },
    ],
  };
  if (p === '/api/support/tickets' || p === '/api/admin/tickets') return {
    tickets: demoTickets, pagination: { page: 1, total: demoTickets.length, totalPages: 1 },
  };
  if (p === '/api/admin/tickets/stats') return {
    statusCounts: { OPEN: 1, IN_PROGRESS: 1, RESOLVED: 12, CLOSED: 20 },
    unassigned: 1, urgent: 0, slaBreached: 0, avgFirstResponseMin: 18,
  };
  if (p === '/api/admin/tickets/assignees') return {
    admins: [{ id: 'demo-admin', name: 'Demo Admin', email: 'admin@example.invalid' }],
  };
  if (p.startsWith('/api/support/tickets/') || p.startsWith('/api/admin/tickets/')) {
    const found = demoTickets.find(t => p.endsWith(t.id) || p.endsWith(t.ticketNumber)) || demoTickets[0];
    return { ticket: found, messages: found.messages };
  }
  if (p === '/api/seller/profile') return {
    profile: {
      id: 'demo-seller', storeName: 'Demo Cloud', slug: 'demo-cloud',
      description: 'Penyedia Cloud VPS NVMe Indonesia & Eropa dengan jaringan 10 Gbps dan proteksi DDoS aktif.',
      kycStatus: 'APPROVED', isVerified: true, balance: 500000,
      availableBalance: 500000, pendingBalance: 150000, totalRevenue: 1850000, totalOrders: 14, totalSales: 14, totalPackages: 6, activeVps: 2,
      bankName: 'BCA', bankAccountNumber: '8810293841', bankAccountHolder: 'PT Demo Cloud Nusantara',
      _count: { packages: 6, orders: 14 }, nodes: demoNodes,
    },
  };
  if (p === '/api/seller/nodes') return { nodes: demoNodes };
  if (p === '/api/seller/packages') return { packages: previewPackages, pagination: { page: 1, total: previewPackages.length, totalPages: 1 } };
  if (p === '/api/seller/finance/summary') {
    const summaryObj = {
      balance: 500000, availableBalance: 500000, availableForPayout: 500000, pendingBalance: 150000, reservedBalance: 0,
      lockedByPayouts: 0, pendingPayoutAmount: 0, processingPayouts: 0, totalFunds: 650000, walletBalance: 250000,
      totalEarned: 1850000, totalWithdrawn: 1200000, holdingDays: 3, minPayout: 50000, minSellerTransfer: 10000,
      payoutMethod: 'BCA', payoutAccount: '8810293841 a/n PT Demo Cloud Nusantara',
      bankName: 'BCA', bankAccountNumber: '8810293841', bankAccountHolder: 'PT Demo Cloud Nusantara',
      payoutConfig: { minAmount: 50000, fee: 0 },
    };
    return { ...summaryObj, summary: summaryObj };
  }
  if (p === '/api/seller/payouts') return {
    payouts: [
      { id: 'po-demo-1', amount: 700000, fee: 0, transferAmount: 700000, status: 'PAID', method: 'BCA', accountInfo: '8810293841 a/n PT Demo Cloud Nusantara', requestedAt: '2026-11-08T09:00:00Z', createdAt: '2026-11-08T09:00:00Z', processedAt: '2026-11-08T11:30:00Z' },
      { id: 'po-demo-2', amount: 500000, fee: 0, transferAmount: 500000, status: 'PAID', method: 'BCA', accountInfo: '8810293841 a/n PT Demo Cloud Nusantara', requestedAt: '2026-11-01T10:00:00Z', createdAt: '2026-11-01T10:00:00Z', processedAt: '2026-11-01T13:15:00Z' },
    ],
    pagination: { page: 1, total: 2, totalPages: 1 },
  };
  if (p === '/api/seller/finance/statements') return {
    generatedAt: '2026-11-15T14:00:00Z',
    holdingDays: 3,
    funds: { pending: 150000, available: 500000, bank: 'BCA', maskedAccount: '****3841' },
    income: { releasedWeek: 250000, releasedMonth: 650000, releasedTotal: 1850000, historicalReleaseCount: 0 },
    totals: { incoming: 650000, outgoing: 0, net: 650000, excludedCount: 0, estimatedCount: 0 },
    items: [
      { id: 'stmt-1', at: '2026-11-14T14:22:00Z', reference: 'KPT-DEMO-2', orderId: 'demo-order-2', buyerName: 'Demo Customer', title: 'Demo Cloud 4 (4 vCPU / 4 GB)', kind: 'income', state: 'released', billingMode: 'MONTHLY', billingCycle: 'MONTHLY', gross: 150000, fee: 7500, tax: 0, buyerRefund: 0, amount: 142500, releasedAt: '2026-11-15T10:00:00Z', estimated: false, counted: true, sourceCount: 1, gateway: 'WALLET' },
      { id: 'stmt-2', at: '2026-11-12T10:05:00Z', reference: 'KPT-DEMO', orderId: 'demo-order', buyerName: 'Demo Customer', title: 'Demo Cloud 2 (2 vCPU / 2 GB)', kind: 'income', state: 'released', billingMode: 'MONTHLY', billingCycle: 'MONTHLY', gross: 100000, fee: 5000, tax: 0, buyerRefund: 0, amount: 95000, releasedAt: '2026-11-13T10:05:00Z', estimated: false, counted: true, sourceCount: 1, gateway: 'QRIS' },
      { id: 'stmt-3', at: '2026-11-15T09:16:00Z', reference: 'KPT-DEMO-3', orderId: 'demo-order-3', buyerName: 'Demo Customer', title: 'Demo Cloud 1 (1 vCPU / 1 GB)', kind: 'income', state: 'pending', billingMode: 'MONTHLY', billingCycle: 'MONTHLY', gross: 75000, fee: 3750, tax: 0, buyerRefund: 0, amount: 71250, releasedAt: null, estimated: false, counted: true, sourceCount: 1, gateway: 'WALLET' },
    ],
    pagination: { page: 1, total: 3, totalPages: 1 },
  };
  if (p === '/api/seller/analytics') return {
    generatedAt: '2026-11-15T14:00:00Z',
    kpi: {
      revenue: 1850000, platformFees: 92500, taxes: 0, affiliateFees: 0, discounts: 25000,
      netEarnings: 1757500, refunds: 0, refundClawback: 0, netAfterRefunds: 1757500,
      orders: 14, totalOrders: 16, cohortPaidOrders: 14, aov: 132142, conversionRate: 0.875,
      uniqueBuyers: 9, revenuePerBuyer: 205555, autoRenewRate: 0.78,
    },
    previous: { revenue: 1420000, netAfterRefunds: 1349000, orders: 11, aov: 129090 },
    revenueSplit: { newRevenue: 1100000, recurringRevenue: 750000, newOrders: 8, recurringOrders: 6 },
    revenueByType: [
      { type: 'VPS', revenue: 1550000 },
      { type: 'CLOUD', revenue: 300000 },
    ],
    revenueTrend: [
      { date: '2026-11-10', revenue: 225000, net: 213750 },
      { date: '2026-11-11', revenue: 300000, net: 285000 },
      { date: '2026-11-12', revenue: 250000, net: 237500 },
      { date: '2026-11-13', revenue: 350000, net: 332500 },
      { date: '2026-11-14', revenue: 400000, net: 380000 },
      { date: '2026-11-15', revenue: 325000, net: 308750 },
    ],
    statusMix: [
      { status: 'ACTIVE', count: 12 },
      { status: 'PAID', count: 2 },
    ],
    quality: {
      avgRating: 4.92, reviewCount: 12, inRangeAvgRating: 4.95, inRangeReviewCount: 8,
      disputeCount: 0, disputeRate: 0,
      ratingDistribution: [
        { rating: 1, count: 0 }, { rating: 2, count: 0 }, { rating: 3, count: 0 }, { rating: 4, count: 1 }, { rating: 5, count: 11 },
      ],
    },
    topPackages: [
      { name: 'Demo Cloud 4 (4 vCPU / 4 GB)', revenue: 900000, orders: 6 },
      { name: 'Demo Cloud 2 (2 vCPU / 2 GB)', revenue: 600000, orders: 6 },
      { name: 'Demo Cloud 1 (1 vCPU / 1 GB)', revenue: 350000, orders: 2 },
    ],
    topNodes: [
      { name: 'JKT-KVM-01', location: 'Jakarta', revenue: 1100000, orders: 8 },
      { name: 'FRA-NVME-02', location: 'Frankfurt', revenue: 750000, orders: 6 },
    ],
    paymentGatewayMix: [
      { gateway: 'WALLET', amount: 1050000 },
      { gateway: 'QRIS', amount: 800000 },
    ],
    couponPerformance: [
      { code: 'HEMAT10', redemptions: 4, discount: 40000, revenue: 400000 },
    ],
    retention: { newBuyers: 4, repeatBuyers: 5, repeatRate: 0.556, autoRenewCount: 11 },
  };
  if (p === '/api/seller/promotions' || p === '/api/admin/promotions') return {
    promotions: [
      { id: 'promo-1', title: 'Flash Sale Cloud NVMe Jakarta', discountPercent: 15, status: 'ACTIVE', startAt: '2026-11-01T00:00:00Z', endAt: '2026-11-30T23:59:59Z', package: previewPackages[1] },
    ],
    coupons: [
      { id: 'cpn-1', code: 'HEMAT10', discountType: 'PERCENT', discountValue: 10, maxUses: 100, usedCount: 14, isActive: true },
    ],
  };
  if (p === '/api/admin/stats') return {
    stats: {
      totalUsers: 148, totalSellers: 18, totalBuyers: 130, totalOrders: 342,
      activeVps: 215, totalPackages: 64, openTickets: 2, activeDisputes: 1, awaitingAdminDisputes: 1,
      platformRevenue: 18450000, recentOrderCount: 42,
      winstaller: { total: 86, last7d: 14, last30d: 39, success: 82, failed: 4, running: 1, byVersion: { 'Windows Server 2022': 54, 'Windows 11 Pro': 32 } },
    },
    recentOrders: demoOrders,
  };
  if (p === '/api/admin/users/stats') return {
    stats: { total: 148, admins: 2, sellers: 18, buyers: 128, unverified: 3, banned: 1 },
  };
  if (p === '/api/admin/users') return {
    users: demoUsers,
    pagination: { page: 1, limit: 25, total: demoUsers.length, totalPages: 1 },
  };
  if (p.startsWith('/api/admin/users/')) {
    const u = demoUsers.find(x => p.endsWith(x.id)) || demoUsers[0];
    return { user: u, orders: demoOrders, walletTransactions: [] };
  }
  if (p === '/api/admin/finance/workspace') return {
    snapshotAt: '2026-11-15T14:00:00Z',
    provider: 'xendit',
    period: { range: url.searchParams.get('range') || 'all' },
    permissions: { read: true, write: true },
    finance: {
      netSales: 18450000, recordedFees: 922500, paid: 12500000, sellerPaid: 11800000, walletPaid: 700000,
      positions: { wallet: 250000, seller: 500000, pending: 150000 },
    },
    workload: [
      { status: 'PENDING', count: 1 },
      { status: 'APPROVED', count: 1 },
      { status: 'PROCESSING', count: 0 },
      { status: 'FAILED', count: 0 },
    ],
    totals: { count: demoFinanceItems.length, transferAmount: 645000 },
    items: demoFinanceItems,
    pagination: { page: 1, total: demoFinanceItems.length, totalPages: 1 },
  };
  if (p.startsWith('/api/admin/finance/requests/')) {
    const found = demoFinanceItems.find(x => p.endsWith(x.id)) || demoFinanceItems[0];
    return { item: found };
  }
  if (p === '/api/admin/attention') return {
    sections: {
      heldSellers: { total: 0, awaitingAdmin: 0, items: [] },
      deadServices: { total: 0, items: [] },
      slaTickets: {
        total: 1, unassigned: 1,
        items: [{ id: 'demo-ticket-1', subject: 'Permintaan setup rDNS PTR Record VPS Jakarta', reporter: 'Demo Customer', createdAt: '2026-11-15T06:00:00Z', priority: 'HIGH', assigned: false }],
      },
    },
  };
  if (p === '/api/admin/client-balances') return {
    snapshotAt: '2026-11-15T14:00:00Z',
    summary: {
      totalFundsIdr: '900000', walletPositiveIdr: '250000', buyerWalletPositiveIdr: '250000', sellerWalletPositiveIdr: '0',
      sellerBalancePositiveIdr: '500000', sellerAvailableIdr: '500000', sellerPendingPositiveIdr: '150000',
      withdrawalIdr: '0', sellerProcessingIdr: '0', walletWithdrawalNetIdr: '0', walletWithdrawalFeeIdr: '0',
      checkoutHeldIdr: '0', blockHeldIdr: '0', addonHeldIdr: '0', negativeIdr: '0', negativeClients: 0,
      totalClients: 2, buyers: 1, sellers: 1, fundedClients: 2, bannedClients: 0,
      sellerReservedIdr: '0', heldClients: 0, heldSellerFundsIdr: '0', openWithdrawalCount: 0,
      unknownPendingCount: 0, unclassifiedOrderDebitCount: 0,
    },
    items: [
      { id: 'demo-seller', name: 'Demo Cloud Owner', email: 'seller@example.invalid', role: 'SELLER', sellerId: 'demo-seller', storeName: 'Demo Cloud', isBanned: false, heldAt: null, walletIdr: '0', sellerBalanceIdr: '500000', sellerPendingIdr: '150000', sellerReservedIdr: '0', sellerAvailableIdr: '500000', sellerProcessingIdr: '0', withdrawalIdr: '0', walletWithdrawalGrossIdr: '0', walletWithdrawalFeeIdr: '0', walletWithdrawalNetIdr: '0', checkoutHeldIdr: '0', blockHeldIdr: '0', addonHeldIdr: '0', totalFundsIdr: '650000', negativeIdr: '0', lastLoginAt: '2026-11-15T12:00:00Z' },
      { id: 'demo-user', name: 'Demo Customer', email: 'demo@example.invalid', role: 'BUYER', sellerId: null, storeName: null, isBanned: false, heldAt: null, walletIdr: '250000', sellerBalanceIdr: '0', sellerPendingIdr: '0', sellerReservedIdr: '0', sellerAvailableIdr: '0', sellerProcessingIdr: '0', withdrawalIdr: '0', walletWithdrawalGrossIdr: '0', walletWithdrawalFeeIdr: '0', walletWithdrawalNetIdr: '0', checkoutHeldIdr: '0', blockHeldIdr: '0', addonHeldIdr: '0', totalFundsIdr: '250000', negativeIdr: '0', lastLoginAt: '2026-11-15T13:30:00Z' },
    ],
    pagination: { page: 1, pageSize: 20, total: 2, totalPages: 1 },
  };
  if (p === '/api/admin/disputes/stats') return {
    stats: {
      statusCounts: { OPEN: 1, AWAITING_ADMIN: 1, RESOLVED_BUYER: 4, RESOLVED_SELLER: 3 },
      slaRisk: 0, resolved30d: 7, recent7d: 2,
      recentAwaitingAdmin: [
        { id: 'demo-dispute-1', disputeNumber: 'DSP-2026-019', reason: 'SERVICE_DOWN', status: 'AWAITING_ADMIN', lastActivityAt: '2026-11-15T11:30:00Z', order: { buyer: { name: 'Demo Customer' }, seller: { storeName: 'Demo Cloud' } } },
      ],
    },
  };
  if (p === '/api/admin/disputes' || p === '/api/buyer/disputes' || p === '/api/seller/disputes') return {
    disputes: demoDisputes, pagination: { page: 1, total: demoDisputes.length, totalPages: 1 },
  };
  if (p.startsWith('/api/admin/disputes/') || p.startsWith('/api/buyer/disputes/') || p.startsWith('/api/seller/disputes/')) {
    const d = demoDisputes.find(x => p.endsWith(x.id) || p.endsWith(x.disputeNumber)) || demoDisputes[0];
    return { dispute: d, messages: d.messages };
  }
  if (p === '/api/admin/settings') return {
    settings: [
      { key: 'platform.siteName', category: 'platform', label: 'Nama Platform', type: 'text', value: 'NodeKPT Cloud Marketplace', help: 'Nama utama marketplace yang tampil di header & email.' },
      { key: 'platform.publicApiUrl', category: 'platform', label: 'Public API URL', type: 'text', value: 'https://preview.nodekpt.invalid', help: 'Base URL untuk callback webhook payment gateway.' },
      { key: 'platform.commissionPercent', category: 'platform', label: 'Komisi Platform (%)', type: 'number', value: 5, help: 'Persentase fee platform per transaksi seller.' },
      { key: 'platform.maintenanceMode', category: 'platform', label: 'Mode Pemeliharaan (Maintenance)', type: 'boolean', value: false },
      { key: 'branding.siteName', category: 'branding', label: 'Judul Brand', type: 'text', value: 'NodeKPT' },
      { key: 'payment.defaultGateway', category: 'payment', label: 'Gateway Pembayaran Utama', type: 'select', options: ['ipaymu', 'midtrans', 'xendit', 'duitku'], value: 'ipaymu' },
      { key: 'support.slaFirstResponseMinutes', category: 'support', label: 'Target SLA Respon Pertama (Menit)', type: 'number', value: 30 },
    ],
  };
  if (p.startsWith('/api/hold-case/')) return { case: null };
  if (p === '/api/admin/site-design') {
    const defaultDesign = {
      template: 'classic', accent: 'blue', theme: 'visitor', heroBackdrop: 'royal_blue',
      heroModel: 'command', heroVisual: 'character', character: 'raka', divider: 'prism_facets',
      characters: ['raka', 'nadia', 'bima', 'sinta'].map(id => ({ id, name: id[0].toUpperCase() + id.slice(1), url: null })),
      characterRotation: { enabled: false, interval: 1, unit: 'hour', characterIds: ['raka', 'nadia', 'bima', 'sinta'] },
      cardStyle: 'catalog', radius: 16, thumbRatio: 'landscape', mobileColumns: 2,
      desktopCardStyle: 'inherit', desktopColumns: 'auto', cardAccent: 'emerald',
      marketplaceCardStyle: 'inherit', marketplaceColumns: 'inherit', marketplaceImageSource: 'inherit',
      marketplaceMobileCardStyle: 'inherit',
      mobileCardStyle: 'inherit', mobileHeaderStyle: 'inherit', mobileQuickMenu: 'inherit', serviceHubModel: 'inherit',
      mobileDiscountStyle: 'inherit', mobileImageSource: 'product', mobileThumbnailFit: 'contain', mobileThumbnailRatio: 'landscape',
      mobileProductCount: 8, mobileMoreStyle: 'inherit',
      mobileProductSource: 'inherit', mobileProductCategories: ['vps', 'bare', 'proxy'], mobileProductKeys: [],
      discountStyle: 'inherit', proxyCardStyle: 'inherit', extendedSectionStyle: 'inherit', belowCatalogStyle: 'inherit', footerStyle: 'inherit',
      mobileTheme: 'inherit', mobileOrderButton: 'inherit',
      thumbnails: true, useProductImages: false, showOrderButton: true, showSpecs: false, showSold: true,
      sections: ['categories', 'products', 'locations', 'benefits', 'steps', 'uses', 'payments', 'sellers', 'faq'],
      images: { vps: '/design/datacenter.webp', proxy: '/design/proxy.webp', bare: '/design/baremetal.webp' },
      heroCopy: { id: { title: '', subtitle: '' }, en: { title: '', subtitle: '' } },
    };
    return {
      state: {
        revision: 1,
        draft: defaultDesign,
        published: defaultDesign,
        publishedAt: '2026-11-15T10:00:00Z',
        history: [],
        events: [{ revision: 1, action: 'publish', at: '2026-11-15T10:00:00Z' }],
      },
      defaults: defaultDesign,
      limits: { characters: 4 },
      sections: ['categories', 'products', 'locations', 'benefits', 'steps', 'uses', 'payments', 'sellers', 'faq'],
      options: {
        template: ['classic', 'studio'],
        accent: ['blue', 'teal', 'indigo', 'orange'],
        theme: ['visitor', 'light', 'dark'],
        heroBackdrop: ['royal_blue', 'midnight', 'emerald'],
        heroModel: ['command', 'editorial', 'search', 'classic_ryusan'],
        heroVisual: ['character', 'illustration'],
        divider: ['prism_facets', 'wave', 'none'],
        desktopCardStyle: ['inherit', 'style1', 'style2', 'style3', 'style4', 'thumb_split', 'ryusan'],
        desktopColumns: ['auto', 2, 3, 4],
        cardStyle: ['catalog', 'split', 'compact'],
        cardAccent: ['emerald', 'blue', 'indigo'],
        radius: [8, 12, 16, 20],
        thumbRatio: ['landscape', 'square'],
        discountStyle: ['inherit', 'badge', 'ribbon'],
        proxyCardStyle: ['inherit', 'compact', 'detailed'],
        belowCatalogStyle: ['inherit', 'cards', 'minimal'],
        extendedSectionStyle: ['inherit', 'modern', 'compact'],
        footerStyle: ['inherit', 'classic', 'minimal'],
        serviceHubModel: ['inherit', 'pills', 'cards'],
        mobileColumns: [1, 2],
        marketplaceCardStyle: ['inherit', 'classic', 'style1', 'style2', 'ryusan'],
        marketplaceColumns: ['inherit', 'auto', 2, 3, 4],
        marketplaceImageSource: ['inherit', 'product', 'category'],
        marketplaceMobileCardStyle: ['inherit', 'classic'],
      },
    };
  }
  if (p === '/api/bare-metal/inventory') return { inventory: [], total: 0 };
  if (p === '/api/public/captcha') return { enabled: false };
  if (p === '/api/health') return { status: 'ok', preview: true };
  // Unmodelled read screens receive empty collections; add specific synthetic fixtures above as needed.
  return { preview: true, case: null, items: [], products: [], packages: [], servers: [], inventory: [], regions: [],
    orders: [], instances: [], notifications: [], conversations: [], transactions: [], withdrawals: [],
    tickets: [], nodes: [], images: [], slides: [], gateways: [], pages: [], posts: [], reviews: [],
    services: [], sessions: [], entries: [], results: [], balances: [], documents: [], enforcedKinds: [],
    count: 0, unreadCount: 0, enabled: false, total: 0, balance: 0, pagination };
}
export async function previewFetch(input, options = {}) {
  const raw = typeof input === 'string' || input instanceof URL ? String(input) : input.url;
  const url = new URL(raw, 'http://preview.invalid');
  const method = String(options.method || input?.method || 'GET').toUpperCase();
  if (!url.pathname.startsWith('/api/')) throw new Error('Only synthetic API data is available in this UI preview.');
  const path = typeof window === 'undefined' ? '' : window.location.pathname;
  if (url.pathname === '/api/realtime/stream') return new Response(null, { status: 204 });
  const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  if (url.pathname === '/api/auth/me' && path.startsWith('/auth/')) return json({ error: 'Preview guest' }, 401);
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && !['/api/auth/login', '/api/auth/logout', '/api/auth/refresh'].includes(url.pathname)) {
    return json({ error: 'Preview UI: aksi ini tidak dijalankan.', code: 'UI_PREVIEW_ONLY' }, 405);
  }
  return json(previewData(url, { role: previewRole(path) }));
}

