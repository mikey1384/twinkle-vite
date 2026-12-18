import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import ProfilePic from '~/components/ProfilePic';
import useUserPopupTrigger from '~/components/UserPopup/useUserPopupTrigger';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { Color } from '~/constants/css';
import { PRESENCE_HIDDEN_USER_IDS } from '~/helpers/hiddenPresence';
import { trackEvent } from '~/helpers/analytics';
import {
  isAnalyticsTabVisible,
  isAnalyticsUserRecentlyActive,
  subscribeToAnalyticsForegroundResume
} from '~/helpers/analyticsActivity';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import { abbreviateNumber, addCommasToNumber } from '~/helpers/stringHelpers';
import {
  matchedLaunchTarget,
  useActiveDirectChallenge,
  useWalkUp
} from '~/helpers/hooks/useSocialWalkups';
import { useToast } from '~/contexts/Toast';
import {
  bestJoinAction,
  JOIN_VERB_LABELS,
  joinableBadge,
  socialWalkupStore,
  visitLine,
  type JoinVerb,
  type PrimaryJoinAction
} from '~/helpers/socialWalkups';
import type { User } from '~/types';
import {
  createLiveNowShownTracker,
  createLiveNowSignatureReader,
  LIVE_NOW_COLLAPSED_APPS,
  LIVE_NOW_GONE_NOTES,
  liveNowRowChoice,
  liveNowRowWatchChoice,
  liveNowSurfaceTapChoice,
  primaryPickerExpanded,
  liveNowTapChoice,
  readLiveNowPickerSignature,
  rowVerb,
  type LiveNowApp,
  type LiveNowMember
} from '~/helpers/liveNow';
import LiveNowPicker, { type LiveNowPickerDismiss } from './LiveNowPicker';

const panelCls = css`
  margin: 0.8rem auto 0;
  max-width: 40rem;
  padding: 0.6rem 0.8rem 0.6rem;
  border: 1px solid var(--ui-border);
  border-radius: 1.25rem;
  background: rgba(255, 255, 255, 0.98);
  /* One-shot entrance; transform and opacity only. */
  animation: liveNowIn 0.28s ease-out;
  @keyframes liveNowIn {
    from {
      opacity: 0;
      transform: translateY(-0.4rem);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const headingCls = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0 0 0.2rem 0.4rem;
  font-size: 1.15rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--live-now-accent);
  .live-dot {
    position: relative;
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
    background: #2fbf71;
  }
  .live-dot::after {
    /* Looping pulse: transform + opacity only (looping-animation rule). */
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: #2fbf71;
    animation: liveNowPulse 2.4s ease-out infinite;
  }
  @keyframes liveNowPulse {
    0% {
      transform: scale(1);
      opacity: 0.55;
    }
    70%,
    100% {
      transform: scale(2.4);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .live-dot::after {
      animation: none;
      opacity: 0;
    }
  }
`;

