import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { css, keyframes } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';

export interface DomainLaunchCardContent {
  id: number;
  contentId?: number;
  contentType?: string;
  hostname?: string;
  liveUrl?: string;
  canHide?: boolean;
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

const menuInKeyframes = keyframes`
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
`;

const dialogInKeyframes = keyframes`
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
`;

const fadeInKeyframes = keyframes`
  from {
    opacity: 0;
  }
`;

const MONO_FONT =
  "'Roboto Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

export const domainLaunchCardFrameClass = css`
  position: relative;
  overflow: visible !important;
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
    top: -1px;
    left: -1px;
    right: -1px;
    height: 3px;
    border-radius: 12px 12px 0 0;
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
  }

  @media (max-width: ${mobileMaxWidth}) {
    &::before {
      border-radius: 0;
    }
  }

  & > .heading {
    padding-right: 4rem;
  }

  @media (prefers-reduced-motion: reduce) {
    &::before {
      animation: none !important;
    }
  }
`;

const sparkleLayerClass = css`
  pointer-events: none;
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
    right: 62px;
  }
  &.s2 {
    width: 7px;
    height: 7px;
    top: 30px;
    right: 48px;
    color: #9cc6ff;
    animation-delay: 1.2s;
  }
  &.s3 {
    width: 8px;
    height: 8px;
    top: 10px;
    right: 96px;
    color: #c3b5ff;
    animation-delay: 2.3s;
  }

  @media (max-width: ${mobileMaxWidth}) {
    &.s1 {
      right: 50px;
    }
    &.s2 {
      right: 38px;
    }
    &.s3 {
      right: 80px;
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

const showcaseClass = css`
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
  }

  &.dl-detailed .dl-show-grid {
    grid-template-columns: 30rem minmax(0, 1fr);
  }

  .dl-thumb {
    display: block;
    position: relative;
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

  .dl-thumb:hover {
    transform: translateY(-1px);
    box-shadow: 0 12px 24px -12px rgba(30, 41, 90, 0.6);
  }

  .dl-chrome {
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
    white-space: nowrap;
    text-overflow: ellipsis;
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
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .dl-art-fallback {
    width: 100%;
    height: 100%;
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

  .dl-thumb:hover .dl-thumb-hover,
  .dl-thumb:focus-visible .dl-thumb-hover {
    opacity: 1;
  }

  .dl-info {
    min-width: 0;
  }

  .dl-app-title {
    margin: 0;
    font-size: 1.65rem;
    font-weight: 800;
    line-height: 1.25;
    color: ${Color.black()};
    letter-spacing: -0.01em;
    overflow-wrap: break-word;
  }

  .dl-app-desc {
    margin: 0.5rem 0 0;
    font-size: 1.3rem;
    line-height: 1.45;
    color: ${Color.darkerGray()};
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

  .dl-app-page:hover {
    text-decoration: underline;
  }

  .dl-domain-row {
    display: flex;
    align-items: stretch;
    gap: 0.8rem;
    margin-top: 1rem;
  }

  .dl-domain-pill {
    position: relative;
    flex: 1;
    min-width: 0;
    height: 4.4rem;
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 0 1.2rem 0 1rem;
    border-radius: 1rem;
    background: #fff;
    border: 1px solid rgba(34, 160, 107, 0.32);
    text-decoration: none;
    color: inherit;
    transition:
      border-color 0.15s,
      background 0.15s,
      box-shadow 0.15s;
  }

  .dl-domain-pill:hover {
    border-color: rgba(34, 160, 107, 0.6);
    background: rgba(34, 160, 107, 0.03);
    box-shadow: 0 0 0 3px rgba(34, 160, 107, 0.08);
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

  .dl-domain-pill:hover .dl-shine-clip::after {
    animation: ${shineKeyframes} 0.9s ease-out;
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

  .dl-domain-pill:hover .dl-url b {
    text-decoration: underline;
    text-decoration-color: rgba(34, 160, 107, 0.5);
    text-underline-offset: 3px;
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

  .dl-copy-btn:hover {
    background: #f4f6f9;
    color: ${Color.black()};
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

  .dl-visit-btn:hover {
    background: ${Color.oceanBlue()};
    color: #fff;
    transform: translateY(-1px);
  }

  @media (max-width: ${mobileMaxWidth}) {
    .dl-show-grid,
    &.dl-detailed .dl-show-grid {
      grid-template-columns: minmax(0, 1fr);
      gap: 1.1rem;
    }

    .dl-app-title {
      font-size: 1.6rem;
    }

    .dl-domain-row {
      flex-wrap: wrap;
    }

    .dl-domain-pill {
      flex: 1 1 calc(100% - 5.2rem);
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

    .dl-visit-btn {
      flex: 1 1 100%;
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
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-family: ${MONO_FONT};
    font-size: 1.25rem;
    font-weight: 700;
    color: ${Color.black()};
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

const ownerCornerClass = css`
  position: absolute;
  top: 1.1rem;
  right: 1.1rem;
  z-index: 5;
  display: inline-flex;

  @media (max-width: ${mobileMaxWidth}) {
    top: 0.9rem;
    right: 0.9rem;
  }
`;

const moreBtnClass = css`
  width: 3rem;
  height: 3rem;
  border-radius: 0.8rem;
  border: 0;
  background: transparent;
  color: ${Color.gray()};
  cursor: pointer;
  display: grid;
  place-items: center;
  transition:
    background 0.15s,
    color 0.15s;

  &:hover,
  &[aria-expanded='true'] {
    background: rgba(15, 23, 42, 0.06);
    color: ${Color.darkerGray()};
  }
`;

const portalMenuClass = css`
  position: fixed;
  z-index: 10000;
  min-width: 23rem;
  background: #fff;
  border: 1px solid var(--ui-border, rgba(204, 204, 204, 0.55));
  border-radius: 1.1rem;
  padding: 0.5rem;
  box-shadow: 0 12px 32px -10px rgba(15, 23, 42, 0.28);
  animation: ${menuInKeyframes} 0.14s ease-out;

  button {
    width: 100%;
    display: flex;
    gap: 1rem;
    align-items: flex-start;
    text-align: left;
    border: 0;
    background: transparent;
    padding: 0.8rem 0.9rem;
    border-radius: 0.8rem;
    cursor: pointer;
    color: ${Color.black()};
    font-size: 1.35rem;
    font-weight: 600;
    font-family: inherit;
  }

  button:hover {
    background: #f4f6f9;
  }

  button svg {
    width: 1.6rem;
    height: 1.6rem;
    flex: none;
    margin-top: 0.1rem;
    color: ${Color.darkGray()};
  }

  small {
    display: block;
    font-size: 1.15rem;
    font-weight: 500;
    color: ${Color.gray()};
    margin-top: 0.2rem;
  }
`;

const modalBackdropClass = css`
  position: fixed;
  inset: 0;
  z-index: 10020;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  background: rgba(15, 23, 42, 0.42);
  backdrop-filter: blur(2px);
  animation: ${fadeInKeyframes} 0.16s ease-out;
`;

const modalDialogClass = css`
  width: min(41rem, 100%);
  background: #fff;
  border-radius: 1.4rem;
  padding: 2rem 2rem 1.6rem;
  box-shadow: 0 24px 60px -20px rgba(15, 23, 42, 0.5);
  animation: ${dialogInKeyframes} 0.22s cubic-bezier(0.2, 0.9, 0.3, 1.1);

  .dlg-ico {
    width: 4rem;
    height: 4rem;
    border-radius: 1.2rem;
    display: grid;
    place-items: center;
    background: rgba(71, 85, 105, 0.08);
    color: ${Color.darkerGray()};
    margin-bottom: 1.2rem;
  }

  h3 {
    margin: 0;
    font-size: 1.65rem;
    font-weight: 800;
    color: ${Color.black()};
  }

  p {
    margin: 0.7rem 0 0;
    font-size: 1.35rem;
    line-height: 1.5;
    color: ${Color.darkerGray()};
  }

  .still-live {
    margin-top: 1.2rem;
    display: inline-flex;
    align-items: center;
    gap: 0.7rem;
    padding: 0.7rem 1rem;
    border-radius: 0.9rem;
    background: rgba(34, 160, 107, 0.07);
    border: 1px solid rgba(34, 160, 107, 0.22);
    font-family: ${MONO_FONT};
    font-size: 1.2rem;
    font-weight: 600;
    color: ${Color.black()};
  }

  .still-live-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: rgb(34, 160, 107);
    flex: none;
  }

  .still-live-label {
    font-family: inherit;
    font-weight: 600;
    color: rgb(34, 160, 107);
  }

  .dlg-error {
    margin-top: 1rem;
    font-size: 1.25rem;
    color: ${Color.rose()};
    font-weight: 600;
  }

  .dlg-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.8rem;
    margin-top: 1.8rem;
  }

  .dlg-actions button {
    height: 3.6rem;
    padding: 0 1.5rem;
    border-radius: 1rem;
    font-weight: 700;
    font-size: 1.3rem;
    cursor: pointer;
    font-family: inherit;
  }

  .btn-cancel {
    border: 1px solid var(--ui-border, rgba(204, 204, 204, 0.55));
    background: #fff;
    color: ${Color.darkerGray()};
  }

  .btn-cancel:hover:not(:disabled) {
    background: #f4f6f9;
  }

  .btn-hide {
    border: 0;
    background: ${Color.black()};
    color: #fff;
  }

  .btn-hide:hover:not(:disabled) {
    background: #222;
  }

  .btn-hide:disabled,
  .btn-cancel:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;

const undoToastClass = css`
  position: fixed;
  left: 50%;
  bottom: 2.4rem;
  transform: translateX(-50%);
  z-index: 10030;
  display: flex;
  align-items: center;
  gap: 1.2rem;
  max-width: calc(100vw - 2.4rem);
  background: #2b2f36;
  color: #fff;
  font-size: 1.3rem;
  padding: 1rem 1rem 1rem 1.4rem;
  border-radius: 1.1rem;
  box-shadow: 0 14px 34px -12px rgba(15, 23, 42, 0.55);
  animation: ${dialogInKeyframes} 0.22s ease-out;

  button {
    flex: none;
    border: 0;
    background: rgba(255, 255, 255, 0.14);
    color: #a8cdff;
    font-weight: 700;
    font-size: 1.25rem;
    height: 2.8rem;
    padding: 0 1rem;
    border-radius: 0.7rem;
    cursor: pointer;
    font-family: inherit;
  }

  button:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.22);
  }

  button:disabled {
    opacity: 0.6;
    cursor: default;
  }

  @media (max-width: ${mobileMaxWidth}) {
    bottom: 8rem;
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

function DotsIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
      <circle cx="3" cy="8" r="1.5" />
      <circle cx="8" cy="8" r="1.5" />
      <circle cx="13" cy="8" r="1.5" />
    </svg>
  );
}

function EyeOffIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M3 3l18 18" />
      <path d="M10.6 5.1A10 10 0 0 1 12 5c5 0 9 4.5 10 7-.4 1-1.3 2.4-2.6 3.7M6.6 6.6C4.3 8 2.6 10.3 2 12c1 2.5 5 7 10 7 1.8 0 3.4-.5 4.8-1.3" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" />
      <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />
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
    <div className={sparkleLayerClass} aria-hidden="true">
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

export function DomainLaunchOwnerMenu({
  hostname,
  liveUrl,
  onConfirmHide
}: {
  hostname: string;
  liveUrl: string;
  onConfirmHide: () => Promise<void>;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  }>({
    top: 0,
    right: 0
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [hiding, setHiding] = useState(false);
  const [hideError, setHideError] = useState('');
  const [copiedNotice, setCopiedNotice] = useState(false);
  const copiedNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (copiedNoticeTimerRef.current) {
        clearTimeout(copiedNoticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node | null;
      if (
        target &&
        (btnRef.current?.contains(target) || menuRef.current?.contains(target))
      ) {
        return;
      }
      setMenuOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }
    function handleScrollOrResize() {
      setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!modalOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !hiding) {
        setModalOpen(false);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, hiding]);

  function handleToggleMenu(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const spaceBelow = window.innerHeight - rect.bottom;
      const right = Math.max(8, window.innerWidth - rect.right);
      if (spaceBelow < 140 && rect.top > spaceBelow) {
        setMenuPos({
          bottom: Math.max(8, window.innerHeight - rect.top + 6),
          right
        });
      } else {
        setMenuPos({
          top: rect.bottom + 6,
          right
        });
      }
    }
    setMenuOpen(true);
  }

  async function handleCopyFromMenu(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    const ok = await copyUrlToClipboard(liveUrl);
    setMenuOpen(false);
    if (ok) {
      setCopiedNotice(true);
      if (copiedNoticeTimerRef.current) {
        clearTimeout(copiedNoticeTimerRef.current);
      }
      copiedNoticeTimerRef.current = setTimeout(
        () => setCopiedNotice(false),
        2000
      );
    }
  }

  function handleOpenHideModal(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    setMenuOpen(false);
    setHideError('');
    setModalOpen(true);
  }

  async function handleHideConfirm(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (hiding) return;
    setHiding(true);
    setHideError('');
    try {
      await onConfirmHide();
      setModalOpen(false);
    } catch {
      setHideError('Could not hide this post right now. Please try again.');
    } finally {
      setHiding(false);
    }
  }

  return (
    <div
      className={ownerCornerClass}
      data-feed-card-interactive="true"
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <button
        ref={btnRef}
        type="button"
        className={moreBtnClass}
        aria-label="Post options"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={handleToggleMenu}
      >
        <DotsIcon />
      </button>
      {menuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            className={portalMenuClass}
            role="menu"
            style={{
              ...(typeof menuPos.top === 'number'
                ? { top: `${menuPos.top}px` }
                : {}),
              ...(typeof menuPos.bottom === 'number'
                ? { bottom: `${menuPos.bottom}px` }
                : {}),
              right: `${menuPos.right}px`
            }}
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <button type="button" role="menuitem" onClick={handleOpenHideModal}>
              <EyeOffIcon size={16} />
              <span>
                Hide from feed
                <small>Your app and domain stay live</small>
              </span>
            </button>
            <button type="button" role="menuitem" onClick={handleCopyFromMenu}>
              <LinkIcon />
              <span>Copy link to site</span>
            </button>
          </div>,
          document.body
        )}
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={modalBackdropClass}
            role="dialog"
            aria-modal="true"
            aria-labelledby="domain-launch-hide-title"
            onClick={(event) => {
              event.stopPropagation();
              if (!hiding && event.target === event.currentTarget) {
                setModalOpen(false);
              }
            }}
          >
            <div
              className={modalDialogClass}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="dlg-ico">
                <EyeOffIcon size={20} />
              </div>
              <h3 id="domain-launch-hide-title">Hide this celebration post?</h3>
              <p>
                Your app and domain stay live — this only removes the post from
                the feed.
              </p>
              <div className="still-live">
                <span className="still-live-dot" />
                {hostname}
                <span className="still-live-label">· still live</span>
              </div>
              {hideError ? <div className="dlg-error">{hideError}</div> : null}
              <div className="dlg-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  disabled={hiding}
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-hide"
                  disabled={hiding}
                  onClick={handleHideConfirm}
                >
                  {hiding ? 'Hiding…' : 'Hide post'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      {copiedNotice &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className={undoToastClass} role="status" aria-live="polite">
            <span>Copied {liveUrl}</span>
          </div>,
          document.body
        )}
    </div>
  );
}

export function DomainLaunchUndoToast({
  error,
  undoing,
  onUndo
}: {
  error?: string;
  undoing: boolean;
  onUndo: () => void;
}) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className={undoToastClass} role="status" aria-live="polite">
      <span>
        {error ||
          'Post hidden from the feed. Your app and domain are still live.'}
      </span>
      <button type="button" disabled={undoing} onClick={onUndo}>
        {undoing ? 'Restoring…' : error ? 'Retry' : 'Undo'}
      </button>
    </div>,
    document.body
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
