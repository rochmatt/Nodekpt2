/** Standalone UI sandbox. This module never forwards requests to a real API. */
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
  specs: { vcpu: 2, ramMb: 2048, diskGb: 40 },
  node: { id: 'demo-node', name: 'Demo Jakarta', location: 'Jakarta' },
  order: { id: 'demo-order', orderNumber: 'KPT-DEMO', package: previewPackages[1],
    seller: { storeName: 'Demo Cloud' }, buyer: { id: 'demo-user', name: 'Demo Customer' } },
};
const order = { id: 'demo-order', orderNumber: 'KPT-DEMO', status: 'ACTIVE', amount: 100000,
  createdAt: '2026-11-01T10:00:00Z', currentPeriodEnd: '2026-12-01T10:00:00Z',
  package: previewPackages[1], seller: { storeName: 'Demo Cloud' }, vpsInstance: previewVps };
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
      isVerified: true, twoFactorEnabled: true, onboardingEnforced: false,
      profileCompletedAt: '2026-11-01', adminRole: role === 'ADMIN' ? { name: 'Demo Admin' } : null },
    permissions: ['*'], session: { expiresAt: new Date(Date.now() + 86400000).toISOString(), idleMs: 86400000 },
  };
  if (p === '/api/auth/refresh') return { expiresAt: new Date(Date.now() + 86400000).toISOString() };
  if (p === '/api/auth/profile/completion') return { complete: true, missing: [] };
  if (p === '/api/public/branding') return { branding: { 'branding.siteName': 'NodeKPT', 'seo.noindexSite': true } };
  if (p === '/api/public/site-design') return { config: null };
  if (p === '/api/marketplace/locations') return { locations };
  if (p === '/api/marketplace/stats') return { stats: { totalPackages: 6, totalSellers: 2, totalLocations: 2 } };
  if (p === '/api/marketplace/feed' || p === '/api/marketplace/packages') {
    let rows = previewPackages.filter(x => !url.searchParams.get('search') || x.name.toLowerCase().includes(url.searchParams.get('search').toLowerCase()));
    if (url.searchParams.get('location')) rows = rows.filter(x => url.searchParams.get('location').includes(x.location));
    const sort = url.searchParams.get('sortBy');
    if (sort === 'price_desc') rows = [...rows].reverse();
    return { items: rows.map(data => ({ kind: 'package', data })), packages: rows,
      pagination: { ...pagination, total: rows.length }, facets: { locations, kinds: { vps: { count: 6, minPrice: 75000 } } } };
  }
  if (p.startsWith('/api/marketplace/packages/')) return { package: previewPackages.find(x => p.endsWith(x.slug) || p.endsWith(x.id)) || previewPackages[0] };
  if (p === '/api/buyer/orders' || p === '/api/seller/orders') return { orders: [order], pagination,
    reviewSummary: { ready: 0, pending: 0, reviewed: 0 } };
  if (p === '/api/buyer/vps' || p === '/api/seller/customer-vps') return { instances: [previewVps], pagination };
  if (p === '/api/buyer/vps/demo-vps-1') return { instance: previewVps };
  if (p === '/api/buyer/wallet') return { balance: 250000, recentRefunds: [] };
  if (p === '/api/buyer/wallet/stats') return { balance: 250000, availableBalance: 250000, totalTopup: 300000, totalSpent: 50000, pendingTopups: 0 };
  if (p === '/api/buyer/wallet/transactions') return { transactions: [{ id: 'demo-tx', type: 'TOPUP', amount: 250000,
    balanceAfter: 250000, description: 'Demo top-up', gateway: 'DEMO', status: 'COMPLETED', createdAt: '2026-11-01T10:00:00Z' }], pagination };
  if (p === '/api/seller/profile') return { profile: { storeName: 'Demo Cloud', kycStatus: 'APPROVED', balance: 500000,
    availableBalance: 500000, totalRevenue: 750000, totalOrders: 1, totalPackages: 6, activeVps: 1 } };
  if (p === '/api/seller/packages') return { packages: previewPackages, pagination };
  if (p === '/api/admin/stats') return { stats: { totalUsers: 3, totalSellers: 1, totalBuyers: 2, totalOrders: 1,
    activeVps: 1, totalPackages: 6, openTickets: 0, activeDisputes: 0, platformRevenue: 25000, recentOrderCount: 1 }, recentOrders: [order] };
  if (p === '/api/bare-metal/inventory') return { inventory: [], total: 0 };
  if (p === '/api/public/captcha') return { enabled: false };
  if (p === '/api/health') return { status: 'ok', preview: true };
  // Unmodelled read screens receive empty collections; add specific synthetic fixtures above as needed.
  return { preview: true, items: [], products: [], packages: [], servers: [], inventory: [], regions: [],
    orders: [], instances: [], notifications: [], conversations: [], transactions: [], withdrawals: [],
    tickets: [], nodes: [], images: [], slides: [], gateways: [], pages: [], posts: [], reviews: [],
    services: [], sessions: [], entries: [], results: [], balances: [], count: 0, unreadCount: 0,
    enabled: false, total: 0, balance: 0, pagination };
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