const listCls = css`
  display: flex;
  flex-direction: column;
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const entryCls = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  /* At least 42px tall: the whole row is the tap target. */
  min-height: 4.2rem;
  padding: 0.3rem 0.4rem;
  border-radius: 0.9rem;
  cursor: pointer;
  transition: background-color 0.15s ease;
  &:hover {
    background: var(--live-now-hover);
  }
  .live-thumb {
    flex: 0 0 auto;
    width: 3.2rem;
    height: 3.2rem;
    border-radius: 0.8rem;
    overflow: hidden;
    display: grid;
    place-items: center;
    background: #e9f0fc;
    color: #355987;
    font-weight: 800;
    font-size: 1.6rem;
  }
  .live-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .live-main {
    /* Narrow cards: title on its own line, then the tag and the faces
       (wrapping if needed). Wide cards: see the container query below. */
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: 0.5rem;
    row-gap: 0.15rem;
  }
  .live-title {
    flex: 1 0 100%;
    min-width: 0;
    font-size: 1.4rem;
    line-height: 1.3;
    font-weight: 700;
    color: var(--live-now-text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .live-tag {
    font-size: 1rem;
    font-weight: 700;
    line-height: 1.4;
    padding: 0 0.6rem;
    border-radius: 999px;
    color: #1f7a4c;
    background: rgba(47, 191, 113, 0.14);
  }
  .live-people {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  .live-faces {
    display: flex;
    align-items: center;
  }
  .live-face {
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 50%;
    box-shadow: 0 0 0 2px #fff;
    background: #fff;
  }
  .live-face + .live-face {
    margin-left: -0.8rem;
  }
  /* Someone you can join: a small dot on their face (green = ready now,
     amber = busy, you can be next). */
  .live-face {
    position: relative;
  }
  .live-face[data-joinable]::after {
    content: '';
    position: absolute;
    right: -0.1rem;
    bottom: -0.1rem;
    width: 0.9rem;
    height: 0.9rem;
    border-radius: 50%;
    background: #2fbf71;
    box-shadow: 0 0 0 2px #fff;
  }
  .live-face[data-joinable='busy-watchable']::after,
  .live-face[data-joinable='busy']::after {
    background: #e8a33d;
  }
  /* What each joinable person is up to, in the app's own words. One line
     per person; tapping it opens them (Play / Watch). */
  .live-joins {
    flex: 1 0 100%;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem 0.5rem;
    margin-top: 0.1rem;
  }
  .live-join {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    max-width: 100%;
    min-height: 2.8rem;
    padding: 0.2rem 0.9rem 0.2rem 0.7rem;
    border: 0;
    border-radius: 999px;
    background: rgba(47, 191, 113, 0.12);
    color: #1f6a44;
    font: inherit;
    font-size: 1.15rem;
    font-weight: 600;
    line-height: 1.3;
    cursor: pointer;
    transition: background-color 0.15s ease;
  }
  .live-join:hover {
    background: rgba(47, 191, 113, 0.2);
  }
  .live-join[data-state='busy-watchable'],
  .live-join[data-state='busy'] {
    background: rgba(232, 163, 61, 0.14);
    color: #7a5312;
  }
  .live-join[data-state='busy-watchable']:hover,
  .live-join[data-state='busy']:hover {
    background: rgba(232, 163, 61, 0.24);
  }
  .live-join-dot {
    flex: 0 0 auto;
    width: 0.7rem;
    height: 0.7rem;
    border-radius: 50%;
    background: currentColor;
  }
  .live-join-text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .live-count {
    min-width: 1.2rem;
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--live-now-muted);
    font-variant-numeric: tabular-nums;
  }
  /* Challenge / Play with Watch under it, when someone open also lets
     people watch: one tight column, as wide as the wider button, so the
     title and the join line keep their room. */
  .live-actions {
    flex: 0 0 auto;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.35rem;
  }
  .live-actions > .live-watch {
    height: 2.6rem;
    min-height: 2.6rem;
    font-size: 1.15rem;
  }
  @container today-card (max-width: 25.9rem) {
    /* The narrowest cards (320px phones): smaller art and a slimmer Join. */
    gap: 0.6rem;
    padding: 0.3rem 0.2rem;
    .live-thumb {
      width: 2.8rem;
      height: 2.8rem;
    }
    .live-title {
      font-size: 1.3rem;
    }
    .live-face {
      width: 2.2rem;
      height: 2.2rem;
    }
    > button,
    .live-actions > button {
      padding-left: 0.7rem;
      padding-right: 0.7rem;
    }
  }
  @container today-card (max-width: 20.9rem) {
    /* Tablet side panels (20rem): Join moves under the title and faces. */
    flex-wrap: wrap;
    row-gap: 0.3rem;
    .live-main {
      flex-basis: calc(100% - 3.4rem);
    }
    > button,
    .live-actions {
      margin-left: auto;
    }
    /* Under the title there is width to spare: side by side. */
    .live-actions {
      flex-direction: row;
      align-items: center;
    }
    .live-actions > .live-watch {
      height: auto;
    }
  }
  @container today-card (min-width: 32rem) {
    /* Wide cards: title and tag on the left, faces and count on the right. */
    .live-main {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      column-gap: 0.8rem;
      row-gap: 0.15rem;
    }
    .live-title {
      grid-column: 1;
      grid-row: 1;
    }
    .live-tag {
      grid-column: 1;
      grid-row: 2;
      justify-self: start;
    }
    .live-people {
      grid-column: 2;
      grid-row: 1 / span 2;
    }
    .live-joins {
      grid-column: 1 / -1;
      grid-row: 3;
    }
  }
`;

const moreCls = css`
  display: block;
  margin: 0.1rem auto 0;
  padding: 0.3rem 1rem;
  border: 0;
  background: none;
  font: inherit;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--live-now-accent);
  cursor: pointer;
  &:hover {
    text-decoration: underline;
  }
`;

const sentButtonCls = css`
  position: relative;
  overflow: hidden;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 3.1rem;
  padding: 0.45rem 0.9rem 0.55rem;
  border: 1px solid #b9d4fa;
  border-radius: 0.9rem;
  background: #eef5ff;
  color: #1d5bb8;
  font: inherit;
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.2;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease;
  &:hover {
    background: #e1eeff;
  }
  .sent-label-short {
    display: none;
  }
  .sent-cancel {
    opacity: 0.72;
    font-size: 1.35rem;
    line-height: 1;
  }
  .sent-drain {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 3px;
    background: #418ceb;
    transform-origin: left center;
    animation: liveNowSentDrain var(--drain-total-ms, 45000ms) linear
      var(--drain-delay-ms, 0ms) forwards;
  }
  @keyframes liveNowSentDrain {
    from {
      transform: scaleX(1);
    }
    to {
      transform: scaleX(0);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .sent-drain {
      animation: none;
    }
  }
  @container today-card (max-width: 28rem) {
    padding: 0.45rem 0.75rem 0.55rem;
    font-size: 1.2rem;
    .sent-label-full {
      display: none;
    }
    .sent-label-short {
      display: inline;
    }
  }
`;

const inlineEndedNoteCls = css`
  margin: 0.45rem 0.4rem 0.2rem;
  padding: 0.55rem 0.9rem;
  border-radius: 0.85rem;
  background: #f4f7fc;
  color: #425470;
  font-size: 1.2rem;
  font-weight: 600;
  line-height: 1.35;
`;

// At most this many "who you can join" lines per app.
const LIVE_NOW_JOIN_LINES = 2;

