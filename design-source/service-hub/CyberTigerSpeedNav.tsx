import React, { useState, useEffect, useRef } from 'react';
import {
  Zap,
  ArrowRight,
  Download,
  Play,
  Pause,
  Layers,
  Gauge,
  Flame,
} from 'lucide-react';

export type TigerSceneMode =
  | 'video_recreation_25d'
  | 'interactive_race_track'
  | 'anime_webtoon_cel'
  | 'roar_warp_and_assets';

export type TigerSmoothStyle =
  | '60fps_optical_blend'
  | '30fps_crisp_anime'
  | 'sonic_afterimage';

export type CameraZoomLevel = 'wide' | 'balanced' | 'close';

export type SpeedCharacterType =
  | 'cheetah_video_25d'
  | 'tiger_25d'
  | 'cheetah_anime_25d'
  | 'cheetah_photo_25d'
  | 'duel_tiger_cheetah';

interface ServicePillarItem {
  id: string;
  filterKey: string;
  title: string;
  desc: string;
  pricePrefix: string;
  priceMain: string;
  priceUnit: string;
  hourlyPrice: string;
  badge: string;
  stocks: string;
}

interface CyberTigerSpeedNavProps {
  isLightTheme: boolean;
  pillars: ServicePillarItem[];
  onSelectCategory: (cat: string) => void;
  defaultCharacter?: SpeedCharacterType;
  defaultZoom?: CameraZoomLevel;
}

// 14 consecutive frames: 2.5D Cheetah from uploaded Video with electric cyan lightning & full gallop
export const CHEETAH_VIDEO_FRAMES = Array.from(
  { length: 14 },
  (_, i) => `/assets/tiger-speed/cheetah-video-${String(i + 1).padStart(2, '0')}.webp`
);

// 14 consecutive frames: 2.5D Tiger seamless gallop cycle
export const TIGER_SMOOTH_FRAMES = Array.from(
  { length: 14 },
  (_, i) => `/assets/tiger-speed/tiger-smooth-${String(i + 1).padStart(2, '0')}.webp`
);

// 14 consecutive frames: Studio 3D Cheetah Gallop
export const CHEETAH_PHOTO_FRAMES = Array.from(
  { length: 14 },
  (_, i) => `/assets/tiger-speed/cheetah-photo-${String(i + 1).padStart(2, '0')}.webp`
);

// 14 consecutive frames: 2.5D Anime Full-Gallop Spotted Cheetah
export const CHEETAH_ANIME_FRAMES = Array.from(
  { length: 14 },
  (_, i) => `/assets/tiger-speed/cheetah-smooth-${String(i + 1).padStart(2, '0')}.webp`
);

// Key poses for downloadable PNG/WebP sprite pack (Video Cheetah + Tiger)
const CHEETAH_VIDEO_DOWNLOAD_POSES = [
  { url: '/assets/tiger-speed/cheetah-video-01.webp', name: 'Lompatan Stride #1 (~28KB)' },
  { url: '/assets/tiger-speed/cheetah-video-04.webp', name: 'Airborne Leap #4 (~31KB)' },
  { url: '/assets/tiger-speed/cheetah-video-08.webp', name: 'Langkah Cepat #8 (~32KB)' },
  { url: '/assets/tiger-speed/cheetah-video-12.webp', name: 'Power Gathering #12 (~30KB)' },
  { url: '/assets/tiger-speed/cheetah-video-crouch-electric.webp', name: 'Pose Tolakan Sprint #11 (~31KB)' },
  { url: '/assets/tiger-speed/cheetah-video-front-roar.webp', name: 'Pose Ekstensi Penuh #8 (~32KB)' },
];

const TIGER_DOWNLOAD_POSES = [
  '/assets/tiger-speed/tiger-25d-run-1.webp',
  '/assets/tiger-speed/tiger-25d-run-2.webp',
  '/assets/tiger-speed/tiger-25d-run-3.webp',
  '/assets/tiger-speed/tiger-25d-run-4.webp',
  '/assets/tiger-speed/tiger-25d-run-5.webp',
  '/assets/tiger-speed/tiger-25d-run-6.webp',
];

interface SmoothRunnerCanvasProps {
  frames: string[];
  isPlaying: boolean;
  speedLevel: 'normal' | 'turbo' | 'warp';
  smoothStyle: TigerSmoothStyle;
  isCheetah?: boolean;
  phaseOffset?: number;
  className?: string;
  filterClassName?: string;
}

/**
 * 60fps Hardware-Accelerated Canvas Renderer with Preloaded Image Frames,
 * Sub-Frame Optical Blending, Dynamic Spine Coil/Extension Biomechanics,
 * Kinetic Slipstream Wind Ribbons, and Sinusoidal Gallop Suspension Physics.
 */
