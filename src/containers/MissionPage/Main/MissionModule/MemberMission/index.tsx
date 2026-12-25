import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useLocation, useNavigate } from 'react-router-dom';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import Button from '~/components/Button';
import { mobileMaxWidth } from '~/constants/css';
import { SOFT } from '~/containers/Mission/Main/styles';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { useAppContext, useKeyContext, useMissionContext, useViewContext } from '~/contexts';
import { useMissionTitleFont } from '~/helpers/hooks/useMissionTitleFont';
import TaskComplete from '../components/TaskComplete';
import BasicsPage from './BasicsPage';
import ExploreChapter from './ExploreChapter';
import KarmaStep, { KARMA_STEPS } from './KarmaStep';
import LumineStep from './LumineStep';
import { BASICS_PAGES, LUMINE_STEPS, exploreArt } from './content';
import { body, card, cardHead, cardTitle, startLabel, sub } from './styles';
import type { Chapter, MemberMissionState } from './api';
import { missionError } from './missionError';

const art = css`
  display: block;
  width: 100%;
  aspect-ratio: 3 / 1;
  object-fit: cover;
  @media (max-width: ${mobileMaxWidth}) {
    aspect-ratio: 12 / 5;
    object-position: 100% 50%;
  }
`;

const smallArt = css`
  width: 13rem;
  height: 7.4rem;
  flex-shrink: 0;
  object-fit: cover;
  object-position: 75% 50%;
  border-radius: 6px;
  @media (max-width: ${mobileMaxWidth}) {
    width: 8.4rem;
    height: 6rem;
  }
`;

