import { recommendationResult } from '~/helpers/analyticsEvents';
import { trackEvent } from '~/helpers/analytics';
import {
  featureHealthErrorCode,
  reportFeatureHealth
} from '~/helpers/featureHealthBeacon';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { RECOMMENDATION_BOOST_MULTIPLIERS } from '~/constants/defaultValues';
import type { Recommendation, RecommendationNoteReward } from '~/types';
import UserListModal from '~/components/Modals/UserListModal';
import RecommendationNoteText from '~/components/RecommendationNoteText';
import PublicAuthorReply from '~/components/RecommendationResponse/PublicAuthorReply';
import ClampedText from '~/components/ClampedText';
import {
  NOTE_COUNTER_THRESHOLD,
  NOTE_MAX_LENGTH,
  applyOwnRecommendationNote,
  buildRecommendationNoteSave,
  clampNote,
  codePointLength,
  isBotPostRecommendation,
  isMissingRecommendationError,
  isPrivateNoteConsentConflict,
  readConfirmedPrivateReason,
  readOwnPrivateNote,
  readRecommendationNoteEligibility,
  readResponsePrivateRevision,
  toRecommenderDisplayRow,
  type OwnRecommendationNote,
  type RecommendationNoteEligibility
} from '~/helpers/recommendationNotes';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import Icon from '~/components/Icon';
import { TactileActionButton } from '~/components/ContentActions';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { css } from '@emotion/css';

const recommendedByLabel = 'Recommended by';
const youLabel = 'you';
// Notes this short have nothing to polish yet (the API counts Unicode code
// points, so an emoji is one).
const NOTE_POLISH_MIN_LENGTH = 10;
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

const notePolishBtnCss = css`
  && {
    --tw-action-h: calc(30 * var(--px));
    padding: 0 calc(10 * var(--px));
    font-size: calc(12.5 * var(--px));
    gap: calc(4 * var(--px));
  }
`;

