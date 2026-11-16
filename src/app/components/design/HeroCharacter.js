'use client';

import { useEffect, useState } from 'react';
import CharacterArt from './CharacterArt';
import { characterAt, nextCharacterDelay } from '../../lib/characterRotation';
import s from './design.module.css';

function Illustration({ character, id }) {
  const [failed, setFailed] = useState(false);
  if (!character?.url || failed) return <CharacterArt character={character?.url ? 'raka' : id} />;
  // Uploaded images are decoded and re-encoded by the authenticated upload API.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={s.characterImage} src={character.url} width="420" height="420" alt="" fetchPriority="high" onError={() => setFailed(true)} />;
}

export default function HeroCharacter({ config }) {
  const [clock, setClock] = useState(null);
  const enabled = config.characterRotation?.enabled;
  const interval = config.characterRotation?.interval;
  const unit = config.characterRotation?.unit;
  useEffect(() => {
    if (!enabled) return;
    let timer;
    const sync = () => {
      clearTimeout(timer);
      const now = Date.now(); setClock(now);
      timer = setTimeout(sync, nextCharacterDelay({ interval, unit }, now));
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pageshow', sync);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', sync); window.removeEventListener('pageshow', sync); };
  }, [enabled, interval, unit]);
  // SSR and first hydration agree; the browser then selects the current slot.
  const id = characterAt(config, clock);
  const character = config.characters?.find(c => c.id === id);
  return <div className={s.characterFrame} data-hero-character={id}>
    <Illustration key={id} character={character} id={id} />
  </div>;
}