// Today's Progress reads this too: while anything is live the card compacts
// its header so the whole card keeps about the same height.
const readLiveNowSignature = createLiveNowSignatureReader({
  hiddenUserIds: PRESENCE_HIDDEN_USER_IDS
});
export function useLiveNowApps(myId: number) {
  // Members the viewer blocked never show as a face or in a count.
  const blockedUserIds = useBlockedUsers().blockedIds;
  // A string signature keeps the card from re-rendering on presence changes
  // that do not change who is in which app (heartbeats, away flips elsewhere),
  // and the reader skips all work while chatStatus itself is unchanged.
  const signature = useChatContext((v) =>
    readLiveNowSignature(v.state.chatStatus, myId, blockedUserIds)
  );
  return useMemo<LiveNowApp[]>(() => JSON.parse(signature), [signature]);
}

// Live now coming, going or reordering changes the card's height. While the
// pointer is over the card (mouse) or a finger touched it in the last
// LIVE_NOW_TOUCH_HOLD_MS, the card keeps showing what it showed, so nothing
// moves under the pointer; the update lands once the pointer leaves or rests.
export const LIVE_NOW_TOUCH_HOLD_MS = 2500;
export function useHeldWhileInteracting<T>(value: T, externalHold = false) {
  const [displayed, setDisplayed] = useState(value);
  const [hovering, setHovering] = useState(false);
  const [touching, setTouching] = useState(false);
  const touchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const held = hovering || touching || externalHold;
  useEffect(() => {
    if (!held) setDisplayed(value);
  }, [held, value]);
  useEffect(() => () => clearTimeout(touchTimer.current), []);
  function holdForTouch() {
    setTouching(true);
    clearTimeout(touchTimer.current);
    touchTimer.current = setTimeout(
      () => setTouching(false),
      LIVE_NOW_TOUCH_HOLD_MS
    );
  }
  return {
    displayed: held ? displayed : value,
    handlers: {
      onPointerEnter: (event: React.PointerEvent) => {
        if (event.pointerType === 'mouse') setHovering(true);
      },
      onPointerLeave: (event: React.PointerEvent) => {
        if (event.pointerType === 'mouse') setHovering(false);
      },
      onPointerDown: (event: React.PointerEvent) => {
        if (event.pointerType !== 'mouse') holdForTouch();
      },
      onPointerUp: (event: React.PointerEvent) => {
        if (event.pointerType !== 'mouse') holdForTouch();
      }
    }
  };
}

// "Live now shown" telemetry: the first time in this tab, then at most every
// 10 minutes while the tab is visible and recently active, shared by every
// Today's Progress mount (home, mobile menu...).
const shouldTrackLiveNowShown = createLiveNowShownTracker({
  isVisible: isAnalyticsTabVisible,
  isRecentlyActive: isAnalyticsUserRecentlyActive
});

