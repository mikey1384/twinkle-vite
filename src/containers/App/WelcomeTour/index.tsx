import { trackEvent } from '~/helpers/analytics';
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { CIEL_TWINKLE_ID, ZERO_TWINKLE_ID } from '~/constants/defaultValues';
import { LOADED_BUILD_RUNTIME_SESSION_SELECTOR } from '~/constants/appShell';
import {
  getAssistantDock,
  openAssistantDock,
  subscribeAssistantDock
} from '~/containers/App/AssistantDock/dockState';
import { saveHomeCallAssistant } from '~/helpers/aiVoiceCall';
import { lockedFeatureAt, saveMissionGuide } from '~/helpers/featureGates';
import { cancelScrollAnchorRestores } from '~/helpers/scrollAnchorRestorationCoordinator';
import Greeter from './Greeter';
import { countPromoStep } from '~/helpers/promoFunnel';
import TourPanel, { TourPill } from './TourPanel';
import LetterBar, { useLetters } from './LetterBar';
import {
  clampWelcomeStopIndex,
  isBuildEditorPath,
  isWelcomeBlockedSurface,
  lumineStopFor,
  missionGuideStops,
  missionStopReached,
  newWelcomeRunKey,
  newerWelcomeTourState,
  nextMissionStop,
  orderWelcomeStops,
  projectOpenNavState,
  resolveWelcomeStopIndex,
  stopMarks,
  topicTourData,
  topicTourIndex,
  welcomeBannerReady,
  welcomeGreetingLine,
  welcomeTourResumeKey,
  type TopicTour,
  type WelcomeTourData,
  type WelcomeTourGuide,
  type WelcomeTourProject,
  type WelcomeTourServerState,
  type WelcomeTourSource,
  type WelcomeTourStop,
  letterHint
} from './rules';
import {
  welcomeFocusSurfaces,
  welcomeMedia,
  welcomeTourOpenRequest,
  welcomeTourProgress,
  reportWelcomeMedia,
  startWelcomeTour
} from './store';
import { GUIDE_COLOR, GUIDE_NAME, spotlightClass } from './styles';

type Mode = 'idle' | 'banner' | 'picker' | 'tour';
type StepEvent = 'start' | 'stop' | 'skip' | 'finish' | 'decline';

