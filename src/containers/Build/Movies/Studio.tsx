import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import { MOVIE_TAKE_FINISHED_EVENT } from '~/helpers/movieTakeFinished';
import Shell from '~/components/ArtifactWorkspace/ArtifactWorkspaceShell';
import ProjectChannel from '~/components/Build/ProjectChannel';
import * as team from '~/components/Build/ProjectChannel/styles';
import {
  HEADER_CHIP_TONES,
  headerChipClass
} from '~/components/Build/HeaderChip';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import StudioChatTrigger from '~/components/Build/StudioChatTrigger';
import Icon from '~/components/Icon';
import Modal from '~/components/Modal';
import ContributorInvitePicker from '../Editor/ContributorInvitePicker';
import * as frame from '../Editor/studioFrame';
import LumineAtWork from '../PreviewPanel/LumineAtWork';
import {
  accessLost,
  isLive,
  readyUrl,
  useMovies,
  type Library,
  type Movie,
  type ProductionFund,
  type Shot,
  type ShotRequest,
  type Take,
  type Version
} from './api';
import { batteries, settles, unconfirmed } from './shots';
import AskToFilm from './AskToFilm';
import { BatteryMenu } from './Battery';
import useCharacters, { MAX_IN_SHOT } from './Characters';
import { DirectorProposalPanel } from './ProducerReview';
import { exportCut } from './export';
import { creditsClass, panel, stageClass, toolsClass } from './styles';
import useWords from './useWords';

type Dialog =
  'Shot settings' | 'Version history' | 'Invite teammates' | 'Export movie';
type SavedShot = Omit<Shot, 'id'> & { id?: number };
type State = 'idea' | 'filming' | 'watch' | 'in';

const MAX_SHOTS = 60;
const labels: Record<State, string> = {
  idea: 'Idea',
  filming: 'Filming',
  watch: 'Watch it',
  in: 'In movie'
};
const date = (seconds: number) => new Date(seconds * 1000).toLocaleString();
const firstShot: Shot = {
  id: 0,
  title: 'Shot 1',
  prompt: '',
  seconds: 5,
  assetId: null
};
const errorText = (err: any, fallback: string) =>
  err?.response?.data?.error || err?.shown || fallback;

