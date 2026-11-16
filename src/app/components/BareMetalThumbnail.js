'use client';

import { tbifyDisk } from '../lib/diskTb';

/**
 * Compact SVG thumbnail for bare-metal marketplace cards. Spec values are
 * driven by the `item` prop so each listing renders its own CPU/cores/RAM/
 * disk — single component, marketplace-wide visual identity.
 *
 * viewBox is 16:9 (480×270) to fill the card's cover slot exactly. Pure
 * inline SVG, no images, prerenderable.
 */
export default function BareMetalThumbnail({ item }) {
  // Tolerant to two upstream shapes: marketplace `/api/bare-metal/inventory`
  // returns { cpu, cpuCores, cpuThreads, ramGb, diskText } whereas the landing
  // featured-package query returns { name, vcpu, cpuThreads, ramMb, diskGb,
  // driveType }. Normalize here so callers pass `item` raw.
  const cpu = String(item?.cpu || item?.name || 'Bare Metal Server').trim();
  const cores = item?.cpuCores ?? item?.vcpu ?? null;
  const threads = item?.cpuThreads ?? null;
  const ramGb = item?.ramGb ?? (item?.ramMb ? Math.round(item.ramMb / 1024) : null);
  const diskRaw = tbifyDisk(String(
    item?.diskText
      || (item?.diskGb ? `${item.diskGb} GB ${item.driveType || 'SSD'}` : '')
  ).trim());
  const disk = diskRaw.length > 30 ? diskRaw.slice(0, 27) + '…' : diskRaw;

  const coreLine = cores && threads ? `${cores} Core · ${threads} Thread` : (cores ? `${cores} Core` : '—');
  const ramLine = ramGb ? `${ramGb} GB RAM` : '—';
  const cpuShown = cpu.length > 26 ? cpu.slice(0, 25) + '…' : cpu;

  // Fade the bottom ~45% to transparent so the banner blends into the white
  // product card below it (no hard edge). Both -webkit- + standard prefix for
  // wide browser support.
  const fadeStyle = {
    width: '100%', height: '100%', borderRadius: 12, overflow: 'hidden', lineHeight: 0,
    WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 78%, transparent 100%)',
    maskImage: 'linear-gradient(to bottom, black 0%, black 78%, transparent 100%)',
  };
  return (
    <div style={fadeStyle}>
      <svg viewBox="0 0 480 270" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label={`Bare metal ${cpu}`}>
        <defs>
          {/* Diagonal multi-stop gradient — deep blue → royal blue → indigo
              accent in the bottom-right gives the banner more depth than a
              flat fill. */}
          <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0B3DBF" />
            <stop offset="55%" stopColor="#1565E8" />
            <stop offset="100%" stopColor="#5B33C4" />
          </linearGradient>
          {/* Soft cyan glow behind the CPU chip — adds a halo of light without
              competing with the foreground. */}
          <radialGradient id="cpuGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.55" />
            <stop offset="60%" stopColor="#22D3EE" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
          </radialGradient>
          {/* Subtle vignette so corners read a touch darker than the centre,
              giving the banner depth on light card backgrounds. */}
          <radialGradient id="vignette" cx="50%" cy="50%" r="75%">
            <stop offset="60%" stopColor="#000000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
          </radialGradient>
        </defs>
        {/* background */}
        <rect x="0" y="0" width="480" height="270" fill="url(#bgGrad)" />
        <rect x="0" y="0" width="480" height="270" fill="url(#vignette)" />
        {/* halo behind CPU chip */}
        <circle cx="90" cy="150" r="92" fill="url(#cpuGlow)" />

        {/* top-left diagonal motif */}
        <g opacity="0.9">
          <path d="M0 0 L120 0 L20 60 L-40 60 Z" fill="#FFFFFF" />
          <path d="M60 0 L140 0 L72 40 L18 40 Z" fill="#22D3EE" />
          <path d="M0 82 L52 82 L18 104 L-10 104 Z" fill="#FBC02D" />
          <circle cx="48" cy="92" r="5" fill="#F472B6" />
        </g>

        {/* top-right diagonal motif */}
        <g opacity="0.9">
          <path d="M480 0 L380 0 L440 50 L480 50 Z" fill="#22D3EE" />
          <path d="M430 0 L330 0 L380 36 L444 36 Z" fill="#FFFFFF" />
          <path d="M480 58 L444 58 L462 74 L480 74 Z" fill="#F472B6" />
        </g>

        {/* bottom-right diagonal */}
        <g opacity="0.9">
          <path d="M480 270 L380 270 L440 220 L480 220 Z" fill="#FFFFFF" />
          <path d="M480 210 L430 210 L455 188 L480 188 Z" fill="#FBC02D" />
          <circle cx="435" cy="200" r="5" fill="#5B9BFF" />
        </g>

        {/* bottom-left small diagonal */}
        <g opacity="0.85">
          <path d="M0 270 L82 270 L26 232 L-10 232 Z" fill="#5B9BFF" />
        </g>

        {/* dotted accent (top-right circuit feel) */}
        <g opacity="0.7">
          <circle cx="410" cy="76" r="2" fill="#FFFFFF" />
          <circle cx="420" cy="76" r="2" fill="#FFFFFF" />
          <circle cx="410" cy="86" r="2" fill="#FFFFFF" />
          <circle cx="420" cy="86" r="2" fill="#FFFFFF" />
        </g>

        {/* brand strip */}
        <text x="38" y="40" fontFamily="Arial, sans-serif" fontSize="11" fontWeight="700" letterSpacing="2.5" fill="#FFFFFF">NODEKPT.COM</text>
        <line x1="38" y1="48" x2="170" y2="48" stroke="#FBC02D" strokeWidth="1.5" />

        {/* CPU chip illustration (left) */}
        <g transform="translate(40,100)">
          <rect x="0" y="0" width="100" height="100" rx="9" fill="none" stroke="#FFFFFF" strokeWidth="2" />
          <rect x="18" y="18" width="64" height="64" rx="5" fill="#0F4DC4" stroke="#FBC02D" strokeWidth="1.4" />
          <text x="50" y="54" fontFamily="Arial, sans-serif" fontSize="15" fontWeight="700" fill="#FFFFFF" textAnchor="middle" dominantBaseline="central">CPU</text>
          {/* chip pins top */}
          <line x1="16" y1="-10" x2="16" y2="0" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="38" y1="-10" x2="38" y2="0" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="62" y1="-10" x2="62" y2="0" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="84" y1="-10" x2="84" y2="0" stroke="#FFFFFF" strokeWidth="1.6" />
          {/* pins bottom */}
          <line x1="16" y1="100" x2="16" y2="110" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="38" y1="100" x2="38" y2="110" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="62" y1="100" x2="62" y2="110" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="84" y1="100" x2="84" y2="110" stroke="#FFFFFF" strokeWidth="1.6" />
          {/* pins left */}
          <line x1="-10" y1="16" x2="0" y2="16" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="-10" y1="38" x2="0" y2="38" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="-10" y1="62" x2="0" y2="62" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="-10" y1="84" x2="0" y2="84" stroke="#FFFFFF" strokeWidth="1.6" />
          {/* pins right */}
          <line x1="100" y1="16" x2="110" y2="16" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="100" y1="38" x2="110" y2="38" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="100" y1="62" x2="110" y2="62" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="100" y1="84" x2="110" y2="84" stroke="#FFFFFF" strokeWidth="1.6" />
        </g>

        {/* spec lines (right) — dynamic from item */}
        <g transform="translate(170,108)">
          <text x="0" y="0" fontFamily="Arial, sans-serif" fontSize="20" fontWeight="700" fill="#FFFFFF">{cpuShown}</text>

          <line x1="0" y1="14" x2="280" y2="14" stroke="#5B9BFF" strokeWidth="0.5" opacity="0.5" />

          <text x="0" y="42" fontFamily="Arial, sans-serif" fontSize="11" fill="#D6E6FF" letterSpacing="1.5">CORE / THREAD</text>
          <text x="280" y="42" fontFamily="Arial, sans-serif" fontSize="13" fontWeight="700" fill="#FFFFFF" textAnchor="end">{coreLine}</text>

          <text x="0" y="68" fontFamily="Arial, sans-serif" fontSize="11" fill="#D6E6FF" letterSpacing="1.5">MEMORY</text>
          <text x="280" y="68" fontFamily="Arial, sans-serif" fontSize="13" fontWeight="700" fill="#FFFFFF" textAnchor="end">{ramLine}</text>

          <text x="0" y="94" fontFamily="Arial, sans-serif" fontSize="11" fill="#D6E6FF" letterSpacing="1.5">STORAGE</text>
          <text x="280" y="94" fontFamily="Arial, sans-serif" fontSize="13" fontWeight="700" fill="#FFFFFF" textAnchor="end">{disk || '—'}</text>
        </g>
      </svg>
    </div>
  );
}
