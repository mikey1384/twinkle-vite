import React, { useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import CompletedRow from './Grid/CompletedRow';
import { gridContainer } from './Grid/Styles';
import { unicodeSplit } from './helpers/words';
import { Color } from '~/constants/css';

// Until a member's first win: one worked example where the empty board will be,
// and the first letter for anyone who asks (staff, 2027-01-02: young students
// don't know how to start Wordle).
export function Example({ uiScale }: { uiScale: number }) {
  return (
    <div className={exampleClass}>
      <p>Guess the hidden word in 6 tries.</p>
      <div className={gridContainer}>
        <CompletedRow
          guess="PLANT"
          solution="PIZZA"
          isRevealing={false}
          isWaving={false}
          uiScale={uiScale}
        />
      </div>
      <ul>
        <li>
          <b className="green">P</b> is in the right spot.
        </li>
        <li>
          <b className="yellow">A</b> is in the word, in another spot.
        </li>
        <li>
          <b>L, N, T</b> are not in the word.
        </li>
      </ul>
      <p>Now type any word to start.</p>
    </div>
  );
}

export function FirstLetter({ solution }: { solution: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className={letterClass}>
      {shown ? (
        <p role="status">
          Today's word starts with <b>{unicodeSplit(solution)[0].toUpperCase()}</b>.
        </p>
      ) : (
        <Button
          variant="soft"
          color="neutral"
          size="sm"
          onClick={() => setShown(true)}
        >
          Show me the first letter
        </Button>
      )}
    </div>
  );
}

const exampleClass = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.2rem;
  font-size: 1.5rem;
  color: ${Color.darkerGray()};
  text-align: center;
  p {
    margin: 0;
    font-weight: 600;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    text-align: left;
    line-height: 1.6;
  }
  .green {
    color: #15803d;
  }
  .yellow {
    color: #a16207;
  }
`;

const letterClass = css`
  display: flex;
  justify-content: center;
  margin-top: 1rem;
  font-size: 1.5rem;
  p {
    margin: 0;
  }
`;
