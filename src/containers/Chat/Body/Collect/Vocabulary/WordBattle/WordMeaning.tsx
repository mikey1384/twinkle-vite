import { css, cx } from '@emotion/css';
import React, { ReactNode, useEffect, useRef } from 'react';

// What a word in the battle really means, from the server's dictionary
// (Mikey 2027-01-02: "even when i get something right i want to know that
// word's actual meaning").
export interface WordMeaningView {
  word: string;
  partOfSpeech?: string;
  definition: string;
  example?: string;
}

export interface RecapWordView extends WordMeaningView {
  correct: boolean;
  monster?: boolean;
}

const PIXEL_FONT = "'Press Start 2P', monospace";

export function MeaningText({ meaning }: { meaning: WordMeaningView }) {
  return (
    <>
      <div className={wordLineCls}>
        <strong className={wordCls}>{meaning.word}</strong>
        {meaning.partOfSpeech && <span className={posCls}>{meaning.partOfSpeech}</span>}
      </div>
      <div className={definitionCls}>{meaning.definition}</div>
      {meaning.example && <div className={exampleCls}>“{meaning.example}”</div>}
    </>
  );
}

export function MeaningPanel({
  meaning,
  action
}: {
  meaning: WordMeaningView;
  action?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const hasAction = Boolean(action);
  // On a phone the button just pressed can sit a screen below this panel
  // (three claims and STRIKE), and the battle waits here for Next.
  useEffect(() => {
    if (hasAction) ref.current?.scrollIntoView?.({ block: 'nearest' });
  }, [hasAction]);
  return (
    <div ref={ref} className={panelCls} data-testid="battle-meaning">
      <div className={panelTextCls}>
        <MeaningText meaning={meaning} />
      </div>
      {action}
    </div>
  );
}

// The end of a battle: every word in it, what it means, and how it went.
export function WordRecap({
  words,
  onVisible
}: {
  words: RecapWordView[];
  // Told when the list comes into view or leaves it.
  onVisible?: (visible: boolean) => void;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const onVisibleRef = useRef(onVisible);
  onVisibleRef.current = onVisible;
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === 'undefined') return;
    // In view: half of it, or enough of a long one to read two words.
    const observer = new IntersectionObserver(
      (entries) => {
        const last = entries[entries.length - 1];
        onVisibleRef.current?.(last.intersectionRatio >= 0.5 || last.intersectionRect.height >= 160);
      },
      { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [words.length]);
  if (!words.length) return null;
  return (
    <section ref={ref} className={recapCls} data-testid="battle-recap" aria-label="Words in this battle">
      <h3 className={recapTitleCls}>WORDS IN THIS BATTLE</h3>
      <ul className={recapListCls}>
        {words.map((entry) => (
          <li key={entry.word} className={recapItemCls}>
            <span
              className={cx(markCls, entry.correct ? markRightCls : markWrongCls)}
              role="img"
              aria-label={entry.correct ? 'You got it right' : 'You missed it'}
            >
              {entry.correct ? '✓' : '✗'}
            </span>
            <div className={panelTextCls}>
              <MeaningText meaning={{ ...entry, example: undefined }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const panelCls = css`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  margin: 0 0 8px;
  padding: 10px 12px;
  background: #1b2540;
  border: 2px solid #6fa8ff;
  @media (max-width: 480px) {
    gap: 0.9rem;
    padding: 9px 10px;
  }
`;
const panelTextCls = css`
  flex: 1;
  min-width: 0;
`;
const wordLineCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 0.8rem;
`;
const wordCls = css`
  font-size: 17px;
  color: #ffffff;
  overflow-wrap: anywhere;
`;
const posCls = css`
  font-size: 13px;
  color: #a9c8ff;
`;
const definitionCls = css`
  margin-top: 2px;
  font-size: 15px;
  line-height: 1.4;
  color: #eef3ff;
  overflow-wrap: anywhere;
`;
const exampleCls = css`
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.4;
  color: #b9c6e4;
  overflow-wrap: anywhere;
`;
const recapCls = css`
  padding: 12px;
  background: #171126;
  border: 2px solid #3a3150;
`;
const recapTitleCls = css`
  margin: 0 0 10px;
  font-family: ${PIXEL_FONT};
  font-size: 11px;
  font-weight: normal;
  line-height: 1.5;
  color: #ffd34d;
`;
const recapListCls = css`
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
`;
const recapItemCls = css`
  display: flex;
  gap: 10px;
`;
const markCls = css`
  flex: none;
  width: 22px;
  height: 22px;
  font-size: 15px;
  font-weight: bold;
  line-height: 22px;
  text-align: center;
`;
const markRightCls = css`
  color: #b8f5c9;
  background: #1d5a38;
`;
const markWrongCls = css`
  color: #ffd0d8;
  background: #7a1f35;
`;
