import React, { useRef, useState } from 'react';
import API from '~/constants/URL';
import Icon from '~/components/Icon';
import Modal from '~/components/Modal';
import * as team from '~/components/Build/ProjectChannel/styles';
import type { useMovies, Movie, MovieCharacter, Shot } from './api';
import { unconfirmed } from './shots';
import { castClass, characterClass } from './styles';

// The most that can be in one shot, and in one movie.
export const MAX_IN_SHOT = 2;
const IN_MOVIE = 12;

interface Draft {
  name: string;
  looks: string;
  // The newest drawing, and the words it was drawn from.
  drawn?: MovieCharacter;
  busy?: 'drawing' | 'saving' | 'removing';
  error?: string;
  // Repeated when an answer was lost, so nobody pays twice for one drawing.
  requestId?: string;
}

export function CharacterPicture({
  character,
  face
}: {
  character: { name: string; url: string | null };
  face?: boolean;
}) {
  const [lost, setLost] = useState('');
  const src = character.url || '';
  if (!src || lost === src) return <Icon icon="user" />;
  const picture = (
    <img
      src={API + src}
      alt={face ? '' : character.name}
      onError={() => setLost(src)}
    />
  );
  return face ? <i className="face">{picture}</i> : picture;
}

// The people of a movie. This lives in the Studio, not in the row, so a
// drawing someone paid for is still there after they close the form.
export default function useCharacters({
  api,
  movie,
  inLine,
  change,
  settled,
  report
}: {
  api: ReturnType<typeof useMovies>;
  movie: Movie;
  // Runs behind the saves that are already on their way.
  inLine: (work: () => Promise<Movie>) => Promise<Movie>;
  // Puts someone in a shot or takes them out. Makes the movie's first shot
  // when it has none.
  change: (shot: Shot, characterId: number, on: boolean) => Promise<unknown>;
  // Saves the words of a shot. Its id, once it has one.
  settled: (shot: Shot) => Promise<number | undefined>;
  report: (message: string) => void;
}) {
  // One draft per character being changed; 0 is a new one.
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const latest = useRef(drafts);
  const [open, setOpen] = useState<{ id: number; shot: Shot }>();
  const [switching, setSwitching] = useState(false);
  const all = movie.characters;
  const canWrite = movie.canWrite ?? movie.canEdit;

  function write(id: number, next: Partial<Draft> | null) {
    const { [id]: now, ...rest } = latest.current;
    latest.current = next
      ? { ...rest, [id]: { ...(now || start(id)), ...next } }
      : rest;
    setDrafts(latest.current);
  }
  // Only the form this was about: another may have been opened since.
  const shut = (id: number) =>
    setOpen((now) => (now?.id === id ? undefined : now));
  function start(id: number): Draft {
    const c = all?.find((x) => x.id === id);
    return { name: c?.name || '', looks: c?.looks || '', drawn: c };
  }

  function row(shot: Shot, locked: boolean) {
    // An older server has no characters.
    if (!all || (!canWrite && !all.length)) return null;
    const here = shot.characters || [];
    const cast = all.filter((c) => !c.removed);
    const shown = all.filter((c) => !c.removed || here.includes(c.id));
    return (
      <div
        className={castClass + (shown.length ? ' cast' : '')}
        role="group"
        aria-label="Characters"
      >
        <b>Characters</b>
        <div>
          {shown.map((c) => {
            const inShot = here.includes(c.id);
            const full = !inShot && here.length >= MAX_IN_SHOT;
            return (
              <span key={c.id} className={inShot ? 'who in' : 'who'}>
                <button
                  type="button"
                  aria-pressed={inShot}
                  disabled={!canWrite || locked || switching || full}
                  onClick={() => void toggle(shot, c.id, !inShot)}
                >
                  <CharacterPicture character={c} face />
                  <span>
                    <b>{c.name}</b>
                    <small>
                      {inShot
                        ? 'In this shot'
                        : full
                          ? 'Two at a time'
                          : canWrite && !locked
                            ? 'Tap to add'
                            : 'Not in this shot'}
                    </small>
                  </span>
                </button>
                {canWrite && !c.removed && (
                  <button
                    type="button"
                    className="edit"
                    aria-label={'Change ' + c.name}
                    title={'Change ' + c.name}
                    onClick={() => setOpen({ id: c.id, shot })}
                  >
                    <Icon icon="pencil-alt" />
                  </button>
                )}
              </span>
            );
          })}
          {canWrite && cast.length < IN_MOVIE && (
            <button
              type="button"
              className="new"
              onClick={() => setOpen({ id: 0, shot })}
            >
              <Icon icon="plus" /> Add<span> character</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  function sheet() {
    if (!open) return null;
    const { id, shot } = open;
    const saved = all?.find((c) => c.id === id);
    const draft = drafts[id] || start(id);
    const name = draft.name.trim();
    const looks = draft.looks.trim();
    const { busy } = draft;
    // The saved picture's link is renewed with the movie.
    const drawn = draft.drawn?.id === id && saved ? saved : draft.drawn;
    const same =
      drawn &&
      drawn.name === tidy(draft.name) &&
      drawn.looks === tidy(draft.looks);
    const fresh = drawn && drawn.id !== id;
    const who = name || 'your character';
    return (
      <Modal
        isOpen
        hasHeader
        title={saved ? saved.name : 'New character'}
        onClose={() => setOpen(undefined)}
        modalKey="MovieCharacter"
        size="lg"
        closeOnBackdropClick={!busy}
      >
        <form
          className={characterClass}
          onSubmit={(e) => {
            e.preventDefault();
            if (fresh && same) void use(id, shot, drawn);
          }}
        >
          <div>
            <label>
              Name
              <input
                autoFocus={!saved}
                maxLength={40}
                value={draft.name}
                disabled={Boolean(busy)}
                onChange={(e) =>
                  write(id, { name: e.target.value, requestId: undefined })
                }
              />
            </label>
            <label>
              What do they look like?
              <textarea
                rows={5}
                maxLength={400}
                value={draft.looks}
                disabled={Boolean(busy)}
                placeholder="A small red fox who walks on two legs. Yellow raincoat, green satchel."
                onChange={(e) =>
                  write(id, { looks: e.target.value, requestId: undefined })
                }
              />
            </label>
            <small>Lumine uses these words in every shot {who} is in.</small>
          </div>
          <div>
            <div className={busy === 'drawing' ? 'picture busy' : 'picture'}>
              {drawn && <CharacterPicture key={drawn.id} character={drawn} />}
              {busy === 'drawing' ? (
                <p role="status">
                  <Icon icon="spinner" pulse /> Drawing {who}…
                </p>
              ) : (
                !drawn && <p>Your drawing shows up here.</p>
              )}
            </div>
            <button
              type="button"
              className={
                drawn
                  ? team.secondaryActionBtnClass
                  : team.approvePrimaryBtnClass
              }
              disabled={Boolean(busy) || !name || !looks}
              onClick={() => void draw(id)}
            >
              {drawn ? 'Draw again' : 'Draw'}
            </button>
            <small>Uses about 2% of your AI Energy</small>
          </div>
          <footer>
            {draft.error && <p role="alert">{draft.error}</p>}
            {drawn && !same && !busy && (
              <small>Draw again to use your new words.</small>
            )}
            {fresh && (
              <button
                type="submit"
                className={team.approvePrimaryBtnClass}
                disabled={Boolean(busy) || !same}
              >
                {busy === 'saving' ? 'Saving…' : 'Use this character'}
              </button>
            )}
            {saved && (
              <button
                type="button"
                className={team.subtleBtnClass}
                disabled={Boolean(busy)}
                onClick={() => void remove(id)}
              >
                {busy === 'removing'
                  ? 'Taking out…'
                  : `Take ${saved.name} out of the movie`}
              </button>
            )}
          </footer>
        </form>
      </Modal>
    );
  }

  async function toggle(shot: Shot, characterId: number, on: boolean) {
    setSwitching(true);
    try {
      await change(shot, characterId, on);
    } catch (err: any) {
      report(problem(err, 'Couldn’t change who is in this shot. Try again.'));
    } finally {
      setSwitching(false);
    }
  }

  async function draw(id: number) {
    const now = latest.current[id] || start(id);
    if (now.busy || !now.name.trim() || !now.looks.trim()) return;
    const requestId = now.requestId || crypto.randomUUID();
    write(id, { busy: 'drawing', error: '', requestId });
    try {
      const { character } = await api.drawCharacter({
        name: now.name,
        looks: now.looks,
        requestId,
        ...(id ? { replaces: id } : {})
      });
      write(id, { drawn: character, busy: undefined, requestId: undefined });
    } catch (err: any) {
      const code = err?.response?.data?.code;
      const lost = unconfirmed(err) && code !== 'movie_draw_failed';
      // "Too many presses" says nothing about an earlier press.
      const kept =
        lost || code === 'already_running' || code === 'rate_limited';
      const waiting = code === 'already_running';
      write(id, {
        busy: undefined,
        // Same press again: it can only bring back the drawing already begun.
        requestId: kept ? requestId : undefined,
        error: waiting
          ? 'Still drawing. Press again in a moment to see it.'
          : lost
            ? 'We lost the answer. Press again to check. You won’t pay twice.'
            : problem(err, 'Couldn’t draw that. Try again.')
      });
    }
  }

  async function use(id: number, shot: Shot, drawn: MovieCharacter) {
    if (latest.current[id]?.busy) return;
    write(id, { busy: 'saving', error: '' });
    try {
      const shotId = id ? undefined : await settled(shot);
      await inLine(
        async () =>
          (
            await api.useCharacter(drawn.id, {
              ...(id ? { replaces: id } : {}),
              ...(shotId ? { shotId } : {})
            })
          ).movie
      );
      write(id, null);
      shut(id);
      // The movie had no shot to put them in yet.
      if (!id && !shot.id && !shotId) await toggle(shot, drawn.id, true);
    } catch (err: any) {
      write(id, {
        busy: undefined,
        error: problem(err, 'Couldn’t save this character. Try again.')
      });
    }
  }

  async function remove(id: number) {
    if (latest.current[id]?.busy) return;
    write(id, { busy: 'removing', error: '' });
    try {
      await inLine(async () => (await api.removeCharacter(id)).movie);
      write(id, null);
      shut(id);
    } catch (err: any) {
      write(id, {
        busy: undefined,
        error: problem(err, 'Couldn’t take them out. Try again.')
      });
    }
  }

  return { row, sheet };
}

// The same tidying the server does, to tell whether the words still match.
const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();
const problem = (err: any, fallback: string) =>
  err?.response?.data?.error || fallback;
