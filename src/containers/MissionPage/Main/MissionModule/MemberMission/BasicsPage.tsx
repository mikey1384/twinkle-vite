import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { Color } from '~/constants/css';
import { isMobile, isTablet } from '~/helpers';
import GuideLine from './GuideLine';
import { basicsHint, type Device, type Hint } from './basicsHints';
import PixelStar from './PixelStar';
import PixelScene from './PixelScene';
import Keys from './Keys';
import Quiz from './Quiz';
import { BASICS_PAGES } from './content';
import { field, magicWord, tile } from './styles';
import type { Chapter } from './api';

const phone = isMobile(navigator) || isTablet(navigator);
const android = /Android/i.test(navigator.userAgent);
const iPad = !android && isTablet(navigator);
const mac = /Mac/.test(navigator.platform);
const chromebook = /CrOS/.test(navigator.userAgent);
const CMD = mac ? '⌘ Command' : 'Ctrl';
const device: Device = {
  touch: phone,
  enter: android ? 'Enter (↵)' : phone || mac ? 'return' : 'Enter',
  back: android ? 'the delete key (⌫)' : phone || mac ? 'delete' : 'Backspace'
};
const DONE = 'That’s it! Now press Check.';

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
// the part of the yellow box the guide is talking about
const marked = css`
  padding: 0 0.3rem;
  border-radius: 5px;
  background: #0b0a1f;
  color: #ffe12a;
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
  const [hint, setHint] = useState<Hint | null>(null);
  const [won, setWon] = useState(chapter.completed);
  const freshRef = useRef(false);
  const prizeRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLDivElement | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const set = (part: any) => {
    const next = { ...answer, ...part };
    setAnswer(next);
    // the guide stays until that spot is right
    if (!hint) return;
    const left = basicsHint(chapter.key, page, next, device);
    if (hint.at === 'quiz' || !hint.at) setHint(null);
    else if (left?.at !== hint.at) setHint({ at: hint.at, text: left ? 'That’s it! Now do the next part.' : DONE });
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
  useEffect(() => {
    hintRef.current?.scrollIntoView({ block: 'nearest' });
  }, [hint]);

  const guide = (at: Hint['at']) =>
    hint?.at === at && (
      <div ref={hintRef} role="status" style={{ scrollMargin: '9rem' }}>
        <GuideLine hint>
          {hint.text} {hint.keys && <Keys keys={hint.keys} />}
        </GuideLine>
      </div>
    );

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
          {(chapter.key === 'copy' || chapter.key === 'final') && (
            <PasteBox
              label="The magic word"
              source={page.word}
              value={answer.word || ''}
              hint={hint?.at === 'word' ? hint : null}
              guide={guide('word')}
              onChange={(word) => set({ word })}
              onTyped={() => typedIt('word')}
            />
          )}
          {chapter.key === 'copy' && (
            <PasteBox
              label="The link that opens the gate"
              source={page.link}
              isLink
              value={answer.link || ''}
              hint={hint?.at === 'link' ? hint : null}
              guide={guide('link')}
              onChange={(link) => set({ link })}
              onTyped={() => typedIt('link')}
            />
          )}
          {(chapter.key === 'type' || chapter.key === 'final') && (
            <TypeBox
              text={page.text}
              value={answer.text || ''}
              hint={hint?.at === 'text' ? hint : null}
              guide={guide('text')}
              onChange={(value) => set({ text: value })}
            />
          )}
          {(chapter.key === 'picture' || chapter.key === 'final') && (
            <>
              <Stars page={page} picked={answer.pattern || []} onPick={(pattern) => set({ pattern })} />
              {guide('stars')}
            </>
          )}
          {chapter.key === 'safe' && (
            <Quiz
              questions={page.questions || []}
              picked={answer.choices || {}}
              wrong={wrong}
              guide={guide('quiz')}
              guideAt={hint?.id}
              onPick={(id, index) => set({ choices: { ...(answer.choices || {}), [id]: index } })}
            />
          )}
          <Button type="submit" color="green" variant="solid" loading={busy} onClick={() => undefined}>
            Check
          </Button>
        </form>
      )}
      {!won && <div style={{ marginTop: '1.6rem' }}>{guide('')}</div>}
    </div>
  );

  function typedIt(at: 'word' | 'link') {
    setAnswer((prev: any) => ({ ...prev, [at]: '' }));
    setHint({ at, text: 'You typed it perfectly! But this page is for pasting. Copy the yellow one, then paste it here.' });
  }

  async function check() {
    if (busy) return;
    const next = basicsHint(chapter.key, page, answer, device);
    if (next) {
      setWrong([]);
      return setHint(next);
    }
    const result = await onFinish(answer);
    setWrong(result.wrong || []);
    if (result.error) {
      return setHint(result.wrong?.length ? { at: 'quiz', id: result.wrong[0], text: result.error } : { at: '', text: result.error });
    }
    freshRef.current = true;
    setHint(null);
    setWon(true);
  }
}

// On a computer the guide also puts the cursor on the spot
function useSelect<T extends HTMLTextAreaElement | HTMLInputElement>(hint: Hint | null) {
  const boxRef = useRef<T | null>(null);
  useEffect(() => {
    if (phone || !hint?.select) return;
    boxRef.current?.focus({ preventScroll: true });
    boxRef.current?.setSelectionRange(...hint.select);
  }, [hint]);
  return boxRef;
}

function TypeBox({
  text = '',
  value,
  hint,
  guide,
  onChange
}: {
  text?: string;
  value: string;
  hint: Hint | null;
  guide: React.ReactNode;
  onChange: (v: string) => void;
}) {
  const boxRef = useSelect<HTMLTextAreaElement>(hint);
  const [from, to] = hint?.mark || [text.length, text.length];
  return (
    <>
      <div className={magicWord} style={{ whiteSpace: 'pre-wrap', userSelect: 'none', WebkitUserSelect: 'none' }}>
        {text.slice(0, from)}
        {to > from && <mark className={marked}>{text.slice(from, to)}</mark>}
        {text.slice(to)}
      </div>
      {phone ? (
        <p className={direction}>
          Use the up arrow on your keyboard for a capital letter, and {device.enter} for a new line. Tap a
          word to go back and fix it.
        </p>
      ) : (
        <>
          <p className={direction}>
            <Keys keys={['Shift']} still /> Hold it for a capital letter.
          </p>
          <p className={direction}>
            <Keys keys={[device.enter]} still /> Starts a new line.
          </p>
          <p className={direction}>
            <Keys keys={[CMD, 'Z']} still /> Takes back a mistake.
          </p>
        </>
      )}
      <textarea
        ref={boxRef}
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
      {guide}
    </>
  );
}

function PasteBox({
  label,
  source,
  isLink,
  value,
  hint,
  guide,
  onChange,
  onTyped
}: {
  label: string;
  source: string;
  isLink?: boolean;
  value: string;
  hint: Hint | null;
  guide: React.ReactNode;
  onChange: (v: string) => void;
  onTyped: () => void;
}) {
  const boxRef = useSelect<HTMLInputElement>(hint);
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
        ref={boxRef}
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
            onTyped();
            return;
          }
          onChange(next);
        }}
      />
      {guide && <div style={{ marginTop: '1.6rem' }}>{guide}</div>}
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
          android ? (
            'While they shine, press the power button and the volume down button together.'
          ) : iPad ? (
            'While they shine, press the top button and a volume button together. If your iPad has a round Home button, press the top button and Home.'
          ) : (
            'While they shine, press the side button and the volume up button together. If your iPhone has a round Home button, press the side button and Home.'
          )
        ) : mac ? (
          <>
            While they shine, press <Keys keys={['⌘ Command', 'Shift', '3']} /> The picture lands on your desktop.
          </>
        ) : chromebook ? (
          <>
            While they shine, press <Keys keys={['Ctrl', 'Show windows']} /> The picture lands in your Downloads.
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
              {pattern.includes(i) && <PixelStar />}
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
                    {picked.includes(i) && <PixelStar />}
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
