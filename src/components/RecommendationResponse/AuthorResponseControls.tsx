import React, { useEffect, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import EditedBadge from '~/components/EditedBadge';
import useRecommendationPolish from './useRecommendationPolish';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import {
  RECOMMENDATION_REPLY_COUNTER_FROM,
  RECOMMENDATION_REPLY_MAX,
  clampReplyDraft,
  codePointCount,
  normalizeReplyDraft,
  type RecommendationResponse
} from '~/helpers/recommendationAuthorResponses';

interface WriteResult {
  response: RecommendationResponse | null;
}

// The author's compact action strip under a peer's recommendation note:
// ♥ Thanks (permanent) and a one-line public reply. Nothing is optimistic:
// buttons show a pending state until the API returns the canonical
// { response }, which the parent merges by recommendationId.
export default function AuthorResponseControls({
  recommendationId,
  response,
  onThank,
  onReply,
  onResponse,
  variant = 'row'
}: {
  recommendationId: number;
  response: RecommendationResponse | null;
  onThank: (args: { recommendationId: number }) => Promise<WriteResult>;
  onReply: (args: {
    recommendationId: number;
    replyText: string | null;
    editAiPolished?: boolean;
  }) => Promise<WriteResult>;
  onResponse: (response: RecommendationResponse) => void;
  // 'reveal' sits inside the Collect modal's warm note cards.
  variant?: 'row' | 'reveal';
}) {
  const thanked = Boolean(response?.authorThanked);
  const reply = response?.authorReply || null;
  const [pending, setPending] = useState<'thank' | 'save' | 'clear' | null>(
    null
  );
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const polish = useRecommendationPolish({
    text: draft, replace: setDraft, setError, saving: Boolean(pending), field: 'reply'
  });
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const draftLength = codePointCount(draft);

  return (
    <div
      className={cx(stripCls, variant === 'reveal' && revealStripCls)}
      data-recommendation-response={recommendationId}
      onClick={(event) => event.stopPropagation()}
    >
      {reply && !editing && (
        <div className={quoteCls} data-author-reply="">
          <span aria-hidden="true" className={arrowCls}>
            ↳
          </span>
          <span className={quoteTextCls}>
            <b>You:</b> {reply}
            {response?.authorReplyEditedAt ? <> <EditedBadge editedAt={response.authorReplyEditedAt} /></> : null}
          </span>
          <button
            type="button"
            className={linkButtonCls}
            onClick={startEditing}
            disabled={Boolean(pending)}
          >
            Edit
          </button>
        </div>
      )}
      {editing ? (
        <form className={formCls} onSubmit={handleSave}>
          {/* The 300 limit is in code points (like the counter and the
              API), enforced here rather than by maxLength, which counts
              UTF-16 units and would stop at 150 emoji. An IME composition
              is clamped once it commits. */}
          <input
            className={inputCls}
            value={draft}
            onChange={(event) => {
              const value = event.target.value;
              const composing = Boolean(
                (event.nativeEvent as unknown as { isComposing?: boolean })
                  ?.isComposing
              );
              polish.recordEdit(value);
              setDraft(composing ? value : clampReplyDraft(value));
            }}
            onCompositionEnd={(event) =>
              setDraft(clampReplyDraft(event.currentTarget.value))
            }
            onKeyDown={(event) => {
              if (event.key === 'Escape') cancelEditing();
            }}
            placeholder="Say thanks in one line…"
            aria-label="Reply to this recommendation"
            disabled={Boolean(pending) || polish.pending}
            autoFocus
          />
          <span className={formActionsCls}>
            {draftLength > RECOMMENDATION_REPLY_COUNTER_FROM && (
              <small
                className={counterCls}
                data-full={draftLength >= RECOMMENDATION_REPLY_MAX}
              >
                {draftLength}/{RECOMMENDATION_REPLY_MAX}
              </small>
            )}
            {polish.button}
            {reply && (
              <button
                type="button"
                className={linkButtonCls}
                onClick={handleClear}
                disabled={Boolean(pending) || polish.pending}
              >
                {pending === 'clear' ? <Spinner /> : null}
                Clear
              </button>
            )}
            <button
              type="button"
              className={ghostButtonCls}
              onClick={cancelEditing}
              disabled={Boolean(pending)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={saveButtonCls}
              disabled={Boolean(pending) || polish.pending}
            >
              {pending === 'save' ? <Spinner /> : null}
              Save
            </button>
          </span>
        </form>
      ) : (
        <div className={actionsCls}>
          {thanked ? (
            <span className={thankedCls} data-author-thanked="">
              <span aria-hidden="true">♥</span> Thanked
            </span>
          ) : (
            <button
              type="button"
              className={thankButtonCls}
              onClick={handleThank}
              disabled={Boolean(pending)}
              aria-busy={pending === 'thank'}
            >
              {pending === 'thank' ? (
                <Spinner />
              ) : (
                <span aria-hidden="true">♥</span>
              )}
              Thanks
            </button>
          )}
          {!reply && (
            <button
              type="button"
              className={ghostButtonCls}
              onClick={startEditing}
              disabled={Boolean(pending)}
            >
              Reply
            </button>
          )}
        </div>
      )}
      {editing && polish.hint && <small role="status">{polish.hint}</small>}
      {error && (
        <small className={errorCls} role="alert">
          {error}
        </small>
      )}
    </div>
  );

  function startEditing() {
    polish.reset();
    setError('');
    setDraft(reply || '');
    setEditing(true);
  }

  function cancelEditing() {
    if (pending) return;
    polish.reset();
    setEditing(false);
    setDraft('');
    setError('');
  }

  async function handleThank() {
    if (pending || thanked) return;
    await write('thank', () => onThank({ recommendationId }));
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (pending || polish.inFlight.current) return;
    const replyText = normalizeReplyDraft(draft);
    if (replyText === reply) {
      setEditing(false);
      return;
    }
    const saved = await write(replyText ? 'save' : 'clear', () =>
      onReply({ recommendationId, replyText, ...(polish.applied ? { editAiPolished: true } : {}) })
    );
    if (saved && mountedRef.current) {
      setEditing(false);
      setDraft('');
    }
  }

  async function handleClear() {
    if (pending || polish.inFlight.current) return;
    const saved = await write('clear', () =>
      onReply({ recommendationId, replyText: null })
    );
    if (saved && mountedRef.current) {
      setEditing(false);
      setDraft('');
    }
  }

  async function write(
    kind: 'thank' | 'save' | 'clear',
    run: () => Promise<WriteResult>
  ) {
    setPending(kind);
    setError('');
    try {
      const result = await run();
      if (!result?.response) throw new Error('No response');
      onResponse(result.response);
      return true;
    } catch (writeError: any) {
      // The signed-in account changed: the UI is switching, say nothing.
      if (isAccountChangedError(writeError)) return false;
      if (mountedRef.current) {
        setError(
          writeError?.message && writeError.message !== 'No response'
            ? writeError.message
            : 'Couldn’t save that right now. Please try again.'
        );
      }
      return false;
    } finally {
      if (mountedRef.current) setPending(null);
    }
  }
}

function Spinner() {
  return <span aria-hidden="true" className={spinnerCls} />;
}

const stripCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 0.15rem;
  min-width: 0;
`;

const revealStripCls = css`
  margin-top: 0.4rem;
`;

const actionsCls = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
`;

const baseButton = `
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  height: 2.8rem;
  padding: 0 1rem;
  border-radius: 999px;
  font-family: inherit;
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
  &:disabled {
    cursor: default;
    opacity: 0.65;
  }
  &:focus-visible {
    outline: 2px solid #e11d48;
    outline-offset: 2px;
  }
`;

const thankButtonCls = css`
  ${baseButton}
  border: 1px solid #fecdd3;
  background: #fff1f2;
  color: #be123c;
  &:hover:not(:disabled) {
    background: #ffe4e6;
    border-color: #fda4af;
  }
`;

const thankedCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  height: 2.8rem;
  padding: 0 1rem;
  border-radius: 999px;
  border: 1px solid #fcd9a8;
  background: #fff7ed;
  color: #b4234f;
  font-size: 1.25rem;
  font-weight: 800;
  white-space: nowrap;
  > span {
    color: #e11d48;
  }
`;

const ghostButtonCls = css`
  ${baseButton}
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  &:hover:not(:disabled) {
    border-color: #cbd5e1;
    color: #0f172a;
  }
`;

const saveButtonCls = css`
  ${baseButton}
  border: 1px solid #be123c;
  background: #e11d48;
  color: #ffffff;
  &:hover:not(:disabled) {
    background: #be123c;
  }
`;

const linkButtonCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0 0.2rem;
  border: 0;
  background: transparent;
  color: #64748b;
  font-family: inherit;
  font-size: 1.2rem;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
  white-space: nowrap;
  &:hover:not(:disabled) {
    color: #0f172a;
  }
  &:disabled {
    cursor: default;
    opacity: 0.6;
  }
`;

const quoteCls = css`
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  min-width: 0;
  font-size: 1.3rem;
  line-height: 1.4;
  color: #475569;
`;

const arrowCls = css`
  flex: none;
  color: #e11d48;
  font-weight: 800;
`;

const quoteTextCls = css`
  min-width: 0;
  overflow-wrap: anywhere;
  b {
    color: #0f172a;
    font-weight: 800;
  }
`;

const formCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
`;

const inputCls = css`
  flex: 1 1 18rem;
  min-width: 0;
  height: 3.4rem;
  box-sizing: border-box;
  padding: 0 1.1rem;
  border-radius: 999px;
  border: 1px solid #fecdd3;
  background: #ffffff;
  color: #0f172a;
  font-family: inherit;
  font-size: 1.35rem;
  outline: 0;
  &:focus {
    border-color: #fb7185;
    box-shadow: 0 0 0 3px rgba(225, 29, 72, 0.14);
  }
  @media (max-width: 767px) {
    /* 16px keeps iOS Safari from zooming in on focus */
    font-size: 16px;
  }
`;

const formActionsCls = css`
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 0.5rem;
  margin-left: auto;
`;

const counterCls = css`
  color: #64748b;
  font-size: 1.15rem;
  font-variant-numeric: tabular-nums;
  &[data-full='true'] {
    color: #b45309;
    font-weight: 700;
  }
`;

const errorCls = css`
  color: #b91c1c;
  font-size: 1.2rem;
  font-weight: 600;
`;

const spinnerCls = css`
  width: 1.1rem;
  height: 1.1rem;
  border-radius: 50%;
  border: 2px solid currentColor;
  border-right-color: transparent;
  animation: author-response-spin 0.7s linear infinite;
  @keyframes author-response-spin {
    to {
      transform: rotate(360deg);
    }
  }
`;
