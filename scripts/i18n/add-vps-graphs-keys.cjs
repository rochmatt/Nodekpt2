// Additive: Manage VPS Graphs tab — 1h range, 4 charts, source note (usage.*). Never overwrites an existing key.
// usage: node scripts/i18n/add-vps-graphs-keys.cjs [messagesDir]
const fs = require('fs');
const path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..', '..', 'messages');

const KEYS = {
  usage: {
    range1h: { en: '1h', id: '1 jam' },
    rangeLabel: { en: 'Time range', id: 'Rentang waktu' },
    chartCpu: { en: 'CPU usage', id: 'Pemakaian CPU' },
    chartMem: { en: 'Memory', id: 'Memori' },
    chartNet: { en: 'Network', id: 'Jaringan' },
    chartDisk: { en: 'Disk I/O', id: 'Disk I/O' },
    memUsed: { en: 'Used', id: 'Terpakai' },
    memOf: { en: '{used} of {total}', id: '{used} dari {total}' },
    netIn: { en: 'Inbound', id: 'Masuk' },
    netOut: { en: 'Outbound', id: 'Keluar' },
    diskRead: { en: 'Read', id: 'Baca' },
    diskWrite: { en: 'Write', id: 'Tulis' },
    diskIoNA: { en: 'Disk I/O is not available for this server.', id: 'Disk I/O tidak tersedia untuk server ini.' },
    sourceRrd: { en: 'Hypervisor data, {step} resolution.', id: 'Data hypervisor, resolusi {step}.' },
    sourceStored: { en: 'Stored samples every 5 minutes. Disk I/O is not available.', id: 'Sampel tersimpan tiap 5 menit. Disk I/O tidak tersedia.' },
    sourceStoredDaily: { en: 'Daily averages from stored samples. Disk I/O is not available.', id: 'Rata-rata harian dari sampel tersimpan. Disk I/O tidak tersedia.' },
    stepMin: { en: '{n}-minute', id: '{n} menit' },
    stepHour: { en: '{n}-hour', id: '{n} jam' },
    stepDay: { en: '{n}-day', id: '{n} hari' },
    chartKeys: { en: 'Use the arrow keys to read values.', id: 'Gunakan tombol panah untuk membaca nilai.' },
    chartSummary: { en: 'latest {latest}, average {avg}, max {max}.', id: 'terakhir {latest}, rata-rata {avg}, maks {max}.' },
    showData: { en: 'Show data table', id: 'Tampilkan tabel data' },
    colTime: { en: 'Time', id: 'Waktu' },
    sinceBoot: { en: 'since boot', id: 'sejak boot' },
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
