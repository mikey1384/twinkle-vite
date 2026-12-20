import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import {
  GENERAL_CHAT_ID,
  GENERAL_CHAT_PATH_ID
} from '~/constants/defaultValues';
import { useAppContext, useChatContext } from '~/contexts';
import { homeMode, resumeLabel, type TeacherOverview } from './model';
import TeacherClassCard from './TeacherClassCard';
import FamilyIssue from './FamilyIssue';

export default function TeacherHome({
  children
}: {
  children: React.ReactNode;
}) {
  const load = useAppContext((v) => v.requestHelpers.loadTeacherHome);
  const save = useAppContext((v) => v.requestHelpers.saveTeacherHomePreference);
  const location = useLocation();
  const [overview, setOverview] = useState<TeacherOverview | null>();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    load()
      .then((data: TeacherOverview) => {
        if (active)
          setOverview(
            data?.eligible && Array.isArray(data.recentVideos) ? data : null
          );
      })
      .catch(() => {
        if (active) setOverview(null);
      });
    return () => {
      active = false;
    };
  }, [load]);

  if (overview === undefined) return <div role="status">Loading Home…</div>;
  if (!overview) return <>{children}</>;
  const mode = homeMode(overview.homePreference, location);
  const selected = mode === overview.homePreference;

  return (
    <>
      <div className={switcher}>
        <nav aria-label="Choose Home">
          <Link
            to="/?home=teacher"
            aria-current={mode === 'teacher' ? 'page' : undefined}
          >
            Teacher Home
          </Link>
          <Link
            to="/?home=community"
            aria-current={mode === 'community' ? 'page' : undefined}
          >
            Twinkle Home
          </Link>
        </nav>
        <button
          disabled={selected || saving}
          onClick={async () => {
            setSaving(true);
            setFailed(false);
            try {
              const result = await save(mode);
              if (result?.homePreference !== mode) throw new Error();
              setOverview({
                ...overview,
                homePreference: result.homePreference
              });
            } catch {
              setFailed(true);
            } finally {
              setSaving(false);
            }
          }}
        >
          <span>{selected ? '★' : '☆'}</span>{' '}
          {saving ? 'Saving…' : selected ? 'Opens first' : 'Open this first'}
        </button>
        {failed && (
          <div role="alert">Couldn’t save your choice. Please try again.</div>
        )}
      </div>
      {mode === 'teacher' ? (
        <Dashboard videos={overview.recentVideos} />
      ) : (
        children
      )}
    </>
  );
}

