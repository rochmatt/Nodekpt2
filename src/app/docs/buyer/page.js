'use client';

export default function BuyerDocsPage() {
  return (
    <div style={{ lineHeight: 1.7, color: 'var(--tw-slate-800)' }}>
      <h1 style={{ margin: '0 0 8px 0', fontSize: 28 }}>📘 Panduan Buyer</h1>
      <p style={{ color: 'var(--text-muted-strong)', fontSize: 14, marginTop: 0 }}>
        Semua yang perlu Anda tahu untuk menggunakan NodeKPT sebagai pembeli VPS.
      </p>

      {/* TOC */}
      <nav style={{
        padding: 16, background: 'var(--bg-primary)', borderRadius: 10,
        border: '1px solid var(--border-color)', margin: '20px 0',
      }}>
        <strong style={{ fontSize: 13 }}>📑 Daftar Isi</strong>
        <ol style={{ fontSize: 13, paddingLeft: 20, marginTop: 8, marginBottom: 0 }}>
          <li><a href="#registrasi" style={S.toc}>Registrasi Akun</a></li>
          <li><a href="#beli-vps" style={S.toc}>Cara Beli VPS</a></li>
          <li><a href="#kontrol" style={S.toc}>Kontrol VPS (Start / Stop / Restart)</a></li>
          <li><a href="#console" style={S.toc}>Akses NoVNC Console</a></li>
          <li><a href="#reinstall" style={S.toc}>Reinstall OS Self-Service</a></li>
          <li><a href="#backup" style={S.toc}>Backup & Snapshot</a></li>
          <li><a href="#bandwidth" style={S.toc}>Monitoring Bandwidth & Top-up</a></li>
          <li><a href="#cluster" style={S.toc}>HA Cluster & Auto-Migration</a></li>
          <li><a href="#security" style={S.toc}>Anti-Spoofing Security</a></li>
          <li><a href="#proxy" style={S.toc}>Proxy Residential (9proxy)</a></li>
          <li><a href="#support" style={S.toc}>Support & Troubleshooting</a></li>
        </ol>
      </nav>

      {/* 1. Registrasi */}
      <Section id="registrasi" title="1. Registrasi Akun" emoji="📝">
        <ol style={S.list}>
          <li>Buka <Code>https://nodekpt.com</Code> → klik <strong>Daftar</strong>.</li>
          <li>Isi email, password (min. 8 karakter), nama. Email harus valid karena dipakai untuk notifikasi penting (top-up, suspend, reinstall, dll).</li>
          <li>Pilih role <strong>Buyer</strong>.</li>
          <li>Login dengan email + password Anda.</li>
          <li><strong>(Opsional tapi disarankan)</strong> Aktifkan 2FA di Profile → Security untuk proteksi extra.</li>
        </ol>
        <Callout type="tip">Lupa password? Klik <strong>Lupa Password</strong> di login page, masukkan email, dan ikuti link reset yang dikirim.</Callout>
      </Section>

      {/* 2. Beli VPS */}
      <Section id="beli-vps" title="2. Cara Beli VPS" emoji="🛒">
        <ol style={S.list}>
          <li>Buka <strong>Marketplace</strong> di sidebar. Anda akan lihat paket VPS dari berbagai seller.</li>
          <li>Filter berdasarkan lokasi (Jakarta, Singapore, dst), spesifikasi (vCPU/RAM), atau harga.</li>
          <li>Klik paket yang Anda inginkan → lihat detail spesifikasi + reputation seller.</li>
          <li>Klik <strong>Beli Sekarang</strong>:
            <ul style={S.list}>
              <li>Pilih <strong>Billing Cycle</strong>: Monthly / Quarterly / Yearly (diskon untuk quarterly+).</li>
              <li>Pilih <strong>OS Template</strong>: Ubuntu, Debian, AlmaLinux, dll.</li>
              <li>Isi <strong>hostname</strong> (cth. <Code>web01</Code>).</li>
              <li>Pilih metode pembayaran: Midtrans / Xendit / Duitku.</li>
            </ul>
          </li>
          <li>Anda akan diarahkan ke payment gateway untuk bayar (transfer bank, e-wallet, virtual account, dll).</li>
          <li>Setelah pembayaran sukses, order status berubah jadi <strong>PAID → SELLER_REVIEW → PROVISIONING → ACTIVE</strong>. Biasanya 2-5 menit.</li>
          <li>Buka <strong>Buyer → VPS</strong> → klik VPS Anda untuk detail.</li>
        </ol>
        <Callout type="info">
          <strong>Provisioning Timeline:</strong> Di halaman detail VPS, ada panel timeline yang menunjukkan progress
          step-by-step (Queued → Cloning → Configuring → Starting → Network Ready → Completed). Kalau ada error,
          klik tombol Refresh; kalau persistent, buka support ticket.
        </Callout>
      </Section>

      {/* 3. Kontrol VPS */}
      <Section id="kontrol" title="3. Kontrol VPS (Start / Stop / Restart)" emoji="🎮">
        <p>Di halaman detail VPS, Anda punya 4 tombol kontrol:</p>
        <ul style={S.list}>
          <li><strong>▶ Start</strong> — Nyalakan VPS yang sedang STOPPED.</li>
          <li><strong>🔄 Restart</strong> — Reboot VPS (ada konfirmasi).</li>
          <li><strong>⏹ Stop</strong> — Matikan VPS (ada konfirmasi). VPS yang stopped tidak ter-charge resource, tapi bandwidth quota masih ada.</li>
          <li><strong>💿 Reinstall OS</strong> — Lihat section <a href="#reinstall" style={S.link}>Reinstall OS</a>.</li>
        </ul>
        <Callout type="warning">
          Tombol nonaktif jika status VPS tidak sesuai (cth. Start nonaktif kalau sudah RUNNING). Tooltip akan jelaskan alasannya.
        </Callout>
      </Section>

      {/* 4. NoVNC Console */}
      <Section id="console" title="4. Akses NoVNC Console" emoji="🖥">
        <p>
          Kalau SSH tidak bisa (mis. lupa konfigurasi firewall, network rusak), gunakan tombol <strong>🖥 Console</strong>:
        </p>
        <ol style={S.list}>
          <li>Buka detail VPS → klik tombol <strong>🖥 Console</strong>.</li>
          <li>Tab baru terbuka dengan tampilan layar VM langsung (seperti monitor fisik).</li>
          <li>Status berubah dari <em>Connecting…</em> → <strong>🟢 Connected</strong>.</li>
          <li>Mouse + keyboard berfungsi seperti komputer biasa.</li>
        </ol>
        <p><strong>Fitur toolbar:</strong></p>
        <ul style={S.list}>
          <li><strong>Ctrl+Alt+Del</strong> — Kirim ke VM (untuk login Windows / TTY Linux).</li>
          <li><strong>Reconnect</strong> — Hubungkan ulang kalau koneksi putus.</li>
          <li><strong>Fullscreen</strong> — Maksimalkan canvas (F11 / ESC untuk keluar).</li>
        </ul>
        <Callout type="info">
          <strong>Security:</strong> Console pakai WebSocket tunnel terenkripsi melalui domain nodekpt.com.
          Browser Anda <strong>TIDAK pernah</strong> terhubung langsung ke IP/port Proxmox seller — semua trafik
          di-proxy lewat marketplace dengan JWT session 60 detik. Lebih aman dari panel VPS biasa.
        </Callout>
      </Section>

      {/* 5. Reinstall OS */}
      <Section id="reinstall" title="5. Reinstall OS Self-Service" emoji="💿">
        <p>Anda bisa install ulang OS kapan saja tanpa support ticket:</p>
        <ol style={S.list}>
          <li>Buka detail VPS → klik tombol <strong>💿 Reinstall OS</strong>.</li>
          <li>Modal terbuka dengan grid OS yang tersedia: Ubuntu, Debian, AlmaLinux, CentOS, Rocky, Windows, dll.</li>
          <li>OS yang saat ini terinstall ditandai <strong>SAAT INI</strong>. OS populer ditandai <strong>POPULER</strong>.</li>
          <li>Pilih OS target → input password root baru (atau kosongkan untuk auto-generate random kuat).</li>
          <li><strong>(Disarankan)</strong> Centang <em>&quot;Buat snapshot pre-reinstall&quot;</em> — safety net kalau reinstall gagal.</li>
          <li>Klik <strong>Lanjut →</strong> → halaman konfirmasi merah (peringatan data akan hilang).</li>
          <li>Klik <strong>Reinstall Sekarang</strong>. Proses berjalan async (3-5 menit). Anda boleh tutup tab — proses lanjut di background.</li>
          <li>Setelah selesai, status berubah jadi 🎉 dan Anda bisa lihat password baru di panel VPS (klik &quot;Show&quot; di Root Password).</li>
        </ol>
        <Callout type="danger">
          <strong>⚠️ PERINGATAN:</strong> Reinstall menghapus <strong>SEMUA DATA</strong> (file, database, konfigurasi).
          Backup data penting Anda dulu! Atau gunakan pre-reinstall snapshot supaya bisa rollback.
        </Callout>
        <Callout type="info">
          IP address Anda <strong>TETAP SAMA</strong> — tidak ada perubahan koneksi. Anti-spoof firewall otomatis di-re-apply.
        </Callout>
      </Section>

      {/* 6. Backup */}
      <Section id="backup" title="6. Backup & Snapshot" emoji="💾">
        <h3 style={{ fontSize: 16, marginTop: 16 }}>Snapshot vs Backup</h3>
        <table style={S.table}>
          <thead><tr><th>Aspek</th><th>Snapshot</th><th>Backup</th></tr></thead>
          <tbody>
            <tr><td>Sifat</td><td>Point-in-time state</td><td>Archive file restorable</td></tr>
            <tr><td>Kecepatan</td><td>Detik</td><td>Menit-jam</td></tr>
            <tr><td>Storage</td><td>Same disk (COW)</td><td>Storage terpisah</td></tr>
            <tr><td>Use case</td><td>Rollback cepat sebelum upgrade</td><td>Disaster recovery, jangka panjang</td></tr>
          </tbody>
        </table>

        <h3 style={{ fontSize: 16, marginTop: 16 }}>Cara Buat Snapshot</h3>
        <ol style={S.list}>
          <li>Detail VPS → scroll ke section <strong>💾 Backup & Snapshot</strong>.</li>
          <li>Di panel <strong>Snapshots</strong> klik <strong>+ Buat</strong>.</li>
          <li>Beri nama (alfanumerik+underscore), deskripsi opsional, centang &quot;Include RAM&quot; kalau ingin restore termasuk RAM state.</li>
          <li>Klik <strong>Buat</strong>. Selesai dalam beberapa detik.</li>
        </ol>

        <h3 style={{ fontSize: 16, marginTop: 16 }}>Aksi Snapshot</h3>
        <ul style={S.list}>
          <li><strong>🔄 Rollback</strong> — Kembalikan VM ke state snapshot. Semua perubahan setelahnya HILANG.</li>
          <li><strong>🗑 Hapus</strong> — Hapus snapshot permanen.</li>
        </ul>

        <h3 style={{ fontSize: 16, marginTop: 16 }}>Cara Buat Backup (kalau paket include)</h3>
        <ol style={S.list}>
          <li>Di panel <strong>Backups</strong> klik <strong>+ Backup</strong>.</li>
          <li>Pilih mode: <em>Snapshot</em> (live, tercepat), <em>Suspend</em> (pause sebentar), <em>Stop</em> (cold backup, paling aman).</li>
          <li>Klik <strong>Mulai Backup</strong>. Proses 5-30 menit tergantung disk size.</li>
        </ol>

        <h3 style={{ fontSize: 16, marginTop: 16 }}>Backup Otomatis (Schedule)</h3>
        <p>Di section <strong>Jadwal Backup Otomatis</strong>:</p>
        <ul style={S.list}>
          <li>Centang &quot;Aktifkan backup otomatis&quot;.</li>
          <li>Pilih frekuensi: Harian / Mingguan / Bulanan.</li>
          <li>Set jam (UTC), retain count (jumlah backup yang disimpan).</li>
          <li>Klik <strong>Simpan jadwal</strong>.</li>
        </ul>

        <h3 style={{ fontSize: 16, marginTop: 16 }}>Restore Backup</h3>
        <p>
          Klik <strong>Restore</strong> di backup yang diinginkan. Sistem akan otomatis buat &quot;pre-restore backup&quot;
          dulu (safety net) lalu restore. VM akan reboot.
        </p>

        <Callout type="info">
          <strong>Backup Policy Badge:</strong> Kalau paket Anda di-assign policy <em>Basic / Pro / Enterprise</em>,
          akan muncul badge &quot;🛡 Protected by Pro Policy&quot; di atas panel. Ini menjamin minimum retention/frequency.
        </Callout>
      </Section>

      {/* 7. Bandwidth */}
      <Section id="bandwidth" title="7. Monitoring Bandwidth & Top-up" emoji="⚡">
        <h3 style={{ fontSize: 16, marginTop: 16 }}>Monitoring Real-time</h3>
        <p>Di section <strong>📊 Usage & Bandwidth</strong>:</p>
        <ul style={S.list}>
          <li>Bandwidth meter — <strong>used / quota</strong> dengan persentase warna (hijau / kuning / merah).</li>
          <li>Sparkline 24h: CPU, RAM, Disk, Net In/Out, Uptime.</li>
          <li>Range selector: 24h / 7d / 30d / 90d.</li>
          <li>Tombol <strong>🔄 Refresh now</strong> untuk update real-time.</li>
        </ul>

        <h3 style={{ fontSize: 16, marginTop: 16 }}>Top-up Bandwidth</h3>
        <p>Kalau bandwidth hampir habis atau sudah suspend:</p>
        <ol style={S.list}>
          <li>Klik tombol <strong>⚡ Top-up Bandwidth</strong> (selalu visible) atau klik <strong>⚡ Top-up Sekarang</strong> di banner suspended.</li>
          <li>Pilih paket: <strong>+100 GB / +500 GB / +1 TB</strong> (atau paket custom seller).</li>
          <li>Pilih metode pembayaran.</li>
          <li>Klik <strong>Lanjut ke pembayaran</strong> → bayar via gateway.</li>
          <li>Setelah pembayaran sukses, kuota langsung ditambahkan + VPS auto-unsuspend (kalau sebelumnya suspended).</li>
        </ol>
        <Callout type="info">
          Kuota top-up <strong>tidak carry-over</strong> ke cycle billing berikutnya — habis di akhir cycle.
        </Callout>
        <Callout type="warning">
          <strong>Auto-Suspend:</strong> Kalau bandwidth habis (100%), VPS otomatis di-suspend untuk mencegah overage charge.
          Top-up = unlock + start lagi otomatis.
        </Callout>
      </Section>

      {/* 8. Cluster */}
      <Section id="cluster" title="8. HA Cluster & Auto-Migration" emoji="🌐">
        <p>
          Kalau paket VPS Anda include <strong>HA (High Availability)</strong>, server fisik node down → VM otomatis
          pindah ke node lain di cluster yang sama. Tidak ada downtime, tidak perlu support ticket.
        </p>
        <h3 style={{ fontSize: 16, marginTop: 16 }}>Cara Cek Status HA</h3>
        <ul style={S.list}>
          <li>Header detail VPS menampilkan: <strong>Live on: pve02 · 🟢 HA Active</strong> (kalau aktif).</li>
          <li>Section <strong>🌐 HA Cluster & Migration</strong> menampilkan: current host, HA group, total migrations, history.</li>
        </ul>
        <Callout type="info">
          Ketika VM migrate karena node down, Anda akan dapat email otomatis: <em>&quot;VPS dipindahkan ke pveXX&quot;</em>.
          Tidak perlu aksi apa pun — VPS tetap running normal.
        </Callout>
      </Section>

      {/* 9. Security */}
      <Section id="security" title="9. Anti-Spoofing Security" emoji="🛡">
        <p>
          Setiap VPS otomatis dilindungi anti-IP-spoofing firewall (di Proxmox node):
        </p>
        <ul style={S.list}>
          <li>VM Anda <strong>hanya bisa kirim/terima paket dari IP yang dialokasikan</strong>.</li>
          <li>Layer 2 (MAC filter) + Layer 3 (IP filter) terpasang otomatis saat provisioning.</li>
          <li>Worker audit tiap 30 menit memastikan firewall tidak di-tamper.</li>
          <li>Header detail VPS menampilkan badge <strong>🛡 Anti-Spoof Active</strong> di sebelah IP.</li>
        </ul>
        <Callout type="warning">
          <strong>JANGAN matikan firewall dari dalam VM</strong> (mis. <Code>iptables -F</Code>, disable systemd firewall).
          Marketplace akan deteksi drift, auto re-enforce, dan jika perlu auto-suspend VPS untuk verifikasi admin.
          Ini fitur proteksi multi-tenant, bukan keterbatasan.
        </Callout>
      </Section>

      {/* 10. Proxy (9proxy) */}
      <Section id="proxy" title="10. Proxy Residential (9proxy)" emoji="🌍">
        <p>Setelah membeli paket proxy, Anda menerima <strong>kode (share code) 9proxy</strong> di halaman Detail Order. Masukkan kode itu ke aplikasi 9proxy untuk mengaktifkan proxy.</p>
        <ol style={S.list}>
          <li>Buka <strong>Order Detail</strong> pesanan proxy Anda → salin kode yang tampil.</li>
          <li>Unduh & install aplikasi <strong>9proxy</strong> sesuai perangkat (link di bawah).</li>
          <li>Buka aplikasi → masukkan kode → proxy siap dipakai.</li>
        </ol>

        <h3 style={{ fontSize: 15, marginTop: 16, marginBottom: 8 }}>Download Aplikasi 9proxy</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <a href="https://static.9proxy-cdn.net/download/install/android/9proxy-hub-lite-v1-0-1.apk?t=1782373276610" target="_blank" rel="noopener noreferrer" style={S.dl}>📱 Android <span style={S.dlSub}>APK</span></a>
          <a href="https://static.9proxy-cdn.net/download/latest/windows/9proxy-windows-installer.exe" target="_blank" rel="noopener noreferrer" style={S.dl}>🪟 Windows <span style={S.dlSub}>.exe</span></a>
          <a href="https://static.9proxy-cdn.net/download/latest/macos/9proxy-macos.pkg" target="_blank" rel="noopener noreferrer" style={S.dl}>🍎 macOS <span style={S.dlSub}>.pkg</span></a>
        </div>
        <div style={{ fontSize: 12, color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, margin: '14px 0 6px' }}>Linux</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <a href="https://static.9proxy-cdn.net/download/latest/linux/9proxy-linux-debian-amd64.deb" target="_blank" rel="noopener noreferrer" style={S.dl}>Debian/Ubuntu <span style={S.dlSub}>.deb · amd64</span></a>
          <a href="https://static.9proxy-cdn.net/download/latest/linux/9proxy-linux-debian-i386.deb" target="_blank" rel="noopener noreferrer" style={S.dl}>Debian/Ubuntu <span style={S.dlSub}>.deb · i386</span></a>
          <a href="https://static.9proxy-cdn.net/download/latest/linux/9proxy-linux-redhat-amd64.rpm" target="_blank" rel="noopener noreferrer" style={S.dl}>RedHat/Fedora <span style={S.dlSub}>.rpm · amd64</span></a>
          <a href="https://static.9proxy-cdn.net/download/latest/linux/9proxy-linux-redhat-i386.rpm" target="_blank" rel="noopener noreferrer" style={S.dl}>RedHat/Fedora <span style={S.dlSub}>.rpm · i386</span></a>
        </div>
        <Callout type="tip">Link download aplikasi juga muncul langsung di halaman <strong>Detail Order</strong> proxy Anda, di bawah kode.</Callout>
      </Section>

      {/* 11. Support */}
      <Section id="support" title="11. Support & Troubleshooting" emoji="🆘">
        <h3 style={{ fontSize: 16, marginTop: 16 }}>Troubleshooting Umum</h3>
        <table style={S.table}>
          <thead><tr><th>Gejala</th><th>Penyebab Umum</th><th>Solusi</th></tr></thead>
          <tbody>
            <tr><td>VPS status ERROR</td><td>Provisioning gagal</td><td>Buka support ticket dengan VPS ID</td></tr>
            <tr><td>SSH timeout</td><td>Firewall di OS terlalu restrict</td><td>Pakai 🖥 Console untuk fix iptables</td></tr>
            <tr><td>Bandwidth 100% &amp; suspended</td><td>Quota habis</td><td>Top-up bandwidth</td></tr>
            <tr><td>Reinstall gagal</td><td>OS template missing di node</td><td>Hubungi seller / pilih OS lain</td></tr>
            <tr><td>Console blank</td><td>VM stopped / token expired</td><td>Klik Reconnect / pastikan VPS running</td></tr>
            <tr><td>Backup gagal</td><td>Storage seller penuh</td><td>Hubungi seller via ticket</td></tr>
          </tbody>
        </table>

        <h3 style={{ fontSize: 16, marginTop: 16 }}>Buka Support Ticket</h3>
        <ol style={S.list}>
          <li>Sidebar → <strong>Support</strong>.</li>
          <li>Klik <strong>+ Buat Tiket Baru</strong>.</li>
          <li>Pilih kategori, subject, prioritas (Low/Medium/High), deskripsi detail.</li>
          <li>Lampirkan screenshot kalau perlu.</li>
          <li>Submit → tim CS akan reply via email + di dashboard.</li>
        </ol>
        <Callout type="tip">
          Untuk respons cepat, sertakan: <strong>VPS ID</strong>, <strong>order ID</strong>,
          <strong> tanggal/jam kejadian</strong>, dan <strong>screenshot error</strong>.
        </Callout>
      </Section>

      <div style={{
        marginTop: 32, padding: 16, background: 'var(--tint-accent-bg)',
        border: '1px solid var(--tint-accent-line)', borderRadius: 10, textAlign: 'center', fontSize: 13,
      }}>
        Ada pertanyaan yang belum terjawab? <strong><a href="/buyer/support" style={S.link}>Buka Support Ticket</a></strong>
      </div>
    </div>
  );
}

