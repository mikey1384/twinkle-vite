import React, { useEffect, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import { useAppContext } from '~/contexts';
import { TactileActionButton } from '~/components/ContentActions';
import { polishVisibilityCls } from '~/components/WritingPolish';
import { isPolishableText, ownWords } from '~/helpers/writingPolish';
import { codePointLength, clampNote } from '~/helpers/recommendationNotes';
import { RECOMMENDATION_REPLY_MAX } from '~/helpers/recommendationAuthorResponses';
import {
  featureHealthErrorCode,
  reportFeatureHealth
} from '~/helpers/featureHealthBeacon';

const notePolishBtnCss = css`
  && {
    --tw-action-h: calc(30 * var(--px));
    padding: 0 calc(10 * var(--px));
    font-size: calc(12.5 * var(--px));
    gap: calc(4 * var(--px));
  }
`;

const noteUndoCss = css`
  padding: 0 calc(2 * var(--px));
  border: 0;
  background: transparent;
  color: var(--tw-karma-ink, #78350f);
  font-family: var(--tw-font-ui);
  font-size: calc(12.5 * var(--px));
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;

// The recommendation context has a different word budget and preserves
// the private note/public takeaway boundary. Both fields share one control.
export default function useRecommendationPolish({
  text: noteText,
  replace: setNoteText,
  setError,
  saving,
  original,
  focus,
  field = 'note'
}: {
  text: string;
  replace: (text: string) => void;
  setError: (error: string) => void;
  saving: boolean;
  original?: string;
  focus?: () => void;
  field?: 'note' | 'publicLine' | 'reply';
}) {
  const singleLine = field !== 'note';
  const canPolish = isPolishableText(noteText);
  const isReply = field === 'reply';
  const polishWriting = useAppContext((v) => v.requestHelpers.polishWriting);
  // Inline polish: the note is simply replaced (no "AI-polished" mark, Mikey
  // 12-09); the member's own wording is kept for one-tap Undo.
  const [polishingNote, setPolishingNote] = useState(false);
  const [noteBeforePolish, setNoteBeforePolish] = useState<string | null>(
    original ?? null
  );
  const [polishedNote, setPolishedNote] = useState(original ? noteText : '');
  const changedSincePolish = noteText.trim() !== polishedNote.trim();
  const [notePolishHint, setNotePolishHint] = useState('');
  const polishRequest = useRef(0);
  const polishInFlight = useRef(false);
  useEffect(
    () => () => {
      polishRequest.current++;
    },
    []
  );

  return {
    pending: polishingNote,
    inFlight: polishInFlight,
    original: noteBeforePolish,
    applied:
      noteBeforePolish !== null && noteText.trim() !== noteBeforePolish.trim(),
    hint: notePolishHint,
    reset: resetNotePolish,
    recordEdit(value: string) {
      if (!value.trim() || value.trim() === noteBeforePolish?.trim())
        setNoteBeforePolish(null);
      if (notePolishHint) setNotePolishHint('');
    },
    // words added after a polish can be polished too: Polish comes back beside Undo
    button:
      noteBeforePolish === null ? (
        polishButton()
      ) : changedSincePolish && canPolish ? (
        <>
          {polishButton()}
          {undoButton()}
        </>
      ) : (
        undoButton()
      )
  };

  function undoButton() {
    return isReply ? (
      <TactileActionButton
        type="button"
        variant="neutral"
        size="compact"
        className={notePolishBtnCss}
        title="Undo polish"
        disabled={saving}
        onClick={handleUndoNotePolish}
      >
        Undo
      </TactileActionButton>
    ) : (
      <button
        type="button"
        className={noteUndoCss}
        disabled={saving}
        onClick={handleUndoNotePolish}
      >
        Undo
      </button>
    );
  }

  function polishButton() {
    return (
      <TactileActionButton
        type="button"
        variant="neutral"
        size="compact"
        className={cx(notePolishBtnCss, polishVisibilityCls)}
        data-polish-idle={!canPolish && !polishingNote ? '' : undefined}
        title="Polish with AI"
        aria-label={
          isReply
            ? 'Polish reply with AI'
            : singleLine
              ? 'Polish public line with AI'
              : 'Polish note with AI'
        }
        loading={polishingNote}
        disabled={saving || polishingNote || !canPolish}
        onClick={handlePolishNote}
      >
        {!polishingNote && <span aria-hidden="true">✨</span>}
        <span>Polish</span>
      </TactileActionButton>
    );
  }

  async function handlePolishNote() {
    const source = noteText.trim();
    if (saving || polishInFlight.current || !canPolish) return;
    polishInFlight.current = true;
    const request = ++polishRequest.current;
    setPolishingNote(true);
    setError('');
    setNotePolishHint('');
    try {
      const result = await polishWriting(
        source,
        isReply ? undefined : { context: 'recommendation_note' }
      );
      if (request !== polishRequest.current) return;
      const draft = String(result?.polishedText || '').trim();
      const polished = clampNote(
        singleLine ? draft.replace(/[\r\n]+/gu, ' ') : draft
      ).trim();
      if (isReply && codePointLength(polished) > RECOMMENDATION_REPLY_MAX) {
        setNotePolishHint(
          'The polished reply was too long. Your draft is unchanged.'
        );
        return;
      }
      if (!polished || result?.unchanged || polished === source) {
        setNotePolishHint(
          isReply
            ? 'Your reply reads well as it is.'
            : 'Your note reads well as it is.'
        );
        return;
      }
      setNoteBeforePolish(ownNote() ?? noteText);
      setPolishedNote(polished);
      setNoteText(polished);
      reportFeatureHealth({
        feature: 'ai_polish_ui',
        outcome: 'applied',
        detail: 'recommendation_note'
      });
    } catch (error: any) {
      if (request !== polishRequest.current) return;
      console.error(error);
      reportFeatureHealth({
        feature: 'ai_polish_ui',
        outcome: 'error',
        detail: ['recommendation_note', featureHealthErrorCode(error)]
          .filter(Boolean)
          .join(':')
      });
      setError(
        error?.response?.status === 429 || error?.status === 429
          ? 'Daily polish limit reached.'
          : 'Couldn’t polish this draft. Please try again.'
      );
    } finally {
      if (request === polishRequest.current) {
        polishInFlight.current = false;
        setPolishingNote(false);
      }
    }
  }

  function handleUndoNotePolish() {
    const own = ownNote();
    if (own === null) return;
    setNoteText(own);
    setNoteBeforePolish(null);
    setNotePolishHint('');
    focus?.();
    reportFeatureHealth({
      feature: 'ai_polish_ui',
      outcome: 'undone',
      detail: 'recommendation_note'
    });
  }

  // their own wording, with anything they added since the polish
  function ownNote() {
    return noteBeforePolish === null
      ? null
      : ownWords(noteBeforePolish, polishedNote, noteText);
  }

  function resetNotePolish() {
    polishRequest.current++;
    polishInFlight.current = false;
    setPolishingNote(false);
    setNoteBeforePolish(null);
    setNotePolishHint('');
  }
}
