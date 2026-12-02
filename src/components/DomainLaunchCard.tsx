import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { css, keyframes } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';

export interface DomainLaunchCardContent {
  id: number;
  contentId?: number;
  contentType?: string;
  hostname?: string;
  liveUrl?: string;
  build?: {
    id: number;
    title: string;
    description?: string;
    thumbnailUrl?: string | null;
    category?: string | null;
    appPath?: string;
  };
  uploader?: {
    id: number;
    username: string;
    profilePicUrl?: string;
    profileTheme?: string | null;
  };
}

const driftKeyframes = keyframes`
  to {
    background-position: 300% 0;
  }
`;

const twinkleKeyframes = keyframes`
  0%, 100% {
    opacity: 0.15;
    transform: scale(0.7) rotate(0deg);
  }
  50% {
    opacity: 0.85;
    transform: scale(1) rotate(20deg);
  }
`;

const shineKeyframes = keyframes`
  to {
    left: 120%;
  }
`;

const pingKeyframes = keyframes`
  0% {
    transform: scale(0.5);
    opacity: 0.7;
  }
  80%, 100% {
    transform: scale(1.5);
    opacity: 0;
  }
`;

const MONO_FONT =
  "'Roboto Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

export const domainLaunchCardFrameClass = css`
  position: relative;
  box-sizing: border-box;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  @supports (overflow: clip) {
    overflow-x: clip;
    overflow-y: visible;
  }
  isolation: isolate;
  border-color: rgba(65, 140, 235, 0.22) !important;
  background:
    radial-gradient(
      120% 85% at 100% 0%,
      rgba(255, 213, 100, 0.11),
      rgba(255, 213, 100, 0) 55%
    ),
    radial-gradient(
      90% 70% at 0% 0%,
      rgba(65, 140, 235, 0.07),
      rgba(65, 140, 235, 0) 60%
    ),
    #fff !important;
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.04),
    0 10px 26px -18px rgba(65, 140, 235, 0.55);

  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    border-radius: 11px 11px 0 0;
    background: linear-gradient(
      90deg,
      #8ec1ff,
      rgb(255, 213, 100),
      #b8a8ff,
      #8ec1ff,
      rgb(255, 213, 100)
    );
    background-size: 300% 100%;
    animation: ${driftKeyframes} 9s linear infinite;
    pointer-events: none;
    z-index: 2;
  }

  @media (max-width: ${mobileMaxWidth}) {
    &::before {
      border-radius: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    &::before {
      animation: none !important;
    }
  }
`;

const sparkleLayerClass = css`
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 1;
`;

const sparkleClass = css`
  position: absolute;
  color: rgb(255, 203, 50);
  pointer-events: none;
  animation: ${twinkleKeyframes} 3.6s ease-in-out infinite;
  z-index: 1;

  svg {
    display: block;
    width: 100%;
    height: 100%;
  }

  &.s1 {
    width: 11px;
    height: 11px;
    top: 14px;
    right: 132px;
  }
  &.s2 {
    width: 7px;
    height: 7px;
    top: 30px;
    right: 118px;
    color: #9cc6ff;
    animation-delay: 1.2s;
  }
  &.s3 {
    width: 8px;
    height: 8px;
    top: 10px;
    right: 164px;
    color: #c3b5ff;
    animation-delay: 2.3s;
  }

  @media (max-width: ${mobileMaxWidth}) {
    &.s1 {
      right: 62px;
    }
    &.s2 {
      right: 50px;
    }
    &.s3 {
      right: 92px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none !important;
    opacity: 0.5;
  }
`;

export const liveDomainMilestoneBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  height: 1.9rem;
  padding: 0 0.7rem 0 0.6rem;
  border-radius: 999px;
  background: rgba(255, 203, 50, 0.17);
  border: 1px solid rgba(138, 90, 0, 0.16);
  color: rgb(138, 90, 0);
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: 0.01em;
  line-height: 1;
  vertical-align: middle;

  svg {
    width: 0.9rem;
    height: 0.9rem;
    color: #e0a800;
    flex-shrink: 0;
  }
