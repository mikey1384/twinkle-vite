import React, { useEffect, useRef, useState } from 'react';
import Button from '~/components/Button';
import Input from '~/components/Texts/Input';
import { css } from '@emotion/css';
import { borderRadius, Color, mobileMaxWidth } from '~/constants/css';
import LetterEditor from './LetterEditor';
import {
  fillLetter,
  Letter,
  LetterDraft,
  letterPieces,
  placeholdersIn,
  readDraft
} from './helpers';

export default function LetterCard({
  letter,
  allPlaceholders,
  values,
  onChangeValue,
  onDelete,
  onSave
}: {
  letter: Letter;
  allPlaceholders: string[];
  values: Record<string, string>;
  onChangeValue: (name: string, value: string) => void;
  onDelete: () => Promise<void>;
  onSave: (draft: LetterDraft) => Promise<void>;
}) {
  // unsaved words from before open again by themselves
  const [draft, setDraft] = useState(() => readDraft(letter.id));
  const [removing, setRemoving] = useState(false);
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');
  const timerRef = useRef<any>(null);
  useEffect(() => () => clearTimeout(timerRef.current), []);
  const names = placeholdersIn(letter.subject, letter.body);
  const empty = names.filter((name) => !values[name]?.trim()).length;

  return (
    <section className={cardClass}>
      {draft ? (
        <LetterEditor
          letterId={letter.id}
          initial={draft}
          placeholders={allPlaceholders}
          onCancel={() => setDraft(null)}
          onSave={async (next) => {
            await onSave(next);
            setDraft(null);
          }}
        />
      ) : (
        <>
          <header>
            <div>
              <h2>{letter.title}</h2>
              {letter.note && <p>{letter.note}</p>}
            </div>
            <div className="row">
              <Button
                size="sm"
                variant="outline"
                color="neutral"
                aria-label={`Edit ${letter.title}`}
                onClick={() => setDraft({ ...letter })}
              >
                Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                color="neutral"
                aria-label={`Remove ${letter.title}`}
                disabled={removing}
                onClick={handleDelete}
              >
                Remove
              </Button>
            </div>
          </header>
          {names.length > 0 && (
            <div className="fields">
              {names.map((name) => (
                <label key={name}>
                  <span lang="ko">{name}</span>
                  <Input
                    value={values[name] || ''}
                    onChange={(value: string) => onChangeValue(name, value)}
                  />
                </label>
              ))}
            </div>
          )}
          <div className="letter" lang="ko">
            <p className="subject">
              <span>제목: </span>
              <Pieces text={letter.subject} values={values} />
            </p>
            <div className="text">
              <Pieces text={letter.body} values={values} />
            </div>
          </div>
          <div className="row">
            <Button color="theme" onClick={() => copy('letter', letter.body)}>
              {copied === 'letter' ? 'Copied' : 'Copy letter'}
            </Button>
            <Button
              variant="outline"
              color="neutral"
              onClick={() => copy('subject', letter.subject)}
            >
              {copied === 'subject' ? 'Copied' : 'Copy subject'}
            </Button>
            <span className={`status${error ? ' error' : ''}`} role="status">
              {error ||
                (copied && empty
                  ? `${empty} ${empty === 1 ? 'part is' : 'parts are'} still in [brackets].`
                  : '')}
            </span>
          </div>
        </>
      )}
    </section>
  );

  async function copy(which: string, text: string) {
    clearTimeout(timerRef.current);
    try {
      await navigator.clipboard.writeText(fillLetter(text, values));
      setError('');
      setCopied(which);
      timerRef.current = setTimeout(() => setCopied(''), 4000);
    } catch {
      setError('This browser blocked copying. Select the text and copy it.');
    }
  }

  async function handleDelete() {
    setRemoving(true);
    try {
      await onDelete();
    } catch {
      setRemoving(false);
      setError('It wasn’t removed. Please try again.');
    }
  }
}

function Pieces({
  text,
  values
}: {
  text: string;
  values: Record<string, string>;
}) {
  return (
    <>
      {letterPieces(text, values).map((piece, index) =>
        piece.state === 'plain' ? (
          piece.text
        ) : (
          <mark key={index} className={piece.state}>
            {piece.text}
          </mark>
        )
      )}
    </>
  );
}

export const cardClass = css`
  margin-top: calc(16 * var(--px));
  padding: calc(22 * var(--px));
  background: #fff;
  border: 1px solid var(--ui-border);
  border-radius: ${borderRadius};
  font-size: calc(15 * var(--px));
  line-height: 1.6;
  @media (max-width: ${mobileMaxWidth}) {
    padding: calc(16 * var(--px));
    border-radius: 0;
    border-left: 0;
    border-right: 0;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: calc(12 * var(--px));
    > div:first-child {
      min-width: 0;
    }
    @media (max-width: ${mobileMaxWidth}) {
      flex-direction: column;
    }
  }
  h2 {
    margin: 0;
    font-size: calc(19 * var(--px));
    line-height: 1.35;
  }
  header p {
    margin: calc(4 * var(--px)) 0 0;
    color: ${Color.darkerGray()};
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    flex-shrink: 0;
    gap: calc(8 * var(--px));
  }
  .fields {
    display: grid;
    grid-template-columns: repeat(
      auto-fill,
      minmax(min(100%, calc(220 * var(--px))), 1fr)
    );
    gap: calc(12 * var(--px));
    margin-top: calc(16 * var(--px));
    label span {
      display: block;
      margin-bottom: calc(4 * var(--px));
      font-weight: 700;
    }
  }
  .letter {
    max-width: calc(680 * var(--px));
    margin: calc(18 * var(--px)) 0;
    word-break: keep-all;
    overflow-wrap: anywhere;
  }
  .subject {
    margin: 0 0 calc(12 * var(--px));
    font-weight: 700;
  }
  .text {
    white-space: pre-wrap;
  }
  mark {
    padding: 0 calc(3 * var(--px));
    border-radius: calc(4 * var(--px));
    color: inherit;
    background: #ffe58a;
    &.filled {
      background: #d8f0dc;
    }
  }
  .status {
    color: ${Color.darkerGray()};
    &.error {
      color: ${Color.rose()};
    }
  }
`;
