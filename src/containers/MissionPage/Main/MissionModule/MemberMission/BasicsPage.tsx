import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { Color } from '~/constants/css';
import { isMobile, isTablet } from '~/helpers';
import GuideLine from './GuideLine';
import { basicsHint, nextHint, type Device, type Hint } from './basicsHints';
import PixelStar from './PixelStar';
import PixelScene from './PixelScene';
import { questAudio } from '~/containers/Home/GrammarGameModal/Quest/sfx';
import Keys from './Keys';
import QuizSteps from './QuizSteps';
import StepBar from './StepBar';
import { glide, glideToPart } from './glide';
import { BASICS_PAGES } from './content';
import { field, magicWord, tile } from './styles';
import type { Chapter, FinishResult } from './api';

const phone = isMobile(navigator) || isTablet(navigator);
const android = /Android/i.test(navigator.userAgent);
const iPad = !android && isTablet(navigator);
const mac = /Mac/.test(navigator.platform);
const chromebook = /CrOS/.test(navigator.userAgent);
const CMD = mac ? '⌘ Command' : 'Ctrl';
// Many Mac keyboards print only the symbol, so a key shows both
const device: Device = {
  touch: phone,
  shift: mac ? '⇧ Shift' : 'Shift',
  enter: android ? '↵ Enter' : phone ? '↵ return' : mac ? '↩ return' : 'Enter ↵',
  back: phone || mac ? '⌫ delete' : 'Backspace'
};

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

const PART: Record<string, string> = { word: 'word', link: 'link', text: 'text', stars: 'pattern' };
// the final page is three small jobs, one at a time (Mikey, 12-27)
const FINAL_PARTS = ['word', 'type', 'picture'];

