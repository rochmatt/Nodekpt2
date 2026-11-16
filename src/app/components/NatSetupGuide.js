'use client';

/**
 * Inline NAT setup guide for the /seller/nat-routers page.
 *
 * Why inline (vs. a separate /docs page):
 *   Sellers reach the page with one goal — "I need to set this up". A
 *   collapsible guide right next to the form means they don't context-switch
 *   to docs and back. When they've already configured a router, the section
 *   collapses out of the way.
 *
 * Two backend tabs (Linux iptables / MikroTik CHR) so seller can compare
 * trade-offs visually + jump to the one they picked.
 */

import { useEffect, useState } from 'react';
import {
  Copy, Check, ChevronDown, ChevronUp, Terminal, Cpu, ExternalLink,
  Lightbulb, AlertTriangle, BookOpen, ServerCog, Wrench,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

function CopyBlock({ children, language = 'bash' }) {
  const tg = useTranslations('natGuide');
  const [copied, setCopied] = useState(false);
  const text = String(children).trim();
  function copy() {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }
  return (
    <div style={{ position: 'relative', marginTop: 8, marginBottom: 8 }}>
      <pre style={{
        background: '#0f172a', color: '#e2e8f0',
        padding: '12px 14px', borderRadius: 8,
        fontFamily: 'var(--font-mono)', fontSize: 12, lineHeight: 1.5,
        overflowX: 'auto', margin: 0,
      }}>
        <span style={{ color: '#64748b', fontSize: 10, display: 'block', marginBottom: 4 }}>
          {language}
        </span>
        <code>{text}</code>
      </pre>
      <button onClick={copy} title={tg('copy')}
        style={{
          position: 'absolute', top: 8, right: 8,
          background: '#334155', color: '#fff', border: 'none',
          borderRadius: 6, padding: '4px 8px', fontSize: 11,
          cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4,
        }}>
        {copied ? <><Check size={12} /> {tg('copied')}</> : <><Copy size={12} /> {tg('copy')}</>}
      </button>
    </div>
  );
}

function Step({ n, title, children }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <span style={{
          width: 24, height: 24, borderRadius: 12, background: '#3b82f6',
          color: '#fff', fontSize: 12, fontWeight: 700,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        }}>{n}</span>
        <strong style={{ fontSize: 14 }}>{title}</strong>
      </div>
      <div style={{ paddingLeft: 32, fontSize: 13, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
        {children}
      </div>
    </div>
  );
}

function Note({ kind = 'info', children }) {
  const styles = {
    info: { bg: '#eff6ff', border: '#bfdbfe', fg: '#1e40af', Icon: Lightbulb },
    warn: { bg: '#fef3c7', border: '#fde68a', fg: '#92400e', Icon: AlertTriangle },
    success: { bg: '#dcfce7', border: '#86efac', fg: '#166534', Icon: Check },
  }[kind];
  const Icon = styles.Icon;
  return (
    <div style={{
      background: styles.bg, border: `1px solid ${styles.border}`,
      borderRadius: 8, padding: '10px 12px', fontSize: 12, color: styles.fg,
      display: 'flex', gap: 8, alignItems: 'flex-start', margin: '10px 0',
    }}>
      <Icon size={14} style={{ marginTop: 2, flexShrink: 0 }} />
      {/* minWidth 0: a CopyBlock <pre> inside must scroll, not widen the note past the card. */}
      <div style={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}>{children}</div>
    </div>
  );
}

function FlowDiagram() {
  return (
    <div style={{
      background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: 8,
      padding: 14, marginBottom: 14, fontSize: 12, color: '#475569',
      fontFamily: 'var(--font-mono)', lineHeight: 1.7,
    }}>
      <div>[Buyer laptop]  ──ssh root@103.x.x.x -p 30001──▶  [NAT box public IP]</div>
      <div style={{ paddingLeft: '11ch' }}>│ dst-NAT: 30001 → 10.0.0.5:22</div>
      <div style={{ paddingLeft: '11ch' }}>▼</div>
      <div>[VPS private 10.0.0.5]  ◀──  bridge 10.0.0.0/24</div>
    </div>
  );
}

// ============================================================================
// Proxmox hypervisor setup guide — PREREQUISITE for both NAT backends
// ============================================================================
function ProxmoxGuide() {
  return (
    <div>
      <Note kind="warn">
        <strong>Wajib di-setup sebelum tambah NAT Router atau provision VPS.</strong> Beberapa step ini hanya dilakukan
        sekali per Proxmox node. Skip salah satu = provisioning VPS gagal di tengah jalan dengan error yang sulit di-debug.
      </Note>

      <Step n={1} title="Bikin Linux bridge baru untuk NAT subnet (di Proxmox host)">
        <p>Bridge default <code>vmbr0</code> dipakai untuk public IP langsung. Buat bridge terpisah (mis. <code>vmbr2</code>) khusus untuk
          VPS yang di-NAT — supaya traffic terisolasi dari WAN dan dari user existing.</p>
        <p>Via web UI Proxmox: <strong>Datacenter → &lt;node&gt; → System → Network → Create → Linux Bridge</strong></p>
        <ul style={{ paddingLeft: 18, marginTop: 4 }}>
          <li><strong>Name</strong>: <code>vmbr2</code></li>
          <li><strong>IPv4/CIDR</strong>: <code>10.10.0.1/24</code> (host = gateway untuk VPS-VPS yang nyantol)</li>
          <li><strong>Bridge ports</strong>: kosong (internal-only, tidak bridge ke NIC fisik)</li>
          <li><strong>Autostart</strong>: ✓</li>
        </ul>
        <p>Klik <strong>Apply Configuration</strong> di header — wajib, kalau enggak bridge belum aktif.</p>
        <p>Verify lewat SSH ke Proxmox host:</p>
        <CopyBlock>{`ip addr show vmbr2
# Harus muncul: inet 10.10.0.1/24 ... vmbr2`}</CopyBlock>
        <Note kind="info">
          Subnet bebas, asal tidak nabrak subnet lain di hypervisor. Pakai <code>10.10.0.0/24</code> sebagai default karena
          gampang di-ingat. Jangan pakai <code>192.168.0.0/24</code> kalau itu sudah dipakai LAN existing.
        </Note>
      </Step>

      <Step n={2} title="Tambah IpBlock di NodeKPT dengan bridge yang sesuai">
        <p>Setiap node Proxmox di NodeKPT punya IpBlock — kumpulan IP yang dialokasikan ke VPS. Untuk subnet NAT yang baru,
          buat IpBlock dengan bridge <code>vmbr2</code>.</p>
        <p>Halaman <strong>Kelola Node → &lt;node&gt; → IPAM → + Tambah IpBlock</strong>:</p>
        <ul style={{ paddingLeft: 18, marginTop: 4 }}>
          <li><strong>CIDR</strong>: <code>10.10.0.0/24</code> (sama dengan subnet bridge)</li>
          <li><strong>Gateway</strong>: <code>10.10.0.1</code> (= IP host di bridge)</li>
          <li><strong>DNS</strong>: <code>8.8.8.8,1.1.1.1</code></li>
          <li><strong>Bridge</strong>: <code>vmbr2</code> ⚠ <em>kalau form tidak punya field bridge, set via DB sekali</em></li>
        </ul>
        <Note kind="warn">
          <strong>Bug umum:</strong> IpBlock bikin default bridge <code>vmbr0</code>. Kalau lupa update ke <code>vmbr2</code>, VM
          dibikin di bridge yang salah dan tidak reachable di subnet privatnya. Saat ini patch via SQL:
          <CopyBlock>{`UPDATE ip_blocks SET bridge = 'vmbr2' WHERE cidr = '10.10.0.0/24';`}</CopyBlock>
        </Note>
      </Step>

      <Step n={3} title="Setup Proxmox API user + Token dengan permission lengkap">
        <p>NodeKPT pakai token API Proxmox untuk clone VM, configure cloud-init, dst. Token butuh role custom + akses ke SDN.</p>
        <p>Login ke Proxmox host via SSH, lalu:</p>
        {/* SDN.Use now lives INSIDE the role, matching services/installer/proxmoxAutoSetup.js
            ROLE_PRIVILEGES. It used to be granted only via a separate /sdn ACL, which works but is
            fragile: delete that one ACL and every clone 403s again. Keep this list identical to
            ROLE_PRIVILEGES — a node built from this guide must behave like one built by Auto-Setup. */}
        <CopyBlock>{`# Bikin role custom dengan VM operations + SDN
pveum role add NodeKPTMarketplace -privs \\
  "Datastore.Allocate,Datastore.AllocateSpace,Datastore.Audit,Pool.Allocate,SDN.Use,Sys.Audit,Sys.Modify,VM.Allocate,VM.Audit,VM.Backup,VM.Clone,VM.Config.CDROM,VM.Config.CPU,VM.Config.Cloudinit,VM.Config.Disk,VM.Config.HWType,VM.Config.Memory,VM.Config.Network,VM.Config.Options,VM.Console,VM.Migrate,VM.PowerMgmt,VM.Snapshot"

# Bikin user PAM
useradd -r nodekpt
pveum user add nodekpt@pam

# Assign role di path "/" — propagate supaya ikut turun ke /sdn/zones/...
pveum acl modify / -user nodekpt@pam -role NodeKPTMarketplace -propagate 1

# Bikin API token dengan privsep DISABLED (token inherit user perms)
pveum user token add nodekpt@pam mkpl --privsep 0`}</CopyBlock>
        <Note kind="warn">
          <strong>Sudah pernah setup sebelum ini?</strong> Role lama kemungkinan besar belum punya
          <code>SDN.Use</code> (dulu di-grant lewat ACL <code>/sdn</code> terpisah). Tambahkan sekarang, sekali jalan:
          <CopyBlock>{`# --append 1 = tambah, bukan ganti. Privilege lain di role kamu tetap utuh.
pveum role modify NodeKPTMarketplace -privs SDN.Use --append 1

# Cek hasilnya — harus balik {"SDN.Use":1}
pvesh get /access/permissions --path /sdn/zones/localnetwork/vmbr0 --userid nodekpt@pam`}</CopyBlock>
          <strong>Jangan hilangkan <code>--append 1</code>.</strong> Tanpa flag itu, <code>pveum role modify</code>{' '}
          <em>menghapus seluruh isi role</em> lalu membangunnya ulang dari daftar yang kamu ketik — dan role inilah
          satu-satunya sumber izin token NodeKPT. Salah satu karakter saja, semua operasi VM di node kamu berhenti.
        </Note>
        <p>Simpan output token (UUID) — paste ke konfigurasi node NodeKPT.</p>
        <Note kind="warn">
          <strong>Wajib pakai <code>--privsep 0</code></strong>: kalau privsep=1 (default), token cuma dapat permissions yang
          di-grant ke TOKEN-nya sendiri, bukan dari user. Akibatnya VM.Clone+SDN.Use yang di-grant ke user nodekpt@pam tidak
          terpakai → clone gagal. Test cepat: <code>pveum user token list nodekpt@pam</code> → kolom <code>privsep</code> harus <code>0</code>.
        </Note>
        <Note kind="info">
          <strong>Kenapa SDN.Use wajib padahal kamu tidak pakai SDN?</strong> Proxmox 8 ke atas menaruh bridge
          biasa (<code>vmbr0</code>, <code>vmbr1</code>, …) di bawah zona SDN <code>localnetwork</code> yang dibuat
          otomatis. Saat clone, Proxmox memeriksa bridge milik <em>template sumber</em> — itu sebabnya errornya
          menyebut <code>vmbr0</code> walaupun target kamu <code>vmbr2</code>:{' '}
          <code>Permission check failed (/sdn/zones/localnetwork/vmbr0, SDN.Use)</code>.
          <br /><br />
          Alternatif lama <code>pveum acl modify /sdn -user nodekpt@pam -role PVESDNUser -propagate 1</code> juga
          jalan dan tidak perlu dihapus kalau sudah terpasang — tapi jangan mengandalkannya sendirian: ACL yang
          lebih spesifik menggantikan yang diwarisi, jadi begitu ACL <code>/sdn</code> itu terhapus, semua clone
          gagal lagi. Menaruh SDN.Use di dalam role jauh lebih tahan banting.
        </Note>
      </Step>

      <Step n={4} title="Setup cloud-init snippet untuk password auth (template fix)">
        <p>Cloud-init Debian/Ubuntu default <strong>disable password SSH</strong> walaupun cipassword di-set. Plus root login di-disable.
          Buyer tidak bisa SSH masuk. Fix lewat custom vendor-data snippet.</p>
        <p>Di Proxmox host:</p>
        <CopyBlock>{`# 1. Pastikan storage 'local' allow content type 'snippets'
pvesm set local --content vztmpl,iso,backup,snippets,rootdir,images

# 2. Bikin snippet vendor-data
mkdir -p /var/lib/vz/snippets
cat > /var/lib/vz/snippets/nodekpt-pwauth.yml <<'EOF'
#cloud-config
ssh_pwauth: True
disable_root: False
chpasswd:
  expire: False
runcmd:
  - [ sh, -c, "rm -f /etc/ssh/sshd_config.d/50-cloud-init.conf; { echo PasswordAuthentication yes; echo PermitRootLogin yes; } > /etc/ssh/sshd_config.d/99-nodekpt.conf && (systemctl restart ssh 2>/dev/null || systemctl restart sshd 2>/dev/null)" ]
EOF

# 3. Apply ke SEMUA template VM (yang dipakai sebagai source clone)
# Ganti VMID sesuai template kamu — biasanya 9000-9005 untuk Linux flavors
for vmid in 9000 9001 9002 9003 9004 9005; do
  qm set "$vmid" --cicustom "vendor=local:snippets/nodekpt-pwauth.yml"
done`}</CopyBlock>
        <Note kind="warn">
          <strong>WAJIB <code>vendor=</code> bukan <code>user=</code></strong>: kalau <code>cicustom: user=...</code>, snippet
          MENGGANTI user-data Proxmox (yang berisi cipassword) → password tidak pernah di-apply. Pakai
          <code>cicustom: vendor=...</code> supaya snippet di-MERGE dengan user-data, bukan replace.
        </Note>
        <Note kind="info">
          Snippet ini bikin VM clone hasil cloud-init: password auth aktif, root login allowed, password tidak expire.
          Buyer langsung bisa SSH pakai password yang di-tampilkan di dashboard NodeKPT.
        </Note>
      </Step>

      <Step n={5} title="Map template VMID ke OS image di NodeKPT">
        <p>NodeKPT punya tabel <code>NodeOsImage</code> yang map OS slug (mis. <code>debian-12</code>) ke template VMID di Proxmox.
          Tanpa mapping ini, provisioner tidak tahu template mana yang harus di-clone.</p>
        <p>Saat ini belum ada UI "Sync Templates" — set via SQL:</p>
        <CopyBlock>{`# Cek dulu mapping yang ada
SELECT n.name, oi.slug, noi."detectedAs", noi.detected
FROM node_os_images noi
JOIN nodes n ON n.id = noi.node_id
JOIN os_images oi ON oi.id = noi.os_image_id
WHERE n.name = 'Proxmox-VE';

# Update untuk tiap OS yang ada template-nya
# debian-12 → VMID 9002 (sesuaikan dengan template kamu)
UPDATE node_os_images
SET "detectedAs" = '9002', detected = true
WHERE node_id = (SELECT id FROM nodes WHERE name = 'Proxmox-VE')
  AND os_image_id = (SELECT id FROM os_images WHERE slug = 'debian-12');`}</CopyBlock>
        <Note kind="warn">
          Field yang dipakai = <code>detectedAs</code> (string VMID), <strong>bukan</strong> <code>templateVmid</code>.
          <code>templateVmid</code> dipakai oleh fitur "build template via installer" yang berbeda.
        </Note>
      </Step>

      <Step n={6} title="Enable + persist IP forwarding di Proxmox host">
        <p>NAT cuma kerja kalau kernel forwarding aktif. Persist supaya survives reboot:</p>
        <CopyBlock>{`echo 'net.ipv4.ip_forward = 1' > /etc/sysctl.d/99-nodekpt-forward.conf
sysctl -w net.ipv4.ip_forward=1`}</CopyBlock>
        <Note kind="info">
          Linux iptables backend NodeKPT auto-enable IP forwarding saat klik "Test Connection". Tapi setting via
          <code>/etc/sysctl.d/</code> lebih aman — survives kalau backend belum di-test atau lupa.
        </Note>
      </Step>

      <Step n={7} title="Verify checklist sebelum lanjut ke NAT backend">
        <p>Pastikan semua ini OK sebelum bikin NAT router:</p>
        <ul style={{ paddingLeft: 18, marginTop: 4 }}>
          <li>☐ Bridge <code>vmbr2</code> active dengan IP <code>10.10.0.1/24</code></li>
          <li>☐ IpBlock <code>10.10.0.0/24</code> ada di NodeKPT dengan <code>bridge = vmbr2</code></li>
          <li>☐ User <code>nodekpt@pam</code> ada dengan role <code>NodeKPTMarketplace</code> + <code>PVESDNUser</code></li>
          <li>☐ Token <code>nodekpt@pam!mkpl</code> dengan <code>privsep=0</code></li>
          <li>☐ Snippet <code>/var/lib/vz/snippets/nodekpt-pwauth.yml</code> ada</li>
          <li>☐ Template VM (9000-9005) sudah punya <code>cicustom: vendor=...</code></li>
          <li>☐ Mapping <code>NodeOsImage.detectedAs</code> sudah di-set untuk OS yang mau dijual</li>
          <li>☐ <code>sysctl net.ipv4.ip_forward</code> = 1</li>
        </ul>
        <p>Setelah semua ✓, lanjut ke tab <strong>Linux iptables</strong> atau <strong>MikroTik CHR</strong> untuk bikin NAT box.</p>
      </Step>
    </div>
  );
}

// ============================================================================
// Linux iptables guide
// ============================================================================
function LinuxGuide() {
  return (
    <div>
      <FlowDiagram />

      <Note kind="info">
        <strong>Kapan pilih Linux iptables?</strong> Tidak mau keluar uang lisensi. Mau throughput sesuai
        hardware NIC (no artificial cap). Sudah familiar dengan Linux + SSH. NAT box bisa pakai
        Ubuntu/Debian VM, dedicated server kecil, atau <strong>pakai Proxmox host langsung</strong> (paling
        hemat — tidak perlu deploy server tambahan).
      </Note>

      <Note kind="warn">
        Sebelum lanjut, pastikan tab <strong>🖥 Setup Proxmox</strong> sudah selesai semua. Khususnya bridge,
        IpBlock dengan field bridge, dan API permission. Tanpa itu, NAT box bisa konek tapi VPS yang
        di-provision tidak reachable.
      </Note>

      <Note kind="info">
        <strong>2 cara deploy NAT box:</strong>
        <ul style={{ paddingLeft: 18, marginTop: 4 }}>
          <li><strong>Option A (paling hemat):</strong> pakai <strong>Proxmox host langsung</strong> sebagai NAT box.
            Cocok kalau Proxmox punya public IP sendiri (mis. <code>188.40.63.42</code>). Tidak perlu deploy server tambahan,
            semua Linux/iptables setup di bawah dilakukan di Proxmox host. NodeKPT konek via SSH ke port 22 Proxmox.</li>
          <li><strong>Option B:</strong> deploy <strong>Linux box terpisah</strong> (VM/dedicated server/VPS provider lain).
            Butuh public IP statis terpisah, dan harus terhubung ke bridge yang sama dengan VPS (<code>vmbr2</code>).</li>
        </ul>
        Step di bawah ini berlaku untuk keduanya — beda cuma di MANA kamu jalankan command-nya (Proxmox host atau Linux box terpisah).
      </Note>

      <Step n={1} title="Siapkan akses SSH ke NAT box">
        <p><strong>Untuk Option A:</strong> SSH ke Proxmox host sudah ada (root@&lt;proxmox-ip&gt;). Tidak ada setup baru.</p>
        <p><strong>Untuk Option B:</strong> install Ubuntu 22.04 LTS atau Debian 12 di server NAT-nya. Aktifkan SSH server,
          pastikan punya public IP statis, dan koneksikan ke bridge yang sama dengan VPS (<code>vmbr2</code>).</p>
      </Step>

      <Step n={2} title="Install iptables-persistent">
        <p>Login ke box sebagai root (atau user dengan sudo), lalu:</p>
        <CopyBlock>{`sudo apt update
sudo apt install -y iptables iptables-persistent`}</CopyBlock>
        <p>Pas instalasi prompt "Save current rules?" — pilih <strong>Yes</strong>.</p>
      </Step>

      <Step n={3} title="Enable IP forwarding (permanent)">
        <p>NAT cuma kerja kalau kernel forwarding aktif. Pasang ini sekali, survives reboot:</p>
        <CopyBlock>{`echo 'net.ipv4.ip_forward=1' | sudo tee /etc/sysctl.d/99-nodekpt-nat.conf
sudo sysctl -p /etc/sysctl.d/99-nodekpt-nat.conf`}</CopyBlock>
        <Note kind="success">
          NodeKPT juga otomatis enable forwarding pas klik "Test Connection", jadi step ini sebenarnya optional. Tapi aman dilakukan duluan.
        </Note>
      </Step>

      <Step n={4} title="Bikin user khusus untuk NodeKPT (root juga boleh, tapi kurang aman)">
        <p>Best practice: bikin user terbatas untuk hindari blast radius kalau credential bocor.</p>
        <CopyBlock>{`sudo useradd -m -s /bin/bash nodekpt-nat
sudo passwd nodekpt-nat   # set password kuat`}</CopyBlock>
        <p>Beri sudo NOPASSWD <strong>hanya untuk perintah yang dibutuhkan</strong>:</p>
        <CopyBlock>{`sudo tee /etc/sudoers.d/nodekpt-nat <<'EOF'
nodekpt-nat ALL=(ALL) NOPASSWD: /usr/sbin/iptables, /usr/sbin/ip6tables, /usr/sbin/iptables-save, /usr/sbin/ip6tables-save, /usr/sbin/sysctl, /usr/sbin/netfilter-persistent, /bin/cat, /usr/bin/tee, /bin/mkdir
EOF
sudo chmod 440 /etc/sudoers.d/nodekpt-nat`}</CopyBlock>
        <Note kind="warn">
          Kalau pakai root untuk SSH (lebih simple), skip step ini. Tapi pertimbangkan: root SSH credential lebih berisiko. Untuk produksi pakai user terbatas.
        </Note>
      </Step>

      <Step n={5} title="Setup SSH key auth (opsional, jauh lebih aman dari password)">
        <p>Generate key pair khusus untuk koneksi NodeKPT ↔ NAT box:</p>
        <CopyBlock>{`sudo -u nodekpt-nat ssh-keygen -t ed25519 \\
  -f /home/nodekpt-nat/.ssh/id_ed25519 -N ''

# Auth public key sendiri di authorized_keys
sudo -u nodekpt-nat sh -c 'cat ~/.ssh/id_ed25519.pub >> ~/.ssh/authorized_keys'
sudo -u nodekpt-nat chmod 600 /home/nodekpt-nat/.ssh/authorized_keys`}</CopyBlock>
        <p>Lalu tampilkan PRIVATE KEY (ini yang di-paste ke form NodeKPT):</p>
        <CopyBlock>{`sudo cat /home/nodekpt-nat/.ssh/id_ed25519`}</CopyBlock>
        <p>Copy <strong>seluruh isinya</strong> (termasuk <code>-----BEGIN...</code> dan <code>-----END...</code>) ke field "SSH Private Key" di form NAT Router.</p>
      </Step>

      <Step n={6} title="Tambahkan router di panel NodeKPT">
        <p>Setelah Linux box siap:</p>
        <ol style={{ paddingLeft: 18, marginTop: 4 }}>
          <li>Buka halaman ini → klik <strong>+ Tambah Router</strong></li>
          <li>Backend: <strong>🐧 Linux iptables</strong></li>
          <li>Isi: SSH Host (IP server), Username (nodekpt-nat atau root), Password atau SSH Private Key</li>
          <li>Public IP: IP publik yang dipakai untuk NAT (mis. <code>103.x.x.x</code>)</li>
          <li>Private subnet: CIDR private network VPS-mu (mis. <code>10.0.0.0/24</code>)</li>
          <li>Klik <strong>Simpan</strong>, lalu klik <strong>Test</strong> — sistem otomatis pasang MASQUERADE + FORWARD ACCEPT + persist rules</li>
        </ol>
      </Step>

      <Step n={7} title="Bind node Proxmox ke router ini">
        <p>Di halaman <strong>Kelola Node</strong>, kartu node akan menampilkan picker "Bind ke NAT router". Pilih router yang baru dibuat.</p>
        <p>Setelah bound, semua VPS baru yang di-provision di node ini otomatis dapet 3 default port mapping (SSH/HTTP/HTTPS untuk Linux, atau RDP/HTTP/HTTPS untuk Windows).</p>
      </Step>

      <Note kind="info">
        <strong>Throughput?</strong> Linux kernel NAT (netfilter) sangat efisien — praktis bisa hit 9-10 Gbps di server modern dengan 4+ vCPU dan 10 Gbps NIC. Tidak ada cap software seperti CHR.
      </Note>
    </div>
  );
}

// ============================================================================
// MikroTik troubleshooting — the problems sellers hit AFTER setup (login
// rejected, VPS stuck on its private IP / Pending ports, active port that still
// doesn't connect). Text is i18n (natGuide.ts*); RouterOS commands stay literal.
// ============================================================================
function MikrotikTroubleshooting() {
  const tg = useTranslations('natGuide');
  const rich = { b: (c) => <strong>{c}</strong>, c: (c) => <code>{c}</code> };
  return (
    <div style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <Wrench size={16} color="#3b82f6" />
        <strong style={{ fontSize: 15 }}>{tg('tsTitle')}</strong>
      </div>

      <Step n="1" title={tg('tsAuthTitle')}>
        <p>{tg.rich('tsAuthBody', rich)}</p>
        <CopyBlock language="routeros">{`# User exists, is enabled, in the right group, allowed from NodeKPT's IP?
/user print detail where name=nodekpt-api

# Group has the read, write, api, rest-api policies?
/user group print detail where name=nodekpt-api

# Set a new password (then save the same one in NodeKPT -> Edit)
/user set nodekpt-api password=YOUR_STRONG_PASSWORD`}</CopyBlock>
        <p>{tg.rich('tsAuthFix', rich)}</p>
      </Step>

      <Step n="2" title={tg('tsPendingTitle')}>
        <p>{tg('tsPendingBody')}</p>
        <p>{tg.rich('tsPendingFix', rich)}</p>
      </Step>

      <Step n="3" title={tg('tsActiveTitle')}>
        <p>{tg('tsActiveBody')}</p>
        <CopyBlock language="routeros">{`# Rules NodeKPT installed (comment nodekpt:pm:...)
/ip firewall nat print where comment~"nodekpt"

# Hit counters — should grow while the customer tries to connect
/ip firewall nat print stats where comment~"nodekpt"`}</CopyBlock>
      </Step>

      <Note kind="info">{tg.rich('tsKeepBody', rich)}</Note>
    </div>
  );
}

// ============================================================================
// MikroTik CHR guide
// ============================================================================
function MikrotikGuide() {
  return (
    <div>
      <FlowDiagram />

      <Note kind="warn">
        <strong>⚠️ WAJIB RouterOS 7.1 atau lebih baru.</strong> REST API yang dipakai NodeKPT baru ditambahkan di RouterOS 7.1
        (2022). RouterOS 6.x (LTS) <strong>TIDAK punya REST API</strong> — request <code>/rest/</code> akan return HTML 404 dari
        WebFig. Cek versi via terminal CHR:
        <CopyBlock language="routeros">{`/system resource print
# Cari baris "version: 7.x.x" — harus ≥ 7.1
# Kalau 6.x: /system package update check-for-updates lalu install`}</CopyBlock>
        Kalau CHR existing pakai RouterOS 6 (banyak deployment lama), pilihan:
        <ul style={{ paddingLeft: 18, marginTop: 4 }}>
          <li>Upgrade RouterOS 6 → 7 (lisensi CHR transferable, tapi config syntax beberapa berubah)</li>
          <li>Pakai 2nd CHR khusus untuk NodeKPT (existing CHR tetap untuk user lama)</li>
          <li>Switch ke tab <strong>🐧 Linux iptables</strong> (gratis, tidak butuh upgrade Mikrotik)</li>
        </ul>
      </Note>

      <Note kind="info">
        <strong>Kapan pilih MikroTik CHR?</strong> Sudah familiar dengan RouterOS dan WinBox. Mau GUI debug.
        Butuh fitur advanced (BGP, OSPF, MPLS, queues granular). Siap bayar lisensi.
      </Note>

      <Note kind="warn">
        <strong>Lisensi CHR penting:</strong>
        <ul style={{ paddingLeft: 18, marginTop: 4 }}>
          <li><strong>Free</strong> — cap 1 Mbps per interface ⚠️ <em>tidak layak production</em></li>
          <li><strong>P1</strong> $45 → 1 Gbps (minimum praktis)</li>
          <li><strong>P10</strong> $95 → 10 Gbps</li>
          <li><strong>P-Unlimited</strong> $250 → unlimited</li>
        </ul>
        Beli di <a href="https://www.mikrotik.com/buy" target="_blank" rel="noreferrer" style={{ color: '#0d9488', textDecoration: 'underline' }}>mikrotik.com/buy <ExternalLink size={11} style={{ verticalAlign: 'middle' }} /></a> — lisensi tied ke 1 unique System ID per CHR instance.
      </Note>

      <Step n={1} title="Deploy CHR (Cloud Hosted Router) sebagai VM">
        <p>Download image CHR sesuai hypervisor:</p>
        <ul style={{ paddingLeft: 18, marginTop: 4 }}>
          <li>Proxmox/QEMU: <code>.img.zip</code> dari <a href="https://mikrotik.com/download" target="_blank" rel="noreferrer" style={{ color: '#0d9488' }}>mikrotik.com/download <ExternalLink size={11} style={{ verticalAlign: 'middle' }} /></a></li>
          <li>VMware: <code>.ova</code></li>
          <li>Hyper-V: <code>.vhdx</code></li>
        </ul>
        <p style={{ marginTop: 6 }}>Spesifikasi VM minimum: 1 vCPU, 256 MB RAM, 128 MB disk. Tambah vCPU + RAM sesuai throughput target.</p>
        <p>Jaringan VM: 2 NIC — satu ke public bridge (WAN), satu ke private bridge VPS (LAN).</p>
      </Step>

      <Step n={2} title="Boot + login pertama kali">
        <p>Default credentials: username <code>admin</code>, password kosong. Login via console hypervisor lalu set IP:</p>
        <CopyBlock language="routeros">{`/ip address add address=YOUR_PUBLIC_IP/24 interface=ether1
/ip address add address=10.0.0.1/24 interface=ether2
/ip route add gateway=YOUR_PUBLIC_GATEWAY`}</CopyBlock>
        <p>Ganti password admin segera:</p>
        <CopyBlock language="routeros">{`/user set admin password=YOUR_STRONG_PASSWORD`}</CopyBlock>
      </Step>

      <Step n={3} title="Enable REST API + API — sertifikat SSL dipasang OTOMATIS">
        <p>Aktifkan dua service: <strong>www-ssl</strong> (REST API yang dipakai NodeKPT) dan <strong>api</strong> (port 8728 — channel yang dipakai NodeKPT untuk memasang cert SSL otomatis):</p>
        <CopyBlock language="routeros">{`# REST API (HTTPS 443) — cert-nya dipasang otomatis oleh NodeKPT
/ip service set www-ssl disabled=no

# API binary (8728) — WAJIB: ini channel bootstrap auto-SSL
/ip service set api disabled=no

# Disable HTTP biasa (kurang aman)
/ip service set www disabled=yes`}</CopyBlock>
        <Note kind="success">
          <strong>Tidak perlu bikin sertifikat manual.</strong> Saat kamu klik <strong>Test Connection</strong> di NodeKPT, kalau REST API belum punya SSL, sistem otomatis konek via port <code>8728</code>, lalu membuat + memasang cert self-signed <code>nodekpt-api</code> ke www-ssl, dan verify. Syaratnya service <code>api</code> (8728) enable + bisa dijangkau dari IP NodeKPT.
        </Note>
      </Step>

      <Step n={4} title="Bikin user khusus untuk NodeKPT (jangan pakai admin)">
        <CopyBlock language="routeros">{`# Group dengan policy minimal yang cukup
/user group add name=nodekpt-api \\
  policy=read,write,api,rest-api,test

# User dengan group itu
/user add name=nodekpt-api \\
  group=nodekpt-api \\
  password=YOUR_STRONG_PASSWORD`}</CopyBlock>
        <p>Disarankan: batasi kedua service (REST <strong>www-ssl</strong> + <strong>api</strong> 8728) hanya dari IP backend NodeKPT — <strong>194.233.73.198</strong>:</p>
        <CopyBlock language="routeros">{`/ip service set www-ssl address=194.233.73.198/32
/ip service set api     address=194.233.73.198/32`}</CopyBlock>
        <p style={{ marginTop: 8 }}>Kalau CHR punya firewall input yang drop by-default, izinkan juga IP kita:</p>
        <CopyBlock language="routeros">{`/ip firewall filter add chain=input action=accept \\
  protocol=tcp dst-port=8728,443 src-address=194.233.73.198 \\
  place-before=0 comment="NodeKPT"`}</CopyBlock>
      </Step>

      <Step n={5} title="Apply lisensi (kalau sudah beli)">
        <p>Login ke <a href="https://account.mikrotik.com" target="_blank" rel="noreferrer" style={{ color: '#0d9488' }}>account.mikrotik.com <ExternalLink size={11} style={{ verticalAlign: 'middle' }} /></a> → System → Make Key → masukkan System ID CHR-mu (lihat di <code>/system license print</code>).</p>
        <p>Apply lisensi lewat WinBox: <strong>System → License → Import Key</strong>, atau via terminal:</p>
        <CopyBlock language="routeros">{`/system license set key="PASTE-LICENSE-KEY-DI-SINI"
/system reboot`}</CopyBlock>
      </Step>

      <Step n={6} title="Tambahkan router di panel NodeKPT">
        <ol style={{ paddingLeft: 18, marginTop: 4 }}>
          <li>Klik <strong>+ Tambah Router</strong></li>
          <li>Backend: <strong>🔧 MikroTik CHR</strong></li>
          <li>Host: IP mgmt CHR, Port: 443, HTTPS: ✓</li>
          <li>Username: <code>nodekpt-api</code>, Password: yang tadi di-set</li>
          <li>Public IP: IP publik di interface WAN CHR (yang akan jadi tujuan dial buyer)</li>
          <li>Klik <strong>Simpan</strong> lalu <strong>Test</strong> — kalau REST API belum punya SSL, sistem <strong>otomatis memasang cert</strong> (via port 8728) dulu, lalu ping <code>/system/resource</code> dan tampilkan board name + version → router <strong>ACTIVE</strong></li>
        </ol>
      </Step>

      <Note kind="warn">
        Setelah test sukses, pastikan FIREWALL CHR tidak block forward traffic dari WAN ke LAN. Default RouterOS punya firewall rules — review di <code>/ip firewall filter print</code> dan adjust kalau perlu (biasanya tambah ACCEPT untuk forward ke private subnet).
      </Note>

      <MikrotikTroubleshooting />
    </div>
  );
}

// ============================================================================
// Main component
// ============================================================================
export default function NatSetupGuide({ defaultOpen = false, defaultTab = 'proxmox', onTabChange }) {
  const tg = useTranslations('natGuide');
  const [open, setOpen] = useState(defaultOpen);
  const [tab, setTab] = useState(defaultTab);

  // Allow parent to push us to a specific tab (e.g. user picked MikroTik in modal)
  useEffect(() => { setTab(defaultTab); }, [defaultTab]);

  return (
    <div style={{
      background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12,
      marginBottom: 20, overflow: 'hidden',
    }} id="nat-setup-guide">
      <button onClick={() => setOpen((v) => !v)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 18px', background: open ? '#f8fafc' : '#fff', border: 'none',
          cursor: 'pointer', textAlign: 'left',
        }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', minWidth: 0 }}>
          <BookOpen size={18} color="#3b82f6" style={{ flexShrink: 0 }} />
          <strong style={{ fontSize: 15 }}>{tg('title')}</strong>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 400 }}>
            {tg('subtitle')}
          </span>
        </span>
        {open ? <ChevronUp size={18} style={{ flexShrink: 0 }} /> : <ChevronDown size={18} style={{ flexShrink: 0 }} />}
      </button>

      {open && (
        <div style={{ padding: '0 18px 18px', borderTop: '1px solid #e2e8f0' }}>
          {/* Tab switcher */}
          <div className="tab-strip" style={{ display: 'flex', gap: 0, borderBottom: '1px solid #e2e8f0', margin: '0 -18px 16px' }}>
            {[
              { id: 'proxmox',  Icon: ServerCog, label: tg('tabProxmox'), badge: 'required' },
              { id: 'linux',    Icon: Terminal,  label: 'Linux iptables', badge: 'cheap' },
              { id: 'mikrotik', Icon: Cpu,       label: 'MikroTik CHR' },
            ].map((tb) => {
              const Icon = tb.Icon;
              const active = tab === tb.id;
              const badgeColor = tb.badge === 'required'
                ? { bg: '#fee2e2', fg: '#991b1b' }
                : { bg: '#dcfce7', fg: '#166534' };
              return (
                <button key={tb.id}
                  onClick={() => { setTab(tb.id); onTabChange?.(tb.id); }}
                  style={{
                    padding: '10px 18px', background: active ? '#fff' : 'transparent',
                    border: 'none', borderBottom: `3px solid ${active ? '#3b82f6' : 'transparent'}`,
                    cursor: 'pointer', fontSize: 13, fontWeight: active ? 700 : 500,
                    color: active ? '#1e40af' : 'var(--text-secondary)',
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                  }}>
                  <Icon size={14} /> {tb.label}
                  {tb.badge && (
                    <span style={{ marginLeft: 4, fontSize: 9, padding: '1px 5px', background: badgeColor.bg, color: badgeColor.fg, borderRadius: 3 }}>
                      {tb.badge === 'required' ? tg('badgeRequired') : tg('badgeCheap')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {tg('contentLangNote') && (
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '0 0 12px' }}>{tg('contentLangNote')}</p>
          )}
          {tab === 'proxmox' ? <ProxmoxGuide /> :
           tab === 'linux' ? <LinuxGuide /> :
           <MikrotikGuide />}
        </div>
      )}
    </div>
  );
}
