import React from 'react';
import { css } from '@emotion/css';

export interface LabeledFact {
  name: string;
  text: React.ReactNode;
}

// What a request says, one label and answer per line (approval cards).
export default function LabeledFacts({ facts }: { facts: LabeledFact[] }) {
  if (!facts.length) return null;
  return (
    <dl className={factsClass}>
      {facts.map(({ name, text }, index) => (
        <div key={index}>
          <dt>{name}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}

const factsClass = css`
  margin: 0;
  width: 100%;
  text-align: left;
  font-size: 1.5rem;
  line-height: 1.45;
  > div {
    display: grid;
    grid-template-columns: calc(118 * var(--px)) minmax(0, 1fr);
    gap: calc(12 * var(--px));
    padding: calc(8 * var(--px)) 0;
    border-top: 1px solid var(--ui-border);
  }
  > div:last-of-type {
    border-bottom: 1px solid var(--ui-border);
  }
  dt {
    color: var(--tw-muted, #64748b);
  }
  dd {
    margin: 0;
    font-weight: 700;
    color: var(--tw-ink, #0f172a);
    overflow-wrap: anywhere;
  }
`;
