import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { useAppContext } from '~/contexts';
import {
  stages,
  watchSuggestion,
  type Milestone
} from './websiteSuggestionBatch';

import WebsiteSuggestionDialogue from './WebsiteSuggestionDialogue';
import {
  dialogueLabels,
  type ThreadHint
} from '~/helpers/websiteSuggestionThread';

interface Props {
  author: string;
  authorId: number;
  text: string;
  messageId: number;
  viewerId: number;
  onReply?: () => void;
}

// Discard even a collapsed transcript synchronously, before effects for another
// viewer or a different source can run.
export default function WebsiteSuggestion(props: Props) {
  const { viewerId, messageId, authorId, text } = props;
  return (
    <SuggestionPanel
      key={JSON.stringify([viewerId, messageId, authorId, text])}
      {...props}
    />
  );
}

function SuggestionPanel({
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
  const [ownerTools, setOwnerTools] = useState(false);

  const [thread, setThread] = useState<ThreadHint & { sourceHash: string }>();
  const hasDialogue = useRef(false);
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(
    () =>
      watchSuggestion({
        viewerId,
        messageId,
        authorId,
        text,
        load,
        isOpen: () => hasDialogue.current || !!details.current?.open,
        hasDialogue: () => hasDialogue.current,
        update: (next, hint) => {
          hasDialogue.current = !!hint;
          setThread((old) =>
            old?.sequence === hint?.sequence &&
            old?.sourceHash === hint?.sourceHash &&
            old?.kind === hint?.kind
              ? old
              : hint
          );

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
          );
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewerId, messageId, authorId, text]
  );

  if (!history.length && !thread) return null;
  const latest = history[history.length - 1];
  const memberView = !!thread && !ownerTools;
  const [label, icon, color, backgroundColor] = thread
    ? ([
        memberView
          ? (
              {
                question: 'Lumine has a question',
                plan: 'Lumine has a plan',
                update: 'Update from Lumine',
                answer: 'You replied',
                started: 'Task started',
                completed: 'Task complete',
                failed: 'Task failed'
              } as const
            )[thread.kind]
          : 'Private · ' + dialogueLabels[thread.kind],
        memberView ? 'wand-magic-sparkles' : 'lock',
        '#255288',
        '#e9f3ff'
      ] as const)
    : stages[latest.status];

  return (
    <div
      className={panel}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {thread && (
        <WebsiteSuggestionDialogue
          key={thread.sourceHash}
          messageId={messageId}
          viewerId={viewerId}
          sourceHash={thread.sourceHash}
          text={text}
          author={author}
          memberView={memberView}
          sequence={thread.sequence}
          onAnswered={(next) => {
            const last = next.entries[next.entries.length - 1];
            setThread((old) =>
              old && old.sequence <= last.sequence
                ? {
                    sequence: last.sequence,
                    kind: last.kind,
                    sourceHash: next.sourceHash
                  }
                : old
            );
          }}
        />
      )}
      {thread && (
        <div className="owner-switch">
          <span>
            <Icon icon="lock" /> Only you can see this
          </span>
          <button type="button" onClick={() => setOwnerTools((v) => !v)}>
            {memberView ? 'Owner tools' : 'Member view'}
          </button>
        </div>
      )}
      <details ref={details}>
        <summary
          aria-label={`Suggestion history · ${latest?.sample ? 'Private demo · ' : ''}${label}`}
          style={{ color, backgroundColor }}
        >
          <Icon icon={icon} />
          <span>
            {latest?.sample ? 'Private demo · ' : ''}
            {label}
          </span>
          <Icon icon="chevron-down" className="expand-suggestion" />
        </summary>
        <div>
          <strong>Suggested by {author || 'a member'}</strong>
          {history.length > 0 && (
            <ol aria-label="Progress">
              {history.map(({ status, createdAt }, index) => {
                const [name, symbol, tone] = stages[status];
                const date = new Date(createdAt * 1000);
                return (
                  <li key={index}>
                    <Icon icon={symbol} style={{ color: tone }} />
                    <span>{name}</span>
                    {!latest?.sample && (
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
          )}
          {onReply && !memberView && (
            <button
              type="button"
              onClick={() => {
                if (details.current) details.current.open = false;
                onReply();
              }}
            >
              <Icon icon="reply" />{' '}
              {thread ? 'Reply in group chat' : 'Reply to this idea'}
            </button>
          )}
        </div>
      </details>
    </div>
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
    min-height: 36px;
    list-style: none;
    &::-webkit-details-marker {
      display: none;
    }
  }
  .expand-suggestion {
    font-size: 0.85em;
  }
  details[open] .expand-suggestion {
    transform: rotate(180deg);
  }
  details > div {
    box-sizing: border-box;
    width: 340px;
    max-width: 100%;
    margin-top: 6px;
    padding: 12px;
    background: white;
    border: 1px solid #d9e2ef;
    border-radius: 12px;
  }
  .owner-switch {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 4px;
    margin-top: 6px;
    color: #546680;
    font-size: max(12px, 1.2rem);
    button {
      background: transparent;
      width: auto;
      margin: 0;
      padding: 4px;
      min-height: 36px;
    }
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
  details time {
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
