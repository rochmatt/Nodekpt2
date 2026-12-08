// Additive: buyer dashboard account-status keys (buyerDash.home.*) and the seller dashboard strings
// that were hard-coded Indonesian (sellerDash.*). Never overwrites an existing key.
// usage: node scripts/i18n/add-client-dashboard-keys.cjs [messagesDir]
const fs = require('fs');
const path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..', '..', 'messages');

const KEYS = {
  buyerDash: {
    home: {
      greeting: { en: 'Welcome, {name}', id: 'Selamat datang, {name}' },
      statusDue: { en: '{count, plural, one {# bill is} other {# bills are}} waiting for payment ({amount}).', id: '{count} tagihan menunggu pembayaran ({amount}).' },
      statusDown: { en: '{count, plural, one {# server is} other {# servers are}} not running. Open My VPS to check.', id: '{count} server tidak berjalan. Buka VPS Saya untuk memeriksa.' },
      statusRenewing: { en: '{count, plural, one {# service renews} other {# services renew}} within 7 days.', id: '{count} layanan diperpanjang dalam 7 hari.' },
      statusClear: { en: 'All bills are paid. Nothing needs your attention right now.', id: 'Semua tagihan lunas. Tidak ada yang perlu ditindak sekarang.' },
      statusUnknown: { en: "Your bills couldn't be loaded just now. Refresh the page to check again.", id: 'Tagihan belum bisa dimuat. Muat ulang halaman untuk memeriksa lagi.' },
      openTicket: { en: 'Open a ticket', id: 'Buka tiket' },
      amountDue: { en: 'Amount due', id: 'Jumlah tagihan' },
      payNow: { en: 'Pay now', id: 'Bayar sekarang' },
      nothingToPay: { en: 'Nothing to pay', id: 'Tidak ada tagihan' },
      servicesTitle: { en: 'Your services', id: 'Layanan Anda' },
      runningOf: { en: 'running of {total}', id: 'berjalan dari {total}' },
      running: { en: 'Running', id: 'Berjalan' },
      notRunning: { en: 'Stopped or suspended', id: 'Berhenti atau ditangguhkan' },
      other: { en: 'Being set up or other', id: 'Sedang disiapkan atau lainnya' },
      upcomingTitle: { en: 'Upcoming payments', id: 'Tagihan mendatang' },
      upcomingEmpty: { en: 'No payments due.', id: 'Tidak ada tagihan.' },
      upcomingEmptyDesc: { en: 'New invoices and renewals in the next 14 days will appear here.', id: 'Invoice dan perpanjangan 14 hari ke depan akan muncul di sini.' },
      upcomingError: { en: "Invoices or renewals couldn't be loaded. Refresh the page to try again.", id: 'Invoice atau perpanjangan belum bisa dimuat. Muat ulang halaman untuk mencoba lagi.' },
      kindInvoice: { en: 'Renewal invoice', id: 'Invoice perpanjangan' },
      kindOrder: { en: 'Unpaid order', id: 'Pesanan belum dibayar' },
      kindPastDue: { en: 'Renewal overdue', id: 'Perpanjangan terlambat' },
      dueOn: { en: 'Due {date}', id: 'Jatuh tempo {date}' },
      renewsOn: { en: 'Renews {date}', id: 'Diperpanjang {date}' },
      endsOn: { en: 'Ends {date}', id: 'Berakhir {date}' },
      pay: { en: 'Pay', id: 'Bayar' },
      autoRenew: { en: 'Auto-renew', id: 'Auto-renew' },
      noAutoRenew: { en: 'Auto-renew off', id: 'Auto-renew mati' },
      manage: { en: 'Manage', id: 'Kelola' },
    },
  },
  sellerDash: {
    manageNodes: { en: 'Manage nodes', id: 'Kelola Node' },
    createPackage: { en: 'Create package', id: 'Buat Paket' },
    balanceReady: { en: 'Seller balance ready to withdraw', id: 'Saldo Seller Siap Tarik' },
    balanceInstantHint: { en: 'Instant payout to your registered bank account or e-wallet', id: 'Pencairan instan ke rekening bank atau e-wallet terdaftar' },
    payoutHistory: { en: 'Payout history', id: 'Riwayat Payout' },
    salesThisWeek: { en: '+{count} this week', id: '+{count} minggu ini' },
    statSalesSub: { en: 'Orders completed', id: 'Pesanan berhasil diselesaikan' },
    statPackagesSub: { en: 'Listings live for buyers', id: 'Listing tayang untuk buyer' },
    statPendingSub: { en: 'Need review or ready to deliver', id: 'Perlu ditinjau atau siap kirim' },
    badgeMarketplace: { en: 'Marketplace', id: 'Marketplace' },
    badgeAutoDeploy: { en: 'Auto-Deploy', id: 'Auto-Deploy' },
    nodesSub: { en: 'Node and infrastructure health', id: 'Kesehatan node & infrastruktur' },
    viewAllNodes: { en: 'View all nodes', id: 'Lihat Semua Node' },
    emptyNodesTitle: { en: 'No nodes connected yet', id: 'Belum ada node terhubung' },
    emptyNodesDesc: { en: 'Connect your Proxmox or VirtFusion hypervisor to start selling.', id: 'Hubungkan server hypervisor Proxmox atau VirtFusion Anda untuk mulai berjualan.' },
    addNode: { en: 'Add node', id: 'Tambah Node' },
    defaultDatacenter: { en: 'Default datacenter', id: 'Datacenter default' },
    emptyRecentTitle: { en: 'No recent orders yet', id: 'Belum ada pesanan terbaru' },
    emptyRecentDesc: { en: 'Orders from marketplace customers will appear here in real time.', id: 'Pesanan yang masuk dari pelanggan marketplace akan muncul di sini secara real-time.' },
    packageFallback: { en: 'VPS package', id: 'Paket VPS' },
    customerFallback: { en: 'Customer', id: 'Pelanggan' },
    attentionLabel: { en: 'Needs attention', id: 'Perlu perhatian' },
    attentionOrders: { en: '{count, plural, one {# order} other {# orders}} waiting for you', id: '{count} order menunggu Anda' },
    attentionNodes: { en: '{count, plural, one {# node} other {# nodes}} offline', id: '{count} node offline' },
  },
};

function merge(target, src, locale, added, prefix) {
  for (const [k, v] of Object.entries(src)) {
    const key = `${prefix}${k}`;
    if (v && typeof v === 'object' && !('en' in v)) {
      if (target[k] == null) target[k] = {};
      merge(target[k], v, locale, added, `${key}.`);
    } else if (!(k in target)) {
      target[k] = v[locale];
      added.push(key);
    }
  }
}

for (const locale of ['en', 'id']) {
  const file = path.join(dir, `${locale}.json`);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const added = [];
  merge(data, KEYS, locale, added, '');
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`${locale}: +${added.length} keys`);
}
