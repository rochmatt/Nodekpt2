// usage: node add-reinstall-form-keys.cjs <messagesDir>
// Adds the 2026-12-02 reinstall-form keys to messages/{en,id}.json under "reinstall".
// Additive only: existing keys are never replaced, so it is safe to run on a release's own copy.
const fs = require('node:fs');
const path = require('node:path');
const KEYS = {
  en: {
    stepOs: '1. Choose operating system', stepVersion: '2. Select version', stepAccess: '3. Access',
    hostnameLabel: 'Hostname', hostnameHint: 'Letters, digits and hyphens; dots separate parts (e.g. web1.example.com).',
    hostnameWindowsHint: 'Windows may shorten the computer name to 15 characters.',
    hostnameRequired: 'Enter a hostname.',
    hostnameInvalid: 'Use only letters, digits and hyphens, with dots between parts; no part may start or end with a hyphen.',
    hostnameTooLong: 'The hostname is too long: at most 63 characters.',
    hostnameTrailingDot: 'Remove the dot at the end of the hostname.',
    pwLabel: 'New password (optional)',
    passwordHint: '8–72 characters, no spaces. Leave it empty and a strong random password is created.',
    show: 'Show', hide: 'Hide', generate: 'Generate',
    generatedNote: 'Copy this password now. It is also shown on the Overview tab after the reinstall.',
    sshLabel: 'SSH public keys (optional)',
    sshHint: "One OpenSSH public key per line, at most 10. They are added to the login user's authorized keys.",
    sshTooMany: 'At most 10 SSH keys.',
    sshInvalidLine: 'Line {line} is not an OpenSSH public key (it should start with e.g. ssh-ed25519 AAAA…).',
    pwLength: 'The password must be 8–72 characters.',
    pwChars: 'Use letters, digits and common symbols only, with no spaces.',
    pwSlash: 'The password must not start with "/".',
    pwWindowsClasses: 'Windows needs at least 3 of: upper-case letter, lower-case letter, digit, symbol.',
    pwWindowsUser: 'Windows passwords must not contain the user name.',
    errorPrefix: 'Error',
    summaryTitle: 'Reinstall summary', sumHostname: 'Hostname:', sumSshKeysLabel: 'SSH keys:',
    sumSshKeys: '{count, plural, =0 {None} one {# key} other {# keys}}',
    sumIp: 'IP address:', ipUnchanged: 'Unchanged',
    pwCustom: 'Your own', pwGenerated: 'Generated here', pwAuto: 'Random (shown on Overview afterwards)', pwPanel: 'Set by the control panel',
    eraseWarning: 'All data and snapshots on this VPS are permanently erased.',
    eraseWarningNoSnap: 'All data on this VPS is permanently erased.',
    understand: 'I understand that all data on this VPS will be erased.',
    doneHostname: 'Its hostname is now <b>{hostname}</b>.',
  },
  id: {
    stepOs: '1. Pilih sistem operasi', stepVersion: '2. Pilih versi', stepAccess: '3. Akses',
    hostnameLabel: 'Hostname', hostnameHint: 'Huruf, angka, dan tanda hubung; titik memisahkan bagian (mis. web1.example.com).',
    hostnameWindowsHint: 'Windows dapat memendekkan nama komputer menjadi 15 karakter.',
    hostnameRequired: 'Isi hostname.',
    hostnameInvalid: 'Gunakan hanya huruf, angka, dan tanda hubung, dengan titik di antara bagian; tidak ada bagian yang boleh diawali atau diakhiri tanda hubung.',
    hostnameTooLong: 'Hostname terlalu panjang: maksimal 63 karakter.',
    hostnameTrailingDot: 'Hapus titik di akhir hostname.',
    pwLabel: 'Password baru (opsional)',
    passwordHint: '8–72 karakter, tanpa spasi. Kosongkan untuk membuat password acak yang kuat.',
    show: 'Tampilkan', hide: 'Sembunyikan', generate: 'Buat',
    generatedNote: 'Salin password ini sekarang. Password juga tampil di tab Ringkasan setelah reinstall.',
    sshLabel: 'Kunci publik SSH (opsional)',
    sshHint: 'Satu kunci publik OpenSSH per baris, maksimal 10. Kunci ditambahkan ke authorized keys user login.',
    sshTooMany: 'Maksimal 10 kunci SSH.',
    sshInvalidLine: 'Baris {line} bukan kunci publik OpenSSH (harus diawali mis. ssh-ed25519 AAAA…).',
    pwLength: 'Password harus 8–72 karakter.',
    pwChars: 'Gunakan hanya huruf, angka, dan simbol umum, tanpa spasi.',
    pwSlash: 'Password tidak boleh diawali "/".',
    pwWindowsClasses: 'Windows memerlukan minimal 3 dari: huruf besar, huruf kecil, angka, simbol.',
    pwWindowsUser: 'Password Windows tidak boleh memuat nama user.',
    errorPrefix: 'Kesalahan',
    summaryTitle: 'Ringkasan reinstall', sumHostname: 'Hostname:', sumSshKeysLabel: 'Kunci SSH:',
    sumSshKeys: '{count, plural, =0 {Tidak ada} other {# kunci}}',
    sumIp: 'Alamat IP:', ipUnchanged: 'Tidak berubah',
    pwCustom: 'Buatan sendiri', pwGenerated: 'Dibuat di sini', pwAuto: 'Acak (tampil di Ringkasan setelahnya)', pwPanel: 'Dibuat oleh panel kontrol',
    eraseWarning: 'Semua data dan snapshot di VPS ini terhapus permanen.',
    eraseWarningNoSnap: 'Semua data di VPS ini terhapus permanen.',
    understand: 'Saya mengerti bahwa semua data di VPS ini akan dihapus.',
    doneHostname: 'Hostname-nya sekarang <b>{hostname}</b>.',
  },
};
const dir = process.argv[2];
if (!dir) { console.error('usage: node add-reinstall-form-keys.cjs <messagesDir>'); process.exit(2); }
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
