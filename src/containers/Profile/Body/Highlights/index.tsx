import React, { useEffect, useState } from 'react';
import { useAppContext, useKeyContext } from '~/contexts';
import { useLocation } from 'react-router-dom';
import InvalidPage from '~/components/InvalidPage';
import Loading from '~/components/Loading';
import LoggedOutPrompt from '~/components/LoggedOutPrompt';
import { mobileNavClearanceClass } from '../mobileNavClearance';
import Showing from './Showing';
import StudioPage from './Studio';
import type { HighlightsApi, ResponseData, Showings } from './model';
import './studio.css';

declare global {
  interface Window {
    __highlightsToken?: () => string | undefined;
  }
}

export default function Highlights({ username }: { username: string }) {
  const viewer = useKeyContext((v) => v.myState.userId);
  const viewerName = useKeyContext((v) => v.myState.username);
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
      mine={username === viewerName}
    />
  );
}

function Loader({ username, mine }: { username: string; mine: boolean }) {
  const api = useAppContext(
    (v) => v.requestHelpers
  ) as unknown as HighlightsApi;
  const [data, setData] = useState<ResponseData | null>();
  // their own work that people are shown, with or without a highlight card
  const [showings, setShowings] = useState<Showings | null | undefined>(
    mine ? undefined : null
  );
  useEffect(() => {
    if (!mine) return;
    let current = true;
    api.loadShowings().then(
      (result) => current && setShowings(result),
      () => current && setShowings(null)
    );
    return () => {
      current = false;
    };
  }, [api, mine]);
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
  if (data === undefined || showings === undefined) {
    return <Loading text="Loading highlights..." />;
  }
  const showing = showings?.items.length ? (
    <Showing api={api} initial={showings} alone={!data} />
  ) : null;
  if (data === null) {
    if (showing) return showing;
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
  return (
    <>
      {showing}
      <StudioPage initial={data} api={api} />
    </>
  );
}
