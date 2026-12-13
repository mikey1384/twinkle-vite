import React, { useEffect, useState } from 'react';
import { useAppContext, useKeyContext } from '~/contexts';
import { useLocation } from 'react-router-dom';
import StudioPage from './Studio';
import type { HighlightsApi, ResponseData } from './model';
import './studio.css';

declare global {
  interface Window {
    __highlightsToken?: () => string | undefined;
  }
}
function Status({ children }: { children: React.ReactNode }) {
  return (
    <div className="member-studio">
      <div role="status" className="highlight-status">
        {children}
      </div>
    </div>
  );
}

export default function Highlights({ username }: { username: string }) {
  const viewer = useKeyContext((v) => v.myState.userId);
  const location = useLocation();
  if (!viewer) return <Status>Sign in to see these highlights.</Status>;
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
  if (!data)
    return (
      <Status>
        {data === null
          ? 'These highlights aren’t available.'
          : 'Loading highlights…'}
      </Status>
    );
  return <StudioPage initial={data} api={api} />;
}