const noteUndoCss = css`
  padding: 0 calc(2 * var(--px));
  border: 0;
  background: transparent;
  color: var(--tw-karma-ink, #78350f);
  font-family: var(--tw-font-ui);
  font-size: calc(12.5 * var(--px));
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;

const noteHintCss = css`
  color: var(--tw-muted, #64748b);
  font-size: calc(12 * var(--px));
`;

// "Keep my full note private": one quiet line under the note box.
const privateToggleCss = css`
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: calc(6 * var(--px));
  padding: calc(3 * var(--px)) calc(8 * var(--px)) calc(3 * var(--px))
    calc(6 * var(--px));
  border: 1px solid transparent;
  border-radius: calc(8 * var(--px));
  color: var(--tw-muted, #64748b);
  font-size: calc(12.5 * var(--px));
  font-weight: 600;
  cursor: pointer;
  user-select: none;
  transition:
    background 0.15s var(--tw-ease),
    border-color 0.15s var(--tw-ease),
    color 0.15s var(--tw-ease);
  input {
    width: calc(14 * var(--px));
    height: calc(14 * var(--px));
    margin: 0;
    accent-color: #b45309;
    cursor: inherit;
  }
  .tw-private-lock {
    font-size: 0.92em;
    opacity: 0.75;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      color: var(--tw-karma-ink, #78350f);
    }
  }
  &[data-on='true'] {
    background: #ffffff;
    border-color: var(--tw-karma-border, #fde68a);
    color: var(--tw-karma-ink, #78350f);
  }
  &[data-disabled='true'] {
    opacity: 0.6;
    cursor: default;
  }
  &:focus-within {
    border-color: var(--tw-karma-star, #f59e0b);
  }
`;

const privateHintCss = css`
  margin-top: calc(-2 * var(--px));
  color: var(--tw-muted, #64748b);
  font-size: calc(12 * var(--px));
  line-height: 1.4;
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
  &:hover {
    opacity: 1;
    text-decoration: underline;
    text-underline-offset: 2px;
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
  flex: 1 1 calc(180 * var(--px));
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
  padding-left: calc(9 * var(--px));
  border-left: 2px solid var(--tw-karma-border, #fde68a);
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

function recommendationWeight(
  { weight, recommendationBoostLvl, userId }: Pick<
    Recommendation, 'weight' | 'recommendationBoostLvl' | 'userId'
  >,
  uploaderId?: number
) {
  if (uploaderId && Number(userId) === Number(uploaderId)) return 0;
  if (typeof weight === 'number' && validWeights.includes(weight)) return weight;
  const level = Math.max(0, Math.min(3, recommendationBoostLvl ?? 0));
  return RECOMMENDATION_BOOST_MULTIPLIERS[level] ?? 1;
}

function noteFeedback(reward: RecommendationNoteReward, karmaPoints?: number) {
  const awarded = reward.status === 'awarded';
  if (awarded || reward.rejectCode === 'cap_reached') {
    const daily = typeof reward.dailyUsed === 'number' && typeof reward.dailyCap === 'number'
      ? `${reward.dailyUsed}/${reward.dailyCap}` : '';
    let label = awarded ? `✓ +${reward.points ?? 100} KP earned` : 'Note saved';
    if (daily) label += ` · ${daily} ${awarded ? 'today' : 'daily note KP earned today'}`;
    if (typeof karmaPoints !== 'number') return daily ? label : label + (awarded ? '!' : '.');
    return (
      <>
        {label}{' · '}
        <Link to="/settings" className={balanceLinkCss} title="Karma Store">
          {awarded && 'Now '}{karmaPoints.toLocaleString('en-US')} KP
        </Link>
      </>
    );
  }
  if (reward.status === 'pending') return 'Checking note…';
  if (reward.canRetry === false) return reward.reason || 'Note saved.';
  switch (reward.rejectCode) {
    case 'post_not_worthy':
      return 'Recommended! +100 KP applies when recommending thoughtful posts or creations.';
    case 'note_too_generic':
    case 'too_short':
      return 'Recommended! Mention something specific about this post to earn +100 KP.';
    default:
      return reward.reason || 'Note saved.';
  }
}

// Scoped to one viewer and target. Keep the original private revision with
// the draft, so restoring it never grants consent to publish a newer edit.
export interface RecommendationNoteSession {
  key: string;
  editing: boolean;
  welcomeKarma: number;
  text: string;
  keepPrivate: boolean;
  privateReason: string;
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
  friendPick,
  topPick,
  style,
  theme: _theme,
  className,
  compact = false,
  justRecommended = false,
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
  friendPick?: {
    userId: number;
    username: string;
    reason?: string;
    note?: string;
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
    authorThanked?: boolean;
    authorReply?: string | null;
  };
  style?: React.CSSProperties;
  theme?: any;
  className?: string;
  compact?: boolean;
  justRecommended?: boolean;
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
  const karmaPoints = useKeyContext((v) => v.myState.karmaPoints);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const loadRecommendationNoteStatus = useAppContext(
    (v) => v.requestHelpers.loadRecommendationNoteStatus
  );
  const editRecommendationNote = useAppContext(
    (v) => v.requestHelpers.editRecommendationNote
  );
  const polishWriting = useAppContext((v) => v.requestHelpers.polishWriting);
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
    privateReason: string;
  } | null>(null);
  // set while the owner reviews a server revision before publishing it:
  // background refreshes never replace what they are reviewing
  const publishReview = useRef('');
  const recommendationsRef = useRef(recommendations);
  recommendationsRef.current = recommendations;
  const [savingNote, setSavingNote] = useState(false);
  // Inline polish: the note is simply replaced (no "AI-polished" mark, Mikey
  // 12-09); the member's own wording is kept for one-tap Undo.
  const [polishingNote, setPolishingNote] = useState(false);
  const [noteBeforePolish, setNoteBeforePolish] = useState<string | null>(
    null
  );
  const [notePolishHint, setNotePolishHint] = useState('');
  const polishRequest = useRef(0);
  const polishInFlight = useRef(false);
  const [noteError, setNoteError] = useState('');
  const [noteReward, setNoteReward] = useState<RecommendationNoteReward | null>(
    restored.current?.reward ?? null
  );
  // eligibility the note-status and save responses report for this viewer
  const [liveEligibility, setLiveEligibility] =
    useState<RecommendationNoteEligibility>(restored.current?.eligibility ?? {});
  const saveInFlight = useRef(false);
  const noteRequest = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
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
    const result = [...recommendations];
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
  }, [recommendations]);

  const myRecommendation = useMemo(
    () =>
      orderedRecommendations.find(
        (recommendation) => Number(recommendation.userId) === Number(userId)
      ),
    [orderedRecommendations, userId]
  );

  const hasMyRecommendation = Boolean(myRecommendation);
  const ownNote = readOwnPrivateNote(myRecommendation, userId);
  useEffect(() => {
    if (!restored.current) {
      setEditingNote(false);
      resetNotePolish();
      saveInFlight.current = false;
      setSavingNote(false);
      setNoteError('');
      setNoteReward(null);
      setLiveEligibility({});
      setNoteDraft({ key: '', text: '' });
      setPrivateDraft({ key: '', on: false });
      setPublicLineDraft(null);
      setPublicLineError('');
      setSavingPublicLine(false);
      editorSeed.current = null;
      publishReview.current = '';
    }
    return () => {
      restored.current = undefined;
      noteRequest.current += 1;
      polishRequest.current += 1;
      publicLineRequest.current += 1;
    };
  }, [userId, contentId, contentType, rootType, hasMyRecommendation]);

  const displayRecommendations = useMemo(() => {
    const others = orderedRecommendations.filter(
      (r) => Number(r.userId) !== Number(userId)
    );
    const mine = myRecommendation ? [myRecommendation] : [];
    const friend = others.find(
      (r) => Number(r.userId) === Number(friendPick?.userId)
    );
    return friend
      ? [friend, ...mine, ...others.filter((r) => r !== friend)]
      : [...mine, ...others];
  }, [friendPick, myRecommendation, orderedRecommendations, userId]);

  const showFriendCue =
    friendPick?.username && Number(friendPick.userId) !== Number(userId);
  const snapshotOnly =
    showFriendCue &&
    !displayRecommendations.some(
      (r) => Number(r.userId) === Number(friendPick.userId)
    );
  const friendNote = friendPick?.reason?.trim() || friendPick?.note?.trim();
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
  const showTopPick = Boolean(
    !showFriendCue &&
      topPick?.username &&
      topPickNote &&
      Number(topPick.userId) !== Number(userId) &&
      !displayRecommendations.some(
        (r) => Number(r.userId) === Number(topPick?.userId)
      )
  );
  // Friends first, then the heaviest boost, then the viewer's own note, then
  // the newest (orderedRecommendations is already newest-first).
  const sortedNotes = useMemo(() => {
    const friendId = Number(friendPick?.userId || 0);
    return orderedRecommendations
      .filter((r) => typeof r.reason === 'string' && r.reason.trim())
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
  }, [friendPick?.userId, orderedRecommendations, uploaderId, userId]);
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
        applyCanonicalNote(reward?.recommendationNote);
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
          reason: 'Your note was saved. Review status is unavailable.'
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
  const hasSavedNote = Boolean(myRecommendation?.reason?.trim());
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
  const draftRef = useRef({ text: noteText, on: keepPrivate });
  draftRef.current = { text: noteText, on: keepPrivate };
  useEffect(() => {
    const session = restored.current;
    restored.current = undefined;
    if (!showNoteBar) {
      editorSeed.current = null;
      return;
    }
    if (session?.editing && session.key === editorKey) {
      editorSeed.current = {
        key: editorKey,
        text: seedNoteText,
        on: seedPrivate,
        privateReason: session.privateReason
      };
      return;
    }
    const seed = editorSeed.current;
    const opened = !seed || seed.key !== editorKey;
    if (!opened) {
      // A background refresh (a socket refetch, Terra's takeaway) changed
      // the row while the editor is open. Typed text and the private toggle
      // are the owner's intent: keep them, and keep a revision under review.
      if (publishReview.current === editorKey) return;
      const draft = draftRef.current;
      if (draft.text !== seed.text || draft.on !== seed.on) return;
      if (
        seed.text === seedNoteText &&
        seed.on === seedPrivate &&
        seed.privateReason === seedPrivateReason
      ) {
        return;
      }
    }
    seedEditor({
      text: seedNoteText,
      on: seedPrivate,
      privateReason: seedPrivateReason
    });
    if (!opened) return;
    resetNotePolish();
    setNoteError('');
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 90);
    return () => window.clearTimeout(focusTimer);
    // seedEditor and resetNotePolish only set state for this editorKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showNoteBar, seedNoteText, seedPrivate, seedPrivateReason, editorKey]);


  useEffect(() => {
    onSessionChange?.({
      key: editorKey,
      editing: showNoteBar,
      welcomeKarma: showNoteBar ? welcomeKarma : 0,
      text: showNoteBar ? noteText : '',
      keepPrivate: showNoteBar && keepPrivate,
      privateReason: editorSeed.current?.privateReason || '',
      reward: noteReward,
      eligibility: {
        ...readRecommendationNoteEligibility({
          isBotAuthor, noteRewardEligible, noteRewardSkipReason
        }),
        ...liveEligibility
      }
    });
  }, [
    editorKey, showNoteBar, welcomeKarma, noteText, keepPrivate, noteReward,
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
  const hasTerminalReward =
    noteReward?.status === 'awarded' ||
    noteReward?.rejectCode === 'post_not_worthy' ||
    (retryableDecision && noteReward.canRetry === false);
  const canEarnNoteReward =
    !noNoteReward &&
    ((retryableDecision && noteReward.canRetry === true) || (!noteReward && !hasSavedNote));
  let notePrompt = 'Say why you recommend this to earn +100 KP';
  if (savingNote) {
    notePrompt = noNoteReward ? 'Saving note…' : 'Checking note…';
  } else if (noNoteReward) {
    notePrompt = hasSavedNote ? 'Edit your recommendation note' : 'Add a note (optional)';
  } else if (!canEarnNoteReward) {
    notePrompt = 'Edit your recommendation note';
  }
  const ownLabel = contentType === 'comment' ? 'own comment' : 'own post';
  const count = displayRecommendations.length;
  const totalWeight = displayRecommendations.reduce(
    (total, user) => total + recommendationWeight(user, uploaderId), 0
  );
  // Keep the viewer and one other name visible before collapsing a long list.
  const visibleCount = displayRecommendations.length > (myRecommendation ? 3 : 2)
    ? (myRecommendation ? 2 : 1)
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
                  Friend pick from <b>{friendPick.username}</b>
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
                  Top pick from <b>{topPick.username}</b>:{' '}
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
                      <b>{r === myRecommendation ? youLabel : r.username}</b>
                    </React.Fragment>
                  ))}
                  {additionalCount > 0 && (
                    <> and <b>{additionalCount} {additionalCount === 1 ? 'other' : 'others'}</b></>
                  )}
                  {totalWeight > count && (
                    <>
                      {' '}
                      <span
                        className={weightPillCss}
                        data-boosted="true"
                        aria-label={`Total recommendation weight: ${totalWeight}×`}
                        title={`Total recommendation weight: ${totalWeight}× across ${count} ${count === 1 ? 'recommendation' : 'recommendations'}`}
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
            {myRecommendation?.reason ? 'Edit note' : 'Add note'}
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

      {canEditNote && noteReward && !showNoteBar && (
        <div className={noteBarCss}>
          <div className={noteFormCss}>
            <span role="status" className={noteReward.status === 'awarded' ? earnedBadgeCss : notePromptCss}>
              {isBotPost && noteReward.status !== 'pending'
                ? 'Note saved.'
                : noteFeedback(noteReward, karmaPoints)}
            </span>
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
          </div>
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
              aria-label="Recommendation note"
              placeholder={
                keepPrivate
                  ? 'Write your honest take…'
                  : 'Write why it stood out…'
              }
              value={noteText}
              disabled={savingNote || polishingNote}
              onKeyDown={handleNoteKeyDown}
              onChange={(e) => {
                setNoteText(clampNote(e.target.value));
                if (noteError) setNoteError('');
                // their own edit replaces the polished wording
                if (noteBeforePolish !== null) setNoteBeforePolish(null);
                if (notePolishHint) setNotePolishHint('');
              }}
            />
            <label
              className={privateToggleCss}
              data-on={keepPrivate}
              data-disabled={savingNote}
            >
              <input
                type="checkbox"
                checked={keepPrivate}
                disabled={savingNote}
                onChange={(e) =>
                  setPrivateDraft({ key: editorKey, on: e.target.checked })
                }
              />
              <Icon icon="lock" className="tw-private-lock" />
              <span>Keep my full note private</span>
            </label>
            {keepPrivate && (
              <div className={privateHintCss}>
                Other members see only a warm 1-line takeaway. Your full note
                goes to the Karma judge, and Twinkle admins may review it.
              </div>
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
              {noteBeforePolish !== null ? (
                <button
                  type="button"
                  className={noteUndoCss}
                  disabled={savingNote}
                  onClick={handleUndoNotePolish}
                >
                  Undo
                </button>
              ) : (
                <TactileActionButton
                  type="button"
                  variant="neutral"
                  size="compact"
                  className={notePolishBtnCss}
                  title="Polish with AI"
                  aria-label="Polish note with AI"
                  loading={polishingNote}
                  disabled={
                    savingNote ||
                    polishingNote ||
                    codePointLength(noteText.trim()) < NOTE_POLISH_MIN_LENGTH
                  }
                  onClick={handlePolishNote}
                >
                  {!polishingNote && <span aria-hidden="true">✨</span>}
                  <span>Polish</span>
                </TactileActionButton>
              )}
              <TactileActionButton
                type="submit"
                variant="karmaSolid"
                size="compact"
                className={noteActionBtnCss}
                loading={savingNote}
                disabled={savingNote || polishingNote || !noteText.trim()}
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
          ) : notePolishHint ? (
            <div className={noteHintCss} role="status">
              {notePolishHint}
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
          summary={
            <p className={summaryCss}>
              <strong>Total weight: {totalWeight}×</strong>
              <span>(from {count} {count === 1 ? 'recommendation' : 'recommendations'})</span>
              {friendPick?.username && Number(friendPick.userId) !== Number(userId) && (
                <span className={weightPillCss}>Friend boost</span>
              )}
            </p>
          }
          footerLink={
            <Link
              to="/settings"
              onClick={() => setUserListModalShown(false)}
              style={{ fontSize: '1.3rem', marginRight: 'auto' }}
            >
              Raise your weight up to 5× with Recommendation Boost in Settings →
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
                  <span className={weightPillCss} data-boosted={weight > 1} data-weight={weight}>
                    {weight}×{weight === 0 && ` · ${ownLabel}`}
                  </span>
                  {user.reason?.trim() && (
                    <span className={noteQuoteCss}>
                      <RecommendationNoteText text={user.reason} />
                      <PublicAuthorReply
                        row={user}
                        authorName={uploaderName}
                        isViewerAuthor={viewerIsAuthor}
                      />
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
          <b>{isMine ? 'Your note' : recommendation.username}</b>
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
          text={recommendation.reason.trim()}
          lines={2}
          quoted
        />
        <PublicAuthorReply
          row={recommendation}
          authorName={uploaderName}
          isViewerAuthor={viewerIsAuthor}
        />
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
              {canEditNote && !publicLineEditing && (
                <button
                  type="button"
                  className={inlineEditBtnCss}
                  onClick={() => {
                    setPublicLineError('');
                    setPublicLineDraft({ key: editorKey, text: publicLine });
                  }}
                >
                  Edit public line
                </button>
              )}
            </div>
            {publicLineEditing ? (
              <form className={publicLineFormCss} onSubmit={handleSavePublicLine}>
                <input
                  className={publicLineInputCss}
                  aria-label="What others see"
                  value={publicLineDraft?.text ?? ''}
                  disabled={savingPublicLine}
                  autoFocus
                  onChange={(e) => {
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
                  disabled={savingPublicLine}
                >
                  Save
                </TactileActionButton>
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
              </form>
            ) : (
              <>
                <ClampedText
                  className={ownPartBodyCss}
                  toggleClassName={noteReadMoreCss}
                  text={publicLine}
                  lines={2}
                  quoted
                />
                <PublicAuthorReply
                  row={recommendation}
                  authorName={uploaderName}
                />
              </>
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
    publicLineRequest.current += 1;
    setPublicLineDraft(null);
    setPublicLineError('');
    setSavingPublicLine(false);
  }

  async function handleSavePublicLine(e: React.FormEvent) {
    e.preventDefault();
    if (!publicLineEditing || !contentId || !userId || savingPublicLine) return;
    const text = clampNote(String(publicLineDraft?.text || '').trim()).trim();
    if (!text) {
      setPublicLineError(
        'What others see can’t be blank while your note is private.'
      );
      return;
    }
    if (text === String(myRecommendation?.reason || '').trim()) {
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

  // Canonical rows go through the card's handler (useRecommendAction's
  // handleNoteSaved), which updates the content store, Karma and picks.
  function publishSaveResponse(response: any) {
    onNoteSaved?.(response);
  }

  // The owner-only note from GET /content/recommend/note-status replaces the
  // viewer's own row (Terra's takeaway snapping in, a manual edit winning).
  function applyCanonicalNote(note?: OwnRecommendationNote | null) {
    if (!note) return;
    const next = applyOwnRecommendationNote(
      recommendationsRef.current || [],
      userId,
      note
    );
    if (next) publishSaveResponse({ recommendations: next });
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (
      !canEditNote ||
      !contentId ||
      !userId ||
      saveInFlight.current ||
      polishInFlight.current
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
    const target = { contentId, contentType, rootType };
    // every write is bound to this viewer: another account's token never
    // carries this owner's note (see bindRequestToAccount)
    const boundTarget = { ...target, expectedUserId: userId };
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
    let privateStep: any = null;
    try {
      let response: any;
      if (save.kind === 'public') {
        // Edit-only: a recommendation withdrawn in another tab answers 404
        // instead of being re-created (which could spend another pick).
        response = await editRecommendationNote({
          ...boundTarget,
          reason: save.reason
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
        response = await editRecommendationNote({ ...boundTarget, ...save.body });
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
          reason: canonical
        });
      }
      if (!isCurrent()) return;
      publishReview.current = '';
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
      resetNotePolish();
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
          : 'Could not save your note. Please try again.';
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

  // Puts the editor's draft, toggle and seed in step for this viewer and
  // target.
  function seedEditor(next: { text: string; on: boolean; privateReason: string }) {
    editorSeed.current = { key: editorKey, ...next };
    setNoteDraft({ key: editorKey, text: next.text });
    setPrivateDraft({ key: editorKey, on: next.on });
  }

  // The owner reviews a server revision with the private toggle off; their
  // next Save publishes exactly this revision (or 409s if it changed again).
  function beginRevisionReview(revision: string) {
    publishReview.current = editorKey;
    seedEditor({ text: revision, on: false, privateReason: revision });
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

  async function handlePolishNote() {
    const source = noteText.trim();
    if (
      saveInFlight.current ||
      polishInFlight.current ||
      codePointLength(source) < NOTE_POLISH_MIN_LENGTH
    ) {
      return;
    }
    polishInFlight.current = true;
    const request = ++polishRequest.current;
    setPolishingNote(true);
    setNoteError('');
    setNotePolishHint('');
    try {
      const result = await polishWriting(source, {
        context: 'recommendation_note'
      });
      if (request !== polishRequest.current) return;
      const polished = clampNote(
        String(result?.polishedText || '').trim()
      ).trim();
      if (!polished || result?.unchanged || polished === source) {
        setNotePolishHint('Your note reads well as it is.');
        return;
      }
      setNoteBeforePolish(noteText);
      setNoteText(polished);
      reportFeatureHealth({
        feature: 'ai_polish_ui',
        outcome: 'applied',
        detail: 'recommendation_note'
      });
    } catch (error: any) {
      if (request !== polishRequest.current) return;
      console.error(error);
      reportFeatureHealth({
        feature: 'ai_polish_ui',
        outcome: 'error',
        detail: ['recommendation_note', featureHealthErrorCode(error)]
          .filter(Boolean)
          .join(':')
      });
      setNoteError(
        error?.response?.status === 429 || error?.status === 429
          ? 'Daily polish limit reached.'
          : 'Couldn’t polish this note. Please try again.'
      );
    } finally {
      if (request === polishRequest.current) {
        polishInFlight.current = false;
        setPolishingNote(false);
      }
    }
  }

  function handleUndoNotePolish() {
    if (noteBeforePolish === null) return;
    setNoteText(noteBeforePolish);
    setNoteBeforePolish(null);
    setNotePolishHint('');
    inputRef.current?.focus();
    reportFeatureHealth({
      feature: 'ai_polish_ui',
      outcome: 'undone',
      detail: 'recommendation_note'
    });
  }

  function resetNotePolish() {
    polishRequest.current++;
    polishInFlight.current = false;
    setPolishingNote(false);
    setNoteBeforePolish(null);
    setNotePolishHint('');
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
    setNoteError('');
    resetNotePolish();
    onDismissNote?.();
  }
}
