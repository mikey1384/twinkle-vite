import React from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import type { FreePageKind } from '~/components/Modals/DailyQuestionModal/DailyQuestionPanel/types';
import { PAGE } from './theme';

// Free Page (Mikey 12-26): the member picks today's kind of page, and can come
// back here to switch until they post.
const KINDS: {
  kind: FreePageKind;
  cover: string;
  title: string;
  line: string;
}[] = [
  {
    kind: 'blank',
    cover: '/img/daily-reflection/cover-blank-page.jpg',
    title: 'Blank page',
    line: 'No prompt. Just write.'
  },
  {
    kind: 'word',
    cover: '/img/daily-reflection/cover-word-day.jpg',
    title: 'Word',
    line: 'One word to start from.'
  },
  {
    kind: 'advice',
    cover: '/img/daily-reflection/cover-advice-day.jpg',
    title: 'Advice',
    line: 'Share something you know.'
  },
  {
    kind: 'picture',
    cover: '/img/daily-reflection/cover-picture-day.jpg',
    title: 'Picture',
    line: 'Describe it, and it’s painted.'
  }
];

export default function FreePagePicker({
  currentKind,
  onPick
}: {
  currentKind: FreePageKind | null;
  onPick: (kind: FreePageKind) => void;
}) {
  return (
    <div className={wrapCls}>
      <header className={headerCls}>
        <h1>What’s today’s page?</h1>
        <p>Pick one. You can switch until you post.</p>
      </header>
      <div className={cardsCls}>
        {KINDS.map(({ kind, cover, title, line }) => (
          <button
            key={kind}
            type="button"
            className={cardCls}
            aria-current={kind === currentKind ? 'true' : undefined}
            onClick={() => onPick(kind)}
          >
            <img src={cover} alt="" />
            <span className={titleCls}>{title}</span>
            <span className={lineCls}>{line}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const wrapCls = css`
  max-width: calc(1100 * var(--px));
  margin: 0 auto;
`;

const headerCls = css`
  text-align: center;
  margin-bottom: 1.8rem;
  h1 {
    margin: 0;
    font-size: 2.6rem;
    font-weight: 800;
    line-height: 1.25;
    color: ${PAGE.ink};
  }
  p {
    margin: 0.4rem 0 0;
    font-size: 1.5rem;
    color: ${PAGE.inkSoft};
  }
  @media (max-width: ${mobileMaxWidth}) {
    margin-bottom: 1.2rem;
    h1 {
      font-size: 2.2rem;
    }
    p {
      font-size: 1.3rem;
    }
  }
`;

const cardsCls = css`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1.4rem;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
  }
`;

const cardCls = css`
  display: flex;
  flex-direction: column;
  padding: 0 0 1.2rem;
  text-align: left;
  border: 1px solid ${PAGE.line};
  border-radius: 16px;
  overflow: hidden;
  background: ${PAGE.paper};
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(80, 60, 30, 0.08);
  transition:
    transform 0.15s,
    box-shadow 0.15s;
  &:hover {
    transform: translateY(-3px);
    box-shadow: 0 10px 24px rgba(80, 60, 30, 0.16);
  }
  &[aria-current='true'] {
    border-color: ${PAGE.accent};
    box-shadow: 0 0 0 1px ${PAGE.accent};
  }
  img {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 10;
    object-fit: cover;
    background: ${PAGE.paperDeep};
  }
`;

const titleCls = css`
  padding: 1rem 1.2rem 0;
  font-size: 1.7rem;
  font-weight: 800;
  color: ${PAGE.ink};
`;

const lineCls = css`
  padding: 0.25rem 1.2rem 0;
  font-size: 1.3rem;
  line-height: 1.45;
  color: ${PAGE.inkSoft};
`;
