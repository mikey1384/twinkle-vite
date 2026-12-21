import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams
} from 'react-router-dom';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import RichText from '~/components/Texts/RichText';
import { mobileMaxWidth, tabletMaxWidth } from '~/constants/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { trackEvent } from '~/helpers/analytics';
import {
  isAnalyticsForegroundActive,
  subscribeToAnalyticsForegroundResume
} from '~/helpers/analyticsActivity';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';
import { saveScrollAnchorForElement } from '~/helpers/hooks/useScrollAnchorRestoration';
import {
  newspaperStoryKey,
  resolveNewspaperNotificationTarget
} from '~/helpers/newspaperLinks';
import AlertPreferencesBar from './AlertPreferencesBar';
import ArchiveDrawer from './ArchiveDrawer';
import DailyPollCard, { type NewspaperPollData } from './DailyPollCard';
import EditionComments from './EditionComments';
import StoryDrawer from './StoryDrawer';
import {
  NewspaperMasthead,
  newsprintClass,
  newsKickerClass,
  newsHeadlineClass,
  newsDeckClass,
  newsQuoteClass
} from './Newsprint';
import {
  buildEditionShareText,
  CATEGORY_LABELS,
  findViewerMentions,
  formatCoverageWindow,
  formatPrintTimestamp,
  formatUtcDateKey,
  isCommentByViewer,
  isStoryByViewer,
  normalizeNewspaperEdition,
  normalizeTelemetryPageKey,
  normalizeTelemetryStoryCategory,
  parseStoryTarget,
  type NormalizedNewspaperEdition,
  type NormalizedNewspaperPage,
  type NormalizedNewspaperStory
} from './helpers';

const MAX_POLL_ATTEMPTS = 36;
const POLL_INTERVAL_MS = 5000;

const containerClass = css`
  width: 100%;
  margin-top: 18px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  @media (max-width: ${mobileMaxWidth}) {
    padding-bottom: calc(var(--mobile-nav-total-height, 7rem) + 16px);
  }
`;

const runChipClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 28px;
  padding: 0 10px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 32px;
    padding: 0 12px;
  }
`;

const mastheadClass = css`
  padding: 1.6rem var(--paper-gutter) 0;
`;

const toolbarClass = css`
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.3rem 1.4rem;
  padding-block: 0.5rem;
  border-bottom: 1px solid var(--paper-rule);
  position: relative;
  @media (max-width: ${mobileMaxWidth}) {
    gap: 0 0.75rem;
  }
