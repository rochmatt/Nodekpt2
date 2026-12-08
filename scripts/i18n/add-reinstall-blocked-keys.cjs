// usage: node add-reinstall-blocked-keys.cjs <messagesDir>
// Adds the 2026-12-02 reinstall keys (seller-inventory VM notice, translated server errors) under "reinstall".
// Additive only: existing keys are never replaced, so it is safe to run on a release's own copy.
const fs = require('node:fs');
const path = require('node:path');
const KEYS = {
  en: {
    blockedTitle: "Reinstall isn't available for this VPS",
    blockedSellerVm: "This VPS runs on a VM the seller set up directly. Those can't be reinstalled from the panel yet, so its data and IP address stay as they are. Contact the seller if you need a different operating system.",
    blockedSellerVmSeller: "This VPS runs on a VM from your inventory. Reinstall isn't supported for inventory VMs yet; the VM and its IP address stay as they are.",
    serverError: 'A temporary server problem stopped the reinstall. Please try again in a few minutes; contact the seller if it keeps failing.',
    alreadyRunning: 'A reinstall is already running on this VPS. Wait until it finishes, then try again. Nothing was changed.',
  },
  id: {
    blockedTitle: 'Reinstall tidak tersedia untuk VPS ini',
    blockedSellerVm: 'VPS ini berjalan di VM yang disiapkan langsung oleh seller. VM seperti ini belum bisa di-reinstall dari panel, jadi data dan alamat IP-nya tetap seperti sekarang. Hubungi seller jika Anda membutuhkan sistem operasi lain.',
    blockedSellerVmSeller: 'VPS ini berjalan di VM dari inventaris Anda. Reinstall belum didukung untuk VM inventaris; VM dan alamat IP-nya tetap seperti sekarang.',
    serverError: 'Reinstall terhenti karena gangguan sementara di server. Coba lagi beberapa menit lagi; hubungi seller jika terus gagal.',
    alreadyRunning: 'Reinstall lain sedang berjalan di VPS ini. Tunggu sampai selesai, lalu coba lagi. Tidak ada yang diubah.',
  },
};
const dir = process.argv[2];
if (!dir) { console.error('usage: node add-reinstall-blocked-keys.cjs <messagesDir>'); process.exit(2); }
for (const [locale, keys] of Object.entries(KEYS)) {
  const file = path.join(dir, `${locale}.json`);
  const raw = fs.readFileSync(file, 'utf8');
  const data = JSON.parse(raw);
  data.reinstall ??= {};
  const added = Object.keys(keys).filter((k) => !(k in data.reinstall));
  for (const k of added) data.reinstall[k] = keys[k];
  if (added.length) fs.writeFileSync(file, JSON.stringify(data, null, 2) + (raw.endsWith('\n') ? '\n' : ''));
  console.log(`${locale}: added ${added.length}, kept ${Object.keys(keys).length - added.length}`);
}
