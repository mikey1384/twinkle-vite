import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css, keyframes } from '@emotion/css';
import Button from '~/components/Button';
import { Color } from '~/constants/css';
import { isMobile, isTablet } from '~/helpers';
import GuideLine from './GuideLine';
import PixelIcon from './PixelIcon';
import PixelScene from './PixelScene';
import Keys from './Keys';
import Quiz from './Quiz';
import ScrollDemo from './ScrollDemo';
import { SIGNS } from './sprites';
import { BASICS_PAGES } from './content';
import { field, magicWord, message, row, tile } from './styles';
import type { Chapter } from './api';

const phone = isMobile(navigator) || isTablet(navigator);
const mac = /Mac/.test(navigator.platform);
const CMD = mac ? '⌘ Command' : 'Ctrl';
const LONG = phone ? 'Press and hold' : 'Right-click';

const maze = css`
  position: relative;
  height: 26rem;
  overflow-y: scroll;
  border: 3px solid #0b0a1f;
  border-radius: 8px;
  background: #dff3d8;
  margin-bottom: 1.6rem;
`;
const spot = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
  min-height: 24rem;
  padding: 1rem;
  text-align: center;
  color: #1c3a18;
  font-weight: 700;
`;
const bounce = keyframes`
  0%, 100% { transform: translateY(-0.7rem); }
  50% { transform: translateY(0.7rem); }
`;
const arrow = css`
  animation: ${bounce} 1s ease-in-out infinite;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
const shout = css`
  font-family: MissionTitle, Impact, sans-serif;
  font-weight: 400;
  font-size: 4.6rem;
  letter-spacing: 0.03em;
  line-height: 1;
  color: #ffe12a;
  -webkit-text-stroke: 7px #0b0a1f;
  paint-order: stroke fill;
`;
// stays at the bottom of the maze while there is more below
const more = css`
  position: sticky;
  bottom: 0.8rem;
  display: flex;
  justify-content: flex-end;
  height: 0;
  padding-right: 1.2rem;
  pointer-events: none;
  > * {
    flex-shrink: 0;
    transform: translateY(-4.4rem);
  }
`;
// what to do with their hands, easy to see
const direction = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem 1rem;
  margin: 1.2rem 0 !important;
  color: #0b0a1f;
  font-size: 1.7rem;
  font-weight: 600;
`;
const starGrid = css`
  display: grid;
  grid-template-columns: repeat(3, 6.4rem);
  gap: 0.8rem;
  padding: 1.2rem;
  width: max-content;
  background: #0b0a1f;
  border-radius: 8px;
