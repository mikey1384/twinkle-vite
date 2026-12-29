import React, { useEffect, useState } from 'react';
import { srOnlyClass, tourLineClass } from './styles';

const TYPE_MS_PER_CHAR = 22;

// The guide's words, typed out; a press shows them all.
export default function TourLine({ line, onTyped }: { line: string; onTyped?: (done: boolean) => void }) {
  const [typed, setTyped] = useState(0);
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  // a new line (or Skip mid-line) restarts the narration cleanly
  useEffect(() => {
    if (reduceMotion) {
      setTyped(line.length);
      return;
    }
    setTyped(0);
    const timer = window.setInterval(() => {
      setTyped((count) => {
        if (count >= line.length) {
          window.clearInterval(timer);
          return count;
        }
        return count + 1;
      });
    }, TYPE_MS_PER_CHAR);
    return () => window.clearInterval(timer);
  }, [line, reduceMotion]);

  const done = typed >= line.length;
  useEffect(() => onTyped?.(done), [done, onTyped]);

  // the typed line is for the eyes; screen readers get the whole line once
  // (review 11-26 #8)
  return (
    <>
      <p
        className={tourLineClass}
        data-typing={!done ? 'true' : undefined}
        onClick={() => setTyped(line.length)}
        aria-hidden
      >
        {line.slice(0, typed)}
      </p>
      <p className={srOnlyClass} aria-live="polite">
        {line}
      </p>
    </>
  );
}
