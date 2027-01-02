import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore
} from 'react';
import { css } from '@emotion/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { isMikeyOperator } from '~/constants/defaultValues';
import { countKorean } from '~/helpers/koreanCounts';
import Icon from '~/components/Icon';
import { uiLang } from './index';

// What members, apps and bots wrote, in Korean for teachers (Mikey, 2027-01-02).
// Short notices turn Korean by themselves. A post that already has Korean opens
// in it: the daily run prepares new posts, and one teacher's tap does it for
// everyone (twinkle-api helpers/user/koreanPosts.ts). Any other post has a button.
type Ask = (
  texts: string[],
  ready?: boolean
) => Promise<{ korean: (string | null)[] }>;
// kept in the browser, so a reload shows them in Korean at once instead of
// English first
const KEPT = 'twinkle-ko-lines';
const KEPT_CHARS = 1500;
const done = new Map<string, string>(readKept());
// posts this reader put back to the original, while the page is open
const originals = new Set<string>();
const watchers = new Set<() => void>();
function flip(key: string) {
  if (!originals.delete(key)) originals.add(key);
  tellAll();
}
function tellAll() {
  watchers.forEach((tell) => tell());
}
function watch(tell: () => void) {
  watchers.add(tell);
  return () => void watchers.delete(tell);
}

// texts that appear together go in one request. `ready` only looks for Korean
// that is already there, which costs nothing.
function asker(ready: boolean) {
  const asked = new Map<string, Promise<string | null>>();
  let queue: { text: string; answer: (korean: string | null) => void }[] = [];

  return (text: string, ask: Ask): Promise<string | null> => {
    const before = asked.get(text);
    if (before) return before;
    const promise = new Promise<string | null>((answer) => {
      if (!queue.length) setTimeout(() => void send(ask), 60);
      queue.push({ text, answer });
    });
    asked.set(text, promise);
    return promise;
  };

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
      const korean: (string | null)[] = await ask(
        part.map(({ text }) => text),
        ready
      )
        .then((res) => res.korean)
        .catch(() => []);
      part.forEach(({ text, answer }, i) => {
        if (korean[i]) keep(text, korean[i]);
        else asked.delete(text); // may be asked again
        answer(korean[i] || null);
      });
      tellAll();
    }
  }
}
const translate = asker(false);
const findReady = asker(true);

function readKept(): [string, string][] {
  try {
    const rows = JSON.parse(window.localStorage.getItem(KEPT) || '[]');
    return Array.isArray(rows)
      ? rows.filter(
          (row) =>
            row?.length === 2 &&
            row.every((x: unknown) => typeof x === 'string')
        )
      : [];
  } catch {
    return [];
  }
}

function keep(text: string, korean: string) {
  done.set(text, korean);
  if (text.length > KEPT_CHARS) return;
  try {
    const rows = [...done]
      .filter(([line]) => line.length <= KEPT_CHARS)
      .slice(-150);
    window.localStorage.setItem(KEPT, JSON.stringify(rows));
  } catch {
    // no room or no storage: it is asked for again next time
  }
}

export function isEnglish(text: string) {
  const latin =
    text.replace(/https?:\S+|@\w+/g, '').match(/[A-Za-z]/g)?.length || 0;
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

// An app's own wording ("shared a daily reflection") is part of the site like any
// button, so its Korean needs no mark. A line that quotes a headline, a title or
// someone's words does (Mikey, 2027-01-02).
export function quotesSomeone(text: string) {
  return /[“”"「『]|(^|\s)[‘'][^’']+[’'](?=$|[\s.,!?])/.test(text);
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
  if (!quotesSomeone(text)) return <>{children(korean)}</>;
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
          countKorean(original ? 'post_korean' : 'post_original', text);
          setOriginal(!original);
        }}
      >
        {original ? '번역 보기' : '원문 보기'}
      </button>
    </>
  );
}

