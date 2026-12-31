import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import { Link } from 'react-router-dom';
import Loading from '~/components/Loading';
import { getSatchelIconUri } from '~/components/Satchel/itemArt';
import { cloudFrontURL } from '~/constants/defaultValues';
import { BOSSES } from '~/containers/Arena/bosses';
import { useAppContext, useKeyContext } from '~/contexts';
import { emoticons } from '~/helpers/stringHelpers';
import {
  BOSS_EXPRESSIONS, emojiToken, MOVING_ACTS, MOVING_CHARACTERS, MOVING_MONSTER, MOVING_SQUARE, parseEmojiToken, type TwinkleEmoji
} from '~/helpers/twinkleEmoji';
import { markEmoji } from '~/helpers/standardEmojiArt';
import { RED_SQUARE_EMOJI } from '~/helpers/redSquareCast';
import { describeEmoji, RED_SQUARE_APP_PATH } from './details';
import { STANDARD_EMOJI } from './standardEmoji';
import StandardEmojiImage from './StandardEmojiImage';
import TwinkleEmojiImage from './TwinkleEmojiImage';

export type EmojiPanelMode = 'all' | 'standard' | 'earned';
type Tab = 'emoji' | 'moving' | 'monsters' | 'games' | 'arena' | 'cards';
interface Keyboard {
  monsters: { word: string; level: number }[];
  nextCursor: number | null;
  beatRedSquare: boolean;
  masteryRequired: number;
  exams: { examKey: string; clears: number; completed: boolean }[];
  crafted: { token: string; cardId: number; word: string }[];
  materials: { itemSlug: string; name: string; quantity: number; available: number }[];
}

const TABS: { key: Tab; label: string }[] = [
  { key: 'emoji', label: 'Emoji' },
  { key: 'moving', label: 'Moving' },
  { key: 'monsters', label: 'Monsters' },
  { key: 'games', label: 'Games' },
  { key: 'arena', label: 'Arena' },
  { key: 'cards', label: 'My cards' }
];
const RED_SQUARE_GROUPS: [string, (entry: { group: string; character: string }) => boolean][] = [
  ['Red Square', ({ group }) => group === 'hero'],
  ['Circle', ({ character }) => character === 'Circle'],
  ['Bosses', ({ group, character }) => group === 'boss' && character !== 'Circle'],
  ['Enemies', ({ group }) => group === 'enemy']
];
const SEARCH_HINT: Partial<Record<Tab, string>> = {
  emoji: 'Search emoji',
  moving: 'Search your monsters',
  monsters: 'Search words you have beaten',
  games: 'Search Red Square characters'
};
const RECENT_LIMIT = 16;
const recentKey = (userId: number) => `twinkle.emoji.recent.v1:${userId || 'guest'}`;
function readRecent(userId: number): string[] {
  try {
    const saved = JSON.parse(window.localStorage.getItem(recentKey(userId)) || '[]');
    return Array.isArray(saved) ? saved.filter((value) => typeof value === 'string').slice(0, RECENT_LIMIT) : [];
  } catch {
    return [];
  }
}

