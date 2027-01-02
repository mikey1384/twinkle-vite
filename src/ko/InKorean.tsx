import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { isMikeyOperator } from '~/constants/defaultValues';
import { uiLang } from './index';

// What members, apps and bots wrote, in Korean for teachers (Mikey, 2027-01-02).
// Short notices turn Korean by themselves. A post keeps the child's own English
// and has a button under it. Each text is translated once for everyone
// (twinkle-api helpers/user/inKorean.ts).
type Ask = (texts: string[]) => Promise<{ korean: (string | null)[] }>;
// short lines are kept in the browser, so a reload shows them in Korean at once
// instead of English first
const KEPT = 'twinkle-ko-lines';
const done = new Map<string, string>(readKept());
const asked = new Map<string, Promise<string | null>>();
let queue: { text: string; answer: (korean: string | null) => void }[] = [];

function translate(text: string, ask: Ask): Promise<string | null> {
  const before = asked.get(text);
  if (before) return before;
  const promise = new Promise<string | null>((answer) => {
    // lines that appear together go in one request
    if (!queue.length) setTimeout(() => void send(ask), 60);
    queue.push({ text, answer });
  });
  asked.set(text, promise);
  return promise;
}

async function send(ask: Ask) {
  const all = queue;
  queue = [];
  while (all.length) {
    let size = 0;
    let count = 0;
    while (count < all.length && count < 20) {
      size += all[count].text.length;
      if (count && size > 12_000) break;
      count++;
    }
    const part = all.splice(0, count);
    const korean: (string | null)[] = await ask(part.map(({ text }) => text))
      .then((res) => res.korean)
      .catch(() => []);
    part.forEach(({ text, answer }, i) => {
      if (korean[i]) keep(text, korean[i]);
      else asked.delete(text); // may be asked again
      answer(korean[i] || null);
    });
  }
}

function readKept(): [string, string][] {
  try {
    const rows = JSON.parse(window.localStorage.getItem(KEPT) || '[]');
    return Array.isArray(rows)
      ? rows.filter((row) => row?.length === 2 && row.every((x: unknown) => typeof x === 'string'))
      : [];
  } catch {
    return [];
  }
}

function keep(text: string, korean: string) {
  done.set(text, korean);
  if (text.length > 200) return;
  try {
    const rows = [...done].filter(([line]) => line.length <= 200).slice(-150);
    window.localStorage.setItem(KEPT, JSON.stringify(rows));
  } catch {
    // no room or no storage: it is asked for again next time
  }
}

export function isEnglish(text: string) {
  const latin = text.replace(/https?:\S+|@\w+/g, '').match(/[A-Za-z]/g)?.length || 0;
  const hangul = text.match(/[가-힣]/g)?.length || 0;
  return latin >= 8 && latin > hangul * 2;
}

function useReader() {
  const userId = useKeyContext((v) => v.myState.userId);
  const userType = useKeyContext((v) => v.myState.userType);
  return (
    uiLang === 'ko' && (userType === 'supermod' || isMikeyOperator(userId))
  );
}

/** A short line from an app, in Korean once it is ready. */
export function NoticeInKorean({
  text,
  children
}: {
  text: string;
  children: (shown: string) => React.ReactNode;
}) {
  const reads = useReader();
  const ask = useAppContext((v) => v.requestHelpers.putInKorean);
  const [korean, setKorean] = useState(() => done.get(text) || '');
  const [original, setOriginal] = useState(false);
  const wanted = reads && isEnglish(text);
  useEffect(() => {
    setKorean(done.get(text) || '');
    if (!wanted || done.has(text)) return;
    let here = true;
    void translate(text, ask).then((res) => {
      if (here && res) setKorean(res);
    });
    return () => {
      here = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, wanted]);
  if (!wanted || !korean || korean === text) return <>{children(text)}</>;
  return (
    <>
      {children(original ? text : korean)}{' '}
      {original ? null : <span className={markClass}>번역됨</span>}{' '}
      <button
        type="button"
        className={buttonClass}
        style={{ margin: 0, padding: '2px 4px', fontSize: '12px' }}
        onClick={(event) => {
          event.stopPropagation();
          event.preventDefault();
          setOriginal(!original);
        }}
      >
        {original ? '번역 보기' : '원문 보기'}
      </button>
    </>
  );
}

/** A post with "한국어로 보기" under it. */
export function PostInKorean({
  text,
  children
}: {
  text: string;
  children: (shown: string) => React.ReactNode;
}) {
  const reads = useReader();
  const ask = useAppContext((v) => v.requestHelpers.putInKorean);
  const [shown, setShown] = useState(false);
  const [state, setState] = useState<'' | 'busy' | 'failed'>('');
  if (!reads || text.length > 6000 || !isEnglish(text)) {
    return <>{children(text)}</>;
  }
  const korean = shown ? done.get(text) : undefined;
  return (
    <div style={{ width: '100%', minWidth: 0 }}>
      {children(korean || text)}
      {korean ? (
        <span className={markClass} style={{ marginRight: '8px' }}>
          AI가 번역했어요
        </span>
      ) : null}
      <button
        type="button"
        className={buttonClass}
        disabled={state === 'busy'}
        onClick={handleClick}
      >
        {state === 'busy'
          ? '번역하고 있어요…'
          : state === 'failed'
            ? '번역하지 못했어요. 다시 누르기'
            : korean
              ? '원문 보기'
              : '한국어로 보기'}
      </button>
    </div>
  );

  async function handleClick(event: React.MouseEvent) {
    event.stopPropagation();
    event.preventDefault();
    if (shown && korean) return setShown(false);
    setState('busy');
    const answer = done.get(text) || (await translate(text, ask));
    setState(answer ? '' : 'failed');
    setShown(Boolean(answer));
  }
}

// translated words are always marked, so nobody takes them for the writer's own
// (Mikey, 2027-01-02)
const markClass = css`
  display: inline-block;
  padding: 1px 6px;
  border: 1px solid #d1d5db;
  border-radius: 4px;
  background: #f9fafb;
  color: #6b7280;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
  vertical-align: middle;
`;

const buttonClass = css`
  display: inline-block;
  margin-top: 4px;
  padding: 6px 0;
  border: 0;
  background: none;
  color: #6b7280;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  cursor: pointer;
  &:hover:not(:disabled) {
    color: #374151;
    text-decoration: underline;
  }
  &:disabled {
    cursor: default;
  }
`;
