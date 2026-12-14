import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useAppContext } from '~/contexts';
import Icon from '~/components/Icon';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import { refreshSuggestion } from './websiteSuggestionBatch';
import {
  confirmsAnswer,
  dialogueLabels,
  validThread,
  type PrivateAnswer,
  type Thread
} from '~/helpers/websiteSuggestionThread';

interface Props {
  messageId: number;
  viewerId: number;
  sourceHash: string;
  sequence: number;
  open: boolean;
  onAnswered: (thread: Thread) => void;
}

export default function WebsiteSuggestionDialogue({
  messageId,
  viewerId,
  sourceHash,
  sequence,
  open,
  onAnswered
}: Props) {
  const load = useAppContext(
    (v) => v.requestHelpers.loadWebsiteSuggestionThread
  );
  const answer = useAppContext(
    (v) => v.requestHelpers.answerWebsiteSuggestionThread
  );
  const [thread, setThread] = useState<Thread>();
  const [draft, setDraft] = useState<PrivateAnswer>();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sendError, setSendError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const request = useRef(0);
  const submitting = useRef(false);
  const [uncertain, setUncertain] = useState<PrivateAnswer>();
  const transcript = useRef<HTMLDivElement>(null);
  const stale =
    !!draft &&
    !!thread &&
    (draft.expectedSequence !== thread.sequence ||
      draft.sourceFingerprint !== thread.sourceFingerprint);
  const ready = !!thread && thread.sequence >= sequence;

  // A batched refresh may observe the committed answer either before or after
  // the POST times out. Reconcile both orders without discarding later edits.
  const resolved =
    !!uncertain && !!thread && thread.sequence > uncertain.expectedSequence;
  useEffect(() => {
    if (!resolved) return;
    setUncertain(undefined);
    setSendError('');
    if (confirmsAnswer(thread, uncertain)) {
      setDraft((current) =>
        current && confirmsAnswer(thread, current) ? undefined : current
      );
    }
  }, [resolved, thread, uncertain]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const token = ++request.current;
    setError('');
    load(viewerId, messageId)
      .then((data: Thread) => {
        if (cancelled || token !== request.current) return;
        if (!validThread(data, messageId, sourceHash, sequence)) {
          setThread(undefined);
          setError(
            'This idea changed. Reopen it to check the latest conversation.'
          );
          refreshSuggestion(viewerId, messageId);
          return;
        }
        setThread((current) =>
          current && current.sequence > data.sequence ? current : data
        );
      })
      .catch((err: unknown) => {
        if (cancelled || token !== request.current) return;
        if (lostAccess(err)) {
          setUncertain(undefined);
          setThread(undefined);
          setDraft(undefined);
          refreshSuggestion(viewerId, messageId);
        }
        setError('Couldn’t load this private conversation.');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerId, messageId, sourceHash, sequence, open, attempt]);

  useEffect(() => {
    const node = transcript.current;
    if (open && node) node.scrollTop = node.scrollHeight;
  }, [open, thread?.sequence]);

  return (
    <div className={dialogue}>
      <strong>
        <Icon icon="lock" /> Only you and your agent
      </strong>
      {thread && (
        <div
          ref={transcript}
          className="discussion"
          role="log"
          aria-label="Private conversation"
          tabIndex={0}
        >
          {thread.entries.map((entry) => (
            <div
              key={entry.sequence}
              className={entry.kind === 'answer' ? 'mine' : 'agent'}
            >
              <b>
                {entry.kind === 'answer'
                  ? 'You'
                  : `Mikey’s agent · ${dialogueLabels[entry.kind]}`}
              </b>
              <p>{entry.text}</p>
            </div>
          ))}
        </div>
      )}
      {error && (
        <div role="alert">
          {error}
          <button type="button" onClick={() => setAttempt((n) => n + 1)}>
            Reload
          </button>
        </div>
      )}
      {thread && sendError && <div role="alert">{sendError}</div>}
      {!ready && !error && <div role="status">Loading conversation…</div>}
      {thread && (
        <>
          <textarea
            rows={3}
            placeholder="Answer privately…"
            aria-label="Private answer to your agent"
            maxLength={1000}
            value={draft?.text ?? ''}
            readOnly={sending}
            onKeyDown={(e) => e.stopPropagation()}
            onChange={(e) => edit(e.target.value)}
          />
          {stale ? (
            <>
              <div role="status">
                There’s a newer message. Check your answer before sending.
              </div>
              <button
                type="button"
                disabled={!ready || sending || !!error || resolved}
                onClick={() => edit(draft!.text, true)}
              >
                Keep draft for this update
              </button>
            </>
          ) : (
            <button
              type="button"
              className="send"
              disabled={!ready || !draft?.text.trim() || sending || !!error}
              onClick={send}
            >
              <Icon icon="lock" /> {sending ? 'Sending…' : 'Send privately'}
            </button>
          )}
        </>
      )}
    </div>
  );

  function edit(text: string, rebase = false) {
    if (!thread || submitting.current) return;
    setSendError('');
    if (!text) return setDraft(undefined);
    const base = rebase || !draft ? thread : draft;
    setDraft({
      text,
      kind: 'answer',
      operationId:
        !rebase && draft && draft.text.trim() === text.trim()
          ? draft.operationId
          : crypto.randomUUID(),
      sourceFingerprint: base.sourceFingerprint,
      expectedSequence:
        'sequence' in base ? base.sequence : base.expectedSequence
    });
  }

  async function send() {
    if (submitting.current || error || !ready || stale || !draft?.text.trim())
      return;
    submitting.current = true;
    request.current++;
    setSendError('');
    setSending(true);
    try {
      const result: Thread = await answer(viewerId, messageId, {
        ...draft,
        text: draft.text.trim()
      });
      if (
        !validThread(
          result,
          messageId,
          sourceHash,
          draft.expectedSequence + 1
        ) ||
        !confirmsAnswer(result, draft)
      ) {
        throw new Error('Invalid answer receipt');
      }
      setUncertain(undefined);
      setThread((current) =>
        current && current.sequence > result.sequence ? current : result
      );
      setDraft(undefined);
      onAnswered(result);
    } catch (err) {
      if (lostAccess(err)) {
        setUncertain(undefined);
        setDraft(undefined);
        setThread(undefined);
      } else {
        setUncertain(draft);
        setSendError('Couldn’t confirm your answer. You can retry safely.');
        setAttempt((n) => n + 1);
      }
    } finally {
      submitting.current = false;
      setSending(false);
      refreshSuggestion(viewerId, messageId);
    }
  }
}

function lostAccess(err: unknown) {
  const status = (err as { response?: { status?: number } })?.response?.status;
  return (
    isAccountChangedError(err) ||
    status === 401 ||
    status === 403 ||
    status === 404
  );
}

const dialogue = css`
  margin: 10px 0 0;
  padding: 10px 0 12px;
  border-block: 1px solid #dbe4f0;

  > strong {
    color: #475569;
    font-size: max(12px, 1.2rem);
  }
  .discussion {
    margin-top: 6px;
    max-height: min(32vh, 290px);
    overflow-y: auto;
    overscroll-behavior: contain;
    > div {
      border-radius: 10px;
      background: #f2f5fa;
      margin-top: 8px;
      padding: 9px 11px;
      color: #20324d;
      b {
        color: #405779;
        font-size: max(12px, 1.2rem);
      }
      p {
        font-size: max(14px, 1.4rem);
        line-height: 1.45;
        margin: 3px 0 0;
        white-space: pre-wrap;
      }
    }
    .mine {
      margin-left: 14px;
      background: #e8f5ff;
    }
  }
  textarea {
    box-sizing: border-box;
    margin-top: 10px;
    width: 100%;
    display: block;
    border: 1px solid #abbcd2;
    background: white;
    color: #20324d;
    font: inherit;
    font-size: max(16px, 1.4rem);
    line-height: 1.4;
    padding: 8px 10px;
    resize: vertical;
    border-radius: 10px;
    &:focus-visible {
      outline: 2px solid #245eb0;
      outline-offset: 1px;
    }
  }
  [role='alert'],
  [role='status'] {
    margin-top: 8px;
    color: #854d0e;
  }
  button.send {
    background: #215a9d;
    color: white;
  }
  button:disabled {
    background: #e1e8f1;
    color: #435977;
    cursor: default;
  }
`;
