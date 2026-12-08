// Additive: Manage VPS → Console → Rescue mode for node VPS (vpsDashboard.rescue.*, activity labels; 2026-12-04).
// Never overwrites an existing key. usage: node scripts/i18n/add-rescue-keys.cjs [messagesDir]
const fs = require('fs');
const path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..', '..', 'messages');

const KEYS = {
  vpsDashboard: {
    events: {
      'rescue-enable': { en: 'Rescue mode on', id: 'Mode rescue aktif' },
      'rescue-disable': { en: 'Rescue mode off', id: 'Mode rescue mati' },
    },
    outcomes: { failed: { en: 'Failed', id: 'Gagal' } },
    rescue: {
      title: { en: 'Rescue mode', id: 'Mode rescue' },
      lead: { en: 'Start this server from a separate rescue system to repair it or copy files off its disk. You use it in the console above.', id: 'Jalankan server ini dari sistem rescue terpisah untuk memperbaikinya atau menyalin file dari disknya. Anda memakainya lewat konsol di atas.' },
      off: { en: 'Ready. The rescue system is SystemRescue {version}.', id: 'Siap. Sistem rescue-nya SystemRescue {version}.' },
      on: { en: 'Rescue mode is on (SystemRescue {version}). The server starts into the rescue system until you exit.', id: 'Mode rescue aktif (SystemRescue {version}). Server akan masuk ke sistem rescue sampai Anda keluar.' },
      tipConsole: { en: 'Open the console above and wait for the rescue system to finish starting.', id: 'Buka konsol di atas dan tunggu sampai sistem rescue selesai menyala.' },
      tipDisk: { en: 'Your server’s disk is not changed unless you mount it. Type lsblk to find it.', id: 'Disk server Anda tidak berubah kecuali Anda me-mount-nya. Ketik lsblk untuk menemukannya.' },
      tipWindows: { en: 'For Windows disks it includes ntfs-3g (read and copy files) and chntpw (reset a local password).', id: 'Untuk disk Windows tersedia ntfs-3g (membaca dan menyalin file) dan chntpw (reset password lokal).' },
      ackEnable: { en: 'I understand the server is turned off immediately and unsaved work is lost.', id: 'Saya paham server langsung dimatikan dan pekerjaan yang belum disimpan akan hilang.' },
      ackDisable: { en: 'I understand the server is turned off and then starts normally again.', id: 'Saya paham server dimatikan lalu menyala normal kembali.' },
      enable: { en: 'Start rescue mode', id: 'Mulai mode rescue' },
      disable: { en: 'Exit rescue mode', id: 'Keluar dari mode rescue' },
      enabling: { en: 'Starting rescue mode…', id: 'Memulai mode rescue…' },
      disabling: { en: 'Exiting rescue mode…', id: 'Keluar dari mode rescue…' },
      enabled: { en: 'Rescue mode is on. Open the console to use it.', id: 'Mode rescue aktif. Buka konsol untuk memakainya.' },
      disabled: { en: 'Rescue mode is off. The server is starting normally.', id: 'Mode rescue mati. Server sedang menyala normal.' },
      reasons: {
        'secure-boot': { en: 'Rescue mode isn’t available for this server because it uses Secure Boot (UEFI).', id: 'Mode rescue tidak tersedia untuk server ini karena memakai Secure Boot (UEFI).' },
        'no-iso': { en: 'Rescue mode isn’t available on this server yet.', id: 'Mode rescue belum tersedia di server ini.' },
        'no-slot': { en: 'Rescue mode isn’t available because this server has no free CD drive.', id: 'Mode rescue tidak tersedia karena server ini tidak punya drive CD kosong.' },
        unavailable: { en: 'Rescue mode can’t be checked right now. Try again later.', id: 'Mode rescue belum bisa dicek saat ini. Coba lagi nanti.' },
      },
      errors: {
        SECURE_BOOT: { en: 'Rescue mode isn’t available for this server because it uses Secure Boot (UEFI).', id: 'Mode rescue tidak tersedia untuk server ini karena memakai Secure Boot (UEFI).' },
        NO_ISO: { en: 'Rescue mode isn’t available on this server yet.', id: 'Mode rescue belum tersedia di server ini.' },
        NO_SLOT: { en: 'This server has no free CD drive for the rescue system.', id: 'Server ini tidak punya drive CD kosong untuk sistem rescue.' },
        RESCUE_UNAVAILABLE: { en: 'The server is not answering right now. Try again in a minute.', id: 'Server sedang tidak menjawab. Coba lagi sebentar lagi.' },
        RESCUE_FAILED: { en: 'The change could not be made. The server was started again as it was.', id: 'Perubahan gagal dibuat. Server sudah dinyalakan lagi seperti semula.' },
        START_FAILED: { en: 'The server could not be started. Try Power on in the Overview tab.', id: 'Server gagal dinyalakan. Coba tombol Nyalakan di tab Ringkasan.' },
        STOP_FAILED: { en: 'The server could not be turned off. Try again.', id: 'Server gagal dimatikan. Coba lagi.' },
        BUSY: { en: 'Another power action is still running. Try again in a minute.', id: 'Aksi daya lain masih berjalan. Coba lagi sebentar lagi.' },
        NOT_SUPPORTED: { en: 'Rescue mode is not available for this server. Reload the page.', id: 'Mode rescue tidak tersedia untuk server ini. Muat ulang halaman.' },
        generic: { en: 'Something went wrong. Reload the page to see the current state.', id: 'Terjadi kesalahan. Muat ulang halaman untuk melihat kondisi terbaru.' },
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
