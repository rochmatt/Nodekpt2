'use client';

import { EXTENDED_STYLES } from '../../lib/repositoryUpdate';
import s from './repository-update.module.css';

// Native homepage sections own their typography and spacing. Keep this decorative
// wrapper outside RepositoryAppearance, whose Tailwind reset is for repo utilities.
export default function RepositorySection({ config, section, children }) {
  if (!EXTENDED_STYLES.includes(config.extendedSectionStyle)) return children;
  return <div className={`${s.extended} ${s[config.extendedSectionStyle]}`} data-extended-style={config.extendedSectionStyle} data-extended-section={section}>
    <div className={s.sectionArt} aria-hidden="true"><svg viewBox="0 0 240 180" fill="none"><path d="M25 98 120 40l95 58-95 57-95-57Z" fill="currentColor" opacity=".12" /><path d="m25 115 95 57 95-57M25 132l95 36 95-36" stroke="currentColor" opacity=".3" /><rect x="81" y="49" width="78" height="73" rx="12" stroke="currentColor" strokeWidth="3" /><path d="M94 67h52M94 83h52M94 99h52" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /><circle cx="184" cy="45" r="12" fill="currentColor" opacity=".25" /><circle cx="50" cy="51" r="6" fill="currentColor" opacity=".5" /></svg></div>
    <div className={s.sectionContent}>{children}</div>
  </div>;
}
