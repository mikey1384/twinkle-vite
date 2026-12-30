import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import FillBar from '~/containers/App/WelcomeTour/FillBar';
import TaskComplete from '../components/TaskComplete';
import BasicsPage from './BasicsPage';
import ExploreChapter from './ExploreChapter';
import { StepWon } from './FinishStep';
import { taskDone } from './Tasks';
import KarmaStep, { KARMA_STEPS } from './KarmaStep';
import MakerCard from './MakerCard';
import LumineStep from './LumineStep';
import { glideToCard, holdCard } from './glide';
import { BASICS_PAGES, LUMINE_STEPS, exploreArt } from './content';
import { body, card, cardHead, cardTitle, startLabel, sub } from './styles';
import type { Chapter, MakerAction, MemberMissionState } from './api';
import { missionError } from './missionError';

const announcement = css`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
`;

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
  const loadMakerMission = useAppContext((v) => v.requestHelpers.loadMakerMission);
  const lookAtMakerApp = useAppContext((v) => v.requestHelpers.lookAtMakerApp);
  const submitMakerGoal = useAppContext((v) => v.requestHelpers.submitMakerGoal);
  const chooseMakerPush = useAppContext((v) => v.requestHelpers.chooseMakerPush);
  const checkMakerApp = useAppContext((v) => v.requestHelpers.checkMakerApp);
  const claimMakerRewards = useAppContext((v) => v.requestHelpers.claimMakerRewards);
  const startMemberChapter = useAppContext((v) => v.requestHelpers.startMemberChapter);
  const finishMemberChapter = useAppContext((v) => v.requestHelpers.finishMemberChapter);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const [state, setState] = useState<MemberMissionState | null>(null);
  const [openKey, setOpenKey] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [tries, setTries] = useState(0);
  // the one they beat just now, and what it paid
  const [won, setWon] = useState<{ key: string; xp: number; coins: number } | null>(null);
  const maker = state?.maker;
  const revision = useRef(0);
  const busyRef = useRef(false);
  const openKeyRef = useRef('');
  openKeyRef.current = openKey;
  // the card being opened, and where its heading was on the screen
  const openingRef = useRef<{ key: string; top?: number } | null>(null);

  // The card opens first, then the page glides to it: gliding to a closed card
  // jolts when it unfolds.
  useLayoutEffect(() => {
    const opening = openingRef.current;
    if (!opening || opening.key !== openKey) return;
    openingRef.current = null;
    const el = document.getElementById(`chapter-${opening.key}`);
    if (!el) return;
    // the card that closed above it must not pull it away
    if (opening.top !== undefined) holdCard(el, opening.top);
    glideToCard(el, opening.top === undefined);
  });

  useEffect(() => {
    if (!userId || !pageVisible || busyRef.current) return;
    let gone = false;
    const version = ++revision.current;
    const load = type === 'lumine' ? loadMakerMission().then(({ mission }: { mission: MemberMissionState }) => mission) : loadMemberMission(type);
    load
      .then((data: MemberMissionState) => {
        if (gone || version !== revision.current) return;
        apply(data);
        setError('');
        // a step that waits again (its app is gone) gives way to the open one
        const wanted = data.chapters.find((one) => one.key === wantedRef.current && !one.blocked &&
          (!data.maker || (data.maker.state === 'ready' && one.key !== 'plan' && one.key !== 'ship' &&
            !data.maker.look?.passed.some((step) => step.key === one.key))));
        wantedRef.current = '';
        // once only: coming back later opens the chapter they were on
        if (arrival?.chapter) navigate(`${pathname}${search}`, { replace: true, state: { ...arrival, chapter: undefined } });
        if (wanted) {
          void toggle(wanted, false, true);
          return;
        }
        const next = data.chapters.some((one) => one.key === openKeyRef.current && !one.blocked) ? openKeyRef.current : latest(data);
        const tasks = data.chapters.find((one) => one.key === next && !one.completed)?.tasks;
        // back from the last task: show them the button that pays
        if (tasks?.length && tasks.every(taskDone)) openingRef.current = { key: next };
        setOpenKey(next);
      })
      .catch((e: any) => !gone && version === revision.current && setError(missionError(e, 'This page didn’t load. Please try again.')));
    return () => {
      gone = true;
    };
    // coming back from a chapter's feature shows what it earned
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, type, pageVisible, tries]);

  useEffect(() => {
    const pending = maker?.state === 'looking' || maker?.check.state === 'checking' || maker?.goal?.state === 'judging';
    if (!pageVisible || busy || error || !pending) return;
    let gone = false;
    const version = revision.current;
    const timer = window.setTimeout(async () => {
      try {
        const data = await loadMakerMission();
        if (!gone && revision.current === version) setState(data.mission);
      } catch (e) {
        if (!gone && revision.current === version) setError(missionError(e, 'We couldn’t load your progress. Please refresh.'));
      }
    }, 3000);
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageVisible, busy, error, maker]);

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
  const chapters = maker
    ? state.chapters.filter((chapter) => chapter.key !== 'plan' && chapter.key !== 'ship')
    : state.chapters;
  const showMakerSteps = maker?.state === 'ready' && !maker.proven;
  const credited = new Set(maker?.look?.passed.map((step) => step.key));
  if (maker?.check.state === 'met') credited.add('ship');
  const doneCount = state.chapters.filter((chapter) => chapter.completed || credited.has(chapter.key)).length;
  const allDone = state.chapters.every((chapter) => chapter.completed);
  const nextKey = maker ? undefined : latest(state) || state.chapters.find((chapter) => !chapter.completed && !chapter.blocked)?.key;

  return (
    <ErrorBoundary componentPath="MissionModule/MemberMission">
      <div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <p style={{ flex: 'none', margin: 0, fontSize: '1.6rem', fontWeight: 'bold', color: SOFT }}>
            {doneCount} of {state.chapters.length} done
          </p>
          <FillBar label="Mission progress" value={doneCount} max={state.chapters.length} color="#1c8a35" />
          {allDone && passed && (
            <Button color="theme" variant="solid" onClick={() => navigate('/missions')}>
              See more missions
            </Button>
          )}
        </div>
        <div role="status" className={announcement}>
          {showMakerSteps && maker.goal?.state !== 'judging' && maker.chosen === null && `Your app is at the ${maker.look?.stage} stage. Pick your next push.`}
          {showMakerSteps && maker.goal?.state !== 'judging' && maker.chosen !== null && maker.check.state === 'none' &&
            `You picked ${maker.pushes[maker.chosen]?.title}. ${maker.check.published ? 'Your app is ready to check.' : 'Publish a new version first.'}`}
        </div>
        {maker && (
          <MakerCard key={maker.app.id} maker={maker} chapters={state.chapters} busy={!!busy} onAction={act} />
        )}
        {error && (
          <div role="status" style={{ fontSize: '1.6rem', padding: '1rem' }}>
            {error} <Button disabled={!!busy} onClick={retry}>Refresh</Button>
          </div>
        )}
        {showMakerSteps && <h3 className={cardTitle} style={{ margin: '2rem 0 0.6rem' }}>Today’s steps</h3>}
        {showMakerSteps && chapters.some((one) => !one.completed && !credited.has(one.key)) &&
          <p style={{ fontSize: '1.6rem' }}>Do these in any order.{maker.check.state !== 'met' && ' You can work on your push any time.'}</p>}
        {(!maker || showMakerSteps) && chapters.map((chapter, index) => {
          const earned = credited.has(chapter.key) && !chapter.completed;
          const open = !earned && openKey === chapter.key && !!chapter.startedAt && !chapter.blocked;
          return (
            <section key={chapter.key} id={`chapter-${chapter.key}`} className={`${card} ${open ? 'open' : ''}`}>
              {type === 'explore' && open && <img className={art} src={exploreArt(chapter.key)} alt="" />}
              <button
                type="button"
                className={cardHead}
                disabled={earned || !!chapter.blocked || !!busy}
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
                  <span className={sub}>{earned ? 'Done' : line(chapter)}</span>
                </span>
                {chapter.key === nextKey && !open ? (
                  <span className={startLabel}>{chapter.startedAt ? 'Continue' : 'Start'}</span>
                ) : (
                  <Icon
                    icon={chapter.completed || earned ? 'check-circle' : chapter.blocked ? 'lock' : open ? 'chevron-up' : 'chevron-down'}
                    style={{ fontSize: '2rem', color: chapter.completed || earned ? '#1c8a35' : SOFT }}
                  />
                )}
              </button>
              {open && (
                <div className={body}>
                  {won?.key === chapter.key && <StepWon xp={won.xp} coins={won.coins} last={allDone} name={type === 'explore' ? 'Chapter' : 'Step'} />}
                  {!known(chapter) ? (
                    // newer than this open page
                    <p style={{ margin: 0 }}>This one is new. Reload the page to open it.</p>
                  ) : type === 'basics' ? (
                    <BasicsPage chapter={chapter} busy={busy === chapter.key} onFinish={(a) => finish(chapter, a)} />
                  ) : type === 'explore' ? (
                    <ExploreChapter chapter={chapter} justWon={won?.key === chapter.key} busy={busy === chapter.key} onFinish={(a) => finish(chapter, a)} />
                  ) : type === 'karma' ? (
                    <KarmaStep
                      key={chapter.completed ? 'done' : 'open'}
                      chapter={chapter}
                      justWon={won?.key === chapter.key}
                      karma={state.karma!}
                      busy={busy === chapter.key}
                      onRefresh={() => loadMemberMission(type).then(apply).catch(() => undefined)}
                      onFinish={(a) => finish(chapter, a)}
                    />
                  ) : (
                    <LumineStep onMaker={act} chapter={chapter} mission={state} busy={busy === chapter.key} onFinish={(a) => finish(chapter, a)} />
                  )}
                  {!maker && chapter.completed && state.chapters[index + 1] && !state.chapters[index + 1].completed && !state.chapters[index + 1].blocked && (
                    // the same blue for everyone, on the side "next" is
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.4rem' }}>
                      <Button
                        color="logoBlue"
                        variant="solid"
                        size="lg"
                        trailingIcon="arrow-right"
                        onClick={() => toggle(state.chapters[index + 1], false)}
                      >
                        Next: {state.chapters[index + 1].title}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
        <TaskComplete
          style={{ marginTop: '1.5rem' }}
          taskId={mission.id}
          allTasksComplete={allDone}
          passMessage="You finished every one."
        />
      </div>
    </ErrorBoundary>
  );

  async function act(action: MakerAction) {
    setError('');
    const result = await run('maker', () => {
      switch (action.type) {
        case 'look': return lookAtMakerApp({ buildId: action.buildId, wrong: action.wrong });
        case 'goal': return submitMakerGoal(action.goal);
        case 'choose': return chooseMakerPush(action.index);
        case 'check': return checkMakerApp({ note: action.note });
        case 'claim': return claimMakerRewards();
        case 'refresh': return loadMakerMission();
      }
    });
    if (!result.data) {
      setError(result.error);
      return false;
    }
    if (action.type === 'claim') updateRewards(result.data);
    if (action.type === 'look') setOpenKey('');
    apply(result.data.mission);
    return true;
  }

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

  function show(key: string, arriving: boolean) {
    const top = document.getElementById(`chapter-${key}`)?.getBoundingClientRect().top;
    openingRef.current = { key, top: arriving ? undefined : top };
    if (won && won.key !== key) setWon(null);
    setOpenKey(key);
  }

  async function toggle(chapter: Chapter, open: boolean, arriving = false) {
    if (open) {
      setWon(null);
      return setOpenKey('');
    }
    if (chapter.completed) return show(chapter.key, arriving);
    const result = await run(chapter.key, () => startMemberChapter({ missionType: type, key: chapter.key }));
    if (result.data) {
      apply(result.data);
      show(chapter.key, arriving);
    }
    setError(result.error);
  }

  async function finish(chapter: Chapter, answer: any) {
    const result = await run(chapter.key, () => finishMemberChapter({ missionType: type, key: chapter.key, answer }));
    if (!result.data) {
      // the server's count is newer than this page's
      if (maker) retry();
      else if (type !== 'basics') loadMemberMission(type).then(apply).catch(() => undefined);
      return { error: result.error, wrong: result.wrong, hints: result.hints, odd: result.odd, tasks: result.tasks };
    }
    const next = result.data.mission;
    updateRewards(result.data);
    // Computer Basics has its own scene
    if (type !== 'basics') setWon({ key: chapter.key, xp: chapter.xp, coins: chapter.coins });
    apply(next);
    return { error: '' };
  }

  function updateRewards(data: any) {
    const { newXpAndRank, newCoins } = data;
    if (newXpAndRank?.xp) {
      onSetUserState({ userId, newState: { twinkleXP: newXpAndRank.xp, rank: newXpAndRank.rank } });
    }
    if (typeof newCoins === 'number') onSetUserState({ userId, newState: { twinkleCoins: newCoins } });
  }

  async function run(key: string, request: () => Promise<any>) {
    if (busyRef.current) return { data: null, error: '' };
    revision.current++;
    busyRef.current = true;
    setBusy(key);
    try {
      return { data: await request(), error: '' };
    } catch (e: any) {
      return { data: null, error: missionError(e, 'That didn’t work. Please try again.'), wrong: e?.wrong, hints: e?.hints, odd: e?.odd, tasks: e?.tasks };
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
