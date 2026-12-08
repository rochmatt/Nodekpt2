// Production adaptation of the pinned upstream animation. Keep original TSX intact.
module.exports = function adaptTiger(source) {
  const replace = (from, to) => {
    if (!source.includes(from)) throw Error('Tiger source boundary changed: ' + from.slice(0, 75));
    source = source.replace(from, to);
  };
  replace("import React, { useState, useEffect, useRef } from 'react';", "import React, { useState, useEffect, useRef } from 'react';\nimport { useTranslations } from 'next-intl';");
  // Wait for decoded frames, then draw once while paused instead of spinning a RAF loop.
  const preload = source.indexOf('  // Preload all 14 seamless stride frames into memory whenever frame set changes');
  const preloadEnd = source.indexOf('  // 60fps requestAnimationFrame loop', preload);
  if (preload < 0 || preloadEnd < preload) throw Error('Tiger preload boundary changed');
  source = source.slice(0, preload) + `  const [framesReady, setFramesReady] = useState(false);
  useEffect(() => {
    let isMounted = true;
    setFramesReady(false);
    Promise.all(frames.map(async (src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
      try { await img.decode(); } catch { /* Other decoded frames can still render. */ }
      return img;
    })).then(decoded => {
      if (!isMounted) return;
      imagesRef.current = decoded;
      setFramesReady(true);
    });
    return () => { isMounted = false; };
  }, [frames]);

` + source.slice(preloadEnd);
  replace('    let rafId: number;', '    if (!framesReady) return;\n    let rafId: number;');
  replace('      rafId = requestAnimationFrame(render);', '      if (isPlaying) rafId = requestAnimationFrame(render);');
  replace('  }, [frames, isPlaying, speedLevel, smoothStyle, isCheetah]);', '  }, [frames, framesReady, isPlaying, speedLevel, smoothStyle, isCheetah]);');
  replace('        ref={canvasRef}', '        aria-hidden="true"\n        ref={canvasRef}');
  replace('  const [character, setCharacter]', "  const t = useTranslations('animalNavigation');\n  const rootRef = useRef<HTMLDivElement | null>(null);\n  const [visible, setVisible] = useState(false);\n  const [character, setCharacter]");
  replace('  const [isPlaying, setIsPlaying] = useState<boolean>(true);', `  const [requestedPlaying, setIsPlaying] = useState<boolean>(true);
  const isPlaying = requestedPlaying && visible;
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const respectMotion = () => { if (reduced.matches) setIsPlaying(false); };
    respectMotion();
    reduced.addEventListener('change', respectMotion);
    let intersects = false;
    const sync = () => setVisible(intersects && !document.hidden);
    const observer = new IntersectionObserver(entries => { intersects = entries[0]?.isIntersecting ?? false; sync(); });
    if (rootRef.current) observer.observe(rootRef.current);
    document.addEventListener('visibilitychange', sync);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', sync); reduced.removeEventListener('change', respectMotion); };
  }, []);`);
  replace("    if (sceneMode !== 'interactive_race_track') return;", "    if (sceneMode !== 'interactive_race_track' || !isPlaying) return;");
  const controls = source.indexOf('      {/* =====================================================================', source.indexOf('export const CyberTigerSpeedNav'));
  const scene1 = source.indexOf("      {sceneMode === 'video_recreation_25d'", controls);
  if (controls < 0 || scene1 < controls) throw Error('Tiger controls boundary changed');
  source = source.slice(0, controls) + `      <div className="animal-controls">
        <label>{t('character')}<select value={character} onChange={e => setCharacter(e.target.value as SpeedCharacterType)}>
          {['tiger_25d', 'cheetah_video_25d', 'cheetah_photo_25d', 'cheetah_anime_25d', 'duel_tiger_cheetah'].map(id => <option key={id} value={id}>{t(id)}</option>)}
        </select></label>
        <label>{t('scene')}<select value={sceneMode} onChange={e => setSceneMode(e.target.value as TigerSceneMode)}>
          {['video_recreation_25d', 'interactive_race_track', 'anime_webtoon_cel'].map(id => <option key={id} value={id}>{t(id)}</option>)}
        </select></label>
        <label>{t('pace')}<select value={speedLevel} onChange={e => setSpeedLevel(e.target.value as 'normal' | 'turbo' | 'warp')}>
          {['normal', 'turbo', 'warp'].map(id => <option key={id} value={id}>{t(id)}</option>)}
        </select></label>
        <button type="button" data-animal-pause aria-pressed={!requestedPlaying} onClick={() => setIsPlaying(p => !p)}>{requestedPlaying ? <Pause size={16}/> : <Play size={16}/>} {t(requestedPlaying ? 'pause' : 'play')}</button>
      </div>
      <p className="animal-notice">{t('illustration')}</p>
` + source.slice(scene1);
  const downloads = source.indexOf('      {/* =====================================================================\n          SCENE 4:');
  if (downloads < 0) throw Error('Tiger download section boundary changed');
  source = source.slice(0, downloads) + '    </div>\n  );\n};\n';
  // Remove the demonstration telemetry panel entirely.
  const panel = source.indexOf('              {/* Left Floating Mini nodekpt.com Dashboard Card */}');
  const runner = source.indexOf('              {/* Center Animated 2.5D Transparent Runner(s) with Generous Wide POV Framing */}', panel);
  if (panel < 0 || runner < panel) throw Error('Tiger telemetry boundary changed');
  source = source.slice(0, panel) + source.slice(runner);
  replace('    <div className="space-y-4">\n      <div className="animal-controls">', '    <div ref={rootRef} className="animal-navigation space-y-4" data-animal-playing={isPlaying} data-animal-character={character}>\n      <div className="animal-controls">');
  const replacements = {
    "'DUEL KECEPATAN: CHEETAH VS HARIMAU 2.5D · SPRITE TRANSPARAN RINGAN (TANPA VIDEO)'": "t('duel_tiger_cheetah')",
    "'MODEL CHEETAH 2.5D TRANSPARAN · 14-FRAME SEAMLESS 60 FPS (TANPA VIDEO BERAT)'": "t(character)",
    "'MODEL HARIMAU 2.5D TRANSPARAN · 14-FRAME SEAMLESS 60 FPS (TANPA VIDEO BERAT)'": "t('tiger_25d')",
    "Rasakan Kecepatan Internet{' '}": "{t('heading')}{' '}",
    "{isCheetahActive ? 'Secepat Cheetah 10 Gbps' : 'Super Cepat 10 Gbps'}": "{t('headingAccent')}",
    'Navigasi layanan <strong>NodeKPT.com</strong> siap membantu Anda — Cloud VPS, Bare Metal, Dedicated &amp; Proxy selalu cepat dan andal.': "{t('description')}",
    '<span>HTTP/3</span>': '<span>HTTP</span>',
    '<span>NODEKPT 0.8ms</span>': '<span>NODEKPT</span>',
    '<span>HTTP »» 10 GBPS</span>': '<span>HTTP »» NODEKPT</span>',
    "PAKET {pillars[hoveredPillarIdx]?.title.toUpperCase()} · 10 GBPS": "{pillars[hoveredPillarIdx]?.title.toUpperCase()}",
    "`Mode Auto-Sprint 60fps: ${\n                      isCheetahActive ? 'Cheetah' : 'Harimau'\n                    } berlari mulus mengejar paket melintasi 4 layanan!`": "t('autoTrack')",
    "'Mode Kejar Kursor: Arahkan mouse ke salah satu layanan di bawah!'": "t('hoverTrack')",
    "'Ganti ke Mode Kejar Hover Mouse'": "t('followPointer')",
    "'Ganti ke Mode Auto-Sprint 60fps'": "t('autoRun')",
    "{isCheetahActive ? 'CHEETAH SONIC SPRINT!! 120 KM/H!' : 'SONIC INTERNET SPEED!! 10 GBPS!'}": "{t(isCheetahActive ? 'cheetah_anime_25d' : 'tiger_25d')}",
    'HTTP/3 · PING 0.8ms »»': 'HTTP · NODEKPT »»',
  };
  for (const [from, to] of Object.entries(replacements)) replace(from, to);
  // Existing Cheetah frame names also changed upstream; bypass old browser/CDN copies.
  source = source.replaceAll('.webp`', '.webp?v=7a81e59`');
  // All three service-card layouts are keyboard-accessible destinations.
  source = source.replaceAll('onClick={() => onSelectCategory(pillar.filterKey)}', `role="link" tabIndex={0} data-service-hub-destination={pillar.href}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onSelectCategory(pillar.filterKey); } }}
                  onFocus={() => setHoveredPillarIdx(pillars.indexOf(pillar))}
                  onClick={() => onSelectCategory(pillar.filterKey)}`);
  return source;
};
