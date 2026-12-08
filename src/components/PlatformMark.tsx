import React from 'react';
import { PLATFORMS_SEED } from '../data/platforms';

export const PlatformMark: React.FC<{ slug: string; size?: 'sm' | 'md' | 'lg' }> = ({
  slug,
  size = 'md',
}) => {
  const spec = PLATFORMS_SEED.find((p) => p.slug === slug);
  const color = spec?.brandColor || '#22C6A3';
  const label = (spec?.nameEn || slug).slice(0, 2).toUpperCase();
  const dims =
    size === 'sm' ? 'w-7 h-7 text-[11px]' : size === 'lg' ? 'w-11 h-11 text-sm' : 'w-9 h-9 text-xs';

  return (
    <div
      className={`${dims} rounded-lg flex items-center justify-center font-mono font-bold shrink-0 border border-slate-200 dark:border-[#23334E]`}
      style={{
        backgroundColor: `${color}1A`,
        color,
      }}
      aria-hidden="true"
    >
      {label}
    </div>
  );
};
