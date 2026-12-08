// Additive: Manage VPS Billing tab — auto-renew switch + OFF confirmation + billing history
// (buyerVpsDetail.*). Never overwrites an existing key.
// usage: node scripts/i18n/add-vps-billing-keys.cjs [messagesDir]
const fs = require('fs');
const path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..', '..', 'messages');

const KEYS = {
  buyerVpsDetail: {
    autoRenewOnText: { en: 'Renews automatically on {date}.', id: 'Diperpanjang otomatis pada {date}.' },
    autoRenewOffTitle: { en: 'Turn off auto-renew?', id: 'Matikan perpanjangan otomatis?' },
    autoRenewOffBody: { en: "This VPS stops on {date} and won't be renewed. You can turn auto-renew back on before then.", id: 'VPS ini berhenti pada {date} dan tidak diperpanjang. Anda bisa menyalakannya lagi sebelum tanggal itu.' },
    autoRenewKeep: { en: 'Keep auto-renew', id: 'Tetap aktif' },
    autoRenewTurnOff: { en: 'Turn off', id: 'Matikan' },
    autoRenewOnToast: { en: 'Auto-renew is on.', id: 'Perpanjangan otomatis aktif.' },
    autoRenewOffToast: { en: 'Auto-renew is off. The VPS stops on {date}.', id: 'Perpanjangan otomatis mati. VPS berhenti pada {date}.' },
    autoRenewFailed: { en: "Auto-renew couldn't be changed.", id: 'Perpanjangan otomatis gagal diubah.' },
    historyTitle: { en: 'Billing history', id: 'Riwayat tagihan' },
    historyAll: { en: 'View all', id: 'Lihat semua' },
    historyEmpty: { en: 'No billing history yet.', id: 'Belum ada riwayat tagihan.' },
    historyError: { en: "Billing history couldn't be loaded.", id: 'Riwayat tagihan belum bisa dimuat.' },
    colOrder: { en: 'Order', id: 'Order' },
    colDate: { en: 'Date', id: 'Tanggal' },
    colAmount: { en: 'Amount', id: 'Jumlah' },
    colStatus: { en: 'Status', id: 'Status' },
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
