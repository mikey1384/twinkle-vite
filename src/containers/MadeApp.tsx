import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { css } from '@emotion/css';
import Loading from '~/components/Loading';
import OutsiderAppFrame from '~/components/OutsiderAppFrame';
import { useAppContext } from '~/contexts';

// The page of an app someone outside the community made, for anyone who has the
// link (twinkle-api helpers/learnerApp.ts openMadeApp). Mikey opened it for this
// one saved version. It isn't listed anywhere and doesn't say who made it.
export default function MadeApp() {
  const { key = '' } = useParams();
  const loadMadeApp = useAppContext((v) => v.requestHelpers.loadMadeApp);
  const [app, setApp] = useState<{ title: string; playUrl: string } | null>(
    null
  );
  const [failed, setFailed] = useState('');

  useEffect(() => {
    let gone = false;
    setApp(null);
    setFailed('');
    loadMadeApp(key)
      .then((made: any) => {
        if (!made?.playUrl) throw new Error('nothing to play');
        if (!gone) setApp(made);
      })
      .catch(
        (error: any) =>
          !gone &&
          setFailed(
            error?.status === 404
              ? error.message
              : 'This app didn’t open. Please try again.'
          )
      );
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    // not for search engines
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.appendChild(robots);
    return () => robots.remove();
  }, []);

  return (
    <main className={page}>
      {failed ? (
        <p role="alert">{failed}</p>
      ) : app ? (
        <>
          <h1>{app.title}</h1>
          <OutsiderAppFrame playUrl={app.playUrl} title={app.title} />
          <small>Made with Lumine</small>
        </>
      ) : (
        <Loading />
      )}
    </main>
  );
}

const page = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  height: 100dvh;
  padding: 1.2rem;
  background: #fff;
  h1 {
    margin: 0;
    font-size: 2rem;
    overflow-wrap: anywhere;
  }
  > iframe {
    flex: 1;
    min-height: 0;
    width: 100%;
    border: 1px solid var(--ui-border);
    border-radius: 1.2rem;
  }
  small {
    font-size: 1.3rem;
    color: #5b6b7f;
  }
`;