// The welcome greeter and guided tour (Mikey 11-25; twinkle-api
// helpers/welcomeTour). The server says whether the banner shows (once per
// member, ever) and holds every word; this host decides WHEN: never over a
// running game or app, the Build editor, an Arena sitting or an open modal,
// and on an XP video page never while the video plays.
//
// Progress is the server's (review 11-26): each "Start the tour" is a run,
// every step of it is sent in order (one at a time) with the run id and a
// step number, and the server keeps only the newest step of the current
// run. Resuming reads the server's state from the writer after this tab's
// own steps have landed; what this tab last saw confirmed is tagged with the
// account, so another account on the same tab never resumes from it.
export default function WelcomeTourHost() {
  const userId = Number(useKeyContext((v) => v.myState.userId) || 0);
  const loadWelcomeTour = useAppContext((v) => v.requestHelpers.loadWelcomeTour);
  const updateWelcomeTourState = useAppContext((v) => v.requestHelpers.updateWelcomeTourState);
  const pressSponsoredHelp = useAppContext((v) => v.requestHelpers.pressSponsoredHelp);
  const startWelcomeTourBuild = useAppContext((v) => v.requestHelpers.startWelcomeTourBuild);
  const loadMemberMission = useAppContext((v) => v.requestHelpers.loadMemberMission);
  const loadDMChannel = useAppContext((v) => v.requestHelpers.loadDMChannel);
  const onOpenNewChatTab = useChatContext((v) => v.actions.onOpenNewChatTab);
  const onUpdateSelectedChannelId = useChatContext((v) => v.actions.onUpdateSelectedChannelId);
  const myUsername = useKeyContext((v) => v.myState.username);
  const myPicture = useKeyContext((v) => v.myState.profilePicUrl);
  const location = useLocation();
  const navigate = useNavigate();
  const [data, setData] = useState<WelcomeTourData | null>(null);
  const [mode, setMode] = useState<Mode>('idle');
  const [guide, setGuide] = useState<WelcomeTourGuide>('zero');
  // a one-feature tour is open (rules.ts TopicTour); null: the welcome tour
  const [topic, setTopic] = useState<(TopicTour & { key: string }) | null>(null);
  // the same, for steps sent in the same moment a tour is switched
  const topicKeyRef = useRef('');
  // topic stops already passed by what the member did (Back may revisit them)
  const passedStop = useRef(0);
  // they did what the topic tour shows (not just Next and Finish)
  const [topicDone, setTopicDone] = useState(false);
  // a mission guide: its tasks the server has counted, and those it has
  // already said "that counts" for
  const [doneTasks, setDoneTasks] = useState<string[]>([]);
  const handledTasks = useRef<string[]>([]);
  // the next task's stop while the guide says "that counts" (-1: not now)
  const [cheerNext, setCheerNext] = useState(-1);
  // news from the server may show over an app or the editor, until pressed
  const [announce, setAnnounce] = useState(false);
  // folded to a small button, so the member can see and do the task
  const [folded, setFolded] = useState(false);
  // the page the next stop's effect should not leave
  const stayOnce = useRef(false);
  // each press of a task row opens its page, the same stop as before too
  const [opened, setOpened] = useState(0);
  // a chat still loading may only open for the press that asked for it
  const opening = useRef(0);
  // after going back a stop, what ends it must first be off the page
  const armed = useRef(true);
  // the member left the mission page with their guide
  const leftMission = useRef(false);
  const [stops, setStops] = useState<WelcomeTourStop[]>([]);
  const [index, setIndex] = useState(0);
  // stops this run has shown (only these get a tick, also at the end)
  const [visited, setVisited] = useState<string[]>([]);
  const [replay, setReplay] = useState(false);
  const measuredSteps = useRef(new Set<string>());
  const [finishing, setFinishing] = useState(false);
  const [making, setMaking] = useState(false);
  const [makeError, setMakeError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [appRuntimeVisible, setAppRuntimeVisible] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [projectHint, setProjectHint] = useState<WelcomeTourProject | null>(null);
  const pageLoadedAt = useRef(Date.now());
  // how a picker opened from the chip starts its tour once a guide is picked
  const pendingPick = useRef<{ source: WelcomeTourSource; keepOrder: boolean; stopKey: string }>({
    source: 'chip',
    keepOrder: false,
    stopKey: ''
  });
  const skipNavigateOnce = useRef(false);
  const shownRecorded = useRef(false);
  // the stop whose project the member opened: the tour waits in the editor
  // and moves on when they come back
  const awaitingReturnFrom = useRef<string>('');
  // the control that opened the tour, for focus on close
  const launcher = useRef<HTMLElement | null>(null);
  // the run being sent: its key, its id (from the start's answer) and the
  // last step number; steps go one at a time in order
  const run = useRef<{ key: string; id: number; seq: number }>({ key: '', id: 0, seq: 0 });
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  // the guide's chat (text or call) opened from the tour follows its stops
  const dockFollowsTour = useRef(false);
  const focusSurfaces = useSyncExternalStore(
    welcomeFocusSurfaces.subscribe,
    welcomeFocusSurfaces.get
  );
  const media = useSyncExternalStore(welcomeMedia.subscribe, welcomeMedia.get);
  const dockOpen = !!useSyncExternalStore(subscribeAssistantDock, getAssistantDock);
  const openRequest = useSyncExternalStore(
    welcomeTourOpenRequest.subscribe,
    welcomeTourOpenRequest.get
  );
  const runs = !!data?.features?.runs;

  // A new account on this tab starts clean (nothing of the last one's tour).
  useEffect(() => {
    setData(null);
    setMode('idle');
    setProjectHint(null);
    setCheerNext(-1);
    opening.current += 1;
    run.current = { key: '', id: 0, seq: 0 };
    awaitingReturnFrom.current = '';
    shownRecorded.current = false;
    const confirmed = welcomeTourProgress.get();
    if (confirmed && confirmed.userId !== userId) welcomeTourProgress.set(null);
    if (!userId) return;
    let cancelled = false;
    refresh().then((loaded) => {
      if (!cancelled && loaded) setData(loaded);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // A new page: a new video starts idle, and the banner's short beat restarts.
  useEffect(() => {
    reportWelcomeMedia('idle');
    pageLoadedAt.current = Date.now();
  }, [location.pathname]);

  // Modals and Build app layers come and go without telling anyone: look.
  useEffect(() => {
    if (!data || (mode === 'idle' && !data.banner.show && !openRequest)) return;
    const tick = () => {
      setNow(Date.now());
      setModalOpen(!!document.querySelector('[aria-modal="true"]'));
      const layer = document.querySelector<HTMLElement>(LOADED_BUILD_RUNTIME_SESSION_SELECTOR);
      setAppRuntimeVisible(!!layer && layer.offsetParent !== null);
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [data, mode, openRequest]);

  const blocked = isWelcomeBlockedSurface({
    pathname: location.pathname,
    modalOpen,
    focusSurfaces,
    appRuntimeVisible
  });
  const mission = mode === 'tour' ? topic?.mission : undefined;
  // a mission guide waits for a battle, a sitting or a modal to end, but may
  // say "that counts" over an app or the editor
  const panelShown = mission
    ? focusSurfaces === 0 && !modalOpen && !tourTargetShowing('word-battle') && (!blocked || announce)
    : !blocked;

  const lockedFeatures = useKeyContext((v) => v.myState.lockedFeatures);
  const aiCardsOpen = useKeyContext((v) => v.myState.aiCardsOpen);
  const pageLocked = !!lockedFeatureAt(location.pathname, lockedFeatures, aiCardsOpen);
  // ?tour=<key> opens a topic tour once, and leaves the address clean.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const key = params.get('tour');
    // it waits behind a locked page, and starts once a promo has opened it
    if (!key || !data || pageLocked) return;
    const picked = params.get('guide');
    params.delete('tour');
    params.delete('guide');
    const search = params.toString();
    navigate(`${location.pathname}${search ? `?${search}` : ''}${location.hash}`, { replace: true });
    // a mission's guide starts from its task row only
    if (data.topics && Object.prototype.hasOwnProperty.call(data.topics, key) && !data.topics[key].mission) {
      // picked at the door, before signing up (PromoWelcome)
      startWelcomeTour({ topic: key, guide: picked === 'zero' || picked === 'ciel' ? picked : undefined });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, location.search, pageLocked]);

  // The banner, once: after a short beat on any page (or a paused / finished
  // video), never over something running.
  useEffect(() => {
    if (!data?.banner.show || mode !== 'idle' || shownRecorded.current || blocked) return;
    // it leads new members to the missions, so not while they are already there
    if (/^\/missions(\/|$)/.test(location.pathname)) return;
    // a tour is about to open: the banner keeps its one showing for later
    if (openRequest || new URLSearchParams(location.search).has('tour')) return;
    const ready = welcomeBannerReady({
      pathname: location.pathname,
      media: media.state,
      msSinceLoad: now - pageLoadedAt.current,
      msSinceMediaChange: now - media.at
    });
    if (!ready) return;
    shownRecorded.current = true;
    setMode('banner');
    updateWelcomeTourState({ event: 'shown' }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, mode, blocked, now, media, location.pathname, location.search, openRequest]);

  // Opened from the welcome card (its main button or a chapter chip) or the
  // starter chip. The opener's own source and order always win, even over an
  // open banner (review 11-26 #7).
  useEffect(() => {
    if (!openRequest || !userId) return;
    welcomeTourOpenRequest.set(null);
    launcher.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const topicKey = openRequest.topic || '';
    const nextTopic = (topicKey && data?.topics?.[topicKey]) || null;
    const wantedTask = openRequest.tasks?.find((one) => one.key === openRequest.task);
    if (topicKey && !nextTopic) {
      // no guide for this chapter (or not loaded): its page still opens
      if (wantedTask) navigate(wantedTask.path);
      return;
    }
    if (nextTopic?.mission && wantedTask) {
      const mine = missionGuideStops(nextTopic.stops, openRequest.tasks || [], wantedTask.key);
      if (mine.startAt < 0) {
        navigate(wantedTask.path);
        return;
      }
      const guided = { ...nextTopic, stops: mine.stops, key: topicKey };
      setTopic(guided);
      setDoneTasks(mine.done);
      handledTasks.current = mine.done;
      startTopic(openRequest.guide || 'zero', guided, topicKey, mine.startAt);
      // what they did before keeps its tick
      setVisited(mine.stops.filter((one, at) => at === mine.startAt || mine.done.includes(one.task || '')).map((one) => one.key));
      // what the Lumine stop offers may have changed since the page loaded
      if (mine.stops.some((one) => one.extra)) {
        const asked = opening.current;
        void refresh({ fresh: true }).then((loaded) => {
          if (loaded && asked === opening.current) setData(loaded);
        });
      }
      return;
    }
    setTopic(nextTopic ? { ...nextTopic, key: topicKey } : null);
    if (nextTopic && data) {
      const chosen = openRequest.guide || data.state.guide;
      if (chosen) startTopic(chosen, nextTopic, topicKey);
      else setMode('picker');
      return;
    }
    (async () => {
      // this tab's own steps land first, then the server's state, fresh
      await queue.current.catch(() => {});
      const loaded = (await refresh({ fresh: true })) || data;
      if (openRequest.stopKey === 'lumine' && !loaded?.tour.stops.some((one) => one.key === 'lumine')) {
        // no Lumine stop to show: the chapter's Go still opens the maker
        navigate('/build/new');
        return;
      }
      if (!loaded) return;
      setData(loaded);
      const resume = welcomeTourResumeKey(
        newerWelcomeTourState(loaded.state, welcomeTourProgress.get(), userId)
      );
      const open = {
        source: openRequest.source || ('chip' as WelcomeTourSource),
        keepOrder: openRequest.source === 'card',
        stopKey: openRequest.stopKey || resume
      };
      if (openRequest.project) setProjectHint(openRequest.project);
      const chosen = openRequest.guide || loaded.state.guide;
      if (chosen) startTour(chosen, loaded, open);
      else {
        pendingPick.current = open;
        setMode('picker');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openRequest, userId]);

  const safeIndex = clampWelcomeStopIndex(index, stops.length);
  const stop = stops[safeIndex];
  // Each stop opens its page (unless the member just left it to build).
  useEffect(() => {
    if (mode !== 'tour' || !stop || finishing) return;
    if (skipNavigateOnce.current) {
      skipNavigateOnce.current = false;
      return;
    }
    if (stayOnce.current) {
      stayOnce.current = false;
      return;
    }
    // the member opens this one with the stop's own button
    if (!stop.go) openStopPage(stop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, stop?.key, finishing, opened]);

  // A topic tour follows what the member does: their word's monster showing,
  // then the battle opening, moves it on (`now` ticks twice a second).
  useEffect(() => {
    if (mode !== 'tour' || !topic || finishing) return;
    if (cheerNext >= 0) return;
    const reached = (topic.mission ? missionStopReached : topicTourIndex)(stops, safeIndex, tourTargetShowing);
    if (reached <= safeIndex) armed.current = true;
    if (reached <= safeIndex || reached <= passedStop.current || !armed.current) return;
    passedStop.current = reached;
    if (reached >= stops.length) {
      setTopicDone(true);
      finish();
    }
    else goTo(reached, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, topic, finishing, now]);

  // Back on the mission page with the task undone: the guide goes home too,
  // and comes along again when a task is pressed.
  useEffect(() => {
    if (!mission) return;
    if (!location.pathname.startsWith(`/missions/${mission.type}`)) leftMission.current = true;
    else if (leftMission.current) closeTour();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mission?.type, location.pathname]);

  // A mission guide asks the server what counts: often at first, then less,
  // since an Arena test takes a while.
  useEffect(() => {
    if (!mission || finishing || cheerNext >= 0) return;
    let gone = false;
    let timer = 0;
    const startedAt = Date.now();
    const wait = () => {
      timer = window.setTimeout(check, Date.now() - startedAt < 120_000 ? 5000 : 15_000);
    };
    async function check() {
      // nobody is still on one task after this long
      if (Date.now() - startedAt > MISSION_GUIDE_MAX_MS) return closeTour();
      if (!document.hidden) {
        try {
          const state = await loadMemberMission(mission!.type);
          if (gone) return;
          const chapter = state?.chapters?.find((one: any) => one.key === mission!.chapter);
          // finished in another tab
          if (chapter?.completed) return closeTour();
          const done = (chapter?.tasks || [])
            .filter((one: any) => one.count >= one.goal)
            .map((one: any) => one.key as string);
          setDoneTasks((current) => (done.join() === current.join() ? current : done));
        } catch {
          // asks again
        }
      }
      if (!gone) wait();
    }
    wait();
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mission?.type, mission?.chapter, finishing, safeIndex, cheerNext >= 0, opened]);

  // The task counts: say so where they are, then offer the next one.
  useEffect(() => {
    const task = stop?.task;
    if (!mission || finishing || cheerNext >= 0 || !task) return;
    if (!doneTasks.includes(task) || handledTasks.current.includes(task)) return;
    handledTasks.current = doneTasks;
    const next = nextMissionStop(stops, doneTasks);
    setFolded(false);
    setAnnounce(true);
    if (next < 0) {
      setTopicDone(true);
      setVisited(stops.map((one) => one.key));
      finish();
    } else if (stops[next].stay) goTo(next, true);
    else setCheerNext(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneTasks, safeIndex, mission?.chapter]);

  // Typing folds the guide away: the box and the answer need the room.
  useEffect(() => {
    if (!mission) return;
    const onType = (event: Event) => {
      const el = event.target as HTMLElement | null;
      if (!el?.closest?.('[data-welcome-tour-panel]')) setFolded(true);
    };
    document.addEventListener('input', onType, true);
    return () => document.removeEventListener('input', onType, true);
  }, [mission?.chapter]);

  // Back from the project they opened on a stop (review 11-26 #5): the stop
  // stayed current while the editor was open; now move on and open the next
  // stop's page together.
  useEffect(() => {
    const from = awaitingReturnFrom.current;
    if (!from || mode !== 'tour' || blocked || isBuildEditorPath(location.pathname)) return;
    awaitingReturnFrom.current = '';
    if (stops[safeIndex]?.key !== from) return;
    if (safeIndex < stops.length - 1) goTo(safeIndex + 1);
    else finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, blocked, location.pathname]);

  // The guide's chat window, opened from the tour, follows the stops: in a
  // voice call the dock passes the new stop to the call (updateAiVoiceContext)
  // so the guide can talk them through it.
  useEffect(() => {
    if (mode !== 'tour' || !stop || !dockFollowsTour.current) return;
    if (getAssistantDock() !== GUIDE_NAME[guide]) return;
    openAssistantDock(GUIDE_NAME[guide], tourAskContext(stop, guide, !topic));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, stop?.key, guide]);

  const marks = useMemo(
    () => stopMarks({ stops, index: safeIndex, done: visited, skipped: [] }),
    [stops, safeIndex, visited]
  );

  const greetedTopic = mode === 'picker' && !blocked && topic ? topic.key : '';
  useEffect(() => {
    if (greetedTopic) countPromoStep('greeted', greetedTopic);
  }, [greetedTopic]);

  const writing = !!mission && panelShown && !finishing && cheerNext < 0;
  const letters = useLetters(stop?.target || '', (writing && stop?.letters) || 0);

  if (!userId || !data) return null;
  const greetingLine =
    mode === 'picker' && topic
      ? topic.greeting.line
      : welcomeGreetingLine(data.tour.greeting, { pathname: location.pathname, media: media.state });

  return (
    <ErrorBoundary componentPath="App/WelcomeTour">
      {((mode === 'banner' && !/^\/missions(\/|$)/.test(location.pathname)) || mode === 'picker') && !blocked ? (
        <Greeter
          line={greetingLine}
          pickLabel={mode === 'picker' && topic ? 'Show me' : data.mission ? 'Come with me' : undefined}
          onPick={(picked) =>
            mode === 'picker' && topic
              ? pickForTopic(picked, topic)
              : startTour(
                  picked,
                  data,
                  mode === 'picker' ? pendingPick.current : { source: 'banner', keepOrder: false, stopKey: '' }
                )
          }
          onDecline={handleDecline}
        />
      ) : null}
      {letters && <LetterBar letters={letters} guide={guide} />}
      {mode === 'tour' && panelShown && stop && mission && folded && !finishing && cheerNext < 0 ? (
        <TourPill
          guide={guide}
          stop={stop}
          hint={letters?.count ? letterHint(letters.count, letters.need) : undefined}
          besideDock={dockOpen}
          onOpen={handleUnfold}
        />
      ) : mode === 'tour' && panelShown && stop ? (
        <>
          <Spotlight target={stop.target} guide={guide} active={!finishing && cheerNext < 0} follow={!!topic} pathname={location.pathname} />
          <TourPanel
            guide={guide}
            stops={stops}
            index={safeIndex}
            marks={marks}
            visited={visited}
            replay={replay}
            data={topic ? topicTourData(data, topic, topicDone) : data}
            finishing={finishing}
            making={making}
            makeError={makeError}
            lumine={lumineStopFor(data, projectHint)}
            mission={
              mission
                ? {
                    primary: finishing
                      ? 'Back to the mission'
                      : cheerNext >= 0
                        ? `Next: ${stops[cheerNext].title}`
                        : stop.go && !pathMatches(location.pathname, stop.path)
                          ? stop.go
                          : stop.extra === 'make' && !['unavailable', 'readonly'].includes(lumineStopFor(data, projectHint).kind)
                            ? ''
                            : 'Got it',
                    cheer:
                      cheerNext >= 0
                        ? {
                            title: topic?.greeting.nextTitle || 'That counts!',
                            line: topic?.greeting.nextLine?.[guide] || ''
                          }
                        : undefined,
                    // they are already in the guide's chat
                    hideAsk: cheerNext >= 0 || stop.opens === 'guide-chat'
                  }
                : undefined
            }
            onJump={(next) => goTo(next)}
            onBack={() => goTo(safeIndex - 1)}
            onNext={handleNext}
            onAsk={handleAsk}
            onSkipTour={handleSkipTour}
            onMake={handleMake}
            onOpenProject={handleOpenProject}
            onOpenCardChat={handleOpenCardChat}
            onOpenApp={(buildId) => navigate(`/app/${buildId}`)}
            besideDock={dockOpen}
          />
        </>
      ) : null}
    </ErrorBoundary>
  );

  async function refresh({ fresh = false }: { fresh?: boolean } = {}): Promise<WelcomeTourData | null> {
    try {
      const loaded = await loadWelcomeTour({ fresh });
      return loaded?.tour?.stops?.length ? (loaded as WelcomeTourData) : null;
    } catch {
      return null;
    }
  }

  // One step to the server, after every earlier one. The payload is built
  // when it goes, so a step after the start carries the start's run id.
  function send(
    event: StepEvent,
    extra: { stopKey?: string; source?: WelcomeTourSource; guide?: WelcomeTourGuide } = {}
  ) {
    // a topic tour has no run: only its start and end are measured
    if (topicKeyRef.current) {
      if (event === 'finish') trackEvent('onboarding_step', { flow: 'topic_tour', step: event });
      if (event === 'finish' || event === 'skip') countPromoStep(`tour_${event}`, topicKeyRef.current);
      return Promise.resolve();
    }
    const owner = userId;
    const legacy = !runs;
    const step = queue.current
      .catch(() => {})
      .then(async () => {
        if (owner !== userId) return;
        const payload: Record<string, any> = { event, ...extra, guide: extra.guide || guide };
        if (event === 'skip' && legacy) payload.event = 'decline';
        if (!legacy) {
          if (event === 'start') payload.runKey = run.current.key;
          else if (event !== 'decline') {
            if (!run.current.id) return;
            run.current.seq += 1;
            payload.runId = run.current.id;
            payload.seq = run.current.seq;
          }
        }
        const answer: any = await updateWelcomeTourState(payload as any);
        const state: WelcomeTourServerState | undefined = answer?.state;
        if (event === 'start' && state && Number(state.runId) > 0) run.current.id = Number(state.runId);
        if (state && owner === userId) {
          const key = [owner, state.runId || run.current.key, event].join('/');
          if ((event === 'start' || event === 'finish') && !measuredSteps.current.has(key)) {
            measuredSteps.current.add(key);
            trackEvent('onboarding_step', {flow:'tour',step:event});
          }
          const mine = newerWelcomeTourState(welcomeTourProgress.get(), { ...state, userId: owner }, owner);
          if (mine) welcomeTourProgress.set({ ...mine, userId: owner });
        }
      })
      .catch(() => {});
    queue.current = step;
    return step;
  }

  function startTour(
    picked: WelcomeTourGuide,
    source: WelcomeTourData,
    open: { source: WelcomeTourSource; keepOrder: boolean; stopKey: string }
  ) {
    setTopic(null);
    setCheerNext(-1);
    topicKeyRef.current = '';
    // In the Lumine chapter the tour's own Lumine stop makes the first game.
    const lumineOnly = !!source.mission?.lumineOpen && open.stopKey === 'lumine';
    if (source.mission && !lumineOnly) {
      saveHomeCallAssistant(userId || null, picked === 'ciel' ? 'Ciel' : 'Zero');
      saveMissionGuide(picked);
      setMode('idle');
      setData((current) => (current ? { ...current, banner: { ...current.banner, show: false } } : current));
      navigate(`/missions/${source.mission.type}`);
      return;
    }
    const ordered = orderWelcomeStops(source.tour.stops, location.pathname, {
      keepOrder: open.keepOrder
    }).filter((one) => !lumineOnly || one.key === 'lumine');
    const startAt = Math.max(0, resolveWelcomeStopIndex(ordered, open.stopKey));
    setGuide(picked);
    // The guide they pick becomes the Home page's default call partner
    // (the chooser under the call button). Mikey 11-25.
    saveHomeCallAssistant(userId || null, picked === 'ciel' ? 'Ciel' : 'Zero');
    setStops(ordered);
    setIndex(startAt);
    setVisited(ordered[startAt] ? [ordered[startAt].key] : []);
    setReplay(false);
    setFinishing(false);
    setMakeError('');
    awaitingReturnFrom.current = '';
    setMode('tour');
    run.current = { key: newWelcomeRunKey(), id: 0, seq: 0 };
    send('start', { stopKey: ordered[startAt]?.key, source: open.source, guide: picked }).then(async () => {
      const loaded = await refresh();
      if (loaded) setData(loaded);
    });
  }

  function pickForTopic(picked: WelcomeTourGuide, chosen: TopicTour & { key: string }) {
    countPromoStep(`pick_${picked}`, chosen.key);
    startTopic(picked, chosen, chosen.key);
  }

  function startTopic(picked: WelcomeTourGuide, chosen: TopicTour, key: string, startAt = 0) {
    passedStop.current = startAt;
    armed.current = true;
    leftMission.current = false;
    opening.current += 1;
    setOpened((count) => count + 1);
    setCheerNext(-1);
    setAnnounce(false);
    setFolded(false);
    stayOnce.current = false;
    setTopicDone(false);
    topicKeyRef.current = key;
    setGuide(picked);
    saveHomeCallAssistant(userId || null, picked === 'ciel' ? 'Ciel' : 'Zero');
    setStops(chosen.stops);
    setIndex(startAt);
    setVisited([chosen.stops[startAt].key]);
    setReplay(false);
    setFinishing(false);
    setMakeError('');
    awaitingReturnFrom.current = '';
    setMode('tour');
    trackEvent('onboarding_step', { flow: 'topic_tour', step: 'start' });
    countPromoStep('tour_start', key);
  }

  function goTo(next: number, onward = false) {
    if (next < 0 || next >= stops.length) return;
    // moved on by what they did: a stop that starts here opens no page
    if (next !== safeIndex) stayOnce.current = onward && !!stops[next].stay;
    if (mission && next < passedStop.current) {
      passedStop.current = next;
      armed.current = false;
    }
    setCheerNext(-1);
    setFolded(false);
    if (!onward) setAnnounce(false);
    const key = stops[next].key;
    setReplay(visited.includes(key));
    setVisited((current) => (current.includes(key) ? current : [...current, key]));
    setFinishing(false);
    setMakeError('');
    setIndex(next);
    send('stop', { stopKey: key });
  }

  // Zero or Ciel's own chat, or the stop's page.
  async function openStopPage(target: WelcomeTourStop) {
    if (target.opens !== 'guide-chat') {
      if (!pathMatches(location.pathname, target.path)) navigate(target.path);
      return;
    }
    opening.current += 1;
    const asked = opening.current;
    const recipient = { id: guide === 'ciel' ? CIEL_TWINKLE_ID : ZERO_TWINKLE_ID, username: GUIDE_NAME[guide] };
    try {
      const { channelId, pathId } = await loadDMChannel({ recipient, createIfNotExist: true });
      if (asked !== opening.current) return;
      if (!pathId) onOpenNewChatTab({ user: { id: userId, username: myUsername, profilePicUrl: myPicture }, recipient });
      else onUpdateSelectedChannelId(channelId);
      navigate(pathId ? `/chat/${pathId}` : '/chat/new');
    } catch {
      if (asked === opening.current) navigate(target.path);
    }
  }

  // The folded guide opens again, back on the task's page if they wandered off.
  function handleUnfold() {
    setFolded(false);
    if (stop && !stop.go && !stop.stay && !stop.opens) void openStopPage(stop);
  }

  function handleNext() {
    if (mission) {
      if (finishing) {
        const { type, chapter } = mission;
        launcher.current = null;
        closeTour();
        navigate(`/missions/${type}`, { state: { chapter } });
      } else if (cheerNext >= 0) {
        passedStop.current = cheerNext;
        goTo(cheerNext);
      } else {
        setAnnounce(false);
        if (stop?.go && !pathMatches(location.pathname, stop.path)) navigate(stop.path);
        else setFolded(true);
      }
      return;
    }
    if (finishing) {
      closeTour();
      return;
    }
    if (safeIndex >= stops.length - 1) return finish();
    goTo(safeIndex + 1);
  }

  // Skip tour: ends this run here; the welcome card's button picks up at
  // this stop.
  function handleSkipTour() {
    if (finishing) return closeTour();
    send('skip', { stopKey: stop?.key });
    closeTour();
  }

  function finish() {
    setFinishing(true);
    send('finish', { stopKey: stop?.key });
    setData((current) => (current ? { ...current, banner: { ...current.banner, show: false } } : current));
  }

  function closeTour() {
    opening.current += 1;
    topicKeyRef.current = '';
    setMode('idle');
    setCheerNext(-1);
    setAnnounce(false);
    setFinishing(false);
    awaitingReturnFrom.current = '';
    setData((current) => (current ? { ...current, banner: { ...current.banner, show: false } } : current));
    restoreFocus();
  }

  // Focus goes back to what opened the tour when it's still there, or to the
  // page's main heading (review 11-26 #8).
  function restoreFocus() {
    const target = launcher.current;
    window.setTimeout(() => {
      if (target && target.isConnected) {
        target.focus({ preventScroll: true });
        return;
      }
      const heading = document.querySelector<HTMLElement>('main h1, h1');
      if (heading) {
        if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    }, 0);
  }

  // "No thanks" on the banner, or closing the guide picker (Mikey 11-25:
  // shown once, no "Later").
  function handleDecline() {
    const wasPicker = mode === 'picker';
    if (wasPicker && topic) countPromoStep('no_thanks', topic.key);
    topicKeyRef.current = '';
    setTopic(null);
    setMode('idle');
    setData((current) => (current ? { ...current, banner: { ...current.banner, show: false } } : current));
    // reopening from the chip and closing the picker again records nothing new
    if (!wasPicker) send('decline');
  }

  function handleAsk() {
    if (!stop) return;
    // the guide's own chat window (the AssistantDock): text, and its call
    // button for talking it through; the first tour's free budget applies
    dockFollowsTour.current = true;
    openAssistantDock(GUIDE_NAME[guide], tourAskContext(stop, guide, !topic));
  }

  // The Lumine stop's "Show me!" / "Make something" (review 11-26 P0):
  // - a waiting welcome card: the card's own free first build, planned from
  //   their choice in Zero/Ciel's chat (they confirm it there); the tour
  //   pauses at this stop and the card's button continues it;
  // - no card and no first project: the tour's own build; the server refuses
  //   a second project, and an existing one is opened instead.
  async function handleMake({ idea, title }: { idea: string; title: string }) {
    if (making || !data || !stop) return;
    const lumine = lumineStopFor(data, projectHint);
    setMaking(true);
    setMakeError('');
    try {
      if (lumine.kind === 'card_waiting') {
        const result = await pressSponsoredHelp(lumine.requestId, idea);
        const pathId = Number(result?.request?.assistantPathId || data.welcomeCardPathId || 0);
        pauseTour();
        if (pathId) navigate(`/chat/${pathId}`);
      } else if (lumine.kind === 'make') {
        try {
          // the stop showed it as free: the server sends nothing if it
          // isn't by now
          const result = await startWelcomeTourBuild({ idea, title, expectFree: !!data.free.build });
          if (result?.buildId) {
            // they chose "Build it": their idea goes with it, unless it was
            // shown as free and no longer is (then it waits unsent, said so)
            openFromStop(
              Number(result.buildId),
              result.initialPrompt
                ? { initialPrompt: result.initialPrompt }
                : { initialDraft: result.draft || idea, initialNotice: result.notice || '' }
            );
          }
        } catch (error: any) {
          if (error?.code === 'first_project_exists' && error?.project?.buildId) {
            // never a second project: open the one they have, without a prompt
            openFromStop(Number(error.project.buildId), undefined);
          } else throw error;
        }
      }
      const loaded = await refresh({ fresh: true });
      if (loaded) setData(loaded);
    } catch (error: any) {
      setMakeError(error?.message || 'That didn’t start. Please try again.');
      const loaded = await refresh({ fresh: true });
      if (loaded) setData(loaded);
    } finally {
      setMaking(false);
    }
  }

  // The first project Twinkle already made them: opened live. It sends
  // Lumine the idea by itself only while Twinkle's free first run is the one
  // that would start (review 11-26 P0 #2).
  function handleOpenProject(project: WelcomeTourProject) {
    openFromStop(project.buildId, projectOpenNavState(project));
  }

  // The welcome card is planning or running: its own chat finishes it.
  function handleOpenCardChat() {
    const pathId = Number(data?.welcomeCardPathId || 0);
    pauseTour();
    if (pathId) navigate(`/chat/${pathId}`);
  }

  // The stop stays current while the editor is open; coming back moves on.
  function openFromStop(buildId: number, state: Record<string, string> | undefined) {
    // a mission guide moves on when the server counts it
    if (stop && !mission) awaitingReturnFrom.current = stop.key;
    navigate(`/build/${buildId}`, state ? { state } : undefined);
  }

  // Off to the card's chat: the tour steps aside, the run stays active at
  // this stop, and "Continue the tour" picks it up.
  function pauseTour() {
    // a mission guide stays with them until the task counts
    if (mission) return setFolded(true);
    setMode('idle');
    awaitingReturnFrom.current = '';
  }
}

// welcome: the first welcome tour's questions are free; a topic tour's aren't
function tourAskContext(stop: WelcomeTourStop, guide: WelcomeTourGuide, welcome: boolean) {
  return {
    kind: 'page',
    label: `Tour: ${stop.title}`,
    path: stop.path,
    excerpt: stop.lines[guide],
    ...(welcome ? { tourStop: stop.key } : {})
  };
}

function tourTargetShowing(target: string) {
  return targetElements(target).some((el) => el.offsetParent !== null);
}

// a tour's own mark, or the name Zero and Ciel already use to point at it
function targetElements(target: string) {
  if (!target) return [];
  return [
    ...document.querySelectorAll<HTMLElement>(`[data-welcome-tour="${target}"], [data-twinkle-guide="${target}"]`)
    // never point at a button they can't press
  ].filter((el) => !el.matches(':disabled'));
}

function pathMatches(pathname: string, path: string) {
  if (path === '/') return pathname === '/';
  return pathname === path || pathname.startsWith(`${path}/`);
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

// a mission guide stops asking the server after this long on one task
const MISSION_GUIDE_MAX_MS = 60 * 60 * 1000;

// A ring around the stop's feature, with the rest of the page dimmed. Waits a
// moment for the page to draw the element; no ring if it never appears. With
// reduced motion the page jumps to it instead of scrolling (review 11-26 #9).
function Spotlight({
  target,
  guide,
  active,
  follow,
  pathname
}: {
  target: string;
  guide: WelcomeTourGuide;
  active: boolean;
  // the target can go and come back (a word's monster): keep looking
  follow: boolean;
  pathname: string;
}) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    setRect(null);
    if (!active) return;
    // scroll once to each element: a new word brings a new button
    let scrolledTo: HTMLElement | null = null;
    let scrolls = 0;
    let theirs = false;
    let frames = 0;
    let found = false;
    const measure = () => {
      const el = targetElements(target).find((one) => one.offsetParent !== null);
      if (!el) {
        setRect(null);
        return;
      }
      if (!found) {
        found = true;
        frames = 0;
      }
      const at = el.getBoundingClientRect();
      // a page that opens where it was left moves after the first scroll
      const lost = at.bottom < 24 || at.top > window.innerHeight - 24;
      const again = lost && scrolls < 4 && frames > 0 && frames % 5 === 0 && frames <= 20;
      if (!theirs && (scrolledTo !== el || again)) {
        scrolls = scrolledTo === el ? scrolls + 1 : 0;
        scrolledTo = el;
        const box = at;
        if (box.top < 0 || box.top > window.innerHeight * 0.55) {
          // the page must not go back to where they left it
          cancelScrollAnchorRestores();
          el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        }
      }
      const box = el.getBoundingClientRect();
      // a page-sized target is pointed at by its visible part only
      const top = Math.max(box.top, 8);
      const bottom = Math.min(box.bottom, window.innerHeight - 8);
      if (bottom - top < 24) {
        setRect(null);
        return;
      }
      setRect(new DOMRect(box.left - 6, top - 6, box.width + 12, bottom - top + 12));
    };
    const timer = window.setInterval(() => {
      frames += 1;
      measure();
      // the page may still be loading: stop only once it has been pointed at
      if (found && !follow && frames > 40) window.clearInterval(timer);
    }, 250);
    const onMove = () => measure();
    // once they scroll, the page is theirs
    const onTheirs = (event: Event) => {
      const key = (event as KeyboardEvent).key;
      if (!key || ['PageDown', 'PageUp', 'End', 'Home', 'ArrowDown', 'ArrowUp'].includes(key)) theirs = true;
    };
    const moves = ['wheel', 'touchmove', 'keydown'];
    for (const move of moves) window.addEventListener(move, onTheirs, { capture: true, passive: true });
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      window.clearInterval(timer);
      for (const move of moves) window.removeEventListener(move, onTheirs, true);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [target, active, follow, pathname]);
  if (!rect) return null;
  return (
    <div
      className={spotlightClass}
      data-welcome-spotlight=""
      style={
        {
          '--guide': GUIDE_COLOR[guide],
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height
        } as React.CSSProperties
      }
    />
  );
}
