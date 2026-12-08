import React from 'react';

export type HeroDividerPattern =
  | 'clouds_and_rain'
  | 'colorful_waves'
  | 'sunny_clouds_aurora'
  | 'smooth_arch_ribbon'
  | 'multi_wave_flow'
  | 'storm_lightning_clouds'
  | 'layered_valley_curves'
  | 'prism_facets';

export const HERO_DIVIDER_OPTIONS: {
  id: HeroDividerPattern;
  label: string;
  shortLabel: string;
  desc: string;
}[] = [
  {
    id: 'clouds_and_rain',
    label: 'Awan & Hujan Animasi',
    shortLabel: 'Awan & Hujan',
    desc: 'Gugusan awan gebu berlapis warna dengan animasi rintik hujan & cipratan air di atas awan',
  },
  {
    id: 'colorful_waves',
    label: 'Gelombang Paduan Warna',
    shortLabel: 'Gelombang Warna',
    desc: 'Alunan gelombang berlapis berpadu gradien warna Oranye, Amber, Cyan & Emerald',
  },
  {
    id: 'sunny_clouds_aurora',
    label: 'Awan Cerah & Bias Aurora',
    shortLabel: 'Awan & Aurora',
    desc: 'Awan putih bertumpuk dengan pita bias warna pelangi/aurora dan pendar cahaya',
  },
  {
    id: 'smooth_arch_ribbon',
    label: 'Melengkung Pita Warna',
    shortLabel: 'Lengkung Warna',
    desc: 'Lengkungan kubah mulus dengan sapuan pita warna kontras Oranye, Cyan & Biru',
  },
  {
    id: 'multi_wave_flow',
    label: 'Bergelombang 4-Lapis',
    shortLabel: '4-Gelombang',
    desc: 'Empat lapis ombak mengalir halus dengan aksen buih cahaya di puncaknya',
  },
  {
    id: 'storm_lightning_clouds',
    label: 'Awan Badai, Hujan & Kilat',
    shortLabel: 'Awan & Kilat',
    desc: 'Awan cumulonimbus dengan rintik hujan deras dan kilatan petir energi cepat',
  },
  {
    id: 'layered_valley_curves',
    label: 'Lengkung Lembah Gradien',
    shortLabel: 'Lengkung Lembah',
    desc: 'Perpaduan kurva melengkung silang dengan sapuan gradien warna ganda',
  },
  {
    id: 'prism_facets',
    label: 'Prisma Geometris',
    shortLabel: 'Prisma',
    desc: 'Potongan poligon diagonal berlapis (desain sebelumnya)',
  },
];

interface HeroBottomDividerProps {
  pattern: HeroDividerPattern;
  isLightTheme: boolean;
}

