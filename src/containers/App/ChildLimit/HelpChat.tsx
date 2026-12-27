import React, { useCallback, useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { useAppContext } from '~/contexts';

interface Helper {
  userId: number;
  username: string;
  teacher: boolean;
}
interface Line {
  id: number;
  mine: boolean;
  text: string;
}

const CHECK_EACH = 5000;

// Once time is up a child can still write to Zero, Ciel and their teachers
// (server: services/childHelp.ts). Plain text, in their usual chats.
export default function HelpChat() {
  const load = useAppContext((v) => v.requestHelpers.loadMyHelpers);
  const send = useAppContext((v) => v.requestHelpers.writeToHelper);
  const [helpers, setHelpers] = useState<Helper[]>([]);
  const [open, setOpen] = useState<Helper | null>(null);
  const [lines, setLines] = useState<Line[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef<HTMLOListElement>(null);
  const openId = useRef(0);

  useEffect(() => {
    let timer = 0;
    let current = true;
    const ask = () =>
      load(0)
        .then((data: { helpers: Helper[] }) => {
          if (current) setHelpers(data.helpers);
        })
        .catch(() => {
          if (current) timer = window.setTimeout(ask, CHECK_EACH);
        });
    ask();
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [load]);

  const refresh = useCallback(
    async (userId: number) => {
      const data = await load(userId);
      if (openId.current === userId) setLines(data.messages);
    },
    [load]
  );

  useEffect(() => {
    openId.current = open?.userId || 0;
    setLines(null);
    if (!open) return;
    const look = () => {
      if (!document.hidden) refresh(open.userId).catch(() => {});
    };
    look();
    const timer = window.setInterval(look, CHECK_EACH);
    return () => window.clearInterval(timer);
  }, [open, refresh]);

  const lastId = lines?.[lines.length - 1]?.id;
  useEffect(() => {
    listRef.current?.scrollTo(0, listRef.current.scrollHeight);
  }, [lastId]);

  if (!helpers.length) return null;
  return (
    <section className={box} aria-label="Write to someone">
      <h2>Need to talk to someone?</h2>
      <p>You can still write to {helpers.some((one) => one.teacher) ? 'your teachers, ' : ''}Ciel or Zero.</p>
      <div className="who-row">
        {helpers.map((one) => (
          <Button
            key={one.userId}
            color="logoBlue"
            variant={open?.userId === one.userId ? 'solid' : 'soft'}
            onClick={() => {
              setError('');
              setText('');
              setOpen(open?.userId === one.userId ? null : one);
            }}
          >
            {one.username}
          </Button>
        ))}
      </div>
      {open ? (
        <>
          {lines?.length ? (
            <ol ref={listRef} aria-live="polite">
              {lines.map((line) => (
                <li key={line.id} className={line.mine ? 'mine' : ''}>
                  <span className="sr">{line.mine ? 'You' : open.username}: </span>
                  {line.text}
                </li>
              ))}
            </ol>
          ) : null}
          <form onSubmit={handleSend}>
            <textarea
              aria-label={`Message to ${open.username}`}
              placeholder={`Write to ${open.username}`}
              rows={2}
              maxLength={2000}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <Button color="green" variant="solid" type="submit" disabled={busy || !text.trim()}>
              Send
            </Button>
          </form>
          {error ? <p role="alert">{error}</p> : null}
        </>
      ) : null}
    </section>
  );

  async function handleSend(event: React.FormEvent) {
    event.preventDefault();
    if (!open || busy || !text.trim()) return;
    const { userId } = open;
    setBusy(true);
    setError('');
    try {
      await send({ with: userId, text: text.trim() });
      if (openId.current === userId) setText('');
      await refresh(userId).catch(() => {});
    } catch (err: any) {
      if (openId.current === userId) setError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }
}

const box = css`
  margin-top: 2.4rem;
  padding-top: 2rem;
  border-top: 1px solid var(--ui-border);
  h2 {
    margin: 0 0 0.4rem;
    font-size: 1.9rem;
  }
  .who-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
  }
  ol {
    list-style: none;
    margin: 1.6rem 0 0;
    padding: 0;
    max-height: 32rem;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
  }
  li {
    align-self: flex-start;
    max-width: 85%;
    padding: 0.8rem 1.2rem;
    border-radius: 1.2rem;
    background: #f1f5f9;
    font-size: 1.5rem;
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  li.mine {
    align-self: flex-end;
    background: #dbeafe;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  form {
    display: flex;
    align-items: flex-end;
    gap: 0.8rem;
    margin-top: 1.4rem;
  }
  textarea {
    flex: 1;
    min-width: 0;
    padding: 1rem 1.2rem;
    border: 1px solid var(--ui-border);
    border-radius: 1rem;
    font: inherit;
    font-size: 1.6rem;
    resize: vertical;
  }
  p[role='alert'] {
    margin: 1rem 0 0;
    color: #b91c1c;
  }
`;
