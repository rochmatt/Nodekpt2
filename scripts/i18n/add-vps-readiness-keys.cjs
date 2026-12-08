// Additive: Manage VPS Overview "Server readiness" card (vpsDashboard.readiness.*). Never overwrites an existing key.
// usage: node scripts/i18n/add-vps-readiness-keys.cjs [messagesDir]
const fs = require('fs');
const path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..', '..', 'messages');

const KEYS = {
  vpsDashboard: {
    readiness: {
      title: { en: 'Server readiness', id: 'Kesiapan server' },
      recheck: { en: 'Check again', id: 'Cek lagi' },
      power: { en: 'Power', id: 'Daya' },
      os: { en: 'Operating system', id: 'Sistem operasi' },
      agentLabel: { en: 'Guest agent', id: 'Guest agent' },
      powerRunning: { en: 'Running', id: 'Menyala' },
      powerStopped: { en: 'Stopped', id: 'Mati' },
      powerUnknown: { en: 'Unknown', id: 'Tidak diketahui' },
      upFor: { en: 'Up for {uptime}', id: 'Menyala {uptime}' },
      osUnknown: { en: 'Unknown without the guest agent', id: 'Tidak diketahui tanpa guest agent' },
      osWaiting: { en: 'Not reported yet', id: 'Belum dilaporkan' },
      kernel: { en: 'Kernel {kernel}', id: 'Kernel {kernel}' },
      agent: {
        ok: { en: 'Responding', id: 'Menjawab' },
        waiting: { en: 'Waiting for the OS to finish booting', id: 'Menunggu OS selesai booting' },
        notRunning: { en: 'Not responding', id: 'Tidak menjawab' },
        notConfigured: { en: 'Turned off on the hypervisor', id: 'Dimatikan di hypervisor' },
        skipped: { en: 'Not checked (server is stopped)', id: 'Tidak dicek (server mati)' },
        unknown: { en: "Couldn't check", id: 'Tidak bisa dicek' },
      },
      state: {
        ready: { en: 'Ready', id: 'Siap' },
        starting: { en: 'Starting up', id: 'Sedang menyala' },
        noAgent: { en: 'Running without the guest agent', id: 'Menyala tanpa guest agent' },
        stopped: { en: 'Stopped', id: 'Mati' },
        unknown: { en: "Couldn't check", id: 'Tidak bisa dicek' },
        checking: { en: 'Checking…', id: 'Mengecek…' },
      },
      note: {
        ready: { en: 'The operating system is up and the guest agent is responding.', id: 'Sistem operasi sudah berjalan dan guest agent menjawab.' },
        starting: { en: 'The server started {uptime} ago and the operating system is still booting. Checking again every 10 seconds.', id: 'Server menyala {uptime} lalu dan sistem operasi masih booting. Dicek ulang tiap 10 detik.' },
        noAgent: { en: 'The server is on, but the panel cannot talk to the operating system.', id: 'Server menyala, tetapi panel tidak bisa berkomunikasi dengan sistem operasi.' },
        stopped: { en: 'Start the server to check the operating system.', id: 'Nyalakan server untuk mengecek sistem operasi.' },
        unknown: { en: 'No answer from the server yet. Try again in a moment.', id: 'Belum ada jawaban dari server. Coba lagi sebentar lagi.' },
        checking: { en: 'Asking the hypervisor…', id: 'Menanyakan ke hypervisor…' },
      },
      advice: {
        impact: { en: 'Without the guest agent, password reset from this panel, disk usage and automatic IP detection do not work.', id: 'Tanpa guest agent, reset password dari panel ini, info pemakaian disk dan deteksi IP otomatis tidak berjalan.' },
        linux: { en: 'Install and start it inside the server (Debian/Ubuntu):', id: 'Pasang dan jalankan di dalam server (Debian/Ubuntu):' },
        linuxRhel: { en: 'AlmaLinux/Rocky/CentOS: dnf install -y qemu-guest-agent, then systemctl start qemu-guest-agent.', id: 'AlmaLinux/Rocky/CentOS: dnf install -y qemu-guest-agent, lalu systemctl start qemu-guest-agent.' },
        windows: { en: 'Inside Windows, install the QEMU Guest Agent from the virtio-win guest tools (virtio-win-guest-tools.exe), then restart the server.', id: 'Di dalam Windows, pasang QEMU Guest Agent dari virtio-win guest tools (virtio-win-guest-tools.exe), lalu restart server.' },
        offBuyer: { en: 'The guest agent is turned off for this server on the hypervisor. Ask the seller to turn it on.', id: 'Guest agent dimatikan untuk server ini di hypervisor. Minta seller untuk menyalakannya.' },
        offSeller: { en: 'Turn on "QEMU Guest Agent" in the VM\'s Options in Proxmox, then stop and start the VM (a restart from inside the OS is not enough).', id: 'Nyalakan "QEMU Guest Agent" di Options VM pada Proxmox, lalu stop dan start VM (restart dari dalam OS tidak cukup).' },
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
