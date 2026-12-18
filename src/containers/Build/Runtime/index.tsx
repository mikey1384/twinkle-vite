import AppTransferModal from '~/components/Build/AppTransferModal';
import { BuildReachModal } from '~/components/Build/Reach';
import { DomainOwnerProgressBanner } from '~/components/Build/AppAddress';
import BuildAttribution from '~/components/Build/BuildAttribution';
import { BUILD_OWNERSHIP_CHANGED } from '~/helpers/buildOwnershipEvents';
import useUserActivity from '~/helpers/hooks/useUserActivity';
import useUserPlace from '~/helpers/hooks/useUserPlace';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  type Location,
  useLocation,
  useNavigate,
  useParams
} from 'react-router-dom';
import { css, keyframes } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import InvalidPage from '~/components/InvalidPage';
import Loading from '~/components/Loading';
import Icon from '~/components/Icon';
import ViewCount from '~/components/ViewCount';
import FavoriteButton from '~/components/Build/FavoriteButton';
import useBuildAudioMuted from '~/helpers/useBuildAudioMuted';
import useTabletOrientation from '~/helpers/hooks/useTabletOrientation';
import usePhoneLandscape from '~/helpers/hooks/usePhoneLandscape';
import AiEnergyCard from '~/components/AiEnergyCard';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import ReleaseButton from '~/components/Build/ReleaseButton';
import UpdateNoteDialog from '~/components/Build/UpdateNoteDialog';
import ShareButton from '~/components/Buttons/ShareButton';
import AskAgentButton from '~/components/Buttons/AskAgentButton';
import { desktopMinWidth, mobileMaxWidth } from '~/constants/css';
import { APP_SHELL_HEADER_OFFSET_FALLBACK } from '~/constants/appShell';
import { getBuildFavoriteTargetId } from '~/helpers/buildProjectHelpers';
import {
  BUILD_RUNTIME_SOURCE_QUERY_PARAM,
  getBuildRuntimeSourceFromSearch,
  type BuildRuntimeSource
} from '~/helpers/buildRuntimeSource';
import {
  useAppContext,
  useContentContext,
  useKeyContext,
  useNotiContext,
  useViewContext
} from '~/contexts';
import { useContentState } from '~/helpers/hooks';
import { useCollaborationDirectMessageUpdater } from '~/helpers/hooks/useCollaborationDirectMessageUpdater';
import { useContributionInviteStatusUpdater } from '~/helpers/hooks/useContributionInviteStatusUpdater';
import {
  clearHomeFeedActionIntentState,
  focusHomeFeedCommentIntentTarget,
  getMatchingHomeFeedActionIntent
} from '~/helpers/homeFeedActionIntent';
import { useSocialBuildState } from '~/helpers/hooks/useSocialWalkups';
import { settledSocialLaunchTarget } from '~/helpers/socialWalkups';
import type { Content } from '~/types';
import PreviewPanel from '../PreviewPanel';
import type {
  PreviewBootStatus,
  PreviewLaunchTarget,
  PreviewMountContext
} from '../PreviewPanel/types';
import { normalizeBuildRuntimeViewSource } from '../constants/runtimeViewSources';
import CommentsDrawer from './CommentsDrawer';
import SocialWalkupOverlay from './SocialWalkupOverlay';
import CommentLumineProvider from './CommentLumineProvider';
import CollaborationRequestModal from '~/components/Modals/BuildCollaborationRequestModal';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import LumineShareLinkModal from '~/components/Modals/LumineShareLinkModal';
import RewardSettingsModal from '~/components/Build/Rewards/RewardSettingsModal';
import useRelease from '~/components/Build/hooks/useRelease';
import BuildAppNotificationSettingsModal, {
  type BuildAppNotificationPreferences
} from '~/components/Notification/MainFeeds/NotiItem/BuildAppNotificationSettingsModal';
import type {
  AiUsagePolicy,
  BuildCollaborationRequest,
  RuntimeBuild
} from './types';
import { buildRuntimeCommentsAreAvailable } from './helpers/runtimeComments';
import { getBuildRuntimeEntrySource } from '~/helpers/buildReach';
import {
  LANDSCAPE_FULLSCREEN_ATTR,
  LANDSCAPE_FULLSCREEN_SELECTOR
} from './constants/layout';
import { SITE_NAME } from '~/constants/siteBrand';

function parseRuntimeMountContext(search: string): PreviewMountContext | null {
  const params = new URLSearchParams(search);
  const mountType = String(params.get('mountType') || '').trim();
  const mountId = Number(params.get('mountId') || 0);
  if (mountType === 'subject' && Number.isFinite(mountId) && mountId > 0) {
    return { type: 'subject', id: Math.floor(mountId) };
  }

  const subjectId = Number(params.get('subjectId') || 0);
  if (Number.isFinite(subjectId) && subjectId > 0) {
    return { type: 'subject', id: Math.floor(subjectId) };
  }

  const mount = String(params.get('mount') || '').trim();
  const match = mount.match(/^subject:(\d+)$/i);
  if (match) {
    return { type: 'subject', id: Number(match[1]) };
  }

  return null;
}

function normalizeBuildLaunchTarget(
  value: unknown
): PreviewLaunchTarget | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as PreviewLaunchTarget;
}

function parseBuildNotificationId({
  search,
  state
}: {
  search: string;
  state: any;
}) {
  const params = new URLSearchParams(search);
  const queryId = Number(params.get('notificationId') || 0);
  if (Number.isFinite(queryId) && queryId > 0) {
    return Math.floor(queryId);
  }
  const stateId = Number(
    state?.buildNotificationId || state?.notificationId || 0
  );
  if (Number.isFinite(stateId) && stateId > 0) {
    return Math.floor(stateId);
  }
  return null;
}

function normalizeRuntimeBackTo(value: string) {
  const normalized = value.trim();
  if (!normalized.startsWith('/') || normalized.startsWith('//')) return '';
  return normalized;
}

function getBuildAppIdFromPath(value: string) {
  const pathname = String(value || '').split(/[?#]/)[0];
  const match = /^\/app\/(\d+)(?:\/|$)/.exec(pathname);
  return match?.[1] || '';
}

function getBuildAppTabTarget({
  buildId,
  pathname,
  runtimeSource
}: {
  buildId: number | string;
  pathname: string;
  runtimeSource: BuildRuntimeSource;
}) {
  const basePath = `/app/${buildId}`;
  const runtimePath =
    pathname === basePath || pathname.startsWith(`${basePath}/`)
      ? pathname
      : basePath;
  if (runtimeSource === 'published') return runtimePath;
  const params = new URLSearchParams();
  params.set(BUILD_RUNTIME_SOURCE_QUERY_PARAM, runtimeSource);
  return `${runtimePath}?${params.toString()}`;
}

const RUNTIME_COMMENTS_LOAD_LIMIT = 20;

const shellClass = css`
  position: relative;
  width: 100%;
  min-width: 0;
  min-height: 0;
  height: 100%;
  display: grid;
  grid-template-rows: auto 1fr;
  overflow: hidden;
  background: #fff;

  /* Phone landscape: the app owns the whole screen. The iframe cannot read the
     notch / home-indicator insets itself, so keep it inside them here and fill
     the strips black, like a full-screen video. */
  &${LANDSCAPE_FULLSCREEN_SELECTOR} {
    padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px)
      env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px);
    background: #000;
  }
`;

const headerClass = css`
  position: relative;
  grid-row: 1;
  border-bottom: 1px solid var(--ui-border);
  background: #fff;
  /* slim single-row toolbar (~40% of the old stacked height) */
  padding: 0.35rem 1.3rem;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 1rem;
  min-width: 0;
  @media (max-width: ${mobileMaxWidth}) {
    padding: calc(env(safe-area-inset-top, 0px) + 0.35rem) 0.95rem 0.35rem;
    gap: 0.5rem;
  }
`;

const headerCollapsibleClass = css`
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  z-index: 6;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.12);
  transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
`;

const headerHiddenClass = css`
  transform: translateY(-101%);
  pointer-events: none;
  /* Once it has slid away, drop it entirely: its own and its buttons' shadows
     would otherwise still bleed onto the app's top edge. */
  box-shadow: none;
  visibility: hidden;
  transition:
    transform 0.26s cubic-bezier(0.22, 1, 0.36, 1),
    visibility 0s linear 0.26s;
`;

// Phone landscape with the menus opened over the app: at 768px+ the global nav
// is a TOP bar, so the toolbar sits under it rather than behind it (below that
// width the nav is a bottom bar and the toolbar keeps the top edge).
const headerUnderGlobalNavClass = css`
  @media (min-width: ${desktopMinWidth}) {
    top: ${APP_SHELL_HEADER_OFFSET_FALLBACK};
  }
`;

const landscapeControlFadeIn = keyframes`
  from {
    opacity: 0;
    transform: scale(0.8);
  }
`;

// The only chrome left on a full-screen phone-landscape app: a small see-through
// button in the top-left corner (inside the safe area) that opens the global
// nav and the app toolbar over the app. Top-left because games park their
// interactive corner buttons (pause, settings) top-right far more often, while
// top-left tends to hold read-only HUD such as the score.
const landscapeMenuButtonClass = css`
  position: absolute;
  top: calc(env(safe-area-inset-top, 0px) + 8px);
  left: calc(env(safe-area-inset-left, 0px) + 8px);
  z-index: 7;
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  background: rgba(15, 23, 42, 0.45);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: calc(16 * var(--px));
  line-height: 1;
  cursor: pointer;
  opacity: 0.6;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.25);
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  animation: ${landscapeControlFadeIn} 0.22s ease-out;
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
  &:hover,
  &:focus-visible {
    opacity: 1;
  }
  &:active {
    opacity: 1;
    transform: scale(0.92);
  }
`;

// Tap-outside-to-close layer under the opened phone-landscape menus. It also
// keeps stray taps from reaching the game while the menus cover it.
const landscapeMenusScrimClass = css`
  position: absolute;
  inset: 0;
  z-index: 5;
  -webkit-appearance: none;
  appearance: none;
  border: 0;
  padding: 0;
  margin: 0;
  width: 100%;
  height: 100%;
  background: rgba(15, 23, 42, 0.28);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  animation: ${landscapeControlFadeIn} 0.18s ease-out;
`;

// The toolbar's middle: collapse toggles plus the energy card. It used to be
// absolutely centred on the toolbar's midline, which reserved no space, so
// whatever grew — a long title, the visit count, the energy card — slid
// underneath it. Every width-based reservation just relocated the collision,
// because the overlapping party changes with the width and with whether the
// energy card is rendered at all. In flow it cannot be overlapped by anything:
// an auto left margin parks it midway between the title and the action row,
// and the title yields first because it is the only shrinkable item.
const headerCenterZoneClass = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-shrink: 0;
  margin-left: auto;
  /* Phones put it at the head of the toolbar, where the title's slack absorbs
     it — the action buttons leave no usable middle at that width. */
  @media (max-width: ${mobileMaxWidth}) {
    order: -1;
    margin-left: 0;
  }
`;

const headerToggleClusterClass = css`
  display: flex;
  gap: 0.4rem;
  flex-shrink: 0;
`;

const headerToggleClass = css`
  border: 1px solid var(--ui-border);
  background: #fff;
  color: #1d4ed8;
  border-radius: 999px;
  width: 3.4rem;
  height: 1.5rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12);
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease;
  &:hover {
    background: rgba(65, 140, 235, 0.12);
    border-color: rgba(65, 140, 235, 0.32);
  }
  &:disabled {
    cursor: default;
  }
  @media (max-width: ${mobileMaxWidth}) {
    width: 28px;
    height: 28px;
    min-width: 28px;
    min-height: 28px;
    font-size: 12px;
  }
`;

const headerRevealZoneClass = css`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 6;
  height: 1.4rem;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  /* Theater mode must leave the app's top edge interactive for game input. */
  pointer-events: none;
`;

const headerRevealHandleClass = css`
  border: 1px solid var(--ui-border);
  border-top: none;
  background: #fff;
  color: #1d4ed8;
  border-radius: 0 0 999px 999px;
  width: 4rem;
  height: 1.4rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
  pointer-events: auto;
  box-shadow: 0 3px 8px rgba(15, 23, 42, 0.16);
  opacity: 0.45;
  transition:
    opacity 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease;
  &:hover {
    opacity: 1;
    background: rgba(65, 140, 235, 0.12);
    border-color: rgba(65, 140, 235, 0.32);
  }
  &:disabled {
    opacity: 1;
    cursor: default;
  }
`;

// Collapsed header: the main action (Fork on open-source apps) stays one tap
// away beside the reveal handle, so hiding menus never hides how to fork.
const headerRevealGroupClass = css`
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  pointer-events: none;
`;

const headerRevealRowClass = css`
  display: inline-flex;
  align-items: flex-start;
  gap: 0.4rem;
  /* Touch screens have no hover and need a finger-sized target: taller
     tabs plus a little invisible padding, still only at the top edge. */
  @media (pointer: coarse) {
    gap: 0.8rem;
    > button {
      position: relative;
      height: 2.6rem;
      font-size: 1.3rem;
    }
    > button::after {
      content: '';
      position: absolute;
      inset: -0.2rem -0.6rem -1rem;
    }
  }
`;

const headerRevealForkClass = css`
  ${headerRevealHandleClass};
  width: auto;
  padding: 0 0.8rem;
  gap: 0.35rem;
  font-size: 1rem;
  font-weight: 800;
  color: #6b21a8;
  border-color: rgba(147, 51, 234, 0.34);
  &:hover {
    opacity: 1;
    background: rgba(147, 51, 234, 0.12);
    border-color: rgba(147, 51, 234, 0.5);
  }
  @media (pointer: coarse) {
    opacity: 0.85;
    width: auto;
    padding: 0 1rem;
  }
`;

const headerRevealErrorClass = css`
  pointer-events: auto;
  max-width: min(32rem, calc(100vw - 2rem));
  padding: 0.3rem 0.8rem;
  border-radius: 0.8rem;
  background: #fff;
  box-shadow: 0 3px 8px rgba(15, 23, 42, 0.16);
  color: #be123c;
  font-weight: 800;
  font-size: 1.1rem;
  text-align: center;
`;

const headerTopRowClass = css`
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.7rem;
  min-width: 0;
  flex-wrap: wrap;
`;

const headerButtonGroupClass = css`
  display: flex;
  align-items: center;
  gap: 0.7rem;
  min-width: 0;
  flex-wrap: wrap;
`;

const headerEnergySlotClass = css`
  flex: 0 1 auto;
  min-width: 0;
  max-width: min(30rem, 34vw);
  display: flex;
  align-items: center;
  justify-content: center;
  @media (max-width: 900px) {
    display: none;
  }
`;

// left cluster: app icon + title + compact inline meta, all on one line
const headerTitleLineClass = css`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  /* Shrink-only: the centre zone's auto margin owns the free space, and this
     column is what gives way first when the toolbar runs out of room (the
     action row only shrinks, and scrolls, once the title is gone). */
  flex: 0 1000 auto;
  color: var(--chat-text);
  @media (max-width: ${mobileMaxWidth}) {
    /* Keep the app name readable as header actions grow; actions scroll. */
    min-width: min(10rem, 32vw);
  }
`;

// Title and its meta share one line while there is room. On a phone they stack
// instead: the toolbar's height is set by the 2.65rem action buttons, so a
// second 1.1rem line is free vertically, and the visit count stops competing
// with the title for the same sliver of horizontal space.
const headerTitleStackClass = css`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  flex: 1 1 auto;
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
    align-items: stretch;
    gap: 0;
  }
