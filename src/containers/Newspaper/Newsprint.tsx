import React from 'react';
import { css } from '@emotion/css';

// The same paper and typographic hierarchy on the newsstand and in the reader.
export const newsprintClass = css`
  --paper-bg: #faf6eb;
  --paper-ink: #181713;
  --paper-muted: #5d584d;
  --paper-red: #a62d25;
  --paper-rule: rgba(24, 23, 19, 0.32);
  --paper-serif: Georgia, 'Times New Roman', serif;
  --paper-gutter: clamp(1.6rem, 3vw, 3.4rem);
  container-type: inline-size;
  background: var(--paper-bg);
  color: var(--paper-ink);
  border: 1px solid #d8d1c3;
  border-radius: 4px;
  box-shadow: 0 3px 12px rgba(57, 42, 20, 0.08);
  overflow-wrap: anywhere;
`;

const nameplateClass = css`
  text-align: center;
  border-top: 1px solid var(--paper-ink);
  border-bottom: 4px double var(--paper-ink);
  padding: 0.8rem 0 1.2rem;

  & > em {
    display: block;
    font: italic 1.4rem/1 var(--paper-serif);
  }
  & > h1,
  & > h2 {
    margin: 0;
    color: var(--paper-ink);
    font: bold clamp(2.6rem, 9cqi, 6.8rem) / 1.03 var(--paper-serif);
    letter-spacing: -0.04em;
  }
  & > h2 {
    font-size: clamp(2.5rem, 8.6cqi, 4.4rem);
  }
  & > p {
    margin: 0.7rem 0 0;
    color: var(--paper-muted);
    font-size: max(10px, 1.05rem);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    text-wrap: balance;
  }
`;

const dateLineClass = css`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.4rem 1rem;
  padding: 0.8rem 0;
  border-bottom: 1px solid var(--paper-rule);
  font: bold max(11px, 1.3rem) / 1.3 var(--paper-serif);

  & > :only-child {
    margin-inline: auto;
  }
`;

export function NewspaperMasthead({
  compact = false,
  title = 'Twinkle Newspaper',
  motto,
  date,
  details
}: {
  compact?: boolean;
  title?: string;
  motto?: string;
  date?: string;
  details?: React.ReactNode;
}) {
  const Heading = compact ? 'h2' : 'h1';
  return (
    <>
      <div className={nameplateClass}>
        {!/^the\s/i.test(title) && <em>The</em>}
        <Heading>{title}</Heading>
        {motto && <p>{motto}</p>}
      </div>
      {(date || details) && (
        <div className={dateLineClass}>
          {date && <span>{date}</span>}
          {details && <span>{details}</span>}
        </div>
      )}
    </>
  );
}

export const newsKickerClass = css`
  font-size: max(11px, 1.1rem);
  font-weight: 800;
  line-height: 1.4;
  letter-spacing: 0.11em;
  text-transform: uppercase;
  color: var(--paper-red);
`;

export const newsHeadlineClass = css`
  margin: 0;
  font: bold clamp(3rem, 8.4cqi, 6rem) / 1.04 var(--paper-serif);
  letter-spacing: -0.032em;
  text-wrap: balance;
  color: var(--paper-ink);
`;

export const newsDeckClass = css`
  margin: 0;
  color: var(--paper-muted);
  font: italic clamp(17px, 3cqi, 2.2rem) / 1.4 var(--paper-serif);
  text-wrap: pretty;
`;

export const newsQuoteClass = css`
  margin: 0;
  padding: 0.7rem 0 0.7rem 1.4rem;
  border-left: 3px solid var(--paper-red);
  color: var(--paper-ink);
  font: italic max(16px, 1.7rem) / 1.45 var(--paper-serif);
`;