const S = {
  toc: { color: 'var(--accent-primary)', textDecoration: 'none' },
  link: { color: 'var(--accent-primary)', textDecoration: 'underline' },
  list: { marginBottom: 12 },
  table: {
    width: '100%', borderCollapse: 'collapse', fontSize: 13,
    marginTop: 12, background: 'var(--bg-card)',
  },
  dl: {
    display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 13px',
    borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)',
    textDecoration: 'none', color: 'var(--text-primary)', fontSize: 13, fontWeight: 600,
  },
  dlSub: { color: '#94a3b8', fontWeight: 400, fontSize: 11.5 },
};

function Section({ id, title, emoji, children }) {
  return (
    <section id={id} style={{
      marginTop: 32, padding: 20, background: 'var(--bg-card)',
      borderRadius: 12, border: '1px solid var(--border-color)',
      scrollMarginTop: 80,
    }}>
      <h2 style={{ margin: '0 0 12px 0', fontSize: 20, color: 'var(--text-primary)' }}>
        {emoji} {title}
      </h2>
      {children}
    </section>
  );
}

function Code({ children }) {
  return (
    <code style={{
      background: 'var(--bg-secondary)', padding: '1px 6px', borderRadius: 4,
      fontSize: '0.9em', fontFamily: 'var(--font-mono)',
    }}>{children}</code>
  );
}

function Callout({ type = 'info', children }) {
  const cfg = {
    info: { bg: 'var(--tw-blue-50)', border: 'var(--tw-blue-200)', color: 'var(--tw-blue-800)' },
    tip: { bg: 'var(--tint-accent-bg)', border: 'var(--tint-accent-line)', color: 'var(--tint-accent-fg)' },
    warning: { bg: 'var(--tw-amber-50)', border: 'var(--tw-amber-200)', color: 'var(--tw-amber-800)' },
    danger: { bg: 'var(--tw-red-50)', border: 'var(--tw-red-200)', color: 'var(--tw-red-800)' },
  }[type];
  return (
    <div style={{
      padding: 12, background: cfg.bg, border: `1px solid ${cfg.border}`,
      borderRadius: 8, color: cfg.color, fontSize: 13, marginTop: 12,
    }}>
      {children}
    </div>
  );
}
