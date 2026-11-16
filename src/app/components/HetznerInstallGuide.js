'use client';

/**
 * Guided Hetzner installimage config generator.
 *
 * A pre-step for operators whose dedicated server is still in the Hetzner
 * Rescue System (no Debian yet). It deterministically generates:
 *   1. an installimage autosetup config tuned for the chosen layout, and
 *   2. the rescue command sequence to run it,
 * so that after reboot the normal Proxmox installer below finds the ideal disk
 * layout (single empty disk, or a VG spanning both disks for Combine).
 *
 * Pure client-side — it never touches the server itself. The operator reviews
 * and runs the commands, keeping full control over the destructive wipe.
 */
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Wrench, ChevronDown, ChevronRight, Copy, Check, AlertTriangle } from 'lucide-react';

// Rich-text tags shared by the sellerNodeInstall.rg* messages.
const RICH = { b: (c) => <b>{c}</b>, c: (ch) => <code>{ch}</code> };

const DISK_RE = /^\/dev\/[a-zA-Z0-9/_-]{1,40}$/;

// Debian release → Hetzner installimage tarball glob. 12 → PVE 8, 13 → PVE 9.
const DEB = {
  12: { codename: 'bookworm', imgGlob: 'Debian-12*-bookworm-amd64-base.tar.gz' },
  13: { codename: 'trixie', imgGlob: 'Debian-13*-trixie-amd64-base.tar.gz' },
};

function shortHost(fqdn) {
  return (String(fqdn || '').trim().split('.')[0]) || 'pve01';
}

function buildConfig({ osDisk, hostname, layout, rootSize }) {
  const lines = [
    `DRIVE1 ${osDisk}`,
    'SWRAID 0',
    `HOSTNAME ${shortHost(hostname)}`,
    'BOOTLOADER grub',
    'PART /boot ext4 1024M',
  ];
  if (layout === 'combine') {
    // LVM root that does NOT fill the disk — the leftover stays as free VG
    // space, which Combine later pools with the second disk.
    lines.push('PART lvm vg0 all');
    lines.push(`LV vg0 root / ext4 ${rootSize}G`);
  } else {
    lines.push('PART / ext4 all');
  }
  lines.push('IMAGE $DEB_IMG');
  return lines.join('\n');
}

function buildCommands({ osDisk, dataDisk, hostname, layout, rootSize, debianVersion }) {
  const cfg = buildConfig({ osDisk, hostname, layout, rootSize });
  const v = DEB[debianVersion] || DEB[12];
  const out = [
    '# === Run as root inside the Rescue System ===',
    '',
    `# 1) Locate the latest Debian ${debianVersion} (${v.codename}) image`,
    `DEB_IMG=$(ls -1 /root/images/${v.imgGlob} 2>/dev/null | tail -1)`,
    'echo "Using image: ${DEB_IMG:-NOT FOUND — run installimage interactively}"',
    '',
    '# 2) Write the installimage config',
    'cat > /tmp/nodekpt.conf <<EOF',
    cfg,
    'EOF',
    '',
    `# 3) Install Debian ${debianVersion} — THIS WIPES ${osDisk}`,
    'installimage -a -c /tmp/nodekpt.conf',
  ];
  if (layout === 'combine') {
    out.push(
      '',
      `# 4) Pool the second disk into the volume group (Combine) — WIPES ${dataDisk}`,
      'vgchange -ay vg0',
      `pvcreate -ff -y ${dataDisk}`,
      `vgextend vg0 ${dataDisk}`,
      '',
      '# 5) Reboot into the freshly installed Debian',
      'reboot',
    );
  } else {
    out.push(
      '',
      '# 4) Reboot into the freshly installed Debian',
      'reboot',
    );
  }
  return out.join('\n');
}

function CopyBlock({ title, text }) {
  const t = useTranslations('sellerNodeInstall');
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard may be blocked; user can select manually */ }
  };
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>{title}</span>
        <button
          type="button" onClick={copy}
          className="btn btn-secondary btn-sm"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px' }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? t('rgCopied') : t('rgCopy')}
        </button>
      </div>
      <pre style={{
        margin: 0, background: '#0b1220', color: '#cbd5e1', borderRadius: 8, padding: '12px 14px',
        fontSize: 12, lineHeight: 1.55, overflowX: 'auto', whiteSpace: 'pre',
        fontFamily: 'var(--font-mono)',
      }}>{text}</pre>
    </div>
  );
}

