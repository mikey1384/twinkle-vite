import { recommendationResult } from '~/helpers/analyticsEvents';
import UsernameText from '~/components/Texts/UsernameText';
import { trackEvent } from '~/helpers/analytics';
import useRecommendationPolish from './RecommendationResponse/useRecommendationPolish';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { RECOMMENDATION_BOOST_MULTIPLIERS } from '~/constants/defaultValues';
import type { Recommendation, RecommendationNoteReward } from '~/types';
import UserListModal from '~/components/Modals/UserListModal';
import { withLegacyRewards } from '~/helpers/legacyRewardRecommendations';
import RecommendationNoteText from '~/components/RecommendationNoteText';
import PublicAuthorReply from '~/components/RecommendationResponse/PublicAuthorReply';
import ClampedText from '~/components/ClampedText';
import {
  NOTE_COUNTER_THRESHOLD,
  NOTE_MAX_LENGTH,
  PROMOTABLE_RECOMMENDATION_TYPES,
  applyOwnRecommendationNote,
  buildRecommendationNoteSave,
  clampNote,
  codePointLength,
  hasEnoughSignalForAudienceDetect,
  isBotPostRecommendation,
  isMissingRecommendationError,
  isPrivateNoteConsentConflict,
  isPromotedRecommendation,
  readConfirmedPrivateReason,
  readOwnPrivateNote,
  readRecommendationNoteEligibility,
  readResponsePrivateRevision,
  readShownNote,
  toRecommenderDisplayRow,
  type ComposerDestination,
  type OwnRecommendationNote,
  type RecommendationNoteEligibility
} from '~/helpers/recommendationNotes';
import {
  activeWritingGap,
  writingProvenance,
  type WritingActivity
} from '~/helpers/hooks/useWritingProvenance';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import Icon from '~/components/Icon';
import { getTactileActionClass, TactileActionButton } from '~/components/ContentActions';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { css } from '@emotion/css';

const recommendedByLabel = 'Recommended by';
const youLabel = 'you';
// the editor grows with the note up to this height, then scrolls
const NOTE_EDITOR_MAX_HEIGHT_PX = 200;
const NOTE_POLL_INTERVAL_MS = 1000;
// A server that ignores privateReason never confirms the private note:
// the draft stays in the editor instead of being treated as saved.
const UNCONFIRMED_PRIVATE_SAVE =
  'Your private note wasn’t saved yet. Please try again in a moment.';
const PRIVATE_NOTE_CHANGED_NOTICE =
  'Your private note changed since you opened it. Review the latest version below, then Save to publish it.';
// The private save returned a revision other than the one submitted (another
// tab wrote in between): the draft stays, nothing is treated as saved.
const PRIVATE_SAVE_RACED =
  'Your private note changed in another tab while saving. Check your note below, then Save again.';
// The edit-only PUT found no live recommendation to edit.
const NOTE_NOT_SAVED_RETRY =
  'Couldn’t save your note right now. Please try again in a moment.';
const JEV_AUDIENCE_DEBOUNCE_MS = 700;
const NOTE_POLL_DEADLINE_MS = 13_000;
const validWeights: readonly number[] = [0, ...RECOMMENDATION_BOOST_MULTIPLIERS];

const headerRowCss = css`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: calc(8 * var(--px));
  width: 100%;
`;

const leadCss = css`
  display: flex;
  align-items: flex-start;
  gap: calc(8 * var(--px));
  min-width: 0;
  flex: 1;
`;

const kpBadgeCss = css`
  display: inline-flex;
  align-items: center;
  height: calc(20 * var(--px));
  padding: 0 calc(7 * var(--px));
  border-radius: calc(6 * var(--px));
  background: #ffffff;
  border: 1px solid var(--tw-karma-border, #fde68a);
  color: #92400e;
  font-size: calc(11.5 * var(--px));
  font-weight: 700;
  white-space: nowrap;
  font-style: normal;
`;

const leadBodyCss = css`
  min-width: 0;
  padding-top: 1px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: calc(6 * var(--px));
  row-gap: calc(4 * var(--px));
`;

const noteToggleBtnCss = css`
  && {
    --tw-action-lip: #fde68a;
    border-color: #fde68a;
    color: var(--tw-karma-ink, #78350f);
    @media (hover: hover) and (pointer: fine) {
      &:not(:disabled):hover {
        background: #fef3c7;
        border-color: #f59e0b;
        color: var(--tw-karma-ink, #78350f);
      }
    }
  }
`;

const noteBarCss = css`
  display: flex;
  flex-direction: column;
  gap: calc(6 * var(--px));
  padding-top: calc(9 * var(--px));
  border-top: 1px dashed var(--tw-karma-border, #fde68a);
`;

const notePromptCss = css`
  font-size: calc(12.5 * var(--px));
  font-weight: 600;
  color: #92400e;
`;

const noteFormCss = css`
  display: flex;
  align-items: center;
  gap: calc(6 * var(--px));
  flex-wrap: wrap;
`;

const noteEditorFormCss = css`
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: calc(6 * var(--px));
  width: 100%;
`;

const noteActionsRowCss = css`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: calc(6 * var(--px));
  @container (max-width: 265px) {
    gap: 4px;
    && .tw-tactile-btn {
      padding-inline: 6px;
      gap: 3px;
    }
    > span {
      flex-basis: 100%;
    }
  }
`;

const noteCounterCss = css`
  margin-right: auto;
  color: var(--tw-muted, #64748b);
  font-size: calc(11.5 * var(--px));
  font-variant-numeric: tabular-nums;
  &[data-full='true'] {
    color: #b45309;
    font-weight: 700;
  }
`;

const noteInputCss = css`
  display: block;
  width: 100%;
  box-sizing: border-box;
  min-height: 62px;
  max-height: ${NOTE_EDITOR_MAX_HEIGHT_PX}px;
  padding: calc(7 * var(--px)) calc(10 * var(--px));
  border-radius: calc(8 * var(--px));
  border: 1px solid var(--tw-karma-border, #fde68a);
  background: #ffffff;
  color: var(--tw-ink, #0f172a);
  font-family: var(--tw-font-ui);
  font-size: calc(13.5 * var(--px));
  line-height: 1.45;
  resize: vertical;
  overflow-y: auto;
  outline: 0;
  @media (max-width: ${mobileMaxWidth}) {
    /* 16px keeps iOS Safari from zooming in on focus */
    font-size: 16px;
  }
  transition:
    border-color 0.15s var(--tw-ease),
    box-shadow 0.15s var(--tw-ease);
  &::placeholder {
    color: var(--tw-faint, #94a3b8);
  }
  &:focus {
    border-color: var(--tw-karma-star, #f59e0b);
    box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.18);
  }
`;

const noteActionBtnCss = css`
  && {
    --tw-action-h: calc(30 * var(--px));
    padding: 0 calc(10 * var(--px));
    font-size: calc(12.5 * var(--px));
  }
`;

const noteHintCss = css`
  color: var(--tw-muted, #64748b);
  font-size: calc(12 * var(--px));
`;