`;

export default function BasicsPage({
  chapter,
  busy,
  onFinish
}: {
  chapter: Chapter;
  busy: boolean;
  // '' when it passed, otherwise what to tell the member
  onFinish: (answer: any) => Promise<{ error: string; wrong?: string[] }>;
}) {
  const { art, intro, label } = BASICS_PAGES[chapter.key];
  const page = chapter.page || {};
  const [answer, setAnswer] = useState<any>({});
  const [text, setText] = useState('');
  const [good, setGood] = useState(false);
  const [won, setWon] = useState(chapter.completed);
  const freshRef = useRef(false);
  const prizeRef = useRef<HTMLDivElement | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const set = (part: any) => {
    setText('');
    setAnswer((prev: any) => ({ ...prev, ...part }));
  };

  if (chapter.completed && !won) setWon(true);

  // ready before they win
  useEffect(() => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = art;
  }, [art]);
  useEffect(() => {
    // the page got shorter: keep the celebration in view
    if (won && freshRef.current) prizeRef.current?.scrollIntoView({ block: 'center' });
  }, [won]);

  return (
    <div>
      {won ? (
        <div ref={prizeRef}>
          <div style={{ borderRadius: 8, overflow: 'hidden' }}>
            <PixelScene page={chapter.key} art={art} word={page.word} label={label} />
          </div>
          <p style={{ margin: '1.2rem 0 0', fontWeight: 700, color: '#1c6b2d' }} role="status">
            You beat this page.
          </p>
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void check();
          }}
        >
          <GuideLine>{intro}</GuideLine>
          {chapter.key === 'move' && (
            <Move page={page} picked={answer.order || []} onPick={(order) => set({ order })} />
          )}
          {(chapter.key === 'copy' || chapter.key === 'final') && (
            <PasteBox
              label="The magic word"
              source={page.word}
              value={answer.word || ''}
              onChange={(word) => set({ word })}
              onTyped={() => say('Right, but you typed it. Clear the box and paste it instead.')}
            />
          )}
          {chapter.key === 'copy' && (
            <PasteBox
              label="The link that opens the gate"
              source={page.link}
              isLink
              value={answer.link || ''}
              onChange={(link) => set({ link })}
              onTyped={() => say('Right, but you typed it. Clear the box and paste it instead.')}
            />
          )}
          {(chapter.key === 'type' || chapter.key === 'final') && (
            <TypeBox text={page.text} value={answer.text || ''} onChange={(value) => set({ text: value })} />
          )}
          {(chapter.key === 'picture' || chapter.key === 'final') && (
            <Stars page={page} picked={answer.pattern || []} onPick={(pattern) => set({ pattern })} />
          )}
          {chapter.key === 'safe' && (
            <Quiz
              questions={page.questions || []}
              picked={answer.choices || {}}
              wrong={wrong}
              onPick={(id, index) => set({ choices: { ...(answer.choices || {}), [id]: index } })}
            />
          )}
          <Button type="submit" color="green" variant="solid" loading={busy} onClick={() => undefined}>
            Check
          </Button>
        </form>
      )}
      <p className={message} role="status" style={{ color: good ? '#1c6b2d' : '#b3261e' }}>
        {text}
      </p>
    </div>
  );

  function say(value: string) {
    setGood(false);
    setText(value);
  }

  async function check() {
    if (busy) return;
    const result = await onFinish(answer);
    setWrong(result.wrong || []);
    if (result.error) return say(result.error);
    freshRef.current = true;
    setGood(true);
    setText('');
    setWon(true);
  }
}

// Scroll, press, go back, and open a link in a new tab: one sign behind each
function Move({
  page,
  picked,
  onPick
}: {
  page: any;
  picked: string[];
  onPick: (order: string[]) => void;
}) {
  const [inside, setInside] = useState(false);
  const [moreBelow, setMoreBelow] = useState(false);
  const order: string[] = page.order || [];
  return (
    <>
      <div
        className={maze}
        tabIndex={0}
        aria-label="The maze"
        onScroll={({ currentTarget: box }) =>
          setMoreBelow(box.scrollTop > 60 && box.scrollTop + box.clientHeight < box.scrollHeight - 60)
        }
      >
        {inside ? (
          <div className={spot}>
            <PixelIcon name={order[1]} size="6rem" />
            Sign 2. Remember it, then go back.
            <Button color="logoBlue" variant="soft" onClick={() => setInside(false)}>
              Back
            </Button>
          </div>
        ) : (
          <>
            <div className={spot} style={{ minHeight: '25.4rem' }}>
              <span className={shout}>Scroll down!</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '2.4rem' }}>
                <ScrollDemo finger={phone} />
                <span className={arrow}>
                  <PixelIcon name="arrow" size="7.2rem" />
                </span>
              </span>
              <span>
                {phone
                  ? 'Put your finger on this green box and slide it up.'
                  : 'Put the pointer on this green box. Then roll the mouse wheel, or slide two fingers on the trackpad.'}
              </span>
            </div>
            <div className={spot}>
              <span className={shout}>Keep going!</span>
            </div>
            <div className={spot}>
              <PixelIcon name={order[0]} size="6rem" />
              Sign 1
            </div>
            <div className={spot}>
              Sign 2 is behind this door.
              <Button color="logoBlue" variant="solid" onClick={() => setInside(true)}>
                Open the door
              </Button>
            </div>
            <div className={spot}>
              <span>
                Sign 3 is in another tab. {LONG} this link and choose “Open in new tab”
                {phone ? '' : `, or hold ${CMD} while you click`}.
              </span>
              <a
                href={`/missions/basics?sign=${order[2]}`}
                style={{ color: '#0b57d0', fontSize: '1.8rem', textDecoration: 'underline' }}
              >
                Sign 3
              </a>
              <span style={{ fontWeight: 400 }}>Look at it, then come back to this tab.</span>
            </div>
            {moreBelow && (
              <div className={more}>
                <div>
                  <div className={arrow}>
                    <PixelIcon name="arrow" size="4rem" />
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      <p style={{ marginBottom: '0.8rem' }}>Press the three signs in order.</p>
      <div className={row} style={{ marginBottom: '1.6rem' }}>
        {Object.keys(SIGNS).map((name) => {
          const at = picked.indexOf(name);
          return (
            <button
              key={name}
              type="button"
              className={tile}
              aria-pressed={at >= 0}
              aria-label={at >= 0 ? `${name}, number ${at + 1}` : name}
              onClick={() =>
                onPick(at >= 0 ? picked.filter((one) => one !== name) : [...picked, name].slice(-3))
              }
            >
              <PixelIcon name={name} />
            </button>
          );
        })}
      </div>
    </>
  );
}

function TypeBox({ text = '', value, onChange }: { text?: string; value: string; onChange: (v: string) => void }) {
  return (
    <>
      <div className={magicWord} style={{ whiteSpace: 'pre-wrap', userSelect: 'none', WebkitUserSelect: 'none' }}>
        {text}
      </div>
      {phone ? (
        <p className={direction}>
          Use the arrow key on your keyboard for a capital letter, and Return for a new line. Tap a word to go back and fix it.
        </p>
      ) : (
        <p className={direction}>
          Hold <Keys keys={['Shift']} still /> for a capital letter. <Keys keys={['Enter']} still /> starts a new line.{' '}
          <Keys keys={[CMD, 'Z']} still /> takes back a mistake.
        </p>
      )}
      <textarea
        className={field}
        rows={Math.max(2, text.split('\n').length + 1)}
        aria-label="Type the text here"
        placeholder="Type it here"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        value={value}
        onPaste={(event) => event.preventDefault()}
        onChange={(event) => onChange(event.target.value)}
        style={{ marginBottom: '1.6rem', resize: 'vertical' }}
      />
    </>
  );
}

function PasteBox({
  label,
  source,
  isLink,
  value,
  onChange,
  onTyped
}: {
  label: string;
  source: string;
  isLink?: boolean;
  value: string;
  onChange: (v: string) => void;
  onTyped: () => void;
}) {
  const pastedRef = useRef(false);
  return (
    <div style={{ marginBottom: '1.8rem' }}>
      <b style={{ display: 'block', marginBottom: '0.6rem', color: Color.black() }}>{label}</b>
      <span className={magicWord}>{source}</span>
      {phone ? (
        <p className={direction}>
          Press and hold the yellow box and choose Copy. Then press and hold the empty box and choose Paste.
        </p>
      ) : (
        <p className={direction}>
          Select {isLink ? 'the whole link' : 'the word'} and press <Keys keys={[CMD, 'C']} /> Then click the empty box and press{' '}
          <Keys keys={[CMD, 'V']} />
        </p>
      )}
      <input
        className={field}
        aria-label={`Paste here: ${label}`}
        placeholder="Paste it here"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        value={value}
        onPaste={() => {
          pastedRef.current = true;
        }}
        onChange={(event) => {
          const next = event.target.value;
          // a phone keyboard's paste suggestion sends no paste event, only a jump
          if (next.length - value.length > 3) pastedRef.current = true;
          if (!next) pastedRef.current = false;
          if (next.trim() === source && !pastedRef.current) {
            onChange('');
            onTyped();
            return;
          }
          onChange(next);
        }}
      />
    </div>
  );
}

// Four stars show for a few seconds: only a screenshot keeps them. The picture
// stays on the member's own device.
function Stars({ page, picked, onPick }: { page: any; picked: number[]; onPick: (p: number[]) => void }) {
  const [left, setLeft] = useState(0);
  const [shown, setShown] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const url = useMemo(() => (file ? window.URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => window.URL.revokeObjectURL(url), [url]);
  useEffect(() => {
    if (!left) return;
    const timer = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [left]);
  const pattern: number[] = page.pattern || [];
  return (
    <>
      <p className={direction}>
        {phone ? (
          'While they shine, press the side button and a volume button together. That works on most phones.'
        ) : mac ? (
          <>
            While they shine, press <Keys keys={['⌘ Command', 'Shift', '3']} /> The picture lands on your desktop.
          </>
        ) : (
          <>
            While they shine, press <Keys keys={['Windows', 'Shift', 'S']} /> and draw a box around the stars. Or press{' '}
            <Keys keys={['Print Screen']} still />
          </>
        )}
      </p>
      {left > 0 ? (
        <div className={starGrid} role="img" aria-label="Four stars are shining">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className={tile} style={{ cursor: 'default' }}>
              {pattern.includes(i) && <PixelIcon name="star" />}
            </span>
          ))}
        </div>
      ) : (
        <Button
          color="logoBlue"
          variant={shown ? 'soft' : 'solid'}
          onClick={() => {
            setShown(true);
            setLeft(Number(page.seconds) || 4);
          }}
        >
          {shown ? 'Show the stars again' : 'Show the stars'}
        </Button>
      )}
      {shown && left === 0 && (
        <div style={{ marginTop: '1.6rem' }}>
          <p>Now find your screenshot and open it here.</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => setFile(event.target.files?.[0] || null)}
          />
          <Button color="orange" variant="soft" onClick={() => fileRef.current?.click()}>
            {file ? 'Choose another picture' : 'Find my screenshot'}
          </Button>
          {url && (
            <img
              src={url}
              alt="Your screenshot"
              style={{ display: 'block', maxWidth: '100%', maxHeight: '32rem', marginTop: '1.2rem', borderRadius: 8 }}
            />
          )}
          {file && (
            <>
              <p style={{ margin: '1.6rem 0 0.8rem' }}>Which four were shining?</p>
              <div className={starGrid}>
                {Array.from({ length: 9 }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    className={tile}
                    aria-label={`Star ${i + 1}`}
                    aria-pressed={picked.includes(i)}
                    onClick={() => onPick(picked.includes(i) ? picked.filter((n) => n !== i) : [...picked, i])}
                  >
                    {picked.includes(i) && <PixelIcon name="star" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
      <div style={{ height: '1.6rem' }} />
    </>
  );
}