// Computer Basics, Explore Twinkle, Good Karma and the deep Lumine mission: chapters in one
// magazine-style list. The server deals, checks and pays every one.
export default function MemberMission({ mission }: { mission: any }) {
  useMissionTitleFont();
  const { pathname, search, state: arrival } = useLocation();
  const navigate = useNavigate();
  // the missions page can point at one chapter
  const wantedRef = useRef<string>(arrival?.chapter || '');
  const type = mission.missionType as MemberMissionState['missionType'];
  const userId = useKeyContext((v) => v.myState.userId);
  const passed = useMissionContext((v) => v.state.myAttempts[mission.id]?.status === 'pass');
  const pageVisible = useViewContext((v) => v.state.pageVisible);
  const loadMemberMission = useAppContext((v) => v.requestHelpers.loadMemberMission);
  const startMemberChapter = useAppContext((v) => v.requestHelpers.startMemberChapter);
  const finishMemberChapter = useAppContext((v) => v.requestHelpers.finishMemberChapter);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const [state, setState] = useState<MemberMissionState | null>(null);
  const [openKey, setOpenKey] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [tries, setTries] = useState(0);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!userId || !pageVisible || busyRef.current) return;
    let gone = false;
    loadMemberMission(type)
      .then((data: MemberMissionState) => {
        if (gone) return;
        apply(data);
        setError('');
        // a step that waits again (its app is gone) gives way to the open one
        const wanted = data.chapters.find((one) => one.key === wantedRef.current && !one.blocked);
        wantedRef.current = '';
        // once only: coming back later opens the chapter they were on
        if (arrival?.chapter) navigate(`${pathname}${search}`, { replace: true, state: { ...arrival, chapter: undefined } });
        if (wanted) {
          void toggle(wanted, false);
          setTimeout(() => document.getElementById(`chapter-${wanted.key}`)?.scrollIntoView({ block: 'start' }), 100);
          return;
        }
        setOpenKey((key) => (data.chapters.some((one) => one.key === key && !one.blocked) ? key : latest(data)));
      })
      .catch((e: any) => !gone && setError(missionError(e, 'This page didn’t load. Please try again.')));
    return () => {
      gone = true;
    };
    // coming back from a chapter's feature shows what it earned
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, type, pageVisible, tries]);

  // a page that couldn't load tries again when they come back to it
  const stuck = !!error && !state;
  function retry() {
    // back to the loading picture, so the button never looks dead
    setError('');
    setTries((n) => n + 1);
  }
  useEffect(() => {
    if (!stuck) return;
    window.addEventListener('focus', retry);
    return () => window.removeEventListener('focus', retry);
  }, [stuck]);

  const known = (chapter: Chapter) =>
    type === 'basics' ? !!BASICS_PAGES[chapter.key] : type === 'lumine' ? !!LUMINE_STEPS[chapter.key] : type === 'karma' ? KARMA_STEPS.includes(chapter.key) && !!state?.karma : true;
  if (stuck) {
    return (
      <div role="alert" style={{ padding: '3rem 2rem', textAlign: 'center' }}>
        <p style={{ margin: '0 0 1.6rem', fontSize: '1.7rem' }}>{error}</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '1rem' }}>
          <Button color="theme" variant="solid" onClick={retry}>
            Try again
          </Button>
          <Button color="theme" variant="soft" onClick={() => navigate('/missions')}>
            See my missions
          </Button>
        </div>
      </div>
    );
  }
  if (!state) return <Loading />;
  const doneCount = state.chapters.filter((chapter) => chapter.completed).length;
  const allDone = doneCount === state.chapters.length;
  const nextKey = latest(state) || state.chapters.find((chapter) => !chapter.completed && !chapter.blocked)?.key;

  return (
    <ErrorBoundary componentPath="MissionModule/MemberMission">
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <p style={{ margin: 0, fontSize: '1.6rem', fontWeight: 'bold', color: SOFT }}>
            {doneCount} of {state.chapters.length} done
          </p>
          {allDone && passed && (
            <Button color="theme" variant="solid" onClick={() => navigate('/missions')}>
              See more missions
            </Button>
          )}
        </div>
        {state.chapters.map((chapter, index) => {
          const open = openKey === chapter.key && !!chapter.startedAt && !chapter.blocked;
          return (
            <section key={chapter.key} id={`chapter-${chapter.key}`} className={`${card} ${open ? 'open' : ''}`}>
              {type === 'explore' && open && <img className={art} src={exploreArt(chapter.key)} alt="" />}
              <button
                type="button"
                className={cardHead}
                disabled={!!chapter.blocked || !!busy}
                aria-expanded={open}
                onClick={() => toggle(chapter, open)}
              >
                {type !== 'explore' ? (
                  <span className={cardTitle} style={{ color: chapter.blocked ? SOFT : '#d5361f', minWidth: '2.2rem' }}>
                    {index + 1}
                  </span>
                ) : (
                  !open && (
                    <img
                      className={smallArt}
                      src={exploreArt(chapter.key)}
                      alt=""
                      loading="lazy"
                      style={chapter.blocked ? { filter: 'grayscale(1)', opacity: 0.55 } : undefined}
                    />
                  )
                )}
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className={cardTitle} style={chapter.blocked ? { color: SOFT } : undefined}>{chapter.title}</span>
                  <span className={sub}>{line(chapter)}</span>
                </span>
                {chapter.key === nextKey && !open ? (
                  <span className={startLabel}>{chapter.startedAt ? 'Continue' : 'Start'}</span>
                ) : (
                  <Icon
                    icon={chapter.completed ? 'check-circle' : chapter.blocked ? 'lock' : open ? 'chevron-up' : 'chevron-down'}
                    style={{ fontSize: '2rem', color: chapter.completed ? '#1c8a35' : SOFT }}
                  />
                )}
              </button>
              {open && (
                <div className={body}>
                  {!known(chapter) ? (
                    // newer than this open page
                    <p style={{ margin: 0 }}>This one is new. Reload the page to open it.</p>
                  ) : type === 'basics' ? (
                    <BasicsPage chapter={chapter} busy={busy === chapter.key} onFinish={(a) => finish(chapter, a)} />
                  ) : type === 'explore' ? (
                    <ExploreChapter chapter={chapter} busy={busy === chapter.key} onFinish={(a) => finish(chapter, a)} />
                  ) : type === 'karma' ? (
                    <KarmaStep
                      key={chapter.completed ? 'done' : 'open'}
                      chapter={chapter}
                      karma={state.karma!}
                      busy={busy === chapter.key}
                      onRefresh={() => loadMemberMission(type).then(apply).catch(() => undefined)}
                      onFinish={(a) => finish(chapter, a)}
                    />
                  ) : (
                    <LumineStep chapter={chapter} mission={state} busy={busy === chapter.key} onFinish={(a) => finish(chapter, a)} />
                  )}
                  {chapter.completed && state.chapters[index + 1] && !state.chapters[index + 1].completed && !state.chapters[index + 1].blocked && (
                    <Button
                      style={{ marginTop: '1.4rem' }}
                      color="theme"
                      variant="solid"
                      onClick={() => toggle(state.chapters[index + 1], false)}
                    >
                      Next: {state.chapters[index + 1].title}
                    </Button>
                  )}
                </div>
              )}
            </section>
          );
        })}
        {error && (
          <p role="alert" style={{ fontSize: '1.6rem', color: '#b3261e', padding: '0 1.2rem' }}>
            {error}
          </p>
        )}
        <TaskComplete
          style={{ marginTop: '1.5rem' }}
          taskId={mission.id}
          allTasksComplete={allDone}
          passMessage="You finished every one."
        />
      </div>
    </ErrorBoundary>
  );

  function line(chapter: Chapter) {
    if (chapter.completed) return 'Done';
    if (chapter.blocked) return chapter.blocked;
    const { xp, coins } = chapter;
    const pays = [xp ? `${addCommasToNumber(xp)} XP` : '', coins ? `${addCommasToNumber(coins)} Coins` : ''].filter(Boolean).join(' and ');
    const opens = type === 'explore' && chapter.feature && state?.lockedFeatures.includes(chapter.feature) && chapter.opens ? `Opens ${chapter.opens}` : '';
    return [opens, pays].filter(Boolean).join('. ') || (chapter.startedAt ? 'In progress' : 'Ready to start');
  }

  function apply(data: MemberMissionState) {
    setState(data);
    onSetUserState({
      userId,
      newState: {
        lockedFeatures: data.lockedFeatures.length ? data.lockedFeatures : undefined,
        nextMission: data.lockedFeatures.length ? 'explore' : null
      }
    });
  }

  async function toggle(chapter: Chapter, open: boolean) {
    if (open) return setOpenKey('');
    if (chapter.completed) return setOpenKey(chapter.key);
    const result = await run(chapter.key, () => startMemberChapter({ missionType: type, key: chapter.key }));
    if (result.data) {
      apply(result.data);
      setOpenKey(chapter.key);
    }
    setError(result.error);
  }

  async function finish(chapter: Chapter, answer: any) {
    const result = await run(chapter.key, () => finishMemberChapter({ missionType: type, key: chapter.key, answer }));
    if (!result.data) {
      // the server's count is newer than this page's
      if (type !== 'basics') loadMemberMission(type).then(apply).catch(() => undefined);
      return { error: result.error, wrong: result.wrong };
    }
    const { mission: next, newXpAndRank, newCoins } = result.data;
    if (newXpAndRank?.xp) {
      onSetUserState({ userId, newState: { twinkleXP: newXpAndRank.xp, rank: newXpAndRank.rank } });
    }
    if (newCoins) onSetUserState({ userId, newState: { twinkleCoins: newCoins } });
    apply(next);
    return { error: '' };
  }

  async function run(key: string, request: () => Promise<any>) {
    if (busyRef.current) return { data: null, error: '' };
    busyRef.current = true;
    setBusy(key);
    try {
      return { data: await request(), error: '' };
    } catch (e: any) {
      return { data: null, error: missionError(e, 'That didn’t work. Please try again.'), wrong: e?.wrong };
    } finally {
      busyRef.current = false;
      setBusy('');
    }
  }
}

function latest(data: MemberMissionState) {
  return [...data.chapters]
    .filter((chapter) => chapter.startedAt && !chapter.completed && !chapter.blocked)
    .sort((a, b) => b.activeAt - a.activeAt)[0]?.key || '';
}