export const HeroBottomDivider: React.FC<HeroBottomDividerProps> = ({
  pattern,
  isLightTheme,
}) => {
  const fillPrimary = isLightTheme ? '#f5f9fc' : '#0a1628';
  const cloudMid = isLightTheme ? '#dbeafe' : '#132a4a';
  const cloudBack = isLightTheme ? '#93c5fd' : '#1d3b66';

  // ===========================================================================
  // 1. AWAN BERLAPIS & HUJAN ANIMASI ('clouds_and_rain')
  // ===========================================================================
  if (pattern === 'clouds_and_rain') {
    const raindrops = [
      { x: 75, y1: 6, y2: 40, delay: '0s', color: '#38bdf8' },
      { x: 145, y1: 18, y2: 52, delay: '0.5s', color: '#bae6fd' },
      { x: 220, y1: 4, y2: 38, delay: '1.1s', color: '#ff6b35' },
      { x: 295, y1: 14, y2: 48, delay: '0.2s', color: '#7dd3fc' },
      { x: 375, y1: 8, y2: 42, delay: '0.8s', color: '#38bdf8' },
      { x: 455, y1: 16, y2: 50, delay: '0.3s', color: '#34d399' },
      { x: 535, y1: 5, y2: 39, delay: '1.4s', color: '#bae6fd' },
      { x: 615, y1: 12, y2: 46, delay: '0.6s', color: '#fbbf24' },
      { x: 700, y1: 6, y2: 40, delay: '0.1s', color: '#38bdf8' },
      { x: 785, y1: 18, y2: 52, delay: '0.9s', color: '#bae6fd' },
      { x: 870, y1: 8, y2: 42, delay: '0.4s', color: '#ff6b35' },
      { x: 955, y1: 14, y2: 48, delay: '1.2s', color: '#38bdf8' },
      { x: 1040, y1: 6, y2: 38, delay: '0.7s', color: '#34d399' },
      { x: 1125, y1: 15, y2: 47, delay: '0.2s', color: '#7dd3fc' },
      { x: 1215, y1: 7, y2: 41, delay: '1.0s', color: '#fbbf24' },
      { x: 1300, y1: 16, y2: 49, delay: '0.5s', color: '#38bdf8' },
      { x: 1380, y1: 9, y2: 43, delay: '1.3s', color: '#bae6fd' },
    ];

    return (
      <div className="absolute bottom-0 left-0 right-0 leading-none pointer-events-none select-none overflow-hidden">
        <svg
          viewBox="0 0 1440 175"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-[105px] sm:h-[145px] lg:h-[175px] block"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="rainStreakGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
              <stop offset="55%" stopColor="#7dd3fc" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="cloudColorMist" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.48" />
              <stop offset="35%" stopColor="#ff6b35" stopOpacity="0.38" />
              <stop offset="70%" stopColor="#fbbf24" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.48" />
            </linearGradient>
          </defs>

          {/* Animated Falling Rain Streaks, Droplets & Splash Ripples Above Clouds */}
          {raindrops.map((drop, i) => (
            <g key={i}>
              <line
                x1={drop.x}
                y1={drop.y1}
                x2={drop.x - 14}
                y2={drop.y2}
                stroke="url(#rainStreakGrad)"
                strokeWidth="2.4"
                strokeLinecap="round"
              >
                <animate
                  attributeName="y1"
                  values={`${drop.y1 - 18};${drop.y1 + 42};${drop.y1 - 18}`}
                  dur="1.9s"
                  begin={drop.delay}
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="y2"
                  values={`${drop.y2 - 18};${drop.y2 + 42};${drop.y2 - 18}`}
                  dur="1.9s"
                  begin={drop.delay}
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  values="0.15;0.95;0.15"
                  dur="1.9s"
                  begin={drop.delay}
                  repeatCount="indefinite"
                />
              </line>
              <circle
                cx={drop.x - 15}
                cy={drop.y2 + 5}
                r="3.2"
                fill={drop.color}
              >
                <animate
                  attributeName="cy"
                  values={`${drop.y2 - 12};${drop.y2 + 48};${drop.y2 - 12}`}
                  dur="1.9s"
                  begin={drop.delay}
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  values="0.2;1;0.1"
                  dur="1.9s"
                  begin={drop.delay}
                  repeatCount="indefinite"
                />
              </circle>
            </g>
          ))}

          {/* Layer 1: Colorful Mist Cloud Bank (Top Back) */}
          <path
            d="M-40 124
               C 35 58, 135 54, 210 96
               C 275 38, 405 34, 485 90
               C 555 42, 695 36, 775 94
               C 855 34, 1005 36, 1085 92
               C 1165 40, 1315 46, 1480 106
               L 1480 175 L -40 175 Z"
            fill="url(#cloudColorMist)"
          />

          {/* Layer 2: Soft Tinted Fluffy Cumulus Puffs (Mid) */}
          <g fill={cloudMid} fillOpacity={isLightTheme ? '0.82' : '0.68'}>
            <circle cx="85" cy="128" r="56" />
            <circle cx="205" cy="116" r="66" />
            <circle cx="340" cy="124" r="54" />
            <circle cx="480" cy="108" r="70" />
            <circle cx="635" cy="122" r="58" />
            <circle cx="790" cy="106" r="72" />
            <circle cx="950" cy="120" r="60" />
            <circle cx="1110" cy="108" r="68" />
            <circle cx="1265" cy="122" r="58" />
            <circle cx="1395" cy="114" r="64" />
            <rect x="0" y="125" width="1440" height="50" />
          </g>

          {/* Layer 3: Foreground Fluffy Cloud Bank (Seamless transition to page background) */}
          <g fill={fillPrimary}>
            <circle cx="40" cy="146" r="52" />
            <circle cx="145" cy="136" r="62" />
            <circle cx="265" cy="144" r="54" />
            <circle cx="395" cy="130" r="66" />
            <circle cx="535" cy="140" r="58" />
            <circle cx="685" cy="128" r="70" />
            <circle cx="835" cy="140" r="58" />
            <circle cx="985" cy="130" r="66" />
            <circle cx="1135" cy="140" r="56" />
            <circle cx="1280" cy="132" r="64" />
            <circle cx="1410" cy="142" r="56" />
            <rect x="0" y="138" width="1440" height="40" />
          </g>
        </svg>
      </div>
    );
  }

  // ===========================================================================
  // 2. GELOMBANG PADUAN WARNA ('colorful_waves')
  // ===========================================================================
  if (pattern === 'colorful_waves') {
    return (
      <div className="absolute bottom-0 left-0 right-0 leading-none pointer-events-none select-none overflow-hidden">
        <svg
          viewBox="0 0 1440 160"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-[95px] sm:h-[130px] lg:h-[160px] block"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="waveGrad1" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ff6b35" stopOpacity="0.9" />
              <stop offset="32%" stopColor="#fbbf24" stopOpacity="0.85" />
              <stop offset="68%" stopColor="#38bdf8" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id="waveGrad2" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#ec4899" stopOpacity="0.6" />
              <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.65" />
            </linearGradient>
          </defs>

          {/* Wave Layer 1: Aurora Multi-Color Back Wave */}
          <path
            d="M0 64 C 240 135, 480 8, 720 68 C 960 128, 1200 14, 1440 72 L 1440 160 L 0 160 Z"
            fill="url(#waveGrad2)"
          />

          {/* Wave Layer 2: Vibrant Orange-Gold-Cyan-Emerald Ribbon Wave */}
          <path
            d="M0 94 C 280 20, 540 138, 840 64 C 1100 4, 1290 112, 1440 78 L 1440 160 L 0 160 Z"
            fill="url(#waveGrad1)"
          />

          {/* Wave Layer 3: Soft Translucent Buffer Wave */}
          <path
            d="M0 114 C 320 52, 620 146, 940 84 C 1180 38, 1340 120, 1440 98 L 1440 160 L 0 160 Z"
            fill={cloudMid}
            fillOpacity="0.72"
          />

          {/* Wave Layer 4: Main Page Surface Wave */}
          <path
            d="M0 128 C 340 72, 650 154, 980 98 C 1210 58, 1350 128, 1440 112 L 1440 160 L 0 160 Z"
            fill={fillPrimary}
          />
        </svg>
      </div>
    );
  }

  // ===========================================================================
  // 3. AWAN CERAH & BIAS WARNA AURORA ('sunny_clouds_aurora')
  // ===========================================================================
  if (pattern === 'sunny_clouds_aurora') {
    return (
      <div className="absolute bottom-0 left-0 right-0 leading-none pointer-events-none select-none overflow-hidden">
        <svg
          viewBox="0 0 1440 165"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-[100px] sm:h-[135px] lg:h-[165px] block"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="auroraRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.85" />
              <stop offset="30%" stopColor="#ff6b35" stopOpacity="0.8" />
              <stop offset="65%" stopColor="#38bdf8" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#34d399" stopOpacity="0.85" />
            </linearGradient>
          </defs>

          {/* Glowing Sun / Aurora Horizon Arc Behind Clouds */}
          <path
            d="M0 120 Q 360 18, 720 76 T 1440 64 L 1440 165 L 0 165 Z"
            fill="url(#auroraRibbon)"
          />

          {/* Floating Soft Cloud Puffs (Back) */}
          <g fill={cloudMid} fillOpacity={isLightTheme ? '0.82' : '0.58'}>
            <circle cx="110" cy="120" r="60" />
            <circle cx="230" cy="108" r="70" />
            <circle cx="365" cy="118" r="56" />
            <circle cx="515" cy="102" r="74" />
            <circle cx="675" cy="116" r="64" />
            <circle cx="835" cy="100" r="76" />
            <circle cx="995" cy="114" r="62" />
            <circle cx="1155" cy="104" r="72" />
            <circle cx="1325" cy="116" r="66" />
          </g>

          {/* Foreground Fluffy Cloud Silhouettes */}
          <g fill={fillPrimary}>
            <circle cx="55" cy="142" r="56" />
            <circle cx="175" cy="130" r="66" />
            <circle cx="305" cy="138" r="58" />
            <circle cx="440" cy="126" r="70" />
            <circle cx="590" cy="136" r="60" />
            <circle cx="745" cy="124" r="72" />
            <circle cx="900" cy="136" r="62" />
            <circle cx="1055" cy="126" r="70" />
            <circle cx="1215" cy="136" r="60" />
            <circle cx="1375" cy="128" r="68" />
            <rect x="0" y="136" width="1440" height="32" />
          </g>
        </svg>
      </div>
    );
  }

  // ===========================================================================
  // 4. MELENGKUNG KUBAH & PITA WARNA ('smooth_arch_ribbon')
  // ===========================================================================
  if (pattern === 'smooth_arch_ribbon') {
    return (
      <div className="absolute bottom-0 left-0 right-0 leading-none pointer-events-none select-none overflow-hidden">
        <svg
          viewBox="0 0 1440 150"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-[90px] sm:h-[120px] lg:h-[145px] block"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="archRibbonGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="50%" stopColor="#ff6b35" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
          </defs>

          {/* Deep Sweeping Color Ribbon 1 */}
          <path
            d="M0 26 Q 720 158, 1440 20 L 1440 150 L 0 150 Z"
            fill="url(#archRibbonGrad)"
            fillOpacity="0.82"
          />

          {/* Secondary Sweeping Accent Arch */}
          <path
            d="M0 50 Q 720 166, 1440 44 L 1440 150 L 0 150 Z"
            fill={cloudMid}
            fillOpacity="0.72"
          />

          {/* Main Smooth Parabolic Arch */}
          <path
            d="M0 70 Q 720 172, 1440 64 L 1440 150 L 0 150 Z"
            fill={fillPrimary}
          />
        </svg>
      </div>
    );
  }

  // ===========================================================================
  // 5. BERGELOMBANG 4-LAPIS ('multi_wave_flow')
  // ===========================================================================
  if (pattern === 'multi_wave_flow') {
    return (
      <div className="absolute bottom-0 left-0 right-0 leading-none pointer-events-none select-none overflow-hidden">
        <svg
          viewBox="0 0 1440 155"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-[92px] sm:h-[125px] lg:h-[150px] block"
          preserveAspectRatio="none"
        >
          {/* Wave 1 (Deepest) */}
          <path
            d="M0 56 C 180 112, 360 12, 540 62 C 720 112, 900 18, 1080 65 C 1260 112, 1350 38, 1440 58 L 1440 155 L 0 155 Z"
            fill={cloudBack}
            fillOpacity="0.4"
          />
          {/* Wave 2 */}
          <path
            d="M0 78 C 200 22, 420 124, 660 72 C 900 20, 1120 120, 1440 66 L 1440 155 L 0 155 Z"
            fill="#38bdf8"
            fillOpacity="0.42"
          />
          {/* Wave 3 */}
          <path
            d="M0 98 C 260 138, 520 46, 820 96 C 1080 138, 1280 64, 1440 94 L 1440 155 L 0 155 Z"
            fill={cloudMid}
            fillOpacity="0.75"
          />
          {/* Wave 4 (Foreground) */}
          <path
            d="M0 116 C 240 72, 520 148, 840 106 C 1120 68, 1300 130, 1440 110 L 1440 155 L 0 155 Z"
            fill={fillPrimary}
          />
        </svg>
      </div>
    );
  }

  // ===========================================================================
  // 6. AWAN BADAI, HUJAN DERAS & KILAT PETIR ('storm_lightning_clouds')
  // ===========================================================================
  if (pattern === 'storm_lightning_clouds') {
    return (
      <div className="absolute bottom-0 left-0 right-0 leading-none pointer-events-none select-none overflow-hidden">
        <svg
          viewBox="0 0 1440 170"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-[100px] sm:h-[140px] lg:h-[165px] block"
          preserveAspectRatio="none"
        >
          {/* Heavy Slanted Animated Rain Lines */}
          {Array.from({ length: 24 }).map((_, idx) => {
            const x = 45 + idx * 60;
            const y = (idx % 3) * 10 + 4;
            return (
              <line
                key={idx}
                x1={x}
                y1={y}
                x2={x - 18}
                y2={y + 38}
                stroke={idx % 4 === 0 ? '#fbbf24' : '#38bdf8'}
                strokeOpacity="0.75"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <animate
                  attributeName="y1"
                  values={`${y - 12};${y + 34};${y - 12}`}
                  dur="1.4s"
                  begin={`${(idx % 5) * 0.25}s`}
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="y2"
                  values={`${y + 24};${y + 70};${y + 24}`}
                  dur="1.4s"
                  begin={`${(idx % 5) * 0.25}s`}
                  repeatCount="indefinite"
                />
              </line>
            );
          })}

          {/* Lightning Bolt 1 (Left-Center) */}
          <polygon
            points="390,4 366,44 386,46 360,92 406,38 384,36"
            fill="#fbbf24"
          >
            <animate
              attributeName="opacity"
              values="1;0.2;1;0.9;0.15;1"
              dur="2.4s"
              repeatCount="indefinite"
            />
          </polygon>

          {/* Lightning Bolt 2 (Right-Center) */}
          <polygon
            points="1030,6 1006,46 1026,48 1000,94 1046,40 1024,38"
            fill="#38bdf8"
          >
            <animate
              attributeName="opacity"
              values="0.25;1;0.15;1;0.85;0.25"
              dur="2.7s"
              repeatCount="indefinite"
            />
          </polygon>

          {/* Back Storm Cloud Layer */}
          <path
            d="M-30 120 C 80 56, 200 60, 290 104 C 380 46, 520 42, 620 98 C 720 44, 860 46, 960 100 C 1060 42, 1220 50, 1470 108 L 1470 170 L -30 170 Z"
            fill="#1e3a8a"
            fillOpacity="0.6"
          />

          {/* Mid Electric Rim Cloud */}
          <path
            d="M-20 132 C 90 74, 210 76, 310 116 C 410 64, 550 60, 650 112 C 750 62, 890 64, 990 114 C 1090 60, 1250 68, 1460 122 L 1460 170 L -20 170 Z"
            fill="#38bdf8"
            fillOpacity="0.4"
          />

          {/* Foreground Cloud Bank */}
          <path
            d="M-30 146 C 70 92, 190 94, 285 130 C 380 82, 520 78, 620 126 C 720 80, 860 82, 960 128 C 1060 78, 1220 86, 1470 138 L 1470 170 L -30 170 Z"
            fill={fillPrimary}
          />
        </svg>
      </div>
    );
  }

  // ===========================================================================
  // 7. LENGKUNG LEMBAH BERLAPIS WARNA ('layered_valley_curves')
  // ===========================================================================
  if (pattern === 'layered_valley_curves') {
    return (
      <div className="absolute bottom-0 left-0 right-0 leading-none pointer-events-none select-none overflow-hidden">
        <svg
          viewBox="0 0 1440 155"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-[92px] sm:h-[125px] lg:h-[150px] block"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="valleyGradLeft" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ff6b35" stopOpacity="0.85" />
              <stop offset="60%" stopColor="#fbbf24" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.4" />
            </linearGradient>
            <linearGradient id="valleyGradRight" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.85" />
              <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.4" />
            </linearGradient>
          </defs>

          {/* Left Sweeping Color Wing */}
          <path
            d="M0 24 C 420 35, 760 135, 1440 95 L 1440 155 L 0 155 Z"
            fill="url(#valleyGradLeft)"
          />

          {/* Right Sweeping Color Wing */}
          <path
            d="M0 98 C 680 135, 1020 32, 1440 20 L 1440 155 L 0 155 Z"
            fill="url(#valleyGradRight)"
          />

          {/* Foreground Smooth Valley Curve */}
          <path
            d="M0 58 C 480 152, 960 152, 1440 58 L 1440 155 L 0 155 Z"
            fill={fillPrimary}
          />
        </svg>
      </div>
    );
  }

  // ===========================================================================
  // 8. PRISMA GEOMETRIS BERLAPIS ('prism_facets')
  // ===========================================================================
  return (
    <div className="absolute bottom-0 left-0 right-0 leading-none pointer-events-none select-none">
      <svg
        viewBox="0 0 1440 125"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto block"
        preserveAspectRatio="none"
      >
        <polygon
          points="0,95 260,38 640,88 1020,28 1440,76 1440,125 0,125"
          fill={fillPrimary}
          fillOpacity="0.18"
        />
        <polygon
          points="0,62 390,102 790,46 1190,94 1440,52 1440,125 0,125"
          fill={fillPrimary}
          fillOpacity="0.35"
        />
        <polyline
          points="0,104 310,64 680,98 1090,54 1440,88"
          stroke="#38bdf8"
          strokeWidth="2"
          strokeOpacity="0.6"
        />
        <circle cx="310" cy="64" r="4" fill="#38bdf8" />
        <circle cx="680" cy="98" r="4" fill="#ff6b00" />
        <circle cx="1090" cy="54" r="4" fill="#10b981" />
        <polygon
          points="0,108 310,68 680,102 1090,58 1440,92 1440,125 0,125"
          fill={fillPrimary}
        />
      </svg>
    </div>
  );
};
