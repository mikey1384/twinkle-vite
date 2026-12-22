import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '~/contexts';
import Shell from '~/components/ArtifactWorkspace/ArtifactWorkspaceShell';
import ProjectChannel from '~/components/Build/ProjectChannel';
import Modal from '~/components/Modal';
import AiEnergyCard from '~/components/AiEnergyCard';
import VideoPlayer from '~/components/VideoPlayer';
import Icon from '~/components/Icon';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import { getAiEnergyDisplay } from '~/helpers/aiEnergyDisplay';
import ContributorInvitePicker from '../Editor/ContributorInvitePicker';
import {
  readyUrl,
  useMovies,
  type Library,
  type ProductionFund,
  type Movie,
  type Shot,
  type Version
} from './api';
import Cut, { Tool } from './Cut';
import { DirectorProposalPanel } from './ProducerReview';
import { editor, panel, shell } from './styles';
import { exportCut } from './export';

type Dialog =
  | 'Add shot'
  | 'Edit shot'
  | 'Takes'
  | 'Direct a take'
  | 'Cut history'
  | 'Invite teammates'
  | 'Export movie';
type Draft = Omit<Shot, 'id'> & { id?: number };
interface Intent {
  revision: number;
  shotId: number;
  requestId: string;
  energyUnits: number;
  funding?: 'movie';
}
const empty: Draft = { title: '', prompt: '', assetId: null, seconds: 5 };
const isPending = (s: string) =>
  s === 'queued' ||
  s === 'dispatching' ||
  s === 'rendering' ||
  s === 'checking';
const date = (seconds: number) => new Date(seconds * 1000).toLocaleString();