export default function LiveNow({
  apps,
  accentColor,
  buttonColor,
  onPopupOpenChange
}: {
  apps: LiveNowApp[];
  accentColor: string;
  buttonColor: string;
  // Lets Today's Progress hold the list while a face's profile popup is open.
  onPopupOpenChange?: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const walkUp = useWalkUp();
  const walkAwayFromMember = useAppContext(
    (v) => v.requestHelpers.walkAwayFromMember
  );
  const activeChallenge = useActiveDirectChallenge();
  const [sendingBuildId, setSendingBuildId] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  // The rows show what Today's Progress holds still while the pointer is on
  // the card; a tap decides from who is in the app right now, and the picker
  // follows them live.
  const myId = useKeyContext((v) => v.myState.userId);
  const liveApps = useLiveNowApps(myId);
  // "Who do you want to watch?" for one row, when two or more people offer
  // the row's verb. Its lines keep the order they opened with.
  const [picker, setPicker] = useState<{
    id: number;
    appId: number;
    rowIndex: number;
    verb: JoinVerb;
    members: LiveNowMember[];
  } | null>(null);
  const pickerSeq = useRef(0);
  // The picker calls back after its exit animation, possibly from an older
  // render: it compares against the picker open now.
  const pickerNow = useRef(picker);
  pickerNow.current = picker;
  // Pickers whose ending (chosen or dismissed) is already counted, so each
  // shown picker logs exactly one choose or dismiss.
  const pickerEnded = useRef(new Set<number>());
  const showToast = useToast();
  // The picker's people as they are right now, straight from presence (not
  // the capped app.choices), so nobody is shown "Not available" while they
  // can still be joined.
  const blockedUserIds = useBlockedUsers().blockedIds;
  const pickerLiveSignature = useChatContext((v) =>
    picker
      ? readLiveNowPickerSignature({
          chatStatus: v.state.chatStatus,
          appId: picker.appId,
          ids: picker.members.map((member) => member.id),
          myId,
          hiddenUserIds: PRESENCE_HIDDEN_USER_IDS,
          blockedUserIds
        })
      : '{}'
  );
  const pickerLiveMembers = useMemo<Record<number, LiveNowMember | null>>(
    () => JSON.parse(pickerLiveSignature),
    [pickerLiveSignature]
  );
  // Leaving the page (or the mobile menu closing) with the picker open
  // counts as a dismissal.
  useEffect(
    () => () => {
      const current = pickerNow.current;
      if (current) logPickerDismiss(current, 'unmount');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const rowRefs = useRef(new Map<number, HTMLLIElement>());
  const pickerRowRef = useRef<HTMLLIElement | null>(null);
  // Which faces / join lines have their profile card open right now.
  const [openPopupKeys, setOpenPopupKeys] = useState<string[]>([]);
  const handlePopupShown = useCallback((key: string, shown: boolean) => {
    setOpenPopupKeys((keys) => {
      if (shown) return keys.includes(key) ? keys : [...keys, key];
      return keys.includes(key) ? keys.filter((k) => k !== key) : keys;
    });
  }, []);

  // Count an impression only when the row is actually on screen: Home also
  // mounts a hidden copy of this card (its right column is display: none on
  // phones), which must neither report nor use up the tab's next impression.
  const sectionRef = useRef<HTMLElement | null>(null);
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    const element = sectionRef.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) =>
      setOnScreen(!!entry?.isIntersecting)
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const [activityResumeTick, setActivityResumeTick] = useState(0);
  useEffect(
    () =>
      subscribeToAnalyticsForegroundResume(() =>
        setActivityResumeTick((tick) => tick + 1)
      ),
    []
  );

  useEffect(() => {
    if (!onScreen || !shouldTrackLiveNowShown(apps)) return;
    trackEvent('live_now_shown', {
      apps: apps.length,
      people: apps.reduce((sum, app) => sum + app.count, 0),
      multiplayer_apps: apps.filter((app) => app.multiplayer).length
    });
  }, [apps, onScreen, activityResumeTick]);

  useEffect(() => {
    if (apps.length <= LIVE_NOW_COLLAPSED_APPS) setExpanded(false);
  }, [apps.length]);

  // The card holds still while the picker is open, as it does for a
  // profile card, so nothing moves under the pointer.
  const popupOpen = openPopupKeys.length > 0 || !!picker;
  const onPopupOpenChangeRef = useRef(onPopupOpenChange);
  onPopupOpenChangeRef.current = onPopupOpenChange;
  useEffect(() => {
    onPopupOpenChangeRef.current?.(popupOpen);
  }, [popupOpen]);
  useEffect(() => () => onPopupOpenChangeRef.current?.(false), []);

  const visible = expanded ? apps : apps.slice(0, LIVE_NOW_COLLAPSED_APPS);
  const hiddenCount = apps.length - LIVE_NOW_COLLAPSED_APPS;
  const activeChallengeRow = activeChallenge
    ? visible.find((app) => app.appId === activeChallenge.buildId) || null
    : null;
  const activeChallengeEnded = Boolean(
    activeChallenge &&
      (activeChallenge.visit.status === 'declined' ||
        activeChallenge.visit.status === 'timed_out' ||
        activeChallenge.visit.status === 'cancelled' ||
        activeChallenge.visit.status === 'released' ||
        activeChallenge.visit.status === 'missed')
  );
  // Only suppress GlobalSocialChallengeBar's corner chip when LiveNow is
  // actually showing the inline status: either the single-host "✓ Sent ×" row
  // button (not a multi-host picker row) or the inline ended note.
  const activeChallengeShowsInlineButton = Boolean(
    activeChallenge &&
      activeChallengeRow &&
      activeChallenge.visit.status === 'waiting' &&
      (() => {
        const choice = liveNowRowChoice(activeChallengeRow);
        return (
          choice.kind === 'walk' &&
          choice.member.id === activeChallenge.visit.host.id
        );
      })()
  );
  const inlineChallengeBuildId =
    onScreen &&
    activeChallenge &&
    activeChallengeRow &&
    (activeChallengeShowsInlineButton || activeChallengeEnded)
      ? activeChallenge.buildId
      : 0;
  useEffect(() => {
    if (!inlineChallengeBuildId) return;
    return socialWalkupStore.registerInlineChallengeHost(inlineChallengeBuildId);
  }, [inlineChallengeBuildId]);

  if (!apps.length) return null;

  const inlineEndedText =
    activeChallenge && activeChallengeRow && activeChallengeEnded
      ? visitLine(activeChallenge.visit)
      : '';

  return (
    <section
      ref={sectionRef}
      className={panelCls}
      aria-label="Live now"
      style={
        {
          '--live-now-accent': accentColor,
          '--live-now-text': Color.darkerGray(),
          '--live-now-muted': Color.gray(),
          '--live-now-hover': 'rgba(65, 140, 235, 0.07)'
        } as React.CSSProperties
      }
    >
      <div className={headingCls}>
        <span className="live-dot" aria-hidden />
        <span>Live now</span>
      </div>
      <ul className={listCls}>
        {visible.map((app, index) => (
          <li
            key={app.appId}
            ref={(element) => {
              if (element) rowRefs.current.set(app.appId, element);
              else rowRefs.current.delete(app.appId);
            }}
            className={entryCls}
            onClick={() => openApp(app, index)}
          >
            <span className="live-thumb" aria-hidden>
              <AppThumb app={app} />
            </span>
            <span className="live-main">
              <span className="live-title">{app.title}</span>
              {app.multiplayer ? (
                <span className="live-tag">Multiplayer</span>
              ) : null}
              <span
                className="live-people"
                aria-label={`${app.count} ${app.count === 1 ? 'person' : 'people'} in ${app.title}`}
              >
                <span className="live-faces">
                  {app.members.map((member) => (
                    <LiveNowFace
                      key={member.id}
                      member={member}
                      app={app}
                      onPopupShown={handlePopupShown}
                    />
                  ))}
                </span>
                <span
                  className="live-count"
                  title={
                    app.count >= 1000 ? addCommasToNumber(app.count) : undefined
                  }
                >
                  {app.count >= 1000 ? abbreviateNumber(app.count) : app.count}
                </span>
              </span>
              {app.joinable > 0 ? (
                <span className="live-joins">
                  {app.members
                    .filter((member) => member.joinable)
                    .slice(0, LIVE_NOW_JOIN_LINES)
                    .map((member) => (
                      <LiveNowJoinLine
                        key={member.id}
                        member={member}
                        app={app}
                        onPopupShown={handlePopupShown}
                      />
                    ))}
                </span>
              ) : null}
            </span>
            <LiveNowRowButton
              app={app}
              buttonColor={buttonColor}
              pickerOpen={picker?.appId === app.appId}
              pickerVerb={picker?.appId === app.appId ? picker.verb : null}
              sending={sendingBuildId === app.appId}
              activeChallenge={activeChallenge}
              onJoin={() => join(app, index)}
              onWatch={() => watch(app, index)}
              onCancelChallenge={handleCancelActiveChallenge}
            />
          </li>
        ))}
      </ul>
      {inlineEndedText ? (
        <div className={inlineEndedNoteCls} role="status">
          {inlineEndedText}
        </div>
      ) : null}
      {hiddenCount > 0 ? (
        <button
          type="button"
          className={moreCls}
          aria-expanded={expanded}
          onClick={() => {
            if (!expanded) trackEvent('live_now_tap', { target: 'more' });
            setExpanded((value) => !value);
          }}
        >
          {expanded ? 'Show less' : `+${hiddenCount} more`}
        </button>
      ) : null}
      {picker ? (
        <LiveNowPicker
          key={picker.id}
          app={
            apps.find((app) => app.appId === picker.appId) ||
            liveApps.find((app) => app.appId === picker.appId)!
          }
          verb={picker.verb}
          members={picker.members}
          liveMembers={pickerLiveMembers}
          anchor={pickerAnchor(picker.appId, picker.verb)}
          insideRefs={[pickerRowRef]}
          buttonColor={buttonColor}
          onChoose={handlePickerChoose}
          onOpenApp={handlePickerOpenApp}
          onDismiss={(how) => handlePickerDismiss(how, picker.id)}
          onClosed={() => handlePickerClosed(picker.id)}
        />
      ) : null}
    </section>
  );

  // The row button the picker sits next to: Watch's own button for the
  // Watch picker of a row that also says Challenge / Play.
  function pickerAnchor(appId: number, verb: JoinVerb) {
    const row = rowRefs.current.get(appId);
    if (!row) return null;
    return (
      (verb === 'watch'
        ? row.querySelector<HTMLElement>(':scope > .live-actions > .live-watch')
        : null) ||
      row.querySelector<HTMLElement>(
        ':scope > button, :scope > .live-actions > button'
      )
    );
  }

  // The row's Watch button (beside Challenge / Play): watch the one person
  // open and watchable, or pick from two or more. The tap decides from who
  // is in the app right now.
  function watch(app: LiveNowApp, index: number) {
    if (picker?.appId === app.appId) {
      const wasWatch = picker.verb === 'watch';
      logPickerDismiss(picker, wasWatch ? 'close' : 'replaced');
      handlePickerClosed();
      if (wasWatch) return;
    } else if (picker) {
      logPickerDismiss(picker, 'replaced');
    }
    const live = liveApps.find((entry) => entry.appId === app.appId) || null;
    const current = live || app;
    const choice = liveNowTapChoice('watch', live);
    trackEvent('live_now_tap', { target: 'join', app_id: app.appId });
    if (choice.kind === 'pick') {
      pickerRowRef.current = rowRefs.current.get(app.appId) || null;
      setPicker({
        id: ++pickerSeq.current,
        appId: app.appId,
        rowIndex: index,
        verb: 'watch',
        members: choice.members
      });
      trackEvent('live_now_picker_shown', {
        app_id: app.appId,
        verb: 'watch',
        people: choice.members.length
      });
      return;
    }
    trackEvent('live_now_join', {
      app_id: app.appId,
      people: current.count,
      multiplayer: current.multiplayer,
      position: index + 1,
      action: choice.kind === 'walk' ? 'watch' : 'gone'
    });
    if (choice.kind !== 'walk') {
      showToast({ message: LIVE_NOW_GONE_NOTES.watch, duration: 4000 });
      return;
    }
    if (sendingBuildId === app.appId) return;
    setSendingBuildId(app.appId);
    void walkUp({
      buildId: app.appId,
      host: choice.member,
      intent: 'watch',
      verb: 'watch',
      source: 'live_now',
      appTitle: app.title
    }).finally(() => {
      setSendingBuildId((sending) => (sending === app.appId ? null : sending));
    });
  }

  function handlePickerChoose(
    member: LiveNowMember,
    action: PrimaryJoinAction,
    position: number
  ) {
    if (!picker) return;
    pickerEnded.current.add(picker.id);
    const app =
      liveApps.find((entry) => entry.appId === picker.appId) ||
      apps.find((entry) => entry.appId === picker.appId);
    trackEvent('live_now_picker_choose', {
      app_id: picker.appId,
      verb: action.verb,
      position,
      people: picker.members.length
    });
    trackEvent('live_now_join', {
      app_id: picker.appId,
      people: app?.count,
      multiplayer: app?.multiplayer,
      position: picker.rowIndex + 1,
      action: action.verb,
      picker_position: position
    });
    setPicker(null);
    pickerRowRef.current = null;
    if (
      activeChallenge?.buildId === picker.appId &&
      activeChallenge.visit.host.id === member.id
    ) {
      if (activeChallenge.visit.status === 'waiting') {
        handleCancelActiveChallenge();
        return;
      }
      if (
        activeChallenge.visit.status === 'matched' &&
        activeChallenge.match?.matchKey
      ) {
        navigate(`/app/${picker.appId}`, {
          state: {
            buildLaunchTarget: matchedLaunchTarget(
              picker.appId,
              activeChallenge.match
            )
          }
        });
        return;
      }
    }
    const targetAppId = picker.appId;
    setSendingBuildId(targetAppId);
    void walkUp({
      buildId: targetAppId,
      host: member,
      intent: action.intent,
      verb: action.verb,
      source: 'live_now',
      appTitle: app?.title
    }).finally(() => {
      setSendingBuildId((current) =>
        current === targetAppId ? null : current
      );
    });
  }

  function handlePickerOpenApp() {
    if (!picker) return;
    pickerEnded.current.add(picker.id);
    const app =
      liveApps.find((entry) => entry.appId === picker.appId) ||
      apps.find((entry) => entry.appId === picker.appId);
    const targetAppId = picker.appId;
    trackEvent('live_now_picker_choose', {
      app_id: targetAppId,
      verb: 'open',
      people: picker.members.length
    });
    trackEvent('live_now_join', {
      app_id: targetAppId,
      people: app?.count,
      multiplayer: app?.multiplayer,
      position: picker.rowIndex + 1,
      action: 'open'
    });
    pickerNow.current = null;
    setPicker(null);
    pickerRowRef.current = null;
    navigate(`/app/${targetAppId}`);
  }

  type PickerState = NonNullable<typeof picker>;
  function logPickerDismiss(current: PickerState, how: LiveNowPickerDismiss) {
    if (pickerEnded.current.has(current.id)) return;
    pickerEnded.current.add(current.id);
    trackEvent('live_now_picker_dismiss', {
      app_id: current.appId,
      how,
      people: current.members.length
    });
  }

  // Counted the moment the member dismisses it (the exit animation follows).
  function handlePickerDismiss(how: LiveNowPickerDismiss, id: number) {
    const current = pickerNow.current;
    if (current?.id === id) logPickerDismiss(current, how);
  }

  // After the exit animation. A picker that finished closing after another
  // one opened leaves the new one alone.
  function handlePickerClosed(id?: number) {
    const current = pickerNow.current;
    if (!current || (id !== undefined && id !== current.id)) return;
    pickerNow.current = null;
    setPicker(null);
    pickerRowRef.current = null;
  }

  function openApp(app: LiveNowApp, index: number) {
    // Tapping the app itself (thumbnail, title, or row body outside the action
    // buttons and member popups) opens the app directly without joining a room
    // or forcing the room/player picker.
    if (picker) {
      logPickerDismiss(
        picker,
        picker.appId === app.appId ? 'close' : 'replaced'
      );
      handlePickerClosed();
    }
    const live = liveApps.find((entry) => entry.appId === app.appId) || null;
    const current = live || app;
    const choice = liveNowSurfaceTapChoice('app', rowVerb(app), live);
    trackEvent('live_now_tap', { target: 'app', app_id: app.appId });
    trackEvent('live_now_join', {
      app_id: app.appId,
      people: current.count,
      multiplayer: current.multiplayer,
      position: index + 1,
      action: choice.kind
    });
    navigate(`/app/${app.appId}`);
  }

  function join(app: LiveNowApp, index: number) {
    // The row's primary button says what this does (bestJoinAction): Join an
    // open room, Play/Challenge someone ready for a game, or Watch. With
    // nothing to join it opens the app, as always (nobody busy is queued on
    // without the member choosing them). With two or more people offering that
    // verb, the member picks whom (Mikey, 11-25); a second tap on the same
    // button closes the picker.
    if (picker?.appId === app.appId) {
      const wasSameVerb = picker.verb === rowVerb(app);
      logPickerDismiss(picker, wasSameVerb ? 'close' : 'replaced');
      handlePickerClosed();
      if (wasSameVerb) return;
    } else if (picker) {
      // Another picker still open (its outside dismissal may not have landed
      // yet): it is replaced.
      logPickerDismiss(picker, 'replaced');
    }
    // The tap does what the button's word says (that word may come from rows
    // held still under the pointer), with whoever offers it right now.
    const live = liveApps.find((entry) => entry.appId === app.appId) || null;
    const current = live || app;
    const choice = liveNowSurfaceTapChoice('join', rowVerb(app), live);
    trackEvent('live_now_tap', { target: 'join', app_id: app.appId });
    if (choice.kind === 'pick') {
      pickerRowRef.current = rowRefs.current.get(app.appId) || null;
      setPicker({
        id: ++pickerSeq.current,
        appId: app.appId,
        rowIndex: index,
        verb: choice.verb,
        members: choice.members
      });
      trackEvent('live_now_picker_shown', {
        app_id: app.appId,
        verb: choice.verb,
        people: choice.members.length
      });
      return;
    }
    trackEvent('live_now_join', {
      app_id: app.appId,
      people: current.count,
      multiplayer: current.multiplayer,
      position: index + 1,
      action:
        choice.kind === 'walk'
          ? choice.verb
          : choice.kind === 'gone'
            ? 'gone'
            : 'open'
    });
    if (choice.kind === 'gone') {
      // Everyone the button meant has gone: open the app anyway, quietly.
      showToast({ message: LIVE_NOW_GONE_NOTES[choice.verb], duration: 4000 });
    }
    if (choice.kind === 'walk') {
      if (
        activeChallenge?.buildId === app.appId &&
        activeChallenge.visit.host.id === choice.member.id
      ) {
        if (activeChallenge.visit.status === 'waiting') {
          handleCancelActiveChallenge();
          return;
        }
        if (
          activeChallenge.visit.status === 'matched' &&
          activeChallenge.match?.matchKey
        ) {
          navigate(`/app/${app.appId}`, {
            state: {
              buildLaunchTarget: matchedLaunchTarget(
                app.appId,
                activeChallenge.match
              )
            }
          });
          return;
        }
      }
      if (sendingBuildId === app.appId) return;
      setSendingBuildId(app.appId);
      void walkUp({
        buildId: app.appId,
        host: choice.member,
        intent: choice.intent,
        verb: choice.verb,
        source: 'live_now',
        appTitle: app.title
      }).finally(() => {
        setSendingBuildId((current) =>
          current === app.appId ? null : current
        );
      });
      return;
    }
    navigate(`/app/${app.appId}`);
  }

  function handleCancelActiveChallenge() {
    if (!activeChallenge) return;
    if (activeChallenge.visit.host?.id) {
      socialWalkupStore.noteChallengeCancelled(
        activeChallenge.buildId,
        activeChallenge.visit.host.id
      );
    }
    if (activeChallenge.visit.walkupId) {
      void walkAwayFromMember({
        buildId: activeChallenge.buildId,
        walkupId: activeChallenge.visit.walkupId
      });
    }
    socialWalkupStore.setVisit(activeChallenge.buildId, null);
  }
}

// The row's one button, worded by what tapping it does: Join (an open room
// someone is in), Play (someone ready for a game) or Watch. With nothing to
// join it says Play and opens the app: "Join" is kept for real joinable
// moments (Mikey, 11-24).
function LiveNowRowButton({
  app,
  buttonColor,
  pickerOpen,
  pickerVerb,
  sending,
  activeChallenge,
  onJoin,
  onWatch,
  onCancelChallenge
}: {
  app: LiveNowApp;
  buttonColor: string;
  pickerOpen: boolean;
  pickerVerb: JoinVerb | null;
  sending: boolean;
  activeChallenge: ReturnType<typeof useActiveDirectChallenge>;
  onJoin: () => void;
  onWatch: () => void;
  onCancelChallenge: () => void;
}) {
  const action = bestJoinAction(app.choices);
  const watchChoice = liveNowRowWatchChoice(app);
  const rowChoice = liveNowRowChoice(app);
  const opensPicker = rowChoice.kind === 'pick';
  const sameSingleHostChallenge =
    rowChoice.kind === 'walk' &&
    activeChallenge?.buildId === app.appId &&
    activeChallenge.visit.host.id === rowChoice.member.id;
  const challengeSent =
    sameSingleHostChallenge && activeChallenge?.visit.status === 'waiting';
  const challengeAccepted =
    sameSingleHostChallenge &&
    activeChallenge?.visit.status === 'matched' &&
    Boolean(activeChallenge.match?.matchKey);
  const sentWalkupId = challengeSent ? activeChallenge?.visit.walkupId : null;
  const drainStyle = useMemo(() => {
    if (!challengeSent || !activeChallenge) return undefined;
    const totalMs = Math.max(1000, activeChallenge.visit.ttlMs || 45_000);
    const deadline =
      activeChallenge.visit.localExpiresAt || activeChallenge.visit.expiresAt;
    const remainingMs = deadline
      ? Math.max(0, Math.min(totalMs, deadline - Date.now()))
      : totalMs;
    const elapsedMs = Math.max(0, totalMs - remainingMs);
    return {
      '--drain-total-ms': `${totalMs}ms`,
      '--drain-delay-ms': `-${elapsedMs}ms`
    } as React.CSSProperties;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challengeSent, sentWalkupId]);
  if (challengeSent && activeChallenge) {
    return (
      <button
        type="button"
        className={sentButtonCls}
        aria-label={`Cancel challenge to ${activeChallenge.visit.host.username}`}
        title="Tap to cancel"
        onClick={(event: React.MouseEvent) => {
          event?.stopPropagation?.();
          onCancelChallenge();
        }}
      >
        <span aria-hidden>✓</span>
        <span className="sent-label-full">Challenge sent</span>
        <span className="sent-label-short">Sent</span>
        <span className="sent-cancel" aria-hidden>
          ×
        </span>
        <span
          key={sentWalkupId || 'sent'}
          className="sent-drain"
          style={drainStyle}
          aria-hidden
        />
      </button>
    );
  }
  const label = challengeAccepted
    ? 'Join match'
    : action
      ? JOIN_VERB_LABELS[action.verb]
      : 'Play';
  const primary = (
    <Button
      color={challengeAccepted ? 'green' : buttonColor}
      variant={challengeAccepted ? 'solid' : 'soft'}
      tone="raised"
      size="sm"
      uppercase={false}
      loading={sending}
      disabled={sending}
      aria-label={`${label}: ${app.title}`}
      aria-haspopup={opensPicker ? 'dialog' : undefined}
      aria-expanded={
        opensPicker
          ? primaryPickerExpanded({
              pickerOpen,
              pickerVerb,
              primaryVerb: action?.verb || null
            })
          : undefined
      }
      onClick={(event: React.MouseEvent) => {
        event?.stopPropagation?.();
        onJoin();
      }}
    >
      {label}
    </Button>
  );
  // Join / Challenge / Play, and Watch when someone open also lets people watch.
  const watchShown =
    !challengeAccepted &&
    (action?.verb === 'challenge' || action?.verb === 'play' || action?.verb === 'join') &&
    watchChoice.kind !== 'none';
  if (!watchShown) return primary;
  const watchOpensPicker = watchChoice.kind === 'pick';
  return (
    <span className="live-actions">
      {primary}
      <Button
        className="live-watch"
        color={buttonColor}
        variant="outline"
        tone="flat"
        size="sm"
        uppercase={false}
        disabled={sending}
        aria-label={`Watch: ${app.title}`}
        aria-haspopup={watchOpensPicker ? 'dialog' : undefined}
        aria-expanded={
          watchOpensPicker ? pickerOpen && pickerVerb === 'watch' : undefined
        }
        onClick={(event: React.MouseEvent) => {
          event?.stopPropagation?.();
          onWatch();
        }}
      >
        Watch
      </Button>
    </span>
  );
}

// A member's face or join line opens the site's standard profile card, the same
// as their name anywhere else: hover on desktop, tap on phones. Tapping it
// never walks up; the card's own Play / Watch does.
function useLiveNowMemberPopup<T extends HTMLElement>({
  member,
  app,
  popupKey,
  onPopupShown
}: {
  member: LiveNowMember;
  app: LiveNowApp;
  popupKey: string;
  onPopupShown: (key: string, shown: boolean) => void;
}) {
  const trigger = useUserPopupTrigger<T>({ user: member as unknown as User });
  const { shown } = trigger;
  useEffect(() => {
    onPopupShown(popupKey, shown);
  }, [onPopupShown, popupKey, shown]);
  useEffect(
    () => () => onPopupShown(popupKey, false),
    [onPopupShown, popupKey]
  );
  return {
    ...trigger,
    onClick(event: React.MouseEvent<HTMLElement>) {
      if (!shown) {
        trackEvent('live_now_tap', { target: 'avatar', app_id: app.appId });
      }
      void trigger.onClick(event);
    }
  };
}

function LiveNowFace({
  member,
  app,
  onPopupShown
}: {
  member: LiveNowMember;
  app: LiveNowApp;
  onPopupShown: (key: string, shown: boolean) => void;
}) {
  const { triggerRef, popup, onMouseEnter, onMouseLeave, onClick } =
    useLiveNowMemberPopup<HTMLSpanElement>({
      member,
      app,
      popupKey: `face:${app.appId}:${member.id}`,
      onPopupShown
    });
  return (
    <span
      ref={triggerRef}
      className="live-face"
      data-joinable={member.joinable?.state}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
    >
      <ProfilePic
        userId={member.id}
        profilePicUrl={member.profilePicUrl}
        activityBadgeShown={false}
        style={{
          width: '100%',
          height: '100%',
          cursor: 'pointer'
        }}
      />
      {popup}
    </span>
  );
}

function LiveNowJoinLine({
  member,
  app,
  onPopupShown
}: {
  member: LiveNowMember;
  app: LiveNowApp;
  onPopupShown: (key: string, shown: boolean) => void;
}) {
  const { triggerRef, popup, onMouseEnter, onMouseLeave, onClick } =
    useLiveNowMemberPopup<HTMLButtonElement>({
      member,
      app,
      popupKey: `line:${app.appId}:${member.id}`,
      onPopupShown
    });
  return (
    <button
      ref={triggerRef}
      type="button"
      className="live-join"
      data-state={member.joinable!.state}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
    >
      <span className="live-join-dot" aria-hidden />
      <span className="live-join-text">
        {member.username} · {joinableBadge(member.joinable!)}
      </span>
      {popup}
    </button>
  );
}

function AppThumb({ app }: { app: LiveNowApp }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [app.thumbnailUrl]);
  return app.thumbnailUrl && !failed ? (
    <img
      src={app.thumbnailUrl}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
    />
  ) : (
    <>▦</>
  );
}
