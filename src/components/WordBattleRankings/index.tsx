import React, { useCallback, useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import ProfilePic from '~/components/ProfilePic';
import UsernameText from '~/components/Texts/UsernameText';
import { useAppContext, useKeyContext } from '~/contexts';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import {
  normalizeWordBattleRankings,
  type WordBattleRankingRow,
  type WordBattleRankingScope,
  type WordBattleRankingView,
  type WordBattleRankings as WordBattleRankingsData
} from '~/helpers/wordBattleRankings';
import WordBattleRankingsView from './View';

// The one Word Battle leaderboard (API 2.7.67), mounted in Word Master's
// Rankings panel (Battles tab) and the Monster Den (🏆 Rankings). Each scope
// is cached for the session and re-read on every switch (the server caches
// for 30 seconds), so a shown board is always the server's latest. Boards
// belong to the viewer they were read for ("Around Me" and "Your rank" are
// personal): an identity change drops them, invalidates pending reads and
// re-reads bound to the new viewer.
export default function WordBattleRankings({
  style
}: {
  style?: React.CSSProperties;
}) {
  const loadWordBattleRankings = useAppContext(
    (v) => v.requestHelpers.loadWordBattleRankings
  );
  const myId = useKeyContext((v) => v.myState.userId);
  const viewerId = Number(myId) || 0;
  const seqRef = useRef(0);
  const [boardsViewer, setBoardsViewer] = useState(viewerId);
  const [scope, setScope] = useState<WordBattleRankingScope>('month');
  const [view, setView] = useState<WordBattleRankingView>('top30');
  const [boards, setBoards] = useState<
    Partial<Record<WordBattleRankingScope, WordBattleRankingsData>>
  >({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (boardsViewer !== viewerId) {
    // Another account is viewing: never show the previous viewer's boards,
    // and let no read started for them land.
    setBoardsViewer(viewerId);
    setBoards({});
    setError('');
    seqRef.current += 1;
  }

  const load = useCallback(
    async (target: WordBattleRankingScope) => {
      const seq = ++seqRef.current;
      setLoading(true);
      setError('');
      try {
        const data = await loadWordBattleRankings({
          scope: target,
          userId: viewerId || null
        });
        if (seq !== seqRef.current) return;
        const board = normalizeWordBattleRankings(data, target);
        setBoards((prev) => ({ ...prev, [target]: board }));
      } catch (err: any) {
        if (seq !== seqRef.current) return;
        if (isAccountChangedError(err)) return;
        console.error(err);
        setError('Could not load the battle rankings right now.');
      } finally {
        if (seq === seqRef.current) setLoading(false);
      }
    },
    [loadWordBattleRankings, viewerId]
  );

  useEffect(() => {
    void load(scope);
  }, [load, scope]);

  useEffect(
    () => () => {
      seqRef.current += 1;
    },
    []
  );

  const renderUser = useCallback(
    (row: WordBattleRankingRow) => (
      <>
        <span className={avatarCls}>
          <ProfilePic
            style={{ width: '100%' }}
            userId={row.id}
            profilePicUrl={row.profilePicUrl || ''}
          />
        </span>
        <UsernameText
          user={{
            id: row.id,
            username: row.username,
            profilePicUrl: row.profilePicUrl || ''
          }}
        />
      </>
    ),
    []
  );

  return (
    <ErrorBoundary componentPath="WordBattleRankings">
      <div className={rootCls} style={style}>
        <WordBattleRankingsView
          scope={scope}
          view={view}
          rankings={boards[scope] || null}
          loading={loading}
          error={error}
          myId={myId}
          renderUser={renderUser}
          onScopeChange={setScope}
          onViewChange={setView}
          onRetry={() => void load(scope)}
        />
      </div>
    </ErrorBoundary>
  );
}

// The board is the flex item inside the Modal body (a centered row flex):
// it must fill and be allowed to shrink, or long names push the body wider
// than a 360px screen.
const rootCls = css`
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
`;

const avatarCls = css`
  flex: 0 0 auto;
  width: 3rem;
  min-width: 3rem;
  /* The name row hides overflow in its spans, which would cut the XP frame. */
  &&& {
    overflow: visible;
  }
`;