`;

const stackedShowcaseRules = `
  .dl-show-grid,
  &.dl-detailed .dl-show-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.1rem;
  }

  .dl-app-title {
    font-size: 1.6rem;
  }

  .dl-domain-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 4.4rem;
    align-items: stretch;
    gap: 0.8rem;
  }

  .dl-domain-pill {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    padding: 0 1rem 0 0.9rem;
    gap: 0.7rem;
  }

  .dl-live {
    width: 2rem;
    padding: 0;
    justify-content: center;
    font-size: 0;
    gap: 0;
  }

  .dl-url .dl-proto {
    display: none;
  }

  .dl-url b {
    font-size: 1.4rem;
  }

  .dl-copy-tip {
    left: auto;
    right: 0;
    transform: none;
  }

  .dl-visit-btn {
    grid-column: 1 / -1;
    width: 100%;
  }
`;

const showcaseClass = css`
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  container-type: inline-size;
  margin-top: 0.4rem;
  padding: 1rem;
  border-radius: 1.2rem;
  background: rgba(248, 248, 255, 0.78);
  border: 1px solid rgba(65, 140, 235, 0.13);

  .dl-show-grid {
    display: grid;
    grid-template-columns: 24.8rem minmax(0, 1fr);
    gap: 1.4rem;
    align-items: center;
    width: 100%;
    min-width: 0;
  }

  &.dl-detailed .dl-show-grid {
    grid-template-columns: 30rem minmax(0, 1fr);
  }

  .dl-thumb {
    display: block;
    position: relative;
    width: 100%;
    min-width: 0;
    max-width: 100%;
    border-radius: 0.9rem;
    overflow: hidden;
    background: #fff;
    border: 1px solid rgba(15, 23, 42, 0.09);
    box-shadow: 0 8px 18px -12px rgba(30, 41, 90, 0.55);
    text-decoration: none;
    transition:
      transform 0.2s ease,
      box-shadow 0.2s ease;
  }

  .dl-chrome {
    width: 100%;
    min-width: 0;
    max-width: 100%;
    height: 1.8rem;
    background: #f2f4f8;
    border-bottom: 1px solid rgba(15, 23, 42, 0.07);
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0 0.7rem;
  }

  .dl-chrome i {
    width: 0.6rem;
    height: 0.6rem;
    border-radius: 50%;
    background: #d5dae3;
    flex: none;
    display: block;
  }
  .dl-chrome i:nth-of-type(1) {
    background: #ff8a80;
  }
  .dl-chrome i:nth-of-type(2) {
    background: #ffd36b;
  }
  .dl-chrome i:nth-of-type(3) {
    background: #7fd6a4;
  }

  .dl-chrome-url {
    margin-left: 0.6rem;
    flex: 1;
    min-width: 0;
    height: 1.2rem;
    border-radius: 0.4rem;
    background: #fff;
    display: flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0 0.5rem;
    font-family: ${MONO_FONT};
    font-size: 0.85rem;
    font-weight: 600;
    line-height: 1;
    color: rgb(115, 115, 115);
    overflow: hidden;
  }

  .dl-chrome-url > span {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .dl-chrome-url svg {
    width: 0.75rem;
    height: 0.75rem;
    color: rgb(34, 160, 107);
    flex: none;
  }

  .dl-art {
    aspect-ratio: 16 / 10;
    width: 100%;
    display: block;
    background: linear-gradient(135deg, #eef4ff 0%, #f6f2ff 55%, #fff7e0 100%);
    position: relative;
    overflow: hidden;
  }

  .dl-art img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .dl-art-fallback {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    min-width: 0;
    max-width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    padding: 1.2rem;
    text-align: center;
  }

  .dl-art-fallback-badge {
    width: 4.4rem;
    height: 4.4rem;
    border-radius: 1.2rem;
    display: grid;
    place-items: center;
    background: linear-gradient(135deg, ${Color.logoBlue()}, #7b5cff);
    color: #fff;
    font-size: 2rem;
    font-weight: 800;
    box-shadow: 0 8px 18px -10px rgba(65, 140, 235, 0.85);
  }

  .dl-art-fallback-host {
    font-family: ${MONO_FONT};
    font-size: 1.1rem;
    font-weight: 700;
    color: rgb(85, 85, 85);
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .dl-thumb-hover {
    position: absolute;
    inset: 1.8rem 0 0 0;
    display: grid;
    place-items: center;
    background: rgba(15, 23, 42, 0.38);
    color: #fff;
    font-size: 1.25rem;
    font-weight: 700;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.18s ease;
  }

  .dl-thumb-hover span {
    display: inline-flex;
    gap: 0.6rem;
    align-items: center;
    background: rgba(15, 23, 42, 0.58);
    padding: 0.7rem 1.1rem;
    border-radius: 999px;
  }

  .dl-thumb:focus-visible .dl-thumb-hover {
    opacity: 1;
  }

  .dl-info {
    min-width: 0;
    max-width: 100%;
  }

  .dl-app-title {
    margin: 0;
    font-size: 1.65rem;
    font-weight: 800;
    line-height: 1.25;
    color: ${Color.black()};
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }

  .dl-app-desc {
    margin: 0.5rem 0 0;
    font-size: 1.3rem;
    line-height: 1.45;
    color: ${Color.darkerGray()};
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &.dl-detailed .dl-app-desc {
    -webkit-line-clamp: unset;
    display: block;
  }

  .dl-app-meta {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.6rem;
    margin-top: 0.9rem;
    min-width: 0;
    max-width: 100%;
  }

  .dl-chip {
    height: 2.1rem;
    display: inline-flex;
    align-items: center;
    padding: 0 0.8rem;
    border-radius: 999px;
    font-size: 1.1rem;
    font-weight: 600;
    color: ${Color.darkerGray()};
    background: #fff;
    border: 1px solid rgba(15, 23, 42, 0.08);
  }

  .dl-chip.lumine {
    color: rgb(123, 92, 255);
    border-color: rgba(123, 92, 255, 0.2);
    background: rgba(123, 92, 255, 0.05);
  }

  .dl-app-page {
    margin-left: auto;
    font-size: 1.2rem;
    font-weight: 700;
    color: ${Color.logoBlue()};
    text-decoration: none;
    white-space: nowrap;
  }

  .dl-domain-row {
    display: flex;
    align-items: stretch;
    gap: 0.8rem;
    margin-top: 1rem;
    width: 100%;
    min-width: 0;
    max-width: 100%;
  }

  .dl-domain-pill {
    position: relative;
    flex: 1;
    min-width: 0;
    max-width: 100%;
    height: 4.4rem;
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 0 1.2rem 0 1rem;
    border-radius: 1rem;
    background: #fff;
    border: 1px solid rgba(34, 160, 107, 0.32);
    overflow: hidden;
    text-decoration: none;
    color: inherit;
    transition:
      border-color 0.15s,
      background 0.15s,
      box-shadow 0.15s;
  }

  .dl-shine-clip {
    position: absolute;
    inset: 0;
    border-radius: 1rem;
    overflow: hidden;
    pointer-events: none;
  }

  .dl-shine-clip::after {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    left: -40%;
    width: 30%;
    background: linear-gradient(
      100deg,
      rgba(255, 255, 255, 0),
      rgba(255, 236, 170, 0.6),
      rgba(255, 255, 255, 0)
    );
    transform: skewX(-18deg);
  }

  .dl-live {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    height: 2rem;
    padding: 0 0.7rem 0 0.6rem;
    border-radius: 0.6rem;
    background: rgba(34, 160, 107, 0.1);
    color: rgb(34, 160, 107);
    font-size: 0.95rem;
    font-weight: 800;
    letter-spacing: 0.06em;
  }

  .dl-pulse {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: rgb(34, 160, 107);
    position: relative;
    flex: none;
  }

  .dl-pulse::after {
    content: '';
    position: absolute;
    inset: -3px;
    border-radius: 50%;
    border: 2px solid rgb(34, 160, 107);
    opacity: 0;
    animation: ${pingKeyframes} 2.2s ease-out infinite;
  }

  .dl-lock {
    flex: none;
    color: rgb(34, 160, 107);
    display: grid;
    place-items: center;
  }

  .dl-url {
    flex: 1 1 auto;
    min-width: 0;
    font-family: ${MONO_FONT};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .dl-url .dl-proto {
    color: ${Color.gray()};
    font-size: 1.25rem;
    font-weight: 500;
  }

  .dl-url b {
    color: ${Color.black()};
    font-size: 1.45rem;
    font-weight: 700;
    letter-spacing: -0.01em;
  }

  .dl-ext {
    margin-left: auto;
    flex: none;
    color: ${Color.darkGray()};
    display: grid;
    place-items: center;
  }

  .dl-copy-btn {
    flex: none;
    width: 4.4rem;
    height: 4.4rem;
    border-radius: 1rem;
    border: 1px solid var(--ui-border, rgba(204, 204, 204, 0.55));
    background: #fff;
    color: ${Color.darkGray()};
    display: grid;
    place-items: center;
    cursor: pointer;
    position: relative;
    transition:
      background 0.15s,
      color 0.15s,
      border-color 0.15s;
  }

  .dl-copy-btn.done {
    color: rgb(34, 160, 107);
    border-color: rgba(34, 160, 107, 0.4);
  }

  .dl-copy-tip {
    position: absolute;
    bottom: calc(100% + 7px);
    left: 50%;
    transform: translateX(-50%);
    background: #2b2f36;
    color: #fff;
    font-size: 1.1rem;
    font-weight: 600;
    line-height: 1;
    padding: 0.6rem 0.8rem;
    border-radius: 0.6rem;
    white-space: nowrap;
    pointer-events: none;
    z-index: 30;
  }

  .dl-visit-btn {
    flex: none;
    height: 4.4rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.7rem;
    padding: 0 1.6rem;
    border-radius: 1rem;
    background: ${Color.logoBlue()};
    color: #fff;
    font-size: 1.35rem;
    font-weight: 700;
    text-decoration: none;
    box-shadow: 0 6px 14px -8px rgba(65, 140, 235, 0.9);
    transition:
      background 0.15s,
      transform 0.15s;
    white-space: nowrap;
  }

  @media (hover: hover) and (pointer: fine) {
    .dl-thumb:hover {
      transform: translateY(-1px);
      box-shadow: 0 12px 24px -12px rgba(30, 41, 90, 0.6);
    }

    .dl-thumb:hover .dl-thumb-hover {
      opacity: 1;
    }

    .dl-app-page:hover {
      text-decoration: underline;
    }

    .dl-domain-pill:hover {
      border-color: rgba(34, 160, 107, 0.6);
      background: rgba(34, 160, 107, 0.03);
      box-shadow: 0 0 0 3px rgba(34, 160, 107, 0.08);
    }

    .dl-domain-pill:hover .dl-shine-clip::after {
      animation: ${shineKeyframes} 0.9s ease-out;
    }

    .dl-domain-pill:hover .dl-url b {
      text-decoration: underline;
      text-decoration-color: rgba(34, 160, 107, 0.5);
      text-underline-offset: 3px;
    }

    .dl-copy-btn:hover {
      background: #f4f6f9;
      color: ${Color.black()};
    }

    .dl-visit-btn:hover {
      background: ${Color.oceanBlue()};
      color: #fff;
      transform: translateY(-1px);
    }
  }

  @container (max-width: 540px) {
    &.dl-detailed .dl-show-grid {
      grid-template-columns: minmax(0, 1fr);
      gap: 1.1rem;
    }
  }

  @container (max-width: 480px) {
    ${stackedShowcaseRules}
  }

  @media (max-width: ${mobileMaxWidth}) {
    ${stackedShowcaseRules}
  }

  @container (max-width: 340px) {
    .dl-url b {
      font-size: 1.25rem;
    }
  }

  @media (max-width: 360px) {
    .dl-url b {
      font-size: 1.25rem;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .dl-pulse::after {
      animation: none !important;
    }
    .dl-domain-pill:hover .dl-shine-clip::after {
      animation: none !important;
    }
  }
`;

const compactPreviewClass = css`
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 1.1rem;
  padding: 0.9rem 1.1rem;
  border-radius: 1rem;
  background: rgba(248, 248, 255, 0.85);
  border: 1px solid rgba(65, 140, 235, 0.18);

  .dl-compact-thumb {
    width: 6.4rem;
    aspect-ratio: 16 / 10;
    border-radius: 0.6rem;
    overflow: hidden;
    flex-shrink: 0;
    border: 1px solid rgba(15, 23, 42, 0.08);
    background: linear-gradient(135deg, #eef4ff, #f6f2ff);
    display: grid;
    place-items: center;
    font-weight: 800;
    color: ${Color.logoBlue()};
    font-size: 1.6rem;
  }

  .dl-compact-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .dl-compact-body {
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .dl-compact-domain {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    max-width: 100%;
    font-family: ${MONO_FONT};
    font-size: 1.25rem;
    font-weight: 700;
    color: ${Color.black()};
  }

  .dl-compact-domain > span:last-child {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .dl-compact-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: rgb(34, 160, 107);
    flex-shrink: 0;
  }

  .dl-compact-title {
    font-size: 1.25rem;
    font-weight: 600;
    color: ${Color.darkerGray()};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

export function FourPointSparkleIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0c.5 4.2 1.8 6.6 8 8-6.2 1.4-7.5 3.8-8 8-.5-4.2-1.8-6.6-8-8 6.2-1.4 7.5-3.8 8-8z" />
    </svg>
  );
}

function LockIcon({ size = 13 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <rect x="3" y="7" width="10" height="7.5" rx="2" fill="currentColor" stroke="none" />
      <path d="M5.2 7V5.3a2.8 2.8 0 0 1 5.6 0V7" />
    </svg>
  );
}

function ExternalLinkIcon({ size = 13 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9.5 2.5h4v4" />
      <path d="M13.5 2.5 7.5 8.5" />
      <path d="M12 9.5V12a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 3 12V6a1.5 1.5 0 0 1 1.5-1.5H7" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5.5" y="5.5" width="8" height="8" rx="2" />
      <path d="M10.5 3.6V3.5a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3.5V9A1.5 1.5 0 0 0 4 10.5h.1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m3.5 8.5 3 3 6-7" />
    </svg>
  );
}

async function copyUrlToClipboard(url: string): Promise<boolean> {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function DomainLaunchSparkles() {
  return (
    <div className={`${sparkleLayerClass} dl-card-overlay`} aria-hidden="true">
      <span className={`${sparkleClass} s1`}>
        <FourPointSparkleIcon />
      </span>
      <span className={`${sparkleClass} s2`}>
        <FourPointSparkleIcon />
      </span>
      <span className={`${sparkleClass} s3`}>
        <FourPointSparkleIcon />
      </span>
    </div>
  );
}

export function LiveDomainMilestonePill() {
  return (
    <span className={liveDomainMilestoneBadgeClass}>
      <FourPointSparkleIcon />
      Live domain
    </span>
  );
}

export default function DomainLaunchCard({
  content,
  compact = false,
  detailed = false,
  onNavigate
}: {
  content: DomainLaunchCardContent;
  compact?: boolean;
  detailed?: boolean;
  onNavigate?: (path: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const hostname = String(content?.hostname || '').trim();
  if (!hostname) return null;
  const liveUrl =
    String(content?.liveUrl || '').trim() || `https://${hostname}`;
  const build = content?.build;
  const appTitle = String(build?.title || '').trim() || hostname;
  const appDesc = String(build?.description || '').trim();
  const appPath =
    String(build?.appPath || '').trim() ||
    (build?.id ? `/app/${build.id}` : '');
  const thumbnailUrl = !thumbFailed ? build?.thumbnailUrl || null : null;
  const initialLetter = (appTitle[0] || hostname[0] || 'L').toUpperCase();

  if (compact) {
    return (
      <div className={compactPreviewClass}>
        <div className="dl-compact-thumb">
          {thumbnailUrl ? (
            <img
              src={thumbnailUrl}
              alt={appTitle}
              loading="lazy"
              onError={() => setThumbFailed(true)}
            />
          ) : (
            <span>{initialLetter}</span>
          )}
        </div>
        <div className="dl-compact-body">
          <div className="dl-compact-domain">
            <span className="dl-compact-dot" />
            <span>{hostname}</span>
          </div>
          <div className="dl-compact-title">{appTitle}</div>
        </div>
      </div>
    );
  }

  async function handleCopyClick(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    const ok = await copyUrlToClipboard(liveUrl);
    if (!ok) return;
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 1500);
  }

  function handleAppPageClick(event: React.MouseEvent<HTMLAnchorElement>) {
    event.stopPropagation();
    if (onNavigate && appPath) {
      event.preventDefault();
      onNavigate(appPath);
    }
  }

  return (
    <div className={`${showcaseClass} ${detailed ? 'dl-detailed' : ''}`}>
      <div className="dl-show-grid">
        <a
          className="dl-thumb"
          href={liveUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit ${hostname} (opens in a new tab)`}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="dl-chrome">
            <i />
            <i />
            <i />
            <span className="dl-chrome-url">
              <LockIcon size={8} />
              <span>{hostname}</span>
            </span>
          </div>
          <div className="dl-art">
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt={`${appTitle} preview`}
                loading="lazy"
                onError={() => setThumbFailed(true)}
              />
            ) : (
              <div className="dl-art-fallback">
                <div className="dl-art-fallback-badge">{initialLetter}</div>
                <div className="dl-art-fallback-host">{hostname}</div>
              </div>
            )}
          </div>
          <span className="dl-thumb-hover">
            <span>
              Visit site <ExternalLinkIcon size={12} />
            </span>
          </span>
        </a>

        <div className="dl-info">
          <h3 className="dl-app-title">{appTitle}</h3>
          {appDesc ? <p className="dl-app-desc">{appDesc}</p> : null}
          <div className="dl-app-meta">
            {build?.category ? (
              <span className="dl-chip">{build.category}</span>
            ) : null}
            <span className="dl-chip lumine">Built with Lumine</span>
            {appPath ? (
              <Link
                className="dl-app-page"
                to={appPath}
                onClick={handleAppPageClick}
              >
                App page →
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      <div className="dl-domain-row">
        <a
          className="dl-domain-pill"
          href={liveUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`Opens ${hostname} in a new tab`}
          aria-label={`${hostname}, live with HTTPS. Opens in a new tab`}
          onClick={(event) => event.stopPropagation()}
        >
          <span className="dl-shine-clip" />
          <span className="dl-live">
            <span className="dl-pulse" />
            LIVE
          </span>
          <span className="dl-lock" title="HTTPS secured">
            <LockIcon size={13} />
          </span>
          <span className="dl-url">
            <span className="dl-proto">https://</span>
            <b>{hostname}</b>
          </span>
          <span className="dl-ext">
            <ExternalLinkIcon size={13} />
          </span>
        </a>

        <button
          type="button"
          className={`dl-copy-btn ${copied ? 'done' : ''}`}
          aria-label={`Copy link to ${hostname}`}
          title={copied ? 'Copied!' : 'Copy link'}
          data-feed-card-interactive="true"
          onClick={handleCopyClick}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? <span className="dl-copy-tip">Copied!</span> : null}
        </button>

        <a
          className="dl-visit-btn"
          href={liveUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => event.stopPropagation()}
        >
          Visit site <ExternalLinkIcon size={13} />
        </a>
      </div>
    </div>
  );
}
