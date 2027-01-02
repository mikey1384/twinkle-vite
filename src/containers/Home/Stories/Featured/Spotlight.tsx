import { isEnglish, TitleInKorean } from '~/ko/InKorean';
import {
  shouldEmitSpotlightLeave,
  spotlightVisit
} from '~/helpers/spotlightAnalytics';
import {
  isAnalyticsTabVisible,
  isAnalyticsUserRecentlyActive
} from '~/helpers/analyticsActivity';
import { readSpotlightCache, type SpotlightCache } from './spotlightCache';
import UsernameText from '~/components/Texts/UsernameText';
import { countBand } from '~/helpers/analyticsEvents';
import { observeForeground } from '~/helpers/analyticsExposure';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { css, cx } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import skeletonBar from '~/components/SkeletonLoader/Bar';
import Icon from '~/components/Icon';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import {
  cloudFrontURL,
  GENERAL_CHAT_ID,
  GENERAL_CHAT_PATH_ID
} from '~/constants/defaultValues';
import {
  desktopMinWidth,
  mobileMaxWidth,
  tabletMaxWidth
} from '~/constants/css';
import {
  useAppContext,
  useChatContext,
  useContentContext,
  useHomeContext,
  useKeyContext
} from '~/contexts';
import { trackEvent } from '~/helpers/analytics';
import {
  featureHealthErrorCode,
  reportFeatureHealth
} from '~/helpers/featureHealthBeacon';
import {
  spotlightThumbShape,
  type SpotlightThumbShape
} from './spotlightThumbShape';
import {
  getSpotlightExtraHighlights,
  getSpotlightItemTargetPath,
  spotlightHighlightLabel,
  countHiddenSpotlightHighlights,
  isPublicGroupSpotlight,
  publicGroupBadgeLabel,
  getSpotlightPulse,
  isCelebrationMomentItem,
  isMilestoneSpotlight,
  milestoneBadgeLabel,
  spotlightAvatarSrc,
  type SpotlightActor
} from './spotlightHighlights';
import SubjectPrestigeBadge from '~/components/SubjectPrestigeBadge';
import type { SpotlightAppGrouping, SpotlightExtraHighlight } from '~/types';

const AICardModal = lazyWithRetry(
  () => import('~/components/Modals/AICardModal')
);

export interface HomeSpotlightItem extends SpotlightAppGrouping {
  id: number;
  contentType: 'subject' | 'video' | 'build' | 'url' | 'picture' | 'moment';
  category?: string;
  badgeLabel?: string;
  helpfulCount?: number;
  isHelpful?: boolean;
  isCelebrationMoment?: boolean;
  momentPath?: string;
  nativePath?: string;
  likeCount?: number;
  isLiked?: boolean;
  commentCount?: number;
  cardId?: number;
  title: string;
  description?: string;
  thumbUrl?: string | null;
  coverUrl?: string | null;
  uploader: {
    id: number;
    username: string;
    profilePicUrl?: string | null;
  };
  timeStamp: number;
  rewardLevel?: number;
  path: string;
  signalLabel: string;
  // Live Member Activity Pulse (API 2.7.66); native items mirror the line
  // in signalLabel for older clients.
  activityLine?: string;
  recentActors?: SpotlightActor[];
  isEditorialBoost?: boolean;
  prestigeLevel?: number;
  prestigeQualifiedCommenters?: number;
  sparkPoints?: number;
  sparkLevelMin?: number;
  sparkNextLevelAt?: number | null;
}

const portraitTabletMediaQuery = `(min-width: ${desktopMinWidth}) and (max-width: ${tabletMaxWidth}) and (orientation: portrait)`;

const BADGES: Record<string, [label: string, icon: string]> = {
  build: ['Lumine App', 'rocket'],
  picture: ['Picture', 'image'],
  video: ['Video', 'film'],
  subject: ['Subject', 'bolt'],
  url: ['Link', 'link'],
  arena: ['Arena', 'trophy'],
  grammarbles: ['Grammarbles', 'spell-check'],
  chess: ['Chess', 'chess'],
  wordle: ['Wordle', 'font'],
  ai_card: ['AI Card', 'cards-blank'],
  public_group: ['New Group', 'users'],
  milestone: ['Milestone', 'trophy'],
  build_milestone: ['App Milestone', 'flag'],
  build_article: ['Article', 'file-text'],
  build_book: ['Book', 'book-open'],
  build_world: ['World', 'globe'],
  build_creation: ['Creation', 'wand-magic-sparkles']
};

const APP_BADGES: Record<string, [label: string, icon: string]> = {
  'Red Square': ['Red Square', 'crown'],
  'Math Lab': ['Math Lab', 'plus'],
  Newspaper: ['Newspaper', 'file-text'],
  'Twinkle Newspaper': ['Newspaper', 'file-text'],
  'Book Maker': ['Book Maker', 'book-open'],
  'Twinkle Book Maker': ['Book Maker', 'book-open'],
  'Twinkle Explorers': ['Twinkle Explorers', 'globe']
};

function badgeFor(item: HomeSpotlightItem): [label: string, icon: string] {
  if (item.contentType !== 'moment') return BADGES[item.contentType];
  // a new public chat group (API 2.7.65): the server's "New Group" label
  if (isPublicGroupSpotlight(item)) {
    return [publicGroupBadgeLabel(item), BADGES.public_group[1]];
  }
  // a community achievement: the server's own label ("Big Donor", ...)
  if (isMilestoneSpotlight(item)) {
    return [milestoneBadgeLabel(item), BADGES.milestone[1]];
  }
  const category = BADGES[item.category || ''] || BADGES.build_creation;
  if (!item.category?.startsWith('build_')) return category;
  return APP_BADGES[item.badgeLabel || ''] || category;
}

const outerWrapClass = css`
  height: 100%;
  width: 100%;
  padding-right: 0.8rem;
  box-sizing: border-box;
  @media (max-width: ${mobileMaxWidth}) {
    padding-left: 0.8rem;
    padding-right: 0.6rem;
  }
`;

const cardClass = css`
  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 1.15rem 1.35rem;
  border-radius: 14px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
  box-sizing: border-box;
  overflow: hidden;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.95rem 1.05rem;
    gap: 0.65rem;
    border-radius: 12px;
  }
`;

