import { trackEvent } from '~/helpers/analytics';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ErrorBoundary from '~/components/ErrorBoundary';
import GuideSpotlightRing from '~/components/GuideSpotlightRing';
import { useAppContext, useKeyContext } from '~/contexts';
import { APP_SHELL_HEADER_SELECTOR, LOADED_BUILD_RUNTIME_SESSION_SELECTOR } from '~/constants/appShell';
import {
  getAssistantDock,
  openAssistantDock,
  subscribeAssistantDock
} from '~/containers/App/AssistantDock/dockState';
import { saveHomeCallAssistant } from '~/helpers/aiVoiceCall';
import Greeter from './Greeter';
import { countPromoStep } from '~/helpers/promoFunnel';
import TourPanel from './TourPanel';
import {
  clampWelcomeStopIndex,
  isBuildEditorPath,
  isWelcomeBlockedSurface,
  lumineStopFor,
  newWelcomeRunKey,
  newerWelcomeTourState,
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
  type WelcomeTourStop
} from './rules';
import {
  welcomeFocusSurfaces,
  welcomeMedia,
  welcomeTourOpenRequest,
  welcomeTourProgress,
  reportWelcomeMedia,
  startWelcomeTour
} from './store';
import { GUIDE_NAME, spotlightLayerClass } from './styles';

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
  const [pointedAt, setPointedAt] = useState<PointedAt | null>(null);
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

  // ?tour=<key> opens a topic tour once, and leaves the address clean.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const key = params.get('tour');
    if (!key || !data) return;
    const picked = params.get('guide');
    params.delete('tour');
    params.delete('guide');
    const search = params.toString();
    navigate(`${location.pathname}${search ? `?${search}` : ''}${location.hash}`, { replace: true });
    if (data.topics && Object.prototype.hasOwnProperty.call(data.topics, key)) {
      // picked at the door, before signing up (PromoWelcome)
      startWelcomeTour({ topic: key, guide: picked === 'zero' || picked === 'ciel' ? picked : undefined });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, location.search]);

  // The banner, once: after a short beat on any page (or a paused / finished
  // video), never over something running.
  useEffect(() => {
    if (!data?.banner.show || mode !== 'idle' || shownRecorded.current || blocked) return;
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
    if (topicKey && !nextTopic) return;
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
    if (!pathMatches(location.pathname, stop.path)) navigate(stop.path);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, stop?.key, finishing]);

  // A topic tour follows what the member does: their word's monster showing,
  // then the battle opening, moves it on (`now` ticks twice a second).
  useEffect(() => {
    if (mode !== 'tour' || !topic || finishing) return;
    const reached = topicTourIndex(stops, safeIndex, tourTargetShowing);
    if (reached <= safeIndex || reached <= passedStop.current) return;
    passedStop.current = reached;
    if (reached >= stops.length) {
      setTopicDone(true);
      finish();
    }
    else goTo(reached);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, topic, finishing, now]);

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

  if (!userId || !data) return null;
  const greetingLine =
    mode === 'picker' && topic
      ? topic.greeting.line
      : welcomeGreetingLine(data.tour.greeting, { pathname: location.pathname, media: media.state });

  return (
    <ErrorBoundary componentPath="App/WelcomeTour">
      {(mode === 'banner' || mode === 'picker') && !blocked ? (
        <Greeter
          line={greetingLine}
          pickLabel={mode === 'picker' && topic ? 'Show me' : undefined}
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
      {mode === 'tour' && !blocked && stop ? (
        <>
          <Spotlight target={stop.target} guide={guide} active={!finishing} follow={!!topic} panel={stop.panel} pathname={location.pathname} onPoint={setPointedAt} />
          <TourPanel
            guide={guide}
            stops={stops}
            index={safeIndex}
            marks={marks}
            visited={visited}
            replay={replay}
            data={topic ? topicTourData(data, topic, topicDone) : data}
            finishing={finishing}
            pointedAt={finishing ? null : pointedAt}
            making={making}
            makeError={makeError}
            lumine={lumineStopFor(data, projectHint)}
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
    topicKeyRef.current = '';
    const ordered = orderWelcomeStops(source.tour.stops, location.pathname, {
      keepOrder: open.keepOrder
    });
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

  function startTopic(picked: WelcomeTourGuide, chosen: TopicTour, key: string) {
    passedStop.current = 0;
    setTopicDone(false);
    topicKeyRef.current = key;
    setGuide(picked);
    saveHomeCallAssistant(userId || null, picked === 'ciel' ? 'Ciel' : 'Zero');
    setStops(chosen.stops);
    setIndex(0);
    setVisited([chosen.stops[0].key]);
    setReplay(false);
    setFinishing(false);
    setMakeError('');
    awaitingReturnFrom.current = '';
    setMode('tour');
    trackEvent('onboarding_step', { flow: 'topic_tour', step: 'start' });
    countPromoStep('tour_start', key);
  }

  function goTo(next: number) {
    if (next < 0 || next >= stops.length) return;
    const key = stops[next].key;
    setReplay(visited.includes(key));
    setVisited((current) => (current.includes(key) ? current : [...current, key]));
    setFinishing(false);
    setMakeError('');
    setIndex(next);
    send('stop', { stopKey: key });
  }

  function handleNext() {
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
    topicKeyRef.current = '';
    setMode('idle');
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
    if (stop) awaitingReturnFrom.current = stop.key;
    navigate(`/build/${buildId}`, state ? { state } : undefined);
  }

  // Off to the card's chat: the tour steps aside, the run stays active at
  // this stop, and "Continue the tour" picks it up.
  function pauseTour() {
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
  return [...document.querySelectorAll<HTMLElement>(`[data-welcome-tour="${target}"]`)].some(
    (el) => el.offsetParent !== null
  );
}

function pathMatches(pathname: string, path: string) {
  if (path === '/') return pathname === '/';
  return pathname === path || pathname.startsWith(`${path}/`);
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

// A ring around the stop's feature, with the rest of the page dimmed. Waits a
// moment for the page to draw the element; no ring if it never appears. With
// reduced motion the page jumps to it instead of scrolling (review 11-26 #9).
interface PointedAt {
  box: DOMRect;
  // a question the page asks on the way to the stop
  isQuestion: boolean;
}

function Spotlight({
  target,
  guide,
  active,
  follow,
  panel,
  pathname,
  onPoint
}: {
  target: string;
  guide: WelcomeTourGuide;
  active: boolean;
  // the target can go and come back (a word's monster): keep looking
  follow: boolean;
  // the stop's own place for the panel; unset is the bottom corner
  panel?: string;
  pathname: string;
  // where it points now, for the panel to stay clear of
  onPoint: (at: PointedAt | null) => void;
}) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [isQuestion, setIsQuestion] = useState(false);
  // a page or a section of one, not a thing to press: the panel stays put
  const [isPage, setIsPage] = useState(false);
  // before painting, so the panel never shows in its old place first
  useLayoutEffect(() => {
    const at = rect && !isPage ? { box: rect, isQuestion } : null;
    if (panel || !at) return onPoint(at);
    // the page scrolls to it first: the panel moves once, when that is over
    const timer = window.setTimeout(() => onPoint(at), 300);
    return () => window.clearTimeout(timer);
    // the numbers, not the object: it is measured four times a second
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onPoint, rect?.left, rect?.top, rect?.width, rect?.height, isQuestion, isPage, panel]);
  useLayoutEffect(() => () => onPoint(null), [onPoint]);
  useLayoutEffect(() => {
    setRect(null);
    if (!active) return;
    // scroll once to each element: a new word brings a new button
    let scrolledTo: HTMLElement | null = null;
    let frames = 0;
    let found = false;
    const measure = () => {
      // or a question the page asks on the way there (-also)
      const pressed = [
        ...document.querySelectorAll<HTMLElement>(`[data-welcome-tour="${target}"], [data-welcome-tour-also="${target}"]`)
      ].find((item) => item.offsetParent !== null && getComputedStyle(item).visibility !== 'hidden');
      setIsQuestion(!!pressed?.dataset.welcomeTourAlso);
      // lit together with what it belongs to (a monster and its button)
      const el = pressed?.closest<HTMLElement>('[data-welcome-tour-frame]') || pressed;
      if (!el) {
        setRect(null);
        return;
      }
      if (!found) {
        found = true;
        frames = 0;
      }
      if (scrolledTo !== el) {
        scrolledTo = el;
        const box = el.getBoundingClientRect();
        // a phone on its side has room for it only above the panel
        const isTight = !panel && window.innerHeight <= 520 && window.innerWidth <= 767;
        if (box.top < 0 || box.top > window.innerHeight * (isTight ? 0.2 : 0.55)) {
          const ownMargin = el.style.scrollMarginTop;
          if (isTight) el.style.scrollMarginTop = '2.4rem';
          el.scrollIntoView({ block: isTight ? 'start' : 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
          el.style.scrollMarginTop = ownMargin;
        }
      }
      const box = el.getBoundingClientRect();
      // (on a short screen a card can be as tall as a page, never as wide)
      const isPageSized = panel
        ? box.height > window.innerHeight * 0.7 && box.width > window.innerWidth * 0.5
        : box.height > window.innerHeight * 0.15;
      setIsPage(!pressed?.dataset.welcomeTourAlso && isPageSized);
      // a page-sized target is pointed at by its visible part only
      // the site's bar stays dark: on top, or at the bottom of a phone
      // (a stop with its own panel place may be over it, full screen)
      const bar = panel ? null : document.querySelector(APP_SHELL_HEADER_SELECTOR)?.getBoundingClientRect();
      const isBarOnTop = !!bar && bar.top < window.innerHeight / 2;
      const top = Math.max(box.top, 8, bar && isBarOnTop ? bar.bottom + 6 : 8);
      const bottom = Math.min(box.bottom, window.innerHeight - 8, bar && !isBarOnTop ? bar.top - 6 : Infinity);
      const across = Math.min(box.right, window.innerWidth) - Math.max(box.left, 0);
      // off screen, like a phone's closed chat menu: nothing to light
      if (bottom - top < 24 || across < 24) {
        setRect(null);
        return;
      }
      setRect(new DOMRect(box.left - 6, top - 6, box.width + 12, bottom - top + 12));
    };
    measure();
    const timer = window.setInterval(() => {
      frames += 1;
      measure();
      // the page may still be loading: stop only once it has been pointed at
      if (found && !follow && frames > 40) window.clearInterval(timer);
    }, 250);
    // once a frame, however many scroll events come
    let frame = 0;
    const onMove = () => {
      frame ||= window.requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      window.clearInterval(timer);
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [target, active, follow, panel, pathname]);
  if (!rect) return null;
  return (
    <GuideSpotlightRing
      box={rect}
      guide={guide}
      className={spotlightLayerClass}
      data-welcome-spotlight=""
    />
  );
}