function Dashboard({ videos }: { videos: TeacherOverview['recentVideos'] }) {
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem('teacher-hide-videos') === '1';
    } catch {
      return false;
    }
  });
  const latest = videos[0];
  return (
    <div className={dashboard}>
      <div className={shortcuts}>
        {latest && !hidden ? (
          <Link to={`/videos/${latest.id}`}>
            ▶ {latest.title}
            {resumeLabel(latest) && ` · ${resumeLabel(latest)}`}
          </Link>
        ) : (
          <Link to="/videos">▶ Browse videos</Link>
        )}
        <WordleButton />
      </div>
      <TeacherClassCard />
      <FamilyIssue />
      <section className={card}>
        <div className={shortcuts}>
          <h2>Recent videos</h2>
          {videos.length > 0 && (
            <button
              onClick={() => {
                setHidden(!hidden);
                try {
                  sessionStorage.setItem(
                    'teacher-hide-videos',
                    hidden ? '0' : '1'
                  );
                } catch {
                  /* Still hide on this screen. */
                }
              }}
            >
              {hidden ? 'Show recent' : 'Hide recent'}
            </button>
          )}
          <Link to="/videos">Browse all</Link>
        </div>
        {!hidden && videos.length === 0 && (
          <p>Videos you watch on Twinkle will appear here.</p>
        )}
        {!hidden && videos.length > 0 && (
          <div className={videoList}>
            {videos.slice(0, 4).map((video) => {
              const resume = resumeLabel(video);
              const path = `/videos/${video.id}`;
              return (
                <article key={video.id}>
                  <Link to={path}>
                    <img
                      src={`https://img.youtube.com/vi/${encodeURIComponent(video.content)}/mqdefault.jpg`}
                      alt=""
                      loading="lazy"
                    />
                    <strong>{video.title}</strong>
                  </Link>
                  <div>
                    <Link to={path} state={{ restartTeacherVideoId: video.id }}>
                      Play from start
                    </Link>
                    {resume && <Link to={path}>Resume at {resume}</Link>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function WordleButton() {
  const navigate = useNavigate();
  const loaded = useChatContext((v) => v.state.loaded);
  const select = useChatContext((v) => v.actions.onUpdateSelectedChannelId);
  const show = useChatContext((v) => v.actions.onSetWordleModalShown);
  const [pending, setPending] = useState(false);
  const opened = useRef(false);
  useEffect(() => {
    if (!pending || !loaded || opened.current) return;
    opened.current = true;
    select(GENERAL_CHAT_ID);
    show(true);
    navigate(`/chat/${GENERAL_CHAT_PATH_ID}`);
  }, [pending, loaded, select, show, navigate]);
  return (
    <button onClick={() => setPending(!pending)}>
      {pending ? 'Opening Wordle… Cancel' : 'Wordle ↗'}
    </button>
  );
}

const switcher = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.65rem;
  margin: 0 0 1rem;
  font-weight: 750;
  font-size: 1.35rem;
  nav {
    display: flex;
    padding: 0.35rem;
    background: #e9eff6;
    border-radius: 1.2rem;
  }
  a,
  button {
    display: inline-flex;
    align-items: center;
    padding: 0.75rem 1rem;
    color: #50637d;
    white-space: nowrap;
    cursor: pointer;
    font-weight: inherit;
  }
  [aria-current] {
    color: #1c3048;
    background: white;
    box-shadow: 0 2px 4px #1e3e6519;
    border-radius: 0.9rem;
  }
  button {
    color: #2265ae;
    font-size: 1.25rem;
    gap: 0.45rem;
  }
  button:disabled {
    color: #516680;
    cursor: default;
  }
  button:disabled span {
    color: #dd9400;
  }
  [role='alert'] {
    color: #b62b32;
  }
  @media (max-width: ${mobileMaxWidth}) {
    margin: 1rem 0.8rem;
    a,
    button {
      padding: 0.7rem;
      font-size: 1.2rem;
    }
  }
`;
const dashboard = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.4rem;
  padding-bottom: 9rem;
  color: #1d2e43;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0 0.85rem 10rem;
    gap: 1rem;
  }
`;
const shortcuts = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.9rem;
  min-width: 0;
  a,
  button {
    color: #2166af;
    font-weight: 750;
    font-size: 1.4rem;
    cursor: pointer;
    white-space: nowrap;
  }
  a:first-child {
    min-width: 0;
    text-overflow: ellipsis;
    overflow: hidden;
  }
  a:hover,
  button:hover {
    text-decoration: underline;
  }
  h2 {
    margin: 0 auto 0 0;
    font-size: 1.8rem;
    letter-spacing: -0.03em;
  }
  @media (max-width: ${mobileMaxWidth}) {
    a,
    button {
      font-size: 1.25rem;
    }
    h2 {
      font-size: 1.55rem;
    }
  }
`;
const card = css`
  padding: 1.7rem;
  border: 1px solid #d8e2ef;
  border-radius: 1.4rem;
  background: white;
  p {
    color: #51677e;
    margin: 0.85rem 0 0;
    font-size: 1.45rem;
  }
`;
const videoList = css`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.5rem;
  margin-top: 1.25rem;
  img {
    display: block;
    width: 100%;
    aspect-ratio: 16/9;
    object-fit: cover;
    border-radius: 1rem;
    background: #eef4fa;
    margin-bottom: 0.7rem;
  }
  strong {
    display: -webkit-box;
    overflow: hidden;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    font-size: 1.5rem;
    line-height: 1.35;
    color: #24344b;
    overflow-wrap: anywhere;
  }
  article > div {
    display: flex;
    flex-wrap: wrap;
    gap: 0.7rem;
    margin-top: 0.7rem;
  }
  article > div a {
    font-size: 1.3rem;
    color: #2263a9;
    font-weight: 750;
    padding: 0.5rem 0.65rem;
    border-radius: 0.75rem;
    background: #edf5ff;
  }
`;
