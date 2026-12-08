// Additive: My VPS list status chips + visible Manage link (buyerVps.*). Never overwrites an existing key.
// usage: node scripts/i18n/add-vps-list-chips-keys.cjs [messagesDir]
const fs = require('fs');
const path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..', '..', 'messages');

const KEYS = {
  buyerVps: {
    manage: { en: 'Manage', id: 'Kelola' },
    chips: {
      legend: { en: 'Filter by status', id: 'Filter berdasarkan status' },
      all: { en: 'All', id: 'Semua' },
      running: { en: 'Running', id: 'Berjalan' },
      stopped: { en: 'Stopped', id: 'Berhenti' },
      suspended: { en: 'Suspended', id: 'Ditangguhkan' },
      setup: { en: 'Setting up', id: 'Disiapkan' },
      due: { en: 'Renewal due', id: 'Tagihan jatuh tempo' },
    },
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