export default function BasicsPage({
  chapter,
  busy,
  onFinish
}: {
  chapter: Chapter;
  busy: boolean;
  // '' when it passed, otherwise what to tell the member
  onFinish: (answer: any) => Promise<FinishResult>;
}) {
  const { art, intro, label } = BASICS_PAGES[chapter.key];
  const page = chapter.page || {};
  const [answer, setAnswer] = useState<any>({});
  const [hint, setHint] = useState<Hint | null>(null);
  const [asked, setAsked] = useState(0);
  const [, setGuideName] = useState('');
  const [won, setWon] = useState(chapter.completed);
  const freshRef = useRef(false);
  const prizeRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLDivElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const [part, setPart] = useState(0);
  const isFinal = chapter.key === 'final';
  // what this screen asks for
  const job = isFinal ? FINAL_PARTS[part] : chapter.key;
  const set = (part: any) => {
    const next = { ...answer, ...part };
    setAnswer(next);
    // the guide only follows the box it pointed at
    if (hint && (!hint.at || PART[hint.at] in part)) setHint(nextHint(hint, job, page, next, device));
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
    if (won && freshRef.current && prizeRef.current) glide(prizeRef.current, 'center');
  }, [won]);
  useEffect(() => {
    // only when they ask, never while they type
    if (asked && hintRef.current) glide(hintRef.current, 'nearest');
  }, [asked]);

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
      ) : chapter.key === 'safe' ? (
        <>
          <GuideLine onSwitch={setGuideName}>{intro}</GuideLine>
          <QuizSteps
            questions={page.questions || []}
            busy={busy}
            onCheck={async (choices) => {
              // browsers only wake sound inside the tap itself
              questAudio();
              const result = await onFinish({ choices });
              if (!result.error) celebrate();
              return result;
            }}
          />
        </>
      ) : (
        <form
          ref={formRef}
          style={{ scrollMarginTop: '7rem' }}
          onSubmit={(event) => {
            event.preventDefault();
            void check();
          }}
        >
          <GuideLine onSwitch={setGuideName}>{intro}</GuideLine>
          {isFinal && <StepBar name="Part" at={part} total={FINAL_PARTS.length} />}
          {(job === 'copy' || job === 'word') && (
            <PasteBox
              label="The magic word"
              source={page.word}
              value={answer.word || ''}
              guide={guide('word')}
              onChange={(word) => set({ word })}
              onTyped={() => typedIt('word')}
            />
          )}
          {job === 'copy' && (
            <PasteBox
              label="The link that opens the gate"
              source={page.link}
              isLink
              value={answer.link || ''}
              guide={guide('link')}
              onChange={(link) => set({ link })}
              onTyped={() => typedIt('link')}
            />
          )}
          {job === 'type' && (
            <TypeBox
              text={page.text}
              value={answer.text || ''}
              hint={hint?.at === 'text' ? hint : null}
              guide={guide('text')}
              onChange={(value) => set({ text: value })}
            />
          )}
          {job === 'picture' && (
            <>
              <Stars page={page} picked={answer.pattern || []} onPick={(pattern) => set({ pattern })} />
              {guide('stars')}
            </>
          )}
          <div className={centered}>
            <Button type="submit" color="theme" variant="solid" loading={busy} onClick={() => undefined}>
              Check
            </Button>
            {part > 0 && (
              <Button color="neutral" variant="outline" style={{ marginTop: '1rem' }} onClick={() => goTo(part - 1)}>
                Back
              </Button>
            )}
          </div>
        </form>
      )}
      {!won && <div style={{ marginTop: '1.6rem' }}>{guide('')}</div>}
    </div>
  );

  function speak(next: Hint) {
    setHint(next);
    setAsked((count) => count + 1);
  }

  function typedIt(at: 'word' | 'link') {
    setAnswer((prev: any) => ({ ...prev, [at]: '' }));
    speak({ at, text: 'You typed it perfectly! But this page is for pasting. Copy the yellow one, then paste it here.' });
  }

  async function check() {
    if (busy) return;
    // browsers only wake sound inside the tap itself
    questAudio();
    const next = basicsHint(job, page, answer, device);
    if (next) return speak(next);
    if (isFinal && part < FINAL_PARTS.length - 1) return goTo(part + 1);
    const result = await onFinish(answer);
    if (result.error) return speak({ at: '', text: result.error });
    celebrate();
  }

  function celebrate() {
    freshRef.current = true;
    setHint(null);
    setWon(true);
  }

  function goTo(next: number) {
    setHint(null);
    setPart(next);
    setTimeout(() => glideToPart(formRef.current), 50);
  }
}

// On a computer the guide also puts the cursor on the spot
function useSelect(hint: Hint | null) {
  const boxRef = useRef<HTMLTextAreaElement | null>(null);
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
  const boxRef = useSelect(hint);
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
            <Keys keys={[device.shift]} still /> Hold it for a capital letter.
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
  guide,
  onChange,
  onTyped
}: {
  label: string;
  source: string;
  isLink?: boolean;
  value: string;
  guide: React.ReactNode;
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
        onPaste={(event) => {
          pastedRef.current = true;
          // a new paste takes the place of a wrong one
          event.currentTarget.select();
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
    <div className={centered} style={{ marginBottom: '1.6rem' }}>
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
            While they shine, press <Keys keys={['⌘ Command', device.shift, '3']} /> The picture lands on your desktop.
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
          color={shown ? 'neutral' : 'theme'}
          variant={shown ? 'outline' : 'solid'}
          tone="raised"
          onClick={() => {
            setShown(true);
            setLeft(Number(page.seconds) || 4);
          }}
        >
          {shown ? 'Show the stars again' : 'Show the stars'}
        </Button>
      )}
      {shown && left === 0 && (
        <div className={centered} style={{ marginTop: '1.6rem' }}>
          <p>Now find your screenshot and open it here.</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => setFile(event.target.files?.[0] || null)}
          />
          <Button
            color={file ? 'neutral' : 'theme'}
            variant={file ? 'outline' : 'solid'}
            tone="raised"
            onClick={() => fileRef.current?.click()}>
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
    </div>
  );
}

const centered = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
`;