`;

// Tablets stack like phones: the title keeps line one and the visits (plus the
// app's address) get the whole column width on line two, instead of the visit
// count being sheared mid-word beside a long title.
const headerTitleStackTwoLineClass = css`
  @media (max-width: 1100px) {
    flex-direction: column;
    align-items: stretch;
    gap: 0;
  }
`;

// A phone gives the title column a little more room when there's an address
// to read: the action row already scrolls sideways, the address can't.
const headerTitleLineWithAddressClass = css`
  @media (max-width: ${mobileMaxWidth}) {
    min-width: min(13rem, 42vw);
  }
`;

// The address is the priority on tight toolbars (Mikey 11-28): the eye icon
// keeps the visit count's meaning, so the word goes before the address shrinks.
const headerVisitsUnitWithAddressClass = css`
  @media (max-width: 1100px) {
    display: none;
  }
`;

const headerMetaInlineClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 1.1rem;
  opacity: 0.72;
  white-space: nowrap;
  flex-shrink: 0;
  @media (max-width: 1200px) {
    display: none;
  }
`;

// Visits stay at every width — unlike the byline, which gives up its space to
// the action row once the toolbar gets tight.
const headerVisitsClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 1.1rem;
  line-height: 1.15;
  opacity: 0.72;
  white-space: nowrap;
  flex-shrink: 0;
  max-width: 100%;
  overflow: hidden;
  /* Subordinate to the title once it becomes the second line of the stack.
     Deliberately under the 1rem floor — Mikey waived it for this chip. */
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 0.95rem;
  }
`;

// The owner's visit count is a quiet button into the Visits dashboard: same
// type as the plain count, with a small chart icon and a comfortable hit area.
const headerVisitsButtonClass = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
  max-width: 100%;
  padding: 2px 6px;
  margin-left: -6px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  border-radius: 8px;
  transition: background-color 0.15s var(--tw-ease, ease);
  &::after {
    content: '';
    position: absolute;
    inset: -10px -2px;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--tw-well-hover, #f1f5f9);
    }
    &:hover > span:first-of-type {
      opacity: 1;
      text-decoration: underline;
    }
  }
  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--tw-accent-ring, rgba(65, 140, 235, 0.22));
  }
`;

const headerVisitsChartIconClass = css`
  flex: none;
  font-size: 1rem;
  color: var(--tw-accent-ink, #2563eb);
`;

// On the narrowest phones the title column is too tight for a seven-digit
// count plus the word, and clipping the word mid-letter reads as a bug. Drop
// the word there; the eye icon and the aria-label still carry the meaning.
const headerVisitsUnitClass = css`
  @media (max-width: 380px) {
    display: none;
  }
`;

// Dropping the unit word can't rescue the zero state, whose whole label is one
// phrase ("No visits yet"), nor a count so long it outgrows the column on its
// own. Ellipsise rather than shearing a glyph in half.
const headerVisitsValueClass = css`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;

// Visits and the app's own address share one quiet row: inline after the
// byline on wide screens, cleanly separated with hairline rhythm above 520px.
const headerSubRowClass = css`
  display: inline-flex;
  align-items: center;
  gap: 1rem;
  min-width: 0;
  max-width: 100%;
`;

// The app's official address (Mikey 11-28): a bought domain when it is live,
// else the free lumine.app one. Hidden on <= 520px mobile where ShareButton
// right beside it already surfaces the live address on tap 1, preventing
// [chart-line] + [globe] collision in narrow mobile top-navs.
const headerAddressClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
  font-size: 1.1rem;
  line-height: 1.15;
  color: inherit;
  opacity: 0.72;
  text-decoration: none;
  white-space: nowrap;
  &:hover,
  &:focus-visible {
    opacity: 1;
    color: var(--tw-accent-ink, #2563eb);
    text-decoration: underline;
  }
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 0.95rem;
  }
  @media (max-width: 520px) {
    display: none;
  }
`;

const headerAddressOwnClass = css`
  opacity: 0.9;
  font-weight: 600;
`;

const headerAddressHostClass = css`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;

// The app glyph is decorative and the title column needs the width more.
const headerAppIconClass = css`
  @media (max-width: ${mobileMaxWidth}) {
    display: none;
  }
`;

// right cluster: all actions on one line, no wrap
const headerActionsRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  /* May shrink (after the title has given way): the buttons then scroll
     sideways instead of running off the screen. */
  flex: 0 1 auto;
  min-width: 0;
  margin-left: auto;
`;

// Every action except Close lives here. When the row is too narrow (phones,
// signed-in members with more buttons) it scrolls sideways, and a fade on the
// cut-off side shows there is more. Close stays pinned outside it.
const headerActionsScrollClass = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  /* room for the buttons' hover lift and shadows inside the scroll box; the
     negative margin keeps the layout exactly as without the padding */
  padding: 0.5rem;
  margin: -0.5rem;
  &::-webkit-scrollbar {
    display: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.5rem;
  }
  /* buttons keep their natural width and scroll; they never squash or wrap */
  > * {
    flex-shrink: 0;
  }
  &[data-fade='end'] {
    mask-image: linear-gradient(to right, #000 calc(100% - 2rem), transparent);
  }
  &[data-fade='start'] {
    mask-image: linear-gradient(to left, #000 calc(100% - 2rem), transparent);
  }
  &[data-fade='both'] {
    mask-image: linear-gradient(
      to right,
      transparent,
      #000 2rem,
      #000 calc(100% - 2rem),
      transparent
    );
  }
`;

const runtimeEnergyCardClass = css`
  width: 100%;
`;

const titleRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-width: 0;
  flex: 1;
  color: var(--chat-text);
`;

const titleClass = css`
  margin: 0;
  font-size: 1.55rem;
  font-weight: 900;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.25rem;
    line-height: 1.15;
  }
`;

const backButtonClass = css`
  border: 1px solid var(--ui-border);
  background: rgba(65, 140, 235, 0.08);
  color: var(--chat-text);
  border-radius: 999px;
  padding: 0.55rem 0.85rem;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1.1rem;
  font-weight: 800;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    transform 0.18s ease;
  &:hover {
    background: rgba(65, 140, 235, 0.14);
    border-color: rgba(65, 140, 235, 0.24);
    transform: translateY(-1px);
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.48rem 0.72rem;
    font-size: 1.1rem;
    max-width: 46vw;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

// Holds the portaled "Connect AI helper" button; empty (and so invisible)
// until the app registers tools.
const appHelperSlotClass = css`
  display: contents;
`;

const notificationSettingsButtonClass = css`
  border: 1px solid var(--ui-border);
  background: rgba(65, 140, 235, 0.08);
  color: #1d4ed8;
  border-radius: 999px;
  width: 2.65rem;
  height: 2.65rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.1rem;
  line-height: 1;
  cursor: pointer;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    transform 0.18s ease;
  &:hover {
    background: rgba(65, 140, 235, 0.14);
    border-color: rgba(65, 140, 235, 0.28);
    transform: translateY(-1px);
  }
  &[data-muted='true'] {
    background: rgba(190, 18, 60, 0.08);
    border-color: rgba(190, 18, 60, 0.28);
    color: #be123c;
  }
`;

// "Close app" — the universal kill affordance (all devices). Red to signal it
// tears the app down, matching its intent: the user chose to close it.
const closeAppButtonClass = css`
  border: 1px solid rgba(190, 18, 60, 0.28);
  background: rgba(190, 18, 60, 0.08);
  color: #be123c;
  border-radius: 999px;
  width: 2.65rem;
  height: 2.65rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.1rem;
  line-height: 1;
  cursor: pointer;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    transform 0.18s ease;
  &:hover {
    background: rgba(190, 18, 60, 0.14);
    border-color: rgba(190, 18, 60, 0.4);
    transform: translateY(-1px);
  }
`;

const runtimeActionButtonClass = css`
  border: 1px solid rgba(34, 197, 94, 0.36);
  background: rgba(34, 197, 94, 0.12);
  color: #166534;
  border-radius: 8px;
  padding: 0.58rem 0.9rem;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.1rem;
  font-weight: 900;
  line-height: 1;
  cursor: pointer;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    transform 0.18s ease;
  &:hover:not(:disabled) {
    background: rgba(34, 197, 94, 0.18);
    border-color: rgba(34, 197, 94, 0.5);
    transform: translateY(-1px);
  }
  &:disabled {
    cursor: not-allowed;
    opacity: 0.7;
  }
`;

const runtimeActionBlueClass = css`
  ${runtimeActionButtonClass};
  border-color: rgba(65, 140, 235, 0.34);
  background: rgba(65, 140, 235, 0.12);
  color: #1d4ed8;

  &:hover:not(:disabled) {
    background: rgba(65, 140, 235, 0.18);
    border-color: rgba(65, 140, 235, 0.5);
  }
`;

const runtimeActionPinkClass = css`
  ${runtimeActionButtonClass};
  border-color: rgba(236, 72, 153, 0.34);
  background: rgba(236, 72, 153, 0.12);
  color: #be185d;

  &:hover:not(:disabled) {
    background: rgba(236, 72, 153, 0.18);
    border-color: rgba(236, 72, 153, 0.5);
  }
`;

const runtimeActionPurpleClass = css`
  ${runtimeActionButtonClass};
  border-color: rgba(147, 51, 234, 0.34);
  background: rgba(147, 51, 234, 0.12);
  color: #6b21a8;

  &:hover:not(:disabled) {
    background: rgba(147, 51, 234, 0.18);
    border-color: rgba(147, 51, 234, 0.5);
  }
`;

const releaseNoticeClass = css`
  color: var(--chat-text);
  font-size: 1.1rem;
`;

const contributionErrorClass = css`
  color: #be123c;
  font-weight: 800;
  font-size: 1.1rem;
`;

const panelWrapClass = css`
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  padding: 0;
`;

const runtimeBodyClass = css`
  --runtime-comments-drawer-width: clamp(24rem, 31vw, 31rem);
  --runtime-comments-drawer-height: 42vh;
  grid-row: 2;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 0rem;
  grid-template-rows: minmax(0, 1fr);
  overflow: hidden;
  transition: grid-template-columns 0.24s cubic-bezier(0.22, 1, 0.36, 1);

  &[data-comments-open='true'] {
    grid-template-columns: minmax(0, 1fr) var(--runtime-comments-drawer-width);
  }

  @media (max-width: 760px) {
    --runtime-comments-drawer-height: 66vh;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) 0rem;
    transition: grid-template-rows 0.24s cubic-bezier(0.22, 1, 0.36, 1);

    &[data-comments-open='true'] {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr) var(--runtime-comments-drawer-height);
    }
  }

  /* Phone landscape: a bottom sheet would leave the app a ~130px strip, so the
     drawer comes in from the right at every width and the app keeps its full
     height beside it. Beats the 760px rule on specificity, not source order. */
  ${LANDSCAPE_FULLSCREEN_SELECTOR} & {
    --runtime-comments-drawer-width: max(300px, 42%);
    grid-template-columns: minmax(0, 1fr) 0rem;
    grid-template-rows: minmax(0, 1fr);
    transition: grid-template-columns 0.24s cubic-bezier(0.22, 1, 0.36, 1);

    &[data-comments-open='true'] {
      grid-template-columns: minmax(0, 1fr) var(
          --runtime-comments-drawer-width
        );
      grid-template-rows: minmax(0, 1fr);
    }
  }