export default function EmojiPanel({ mode = 'all', onPick }: { mode?: EmojiPanelMode; onPick: (text: string) => void }) {
  const userId = useKeyContext((v) => v.myState.userId);
  const loadEmojiKeyboard = useAppContext((v) => v.requestHelpers.loadEmojiKeyboard);
  const loadEmojiMonsters = useAppContext((v) => v.requestHelpers.loadEmojiMonsters);
  const tabs = mode === 'standard' || !userId ? TABS.slice(0, 1) : mode === 'earned' ? TABS.slice(2) : TABS; // Reactions stay still.
  const [tab, setTab] = useState<Tab>(tabs[0].key);
  const [recent, setRecent] = useState(() => readRecent(userId));
  const [search, setSearch] = useState('');
  const [keyboard, setKeyboard] = useState<Keyboard | null>(null);
  const [failed, setFailed] = useState(false);
  const [found, setFound] = useState<{ monsters: Keyboard['monsters']; nextCursor: number | null } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [notice, setNotice] = useState('');
  const [crafting, setCrafting] = useState(false);
  const [mover, setMover] = useState<{ word: string; level: number } | null>(null);
  const searchRef = useRef('');
  searchRef.current = search.trim().toLowerCase();
  const needsServer = mode !== 'standard' && !!userId;

  useEffect(() => {
    if (needsServer) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsServer, userId]);

  useEffect(() => {
    setNotice('');
    if ((tab !== 'monsters' && tab !== 'moving') || !searchRef.current) return setFound(null);
    const term = searchRef.current;
    const timer = window.setTimeout(async () => {
      try {
        const result = await loadEmojiMonsters({ search: term });
        if (term === searchRef.current) setFound(result);
      } catch {
        if (term === searchRef.current) setNotice('Could not search right now. Please try again.');
      }
    }, 250);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, tab]);

  const mastered = useMemo(
    () => new Map((keyboard?.exams || []).map((exam) => [exam.examKey, exam])),
    [keyboard]
  );
  const canUse = (text: string) => {
    const emoji = parseEmojiToken(text);
    if (!emoji) return true;
    if (mode === 'standard' || !keyboard) return false;
    if (emoji.kind === 'move') return true;
    if (emoji.kind === 'redsquare' || emoji.kind === 'moveSquare') return keyboard.beatRedSquare;
    if (emoji.kind === 'boss') return !!mastered.get(emoji.examKey)?.completed;
    if (emoji.kind === 'monster' || emoji.kind === 'moveMonster') return true;
    return keyboard.crafted.some(({ token }) => token === text);
  };
  const shownRecent = recent.filter((text) => canUse(text) && (mode !== 'earned' || parseEmojiToken(text)));

  if (crafting && keyboard) {
    return (
      <CraftView
        materials={keyboard.materials}
        onBack={() => setCrafting(false)}
        onCrafted={() => { setCrafting(false); load(); }}
      />
    );
  }

  return (
    <>
      {tabs.length > 1 && (
        <div role="tablist" aria-label="Emoji sets" className={tabsClass}>
          {tabs.map(({ key, label }) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key}
              onClick={() => { setTab(key); setSearch(''); }}>{label}</button>
          ))}
        </div>
      )}
      {SEARCH_HINT[tab] && (
        <input
          type="search"
          className={searchClass}
          value={search}
          placeholder={SEARCH_HINT[tab]}
          aria-label={SEARCH_HINT[tab]}
          onChange={(event) => setSearch(event.target.value)}
        />
      )}
      <div role={tabs.length > 1 ? 'tabpanel' : undefined} className={bodyClass}>
        {tab === 'emoji' ? renderStandard() : renderEarned()}
      </div>
      <p role="status" className={cx(noticeClass, !notice && emptyNoticeClass)}>{notice}</p>
    </>
  );

  async function load() {
    setFailed(false);
    try {
      setKeyboard(await loadEmojiKeyboard());
    } catch {
      setFailed(true);
    }
  }

  function pick(text: string) {
    const next = [text, ...recent.filter((value) => value !== text)].slice(0, RECENT_LIMIT);
    setRecent(next);
    try {
      window.localStorage.setItem(recentKey(userId), JSON.stringify(next));
    } catch {
      // Recents are a convenience; blocked storage only loses them on reload.
    }
    onPick(parseEmojiToken(text) ? text : markEmoji(text));
  }

  function choice(text: string, { locked, label, moving }: { locked?: string; label?: string; moving?: boolean } = {}) {
    const emoji = parseEmojiToken(text);
    const name = label || (emoji ? describeEmoji(emoji).name : text);
    return (
      <button key={text} type="button" title={name}
        aria-label={locked ? `${name}, locked. ${locked}` : name}
        className={cx(choiceClass, moving && movingChoiceClass, locked && lockedClass)}
        onClick={() => (locked ? setNotice(`${name}: ${locked}`) : pick(text))}>
        {emoji ? <TwinkleEmojiImage token={text} size={moving ? 50 : 34} lazy replayOnHover prominent={moving && !locked} still={!!locked} /> : <StandardEmojiImage emoji={text} size={30} lazy />}
      </button>
    );
  }

  function renderStandard() {
    const term = searchRef.current;
    if (term) {
      const matches = [...new Set(Object.entries(emoticons)
        .filter(([name]) => name.startsWith(':') && name.toLowerCase().includes(term))
        .map(([, emoji]) => emoji))].slice(0, 80);
      return matches.length
        ? <div className={gridClass}>{matches.map((emoji) => choice(emoji))}</div>
        : <p className={messageClass}>No emoji called “{search.trim()}”.</p>;
    }
    return (
      <>
        {shownRecent.length > 0 && section('Recent', shownRecent.map((text) => choice(text)))}
        {STANDARD_EMOJI.map(([title, list]) => section(title, list.split(' ').map((emoji) => choice(emoji))))}
        {mode === 'standard' && <p className={messageClass}>Titles use standard emoji only, so they stay readable in lists and search.</p>}
      </>
    );
  }

  function renderEarned() {
    if (failed) return (
      <p className={messageClass}>Your emoji could not load. <button type="button" className={linkClass} onClick={load}>Try again</button></p>
    );
    if (!keyboard) return <Loading style={{ height: 160 }} />;
    if (tab === 'moving') return renderMoving(keyboard);
    if (tab === 'monsters') return renderMonsters(keyboard);
    if (tab === 'games') return renderRedSquare(keyboard.beatRedSquare);
    if (tab === 'arena') {
      const exams = Object.keys(BOSSES);
      const done = exams.filter((examKey) => mastered.get(examKey)?.completed);
      const rest = exams.filter((examKey) => !done.includes(examKey))
        .sort((a, b) => (mastered.get(b)?.clears || 0) - (mastered.get(a)?.clears || 0));
      return (
        <>
          {done.map((examKey) => section(BOSSES[examKey].nameEn, BOSS_EXPRESSIONS.map((expression) =>
            choice(emojiToken({ kind: 'boss', examKey, expression }), { label: `${BOSSES[examKey].nameEn}, ${expression}` }))))}
          {section('Master an exam to earn its director', rest.map((examKey) => {
            const clears = mastered.get(examKey)?.clears || 0;
            return (
              <div key={examKey} className={bossClass}>
                {choice(emojiToken({ kind: 'boss', examKey, expression: 'confident' }), {
                  locked: `${clears} of ${keyboard.masteryRequired} Full Hard papers passed. Master the exam to earn all 4 faces.`
                })}
                {clears > 0 && <small>{clears}/{keyboard.masteryRequired}</small>}
              </div>
            );
          }))}
        </>
      );
    }
    return (
      <>
        {keyboard.crafted.length > 0
          ? section('Crafted from your cards', keyboard.crafted.map(({ token, word }) => choice(token, { label: `${word} emoji` })))
          : <p className={messageClass}>Turn an AI card into an emoji. You keep the card, and each card can do this once.</p>}
        <button type="button" className={primaryClass} onClick={() => setCrafting(true)}>Craft an emoji</button>
      </>
    );
  }

  // Searching is for monsters, so the rest steps aside.
  function renderMoving(loaded: Keyboard) {
    const { monsters } = found || loaded;
    const chosen = (mover && monsters.find(({ word, level }) => word === mover.word && level === mover.level)) || monsters[0];
    const square = section('Red Square', Object.entries(MOVING_SQUARE).map(([act, label]) =>
      choice(emojiToken({ kind: 'moveSquare', act } as TwinkleEmoji), {
        label, moving: true, locked: loaded.beatRedSquare ? undefined : 'beat Circle at the top of the Round Tower.'
      })), movingGridClass);
    return (
      <>
        {!searchRef.current && Object.keys(MOVING_CHARACTERS).map((who) => section(
          MOVING_CHARACTERS[who as keyof typeof MOVING_CHARACTERS],
          Object.keys(MOVING_ACTS).map((act) => choice(emojiToken({ kind: 'move', who, act } as TwinkleEmoji), { moving: true })),
          movingGridClass
        ))}
        {!searchRef.current && loaded.beatRedSquare && square}
        {chosen ? (
          <>
            {section(`Your monsters: ${chosen.word}`, Object.keys(MOVING_MONSTER).map((act) =>
              choice(emojiToken({ kind: 'moveMonster', act, ...chosen } as TwinkleEmoji), { moving: true })), movingGridClass)}
            {monsters.length > 1 && section('Pick another monster', monsters.map(({ word, level }) => (
              <button key={`${word}:${level}`} type="button" title={word} aria-label={`${word} monster`}
                aria-pressed={word === chosen.word && level === chosen.level}
                className={choiceClass} onClick={() => setMover({ word, level })}>
                <TwinkleEmojiImage token={emojiToken({ kind: 'monster', pose: 'idle', word, level })} size={34} lazy />
              </button>
            )))}
          </>
        ) : (
          <p className={messageClass}>
            {found ? `You haven’t beaten a word starting with “${search.trim()}” yet.` : 'Beat a word in Word Battle and its monster moves here too.'}
          </p>
        )}
        {!searchRef.current && !loaded.beatRedSquare && square}
      </>
    );
  }

  function renderRedSquare(earned: boolean) {
    const term = searchRef.current;
    const shown = [...RED_SQUARE_EMOJI].filter(([, { label }]) => label.toLowerCase().includes(term));
    return (
      <>
        {!earned && (
          <p className={messageClass}>
            Beat The Adventure of a Red Square to earn all {RED_SQUARE_EMOJI.size}. <Link to={RED_SQUARE_APP_PATH}>Play the game</Link>
          </p>
        )}
        {RED_SQUARE_GROUPS.map(([title, belongs]) => {
          const list = shown.filter(([, entry]) => belongs(entry));
          return list.length > 0 && section(title, list.map(([name]) =>
            choice(emojiToken({ kind: 'redsquare', name }), earned ? {} : { locked: 'beat Circle at the top of the Round Tower.' })));
        })}
        {!shown.length && <p className={messageClass}>No one called “{search.trim()}” in Red Square.</p>}
      </>
    );
  }

  function renderMonsters(loaded: Keyboard) {
    const list = found || loaded;
    if (!list.monsters.length) return (
      <p className={messageClass}>
        {found ? `You haven’t beaten a word starting with “${search.trim()}” yet.` : 'Beat a word in Word Battle and its monster becomes your emoji.'}
      </p>
    );
    const latest = found ? [] : loaded.monsters.slice(0, 1);
    return (
      <>
        {section('Earned in Word Battle', list.monsters.map(({ word, level }) =>
          choice(emojiToken({ kind: 'monster', pose: 'idle', word, level }))))}
        {latest.map(({ word, level }) => section(`More of ${word}`, ['sleep', 'yawn', 'peek'].map((pose) =>
          choice(emojiToken({ kind: 'monster', pose, word, level } as TwinkleEmoji), { label: `${word} monster, ${{ sleep: 'asleep', yawn: 'yawning', peek: 'waking up' }[pose]}` }))))}
        {list.nextCursor && (
          <button type="button" className={linkClass} disabled={loadingMore} onClick={async () => {
            const term = found ? searchRef.current : '';
            setLoadingMore(true);
            try {
              const more = await loadEmojiMonsters({ cursor: list.nextCursor, search: term });
              const merge = <T extends { monsters: Keyboard['monsters'] }>(old: T) =>
                ({ ...old, monsters: [...old.monsters, ...more.monsters], nextCursor: more.nextCursor });
              if (found) { if (term === searchRef.current) setFound((old) => old && merge(old)); }
              else setKeyboard((old) => old && merge(old));
            } catch {
              setNotice('Could not load more. Please try again.');
            } finally {
              setLoadingMore(false);
            }
          }}>{loadingMore ? 'Loading…' : 'Show more'}</button>
        )}
      </>
    );
  }

  function section(title: string, children: React.ReactNode, grid = gridClass) {
    return <section key={title}><h4 className={headingClass}>{title}</h4><div className={grid}>{children}</div></section>;
  }
}

