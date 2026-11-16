'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Trash2, Upload } from 'lucide-react';
import CharacterArt from './CharacterArt';
import { api } from '../../lib/api';
import s from '../../admin/site-design/studio.module.css';

export default function CharacterControls({ config, defaults, limit, disabled, onChange, run }) {
  const t = useTranslations('siteDesign');
  const [name, setName] = useState('');
  const characters = config.characters;
  const rotation = config.characterRotation;
  const label = c => c.url ? c.name : t(`option_character_${c.id}`);
  const changeRotation = patch => onChange({ characterRotation: { ...rotation, ...patch } });
  function remove(id) {
    const remaining = characters.filter(c => c.id !== id);
    const characterIds = rotation.characterIds.filter(c => c !== id);
    onChange({ characters: remaining, character: config.character === id ? remaining[0].id : config.character,
      characterRotation: { ...rotation, characterIds, enabled: rotation.enabled && characterIds.length >= 2 } });
  }
  async function upload(file) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) throw new Error(t('characterFileTooLarge'));
    const form = new FormData(); form.append('file', file); form.append('name', name.trim() || file.name.replace(/\.[^.]+$/, '').slice(0, 60));
    const result = await api.post('/api/admin/site-design/character-image', form);
    onChange({ characters: [...characters, result.character], character: result.character.id });
    setName('');
  }
  return <div className={s.characterControls}>
    <label className={s.field}><span>{t('character')}</span><select value={config.character} disabled={disabled} onChange={e => onChange({ character: e.target.value })}>
      {characters.map(c => <option key={c.id} value={c.id}>{label(c)}</option>)}
    </select><small className={s.hint}>{t('characterStillHelp')}</small></label>
    <label className={s.toggle}><span>{t('characterAutoSwitch')}</span><input type="checkbox" checked={rotation.enabled} disabled={disabled || rotation.characterIds.length < 2} onChange={e => changeRotation({ enabled: e.target.checked })} /></label>
    {rotation.enabled && <>
      <div className={s.intervalFields}>
        <label className={s.field}><span>{t('characterInterval')}</span><input type="number" min="1" max="1440" step="1" value={rotation.interval} disabled={disabled} onChange={e => {
          const value = e.target.value === '' ? '' : Number(e.target.value);
          changeRotation({ interval: value });
        }} /></label>
        <label className={s.field}><span>{t('characterIntervalUnit')}</span><select value={rotation.unit} disabled={disabled} onChange={e => changeRotation({ unit: e.target.value })}>
          {['minute', 'hour', 'day'].map(unit => <option key={unit} value={unit}>{t(`characterUnit_${unit}`)}</option>)}
        </select></label>
      </div><p className={s.hint}>{t('characterScheduleHelp')}</p>
    </>}
    <h3>{t('characterLibrary')}</h3><p className={s.hint}>{t('characterLibraryHelp')}</p>
    <div className={s.characterList}>
      {characters.map(c => <div className={s.characterRow} key={c.id} data-character-id={c.id}>
        <div className={s.characterThumb} aria-hidden="true">{c.url
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={c.url} width="64" height="64" alt="" /> : <CharacterArt character={c.id} />}</div>
        <div className={s.characterInfo}><strong>{label(c)}</strong><label><input type="checkbox" checked={rotation.characterIds.includes(c.id)} disabled={disabled} onChange={e => {
          const ids = characters.filter(item => item.id === c.id ? e.target.checked : rotation.characterIds.includes(item.id)).map(item => item.id);
          changeRotation({ characterIds: ids, enabled: rotation.enabled && ids.length >= 2 });
        }} />{t('characterIncludeRotation')}</label></div>
        <button type="button" className={s.removeCharacter} aria-label={t('characterRemove', { name: label(c) })} disabled={disabled || characters.length === 1} onClick={() => remove(c.id)}><Trash2 size={14} /></button>
      </div>)}
    </div>
    {rotation.characterIds.length < 2 && <p className={s.hint}>{t('characterMinimumHelp')}</p>}
    <label className={s.field}><span>{t('characterName')}</span><input type="text" value={name} maxLength={60} disabled={disabled || characters.length >= limit} onChange={e => setName(e.target.value)} placeholder={t('characterNamePlaceholder')} /></label>
    <label className={s.upload}><Upload size={14} />{t('characterUpload')}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled || characters.length >= limit} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; run(() => upload(file)); }} /></label>
    <p className={s.hint}>{t('characterUploadHelp', { limit })}</p>
    {defaults.characters.some(c => !characters.some(item => item.id === c.id)) && <button type="button" className={s.textButton} disabled={disabled || characters.length >= limit} onClick={() => onChange({ characters: [...characters, ...defaults.characters.filter(c => !characters.some(item => item.id === c.id))].slice(0, limit) })}>{t('characterRestoreBuiltins')}</button>}
  </div>;
}
