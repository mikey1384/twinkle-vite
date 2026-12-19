import type React from 'react';

// Optimized 256x256 portrait generated from src/components/ZeroPic/lumine-full.png
// and served from public/img/ so it always loads same-origin (never rewritten to
// cross-origin VERCEL_URL deployment assets via vite.config.ts renderBuiltUrl).
export const LUMINE_AVATAR_URL = '/img/lumine-avatar.jpg';
export const LUMINE_AVATAR_FALLBACK_URL = '/lumine-icon-192.png';

export function handleLumineAvatarError(
  event: React.SyntheticEvent<HTMLImageElement>
) {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === '1') return;
  img.dataset.fallbackApplied = '1';
  img.src = LUMINE_AVATAR_FALLBACK_URL;
}
