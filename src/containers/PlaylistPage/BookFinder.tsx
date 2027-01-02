import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { css } from '@emotion/css';
import Link from '~/components/Link';
import Loading from '~/components/Loading';
import Button from '~/components/Button';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';
import {
  groupByBook,
  type NoteBook,
  type NotePart,
  type NoteVideo
} from './novelNotes';

// Staff asked to find a book's video fast and send it to a parent (Andrew's
// compilation, 2027-01-02). "Share" gives a link that opens that one book.
export default function BookFinder({ playlistId }: { playlistId: number }) {
  const loadPlaylistVideos = useAppContext(
    (v) => v.requestHelpers.loadPlaylistVideos
  );
  const [params, setParams] = useSearchParams();
  const only = params.get('book') || '';
  const [videos, setVideos] = useState<NoteVideo[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [typed, setTyped] = useState('');
  const [session, setSession] = useState(0);

  useEffect(() => {
    let here = true;
    setFailed(false);
    void load();
    return () => {
      here = false;
    };
    async function load() {
      try {
        const data = await loadPlaylistVideos({ playlistId, limit: 500 });
        if (here) setVideos(data.results);
      } catch {
        if (here) setFailed(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playlistId]);

  const books = useMemo(() => groupByBook(videos || []), [videos]);
  const sessions = useMemo(
    () =>
      [...new Set(books.flatMap((book) => book.parts.map((one) => one.session)))]
        .filter(Boolean)
        .sort(),
    [books]
  );
  const shared = books.find((book) => book.slug === only);
  const shown = useMemo(() => {
    if (shared) return [shared];
    const words = plain(typed).split(' ').filter(Boolean);
    return books
      .filter((book) => {
        const text = plain(
          `${book.name} ${book.parts.map((one) => one.video.title).join(' ')}`
        );
        return words.every((word) => text.includes(word));
      })
      .map((book) => ({
        ...book,
        parts: book.parts.filter((one) => !session || one.session === session)
      }))
      .filter((book) => book.parts.length);
  }, [books, session, shared, typed]);

  if (failed) return <p>Could not load the videos. Please reload the page.</p>;
  if (!videos) return <Loading />;
  return (
    <div className={pageClass}>
      {shared ? (
        <Button variant="soft" color="neutral" onClick={() => setParams({})}>
          See all books
        </Button>
      ) : (
        <div className="find">
          <input
            type="search"
            value={typed}
            placeholder="Find a book"
            aria-label="Find a book"
            onChange={(event) => setTyped(event.target.value)}
          />
          <div className="sessions" role="group" aria-label="Session">
            {[0, ...sessions].map((number) => (
              <button
                key={number}
                type="button"
                aria-pressed={session === number}
                onClick={() => setSession(number)}
              >
                {number ? `Session ${number}` : 'All'}
              </button>
            ))}
          </div>
        </div>
      )}
      {shown.length ? (
        <ul className={shared ? 'one' : undefined}>
          {shown.map((book) => (
            <Book key={book.slug} book={book} playlistId={playlistId} />
          ))}
        </ul>
      ) : (
        <p>No book matches that. Try fewer letters.</p>
      )}
    </div>
  );
}

function Book({ book, playlistId }: { book: NoteBook; playlistId: number }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const first = book.parts[0].video;
  const to = (video: NoteVideo) => `/videos/${video.id}?playlist=${playlistId}`;
  return (
    <li>
      <Link to={to(first)} className="picture">
        <img
          loading="lazy"
          alt=""
          src={`https://img.youtube.com/vi/${first.content}/mqdefault.jpg`}
        />
      </Link>
      <h2>{book.name}</h2>
      <div className="parts">
        {book.parts.map((one, index) => (
          <Link key={one.video.id} to={to(one.video)} className="part">
            {partLabel(one, book.parts, index)}
          </Link>
        ))}
      </div>
      <Button
        variant="soft"
        color={copied ? 'success' : 'neutral'}
        size="sm"
        onClick={handleShare}
      >
        {copied ? 'Link copied' : 'Share'}
      </Button>
    </li>
  );

  // a phone's own share sheet reaches KakaoTalk; a computer copies the link
  async function handleShare() {
    const url = `${window.location.origin}/playlists/${playlistId}?book=${book.slug}`;
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: `${book.name} - Novel Notes`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // the share sheet was closed
    }
  }
}

function partLabel(one: NotePart, all: NotePart[], index: number) {
  const same = all.filter(
    (other) => other.session === one.session && other.part === one.part
  );
  // two videos for the same place are told apart by order
  const part =
    one.part || (same.length > 1 ? same.indexOf(all[index]) + 1 : 0);
  if (one.session && part) return `Session ${one.session}, Part ${part}`;
  if (one.session) return `Session ${one.session}`;
  return part ? `Part ${part}` : 'Watch';
}

const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9가-힣 ]+/g, '')
    .trim();

const pageClass = css`
  padding: 0.5rem;
  .find {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  input {
    width: 100%;
    box-sizing: border-box;
    padding: 1.1rem 1.4rem;
    border: 1px solid var(--ui-border);
    border-radius: 1rem;
    font-size: 1.7rem;
  }
  .sessions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
  }
  .sessions button,
  .part {
    padding: 0.6rem 1.2rem;
    border: 1px solid var(--ui-border);
    border-radius: 99rem;
    background: #fff;
    color: ${Color.darkerGray()};
    font-size: 1.4rem;
    font-weight: 600;
    cursor: pointer;
    text-decoration: none;
  }
  .sessions button[aria-pressed='true'] {
    border-color: ${Color.logoBlue()};
    background: ${Color.logoBlue()};
    color: #fff;
  }
  .part {
    color: ${Color.logoBlue()};
  }
  ul {
    list-style: none;
    margin: 1.6rem 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(24rem, 1fr));
    gap: 1.4rem;
  }
  ul.one {
    grid-template-columns: minmax(0, 48rem);
  }
  li {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.9rem;
    padding: 1.1rem;
    border: 1px solid var(--ui-border);
    border-radius: 1.2rem;
  }
  li > button {
    margin-top: auto;
  }
  .picture {
    width: 100%;
  }
  .picture img {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    object-fit: cover;
    border-radius: 0.8rem;
    background: #f1f5f9;
  }
  h2 {
    margin: 0;
    font-size: 1.7rem;
    line-height: 1.35;
  }
  .parts {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    ul:not(.one) {
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }
    li {
      padding: 0.8rem;
    }
  }
`;