// Korean that is already there, or '' when there is none. `looking` lasts a
// moment, so nobody sees the English turn into Korean while they read.
function useReady(text: string, wanted: boolean) {
  const ask = useAppContext((v) => v.requestHelpers.putInKorean);
  const [answer, setAnswer] = useState({ text: '', korean: '' });
  const known = useSyncExternalStore(watch, () => done.get(text));
  useEffect(() => {
    if (!wanted || done.has(text)) return;
    let here = true;
    const finish = (korean: string | null) => {
      if (here) setAnswer({ text, korean: korean || '' });
    };
    // a slow answer leaves the English where it is
    const timer = setTimeout(() => {
      finish(null);
      here = false;
    }, 1200);
    void findReady(text, ask).then(finish);
    return () => {
      here = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, wanted]);
  return {
    korean: known || (answer.text === text ? answer.korean : ''),
    looking: wanted && !known && answer.text !== text
  };
}

// A post's title and text share one control, beside its time: on a card, which
// has a fixed height with no room under the text, and on the post's own page.
interface CardTexts {
  key: string;
  texts: Map<string, number>;
}
const CardContext = createContext<CardTexts | null>(null);

export function KoreanCard({
  id,
  children
}: {
  id: string;
  children: React.ReactNode;
}) {
  const [card] = useState<CardTexts>(() => ({ key: id, texts: new Map() }));
  if (uiLang !== 'ko') return <>{children}</>;
  return <CardContext.Provider value={card}>{children}</CardContext.Provider>;
}

/** What others wrote under a post (its comments) each keep their own control. */
export function OutsideKoreanCard({ children }: { children: React.ReactNode }) {
  return <CardContext.Provider value={null}>{children}</CardContext.Provider>;
}

function useCardText(card: CardTexts | null, text: string, wanted: boolean) {
  useEffect(() => {
    if (!card || !wanted) return;
    card.texts.set(text, (card.texts.get(text) || 0) + 1);
    tellAll();
    return () => {
      const left = (card.texts.get(text) || 1) - 1;
      if (left) card.texts.set(text, left);
      else card.texts.delete(text);
      tellAll();
    };
  }, [card, text, wanted]);
}

/** Translated words say so and lead back to the writer's own, in one control. */
function TranslatedPill({
  label = 'AI 번역',
  onOriginal
}: {
  label?: string;
  onOriginal: (event: React.MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      className={pillClass}
      aria-label={`${label}, 원문 보기`}
      onClick={onOriginal}
    >
      <Icon icon="language" />
      <span>{label}</span>
      <span className="to">원문 보기</span>
    </button>
  );
}

/**
 * The card's one control, beside the post's time and above its words:
 * 한국어로 보기, then the mark and the way back.
 */
export function KoreanCardButton() {
  const card = useContext(CardContext);
  const ask = useAppContext((v) => v.requestHelpers.putInKorean);
  const status = useSyncExternalStore(watch, () => {
    if (!card?.texts.size) return '';
    const original = originals.has(card.key);
    const ready = [...card.texts.keys()].filter((text) => done.has(text));
    if (!ready.length) return 'none';
    if (original) return 'original';
    return ready.length < card.texts.size ? 'some' : 'korean';
  });
  const [state, setState] = useState<'' | 'busy' | 'failed'>('');
  if (!card || !status) return null;
  const korean = status === 'korean' || status === 'some';
  return (
    <span
      className={`korean-card-control ${cardRowClass}`}
      data-feed-card-interactive="true"
      onClick={(event) => event.stopPropagation()}
    >
      {korean ? (
        <TranslatedPill
          onOriginal={() => {
            countKorean('post_original', card.key);
            flip(card.key);
          }}
        />
      ) : null}
      {status === 'korean' ? null : (
        <button
          type="button"
          className={pillClass}
          disabled={state === 'busy'}
          onClick={handleKorean}
        >
          <Icon icon="language" />
          {state === 'busy'
            ? '번역 중…'
            : state === 'failed'
              ? '다시 시도'
              : status === 'some'
                ? '모두 한국어로'
                : '한국어로 보기'}
        </button>
      )}
    </span>
  );

  async function handleKorean() {
    if (!card) return;
    setState('busy');
    const answers = await Promise.all(
      [...card.texts.keys()].map(
        (text) => done.get(text) || translate(text, ask)
      )
    );
    setState(answers.every(Boolean) ? '' : 'failed');
    countKorean(
      answers.every(Boolean) ? 'post_korean' : 'post_failed',
      card.key
    );
    if (originals.has(card.key) && answers.some(Boolean)) flip(card.key);
    tellAll();
  }
}

/**
 * A post's title: Korean when it is ready, with the way back beside it. Lines of
 * one card share a `card`, so one of them (`quiet` on the others) turns them all.
 */
export function TitleInKorean({
  text,
  card,
  quiet,
  own
}: {
  text: string;
  card?: string;
  quiet?: boolean;
  /** the reader wrote it, so it stays as they wrote it */
  own?: boolean;
}) {
  const reads = useReader();
  const inCard = useContext(CardContext);
  const wanted = reads && !own && isEnglish(text || '');
  useCardText(inCard, text, wanted);
  const { korean, looking } = useReady(text, wanted);
  const key = inCard?.key || card || text;
  const original = useSyncExternalStore(watch, () => originals.has(key));
  if (!wanted) return <>{text}</>;
  if (looking) return <span style={{ visibility: 'hidden' }}>{text}</span>;
  if (!korean || korean === text) return <>{text}</>;
  if (quiet || inCard) return <>{original ? text : korean}</>;
  return (
    <>
      {original ? text : korean}{' '}
      <button
        type="button"
        className={titleButtonClass}
        aria-label={original ? '제목 번역 보기' : '번역된 제목, 원문 보기'}
        onClick={(event) => {
          event.stopPropagation();
          event.preventDefault();
          countKorean(original ? 'post_korean' : 'post_original', key);
          flip(key);
        }}
      >
        {original ? '번역 보기' : '번역됨 · 원문'}
      </button>
    </>
  );
}

/** The same title as a plain string, for a link in a card's heading. */
export function useKoreanTitle(text: string, own?: boolean) {
  const reads = useReader();
  const card = useContext(CardContext);
  const wanted =
    reads && !!card && !own && text.length <= 6000 && isEnglish(text);
  useCardText(card, text, wanted);
  const { korean } = useReady(text, wanted);
  const original = useSyncExternalStore(
    watch,
    () => !!card && originals.has(card.key)
  );
  return wanted && korean && !original ? korean : text;
}

/** A post: in Korean when it is ready, and otherwise with a button for it. */
export function PostInKorean({
  text,
  own,
  children
}: {
  text: string;
  /** the reader wrote it, so it opens as they wrote it */
  own?: boolean;
  children: (shown: string) => React.ReactNode;
}) {
  const reads = useReader();
  const ask = useAppContext((v) => v.requestHelpers.putInKorean);
  const inCard = useContext(CardContext);
  const wanted =
    reads && text.length <= 6000 && isEnglish(text) && !(inCard && own);
  useCardText(inCard, text, wanted);
  const ready = useReady(text, wanted && !own);
  const cardOriginal = useSyncExternalStore(
    watch,
    () => !!inCard && originals.has(inCard.key)
  );
  // what the reader chose for this post, over what it opens with
  const [chosen, setChosen] = useState<boolean | null>(() =>
    originals.has(text) ? false : null
  );
  const [state, setState] = useState<'' | 'busy' | 'failed'>('');
  if (!wanted) return <>{children(text)}</>;
  const korean = done.get(text) || ready.korean;
  const shown = Boolean(korean) && (inCard ? !cardOriginal : (chosen ?? !own));
  if (inCard) {
    return (
      <div
        style={{
          display: 'contents',
          visibility: ready.looking ? 'hidden' : undefined
        }}
      >
        {children(shown ? korean : text)}
      </div>
    );
  }
  return (
    <div
      style={{
        width: '100%',
        minWidth: 0,
        visibility: ready.looking ? 'hidden' : undefined
      }}
    >
      {children(shown ? korean : text)}
      <div className={rowClass}>
        {shown ? (
          <TranslatedPill label="AI가 번역했어요" onOriginal={handleClick} />
        ) : (
          <button
            type="button"
            className={pillClass}
            disabled={state === 'busy'}
            onClick={handleClick}
          >
            <Icon icon="language" />
            {state === 'busy'
              ? '번역하고 있어요…'
              : state === 'failed'
                ? '번역하지 못했어요. 다시 누르기'
                : '한국어로 보기'}
          </button>
        )}
      </div>
    </div>
  );

  async function handleClick(event: React.MouseEvent) {
    event.stopPropagation();
    event.preventDefault();
    if (shown) {
      countKorean('post_original', text);
      originals.add(text);
      return setChosen(false);
    }
    originals.delete(text);
    if (!korean) {
      setState('busy');
      const answer = await translate(text, ask);
      setState(answer ? '' : 'failed');
      if (!answer) return countKorean('post_failed', text);
    }
    countKorean('post_korean', text);
    setChosen(true);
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

const rowClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
`;

// blue like 한국어로 보기: grey and small, nobody saw it (Mikey, 2027-01-02)
const pillClass = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border: 1px solid #93c5fd;
  border-radius: 999px;
  background: #eff6ff;
  color: #1d4ed8;
  font: inherit;
  /* comments set their own size for every button inside them */
  && {
    font-size: 13px;
  }
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  /* a finger gets more room than the eye needs */
  &::after {
    content: '';
    position: absolute;
    inset: -8px 0;
  }
  .to {
    padding-left: 7px;
    border-left: 1px solid #93c5fd;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  &:hover:not(:disabled) {
    background: #dbeafe;
  }
  &:focus-visible {
    outline: 2px solid #1d4ed8;
    outline-offset: 2px;
  }
  &:disabled {
    cursor: default;
  }
`;

const titleButtonClass = css`
  display: inline-block;
  padding: 2px 8px;
  border: 1px solid #93c5fd;
  border-radius: 999px;
  background: #eff6ff;
  color: #1d4ed8;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.5;
  white-space: nowrap;
  vertical-align: middle;
  cursor: pointer;
  &:hover {
    background: #dbeafe;
  }
`;

const cardRowClass = css`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  cursor: default;
`;
