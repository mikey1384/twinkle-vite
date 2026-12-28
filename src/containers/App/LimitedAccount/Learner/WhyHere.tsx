import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Textarea from '~/components/Texts/Textarea';
import { useAppContext } from '~/contexts';
import { messageOf } from './shared';
import type { LearnerNoteKind, LearnerNotes } from './types';

const KINDS: { kind: LearnerNoteKind; label: string; ask: string }[] = [
  {
    kind: 'parent',
    label: 'I’m a parent',
    ask: 'Who is your child here? A username helps us set up your parent page.'
  },
  {
    kind: 'teacher',
    label: 'I’m a teacher',
    ask: 'What do you teach, and where?'
  },
  {
    kind: 'build',
    label: 'I want to build',
    ask: 'What would you like to make?'
  },
  {
    kind: 'other',
    label: 'Something else',
    ask: 'What brought you here?'
  }
];

// Someone outside the community saying why they are here (server:
// controllers/learner.ts). Only Mikey reads it, on a card in his chat, and his
// answer shows here.
export default function WhyHere({
  notes,
  onChange
}: {
  notes: LearnerNotes;
  onChange: (notes: LearnerNotes) => void;
}) {
  const sendLearnerNote = useAppContext(
    (v) => v.requestHelpers.sendLearnerNote
  );
  const markLearnerNotesSeen = useAppContext(
    (v) => v.requestHelpers.markLearnerNotesSeen
  );
  const [kind, setKind] = useState<LearnerNoteKind | null>(null);
  const [text, setText] = useState('');
  const [writing, setWriting] = useState(!notes.items.length);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState('');
  const marked = useRef(false);

  useEffect(() => {
    if (!notes.newReplies || marked.current) return;
    marked.current = true;
    // if this fails, it is only marked the next time they come
    markLearnerNotesSeen().catch(() => {});
  }, [notes.newReplies, markLearnerNotesSeen]);

  const chosen = KINDS.find((one) => one.kind === kind);

  return (
    <section className={box} aria-labelledby="why-here">
      <h2 id="why-here">
        {notes.items.length ? 'What you told us' : 'Why are you here?'}
      </h2>
      {notes.items.length ? (
        <ul>
          {notes.items.map((item) => (
            <li key={item.id}>
              <small>
                {new Date(item.createdAt * 1000).toLocaleDateString('en-US', {
                  month: 'long',
                  day: 'numeric'
                })}
                {' · '}
                {item.reply
                  ? 'Answered'
                  : item.read
                  ? 'Mikey read this'
                  : 'Sent to Mikey'}
              </small>
              <p>{item.text}</p>
              {item.reply && (
                <blockquote>
                  <b>Mikey</b>
                  {item.reply}
                </blockquote>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>
          Mikey, who runs Twinkle, reads every answer himself. Nobody else sees
          it.
        </p>
      )}
      {writing ? (
        <form onSubmit={handleSend}>
          <div className="kinds" role="group" aria-label="Who are you?">
            {KINDS.map((one) => (
              <button
                key={one.kind}
                type="button"
                aria-pressed={one.kind === kind}
                disabled={sending}
                onClick={() => setKind(one.kind)}
              >
                {one.label}
              </button>
            ))}
          </div>
          {chosen && (
            <>
              <label htmlFor="why-here-text">{chosen.ask}</label>
              <Textarea
                id="why-here-text"
                minRows={3}
                maxRows={12}
                maxLength={2000}
                value={text}
                disabled={sending}
                onChange={(event) => setText(event.target.value)}
              />
              {failed && <p role="alert">{failed}</p>}
              <Button
                type="submit"
                color="logoBlue"
                variant="solid"
                loading={sending}
                disabled={sending || !text.trim()}
              >
                Send to Mikey
              </Button>
            </>
          )}
        </form>
      ) : (
        <div className="after">
          <span role="status">
            {notes.items.some((item) => !item.read)
              ? `If Mikey writes back, it shows here${
                  notes.byEmail ? ' and comes to your email' : ''
                }.`
              : ''}
          </span>
          <Button variant="ghost" size="sm" onClick={() => setWriting(true)}>
            Write more
          </Button>
        </div>
      )}
    </section>
  );

  async function handleSend(event: React.FormEvent) {
    event.preventDefault();
    if (sending || !kind || !text.trim()) return;
    setSending(true);
    setFailed('');
    try {
      onChange(await sendLearnerNote({ kind, text }));
      setText('');
      setKind(null);
      setWriting(false);
    } catch (error) {
      // what they wrote stays in the box
      setFailed(messageOf(error));
    } finally {
      setSending(false);
    }
  }
}

const box = css`
  margin: 0 0 2.4rem;
  padding: 2rem;
  border: 1px solid var(--ui-border);
  border-radius: 1.4rem;
  h2 {
    font-size: 2rem;
    line-height: 1.3;
    margin: 0 0 0.6rem;
  }
  p {
    margin: 0 0 1.4rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    padding: 0.8rem 0 0.2rem;
  }
  small {
    font-size: 1.4rem;
    color: #5b6b7f;
  }
  blockquote {
    margin: 0 0 1.4rem;
    padding: 1.2rem 1.4rem;
    border-radius: 1rem;
    background: #eef5fe;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    b {
      display: block;
      font-size: 1.4rem;
    }
  }
  form {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 1rem;
  }
  form p {
    margin: 0;
    color: #b42318;
  }
  label {
    margin-top: 0.4rem;
  }
  .kinds {
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
    button {
      min-height: 4.4rem;
      padding: 0.8rem 1.6rem;
      border: 1px solid var(--ui-border);
      border-radius: 999px;
      background: #fff;
      font-size: 1.5rem;
      font-weight: 700;
      color: inherit;
      cursor: pointer;
      &[aria-pressed='true'] {
        border-color: #418cec;
        background: #418cec;
        color: #fff;
      }
    }
  }
  .after {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    font-size: 1.5rem;
  }
`;