export default function Studio({
  initial,
  userId
}: {
  initial: Movie;
  userId: number;
}) {
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const { buildId } = initial;
  const api = useMovies(userId, buildId);
  // Request helpers change every render; long-lived work reads the newest.
  const apiRef = useRef(api);
  apiRef.current = api;
  const loadContributors = useAppContext(
    (v) => v.requestHelpers.loadBuildContributors
  );

  const [movie, setMovie] = useState(initial);
  const movieRef = useRef(initial);
  const [library, setLibrary] = useState<Library>();
  const [fund, setFund] = useState<ProductionFund>();
  const [requests, setRequests] = useState<ShotRequest[]>();
  const [asking, setAsking] = useState(true);
  const [sending, setSending] = useState<{
    shotId?: number;
    busy: boolean;
    error: string;
  }>({ busy: false, error: '' });
  const sendingRef = useRef(false);
  const words = useWords(userId, buildId);
  const [selected, choose] = useState<number>();
  const [tab, setTab] = useState('preview');
  const [reel, setReel] = useState(false);
  const [saving, setSaving] = useState(0);
  const [acting, setActing] = useState<number>();
  const [error, report] = useState('');
  const [clash, setClash] = useState<number>();
  const [offline, setOffline] = useState(false);
  const [notice, say] = useState('');
  const [cycle, refresh] = useState(0);
  const [revoked, revoke] = useState(false);
  const [modal, show] = useState<Dialog>();
  const [modalError, reportModal] = useState('');
  const [versions, setVersions] = useState<Version[]>();
  const [contributors, setContributors] =
    useState<
      React.ComponentProps<typeof ContributorInvitePicker>['contributors']
    >();
  const [exported, setExported] = useState<number>();

  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const actingRef = useRef(false);
  // Counts changes to the characters, which may not make a new version.
  const changes = useRef(0);
  // A Make that got no answer. The same request is repeated, so it can never
  // film twice; `after` tells whether its take has since appeared.
  const unsure = useRef(
    new Map<number, { requestId: string; after: number }>()
  );
  const exporting = useRef<AbortController | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const ended = useRef(false);
  const reloadedUrl = useRef('');
  const adding = useRef(false);
  const placing = useRef<Promise<unknown>>(Promise.resolve());
  const placed = useRef(0);
  const dialogRun = useRef(0);
  const [slide, setSlide] = useState<number>();

  const { canEdit, director } = movie;
  // The Director adds shots and words; everything else stays with the owner.
  const canWrite = movie.canWrite ?? canEdit;
  // Members write and ask. No Battery, takes or export until filming opens.
  const planning = Boolean(movie.planning);
  const asks = planning && canEdit;
  // Words for a movie's first shot keep their own card until they are saved,
  // even if another shot arrives meanwhile.
  const shots =
    canWrite && (!movie.shots.length || words.drafts[0])
      ? [...movie.shots, firstShot]
      : movie.shots;
  const takes = library?.takes || [];
  const film = library?.film;
  const own = Boolean(film?.own);
  const quote = film?.quote;
  const index = Math.max(
    0,
    shots.findIndex((s) => s.id === selected)
  );
  const shot: Shot | undefined = shots[index];
  const draft = shot && words.drafts[shot.id];
  const text = draft || shot;
  const live = shot && liveTake(shot);
  const state = shot && stateOf(shot);
  const latestTake = shot && takes.find((t) => t.shotId === shot.id);
  const kept = shots.filter((s) => readyUrl(takes, s));
  const complete = shots.length > 0 && kept.length === shots.length;
  const url =
    shot &&
    ((!reel && live?.waiting && live.url) ||
      readyUrl(takes, shot) ||
      undefined);
  const watching = Boolean(!reel && live?.waiting && live.url);
  const length = !shot || watching ? 5 : shot.seconds;
  const filming = takes.find(
    (t) => isLive(t) && !t.waiting && shots.some((s) => s.id === t.shotId)
  );
  const elsewhere =
    filming && filming.shotId !== shot?.id ? filming : undefined;
  const liveKey = takes
    .map((t) => t.id + t.status + (t.waiting ? 'w' : ''))
    .join();
  const policy = library?.aiUsagePolicy;
  const perDay = policy?.baseEnergyUnitsPerDay;
  const teamFund = fund?.team ? fund : undefined;
  const price = quote?.energyUnits || 0;
  const cost = batteries(price, perDay);
  const covered = Boolean(
    teamFund && price && teamFund.spendableUnits >= price
  );
  const canPay = covered || Number(policy?.energyRemaining) >= price;

  const accept = useCallback((next: Movie) => {
    if (next.revision < movieRef.current.revision) return;
    movieRef.current = next;
    setMovie(next);
  }, []);

  const characters = useCharacters({
    api,
    movie,
    inLine,
    change: (s, characterId, on) => recast(s.id, characterId, on),
    settled: (s) => saveWords(s.id),
    report
  });

  useEffect(() => () => exporting.current?.abort(), []);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => say(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    strip.current?.children[index]?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest'
    });
  }, [index, tab]);

  // Open on the shot a notice pointed at, or the first one with news.
  useEffect(() => {
    if (!(library || planning) || selected !== undefined) return;
    const asked = Number(search.get('shot'));
    const next =
      shots.find((s) => s.id === asked) ||
      shots.find((s) => stateOf(s) === 'watch') ||
      shots.find((s) => stateOf(s) !== 'in') ||
      shots[0];
    if (next) choose(next.id);
    // Runs once: at once when planning, else when takes first arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [library, planning]);

  useEffect(() => {
    if (revoked) return;
    let active = true;
    let timer: number;
    async function poll() {
      if (!active || document.hidden) return;
      let interval = 30000;
      const before = changes.current;
      try {
        const [fresh, opened, asked] = await Promise.all([
          // a planned movie has no takes to show
          planning ? undefined : apiRef.current.takes(),
          apiRef.current.open(),
          asks ? apiRef.current.requests() : undefined
        ]);
        if (!active) return;
        // Read before a change to the characters: older than what is shown.
        if (before === changes.current) accept(opened.movie);
        if (asked) {
          setRequests(asked.items);
          setAsking(asked.enabled);
        }
        if (fresh) {
          setLibrary((previous) => keepUrls(previous, fresh));
          if (fresh.takes.some((t) => isLive(t) && !t.waiting)) interval = 5000;
        }
        setOffline(false);
      } catch (err: any) {
        if (!active) return;
        if (accessLost(err)) revoke(true);
        else {
          // A failed read doesn't end playback that was already allowed.
          setOffline(true);
          interval = 5000;
        }
      } finally {
        if (active) timer = window.setTimeout(poll, interval);
      }
    }
    void poll();
    const again = () => {
      if (!document.hidden) refresh((c) => c + 1);
    };
    const onTake = (value: any) => {
      if (Number(value?.buildId) === buildId) again();
    };
    document.addEventListener('visibilitychange', again);
    socket.on(MOVIE_TAKE_FINISHED_EVENT, onTake);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', again);
      socket.off(MOVIE_TAKE_FINISHED_EVENT, onTake);
    };
  }, [buildId, cycle, revoked, accept, asks, planning]);

  // Words written before the movie had a shot, when one has appeared since
  // (another device, or a save whose answer was lost): give them their place.
  useEffect(() => {
    if (movie.shots.length && words.latest.current[0]) void saveWords(0);
    // Only when shots first appear.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movie.shots.length > 0]);

  // News about the takes answers a warning about them.
  useEffect(() => report(''), [liveKey]);

  useEffect(() => {
    if (revoked || planning) return;
    let active = true;
    apiRef.current
      .fund()
      .then((f) => active && setFund(f))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cycle, revoked, liveKey, planning]);

  useEffect(() => {
    ended.current = false;
    if (!reel) return;
    const el = video.current;
    if (!el) return;
    el.currentTime = 0;
    el.play().catch((err: any) => {
      if (err?.name !== 'NotAllowedError') return;
      // This browser only starts a video without sound.
      el.muted = true;
      el.play().catch(() => setReel(false));
    });
  }, [reel, shot?.id, url]);

  if (revoked)
    return (
      <button onClick={() => navigate('/build/movies')}>
        Movie unavailable · Back to movies
      </button>
    );

  const actions = (
    <>
      <GameCTAButton
        variant="neutral"
        size="md"
        icon="arrow-left"
        onClick={() => navigate('/build/movies')}
      >
        Movies
      </GameCTAButton>
      {canEdit && !planning && (
        <GameCTAButton
          variant="logoBlue"
          size="md"
          icon="download"
          disabled={!complete}
          onClick={() => launch('Export movie')}
        >
          Export
        </GameCTAButton>
      )}
      <frame.SettingsMenuButton
        menuProps={[
          ...(canEdit
            ? [
                {
                  label: 'Invite teammates',
                  onClick: () => launch('Invite teammates')
                }
              ]
            : []),
          {
            label: 'Version history',
            onClick: () => launch('Version history')
          },
          { label: 'Reload movie', onClick: reload }
        ]}
      />
    </>
  );

  return (
    <div className={frame.pageClass}>
      <header className={frame.headerClass}>
        <div className={frame.headerInfoClass}>
          <div className={frame.headerTitleRowClass}>
            <div className={frame.headerTitleMainClass}>
              <h2 className={frame.headerTitleClass}>{movie.title}</h2>
            </div>
          </div>
          <div className={frame.headerSubtitleClass} role="status">
            {saving
              ? 'Saving…'
              : Object.keys(words.drafts).length
                ? 'Not saved yet'
                : 'Saved'}
          </div>
          {director && (
            <div className={creditsClass}>
              <span>
                Director <b>{director.username}</b>
                {!director.joined && ' (invited)'}
              </span>
              {movie.producer && (
                <span>
                  Producer <b>{movie.producer}</b>
                </span>
              )}
            </div>
          )}
        </div>
        <div className={frame.headerActionsClass}>
          <span className={headerChipClass} style={HEADER_CHIP_TONES.slate}>
            <Icon icon="lock" />
            Private
          </span>
          {actions}
        </div>
        <div className={frame.mobileButtonRowsClass}>
          <div className={frame.mobileButtonRowClass}>{actions}</div>
        </div>
      </header>
      <div className={frame.panelShellClass}>
        <Shell
          mode="page"
          className={frame.shellFrameClass}
          title={movie.title}
          tabs={[
            { id: 'preview', label: 'Shots', icon: 'film' },
            ...(planning
              ? []
              : [{ id: 'changes', label: 'Takes', icon: 'images' }])
          ]}
          activeTabId={tab}
          onTabChange={(next) => {
            setReel(false);
            setTab(next);
          }}
          versionNav={{
            onHistory: () => launch('Version history'),
            historyLabel: 'Version history'
          }}
          enableFullscreen
          mobileChatTrigger={
            <StudioChatTrigger
              name="Team & Lumine"
              line="Open the team chat"
            />
          }
          conversationSlot={
            <ProjectChannel
              surface="studio"
              buildId={buildId}
              studioBridge={{
                studioTeamMenuItems: canEdit
                  ? [
                      {
                        key: 'team-invites',
                        label: 'Invite teammates',
                        onClick: () => launch('Invite teammates')
                      }
                    ]
                  : []
              }}
            />
          }
          headerActions={
            <div className={toolsClass}>
              {teamFund && (
                <BatteryMenu
                  buildId={buildId}
                  fund={teamFund}
                  perDay={perDay}
                  remaining={policy?.energyRemaining}
                  update={api.updateFund}
                  onFund={(next) => {
                    setFund(next);
                    refresh((c) => c + 1);
                  }}
                  say={say}
                />
              )}
              {!planning && (
                <button
                  type="button"
                  className={team.playBtnClass}
                  disabled={!kept.length}
                  onClick={playMovie}
                >
                  <Icon icon="play" />
                  Play
                </button>
              )}
            </div>
          }
          error={
            (error || offline) && (
              <div role="alert">
                {error || 'Couldn’t refresh. Trying again…'}
                {error && (
                  <button
                    type="button"
                    className={team.subtleBtnClass}
                    onClick={() => {
                      report('');
                      setClash(undefined);
                    }}
                  >
                    OK
                  </button>
                )}
              </div>
            )
          }
          stageSlot={
            <div className={stageClass}>
              {tab === 'changes' ? takesView() : shotsView()}
              {notice && (
                <div className="toast" role="status">
                  <Icon icon="check" />
                  {notice}
                </div>
              )}
            </div>
          }
        />
      </div>
      {modal && (
        <Modal
          isOpen
          hasHeader
          title={modal}
          onClose={close}
          modalKey="MovieStudio"
          size="md"
          showCloseButton={exported === undefined}
          closeOnEscape={exported === undefined}
          closeOnBackdropClick={exported === undefined}
        >
          <div className={panel}>
            {modalError && <div role="alert">{modalError}</div>}
            {dialog()}
          </div>
        </Modal>
      )}
      {characters.sheet()}
    </div>
  );

  function shotsView() {
    if (!shot || !text)
      return <p className="none">The owner hasn’t added any shots yet.</p>;
    const locked = !canWrite || state === 'filming';
    return (
      <>
        <div className={elsewhere && !reel ? 'monitor beside' : 'monitor'}>
          <div className={url ? 'film' : 'paper'}>
            {url ? (
              <>
                <video
                  ref={video}
                  src={url}
                  controls
                  playsInline
                  preload="auto"
                  onPlay={(e) => {
                    ended.current = false;
                    if (e.currentTarget.currentTime >= length)
                      e.currentTarget.currentTime = 0;
                  }}
                  onTimeUpdate={(e) => {
                    if (length < 5 && e.currentTarget.currentTime >= length) {
                      e.currentTarget.pause();
                      finished();
                    }
                  }}
                  onLoadedData={() => {
                    reloadedUrl.current = '';
                  }}
                  onEnded={finished}
                  onError={() => {
                    setReel(false);
                    const file = url.split('?')[0];
                    if (reloadedUrl.current === file)
                      report(
                        'This take won’t play right now. Try Reload movie.'
                      );
                    else {
                      // Playback links are short-lived: fetch a new one once.
                      reloadedUrl.current = file;
                      setLibrary(
                        (l) =>
                          l && {
                            ...l,
                            takes: l.takes.map((t) => ({ ...t, receivedAt: 0 }))
                          }
                      );
                      refresh((c) => c + 1);
                    }
                  }}
                />
                <span className="ai">
                  {watching ? 'New take · AI-generated' : 'AI-generated'}
                </span>
              </>
            ) : state === 'filming' ? (
              <LumineAtWork
                mode={
                  live?.status === 'queued'
                    ? 'standby'
                    : live?.status === 'checking'
                      ? 'reviewing'
                      : 'filming'
                }
                title={
                  live?.status === 'queued'
                    ? 'Getting ready'
                    : live?.status === 'checking'
                      ? 'Checking the take'
                      : 'Filming your shot'
                }
                note="This takes a few minutes. Work on another shot, or come back later."
              />
            ) : state === 'watch' ? (
              <>
                <b>A new take is ready</b>
                <p>
                  {canEdit
                    ? 'The producer is watching it first.'
                    : 'The owner is watching it first.'}
                </p>
              </>
            ) : shot.assetId && !library ? (
              <p role="status">Loading your movie…</p>
            ) : text.prompt ? (
              <p className="quote">{text.prompt}</p>
            ) : (
              <>
                <Icon icon="film" size="2x" />
                <b>What happens {index ? 'next' : 'first'}?</b>
                <p>
                  {canEdit
                    ? 'Write it below and press the blue button.'
                    : canWrite
                      ? 'Write it below. The producer films it.'
                      : 'The owner hasn’t written this shot yet.'}
                </p>
              </>
            )}
          </div>
          {elsewhere && !reel && (
            <button
              type="button"
              className="corner"
              aria-label="Go to the shot Lumine is filming"
              onClick={() => pickShot(elsewhere.shotId)}
            >
              <LumineAtWork
                variant="corner"
                mode={elsewhere.status === 'checking' ? 'reviewing' : 'filming'}
                title={
                  'Shot ' +
                  (shots.findIndex((s) => s.id === elsewhere.shotId) + 1)
                }
              />
            </button>
          )}
        </div>
        {characters.row(shot, state === 'filming')}
        <div className="strip">
          <div className="shots" ref={strip}>
            {shots.map((s, i) => {
              const status = stateOf(s);
              const still = (canEdit && liveTake(s)?.url) || readyUrl(takes, s);
              const name = words.drafts[s.id] || s;
              return (
                <button
                  type="button"
                  key={s.id}
                  className="shot"
                  aria-pressed={i === index}
                  draggable={canWrite}
                  onDragStart={() => {
                    drag.current = s.id;
                  }}
                  onDragEnd={() => {
                    drag.current = null;
                  }}
                  onDragOver={(e) => {
                    if (canWrite) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (drag.current && drag.current !== s.id)
                      void move(drag.current, i);
                  }}
                  onClick={() => pickShot(s.id)}
                >
                  <span className="th">
                    {still ? (
                      <video
                        muted
                        playsInline
                        preload="metadata"
                        src={still + '#t=0.1'}
                      />
                    ) : (
                      <em>{name.prompt || '…'}</em>
                    )}
                  </span>
                  <span className="cap">
                    <b>
                      {i + 1}. {name.title}
                    </b>
                    <small className={status}>
                      {status === 'idea' && askedFor(s)
                        ? 'Sent'
                        : labels[status]}
                    </small>
                  </span>
                </button>
              );
            })}
          </div>
          {canWrite && (
            <button
              type="button"
              className="add"
              disabled={!movie.shots.length || shots.length >= MAX_SHOTS}
              onClick={addShot}
            >
              <Icon icon="plus" />
              Add shot
            </button>
          )}
        </div>
        <div className="desk">
          {/* Writing holds the shot in place while takes are still loading. */}
          <div className="words" onFocus={() => choose(shot.id)}>
            <div>
              <input
                aria-label="Shot name"
                maxLength={100}
                readOnly={!canWrite}
                value={text.title}
                onChange={(e) => words.write(shot, { title: e.target.value })}
                onBlur={() => void saveWords(shot.id)}
              />
              {canWrite && shot.id > 0 && (
                <button
                  type="button"
                  aria-label="Shot settings"
                  title="Shot settings"
                  onClick={() => launch('Shot settings')}
                >
                  <Icon icon="sliders-h" />
                </button>
              )}
            </div>
            <textarea
              ref={area}
              aria-label="What happens in this shot"
              rows={3}
              maxLength={1200}
              readOnly={locked}
              value={text.prompt}
              placeholder="What happens? What does it look and sound like?"
              onChange={(e) => words.write(shot, { prompt: e.target.value })}
              onBlur={() => void saveWords(shot.id)}
            />
          </div>
          <div className="act">{shotActions()}</div>
        </div>
      </>
    );
  }

  function shotActions() {
    if (!shot || !text) return null;
    const busy = acting !== undefined;
    if (clash === shot.id)
      return (
        <>
          <small>These words were also changed somewhere else.</small>
          <button
            type="button"
            className={team.approvePrimaryBtnClass}
            onClick={() => {
              words.rebase(shot.id, shot);
              setClash(undefined);
              void saveWords(shot.id);
            }}
          >
            Keep what I wrote
          </button>
          <button
            type="button"
            className={team.secondaryActionBtnClass}
            onClick={() => {
              words.drop(shot.id);
              setClash(undefined);
            }}
          >
            Use the other version
          </button>
        </>
      );
    if (!canEdit)
      return (
        <small>
          {state === 'filming'
            ? 'Lumine is filming this shot.'
            : canWrite
              ? `You’re the Director. Your words save by themselves, and ${movie.producer || 'the producer'} films them.`
              : planning
                ? 'Share ideas in Team Chat. The owner asks for shots to be filmed.'
                : 'Share ideas in Team Chat. The owner films the shots.'}
        </small>
      );
    if (planning)
      return (
        <AskToFilm
          request={requests?.find((r) => r.shotId === shot.id)}
          ready={Boolean(requests)}
          open={asking}
          written={Boolean(text.prompt.trim())}
          busy={sending.busy}
          mine={sending.shotId === shot.id}
          error={sending.error}
          ask={() => ask(shot.id)}
          takeBack={(request) => takeBack(shot.id, request)}
        />
      );
    if (!library) return <small role="status">Checking your takes…</small>;
    if (state === 'filming')
      return (
        <>
          <b>Filming…</b>
          <small>
            {own
              ? 'You can leave. Lumine will tell you when it’s ready.'
              : 'You can leave and come back later.'}
          </small>
        </>
      );
    if (!own)
      return (
        <DirectorProposalPanel
          userId={userId}
          buildId={buildId}
          revision={movie.revision}
          shot={shot.id ? shot : undefined}
          disabled={saving > 0}
          hideForDraft={Boolean(draft)}
          refreshKey={cycle}
          onReloadCut={reload}
        />
      );
    if (state === 'watch' && live)
      return (
        <>
          <button
            type="button"
            className={team.openLiveBtnClass}
            disabled={busy}
            onClick={() => decide(live, 'keep')}
          >
            <Icon icon="check" />
            Keep it
          </button>
          <button
            type="button"
            className={team.secondaryActionBtnClass}
            disabled={busy}
            onClick={() => decide(live, 'pass')}
          >
            <Icon icon="redo" />
            Change it and try again
          </button>
          <small>
            Trying again uses another {cost}. This take stays under Takes.
            {live.expires
              ? ' Choose by ' +
                new Date(live.expires * 1000).toLocaleDateString() +
                '.'
              : ''}
          </small>
        </>
      );
    const inMovie = state === 'in';
    const starting = acting === shot.id;
    return (
      <>
        {inMovie && (
          <span className={team.publishedBadgeClass}>
            <Icon icon="check" />
            In your movie
          </span>
        )}
        {latestTake?.ended && (
          <small role="status">
            {latestTake.ended === 'blocked'
              ? 'The last take didn’t pass the safety check. Its Battery is back. Try different words.'
              : latestTake.ended === 'expired'
                ? 'The last take waited 7 days, so it was cleared. Its Battery is back.'
                : 'The last take couldn’t be filmed. Its Battery is back.'}
          </small>
        )}
        <button
          type="button"
          className={
            inMovie ? team.secondaryActionBtnClass : team.approvePrimaryBtnClass
          }
          disabled={
            busy ||
            !film?.open ||
            !price ||
            !teamFund ||
            !canPay ||
            !text.prompt.trim()
          }
          onClick={() => make(!covered)}
        >
          <Icon icon="film" />
          {starting
            ? 'Starting…'
            : teamFund && !covered && canPay
              ? `Add ${cost} and make it`
              : inMovie
                ? 'Make another take'
                : 'Make this shot'}
        </button>
        <small>
          {!film?.open || !price
            ? 'Filming is paused right now. You can keep writing.'
            : !teamFund
              ? 'Checking this movie’s Battery…'
              : covered
                ? `Uses ${cost} from this movie`
                : canPay
                  ? 'From your own Battery'
                  : 'Not enough Battery today. It refills tomorrow.'}
          {film?.open && price && (covered || canPay)
            ? ` · ${quote?.seconds || 5} seconds with sound`
            : ''}
        </small>
      </>
    );
  }

  function takesView() {
    const list = takes.filter((t) => t.url);
    if (!list.length)
      return (
        <p className="none">
          {library ? 'Finished takes will show up here.' : 'Loading takes…'}
        </p>
      );
    return (
      <div className="takes">
        {list.map((t) => {
          const at = shots.findIndex((s) => s.id === t.shotId);
          const inMovie = shots[at]?.assetId === t.id;
          return (
            <article key={t.id}>
              <video
                controls
                playsInline
                preload="metadata"
                src={t.url + '#t=0.1'}
              />
              <b>
                {at < 0
                  ? 'Shot no longer in the movie'
                  : at + 1 + '. ' + shots[at].title}
              </b>
              <small>AI-generated · {date(t.createdAt)}</small>
              {inMovie ? (
                <span className={team.publishedBadgeClass}>
                  <Icon icon="check" />
                  In your movie
                </span>
              ) : (
                canEdit &&
                at >= 0 && (
                  <button
                    type="button"
                    className={team.secondaryActionBtnClass}
                    disabled={acting !== undefined}
                    onClick={() =>
                      t.waiting ? pickShot(t.shotId) : useTake(t)
                    }
                  >
                    {t.waiting ? 'Choose' : 'Use this one'}
                  </button>
                )
              )}
            </article>
          );
        })}
      </div>
    );
  }

  function dialog() {
    if (modal === 'Shot settings' && shot)
      return (
        <>
          {canEdit && (
            <label>
              Length · {slide ?? shot.seconds}{' '}
              {(slide ?? shot.seconds) === 1 ? 'second' : 'seconds'}
              <input
                type="range"
                min={1}
                max={5}
                value={slide ?? shot.seconds}
                onChange={(e) => setSlide(Number(e.target.value))}
                onPointerUp={() => saveLength(shot)}
                onPointerCancel={() => setSlide(undefined)}
                onKeyUp={() => saveLength(shot)}
                onBlur={() => saveLength(shot)}
              />
            </label>
          )}
          <div className="line">
            <button
              type="button"
              className="tool"
              disabled={saving > 0 || !index}
              onClick={() => move(shot.id, index - 1)}
            >
              <Icon icon="arrow-left" /> Move earlier
            </button>
            <button
              type="button"
              className="tool"
              disabled={saving > 0 || index === shots.length - 1}
              onClick={() => move(shot.id, index + 1)}
            >
              Move later <Icon icon="arrow-right" />
            </button>
          </div>
          {canEdit && (
            <div className="line">
              <p>
                {live
                  ? 'Removing this shot also drops its new take and returns the Battery.'
                  : 'You can bring it back from Version history.'}
              </p>
              <button
                type="button"
                className="tool"
                disabled={saving > 0}
                onClick={removeShot}
              >
                Remove shot
              </button>
            </div>
          )}
        </>
      );
    if (modal === 'Version history')
      return !versions ? (
        <p>Loading versions…</p>
      ) : (
        versions.map((v) => (
          <div className="line" key={v.revision}>
            {date(v.updatedAt)}{' '}
            {v.revision === movie.revision ? (
              <b>Current</b>
            ) : (
              canEdit && (
                <button
                  type="button"
                  className="tool"
                  disabled={saving > 0}
                  onClick={() => restore(v.revision)}
                >
                  Restore
                </button>
              )
            )}
          </div>
        ))
      );
    if (modal === 'Invite teammates')
      return contributors ? (
        <ContributorInvitePicker
          buildId={buildId}
          contributors={contributors}
          confirmModalOverModal
          onInvited={loadTeam}
        />
      ) : (
        <p>Loading your team…</p>
      );
    return (
      <>
        <p>
          Save your movie with sound and an AI-generated label. Keep this tab
          open while it plays through.
        </p>
        {exported !== undefined ? (
          <>
            <progress value={exported} max={shots.length} />
            <button
              type="button"
              className="tool"
              onClick={() => exporting.current?.abort()}
            >
              Cancel
            </button>
          </>
        ) : (
          <button type="button" className="tool primary" onClick={download}>
            Download movie
          </button>
        )}
      </>
    );
  }

  function liveTake(s: Shot) {
    return takes.find((t) => t.shotId === s.id && isLive(t));
  }
  function stateOf(s: Shot): State {
    const take = liveTake(s);
    if (take) return take.waiting ? 'watch' : 'filming';
    return s.assetId ? 'in' : 'idea';
  }
  function askedFor(s: Shot) {
    return requests?.some((r) => r.shotId === s.id && r.status === 'pending');
  }
  function answered(item: ShotRequest) {
    setRequests((all) => [
      ...(all || []).filter((r) => r.shotId !== item.shotId),
      item
    ]);
  }
  // One request at a time. Its error stays with the shot it was about.
  async function request(shotId: number, work: () => Promise<ShotRequest>) {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending({ shotId, busy: true, error: '' });
    let error = '';
    try {
      // In line with the saves, so the newest words are the ones sent.
      const result = queue.current.then(work, work);
      queue.current = result.catch(() => {});
      answered(await result);
    } catch (err: any) {
      error = errorText(err, 'That didn’t go through. Try again.');
    } finally {
      sendingRef.current = false;
      setSending({ shotId, busy: false, error });
      refresh((c) => c + 1);
    }
  }
  async function ask(shotId: number) {
    if (sendingRef.current) return;
    setSending({ shotId, busy: true, error: '' });
    // A first shot only gets its id here.
    const id = await saveWords(shotId);
    if (!id) return setSending({ shotId, busy: false, error: '' });
    await request(id, async () => {
      for (let retried = false; ; retried = true) {
        try {
          const { revision } = movieRef.current;
          return (await apiRef.current.ask(revision, id)).item;
        } catch (err: any) {
          const code = err?.response?.data?.code;
          if (code !== 'movie_revision_conflict' || retried) throw err;
          accept((await apiRef.current.open()).movie);
        }
      }
    });
  }
  function takeBack(shotId: number, { id }: ShotRequest) {
    return request(
      shotId,
      async () => (await apiRef.current.takeBack(id)).item
    );
  }
  function pickShot(id: number) {
    setReel(false);
    setTab('preview');
    choose(id);
  }

  // ---- playing the movie
  function playMovie() {
    setTab('preview');
    choose(kept[0].id);
    setReel(true);
  }
  function finished() {
    if (!reel || ended.current) return;
    ended.current = true;
    const next = shots.slice(index + 1).find((s) => readyUrl(takes, s));
    if (next) choose(next.id);
    else setReel(false);
  }

  // ---- saving: one change at a time, each on top of the newest version
  function update(change: (shots: Shot[]) => SavedShot[] | null) {
    return save((all) => {
      const shots = change(all);
      return shots && { shots };
    });
  }
  function save(
    change: (
      shots: Shot[]
    ) => { shots: SavedShot[] } | { restoreRevision: number } | null
  ): Promise<Movie> {
    const run = async () => {
      setSaving((n) => n + 1);
      try {
        for (let retried = false; ; retried = true) {
          const now = movieRef.current;
          const next = change(now.shots);
          if (!next) return now;
          try {
            const { movie: saved } = await apiRef.current.save(
              now.revision,
              next
            );
            accept(saved);
            return saved;
          } catch (err: any) {
            if (accessLost(err)) revoke(true);
            if (err.response?.status !== 409 || retried) throw err;
            accept((await apiRef.current.open()).movie);
          }
        }
      } finally {
        setSaving((n) => n - 1);
      }
    };
    const result = queue.current.then(run, run);
    queue.current = result.catch(() => {});
    return result;
  }

  // Other changes to the movie, one at a time with the saves.
  function inLine(work: () => Promise<Movie>): Promise<Movie> {
    const run = async () => {
      setSaving((n) => n + 1);
      try {
        const next = await work();
        changes.current++;
        accept(next);
        return next;
      } catch (err: any) {
        if (accessLost(err)) revoke(true);
        throw err;
      } finally {
        setSaving((n) => n - 1);
      }
    };
    const result = queue.current.then(run, run);
    queue.current = result.catch(() => {});
    return result;
  }
  async function recast(shotId: number, characterId: number, on: boolean) {
    const id = await saveWords(shotId);
    // Its words need sorting out first, and the page already says so.
    if (shotId ? !id : words.latest.current[0]) return;
    const saved = await update((all) => {
      if (!id)
        return all.length
          ? null
          : [
              {
                title: firstShot.title,
                prompt: '',
                seconds: 5,
                assetId: null,
                characters: [characterId]
              }
            ];
      return all.map((s) => {
        const others = (s.characters || []).filter((c) => c !== characterId);
        return s.id !== id || (on && others.length >= MAX_IN_SHOT)
          ? s
          : { ...s, characters: on ? [...others, characterId] : others };
      });
    });
    if (!shotId) choose(id || saved.shots[0]?.id);
  }

  // Saves what was typed in a shot. Returns its id, which a first shot only
  // gets once it is saved; undefined means the words could not be saved.
  function saveWords(id: number): Promise<number | undefined> {
    if (id) return saveShot(id);
    // One at a time: once an earlier save gave the first shot its place, the
    // words typed since belong there.
    const run = () =>
      !words.latest.current[0] &&
      movieRef.current.shots.some((s) => s.id === placed.current)
        ? saveShot(placed.current)
        : saveShot(0);
    const result = placing.current.then(run, run);
    placing.current = result;
    return result;
  }
  async function saveShot(id: number): Promise<number | undefined> {
    if (!words.latest.current[id]) return id || undefined;
    let sent = words.latest.current[id];
    let failure: 'clash' | 'gone' | 'blank' | undefined;
    let already: number | undefined;
    try {
      const saved = await update((all) => {
        const draftNow = words.latest.current[id];
        failure = undefined;
        if (!draftNow) return null;
        sent = draftNow;
        const at = all.findIndex((s) => s.id === id);
        const title =
          sent.title.trim() || 'Shot ' + ((at < 0 ? all.length : at) + 1);
        const prompt = sent.prompt.trim();
        if (!id) {
          if (!prompt && [firstShot.title, ''].includes(sent.title.trim())) {
            failure = 'blank';
            return null;
          }
          // An earlier save landed but its answer was lost.
          already = all.find(
            (s) => s.title === title && s.prompt === prompt
          )?.id;
          if (already) return null;
          return [...all, { title, prompt, seconds: 5, assetId: null }];
        }
        const s = all[at];
        if (!s) failure = 'gone';
        else if (s.title === title && s.prompt === prompt) return null;
        else if (s.title !== sent.base.title || s.prompt !== sent.base.prompt)
          failure = 'clash';
        if (failure) return null;
        return all.map((x) => (x.id === id ? { ...x, title, prompt } : x));
      });
      if (failure === 'gone' || failure === 'blank') {
        words.drop(id);
        return undefined;
      }
      if (failure === 'clash') {
        setClash(id);
        return undefined;
      }
      const found = id
        ? saved.shots.find((s) => s.id === id)
        : already
          ? saved.shots.find((s) => s.id === already)
          : saved.shots[saved.shots.length - 1];
      if (!found) return undefined;
      words.settle(id, sent, found);
      // Clearing a shot's words takes its request back.
      if (asks && !found.prompt.trim()) refresh((c) => c + 1);
      if (!id) {
        placed.current = found.id;
        choose((current) => current || found.id);
      }
      return found.id;
    } catch (err: any) {
      report(
        errorText(
          err,
          'Couldn’t save your words. They’re kept on this device. Try again in a moment.'
        )
      );
      return undefined;
    }
  }

  async function addShot() {
    if (adding.current) return;
    adding.current = true;
    try {
      if (shot) await saveWords(shot.id);
      const saved = await update((all) => [
        ...all,
        {
          title: 'Shot ' + (all.length + 1),
          prompt: '',
          seconds: 5,
          assetId: null
        }
      ]);
      pickShot(saved.shots[saved.shots.length - 1].id);
      window.setTimeout(() => area.current?.focus(), 50);
    } catch (err: any) {
      report(errorText(err, 'Couldn’t add a shot. Try again.'));
    } finally {
      adding.current = false;
    }
  }
  // Saved once, when the slider is let go.
  function saveLength({ id }: Shot) {
    if (slide === undefined) return;
    const seconds = slide;
    const dialog = fromDialog();
    void update((all) =>
      all.some((s) => s.id === id && s.seconds !== seconds)
        ? all.map((s) => (s.id === id ? { ...s, seconds } : s))
        : null
    )
      .catch((err) => dialog.fail(errorText(err, 'Couldn’t save the length.')))
      .finally(() => {
        if (dialog.here())
          setSlide((now) => (now === seconds ? undefined : now));
      });
  }
  async function move(id: number, to: number) {
    const dialog = fromDialog();
    const inDialog = Boolean(modal);
    try {
      await update((all) => {
        const item = all.find((s) => s.id === id);
        if (!item) return null;
        const rest = all.filter((s) => s.id !== id);
        rest.splice(to, 0, item);
        return rest;
      });
    } catch (err: any) {
      (inDialog ? dialog.fail : report)(
        errorText(err, 'Couldn’t move this shot. Try again.')
      );
    }
  }
  async function removeShot() {
    if (!shot) return;
    const dialog = fromDialog();
    try {
      await update((all) => all.filter((s) => s.id !== shot.id));
      words.drop(shot.id);
      unsure.current.delete(shot.id);
      choose(shots[index ? index - 1 : 1]?.id);
      dialog.close();
      refresh((c) => c + 1);
    } catch (err: any) {
      dialog.fail(errorText(err, 'Couldn’t remove this shot. Try again.'));
    }
  }
  async function restore(revision: number) {
    const dialog = fromDialog();
    try {
      // In line behind any words still being saved.
      await save(() => ({ restoreRevision: revision }));
      dialog.close();
      refresh((c) => c + 1);
    } catch (err: any) {
      dialog.fail(errorText(err, 'Couldn’t restore this version. Try again.'));
    }
  }

  // ---- filming and choosing
  async function act(id: number, work: () => Promise<void>) {
    if (actingRef.current) return;
    actingRef.current = true;
    setActing(id);
    report('');
    try {
      await work();
    } finally {
      actingRef.current = false;
      setActing(undefined);
      refresh((c) => c + 1);
    }
  }
  function make(payOwn: boolean) {
    if (!shot) return;
    void act(shot.id, async () => {
      const id = await saveWords(shot.id);
      if (!id) return;
      const newest = Math.max(
        0,
        ...takes.filter((t) => t.shotId === id).map((t) => t.id)
      );
      const last = unsure.current.get(id);
      const request =
        last && last.after === newest
          ? last
          : { requestId: crypto.randomUUID(), after: newest };
      unsure.current.set(id, request);
      try {
        await api.make(id, {
          requestId: request.requestId,
          quotedUnits: price,
          payOwn
        });
        unsure.current.delete(id);
      } catch (err: any) {
        if (unconfirmed(err)) {
          report(
            'Couldn’t tell if filming started. Press the button again to check. It won’t film twice.'
          );
          return;
        }
        if (settles(err)) unsure.current.delete(id);
        if (accessLost(err) && err.response?.status !== 403) revoke(true);
        else
          report(
            err.response?.data?.code === 'movie_fund_shortfall'
              ? 'This movie’s Battery just ran out. Press again to use your own.'
              : errorText(err, 'Couldn’t start filming. Try again.')
          );
      }
    });
  }
  function decide(take: Take, choice: 'keep' | 'pass') {
    void act(take.shotId, async () => {
      const id = await saveWords(take.shotId);
      if (!id) return;
      try {
        await choosing(take, choice);
        if (choice === 'keep')
          say('“' + (shot?.title || 'Shot') + '” is in your movie.');
        else window.setTimeout(() => area.current?.focus(), 50);
      } catch (err: any) {
        report(errorText(err, 'Couldn’t save your choice. Try again.'));
      }
    });
  }
  function useTake(take: Take) {
    void act(take.shotId, async () => {
      try {
        await choosing(take, 'keep');
        say('That take is in your movie now.');
      } catch (err: any) {
        report(errorText(err, 'Couldn’t use this take. Try again.'));
      }
    });
  }
  async function choosing(take: Take, choice: 'keep' | 'pass') {
    const before = changes.current;
    const { movie: next } = await api.decide(take.id, choice);
    if (before === changes.current || next.revision > movieRef.current.revision)
      accept(next);
    // Show the result now; the next refresh brings its playback link.
    setLibrary(
      (l) =>
        l && {
          ...l,
          takes: l.takes.map((t) =>
            t.id === take.id
              ? {
                  ...t,
                  status: 'ready' as const,
                  waiting: false,
                  receivedAt: 0
                }
              : t
          )
        }
    );
  }

  // ---- dialogs
  // Work started in a dialog may finish after it is gone: its problem then
  // shows on the page, and it never touches the dialog opened since.
  function fromDialog() {
    const run = dialogRun.current;
    const here = () => run === dialogRun.current;
    return {
      here,
      close: () => here() && close(),
      fail: (message: string) => (here() ? reportModal : report)(message)
    };
  }
  function close() {
    if (exported !== undefined) return;
    dialogRun.current++;
    setSlide(undefined);
    show(undefined);
  }
  function launch(name: Dialog) {
    setReel(false);
    video.current?.pause();
    reportModal('');
    setSlide(undefined);
    const run = ++dialogRun.current;
    show(name);
    if (name === 'Version history') {
      setVersions(undefined);
      api
        .history()
        .then((r) => setVersions(r.versions))
        .catch(
          () =>
            run === dialogRun.current &&
            reportModal('Couldn’t load earlier versions.')
        );
    }
    if (name === 'Invite teammates') {
      setContributors(undefined);
      void loadTeam();
    }
  }
  async function loadTeam() {
    const run = dialogRun.current;
    try {
      setContributors((await loadContributors(buildId)).contributors);
    } catch {
      if (run === dialogRun.current) reportModal('Couldn’t load your team.');
    }
  }
  function reload() {
    report('');
    setClash(undefined);
    reloadedUrl.current = '';
    setLibrary(undefined);
    refresh((c) => c + 1);
  }
  async function download() {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    let audio: AudioContext | undefined;
    try {
      // Must start inside the press for sound to be allowed.
      audio = AudioCtx && new AudioCtx();
      if (audio?.state === 'suspended') void audio.resume().catch(() => {});
    } catch {
      audio = undefined;
    }
    const control = new AbortController();
    exporting.current = control;
    setExported(0);
    reportModal('');
    let handedOff = false;
    try {
      const { movie: latest } = await api.open();
      if (!latest.canEdit || latest.revision !== movieRef.current.revision) {
        accept(latest);
        reportModal('The movie just changed. Check it, then export again.');
        return;
      }
      const { takes: approved } = await api.takes();
      handedOff = true;
      await exportCut(latest, approved, control.signal, setExported, audio);
      show(undefined);
    } catch {
      if (!control.signal.aborted)
        reportModal('Couldn’t export. Keep this tab open and try again.');
    } finally {
      if (!handedOff && audio && audio.state !== 'closed')
        void audio.close().catch(() => {});
      setExported(undefined);
      exporting.current = null;
    }
  }
}

// Playback links change on every refresh. Keep one that still has minutes left
// so videos don't restart: 10 of 15 for saved takes, 7 of 10 for new ones.
function keepUrls(previous: Library | undefined, fresh: Library): Library {
  if (!previous) return fresh;
  const now = Date.now();
  const old = new Map(previous.takes.map((t) => [t.id, t]));
  return {
    ...fresh,
    takes: fresh.takes.map((t) => {
      const last = old.get(t.id);
      return t.url &&
        last?.url &&
        last.receivedAt &&
        last.status === t.status &&
        now >= last.receivedAt &&
        now - last.receivedAt < (t.waiting ? 420000 : 600000)
        ? { ...t, url: last.url, receivedAt: last.receivedAt }
        : t;
    })
  };
}