const SmoothRunnerCanvas: React.FC<SmoothRunnerCanvasProps> = ({
  frames,
  isPlaying,
  speedLevel,
  smoothStyle,
  isCheetah = false,
  phaseOffset = 0,
  className = 'w-[260px] sm:w-[330px] h-auto',
  filterClassName = 'drop-shadow-[0_14px_28px_rgba(0,210,255,0.38)]',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const phaseRef = useRef<number>(phaseOffset);

  // Preload all 14 seamless stride frames into memory whenever frame set changes
  useEffect(() => {
    const imgs: HTMLImageElement[] = [];

    frames.forEach((src, idx) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
      imgs[idx] = img;
    });
    imagesRef.current = imgs;
  }, [frames]);

  // 60fps requestAnimationFrame loop for buttery-smooth rotary gallop & suspension physics
  useEffect(() => {
    let rafId: number;
    let lastTime = performance.now();

    const baseFps =
      speedLevel === 'warp' ? 32 : speedLevel === 'turbo' ? 25 : 18;
    // Cheetah has a 22% faster rotary stride cadence than Tiger
    const targetFps = isCheetah ? baseFps * 1.22 : baseFps;

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const totalFrames = frames.length;
      if (isPlaying) {
        phaseRef.current = (phaseRef.current + dt * targetFps) % totalFrames;
      }

      const canvas = canvasRef.current;
      const imgs = imagesRef.current;
      if (canvas && imgs.length === totalFrames) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const W = canvas.width;
          const H = canvas.height;
          ctx.clearRect(0, 0, W, H);

          const phase = phaseRef.current;
          const idxA = Math.floor(phase) % totalFrames;
          const idxB = (idxA + 1) % totalFrames;
          const prevIdx = (idxA - 1 + totalFrames) % totalFrames;
          const rawFrac = phase - Math.floor(phase);
          const blendFrac = rawFrac * rawFrac * (3 - 2 * rawFrac);
          const strideRad = (phase / totalFrames) * Math.PI * 2;

          const imgA = imgs[idxA];
          const imgB = imgs[idxB];
          const imgPrev = imgs[prevIdx];

          // Dynamic Spine Extension & Coil (Cheetah flexible spine stretches at airborne phase & coils at gather phase)
          const extensionWave = -Math.cos(strideRad - 0.35);
          const stretchX = isCheetah ? 1 + extensionWave * 0.038 : 1 + extensionWave * 0.015;
          const stretchY = isCheetah ? 1 - extensionWave * 0.026 : 1 - extensionWave * 0.01;

          // 0. Procedural 60fps Aerodynamic Slipstream Streaks & Paw Sparks (behind & under runner)
          if (isPlaying && isCheetah) {
            ctx.save();
            const streamShift = (now * 1.35) % 260;

            // Golden & Cyan high-velocity slipstream wind lines
            const windLines = [
              { y: 155, len: 150, offset: 0, color: 'rgba(251, 191, 36, 0.45)', w: 2.5 },
              { y: 215, len: 195, offset: 85, color: 'rgba(56, 189, 248, 0.52)', w: 3.0 },
              { y: 280, len: 165, offset: 170, color: 'rgba(52, 211, 153, 0.42)', w: 2.2 },
              { y: 345, len: 130, offset: 40, color: 'rgba(251, 146, 60, 0.38)', w: 2.0 },
            ];
            for (const wl of windLines) {
              const xEnd = 740 - ((streamShift + wl.offset) % 580);
              const xStart = Math.max(20, xEnd - wl.len);
              const grad = ctx.createLinearGradient(xStart, wl.y, xEnd, wl.y);
              grad.addColorStop(0, 'rgba(0,0,0,0)');
              grad.addColorStop(0.65, wl.color);
              grad.addColorStop(1, 'rgba(255,255,255,0)');
              ctx.strokeStyle = grad;
              ctx.lineWidth = wl.w;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(xStart, wl.y);
              ctx.lineTo(xEnd, wl.y);
              ctx.stroke();
            }

            // Kinetic Paw Touchdown Sparks when hind or front paws strike the ground
            for (let s = 0; s < 5; s++) {
              const sparkPhase = ((now * 0.008 + s * 0.21) % 1);
              const sx = 540 - sparkPhase * 390;
              const sy = 435 - Math.sin(sparkPhase * Math.PI) * (18 + s * 6);
              const alpha = (1 - sparkPhase) * 0.7;
              ctx.fillStyle = s % 2 === 0
                ? `rgba(251, 191, 36, ${alpha.toFixed(2)})`
                : `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
              ctx.beginPath();
              ctx.ellipse(sx, sy, 6 * (1 - sparkPhase * 0.5), 2.2, -0.15, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          ctx.save();
          // Apply subtle spine stretch/coil around center of mass
          ctx.translate(W * 0.52, H * 0.52);
          ctx.scale(stretchX, stretchY);
          ctx.translate(-W * 0.52, -H * 0.52);

          // 1. Optional Sonic Afterimage Trail (behind the runner)
          if (
            isPlaying &&
            (smoothStyle === 'sonic_afterimage' ||
              (smoothStyle === '60fps_optical_blend' && (speedLevel === 'warp' || isCheetah))) &&
            imgPrev?.complete &&
            imgPrev.naturalWidth > 0
          ) {
            ctx.save();
            ctx.globalAlpha =
              smoothStyle === 'sonic_afterimage' ? 0.26 : isCheetah ? 0.16 : 0.14;
            ctx.filter = isCheetah
              ? 'hue-rotate(15deg) saturate(210%) brightness(1.22)'
              : 'hue-rotate(155deg) saturate(220%) brightness(1.25)';
            ctx.drawImage(imgPrev, -28, 2, W, H);
            ctx.restore();
          }

          // 2. Primary Frame A
          if (imgA?.complete && imgA.naturalWidth > 0) {
            ctx.save();
            ctx.globalAlpha =
              smoothStyle === '30fps_crisp_anime'
                ? 1
                : 1 - blendFrac * 0.42;
            ctx.drawImage(imgA, 0, 0, W, H);
            ctx.restore();
          }

          // 3. Sub-frame Optical Cross-Blend with Next Frame B
          if (
            smoothStyle !== '30fps_crisp_anime' &&
            imgB?.complete &&
            imgB.naturalWidth > 0
          ) {
            ctx.save();
            ctx.globalAlpha = blendFrac * 0.62;
            ctx.drawImage(imgB, 0, 0, W, H);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      // 4. Synchronized 60fps Sinusoidal Stride Suspension & Forward Surge Physics (Natural, unzoomed scale)
      if (wrapperRef.current) {
        if (isPlaying) {
          const strideRad = (phaseRef.current / totalFrames) * Math.PI * 2;
          const bobY = Math.sin(strideRad - 0.8) * (isCheetah ? 4.8 : 3.8);
          const surgeX = Math.cos(strideRad) * (isCheetah ? 6.8 : 4.5);
          const pitchDeg = Math.sin(strideRad - 0.4) * (isCheetah ? 1.7 : 1.25);

          wrapperRef.current.style.transform = `translate3d(${surgeX.toFixed(
            2
          )}px, ${bobY.toFixed(2)}px, 0) rotate(${pitchDeg.toFixed(2)}deg)`;
        } else {
          wrapperRef.current.style.transform = 'translate3d(0px, 0px, 0)';
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [frames, isPlaying, speedLevel, smoothStyle, isCheetah]);

  return (
    <div
      ref={wrapperRef}
      className="relative z-20 will-change-transform select-none pointer-events-none"
    >
      <canvas
        ref={canvasRef}
        width={840}
        height={510}
        className={`${className} ${filterClassName} block`}
      />
    </div>
  );
};

export const CyberTigerSpeedNav: React.FC<CyberTigerSpeedNavProps> = ({
  isLightTheme,
  pillars,
  onSelectCategory,
  defaultCharacter = 'cheetah_video_25d',
}) => {
  const [character, setCharacter] = useState<SpeedCharacterType>(defaultCharacter);
  const [sceneMode, setSceneMode] = useState<TigerSceneMode>('video_recreation_25d');
  const [speedLevel, setSpeedLevel] = useState<'normal' | 'turbo' | 'warp'>('turbo');
  const [smoothStyle, setSmoothStyle] = useState<TigerSmoothStyle>('60fps_optical_blend');
  const [transparentBgOnly, setTransparentBgOnly] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [hoveredPillarIdx, setHoveredPillarIdx] = useState<number>(0);
  const [autoPatrolTrack, setAutoPatrolTrack] = useState<boolean>(true);

  useEffect(() => {
    setCharacter(defaultCharacter);
  }, [defaultCharacter]);

  const activeFrames =
    character === 'cheetah_video_25d'
      ? CHEETAH_VIDEO_FRAMES
      : character === 'cheetah_photo_25d'
      ? CHEETAH_PHOTO_FRAMES
      : character === 'cheetah_anime_25d'
      ? CHEETAH_ANIME_FRAMES
      : TIGER_SMOOTH_FRAMES;

  const isCheetahActive =
    character === 'cheetah_video_25d' ||
    character === 'cheetah_photo_25d' ||
    character === 'cheetah_anime_25d';

  // Balanced, aerodynamic 2.5D runner sizing
  const runnerSizeClass = 'w-[235px] sm:w-[305px] md:w-[325px]';
  const duelCheetahSizeClass = 'w-[210px] sm:w-[275px]';
  const duelTigerSizeClass = 'w-[190px] sm:w-[245px]';
  const trackRunnerSizeClass = 'w-40 sm:w-48';
  const webtoonRunnerSizeClass = 'w-60 sm:w-72';

  // Smooth 60fps continuous track position for Scene 2
  const trackTigerRef = useRef<HTMLDivElement | null>(null);
  const trackPacketRef = useRef<HTMLDivElement | null>(null);
  const trackPosRef = useRef<number>(12);

  useEffect(() => {
    if (sceneMode !== 'interactive_race_track') return;
    let rafId: number;
    let lastTime = performance.now();

    const animateTrack = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      if (isPlaying) {
        if (autoPatrolTrack) {
          const speedPctPerSec =
            speedLevel === 'warp' ? 42 : speedLevel === 'turbo' ? 28 : 18;
          trackPosRef.current = (trackPosRef.current + dt * speedPctPerSec) % 88;
        } else {
          const targetPct = hoveredPillarIdx * 22 + 4;
          trackPosRef.current += (targetPct - trackPosRef.current) * Math.min(1, dt * 7.5);
        }
      }

      const runnerPct = trackPosRef.current;
      const packetPct = Math.min(86, (runnerPct + 22) % 92);

      if (trackTigerRef.current) {
        trackTigerRef.current.style.left = `${runnerPct.toFixed(2)}%`;
      }
      if (trackPacketRef.current) {
        trackPacketRef.current.style.left = `${packetPct.toFixed(2)}%`;
      }

      rafId = requestAnimationFrame(animateTrack);
    };

    rafId = requestAnimationFrame(animateTrack);
    return () => cancelAnimationFrame(rafId);
  }, [sceneMode, isPlaying, autoPatrolTrack, hoveredPillarIdx, speedLevel]);

  return (
    <div className="space-y-4">
      {/* =====================================================================
          CONTROL BAR: PILIH KARAKTER (HARIMAU / CHEETAH / DUEL) & KECEPATAN & POV ZOOM
      ===================================================================== */}
      <div
        className={`p-4 rounded-2xl border flex flex-col gap-3 transition-colors ${
          isLightTheme
            ? 'bg-white/90 border-sky-200/80 text-ryusan-dark shadow-xs'
            : 'bg-[#0b1930]/90 border-cyan-500/25 text-white'
        }`}
      >
        {/* Row 1: Character Selector (Harimau vs Cheetah Asli vs Cheetah Anime vs Duel) */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-200/70 dark:border-white/10">
          <div className="flex items-center gap-2 text-xs font-extrabold">
            <Flame className="w-4 h-4 text-ryusan-orange shrink-0" />
            <span>Pilih Karakter Pelari Kecepatan Internet:</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              {
                id: 'cheetah_video_25d',
                label: '🐆 Cheetah Siber 2.5D (Model Sprite Transparan)',
                badge: '⚡ 60 FPS · Tanpa Video',
              },
              {
                id: 'tiger_25d',
                label: '🐯 Harimau Siber 2.5D (Model Sprite Transparan)',
                badge: '⚡ 60 FPS · Tanpa Video',
              },
              {
                id: 'cheetah_anime_25d',
                label: '🐆 Cheetah Sprint 2.5D (Varian Golden)',
                badge: '120 Km/j',
              },
              {
                id: 'cheetah_photo_25d',
                label: '⚡ Cyber King Cheetah (Model 3D)',
                badge: 'Turbo Gen4',
              },
              {
                id: 'duel_tiger_cheetah',
                label: '🔥 Duel Balap: Cheetah 2.5D vs Harimau 2.5D',
                badge: 'Twin-Turbo',
              },
            ].map((ch) => {
              const active = character === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setCharacter(ch.id as SpeedCharacterType)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                    active
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white border-amber-400 shadow-md shadow-orange-500/20'
                      : isLightTheme
                      ? 'bg-slate-100 hover:bg-slate-200/80 text-slate-700 border-slate-200'
                      : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10'
                  }`}
                >
                  <span>{ch.label}</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                      active
                        ? 'bg-black/25 text-amber-100'
                        : 'bg-ryusan-blue/10 text-ryusan-blue dark:text-cyan-300'
                    }`}
                  >
                    {ch.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Scene Mode Tabs + Background / POV Zoom / Speed Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              {
                id: 'video_recreation_25d',
                label: '1. Versi 2.5D (Panah HTTP + NodeKPT)',
              },
              {
                id: 'interactive_race_track',
                label: '2. Lintasan Kejar-Kejaran 4 Layanan',
              },
              {
                id: 'anime_webtoon_cel',
                label: '3. Gaya Webtoon / Manga Action 2.5D',
              },
              {
                id: 'roar_warp_and_assets',
                label: '4. Unduh Aset PNG Transparan (Harimau & Cheetah)',
              },
            ].map((tab) => {
              const active = sceneMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSceneMode(tab.id as TigerSceneMode)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? 'bg-gradient-to-r from-ryusan-blue to-cyan-500 text-white shadow-md shadow-cyan-500/20'
                      : isLightTheme
                      ? 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
                      : 'bg-white/5 hover:bg-white/10 text-slate-300'
                  }`}
                >
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setTransparentBgOnly(!transparentBgOnly)}
              className={`px-3 py-1.5 rounded-xl font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                transparentBgOnly
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                  : isLightTheme
                  ? 'bg-slate-100 border-slate-200 text-slate-600'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {transparentBgOnly
                  ? '✓ Background Transparan'
                  : 'Panel Gelap'}
              </span>
            </button>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#071120] border border-slate-200 dark:border-white/10">
              {[
                { id: 'normal', label: '1 Gbps' },
                { id: 'turbo', label: '10 Gbps' },
                { id: 'warp', label: '100 Gbps ⚡' },
              ].map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setSpeedLevel(sp.id as 'normal' | 'turbo' | 'warp')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition-all cursor-pointer ${
                    speedLevel === sp.id
                      ? 'bg-ryusan-orange text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-ryusan-blue'
                  }`}
                >
                  {sp.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              className="p-2 rounded-xl bg-ryusan-blue/10 text-ryusan-blue hover:bg-ryusan-blue hover:text-white transition-colors cursor-pointer"
              title={isPlaying ? 'Jeda Animasi' : 'Putar Animasi'}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Row 3: Smooth Motion Engine Selector */}
        <div className="pt-2.5 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono font-bold text-emerald-600 dark:text-emerald-400">
              <Gauge className="w-3.5 h-3.5" />
              <span>Engine Gerak 60 FPS (14-Frame Seamless Loop):</span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              {
                id: '60fps_optical_blend',
                label: '✨ Ultra-Smooth 60 FPS (Optical Blend + Suspension)',
              },
              {
                id: '30fps_crisp_anime',
                label: '🎯 Crisp Anime 24/30 FPS (Tajam Tanpa Blur)',
              },
              {
                id: 'sonic_afterimage',
                label: '⚡ Sonic Mirage Trail (Bayangan Kecepatan)',
              },
            ].map((mode) => {
              const active = smoothStyle === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setSmoothStyle(mode.id as TigerSmoothStyle)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-500 text-slate-950 shadow-xs'
                      : isLightTheme
                      ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* =====================================================================
          SCENE 1: VERSI VIDEO 2.5D (HARIMAU / CHEETAH MENGEJAR PANAH HTTP & NODEKPT)
      ===================================================================== */}
      {sceneMode === 'video_recreation_25d' && (
        <div className="space-y-4">
          <div
            className={`relative rounded-3xl overflow-hidden transition-all min-h-[300px] sm:min-h-[340px] flex flex-col justify-between p-6 sm:p-8 ${
              transparentBgOnly
                ? 'bg-transparent border-2 border-dashed border-cyan-500/30'
                : 'bg-gradient-to-r from-[#061224] via-[#0b2140] to-[#07152a] border border-cyan-500/30 text-white shadow-2xl'
            }`}
          >
            {/* 1. ANIME / MANGA SPEED LINES OVERLAY */}
            <svg
              viewBox="0 0 1200 400"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
            >
              <defs>
                <linearGradient id="speedCyan" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#00f2fe" stopOpacity="0" />
                  <stop offset="50%" stopColor="#00f2fe" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#4facfe" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="speedGreen" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0" />
                  <stop offset="60%" stopColor="#34d399" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#a7f3d0" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="speedOrange" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#f97316" stopOpacity="0" />
                  <stop offset="60%" stopColor="#fb923c" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
                </linearGradient>
              </defs>

              <g
                stroke={transparentBgOnly && isLightTheme ? '#0284c7' : '#38bdf8'}
                strokeOpacity="0.22"
                strokeWidth="2"
              >
                <line x1="0" y1="20" x2="260" y2="140" />
                <line x1="0" y1="80" x2="220" y2="165" />
                <line x1="0" y1="320" x2="250" y2="230" />
                <line x1="0" y1="380" x2="290" y2="250" />
                <line x1="1200" y1="30" x2="920" y2="140" />
                <line x1="1200" y1="100" x2="960" y2="175" />
                <line x1="1200" y1="310" x2="940" y2="225" />
                <line x1="1200" y1="375" x2="900" y2="250" />
              </g>

              <g
                stroke="#06b6d4"
                strokeWidth="1.5"
                strokeDasharray="6 4"
                opacity="0.55"
              >
                <line x1="140" y1="260" x2="390" y2="210" />
                <line x1="390" y1="210" x2="680" y2="275" />
                <line x1="680" y1="275" x2="980" y2="195" />
                <line x1="390" y1="210" x2="760" y2="120" />
              </g>

              <g className={isPlaying ? 'animate-pulse' : ''}>
                <path
                  d="M 120 230 Q 480 120 960 95"
                  fill="none"
                  stroke="url(#speedCyan)"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <polygon points="960,82 995,95 960,108" fill="#38bdf8" />

                <path
                  d="M 180 280 Q 560 250 1030 215"
                  fill="none"
                  stroke="url(#speedGreen)"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <polygon points="1030,202 1065,215 1030,228" fill="#34d399" />

                <path
                  d="M 240 165 Q 620 155 1080 145"
                  fill="none"
                  stroke="url(#speedOrange)"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <polygon points="1080,133 1112,145 1080,157" fill="#fb923c" />
              </g>
            </svg>

            {/* 2. FLOATING HTTP / NODEKPT PACKETS & DASHBOARD HUD */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-ryusan-orange">
                  <Zap className="w-4 h-4 fill-current animate-bounce" />
                  <span>
                    {character === 'duel_tiger_cheetah'
                      ? 'DUEL KECEPATAN: CHEETAH VS HARIMAU 2.5D · SPRITE TRANSPARAN RINGAN (TANPA VIDEO)'
                      : isCheetahActive
                      ? 'MODEL CHEETAH 2.5D TRANSPARAN · 14-FRAME SEAMLESS 60 FPS (TANPA VIDEO BERAT)'
                      : 'MODEL HARIMAU 2.5D TRANSPARAN · 14-FRAME SEAMLESS 60 FPS (TANPA VIDEO BERAT)'}
                  </span>
                </div>
                <h3
                  className={`text-xl sm:text-3xl font-black tracking-tight ${
                    transparentBgOnly && isLightTheme ? 'text-ryusan-dark' : 'text-white'
                  }`}
                >
                  Rasakan Kecepatan Internet{' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-ryusan-blue via-cyan-400 to-emerald-400">
                    {isCheetahActive ? 'Secepat Cheetah 10 Gbps' : 'Super Cepat 10 Gbps'}
                  </span>
                </h3>
                <p
                  className={`text-xs sm:text-sm ${
                    transparentBgOnly && isLightTheme ? 'text-ryusan-gray' : 'text-slate-300'
                  }`}
                >
                  Navigasi layanan <strong>NodeKPT.com</strong> siap membantu Anda — Cloud VPS, Bare Metal, Dedicated &amp; Proxy selalu cepat dan andal.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                <div className="px-3 py-1.5 rounded-xl bg-sky-500/15 border border-sky-400/40 text-sky-600 dark:text-cyan-300 font-extrabold flex items-center gap-1.5 shadow-sm animate-bounce-soft">
                  <span>HTTP/3</span>
                  <span className="text-emerald-500">»»»</span>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-600 dark:text-emerald-300 font-extrabold flex items-center gap-1.5 shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>NODEKPT 0.8ms</span>
                </div>
              </div>
            </div>

            {/* 3. CENTER STAGE: 60FPS SMOOTH TRANSPARENT 2.5D RUNNER (TIGER / CHEETAH / DUEL) */}
            <div className="relative z-20 my-2 flex flex-col lg:flex-row items-center justify-between gap-6">
              {/* Left Floating Mini nodekpt.com Dashboard Card */}
              <div
                className={`hidden sm:block p-3.5 rounded-2xl border backdrop-blur-md w-60 shrink-0 transform -rotate-2 transition-transform hover:rotate-0 ${
                  isLightTheme && transparentBgOnly
                    ? 'bg-slate-900/90 border-cyan-500/40 text-white shadow-xl'
                    : 'bg-[#071224]/90 border-cyan-400/40 text-white shadow-xl'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-cyan-300 border-b border-white/10 pb-1.5 mb-2">
                  <span>🌐 https://nodekpt.com</span>
                  <span className="text-emerald-400">● 10 Gbps</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-center font-mono">
                  <div className="p-2 rounded-lg bg-white/5">
                    <div className="text-[9px] text-slate-400">SPEEDTEST</div>
                    <div className="text-xs font-black text-emerald-400">9.84 Gbps</div>
                  </div>
                  <div className="p-2 rounded-lg bg-white/5">
                    <div className="text-[9px] text-slate-400">NVMe IOPS</div>
                    <div className="text-xs font-black text-amber-300">7.4 GB/s</div>
                  </div>
                </div>
              </div>

              {/* Center Animated 2.5D Transparent Runner(s) with Generous Wide POV Framing */}
              <div className="relative flex-1 flex items-center justify-center min-h-[220px] sm:min-h-[260px] w-full py-4 px-2">
                <div className="absolute w-72 h-36 bg-gradient-to-r from-cyan-400/20 via-amber-400/15 to-emerald-500/20 rounded-full blur-2xl pointer-events-none" />

                <div className="absolute left-1 sm:left-4 top-1 px-2.5 py-1 rounded-full bg-[#091e3a]/90 border border-cyan-400/80 text-cyan-300 font-mono text-[10px] font-bold shadow-lg flex items-center gap-1.5 animate-float z-30">
                  <span className="w-2 h-2 rounded-full bg-cyan-400" />
                  <span>NODEKPT · CLOUD VPS</span>
                </div>

                <div className="absolute right-1 sm:right-4 top-1 px-3 py-1 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-mono text-xs font-black shadow-lg flex items-center gap-1 animate-pulse z-30">
                  <span>HTTP »» 10 GBPS</span>
                  <ArrowRight className="w-3.5 h-3.5 stroke-[3]" />
                </div>

                <div className="absolute right-4 sm:right-10 bottom-0 px-2.5 py-1 rounded-full bg-[#091e3a]/90 border border-emerald-400/80 text-emerald-300 font-mono text-[10px] font-bold shadow-lg flex items-center gap-1.5 z-30">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>NODEKPT · PROXY &amp; BARE METAL</span>
                </div>

                {character === 'duel_tiger_cheetah' ? (
                  <div className="relative flex items-center justify-center">
                    {/* Back Runner: Tiger 2.5D */}
                    <div className="-mr-20 sm:-mr-28 -mt-6 opacity-95 scale-90">
                      <SmoothRunnerCanvas
                        frames={TIGER_SMOOTH_FRAMES}
                        isPlaying={isPlaying}
                        speedLevel={speedLevel}
                        smoothStyle={smoothStyle}
                        phaseOffset={5}
                        className={duelTigerSizeClass}
                        filterClassName="drop-shadow-[0_10px_24px_rgba(6,182,212,0.4)]"
                      />
                    </div>
                    {/* Front Lead Runner: Cheetah 2.5D */}
                    <div className="mt-4 z-30">
                      <SmoothRunnerCanvas
                        frames={CHEETAH_ANIME_FRAMES}
                        isPlaying={isPlaying}
                        speedLevel={speedLevel}
                        smoothStyle={smoothStyle}
                        isCheetah={true}
                        phaseOffset={0}
                        className={duelCheetahSizeClass}
                        filterClassName="drop-shadow-[0_14px_28px_rgba(245,158,11,0.45)]"
                      />
                    </div>
                  </div>
                ) : (
                  <SmoothRunnerCanvas
                    frames={activeFrames}
                    isPlaying={isPlaying}
                    speedLevel={speedLevel}
                    smoothStyle={smoothStyle}
                    isCheetah={isCheetahActive}
                    className={runnerSizeClass}
                    filterClassName={
                      isCheetahActive
                        ? 'drop-shadow-[0_14px_28px_rgba(245,158,11,0.42)]'
                        : 'drop-shadow-[0_14px_28px_rgba(0,210,255,0.38)]'
                    }
                  />
                )}
              </div>
            </div>

            {/* 4. INTEGRATED 4 SERVICE NAVIGATION PILLARS */}
            <div className="relative z-20 grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3">
              {pillars.map((pillar, idx) => (
                <div
                  key={pillar.id}
                  onClick={() => onSelectCategory(pillar.filterKey)}
                  onMouseEnter={() => setHoveredPillarIdx(idx)}
                  className={`p-4 rounded-2xl border backdrop-blur-md cursor-pointer transition-all hover:-translate-y-1 flex flex-col justify-between group ${
                    transparentBgOnly
                      ? isLightTheme
                        ? 'bg-white/95 border-slate-200/90 hover:border-ryusan-blue text-ryusan-dark shadow-md'
                        : 'bg-[#0f2341]/95 border-white/15 hover:border-cyan-400 text-white shadow-xl'
                      : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[10px] font-mono font-bold text-ryusan-orange uppercase">
                        {pillar.badge}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-cyan-400 group-hover:translate-x-1 transition-transform" />
                    </div>
                    <h4 className="text-base font-extrabold">{pillar.title}</h4>
                    <p
                      className={`text-xs mt-0.5 line-clamp-1 ${
                        transparentBgOnly && isLightTheme ? 'text-slate-500' : 'text-slate-300'
                      }`}
                    >
                      {pillar.desc}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-200/40 dark:border-white/10 flex items-baseline justify-between text-xs">
                    <div>
                      <span className="opacity-70">{pillar.pricePrefix} </span>
                      <span className="font-extrabold font-mono text-ryusan-blue dark:text-cyan-300">
                        {pillar.priceMain}
                      </span>
                      <span className="opacity-70">{pillar.priceUnit}</span>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-500 font-bold">
                      {pillar.hourlyPrice}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SCENE 2: LINTASAN BALAP INTERAKTIF DI ATAS 4 KATEGORI LAYANAN
      ===================================================================== */}
      {sceneMode === 'interactive_race_track' && (
        <div className="space-y-2">
          <div className="relative h-44 sm:h-52 overflow-hidden rounded-3xl border border-dashed border-cyan-500/35 flex items-center px-6">
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 space-y-3 pointer-events-none opacity-60">
              <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-cyan-400 to-emerald-400" />
              <div className="h-1 w-full bg-gradient-to-r from-transparent via-ryusan-orange to-cyan-400" />
              <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-emerald-400 to-sky-400" />
            </div>

            <div
              ref={trackPacketRef}
              className="absolute top-1/2 -translate-y-1/2 z-10 will-change-transform"
              style={{ left: '34%' }}
            >
              <div className="px-3.5 py-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-mono text-xs font-black shadow-[0_0_25px_rgba(6,182,212,0.8)] flex items-center gap-1.5">
                <Zap className="w-4 h-4 fill-current" />
                <span>
                  PAKET {pillars[hoveredPillarIdx]?.title.toUpperCase()} · 10 GBPS
                </span>
                <ArrowRight className="w-4 h-4 stroke-[3]" />
              </div>
            </div>

            <div
              ref={trackTigerRef}
              className="absolute top-1/2 -translate-y-1/2 z-20 pointer-events-none will-change-transform"
              style={{ left: '12%' }}
            >
              <SmoothRunnerCanvas
                frames={activeFrames}
                isPlaying={isPlaying}
                speedLevel={speedLevel}
                smoothStyle={smoothStyle}
                isCheetah={isCheetahActive}
                className={trackRunnerSizeClass}
                filterClassName="drop-shadow-[0_10px_22px_rgba(249,115,22,0.42)]"
              />
            </div>

            <div className="absolute top-3 inset-x-4 flex flex-wrap items-center justify-between gap-2 z-30">
              <span className="text-[11px] font-mono font-bold text-ryusan-blue dark:text-cyan-300">
                💡{' '}
                {autoPatrolTrack
                  ? `Mode Auto-Sprint 60fps: ${
                      isCheetahActive ? 'Cheetah' : 'Harimau'
                    } berlari mulus mengejar paket melintasi 4 layanan!`
                  : 'Mode Kejar Kursor: Arahkan mouse ke salah satu layanan di bawah!'}
              </span>
              <button
                type="button"
                onClick={() => setAutoPatrolTrack(!autoPatrolTrack)}
                className="px-3 py-1 rounded-xl bg-ryusan-blue text-white text-[11px] font-mono font-bold shadow-xs cursor-pointer hover:bg-cyan-500 transition-colors"
              >
                {autoPatrolTrack
                  ? 'Ganti ke Mode Kejar Hover Mouse'
                  : 'Ganti ke Mode Auto-Sprint 60fps'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {pillars.map((pillar, idx) => {
              const isTargeted = hoveredPillarIdx === idx;
              return (
                <div
                  key={pillar.id}
                  onMouseEnter={() => setHoveredPillarIdx(idx)}
                  onClick={() => onSelectCategory(pillar.filterKey)}
                  className={`p-5 rounded-3xl border cursor-pointer transition-all ${
                    isTargeted
                      ? 'bg-gradient-to-br from-ryusan-blue to-ryusan-blue-dark text-white border-cyan-300 shadow-xl -translate-y-1'
                      : isLightTheme
                      ? 'bg-white border-slate-200 text-ryusan-dark hover:border-ryusan-blue'
                      : 'bg-[#0f2341] border-white/10 text-white hover:border-cyan-400'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`text-[10px] font-mono font-bold ${
                        isTargeted ? 'text-amber-300' : 'text-ryusan-orange'
                      }`}
                    >
                      0{idx + 1} · {pillar.stocks}
                    </span>
                    <Zap
                      className={`w-4 h-4 ${
                        isTargeted ? 'text-amber-300 animate-bounce' : 'text-slate-400'
                      }`}
                    />
                  </div>
                  <h4 className="text-lg font-extrabold">{pillar.title}</h4>
                  <p
                    className={`text-xs mt-1 leading-relaxed ${
                      isTargeted ? 'text-blue-100' : 'opacity-75'
                    }`}
                  >
                    {pillar.desc}
                  </p>
                  <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs font-mono">
                    <span className="font-extrabold text-sm">
                      {pillar.priceMain}
                      {pillar.priceUnit}
                    </span>
                    <span>{pillar.hourlyPrice}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          SCENE 3: ANIME / WEBTOON 2.5D ACTION PANEL (DENGAN EFEK KOMIK KECEPATAN)
      ===================================================================== */}
      {sceneMode === 'anime_webtoon_cel' && (
        <div
          className={`p-6 sm:p-8 rounded-3xl border-2 relative overflow-hidden ${
            transparentBgOnly
              ? 'bg-transparent border-ryusan-dark/20 dark:border-white/20'
              : 'bg-[#091326] border-cyan-400/50 text-white'
          }`}
        >
          <div className="grid lg:grid-cols-12 gap-6 items-center relative z-10">
            <div className="lg:col-span-6 relative flex items-center justify-center min-h-[240px]">
              <div className="absolute inset-2 rounded-3xl border-2 border-cyan-400/40 transform -skew-x-6 pointer-events-none" />

              <div className="absolute -top-1 left-4 z-30 px-3 py-1 rounded-xl bg-amber-400 text-slate-950 font-black text-xs italic tracking-wider transform -rotate-3 shadow-md">
                ⚡ {isCheetahActive ? 'CHEETAH SONIC SPRINT!! 120 KM/H!' : 'SONIC INTERNET SPEED!! 10 GBPS!'}
              </div>

              <SmoothRunnerCanvas
                frames={activeFrames}
                isPlaying={isPlaying}
                speedLevel={speedLevel}
                smoothStyle={smoothStyle}
                isCheetah={isCheetahActive}
                className={webtoonRunnerSizeClass}
                filterClassName="contrast-125 saturate-150 drop-shadow-[6px_8px_0px_rgba(2,132,199,0.55)]"
              />

              <div className="absolute bottom-1 right-4 z-30 px-3 py-1 rounded-xl bg-cyan-400 text-slate-950 font-mono font-black text-xs transform rotate-2 shadow-md">
                HTTP/3 · PING 0.8ms »»
              </div>
            </div>

            <div className="lg:col-span-6 grid sm:grid-cols-2 gap-3">
              {pillars.map((pillar) => (
                <div
                  key={pillar.id}
                  onClick={() => onSelectCategory(pillar.filterKey)}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition-transform hover:-translate-y-1 ${
                    isLightTheme && transparentBgOnly
                      ? 'bg-white border-slate-900 shadow-[4px_4px_0px_#0f172a] text-ryusan-dark'
                      : 'bg-[#0f2341] border-cyan-400/60 shadow-[4px_4px_0px_#06b6d4] text-white'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono font-bold text-ryusan-orange">
                    <span>{pillar.badge}</span>
                    <span>{pillar.hourlyPrice}</span>
                  </div>
                  <h4 className="text-base font-black mt-1">{pillar.title}</h4>
                  <p className="text-xs opacity-80 mt-0.5 line-clamp-2">{pillar.desc}</p>
                  <div className="mt-3 pt-2 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-xs font-extrabold">
                    <span className="text-ryusan-blue dark:text-cyan-300">
                      {pillar.pricePrefix} {pillar.priceMain}
                      {pillar.priceUnit}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SCENE 4: UNDUH ASET PNG/WEBP TRANSPARAN (CHEETAH & HARIMAU 2.5D)
      ===================================================================== */}
      {sceneMode === 'roar_warp_and_assets' && (
        <div
          className={`p-6 sm:p-8 rounded-3xl border space-y-6 ${
            isLightTheme
              ? 'bg-white border-slate-200 text-ryusan-dark'
              : 'bg-[#0f2341] border-white/10 text-white'
          }`}
        >
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            {/* Left 5 Cols: Transparent Cutout Showcase (Video Cheetah + Front Roar) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="relative flex flex-col items-center justify-center p-5 rounded-3xl bg-gradient-to-br from-[#061326] via-[#0b2548] to-[#050e1c] overflow-hidden min-h-[240px] border border-amber-400/40">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.32)_0%,transparent_70%)] animate-pulse" />
                <img
                  src="/assets/tiger-speed/cheetah-video-04.webp"
                  alt="Cheetah 2.5D Sprite Transparan Airborne Leap"
                  className="relative z-10 w-68 h-48 object-contain drop-shadow-[0_14px_30px_rgba(245,158,11,0.55)]"
                />
                <div className="relative z-20 mt-2 flex items-center justify-between w-full px-3 py-1.5 rounded-xl bg-black/65 backdrop-blur-md border border-amber-400/30 text-xs font-mono text-amber-300 font-bold">
                  <span>🐆 CHEETAH 2.5D CUTOUT MURNI (TANPA BACKGROUND)</span>
                  <a
                    href="/assets/tiger-speed/cheetah-video-04.png"
                    download="nodekpt-cheetah-25d-transparent.png"
                    className="text-cyan-300 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh PNG</span>
                  </a>
                </div>
              </div>

              <div className="relative flex flex-col items-center justify-center p-4 rounded-3xl bg-gradient-to-br from-[#061326] via-[#0b2548] to-[#050e1c] overflow-hidden min-h-[190px] border border-cyan-400/30">
                <img
                  src="/assets/tiger-speed/cheetah-video-08.webp"
                  alt="Cheetah 2.5D Langkah Ekstensi Penuh"
                  className="relative z-10 w-60 h-44 object-contain drop-shadow-[0_12px_28px_rgba(56,189,248,0.55)]"
                />
                <div className="relative z-20 mt-1 flex items-center justify-between w-full px-3 py-1.5 rounded-xl bg-black/65 backdrop-blur-md border border-cyan-400/30 text-[11px] font-mono text-cyan-300 font-bold">
                  <span>🐆 POSE SPRINT PENUH 10 GBPS (~32KB WEBP)</span>
                  <a
                    href="/assets/tiger-speed/cheetah-video-08.png"
                    download="nodekpt-cheetah-sprint-transparent.png"
                    className="text-amber-300 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>PNG</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Right 7 Cols: Transparent Sprite Pack Preview & Download */}
            <div className="lg:col-span-7 space-y-4">
              <div>
                <div className="text-xs font-bold text-ryusan-orange uppercase tracking-wider">
                  Koleksi Aset Karakter 2.5D Transparan (Cheetah &amp; Harimau)
                </div>
                <h3 className="text-xl font-extrabold mt-0.5">
                  Model Karakter Murni Tanpa Background &amp; Tanpa Tag Video
                </h3>
                <p className="text-xs opacity-80 mt-1">
                  Sama persis seperti model <strong>Harimau 2.5D</strong>, karakter <strong>Cheetah 2.5D</strong> telah diisolasi 100% hanya tubuh hewannya saja (tanpa latar belakang/kotak video) dalam format sprite WebP super ringan (~29KB/frame) yang dirender pada Canvas 60 FPS.
                </p>
              </div>

              {/* Cheetah Video Pose Pack */}
              <div className="space-y-2">
                <div className="text-xs font-mono font-bold text-cyan-400">
                  ⚡ 6 Pose Karakter Cheetah 2.5D Transparan:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {CHEETAH_VIDEO_DOWNLOAD_POSES.map((pose, i) => (
                    <div
                      key={pose.url}
                      className={`p-2.5 rounded-2xl border flex flex-col items-center justify-between gap-1.5 transition-all hover:border-amber-400/50 ${
                        isLightTheme
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-[#0a1628] border-white/10'
                      }`}
                    >
                      <img
                        src={pose.url}
                        alt={`Cheetah Video ${i + 1}`}
                        className="h-16 w-auto object-contain"
                      />
                      <div className="w-full flex items-center justify-between text-[10px] font-mono pt-1.5 border-t border-slate-200/60 dark:border-white/10">
                        <span className="truncate mr-1 text-[10px]">{pose.name}</span>
                        <a
                          href={pose.url.replace('.webp', '.png')}
                          download={`nodekpt-cheetah-video-pose-${i + 1}.png`}
                          className="text-amber-500 dark:text-amber-300 font-bold hover:underline flex items-center gap-0.5 shrink-0"
                        >
                          <Download className="w-3 h-3" />
                          <span>PNG</span>
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tiger Poses Row */}
              <div className="space-y-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                <div className="text-xs font-mono font-bold text-slate-400">
                  🐯 Pose Pelari Harimau Siber (Original):
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {TIGER_DOWNLOAD_POSES.map((frameUrl, i) => (
                    <div
                      key={frameUrl}
                      className={`p-2 rounded-xl border flex flex-col items-center justify-between gap-1 ${
                        isLightTheme
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-[#0a1628] border-white/10'
                      }`}
                    >
                      <img
                        src={frameUrl}
                        alt={`Pose Harimau ${i + 1}`}
                        className="h-12 w-auto object-contain"
                      />
                      <a
                        href={frameUrl.replace('.webp', '.png')}
                        download={`nodekpt-tiger-pose-${i + 1}.png`}
                        className="text-[9px] font-mono text-ryusan-blue dark:text-cyan-300 font-bold hover:underline"
                      >
                        PNG
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
