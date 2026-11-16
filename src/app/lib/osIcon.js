'use client';

import { useState } from 'react';

// OS icon resolver for the OS picker. Recognises the family from a template
// slug/name and renders the matching self-hosted logo. All Linux-distro marks
// are Simple Icons SVGs (CC0 / public domain — no attribution required),
// recoloured to each distro's brand colour. Windows uses an original generic
// window glyph (the drawn badge below), NOT a third-party logo — so nothing here
// carries an attribution obligation. Falls back to a brand-coloured monogram
// badge if the image fails to load or the family is unknown. Assets: /public/os-icons.
const FAMILIES = [
  { re: /^win|windows/i, asset: 'windows.svg', bg: '#2b7de9', win: true },
  { re: /ubuntu/i, asset: 'ubuntu.svg', bg: '#e95420', label: 'U' },
  { re: /debian/i, asset: 'debian.svg', bg: '#a81d33', label: 'D' },
  { re: /alma/i, asset: 'almalinux.svg', bg: '#0069da', label: 'A' },
  { re: /rocky/i, asset: 'rocky.svg', bg: '#10b981', label: 'R' },
  { re: /cent\s*os|centos/i, asset: 'centos.svg', bg: '#262577', label: 'C' },
  { re: /fedora/i, asset: 'fedora.svg', bg: '#51a2da', label: 'F' },
  { re: /alpine/i, asset: 'alpine.svg', bg: '#0d597f', label: 'A' },
  { re: /\barch/i, asset: 'arch.svg', bg: '#1793d1', label: 'A' },
  { re: /suse/i, asset: 'suse.svg', bg: '#73ba25', label: 'S' },
  { re: /red\s*hat|rhel/i, asset: 'redhat.svg', bg: '#ee0000', label: 'R' },
];

// Display names for OS template slugs ("win-server-2022" → "Windows Server 2022"). A value that is
// not a slug — already a name ("Ubuntu 22.04 LTS") or an upstream id — is shown as given.
const OS_LABELS = {
  ubuntu26: 'Ubuntu 26.04', ubuntu24: 'Ubuntu 24.04', ubuntu22: 'Ubuntu 22.04', ubuntu20: 'Ubuntu 20.04',
  debian13: 'Debian 13', debian12: 'Debian 12', debian11: 'Debian 11',
  almalinux10: 'AlmaLinux 10', almalinux9: 'AlmaLinux 9', almalinux8: 'AlmaLinux 8',
  rocky9: 'Rocky Linux 9', rocky8: 'Rocky Linux 8',
  centosstream9: 'CentOS Stream 9', centosstream8: 'CentOS Stream 8',
  'win-2022': 'Windows Server 2022', 'win-2019': 'Windows Server 2019', 'win-2016': 'Windows Server 2016', 'win-2012r2': 'Windows Server 2012 R2',
  'win-server-2025': 'Windows Server 2025', 'win-server-2022': 'Windows Server 2022', 'win-server-2019': 'Windows Server 2019',
  'win-server-2016': 'Windows Server 2016', 'win-server-2012-r2': 'Windows Server 2012 R2',
  'win-10-desktop': 'Windows 10 Desktop', 'win-10-spectre': 'Windows 10 Spectre',
};
// Words as their vendors write them; any other word is capitalised.
const OS_WORDS = {
  win: 'Windows', windows: 'Windows', almalinux: 'AlmaLinux', centos: 'CentOS', rocky: 'Rocky Linux',
  opensuse: 'openSUSE', suse: 'SUSE', freebsd: 'FreeBSD', rhel: 'RHEL', arch: 'Arch Linux', r2: 'R2', lts: 'LTS',
};

/** Human name of an OS template slug, e.g. osLabel('win-server-2022') → 'Windows Server 2022'. */
export function osLabel(value) {
  const str = String(value ?? '').trim();
  if (!str) return '';
  const key = str.toLowerCase();
  if (OS_LABELS[key]) return OS_LABELS[key];
  // Only slugs are rewritten: lower-case letters/digits joined by - or _ (no spaces, no capitals).
  if (!/^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/.test(str) || !/[a-z]/.test(str)) return str;
  const words = str.split(/[-_]+/).flatMap((part) => {
    const m = part.match(/^([a-z]+)(\d[\d.]*)$/); // ubuntu22 → ubuntu 22, win10 → win 10
    return m ? [m[1], m[2]] : [part];
  }).map((w) => OS_WORDS[w] || (/^\d/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)));
  // "rocky-linux-9" → "Rocky Linux Linux 9" → collapse the repeated word.
  return words.join(' ').replace(/\b(\w+) \1\b/g, '$1');
}

export function osFamily(os) {
  const s = String(os || '');
  return FAMILIES.find((f) => f.re.test(s)) || { bg: '#64748b', label: 'L' };
}

function Badge({ f, size }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: size, height: size, borderRadius: Math.round(size * 0.28),
        background: f.bg, color: '#fff', flexShrink: 0,
      }}
    >
      {f.win ? (
        <svg width={Math.round(size * 0.6)} height={Math.round(size * 0.6)} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="1.5" />
          <line x1="12" y1="4" x2="12" y2="20" />
          <line x1="4" y1="12" x2="20" y2="12" />
        </svg>
      ) : (
        <span style={{ fontSize: Math.round(size * 0.5), fontWeight: 800, fontFamily: 'system-ui, sans-serif', lineHeight: 1 }}>{f.label || 'L'}</span>
      )}
    </span>
  );
}

/** Inline OS icon. `os` = template slug/name; `size` = px. */
export function OsIcon({ os, size = 20 }) {
  const f = osFamily(os);
  const [broken, setBroken] = useState(false);
  if (f.asset && !broken) {
    return (
      <img
        src={`/os-icons/${f.asset}`}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        onError={() => setBroken(true)}
        style={{ display: 'block', flexShrink: 0, objectFit: 'contain' }}
        aria-hidden="true"
      />
    );
  }
  return <Badge f={f} size={size} />;
}
