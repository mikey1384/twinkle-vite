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
const done = new Map<string, string>();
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
      if (korean[i]) done.set(text, korean[i]);
      else asked.delete(text); // may be asked again
      answer(korean[i] || null);
    });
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
export function NoticeInKorean({ text }: { text: string }) {
  const reads = useReader();
  const ask = useAppContext((v) => v.requestHelpers.putInKorean);
  const [korean, setKorean] = useState(() => done.get(text) || '');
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
  return <>{(wanted && korean) || text}</>;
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
