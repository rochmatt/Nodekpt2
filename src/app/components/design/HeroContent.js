'use client';

import { HeroLeftContentShowcase, HERO_LEFT_MODELS } from './repository/HeroLeftContentShowcase';
import './repository/repository-hero.css';

export const isHeroContentModel = model => HERO_LEFT_MODELS.some(option => option.id === model);

export default function HeroContent({ config, onFilterChange }) {
  return <div className="nodekpt-repository-hero" data-repository-hero={config.heroModel}>
    <HeroLeftContentShowcase
      activeModel={config.heroModel}
      onQuickFilterCategory={category => onFilterChange({ category: ({ baremetal: 'bare', rdp: 'vps' })[category] || category })}
      onQuickFilterLocation={location => onFilterChange({ location })}
      onQuickSearch={search => onFilterChange({ search })}
    />
  </div>;
}
