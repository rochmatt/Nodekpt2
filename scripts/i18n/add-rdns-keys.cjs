// Additive: Manage VPS → Network → Reverse DNS for HostHatch VPS (vpsDashboard.rdns.*, 2026-12-04).
// Never overwrites an existing key. Buyer text never names the supplier.
// usage: node scripts/i18n/add-rdns-keys.cjs [messagesDir]
const fs = require('fs');
const path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..', '..', 'messages');

const KEYS = {
  vpsDashboard: {
    rdns: {
      title: { en: 'Reverse DNS', id: 'Reverse DNS' },
      lead: { en: 'The name an IP address reports back, used by mail servers to trust your messages.', id: 'Nama yang dilaporkan balik oleh alamat IP, dipakai server email untuk memercayai pesan Anda.' },
      notSet: { en: 'Not set', id: 'Belum diatur' },
      edit: { en: 'Edit', id: 'Ubah' },
      save: { en: 'Save', id: 'Simpan' },
      saving: { en: 'Saving…', id: 'Menyimpan…' },
      cancel: { en: 'Cancel', id: 'Batal' },
      fieldLabel: { en: 'Reverse DNS name for {ip}', id: 'Nama reverse DNS untuk {ip}' },
      hint: { en: 'The name must already have an A record pointing to {ip}. Leave it empty to remove the name.', id: 'Nama harus sudah punya A record yang mengarah ke {ip}. Kosongkan untuk menghapus nama.' },
      saved: { en: 'Reverse DNS saved. It can take a few minutes to show up in DNS.', id: 'Reverse DNS tersimpan. Perlu beberapa menit sampai muncul di DNS.' }, // provider saves at once, public DNS lags (live test 2026-12-04)
      cleared: { en: 'Reverse DNS removed.', id: 'Reverse DNS dihapus.' },
      unavailable: { en: 'Reverse DNS is temporarily unavailable.', id: 'Reverse DNS sedang tidak tersedia.' },
      errors: {
        INVALID_NAME: { en: 'Enter a full hostname like mail.example.com.', id: 'Masukkan hostname lengkap, misalnya mail.example.com.' },
        NO_A_RECORD: { en: '{name} has no A record yet. Add an A record {name} → {ip} at your DNS provider, wait a few minutes, then try again.', id: '{name} belum punya A record. Tambahkan A record {name} → {ip} di penyedia DNS Anda, tunggu beberapa menit, lalu coba lagi.' },
        A_MISMATCH: { en: '{name} points to {found}, not {ip}. Change the A record, then try again.', id: '{name} mengarah ke {found}, bukan {ip}. Ubah A record-nya, lalu coba lagi.' },
        DNS_TIMEOUT: { en: "We couldn't check the DNS right now. Try again in a minute.", id: 'DNS belum bisa dicek saat ini. Coba lagi sebentar lagi.' },
        RDNS_UNAVAILABLE: { en: 'Reverse DNS is temporarily unavailable. Try again later.', id: 'Reverse DNS sedang tidak tersedia. Coba lagi nanti.' },
        RATE_LIMITED: { en: 'Too many changes. Try again in a minute.', id: 'Terlalu banyak perubahan. Coba lagi sebentar lagi.' },
        INVALID_ADDRESS: { en: 'This IP does not belong to the VPS.', id: 'IP ini bukan milik VPS ini.' },
        generic: { en: "Reverse DNS couldn't be saved. Try again.", id: 'Reverse DNS gagal disimpan. Coba lagi.' },
      },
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
