import React, { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import TwinkleLogo from '~/containers/App/Header/TwinkleLogo';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import Grammar from './Grammar';
import Stories from './Stories';
import WhyHere from './WhyHere';
import { messageOf } from './shared';
import type { LearnerHome, Part } from './types';

const Exams = lazyWithRetry(() => import('./Exams'));
const MyApp = lazyWithRetry(() => import('./MyApp'));

const PARTS: { part: Part; to: string; icon: string; title: string; about: string }[] = [
  {
    part: 'grammar',
    to: '/learn/grammar',
    icon: 'pencil-alt',
    title: 'Grammar',
    about: 'Ten short questions at your level.'
  },
  {
    part: 'stories',
    to: '/learn/stories',
    icon: 'book-open',
    title: 'Stories',
    about: 'Read one, then answer a few questions.'
  },
  {
    part: 'exams',
    to: '/learn/exams',
    icon: 'clipboard-check',
    title: 'Exam practice',
    about: 'Five questions of one kind, with answers.'
  },
  {
    part: 'magazine',
    to: '/magazine',
    icon: 'newspaper',
    title: 'Twinkle Magazine',
    about: 'What Twinkle’s builders are making.'
  }
];

// Someone who isn't in the community yet, learning alone (server:
// controllers/learner.ts). Nothing here shows another member.
export default function Learner({
  kind,
  onLogout
}: {
  kind: string;
  onLogout: () => void;
}) {
  const username = useKeyContext((v) => v.myState.username);
  const loadLearnerHome = useAppContext((v) => v.requestHelpers.loadLearnerHome);
  const { pathname } = useLocation();
  const atHome = !pathname.startsWith('/learn/');
  const [home, setHome] = useState<LearnerHome | null>(null);
  const [failed, setFailed] = useState('');

  useEffect(() => {
    // their progress is fresh each time they come back to this page
    if (!atHome) return;
    let current = true;
    setFailed('');
    loadLearnerHome()
      .then((data: LearnerHome) => current && setHome(data))
      .catch((err: unknown) => current && setFailed(messageOf(err)));
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atHome]);

  return (
    <div className={page}>
      <header>
        <Link to="/" aria-label="Home">
          <TwinkleLogo
            alwaysVisible
            linkHome={false}
            style={{ width: 'auto', height: 'auto' }}
          />
        </Link>
        <Button variant="ghost" size="sm" onClick={onLogout}>
          Log out
        </Button>
      </header>
      <main>
        <Routes>
          <Route path="/" element={renderHome()} />
          <Route path="/learn/grammar" element={<Grammar />} />
          <Route path="/learn/stories" element={<Stories />} />
          <Route path="/learn/exams" element={<Exams />} />
          <Route path="/learn/app" element={<MyApp />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );

  function renderHome() {
    return (
      <>
        <h1>Hi, {username}</h1>
        {renderStatus()}
        {!home && !failed && <Loading />}
        {failed && (
          <p role="alert">
            {failed}{' '}
            <button type="button" onClick={() => window.location.reload()}>
              Try again
            </button>
          </p>
        )}
        {home?.notes && (
          <WhyHere
            notes={home.notes}
            onChange={(notes) => setHome((now) => now && { ...now, notes })}
          />
        )}
        {home && (
          <nav className={tiles} aria-label="Things to do">
            {home.app && (
              <Link to="/learn/app">
                <Icon icon="wand-magic-sparkles" />
                <b>Your app</b>
                <span>Tell Lumine what you want to make, and it builds it.</span>
              </Link>
            )}
            {PARTS.filter(({ part }) => home.parts[part]).map(
              ({ part, to, icon, title, about }) => {
                const done = home.progress[part];
                return (
                  <Link key={part} to={to}>
                    <Icon icon={icon} />
                    <b>{title}</b>
                    <span>{about}</span>
                    {done ? (
                      <small>
                        {done.rounds} {done.rounds === 1 ? 'round' : 'rounds'}{' '}
                        done, {done.correct} of {done.total} right
                      </small>
                    ) : null}
                  </Link>
                );
              }
            )}
          </nav>
        )}
      </>
    );
  }

  function renderStatus() {
    if (kind === 'waiting') {
      return (
        <p>
          Twinkle is a community for children, so a real person reads every
          request from a grown-up before opening the rest of the site. This
          usually takes a day or two. You can start learning now.
          {home && !home.notes && (
            <>
              {' '}
              Are you a parent? Write to{' '}
              <a href="mailto:mikey@twin-kle.com">mikey@twin-kle.com</a>.
            </>
          )}
        </p>
      );
    }
    if (home?.waitsForParent) {
      return (
        <p>
          You can start learning now. The rest of Twinkle opens when your
          parent confirms your account on their parent page.
        </p>
      );
    }
    return home ? (
      <p>
        These are the parts of Twinkle open to you now. Your progress is saved.
      </p>
    ) : null;
  }
}

const page = css`
  min-height: 100%;
  background: #fff;
  font-size: 1.7rem;
  line-height: 1.6;
  > header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 1.2rem 2rem;
    border-bottom: 1px solid var(--ui-border);
    a:hover {
      text-decoration: none;
    }
  }
  > main {
    width: 100%;
    max-width: 88rem;
    margin: 0 auto;
    padding: 3.2rem 2rem 6rem;
  }
  h1 {
    font-size: 2.6rem;
    line-height: 1.3;
    margin: 0 0 1.2rem;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0 0 2rem;
    max-width: 64rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    > main {
      padding: 2rem 1.4rem 5rem;
    }
  }
`;

const tiles = css`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.4rem;
  a {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding: 2rem;
    border: 1px solid var(--ui-border);
    border-radius: 1.4rem;
    color: inherit;
    text-decoration: none;
    &:hover,
    &:focus-visible {
      border-color: #418cec;
      text-decoration: none;
    }
    svg {
      font-size: 2.2rem;
      color: #418cec;
      margin-bottom: 0.6rem;
    }
    b {
      font-size: 1.9rem;
    }
    small {
      margin-top: 0.6rem;
      font-size: 1.4rem;
      color: #5b6b7f;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
  }
`;
