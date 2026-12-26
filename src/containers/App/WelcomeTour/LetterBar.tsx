import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import { GUIDE_COLOR } from './styles';
import { letterCount, letterHint, type WelcomeTourGuide } from './rules';

const GREEN = '#1c7c3a';

export interface Letters {
  // the box they are writing in
  box: HTMLElement;
  count: number;
  need: number;
}

// Counts what is in the stop's box while a task needs a minimum (Mikey, 12-26).
// null: no such box on the page, or a long enough one was just sent.
export function useLetters(target: string, need: number): Letters | null {
  const [letters, setLetters] = useState<Letters | null>(null);
  const boxRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    boxRef.current = null;
    setLetters(null);
    if (!need || !target) return;
    const mark = `[data-welcome-tour="${target}"]`;
    let wasEnough = false;
    const look = () => {
      // a page can hold several boxes: theirs is the one they last wrote in
      const focused = document.activeElement?.closest<HTMLElement>(mark);
      if (focused) boxRef.current = focused;
      if (!boxRef.current?.offsetParent) {
        boxRef.current = [...document.querySelectorAll<HTMLElement>(mark)].find((el) => el.offsetParent) || null;
        wasEnough = false;
      }
      const box = boxRef.current;
      const input = box?.querySelector('textarea');
      if (!box || !input) return setLetters(null);
      const count = letterCount(input.value);
      if (count) wasEnough = count >= need;
      if (!count && wasEnough) return setLetters(null);
      setLetters((prev) => (prev?.box === box && prev.count === count ? prev : { box, count, need }));
    };
    look();
    // sending, Wand and Polish change the box without a key press
    const timer = window.setInterval(look, 300);
    document.addEventListener('input', look);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('input', look);
    };
  }, [need, target]);
  return letters;
}

// Sits right under the box, so it moves with the page and covers nothing.
export default function LetterBar({ letters, guide }: { letters: Letters; guide: WelcomeTourGuide }) {
  const { box, count, need } = letters;
  const ready = count >= need;
  return createPortal(
    <div
      data-letter-bar=""
      style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', padding: '1rem 0.4rem 0.2rem' }}
    >
      <div
        role="progressbar"
        aria-label="Letters written"
        aria-valuemin={0}
        aria-valuemax={need}
        aria-valuenow={Math.min(count, need)}
        style={{ flex: 1, height: '1.2rem', borderRadius: 999, overflow: 'hidden', background: '#dfe4ec' }}
      >
        <div
          className={css`
            width: 100%;
            height: 100%;
            border-radius: 999px;
            transition: transform 0.2s ease-out;
            @media (prefers-reduced-motion: reduce) {
              transition: none;
            }
          `}
          style={{
            background: ready ? GREEN : GUIDE_COLOR[guide],
            transform: `translateX(${(Math.min(1, count / need) - 1) * 100}%)`
          }}
        />
      </div>
      <b style={{ flex: 'none', fontSize: '1.5rem', color: ready ? GREEN : Color.black() }}>{letterHint(count, need)}</b>
    </div>,
    box
  );
}
