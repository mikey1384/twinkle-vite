import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { useAppContext } from '~/contexts';
import {
  stages,
  watchSuggestion,
  type Milestone
} from './websiteSuggestionBatch';

interface Props {
  author: string;
  authorId: number;
  text: string;
  messageId: number;
  viewerId: number;
  onReply?: () => void;
}

export default function WebsiteSuggestion({
  author,
  authorId,
  text,
  messageId,
  viewerId,
  onReply
}: Props) {
  const load = useAppContext(
    (v) => v.requestHelpers.loadWebsiteSuggestionStatuses
  );
  const [history, setHistory] = useState<Milestone[]>([]);
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(
    () =>
      watchSuggestion({
        viewerId,
        messageId,
        authorId,
        text,
        load,
        update: (next) =>
          setHistory((previous) =>
            previous.length === next.length &&
            previous.every(
              (event, i) =>
                event.status === next[i].status &&
                event.sample === next[i].sample &&
                event.createdAt === next[i].createdAt
            )
              ? previous
              : next
          )
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewerId, messageId, authorId, text]
  );

  if (!history.length) return null;
  const latest = history[history.length - 1];
  const [label, icon, color, backgroundColor] = stages[latest.status];

  return (
    <details className={panel} ref={details}>
      <summary
        aria-label={`Suggestion history · ${latest.sample ? 'Private demo · ' : ''}${label}`}
        style={{ color, backgroundColor }}
      >
        <Icon icon={icon} />
        <span>
          {latest.sample ? 'Private demo · ' : ''}
          {label}
        </span>
        <Icon icon="chevron-down" className="expand-suggestion" />
      </summary>
      <div>
        <strong>Suggested by {author || 'a member'}</strong>
        <ol aria-label="Progress">
          {history.map(({ status, createdAt }, index) => {
            const [name, symbol, tone] = stages[status];
            const date = new Date(createdAt * 1000);
            return (
              <li key={index}>
                <Icon icon={symbol} style={{ color: tone }} />
                <span>{name}</span>
                {!latest.sample && (
                  <time
                    dateTime={date.toISOString()}
                    title={date.toLocaleString()}
                  >
                    {date.toLocaleDateString('en', {
                      month: 'short',
                      day: 'numeric'
                    })}
                  </time>
                )}
              </li>
            );
          })}
        </ol>
        {onReply && (
          <button
            type="button"
            onClick={() => {
              if (details.current) details.current.open = false;
              onReply();
            }}
          >
            <Icon icon="reply" /> Reply to this idea
          </button>
        )}
      </div>
    </details>
  );
}

const panel = css`
  align-self: flex-start;
  margin-top: 5px;
  max-width: 100%;
  color: #334155;
  font-size: max(13px, 1.3rem);
  line-height: 1.5;
  overflow-wrap: anywhere;

  summary,
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    max-width: 100%;
    padding: 5px 11px;
    cursor: pointer;
    font: inherit;
    font-weight: 600;
    border-radius: 18px;
    &:hover {
      filter: brightness(0.96);
    }
    &:focus-visible {
      outline: 2px solid #245eb0;
      outline-offset: 2px;
    }
  }
  summary {
    min-height: 32px;
    list-style: none;
    &::-webkit-details-marker {
      display: none;
    }
  }
  .expand-suggestion {
    font-size: 0.85em;
  }
  &[open] .expand-suggestion {
    transform: rotate(180deg);
  }
  > div {
    box-sizing: border-box;
    width: 300px;
    max-width: 100%;
    margin-top: 6px;
    padding: 12px;
    background: white;
    border: 1px solid #d9e2ef;
    border-radius: 12px;
  }
  ol {
    padding: 0;
    margin: 9px 0 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 16px 1fr auto;
    align-items: center;
    gap: 7px;
    min-height: 30px;
  }
  li:last-child {
    font-weight: 600;
  }
  time {
    color: #58677d;
    font-size: max(12px, 1.2rem);
  }
  button {
    margin-top: 9px;
    width: 100%;
    min-height: 40px;
    border: 0;
    border-radius: 9px;
    background: #eaf3ff;
    color: #215a9d;
  }
`;
