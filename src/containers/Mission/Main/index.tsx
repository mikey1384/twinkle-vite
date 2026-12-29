import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useLocation, useNavigate } from 'react-router-dom';
import ErrorBoundary from '~/components/ErrorBoundary';
import Loading from '~/components/Loading';
import { mobileMaxWidth } from '~/constants/css';
import { returnMissionThumb } from '~/constants/defaultValues';
import { useAppContext, useKeyContext, useViewContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { checkMultiMissionPassStatus } from '~/helpers/userDataHelpers';
import { useMissionTitleFont } from '~/helpers/hooks/useMissionTitleFont';
import { useAppNavigationType } from '~/helpers/hooks/useAppNavigationType';
import { getSavedScrollAnchor, useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';
import { glideToStop } from '~/containers/MissionPage/Main/MissionModule/MemberMission/glide';
import { exploreArt } from '~/containers/MissionPage/Main/MissionModule/MemberMission/content';
import type { MemberMissionState } from '~/containers/MissionPage/Main/MissionModule/MemberMission/api';
import doneArt from '~/assets/missions/ch-xp.webp';
import ChapterPath from './ChapterPath';
import { missionArtPosition } from './ComicPanel';
import NextUp from './NextUp';
import MissionRow from './MissionRow';
import MissionStop from './MissionStop';
import { INK, SOFT, heading } from './styles';

// Missions that use a feature a new member opens in Explore Twinkle first
const NEEDS: Record<string, string> = {
  // it asks for a recommendation
  karma: 'posting',
  'system-prompt': 'companions',
  lumine: 'lumine'
};

// the missions this page last showed as done, so a new check lands once
const seen: { userId: number; done: number[] } = { userId: 0, done: [] };

export default function Main({
  currentMissionId,
  loading,
  missions,
  missionObj,
  myAttempts,
  userId
}: {
  currentMissionId: number;
  loading: boolean;
  missions: number[];
  missionObj: any;
  myAttempts: any;
  userId: number;
}) {
  useMissionTitleFont();
  const navigate = useNavigate();
  // coming from the chest of a mission they just finished
  const justFinished = Number(useLocation().state?.finished) || 0;
  const listRef = useRef<HTMLDivElement | null>(null);
  const wentBack = useAppNavigationType() === 'POP';
  // They come back to where they left the page, unless they just finished a
  // mission and pressed on. Read before this visit saves its own place.
  const [keepsPlace] = useState(() => {
    const saved = getSavedScrollAnchor('missions');
    if (!saved) return false;
    return wentBack || (!justFinished && saved.scrollTop > 0);
  });
  // it moves the page once a visit, and never after they start scrolling
  const glidedRef = useRef(keepsPlace);
  const [exploreAsked, setExploreAsked] = useState(false);
  const pageVisible = useViewContext((v) => v.state.pageVisible);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const loadMemberMission = useAppContext(
    (v) => v.requestHelpers.loadMemberMission
  );
  const lockedFeatures = useKeyContext((v) => v.myState.lockedFeatures);
  const lockedChapters = useKeyContext((v) => v.myState.lockedChapters);
  const isLocked = (mission: any) =>
    !!userId && !!lockedFeatures?.includes(NEEDS[mission.missionType]);
  const [loaded, setLoaded] = useState<{
    userId: number;
    explore: MemberMissionState;
  } | null>(null);
  const explore = loaded?.userId === userId ? loaded.explore : null;

  const all = missions.map((id) => missionObj[id]).filter(Boolean);
  // admins also get the hidden ones, kept apart from what members see
  const shown = all.filter((mission) => Number(mission.isHidden) !== 1);
  const hidden = all.filter((mission) => Number(mission.isHidden) === 1);
  // a chapter added after they finished Explore brings it back up
  const moreToExplore = !!explore?.chapters.some((one) => !one.completed);
  const isDone = (mission: any) =>
    isPassed(mission) && !(mission.missionType === 'explore' && moreToExplore);
  const finished = shown.filter(isDone);
  const left = shown.filter((mission) => !isDone(mission));
  const exploreShown = shown.some(
    (mission) => mission.missionType === 'explore'
  );
  // the first one not done yet: only opening a later one doesn't move them
  const playable = left.filter((mission) => !isLocked(mission));
  const next = playable[0] || left[0];
  const exploring = next?.missionType === 'explore';

  useEffect(() => {
    if (!userId || !exploreShown || !pageVisible) return;
    let gone = false;
    // without it, the panel still opens the mission
    loadMemberMission('explore')
      .then((state: MemberMissionState) => {
        if (!gone) setLoaded({ userId, explore: state });
      })
      .catch(() => undefined)
      .finally(() => !gone && setExploreAsked(true));
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, exploreShown, pageVisible]);

  const doneIds = finished.map((mission) => mission.id);
  const doneKey = doneIds.join();
  const [fresh, setFresh] = useState<number[]>([]);
  useEffect(() => {
    if (!userId || !shown.length) return;
    if (seen.userId === userId) {
      const added = doneIds.filter((id) => !seen.done.includes(id));
      if (added.length) setFresh(added);
    }
    seen.userId = userId;
    seen.done = doneIds;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneKey, userId, shown.length]);

  useScrollAnchorRestoration({
    anchorKey: 'missions',
    containerRef: listRef,
    initialScroll: { type: 'top' },
    // one move, not back to the old place and then on
    ignoreSavedAnchor: !keepsPlace,
    itemsReady: shown.length > 0
  });

  useEffect(() => {
    const stay = () => {
      glidedRef.current = true;
    };
    const inputs = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
    inputs.forEach((one) => window.addEventListener(one, stay, { capture: true, passive: true }));
    return () => inputs.forEach((one) => window.removeEventListener(one, stay, { capture: true }));
  }, []);

  // Explore's chapters can change which mission is next, so it waits for them
  const settled = !!userId && !!shown.length && !loading && (!exploreShown || exploreAsked);
  useEffect(() => {
    if (!settled || glidedRef.current) return;
    glidedRef.current = true;
    const now = listRef.current?.querySelector<HTMLElement>('[data-current-mission]');
    // the first mission is already at the top
    if (now?.previousElementSibling) glideToStop(now);
  }, [settled]);

  if (!missions.length) return loading ? <Loading /> : null;

  const chapters = explore?.chapters || [];
  const begun = chapters.some((chapter) => chapter.startedAt);
  const chapter =
    [...chapters]
      .filter((one) => one.startedAt && !one.completed && !one.blocked)
      .sort((a, b) => b.activeAt - a.activeAt)[0] ||
    chapters.find((one) => !one.completed && !one.blocked);

  return (
    <ErrorBoundary componentPath="Mission/Main">
      <div
        ref={listRef}
        className={css`
          max-width: 112rem;
          margin: 0 auto;
          padding: 2.8rem 3rem 6rem;
          color: ${INK};
          @media (max-width: ${mobileMaxWidth}) {
            padding: 1.6rem 1.2rem
              calc(var(--mobile-nav-total-height) + 4rem);
          }
        `}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '2rem',
            marginBottom: '1.5rem'
          }}
        >
          <h1
            className={css`
              margin: 0;
              font-size: 2.8rem;
              font-weight: bold;
              @media (max-width: ${mobileMaxWidth}) {
                font-size: 2.3rem;
              }
            `}
          >
            Missions
          </h1>
          {!!userId && (
            <span style={{ fontSize: '1.5rem', fontWeight: 600, color: SOFT }}>
              {finished.length} of {shown.length} missions done
            </span>
          )}
        </div>
        {!next && <div style={{ marginBottom: '2.4rem' }}>{renderNext()}</div>}
        <ol style={{ margin: 0, padding: 0, listStyle: 'none' }}>
          {shown.map((mission, index) => (
            <MissionStop
              key={mission.id}
              mission={mission}
              number={index + 1}
              state={isDone(mission) ? 'done' : mission === next ? 'now' : isLocked(mission) ? 'locked' : 'later'}
              opensAfter={lockedChapters?.[NEEDS[mission.missionType]] || ''}
              note={isDone(mission) ? finishedNote(mission) : isLocked(mission) ? '' : statusOf(mission)}
              isLast={index === shown.length - 1}
              isFresh={fresh.includes(mission.id) || mission.id === justFinished}
              onOpen={() =>
                isDone(mission) && mission.missionType === 'system-prompt'
                  ? navigate('/missions/system-prompt/workshop')
                  : !isDone(mission) && isLocked(mission)
                    ? navigate('/missions/explore')
                    : openMission(mission)
              }
            >
              {mission === next && renderNext()}
            </MissionStop>
          ))}
        </ol>
        {hidden.length > 0 && (
          <>
            <h2 className={heading}>Hidden (only admins see these)</h2>
            {hidden.map((mission) => (
              <MissionRow
                key={mission.id}
                mission={mission}
                note=""
                onOpen={() => openMission(mission)}
              />
            ))}
          </>
        )}
      </div>
    </ErrorBoundary>
  );

  function renderNext() {
    if (!next) {
      const workshop = finished.find(
        (mission) => mission.missionType === 'system-prompt'
      );
      if (!workshop) return null;
      return (
        <NextUp
          art={doneArt}
          name="Every mission, done!"
          line="You finished them all. The AI workshop stays open."
          button="Open the AI workshop"
          onGo={() => navigate('/missions/system-prompt/workshop')}
        />
      );
    }
    const reward = [
      next.xpReward ? `${addCommasToNumber(next.xpReward)} XP` : '',
      next.coinReward ? `${addCommasToNumber(next.coinReward)} Coins` : ''
    ]
      .filter(Boolean)
      .join(' and ');
    const footer = exploring && explore && (
      <ChapterPath
        explore={explore}
        nextKey={chapter?.key || ''}
        userId={userId}
        onOpen={(key) => navigate('/missions/explore', { state: { chapter: key } })}
      />
    );
    if (exploring && begun) {
      if (!chapter) {
        return (
          <NextUp
            art={returnMissionThumb('explore')}
            artPosition={missionArtPosition('explore')}
            name={next.title}
            line="Every chapter is done."
            button="Finish the mission"
            footer={footer}
            onGo={() => openMission(next)}
          />
        );
      }
      return (
        <NextUp
          art={exploreArt(chapter.key)}
          name={next.title}
          line={`Chapter ${chapters.indexOf(chapter) + 1}: ${chapter.title}. ${chapter.intro || ''}`}
          button={chapter.startedAt ? 'Continue' : 'Start'}
          footer={footer}
          mission={next}
          onGo={() =>
            navigate('/missions/explore', { state: { chapter: chapter.key } })
          }
        />
      );
    }
    return (
      <NextUp
        art={returnMissionThumb(next.missionType)}
        artPosition={missionArtPosition(next.missionType)}
        name={next.title}
        line={
          exploring && explore?.lockedFeatures.length
            ? 'Each chapter opens a new part of the site.'
            : next.subtitle
        }
        detail={reward}
        button={
          !userId ? 'Sign up to play' : statusOf(next) ? 'Continue' : 'Start'
        }
        mission={userId ? next : null}
        footer={footer}
        onGo={() => openMission(next)}
      />
    );
  }

  function openMission(mission: any) {
    if (!userId) return onOpenSigninModal();
    navigate(`/missions/${mission.missionType}`);
  }

  function isPassed(mission: any) {
    return mission.isMultiMission
      ? checkMultiMissionPassStatus({ mission, myAttempts }).passed
      : myAttempts[mission.id]?.status === 'pass';
  }

  function statusOf(mission: any) {
    if (mission.isMultiMission) {
      const { numTasks, numPassedTasks } = checkMultiMissionPassStatus({
        mission,
        myAttempts
      });
      return numPassedTasks ? `${numPassedTasks} of ${numTasks} done` : '';
    }
    const status = myAttempts[mission.id]?.status;
    if (status === 'fail') return 'Try again';
    if (status === 'pending') return 'Waiting for review';
    // opening a mission with chapters isn't starting it: the server says so
    const started = mission.started ?? mission.id === currentMissionId;
    return started || (mission.missionType === 'explore' && begun) ? 'In progress' : '';
  }

  function finishedNote(mission: any) {
    if (mission.missionType === 'system-prompt') return 'Open workshop';
    if (mission.repeatable) return 'Play again';
    return '';
  }
}
