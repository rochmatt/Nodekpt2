// Additive: client-area header global search (globalSearch.*). Never overwrites an existing key.
// usage: node scripts/i18n/add-global-search-keys.cjs [messagesDir]
const fs = require('fs');
const path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..', '..', 'messages');

const KEYS = {
  globalSearch: {
    placeholder: { en: 'Search VPS, IP, invoice…', id: 'Cari VPS, IP, invoice…' },
    label: { en: 'Search', id: 'Cari' },
    close: { en: 'Close search', id: 'Tutup pencarian' },
    pages: { en: 'Pages', id: 'Halaman' },
    vps: { en: 'VPS', id: 'VPS' },
    orders: { en: 'Orders', id: 'Order' },
    invoices: { en: 'Invoices', id: 'Invoice' },
    tickets: { en: 'Tickets', id: 'Tiket' },
    nodes: { en: 'Nodes', id: 'Node' },
    vms: { en: 'Inventory VMs', id: 'VM inventaris' },
    customerVps: { en: 'Customer VPS', id: 'VPS pelanggan' },
    loading: { en: 'Searching…', id: 'Mencari…' },
    empty: { en: 'No results for “{q}”', id: 'Tidak ada hasil untuk “{q}”' },
    error: { en: 'Search is unavailable, try again', id: 'Pencarian tidak tersedia, coba lagi' },
    hintNavigate: { en: 'to move', id: 'untuk pindah' },
    hintOpen: { en: 'to open', id: 'untuk membuka' },
    hintClose: { en: 'to close', id: 'untuk menutup' },
    minChars: { en: 'Type 2 or more characters to search your data', id: 'Ketik minimal 2 huruf untuk mencari data Anda' },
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
