'use client';

export default function SellerDocsPage() {
  return (
    <div style={{ lineHeight: 1.7, color: 'var(--tw-slate-800)' }}>
      <h1 style={{ margin: '0 0 8px 0', fontSize: 28 }}>📗 Panduan Seller</h1>
      <p style={{ color: 'var(--tw-slate-600)', fontSize: 14, marginTop: 0 }}>
        Cara onboard, setup infrastruktur Proxmox/VMware, dan kelola marketplace store Anda.
      </p>

      <nav style={{
        padding: 16, background: 'var(--bg-primary)', borderRadius: 10,
        border: '1px solid var(--border-color)', margin: '20px 0',
      }}>
        <strong style={{ fontSize: 13 }}>📑 Daftar Isi</strong>
        <ol style={{ fontSize: 13, paddingLeft: 20, marginTop: 8, marginBottom: 0 }}>
          <li><a href="#kyc" style={S.toc}>Registrasi Seller & KYC</a></li>
          <li><a href="#setup-node" style={S.toc}>Setup Node Proxmox + API Token</a></li>
          <li><a href="#ipam" style={S.toc}>IP Address Management (IPAM)</a></li>
          <li><a href="#cluster" style={S.toc}>Cluster Mode + HA Setup</a></li>
          <li><a href="#backup-tiering" style={S.toc}>Backup Storage Tiering</a></li>
          <li><a href="#os-sync" style={S.toc}>OS Catalog & Sync Script</a></li>
          <li><a href="#paket" style={S.toc}>Buat Paket VPS</a></li>
          <li><a href="#topup" style={S.toc}>Top-up Bandwidth Override Pricing</a></li>
          <li><a href="#finance" style={S.toc}>Finance & Payout</a></li>
          <li><a href="#maintenance" style={S.toc}>Maintenance: Anti-Spoof, Credential Rotation</a></li>
        </ol>
      </nav>

      {/* 1. KYC */}
      <Section id="kyc" title="1. Registrasi Seller & KYC" emoji="📝">
        <ol style={S.list}>
          <li>Daftar di <Code>https://nodekpt.com/auth/register</Code> dengan role <strong>Seller</strong>.</li>
          <li>Login → buka <strong>Seller → Profil Toko</strong>.</li>
          <li>Lengkapi <strong>Store Name</strong>, <strong>Deskripsi</strong>, dan setting payout (bank account untuk terima pencairan).</li>
          <li>Upload dokumen KYC: KTP/SIM/Paspor + foto selfie pegang dokumen.</li>
          <li>Submit → menunggu approval admin (1-2 hari kerja).</li>
          <li>Setelah <strong>KYC APPROVED</strong>, Anda baru bisa publish paket ke marketplace.</li>
        </ol>
        <Callout type="warning">
          KYC <strong>WAJIB</strong>. Tanpa approval, paket tidak akan tampil di marketplace publik.
        </Callout>
      </Section>

      {/* 2. Setup Node */}
      <Section id="setup-node" title="2. Setup Node Proxmox + API Token" emoji="🔑">
        <p>Yang Anda butuhkan: 1 server Proxmox VE 8+ dengan akses internet, root password, dan koneksi stabil.</p>

        <h3 style={S.h3}>Step A — Buat Token Aman</h3>
        <p>
          <strong>Jangan pakai user <Code>root@pam</Code>!</strong> Buat user khusus <Code>nodekpt@pam</Code> dengan
          permission minimum. Lengkapnya ada di wizard <strong>🔑 Cara setup API token aman</strong> di halaman
          <Code> /seller/nodes</Code> (sudah ada screenshot step-by-step).
        </p>

        <p>Ringkasan privilege yang harus di-assign ke role <Code>NodeKPTMarketplace</Code>:</p>
        <pre style={S.pre}>
{`# VM Lifecycle
✓ VM.Allocate · VM.Audit · VM.Clone · VM.Console
✓ VM.Config.CDROM · VM.Config.CPU · VM.Config.Cloudinit
✓ VM.Config.Disk · VM.Config.HWType · VM.Config.Memory
✓ VM.Config.Network · VM.Config.Options
✓ VM.PowerMgmt · VM.Migrate · VM.Backup · VM.Snapshot

# Storage
✓ Datastore.Allocate · Datastore.AllocateSpace · Datastore.Audit

# System — WAJIB
✓ Sys.Audit    → untuk /nodes/X/status (resource sync)
✓ Sys.Modify   → untuk firewall rules (anti-spoof)

# SDN — WAJIB (tanpa ini clone VM gagal 403)
✓ SDN.Use      → PVE 8+ menaruh bridge biasa (vmbr0, vmbr1, ...) di bawah
                 zona SDN "localnetwork" yang dibuat otomatis, walaupun kamu
                 tidak pernah memakai SDN. Clone memeriksa bridge milik
                 TEMPLATE SUMBER, jadi errornya menyebut vmbr0 meski target
                 kamu vmbr2:
                 Permission check failed (/sdn/zones/localnetwork/vmbr0, SDN.Use)

# Guest Agent — opsional (reset password VPS tanpa reboot), PILIH SESUAI VERSI PVE:
✓ VM.Monitor                                        → PVE 8.x & sebelumnya
✓ VM.GuestAgent.Audit · VM.GuestAgent.Unrestricted  → PVE 9.x & sesudahnya
  (privilege guest-agent berganti nama di PVE 9. Pakai yang sesuai versimu —
   salah versi ditolak "invalid privilege". Auto-Setup memilih otomatis.)

# Pool (opsional, kalau pakai resource pool)
✓ Pool.Allocate`}
        </pre>
        <Callout type="warning">
          <strong>Sering missed:</strong> <code>Sys.Audit</code> wajib ada — kalau tidak, tombol Sync
          akan error <em>"permission cukup"</em>. <code>Sys.Modify</code> juga wajib kalau Anda pakai
          fitur Anti-Spoof firewall (default-active di marketplace).
        </Callout>

        <h3 style={S.h3}>Step B — Daftarkan Node di Marketplace</h3>
        <ol style={S.list}>
          <li>Sidebar → <strong>Seller → Kelola Node</strong> → <strong>+ Tambah Node</strong>.</li>
          <li>Isi:
            <ul style={S.list}>
              <li><strong>Name</strong>: identifier internal (cth. <Code>jakarta-01</Code>)</li>
              <li><strong>Type</strong>: PROXMOX (atau VMWARE)</li>
              <li><strong>Hostname</strong>: IP atau FQDN node (cth. <Code>pve.example.com</Code>)</li>
              <li><strong>Port</strong>: 8006 (default Proxmox)</li>
              <li><strong>API User</strong>: <Code>nodekpt@pam!mkpl</Code></li>
              <li><strong>API Token</strong>: UUID dari step 4 wizard</li>
              <li><strong>Lokasi</strong>: Jakarta / Singapore / dst (untuk filter buyer)</li>
            </ul>
          </li>
          <li>Klik <strong>Simpan</strong>. Sistem auto-trigger health check dan resource sync.</li>
          <li>Health status:
            <ul style={S.list}>
              <li>🟢 <strong>OK</strong> = bisa terima order</li>
              <li>🔴 <strong>FAIL</strong> = baca <Code>healthError</Code> message + perbaiki token/firewall</li>
            </ul>
          </li>
        </ol>

        <h3 style={S.h3}>Step C — Konfigurasi Provisioning Capacity</h3>
        <ul style={S.list}>
          <li><strong>Max Concurrent</strong>: berapa clone simultan (default 2; SSD bagus bisa 4-6)</li>
          <li><strong>Rate Limit/menit</strong>: max job baru/menit (default 5; lebih rendah kalau IO lemah)</li>
        </ul>

        <Callout type="tip">
          <strong>Pre-flight test:</strong> Setelah save credential, sistem auto health check.
          Kalau token salah / permission kurang, error langsung muncul dengan detail.
        </Callout>
      </Section>

      {/* 3. IPAM */}
      <Section id="ipam" title="3. IP Address Management (IPAM)" emoji="🌍">
        <p>
          Anda harus daftarkan IP block yang akan dialokasikan ke buyer. Kalau IP habis, buyer tidak bisa beli VPS di node ini.
        </p>
        <ol style={S.list}>
          <li>Buka <strong>Seller → Kelola Node</strong> → klik tombol <strong>Network → IPAM</strong> di node Anda.</li>
          <li>Klik <strong>+ Tambah Block</strong>:
            <ul style={S.list}>
              <li><strong>CIDR</strong>: cth. <Code>203.0.113.0/28</Code> (16 IP)</li>
              <li><strong>Gateway</strong>: <Code>203.0.113.1</Code></li>
              <li><strong>DNS</strong>: <Code>8.8.8.8,1.1.1.1</Code></li>
              <li><strong>VLAN tag</strong>: kalau pakai VLAN (opsional)</li>
              <li><strong>Bridge</strong>: <Code>vmbr0</Code> (default Proxmox)</li>
            </ul>
          </li>
          <li>Klik <strong>Simpan</strong>. IP otomatis di-discover, network/broadcast/gateway auto-excluded.</li>
        </ol>

        <h3 style={S.h3}>Status Per IP</h3>
        <ul style={S.list}>
          <li><strong>FREE</strong> — siap dialokasikan ke buyer baru</li>
          <li><strong>ALLOCATED</strong> — sedang dipakai VPS aktif</li>
          <li><strong>RESERVED</strong> — Anda tandai manual (cth. untuk infrastruktur internal)</li>
          <li><strong>COOLDOWN</strong> — baru di-release, 24 jam tidak dialokasikan ke buyer baru (privacy)</li>
          <li><strong>EXCLUDED</strong> — auto (network/broadcast/gateway address)</li>
        </ul>

        <Callout type="warning">
          IP cooldown 24 jam mencegah privacy leak antar buyer (mis. data residual di-fingerprint).
          Jangan ubah behavior ini.
        </Callout>
      </Section>

      {/* 4. Cluster */}
      <Section id="cluster" title="4. Cluster Mode + HA Setup" emoji="🌐">
        <p>
          Kalau Anda punya cluster Proxmox (multiple physical nodes), aktifkan <strong>Cluster Mode</strong>
          untuk dukung HA migration otomatis.
        </p>
        <ol style={S.list}>
          <li>Edit node → expand section <strong>🌐 Cluster & High-Availability</strong>.</li>
          <li>Centang <strong>Cluster Mode</strong>.</li>
          <li>Isi:
            <ul style={S.list}>
              <li><strong>Preferred Member</strong>: nama node PVE default (cth. <Code>pve01</Code>)</li>
              <li><strong>Default HA Group</strong>: nama HA group di Proxmox (cth. <Code>ha-group-1</Code>) — opsional</li>
              <li>Centang <strong>Default HA Enabled</strong> kalau ingin HA auto-active di paket tertentu</li>
            </ul>
          </li>
          <li>Klik <strong>Simpan</strong>. Worker <Code>nodekpt-clustersync</Code> akan sync member list + VM home location tiap 60 detik.</li>
        </ol>

        <h3 style={S.h3}>HA Workflow</h3>
        <p>Saat membuat paket VPS, centang <strong>HA Enabled</strong>. Worker akan otomatis:</p>
        <ul style={S.list}>
          <li>Setelah provisioning, register VM ke PVE HA Manager via <Code>/cluster/ha/resources</Code></li>
          <li>Saat node fisik down, PVE HA auto-migrate VM ke node lain</li>
          <li>Marketplace deteksi migration → log <strong>VpsMigrationLog</strong> → email buyer</li>
          <li>Buyer dashboard menampilkan <em>Currently on: pveYY</em> tanpa downtime</li>
        </ul>

        <Callout type="info">
          Lihat panel <strong>HA Cluster</strong> di edit node untuk monitor: members, online status,
          last sync, VPS per member.
        </Callout>
      </Section>

      {/* 5. Backup Tiering */}
      <Section id="backup-tiering" title="5. Backup Storage Tiering" emoji="💾">
        <p>3-tier storage strategy untuk balance cost vs speed:</p>
        <ul style={S.list}>
          <li><strong>Hot</strong> (<Code>backupStorage</Code>) — SSD local, fast restore, mahal. Untuk backup terbaru.</li>
          <li><strong>Warm</strong> (<Code>warmStorage</Code>) — PBS dedup, medium speed. Untuk backup 1-4 minggu.</li>
          <li><strong>Cold</strong> (<Code>coldStorage</Code>) — S3-compatible, cheap+slow. Untuk archive bulanan.</li>
        </ul>
        <p>
          Marketplace otomatis migrate backup hot → warm → cold sesuai <strong>BackupPolicy</strong> yang di-assign
          admin ke paket.
        </p>

        <h3 style={S.h3}>Konfigurasi di Marketplace</h3>
        <ol style={S.list}>
          <li>Edit node → isi storage IDs (sesuai PVE storage di node Anda):
            <ul style={S.list}>
              <li><strong>Backup Storage</strong>: <Code>local</Code> atau <Code>pbs-main</Code></li>
              <li><strong>Snapshot Storage</strong>: <Code>local-lvm</Code> (same as VM disk)</li>
              <li><strong>Warm Storage</strong>: <Code>pbs-warm</Code></li>
              <li><strong>Cold Storage</strong>: <Code>s3-archive</Code></li>
            </ul>
          </li>
          <li>Simpan. Sistem mulai backup ke hot tier, auto-migrate sesuai policy.</li>
        </ol>

        <Callout type="warning">
          Storage ID harus <strong>sudah ada di PVE</strong> (lihat <Code>cat /etc/pve/storage.cfg</Code>).
          Marketplace tidak auto-create storage.
        </Callout>
      </Section>

      {/* 6. OS Sync */}
      <Section id="os-sync" title="6. OS Catalog & Sync Script" emoji="💿">
        <p>
          Supaya buyer bisa reinstall OS self-service, node Anda harus punya <strong>standardized template</strong>
          dengan nama persis seperti di marketplace catalog.
        </p>

        <h3 style={S.h3}>Cara Termudah — Sync Script</h3>
        <p>SSH ke node PVE Anda, jalankan:</p>
        <pre style={S.pre}>
{`curl -fsSL https://nodekpt.com/api/public/seller-iso-sync.sh | bash`}
        </pre>
        <p>Script otomatis:</p>
        <ol style={S.list}>
          <li>Baca catalog dari <Code>/api/public/os-images.json</Code></li>
          <li>Cek template yang belum ada (<Code>qm list | grep</Code>)</li>
          <li>Download cloud image dari mirror official (Ubuntu, Debian, AlmaLinux, dll)</li>
          <li>Verify SHA256 checksum (kalau admin sudah set)</li>
          <li>Setup sebagai PVE cloud-init template dengan nama standar</li>
        </ol>

        <Callout type="info">
          Script <strong>idempotent</strong> — aman dijalankan berulang.
          Template yang sudah ada di-skip. Total download ~3-5 GB untuk semua Linux OS.
        </Callout>

        <h3 style={S.h3}>Manual Install (Per OS)</h3>
        <p>Misal mau install Ubuntu 22.04:</p>
        <pre style={S.pre}>
{`cd /var/lib/vz/template/iso
wget https://cloud-images.ubuntu.com/jammy/current/jammy-server-cloudimg-amd64.img

qm create 9000 --name nodekpt-ubuntu-2204-cloudinit \\
  --memory 512 --cores 1 --net0 virtio,bridge=vmbr0
qm importdisk 9000 jammy-server-cloudimg-amd64.img local-lvm
qm set 9000 --scsihw virtio-scsi-pci --scsi0 local-lvm:vm-9000-disk-0
qm set 9000 --ide2 local-lvm:cloudinit
qm set 9000 --boot c --bootdisk scsi0
qm set 9000 --serial0 socket --vga serial0
qm set 9000 --agent enabled=1
qm template 9000`}
        </pre>
        <p>Nama template <strong>HARUS PERSIS</strong> sesuai catalog (cek di <Code>/seller/nodes/[id]/os-images</Code>).</p>

        <h3 style={S.h3}>🪟 Windows Server 2022 (Eval 180 hari)</h3>
        <p>
          Windows tidak ada di sync script utama karena perlu installer khusus + lisensi. Marketplace
          sediakan script terpisah yang download Windows Server 2022 Evaluation ISO + auto-install via
          autounattend.xml. Output: template <Code>nodekpt-windows-2022</Code>.
        </p>
        <pre style={S.pre}>
{`curl -fsSL https://nodekpt.com/api/public/seller-windows-2022-setup.sh | bash`}
        </pre>
        <p>Total waktu: <strong>1-2 jam</strong> (5 GB download + 30 menit install + 10 menit sysprep).</p>
        <Callout type="warning">
          <strong>Eval License 180 Hari:</strong> Setelah expired, VPS buyer akan reboot tiap 1 jam.
          Rebuild template tiap 6 bulan (hapus + run script lagi) untuk reset eval period. Buyer VPS
          yang sudah running tetap pakai license dari saat di-clone.
        </Callout>
        <p>Atau pakai tombol <strong>🪟 Setup Auto</strong> di halaman OS Images untuk Windows row
          (modal langsung dengan command + instruksi monitoring).</p>

        <h3 style={S.h3}>Verifikasi</h3>
        <p>
          Buka <strong>Seller → Kelola Node → tombol 💿 OS</strong>. Klik <strong>Re-scan Node</strong>.
          Status berubah dari ❌ <em>Hilang</em> → ✅ <em>Tersedia</em> dengan VMID terdeteksi.
        </p>
      </Section>

      {/* 7. Paket */}
      <Section id="paket" title="7. Buat Paket VPS" emoji="📦">
        <ol style={S.list}>
          <li>Sidebar → <strong>Seller → Kelola Paket</strong> → <strong>+ Tambah Paket</strong>.</li>
          <li>Isi spesifikasi: vCPU, RAM (MB), Disk (GB), Bandwidth (GB), lokasi.</li>
          <li>Pricing:
            <ul style={S.list}>
              <li><strong>Monthly</strong>: harga per bulan</li>
              <li><strong>Quarterly</strong>: harga per 3 bulan (biasanya diskon)</li>
              <li><strong>Yearly</strong>: harga per tahun (diskon terbesar)</li>
            </ul>
          </li>
          <li>OS Templates: pilih OS yang tersedia di node Anda (dari catalog).</li>
          <li>Advanced:
            <ul style={S.list}>
              <li><strong>Max Snapshots</strong> (default 3) — quota snapshot per VPS</li>
              <li><strong>Backup Enabled</strong> — kalau ya, buyer bisa pakai backup feature</li>
              <li><strong>Backup Retain Days</strong> (default 7)</li>
              <li><strong>Bandwidth Overage</strong>: <em>suspend</em> (default) / throttle / bill</li>
              <li><strong>HA Enabled</strong> — kalau cluster mode aktif</li>
              <li><strong>Backup Policy</strong> — Basic / Pro / Enterprise (mandate min retention)</li>
            </ul>
          </li>
          <li>Klik <strong>Aktifkan</strong> + <strong>Featured</strong> (opsional, tampil di top marketplace).</li>
          <li>Set <strong>Stock</strong> sesuai kapasitas node (cth. 50 VPS).</li>
        </ol>

        <Callout type="tip">
          Buat 3-5 tier (Starter / Standard / Pro / Enterprise) untuk cover berbagai budget buyer.
        </Callout>
      </Section>

      {/* 8. Top-up override */}
      <Section id="topup" title="8. Top-up Bandwidth Override Pricing" emoji="⚡">
        <p>
          Platform punya 3 paket top-up default (100GB Rp 25rb, 500GB Rp 100rb, 1TB Rp 175rb).
          Kalau ingin pricing custom (cth. lokasi premium), override sendiri:
        </p>
        <ol style={S.list}>
          <li>Sidebar → <strong>Seller → Top-up Bandwidth</strong>.</li>
          <li>Klik <strong>+ Buat Override</strong>.</li>
          <li>Isi label, kuota (GB), harga (Rp), aktifkan.</li>
          <li>Simpan. Buyer Anda akan lihat pricing override (bukan platform default) untuk kuota yang sama.</li>
        </ol>

        <h3 style={S.h3}>Revenue Share</h3>
        <p>Setiap top-up sukses:</p>
        <ul style={S.list}>
          <li>Platform fee: 5% (default, admin bisa adjust)</li>
          <li>Sisa 95% otomatis credit ke balance Anda</li>
        </ul>
        <p>Stats revenue lifetime + 30 hari terakhir tampil di card top page.</p>
      </Section>

      {/* 9. Finance */}
      <Section id="finance" title="9. Finance & Payout" emoji="💰">
        <h3 style={S.h3}>Tracking Earnings</h3>
        <p>Sidebar → <strong>Seller → Keuangan</strong>:</p>
        <ul style={S.list}>
          <li><strong>Total Earnings</strong>: dari order VPS + top-up bandwidth (after platform fee)</li>
          <li><strong>Balance</strong>: dana yang bisa di-payout</li>
          <li><strong>Pending</strong>: order yang belum approved buyer (escrow)</li>
          <li><strong>History</strong>: semua transaksi historis</li>
        </ul>

        <h3 style={S.h3}>Request Payout</h3>
        <ol style={S.list}>
          <li>Pastikan profil <strong>Payout Method</strong> sudah diisi (bank account).</li>
          <li>Klik <strong>+ Request Payout</strong>.</li>
          <li>Masukkan amount (minimum Rp 50.000).</li>
          <li>Submit → menunggu approval admin (1-2 hari kerja).</li>
          <li>Setelah <strong>PAID</strong>, dana ditransfer ke rekening Anda.</li>
        </ol>

        <Callout type="info">
          Admin akan transfer manual ke bank account Anda. Bukti transfer dilampirkan di status.
        </Callout>
      </Section>

      {/* 10. Maintenance */}
      <Section id="maintenance" title="10. Maintenance Routine" emoji="🔧">
        <h3 style={S.h3}>Anti-Spoof Firewall</h3>
        <p>
          Marketplace otomatis pasang firewall + IP filter di tiap VM yang Anda host. <strong>JANGAN matikan</strong>:
        </p>
        <ul style={S.list}>
          <li>Worker <Code>nodekpt-antispoof</Code> audit tiap 30 menit</li>
          <li>Kalau drift terdeteksi (Anda atau buyer matikan firewall), VPS auto re-enforce + suspend</li>
          <li>Admin akan dapat email notification</li>
        </ul>

        <h3 style={S.h3}>Credential Rotation</h3>
        <p>Setiap 90 hari, rotate API token Proxmox untuk security:</p>
        <ol style={S.list}>
          <li>Di Proxmox: generate token baru dengan ID berbeda (cth. <Code>mkpl2</Code>).</li>
          <li>Di marketplace: edit node → expand <strong>Rotate API Token</strong> → paste UUID baru.</li>
          <li>Simpan. Sistem auto pre-flight test dengan token baru.</li>
          <li>Setelah confirmed working, revoke token lama di Proxmox.</li>
        </ol>

        <h3 style={S.h3}>OS Catalog Update</h3>
        <p>Tiap ada update OS (cth. Ubuntu 24.04.2 release), jalankan ulang sync script:</p>
        <pre style={S.pre}>
{`curl -fsSL https://nodekpt.com/api/public/seller-iso-sync.sh | bash`}
        </pre>
        <p>Atau gunakan UI: tombol <strong>🔄 Re-scan Node</strong> di halaman OS Images.</p>

        <h3 style={S.h3}>Storage Cleanup</h3>
        <p>Backup yang expired auto-pruned oleh worker. Tapi sesekali cek:</p>
        <pre style={S.pre}>
{`# Cek usage storage
pvesm status
df -h
# Lihat backup di storage tertentu
ls -la /var/lib/vz/dump/`}
        </pre>

        <Callout type="warning">
          Kalau storage hot tier {'>'}80% full, buyer baru tidak bisa di-provision di node ini. Set health-check alert.
        </Callout>

        <h3 style={S.h3}>Monitor Health Status</h3>
        <p>Cek harian:</p>
        <ul style={S.list}>
          <li>Node Health 🟢 — kalau merah, buka detail error</li>
          <li>OS Catalog — ada yang ❌ Hilang? Sync ulang</li>
          <li>IPAM — IP free quota masih cukup?</li>
          <li>Cluster members (kalau HA) — semua online?</li>
        </ul>
      </Section>

      <div style={{
        marginTop: 32, padding: 16, background: 'var(--tint-accent-bg)',
        border: '1px solid var(--tint-accent-line)', borderRadius: 10, textAlign: 'center', fontSize: 13,
      }}>
        Butuh bantuan teknis? <strong><a href="/buyer/support" style={S.link}>Open Support Ticket</a></strong>
      </div>
    </div>
  );
}

const S = {
  toc: { color: '#0d9488', textDecoration: 'none' },
  link: { color: '#0d9488', textDecoration: 'underline' },
  list: { marginBottom: 12 },
  h3: { fontSize: 16, marginTop: 16, color: 'var(--tw-slate-900)' },
  pre: {
    background: '#0f172a', color: '#e2e8f0',
    padding: 12, borderRadius: 8, fontSize: 12, overflowX: 'auto',
    fontFamily: 'var(--font-mono)',
  },
};

function Section({ id, title, emoji, children }) {
  return (
    <section id={id} style={{
      marginTop: 32, padding: 20, background: 'var(--bg-card)',
      borderRadius: 12, border: '1px solid var(--border-color)',
      scrollMarginTop: 80,
    }}>
      <h2 style={{ margin: '0 0 12px 0', fontSize: 20, color: 'var(--tw-slate-900)' }}>
        {emoji} {title}
      </h2>
      {children}
    </section>
  );
}

function Code({ children }) {
  return (
    <code style={{
      background: 'var(--tw-slate-100)', padding: '1px 6px', borderRadius: 4,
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
