import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams
} from 'react-router-dom';
import { css } from '@emotion/css';
import { HeadlinedSubjectId } from '~/components/ContentListItem/ContentDetails/SubjectDetails';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import RichText from '~/components/Texts/RichText';
import { useContentState } from '~/helpers/hooks';
import { getPlainPreviewText } from '~/helpers/stringHelpers';
import { mobileMaxWidth, tabletMaxWidth } from '~/constants/css';
import { useAppContext, useExploreContext, useKeyContext } from '~/contexts';
import type { SavedNewspaperEdition } from '~/contexts/Explore/savedNewspaper';
import { trackEvent } from '~/helpers/analytics';
import {
  isAnalyticsForegroundActive,
  subscribeToAnalyticsForegroundResume
} from '~/helpers/analyticsActivity';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';
import { saveScrollAnchorForElement } from '~/helpers/hooks/useScrollAnchorRestoration';
import { resolveNewspaperNotificationTarget } from '~/helpers/newspaperLinks';
import { isPlainClick } from '~/helpers/plainClick';
import {
  cancelScrollAnchorRestores,
  releaseScrollAnchorTopPin
} from '~/helpers/scrollAnchorRestorationCoordinator';
import AlertPreferencesBar from './AlertPreferencesBar';
import ArchiveDrawer from './ArchiveDrawer';
import DailyPollCard, { type NewspaperPollData } from './DailyPollCard';
import EditionComments from './EditionComments';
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
  findNewspaperPage,
  findViewerMentions,
  formatCoverageWindow,
  formatPrintTimestamp,
  formatUtcDateKey,
  isCommentByViewer,
  isStoryByViewer,
  NEWSPAPER_TOP_ANCHOR_ID,
  newspaperEditionKey,
  newspaperQuoteAnchorId,
  newspaperStoryAnchorId,
  normalizeNewspaperEdition,
  normalizeTelemetryPageKey,
  normalizeTelemetryStoryCategory,
  parseStoryTarget,
  requestedNewspaperEdition,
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
  /* The narrowest phones keep all four tools on one row. */
  @container (max-width: 320px) {
    .response-word {
      display: none;
    }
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

// One quiet line of the paper: your mentions, a day's runs, the way back.
const noticeLineClass = css`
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

const runsLineClass = css`
  ${noticeLineClass}
  flex-wrap: wrap;
  row-gap: 0.4rem;
  & > div {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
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

// One target per story, both on the edition cover and inside the paper: the
// story's own page. The link serves the keyboard and a new tab; readers can
// also tap the text.
function storySource(
  story: NormalizedNewspaperStory | null,
  onOpenStory: OpenStory,
  onVisitStory: OpenStory
) {
  const target = story && parseStoryTarget(story.url);
  if (!story || !target) return null;
  return {
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      const el = event.target;
      const selection = window.getSelection();
      if (
        event.defaultPrevented ||
        !isPlainClick(event) ||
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
      <Link
        to={target.path}
        className={sourceButtonClass}
        onClick={(event) => {
          if (isPlainClick(event)) onVisitStory(story, event.currentTarget);
        }}
      >
        {target.isPost ? 'Read original post' : 'Open on Twinkle'}
        <Icon icon="arrow-right" />
      </Link>
    )
  };
}

interface StoryCardProps {
  story: NormalizedNewspaperStory;
  viewer: { userId?: number | null; username?: string | null };
  isLead?: boolean;
  onOpenStory: OpenStory;
  onVisitStory: OpenStory;
}

function StoryCard(props: StoryCardProps) {
  const subjectId = props.story.announcementSubjectId;
  return subjectId ? (
    <AnnouncementStory {...props} subjectId={subjectId} />
  ) : (
    <StoryBody {...props} />
  );
}

// RichText already loads this embed with the viewer’s permissions. Read the
// same state, so the heading never fetches or persists a second title.
function AnnouncementStory(props: StoryCardProps & { subjectId: number }) {
  const subject = useContentState({
    contentType: 'subject',
    contentId: props.subjectId
  });
  const title =
    subject.loaded &&
    !subject.notFound &&
    !subject.unpublished &&
    !subject.isDeleted &&
    !subject.secretHidden
      ? getPlainPreviewText(subject.title || subject.topic)
      : '';
  return <StoryBody {...props} subjectTitle={title} />;
}

function StoryBody({
  story,
  viewer,
  isLead = false,
  onOpenStory,
  onVisitStory,
  subjectTitle
}: StoryCardProps & { subjectTitle?: string }) {
  const yours = isStoryByViewer(story, viewer);
  const source = storySource(story, onOpenStory, onVisitStory);
  const kicker = CATEGORY_LABELS[story.category] || 'Twinkle Story';

  return (
    <article
      className={`${storyCardClass} ${yours ? 'story-yours' : ''} ${source ? sourceClass : ''}`}
      data-story-key={story.key}
      data-scroll-anchor-id={newspaperStoryAnchorId(story.key)}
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

      <h3>{subjectTitle || story.headline}</h3>

      {story.authorUsername ? (
        <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#475569' }}>
          By @
          {story.authorUserId ? (
            <UsernameText
              plain
              user={{ id: story.authorUserId, username: story.authorUsername }}
            />
          ) : (
            story.authorUsername
          )}
          {yours ? <span className={youPillClass}>that’s you</span> : null}
        </div>
      ) : null}

      <StoryArtwork story={story} isLead={isLead} />

      {story.summary ? (
        <div className={storySummaryClass}>
          <HeadlinedSubjectId.Provider
            value={subjectTitle ? story.announcementSubjectId ?? null : null}
          >
            <RichText contentType="newspaper" contentId={0}>
              {story.summary}
            </RichText>
          </HeadlinedSubjectId.Provider>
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
                data-scroll-anchor-id={
                  mine ? newspaperQuoteAnchorId(story.key, c.id) : undefined
                }
                style={{ lineHeight: 1.45 }}
              >
                <strong style={{ color: '#0f172a' }}>
                  @
                  {c.userId ? (
                    <UsernameText
                      plain
                      user={{ id: c.userId, username: c.username }}
                    />
                  ) : (
                    c.username
                  )}
                </strong>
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

function toDayIndex(value: unknown) {
  return Number.isInteger(Number(value)) ? Number(value) : null;
}

export default function Newspaper() {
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

  const { dayIndex: requestedDayIndex, revision: requestedRevision } =
    requestedNewspaperEdition(location.pathname, location.search);
  const requestedPage = searchParams.get('page') || '';
  const requestedArchive = searchParams.get('archive') === '1';
  const requestedNotificationId =
    searchParams.get('notificationId') &&
    /^\d+$/.test(searchParams.get('notificationId')!)
      ? Number(searchParams.get('notificationId'))
      : null;

  const viewerId = Number(userId || 0);
  const editionKey = newspaperEditionKey(requestedDayIndex, requestedRevision);
  // The edition lives with Explore's other pages, so a reader who comes back
  // sees it at once and the page's scroll position has something to return to.
  const saved: SavedNewspaperEdition | undefined = useExploreContext((v) =>
    v.state.newspaper?.viewerId === viewerId
      ? v.state.newspaper.editions[editionKey]
      : undefined
  );
  const onSaveNewspaperEdition = useExploreContext(
    (v) => v.actions.onSaveNewspaperEdition
  );
  const edition = saved?.edition ?? null;
  const revisions = saved?.revisions ?? [];
  const todayDayIndex = saved?.todayDayIndex ?? null;
  const generationStatus = saved?.generationStatus ?? 'ready';
  const selectedRevisionNumber = saved?.selectedRevisionNumber ?? null;
  const poll: NewspaperPollData | null = saved?.poll ?? null;

  const [errorText, setErrorText] = useState('');
  const [liveResponses, setLiveResponses] = useState({ editionId: 0, count: 0 });
  const responseCount =
    edition && liveResponses.editionId === edition.id
      ? liveResponses.count
      : (edition?.commentCount ?? 0);
  const [archiveOpen, setArchiveOpen] = useState(requestedArchive);
  const [generatingBusy, setGeneratingBusy] = useState(false);
  const [shareFeedback, setShareFeedback] = useState('');
  const [manualShareText, setManualShareText] = useState('');

  const pageTabsRef = useRef<HTMLDivElement | null>(null);
  const [pageTabsOverflow, setPageTabsOverflow] = useState(false);
  const loadSeqRef = useRef(0);
  const pollChangesRef = useRef(0);
  // What is on screen now, for requests that finish after the reader moved on.
  const shownKey = `${viewerId}:${editionKey}`;
  const shownRef = useRef({ key: shownKey, saved });
  shownRef.current = { key: shownKey, saved };
  useEffect(
    () => () => {
      shownRef.current = { key: '', saved: undefined };
    },
    []
  );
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

  function saveEdition(page: Partial<SavedNewspaperEdition>) {
    onSaveNewspaperEdition({ viewerId, key: editionKey, page });
  }

  const loadCurrentOrArchive = useCallback(
    async ({ silent = false }: { silent?: boolean } = {}) => {
      const seq = ++loadSeqRef.current;
      const pollChanges = pollChangesRef.current;
      // A vote cast while this was loading is newer than what it brings.
      const loadedPoll = (data: any) =>
        pollChanges === pollChangesRef.current
          ? { poll: data?.poll ?? null }
          : {};
      if (!silent) setErrorText('');
      try {
        if (requestedDayIndex != null) {
          const data = await getNewspaperEdition({
            dayIndex: requestedDayIndex,
            revisionNumber: requestedRevision
          });
          if (seq !== loadSeqRef.current) return;
          const normalized = normalizeNewspaperEdition(data?.edition);
          saveEdition({
            edition: normalized,
            todayDayIndex: toDayIndex(data?.todayDayIndex),
            generationStatus: 'ready',
            revisions: Array.isArray(data?.revisions) ? data.revisions : [],
            selectedRevisionNumber:
              data?.selectedRevisionNumber ?? normalized?.revisionNumber ?? null,
            ...loadedPoll(data)
          });
        } else {
          const data = await getNewspaperCurrent();
          if (seq !== loadSeqRef.current) return;
          const normalized = normalizeNewspaperEdition(data?.edition);
          const current = {
            edition: normalized,
            todayDayIndex: toDayIndex(data?.dayIndex),
            generationStatus: String(data?.generationStatus || 'available'),
            selectedRevisionNumber: normalized?.revisionNumber ?? null
          };
          if (!normalized || normalized.revisionCount <= 1) {
            saveEdition({ ...current, ...loadedPoll(data), revisions: [] });
            return;
          }
          const shown = shownRef.current.saved;
          const knownRuns =
            shown?.edition?.dayIndex === normalized.dayIndex
              ? shown.revisions
              : [];
          // The runs arrive a moment later. A requested run is shown only
          // once it is here, never the newest one in its place.
          if (!requestedRevision) {
            saveEdition({
              ...current,
              ...loadedPoll(data),
              revisions: knownRuns
            });
          }
          const runs = await getNewspaperEdition({
            dayIndex: normalized.dayIndex,
            revisionNumber: requestedRevision,
            includeYesterday: true
          }).catch((error: unknown) => {
            if (requestedRevision) throw error;
            return null;
          });
          if (seq !== loadSeqRef.current) return;
          const run =
            requestedRevision && normalizeNewspaperEdition(runs?.edition);
          if (requestedRevision && !run) throw new Error('Run not found');
          saveEdition({
            ...current,
            ...loadedPoll(data),
            ...(run
              ? {
                  edition: run,
                  selectedRevisionNumber: runs.selectedRevisionNumber ?? null
                }
              : {}),
            revisions: Array.isArray(runs?.revisions)
              ? runs.revisions
              : knownRuns
          });
        }
      } catch (err: any) {
        if (seq !== loadSeqRef.current || silent) return;
        setErrorText(
          err?.response?.data?.error ||
            'Could not load Twinkle Newspaper right now. Please try again.'
        );
      }
    },
    // Only the viewer and the requested edition identify this loader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [requestedDayIndex, requestedRevision, viewerId]
  );

  // Coming back to an edition already on screen only refreshes it quietly.
  useEffect(() => {
    setErrorText('');
    void loadCurrentOrArchive({ silent: Boolean(saved) });
    return () => {
      loadSeqRef.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadCurrentOrArchive]);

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

  const activePage = useMemo(
    () => findNewspaperPage(edition, requestedPage),
    [edition, requestedPage]
  );

  const activePageIndex = useMemo(() => {
    if (!edition?.pages?.length || !activePage) return 0;
    return Math.max(
      0,
      edition.pages.findIndex((p) => p.key === activePage.key)
    );
  }, [activePage, edition]);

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
  const coverSource = storySource(
    frontLead ?? null,
    handleOpenStory,
    handleVisitStory
  );

  function selectPage(pageKey: string, focus?: 'featured' | 'quoted') {
    const next = new URLSearchParams(searchParams);
    next.delete('notificationId');
    if (pageKey === 'front') next.delete('page');
    else next.set('page', pageKey);
    if (focus) next.set('focus', focus);
    else next.delete('focus');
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
    next.delete('focus');
    next.delete('notificationId');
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

  // The story opens on its own page. Saving its place first is what lets Back
  // return to this very story.
  function handleVisitStory(
    story: NormalizedNewspaperStory,
    triggerEl: HTMLElement
  ) {
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'newspaper_action',
      detail: 'open_story',
      attemptKey: `story:${story.key}`
    });
    trackEvent('newspaper_story_open', {
      page_key: normalizeTelemetryPageKey(story.pageKey),
      story_category: normalizeTelemetryStoryCategory(story.category),
      open_mode: 'route'
    });
    saveScrollAnchorForElement(triggerEl);
  }

  function handleOpenStory(
    story: NormalizedNewspaperStory,
    triggerEl: HTMLElement
  ) {
    const target = parseStoryTarget(story.url);
    if (!target) return;
    handleVisitStory(story, triggerEl);
    navigate(target.path);
  }

  async function handleGenerate() {
    if (generatingBusy || !userId) return;
    setGeneratingBusy(true);
    setErrorText('');
    try {
      const res = await generateNewspaperEdition();
      if (shownRef.current.key !== shownKey) return;
      saveEdition({
        generationStatus: String(res?.generationStatus || 'generating')
      });
      reportFeatureHealth({
        feature: 'explore_engagement',
        outcome: 'newspaper_action',
        detail: 'generate_edition',
        attemptKey: `gen:${Date.now()}`
      });
      await loadCurrentOrArchive({ silent: true });
    } catch (err: any) {
      if (shownRef.current.key !== shownKey) return;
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
    const { kind, pageKey, storyKey } = mentions.firstMatch;
    if (activePage?.key !== pageKey) {
      // Opens that page at the mention, like a notification link.
      selectPage(pageKey, kind === 'comment' ? 'quoted' : 'featured');
      return;
    }
    scrollToElement(
      document.querySelector(`[data-story-key="${CSS.escape(storyKey)}"]`),
      'center'
    );
  }

  function scrollToElement(
    el: Element | null,
    block: ScrollLogicalPosition
  ) {
    cancelScrollAnchorRestores();
    releaseScrollAnchorTopPin();
    el?.scrollIntoView({ behavior: 'smooth', block });
  }

  function handleJumpToComments() {
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'newspaper_action',
      detail: 'comment_jump',
      attemptKey: `comments:${Date.now()}`
    });
    scrollToElement(document.getElementById('newspaper-comments'), 'start');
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

  if (!saved && !errorText) {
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
          <header
            className={mastheadClass}
            data-twinkle-guide="newspaper-cover"
            data-scroll-anchor-id={NEWSPAPER_TOP_ANCHOR_ID}
          >
            <NewspaperMasthead
              title={edition?.masthead.brandTitle}
              motto={edition?.masthead.motto}
              date={edition?.dateKey ? formatUtcDateKey(edition.dateKey) : undefined}
              details={edition && (
                <>
                  {isTodayEdition ? '' : 'Archive · '}Edition #{edition.dayIndex} ·{' '}
                  {edition.allStories.length} {edition.allStories.length === 1 ? 'story' : 'stories'}
                </>
              )}
            />
            <div className={toolbarClass}>
              {edition ? (
                <button
                  type="button"
                  className={utilityClass}
                  aria-label={`${responseCount} ${
                    responseCount === 1 ? 'response' : 'responses'
                  }`}
                  onClick={handleJumpToComments}
                >
                  <Icon icon="comments" style={{ color: 'var(--tw-accent-ink, #475569)' }} />
                  <span>
                    {responseCount}
                    <span className="response-word">
                      {responseCount === 1 ? ' response' : ' responses'}
                    </span>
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
                onClick={handleGenerate}
              >
                {generatingBusy ? 'Starting…' : 'Print today’s edition'}
              </button>
            </div>
          ) : null}

          {edition && revisions.length > 1 ? (
            <div className={runsLineClass} data-testid="newspaper-runs">
              <span>
                Press run {selectedRevisionNumber || edition.revisionNumber} of{' '}
                {edition.revisionCount}
                {edition.generatedAt
                  ? ` · Printed ${formatPrintTimestamp(edition.generatedAt)}`
                  : ''}
              </span>
              <div>
                {revisions.map((rev) => {
                  const active =
                    Number(rev.revisionNumber) ===
                    Number(selectedRevisionNumber || edition.revisionNumber);
                  return (
                    <button
                      key={rev.revisionNumber}
                      type="button"
                      className={runChipClass}
                      aria-pressed={active}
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
                        color: active ? 'var(--tw-accent-fg, #ffffff)' : '#334155'
                      }}
                    >
                      Run {rev.revisionNumber}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {requestedDayIndex != null && !isTodayEdition ? (
            <div className={noticeLineClass}>
              {edition ? <span>You’re reading a past edition.</span> : null}
              <button
                type="button"
                className={utilityClass}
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
            </div>
          ) : null}

          {mentions.firstMatch ? (
            <div className={noticeLineClass} data-testid="newspaper-mention-banner">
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
              <div
                className={editionHeadlineBlockClass}
                data-scroll-anchor-id="newspaper:cover"
              >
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
                            onVisitStory={handleVisitStory}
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
                                onVisitStory={handleVisitStory}
                              />
                            ))}
                            {activePage.stories.slice(0, 2).map((story) => (
                              <StoryCard
                                key={story.key}
                                story={story}
                                viewer={viewer}
                                onOpenStory={handleOpenStory}
                                onVisitStory={handleVisitStory}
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
                              onVisitStory={handleVisitStory}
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
                          onVisitStory={handleVisitStory}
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
                              onVisitStory={handleVisitStory}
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
            onPollChange={(nextPoll) => {
              if (shownRef.current.key === shownKey) {
                pollChangesRef.current += 1;
              }
              saveEdition({ poll: nextPoll });
            }}
          />
        ) : null}

        {edition && edition.id > 0 ? (
          <EditionComments
            key={edition.id}
            edition={edition}
            onCountChange={(count) =>
              setLiveResponses((current) =>
                current.editionId === edition.id && current.count === count
                  ? current
                  : { editionId: edition.id, count }
              )
            }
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
      </div>
    </ErrorBoundary>
  );
}
