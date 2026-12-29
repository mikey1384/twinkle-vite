import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from '~/components/Icon';
import { GUIDE_PICTURE } from './Greeter';
import MakeChoice from './MakeChoice';
import TourLine from './TourLine';
import { TourApps, TourArenaExams } from './StopExtras';
import {
  clampWelcomeStopIndex,
  lumineStopFor,
  tourPanelPlace,
  type StopMark,
  type WelcomeTourData,
  type WelcomeTourGuide,
  type WelcomeTourProject,
  type WelcomeTourStop
} from './rules';
import {
  GUIDE_COLOR,
  GUIDE_NAME,
  GUIDE_SOFT,
  actionsClass,
  badgeClass,
  celebrateClass,
  extraClass,
  mutedTextClass,
  freeBadgeClass,
  ghostButtonClass,
  primaryButtonClass,
  projectCardClass,
  skipButtonClass,
  skipTourClass,
  stripChipClass,
  stripClass,
  tourDockClass,
  tourHeadClass,
  tourPanelClass,
  tourPillClass,
  tourSpriteClass,
  tourTitleRowClass
} from './styles';

// One tour stop: the guide on the panel's corner, the stop strip (jump to any
// stop, seen or not), "2 of 3", the guide's line typed out, the stop's extra
// (their first project or make something, the apps, the Arena's exams), and
// Ask / Back / Next, with Skip tour in the corner. The last Next shows the
// "You've seen it all!" moment.
export default function TourPanel({
  guide,
  stops,
  index,
  marks,
  replay,
  data,
  finishing,
  pointedAt,
  making,
  makeError,
  onJump,
  onBack,
  onNext,
  onAsk,
  onSkipTour,
  onMake,
  onOpenProject,
  onOpenCardChat,
  onOpenApp,
  visited,
  lumine,
  besideDock = false,
  mission
}: {
  guide: WelcomeTourGuide;
  stops: WelcomeTourStop[];
  index: number;
  marks: StopMark[];
  // this stop was already done: a replay
  replay: boolean;
  data: WelcomeTourData;
  finishing: boolean;
  // the spotlight's box: the panel stays clear of it
  pointedAt: { box: DOMRect; isQuestion: boolean } | null;
  making: boolean;
  makeError: string;
  // stops this run has shown (only these are ticked at the end)
  visited: string[];
  // what the Lumine stop offers (rules.ts lumineStopFor)
  lumine: ReturnType<typeof lumineStopFor>;
  onJump: (index: number) => void;
  onBack: () => void;
  onNext: () => void;
  onAsk: () => void;
  onSkipTour: () => void;
  onMake: (result: { idea: string; title: string }) => void;
  onOpenProject: (project: WelcomeTourProject) => void;
  onOpenCardChat: () => void;
  onOpenApp: (buildId: number) => void;
  // the guide's chat window is open: the panel moves to the other side
  besideDock?: boolean;
  // a chapter's guide: its own button ('' when the stop has one), and "that counts" between two tasks
  mission?: { primary: string; cheer?: { title: string; line: string }; hideAsk: boolean };
}) {
  const cheer = mission?.cheer;
  const safeIndex = clampWelcomeStopIndex(index, stops.length);
  const stop = stops[safeIndex];
  const allSeen = stops.every((item) => visited.includes(item.key));
  // a full finish says so; with stops skipped, the chips are the way back
  const line = cheer
    ? cheer.line
    : finishing
    ? (allSeen ? null : data.tour.greeting.partialFinishLine?.[guide]) || data.tour.greeting.finishLine[guide]
    : stop?.lines[guide] || '';
  const [makeOpen, setMakeOpen] = useState(false);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const [place, setPlace] = useState<ReturnType<typeof tourPanelPlace>>('usual');
  const [windowSize, setWindowSize] = useState('');
  const [lineDone, setLineDone] = useState(false);
  // unset is the bottom corner
  const usualPlace = stop?.panel || 'bottom';
  // on a wide, short screen it fills the height: only the other side is clear,
  // or the same side when narrower (taller too, so not unless it has to be)
  const isShort = window.innerHeight <= 520 && window.innerWidth > 767;
  const otherPlace = { bottom: isShort ? 'bottom-left' : 'top', top: 'bottom', 'top-left': isShort ? 'top-narrow-left' : 'bottom-left' }[usualPlace];
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  // a new stop starts with its extra folded
  useEffect(() => setMakeOpen(false), [line]);

  useEffect(() => {
    const onResize = () => setWindowSize(`${window.innerWidth}x${window.innerHeight}`);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Try both places before anything is painted: the styles own where they are.
  useLayoutEffect(() => {
    const dock = dockRef.current;
    if (!dock || !pointedAt) return setPlace('usual');
    const shown = dock.getAttribute('data-panel') || '';
    const slim = dock.hasAttribute('data-slim');
    dock.removeAttribute('data-slim');
    const boxAt = (panel: string) => {
      dock.setAttribute('data-panel', panel);
      return dock.getBoundingClientRect();
    };
    const next = tourPanelPlace(pointedAt.box, boxAt(usualPlace), boxAt(otherPlace), pointedAt.isQuestion);
    dock.setAttribute('data-panel', shown);
    if (slim) dock.setAttribute('data-slim', 'true');
    setPlace(next);
    // again whenever the panel itself may have grown or moved
  }, [pointedAt, usualPlace, otherPlace, besideDock, makeOpen, lineDone, windowSize]);

  // keep the current stop in view in the strip
  useEffect(() => {
    const chip = stripRef.current?.querySelector<HTMLElement>('[data-mark="current"]');
    chip?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [safeIndex]);

  // Focus (review 11-26 #8): into the panel when it opens and onto the new
  // heading at every stop, so a control that disappears (Back on stop two,
  // the stop's own buttons) never leaves focus behind the panel. The panel
  // stays non-modal: the page remains usable around it.
  // Never out of a box they are typing in: a topic tour moves on mid-word.
  useEffect(() => {
    if (document.activeElement?.matches('input, textarea, [contenteditable="true"]')) return;
    headingRef.current?.focus({ preventScroll: true });
  }, [safeIndex, finishing, !!cheer]);

  if (!stop) return null;
  const isLast = safeIndex === stops.length - 1;
  return (
    <div
      ref={dockRef}
      className={tourDockClass}
      data-welcome-tour-panel=""
      data-beside-dock={besideDock ? 'true' : undefined}
      data-panel={place === 'other' ? otherPlace : usualPlace}
      data-slim={place === 'slim' ? 'true' : undefined}
    >
      <div
        className={tourPanelClass}
        role="dialog"
        aria-label={`Tour with ${GUIDE_NAME[guide]}: ${stop.title}`}
        style={
          {
            '--guide': GUIDE_COLOR[guide],
            '--guide-soft': GUIDE_SOFT[guide]
          } as React.CSSProperties
        }
      >
        <img className={tourSpriteClass} src={GUIDE_PICTURE[guide]} alt={GUIDE_NAME[guide]} />
        <button type="button" className={skipTourClass} onClick={onSkipTour}>
          {finishing || mission ? 'Close' : 'Skip tour'}
        </button>
        <div className={tourHeadClass}>
          <nav className={stripClass} ref={stripRef} aria-label="Tour stops">
            {stops.map((item, i) => {
              // at the end only the stops this run showed are ticked
              const mark = cheer && i === safeIndex ? 'done' : finishing ? (visited.includes(item.key) ? 'done' : 'upcoming') : marks[i];
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-current={!finishing && i === safeIndex ? 'step' : undefined}
                  className={stripChipClass}
                  data-mark={mark}
                  onClick={() => onJump(i)}
                >
                  {mark === 'done' ? <Icon icon="check" /> : null}
                  {item.short}
                </button>
              );
            })}
          </nav>
        </div>
        <div className={tourTitleRowClass}>
          {finishing || cheer ? (
            <span className={celebrateClass} aria-hidden>
              <Icon icon="party-horn" />
            </span>
          ) : null}
          <h3 ref={headingRef} tabIndex={-1}>
            {cheer ? cheer.title : finishing ? data.tour.greeting.finishTitle || (allSeen ? 'You’ve seen it all!' : 'That’s the tour!') : stop.title}
          </h3>
          {replay && !finishing && !mission ? (
            <span className={badgeClass}>
              <Icon icon="undo" /> Seen before
            </span>
          ) : null}
          <span style={{ flex: 1 }} />
          {finishing || cheer ? null : (
            <span className={badgeClass} aria-label={`Stop ${safeIndex + 1} of ${stops.length}`}>
              {safeIndex + 1} of {stops.length}
            </span>
          )}
        </div>
        <TourLine line={line} onTyped={setLineDone} />
        {!finishing && !cheer && stop.extra ? (
          <div className={extraClass}>
            {stop.extra === 'make' ? renderLumine() : stop.extra === 'apps' ? (
              <TourApps
                pinnedBuildId={data.tour.apps.pinnedBuildId}
                extra={data.tour.apps.extra}
                onOpen={onOpenApp}
              />
            ) : stop.extra === 'arena_exams' ? (
              <TourArenaExams arena={data.tour.arena} />
            ) : null}
          </div>
        ) : null}
        <div className={actionsClass}>
          {!finishing && !mission?.hideAsk ? (
            <button type="button" className={ghostButtonClass} onClick={onAsk}>
              <Icon icon="comment" /> Ask {GUIDE_NAME[guide]}
              {data.free.talk === 'free' ? (
                <small>free · text or call</small>
              ) : data.free.talk === 'low' ? (
                <small>free part nearly used</small>
              ) : (
                <small style={{ color: 'inherit', opacity: 0.7, fontWeight: 600 }}>uses your Energy</small>
              )}
            </button>
          ) : null}
          <span className="spacer" />
          {!finishing && !mission && safeIndex > 0 ? (
            <button type="button" className={skipButtonClass} onClick={onBack}>
              <Icon icon="arrow-left" /> Back
            </button>
          ) : null}
          {mission && !mission.primary ? null : (
          <button type="button" className={primaryButtonClass} onClick={onNext}>
            {mission ? mission.primary : finishing ? 'Done' : isLast ? 'Finish' : 'Next'}
            {!mission && !finishing && !isLast ? <Icon icon="arrow-right" /> : null}
          </button>
          )}
        </div>
      </div>
    </div>
  );

  // The Lumine stop (review 11-26 P0): their first project when there is
  // one (opened, never remade); the welcome card's own free first build
  // ("Show me!") while the card waits; its chat while the card is making it;
  // the tour's own "Make something" only with no card and no project; and on
  // an older API with neither answer, nothing to press.
  function renderLumine() {
    if (lumine.kind === 'project') {
      const project = lumine.project;
      return (
        <div className={projectCardClass}>
          <span className="thumb" aria-hidden>
            <Icon icon="code-branch" />
          </span>
          <span className="text">
            <b>{project.title}</b>
            <small>Your first project, made with Lumine</small>
          </span>
          <button type="button" className={primaryButtonClass} onClick={() => onOpenProject(project)}>
            Open it <Icon icon="arrow-right" />
          </button>
        </div>
      );
    }
    if (lumine.kind === 'card_in_progress') {
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
          <span className={mutedTextClass} style={{ margin: 0 }}>
            {GUIDE_NAME[guide]} is setting up your first project in your chat.
          </span>
          <button type="button" className={primaryButtonClass} onClick={onOpenCardChat}>
            <Icon icon="comment" /> Go to the chat
          </button>
        </div>
      );
    }
    if (lumine.kind !== 'card_waiting' && lumine.kind !== 'make') return null;
    const free = lumine.kind === 'card_waiting' ? data.free.card : data.free.build;
    if (makeOpen) {
      return (
        <MakeChoice
          tree={data.tour.makeChoices}
          free={free}
          working={making}
          error={makeError}
          onDone={onMake}
          onCancel={() => setMakeOpen(false)}
        />
      );
    }
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
        <button type="button" className={primaryButtonClass} onClick={() => setMakeOpen(true)}>
          <Icon icon="wand-magic-sparkles" /> {lumine.kind === 'card_waiting' ? 'Show me!' : 'Make something'}
        </button>
        {free ? (
          <span className={freeBadgeClass}>
            <Icon icon="gift" /> This one’s on us
          </span>
        ) : null}
      </div>
    );
  }
}

// The guide folded away while the member does the task; a press brings the
// words back.
export function TourPill({
  guide,
  stop,
  hint,
  besideDock,
  onOpen
}: {
  guide: WelcomeTourGuide;
  stop: WelcomeTourStop;
  // what the task still needs, once they have begun
  hint?: string;
  besideDock: boolean;
  onOpen: () => void;
}) {
  return (
    <div
      className={tourDockClass}
      data-welcome-tour-panel=""
      data-beside-dock={besideDock ? 'true' : undefined}
      data-panel={stop.panel}
      data-folded="true"
    >
      <button
        type="button"
        className={tourPillClass}
        style={{ '--guide': GUIDE_COLOR[guide] } as React.CSSProperties}
        aria-label={`Show ${GUIDE_NAME[guide]}’s help: ${stop.title}`}
        onClick={onOpen}
      >
        <img src={GUIDE_PICTURE[guide]} alt="" />
        {hint || stop.title}
      </button>
    </div>
  );
}
