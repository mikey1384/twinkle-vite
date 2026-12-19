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
import { resolveNewspaperNotificationTarget } from '~/helpers/newspaperLinks';
import AlertPreferencesBar from './AlertPreferencesBar';
import ArchiveDrawer from './ArchiveDrawer';
import DailyPollCard, { type NewspaperPollData } from './DailyPollCard';
import EditionComments from './EditionComments';
import StoryDrawer from './StoryDrawer';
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

const paperSheetClass = css`
  border-radius: 14px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
  overflow: hidden;
`;

const mastheadClass = css`
  padding: 20px 26px 18px;
  border-bottom: 1px solid var(--tw-line, #e2e8f0);
  display: flex;
  flex-direction: column;
  gap: 12px;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 16px 16px 14px;
  }
`;

const mastheadTopMetaClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12.5px;
  font-weight: 700;
  color: #64748b;
`;

const mastheadTitleRowClass = css`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
`;

const brandTitleClass = css`
  margin: 0;
  font-size: 30px;
  font-weight: 900;
  letter-spacing: -0.03em;
  color: #0f172a;
  line-height: 1.1;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 24px;
  }
`;

const toolbarClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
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
  padding: 20px 26px 18px;
  border-bottom: 1px solid var(--tw-line, #e2e8f0);
  @media (max-width: ${mobileMaxWidth}) {
    padding: 16px;
  }
`;

const editionHeadlineClass = css`
  margin: 4px 0 8px;
  font-size: 26px;
  font-weight: 850;
  letter-spacing: -0.025em;
  line-height: 1.22;
  color: #0f172a;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 21px;
  }
`;

const editionDeckClass = css`
  margin: 0;
  font-size: 15px;
  line-height: 1.55;
  color: #334155;
  max-width: 78ch;
`;

const editorsNoteClass = css`
  margin-top: 12px;
  padding: 10px 14px;
  border-radius: 9px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: #f8fafc;
  font-size: 13.5px;
  color: #334155;
  line-height: 1.5;
`;

const mentionBannerClass = css`
  margin: 14px 26px 0;
  padding: 12px 16px;
  border-radius: 10px;
  border: 1px solid var(--tw-accent-border, #bfdbfe);
  background: var(--tw-accent-tint, #eff6ff);
  color: var(--tw-accent-ink, #1d4ed8);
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
  border-bottom: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
`;

const pageTabsScrollerClass = css`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 26px;
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 10px 32px 10px 16px;
  }
`;

const pageTabBtnClass = css`
  flex: 0 0 auto;
  height: 34px;
  padding: 0 14px;
  border-radius: 9px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  color: #334155;
  font-size: 13.5px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
  &[data-active='true'] {
    background: var(--tw-accent, #418ceb);
    border-color: var(--tw-accent-lip, #2b63a3);
    color: var(--tw-accent-fg, #ffffff);
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not([data-active='true']) {
      background: var(--tw-accent-tint, #eff6ff);
      border-color: var(--tw-accent-border, #bfdbfe);
      color: var(--tw-accent-ink, #1d4ed8);
    }
  }
`;

const pageContentClass = css`
  padding: 22px 26px;
  display: flex;
  flex-direction: column;
  gap: 22px;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 16px;
    gap: 16px;
  }
`;

const frontGridClass = css`
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(260px, 0.9fr);
  gap: 22px;
  align-items: start;
  @media (max-width: ${tabletMaxWidth}) {
    grid-template-columns: 1fr;
  }
`;

const storiesGridClass = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
  }