// The live carousel: full-height prev/next rails docked to the card's far
// edges (the pre-refresh Featured layout), content in between. Big, far-apart
// targets are what make browsing on a phone effortless.
const shellClass = css`
  height: 100%;
  width: 100%;
  display: flex;
  align-items: stretch;
  border-radius: 14px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
  box-sizing: border-box;
  overflow: hidden;
  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 12px;
  }
`;

const contentClass = css`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 1.15rem 1.35rem;
  box-sizing: border-box;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.95rem 0.95rem;
    gap: 0.65rem;
  }
`;

const railClass = css`
  flex: 0 0 38px;
  width: 38px;
  min-width: 36px;
  padding: 0;
  margin: 0;
  border: none;
  background: var(--tw-well, #f8fafc);
  color: var(--tw-muted, #64748b);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.4rem;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition:
    background 0.14s ease,
    color 0.14s ease;
  &[data-side='previous'] {
    border-right: 1px solid var(--tw-line, #e2e8f0);
  }
  &[data-side='next'] {
    border-left: 1px solid var(--tw-line, #e2e8f0);
  }
  &:hover {
    background: var(--tw-well-hover, #f1f5f9);
    color: var(--tw-ink, #0f172a);
  }
  &:active {
    background: #e2e8f0;
    color: var(--tw-ink, #0f172a);
  }
  /* No blue focus box (Mikey 12-09): a tap or click leaves the rail as it
     was; keyboard focus gets the same quiet tint as hover. */
  &:focus,
  &:focus-visible {
    outline: none;
  }
  &:focus-visible {
    background: var(--tw-well-hover, #f1f5f9);
    color: var(--tw-ink, #0f172a);
  }
  @media (forced-colors: active) {
    &:focus-visible {
      outline: 2px solid Highlight;
      outline-offset: -3px;
    }
  }
  &:disabled {
    cursor: default;
    color: var(--tw-faint, #94a3b8);
    background: var(--tw-well, #f8fafc);
  }
  @media (max-width: ${mobileMaxWidth}) {
    flex-basis: 36px;
    width: 36px;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const topBarClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  min-width: 0;
`;

const loadingLayoutClass = css`
  flex: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-rows: auto 1fr;
  align-items: center;
  gap: 0.85rem 1.1rem;
  > :first-child {
    grid-column: 1 / -1;
  }
  span {
    background-color: #dce3ec;
  }
  @media (prefers-reduced-motion: reduce) {
    span { animation: none; }
  }
`;
const loadingBadge = skeletonBar({ width: '7rem', height: '1.2rem' });
const loadingTitle = skeletonBar({ width: '88%', height: '1.5rem' });
const loadingSubtitle = skeletonBar({ width: '65%', height: '1rem' });
const loadingThumb = skeletonBar({ width: '6.8rem', height: '6.8rem', radius: 8 });

const hotBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: 0.01em;
  color: #1e293b;
  white-space: nowrap;
  flex-shrink: 0;
  > svg {
    color: #f97316;
  }
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.08rem;
  }
`;

const typeBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  align-self: flex-start;
  max-width: 100%;
  padding: 0.16rem 0.6rem;
  color: #334155;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  border-radius: 6px;
  font-size: 1.1rem;
  font-weight: 700;
  white-space: nowrap;
  flex-shrink: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  /* a community milestone: warm, quiet, same rounded square */
  &[data-tone='milestone'] {
    color: #92400e;
    border-color: #fcd34d;
    background: #fffbeb;
    > svg {
      color: #d97706;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.02rem;
    padding: 0.12rem 0.5rem;
  }
`;

const controlsGroupClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  flex-shrink: 0;
`;

const counterClass = css`
  font-size: 1.15rem;
  font-weight: 700;
  color: #64748b;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  margin-right: 0.15rem;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.08rem;
  }
`;

const exploreLinkClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  height: 2.6rem;
  padding: 0 0.75rem;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #1e293b;
  font-size: 1.18rem;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  transition:
    background 0.14s ease,
    border-color 0.14s ease;
  &:hover {
    background: #f8fafc;
    border-color: #cbd5e1;
    text-decoration: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    height: 2.4rem;
    padding: 0 0.6rem;
    font-size: 1.08rem;
  }
  @media ${portraitTabletMediaQuery} {
    padding: 0 0.6rem;
  }
`;

const bodyLinkClass = css`
  display: flex;
  align-items: center;
  gap: 1.1rem;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  text-decoration: none;
  color: inherit;
  border-radius: 10px;
  padding: 0.25rem;
  margin: -0.25rem;
  transition: background 0.14s ease;
  &:hover {
    background: #f8fafc;
    text-decoration: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.85rem;
  }
  /* grouped: the lead shares its row with the app's highlights, so the
     artwork must never paint past the space the link actually gets */
  [data-has-app-highlights='true'] & {
    overflow: hidden;
  }
`;

// The lead story, plus (for a grouped app slot) its "More from this app"
// rows. The panel is a fixed 17rem, so on desktop the rows sit beside the
// lead instead of stacking under it: topbar + lead row + meta row fit with
// room for a 6.4rem thumbnail, a badge and a two-line title. On phones the
// one row stacks below a smaller lead.
const leadRowClass = css`
  display: flex;
  align-items: stretch;
  gap: 1.1rem;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
    gap: 0.65rem;
  }
`;

