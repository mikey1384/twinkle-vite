import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import ErrorBoundary from '~/components/ErrorBoundary';
import Loading from '~/components/Loading';
import { mobileMaxWidth } from '~/constants/css';
import { returnMissionThumb } from '~/constants/defaultValues';
import { useAppContext, useViewContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { checkMultiMissionPassStatus } from '~/helpers/userDataHelpers';
import { useMissionTitleFont } from '~/helpers/hooks/useMissionTitleFont';
import { useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';
import { exploreArt } from '~/containers/MissionPage/Main/MissionModule/MemberMission/content';
import type { MemberMissionState } from '~/containers/MissionPage/Main/MissionModule/MemberMission/api';
import doneArt from '~/assets/missions/ch-xp.webp';
import ChapterPath from './ChapterPath';
import { missionArtPosition } from './ComicPanel';
import NextUp from './NextUp';
import { MissionCard, MissionRow } from './MissionCard';
import { INK, SOFT, heading } from './styles';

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
  const listRef = useRef<HTMLDivElement | null>(null);
  const pageVisible = useViewContext((v) => v.state.pageVisible);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const loadMemberMission = useAppContext(
    (v) => v.requestHelpers.loadMemberMission
  );
  const [loaded, setLoaded] = useState<{
    userId: number;
    explore: MemberMissionState;
  } | null>(null);
  const explore = loaded?.userId === userId ? loaded.explore : null;

  const all = missions.map((id) => missionObj[id]).filter(Boolean);
  // admins also get the hidden ones, kept apart from what members see
  const shown = all.filter((mission) => Number(mission.isHidden) !== 1);
  const hidden = all.filter((mission) => Number(mission.isHidden) === 1);
  const finished = shown.filter(isPassed);
  // a chapter added after they finished Explore brings it back up
  const moreToExplore = !!explore?.chapters.some((one) => !one.completed);
  const left = shown.filter(
    (mission) =>
      !isPassed(mission) ||
      (mission.missionType === 'explore' && moreToExplore)
  );
  const exploreShown = shown.some(
    (mission) => mission.missionType === 'explore'
  );
  const next =
    left.find((mission) => mission.missionType === 'explore') ||
    left.find((mission) => mission.id === currentMissionId) ||
    left[0];
  const exploring = next?.missionType === 'explore';

  useEffect(() => {
    if (!userId || !exploreShown || !pageVisible) return;
    let gone = false;
    // without it, the panel still opens the mission
    loadMemberMission('explore')
      .then((state: MemberMissionState) => {
        if (!gone) setLoaded({ userId, explore: state });
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, exploreShown, pageVisible]);

  useScrollAnchorRestoration({
    anchorKey: 'missions',
    containerRef: listRef,
    initialScroll: { type: 'top' },
    itemsReady: shown.length > 0
  });

  if (!missions.length) return loading ? <Loading /> : null;

  const chapters = explore?.chapters || [];
  const begun = chapters.some((chapter) => chapter.startedAt);
  const chapter =
    [...chapters]
      .filter((one) => one.startedAt && !one.completed && !one.blocked)
      .sort((a, b) => b.activeAt - a.activeAt)[0] ||
    chapters.find((one) => !one.completed && !one.blocked);
  const finishedRows = finished.filter((mission) => !left.includes(mission));
  const others = left.filter((mission) => mission !== next);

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
              {finished.length} of {shown.length} finished
            </span>
          )}
        </div>
        {renderNext()}
        {exploring && explore && (
          <ChapterPath
            explore={explore}
            nextKey={chapter?.key || ''}
            userId={userId}
            onOpen={(key) => navigate('/missions/explore', { state: { chapter: key } })}
          />
        )}
        {others.length > 0 && (
          <>
            <h2 className={heading}>More missions</h2>
            <div
              className={css`
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 2rem;
                @media (max-width: ${mobileMaxWidth}) {
                  grid-template-columns: minmax(0, 1fr);
                  gap: 1rem;
                }
              `}
            >
              {others.map((mission) => (
                <MissionCard
                  key={mission.id}
                  mission={mission}
                  status={statusOf(mission)}
                  onOpen={() => open(mission)}
                />
              ))}
            </div>
          </>
        )}
        {finishedRows.length > 0 && (
          <>
            <h2 className={heading}>Finished</h2>
            {finishedRows.map((mission) => (
              <MissionRow
                key={mission.id}
                mission={mission}
                note={finishedNote(mission)}
                onOpen={() =>
                  mission.missionType === 'system-prompt'
                    ? navigate('/missions/system-prompt/workshop')
                    : open(mission)
                }
              />
            ))}
          </>
        )}
        {hidden.length > 0 && (
          <>
            <h2 className={heading}>Hidden (only admins see these)</h2>
            {hidden.map((mission) => (
              <MissionRow
                key={mission.id}
                mission={mission}
                note=""
                onOpen={() => open(mission)}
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
    if (exploring && begun) {
      if (!chapter) {
        return (
          <NextUp
            art={returnMissionThumb('explore')}
            artPosition={missionArtPosition('explore')}
            name={next.title}
            line="Every chapter is done."
            button="Finish the mission"
            onGo={() => open(next)}
          />
        );
      }
      const { opens, intro = '' } = chapter;
      const opensSomething =
        !!opens &&
        !!chapter.feature &&
        explore!.lockedFeatures.includes(chapter.feature);
      return (
        <NextUp
          art={exploreArt(chapter.key)}
          name={chapter.title}
          line={opensSomething ? `Opens: ${opens}` : intro}
          detail={`Explore Twinkle, chapter ${chapters.indexOf(chapter) + 1} of ${chapters.length}`}
          button={chapter.startedAt ? 'Continue' : 'Start'}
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
        onGo={() => open(next)}
      />
    );
  }

  function open(mission: any) {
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
    return mission.id === currentMissionId ? 'In progress' : '';
  }

  function finishedNote(mission: any) {
    if (mission.missionType === 'system-prompt') return 'Open workshop';
    if (mission.repeatable) return 'Play again';
    return mission.xpReward ? `+${addCommasToNumber(mission.xpReward)} XP` : '';
  }
}