function CraftView({ materials, onBack, onCrafted }: {
  materials: Keyboard['materials']; onBack: () => void; onCrafted: () => void;
}) {
  const loadEmojiCraftCards = useAppContext((v) => v.requestHelpers.loadEmojiCraftCards);
  const craftCardEmoji = useAppContext((v) => v.requestHelpers.craftCardEmoji);
  const [cards, setCards] = useState<any[] | null>(null);
  const [cursor, setCursor] = useState<number | null>(0);
  const [batteryLeft, setBatteryLeft] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [card, setCard] = useState<any>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const enough = materials.every(({ available, quantity }) => available >= quantity);

  useEffect(() => {
    loadCards(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div className={craftHeaderClass}>
        <button type="button" className={linkClass} disabled={busy} onClick={() => { setError(''); if (card) setCard(null); else onBack(); }}>← Back</button>
        <b>{card ? `Craft “${card.word}”` : 'Choose a card'}</b>
      </div>
      <div className={bodyClass}>
        {card ? (
          <>
            <div className={recipeClass}>
              <CardPicture card={card} />
              <ul>
                {materials.map(({ itemSlug, name, quantity, available }) => (
                  <li key={itemSlug} data-short={available < quantity || undefined}>
                    <img src={getSatchelIconUri(itemSlug)} alt="" />
                    <span>{quantity} {name}<small>You have {available.toLocaleString()}</small></span>
                  </li>
                ))}
              </ul>
            </div>
            <p className={messageClass}>
              You keep the card. It can make one emoji, and it can still be crafted in apps. Whoever owns the card owns its emoji, so selling the card hands it over.
            </p>
            <p className={messageClass}>
              {card.energyCostPercent
                ? <>AI draws this one, which uses <b>{card.energyCostPercent}% of your AI Battery</b>.{batteryLeft === null ? '' : ` Your battery is at ${batteryLeft}%.`}</>
                : 'This card uses its own Word Battle monster, so it needs no AI Battery.'}
            </p>
            {!enough && <p className={messageClass}>You don’t have enough materials yet. Word Battles drop them.</p>}
            <button type="button" className={primaryClass} disabled={busy || !enough} onClick={craft}>
              {busy ? 'Making your emoji…' : card.energyCostPercent ? `Craft for ${card.energyCostPercent}% AI Battery` : 'Craft emoji'}
            </button>
          </>
        ) : !cards ? (
          !error && <Loading style={{ height: 160 }} />
        ) : cards.length ? (
          <>
            <div className={cardGridClass}>
              {cards.map((entry) => (
                <button key={entry.id} type="button" aria-label={`${entry.word} card`} onClick={() => setCard(entry)}>
                  <CardPicture card={entry} /><span>{entry.word}</span>
                </button>
              ))}
            </div>
            {cursor ? <button type="button" className={linkClass} disabled={busy} onClick={() => loadCards(cursor)}>{busy ? 'Loading…' : 'Show more'}</button> : null}
          </>
        ) : <p className={messageClass}>You have no cards left to craft from. A card needs its picture first, and each card makes one emoji.</p>}
        {!card && note && <p className={messageClass}>{note}</p>}
        {error && <p role="alert" className={errorClass}>{error}</p>}
      </div>
    </>
  );

  async function loadCards(from: number) {
    setBusy(true);
    setError('');
    try {
      const result = await loadEmojiCraftCards(from);
      setCards((old) => [...(from ? old || [] : []), ...result.cards]);
      setCursor(result.nextCursor);
      if (!from) setNote(result.note || '');
      if (typeof result.energyRemainingPercent === 'number') setBatteryLeft(result.energyRemainingPercent);
    } catch {
      setError('Your cards could not load. Go back and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function craft() {
    setBusy(true);
    setError('');
    try {
      await craftCardEmoji(card.id, card.energyCostPercent);
      onCrafted();
    } catch (failure: any) {
      setError(typeof failure?.message === 'string' && failure.message ? failure.message : 'Could not make this emoji. Please try again.');
      setBusy(false);
    }
  }
}

function CardPicture({ card }: { card: any }) {
  return <img className={pictureClass} src={`${cloudFrontURL}${card.imagePath}`} alt="" loading="lazy" draggable={false} />;
}

const tabsClass = css`
  display: flex;
  flex: none;
  border-bottom: 1px solid #e2e8f0;
  button {
    flex: 1 1 auto;
    min-height: 44px;
    padding: 0 4px;
    border: 0;
    border-bottom: 2px solid transparent;
    background: none;
    color: #526176;
    font: inherit;
    font-size: calc(13 * var(--px));
    /* Six tabs still fit the narrowest phone. */
    @media (max-width: 359px) { padding: 0 1px; font-size: calc(12 * var(--px)); }
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    &[aria-selected='true'] { color: #1d5fb8; border-color: #418ceb; }
    &:focus-visible { outline: 2px solid #334155; outline-offset: -2px; }
  }
`;
const searchClass = css`
  flex: none;
  box-sizing: border-box;
  width: calc(100% - 20px);
  margin: 8px 10px 0;
  padding: 8px 10px;
  border: 1px solid #dce3ed;
  border-radius: 8px;
  background: #fff;
  color: #0f172a;
  font: inherit;
  /* 16px keeps iPhones from zooming in when it is tapped. */
  font-size: 16px;
  &:focus { outline: 2px solid #418ceb; outline-offset: -1px; }
`;
const bodyClass = css`
  flex: 1 1 auto;
  min-height: 0;
  height: 264px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 6px 10px 10px;
`;
const headingClass = css`
  && { margin: 8px 0 2px; font-size: calc(12 * var(--px)); line-height: 1.4; font-weight: 600; color: #526176; }
`;
const gridClass = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, 44px);
  justify-content: space-between;
  /* A key is wider than its picture; this lines the pictures up with the heading. */
  margin: 0 -7px;
`;
const choiceClass = css`
  display: grid;
  place-items: center;
  width: 44px;
  /* The phone panel lowers this when held sideways. */
  height: var(--emoji-row, 44px);
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: none;
  cursor: pointer;
  touch-action: manipulation;
  > span { font-size: 25px; line-height: 1; }
  /* A phone keeps the hover on the last thing tapped, as if it were chosen. */
  &:active, &:focus-visible { background: #eef2f7; }
  &[aria-pressed='true'] { background: #dbeafe; }
  @media (hover: hover) and (pointer: fine) { &:hover { background: #eef2f7; } }
  &:focus-visible { outline: 2px solid #334155; outline-offset: -2px; }
`;
// A character's six moves in one row.
const movingGridClass = css`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  margin: 0 -4px;
`;
const movingChoiceClass = css`
  width: 100%;
  height: 62px;
  > span { font-size: inherit; line-height: inherit; }
`;
const lockedClass = css`img { filter: grayscale(1); opacity: 0.45; }`;
const bossClass = css`
  display: grid;
  justify-items: center;
  small { margin-top: -4px; font-size: calc(11 * var(--px)); color: #526176; }
`;
const messageClass = css`
  && { margin: 10px 2px; font-size: calc(13 * var(--px)); line-height: 1.5; color: #526176; }
`;
const errorClass = css`
  && { margin: 10px 2px; font-size: calc(13 * var(--px)); line-height: 1.5; color: #b42318; }
`;
const noticeClass = css`
  && { flex: none; margin: 0; padding: 9px 12px; border-top: 1px solid #e2e8f0; font-size: calc(13 * var(--px)); line-height: 1.45; color: #334155; }
`;
const emptyNoticeClass = css`&& { padding: 0; border: 0; }`;
const linkClass = css`
  min-height: 44px;
  border: 0;
  padding: 10px 4px;
  background: none;
  color: #1d5fb8;
  font: inherit;
  font-size: calc(13 * var(--px));
  font-weight: 600;
  cursor: pointer;
  &:disabled { opacity: 0.5; cursor: default; }
`;
const primaryClass = css`
  width: 100%;
  min-height: 44px;
  margin-top: 8px;
  border: 0;
  border-radius: 8px;
  background: #334155;
  color: #fff;
  font: inherit;
  font-size: calc(14 * var(--px));
  font-weight: 600;
  cursor: pointer;
  @media (hover: hover) and (pointer: fine) { &:hover { background: #1e293b; } }
  &:disabled { opacity: 0.45; cursor: default; }
`;
const craftHeaderClass = css`
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  padding: 2px 10px;
  border-bottom: 1px solid #e2e8f0;
  font-size: calc(14 * var(--px));
  b { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #0f172a; }
`;
const recipeClass = css`
  display: flex;
  gap: 14px;
  align-items: center;
  padding: 10px;
  border-radius: 8px;
  background: #f1f5f9;
  > img { width: 88px; }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: flex; gap: 8px; align-items: center; padding: 4px 0; font-size: calc(13 * var(--px)); line-height: 1.35; color: #0f172a; }
  li img { width: 26px; image-rendering: pixelated; }
  small { display: block; font-size: calc(12 * var(--px)); color: #526176; }
  li[data-short] small { color: #b42318; }
`;
const cardGridClass = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(82px, 1fr));
  gap: 8px;
  padding-top: 6px;
  button { min-width: 0; padding: 0; border: 0; background: none; font: inherit; cursor: pointer; }
  button:focus-visible { outline: 2px solid #334155; outline-offset: 2px; border-radius: 8px; }
  span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: calc(12 * var(--px)); line-height: 1.6; color: #334155; }
`;
const pictureClass = css`
  display: block;
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: 8px;
  background: #e2e8f0;
`;