export default function Studio({
  initial,
  userId
}: {
  initial: Movie;
  userId: number;
}) {
  const navigate = useNavigate();
  const { buildId } = initial;
  const { open, save, takes, history, generate, fund } = useMovies(
    userId,
    buildId
  );
  const loadContributors = useAppContext(
    (v) => v.requestHelpers.loadBuildContributors
  );
  const [production, setProduction] =
    useState<Extract<ProductionFund, { team: true }>>();
  const unresolved = useRef(new Map<number, Intent>());
  const [submitted, setSubmitted] = useState(false);
  const [movie, setMovie] = useState(initial);
  const [selected, choose] = useState<number>();
  const [library, setLibrary] = useState<Library>();
  const [error, report] = useState('');
  const [offline, setOffline] = useState(false);
  const [conflict, setConflict] = useState(false);
  const modalRead = useRef(0);
  const [busy, setBusy] = useState(false);
  const [modal, show] = useState<Dialog>();
  const [draft, edit] = useState<Draft>(empty);
  const [versions, setVersions] = useState<Version[]>();
  const [contributors, setContributors] =
    useState<
      React.ComponentProps<typeof ContributorInvitePicker>['contributors']
    >();
  const [intent, setIntent] = useState<Intent>();
  const [progress, progressTo] = useState(0);
  const [cycle, refresh] = useState(0);
  const [preview, resetPreview] = useState(0);
  const [revoked, revoke] = useState(false);
  const [producerMode, setProducerMode] = useState(false);
  const exporting = useRef<AbortController | null>(null);
  const drag = useRef<number | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const { shots, canEdit, revision } = movie;
  const dialogId = modalRead.current;
  const index = Math.max(
    0,
    shots.findIndex((s) => s.id === selected)
  );
  const shot = shots[index];
  const assets = library?.takes || [];
  const quote = library?.quote;
  const energy = getAiEnergyDisplay(library?.aiUsagePolicy);
  const current = assets.filter((t) => t.shotId === shot?.id);
  const pending = current.some((t) => isPending(t.status));
  const complete =
    shots.length > 0 && shots.every((s) => !!readyUrl(assets, s));
  const canRender =
    !producerMode &&
    library?.enabled &&
    quote &&
    shot?.prompt &&
    quote.energyUnits > 0;
  const stageError = (error || offline) && (
    <div role="alert">
      {error || 'Couldn’t refresh. Retrying…'}
      {conflict && (
        <button className="tool" disabled={busy} onClick={reloadCut}>
          {modal === 'Edit shot' || modal === 'Add shot'
            ? 'Discard edits and reload cut'
            : 'Reload current cut'}
        </button>
      )}
    </div>
  );
  useEffect(() => {
    if (revoked || (modal && modal !== 'Direct a take')) return;
    let active = true;
    void fund()
      .then((f) => {
        if (active && f?.team) setProduction(f);
      })
      .catch(() => {
        if (active) setProduction(undefined);
      });
    return () => {
      active = false;
    };
    // Account and movie changes remount this view. Request helpers change every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revoked, modal, cycle]);
  useEffect(() => () => exporting.current?.abort(), []);
  useEffect(() => {
    strip.current?.children[index]?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest'
    });
  }, [index]);
  useEffect(() => {
    if (revoked || busy) return;
    let active = true;
    let timer: number;
    async function poll() {
      if (!active || document.hidden) return;
      let interval = 30000;
      try {
        const library = await takes();
        if (!active) return;
        // Grant URLs rotate on every poll. Keep a still-approved source for
        // up to ten minutes of its fifteen-minute life to avoid repeatedly
        // restarting the player and all timeline thumbnails.
        const now = Date.now();
        setLibrary((previous) => {
          if (!previous) return library;
          const old = new Map(previous.takes.map((t) => [t.id, t]));
          return {
            ...library,
            takes: library.takes.map((t) => {
              const cached = old.get(t.id);
              if (
                t.url &&
                cached?.url &&
                cached.receivedAt &&
                now >= cached.receivedAt &&
                now - cached.receivedAt < 600000
              )
                return { ...t, url: cached.url, receivedAt: cached.receivedAt };
              return t;
            })
          };
        });
        if (library.takes.some((t) => isPending(t.status))) interval = 5000;
        if (!modal) {
          const { movie: loaded } = await open();
          if (active)
            setMovie((prev) =>
              loaded.revision >= prev.revision ? loaded : prev
            );
        }
        if (active) setOffline(false);
      } catch (err: any) {
        if (active) {
          if (
            [401, 403, 404].includes(err.response?.status) ||
            err.code === 'account_changed'
          )
            revoke(true);
          else {
            // A transient read failure does not withdraw a valid playback grant.
            // Membership failures above still close the workspace immediately.
            setOffline(true);
            interval = 5000;
          }
        }
      } finally {
        if (active) timer = window.setTimeout(poll, interval);
      }
    }
    void poll();
    const onVisible = () => {
      if (!document.hidden) refresh((c) => c + 1);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // Request helpers are account-bound. Restart only when that identity or view changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildId, userId, cycle, modal, busy, revoked]);
  if (revoked)
    return (
      <button onClick={() => navigate('/build/movies')}>
        Movie unavailable · Back to movies
      </button>
    );
  const stage = (
    <div className={editor}>
      <Cut
        key={preview}
        shots={shots}
        takes={assets}
        index={index}
        select={select}
        paused={!!modal || busy}
        add={canEdit ? () => launch('Add shot') : undefined}
        onExpired={() =>
          report('Playback stopped. Reload the movie to refresh your take.')
        }
      />
      {shot && (
        <div className="timeline">
          <div className="line title">
            <strong>
              {index + 1} · {shot.title}
            </strong>
            {canEdit && (
              <button
                className="tool"
                disabled={busy || shots.length >= 60}
                onClick={() => launch('Add shot')}
              >
                <Icon icon="plus" /> Add shot
              </button>
            )}
          </div>
          <div className="clips" ref={strip}>
            {shots.map((s, i) => {
              const url = readyUrl(assets, s);
              return (
                <button
                  key={s.id}
                  className="tool"
                  disabled={busy}
                  aria-pressed={index === i}
                  draggable={canEdit}
                  onDragStart={() => {
                    drag.current = s.id;
                  }}
                  onDragEnd={() => {
                    drag.current = null;
                  }}
                  onDragOver={(e) => {
                    if (canEdit) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const from = shots.findIndex((x) => x.id === drag.current);
                    if (canEdit && from >= 0) move(from, i);
                  }}
                  onClick={() => {
                    resetPreview((p) => p + 1);
                    select(i);
                  }}
                >
                  {url ? (
                    <video
                      className="frame"
                      muted
                      playsInline
                      preload="metadata"
                      src={url + '#t=0.1'}
                    />
                  ) : (
                    <div className="frame">
                      <Icon icon="film" />
                    </div>
                  )}
                  <small>{s.seconds}s</small>
                  <span>
                    {i + 1}. {s.title}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="line actions-row">
            {canEdit && (
              <>
                <Tool
                  label="Move shot left"
                  icon="arrow-left"
                  disabled={busy || !index}
                  onClick={() => move(index, index - 1)}
                />
                <Tool
                  label="Move shot right"
                  icon="arrow-right"
                  disabled={busy || index === shots.length - 1}
                  onClick={() => move(index, index + 1)}
                />
                <button
                  className="tool"
                  disabled={busy}
                  onClick={() => launch('Edit shot')}
                >
                  Edit shot
                </button>
              </>
            )}
            <button
              className="tool"
              disabled={busy}
              onClick={() => launch('Takes')}
            >
              Takes
              {pending
                ? ' · Working'
                : current.length
                  ? ' · ' + current.length
                  : ''}
            </button>
            {!producerMode && (
              <button
                className="tool primary"
                disabled={busy || !canRender}
                onClick={() => launch('Direct a take')}
              >
                Direct a take
              </button>
            )}
          </div>
          {producerMode ? (
            <p>
              Direct video generation is paused during producer review. You can
              still watch saved takes and send a saved shot idea for creative
              sign-off.
            </p>
          ) : (
            <>
              {!library?.enabled && (
                <p>
                  {library
                    ? 'Rendering isn’t available yet. You can still plan your shots.'
                    : 'Checking rendering…'}
                </p>
              )}
              {library?.enabled && !shot.prompt && (
                <p>
                  {canEdit
                    ? 'Add a direction in Edit shot to make a take.'
                    : 'The owner needs to add a direction first.'}
                </p>
              )}
            </>
          )}
          {canEdit && (
            <DirectorProposalPanel
              userId={userId}
              buildId={buildId}
              revision={revision}
              shot={shot}
              disabled={busy}
              hideForDraft={modal === 'Add shot' || modal === 'Edit shot'}
              refreshKey={cycle}
              onModeChange={setProducerMode}
              onReloadCut={reloadCut}
            />
          )}
        </div>
      )}
    </div>
  );
  return (
    <>
      <Shell
        mode="page"
        title={movie.title}
        subtitle={busy ? 'Working…' : 'Saved · v' + revision}
        enableFullscreen
        onClose={() => navigate('/build/movies')}
        closeLabel="Back to movies"
        className={shell}
        mobileChatTriggerLabel="Team Chat"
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
          canEdit ? (
            <GameCTAButton
              size="sm"
              disabled={busy || !complete}
              icon="download"
              onClick={() => launch('Export movie')}
            >
              Export
            </GameCTAButton>
          ) : undefined
        }
        overflowActions={
          <>
            {production && (
              <button
                disabled={busy}
                onClick={() => navigate('/build/movies/' + buildId + '/fund')}
              >
                <Icon icon="users" /> Production fund
              </button>
            )}
            <button disabled={busy} onClick={() => launch('Cut history')}>
              <Icon icon="history" /> Cut history
            </button>
            <button
              disabled={busy}
              onClick={() => {
                report('');
                setLibrary(undefined);
                refresh((c) => c + 1);
                resetPreview((n) => n + 1);
              }}
            >
              <Icon icon="redo" /> Reload movie
            </button>
            {canEdit && (
              <button
                disabled={busy}
                onClick={() => launch('Invite teammates')}
              >
                <Icon icon="users" /> Invite teammates
              </button>
            )}
          </>
        }
        error={!modal && stageError}
        stageSlot={stage}
      />
      {modal && (
        <Modal
          isOpen
          hasHeader
          title={modal}
          onClose={close}
          modalKey="MovieStudio"
          size="md"
          showCloseButton={!busy}
          closeOnEscape={!busy}
          closeOnBackdropClick={!busy}
        >
          <div className={panel}>
            {stageError}
            {(modal === 'Add shot' || modal === 'Edit shot') && (
              <>
                <label>
                  Shot name
                  <input
                    maxLength={100}
                    disabled={busy}
                    value={draft.title}
                    onChange={(e) => edit({ ...draft, title: e.target.value })}
                  />
                </label>
                <label>
                  Duration · {draft.seconds}s
                  <input
                    type="range"
                    min={1}
                    max={5}
                    disabled={busy}
                    value={draft.seconds}
                    onChange={(e) =>
                      edit({ ...draft, seconds: Number(e.target.value) })
                    }
                  />
                </label>
                <label>
                  Direction
                  <textarea
                    placeholder="What happens in this shot?"
                    maxLength={1200}
                    disabled={busy}
                    value={draft.prompt}
                    onChange={(e) => edit({ ...draft, prompt: e.target.value })}
                  />
                </label>
                <div className="line">
                  {draft.id && (
                    <button
                      className="tool"
                      disabled={busy}
                      onClick={() =>
                        commit(
                          { shots: shots.filter((s) => s.id !== draft.id) },
                          Math.max(0, index - 1)
                        )
                      }
                    >
                      Remove shot
                    </button>
                  )}
                  <button
                    className="tool primary"
                    disabled={busy || !draft.title.trim()}
                    onClick={() =>
                      commit(
                        {
                          shots: draft.id
                            ? shots.map((s) => (s.id === draft.id ? draft : s))
                            : [...shots, draft]
                        },
                        draft.id ? index : shots.length
                      )
                    }
                  >
                    {busy ? 'Saving…' : draft.id ? 'Save changes' : 'Add shot'}
                  </button>
                </div>
              </>
            )}
            {modal === 'Takes' && shot && (
              <>
                <strong>{shot.title}</strong>
                <p>{shot.prompt}</p>
                {!current.length && (
                  <p>
                    {producerMode
                      ? 'No takes yet. Send a shot to the producer to get started.'
                      : 'No takes yet. Direct a take to generate a clip.'}
                  </p>
                )}
                {current.map((t) => (
                  <article key={t.id}>
                    <strong>
                      {date(t.createdAt)} ·{' '}
                      {t.userId === userId ? 'Your take' : 'Team take'}
                    </strong>
                    {t.status === 'ready' && t.url ? (
                      <>
                        <VideoPlayer
                          fileType="video"
                          src={t.url}
                          width="100%"
                          height="auto"
                          initialTime={0}
                          playsInline
                          preload="metadata"
                          onPlay={() => {}}
                        />
                        <small>AI-generated</small>
                        {t.id === shot.assetId ? (
                          <b>In cut</b>
                        ) : (
                          canEdit && (
                            <button
                              className="tool primary"
                              disabled={busy}
                              onClick={() =>
                                commit(
                                  {
                                    shots: shots.map((s) =>
                                      s === shot ? { ...s, assetId: t.id } : s
                                    )
                                  },
                                  index
                                )
                              }
                            >
                              Use this take
                            </button>
                          )
                        )}
                      </>
                    ) : (
                      <span>
                        {t.status === 'checking'
                          ? 'Checking safety…'
                          : t.status === 'failed'
                            ? 'Couldn’t deliver this take.'
                            : t.status === 'queued'
                              ? 'Queued'
                              : 'Rendering…'}
                      </span>
                    )}
                  </article>
                ))}
              </>
            )}
            {modal === 'Direct a take' && !producerMode && shot && intent && (
              <>
                <strong>{shot.title}</strong>
                <p>{shot.prompt}</p>
                <p>
                  Generate one silent {quote?.seconds}-second AI take.{' '}
                  {shot.seconds !== quote?.seconds
                    ? 'Your cut uses the first ' +
                      shot.seconds +
                      (shot.seconds === 1 ? ' second. ' : ' seconds. ')
                    : ''}
                  Your team can watch it once it passes safety checks.{' '}
                  {intent.funding
                    ? 'Only the production fund is used.'
                    : 'Only your Battery is used.'}
                </p>
                {canEdit && (production?.canManage || intent.funding) && (
                  <div className="line">
                    <button
                      className="tool"
                      aria-pressed={!intent.funding}
                      disabled={busy || submitted}
                      onClick={() =>
                        setIntent({ ...intent, funding: undefined })
                      }
                    >
                      My Battery
                    </button>
                    <button
                      className="tool"
                      aria-pressed={!!intent.funding}
                      disabled={
                        busy ||
                        submitted ||
                        !production?.canManage ||
                        production.spendableUnits < intent.energyUnits
                      }
                      onClick={() => setIntent({ ...intent, funding: 'movie' })}
                    >
                      Production fund
                    </button>
                    <span>
                      {production
                        ? production.spendableUnits.toLocaleString() +
                          ' Energy available in the fund'
                        : 'Fund unavailable'}
                    </span>
                  </div>
                )}
                {!intent.funding && energy.percent !== null && (
                  <AiEnergyCard
                    variant="inline"
                    energyPercent={energy.percent}
                    energyPolicy={library?.aiUsagePolicy}
                    refillTimeDisplay="popover"
                  />
                )}
                <button
                  className="tool primary"
                  disabled={
                    busy ||
                    !canRender ||
                    (!!intent.funding &&
                      !submitted &&
                      (!production?.canManage ||
                        production.spendableUnits < intent.energyUnits)) ||
                    (!submitted && quote?.energyUnits !== intent.energyUnits)
                  }
                  onClick={renderTake}
                >
                  {busy
                    ? 'Requesting…'
                    : submitted
                      ? 'Retry the same take'
                      : (intent.funding ? 'Use fund up to ' : 'Use up to ') +
                        intent.energyUnits.toLocaleString() +
                        ' Energy'}
                </button>
                {!submitted && quote?.energyUnits !== intent.energyUnits && (
                  <p>Reopen this request to get the latest price.</p>
                )}
              </>
            )}
            {modal === 'Cut history' &&
              (!versions ? (
                <p>Loading versions…</p>
              ) : (
                versions.map((v) => (
                  <div className="line" key={v.revision}>
                    v{v.revision} · {date(v.updatedAt)}{' '}
                    {v.revision === revision ? (
                      <b>Current cut</b>
                    ) : (
                      canEdit && (
                        <button
                          className="tool"
                          disabled={busy}
                          onClick={() =>
                            commit({ restoreRevision: v.revision }, 0)
                          }
                        >
                          Restore
                        </button>
                      )
                    )}
                  </div>
                ))
              ))}
            {modal === 'Invite teammates' && contributors && (
              <ContributorInvitePicker
                buildId={buildId}
                contributors={contributors}
                confirmModalOverModal
                onInvited={() => getTeam(dialogId)}
              />
            )}
            {modal === 'Export movie' && (
              <>
                <p>
                  Save the current cut with audio and an AI-generated label.
                  Keep this tab visible while it plays through.
                </p>
                {busy ? (
                  <>
                    <progress value={progress} max={shots.length} />
                    <button
                      className="tool"
                      onClick={() => exporting.current?.abort()}
                    >
                      Cancel export
                    </button>
                  </>
                ) : (
                  <button className="tool primary" onClick={download}>
                    Download movie
                  </button>
                )}
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
  function select(i: number) {
    choose(shots[i]?.id);
  }
  function close() {
    if (!busy) {
      modalRead.current++;
      setConflict(false);
      show(undefined);
      report('');
    }
  }
  function launch(name: Dialog) {
    if (busy || (name === 'Direct a take' && producerMode)) return;
    const readId = ++modalRead.current;
    setConflict(false);
    report('');
    show(name);
    if (name === 'Add shot' || name === 'Edit shot')
      edit(name === 'Add shot' ? empty : shot);
    setSubmitted(false);
    if (name === 'Direct a take' && quote) {
      const prior = unresolved.current.get(shot.id);
      if (prior?.revision === revision) {
        setIntent(prior);
        setSubmitted(true);
        report(
          'The previous request is unconfirmed. Retry it to check the same take.'
        );
        return;
      }
      setIntent({
        shotId: shot.id,
        revision,
        requestId: crypto.randomUUID(),
        energyUnits: quote.energyUnits
      });
    }
    if (name === 'Cut history') {
      setVersions(undefined);
      void history()
        .then((r) => {
          if (readId === modalRead.current) setVersions(r.versions);
        })
        .catch(() => {
          if (readId === modalRead.current)
            report('Couldn’t load cut history.');
        });
    }
    if (name === 'Invite teammates') {
      setContributors(undefined);
      void getTeam(readId);
    }
  }
  async function getTeam(readId: number) {
    if (readId !== modalRead.current) return;
    try {
      const result = await loadContributors(buildId);
      if (readId === modalRead.current) setContributors(result.contributors);
    } catch {
      if (readId === modalRead.current) report('Couldn’t load your team.');
    }
  }
  async function reloadCut() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await open();
      setMovie(result.movie);
      setIntent(undefined);
      refresh((c) => c + 1);
      resetPreview((p) => p + 1);
      close();
    } catch (err: any) {
      if (
        [401, 403, 404].includes(err.response?.status) ||
        err.code === 'account_changed'
      )
        revoke(true);
      else report('Couldn’t retrieve the current cut.');
    } finally {
      setBusy(false);
    }
  }
  function move(from: number, to: number) {
    if (from === to || busy) return;
    const next = [...shots];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    void commit({ shots: next }, to);
  }
  async function commit(change: Parameters<typeof save>[1], next: number) {
    if (busy || !canEdit) return;
    setConflict(false);
    setBusy(true);
    report('');
    try {
      const result = await save(revision, change);
      setMovie(result.movie);
      choose(result.movie.shots[next]?.id);
      resetPreview((p) => p + 1);
      show(undefined);
    } catch (err: any) {
      setConflict(err.response?.status === 409);
      report(
        err.response?.data?.error ||
          'Couldn’t save. Check your connection and try again.'
      );
    } finally {
      setBusy(false);
    }
  }
  async function renderTake() {
    if (!intent || busy || !canRender) return;
    setConflict(false);
    setBusy(true);
    report('');
    try {
      unresolved.current.set(intent.shotId, intent);
      setSubmitted(true);
      await generate(intent);
      unresolved.current.delete(intent.shotId);
      show('Takes');
    } catch (err: any) {
      const status = err.response?.status,
        code = err.response?.data?.code;
      setConflict(code === 'movie_revision_conflict');
      if (
        status >= 400 &&
        status < 500 &&
        status !== 408 &&
        status !== 425 &&
        !(submitted && status === 429 && code !== 'movie_admission_refused')
      ) {
        unresolved.current.delete(intent.shotId);
        setSubmitted(false);
        // A confirmed rejection ends this attempt. Never change the payer
        // under the old id or silently accept a revised price.
        setIntent({ ...intent, requestId: crypto.randomUUID() });
        if (code === 'movie_quote_changed') {
          setLibrary(undefined);
          refresh((c) => c + 1);
        }
        if (code === 'movie_fund_shortfall') {
          setProduction(undefined);
          refresh((c) => c + 1);
        }
      }
      report(
        err.response?.data?.error ||
          'Couldn’t confirm this take. Retry here to check the same request.'
      );
    } finally {
      setBusy(false);
    }
  }
  async function download() {
    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext
        : undefined;
    let audioContext: AudioContext | undefined;
    if (AudioCtx) {
      try {
        audioContext = new AudioCtx();
        if (audioContext.state === 'suspended') {
          void audioContext.resume().catch(() => {});
        }
      } catch {
        audioContext = undefined;
      }
    }
    const ctrl = new AbortController();
    exporting.current = ctrl;
    setBusy(true);
    progressTo(0);
    report('');
    let handedOff = false;
    try {
      const { movie: latest } = await open();
      if (!latest.canEdit || latest.revision !== revision) {
        report('The cut changed. Reload before exporting.');
        return;
      }
      const { takes: approved } = await takes();
      handedOff = true;
      await exportCut(latest, approved, ctrl.signal, progressTo, audioContext);
      show(undefined);
    } catch {
      if (!ctrl.signal.aborted)
        report(
          'Couldn’t export the movie. Check your takes and try again in a visible tab.'
        );
    } finally {
      if (!handedOff && audioContext && audioContext.state !== 'closed') {
        void audioContext.close().catch(() => {});
      }
      setBusy(false);
      exporting.current = null;
    }
  }
}