`;

const previewShellClass = css`
  position: relative;
  flex: 1;
  min-height: 0;
  display: grid;
  overflow: hidden;
  background: #fff;
`;

// Tap-to-dismiss scrim over the (paused) app while comments are open. Lives in
// the parent document ABOVE the sandboxed preview iframe, so it receives the
// tap that the iframe would otherwise swallow — the literal "tap outside the
// comments to close" affordance.
const previewCommentsScrimClass = css`
  position: absolute;
  inset: 0;
  z-index: 3;
  -webkit-appearance: none;
  appearance: none;
  border: 0;
  padding: 0;
  margin: 0;
  width: 100%;
  height: 100%;
  background: rgba(15, 23, 42, 0.28);
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.18s ease-out;

  &[data-visible='true'] {
    opacity: 1;
    pointer-events: auto;
  }
`;

const launchTargetLoadingClass = css`
  height: 100%;
  min-height: 15rem;
  width: 100%;
`;

const launchTargetLoadingOverlayClass = css`
  position: absolute;
  inset: 0;
  z-index: 2;
  height: 100%;
  min-height: 0;
  width: 100%;
  background: rgba(255, 255, 255, 0.74);
`;

interface BuildRuntimeProps {
  buildIdOverride?: number | null;
  initialLoadFromWriter?: boolean;
  locationOverride?: Location;
  onRuntimeBuildLoaded?: (
    build: RuntimeBuild,
    runtimeSource: BuildRuntimeSource
  ) => void;
  onRuntimePreviewBootStatusChange?: (status: PreviewBootStatus) => void;
  runtimeIsActive?: boolean;
}

export default function BuildRuntime({
  buildIdOverride = null,
  initialLoadFromWriter = false,
  locationOverride,
  onRuntimeBuildLoaded,
  onRuntimePreviewBootStatusChange,
  runtimeIsActive = true
}: BuildRuntimeProps = {}) {
  const { buildId: routeBuildId } = useParams();
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const buildId =
    typeof buildIdOverride === 'number' && buildIdOverride > 0
      ? String(buildIdOverride)
      : routeBuildId;
  const location = locationOverride || routeLocation;
  const loadRuntimeBuild = useAppContext(
    (v) => v.requestHelpers.loadRuntimeBuild
  );
  const loadBuildAppMcpSession = useAppContext(
    (v) => v.requestHelpers.loadBuildAppMcpSession
  );
  const forkBuild = useAppContext((v) => v.requestHelpers.forkBuild);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const loadMyBuildCollaborationRequest = useAppContext(
    (v) => v.requestHelpers.loadMyBuildCollaborationRequest
  );
  const createBuildCollaborationRequest = useAppContext(
    (v) => v.requestHelpers.createBuildCollaborationRequest
  );
  const cancelBuildCollaborationRequest = useAppContext(
    (v) => v.requestHelpers.cancelBuildCollaborationRequest
  );
  const acceptBuildContributorInvite = useAppContext(
    (v) => v.requestHelpers.acceptBuildContributorInvite
  );
  const declineBuildContributorInvite = useAppContext(
    (v) => v.requestHelpers.declineBuildContributorInvite
  );
  const updateBuildContributionInviteStatus =
    useContributionInviteStatusUpdater();
  const updateBuildCollaborationDirectMessage =
    useCollaborationDirectMessageUpdater();
  const getAiEnergyPolicy = useAppContext(
    (v) => v.requestHelpers.getAiEnergyPolicy
  );
  const loadComments = useAppContext((v) => v.requestHelpers.loadComments);
  const loadBuildAppNotificationLaunchTarget = useAppContext(
    (v) => v.requestHelpers.loadBuildAppNotificationLaunchTarget
  );
  const getBuildAppNotificationPreferences = useAppContext(
    (v) => v.requestHelpers.getBuildAppNotificationPreferences
  );
  const setBuildHeaderCollapsed = useAppContext(
    (v) => v.requestHelpers.setBuildHeaderCollapsed
  );
  const onSetBuildHeaderCollapsed = useAppContext(
    (v) => v.user.actions.onSetBuildHeaderCollapsed
  );
  const onSetBuildNavHidden = useViewContext(
    (v) => v.actions.onSetBuildNavHidden
  );
  const landscapeMenusShown = useViewContext(
    (v) => v.state.buildLandscapeMenusShown
  );
  const onSetBuildLandscapeMenusShown = useViewContext(
    (v) => v.actions.onSetBuildLandscapeMenusShown
  );
  const isPhoneLandscape = usePhoneLandscape();
  const openBuildTab = useViewContext((v) => v.state.openBuildTab);
  const onSetOpenBuildTab = useViewContext((v) => v.actions.onSetOpenBuildTab);
  const onRequestCloseBuildApp = useViewContext(
    (v) => v.actions.onRequestCloseBuildApp
  );
  const onKillBuildAppSession = useViewContext(
    (v) => v.actions.onKillBuildAppSession
  );
  const mutedBuildAppIds = useViewContext((v) => v.state.mutedBuildAppIds);
  const onDeleteComment = useContentContext((v) => v.actions.onDeleteComment);
  const onEditComment = useContentContext((v) => v.actions.onEditComment);
  const onEditRewardComment = useContentContext(
    (v) => v.actions.onEditRewardComment
  );
  const onLikeComment = useContentContext((v) => v.actions.onLikeComment);
  const onLoadComments = useContentContext((v) => v.actions.onLoadComments);
  const onLoadMoreComments = useContentContext(
    (v) => v.actions.onLoadMoreComments
  );
  const onLoadMoreReplies = useContentContext(
    (v) => v.actions.onLoadMoreReplies
  );
  const onLoadRepliesOfReply = useContentContext(
    (v) => v.actions.onLoadRepliesOfReply
  );
  const onUploadComment = useContentContext((v) => v.actions.onUploadComment);
  const onUploadReply = useContentContext((v) => v.actions.onUploadReply);
  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions.onUpdateTodayStats
  );
  const todayStats = useNotiContext((v) => v.state.todayStats);
  const userId = useKeyContext((v) => v.myState.userId);
  const [memberAudioMuted, setMemberAudioMuted] = useBuildAudioMuted(userId);
  const onSetBuildAppMuted = useViewContext((v) => v.actions.onSetBuildAppMuted);
  const headerCollapsed = !!useAppContext(
    (v) => v.user.state.myState.buildHeaderCollapsed
  );
  const [headerCollapsePending, setHeaderCollapsePending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [appTransferShown, setAppTransferShown] = useState(false);
  const [reachOpen, setReachOpen] = useState(false);
  const [shareEarnShown, setShareEarnShown] = useState(false);
  const [build, setBuild] = useState<RuntimeBuild | null>(null);
  const [loadedRuntimeSource, setLoadedRuntimeSource] =
    useState<BuildRuntimeSource>('published');
  const [rewardsReviewOpen, setRewardsReviewOpen] = useState(false);
  const [forkingBuild, setForkingBuild] = useState(false);
  const [openingCollaborationRequest, setOpeningCollaborationRequest] =
    useState(false);
  const [collaborationRequestModalShown, setCollaborationRequestModalShown] =
    useState(false);
  const [collaborationRequestMessage, setCollaborationRequestMessage] =
    useState('');
  const [collaborationRequest, setCollaborationRequest] =
    useState<BuildCollaborationRequest | null>(null);
  const [collaborationRequestLoading, setCollaborationRequestLoading] =
    useState(false);
  const [collaborationRequestError, setCollaborationRequestError] =
    useState('');
  const [contributionForkError, setContributionForkError] = useState('');
  const [runtimeFavoriteError, setRuntimeFavoriteError] = useState('');
  // Compact the header actions on small screens. iPad portrait: icon-only
  // favorite + short "Workspace" label. Phone portrait: even tighter — the
  // workspace buttons drop their label entirely (icon-only) so they fit
  // alongside the global bottom nav.
  const { isTabletPortrait, isMobilePortrait } = useTabletOrientation();
  const compactActions = isTabletPortrait || isMobilePortrait;
  const [headerActionsScrollEl, headerActionsScrollRef] =
    useState<HTMLDivElement | null>(null);
  const [headerActionsFade, setHeaderActionsFade] = useState<
    'none' | 'start' | 'end' | 'both'
  >('none');
  function updateHeaderActionsFade() {
    const el = headerActionsScrollEl;
    if (!el) return;
    const hidden = el.scrollWidth - el.clientWidth;
    // a few px is sub-pixel rounding, not a hidden button
    const atStart = el.scrollLeft <= 3;
    const atEnd = el.scrollLeft >= hidden - 3;
    const next =
      hidden <= 3 ? 'none' : atStart ? 'end' : atEnd ? 'start' : 'both';
    setHeaderActionsFade((current) => (current === next ? current : next));
  }
  useEffect(() => {
    const el = headerActionsScrollEl;
    if (!el) return;
    updateHeaderActionsFade();
    // Width changes (rotation, title) and button changes (sign-in, labels,
    // notices) both change whether the row overflows.
    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => updateHeaderActionsFade());
    resizeObserver?.observe(el);
    const mutationObserver = new MutationObserver(() =>
      updateHeaderActionsFade()
    );
    mutationObserver.observe(el, {
      childList: true,
      subtree: true,
      characterData: true
    });
    return () => {
      resizeObserver?.disconnect();
      mutationObserver.disconnect();
    };
    // updateHeaderActionsFade only reads the element passed here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headerActionsScrollEl]);
  const [runtimeHostVisible, setRuntimeHostVisible] = useState(true);
  const [buildLaunchTarget, setBuildLaunchTarget] =
    useState<PreviewLaunchTarget | null>(null);
  const [resolvedBuildLaunchTargetKey, setResolvedBuildLaunchTargetKey] =
    useState('');
  const [previewMountedBuildId, setPreviewMountedBuildId] = useState<
    number | null
  >(null);
  const [buildNotificationPreferences, setBuildNotificationPreferences] =
    useState<BuildAppNotificationPreferences | null>(null);
  const [buildNotificationSettingsShown, setBuildNotificationSettingsShown] =
    useState(false);
  const [commentsDrawerShown, setCommentsDrawerShown] = useState(false);
  const [closeConfirmShown, setCloseConfirmShown] = useState(false);
  const [runtimeCommentsLoading, setRuntimeCommentsLoading] = useState(false);
  const [runtimeCommentsError, setRuntimeCommentsError] = useState('');
  const [aiUsagePolicyLoadAttempted, setAiUsagePolicyLoadAttempted] =
    useState(false);
  const getAiEnergyPolicyRef = useRef(getAiEnergyPolicy);
  const loadBuildAppNotificationLaunchTargetRef = useRef(
    loadBuildAppNotificationLaunchTarget
  );
  const getBuildAppNotificationPreferencesRef = useRef(
    getBuildAppNotificationPreferences
  );
  const onUpdateTodayStatsRef = useRef(onUpdateTodayStats);
  const runtimeCommentsLoadTokenRef = useRef(0);
  const RuntimeCommentInputAreaRef = useRef<any>(null);
  const consumedHomeFeedActionIntentRef = useRef<string | null>(null);
  const aiUsagePolicy = todayStats?.aiUsagePolicy as AiUsagePolicy | null;
  const {
    comments: runtimeComments,
    commentsLoaded: runtimeCommentsLoaded,
    commentsLoadMoreButton: runtimeCommentsLoadMoreButton
  } = useContentState({
    contentType: 'build',
    contentId: build?.id || 0
  });
  const runtimeCommentsParent = useMemo<Content | null>(() => {
    if (!build?.id) return null;
    return {
      id: build.id,
      contentId: build.id,
      contentType: 'build',
      rootId: build.id,
      rootType: 'build',
      pinnedCommentId: Number(build.pinnedCommentId || 0) || undefined,
      title: build.title,
      description: build.description || '',
      uploader: {
        id: build.userId,
        username: build.username || '',
        profilePicUrl: build.profilePicUrl || ''
      }
    };
  }, [
    build?.description,
    build?.id,
    build?.pinnedCommentId,
    build?.profilePicUrl,
    build?.title,
    build?.userId,
    build?.username
  ]);

  const numericBuildId = useMemo(() => {
    const id = parseInt(buildId || '', 10);
    return Number.isNaN(id) ? null : id;
  }, [buildId]);
  const homeFeedActionIntent = useMemo(
    () =>
      numericBuildId
        ? getMatchingHomeFeedActionIntent({
            contentId: numericBuildId,
            contentType: 'build',
            state: location.state
          })
        : null,
    [location.state, numericBuildId]
  );
  const canUseHistoryBack =
    typeof window !== 'undefined' &&
    Number.isFinite(Number(window.history.state?.idx)) &&
    Number(window.history.state?.idx) > 0;
  const isEmbedded = useMemo(() => {
    return new URLSearchParams(location.search).get('embedded') === '1';
  }, [location.search]);
  // Phone held sideways: the app fills the screen and the toolbar only shows
  // (over the app) when the member opens it. Matches App's global-nav rule.
  // Embedded previews are excluded: inside a feed iframe the media query reads
  // the small iframe box, which can look like a sideways phone.
  const landscapeFullScreen = !isEmbedded && isPhoneLandscape;
  const toolbarOverlaid = landscapeFullScreen || headerCollapsed;
  const toolbarHidden = landscapeFullScreen
    ? !landscapeMenusShown
    : headerCollapsed;
  const requestedRuntimeSource = useMemo(
    () => getBuildRuntimeSourceFromSearch(location.search),
    [location.search]
  );
  const appMcpSessionId = useMemo(() => {
    const value = String(
      new URLSearchParams(location.search).get('appMcpSession') || ''
    ).trim();
    return /^[0-9a-f-]{36}$/i.test(value) ? value : '';
  }, [location.search]);
  // "Connect AI helper": signed-in viewers of this tab only. Never in an
  // embedded runtime, a dedicated app-mcp tab, or an app that pays XP/Coins
  // (the server refuses those too).
  const [appHelperSlot, setAppHelperSlot] = useState<HTMLElement | null>(null);
  const appHelperEnabled =
    !isEmbedded &&
    !appMcpSessionId &&
    Boolean(userId) &&
    !build?.rewardRuntimeGrant;
  const buildAppTabTarget = useMemo(() => {
    if (!build?.id) return '';
    return getBuildAppTabTarget({
      buildId: build.id,
      pathname: location.pathname || '',
      runtimeSource: requestedRuntimeSource
    });
  }, [build?.id, location.pathname, requestedRuntimeSource]);

  // publish the open app to the nav so it spawns/keeps a tab for it (desktop).
  // Preserve app-owned deep-link path segments and the selected saved/live
  // runtime source, but do not persist transient query params such as
  // notificationId/viewSource/embedded/mount context.
  useEffect(() => {
    if (
      !runtimeIsActive ||
      isEmbedded ||
      !build?.id ||
      !build?.title ||
      !buildAppTabTarget
    ) {
      return;
    }
    onSetOpenBuildTab({
      to: buildAppTabTarget,
      label: build.title,
      kind: 'app',
      ownerUserId: userId ?? null
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    build?.id,
    build?.title,
    buildAppTabTarget,
    isEmbedded,
    runtimeIsActive,
    userId
  ]);
  const runtimeViewSource = useMemo(() => {
    const source = new URLSearchParams(location.search).get('viewSource');
    return normalizeBuildRuntimeViewSource(source);
  }, [location.search]);
  const runtimeMountContext = useMemo(
    () => parseRuntimeMountContext(location.search),
    [location.search]
  );
  const buildNotificationId = useMemo(
    () =>
      parseBuildNotificationId({
        search: location.search,
        state: location.state
      }),
    [location.search, location.state]
  );
  // The trailing segment of /app/:buildId/<segment> is an app-defined deep link
  // (e.g. a shareable book permalink). It is forwarded verbatim to the build as
  // a launch target; the build owns parsing its own URL scheme. A launch target
  // explicitly passed through navigation state still wins.
  const routeDeepLinkPath = useMemo(() => {
    const match = /^\/app\/\d+\/(.+)$/.exec(location.pathname || '');
    if (!match) return '';
    try {
      return decodeURIComponent(match[1]).trim();
    } catch {
      return match[1].trim();
    }
  }, [location.pathname]);
  const routeBuildLaunchTarget = useMemo(() => {
    const stateTarget = normalizeBuildLaunchTarget(
      (location.state as any)?.buildLaunchTarget
    );
    if (stateTarget) return stateTarget;
    if (routeDeepLinkPath) {
      return {
        source: 'deepLink',
        target: { path: routeDeepLinkPath }
      } as PreviewLaunchTarget;
    }
    const item = Object.fromEntries(
      [...new URLSearchParams(location.search)].filter(([key, value]) =>
        /^(article|book|world|entry|item|level|stage|edition|revision|story|page|region|plot|id|tab)(Id|Key)?$/.test(key) &&
        /^[a-zA-Z0-9_-]{1,96}$/.test(value)
      )
    );
    if (Object.keys(item).length) {
      const edition = Number(item.edition);
      return {
        source: 'deepLink',
        target: {
          ...item,
          ...(item.edition && Number.isSafeInteger(edition) && edition >= 0
            ? { view: 'edition', dayIndex: edition, revisionNumber: Number(item.revision) || null }
            : {})
        }
      } as PreviewLaunchTarget;
    }
    return null;
  }, [location.search, location.state, routeDeepLinkPath]);
  const buildLaunchTargetAuthKey = userId ? `user:${userId}` : 'guest';
  const buildLaunchTargetLookupKey = useMemo(() => {
    if (!numericBuildId || !buildNotificationId) return '';
    return `${numericBuildId}:${buildNotificationId}:${buildLaunchTargetAuthKey}`;
  }, [buildLaunchTargetAuthKey, buildNotificationId, numericBuildId]);
  const buildLaunchTargetReady =
    !buildLaunchTargetLookupKey ||
    resolvedBuildLaunchTargetKey === buildLaunchTargetLookupKey;
  // Opened from a walk-up: once it ends without a match (the host left, or
  // their accept could not let the visitor in), the app's launch target
  // stops saying 'waiting'. Kept for that target even after the walk-up
  // store is cleared (leaving the app page), so it never reverts.
  const socialVisit = useSocialBuildState(numericBuildId || 0).visit;
  const [endedLaunchTarget, setEndedLaunchTarget] = useState<{
    from: PreviewLaunchTarget;
    to: PreviewLaunchTarget;
  } | null>(null);
  useEffect(() => {
    if (!buildLaunchTarget) return;
    const settled = settledSocialLaunchTarget(buildLaunchTarget, socialVisit);
    if (settled !== buildLaunchTarget)
      setEndedLaunchTarget({ from: buildLaunchTarget, to: settled });
  }, [buildLaunchTarget, socialVisit]);
  const runtimeLaunchTarget =
    endedLaunchTarget && endedLaunchTarget.from === buildLaunchTarget
      ? endedLaunchTarget.to
      : buildLaunchTarget;
  // The route state too, so a reload does not bring the wait back (the
  // walk-up store is page memory). Only for the target this route gave.
  useEffect(() => {
    const routeState = routeLocation.state as any;
    if (
      locationOverride ||
      runtimeLaunchTarget === buildLaunchTarget ||
      !buildLaunchTarget ||
      routeState?.buildLaunchTarget !== buildLaunchTarget
    )
      return;
    navigate(
      {
        pathname: routeLocation.pathname,
        search: routeLocation.search,
        hash: routeLocation.hash
      },
      {
        replace: true,
        state: { ...routeState, buildLaunchTarget: runtimeLaunchTarget }
      }
    );
  }, [
    buildLaunchTarget,
    locationOverride,
    navigate,
    routeLocation,
    runtimeLaunchTarget
  ]);
  const explicitBackTo =
    typeof location.state?.runtimeBackTo === 'string'
      ? normalizeRuntimeBackTo(location.state.runtimeBackTo)
      : '';
  const explicitBackLabel =
    typeof location.state?.runtimeBackLabel === 'string'
      ? location.state.runtimeBackLabel
      : '';
  const backTo = useMemo(() => {
    return explicitBackTo || '/';
  }, [explicitBackTo]);
  const backLabel = useMemo(() => {
    return explicitBackLabel
      ? explicitBackLabel
      : canUseHistoryBack
        ? 'Go back'
        : `Back to ${SITE_NAME}`;
  }, [canUseHistoryBack, explicitBackLabel]);
  const showAiEnergy = !!userId && !!aiUsagePolicy;
  const energyPercent = Math.max(
    0,
    Math.min(100, Number(aiUsagePolicy?.energyPercent ?? 0))
  );
  const energySegments = Math.max(
    1,
    Number(aiUsagePolicy?.energySegments || 5)
  );
  const buildAcceptsStandaloneForks =
    build?.collaborationMode === 'open_source';
  const isBuildOwner =
    !!build && !!userId && Number(build.userId) === Number(userId);
  const collaborationRequestActionLabel = 'Ask to join';
  const collaborationStatus =
    collaborationRequest?.status ||
    (build?.hasActiveContributionInvite ? 'accepted' : '');
  const showCollaborationButton = !!build && !isBuildOwner;
  const collaborationButtonLabel = !userId
    ? 'Ask to join'
    : collaborationStatus === 'pending'
      ? 'Request sent'
      : collaborationStatus === 'invited'
        ? 'Join team'
        : collaborationStatus === 'accepted'
          ? compactActions
            ? 'Workspace'
            : 'Open workspace'
          : collaborationRequestActionLabel;
  const showStandaloneForkButton =
    !!build && !isBuildOwner && buildAcceptsStandaloneForks;
  const showWorkspaceButton = !!build && isBuildOwner;
  const showRuntimePublishUpdateButton = Boolean(
    build?.isPublic &&
    isBuildOwner &&
    build.releaseStatus?.hasUnpublishedChanges
  );
  const release = useRelease({
    buildId: Number(build?.id || 0),
    enabled: showRuntimePublishUpdateButton,
    isPublic: Boolean(build?.isPublic),
    hasUnpublishedChanges: build?.releaseStatus?.hasUnpublishedChanges,
    changeKey: `${build?.currentArtifactVersionId}:${JSON.stringify(build?.releaseStatus || null)}`,
    onPublished: handlePublishedAppResult,
    onReviewProposal: () => setRewardsReviewOpen(true),
    onError: (error) => {
      const releaseStatus = error?.response?.data?.releaseStatus;
      if (releaseStatus) {
        setBuild((current) =>
          current ? { ...current, releaseStatus } : current
        );
      }
    }
  });
  // Favorites belong to the project, not the branch: on a branch preview this
  // is the parent project's id, so the button reflects and toggles the project.
  const runtimeFavoriteBuildId = build ? getBuildFavoriteTargetId(build) : 0;
  const showRuntimeFavoriteButton = Boolean(
    runtimeFavoriteBuildId &&
    (build?.isPublic || isBuildOwner || collaborationStatus === 'accepted')
  );
  const showRuntimeActions =
    showWorkspaceButton ||
    showRuntimePublishUpdateButton ||
    showCollaborationButton ||
    showStandaloneForkButton ||
    showRuntimeFavoriteButton;
  const runtimeActionBusy =
    forkingBuild || openingCollaborationRequest || collaborationRequestLoading;
  const runtimeCommentsCount = Math.max(
    0,
    Number(build?.numComments ?? runtimeComments.length ?? 0)
  );
  const runtimeCommentsCountLabel =
    runtimeCommentsCount > 99 ? '99+' : String(runtimeCommentsCount);
  const runtimeCommentsButtonLabel = `${
    runtimeCommentsCount === 1 ? 'Comment' : 'Comments'
  } (${runtimeCommentsCountLabel})`;
  const runtimeCommentsAvailable = buildRuntimeCommentsAreAvailable(build);
  const runtimeBuildId = Math.floor(Number(build?.id || 0));
  const runtimeAudioMuted =
    memberAudioMuted ||
    (runtimeBuildId > 0 && mutedBuildAppIds.includes(String(runtimeBuildId)));
  // A backgrounded build tab (another build tab is on screen, or we're off
  // /app entirely) is treated as hidden AND muted so it pauses its loop and
  // goes silent instead of running/playing behind the active app. host-hidden
  // makes the SDK queue rAF + pause <audio>/<video> (state preserved, not torn
  // down); the audio-mute path additionally silences Web Audio, which
  // host-hidden alone leaves running. Both revert when the tab is active again.
  // Opening the comments drawer pauses the app: you're reading/answering, so the
  // game/app should hold (loop + media frozen, state kept) and stay silent until
  // comments close — same host-hidden path used when the tab is backgrounded.
  const runtimeEffectiveHostVisible =
    runtimeHostVisible &&
    runtimeIsActive &&
    !(runtimeCommentsAvailable && commentsDrawerShown);
  useUserActivity(
    requestedRuntimeSource === 'published' &&
      !loading &&
      !error &&
      runtimeBuildId === numericBuildId
      ? { kind: 'app', id: runtimeBuildId }
      : null,
    { active: runtimeEffectiveHostVisible && !isEmbedded, priority: 0 }
  );
  useUserPlace(
    requestedRuntimeSource === 'published' &&
      !loading &&
      !error &&
      runtimeBuildId === numericBuildId
      ? { kind: 'app', targetId: String(runtimeBuildId), state: 'active' }
      : requestedRuntimeSource === 'workspace' && !loading && !error
        ? { kind: 'build-studio', state: 'active' }
        : null,
    { active: runtimeEffectiveHostVisible && !isEmbedded, priority: 5 }
  );
  const runtimeEffectiveAudioMuted =
    runtimeAudioMuted ||
    !runtimeIsActive ||
    (runtimeCommentsAvailable && commentsDrawerShown);
  const runtimeNotificationEventKey = String(
    buildLaunchTarget?.eventKey || ''
  ).trim();
  const runtimeNotificationEventLabel = String(
    buildLaunchTarget?.eventLabel || ''
  ).trim();
  const previewMountedForCurrentBuild =
    runtimeBuildId > 0 &&
    runtimeBuildId === numericBuildId &&
    previewMountedBuildId === runtimeBuildId;
  const shouldRenderPreviewPanel =
    buildLaunchTargetReady || previewMountedForCurrentBuild;

  function applyRuntimeBuildPayload(data: any) {
    if (!data?.build) return false;
    const nextRuntimeSource: BuildRuntimeSource =
      data.runtimeSource === 'workspace' ? 'workspace' : 'published';
    const nextBuild = {
      ...data.build,
      capabilitySnapshot: data.capabilitySnapshot || null,
      projectFiles: Array.isArray(data.projectFiles) ? data.projectFiles : [],
      projectFilesHash:
        typeof data.projectFilesHash === 'string' ? data.projectFilesHash : null
    };
    setLoadedRuntimeSource(nextRuntimeSource);
    setBuild(nextBuild);
    onRuntimeBuildLoaded?.(nextBuild, nextRuntimeSource);
    return true;
  }

  function handleBack() {
    if (explicitBackTo) {
      navigate(explicitBackTo, { replace: true });
      return;
    }
    if (canUseHistoryBack) {
      navigate(-1);
      return;
    }
    navigate(backTo, { replace: true });
  }

  function handleGoToBuildMenu() {
    navigate('/build');
  }

  // Close the running app: the user chose to kill it. Tear down the running
  // session, clear the open-tab intent so it can't respawn, ask the nav to
  // drop its tab, and leave for the build menu. Runs on every device — this is
  // the universal "close app" affordance now that the mobile resume tray is
  // gone. Killing the session directly (not just via tab removal) covers the
  // case where the app was opened and closed without ever spawning a tab.
  function handleConfirmCloseApp() {
    setCloseConfirmShown(false);
    handleCloseApp();
  }

  function handleCloseApp() {
    if (build?.id) {
      const buildAppId = String(build.id);
      onKillBuildAppSession(buildAppId);
      // only clear the open-tab intent if it still points at THIS app — with
      // several apps kept alive, another app's pending tab must survive
      if (getBuildAppIdFromPath(openBuildTab?.to || '') === buildAppId) {
        onSetOpenBuildTab(null);
      }
      onRequestCloseBuildApp(buildAppId, userId ?? null);
    }
    navigate('/build', { replace: true });
  }

  function handleGoToWorkspace() {
    if (!build?.id) return;
    navigate(`/build/${build.id}`);
  }

  function handleToggleCommentsDrawer() {
    if (!runtimeCommentsAvailable) return;
    const shouldOpen = !commentsDrawerShown;
    setCommentsDrawerShown(shouldOpen);
    // The drawer sits beside/below the app, so close the landscape menus that
    // would otherwise cover it.
    if (shouldOpen && landscapeFullScreen) {
      onSetBuildLandscapeMenusShown(false);
    }
    if (shouldOpen && !runtimeCommentsLoaded) {
      void loadRuntimeComments();
    }
  }

  async function handleSetHeaderCollapsed(collapsed: boolean) {
    if (headerCollapsePending) return false;
    if (!userId) {
      // Guests have no server-stored preference to diverge from, so client
      // state is the source of truth for the session.
      onSetBuildHeaderCollapsed(collapsed);
      return true;
    }
    setHeaderCollapsePending(true);
    try {
      const data = await setBuildHeaderCollapsed(collapsed);
      // Update shared user state only from the server-confirmed value.
      if (typeof data?.buildHeaderCollapsed !== 'boolean') return false;
      onSetBuildHeaderCollapsed(data.buildHeaderCollapsed);
      return data.buildHeaderCollapsed === collapsed;
    } catch {
      // Save failed: leave canonical state untouched so the toolbar never
      // shows a preference that was never persisted.
      return false;
    } finally {
      setHeaderCollapsePending(false);
    }
  }

  // 2nd-level collapse: hide BOTH the build menu and the global nav
  // (full-screen app). Restore brings both back.
  async function handleHideEverything() {
    const collapsed = await handleSetHeaderCollapsed(true);
    if (collapsed) {
      onSetBuildNavHidden(true);
    }
  }

  async function handleRestoreAll() {
    const expanded = await handleSetHeaderCollapsed(false);
    if (expanded) {
      onSetBuildNavHidden(false);
    }
  }

  function handleOpenBuildNotificationSettings() {
    if (!build?.id) return;
    if (!userId) {
      onOpenSigninModal();
      return;
    }
    setBuildNotificationSettingsShown(true);
  }

  function handleConsumeHomeFeedActionIntent() {
    navigate(
      {
        pathname: location.pathname,
        search: location.search,
        hash: location.hash
      },
      {
        replace: true,
        state: clearHomeFeedActionIntentState(location.state)
      }
    );
  }

  function scrollRuntimePageToTop() {
    const scrollingElement =
      document.scrollingElement || document.documentElement;
    if (scrollingElement) {
      scrollingElement.scrollTop = 0;
    }
    const appElement = document.getElementById('App');
    if (appElement) {
      appElement.scrollTop = 0;
    }
  }

  function handleRetryLoadComments() {
    void loadRuntimeComments(true);
  }

  function handleRuntimeCommentSubmit(data: any) {
    onUploadComment(data);
    adjustRuntimeCommentCount(getSubmittedCommentCountDelta(data));
  }

  function handleRuntimeReplySubmit(data: any) {
    onUploadReply(data);
    adjustRuntimeCommentCount(getSubmittedCommentCountDelta(data));
  }

  function handleRuntimeCommentDelete(commentId: number) {
    onDeleteComment(commentId);
    adjustRuntimeCommentCount(-1);
  }

  function adjustRuntimeCommentCount(delta: number) {
    if (!delta) return;
    setBuild((current) =>
      current
        ? {
            ...current,
            numComments: Math.max(0, Number(current.numComments || 0) + delta)
          }
        : current
    );
  }

  function getSubmittedCommentCountDelta(data: any) {
    return 1 + (Array.isArray(data?.replies) ? data.replies.length : 0);
  }

  async function loadRuntimeComments(force = false) {
    if (
      !runtimeCommentsAvailable ||
      !build?.id ||
      runtimeCommentsLoading ||
      (!force && runtimeCommentsLoaded)
    ) {
      return;
    }
    const requestedBuildId = build.id;
    const requestToken = runtimeCommentsLoadTokenRef.current + 1;
    runtimeCommentsLoadTokenRef.current = requestToken;
    setRuntimeCommentsLoading(true);
    setRuntimeCommentsError('');
    try {
      const { comments, loadMoreButton } = await loadComments({
        contentType: 'build',
        contentId: requestedBuildId,
        limit: RUNTIME_COMMENTS_LOAD_LIMIT
      });
      if (runtimeCommentsLoadTokenRef.current !== requestToken) return;
      onLoadComments({
        comments,
        contentId: requestedBuildId,
        contentType: 'build',
        isPreview: false,
        loadMoreButton
      });
    } catch (error: any) {
      if (runtimeCommentsLoadTokenRef.current !== requestToken) return;
      console.error('Failed to load runtime comments:', error);
      setRuntimeCommentsError(
        error?.response?.data?.error ||
          error?.message ||
          'Unable to load comments.'
      );
    } finally {
      if (runtimeCommentsLoadTokenRef.current === requestToken) {
        setRuntimeCommentsLoading(false);
      }
    }
  }

  async function handlePublishedAppResult(result: any) {
    if (!build?.id) return;
    try {
      const runtimePayload = await loadRuntimeBuild(build.id, {
        fromWriter: true,
        runtimeSource: requestedRuntimeSource
      });
      if (applyRuntimeBuildPayload(runtimePayload)) return;
    } catch (reloadError) {
      console.error(
        'Published app updated but runtime refresh failed:',
        reloadError
      );
    }
    setBuild((current) =>
      current && Number(current.id) === Number(result.build.id)
        ? {
            ...current,
            ...result.build,
            releaseStatus: result.build.releaseStatus || null
          }
        : current
    );
    throw new Error(
      'App updated, but this page could not refresh the preview.'
    );
  }

  function handleOpenCollaborationWorkspace() {
    if (!build?.id) return;
    navigate(`/build/${build.id}`, {
      state: {
        openVersionsPanel: true
      }
    });
  }

  async function handleCollaborateClick() {
    if (!build?.id || runtimeActionBusy) return;
    if (!userId) {
      onOpenSigninModal();
      return;
    }
    if (collaborationStatus === 'accepted') {
      handleOpenCollaborationWorkspace();
      return;
    }
    if (collaborationStatus === 'invited') {
      await handleAcceptContributorInvite();
      return;
    }
    await handleOpenCollaborationRequestModal();
  }

  useEffect(() => {
    if (!build?.id || !userId || isBuildOwner) {
      setCollaborationRequest(null);
      return;
    }
    let canceled = false;
    loadMyBuildCollaborationRequest(build.id)
      .then((result: any) => {
        if (canceled) return;
        const nextRequest = result?.request || null;
        setCollaborationRequest(nextRequest);
        setCollaborationRequestMessage(String(nextRequest?.message || ''));
      })
      .catch(() => {
        if (!canceled) {
          setCollaborationRequest(null);
        }
      });
    return () => {
      canceled = true;
    };
    // loadMyBuildCollaborationRequest is a stable context request helper.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build?.id, isBuildOwner, userId]);

  useEffect(() => {
    if (runtimeIsActive) return;
    setCollaborationRequestModalShown(false);
    setCommentsDrawerShown(false);
    setReachOpen(false);
  }, [runtimeIsActive]);

  async function handleCreateStandaloneFork() {
    if (!build || forkingBuild) return;
    if (!userId) {
      onOpenSigninModal();
      return;
    }
    setForkingBuild(true);
    setContributionForkError('');
    try {
      const result = await forkBuild(build.id);
      if (result?.build?.id) {
        navigate(`/build/${result.build.id}`);
      }
    } catch (error: any) {
      console.error('Failed to fork open source build:', error);
      setContributionForkError(
        error?.response?.data?.error || error?.message || 'Unable to fork Build'
      );
    } finally {
      setForkingBuild(false);
    }
  }

  async function handleOpenCollaborationRequestModal() {
    if (!build?.id || openingCollaborationRequest) return;
    setOpeningCollaborationRequest(true);
    setContributionForkError('');
    setCollaborationRequestError('');
    setCollaborationRequestModalShown(true);
    try {
      const result = await loadMyBuildCollaborationRequest(build.id);
      const nextRequest = result?.request || null;
      setCollaborationRequest(nextRequest);
      setCollaborationRequestMessage(String(nextRequest?.message || ''));
    } catch (error: any) {
      setCollaborationRequestError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to load join request'
      );
    } finally {
      setOpeningCollaborationRequest(false);
    }
  }

  async function handleSubmitCollaborationRequest() {
    if (!build?.id || collaborationRequestLoading) return;
    setCollaborationRequestLoading(true);
    setCollaborationRequestError('');
    try {
      const result = await createBuildCollaborationRequest({
        buildId: build.id,
        message: collaborationRequestMessage
      });
      updateBuildCollaborationDirectMessage({
        directMessage: result?.directMessage
      });
      setCollaborationRequest(result?.request ?? null);
      setCollaborationRequestMessage(String(result?.request?.message || ''));
      setBuild((current) =>
        current
          ? {
              ...current,
              hasActiveContributionInvite: Boolean(
                result?.hasActiveContributionInvite
              )
            }
          : current
      );
    } catch (error: any) {
      setCollaborationRequestError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to send join request'
      );
    } finally {
      setCollaborationRequestLoading(false);
    }
  }

  async function handleCancelCollaborationRequest() {
    if (
      !build?.id ||
      !collaborationRequest?.id ||
      collaborationRequestLoading
    ) {
      return;
    }
    setCollaborationRequestLoading(true);
    setCollaborationRequestError('');
    try {
      const result = await cancelBuildCollaborationRequest({
        buildId: build.id,
        requestId: collaborationRequest.id
      });
      if (result?.success) {
        setCollaborationRequest(result?.request ?? null);
        setCollaborationRequestMessage(String(result?.request?.message || ''));
      }
    } catch (error: any) {
      setCollaborationRequestError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to cancel join request'
      );
    } finally {
      setCollaborationRequestLoading(false);
    }
  }

  async function handleAcceptContributorInvite() {
    const inviteId = Number(collaborationRequest?.inviteId || 0);
    if (!build?.id || !inviteId || collaborationRequestLoading) return;
    setCollaborationRequestLoading(true);
    setCollaborationRequestError('');
    try {
      const result = await acceptBuildContributorInvite({
        buildId: build.id,
        inviteId
      });
      if (result?.success) {
        updateBuildContributionInviteStatus({
          invite: result.invite,
          inviteId,
          eventTimeMs: result.eventTimeMs,
          status: 'accepted'
        });
        setCollaborationRequest(result?.request ?? null);
        setBuild((current) =>
          current
            ? {
                ...current,
                hasActiveContributionInvite: Boolean(
                  result?.hasActiveContributionInvite
                )
              }
            : current
        );
        handleOpenCollaborationWorkspace();
      }
    } catch (error: any) {
      setCollaborationRequestError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to accept contributor invite'
      );
    } finally {
      setCollaborationRequestLoading(false);
    }
  }

  async function handleDeclineContributorInvite() {
    const inviteId = Number(collaborationRequest?.inviteId || 0);
    if (!build?.id || !inviteId || collaborationRequestLoading) return;
    setCollaborationRequestLoading(true);
    setCollaborationRequestError('');
    try {
      const result = await declineBuildContributorInvite({
        buildId: build.id,
        inviteId
      });
      if (result?.success) {
        updateBuildContributionInviteStatus({
          invite: result.invite,
          inviteId,
          eventTimeMs: result.eventTimeMs,
          status: 'declined'
        });
        setCollaborationRequest(result?.request ?? null);
        setCollaborationRequestMessage(String(result?.request?.message || ''));
        setBuild((current) =>
          current
            ? {
                ...current,
                hasActiveContributionInvite: Boolean(
                  result?.hasActiveContributionInvite
                )
              }
            : current
        );
      }
    } catch (error: any) {
      setCollaborationRequestError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to decline contributor invite'
      );
    } finally {
      setCollaborationRequestLoading(false);
    }
  }

  function applyRuntimeAiUsagePolicyUpdate(
    nextAiUsagePolicy?: Record<string, any> | null
  ) {
    if (!nextAiUsagePolicy || typeof nextAiUsagePolicy !== 'object') return;
    onUpdateTodayStatsRef.current({
      newStats: {
        aiUsagePolicy: nextAiUsagePolicy
      }
    });
  }

  function renderRuntimeUnavailable({
    title,
    text
  }: {
    title?: string;
    text: string;
  }) {
    return (
      <ErrorBoundary componentPath="Build/Runtime">
        <div
          className={shellClass}
          style={{ gridTemplateRows: isEmbedded ? '1fr' : undefined }}
        >
          {!isEmbedded && (
            <div className={headerClass}>
              <div className={headerTopRowClass}>
                <div className={headerButtonGroupClass}>
                  <button
                    type="button"
                    className={backButtonClass}
                    onClick={handleBack}
                  >
                    <Icon icon="arrow-left" />
                    <span>{backLabel}</span>
                  </button>
                  <button
                    type="button"
                    className={backButtonClass}
                    onClick={handleGoToBuildMenu}
                    title="Go to build main menu"
                  >
                    <Icon icon="rocket-launch" />
                    <span>Build Menu</span>
                  </button>
                </div>
              </div>
              <div className={titleRowClass}>
                <Icon icon="laptop-code" />
                <h1 className={titleClass}>Build App</h1>
              </div>
            </div>
          )}
          <div className={panelWrapClass}>
            {!isEmbedded && numericBuildId !== null && numericBuildId > 0 ? (
              <div style={{ flex: 'none', padding: '0 1.2rem' }}>
                <DomainOwnerProgressBanner buildId={numericBuildId} />
              </div>
            ) : null}
            <InvalidPage
              title={title}
              text={text}
              style={{ paddingTop: isEmbedded ? '6rem' : '12rem' }}
            />
          </div>
        </div>
      </ErrorBoundary>
    );
  }

  useEffect(() => {
    getAiEnergyPolicyRef.current = getAiEnergyPolicy;
    loadBuildAppNotificationLaunchTargetRef.current =
      loadBuildAppNotificationLaunchTarget;
    getBuildAppNotificationPreferencesRef.current =
      getBuildAppNotificationPreferences;
    onUpdateTodayStatsRef.current = onUpdateTodayStats;
  });

  useEffect(() => {
    if (userId) return;
    setAiUsagePolicyLoadAttempted(false);
  }, [userId]);

  useEffect(() => {
    if (!userId || aiUsagePolicy || aiUsagePolicyLoadAttempted) return;
    let cancelled = false;
    setAiUsagePolicyLoadAttempted(true);

    async function loadAiEnergyPolicy() {
      try {
        const result = await getAiEnergyPolicyRef.current();
        if (!cancelled && result?.aiUsagePolicy) {
          onUpdateTodayStatsRef.current({
            newStats: {
              aiUsagePolicy: result.aiUsagePolicy
            }
          });
        }
      } catch {
        // AI Energy is non-critical chrome on public app pages.
      }
    }

    void loadAiEnergyPolicy();
    return () => {
      cancelled = true;
    };
  }, [userId, aiUsagePolicy, aiUsagePolicyLoadAttempted]);

  useEffect(() => {
    if (!numericBuildId) {
      setBuildLaunchTarget(null);
      setResolvedBuildLaunchTargetKey('');
      return;
    }
    if (!buildNotificationId) {
      setBuildLaunchTarget(routeBuildLaunchTarget);
      setResolvedBuildLaunchTargetKey('');
      return;
    }
    const lookupKey = buildLaunchTargetLookupKey;
    if (!lookupKey) {
      setBuildLaunchTarget(null);
      setResolvedBuildLaunchTargetKey('');
      return;
    }

    let cancelled = false;
    setBuildLaunchTarget(null);
    setResolvedBuildLaunchTargetKey('');

    async function loadLaunchTarget() {
      try {
        const result =
          await loadBuildAppNotificationLaunchTargetRef.current(
            buildNotificationId
          );
        if (cancelled) return;
        if (Number(result?.buildId || 0) === numericBuildId) {
          setBuildLaunchTarget(normalizeBuildLaunchTarget(result));
          return;
        }
        setBuildLaunchTarget(null);
      } catch (_error) {
        if (!cancelled) {
          setBuildLaunchTarget(null);
        }
      } finally {
        if (!cancelled) {
          setResolvedBuildLaunchTargetKey(lookupKey);
        }
      }
    }

    void loadLaunchTarget();
    return () => {
      cancelled = true;
    };
  }, [
    buildLaunchTargetLookupKey,
    buildNotificationId,
    numericBuildId,
    routeBuildLaunchTarget
  ]);

  useEffect(() => {
    let cancelled = false;
    function refresh(event: Event) {
      if (Number((event as CustomEvent).detail?.buildId) !== numericBuildId)
        return;
      void loadRuntimeBuild(numericBuildId, {
        fromWriter: true,
        runtimeSource: requestedRuntimeSource
      })
        .then((data: any) => {
          if (!cancelled) applyRuntimeBuildPayload(data);
        })
        .catch(() => {
          if (!cancelled) setError('App ownership changed. Reload to continue.');
        });
    }
    window.addEventListener(BUILD_OWNERSHIP_CHANGED, refresh);
    return () => {
      cancelled = true;
      window.removeEventListener(BUILD_OWNERSHIP_CHANGED, refresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numericBuildId, requestedRuntimeSource]);

  useEffect(() => {
    if (!numericBuildId) return;
    void handleLoad();

    async function handleLoad() {
      setLoading(true);
      setError('');
      try {
        const [data, appMcpPayload] = await Promise.all([
          loadRuntimeBuild(numericBuildId, {
            fromWriter: initialLoadFromWriter,
            runtimeSource: requestedRuntimeSource,
            viewSource: runtimeViewSource,
            entrySource: getBuildRuntimeEntrySource()
          }),
          appMcpSessionId
            ? loadBuildAppMcpSession(numericBuildId, appMcpSessionId)
            : Promise.resolve(null)
        ]);
        if (appMcpPayload?.session?.artifactVersionId && data?.build) {
          data.build = {
            ...data.build,
            currentArtifactVersionId: Number(
              appMcpPayload.session.artifactVersionId
            )
          };
        }
        if (!applyRuntimeBuildPayload(data)) {
          setError('Build not found');
        }
      } catch (error: any) {
        console.error('Failed to load runtime build:', error);
        setError(error?.message || 'Failed to load app');
      }
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    appMcpSessionId,
    initialLoadFromWriter,
    numericBuildId,
    requestedRuntimeSource,
    runtimeViewSource,
    userId
  ]);

  useEffect(() => {
    if (!runtimeBuildId || !userId) {
      setBuildNotificationPreferences(null);
      return;
    }
    let cancelled = false;

    async function loadBuildNotificationPreferences() {
      try {
        const result = await getBuildAppNotificationPreferencesRef.current({
          buildId: runtimeBuildId,
          eventKey: runtimeNotificationEventKey
        });
        if (!cancelled) {
          setBuildNotificationPreferences(result);
        }
      } catch (_error) {
        if (!cancelled) {
          setBuildNotificationPreferences(null);
        }
      }
    }

    void loadBuildNotificationPreferences();
    return () => {
      cancelled = true;
    };
  }, [runtimeBuildId, runtimeNotificationEventKey, userId]);

  useEffect(() => {
    const currentBuildId = Math.floor(Number(build?.id || 0));
    if (!currentBuildId || currentBuildId !== numericBuildId) {
      setPreviewMountedBuildId(null);
      return;
    }
    if (buildLaunchTargetReady) {
      setPreviewMountedBuildId(currentBuildId);
    }
  }, [build?.id, buildLaunchTargetReady, numericBuildId]);

  useEffect(() => {
    if (!isEmbedded) return;

    function handleMessage(event: MessageEvent) {
      if (event.source !== window.parent) return;
      const data = event.data;
      if (
        !data ||
        data.source !== 'twinkle-content-panel' ||
        data.type !== 'runtime-visibility:update'
      ) {
        return;
      }
      setRuntimeHostVisible(data.payload?.visible !== false);
    }

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isEmbedded]);

  useEffect(() => {
    runtimeCommentsLoadTokenRef.current += 1;
    setCommentsDrawerShown(false);
    setRuntimeCommentsLoading(false);
    setRuntimeCommentsError('');
  }, [build?.id]);

  useEffect(() => {
    if (!runtimeIsActive) return;
    const intent = homeFeedActionIntent;
    if (!intent || intent.action !== 'comment') return;
    if (consumedHomeFeedActionIntentRef.current === intent.nonce) return;
    if (loading || error || !build?.id) return;
    if (Number(build.id) !== Number(numericBuildId)) return;

    consumedHomeFeedActionIntentRef.current = intent.nonce;
    setCommentsDrawerShown(true);
    scrollRuntimePageToTop();
    focusHomeFeedCommentIntentTarget(RuntimeCommentInputAreaRef, {
      documentScroll: false
    });
    if (!runtimeCommentsLoaded) {
      void loadRuntimeComments();
    }
    handleConsumeHomeFeedActionIntent();
    // loadRuntimeComments/handleConsumeHomeFeedActionIntent use stable route/context state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    build?.id,
    error,
    homeFeedActionIntent?.action,
    homeFeedActionIntent?.nonce,
    loading,
    numericBuildId,
    runtimeIsActive,
    runtimeCommentsLoaded
  ]);

  useEffect(() => {
    if (!commentsDrawerShown) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setCommentsDrawerShown(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commentsDrawerShown]);

  if (!numericBuildId) {
    return renderRuntimeUnavailable({
      text: 'Invalid build ID'
    });
  }

  if (loading) {
    return <Loading />;
  }

  if (!build || error) {
    return renderRuntimeUnavailable({
      text: error || 'Build not found'
    });
  }

  return (
    <ErrorBoundary componentPath="Build/Runtime">
      <div
        className={shellClass}
        {...{
          [LANDSCAPE_FULLSCREEN_ATTR]: landscapeFullScreen ? 'true' : undefined
        }}
        style={{ gridTemplateRows: isEmbedded ? '0px 1fr' : undefined }}
      >
        {landscapeFullScreen && !landscapeMenusShown && (
          <button
            type="button"
            className={landscapeMenuButtonClass}
            onClick={() => onSetBuildLandscapeMenusShown(true)}
            title="Show menus"
            aria-label="Show menus"
          >
            <Icon icon="bars" />
          </button>
        )}
        {landscapeFullScreen && landscapeMenusShown && (
          <button
            type="button"
            className={landscapeMenusScrimClass}
            onClick={() => onSetBuildLandscapeMenusShown(false)}
            title="Back to full screen"
            aria-label="Back to full screen"
          />
        )}
        {!isEmbedded && headerCollapsed && !landscapeFullScreen && (
          <div className={headerRevealZoneClass}>
            <div className={headerRevealGroupClass}>
              <div className={headerRevealRowClass}>
                <button
                  type="button"
                  className={headerRevealHandleClass}
                  onClick={handleRestoreAll}
                  disabled={headerCollapsePending}
                  title="Show menus"
                  aria-label="Show menus"
                >
                  <Icon
                    icon={headerCollapsePending ? 'spinner' : 'chevron-down'}
                    pulse={headerCollapsePending}
                  />
                </button>
                {showStandaloneForkButton ? (
                  <button
                    type="button"
                    className={headerRevealForkClass}
                    onClick={handleCreateStandaloneFork}
                    disabled={runtimeActionBusy}
                    title="Fork this app"
                    aria-label="Fork this app"
                  >
                    <Icon
                      icon={forkingBuild ? 'spinner' : 'code-branch'}
                      pulse={forkingBuild}
                    />
                    <span>{forkingBuild ? 'Forking...' : 'Fork'}</span>
                  </button>
                ) : null}
              </div>
              {showStandaloneForkButton && contributionForkError ? (
                <span className={headerRevealErrorClass} role="alert">
                  {contributionForkError}
                </span>
              ) : null}
            </div>
          </div>
        )}
        {!isEmbedded && (
          <div
            className={`${headerClass}${
              toolbarOverlaid ? ` ${headerCollapsibleClass}` : ''
            }${toolbarHidden ? ` ${headerHiddenClass}` : ''}${
              landscapeFullScreen && landscapeMenusShown
                ? ` ${headerUnderGlobalNavClass}`
                : ''
            }`}
            inert={toolbarHidden}
          >
            {/* left: app icon + title + compact inline meta */}
            <div
              className={`${headerTitleLineClass}${
                build.publicAddress?.host
                  ? ` ${headerTitleLineWithAddressClass}`
                  : ''
              }`}
            >
              <Icon className={headerAppIconClass} icon="laptop-code" />
              <div
                className={`${headerTitleStackClass} ${headerTitleStackTwoLineClass}`}
              >
                <h1 className={titleClass}>{build.title}</h1>
                <span className={headerMetaInlineClass}>
                  <BuildAttribution build={build} />
                </span>
                <span className={headerSubRowClass}>
                  {isBuildOwner ? (
                    // The owner's visit count opens their Visits dashboard
                    // (Creator Reach); everyone else sees the plain count.
                    <button
                      type="button"
                      className={headerVisitsButtonClass}
                      onClick={() => setReachOpen(true)}
                      title="See who’s visiting your app"
                      aria-label={`${Number(build.viewCount) || 0} visits. See who’s visiting your app`}
                    >
                      <ViewCount
                        className={headerVisitsClass}
                        unitClassName={`${headerVisitsUnitClass}${
                          build.publicAddress?.host
                            ? ` ${headerVisitsUnitWithAddressClass}`
                            : ''
                        }`}
                        valueClassName={headerVisitsValueClass}
                        count={build.viewCount}
                        unit="visits"
                      />
                      <Icon icon="chart-line" className={headerVisitsChartIconClass} />
                    </button>
                  ) : (
                    <ViewCount
                      className={headerVisitsClass}
                      unitClassName={`${headerVisitsUnitClass}${
                        build.publicAddress?.host
                          ? ` ${headerVisitsUnitWithAddressClass}`
                          : ''
                      }`}
                      valueClassName={headerVisitsValueClass}
                      count={build.viewCount}
                      unit="visits"
                    />
                  )}
                  {build.publicAddress?.host ? (
                    <a
                      className={`${headerAddressClass}${
                        build.publicAddress.kind === 'domain'
                          ? ` ${headerAddressOwnClass}`
                          : ''
                      }`}
                      href={build.publicAddress.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Open ${build.publicAddress.host}`}
                      aria-label={`This app's address: ${build.publicAddress.host} (opens in a new tab)`}
                    >
                      <Icon icon="globe" />
                      <span className={headerAddressHostClass}>
                        {build.publicAddress.host}
                      </span>
                    </a>
                  ) : null}
                </span>
              </div>
            </div>
            {/* centre: collapse toggles + battery, parked in the free space */}
            <div className={headerCenterZoneClass}>
              {landscapeFullScreen ? (
                <div className={headerToggleClusterClass}>
                  <button
                    type="button"
                    className={headerToggleClass}
                    onClick={() => onSetBuildLandscapeMenusShown(false)}
                    title="Back to full screen"
                    aria-label="Back to full screen"
                  >
                    <Icon icon="chevron-up" />
                  </button>
                </div>
              ) : (
                <div className={headerToggleClusterClass}>
                  <button
                    type="button"
                    className={headerToggleClass}
                    onClick={() => void handleSetHeaderCollapsed(true)}
                    disabled={headerCollapsePending}
                    title="Hide this menu"
                    aria-label="Hide this menu"
                  >
                    <Icon
                      icon={headerCollapsePending ? 'spinner' : 'chevron-up'}
                      pulse={headerCollapsePending}
                    />
                  </button>
                  <button
                    aria-busy={headerCollapsePending}
                    type="button"
                    className={headerToggleClass}
                    onClick={() => void handleHideEverything()}
                    disabled={headerCollapsePending}
                    title="Hide this menu and the top nav (full screen)"
                    aria-label="Hide everything (full screen)"
                  >
                    <Icon icon="angles-up" />
                    {(headerCollapsePending) && (
                      <Icon icon="spinner" pulse style={{ marginLeft: '0.7rem' }} />
                    )}
                  </button>
                </div>
              )}
              {/* Status readout only: an app being played may never touch AI,
                  so the toolbar never pushes a Charge CTA here. Tapping the
                  meter still opens the dashboard, where charging lives. */}
              {showAiEnergy && (
                <div className={headerEnergySlotClass}>
                  <AiEnergyCard
                    variant="inline"
                    className={runtimeEnergyCardClass}
                    energyPercent={energyPercent}
                    energyPolicy={aiUsagePolicy}
                    showRefillTime={false}
                    energySegments={energySegments}
                    portaledUiActive={runtimeIsActive}
                    overflowed={aiUsagePolicy.lastUsageOverflowed}
                  />
                </div>
              )}
            </div>
            {/* right: all actions on one line */}
            <div className={headerActionsRowClass}>
              <div
                ref={headerActionsScrollRef}
                className={headerActionsScrollClass}
                data-fade={headerActionsFade}
                onScroll={updateHeaderActionsFade}
              >
                {showRuntimeActions ? (
                  <>
                    {!!userId &&
                      !build.isRewardReviewProposal &&
                      !build.contributionRootBuildId &&
                      (!build.contributionStatus ||
                        build.contributionStatus === 'none') && (
                        <button
                          type="button"
                          className={runtimeActionButtonClass}
                          onClick={() => setAppTransferShown(true)}
                          title={
                            isBuildOwner
                              ? 'Sell or give app'
                              : 'Offer a trade for this app'
                          }
                          aria-label={
                            isBuildOwner
                              ? 'Sell or give app'
                              : 'Offer a trade for this app'
                          }
                        >
                          <Icon icon="right-left" />
                          {!compactActions && (
                            <span>
                              {isBuildOwner ? 'Sell / Give' : 'Trade'}
                            </span>
                          )}
                        </button>
                      )}
                    {showWorkspaceButton ? (
                      <button
                        type="button"
                        className={runtimeActionBlueClass}
                        onClick={handleGoToWorkspace}
                        title={isMobilePortrait ? 'Open workspace' : undefined}
                        aria-label="Open workspace"
                      >
                        <Icon icon="wrench" />
                        {!isMobilePortrait && (
                          <span>
                            {isTabletPortrait ? 'Workspace' : 'Open workspace'}
                          </span>
                        )}
                      </button>
                    ) : null}
                    {!!userId &&
                    build.isPublic &&
                    build.publicAddress?.host &&
                    !build.isRewardReviewProposal ? (
                      <button
                        type="button"
                        className={runtimeActionButtonClass}
                        onClick={() => setShareEarnShown(true)}
                        title="Share this app’s website and earn KP"
                        aria-label="Share & Earn KP"
                      >
                        <Icon icon="bullhorn" />
                        {!compactActions && <span>Share &amp; Earn KP</span>}
                      </button>
                    ) : null}
                    {showRuntimeFavoriteButton ? (
                      <FavoriteButton
                        buildId={runtimeFavoriteBuildId}
                        favorited={Boolean(build.isFavorited)}
                        label={
                          compactActions
                            ? undefined
                            : build.isFavorited
                              ? 'Favorited'
                              : 'Favorite'
                        }
                        size={compactActions ? 'md' : 'pill'}
                        onChange={({ buildId, favoritedAt, isFavorited }) => {
                          // On a branch this is the parent project's id, so match
                          // on the favorite target rather than the loaded build.
                          setBuild((current) =>
                            current &&
                            getBuildFavoriteTargetId(current) === buildId
                              ? {
                                  ...current,
                                  favoritedAt,
                                  isFavorited
                                }
                              : current
                          );
                        }}
                        onError={(error: any) =>
                          setRuntimeFavoriteError(
                            error?.response?.data?.error ||
                              error?.message ||
                              'Favorite could not be updated.'
                          )
                        }
                        onStart={() => setRuntimeFavoriteError('')}
                      />
                    ) : null}
                    {showRuntimePublishUpdateButton ? (
                      <ReleaseButton
                        release={release}
                        className={runtimeActionButtonClass}
                      />
                    ) : null}
                    {showCollaborationButton ? (
                      <button
                        type="button"
                        className={
                          collaborationStatus === 'accepted'
                            ? runtimeActionBlueClass
                            : collaborationStatus === 'invited'
                              ? runtimeActionButtonClass
                              : runtimeActionPinkClass
                        }
                        onClick={handleCollaborateClick}
                        disabled={runtimeActionBusy}
                        title={
                          isMobilePortrait && collaborationStatus === 'accepted'
                            ? collaborationButtonLabel
                            : undefined
                        }
                        aria-label={collaborationButtonLabel}
                      >
                        <Icon
                          icon={
                            runtimeActionBusy
                              ? 'spinner'
                              : collaborationStatus === 'pending'
                                ? 'clock'
                                : collaborationStatus === 'accepted'
                                  ? 'wrench'
                                  : 'user-plus'
                          }
                          pulse={runtimeActionBusy}
                        />
                        {/* phone portrait: accepted "workspace" button goes
                          icon-only to fit alongside the bottom nav */}
                        {isMobilePortrait &&
                        collaborationStatus === 'accepted' ? null : (
                          <span>{collaborationButtonLabel}</span>
                        )}
                      </button>
                    ) : null}
                    {showStandaloneForkButton ? (
                      <button
                        type="button"
                        className={runtimeActionPurpleClass}
                        onClick={handleCreateStandaloneFork}
                        disabled={runtimeActionBusy}
                      >
                        <Icon
                          icon={forkingBuild ? 'spinner' : 'code-branch'}
                          pulse={forkingBuild}
                        />
                        <span>
                          {forkingBuild
                            ? 'Forking...'
                            : userId
                              ? 'Fork'
                              : 'Fork'}
                        </span>
                      </button>
                    ) : null}
                    {contributionForkError ? (
                      <span className={contributionErrorClass}>
                        {contributionForkError}
                      </span>
                    ) : null}
                    {release.action.notice ? (
                      <span className={releaseNoticeClass} role="status">
                        {release.action.notice}
                      </span>
                    ) : null}
                    {release.error ? (
                      <span className={contributionErrorClass} role="alert">
                        {release.error}
                      </span>
                    ) : null}
                    {runtimeFavoriteError ? (
                      <span className={contributionErrorClass}>
                        {runtimeFavoriteError}
                      </span>
                    ) : null}
                  </>
                ) : null}
                {appHelperEnabled ? (
                  <span className={appHelperSlotClass} ref={setAppHelperSlot} />
                ) : null}
                {/* not in embeds or app-tool sessions (like the app helper),
                  and not on a phone held upright, where the action row
                  already fills the toolbar */}
                {build.isPublic &&
                !isEmbedded &&
                !appMcpSessionId &&
                !isMobilePortrait ? (
                  <AskAgentButton
                    hideLabel
                    context={{
                      kind: 'build',
                      id: Number(build.id),
                      label: 'this app'
                    }}
                    style={{
                      borderRadius: '999px',
                      height: '2.65rem',
                      padding: '0 0.4rem'
                    }}
                  />
                ) : null}
                <button
                  type="button"
                  className={notificationSettingsButtonClass}
                  aria-label={
                    runtimeAudioMuted ? 'Unmute app sound' : 'Mute app sound'
                  }
                  aria-pressed={runtimeAudioMuted}
                  title={runtimeAudioMuted ? 'Unmute app sound' : 'Mute app sound'}
                  data-muted={runtimeAudioMuted ? 'true' : 'false'}
                  onClick={() => {
                    setMemberAudioMuted(!runtimeAudioMuted);
                    // Clear any older per-tab mute when explicitly unmuting.
                    if (runtimeAudioMuted) {
                      onSetBuildAppMuted(String(runtimeBuildId), false);
                    }
                  }}
                >
                  <Icon
                    icon={runtimeAudioMuted ? 'volume-xmark' : 'volume-high'}
                  />
                </button>
                <ShareButton
                  variant="compact"
                  buttonVariant="ghost"
                  icon="share"
                  color="logoBlue"
                  iconSize="1x"
                  linkPath={`/app/${build.id}`}
                  siteAddress={build.publicAddress}
                  buttonStyle={{
                    borderRadius: '999px',
                    width: '2.65rem',
                    height: '2.65rem',
                    padding: 0,
                    fontSize: '1.1rem',
                    background: 'rgba(65, 140, 235, 0.08)',
                    border: '1px solid var(--ui-border)',
                    color: '#1d4ed8'
                  }}
                />
                <button
                  aria-label="Notification settings"
                  className={notificationSettingsButtonClass}
                  data-muted={
                    buildNotificationPreferences?.mutedBuild ? 'true' : 'false'
                  }
                  onClick={handleOpenBuildNotificationSettings}
                  title="Notification settings"
                  type="button"
                >
                  <Icon
                    icon={
                      buildNotificationPreferences?.mutedBuild
                        ? 'bell-slash'
                        : 'bell'
                    }
                  />
                </button>
                {runtimeCommentsAvailable ? (
                  <GameCTAButton
                    onClick={handleToggleCommentsDrawer}
                    variant="neutral"
                    size="sm"
                    icon="comments"
                    toggled={commentsDrawerShown}
                  >
                    {isMobilePortrait
                      ? runtimeCommentsCountLabel
                      : runtimeCommentsButtonLabel}
                  </GameCTAButton>
                ) : null}
              </div>
              <button
                type="button"
                className={closeAppButtonClass}
                onClick={() => setCloseConfirmShown(true)}
                title="Close app"
                aria-label="Close app"
              >
                <Icon icon="xmark" />
              </button>
            </div>
            {closeConfirmShown ? (
              <ConfirmModal
                title="Close app"
                description={`Close ${build.title || 'this app'}? It will stop running and start over next time you open it.`}
                descriptionFontSize="1.7rem"
                confirmButtonLabel="Close app"
                confirmButtonColor="rose"
                onConfirm={handleConfirmCloseApp}
                onHide={() => setCloseConfirmShown(false)}
              />
            ) : null}
            {collaborationRequestModalShown ? (
              <CollaborationRequestModal
                buildId={build.id}
                error={collaborationRequestError}
                loading={collaborationRequestLoading}
                message={collaborationRequestMessage}
                request={collaborationRequest}
                onAcceptInvite={handleAcceptContributorInvite}
                onCancelRequest={handleCancelCollaborationRequest}
                onClose={() => setCollaborationRequestModalShown(false)}
                onDeclineInvite={handleDeclineContributorInvite}
                onMessageChange={setCollaborationRequestMessage}
                onOpenWorkspace={handleOpenCollaborationWorkspace}
                onSubmitRequest={handleSubmitCollaborationRequest}
              />
            ) : null}
            {reachOpen && isBuildOwner ? (
              <BuildReachModal
                buildId={Number(build.id)}
                appTitle={String(build.title || '')}
                onClose={() => setReachOpen(false)}
              />
            ) : null}
            {shareEarnShown && build.publicAddress?.host ? (
              <LumineShareLinkModal
                buildId={Number(build.id)}
                appTitle={String(build.title || '')}
                host={build.publicAddress.host}
                onHide={() => setShareEarnShown(false)}
              />
            ) : null}
            {appTransferShown && !build.isRewardReviewProposal && (
              <AppTransferModal
                build={build}
                onHide={() => setAppTransferShown(false)}
              />
            )}
            {release.updateDialog ? (
              <UpdateNoteDialog {...release.updateDialog} />
            ) : null}
            {rewardsReviewOpen && build?.id ? (
              <RewardSettingsModal
                buildId={Number(build.id)}
                onSaveCode={async () => true}
                onPublish={() => {
                  setRewardsReviewOpen(false);
                  void release.run();
                }}
                onAccepted={async () => {
                  // The accepted version is live now; show it.
                  setRewardsReviewOpen(false);
                  try {
                    const runtimePayload = await loadRuntimeBuild(
                      Number(build.id),
                      {
                        fromWriter: true,
                        runtimeSource: requestedRuntimeSource
                      }
                    );
                    applyRuntimeBuildPayload(runtimePayload);
                  } catch (reloadError) {
                    console.error(
                      'Accepted proposal published but runtime refresh failed:',
                      reloadError
                    );
                  }
                }}
                onClose={() => {
                  setRewardsReviewOpen(false);
                  release.rewardStatus.refresh();
                }}
              />
            ) : null}
            {build?.id ? (
              <BuildAppNotificationSettingsModal
                buildId={build.id}
                buildTitle={build.title || 'this app'}
                eventKey={runtimeNotificationEventKey}
                eventLabel={runtimeNotificationEventLabel}
                isOpen={buildNotificationSettingsShown}
                onClose={() => setBuildNotificationSettingsShown(false)}
                onPreferencesChange={setBuildNotificationPreferences}
              />
            ) : null}
          </div>
        )}
        <div
          className={runtimeBodyClass}
          data-comments-open={
            runtimeCommentsAvailable && commentsDrawerShown ? 'true' : 'false'
          }
        >
          <div className={panelWrapClass}>
            <div className={previewShellClass}>
              {shouldRenderPreviewPanel ? (
                <>
                  <PreviewPanel
                    build={build}
                    code={build.code}
                    projectFiles={build.projectFiles || []}
                    isOwner={false}
                    runtimeOnly
                    appLifecycleSource={loadedRuntimeSource}
                    requireSignedPreviewAccess={
                      loadedRuntimeSource === 'workspace'
                    }
                    runtimeHostVisible={runtimeEffectiveHostVisible}
                    preventFrameSuspend={!isEmbedded}
                    audioMuted={runtimeEffectiveAudioMuted}
                    mountContext={runtimeMountContext}
                    launchTarget={runtimeLaunchTarget}
                    capabilitySnapshot={build.capabilitySnapshot || null}
                    appMcpSessionId={appMcpSessionId || null}
                    appHelperEnabled={appHelperEnabled}
                    appHelperToolbarSlot={
                      appHelperEnabled ? appHelperSlot : null
                    }
                    appHelperCompact={compactActions}
                    appHelperHideIdleButton={isMobilePortrait}
                    onAiUsagePolicyUpdate={applyRuntimeAiUsagePolicyUpdate}
                    onPreviewBootStatusChange={onRuntimePreviewBootStatusChange}
                    onReplaceCode={() => {}}
                    onApplyRestoredProjectFiles={() => {}}
                    onSaveProjectFiles={async () => ({ success: false })}
                  />
                  {!buildLaunchTargetReady ? (
                    <Loading className={launchTargetLoadingOverlayClass} />
                  ) : null}
                  {loadedRuntimeSource === 'published' && !isEmbedded ? (
                    <SocialWalkupOverlay
                      buildId={numericBuildId}
                      active={runtimeEffectiveHostVisible}
                    />
                  ) : null}
                </>
              ) : (
                <Loading className={launchTargetLoadingClass} />
              )}
              <button
                type="button"
                className={previewCommentsScrimClass}
                data-visible={
                  runtimeCommentsAvailable && commentsDrawerShown
                    ? 'true'
                    : 'false'
                }
                aria-hidden={!(runtimeCommentsAvailable && commentsDrawerShown)}
                tabIndex={
                  runtimeCommentsAvailable && commentsDrawerShown ? 0 : -1
                }
                title="Close comments"
                aria-label="Close comments"
                onClick={() => setCommentsDrawerShown(false)}
              />
            </div>
          </div>
          {runtimeCommentsAvailable ? (
            <CommentLumineProvider
              build={build}
              userId={userId}
              active={runtimeIsActive}
            >
              <CommentsDrawer
                active={runtimeIsActive}
                comments={runtimeComments}
                error={runtimeCommentsError}
                loaded={runtimeCommentsLoaded}
                loading={runtimeCommentsLoading}
                loadMoreButton={runtimeCommentsLoadMoreButton}
                parent={runtimeCommentsParent}
                inputAreaInnerRef={RuntimeCommentInputAreaRef}
                userId={userId}
                visible={commentsDrawerShown}
                onCommentSubmit={handleRuntimeCommentSubmit}
                onDelete={handleRuntimeCommentDelete}
                onEditDone={onEditComment}
                onLikeClick={onLikeComment}
                onLoadMoreComments={onLoadMoreComments}
                onLoadMoreReplies={onLoadMoreReplies}
                onLoadRepliesOfReply={onLoadRepliesOfReply}
                onReplySubmit={handleRuntimeReplySubmit}
                onRetry={handleRetryLoadComments}
                onRewardCommentEdit={onEditRewardComment}
              />
            </CommentLumineProvider>
          ) : null}
        </div>
      </div>
    </ErrorBoundary>
  );
}
