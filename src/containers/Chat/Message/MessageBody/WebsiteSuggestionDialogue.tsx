import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import AiFrame from '~/components/Avatar/AiFrame';
import { MessageStyle } from '~/containers/Chat/Styles';
import { chatAuthorClass, chatTextClass } from '~/containers/Chat/typography';
import { useAppContext, useKeyContext } from '~/contexts';
import Icon from '~/components/Icon';
import {
  handleLumineAvatarError,
  LUMINE_AVATAR_URL
} from '~/components/ZeroPic/lumineAvatar';
import LumineLink from '~/components/ZeroPic/LumineLink';
import { cloudFrontURL } from '~/constants/defaultValues';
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
  text: string;
  memberView: boolean;
  author: string;
  onAnswered: (thread: Thread) => void;
}

export default function WebsiteSuggestionDialogue({
  messageId,
  viewerId,
  sourceHash,
  sequence,
  text,
  memberView,
  author,
  onAnswered
}: Props) {
  const username = useKeyContext((v) => v.myState.username);
  const profilePicUrl = useKeyContext((v) => v.myState.profilePicUrl);
  const load = useAppContext(
    (v) => v.requestHelpers.loadWebsiteSuggestionThread
  );
  const answer = useAppContext(
    (v) => v.requestHelpers.answerWebsiteSuggestionThread
  );
  const [composing, setComposing] = useState(false);
  const [thread, setThread] = useState<Thread>();
  const [draft, setDraft] = useState<PrivateAnswer>();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sendError, setSendError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const request = useRef(0);
  const submitting = useRef(false);
  const [uncertain, setUncertain] = useState<PrivateAnswer>();
  const composer = useRef<HTMLTextAreaElement>(null);
  const focusReply = useRef(false);
  React.useLayoutEffect(() => {
    if (composing && focusReply.current) {
      focusReply.current = false;
      composer.current?.focus();
    }
  }, [composing]);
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
  }, [viewerId, messageId, sourceHash, sequence, attempt]);

  useEffect(() => {
    const node = transcript.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [thread?.sequence]);

  return (
    <div className={dialogue}>
      {!memberView && (
        <strong>
          <Icon icon="lock" /> Only you and your agent
        </strong>
      )}
      {thread && (
        <div
          ref={transcript}
          className={
            thread.sequence <= 2 ? 'discussion first-turn' : 'discussion'
          }
          role="log"
          aria-label={memberView ? 'Lumine’s response' : 'Private conversation'}
          tabIndex={0}
        >
          {thread.entries.map((entry, index) => {
            const previous = thread.entries[index - 1];
            const mine = entry.kind === 'answer';
            const name = username || 'You';
            const avatar = profilePicUrl && cloudFrontURL + profilePicUrl;
            const date = new Date(entry.createdAt * 1000);
            const quote = !previous
              ? author
              : previous.kind === 'answer'
                ? name
                : 'Lumine';
            return (
              <article key={entry.sequence} className={MessageStyle.container}>
                <div className={MessageStyle.profilePic}>
                  {!mine ? (
                    <LumineLink picture><AiFrame ai="Lumine">
                      <img
                        alt=""
                        src={LUMINE_AVATAR_URL}
                        onError={handleLumineAvatarError}
                      />
                    </AiFrame></LumineLink>
                  ) : avatar ? (
                    <img alt="" src={avatar} />
                  ) : (
                    name.slice(0, 1)
                  )}
                </div>
                <div className={MessageStyle.content}>
                  <div className={MessageStyle.authorRow}>
                    <b className={chatAuthorClass}>
                      {mine ? name : <LumineLink>Lumine</LumineLink>}
                    </b>
                    <time
                      className={MessageStyle.timeStamp}
                      title={date.toLocaleString()}
                      dateTime={date.toISOString()}
                    >
                      {date.toLocaleString('en', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit'
                      })}
                    </time>
                    {!memberView && <span>{dialogueLabels[entry.kind]}</span>}
                  </div>
                  {(!previous || (previous.kind === 'answer') !== mine) && (
                    <blockquote>
                      <b>{quote}</b> {previous?.text ?? text}
                    </blockquote>
                  )}
                  <div className={MessageStyle.messageWrapper}>
                    <div
                      className={MessageStyle.messageSurface}
                      data-message-surface={mine ? 'own' : 'other'}
                    >
                      <div className={chatTextClass}>{entry.text}</div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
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
      {thread && memberView && !composing && !draft && !sending ? (
        <button
          type="button"
          onClick={() => {
            focusReply.current = true;
            setComposing(true);
          }}
        >
          <Icon icon="reply" /> Reply to Lumine
        </button>
      ) : (
        thread && (
          <>
            <textarea
              ref={composer}
              rows={3}
              placeholder={
                memberView ? 'Reply to Lumine…' : 'Answer privately…'
              }
              aria-label={
                memberView
                  ? 'Private reply to Lumine'
                  : 'Private answer to your agent'
              }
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
                <Icon icon="lock" />{' '}
                {sending
                  ? 'Sending…'
                  : memberView
                    ? 'Send reply'
                    : 'Send privately'}
              </button>
            )}
          </>
        )
      )}
    </div>
  );

  function edit(text: string, rebase = false) {
    if (!thread || submitting.current) return;
    setSendError('');
    setComposing(true);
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
  margin-top: 6px;
  max-width: 680px;
  > strong {
    color: #475569;
    font-size: max(12px, 1.2rem);
  }
  .discussion {
    max-height: min(65vh, 600px);
    overflow-y: auto;
    overscroll-behavior: contain;
    &.first-turn {
      max-height: none;
      overflow: visible;
    }
    article {
      /* Room for the edge of Lumine's frame, which scrolling would cut. */
      padding-inline: 0.4rem 0;
    }
    img:not([data-art]) {
      width: 100%;
      aspect-ratio: 1;
      object-fit: cover;
      object-position: center 20%;
      border-radius: 50%;
    }
    blockquote {
      margin: 4px 0 0;
      padding: 2px 9px;
      border-left: 3px solid #9fb6d4;
      color: #526782;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    [data-message-surface] {
      white-space: pre-wrap;
      box-sizing: border-box;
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
