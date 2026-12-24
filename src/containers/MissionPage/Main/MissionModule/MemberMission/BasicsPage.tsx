import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { Color } from '~/constants/css';
import { isMobile, isTablet } from '~/helpers';
import GuideLine from './GuideLine';
import PixelIcon from './PixelIcon';
import PixelScene from './PixelScene';
import Quiz from './Quiz';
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
  height: 22rem;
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
  min-height: 20rem;
  padding: 1rem;
  text-align: center;
  color: #1c3a18;
  font-weight: 700;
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
  const [misses, setMisses] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const set = (part: any) => {
    setText('');
    setAnswer((prev: any) => ({ ...prev, ...part }));
  };

  if (chapter.completed && !won) setWon(true);

  return (
    <div>
      <div style={{ margin: '0 0 1.6rem', borderRadius: 8, overflow: 'hidden' }}>
        <PixelScene
          page={chapter.key}
          art={art}
          won={won}
          wrong={misses}
          word={page.word}
          label={label}
        />
      </div>
      {won ? (
        <p style={{ margin: 0, fontWeight: 700, color: '#1c6b2d' }} role="status">
          You beat this page.
        </p>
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
    setMisses((n) => n + 1);
  }

  async function check() {
    if (busy) return;
    const result = await onFinish(answer);
    setWrong(result.wrong || []);
    if (result.error) return say(result.error);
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
  const order: string[] = page.order || [];
  return (
    <>
      <div className={maze} tabIndex={0} aria-label="The maze">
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
            <div className={spot}>The first sign is further down. Scroll here.</div>
            <div className={spot}>Keep going...</div>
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
      <p style={{ margin: '1rem 0' }}>
        {phone
          ? 'Use the arrow key on your keyboard for a capital letter, and Return for a new line. Tap a word to go back and fix it.'
          : `Hold Shift for a capital letter. Press Enter for a new line. ${CMD} + Z takes back a mistake.`}
      </p>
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
      <p style={{ margin: '1rem 0' }}>
        {phone
          ? 'Press and hold the yellow box, choose Copy, then press and hold the empty box and choose Paste.'
          : isLink
            ? `Select the whole link. ${CMD} + C copies it. ${CMD} + V pastes it.`
            : `Select the word, press ${CMD} + C, click the empty box, then press ${CMD} + V.`}
      </p>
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
      <p>
        {phone
          ? 'On most phones, press the side button and a volume button together.'
          : mac
            ? 'Press ⌘ Command + Shift + 3. The picture lands on your desktop.'
            : 'Press Windows + Shift + S and draw a box around the stars, or press Print Screen.'}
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