// Unified 3-way destination control: Note | Reply (or Comment) | 🔒 Private
const destinationRowCss = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: calc(6 * var(--px)) calc(10 * var(--px));
`;

const destinationTrackCss = css`
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: calc(9 * var(--px));
  border: 1px solid var(--tw-karma-border, #fde68a);
  background: #fef3c7;
  max-width: 100%;
`;

const destinationSegmentCss = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: calc(5 * var(--px));
  min-height: calc(28 * var(--px));
  padding: 0 calc(10 * var(--px));
  border: 1px solid transparent;
  border-radius: calc(7 * var(--px));
  background: transparent;
  color: #92400e;
  font-family: var(--tw-font-ui);
  font-size: calc(12.5 * var(--px));
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  transition:
    background 0.16s var(--tw-ease),
    border-color 0.16s var(--tw-ease),
    color 0.16s var(--tw-ease),
    box-shadow 0.16s var(--tw-ease);
  .tw-private-lock {
    font-size: 0.9em;
    opacity: 0.8;
  }
  @media (hover: hover) and (pointer: fine) {
    &:not(:disabled):not([aria-checked='true']):hover {
      background: rgba(255, 255, 255, 0.55);
      color: var(--tw-karma-ink, #78350f);
    }
  }
  &[aria-checked='true'] {
    background: #ffffff;
    border-color: #fcd34d;
    color: var(--tw-karma-ink, #78350f);
    font-weight: 700;
    box-shadow: 0 1px 2px rgba(120, 53, 15, 0.08);
  }
  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
  &:focus-visible {
    outline: 2px solid var(--tw-karma-star, #f59e0b);
    outline-offset: 1px;
  }
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 34px;
    padding: 0 10px;
  }
`;

const destinationHintCss = css`
  color: var(--tw-muted, #64748b);
  font-size: calc(12 * var(--px));
  line-height: 1.35;
`;

const keepAsNoteCheckboxCss = css`
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: calc(6 * var(--px));
  color: var(--tw-karma-ink, #78350f);
  font-size: calc(12 * var(--px));
  font-weight: 600;
  line-height: 1.35;
  cursor: pointer;
  user-select: none;
  input[type='checkbox'] {
    margin: 0;
    width: calc(14 * var(--px));
    height: calc(14 * var(--px));
    accent-color: #d97706;
    cursor: pointer;
    &:disabled {
      cursor: default;
    }
  }
  &[data-disabled='true'] {
    opacity: 0.6;
    cursor: default;
  }
`;

// The recommender's own private note: what others see, then their note.
const ownPartsCss = css`
  display: flex;
  flex-direction: column;
  gap: calc(6 * var(--px));
  margin-top: calc(3 * var(--px));
`;

const ownPartCss = css`
  min-width: 0;
  padding: calc(6 * var(--px)) calc(9 * var(--px));
  border: 1px solid var(--tw-karma-border, #fde68a);
  border-radius: calc(8 * var(--px));
  background: #ffffff;
  &[data-part='private'] {
    background: transparent;
    border-style: dashed;
  }
`;

const ownPartHeadCss = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  column-gap: calc(8 * var(--px));
  row-gap: calc(2 * var(--px));
  font-size: calc(11.5 * var(--px));
  line-height: 1.5;
`;

const ownPartLabelCss = css`
  display: inline-flex;
  align-items: center;
  gap: calc(5 * var(--px));
  color: var(--tw-karma-ink, #78350f);
  font-weight: 700;
  letter-spacing: 0.01em;
`;

const ownPartCaptionCss = css`
  color: var(--tw-muted, #64748b);
  font-weight: 500;
`;

const inlineEditBtnCss = css`
  margin-left: auto;
  padding: 0 calc(2 * var(--px));
  border: 0;
  border-radius: calc(4 * var(--px));
  background: transparent;
  color: var(--tw-karma-ink, #78350f);
  font-family: var(--tw-font-ui);
  font-size: calc(11.5 * var(--px));
  font-weight: 700;
  opacity: 0.8;
  cursor: pointer;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      opacity: 1;
      text-decoration: underline;
      text-underline-offset: 2px;
    }
  }
  &:focus-visible {
    outline: 2px solid var(--tw-karma-border, #fcd34d);
    outline-offset: 1px;
  }
`;

const ownPartBodyCss = css`
  margin-top: calc(2 * var(--px));
  color: #92400e;
  font-style: italic;
`;

const privateBodyCss = css`
  margin-top: calc(2 * var(--px));
  color: var(--tw-ink, #0f172a);
  white-space: pre-wrap;
`;

const publicLineFormCss = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: calc(6 * var(--px));
  margin-top: calc(4 * var(--px));
`;

const publicLineInputCss = css`
  flex: 1 1 100%;
  min-width: 0;
  height: calc(30 * var(--px));
  box-sizing: border-box;
  padding: 0 calc(9 * var(--px));
  border: 1px solid var(--tw-karma-border, #fde68a);
  border-radius: calc(8 * var(--px));
  background: #ffffff;
  color: var(--tw-ink, #0f172a);
  font-family: var(--tw-font-ui);
  font-size: calc(13 * var(--px));
  outline: 0;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 16px;
  }
  &:focus {
    border-color: var(--tw-karma-star, #f59e0b);
    box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.18);
  }
`;

const noteErrorCss = css`
  color: #b91c1c;
  font-size: calc(12 * var(--px));
`;

const listButtonCss = css`
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  &:hover {
    text-decoration: underline;
  }
`;

const weightPillCss = css`
  display: inline-block;
  padding: 0 0.55em;
  border: 1px solid #e2e8f0;
  border-radius: 1em;
  background: #f8fafc;
  color: #475569;
  font-size: calc(12 * var(--px));
  font-weight: 600;
  white-space: nowrap;
  &[data-weight='0'] {
    color: #64748b;
    background: transparent;
  }
  &[data-boosted='true'] {
    color: #854d0e;
    background: #fef3c7;
    border-color: #fcd34d;
  }
`;

const summaryCss = css`
  align-self: stretch;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.45em;
  margin: 0 0 1rem;
  color: #475569;
  font-size: 1.3rem;
`;

const boostLinkCss = css`
  && {
    flex: 1 1 0;
    max-width: max-content;
    margin-right: auto;
    flex-wrap: wrap;
    height: auto;
    min-height: var(--tw-btn-h-md);
    padding-block: calc(5 * var(--px));
    white-space: normal;
    text-align: center;
    text-decoration: none;
    line-height: 1.25;
  }
`;

const noteQuoteCss = css`
  display: block;
  margin-top: 0.25em;
  color: #475569;
  font-size: 0.9em;
`;

// Peer notes: two inline, the rest behind a quiet toggle.
const INLINE_NOTE_COUNT = 2;

const notesListCss = css`
  display: flex;
  flex-direction: column;
  gap: calc(7 * var(--px));
  margin-left: calc(1.15em + 8 * var(--px));
  min-width: 0;
`;

const noteRowCss = css`
  min-width: 0;
`;

const noteMetaCss = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(6 * var(--px));
  font-size: 0.92em;
  color: var(--tw-karma-ink, #78350f);
  b {
    font-weight: 700;
  }
`;

const noteBodyCss = css`
  margin-top: calc(1 * var(--px));
  color: #92400e;
  font-style: italic;
`;

const noteReadMoreCss = css`
  color: var(--tw-karma-ink, #78350f);
  opacity: 0.8;
  &:hover {
    opacity: 1;
  }
`;

const moreNotesCss = css`
  display: flex;
  flex-direction: column;
  gap: calc(7 * var(--px));
  max-height: 22rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: calc(4 * var(--px));
`;

const moreNotesToggleCss = css`
  align-self: flex-start;
  padding: calc(2 * var(--px)) 0;
  border: 0;
  background: transparent;
  color: var(--tw-karma-ink, #78350f);
  font: inherit;
  font-size: 0.92em;
  font-weight: 700;
  opacity: 0.8;
  cursor: pointer;
  &:hover {
    opacity: 1;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  &:focus-visible {
    outline: 2px solid var(--tw-karma-border, #fcd34d);
    outline-offset: 2px;
    border-radius: 4px;
  }
`;

const balanceLinkCss = css`
  color: inherit;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 2px;
  white-space: nowrap;
`;

const earnedBadgeCss = css`
  font-size: calc(12.5 * var(--px));
  display: inline-block;
  padding: 0.12em 0.65em;
  color: #166534;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 1em;
  font-weight: 700;
`;

const promotedPillCss = css`
  display: inline-flex;
  align-items: center;
  gap: calc(4 * var(--px));
  padding: calc(2 * var(--px)) calc(8 * var(--px));
  border-radius: 999px;
  border: 1px solid var(--tw-karma-border, #fde68a);
  background: #ffffff;
  color: var(--tw-karma-ink, #78350f);
  font-size: calc(12 * var(--px));
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  transition:
    background 0.15s var(--tw-ease),
    border-color 0.15s var(--tw-ease);
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #fef3c7;
      border-color: #f59e0b;
      color: var(--tw-karma-ink, #78350f);
      text-decoration: none;
    }
  }
  &:focus-visible {
    outline: 2px solid var(--tw-karma-star, #f59e0b);
    outline-offset: 2px;
  }
`;

const modalPromotedLinkCss = css`
  display: inline-flex;
  align-items: center;
  margin-left: 0.45em;
  color: #b45309;
  font-size: 0.88em;
  font-weight: 700;
  text-decoration: none;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      text-decoration: underline;
      text-underline-offset: 2px;
    }
  }
`;

const detachedNoticeCss = css`
  color: var(--tw-muted, #64748b);
  font-size: calc(12 * var(--px));
  line-height: 1.4;
`;

function recommendationWeight(
  { weight, recommendationBoostLvl, userId, isLegacyReward }: Pick<
    Recommendation, 'weight' | 'recommendationBoostLvl' | 'userId'
  > & { isLegacyReward?: boolean },
  uploaderId?: number
) {
  if (isLegacyReward) return 0;
  if (uploaderId && Number(userId) === Number(uploaderId)) return 0;
  if (typeof weight === 'number' && validWeights.includes(weight)) return weight;
  const level = Math.max(0, Math.min(3, recommendationBoostLvl ?? 0));
  return RECOMMENDATION_BOOST_MULTIPLIERS[level] ?? 1;
}

// An author's reply belongs to the recommendation note, never to an old
// reward note shown in its place.
function showsOwnReason(row: any) {
  return !isPromotedRecommendation(row) && Boolean(String(row?.reason || '').trim());
}

type PostedAs = 'reply' | 'comment';
const REVIEW_TIMEOUT = 'Your recommendation was saved. Review status is unavailable.';

function noteFeedback(
  reward: RecommendationNoteReward,
  karmaPoints?: number,
  postedAs?: PostedAs
) {
  const awarded = reward.status === 'awarded';
  const saved = postedAs === 'reply' ? 'Reply saved' : postedAs ? 'Comment saved' : 'Note saved';
  if (awarded || reward.rejectCode === 'cap_reached') {
    const { dailyUsed, dailyCap } = reward;
    const hasDaily = typeof dailyUsed === 'number' && typeof dailyCap === 'number';
    // cap_reached also covers review limits. The daily count only measures awards.
    const reviewLimited = !awarded && postedAs && (!hasDaily || dailyUsed < dailyCap);
    let label = awarded ? `✓ +${reward.points ?? 100} KP earned` : saved;
    if (reviewLimited) {
      label += '. KP review limit reached for now.';
    } else if (hasDaily) {
      label += ` · ${dailyUsed}/${dailyCap} ${awarded || postedAs ? 'today' : 'daily note KP earned today'}`;
    } else if (typeof karmaPoints !== 'number') {
      label += awarded ? '!' : '.';
    }
    if (typeof karmaPoints !== 'number') return label;
    return (
      <>
        {label}{' · '}
        <Link to="/settings" className={balanceLinkCss} title="Karma Store">
          {awarded && 'Now '}{karmaPoints.toLocaleString('en-US')} KP
        </Link>
      </>
    );
  }
  if (reward.status === 'pending') return `Checking ${postedAs || 'note'}…`;
  if (reward.canRetry === false) {
    return postedAs
      ? 'This recommendation has reached its review limit.'
      : reward.reason || 'Note saved.';
  }
  switch (reward.rejectCode) {
    case 'post_not_worthy':
      return postedAs
        ? 'This recommendation didn’t qualify for KP.'
        : 'Recommended! +100 KP applies when recommending thoughtful posts or creations.';
    case 'note_too_generic':
    case 'too_short':
      return postedAs
        ? `No KP this time. You can edit your ${postedAs} to explain the connection.`
        : 'Recommended! Mention something specific about this post to earn +100 KP.';
    case 'superseded':
      if (postedAs) return `Your ${postedAs} changed during review.`;
      break;
    case 'exploit':
      if (postedAs) return 'Spam and requests for rewards don’t earn KP.';
      break;
  }
  if (!postedAs) return reward.reason || 'Note saved.';
  return reward.canRetry || reward.reason === REVIEW_TIMEOUT
    ? `${saved}. Review status is unavailable.`
    : `${saved}.`;
}

// Scoped to one viewer and target. Keep the original private revision with
// the draft, so restoring it never grants consent to publish a newer edit.
export interface RecommendationNoteSession {
  key: string;
  editing: boolean;
  welcomeKarma: number;
  text: string;
  keepPrivate: boolean;
  audienceMode?: 'note' | 'reply';
  isManualAudience?: boolean;
  keepAsNote?: boolean;
  privateReason: string;
  polishOriginal?: string;
  reward: RecommendationNoteReward | null;
  eligibility: RecommendationNoteEligibility;
}

export default function RecommendationStatus({
  contentId,
  contentType,
  rootType,
  uploaderId,
  uploaderName,
  recommendations = [],
  rewards,
  friendPick,
  topPick,
  previewCommentId,
  style,
  theme: _theme,
  className,
  compact = false,
  justRecommended = false,
  waitForRecommendation,
  welcomeKarma = 0,
  allowNoteEdit = true,
  isBotAuthor,
  noteRewardEligible,
  noteRewardSkipReason,
  onNoteSaved,
  onBusyChange,
  initialSession,
  onSessionChange,
  shortSaveLabel = false,
  onDismissNote
}: {
  contentId?: number;
  contentType: string;
  rootType?: string;
  uploaderId?: number;
  // The content author's name for "↳ <Author>: <reply>" under notes.
  uploaderName?: string;
  recommendations: any[];
  // Old Twinkle rewards, drawn as recommendations. Only the display rows
  // include them: editing and saving always work from `recommendations`.
  rewards?: any[];
  friendPick?: {
    userId: number;
    username: string;
    reason?: string;
    note?: string;
    promotedCommentId?: number | null;
    // Home gemPick carries the author's response to this note (2.7.68).
    authorThanked?: boolean;
    authorReply?: string | null;
  };
  // Home's non-friend top recommender snapshot (gemPick, isFriend false):
  // shown as "Top pick from <name>" with its note and the author's reply
  // when that recommender's row is not loaded. No friend cue or boost.
  topPick?: {
    userId: number;
    username: string;
    reason?: string;
    promotedCommentId?: number | null;
    authorThanked?: boolean;
    authorReply?: string | null;
  };
  // Preview comment ID currently displayed by HomeFeedCommentPreview so Home
  // cards never duplicate a promoted recommendation note already shown below.
  previewCommentId?: number | null;
  style?: React.CSSProperties;
  theme?: any;
  className?: string;
  compact?: boolean;
  justRecommended?: boolean;
  // resolves once a recommendation shown before the server answered is saved;
  // false means it was not, so there is nothing to attach a note to
  waitForRecommendation?: () => Promise<boolean>;
  welcomeKarma?: number;
  allowNoteEdit?: boolean;
  // note-reward eligibility from the content or the recommend response; a
  // pick on Zero's or Ciel's post keeps its weight but its note earns 0 KP
  isBotAuthor?: boolean;
  noteRewardEligible?: boolean;
  noteRewardSkipReason?: RecommendationNoteEligibility['noteRewardSkipReason'];
  onNoteSaved?: (result: any) => void;
  onBusyChange?: (busy: boolean) => void;
  initialSession?: RecommendationNoteSession;
  onSessionChange?: (session: RecommendationNoteSession) => void;
  shortSaveLabel?: boolean;
  onDismissNote?: () => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const userBanned = useKeyContext((v) => v.myState.banned);
  const karmaPoints = useKeyContext((v) => v.myState.karmaPoints);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const loadRecommendationNoteStatus = useAppContext(
    (v) => v.requestHelpers.loadRecommendationNoteStatus
  );
  const classifyRecommendationNoteAudience = useAppContext(
    (v) => v.requestHelpers.classifyRecommendationNoteAudience
  );
  const editRecommendationNote = useAppContext(
    (v) => v.requestHelpers.editRecommendationNote
  );
  const [userListModalShown, setUserListModalShown] = useState(false);
  // Editor drafts belong to one viewer and one recommendation target: a
  // draft written under another account or post never renders here.
  const editorKey = JSON.stringify([
    Number(userId || 0),
    contentType,
    Number(contentId || 0),
    rootType || ''
  ]);
  const restored = useRef(
    initialSession?.key === editorKey ? initialSession : undefined
  );
  const [editingNote, setEditingNote] = useState(!!restored.current?.editing);
  const [noteDraft, setNoteDraft] = useState({
    key: editorKey,
    text: restored.current?.text || ''
  });
  const noteText = noteDraft.key === editorKey ? noteDraft.text : '';
  const setNoteText = (text: string) => setNoteDraft({ key: editorKey, text });
  const [privateDraft, setPrivateDraft] = useState({
    key: editorKey,
    on: !!restored.current?.keepPrivate
  });
  const keepPrivate = privateDraft.key === editorKey && privateDraft.on;
  const [audienceDraft, setAudienceDraft] = useState<{
    key: string;
    mode: 'note' | 'reply';
  }>({
    key: editorKey,
    mode: restored.current?.audienceMode === 'reply' ? 'reply' : 'note'
  });
  const audienceMode: 'note' | 'reply' =
    audienceDraft.key === editorKey ? audienceDraft.mode : 'note';
  const [manualAudienceDraft, setManualAudienceDraft] = useState<{
    key: string;
    manual: boolean;
  }>({
    key: editorKey,
    manual: Boolean(restored.current?.isManualAudience)
  });
  const isManualAudience =
    manualAudienceDraft.key === editorKey && manualAudienceDraft.manual;
  const isManualAudienceRef = useRef(isManualAudience);
  isManualAudienceRef.current = isManualAudience;
  const [keepAsNoteDraft, setKeepAsNoteDraft] = useState<{
    key: string;
    on: boolean;
  }>({
    key: editorKey,
    on: Boolean(
      restored.current?.editing &&
        restored.current?.audienceMode === 'reply' &&
        !restored.current?.keepPrivate &&
        restored.current?.keepAsNote
    )
  });
  const rawKeepAsNote = keepAsNoteDraft.key === editorKey && keepAsNoteDraft.on;
  const keepAsNoteRef = useRef(rawKeepAsNote);
  keepAsNoteRef.current = rawKeepAsNote;
  const jevSeqRef = useRef(0);
  const jevAbortRef = useRef<AbortController | null>(null);
  const [publicLineDraft, setPublicLineDraft] = useState<{
    key: string;
    text: string;
  } | null>(null);
  const publicLineEditing = publicLineDraft?.key === editorKey;
  const [savingPublicLine, setSavingPublicLine] = useState(false);
  const [publicLineError, setPublicLineError] = useState('');
  const publicLineRequest = useRef(0);
  // The revision the open editor was seeded with: what the owner is looking
  // at. A background refresh reseeds only an untouched draft (text and
  // private toggle as seeded), and publishing a private note sends this
  // revision's privateReason as the owner's consent. A 409 consent conflict
  // or an unconfirmed edit reseeds it with the server's revision for review.
  const editorSeed = useRef<{
    key: string;
    text: string;
    on: boolean;
    mode: 'note' | 'reply';
    privateReason: string;
  } | null>(null);
  // set while the owner reviews a server revision before publishing it:
  // background refreshes never replace what they are reviewing
  const publishReview = useRef('');
  const recommendationsRef = useRef(recommendations);
  recommendationsRef.current = recommendations;
  const [savingNote, setSavingNote] = useState(false);
  const [noteError, setNoteError] = useState('');
  const [detachedNotice, setDetachedNotice] = useState('');
  const [noteReward, setNoteReward] = useState<RecommendationNoteReward | null>(
    restored.current?.reward ?? null
  );
  // eligibility the note-status and save responses report for this viewer
  const [liveEligibility, setLiveEligibility] =
    useState<RecommendationNoteEligibility>(restored.current?.eligibility ?? {});
  const saveInFlight = useRef(false);
  const noteRequest = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const writingActivityRef = useRef<WritingActivity>({ activeMs: 0, pastedChars: 0 });
  const lastEditAtRef = useRef<number | null>(null);
  const notePolish = useRecommendationPolish({
    text: noteText,
    replace: setNoteText,
    setError: setNoteError,
    saving: savingNote,
    original: restored.current?.polishOriginal,
    focus: () => inputRef.current?.focus()
  });
  const linePolish = useRecommendationPolish({
    text: publicLineEditing ? publicLineDraft.text : '',
    replace: (text) => setPublicLineDraft({ key: editorKey, text }),
    setError: setPublicLineError,
    saving: savingPublicLine,
    field: 'publicLine'
  });
  const isBotPost = isBotPostRecommendation({
    isBotAuthor: liveEligibility.isBotAuthor ?? isBotAuthor,
    noteRewardSkipReason:
      liveEligibility.noteRewardSkipReason !== undefined
        ? liveEligibility.noteRewardSkipReason
        : noteRewardSkipReason,
    uploaderId
  });
  // the server's ruling for this viewer and target (Picks V2 off, a bot
  // account picking, ...): no +100 KP promise when it says no. Only bot
  // authors get the "bot post" pill; the pick's weight is unaffected.
  const isNoteRewardRuledOut =
    (liveEligibility.noteRewardEligible ?? noteRewardEligible) === false;

  const orderedRecommendations = useMemo(() => {
    const result = [...withLegacyRewards(recommendations, rewards, userId)];
    result.sort(
      (
        a: { timeStamp?: number; id?: number },
        b: { timeStamp?: number; id?: number }
      ) => {
        return (
          Number(b.timeStamp || 0) - Number(a.timeStamp || 0) ||
          Number(b.id || 0) - Number(a.id || 0)
        );
      }
    );
    return result;
  }, [recommendations, rewards, userId]);

  const myRecommendation = useMemo(
    () =>
      recommendations.find(
        (recommendation) => Number(recommendation.userId) === Number(userId)
      ),
    [recommendations, userId]
  );

  const hasMyRecommendation = Boolean(myRecommendation);
  const ownNote = readOwnPrivateNote(myRecommendation, userId);
  useEffect(() => {
    if (!restored.current) {
      setEditingNote(false);
      notePolish.reset();
      linePolish.reset();
      saveInFlight.current = false;
      setSavingNote(false);
      setNoteError('');
      setDetachedNotice('');
      setNoteReward(null);
      setLiveEligibility({});
      setNoteDraft({ key: '', text: '' });
      setPrivateDraft({ key: '', on: false });
      setAudienceDraft({ key: '', mode: 'note' });
      setManualAudienceDraft({ key: '', manual: false });
      keepAsNoteRef.current = false;
      setKeepAsNoteDraft({ key: '', on: false });
      jevSeqRef.current += 1;
      jevAbortRef.current?.abort();
      setPublicLineDraft(null);
      setPublicLineError('');
      setSavingPublicLine(false);
      editorSeed.current = null;
      publishReview.current = '';
      writingActivityRef.current = { activeMs: 0, pastedChars: 0 };
      lastEditAtRef.current = null;
    }
    return () => {
      restored.current = undefined;
      noteRequest.current += 1;
      publicLineRequest.current += 1;
    };
    // Only a change in account, post or recommendation resets these drafts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, contentId, contentType, rootType, hasMyRecommendation]);

  const displayRecommendations = useMemo(() => {
    const others = orderedRecommendations.filter(
      (r) => Number(r.userId) !== Number(userId)
    );
    const mine = orderedRecommendations.filter(
      (r) => Number(r.userId) === Number(userId)
    );
    const friend = others.find(
      (r) => Number(r.userId) === Number(friendPick?.userId)
    );
    return friend
      ? [friend, ...mine, ...others.filter((r) => r !== friend)]
      : [...mine, ...others];
  }, [friendPick, orderedRecommendations, userId]);

  const showFriendCue =
    friendPick?.username && Number(friendPick.userId) !== Number(userId);
  const snapshotOnly =
    showFriendCue &&
    !displayRecommendations.some(
      (r) =>
        !r.isLegacyReward && Number(r.userId) === Number(friendPick.userId)
    );
  const friendNoteRaw = friendPick?.reason?.trim() || friendPick?.note?.trim();
  const friendNoteSuppressed = Boolean(
    friendPick?.promotedCommentId &&
      Number(friendPick.promotedCommentId) > 0 &&
      (previewCommentId === undefined ||
        (previewCommentId !== null &&
          Number(friendPick.promotedCommentId) === Number(previewCommentId)))
  );
  const friendNote = friendNoteSuppressed ? '' : friendNoteRaw;
  // The friend pick's author response: on the pick itself (Home gemPick), or
  // on the same recommender's row in recommendations[].
  const friendResponseRow =
    friendPick && ('authorReply' in friendPick || 'authorThanked' in friendPick)
      ? friendPick
      : displayRecommendations.find(
          (r) => Number(r.userId) === Number(friendPick?.userId)
        );
  const viewerIsAuthor =
    Number(uploaderId || 0) > 0 && Number(userId) === Number(uploaderId);
  const topPickNote = topPick?.reason?.trim();
  const topPickPromotedPreviewMatch = Boolean(
    topPick?.promotedCommentId &&
      previewCommentId &&
      Number(topPick.promotedCommentId) === Number(previewCommentId)
  );
  const showTopPick = Boolean(
    !showFriendCue &&
      topPick?.username &&
      topPickNote &&
      !topPickPromotedPreviewMatch &&
      Number(topPick.userId) !== Number(userId) &&
      !displayRecommendations.some(
        (r) => !r.isLegacyReward && Number(r.userId) === Number(topPick?.userId)
      )
  );
  // Friends first, then the heaviest boost, then the viewer's own note, then
  // the newest (orderedRecommendations is already newest-first).
  // Promoted notes live in the comment thread (never duplicated here); also
  // suppress flashing the viewer's own public note while judge/classifier is pending.
  const sortedNotes = useMemo(() => {
    const friendId = Number(friendPick?.userId || 0);
    return orderedRecommendations
      .filter((r) => {
        if (isPromotedRecommendation(r)) return Boolean(readShownNote(r));
        const isMineRow = Number(r.userId) === Number(userId);
        if (isMineRow && ownNote.isPrivate && ownNote.privateReason.trim()) {
          return true;
        }
        if (isMineRow && !ownNote.isPrivate && noteReward?.status === 'pending') {
          return false;
        }
        return Boolean(readShownNote(r));
      })
      .map((recommendation, index) => ({
        recommendation,
        index,
        weight: recommendationWeight(recommendation, uploaderId),
        isFriend: friendId > 0 && Number(recommendation.userId) === friendId,
        isMine: Number(recommendation.userId) === Number(userId)
      }))
      .sort(
        (a, b) =>
          Number(b.isFriend) - Number(a.isFriend) ||
          b.weight - a.weight ||
          Number(b.isMine) - Number(a.isMine) ||
          a.index - b.index
      );
  }, [
    friendPick?.userId,
    noteReward?.status,
    orderedRecommendations,
    ownNote.isPrivate,
    ownNote.privateReason,
    uploaderId,
    userId
  ]);
  // Judging runs independently after the write has completed.
  const busy = savingNote || savingPublicLine;
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);

  const [moreNotesShown, setMoreNotesShown] = useState(false);
  const moreNotesId = useId();
  useEffect(() => {
    setMoreNotesShown(false);
  }, [contentId, contentType]);
  const hiddenNoteCount = Math.max(0, sortedNotes.length - INLINE_NOTE_COUNT);

  useEffect(() => {
    if (noteReward?.status !== 'pending' || !contentId || !userId) return;
    const request = noteRequest.current;
    const controller = new AbortController();
    const isCurrent = () =>
      !controller.signal.aborted &&
      request === noteRequest.current &&
      !checkUserChange(userId);
    let timer: number;
    async function poll() {
      if (!isCurrent()) return;
      try {
        const reward = await loadRecommendationNoteStatus(
          { contentId, contentType, rootType },
          controller.signal,
          userId
        );
        if (!isCurrent()) return;
        if (typeof reward?.karmaPoints === 'number') {
          onSetUserState({ userId, newState: { karmaPoints: reward.karmaPoints } });
        }
        rememberEligibility(reward);
        applyCanonicalNote(reward?.recommendationNote, reward?.promotedComment);
        if (reward && reward.status !== 'pending') {
          const result = recommendationResult(reward);
          if (result) trackEvent('recommendation_outcome', {action:'note',result});
          setNoteReward(reward);
          window.clearTimeout(deadline);
          return;
        }
      } catch {
        // A transient read error can recover on the next poll.
      }
      if (isCurrent()) timer = window.setTimeout(poll, NOTE_POLL_INTERVAL_MS);
    }
    timer = window.setTimeout(poll, NOTE_POLL_INTERVAL_MS);
    const deadline = window.setTimeout(() => {
      if (isCurrent()) {
        controller.abort();
        setNoteReward({
          status: 'skipped',
          reason: REVIEW_TIMEOUT
        });
      }
    }, NOTE_POLL_DEADLINE_MS);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.clearTimeout(deadline);
    };
    // A pending review owns one deadline for this viewer and target.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteReward, contentId, contentType, rootType, userId]);

  const canEditNote = Boolean(
    allowNoteEdit && contentId && myRecommendation && userId
  );
  const showNoteBar = Boolean(
    canEditNote && (editingNote || (justRecommended && !noteReward))
  );

  const isSelfRecommended =
    myRecommendation && recommendationWeight(myRecommendation, uploaderId) === 0;
  const canPromoteTarget = Boolean(
    !isSelfRecommended &&
      PROMOTABLE_RECOMMENDATION_TYPES.has(contentType) &&
      !userBanned?.all &&
      !userBanned?.posting
  );
  const destination: ComposerDestination = keepPrivate
    ? 'private'
    : canPromoteTarget
      ? audienceMode
      : 'note';
  const keepAsNote = destination === 'reply' && rawKeepAsNote;
  keepAsNoteRef.current = keepAsNote;
  useEffect(() => {
    if (destination !== 'reply' && rawKeepAsNote) {
      keepAsNoteRef.current = false;
      setKeepAsNoteDraft({ key: editorKey, on: false });
    }
  }, [destination, rawKeepAsNote, editorKey]);
  const hasSavedNote = Boolean(
    myRecommendation?.reason?.trim() ||
      (ownNote.isPrivate && ownNote.privateReason.trim())
  );
  // own posts, bot posts and ruled-out targets have no note reward
  const noNoteReward = Boolean(
    isSelfRecommended || isBotPost || isNoteRewardRuledOut
  );
  const needsSavedStatus =
    showNoteBar && hasSavedNote && !noNoteReward && !noteReward && !savingNote;
  useEffect(() => {
    if (!needsSavedStatus || !contentId || !userId) return;
    const target = { contentId, contentType, rootType };
    const controller = new AbortController();
    const request = noteRequest.current;
    async function loadSavedStatus() {
      try {
        const reward = await loadRecommendationNoteStatus(
          target,
          controller.signal,
          userId
        );
        if (
          controller.signal.aborted ||
          request !== noteRequest.current ||
          checkUserChange(userId)
        ) return;
        if (typeof reward?.karmaPoints === 'number') {
          onSetUserState({ userId, newState: { karmaPoints: reward.karmaPoints } });
        }
        rememberEligibility(reward);
        applyCanonicalNote(reward?.recommendationNote);
        // Keep an automatically opened editor open when its status arrives.
        setEditingNote(true);
        setNoteReward(reward);
      } catch {
        // The member can still edit and save while reward eligibility is unknown.
      }
    }
    void loadSavedStatus();
    return () => controller.abort();
    // Request helpers and context actions are stable across renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsSavedStatus, contentId, contentType, rootType, userId]);

  // A private note edits its full text; the public line has its own editor.
  const seedNoteText = ownNote.isPrivate
    ? ownNote.privateReason
    : typeof myRecommendation?.reason === 'string'
      ? myRecommendation.reason
      : '';
  const seedPrivate = ownNote.isPrivate;
  const seedPrivateReason = ownNote.privateReason;
  // The saved destination can differ from the editor selection after automatic
  // routing, Keep as a note, or a blocked or detached promotion.
  const myPromotedCommentId =
    !ownNote.isPrivate && !myRecommendation?.promotedCommentDeleted
      ? Number(myRecommendation?.promotedCommentId || 0)
      : 0;
  const promotedNoun = contentType === 'comment' ? 'reply' : 'comment';
  const postedAs = myPromotedCommentId > 0 ? promotedNoun : undefined;
  const seedAudienceMode: 'note' | 'reply' = postedAs ? 'reply' : 'note';
  const draftRef = useRef({
    text: noteText,
    on: keepPrivate,
    mode: audienceMode,
    keepAsNote
  });
  draftRef.current = {
    text: noteText,
    on: keepPrivate,
    mode: audienceMode,
    keepAsNote
  };
  useEffect(() => {
    const session = restored.current;
    restored.current = undefined;
    if (!showNoteBar) {
      editorSeed.current = null;
      keepAsNoteRef.current = false;
      setKeepAsNoteDraft({ key: editorKey, on: false });
      return;
    }
    if (session?.editing && session.key === editorKey) {
      editorSeed.current = {
        key: editorKey,
        text: seedNoteText,
        on: seedPrivate,
        mode: session.audienceMode === 'reply' ? 'reply' : seedAudienceMode,
        privateReason: session.privateReason
      };
      return;
    }
    const seed = editorSeed.current;
    const opened = !seed || seed.key !== editorKey;
    if (!opened) {
      // A background refresh (a socket refetch, Terra's takeaway) changed
      // the row while the editor is open. Typed text and the destination
      // toggle are the owner's intent: keep them, and keep a revision under review.
      if (publishReview.current === editorKey) return;
      const draft = draftRef.current;
      if (
        draft.text !== seed.text ||
        draft.on !== seed.on ||
        draft.mode !== seed.mode ||
        draft.keepAsNote
      ) {
        return;
      }
      if (
        seed.text === seedNoteText &&
        seed.on === seedPrivate &&
        seed.mode === seedAudienceMode &&
        seed.privateReason === seedPrivateReason
      ) {
        return;
      }
    }
    seedEditor({
      text: seedNoteText,
      on: seedPrivate,
      privateReason: seedPrivateReason,
      mode: seedAudienceMode
    });
    if (!opened) return;
    setNoteError('');
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 90);
    return () => window.clearTimeout(focusTimer);
    // seedEditor and notePolish.reset only set state for this editorKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showNoteBar, seedNoteText, seedPrivate, seedPrivateReason, seedAudienceMode, editorKey]);

  // Calm live JEV auto-detection as the member types (Note <-> Reply/Comment).
  // Never runs for Private, non-promotable targets, short drafts (<18 chars or
  // <3 words), while Keep as a note is checked, or once the member manually
  // clicks any destination segment.
  useEffect(() => {
    jevAbortRef.current?.abort();
    jevAbortRef.current = null;
    if (
      !showNoteBar ||
      !canPromoteTarget ||
      keepPrivate ||
      isManualAudience ||
      keepAsNote ||
      savingNote ||
      notePolish.pending ||
      !contentId ||
      !classifyRecommendationNoteAudience ||
      !hasEnoughSignalForAudienceDetect(noteText)
    ) {
      return;
    }
    const trimmed = noteText.trim();
    const seq = ++jevSeqRef.current;
    const controller = new AbortController();
    jevAbortRef.current = controller;
    const timer = window.setTimeout(async () => {
      if (
        controller.signal.aborted ||
        seq !== jevSeqRef.current ||
        isManualAudienceRef.current ||
        keepAsNoteRef.current
      ) {
        return;
      }
      try {
        const res = await classifyRecommendationNoteAudience(
          {
            contentId,
            contentType,
            rootType,
            text: trimmed,
            isPrivateNote: false
          },
          controller.signal
        );
        if (
          controller.signal.aborted ||
          seq !== jevSeqRef.current ||
          isManualAudienceRef.current ||
          keepAsNoteRef.current
        ) {
          return;
        }
        if (res?.audience === 'note' || res?.audience === 'reply') {
          setAudienceDraft({ key: editorKey, mode: res.audience });
        }
      } catch {
        // Silent fail-soft: typing never lags or errors when JEV is busy.
      }
    }, JEV_AUDIENCE_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
      if (jevAbortRef.current === controller) {
        jevAbortRef.current = null;
      }
    };
  }, [
    showNoteBar,
    canPromoteTarget,
    keepPrivate,
    isManualAudience,
    keepAsNote,
    savingNote,
    notePolish.pending,
    contentId,
    contentType,
    rootType,
    noteText,
    editorKey,
    classifyRecommendationNoteAudience
  ]);


  useEffect(() => {
    onSessionChange?.({
      key: editorKey,
      editing: showNoteBar,
      welcomeKarma: showNoteBar ? welcomeKarma : 0,
      text: showNoteBar ? noteText : '',
      keepPrivate: showNoteBar && keepPrivate,
      audienceMode: showNoteBar ? audienceMode : 'note',
      isManualAudience: showNoteBar && isManualAudience,
      keepAsNote: showNoteBar && keepAsNote,
      privateReason: editorSeed.current?.privateReason || '',
      ...(showNoteBar && notePolish.original ? { polishOriginal: notePolish.original } : {}),
      reward: noteReward,
      eligibility: {
        ...readRecommendationNoteEligibility({
          isBotAuthor, noteRewardEligible, noteRewardSkipReason
        }),
        ...liveEligibility
      }
    });
  }, [
    editorKey, showNoteBar, welcomeKarma, noteText, notePolish.original, keepPrivate,
    audienceMode, isManualAudience, keepAsNote, noteReward,
    isBotAuthor, noteRewardEligible, noteRewardSkipReason, liveEligibility,
    onSessionChange
  ]);

  // The editor grows with its note (2 rows minimum) up to 200px, then scrolls.
  useEffect(() => {
    const editor = inputRef.current;
    if (!showNoteBar || !editor?.style) return;
    editor.style.height = 'auto';
    editor.style.height = `${Math.min(
      editor.scrollHeight + 2,
      NOTE_EDITOR_MAX_HEIGHT_PX
    )}px`;
  }, [noteText, showNoteBar]);

  const baseFontSize = compact
    ? 'calc(13 * var(--px))'
    : 'calc(13.5 * var(--px))';
  const basePadding = compact
    ? 'calc(8 * var(--px)) calc(10 * var(--px)) calc(8 * var(--px)) calc(11 * var(--px))'
    : 'calc(8 * var(--px)) calc(10 * var(--px)) calc(8 * var(--px)) calc(11 * var(--px))';

  const containerCss = useMemo(
    () => css`
      padding: ${basePadding};
      width: 100%;
      margin: calc(10 * var(--px)) 0 0;
      display: flex;
      flex-direction: column;
      gap: calc(8 * var(--px));
      font-family: var(--tw-font-ui);
      font-size: ${baseFontSize};
      line-height: 1.45;
      background: var(--tw-karma-bg, #fffbeb);
      border: 1px solid var(--tw-karma-border, #fde68a);
      border-radius: calc(10 * var(--px));
      color: var(--tw-karma-ink, #78350f);
      @media (max-width: ${mobileMaxWidth}) {
        padding: calc(7 * var(--px)) calc(9 * var(--px)) calc(7 * var(--px))
          calc(10 * var(--px));
        font-size: calc(13 * var(--px));
      }
    `,
    [baseFontSize, basePadding]
  );

  if (displayRecommendations.length === 0 && !showFriendCue && !showTopPick) {
    return null;
  }

  const retryableDecision =
    (noteReward?.status === 'rejected' || noteReward?.status === 'skipped') &&
    (noteReward.rejectCode === 'note_too_generic' || noteReward.rejectCode === 'superseded');
  const retryableSkip =
    noteReward?.status === 'skipped' &&
    (noteReward.rejectCode === undefined || noteReward.rejectCode === null) &&
    noteReward.canRetry === true;
  const hasTerminalReward =
    noteReward?.status === 'awarded' ||
    noteReward?.rejectCode === 'post_not_worthy' ||
    (retryableDecision && noteReward.canRetry === false);
  const canEarnNoteReward =
    !noNoteReward &&
    ((retryableDecision && noteReward.canRetry === true) ||
      retryableSkip ||
      (!noteReward && !hasSavedNote));
  const composingAs = destination === 'reply' && !keepAsNote ? promotedNoun : 'note';
  let notePrompt = composingAs === 'note'
    ? 'Say why you recommend this to earn +100 KP'
    : `Share your thoughts in a ${composingAs} to earn +100 KP`;
  if (savingNote) {
    notePrompt = `${noNoteReward ? 'Saving' : 'Checking'} ${composingAs}…`;
  } else if (composingAs !== 'note' && (noNoteReward || !canEarnNoteReward)) {
    notePrompt = `${hasSavedNote ? 'Edit' : 'Write'} your ${composingAs}`;
  } else if (noNoteReward) {
    notePrompt = hasSavedNote ? 'Edit your recommendation note' : 'Add a note (optional)';
  } else if (!canEarnNoteReward) {
    notePrompt = 'Edit your recommendation note';
  }
  const pendingDestination =
    noteReward?.status === 'pending' &&
    canPromoteTarget &&
    !ownNote.isPrivate &&
    !postedAs;
  const ownLabel = contentType === 'comment' ? 'own comment' : 'own post';
  const count = displayRecommendations.length;
  // Old rewards have no weight, so the weight line speaks of real picks only.
  const weightedCount = displayRecommendations.filter(
    (r) => !r.isLegacyReward
  ).length;
  const totalWeight = displayRecommendations.reduce(
    (total, user) => total + recommendationWeight(user, uploaderId), 0
  );
  const viewerListed = displayRecommendations.some(
    (r) => Number(r.userId) === Number(userId)
  );
  // Keep the viewer and one other name visible before collapsing a long list.
  const visibleCount = displayRecommendations.length > (viewerListed ? 3 : 2)
    ? (viewerListed ? 2 : 1)
    : displayRecommendations.length;
  const additionalCount = displayRecommendations.length - visibleCount;
  const noteLength = codePointLength(noteText);

  return (
    <div
      className={`tw-rec-strip ${containerCss} ${className ? className : ''}`}
      style={style}
      data-feed-card-interactive="true"
      onClick={(e) => e.stopPropagation()}
    >
      <div className={headerRowCss}>
        <div className={leadCss}>
          <Icon
            icon="star"
            style={{
              color: 'var(--tw-karma-star, #f59e0b)',
              marginTop: 'calc(2.5 * var(--px))',
              flexShrink: 0
            }}
          />
          <div className={leadBodyCss}>
            <span>
              {snapshotOnly && (
                <span>
                  Friend pick from{' '}
                  <b>
                    <UsernameText
                      plain
                      user={{ id: friendPick.userId, username: friendPick.username }}
                    />
                  </b>
                  {friendNote && (
                    <>
                      : <RecommendationNoteText text={friendNote} />
                      <PublicAuthorReply
                        row={friendResponseRow}
                        authorName={uploaderName}
                        isViewerAuthor={viewerIsAuthor}
                        compact
                      />
                    </>
                  )}
                  {count > 0 && ' · '}
                </span>
              )}
              {showTopPick && topPick && (
                <span data-top-pick="">
                  Top pick from{' '}
                  <b>
                    <UsernameText
                      plain
                      user={{ id: topPick.userId, username: topPick.username }}
                    />
                  </b>
                  :{' '}
                  <RecommendationNoteText text={topPickNote || ''} />
                  <PublicAuthorReply
                    row={topPick}
                    authorName={uploaderName}
                    isViewerAuthor={viewerIsAuthor}
                    compact
                  />
                  {count > 0 && ' · '}
                </span>
              )}
              {count > 0 && (
                <button
                  type="button"
                  className={listButtonCss}
                  aria-haspopup="dialog"
                  onClick={() => setUserListModalShown(true)}
                >
                  {recommendedByLabel}{' '}
                  {displayRecommendations.slice(0, visibleCount).map((r, index) => (
                    <React.Fragment key={r.userId}>
                      {index > 0 && (index === count - 1 ? ' and ' : ', ')}
                      <b>{Number(r.userId) === Number(userId) ? youLabel : r.username}</b>
                    </React.Fragment>
                  ))}
                  {additionalCount > 0 && (
                    <> and <b>{additionalCount} {additionalCount === 1 ? 'other' : 'others'}</b></>
                  )}
                  {totalWeight > weightedCount && (
                    <>
                      {' '}
                      <span
                        className={weightPillCss}
                        data-boosted="true"
                        aria-label={`Total recommendation weight: ${totalWeight}×`}
                        title={`Total recommendation weight: ${totalWeight}× across ${weightedCount} ${weightedCount === 1 ? 'recommendation' : 'recommendations'}`}
                      >
                        {totalWeight}×
                      </span>
                    </>
                  )}
                </button>
              )}
            </span>
            {isSelfRecommended ? (
              <span
                className={kpBadgeCss}
                title="No KP is awarded for recommending your own post or comment"
              >
                0 KP · {ownLabel}
              </span>
            ) : myRecommendation && isBotPost ? (
              <span
                className={kpBadgeCss}
                title="Your pick still counts on Home. Notes on Zero's and Ciel's posts earn 0 KP."
              >
                0 KP · bot post
              </span>
            ) : null}
          </div>
        </div>
        {canEditNote && !showNoteBar && !noteReward && (
          <TactileActionButton
            variant="neutral"
            size="compact"
            className={noteToggleBtnCss}
            onClick={() => setEditingNote(true)}
          >
            {postedAs ? 'Edit' : hasSavedNote ? 'Edit note' : 'Add note'}
          </TactileActionButton>
        )}
      </div>

      {sortedNotes.length > 0 && (
        <div className={notesListCss}>
          {sortedNotes.slice(0, INLINE_NOTE_COUNT).map(renderNote)}
          {hiddenNoteCount > 0 && (
            <>
              {moreNotesShown && (
                <div id={moreNotesId} className={moreNotesCss}>
                  {sortedNotes.slice(INLINE_NOTE_COUNT).map(renderNote)}
                </div>
              )}
              <button
                type="button"
                className={moreNotesToggleCss}
                aria-expanded={moreNotesShown}
                aria-controls={moreNotesShown ? moreNotesId : undefined}
                onClick={() => setMoreNotesShown((shown) => !shown)}
              >
                {moreNotesShown
                  ? 'Show fewer ▴'
                  : `+${hiddenNoteCount} more note${hiddenNoteCount === 1 ? '' : 's'} ▾`}
              </button>
            </>
          )}
        </div>
      )}

      {canEditNote && !showNoteBar && (noteReward || myPromotedCommentId > 0 || detachedNotice) && (
        <div className={noteBarCss}>
          <div className={noteFormCss}>
            {noteReward && (
              <span role="status" className={noteReward.status === 'awarded' ? earnedBadgeCss : notePromptCss}>
                {pendingDestination
                  ? 'Checking for KP…'
                  : noteFeedback(
                      isBotPost && noteReward.status !== 'pending' ? {} : noteReward,
                      karmaPoints,
                      postedAs
                    )}
              </span>
            )}
            {myPromotedCommentId > 0 && noteReward?.status !== 'pending' && (
              <Link
                to={`/comments/${myPromotedCommentId}`}
                className={promotedPillCss}
                data-promoted-comment-link={myPromotedCommentId}
                onClick={(event) => handleJumpToPromotedComment(event, myPromotedCommentId)}
              >
                Posted as your {promotedNoun} ↗
              </Link>
            )}
            {noteReward && (
              <TactileActionButton
                variant="neutral"
                size="compact"
                disabled={noteReward.status === 'pending'}
                onClick={() => {
                  if (hasSavedNote && !noNoteReward && !hasTerminalReward) {
                    setNoteReward(null);
                  }
                  setEditingNote(true);
                }}
              >
                Edit
              </TactileActionButton>
            )}
          </div>
          {detachedNotice && (
            <div className={detachedNoticeCss} role="status">
              {detachedNotice}
            </div>
          )}
        </div>
      )}

      {showNoteBar && (
        <div className={noteBarCss}>
          <div className={notePromptCss} role="status">
            {notePrompt}
          </div>
          {!noNoteReward && welcomeKarma > 0 && (
            <span>+{welcomeKarma} Karma welcome bonus</span>
          )}
          <form className={noteEditorFormCss} onSubmit={handleSaveNote}>
            <textarea
              ref={inputRef}
              rows={2}
              className={noteInputCss}
              // no native maxLength: browsers count UTF-16 units, so 500
              // emoji would fill it. clampNote enforces the API's 1,000 code
              // points for typing, paste and polished text alike.
              aria-label={composingAs === 'note' ? 'Recommendation note' : `Your ${composingAs}`}
              placeholder={
                destination === 'private'
                  ? 'Write your honest take…'
                  : destination === 'reply'
                    ? contentType === 'comment'
                      ? 'Write a reply to the author…'
                      : 'Write a comment for the author…'
                    : 'Write why it stood out…'
              }
              value={noteText}
              disabled={savingNote || notePolish.pending}
              onKeyDown={handleNoteKeyDown}
              onPaste={(e) => {
                if (!e.defaultPrevented) {
                  writingActivityRef.current.pastedChars +=
                    e.clipboardData.getData('text/plain').length;
                }
              }}
              onChange={(e) => {
                const nextValue = clampNote(e.target.value);
                if (!nextValue) {
                  writingActivityRef.current = { activeMs: 0, pastedChars: 0 };
                  lastEditAtRef.current = 0;
                } else {
                  const now = Date.now();
                  writingActivityRef.current.activeMs += activeWritingGap(
                    lastEditAtRef.current,
                    now
                  );
                  lastEditAtRef.current = now;
                }
                setNoteText(nextValue);
                if (noteError) setNoteError('');
                notePolish.recordEdit(nextValue);
              }}
            />
            <div className={destinationRowCss}>
              <div
                className={destinationTrackCss}
                role="radiogroup"
                aria-label="Recommendation note destination"
                data-destination-control=""
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={destination === 'note'}
                  className={destinationSegmentCss}
                  disabled={savingNote}
                  onClick={() => selectDestination('note')}
                >
                  Note
                </button>
                {canPromoteTarget && (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={destination === 'reply'}
                    className={destinationSegmentCss}
                    disabled={savingNote}
                    onClick={() => selectDestination('reply')}
                  >
                    {contentType === 'comment' ? 'Reply' : 'Comment'}
                  </button>
                )}
                <button
                  type="button"
                  role="radio"
                  aria-checked={destination === 'private'}
                  className={destinationSegmentCss}
                  disabled={savingNote}
                  onClick={() => selectDestination('private')}
                >
                  <Icon icon="lock" className="tw-private-lock" />
                  <span>Private</span>
                </button>
              </div>
              <span className={destinationHintCss}>
                {destination === 'private'
                  ? 'Only you see this; others see a short summary'
                  : destination === 'reply'
                    ? keepAsNote
                      ? contentType === 'comment'
                        ? "Stays as a note (won't post as a reply)"
                        : "Stays as a note (won't post as a comment)"
                      : contentType === 'comment'
                        ? 'Posts as your reply'
                        : 'Posts as your comment'
                    : 'Stays on this recommendation'}
              </span>
            </div>
            {destination === 'reply' && (
              <label
                className={keepAsNoteCheckboxCss}
                data-keep-as-note-control=""
                data-disabled={savingNote || undefined}
              >
                <input
                  type="checkbox"
                  checked={keepAsNote}
                  disabled={savingNote}
                  onChange={handleKeepAsNoteChange}
                />
                <span>Keep as a note</span>
              </label>
            )}
            <div className={noteActionsRowCss}>
              {noteLength > NOTE_COUNTER_THRESHOLD && (
                <span
                  className={noteCounterCss}
                  data-full={noteLength >= NOTE_MAX_LENGTH}
                  aria-live="polite"
                >
                  {noteLength.toLocaleString('en-US')} /{' '}
                  {NOTE_MAX_LENGTH.toLocaleString('en-US')}
                </span>
              )}
              {notePolish.button}
              <TactileActionButton
                type="submit"
                variant="karmaSolid"
                size="compact"
                className={noteActionBtnCss}
                loading={savingNote}
                disabled={savingNote || notePolish.pending || !noteText.trim()}
              >
                {canEarnNoteReward && !shortSaveLabel ? 'Save (+100 KP)' : 'Save'}
              </TactileActionButton>
              <TactileActionButton
                type="button"
                variant="neutral"
                size="compact"
                className={noteActionBtnCss}
                disabled={savingNote}
                onClick={handleDismiss}
              >
                Dismiss
              </TactileActionButton>
            </div>
          </form>
          {noteError ? (
            <div className={noteErrorCss} role="alert">
              {noteError}
            </div>
          ) : notePolish.hint ? (
            <div className={noteHintCss} role="status">
              {notePolish.hint}
            </div>
          ) : null}
        </div>
      )}

      {userListModalShown && (
        <UserListModal
          size="md"
          onHide={() => setUserListModalShown(false)}
          title={`People who recommended this ${
            ({
              dailyReflection: 'Daily Reflection',
              aiStory: 'AI Story',
              url: 'Link',
              build: 'Lumine App'
            } as Record<string, string>)[contentType] || contentType
          }`}
          summary={weightedCount > 0 &&
            <p className={summaryCss}>
              <strong>Total weight: {totalWeight}×</strong>
              <span>(from {weightedCount} {weightedCount === 1 ? 'recommendation' : 'recommendations'})</span>
              {friendPick?.username && Number(friendPick.userId) !== Number(userId) && (
                <span className={weightPillCss}>Friend boost</span>
              )}
            </p>
          }
          footerLink={
            <Link
              to="/settings#recommendation-boost"
              onClick={() => setUserListModalShown(false)}
              className={getTactileActionClass({ className: boostLinkCss })}
              title="View Recommendation Boost in Settings"
            >
              Recommendation Boost
              <span className={weightPillCss} data-boosted="true">
                Up to {Math.max(...RECOMMENDATION_BOOST_MULTIPLIERS)}×
              </span>
            </Link>
          }
          users={displayRecommendations.map((user) => {
            const weight = recommendationWeight(user, uploaderId);
            // only what the dialog renders: the public line, never the
            // viewer's own owner-only fields
            return {
              ...toRecommenderDisplayRow(user),
              usernameDetail: (
                <>
                  {!user.isLegacyReward && (
                    <span className={weightPillCss} data-boosted={weight > 1} data-weight={weight}>
                      {weight}×{weight === 0 && ` · ${ownLabel}`}
                    </span>
                  )}
                  {Number(user.promotedCommentId || 0) > 0 && (
                    <Link
                      to={`/comments/${user.promotedCommentId}`}
                      className={modalPromotedLinkCss}
                      onClick={() => setUserListModalShown(false)}
                    >
                      {contentType === 'comment' ? 'Replied ↗' : 'Commented ↗'}
                    </Link>
                  )}
                  {readShownNote(user) && (
                    <span className={noteQuoteCss}>
                      <RecommendationNoteText text={readShownNote(user)} />
                      {showsOwnReason(user) && (
                        <PublicAuthorReply
                          row={user}
                          authorName={uploaderName}
                          isViewerAuthor={viewerIsAuthor}
                        />
                      )}
                    </span>
                  )}
                </>
              )
            };
          })}
        />
      )}
    </div>
  );

  function renderNote({
    recommendation,
    weight,
    isMine
  }: (typeof sortedNotes)[number]) {
    if (isMine && ownNote.isPrivate) {
      return renderOwnPrivateNote(recommendation, weight);
    }
    return (
      <div key={recommendation.userId} className={noteRowCss}>
        <div className={noteMetaCss}>
          <b>
            {isMine ? (
              'Your note'
            ) : (
              <UsernameText
                plain
                user={{
                  id: recommendation.userId,
                  username: recommendation.username
                }}
              />
            )}
          </b>
          {weight > 1 && (
            <span
              className={weightPillCss}
              data-boosted="true"
              title={`${weight}× Recommendation Boost`}
            >
              {weight}×
            </span>
          )}
        </div>
        <ClampedText
          className={noteBodyCss}
          toggleClassName={noteReadMoreCss}
          text={readShownNote(recommendation)}
          lines={2}
          quoted
        />
        {showsOwnReason(recommendation) && (
          <PublicAuthorReply
            row={recommendation}
            authorName={uploaderName}
            isViewerAuthor={viewerIsAuthor}
          />
        )}
      </div>
    );
  }

  // Only the recommender sees this: the public line everyone else reads,
  // and their full note (privateReason, never sent to anyone else).
  function renderOwnPrivateNote(recommendation: any, weight: number) {
    const publicLine = String(recommendation.reason || '').trim();
    return (
      <div
        key={recommendation.userId}
        className={noteRowCss}
        data-private-note="true"
      >
        <div className={noteMetaCss}>
          <b>Your note</b>
          {weight > 1 && (
            <span
              className={weightPillCss}
              data-boosted="true"
              title={`${weight}× Recommendation Boost`}
            >
              {weight}×
            </span>
          )}
        </div>
        <div className={ownPartsCss}>
          <div className={ownPartCss} data-part="public">
            <div className={ownPartHeadCss}>
              <span className={ownPartLabelCss}>What others see</span>
              {!publicLine && !publicLineEditing && (
                <span className={ownPartCaptionCss}>
                  {recommendation.legacyNote
                    ? '· Your older note on this post'
                    : '· Nothing shown publicly'}
                </span>
              )}
              {canEditNote && !publicLineEditing && (
                <button
                  type="button"
                  className={inlineEditBtnCss}
                  onClick={() => {
                    linePolish.reset();
                    setPublicLineError('');
                    setPublicLineDraft({ key: editorKey, text: publicLine });
                  }}
                >
                  {publicLine ? 'Edit public line' : 'Add public line'}
                </button>
              )}
            </div>
            {publicLineEditing ? (
              <form className={publicLineFormCss} onSubmit={handleSavePublicLine}>
                <input
                  className={publicLineInputCss}
                  aria-label="What others see"
                  placeholder={
                    recommendation.legacyNote
                      ? 'Optional — leave blank to show your older note'
                      : 'Optional — leave blank to show no public note'
                  }
                  value={publicLineDraft?.text ?? ''}
                  disabled={savingPublicLine || linePolish.pending}
                  autoFocus
                  onChange={(e) => {
                    linePolish.recordEdit(e.target.value);
                    setPublicLineDraft({
                      key: editorKey,
                      text: clampNote(e.target.value)
                    });
                    if (publicLineError) setPublicLineError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && !savingPublicLine) {
                      e.preventDefault();
                      e.stopPropagation();
                      cancelPublicLineEdit();
                    }
                  }}
                />
                <TactileActionButton
                  type="submit"
                  variant="karmaSolid"
                  size="compact"
                  className={noteActionBtnCss}
                  loading={savingPublicLine}
                  disabled={savingPublicLine || linePolish.pending}
                >
                  Save
                </TactileActionButton>
                {publicLine && (
                  <TactileActionButton
                    type="button"
                    variant="neutral"
                    size="compact"
                    className={noteActionBtnCss}
                    disabled={savingPublicLine || linePolish.pending}
                    onClick={() => submitPublicLine('')}
                  >
                    Leave blank
                  </TactileActionButton>
                )}
                <TactileActionButton
                  type="button"
                  variant="neutral"
                  size="compact"
                  className={noteActionBtnCss}
                  disabled={savingPublicLine}
                  onClick={cancelPublicLineEdit}
                >
                  Cancel
                </TactileActionButton>
                {linePolish.button}
              </form>
            ) : readShownNote(recommendation) ? (
              <>
                <ClampedText
                  className={ownPartBodyCss}
                  toggleClassName={noteReadMoreCss}
                  text={readShownNote(recommendation)}
                  lines={2}
                  quoted
                />
                {publicLine && (
                  <PublicAuthorReply
                    row={recommendation}
                    authorName={uploaderName}
                  />
                )}
              </>
            ) : null}
            {publicLineEditing && linePolish.hint && (
              <div className={noteHintCss} role="status">{linePolish.hint}</div>
            )}
            {publicLineEditing && publicLineError && (
              <div className={noteErrorCss} role="alert">
                {publicLineError}
              </div>
            )}
          </div>
          <div className={ownPartCss} data-part="private">
            <div className={ownPartHeadCss}>
              <span className={ownPartLabelCss}>
                <Icon icon="lock" />
                Your private note
              </span>
              <span className={ownPartCaptionCss}>Hidden from other members</span>
            </div>
            <ClampedText
              className={privateBodyCss}
              toggleClassName={noteReadMoreCss}
              text={ownNote.privateReason.trim()}
              lines={2}
            />
          </div>
        </div>
      </div>
    );
  }

  function cancelPublicLineEdit() {
    linePolish.reset();
    publicLineRequest.current += 1;
    setPublicLineDraft(null);
    setPublicLineError('');
    setSavingPublicLine(false);
  }

  async function submitPublicLine(rawText: string) {
    if (!publicLineEditing || !contentId || !userId || savingPublicLine || linePolish.inFlight.current) return;
    const text = clampNote(String(rawText || '').trim()).trim();
    const currentPublicLine = String(myRecommendation?.reason || '').trim();
    if (text === currentPublicLine) {
      cancelPublicLineEdit();
      return;
    }
    const request = ++publicLineRequest.current;
    const isCurrent = () =>
      request === publicLineRequest.current && !checkUserChange(userId);
    setSavingPublicLine(true);
    setPublicLineError('');
    try {
      const response = await editRecommendationNote({
        contentId,
        contentType,
        rootType,
        publicReason: text,
        ...(text && linePolish.applied ? { editAiPolished: true } : {}),
        expectedUserId: userId
      });
      if (!isCurrent()) return;
      publishSaveResponse(response);
      setPublicLineDraft(null);
    } catch (error: any) {
      if (!isCurrent() || isAccountChangedError(error)) return;
      const message =
        typeof error?.message === 'string' && error.message.length < 140
          ? error.message
          : '';
      setPublicLineError(message || 'Could not save your public line. Please try again.');
    } finally {
      if (isCurrent()) setSavingPublicLine(false);
    }
  }

  function handleSavePublicLine(e: React.FormEvent) {
    e.preventDefault();
    return submitPublicLine(publicLineDraft?.text ?? '');
  }

  // Canonical rows go through the card's handler (useRecommendAction's
  // handleNoteSaved), which updates the content store, Karma and picks.
  function publishSaveResponse(response: any) {
    onNoteSaved?.(response);
  }

  // The owner-only note from GET /content/recommend/note-status replaces the
  // viewer's own row (Terra's takeaway snapping in, a manual edit winning, or
  // async comment promotion completing).
  function applyCanonicalNote(
    note?: OwnRecommendationNote | null,
    promotedComment?: any
  ) {
    const next = note
      ? applyOwnRecommendationNote(
          recommendationsRef.current || [],
          userId,
          note
        )
      : null;
    if (next || promotedComment?.comment?.id) {
      publishSaveResponse({
        ...(next ? { recommendations: next } : {}),
        ...(promotedComment?.comment?.id ? { promotedComment } : {})
      });
    }
  }

  function handleJumpToPromotedComment(
    event: React.MouseEvent<HTMLAnchorElement>,
    commentId: number
  ) {
    if (typeof document === 'undefined') return;
    const anchor = document.querySelector(
      `[data-scroll-anchor-id="comment:${commentId}"]`
    );
    if (anchor) {
      event.preventDefault();
      anchor.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function buildPublicWritingProvenance(finalText: string) {
    const now = Date.now();
    const activity: WritingActivity = {
      activeMs:
        writingActivityRef.current.activeMs +
        activeWritingGap(lastEditAtRef.current, now),
      pastedChars: writingActivityRef.current.pastedChars,
      ...(notePolish.applied && notePolish.original
        ? { originalContent: notePolish.original }
        : {})
    };
    return writingProvenance(activity, finalText.length);
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (
      !canEditNote ||
      !contentId ||
      !userId ||
      saveInFlight.current ||
      notePolish.inFlight.current
    ) {
      return;
    }
    const trimmed = clampNote(noteText.trim());
    if (!trimmed) {
      handleDismiss();
      return;
    }
    saveInFlight.current = true;
    const request = ++noteRequest.current;
    const isCurrent = () => request === noteRequest.current && !checkUserChange(userId);
    setSavingNote(true);
    setNoteError('');
    setDetachedNotice('');
    const target = { contentId, contentType, rootType };
    // every write is bound to this viewer: another account's token never
    // carries this owner's note (see bindRequestToAccount)
    const boundTarget = {
      ...target,
      expectedUserId: userId,
      ...(seedNoteText && notePolish.applied ? { editAiPolished: true } : {})
    };
    // consent to publish is the revision this editor showed the owner
    const seed = editorSeed.current;
    const savedPrivateReason =
      seed?.key === editorKey ? seed.privateReason : ownNote.privateReason;
    const save = buildRecommendationNoteSave({
      text: trimmed,
      keepPrivate,
      wasPrivate: ownNote.isPrivate,
      savedPrivateReason
    });
    const publicAudiencePayload = canPromoteTarget
      ? keepAsNote
        ? {
            requestedAudience: 'author_reply' as const,
            audienceSource: 'manual' as const,
            keepAsNote: true
          }
        : {
            requestedAudience: (audienceMode === 'reply'
              ? 'author_reply'
              : 'karma_justification') as 'author_reply' | 'karma_justification',
            audienceSource: (isManualAudience ? 'manual' : 'auto') as 'manual' | 'auto'
          }
      : {};
    const isUnchangedPublicToggle = Boolean(
      seedNoteText && trimmed === seedNoteText.trim() && !notePolish.applied
    );
    let privateStep: any = null;
    try {
      if (waitForRecommendation && !(await waitForRecommendation())) return;
      if (!isCurrent()) return;
      let response: any;
      if (save.kind === 'public') {
        // Edit-only: a recommendation withdrawn in another tab answers 404
        // instead of being re-created (which could spend another pick).
        response = await editRecommendationNote({
          ...boundTarget,
          reason: save.reason,
          ...(isUnchangedPublicToggle
            ? {}
            : { writingProvenance: buildPublicWritingProvenance(save.reason) }),
          ...publicAudiencePayload
        });
      } else if (save.kind === 'private') {
        response = await editRecommendationNote({ ...boundTarget, ...save.body });
        if (!isCurrent()) return;
        if (readConfirmedPrivateReason(response, userId, trimmed) === null) {
          if (readResponsePrivateRevision(response, userId) !== null) {
            // Saved, but another tab wrote a different revision in between:
            // show the canonical rows and keep the owner's draft to retry.
            publishSaveResponse(response);
            throw new Error(PRIVATE_SAVE_RACED);
          }
          // An older server ignored privateReason: keep the draft.
          throw new Error(UNCONFIRMED_PRIVATE_SAVE);
        }
      } else if (save.kind === 'publish') {
        response = await editRecommendationNote({
          ...boundTarget,
          ...save.body,
          writingProvenance: buildPublicWritingProvenance(save.body.reason),
          ...publicAudiencePayload
        });
      } else {
        // Save the edit privately first. Only the server's copy of exactly
        // what the owner wrote is published in the same click; any other
        // revision is shown for fresh approval instead.
        privateStep = await editRecommendationNote({
          ...boundTarget,
          ...save.privateBody
        });
        if (!isCurrent()) return;
        const canonical = readConfirmedPrivateReason(privateStep, userId, trimmed);
        if (canonical === null) {
          const revision = readResponsePrivateRevision(privateStep, userId);
          const step = privateStep;
          privateStep = null;
          if (revision === null) throw new Error(UNCONFIRMED_PRIVATE_SAVE);
          publishSaveResponse(step);
          beginRevisionReview(revision);
          setNoteError(PRIVATE_NOTE_CHANGED_NOTICE);
          return;
        }
        response = await editRecommendationNote({
          ...boundTarget,
          isPrivateNote: false,
          reason: canonical,
          writingProvenance: buildPublicWritingProvenance(canonical),
          ...publicAudiencePayload
        });
      }
      if (!isCurrent()) return;
      publishReview.current = '';
      if (typeof response?.detachedNotice === 'string' && response.detachedNotice) {
        setDetachedNotice(response.detachedNotice);
      }
      if (!onNoteSaved && typeof response?.karmaPoints === 'number') {
        onSetUserState({ userId, newState: { karmaPoints: response.karmaPoints } });
      }
      const result = recommendationResult(response?.noteReward);
      if (result && result !== 'pending') trackEvent('recommendation_outcome', {action:'note',result});
      const savedEligibility = readRecommendationNoteEligibility(response);
      rememberEligibility(response);
      const savedOnBotPost =
        isBotPost || isBotPostRecommendation({ ...savedEligibility, uploaderId });
      const savedWithoutReward =
        noNoteReward || savedOnBotPost || savedEligibility.noteRewardEligible === false;
      // no note KP here: just the saved note and Edit
      setNoteReward(savedWithoutReward ? {} : response?.noteReward ?? {});
      publishSaveResponse(response);
      setEditingNote(false);
      keepAsNoteRef.current = false;
      setKeepAsNoteDraft({ key: editorKey, on: false });
      notePolish.reset();
      writingActivityRef.current = { activeMs: 0, pastedChars: 0 };
      lastEditAtRef.current = null;
      onDismissNote?.();
    } catch (error: any) {
      // an account switch: the editor resets for the new viewer
      if (!isCurrent() || isAccountChangedError(error)) return;
      if (isPrivateNoteConsentConflict(error)) {
        await reviewLatestPrivateNote(target, request);
        return;
      }
      if (save.kind === 'public' && isMissingRecommendationError(error)) {
        await reconcileMissingRecommendation(target, request);
        return;
      }
      console.error(error);
      if (privateStep) {
        // The private edit landed but publishing did not: show it as saved
        // privately and keep the toggle off so Save retries the publish.
        const canonical = readConfirmedPrivateReason(privateStep, userId, trimmed);
        if (canonical !== null) {
          publishSaveResponse(privateStep);
          beginRevisionReview(canonical);
        }
      }
      const message =
        typeof error?.message === 'string' && error.message.length < 140
          ? error.message
          : `Could not save your ${composingAs}. Please try again.`;
      setNoteError(message);
      if (noteReward?.status === 'pending') {
        // The save invalidated the previous poll. Restart it with a fresh deadline.
        setNoteReward({ ...noteReward });
      }
    } finally {
      if (isCurrent()) {
        saveInFlight.current = false;
        setSavingNote(false);
      }
    }
  }

  function handleKeepAsNoteChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (savingNote) return;
    const checked = Boolean(e.target.checked);
    keepAsNoteRef.current = checked;
    setKeepAsNoteDraft({ key: editorKey, on: checked });
    if (checked) {
      jevSeqRef.current += 1;
      jevAbortRef.current?.abort();
      jevAbortRef.current = null;
    }
  }

  function selectDestination(next: ComposerDestination) {
    if (savingNote) return;
    isManualAudienceRef.current = true;
    jevSeqRef.current += 1;
    jevAbortRef.current?.abort();
    jevAbortRef.current = null;
    setManualAudienceDraft({ key: editorKey, manual: true });
    if (next !== 'reply') {
      keepAsNoteRef.current = false;
      setKeepAsNoteDraft({ key: editorKey, on: false });
    }
    if (next === 'private') {
      setPrivateDraft({ key: editorKey, on: true });
    } else {
      setPrivateDraft({ key: editorKey, on: false });
      setAudienceDraft({ key: editorKey, mode: next });
    }
  }

  // Puts the editor's draft, toggle and seed in step for this viewer and
  // target.
  function seedEditor(next: {
    text: string;
    on: boolean;
    privateReason: string;
    mode?: 'note' | 'reply';
    keepManual?: boolean;
  }) {
    const resolvedMode = next.mode || 'note';
    notePolish.reset();
    writingActivityRef.current = { activeMs: 0, pastedChars: 0 };
    lastEditAtRef.current = null;
    if (!next.keepManual) {
      isManualAudienceRef.current = false;
      setManualAudienceDraft({ key: editorKey, manual: false });
    }
    keepAsNoteRef.current = false;
    setKeepAsNoteDraft({ key: editorKey, on: false });
    jevSeqRef.current += 1;
    jevAbortRef.current?.abort();
    jevAbortRef.current = null;
    editorSeed.current = {
      key: editorKey,
      text: next.text,
      on: next.on,
      mode: resolvedMode,
      privateReason: next.privateReason
    };
    setNoteDraft({ key: editorKey, text: next.text });
    setPrivateDraft({ key: editorKey, on: next.on });
    setAudienceDraft({ key: editorKey, mode: resolvedMode });
  }

  // The owner reviews a server revision with the private toggle off; their
  // next Save publishes exactly this revision (or 409s if it changed again).
  function beginRevisionReview(revision: string) {
    publishReview.current = editorKey;
    seedEditor({
      text: revision,
      on: false,
      privateReason: revision,
      mode: audienceMode,
      keepManual: isManualAudience
    });
  }

  // HTTP 409 private_note_confirmation_required: the saved private note
  // changed (another tab, a takeaway edit) since the owner approved it.
  // Nothing was published. Show the current revision and ask again.
  async function reviewLatestPrivateNote(
    target: { contentId: number; contentType: string; rootType?: string },
    request: number
  ) {
    const isCurrent = () =>
      request === noteRequest.current && !checkUserChange(userId);
    try {
      const status = await loadRecommendationNoteStatus(
        target,
        new AbortController().signal,
        userId
      );
      if (!isCurrent()) return;
      rememberEligibility(status);
      const note = status?.recommendationNote;
      if (!note) {
        setNoteError(
          'Couldn’t load your latest note. Close the editor and try again.'
        );
        return;
      }
      if (!note.isNotePrivate) {
        // already public (published from another tab): nothing to approve
        publishReview.current = '';
        applyCanonicalNote(note);
        setEditingNote(false);
        onDismissNote?.();
        return;
      }
      beginRevisionReview(note.privateReason ?? '');
      applyCanonicalNote(note);
      setNoteError(PRIVATE_NOTE_CHANGED_NOTICE);
    } catch (error) {
      if (isCurrent() && !isAccountChangedError(error)) {
        setNoteError(
          'Couldn’t load your latest note. Close the editor and try again.'
        );
      }
    }
  }

  // The edit-only PUT answered 404. If the owner status confirms the
  // recommendation is gone (withdrawn in another tab), drop the viewer's row
  // so this card stops offering a note for it. Otherwise (e.g. a worker
  // without the edit route during rollout) keep the draft and ask for a retry.
  // Nothing is ever re-created here.
  async function reconcileMissingRecommendation(
    target: { contentId: number; contentType: string; rootType?: string },
    request: number
  ) {
    const isCurrent = () =>
      request === noteRequest.current && !checkUserChange(userId);
    try {
      const status = await loadRecommendationNoteStatus(
        target,
        new AbortController().signal,
        userId
      );
      if (!isCurrent()) return;
      if (status?.recommendationNote === null) {
        const rows = recommendationsRef.current || [];
        publishReview.current = '';
        setEditingNote(false);
        onDismissNote?.();
        publishSaveResponse({
          recommendations: rows.filter(
            (row: any) => Number(row?.userId) !== Number(userId)
          )
        });
        return;
      }
      setNoteError(NOTE_NOT_SAVED_RETRY);
    } catch (error) {
      if (isCurrent() && !isAccountChangedError(error)) {
        setNoteError(NOTE_NOT_SAVED_RETRY);
      }
    }
  }

  function handleNoteKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter adds a line; Cmd/Ctrl+Enter saves; Escape closes the editor
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void handleSaveNote(e);
      return;
    }
    if (e.key === 'Escape' && !savingNote) {
      e.preventDefault();
      e.stopPropagation();
      handleDismiss();
    }
  }

  function rememberEligibility(response: any) {
    const next = readRecommendationNoteEligibility(response);
    if (Object.keys(next).length === 0) return;
    setLiveEligibility((prev) => ({ ...prev, ...next }));
  }

  function handleDismiss() {
    publishReview.current = '';
    setEditingNote(false);
    keepAsNoteRef.current = false;
    setKeepAsNoteDraft({ key: editorKey, on: false });
    setNoteError('');
    notePolish.reset();
    writingActivityRef.current = { activeMs: 0, pastedChars: 0 };
    lastEditAtRef.current = null;
    onDismissNote?.();
  }
}