export default function HetznerInstallGuide() {
  const t = useTranslations('sellerNodeInstall');
  const [open, setOpen] = useState(false);
  const [hostname, setHostname] = useState('');
  const [osDisk, setOsDisk] = useState('/dev/nvme0n1');
  const [dataDisk, setDataDisk] = useState('/dev/nvme1n1');
  const [layout, setLayout] = useState('combine');
  const [rootSize, setRootSize] = useState(40);
  const [debianVersion, setDebianVersion] = useState('12');

  const osOk = DISK_RE.test(osDisk);
  const dataOk = layout !== 'combine' || (DISK_RE.test(dataDisk) && dataDisk !== osDisk);
  const ready = osOk && dataOk;

  const config = buildConfig({ osDisk, hostname, layout, rootSize: Math.max(20, Number(rootSize) || 40) });
  const commands = buildCommands({ osDisk, dataDisk, hostname, layout, rootSize: Math.max(20, Number(rootSize) || 40), debianVersion });

  return (
    <div className="ih-card" style={{ borderColor: open ? '#cbd5e1' : '#e2e8f0' }}>
      <button
        type="button" onClick={() => setOpen((v) => !v)}
        style={{ width: '100%', border: 0, background: 'transparent', cursor: 'pointer', padding: 0, textAlign: 'left', display: 'flex', alignItems: 'center', gap: 8 }}
      >
        {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        <Wrench size={16} />
        <span style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{t('rgTitle')}</span>
      </button>

      {open && (
        <div style={{ marginTop: 14 }}>
          <p className="sub" style={{ marginTop: 0 }}>
            {t.rich('rgIntro', { ...RICH, version: debianVersion })}
          </p>

          <div className="ih-grid grid-1-sm" style={{ gridTemplateColumns: '2fr 1fr 1fr' }}>
            <div>
              <label className="ih-label">Hostname / FQDN</label>
              <input className="form-input" placeholder="pve01.example.com" value={hostname} onChange={(e) => setHostname(e.target.value)} />
            </div>
            <div>
              <label className="ih-label">{t('rgOsDisk')}</label>
              <input className="form-input" value={osDisk} onChange={(e) => setOsDisk(e.target.value)} style={{ borderColor: osOk ? undefined : '#fca5a5' }} />
            </div>
            {layout === 'combine' ? (
              <div>
                <label className="ih-label">{t('rgSecondDisk')}</label>
                <input className="form-input" value={dataDisk} onChange={(e) => setDataDisk(e.target.value)} style={{ borderColor: dataOk ? undefined : '#fca5a5' }} />
              </div>
            ) : <div />}
          </div>

          <div style={{ marginTop: 14 }}>
            <label className="ih-label">{t('rgDebianVersion')}</label>
            <div className="ih-seg" style={{ marginBottom: 6 }}>
              <button type="button" className={debianVersion === '12' ? 'on' : ''} onClick={() => setDebianVersion('12')}>Debian 12 → PVE 8</button>
              <button type="button" className={debianVersion === '13' ? 'on' : ''} onClick={() => setDebianVersion('13')}>Debian 13 → PVE 9</button>
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <label className="ih-label">{t('rgLayout')}</label>
            <div className="ih-seg" style={{ marginBottom: 6 }}>
              <button type="button" className={layout === 'single' ? 'on' : ''} onClick={() => setLayout('single')}>{t('rgSingle')}</button>
              <button type="button" className={layout === 'combine' ? 'on' : ''} onClick={() => setLayout('combine')}>{t('rgCombine')}</button>
            </div>
            {layout === 'combine' ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12.5, color: 'var(--text-muted-strong)' }}>{t('rgRootSize')}</span>
                <input type="number" min={20} max={200} value={rootSize} onChange={(e) => setRootSize(Number(e.target.value))} className="form-input" style={{ width: 90 }} />
                <span style={{ fontSize: 12.5, color: 'var(--text-muted-strong)' }}>{t.rich('rgRestCombined', RICH)}</span>
              </div>
            ) : (
              <p style={{ fontSize: 12.5, color: '#64748b', margin: '6px 0 0' }}>
                {t.rich('rgSingleNote', RICH)}
              </p>
            )}
          </div>

          <div style={{ margin: '14px 0', padding: 12, borderRadius: 8, background: '#fffbeb', border: '1px solid #fcd34d', fontSize: 12.5, color: '#92400e', display: 'flex', gap: 8 }}>
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{t.rich('rgWarn', RICH)}</span>
          </div>

          {ready ? (
            <>
              <CopyBlock title={t('rgConfigTitle')} text={config} />
              <CopyBlock title={t('rgRunTitle')} text={commands} />
              <div style={{ marginTop: 14, padding: 12, borderRadius: 8, background: '#f0fdfa', border: '1px solid #99f6e4', fontSize: 12.5, color: '#0f766e' }}>
                {t.rich(layout === 'combine' ? 'rgAfterCombine' : 'rgAfterSingle', RICH)}
                <div style={{ marginTop: 6, color: '#475569' }}>{t('rgTip')}</div>
              </div>
            </>
          ) : (
            <p style={{ fontSize: 12.5, color: '#b91c1c', marginTop: 6 }}>
              {t.rich('rgInvalid', RICH)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
