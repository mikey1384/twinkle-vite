import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useAppContext } from '~/contexts';
import {
  appendStackItems,
  dayForPost,
  groupStackItems,
  type DailyStack,
  type StackFeed
} from '~/helpers/homeDailyStacks';

const labels = {
  today: 'Today’s Challenge clears',
  reading: 'reading clears',
  bounty: 'bounties earned'
};
const localClaims = new Set<string>();

// Guests have no viewer record. Coordinate concurrent tabs when supported.
async function claimGuest(stack: DailyStack, displayId: string) {
  if (dayForPost(Date.now() / 1000) !== stack.dayIndex) return false;
  const key = 'twinkle-daily-stack:' + stack.kind;
  const value = stack.dayIndex + ':' + displayId;
  function claim() {
    const marker = key + ':' + stack.dayIndex;
    try {
      const previous = localStorage.getItem(key);
      if (previous?.startsWith(stack.dayIndex + ':')) return previous === value;
      localStorage.setItem(key, value);
    } catch {
      if (localClaims.has(marker)) return false;
      localClaims.add(marker);
    }
    return true;
  }
  return navigator.locks ? navigator.locks.request(key, claim) : claim();
}

export default function DailyFeedStack({
  stack,
  viewerId,
  head,
  renderItem,
  divider
}: {
  stack: DailyStack;
  viewerId: number;
  head: StackFeed;
  renderItem: (
    feed: StackFeed,
    index: number,
    count: number
  ) => React.ReactNode;
  divider: React.ReactNode;
}) {
  const claim = useAppContext((v) => v.requestHelpers.claimDailyFeedStack);
  const load = useAppContext((v) => v.requestHelpers.loadDailyFeedStack);
  const marker = useRef<HTMLDivElement>(null);
  const [granted, setGranted] = useState<boolean>();
  const [claimFailed, setClaimFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [rows, setRows] = useState<StackFeed[]>([]);
  const [cursor, setCursor] = useState<number | null>(0);
  const { kind, dayIndex, count } = stack;
  const request = useRef<Promise<boolean> | null>(null);
  const displayId = useRef('');
  useEffect(() => {
    const node = marker.current;
    if (!node || granted !== undefined) return;
    let active = true;
    let visible = false;
    let started = false;
    function check() {
      if (
        !active ||
        started ||
        !visible ||
        document.visibilityState !== 'visible'
      )
        return;
      started = true;
      if (!displayId.current)
        displayId.current =
          crypto.randomUUID?.() ||
          Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
      request.current ??= viewerId
        ? claim(kind, dayIndex, displayId.current).then(
            (result: { granted: boolean }) => result?.granted === true
          )
        : claimGuest({ kind, dayIndex, count }, displayId.current);
      request.current
        ?.then((ok) => {
          if (active) setGranted(ok);
        })
        .catch(() => {
          request.current = null;
          if (active) setClaimFailed(true);
        });
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = !!entry?.isIntersecting && entry.intersectionRatio > 0;
        check();
      },
      { threshold: [0, 0.01] }
    );
    observer.observe(node);
    document.addEventListener('visibilitychange', check);
    return () => {
      active = false;
      observer.disconnect();
      document.removeEventListener('visibilitychange', check);
    };
  }, [claim, viewerId, kind, dayIndex, count, attempt, granted]);

  if (granted === false) return null;
  if (granted === undefined)
    return (
      <div ref={marker} className={placeholder}>
        {claimFailed && (
          <button
            onClick={() => {
              setClaimFailed(false);
              setAttempt((n) => n + 1);
            }}
          >
            Retry loading highlights
          </button>
        )}
      </div>
    );

  const showAll = expanded && rows.length > 0;
  const groups = groupStackItems(kind, showAll ? rows : [head]);
  return (
    <>
      {divider}
      <div className={bar}>
        <strong>
          {count} {labels[kind]}
        </strong>
        <button
          disabled={busy}
          aria-expanded={expanded}
          onClick={() => {
            if (expanded) setExpanded(false);
            else if (rows.length) setExpanded(true);
            else void fetchPage();
          }}
        >
          {busy && !expanded ? 'Loading…' : expanded ? 'Show fewer' : 'See all'}
        </button>
      </div>
      {groups.map((group) => (
        <React.Fragment key={group[0].feedId}>
          {showAll &&
            kind === 'bounty' &&
            group[0].previewContent?.buildTitle && (
              <div className={appTitle}>
                {group[0].previewContent.buildTitle}
              </div>
            )}
          {group.map((item, i) => renderItem(item, i, group.length))}
        </React.Fragment>
      ))}
      {failed && (
        <div className={bar} role="alert">
          Couldn’t load the posts.
          <button disabled={busy} onClick={fetchPage}>
            Retry
          </button>
        </div>
      )}
      {expanded && !failed && cursor !== null && (
        <div className={bar}>
          <button disabled={busy} onClick={fetchPage}>
            {busy ? 'Loading…' : 'Show more posts'}
          </button>
        </div>
      )}
    </>
  );

  async function fetchPage() {
    if (busy || cursor === null) return;
    setBusy(true);
    setFailed(false);
    try {
      const page = await load(kind, dayIndex, cursor);
      if (!Array.isArray(page?.items) || page.nextOffset === cursor)
        throw new Error();
      const next = appendStackItems(rows, page.items);
      if (!next.length) {
        setGranted(false);
        return;
      }
      setRows(next);
      setCursor(page.nextOffset ?? null);
      setExpanded(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
}

const placeholder = css`
  min-height: 24rem;
  display: grid;
  place-items: center;
`;
const bar = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin: 1rem 0.9rem 0.2rem;
  padding: 0.8rem 1.2rem;
  border-radius: 1.2rem;
  background: #eaf2ff;
  color: #214879;
  font-size: 1.45rem;
  button {
    padding: 0.6rem 1.1rem;
    border-radius: 1rem;
    color: #165bb1;
    background: white;
    cursor: pointer;
    font-weight: 750;
    white-space: nowrap;
  }
`;
const appTitle = css`
  margin: 1.2rem 0.9rem 0;
  font-weight: 750;
  font-size: 1.45rem;
  overflow-wrap: anywhere;
`;
