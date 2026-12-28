import React, { useRef, useState } from 'react';
import Button from '~/components/Button';
import Input from '~/components/Texts/Input';
import Textarea from '~/components/Texts/Textarea';
import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import { keepDraft, LetterDraft } from './helpers';

export default function LetterEditor({
  letterId,
  initial,
  placeholders,
  onCancel,
  onSave
}: {
  letterId: number;
  initial: LetterDraft;
  placeholders: string[];
  onCancel: () => void;
  onSave: (draft: LetterDraft) => Promise<void>;
}) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  return (
    <div className={editorClass}>
      <label>
        Name
        <Input
          value={draft.title}
          maxLength={120}
          onChange={(title: string) => change({ title })}
        />
      </label>
      <label>
        When to use it
        <Input
          value={draft.note}
          maxLength={500}
          onChange={(note: string) => change({ note })}
        />
      </label>
      <label>
        Subject
        <Input
          value={draft.subject}
          maxLength={200}
          onChange={(subject: string) => change({ subject })}
        />
      </label>
      <label>
        Letter
        <Textarea
          innerRef={bodyRef}
          value={draft.body}
          maxLength={8000}
          minRows={10}
          maxRows={40}
          onChange={(event) => change({ body: event.target.value })}
        />
      </label>
      <div>
        <p className="hint">
          Put any words in [brackets] to make a new part to fill in, or tap one
          to add it where your cursor is.
        </p>
        <div className="chips">
          {placeholders.map((name) => (
            <Button
              key={name}
              size="sm"
              variant="outline"
              color="neutral"
              onClick={() => insert(`[${name}]`)}
            >
              [{name}]
            </Button>
          ))}
        </div>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <Button variant="ghost" color="neutral" disabled={saving} onClick={handleCancel}>
          Cancel
        </Button>
        <Button
          color="theme"
          loading={saving}
          disabled={!draft.title.trim() || !draft.body.trim()}
          onClick={handleSave}
        >
          Save
        </Button>
      </div>
    </div>
  );

  function change(part: Partial<LetterDraft>) {
    const next = { ...draft, ...part };
    setDraft(next);
    keepDraft(letterId, next);
  }

  function insert(text: string) {
    const box = bodyRef.current;
    const start = box?.selectionStart ?? draft.body.length;
    const end = box?.selectionEnd ?? start;
    change({ body: draft.body.slice(0, start) + text + draft.body.slice(end) });
    requestAnimationFrame(() => {
      box?.focus();
      box?.setSelectionRange(start + text.length, start + text.length);
    });
  }

  function handleCancel() {
    keepDraft(letterId, null);
    onCancel();
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      await onSave(draft);
      keepDraft(letterId, null);
    } catch (err: any) {
      setError(
        (!err?.isTransportError && err?.message) ||
          'It didn’t save. Your words are still here. Please try again.'
      );
      setSaving(false);
    }
  }
}

const editorClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(14 * var(--px));
  label {
    display: flex;
    flex-direction: column;
    gap: calc(6 * var(--px));
    font-weight: 700;
  }
  textarea,
  input {
    font-weight: 400;
  }
  .hint {
    margin: 0 0 calc(8 * var(--px));
    color: ${Color.darkerGray()};
  }
  .chips,
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: calc(8 * var(--px));
  }
  .actions {
    justify-content: flex-end;
  }
  .error {
    margin: 0;
    color: ${Color.rose()};
  }
`;
