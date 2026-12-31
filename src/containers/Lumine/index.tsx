import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { Link, useNavigate } from 'react-router-dom';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import { useAppContext, useKeyContext } from '~/contexts';
import { mobileMaxWidth, tabletMaxWidth } from '~/constants/css';
import { scanBuildSecret } from '~/helpers/buildSecretScan';
import { deriveBuildTitle } from '~/helpers/deriveBuildTitle';
import useSizedImage from '~/helpers/hooks/useSizedImage';
import { timeSince } from '~/helpers/timeStampHelpers';
import { lumineStart, projectsToContinue, workedAt } from './starts';

const DRAFT_KEY = 'luminePageIdea';

// Lumine's page. Lumine is a robot, not a member: no account, XP, friends or
// wall. It is where a member starts a project.
export default function Lumine() {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const banned = useKeyContext((v) => v.myState.banned);
  const createBuild = useAppContext((v) => v.requestHelpers.createBuild);
  const loadMyBuilds = useAppContext((v) => v.requestHelpers.loadMyBuilds);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const [idea, setIdea] = useState(readDraft);
  const [starting, setStarting] = useState<'' | 'idea' | 'think'>('');
  const [problem, setProblem] = useState('');
  const [mine, setMine] = useState<{ userId: number; projects: any[] }>();
  const startingRef = useRef(false);
  const ideaRef = useRef<HTMLTextAreaElement>(null);
  const projects = mine && mine.userId === userId ? mine.projects : [];

  useEffect(() => {
    if (!userId) return;
    let gone = false;
    loadMyBuilds()
      .then((data: any) => {
        if (!gone) {
          setMine({ userId, projects: projectsToContinue(data?.builds, userId) });
        }
      })
      // Starting something new works without the list
      .catch(() => undefined);
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  return (
    <ErrorBoundary componentPath="Lumine/index">
      <main className={pageClass}>
        <section className={heroClass}>
          <img
            className={robotClass}
            src="/img/lumine-page.webp"
            alt="Lumine, a big round navy and gold robot with a glowing star in its chest"
          />
          <form
            className={sayClass}
            data-twinkle-guide="lumine-idea"
            onSubmit={(event) => {
              event.preventDefault();
              startFromIdea();
            }}
          >
            <h1>
              Hi, I’m Lumine!
              <br />
              What do you want to make?
            </h1>
            <label htmlFor="lumine-idea">
              Tell me your idea in your own words. I’ll build it with you.
            </label>
            {banned?.build ? (
              <p role="status" className={problemClass}>
                Your account can’t start projects right now.
              </p>
            ) : (
              <>
                <textarea
                  id="lumine-idea"
                  ref={ideaRef}
                  rows={3}
                  value={idea}
                  disabled={!!starting}
                  placeholder="A game where my cat runs a noodle shop…"
                  aria-describedby={problem ? 'lumine-problem' : undefined}
                  onChange={(event) => {
                    setIdea(event.target.value);
                    saveDraft(event.target.value);
                    setProblem('');
                  }}
                  onKeyDown={(event) => {
                    if (
                      event.key === 'Enter' &&
                      (event.metaKey || event.ctrlKey)
                    ) {
                      event.preventDefault();
                      startFromIdea();
                    }
                  }}
                />
                {problem && (
                  <p id="lumine-problem" role="alert" className={problemClass}>
                    {problem}
                  </p>
                )}
                <div className={buttonsClass}>
                  <Button
                    type="submit"
                    size="lg"
                    shape="pill"
                    color="gold"
                    tone="raised"
                    disabled={!!starting}
                    loading={starting === 'idea'}
                  >
                    Start my project
                  </Button>
                  <button
                    type="button"
                    className={thinkClass}
                    disabled={!!starting}
                    onClick={() => void start('')}
                  >
                    {starting === 'think' ? 'One moment…' : 'Help me think of one'}
                  </button>
                </div>
              </>
            )}
          </form>
        </section>
        {projects.length > 0 && (
          <section className={mineClass} aria-labelledby="lumine-keep-going">
            <h2 id="lumine-keep-going">Keep going</h2>
            <div>
              {projects.map((build) => (
                <Link key={build.id} to={`/build/${build.id}`}>
                  <Picture src={String(build.thumbnailUrl || '').trim()} />
                  <span>
                    <b>{build.title || 'Untitled project'}</b>
                    {workedAt(build) > 0 && (
                      <small>Last changed {timeSince(workedAt(build))}</small>
                    )}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </ErrorBoundary>
  );

  function startFromIdea() {
    if (idea.trim()) {
      void start(idea);
      return;
    }
    ideaRef.current?.focus();
    setProblem('Tell me a little about it first. A few words is enough!');
  }

  async function start(words: string) {
    if (startingRef.current) return;
    if (!userId) {
      onOpenSigninModal();
      return;
    }
    if (scanBuildSecret(words)) {
      setProblem(
        'That looks like it has a password or secret key in it. Take it out first, so nobody else can use it.'
      );
      return;
    }
    startingRef.current = true;
    setProblem('');
    setStarting(words.trim() ? 'idea' : 'think');
    const { prompt, context } = lumineStart(words);
    try {
      const { build } = await createBuild({
        title: words.trim() ? deriveBuildTitle(words) : 'New project'
      });
      if (!build?.id) throw new Error('No project came back');
      if (words.trim()) saveDraft('');
      navigate(`/build/${build.id}`, {
        state: { initialPrompt: prompt, initialPromptContext: context }
      });
    } catch (error: any) {
      console.error('Failed to start a project with Lumine:', error);
      startingRef.current = false;
      setStarting('');
      setProblem(
        error?.status === 403 && error?.message
          ? error.message
          : 'That didn’t start. Your idea is still here, so please try again.'
      );
    }
  }
}

// The app's own picture, or a plain stand-in while it has none. The title next
// to it already names the project.
function Picture({ src }: { src: string }) {
  const [failedSrc, setFailedSrc] = useState('');
  const image = useSizedImage({
    src,
    fit: 'cover',
    onError: () => setFailedSrc(src)
  });
  return (
    <div className={pictureClass} aria-hidden="true">
      {src && src !== failedSrc ? (
        <img alt="" loading="lazy" decoding="async" {...image} />
      ) : (
        <Icon icon="laptop-code" />
      )}
    </div>
  );
}

// Signing in on the way must not lose what they typed
function readDraft() {
  try {
    return window.sessionStorage.getItem(DRAFT_KEY) || '';
  } catch {
    return '';
  }
}

function saveDraft(text: string) {
  try {
    if (text) window.sessionStorage.setItem(DRAFT_KEY, text);
    else window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Private windows: it stays on the page itself
  }
}

const pageClass = css`
  box-sizing: border-box;
  width: 100%;
  max-width: 104rem;
  margin: 2.4rem auto 4rem;
  padding: 0 1.6rem;
  @media (max-width: ${mobileMaxWidth}) {
    margin: 0 auto 3rem;
    padding: 0;
  }
`;

const heroClass = css`
  display: grid;
  grid-template-columns: minmax(0, 42%) minmax(0, 1fr);
  overflow: hidden;
  border-radius: 24px;
  background: #2a1d5c;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 1fr);
    border-radius: 0;
  }
`;

const robotClass = css`
  display: block;
  width: 100%;
  height: 100%;
  min-height: 46rem;
  object-fit: cover;
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 0;
    height: 24rem;
    object-position: center 14%;
  }
`;

const sayClass = css`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1.6rem;
  min-width: 0;
  padding: 4rem;
  color: #fff;
  h1 {
    margin: 0;
    font-size: 3.4rem;
    line-height: 1.2;
    color: #fff;
  }
  label {
    font-size: 1.7rem;
    line-height: 1.5;
    color: #ded9f7;
  }
  textarea {
    width: 100%;
    box-sizing: border-box;
    resize: vertical;
    min-height: 10rem;
    padding: 1.4rem 1.6rem;
    border: 3px solid #35d6cf;
    border-radius: 18px;
    background: #fff;
    color: #1f2333;
    font: inherit;
    font-size: 1.7rem;
    line-height: 1.5;
    &::placeholder {
      color: #6b7185;
    }
    &:focus {
      outline: none;
      box-shadow: 0 0 0 4px rgba(53, 214, 207, 0.35);
    }
  }
  @media (max-width: ${tabletMaxWidth}) {
    padding: 2.8rem;
    h1 {
      font-size: 2.8rem;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 2.2rem 1.8rem 2.6rem;
    h1 {
      font-size: 2.6rem;
    }
  }
`;

const buttonsClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 1.2rem;
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
    > button {
      width: 100%;
    }
  }
`;

const thinkClass = css`
  min-height: 4.6rem;
  padding: 1rem 2rem;
  border: 2px solid rgba(255, 255, 255, 0.55);
  border-radius: 999px;
  background: transparent;
  color: #fff;
  font: inherit;
  font-size: 1.6rem;
  font-weight: 700;
  cursor: pointer;
  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
  &:focus-visible {
    outline: 3px solid #35d6cf;
    outline-offset: 2px;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.12);
    }
  }
`;

const problemClass = css`
  margin: 0;
  padding: 1rem 1.4rem;
  border-radius: 12px;
  background: #fff3f0;
  color: #9c2414;
  font-size: 1.5rem;
  line-height: 1.5;
`;

const pictureClass = css`
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: #ebe6fb;
  color: #8d78d6;
  font-size: 3.6rem;
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  @media (max-width: ${mobileMaxWidth}) {
    width: 12.8rem;
    border-radius: 10px;
    font-size: 2.4rem;
  }
`;

const mineClass = css`
  margin-top: 2.4rem;
  h2 {
    margin: 0 0 1.2rem;
    font-size: 2rem;
  }
  > div {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.2rem;
  }
  a {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow: hidden;
    border: 1px solid var(--ui-border);
    border-radius: 16px;
    background: #fff;
    color: #1f2333;
    text-decoration: none;
    > span {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      min-width: 0;
      padding: 1.4rem 1.6rem 1.6rem;
    }
    b {
      font-size: 1.7rem;
      overflow-wrap: anywhere;
    }
    small {
      font-size: 1.4rem;
      color: #5d6478;
    }
    &:hover {
      border-color: #6d4bd8;
      text-decoration: none;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0 1.6rem;
    > div {
      grid-template-columns: minmax(0, 1fr);
    }
    a {
      flex-direction: row;
      align-items: center;
      padding: 1rem;
      > span {
        flex: 1;
        padding: 0 0.6rem 0 1.4rem;
      }
    }
  }
`;
