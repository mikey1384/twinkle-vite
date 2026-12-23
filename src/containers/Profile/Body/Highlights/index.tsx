import React, { useEffect, useState } from 'react';
import { useAppContext, useKeyContext } from '~/contexts';
import { useLocation } from 'react-router-dom';
import InvalidPage from '~/components/InvalidPage';
import Loading from '~/components/Loading';
import LoggedOutPrompt from '~/components/LoggedOutPrompt';
import { mobileNavClearanceClass } from '../mobileNavClearance';
import StudioPage from './Studio';
import type { HighlightsApi, ResponseData } from './model';
import './studio.css';

declare global {
  interface Window {
    __highlightsToken?: () => string | undefined;
  }
}

export default function Highlights({ username }: { username: string }) {
  const viewer = useKeyContext((v) => v.myState.userId);
  const location = useLocation();
  if (!viewer) {
    return (
      <LoggedOutPrompt
        className={mobileNavClearanceClass}
        title="Sign in to see these highlights"
      />
    );
  }
  return (
    <Loader
      key={viewer + ':' + username + ':' + location.key}
      username={username}
    />
  );
}

function Loader({ username }: { username: string }) {
  const api = useAppContext(
    (v) => v.requestHelpers
  ) as unknown as HighlightsApi;
  const [data, setData] = useState<ResponseData | null>();
  useEffect(() => {
    let current = true;
    api
      .loadHighlights(username, window.__highlightsToken?.())
      .then((result) => {
        if (current) setData(result);
      })
      .catch(() => {
        if (current) setData(null);
      });
    return () => {
      current = false;
    };
  }, [api, username]);
  if (data === null) {
    return (
      <InvalidPage
        compact
        className={mobileNavClearanceClass}
        title="Highlights Unavailable"
        text="These highlights aren’t available."
        role="status"
      />
    );
  }
  if (!data) {
    return <Loading text="Loading highlights..." />;
  }
  return <StudioPage initial={data} api={api} />;
}