`;

const storyCardClass = css`
  border-radius: 12px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  transition: border-color 0.14s ease, box-shadow 0.14s ease;
  &.story-yours {
    border-color: var(--tw-accent-border, #93c5fd);
    background: var(--tw-accent-tint, #eff6ff);
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: var(--tw-accent-border, #bfdbfe);
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.05);
    }
  }
`;

const kickerBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  align-self: flex-start;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--tw-accent-tint, #eff6ff);
  color: var(--tw-accent-ink, #1d4ed8);
  border: 1px solid var(--tw-accent-border, #bfdbfe);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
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
  border-radius: 10px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: #f8fafc;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const pullQuoteClass = css`
  margin: 0;
  padding: 10px 12px;
  border-left: 3px solid var(--tw-accent, #418ceb);
  background: #f8fafc;
  border-radius: 0 8px 8px 0;
  font-size: 13.5px;
  color: #334155;
  line-height: 1.48;
`;

const reactionBoxClass = css`
  padding: 10px 12px;
  border-radius: 9px;
  background: #f8fafc;
  border: 1px solid var(--tw-line, #e2e8f0);
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
  color: #334155;
`;

const pageFooterNavClass = css`
  padding: 14px 26px;
  border-top: 1px solid var(--tw-line, #e2e8f0);
  background: #f8fafc;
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

function StoryCard({
  story,
  viewer,
  isLead = false,
  onOpenStory
}: {
  story: NormalizedNewspaperStory;
  viewer: { userId?: number | null; username?: string | null };
  isLead?: boolean;
  onOpenStory: (
    story: NormalizedNewspaperStory,
    el: HTMLElement | null
  ) => void;
}) {
  const yours = isStoryByViewer(story, viewer);
  const target = useMemo(() => parseStoryTarget(story.url), [story.url]);
  const kicker = CATEGORY_LABELS[story.category] || 'Twinkle Story';

  return (
    <article
      className={`${storyCardClass}${yours ? ' story-yours' : ''}`}
      data-story-key={story.key}
      style={
        isLead
          ? {
              padding: '20px 22px',
              borderColor: yours
                ? 'var(--tw-accent-border, #93c5fd)'
                : 'var(--tw-line, #e2e8f0)'
            }
          : undefined
      }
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
        <span className={kickerBadgeClass}>
          {story.isRoundup ? 'Roundup' : kicker}
        </span>
        {story.occurredAt ? (
          <span style={{ fontSize: '12px', color: '#64748b' }}>
            {formatPrintTimestamp(story.occurredAt)}
          </span>
        ) : null}
      </div>

      <h3
        style={{
          margin: 0,
          fontSize: isLead ? '22px' : '16.5px',
          fontWeight: 800,
          lineHeight: 1.28,
          color: '#0f172a',
          cursor: target ? 'pointer' : 'default'
        }}
        onClick={(e) => {
          if (target) onOpenStory(story, e.currentTarget);
        }}
      >
        {story.headline}
      </h3>

      {story.authorUsername ? (
        <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#475569' }}>
          By @{story.authorUsername}
          {yours ? <span className={youPillClass}>that’s you</span> : null}
        </div>
      ) : null}

      <div
        style={{ cursor: target ? 'pointer' : 'default' }}
        onClick={(e) => {
          if (target) onOpenStory(story, e.currentTarget);
        }}
      >
        <StoryArtwork story={story} isLead={isLead} />
      </div>

      {story.summary ? (
        <div
          style={{
            fontSize: isLead ? '15px' : '14px',
            lineHeight: 1.56,
            color: '#1e293b'
          }}
        >
          <RichText contentType="newspaper" contentId={0}>
            {story.summary}
          </RichText>
        </div>
      ) : null}

      {story.sourceQuote ? (
        <blockquote className={pullQuoteClass}>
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

      {target ? (
        <div style={{ marginTop: 'auto', paddingTop: '4px' }}>
          <button
            type="button"
            className={toolBtnClass}
            style={{ height: '32px', fontSize: '12.5px' }}
            onClick={(e) => onOpenStory(story, e.currentTarget)}
          >
            <span>
              {target.mode === 'drawer' ? 'Discuss story' : 'Open on Twinkle'}
            </span>
            <Icon icon="arrow-right" style={{ fontSize: '11px' }} />
          </button>
        </div>
      ) : null}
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
  }, [
    loadBuildAppNotificationLaunchTarget,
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
    [
      getNewspaperCurrent,
      getNewspaperEdition,
      requestedDayIndex,
      requestedRevision
    ]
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

  // Scroll to featured story / quoted comment on notification focus deep-link.
  useEffect(() => {
    if (!edition || !requestedFocus) return;
    const selector =
      requestedFocus === 'quoted'
        ? '.quoted-comment-yours'
        : '.story-yours';
    const el = document.querySelector(selector);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activePage?.key, edition, requestedFocus]);

  // Measure horizontal overflow on section tabs for mobile right-edge peek fade.
  useEffect(() => {
    const el = pageTabsRef.current;
    if (!el) return;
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
  }, [edition?.pages?.length]);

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

  function selectPage(pageKey: string) {
    const next = new URLSearchParams(searchParams);
    if (pageKey === 'front') next.delete('page');
    else next.set('page', pageKey);
    next.delete('focus');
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
        <div className={paperSheetClass}>
          <header className={mastheadClass}>
            <div className={mastheadTopMetaClass}>
              <span>
                {edition?.dateKey
                  ? formatUtcDateKey(edition.dateKey)
                  : 'Twinkle Newspaper'}
                {requestedDayIndex != null ? ' · Archive Edition' : ''}
              </span>
              {edition?.coverageStartedAt && edition?.coverageEndedAt ? (
                <span>
                  Coverage:{' '}
                  {formatCoverageWindow(
                    edition.coverageStartedAt,
                    edition.coverageEndedAt
                  )}
                </span>
              ) : null}
            </div>

            <div className={mastheadTitleRowClass}>
              <div>
                <h1 className={brandTitleClass}>
                  {edition?.masthead.brandTitle || 'Twinkle Newspaper'}
                </h1>
                <div
                  style={{
                    fontSize: '13.5px',
                    color: '#475569',
                    marginTop: '3px'
                  }}
                >
                  {edition?.masthead.motto ||
                    'Stories, creations, and conversations from across Twinkle'}
                </div>
              </div>

              <div className={toolbarClass}>
                {edition ? (
                  <button
                    type="button"
                    className={toolBtnClass}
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
                  className={toolBtnClass}
                  onClick={handleOpenArchive}
                >
                  <Icon icon="history" style={{ color: 'var(--tw-accent-ink, #475569)' }} />
                  <span>Archive</span>
                </button>
                {edition ? (
                  <button
                    type="button"
                    className={toolBtnClass}
                    onClick={handleShare}
                  >
                    <Icon icon="share" style={{ color: 'var(--tw-accent-ink, #475569)' }} />
                    <span>{shareFeedback || 'Share'}</span>
                  </button>
                ) : null}
                <AlertPreferencesBar />
                {canRefresh && isTodayEdition ? (
                  <button
                    type="button"
                    className={toolBtnClass}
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
                className={toolBtnClass}
                style={{
                  height: '30px',
                  fontSize: '12.5px',
                  borderColor: 'var(--tw-accent-border, #bfdbfe)',
                  color: 'var(--tw-accent-ink, #1d4ed8)'
                }}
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
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: 'var(--tw-accent-ink, #1d4ed8)'
                  }}
                >
                  {requestedDayIndex != null
                    ? `Archive · Edition of ${formatUtcDateKey(edition.dateKey)}`
                    : `Edition #${edition.dayIndex} · ${edition.allStories.length} stories`}
                </div>
                <h2 className={editionHeadlineClass}>
                  {edition.masthead.headline}
                </h2>
                {edition.masthead.deck ? (
                  <p className={editionDeckClass}>{edition.masthead.deck}</p>
                ) : null}
                {edition.masthead.editorsNote ? (
                  <div className={editorsNoteClass}>
                    <strong>Editor’s Note: </strong>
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
                    <div
                      aria-hidden="true"
                      style={{
                        pointerEvents: 'none',
                        position: 'absolute',
                        top: 0,
                        right: 0,
                        bottom: 0,
                        width: '30px',
                        background:
                          'linear-gradient(to left, #ffffff 15%, rgba(255,255,255,0) 100%)'
                      }}
                    />
                  ) : null}
                </div>
              ) : null}

              {activePage ? (
                <div className={pageContentClass}>
                  {activePage.key === 'front' ? (
                    <>
                      <div className={frontGridClass}>
                        <div>
                          {activePage.lead ? (
                            <StoryCard
                              story={activePage.lead}
                              viewer={viewer}
                              isLead
                              onOpenStory={handleOpenStory}
                            />
                          ) : null}
                        </div>

                        {activePage.announcements.length > 0 ||
                        activePage.stories.length > 0 ? (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '14px'
                            }}
                          >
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
                          </div>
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