`;

const utilityClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: max(36px, 3.6rem);
  padding: 0;
  border: none;
  background: transparent;
  color: var(--paper-ink);
  font-size: max(11.5px, 1.25rem);
  font-weight: 650;
  cursor: pointer;
  &:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;

const toolBtnClass = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  color: #1e293b;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: var(--tw-accent-tint, #eff6ff);
      border-color: var(--tw-accent-border, #bfdbfe);
      color: var(--tw-accent-ink, #1d4ed8);
    }
  }
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const primaryBtnClass = css`
  ${toolBtnClass}
  background: var(--tw-accent, #418ceb);
  border-color: var(--tw-accent-lip, #2b63a3);
  color: var(--tw-accent-fg, #ffffff);
  box-shadow: 0 2px 0 var(--tw-accent-lip, #2b63a3);
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: var(--tw-accent-hover, #357abd);
      border-color: var(--tw-accent-lip, #2b63a3);
      color: var(--tw-accent-fg, #ffffff);
    }
  }
`;

const editionHeadlineBlockClass = css`
  text-align: center;
  padding: clamp(2rem, 3cqi, 3.6rem) var(--paper-gutter);
  max-width: 96rem;
  margin-inline: auto;
  & h2 {
    margin: 0.8rem auto 1rem;
  }
  & p {
    max-width: 55ch;
    margin: auto;
    text-wrap: balance;
  }
`;

const editorsNoteClass = css`
  border-top: 1px solid var(--paper-rule);
  margin: 1.4rem auto 0;
  padding-top: 1.2rem;
  font: max(15px, 1.6rem) / 1.45 var(--paper-serif);
  color: var(--paper-muted);
  max-width: 67ch;
  text-wrap: pretty;
  text-align: left;
  & strong {
    font-style: italic;
    color: var(--paper-ink);
  }
`;

const mentionBannerClass = css`
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 var(--paper-gutter);
  padding: 0.4rem 0;
  gap: 1rem;
  border-bottom: 1px solid var(--paper-rule);
  font-size: max(11.5px, 1.25rem);
  font-weight: 600;
  color: var(--paper-muted);
  & > button {
    flex-shrink: 0;
    color: var(--paper-red);
    font-weight: 750;
  }
`;

const pressBannerClass = css`
  margin: 14px 26px 0;
  padding: 12px 16px;
  border-radius: 10px;
  border: 1px solid var(--tw-accent-border, #bfdbfe);
  background: var(--tw-accent-tint, #eff6ff);
  color: var(--tw-accent-ink, #1e3a8a);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 13.5px;
  font-weight: 600;
  @media (max-width: ${mobileMaxWidth}) {
    margin: 12px 16px 0;
  }
`;

const revisionBarClass = css`
  padding: 10px 26px;
  border-bottom: 1px solid var(--tw-line, #e2e8f0);
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12.5px;
  color: #475569;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 10px 16px;
  }
`;

const pageTabsWrapClass = css`
  position: relative;
  margin: 0 var(--paper-gutter);
  border-top: 1px solid var(--paper-ink);
  border-bottom: 1px solid var(--paper-ink);
`;

const pageTabsScrollerClass = css`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.6rem 0;
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
  & > :first-child {
    margin-inline-start: auto;
  }
  & > :last-child {
    margin-inline-end: auto;
  }
`;

const moreTabsClass = css`
  position: absolute;
  right: 0;
  top: 0;
  bottom: 0;
  min-width: 36px;
  border: none;
  color: var(--paper-muted);
  background: var(--paper-bg);
  cursor: pointer;
`;

const pageTabBtnClass = css`
  flex: none;
  min-height: max(36px, 3.6rem);
  padding: 0 1.2rem;
  border: none;
  background: transparent;
  color: var(--paper-muted);
  font-size: max(10.5px, 1.1rem);
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
  &[data-active='true'] {
    background: var(--paper-ink);
    color: #fffdf7;
  }
  &:hover:not([data-active='true']) {
    color: var(--paper-red);
  }
  &:focus-visible {
    outline-offset: -2px;
    outline-color: var(--paper-red);
  }
`;

const pageContentClass = css`
  margin: 0 var(--paper-gutter);
  padding: 2.2rem 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 2rem;
`;

const frontGridClass = css`
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(260px, 1fr);
  align-items: start;
  gap: 2.4rem;
  & > :only-child {
    grid-column: 1 / -1;
  }
  & > aside {
    padding-left: 2.4rem;
    border-left: 1px solid var(--paper-rule);
  }
  & > aside > article + article {
    border-top: 1px solid var(--paper-rule);
    padding-top: 1.8rem;
    margin-top: 1.8rem;
  }
  @media (max-width: ${tabletMaxWidth}) {
    grid-template-columns: minmax(0, 1fr);
    & > aside {
      padding: 1.8rem 0 0;
      border-left: none;
      border-top: 1px solid var(--paper-rule);
    }
  }
`;

const storiesGridClass = css`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  & > article {
    border-top: 1px solid var(--paper-rule);
    padding: 2.2rem 2.2rem 2.2rem 0;
  }
  & > article:nth-child(even) {
    border-left: 1px solid var(--paper-rule);
    padding: 2.2rem 0 2.2rem 2.2rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 1fr);
    & > article,
    & > article:nth-child(even) {
      border-left: none;
      padding: 1.8rem 0;
    }
  }
`;

const storyCardClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
  &.story-yours {
    background: var(--tw-accent-tint, #eff6ff);
  }
  & > h3 {
    margin: 0;
    font: bold 2.45rem/1.1 var(--paper-serif);
    letter-spacing: -0.025em;
    text-wrap: pretty;
  }
  &[data-lead='true'] > h3 {
    font-size: clamp(25px, 4.5cqi, 4.4rem);
    letter-spacing: -0.04em;
  }
`;

const storySummaryClass = css`
  --rich-text-line-height: 1.52;
  font: max(16px, 1.65rem) / 1.52 var(--paper-serif);
  color: var(--paper-ink);
`;

const sourceClass = css`
  cursor: pointer;
  &:hover > h2,
  &:hover > h3 {
    color: var(--paper-red);
  }
`;

const sourceButtonClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: flex-start;
  gap: 0.6rem;
  padding: 0;
  min-height: max(36px, 3.6rem);
  background: transparent;
  color: var(--paper-red);
  border: 0;
  font-size: max(13px, 1.3rem);
  font-weight: 750;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
`;

const youPillClass = css`
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--tw-accent, #418ceb);
  color: var(--tw-accent-fg, #ffffff);
  font-size: 11px;
  font-weight: 800;
  margin-left: 6px;
`;

const storyArtworkStageClass = css`
  width: 100%;
  border: 1px solid var(--paper-rule);
  background: #fffdf7;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const reactionBoxClass = css`
  padding: 1rem 0;
  border-top: 1px solid var(--paper-rule);
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
  color: #334155;
`;

const pageFooterNavClass = css`
  padding: 1.4rem var(--paper-gutter);
  border-top: 1px solid var(--paper-rule);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 12px 16px;
  }
`;

function StoryArtwork({
  story,
  isLead
}: {
  story: NormalizedNewspaperStory;
  isLead?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState('');
  const att = story.attachment;
  const src = att?.isImage ? att.thumbUrl || att.url : '';
  useEffect(() => {
    setFailedSrc('');
  }, [src]);

  if (!att) return null;
  if (!att.isImage) {
    return (
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          alignSelf: 'flex-start',
          padding: '4px 10px',
          borderRadius: '7px',
          background: '#f1f5f9',
          border: '1px solid #e2e8f0',
          fontSize: '12px',
          fontWeight: 700,
          color: '#334155'
        }}
      >
        <Icon icon="paperclip" />
        <span>{att.fileName || 'Attached file'}</span>
      </div>
    );
  }
  if (!src || failedSrc === src) return null;

  const isContained = att.kind === 'ai_card' || att.kind === 'arena_boss';
  const aspectRatio =
    att.kind === 'ai_card'
      ? '4 / 3'
      : att.kind === 'arena_boss'
        ? '4 / 3'
        : isLead
          ? '16 / 9'
          : '16 / 10';

  return (
    <div
      className={storyArtworkStageClass}
      style={{ aspectRatio, maxHeight: isLead ? '360px' : '220px' }}
    >
      <img
        src={src}
        alt={story.headline}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(src)}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          objectFit: isContained ? 'contain' : 'cover',
          objectPosition:
            att.kind === 'arena_boss' ? 'center 20%' : 'center center',
          padding: isContained ? '6px' : 0,
          boxSizing: 'border-box'
        }}
      />
    </div>
  );
}

type OpenStory = (story: NormalizedNewspaperStory, el: HTMLElement) => void;

// One target per story, both on the edition cover and inside the paper. Keep
// the native button available for keyboard access and let readers tap the text.
function storySource(
  story: NormalizedNewspaperStory | null,
  onOpenStory: OpenStory
) {
  const target = story && parseStoryTarget(story.url);
  if (!story || !target) return null;
  return {
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      const el = event.target;
      const selection = window.getSelection();
      if (
        event.defaultPrevented ||
        !(el instanceof Element) ||
        !event.currentTarget.contains(el) ||
        el.closest(
          'a,button,input,select,textarea,video,audio,[role="button"],[role="link"],[contenteditable]'
        ) ||
        (selection && !selection.isCollapsed &&
          event.currentTarget.contains(selection.anchorNode))
      ) {
        return;
      }
      onOpenStory(story, event.currentTarget);
    },
    action: (
      <button
        type="button"
        className={sourceButtonClass}
        onClick={(event) => onOpenStory(story, event.currentTarget)}
      >
        {target.mode === 'drawer' ? 'Read original post' : 'Open on Twinkle'}
        <Icon icon="arrow-right" />
      </button>
    )
  };
}

function StoryCard({
  story,
  viewer,
  isLead = false,
  onOpenStory
}: {
  story: NormalizedNewspaperStory;
  viewer: { userId?: number | null; username?: string | null };
  isLead?: boolean;
  onOpenStory: OpenStory;
}) {
  const yours = isStoryByViewer(story, viewer);
  const source = storySource(story, onOpenStory);
  const kicker = CATEGORY_LABELS[story.category] || 'Twinkle Story';

  return (
    <article
      className={`${storyCardClass} ${yours ? 'story-yours' : ''} ${source ? sourceClass : ''}`}
      data-story-key={story.key}
      data-lead={isLead}
      onClick={source?.onClick}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap'
        }}
      >
        <span className={newsKickerClass}>
          {story.isRoundup ? 'Roundup' : kicker}
        </span>
        {story.occurredAt ? (
          <span style={{ fontSize: '12px', color: '#64748b' }}>
            {formatPrintTimestamp(story.occurredAt)}
          </span>
        ) : null}
      </div>

      <h3>{story.headline}</h3>

      {story.authorUsername ? (
        <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#475569' }}>
          By @{story.authorUsername}
          {yours ? <span className={youPillClass}>that’s you</span> : null}
        </div>
      ) : null}

      <StoryArtwork story={story} isLead={isLead} />

      {story.summary ? (
        <div className={storySummaryClass}>
          <RichText contentType="newspaper" contentId={0}>
            {story.summary}
          </RichText>
        </div>
      ) : null}

      {story.sourceQuote ? (
        <blockquote className={newsQuoteClass}>
          “{story.sourceQuote}”
        </blockquote>
      ) : null}

      {story.comments.length > 0 ? (
        <div className={reactionBoxClass}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 800,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: '#64748b'
            }}
          >
            Community Reactions
          </div>
          {story.comments.map((c) => {
            const mine = isCommentByViewer(c, viewer);
            return (
              <div
                key={c.id}
                className={mine ? 'quoted-comment-yours' : undefined}
                style={{ lineHeight: 1.45 }}
              >
                <strong style={{ color: '#0f172a' }}>@{c.username}</strong>
                {mine ? <span className={youPillClass}>you</span> : null}
                <span>: {c.content}</span>
              </div>
            );
          })}
        </div>
      ) : null}

      {source?.action}
    </article>
  );
}

export default function Newspaper() {
  const { dayIndex: dayIndexParam } = useParams<{ dayIndex?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const getNewspaperCurrent = useAppContext(
    (v) => v.requestHelpers.getNewspaperCurrent
  );
  const getNewspaperEdition = useAppContext(
    (v) => v.requestHelpers.getNewspaperEdition
  );
  const generateNewspaperEdition = useAppContext(
    (v) => v.requestHelpers.generateNewspaperEdition
  );
  const loadBuildAppNotificationLaunchTarget = useAppContext(
    (v) => v.requestHelpers.loadBuildAppNotificationLaunchTarget
  );

  const requestedDayIndex =
    dayIndexParam != null && /^\d+$/.test(dayIndexParam)
      ? Number(dayIndexParam)
      : null;
  const requestedRevision =
    searchParams.get('revision') && /^\d+$/.test(searchParams.get('revision')!)
      ? Number(searchParams.get('revision'))
      : null;
  const requestedPage = searchParams.get('page') || '';
  const requestedArchive = searchParams.get('archive') === '1';
  const requestedFocus = searchParams.get('focus') || '';
  const requestedStory = newspaperStoryKey(searchParams.get('story'));
  const requestedNotificationId =
    searchParams.get('notificationId') &&
    /^\d+$/.test(searchParams.get('notificationId')!)
      ? Number(searchParams.get('notificationId'))
      : null;

  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState('');
  const [todayDayIndex, setTodayDayIndex] = useState<number | null>(null);
  const [generationStatus, setGenerationStatus] = useState<string>('ready');
  const [canRefresh, setCanRefresh] = useState(false);
  const [edition, setEdition] = useState<NormalizedNewspaperEdition | null>(null);
  const [revisions, setRevisions] = useState<any[]>([]);
  const [selectedRevisionNumber, setSelectedRevisionNumber] = useState<number | null>(null);
  const [poll, setPoll] = useState<NewspaperPollData | null>(null);
  const [liveCommentCount, setLiveCommentCount] = useState<number>(0);
  const [archiveOpen, setArchiveOpen] = useState(requestedArchive);
  const [drawerTarget, setDrawerTarget] = useState<{
    contentType: 'subject' | 'dailyReflection' | 'video' | 'url';
    contentId: number;
    path: string;
    headline?: string;
  } | null>(null);
  const [generatingBusy, setGeneratingBusy] = useState(false);
  const [shareFeedback, setShareFeedback] = useState('');
  const [manualShareText, setManualShareText] = useState('');

  const pageTabsRef = useRef<HTMLDivElement | null>(null);
  const [pageTabsOverflow, setPageTabsOverflow] = useState(false);
  const loadSeqRef = useRef(0);
  const resolvedNotificationRef = useRef<number | null>(null);
  const lastTrackedReadRef = useRef('');

  // Resolve ?notificationId=... on mount if dayIndex/focus not already in URL.
  useEffect(() => {
    if (
      !requestedNotificationId ||
      !userId ||
      resolvedNotificationRef.current === requestedNotificationId
    ) {
      return;
    }
    resolvedNotificationRef.current = requestedNotificationId;
    const stateTarget = (location.state as any)?.buildLaunchTarget;
    if (stateTarget && typeof stateTarget === 'object') {
      const dest = resolveNewspaperNotificationTarget({
        notificationId: requestedNotificationId,
        launchTarget: stateTarget
      });
      if (dest !== `${location.pathname}${location.search}`) {
        navigate(dest, { replace: true, state: { newspaperEntrySurface: 'notification' } });
      }
      return;
    }
    loadBuildAppNotificationLaunchTarget(requestedNotificationId)
      .then((res: any) => {
        if (res?.target && typeof res.target === 'object') {
          const dest = resolveNewspaperNotificationTarget({
            notificationId: requestedNotificationId,
            launchTarget: res.target
          });
          if (dest !== `${location.pathname}${location.search}`) {
            navigate(dest, {
              replace: true,
              state: { newspaperEntrySurface: 'notification' }
            });
          }
        }
      })
      .catch(() => {
        // Non-fatal; keep current edition open.
      });
    // Resolve only on changes to the notification or viewer, not helper identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    location.pathname,
    location.search,
    location.state,
    navigate,
    requestedNotificationId,
    userId
  ]);

  useEffect(() => {
    if (requestedArchive) setArchiveOpen(true);
  }, [requestedArchive]);

  const loadCurrentOrArchive = useCallback(
    async ({ silent = false }: { silent?: boolean } = {}) => {
      const seq = ++loadSeqRef.current;
      if (!silent) {
        setLoading(true);
        setErrorText('');
      }
      try {
        if (requestedDayIndex != null) {
          const data = await getNewspaperEdition({
            dayIndex: requestedDayIndex,
            revisionNumber: requestedRevision
          });
          if (seq !== loadSeqRef.current) return;
          const normalized = normalizeNewspaperEdition(data?.edition);
          if (Number.isInteger(Number(data?.todayDayIndex))) {
            setTodayDayIndex(Number(data.todayDayIndex));
          }
          setEdition(normalized);
          setRevisions(Array.isArray(data?.revisions) ? data.revisions : []);
          setSelectedRevisionNumber(
            data?.selectedRevisionNumber ?? normalized?.revisionNumber ?? null
          );
          setCanRefresh(Boolean(data?.canRefresh));
          setPoll(data?.poll ?? null);
          setLiveCommentCount(normalized?.commentCount ?? 0);
          setGenerationStatus('ready');
        } else {
          const data = await getNewspaperCurrent();
          if (seq !== loadSeqRef.current) return;
          const normalized = normalizeNewspaperEdition(data?.edition);
          setTodayDayIndex(
            Number.isInteger(Number(data?.dayIndex))
              ? Number(data.dayIndex)
              : null
          );
          setGenerationStatus(String(data?.generationStatus || 'available'));
          setCanRefresh(Boolean(data?.canRefresh));
          setEdition(normalized);
          setPoll(data?.poll ?? null);
          setLiveCommentCount(normalized?.commentCount ?? 0);
          if (normalized && normalized.revisionCount > 1) {
            getNewspaperEdition({
              dayIndex: normalized.dayIndex,
              revisionNumber: requestedRevision,
              includeYesterday: true
            })
              .then((revData: any) => {
                if (seq !== loadSeqRef.current) return;
                if (Array.isArray(revData?.revisions)) {
                  setRevisions(revData.revisions);
                }
                if (requestedRevision && revData?.edition) {
                  setEdition(normalizeNewspaperEdition(revData.edition));
                  setSelectedRevisionNumber(revData.selectedRevisionNumber ?? null);
                } else {
                  setSelectedRevisionNumber(normalized.revisionNumber);
                }
              })
              .catch(() => {});
          } else {
            setRevisions([]);
            setSelectedRevisionNumber(normalized?.revisionNumber ?? null);
          }
        }
      } catch (err: any) {
        if (seq !== loadSeqRef.current) return;
        setErrorText(
          err?.response?.data?.error ||
            'Could not load Twinkle Newspaper right now. Please try again.'
        );
      } finally {
        if (seq === loadSeqRef.current && !silent) {
          setLoading(false);
        }
      }
    },
    // Only the requested edition and revision identify this loader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [requestedDayIndex, requestedRevision]
  );

  useEffect(() => {
    void loadCurrentOrArchive();
  }, [loadCurrentOrArchive, userId]);

  // 5s polling (max 36) when today's edition is pending or generating.
  useEffect(() => {
    if (
      requestedDayIndex != null ||
      (generationStatus !== 'pending' && generationStatus !== 'generating')
    ) {
      return;
    }
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (attempts > MAX_POLL_ATTEMPTS) {
        window.clearInterval(timer);
        return;
      }
      void loadCurrentOrArchive({ silent: true });
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [generationStatus, loadCurrentOrArchive, requestedDayIndex]);

  const activePage: NormalizedNewspaperPage | null = useMemo(() => {
    if (!edition?.pages?.length) return null;
    if (requestedPage) {
      const match = edition.pages.find((p) => p.key === requestedPage);
      if (match) return match;
    }
    return edition.pages[0];
  }, [edition, requestedPage]);

  const activePageIndex = useMemo(() => {
    if (!edition?.pages?.length || !activePage) return 0;
    return Math.max(
      0,
      edition.pages.findIndex((p) => p.key === activePage.key)
    );
  }, [activePage, edition]);

  // A post's credit points at the same story for every reader. Notification
  // links without a story key still focus the signed-in reader's own mention.
  useEffect(() => {
    if (!edition || (!requestedStory && !requestedFocus)) return;
    // The full post can also be open inside this very edition's drawer.
    if (requestedStory) setDrawerTarget(null);
    const selector = requestedStory
      ? `[data-story-key="${CSS.escape(requestedStory)}"]`
      : requestedFocus === 'quoted'
        ? '.quoted-comment-yours'
        : '.story-yours';
    const el = document.querySelector(selector);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activePage?.key, edition, location.key, requestedFocus, requestedStory]);

  // Keep the active section visible on mobile and offer a tap alternative to swiping.
  useEffect(() => {
    const el = pageTabsRef.current;
    if (!el) return;
    const selected = el.querySelector<HTMLElement>('[aria-selected="true"]');
    if (selected) {
      const left = selected.offsetLeft - el.scrollLeft;
      if (left < 0 || left + selected.offsetWidth > el.clientWidth - 36) {
        el.scrollLeft += left;
      }
    }
    const update = () => {
      setPageTabsOverflow(el.scrollWidth - el.clientWidth - el.scrollLeft > 2);
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [activePage?.key, edition?.pages?.length]);

  const isTodayEdition = Boolean(
    edition &&
      (requestedDayIndex == null ||
        (todayDayIndex != null && edition.dayIndex === todayDayIndex))
  );

  // Fire typed GA4 `newspaper_read` once per loaded edition + page.
  useEffect(() => {
    if (!edition || !activePage) return;
    const trackedEdition = edition;
    const trackedPage = activePage;
    const key = `${trackedEdition.dayIndex}:${trackedEdition.revisionNumber}:${trackedPage.key}`;
    if (lastTrackedReadRef.current === key) return;
    function trackIfForeground() {
      if (lastTrackedReadRef.current === key || !isAnalyticsForegroundActive()) {
        return;
      }
      lastTrackedReadRef.current = key;
      const rawSurface = (location.state as any)?.newspaperEntrySurface;
      const entrySurface = [
        'discover_hero',
        'explore_tab',
        'spotlight',
        'notification',
        'embed',
        'legacy_app_redirect',
        'direct'
      ].includes(rawSurface)
        ? rawSurface
        : 'direct';
      trackEvent('newspaper_read', {
        day_index: trackedEdition.dayIndex,
        is_today: isTodayEdition,
        revision_number: trackedEdition.revisionNumber,
        page_key: normalizeTelemetryPageKey(trackedPage.key),
        entry_surface: entrySurface
      });
    }
    trackIfForeground();
    return subscribeToAnalyticsForegroundResume(trackIfForeground);
  }, [activePage, edition, isTodayEdition, location.state]);

  const viewer = useMemo(() => ({ userId, username }), [userId, username]);
  const mentions = useMemo(
    () => findViewerMentions(edition, viewer),
    [edition, viewer]
  );

  const frontLead = edition?.pages.find((page) => page.key === 'front')?.lead;
  const coverSource = storySource(frontLead ?? null, handleOpenStory);

  function selectPage(pageKey: string) {
    const next = new URLSearchParams(searchParams);
    if (pageKey === 'front') next.delete('page');
    else next.set('page', pageKey);
    next.delete('focus');
    next.delete('story');
    setSearchParams(next, { replace: false });
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'subtab_switch',
      detail: 'newspaper_page'
    });
  }

  function handleSelectRevision(revisionNumber: number) {
    if (!edition) return;
    const next = new URLSearchParams(searchParams);
    next.set('revision', String(revisionNumber));
    next.delete('story');
    setSearchParams(next, { replace: false });
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'newspaper_action',
      detail: 'switch_revision',
      attemptKey: `rev:${edition.dayIndex}:${revisionNumber}`
    });
    trackEvent('newspaper_archive_open', {
      action: 'switch_revision',
      day_index: edition.dayIndex
    });
  }

  function handleOpenStory(
    story: NormalizedNewspaperStory,
    triggerEl: HTMLElement | null
  ) {
    const target = parseStoryTarget(story.url);
    if (!target) return;
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'newspaper_action',
      detail: 'open_story',
      attemptKey: `story:${story.key}`
    });
    trackEvent('newspaper_story_open', {
      page_key: normalizeTelemetryPageKey(story.pageKey),
      story_category: normalizeTelemetryStoryCategory(story.category),
      open_mode: target.mode
    });
    if (target.mode === 'drawer') {
      setDrawerTarget({
        contentType: target.contentType,
        contentId: target.contentId,
        path: target.path,
        headline: story.headline
      });
    } else {
      if (triggerEl) saveScrollAnchorForElement(triggerEl);
      navigate(target.path);
    }
  }

  async function handleGenerate(refresh: boolean) {
    if (generatingBusy || !userId) return;
    setGeneratingBusy(true);
    setErrorText('');
    try {
      const res = await generateNewspaperEdition({ refresh });
      setGenerationStatus(String(res?.generationStatus || 'generating'));
      reportFeatureHealth({
        feature: 'explore_engagement',
        outcome: 'newspaper_action',
        detail: 'generate_edition',
        attemptKey: `gen:${Date.now()}`
      });
      await loadCurrentOrArchive({ silent: true });
    } catch (err: any) {
      setErrorText(
        err?.response?.data?.error ||
          'Could not start the newspaper press right now.'
      );
    } finally {
      setGeneratingBusy(false);
    }
  }

  async function handleShare() {
    if (!edition) return;
    const text = buildEditionShareText(edition);
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'newspaper_action',
      detail: 'share',
      attemptKey: `share:${edition.dayIndex}`
    });
    try {
      await navigator.clipboard.writeText(text);
      setShareFeedback('Copied share link!');
      setManualShareText('');
      window.setTimeout(() => setShareFeedback(''), 2500);
    } catch {
      setManualShareText(text);
      setShareFeedback('Copy the share text below:');
    }
  }

  function handleJumpToMention() {
    if (!mentions.firstMatch) return;
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'newspaper_action',
      detail: 'mention_jump',
      attemptKey: `mention:${mentions.firstMatch.storyKey}`
    });
    const jump = () => {
      const el = document.querySelector(
        `[data-story-key="${CSS.escape(mentions.firstMatch!.storyKey)}"]`
      );
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    if (activePage?.key !== mentions.firstMatch.pageKey) {
      selectPage(mentions.firstMatch.pageKey);
      window.setTimeout(jump, 120);
    } else {
      jump();
    }
  }

  function handleJumpToComments() {
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'newspaper_action',
      detail: 'comment_jump',
      attemptKey: `comments:${Date.now()}`
    });
    document
      .getElementById('newspaper-comments')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleOpenArchive() {
    setArchiveOpen(true);
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'newspaper_action',
      detail: 'open_archive',
      attemptKey: `archive:${Date.now()}`
    });
    trackEvent('newspaper_archive_open', {
      action: 'open_drawer',
      day_index: edition?.dayIndex ?? 0
    });
  }

  if (loading && !edition) {
    return (
      <div style={{ padding: '48px 0' }}>
        <Loading text="Opening Twinkle Newspaper..." />
      </div>
    );
  }

  return (
    <ErrorBoundary componentPath="Newspaper">
      <div className={containerClass} data-testid="newspaper-view">
        <div className={newsprintClass}>
          <header className={mastheadClass}>
            <NewspaperMasthead
              title={edition?.masthead.brandTitle}
              motto={edition?.masthead.motto}
              date={edition?.dateKey ? formatUtcDateKey(edition.dateKey) : undefined}
              details={edition && (
                <>
                  {requestedDayIndex != null ? 'Archive · ' : ''}Edition #{edition.dayIndex} ·{' '}
                  {edition.allStories.length} {edition.allStories.length === 1 ? 'story' : 'stories'}
                </>
              )}
            />
            <div className={toolbarClass}>
              {edition ? (
                <button
                  type="button"
                  className={utilityClass}
                  onClick={handleJumpToComments}
                >
                  <Icon icon="comments" style={{ color: 'var(--tw-accent-ink, #475569)' }} />
                  <span>
                    {liveCommentCount}{' '}
                    {liveCommentCount === 1 ? 'response' : 'responses'}
                  </span>
                </button>
              ) : null}
              <button
                type="button"
                className={utilityClass}
                onClick={handleOpenArchive}
              >
                <Icon icon="history" style={{ color: 'var(--tw-accent-ink, #475569)' }} />
                <span>Archive</span>
              </button>
              {edition ? (
                <button
                  type="button"
                  className={utilityClass}
                  onClick={handleShare}
                >
                  <Icon icon="share" style={{ color: 'var(--tw-accent-ink, #475569)' }} />
                  <span>{shareFeedback || 'Share'}</span>
                </button>
              ) : null}
              <AlertPreferencesBar buttonClassName={utilityClass} />
              {canRefresh && isTodayEdition ? (
                <button
                  type="button"
                  className={utilityClass}
                  disabled={
                    generatingBusy ||
                    generationStatus === 'pending' ||
                    generationStatus === 'generating'
                  }
                  onClick={() => handleGenerate(true)}
                >
                  <Icon icon="redo" />
                  <span>
                    {generatingBusy ||
                    generationStatus === 'pending' ||
                    generationStatus === 'generating'
                      ? 'Printing…'
                      : 'Regenerate today’s edition'}
                  </span>
                </button>
              ) : null}
            </div>

            {manualShareText ? (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  padding: '10px 12px',
                  borderRadius: '9px',
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1'
                }}
              >
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>
                  Copy and paste into a Twinkle post or chat:
                </div>
                <textarea
                  readOnly
                  rows={3}
                  value={manualShareText}
                  onFocus={(e) => e.currentTarget.select()}
                  style={{
                    width: '100%',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    padding: '6px 8px',
                    fontSize: '12.5px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            ) : null}
          </header>

          {errorText ? (
            <div
              style={{
                margin: '14px 26px 0',
                padding: '12px 16px',
                borderRadius: '10px',
                border: '1px solid #fecaca',
                background: '#fef2f2',
                color: '#991b1b',
                fontSize: '13.5px',
                fontWeight: 600
              }}
            >
              {errorText}
            </div>
          ) : null}

          {requestedDayIndex == null &&
          (generationStatus === 'pending' ||
            generationStatus === 'generating') ? (
            <div className={pressBannerClass}>
              <span>
                <Icon icon="sparkles" /> Today’s new edition is rolling off the
                presses… You can keep reading below while it prints.
              </span>
            </div>
          ) : null}

          {requestedDayIndex == null &&
          generationStatus === 'available' &&
          userId ? (
            <div className={pressBannerClass}>
              <span>
                Today’s edition hasn’t been printed yet. Ready to start the
                presses?
              </span>
              <button
                type="button"
                className={primaryBtnClass}
                disabled={generatingBusy}
                onClick={() => handleGenerate(false)}
              >
                {generatingBusy ? 'Starting…' : 'Print today’s edition'}
              </button>
            </div>
          ) : null}

          {requestedDayIndex != null || (revisions.length > 1 && edition) ? (
            <div className={revisionBarClass}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {edition ? (
                  <span>
                    Press run {selectedRevisionNumber || edition.revisionNumber}{' '}
                    of {edition.revisionCount}
                    {edition.generatedAt
                      ? ` · Printed ${formatPrintTimestamp(edition.generatedAt)}`
                      : ''}
                  </span>
                ) : null}
                {revisions.length > 1
                  ? revisions.map((rev) => {
                      const active =
                        Number(rev.revisionNumber) ===
                        Number(
                          selectedRevisionNumber || edition?.revisionNumber
                        );
                      return (
                        <button
                          key={rev.revisionNumber}
                          type="button"
                          className={runChipClass}
                          onClick={() =>
                            handleSelectRevision(Number(rev.revisionNumber))
                          }
                          style={{
                            background: active
                              ? 'var(--tw-accent, #418ceb)'
                              : 'var(--tw-surface, #ffffff)',
                            borderColor: active
                              ? 'var(--tw-accent-lip, #2b63a3)'
                              : 'var(--tw-line, #cbd5e1)',
                            color: active
                              ? 'var(--tw-accent-fg, #ffffff)'
                              : '#334155'
                          }}
                        >
                          Run {rev.revisionNumber}
                        </button>
                      );
                    })
                  : null}
              </div>
              {requestedDayIndex != null ? (
                <button
                  type="button"
                  className={toolBtnClass}
                  style={{ height: '30px', fontSize: '12.5px' }}
                  onClick={() => {
                    trackEvent('newspaper_archive_open', {
                      action: 'back_to_today',
                      day_index: todayDayIndex ?? 0
                    });
                    navigate('/newspaper');
                  }}
                >
                  Back to today
                </button>
              ) : null}
            </div>
          ) : null}

          {mentions.firstMatch ? (
            <div className={mentionBannerClass} data-testid="newspaper-mention-banner">
              <span>
                <Icon icon="sparkles" /> You’re in this edition!{' '}
                {[
                  mentions.storyCount > 0
                    ? `${mentions.storyCount} ${
                        mentions.storyCount === 1 ? 'story' : 'stories'
                      }`
                    : '',
                  mentions.commentCount > 0
                    ? `${mentions.commentCount} quoted ${
                        mentions.commentCount === 1 ? 'comment' : 'comments'
                      }`
                    : ''
                ]
                  .filter(Boolean)
                  .join(' and ')}{' '}
                ({mentions.pageLabels.join(', ')})
              </span>
              <button
                type="button"
                className={utilityClass}
                onClick={handleJumpToMention}
              >
                Show me →
              </button>
            </div>
          ) : null}

          {edition ? (
            <>
              <div className={editionHeadlineBlockClass}>
                <div
                  className={coverSource ? sourceClass : undefined}
                  onClick={coverSource?.onClick}
                >
                  <span className={newsKickerClass}>Front page</span>
                  <h2 className={newsHeadlineClass}>
                    {edition.masthead.headline}
                  </h2>
                  {edition.masthead.deck ? (
                    <p className={newsDeckClass}>{edition.masthead.deck}</p>
                  ) : null}
                  {coverSource?.action}
                </div>
                {edition.masthead.editorsNote ? (
                  <div className={editorsNoteClass}>
                    <strong>Editor’s note</strong> ·{' '}
                    {edition.masthead.editorsNote}
                  </div>
                ) : null}
              </div>

              {edition.pages.length > 1 ? (
                <div className={pageTabsWrapClass}>
                  <div
                    ref={pageTabsRef}
                    className={pageTabsScrollerClass}
                    role="tablist"
                    aria-label="Newspaper sections"
                  >
                    {edition.pages.map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        role="tab"
                        aria-selected={activePage?.key === p.key}
                        data-active={activePage?.key === p.key}
                        className={pageTabBtnClass}
                        onClick={() => selectPage(p.key)}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  {pageTabsOverflow ? (
                    <button
                      type="button"
                      aria-label="Show more sections"
                      className={moreTabsClass}
                      onClick={() => {
                        const el = pageTabsRef.current;
                        if (el) el.scrollBy({ left: el.clientWidth * 0.7, behavior: 'smooth' });
                      }}
                    >
                      <Icon icon="chevron-right" />
                    </button>
                  ) : null}
                </div>
              ) : null}

              {activePage ? (
                <div className={pageContentClass}>
                  {activePage.key === 'front' ? (
                    <>
                      <div className={frontGridClass}>
                        {activePage.lead ? (
                          <StoryCard
                            story={activePage.lead}
                            viewer={viewer}
                            isLead
                            onOpenStory={handleOpenStory}
                          />
                        ) : null}

                        {activePage.announcements.length > 0 ||
                        activePage.stories.length > 0 ? (
                          <aside>
                            {activePage.announcements.map((story) => (
                              <StoryCard
                                key={story.key}
                                story={story}
                                viewer={viewer}
                                onOpenStory={handleOpenStory}
                              />
                            ))}
                            {activePage.stories.slice(0, 2).map((story) => (
                              <StoryCard
                                key={story.key}
                                story={story}
                                viewer={viewer}
                                onOpenStory={handleOpenStory}
                              />
                            ))}
                          </aside>
                        ) : null}
                      </div>

                      {activePage.stories.length > 2 ? (
                        <div className={storiesGridClass}>
                          {activePage.stories.slice(2).map((story) => (
                            <StoryCard
                              key={story.key}
                              story={story}
                              viewer={viewer}
                              onOpenStory={handleOpenStory}
                            />
                          ))}
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <>
                      {activePage.lead ? (
                        <StoryCard
                          story={activePage.lead}
                          viewer={viewer}
                          isLead
                          onOpenStory={handleOpenStory}
                        />
                      ) : null}
                      {activePage.announcements.length > 0 ||
                      activePage.stories.length > 0 ? (
                        <div className={storiesGridClass}>
                          {[
                            ...activePage.announcements,
                            ...activePage.stories
                          ].map((story) => (
                            <StoryCard
                              key={story.key}
                              story={story}
                              viewer={viewer}
                              onOpenStory={handleOpenStory}
                            />
                          ))}
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              ) : null}

              {edition.pages.length > 1 ? (
                <div className={pageFooterNavClass}>
                  <button
                    type="button"
                    className={toolBtnClass}
                    disabled={activePageIndex <= 0}
                    onClick={() =>
                      selectPage(edition.pages[activePageIndex - 1].key)
                    }
                  >
                    ← Previous
                  </button>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#64748b' }}>
                    Page {activePageIndex + 1} of {edition.pages.length}
                  </span>
                  <button
                    type="button"
                    className={toolBtnClass}
                    disabled={activePageIndex >= edition.pages.length - 1}
                    onClick={() =>
                      selectPage(edition.pages[activePageIndex + 1].key)
                    }
                  >
                    Next →
                  </button>
                </div>
              ) : null}
              {edition.coverageStartedAt && edition.coverageEndedAt ? (
                <footer
                  style={{
                    textAlign: 'center',
                    padding: '1.2rem var(--paper-gutter)',
                    fontSize: '1.15rem',
                    color: 'var(--paper-muted)'
                  }}
                >
                  Coverage · {formatCoverageWindow(edition.coverageStartedAt, edition.coverageEndedAt)}
                </footer>
              ) : null}
            </>
          ) : (
            <div style={{ padding: '40px 26px', textAlign: 'center', color: '#475569' }}>
              <h2 style={{ margin: '0 0 8px', color: '#0f172a' }}>
                No edition printed yet
              </h2>
              <p style={{ margin: 0, fontSize: '14.5px' }}>
                Check back soon or browse past editions in the archive.
              </p>
            </div>
          )}
        </div>

        {edition ? (
          <DailyPollCard
            key={edition.id}
            poll={poll}
            isToday={isTodayEdition}
            onPollChange={(nextPoll) => setPoll(nextPoll)}
          />
        ) : null}

        {edition && edition.id > 0 ? (
          <EditionComments
            edition={edition}
            onCountChange={(count) => setLiveCommentCount(count)}
          />
        ) : null}

        <ArchiveDrawer
          open={archiveOpen}
          activeDayIndex={edition?.dayIndex ?? null}
          onClose={() => {
            setArchiveOpen(false);
            if (searchParams.get('archive') === '1') {
              const next = new URLSearchParams(searchParams);
              next.delete('archive');
              setSearchParams(next, { replace: true });
            }
          }}
          onSelectDayIndex={(dayIndex) => {
            trackEvent('newspaper_archive_open', {
              action: 'select_edition',
              day_index: dayIndex
            });
            navigate(`/newspaper/${dayIndex}`);
          }}
        />

        <StoryDrawer
          target={drawerTarget}
          onClose={() => setDrawerTarget(null)}
        />
      </div>
    </ErrorBoundary>
  );
}
