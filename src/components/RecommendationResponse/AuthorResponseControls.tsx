import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { css, cx } from '@emotion/css';
import Button from '~/components/Button';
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
  promotedCommentId,
  response,
  onThank,
  onReply,
  onResponse,
  onNavigate,
  variant = 'row'
}: {
  recommendationId: number;
  promotedCommentId?: number | null;
  response: RecommendationResponse | null;
  onThank: (args: { recommendationId: number }) => Promise<WriteResult>;
  onReply: (args: {
    recommendationId: number;
    replyText: string | null;
    editAiPolished?: boolean;
  }) => Promise<WriteResult>;
  onResponse: (response: RecommendationResponse) => void;
  onNavigate?: () => void;
  // 'reveal' sits inside the Collect modal's warm note cards.
  variant?: 'row' | 'reveal';
}) {
  const thanked = Boolean(response?.authorThanked);
  const reply = response?.authorReply || null;
  const livePromotedCommentId =
    Number(promotedCommentId || 0) > 0 ? Number(promotedCommentId) : null;
  const [pending, setPending] = useState<'thank' | 'save' | 'clear' | null>(
    null
  );
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const polish = useRecommendationPolish({
    text: draft,
    replace: setDraft,
    setError,
    saving: Boolean(pending),
    field: 'reply',
    focus: () => editorRef.current?.focus()
  });
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Fall back to measuring on browsers without native textarea auto-sizing.
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || CSS.supports('field-sizing', 'content')) return;
    const resize = () => {
      editor.style.height = 'auto';
      editor.style.height = `${editor.scrollHeight + 2}px`;
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [editing, draft]);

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
          <Button
            size="sm"
            variant="outline"
            tone="raised"
            onClick={startEditing}
            disabled={Boolean(pending)}
          >
            Edit
          </Button>
        </div>
      )}
      {editing ? (
        <form className={formCls} onSubmit={handleSave}>
          {/* The 300 limit is in code points (like the counter and the
              API), enforced here rather than by maxLength, which counts
              UTF-16 units and would stop at 150 emoji. An IME composition
              is clamped once it commits. */}
          <textarea
            ref={editorRef}
            rows={3}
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
              if (
                event.nativeEvent.isComposing ||
                event.nativeEvent.keyCode === 229
              )
                return;
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                cancelEditing();
              } else if (
                event.key === 'Enter' &&
                (event.metaKey || event.ctrlKey)
              ) {
                void handleSave(event);
              }
            }}
            placeholder="Write a reply…"
            aria-label="Reply to this recommendation"
            aria-keyshortcuts="Meta+Enter Control+Enter"
            disabled={Boolean(pending) || polish.pending}
            autoFocus
          />
          <span className={formActionsCls}>
            <span className={draftActionsCls}>
              {polish.button}
              {draftLength > RECOMMENDATION_REPLY_COUNTER_FROM && (
                <small
                  className={counterCls}
                  data-full={draftLength >= RECOMMENDATION_REPLY_MAX}
                >
                  {draftLength}/{RECOMMENDATION_REPLY_MAX}
                </small>
              )}
            </span>
            <span className={saveActionsCls}>
              {reply && (
                <Button
                  size="sm"
                  variant="danger"
                  className="clear-reply"
                  onClick={handleClear}
                  loading={pending === 'clear'}
                  disabled={Boolean(pending) || polish.pending}
                >
                  Clear
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                tone="raised"
                onClick={cancelEditing}
                disabled={Boolean(pending)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                variant="solid"
                loading={pending === 'save'}
                disabled={Boolean(pending) || polish.pending}
              >
                Save
              </Button>
            </span>
          </span>
        </form>
      ) : (
        <div
          className={actionsCls}
          data-author-thanked={thanked ? '' : undefined}
        >
          {thanked ? (
            <Button
              size="sm"
              variant="soft"
              tone="flat"
              color="neutral"
              disabled
              disabledOpacity={1}
              className={thankedButtonCls}
              aria-label="Thanked"
            >
              <span aria-hidden="true">♥</span> Thanked
            </Button>
          ) : (
            <Button
              size="sm"
              variant="soft"
              tone="raised"
              color="neutral"
              className={thankButtonCls}
              onClick={handleThank}
              disabled={Boolean(pending)}
              aria-busy={pending === 'thank'}
              loading={pending === 'thank'}
            >
              <span aria-hidden="true">♥</span>
              Thanks
            </Button>
          )}
          {!reply && livePromotedCommentId ? (
            <Link
              to={`/comments/${livePromotedCommentId}`}
              className={threadReplyLinkCls}
              data-reply-in-thread={livePromotedCommentId}
              onClick={(event) => {
                if (
                  onNavigate &&
                  event.button === 0 &&
                  !event.metaKey &&
                  !event.ctrlKey &&
                  !event.shiftKey &&
                  !event.altKey
                ) {
                  onNavigate();
                }
              }}
            >
              Reply in thread →
            </Link>
          ) : !reply ? (
            <Button
              size="sm"
              variant="outline"
              tone="raised"
              onClick={startEditing}
              disabled={Boolean(pending)}
            >
              Reply
            </Button>
          ) : null}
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

const stripCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 0.15rem;
  min-width: 0;

  && button {
    min-height: 36px;
  }

  @media (max-width: 767px) {
    && button {
      min-height: 44px;
    }
  }
`;

const revealStripCls = css`
  margin-top: 0.4rem;
`;

const actionsCls = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
`;

const thankButtonCls = css`
  && {
    border-color: #fecdd3;
    background: #fff1f2;
    color: #be123c;
    &:hover:not(:disabled) {
      background: #ffe4e6;
      border-color: #fda4af;
    }
  }
`;

const thankedButtonCls = css`
  && {
    border-color: #f3cfd7;
    background: #f9f1f3;
    color: #7c2d48;
    cursor: default;
    > span {
      color: #be123c;
    }
  }
`;

const threadReplyLinkCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 0 12px;
  border-radius: var(--tw-radius-sm, 10px);
  border: 1px solid #cbd5e1;
  box-shadow: 0 2px 0 #e2e8f0;
  background: #ffffff;
  color: #1e293b;
  font-family: var(--tw-font-ui);
  font-size: calc(13 * var(--px));
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  transition:
    background 0.15s var(--tw-ease),
    border-color 0.15s var(--tw-ease),
    color 0.15s var(--tw-ease);
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #f8fafc;
      border-color: #94a3b8;
      color: #0f172a;
      text-decoration: none;
    }
  }
  &:focus-visible {
    outline: 2px solid var(--tw-accent, #418ceb);
    outline-offset: 2px;
  }
  @media (max-width: 767px) {
    min-height: 44px;
  }
`;

const quoteCls = css`
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  font-size: calc(13 * var(--px));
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
  flex-direction: column;
  gap: 0.8rem;
  width: 100%;
`;

const inputCls = css`
  width: 100%;
  min-width: 0;
  field-sizing: content;
  min-height: calc(4.5em + 1.6rem + 2px);
  max-height: min(40vh, 32rem);
  resize: none;
  overflow-y: auto;
  overflow-wrap: anywhere;
  line-height: 1.5;
  box-sizing: border-box;
  padding: 0.8rem 1.1rem;
  border-radius: var(--tw-radius-sm, 10px);
  border: 1px solid var(--tw-line-strong, #cbd5e1);
  background: #ffffff;
  color: #0f172a;
  font-family: inherit;
  font-size: 1.35rem;
  outline: 0;
  &:focus {
    border-color: var(--tw-accent, #418ceb);
    box-shadow: 0 0 0 3px var(--tw-accent-ring, rgba(65, 140, 235, 0.22));
  }
  @media (max-width: 767px) {
    /* 16px keeps iOS Safari from zooming in on focus */
    font-size: 16px;
  }
`;

const formActionsCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
`;

const draftActionsCls = css`
  display: flex;
  align-items: center;
  gap: 8px;

  @media (max-width: 767px) {
    width: 100%;
    justify-content: space-between;
  }
`;

const saveActionsCls = css`
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;

  > .clear-reply {
    margin-inline-end: auto;
  }
`;

const counterCls = css`
  color: #64748b;
  font-size: calc(12 * var(--px));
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
