'use client';

import { useState } from 'react';

interface TeamLogoProps {
  name: string;
  logoUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  xs: 'w-5 h-5 text-[9px]',
  sm: 'w-6 h-6 text-[10px]',
  md: 'w-8 h-8 text-[11px]',
  lg: 'w-11 h-11 text-sm',
};

export function TeamLogo({ name, logoUrl, size = 'md' }: TeamLogoProps) {
  const [imgError, setImgError] = useState(false);
  const initial = name ? String(name).trim().charAt(0).toUpperCase() : '?';
  const showImage = Boolean(logoUrl) && !imgError;

  return (
    <span
      className={`inline-grid place-items-center shrink-0 rounded-full border border-[var(--line)] overflow-hidden font-black select-none ${
        showImage ? 'bg-white' : 'bg-[#f4f8fb] text-[var(--blue)]'
      } ${SIZE_CLASSES[size]}`}
      title={name}
    >
      {showImage ? (
        <img
          src={logoUrl!}
          alt={name}
          loading="lazy"
          onError={() => setImgError(true)}
          className="w-full h-full object-contain p-0.5"
        />
      ) : (
        initial
      )}
    </span>
  );
}