// One tile height; the width follows the artwork (spotlightThumbShape) so a
// wide Quest painting or a 3:4 boss portrait is never cut to a square.
const thumbWrapClass = css`
  --spotlight-thumb-h: 8.6rem;
  position: relative;
  height: var(--spotlight-thumb-h);
  width: var(--spotlight-thumb-h);
  flex-shrink: 0;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid rgba(15, 23, 42, 0.1);
  background: #f1f5f9;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: width 0.18s ease;
  &[data-shape='wide'] {
    width: calc(var(--spotlight-thumb-h) * 1.6);
  }
  &[data-shape='portrait'] {
    width: calc(var(--spotlight-thumb-h) * 0.78);
    img {
      object-position: center 22%;
    }
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    opacity: 1;
    transition: opacity 0.18s ease;
  }
  &[data-loaded='false'] img {
    opacity: 0;
  }
  &[data-group-fallback='true'] {
    background: #eff6ff;
    border-color: rgba(37, 99, 235, 0.16);
    color: #2563eb;
    font-size: 2.6rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    --spotlight-thumb-h: 6.8rem;
    border-radius: 8px;
    &[data-shape='wide'] {
      width: calc(var(--spotlight-thumb-h) * 1.45);
    }
  }
  /* "More from this app" rows take height from the thumbnail, never from
     the card: the side rails and meta row keep their place. */
  [data-has-app-highlights='true'] & {
    --spotlight-thumb-h: 6.4rem;
    max-height: 100%;
  }
  @media (max-width: ${mobileMaxWidth}) {
    [data-has-app-highlights='true'] & {
      --spotlight-thumb-h: 5.4rem;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
    img {
      transition: none;
    }
  }
`;

const textColClass = css`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.35rem;
  flex: 1 1 auto;
  min-width: 0;
`;

const titleClass = css`
  margin: 0;
  font-size: 1.55rem;
  font-weight: 800;
  line-height: 1.28;
  color: #0f172a;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.35rem;
  }
`;

const descClass = css`
  margin: 0;
  font-size: 1.25rem;
  line-height: 1.35;
  color: #475569;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  @media (max-width: ${mobileMaxWidth}) {
    display: none;
  }
  [data-has-app-highlights='true'] & {
    display: none;
  }
`;

const metaRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  min-width: 0;
  font-size: 1.2rem;
  color: #64748b;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.12rem;
  }
`;

const helpfulClass = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.25rem 0.65rem;
  color: #475569;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  font: inherit;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    background-color 0.14s ease,
    border-color 0.14s ease,
    color 0.14s ease,
    opacity 0.14s ease,
    transform 0.1s ease;
  @media (max-width: ${mobileMaxWidth}) {
    &::before {
      content: '';
      position: absolute;
      inset: -0.8rem -0.3rem;
    }
  }
  &[aria-pressed='true'] {
    color: #0f172a;
    border-color: #94a3b8;
    background: #f1f5f9;
  }
  &[data-liked='true'] {
    color: #1d4ed8;
    border-color: #93c5fd;
    background: #eff6ff;
  }
  &:active:not(:disabled) {
    transform: scale(0.96);
    background: #f1f5f9;
    border-color: #cbd5e1;
  }
  &:disabled {
    cursor: default;
    opacity: 0.6;
  }
  &[data-pending='true'] {
    cursor: progress;
    opacity: 0.72;
    background: #f8fafc;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
    &:active:not(:disabled) {
      transform: none;
    }
  }
`;

const helpfulIconSlotClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.15em;
  flex-shrink: 0;
`;

const celebrationActionsClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  margin-left: auto;
  flex-shrink: 0;
  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.8rem;
  }
`;

const commentLinkClass = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.25rem 0.65rem;
  color: #475569;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  font: inherit;
  font-weight: 600;
  white-space: nowrap;
  text-decoration: none;
  transition:
    background-color 0.14s ease,
    border-color 0.14s ease,
    color 0.14s ease;
  @media (max-width: ${mobileMaxWidth}) {
    &::before {
      content: '';
      position: absolute;
      inset: -0.8rem -0.3rem;
    }
  }
  &:hover {
    background: #f8fafc;
    border-color: #cbd5e1;
    color: #0f172a;
    text-decoration: none;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const reactionCountClass = css`
  font-variant-numeric: tabular-nums;
`;

const reactionLabelDesktopClass = css`
  @media (max-width: ${mobileMaxWidth}) {
    display: none;
  }
`;

const authorClass = css`
  flex-shrink: 0;
  font-weight: 600;
  color: #334155;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 12rem;
  @media (max-width: ${mobileMaxWidth}) {
    min-width: 7rem;
    max-width: 11rem;
  }
`;

const badgeRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
  flex-wrap: nowrap;
`;

const moreFromAppClass = css`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.25rem;
  min-width: 0;
  flex: 0 0 clamp(15rem, 40%, 24rem);
  @media (max-width: ${mobileMaxWidth}) {
    flex: 0 0 auto;
    /* one row: the visible entry's own link, then its own "+N" control */
    flex-direction: row;
    align-items: center;
    gap: 0.4rem;
    > a {
      flex: 1 1 auto;
    }
    > a[data-mobile-hidden='true'] {
      display: none;
    }
  }
`;

const moreFromAppRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  height: 2.15rem;
  padding: 0 0.55rem;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #f8fafc;
  color: #1e293b;
  font-size: 1.15rem;
  text-decoration: none;
  transition:
    background 0.14s ease,
    border-color 0.14s ease;
  &:hover {
    background: #f1f5f9;
    border-color: #cbd5e1;
    text-decoration: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    height: 2.2rem;
    font-size: 1.08rem;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const moreFromAppDotClass = css`
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 2px;
  background: #f97316;
  flex-shrink: 0;
`;

const moreFromAppTitleClass = css`
  flex: 1 1 auto;
  min-width: 0;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const moreFromAppUploaderClass = css`
  color: #64748b;
  font-weight: 600;
`;

// "Also in Chess:" + "+3 more". Fits inside the grouped lead row's 6.4rem
// thumbnail height with two rows; on phones (one stacked row) the label
// hides and the count rides on the row itself so the card never grows.
const moreFromAppHeaderClass = css`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  height: 1.4rem;
  font-size: 1.05rem;
  font-weight: 700;
  color: #64748b;
  @media (max-width: ${mobileMaxWidth}) {
    display: none;
  }
`;

const moreFromAppLabelClass = css`
  flex: 1 1 auto;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const moreFromAppCountClass = css`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  height: 1.5rem;
  padding: 0 0.5rem;
  border-radius: 9999px;
  border: 1px solid #e2e8f0;
  background: #fff;
  color: #475569;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  &[data-mobile-only='true'] {
    display: none;
    @media (max-width: ${mobileMaxWidth}) {
      display: inline-flex;
    }
  }
`;

// The phone-only "+N" control: a tap target of its own beside the row link.
const moreFromAppStepClass = css`
  height: 2.2rem;
  padding: 0 0.7rem;
  cursor: pointer;
  font-family: inherit;
`;

const signalClass = css`
  font-weight: 600;
  color: #475569;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

// The live pulse: who is here right now leads, the creator trails quietly.
const pulseClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  flex: 0 1 auto;
  min-width: 0;
`;

const pulseLineClass = css`
  font-weight: 700;
  color: #1e293b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
`;

const creatorCaptionClass = css`
  flex: 0 1 auto;
  min-width: 2.5rem;
  max-width: 12rem;
  color: #94a3b8;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const avatarStackClass = css`
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  padding-left: 0.35rem;
  > span {
    width: 2rem;
    height: 2rem;
    margin-left: -0.55rem;
    border-radius: 50%;
    box-shadow: 0 0 0 1.5px var(--tw-surface, #ffffff);
    background: #e2e8f0;
    color: #475569;
    font-size: 1rem;
    font-weight: 800;
    line-height: 2rem;
    text-align: center;
    text-transform: uppercase;
    overflow: hidden;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  @media (max-width: ${mobileMaxWidth}) {
    > span {
      width: 1.8rem;
      height: 1.8rem;
      line-height: 1.8rem;
    }
  }
`;

function ActorStack({ actors }: { actors: SpotlightActor[] }) {
  if (!actors.length) return null;
  return (
    <span
      className={avatarStackClass}
      aria-label={actors.map((actor) => actor.username).join(', ')}
      role="img"
      data-testid="spotlight-actor-stack"
    >
      {actors.map((actor, index) => (
        <span
          key={actor.id}
          title={actor.username}
          style={{ zIndex: actors.length - index }}
        >
          <ActorAvatar actor={actor} />
        </span>
      ))}
    </span>
  );
}

// A missing or broken photo (404, blocked CDN) shows the username initial.
function ActorAvatar({ actor }: { actor: SpotlightActor }) {
  const src = spotlightAvatarSrc(actor.profilePicUrl, cloudFrontURL);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || failedSrc === src) return <>{actor.username.charAt(0)}</>;
  return (
    <img src={src} alt="" loading="lazy" onError={() => setFailedSrc(src)} />
  );
}

export default function Spotlight({
  style
}: {
  isLoggedIn?: boolean;
  style?: React.CSSProperties;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  return <SpotlightCarousel key={userId || 0} userId={userId} style={style} />;
}

function SpotlightCarousel({
  userId,
  style
}: {
  userId?: number;
  style?: React.CSSProperties;
}) {
  const navigate = useNavigate();
  const loadHomeSpotlight = useAppContext(
    (v) => v.requestHelpers.loadHomeSpotlight
  );
  const toggleHelpful = useAppContext(
    (v) => v.requestHelpers.toggleSpotlightHelpful
  );
  const likeContent = useAppContext((v) => v.requestHelpers.likeContent);
  const onLikeContent = useContentContext((v) => v.actions.onLikeContent);
  const openSignin = useAppContext((v) => v.user.actions.onOpenSigninModal);
  const showChessPuzzle = useHomeContext(
    (v) => v.actions.onSetChessPuzzleModalShown
  );
  const selectChannel = useChatContext(
    (v) => v.actions.onUpdateSelectedChannelId
  );
  const showWordle = useChatContext((v) => v.actions.onSetWordleModalShown);
  const spotlightCache: SpotlightCache<HomeSpotlightItem> | null =
    useHomeContext((v) => v.state?.spotlightCache) ?? null;
  const onSetSpotlightCache = useHomeContext(
    (v) => v.actions.onSetSpotlightCache
  );
  const viewerId = Number(userId || 0);
  // Read once on mount: a carousel this viewer saw recently paints at 0ms.
  const [cached] = useState(() =>
    readSpotlightCache<HomeSpotlightItem>(spotlightCache, viewerId)
  );
  const [items, setItems] = useState<HomeSpotlightItem[]>(
    () => cached?.items || []
  );
  const [loaded, setLoaded] = useState(!!cached);
  const [currentIndex, setCurrentIndex] = useState(() =>
    cached
      ? Math.min(
          Math.max(0, Number(cached.currentIndex) || 0),
          cached.items.length - 1
        )
      : 0
  );
  const [nextOffset, setNextOffset] = useState<number | null>(
    () => cached?.nextOffset ?? null
  );
  const [requestedOffset, setRequestedOffset] = useState<number | null>(
    cached ? null : 0
  );
  const [failedOffset, setFailedOffset] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  // Phones show one grouped row; "+N" steps to the next received row so each
  // entry stays reachable at its own path. Keyed to the slot it was used on.
  const [mobileHighlightStep, setMobileHighlightStep] = useState({
    slotKey: '',
    step: 0
  });
  const [cardId, setCardId] = useState<number | null>(null);
  const [savingHelpful, setSavingHelpful] = useState<number | null>(null);
  const [helpfulError, setHelpfulError] = useState<number | null>(null);
  const [savingLike, setSavingLike] = useState<number | null>(null);
  const [likeError, setLikeError] = useState<number | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [thumbShapes, setThumbShapes] = useState<
    Record<string, SpotlightThumbShape>
  >({});
  const [visit] = useState(spotlightVisit);
  const element = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const currentIndexRef = useRef(currentIndex);
  const advanceAfterLoad = useRef<'next' | 'auto' | null>(null);
  const knownItems = useRef<Set<string>>(
    new Set(
      (cached?.items || []).map((item) => `${item.contentType}:${item.id}`)
    )
  );
  const fetchedAtRef = useRef(cached?.fetchedAt || 0);
  // Persist the displayed slide while it belongs to this viewer. An old
  // carousel must never write its snapshot back during logout cleanup.
  useEffect(() => {
    if (!items.length || !onSetSpotlightCache) return;
    onSetSpotlightCache({
      viewerId, items, nextOffset, currentIndex, fetchedAt: fetchedAtRef.current
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerId, items, nextOffset, currentIndex]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    if (requestedOffset === null) return;
    const offset = requestedOffset;
    const controller = new AbortController();
    async function load() {
      try {
        const res = await loadHomeSpotlight({
          offset,
          limit: 12,
          signal: controller.signal
        });
        if (controller.signal.aborted) return;
        const fresh: HomeSpotlightItem[] = [];
        for (const item of res.items as HomeSpotlightItem[]) {
          const key = `${item.contentType}:${item.id}`;
          if (!knownItems.current.has(key)) {
            knownItems.current.add(key);
            fresh.push(item);
          }
        }
        const cursor =
          res.hasMore &&
          Number.isSafeInteger(res.nextOffset) &&
          res.nextOffset > offset
            ? res.nextOffset
            : null;
        if (offset === 0) fetchedAtRef.current = Date.now();
        setItems((previous) => [...previous, ...fresh]);
        setNextOffset(cursor);
        if (advanceAfterLoad.current && (fresh.length || cursor === null)) {
          const kind = advanceAfterLoad.current;
          advanceAfterLoad.current = null;
          if (kind === 'next' || document.visibilityState === 'visible') {
            const position = fresh.length ? currentIndexRef.current + 1 : 0;
            visit.move(kind, position);
            setCurrentIndex(position);
          }
        }
      } catch {
        if (!controller.signal.aborted) {
          advanceAfterLoad.current = null;
          setFailedOffset(requestedOffset);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoaded(true);
          setRequestedOffset(null);
        }
      }
    }
    void load();
    return () => controller.abort();
    // The parent remounts the carousel when the viewer changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedOffset]);

  useEffect(() => {
    if (
      nextOffset !== null &&
      failedOffset === null &&
      requestedOffset === null &&
      items.length - 1 - currentIndex <= 3
    ) {
      setRequestedOffset(nextOffset);
    }
  }, [currentIndex, items.length, nextOffset, requestedOffset, failedOffset]);

  const handleNext = useCallback((kind: 'next' | 'auto') => {
    if (currentIndex < items.length - 1) {
      visit.move(kind, currentIndex + 1);
      setCurrentIndex(currentIndex + 1);
    } else if (nextOffset !== null) {
      if (advanceAfterLoad.current !== 'next') advanceAfterLoad.current = kind;
      setFailedOffset(null);
      setRequestedOffset(nextOffset);
    } else {
      visit.move(kind, 0);
      setCurrentIndex(0);
    }
  }, [currentIndex, items.length, nextOffset, visit]);

  useEffect(() => {
    if (items.length <= 1 || paused || cardId || failedOffset !== null) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') handleNext('auto');
    }, 6000);
    return () => window.clearInterval(timer);
  }, [items.length, paused, cardId, failedOffset, handleNext]);

  useEffect(() => {
    if (currentIndex >= items.length && items.length > 0) {
      setCurrentIndex(0);
    }
  }, [currentIndex, items.length]);

  const activeItem = items[currentIndex];

  useEffect(() => {
    if (!element.current || !items.length) return;
    return observeForeground(element.current, () => {
      if (visit.expose(currentIndexRef.current)) {
        trackEvent('spotlight_shown', {
          surface: 'home_spotlight',
          board_size_band: countBand(items.length)
        });
      }
    });
  }, [visit, items.length]);
  useEffect(() => {
    let hiddenAt: number | null =
      typeof document !== 'undefined' && document.visibilityState === 'hidden'
        ? Date.now()
        : null;
    function onVisibilityChange() {
      hiddenAt =
        document.visibilityState === 'hidden' ? Date.now() : null;
    }
    function leave(isPageHide = false) {
      const summary = visit.finish('leave');
      if (!summary) return;
      const isVisible = isAnalyticsTabVisible();
      const hiddenForMs =
        !isVisible && hiddenAt !== null ? Date.now() - hiddenAt : 0;
      if (
        !shouldEmitSpotlightLeave({
          isRecentlyActive: isAnalyticsUserRecentlyActive(),
          isVisible,
          isPageHide,
          hiddenForMs
        })
      ) {
        return;
      }
      trackEvent('spotlight_browse', summary);
    }
    function onPageHide() {
      leave(true);
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      leave(false);
    };
  }, [visit]);

  if (!loaded && items.length === 0) {
    return (
      <div className={outerWrapClass} style={style}>
        <div className={cardClass} role="status" aria-label="Loading Spotlight" aria-busy="true">
          <div className={loadingLayoutClass} aria-hidden="true">
            <span className={loadingBadge} />
            <div className={textColClass}>
              <span className={loadingTitle} />
              <span className={loadingSubtitle} />
            </div>
            <span className={loadingThumb} />
          </div>
        </div>
      </div>
    );
  }

  if (!activeItem) {
    return (
      <div className={outerWrapClass} style={style}>
        <div className={cardClass}>
          <div className={topBarClass}>
            <span className={hotBadgeClass}>
              <Icon icon="fire" />
              <span>Hottest Today</span>
            </span>
            <Link to="/explore" className={exploreLinkClass}>
              <span>Explore</span>
              <Icon icon="arrow-right" />
            </Link>
          </div>
          {failedOffset === 0 ? (
            <button
              type="button"
              className={exploreLinkClass}
              onClick={() => {
                setFailedOffset(null);
                setRequestedOffset(0);
              }}
            >
              Retry Spotlight
            </button>
          ) : (
            <Link to="/explore" className={bodyLinkClass}>
              <div className={textColClass}>
                <h3 className={titleClass}>
                  Discover trending apps, videos, subjects &amp; links
                </h3>
                <p className={descClass}>
                  See what creators across Twinkle are making right now.
                </p>
              </div>
            </Link>
          )}
        </div>
      </div>
    );
  }

  const [badgeLabel, badgeIcon] = badgeFor(activeItem);
  const mediaUrl = activeItem.coverUrl || activeItem.thumbUrl || null;
  const imageKey = `${activeItem.contentType}:${activeItem.id}:${mediaUrl || ''}`;
  const showMedia = Boolean(mediaUrl && !brokenImages[imageKey]);
  // The shape belongs to the artwork URL, not the item: two items sharing
  // one cover (or a URL already in the browser cache) resolve at once
  // instead of waiting on an onLoad that never fires.
  const thumbShape = mediaUrl ? thumbShapes[mediaUrl] : undefined;
  const navigable = items.length > 1 || nextOffset !== null;
  const extraHighlights = getSpotlightExtraHighlights(activeItem);
  const groupTotal = Number(
    activeItem.groupHighlightCount || activeItem.appHighlightCount || 0
  );
  const {
    desktop: moreHighlightCount,
    mobile: mobileMoreHighlightCount
  } = countHiddenSpotlightHighlights({
    groupTotal,
    shownCount: extraHighlights.length
  });
  const isMilestone = isMilestoneSpotlight(activeItem);
  const isCelebrationMoment = isCelebrationMomentItem(activeItem);
  const activeTargetPath = getSpotlightItemTargetPath(activeItem);
  const isSavingHelpful = savingHelpful === activeItem.id;
  const isSavingLike = savingLike === activeItem.id;
  const slotKey = `${activeItem.contentType}:${activeItem.id}`;
  const mobileVisibleIndex = extraHighlights.length
    ? (mobileHighlightStep.slotKey === slotKey ? mobileHighlightStep.step : 0) %
      extraHighlights.length
    : 0;
  const pulse = getSpotlightPulse(activeItem);
  const { id: uploaderId, username: uploaderUsername } =
    activeItem.uploader || {};
  const uploaderName =
    uploaderId && uploaderUsername ? (
      <UsernameText
        plain
        user={{ id: uploaderId, username: uploaderUsername }}
      />
    ) : (
      uploaderUsername
    );
  const groupLabel = activeItem.appTitle || badgeLabel;
  const groupHeader = isMilestone ? 'More milestones' : `Also in ${groupLabel}`;
  const loadingNext =
    requestedOffset !== null && currentIndex === items.length - 1;

  return (
    <ErrorBoundary componentPath="Home/Stories/Featured/Spotlight">
      <div
        ref={element}
        className={outerWrapClass}
        style={style}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <div className={shellClass} data-testid="home-spotlight-carousel">
          {navigable && (
            <button
              type="button"
              aria-label="Previous spotlight item"
              data-side="previous"
              className={railClass}
              disabled={!currentIndex && nextOffset !== null}
              onClick={handlePrevious}
            >
              <Icon icon="chevron-left" />
            </button>
          )}
          <div
            className={contentClass}
            data-has-app-highlights={extraHighlights.length > 0 || undefined}
            onTouchStart={navigable ? handleTouchStart : undefined}
            onTouchEnd={navigable ? handleTouchEnd : undefined}
            onTouchCancel={() => {
              touchStart.current = null;
            }}
          >
            <div className={topBarClass}>
              <span className={hotBadgeClass}>
                <Icon icon="fire" />
                <span>Hottest Today</span>
              </span>
              <div className={controlsGroupClass}>
                <span className={counterClass}>#{currentIndex + 1}</span>
                <Link to="/explore" className={exploreLinkClass}>
                  <span>Explore</span>
                  <Icon icon="arrow-right" />
                </Link>
              </div>
            </div>

            <div className={leadRowClass}>
              <Link
                to={activeTargetPath}
                className={bodyLinkClass}
                onClick={handleOpen}
              >
                {showMedia && mediaUrl ? (
                  <div
                    className={thumbWrapClass}
                    data-shape={thumbShape || 'square'}
                    data-loaded={thumbShape ? 'true' : 'false'}
                  >
                    <img
                      key={mediaUrl}
                      ref={resolveCachedThumb}
                      src={mediaUrl}
                      alt={activeItem.title}
                      onLoad={(event) => recordThumbShape(event.currentTarget)}
                      onError={() =>
                        setBrokenImages((prev) => ({
                          ...prev,
                          [imageKey]: true
                        }))
                      }
                    />
                  </div>
                ) : isPublicGroupSpotlight(activeItem) ? (
                  <div
                    className={thumbWrapClass}
                    data-shape="square"
                    data-loaded="true"
                    data-group-fallback="true"
                    aria-hidden="true"
                  >
                    <Icon icon="users" />
                  </div>
                ) : null}
                <div className={textColClass}>
                  <span className={badgeRowClass}>
                    <span
                      className={typeBadgeClass}
                      data-tone={isMilestone ? 'milestone' : undefined}
                    >
                      <Icon icon={badgeIcon} />
                      {badgeLabel}
                    </span>
                    {activeItem.contentType === 'subject' && (
                      <SubjectPrestigeBadge
                        compact
                        level={activeItem.prestigeLevel}
                        sparkPoints={activeItem.sparkPoints}
                        sparkLevelMin={activeItem.sparkLevelMin}
                        sparkNextLevelAt={activeItem.sparkNextLevelAt}
                        qualifiedCommenters={
                          activeItem.prestigeQualifiedCommenters
                        }
                      />
                    )}
                  </span>
                  <h3 className={titleClass}>
                    <TitleInKorean
                      text={activeItem.title}
                      card={`spotlight ${activeItem.title}`}
                    />
                  </h3>
                  {activeItem.description ? (
                    <p className={descClass}>
                      <TitleInKorean
                        text={activeItem.description}
                        card={`spotlight ${activeItem.title}`}
                        quiet={isEnglish(activeItem.title)}
                      />
                    </p>
                  ) : null}
                </div>
              </Link>
              {extraHighlights.length > 0 && (
                <nav
                  className={moreFromAppClass}
                  aria-label={groupHeader}
                >
                  <div className={moreFromAppHeaderClass}>
                    <span className={moreFromAppLabelClass}>
                      {groupHeader}:
                    </span>
                    {moreHighlightCount > 0 && (
                      <span className={moreFromAppCountClass}>
                        +{moreHighlightCount} more
                      </span>
                    )}
                  </div>
                  {extraHighlights.map((highlight, index) => {
                    const label = spotlightHighlightLabel(highlight);
                    const highlightTargetPath =
                      getSpotlightItemTargetPath(highlight);
                    const uploader = String(
                      highlight.uploaderUsername || ''
                    ).trim();
                    return (
                      <Link
                        key={`${highlight.contentType}:${highlight.id}`}
                        to={highlightTargetPath}
                        className={moreFromAppRowClass}
                        data-mobile-hidden={
                          index !== mobileVisibleIndex || undefined
                        }
                        title={
                          label ? `${highlight.title} · ${label}` : highlight.title
                        }
                        onClick={(event) => {
                          event.stopPropagation();
                          handleOpenHighlight(highlight, event);
                        }}
                      >
                        <span className={moreFromAppDotClass} aria-hidden="true" />
                        <span className={moreFromAppTitleClass}>
                          {uploader ? (
                            <span className={moreFromAppUploaderClass}>
                              {uploader} ·{' '}
                            </span>
                          ) : null}
                          {highlight.title}
                        </span>
                      </Link>
                    );
                  })}
                  {mobileMoreHighlightCount > 0 &&
                    (extraHighlights.length > 1 ? (
                      <button
                        type="button"
                        className={cx(moreFromAppCountClass, moreFromAppStepClass)}
                        data-mobile-only="true"
                        aria-label={`Show the next ${isMilestone ? 'milestone' : 'highlight'} (${mobileVisibleIndex + 1} of ${extraHighlights.length} shown)`}
                        onClick={(event) => {
                          event.stopPropagation();
                          event.preventDefault();
                          setMobileHighlightStep({
                            slotKey,
                            step: mobileVisibleIndex + 1
                          });
                        }}
                      >
                        +{mobileMoreHighlightCount}
                      </button>
                    ) : (
                      <span
                        className={moreFromAppCountClass}
                        data-mobile-only="true"
                      >
                        +{mobileMoreHighlightCount}
                      </span>
                    ))}
                </nav>
              )}
            </div>
            <div className={metaRowClass}>
              {pulse.creatorIsCaption ? (
                <>
                  <span className={pulseClass}>
                    <ActorStack actors={pulse.actors} />
                    {pulse.line ? (
                      <span className={pulseLineClass}>{pulse.line}</span>
                    ) : null}
                  </span>
                  <span className={creatorCaptionClass}>
                    by {uploaderName}
                  </span>
                </>
              ) : (
                <>
                  <ActorStack actors={pulse.actors} />
                  <span className={authorClass}>
                    {uploaderName}
                  </span>
                  {activeItem.uploader?.username && pulse.line && (
                    <span aria-hidden="true">·</span>
                  )}
                  <span className={signalClass}>{pulse.line}</span>
                </>
              )}
              {isCelebrationMoment ? (
                <span className={celebrationActionsClass}>
                  <button
                    type="button"
                    className={helpfulClass}
                    data-liked={activeItem.isLiked ? 'true' : undefined}
                    aria-pressed={!!activeItem.isLiked}
                    aria-label={
                      activeItem.isLiked ? 'Unlike this moment' : 'Like this moment'
                    }
                    title={
                      userId
                        ? activeItem.isLiked
                          ? 'Unlike this moment'
                          : 'Like this moment'
                        : 'Sign in to like this moment'
                    }
                    aria-busy={isSavingLike}
                    data-pending={isSavingLike ? 'true' : undefined}
                    disabled={savingLike !== null}
                    data-testid="spotlight-like-button"
                    onClick={handleLikeMoment}
                  >
                    <span className={helpfulIconSlotClass} aria-hidden="true">
                      {isSavingLike ? (
                        <Icon icon="spinner" pulse />
                      ) : (
                        <Icon icon="thumbs-up" />
                      )}
                    </span>
                    <span className={reactionLabelDesktopClass}>
                      {activeItem.isLiked ? 'Liked' : 'Like'}
                    </span>
                    {activeItem.likeCount ? (
                      <span className={reactionCountClass}>
                        {activeItem.likeCount}
                      </span>
                    ) : null}
                  </button>
                  <Link
                    to={activeTargetPath}
                    className={commentLinkClass}
                    data-testid="spotlight-comment-link"
                    aria-label="Comment on this moment"
                    title="Open celebration thread and comments"
                    onClick={handleOpen}
                  >
                    <span className={helpfulIconSlotClass} aria-hidden="true">
                      <Icon icon="comment-alt" />
                    </span>
                    <span className={reactionLabelDesktopClass}>Comment</span>
                    {activeItem.commentCount ? (
                      <span className={reactionCountClass}>
                        {activeItem.commentCount}
                      </span>
                    ) : null}
                  </Link>
                </span>
              ) : activeItem.contentType === 'moment' ? (
                <button
                  type="button"
                  className={helpfulClass}
                  style={{ marginLeft: 'auto' }}
                  aria-pressed={!!activeItem.isHelpful}
                  title={
                    userId
                      ? 'Mark this moment as helpful'
                      : 'Sign in to mark this moment as helpful'
                  }
                  aria-busy={isSavingHelpful}
                  data-pending={isSavingHelpful ? 'true' : undefined}
                  disabled={savingHelpful !== null}
                  onClick={handleHelpful}
                >
                  <span className={helpfulIconSlotClass} aria-hidden="true">
                    {isSavingHelpful ? (
                      <Icon icon="spinner" pulse />
                    ) : (
                      <Icon icon="thumbs-up" />
                    )}
                  </span>
                  Helpful
                  {activeItem.helpfulCount
                    ? ` ${activeItem.helpfulCount}`
                    : ''}
                </button>
              ) : null}
            </div>
            {likeError === activeItem.id && isCelebrationMoment && (
              <span role="status">Couldn’t update Like. Try again.</span>
            )}
            {helpfulError === activeItem.id &&
              activeItem.contentType === 'moment' &&
              !isCelebrationMoment && (
                <span role="status">Couldn’t update Helpful. Try again.</span>
              )}
            {failedOffset !== null && currentIndex === items.length - 1 && (
              <span role="status">
                Couldn’t load more. Press Next to retry.
              </span>
            )}
          </div>
          {navigable && (
            <button
              type="button"
              aria-label="Next spotlight item"
              data-side="next"
              className={railClass}
              aria-busy={loadingNext || undefined}
              onClick={() => handleNext('next')}
            >
              <Icon
                icon={loadingNext ? 'spinner' : 'chevron-right'}
                pulse={loadingNext || undefined}
              />
            </button>
          )}
          {cardId !== null && (
            <React.Suspense fallback={null}>
              <AICardModal cardId={cardId} onHide={() => setCardId(null)} />
            </React.Suspense>
          )}
        </div>
      </div>
    </ErrorBoundary>
  );

  function recordThumbShape(img: HTMLImageElement) {
    const url = img.getAttribute('src');
    if (!url || !(img.naturalWidth > 0)) return;
    const shape = spotlightThumbShape(img.naturalWidth, img.naturalHeight);
    setThumbShapes((prev) =>
      prev[url] === shape ? prev : { ...prev, [url]: shape }
    );
  }

  // A cached image can be complete before React attaches onLoad. Reading it
  // at commit (before paint) shows it on the first frame.
  function resolveCachedThumb(img: HTMLImageElement | null) {
    if (img?.complete && img.naturalWidth > 0) recordThumbShape(img);
  }

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];
    touchStart.current =
      event.touches.length === 1 && touch
        ? { x: touch.clientX, y: touch.clientY }
        : null;
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    const start = touchStart.current;
    touchStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    // Horizontal flicks only: vertical page scrolls and taps fall through.
    if (Math.abs(dx) < 44 || Math.abs(dx) <= Math.abs(dy) * 1.4) return;
    if (dx < 0) return handleNext('next');
    if (currentIndex || nextOffset === null) handlePrevious();
  }

  function handlePrevious() {
    advanceAfterLoad.current = null;
    const position = (currentIndex - 1 + items.length) % items.length;
    visit.move('previous', position);
    setCurrentIndex(position);
  }

  async function handleLikeMoment() {
    if (!userId) return openSignin();
    if (savingLike !== null) return;
    const momentId = activeItem.id;
    setSavingLike(momentId);
    setLikeError(null);
    try {
      const likes = await likeContent({
        id: momentId,
        contentType: 'spotlightMoment'
      });
      if (!Array.isArray(likes)) {
        throw new Error('Invalid likes response');
      }
      const likeCount = likes.length;
      const isLiked = likes.some(
        (like: { id?: number }) => Number(like?.id) === viewerId
      );
      setItems((previous) =>
        previous.map((item) =>
          item.contentType === 'moment' && item.id === momentId
            ? { ...item, likeCount, isLiked }
            : item
        )
      );
      onLikeContent?.({
        likes,
        contentId: momentId,
        contentType: 'spotlightMoment'
      });
    } catch {
      setLikeError(momentId);
    } finally {
      setSavingLike(null);
    }
  }

  async function handleHelpful() {
    if (!userId) return openSignin();
    if (savingHelpful !== null) return;
    const momentId = activeItem.id;
    const wasHelpful = !!activeItem.isHelpful;
    setSavingHelpful(momentId);
    setHelpfulError(null);
    try {
      const { helpfulCount, isHelpful } = await toggleHelpful(momentId);
      setItems((previous) =>
        previous.map((item) =>
          item.contentType === 'moment' && item.id === momentId
            ? { ...item, helpfulCount, isHelpful }
            : item
        )
      );
    } catch (error) {
      setHelpfulError(momentId);
      reportFeatureHealth({
        feature: 'spotlight_helpful',
        outcome: 'error',
        detail: [wasHelpful ? 'unmark' : 'mark', featureHealthErrorCode(error)]
          .filter(Boolean)
          .join(':')
      });
    } finally {
      setSavingHelpful(null);
    }
  }

  function handleOpenHighlight(
    highlight: SpotlightExtraHighlight,
    event: React.MouseEvent<HTMLAnchorElement>
  ) {
    const summary = visit.finish('open');
    if (summary) trackEvent('spotlight_browse', summary);
    trackEvent('featured_click', {
      selection_mode: visit.selection(),
      position_band: countBand(currentIndex + 1),
      content_id: highlight.id,
      content_type: highlight.contentType,
      position: currentIndex + 1,
      board_size: items.length,
      surface: 'home_spotlight_app_highlight'
    });
    // A playground-game slot groups one category, so its highlights open
    // the same way the lead does.
    const category =
      highlight.category ||
      (highlight.contentType === 'moment' && activeItem.contentType === 'moment'
        ? activeItem.category
        : undefined);
    interceptInPlaceOpen(event, {
      contentType: highlight.contentType,
      category,
      cardId: highlight.cardId,
      path: getSpotlightItemTargetPath(highlight)
    });
  }

  function handleOpen(event: React.MouseEvent<HTMLAnchorElement>) {
    const summary = visit.finish('open');
    if (summary) trackEvent('spotlight_browse', summary);
    trackEvent('featured_click', {
      selection_mode: visit.selection(),
      position_band: countBand(currentIndex + 1),
      content_id: activeItem.id,
      content_type: activeItem.contentType,
      position: currentIndex + 1,
      board_size: items.length,
      surface: 'home_spotlight'
    });

    interceptInPlaceOpen(event, {
      contentType: activeItem.contentType,
      category: activeItem.category,
      cardId: activeItem.cardId,
      path: getSpotlightItemTargetPath(activeItem)
    });
  }

  // Legacy rolling-deploy fallback: older API payloads without /moments/:id or
  // /ai-card-summons/:id open AI Card modal / Chess / Wordle in place.
  function interceptInPlaceOpen(
    event: React.MouseEvent<HTMLAnchorElement>,
    {
      contentType,
      category,
      cardId,
      path
    }: {
      contentType: string;
      category?: string;
      cardId?: number;
      path?: string;
    }
  ) {
    if (
      contentType === 'moment' &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      const normalizedPath = String(path || '');
      if (
        normalizedPath.startsWith('/moments/') ||
        normalizedPath.startsWith('/ai-card-summons/')
      ) {
        return;
      }
      if (category === 'ai_card' && cardId) {
        event.preventDefault();
        setCardId(cardId);
      } else if (category === 'chess' || category === 'wordle') {
        if (!userId) {
          event.preventDefault();
          openSignin();
        } else if (category === 'chess') {
          event.preventDefault();
          showChessPuzzle(true);
        } else {
          event.preventDefault();
          selectChannel(GENERAL_CHAT_ID);
          showWordle(true);
          navigate(`/chat/${GENERAL_CHAT_PATH_ID}`);
        }
      }
    }
  }
}
