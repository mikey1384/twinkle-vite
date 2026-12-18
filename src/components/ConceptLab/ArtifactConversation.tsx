import React, {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import RichText from '~/components/Texts/RichText';
import { useKeyContext } from '~/contexts';
import type { ActiveLabContext, ConceptLabData } from '~/helpers/conceptLab';
import useAssistantConversation from '~/containers/App/AssistantDock/useAssistantConversation';
import {
  getAssistantTranscript,
  subscribeAssistantReplies
} from '~/containers/App/AssistantDock/conversationStore';

interface Props {
  assistant: 'Zero' | 'Ciel';
  channelId: number;
  topicId: number;
  context: ActiveLabContext;
  onRevision: (lab: ConceptLabData) => void;
  onHide?: () => void;
  visible: boolean;
}

export default function ArtifactConversation({
  assistant,
  channelId,
  topicId,
  context,
  onRevision,
  onHide,
  visible
}: Props) {
  const userId = useKeyContext((v) => v.myState.userId);
  const { reply, replying, sending, send, sendError } =
    useAssistantConversation({ assistantName: assistant, channelId, topicId });
  const transcript = useSyncExternalStore(subscribeAssistantReplies, () =>
    getAssistantTranscript(channelId, topicId)
  );
  const [draft, setDraft] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const seen = useRef(reply?.conceptLab?.id);
  const busy = replying || sending;
  const revision = reply?.done ? reply.conceptLab : null;

  useEffect(() => {
    if (!revision || seen.current === revision.id) return;
    seen.current = revision.id;
    if (revision.previousLabId === context.labId) onRevision(revision);
  }, [revision, context.labId, onRevision]);

  useEffect(() => {
    if (visible && log.current && pinned.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [reply, transcript, visible]);

  return (
    <div className={panel}>
      <div className="heading">
        <Icon icon="comments" />
        <strong>{assistant}</strong>
        {onHide && (
          <button
            type="button"
            aria-label="Close conversation"
            onClick={onHide}
          >
            <Icon icon="times" />
          </button>
        )}
      </div>
      <div
        ref={log}
        className="thread"
        role="log"
        aria-label="Conversation"
        onScroll={(e) => {
          const target = e.currentTarget;
          pinned.current =
            target.scrollHeight - target.scrollTop - target.clientHeight < 40;
        }}
      >
        {transcript
          .filter(
            (line) =>
              line.id !== reply?.messageId &&
              line.content &&
              line.notice !== 'declined'
          )
          .map((line) => (
            <div
              key={line.id}
              className={line.userId === userId ? 'mine' : 'theirs'}
            >
              <RichText
                contentType="chat"
                contentId={'artifact-line-' + line.id}
                maxLines={24}
              >
                {line.content}
              </RichText>
            </div>
          ))}
        {!transcript.length && !reply?.text && !busy && (
          <div className="theirs">{context.summary}</div>
        )}
        {reply?.text && reply.notice !== 'declined' && (
          <div className="theirs">
            <RichText
              isAIMessage
              isStreaming={!reply.done}
              contentType="chat"
              contentId={'artifact-reply-' + reply.messageId}
              maxLines={24}
            >
              {reply.text}
            </RichText>
          </div>
        )}
        {reply?.notice && <p>{assistant} couldn’t finish this reply.</p>}
        {busy && !reply?.text && <p role="status">{assistant} is thinking…</p>}
        {revision && revision.id !== context.labId && (
          <button type="button" onClick={() => onRevision(revision)}>
            Open {revision.title}
          </button>
        )}
      </div>
      {(sendError || reply?.error) && (
        <div role="alert">{sendError || reply?.error}</div>
      )}
      <form onSubmit={submit}>
        <div className="attached" title={context.summary}>
          <Icon icon="code-branch" />
          <span>{context.title}</span>
        </div>
        <div className="composer">
          <textarea
            aria-label={'Message ' + assistant}
            rows={2}
            value={draft}
            placeholder={'Ask ' + assistant + ' or request a change…'}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                window.innerWidth >= 800
              ) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button
            type="submit"
            aria-label={'Send to ' + assistant}
            disabled={!draft.trim() || busy}
          >
            <Icon icon="arrow-up" />
          </button>
        </div>
      </form>
    </div>
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || busy) return;
    pinned.current = true;
    const sent = await send(draft, {
      kind: 'page',
      label: context.title,
      activeLabContext: context
    });
    if (sent) setDraft((current) => (current === draft ? '' : current));
  }
}

const panel = css`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  .heading {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 1.6rem;
    padding: 5px 12px 5px 20px;
    min-height: 53px;
    flex-shrink: 0;
    border-bottom: 1px solid #e4e8ef;
  }
  .heading strong {
    flex: 1;
  }
  .heading svg {
    color: #416189;
  }
  .heading button,
  .thread button,
  .composer button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border: 0;
    cursor: pointer;
    font: inherit;
    font-weight: 550;
    min-width: 42px;
    min-height: 42px;
    border-radius: 10px;
    padding: 0 10px;
    font-size: 1.4rem;
    &:disabled {
      opacity: 0.4;
      cursor: default;
    }
    &:focus-visible {
      outline: 2px solid #418ceb;
      outline-offset: -2px;
    }
  }
  .heading button {
    background: transparent;
    color: #435367;
    @media (hover: hover) and (pointer: fine) {
      &:hover:not(:disabled) {
        background: #edf2f8;
        color: #192332;
      }
    }
  }
  .thread {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 20px;
    font-size: 1.5rem;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }
  .mine {
    margin: 0 0 20px auto;
    width: fit-content;
    max-width: 90%;
    padding: 10px 14px;
    border-radius: 18px 18px 4px 18px;
    background: #e4edfa;
  }
  .theirs {
    margin-bottom: 20px;
  }
  .thread button {
    white-space: normal;
    text-align: left;
    background: #fff;
    color: #192332;
    border: 1px solid #e0e5ee;
    @media (hover: hover) and (pointer: fine) {
      &:hover:not(:disabled) {
        background: #edf2f8;
      }
    }
  }
  form {
    margin: 12px;
    padding: 12px;
    border-radius: 18px;
    border: 1px solid #d1dae8;
    background: white;
    box-shadow: 0 2px 8px #14213b08;
  }
  form:focus-within {
    border-color: #79aaf0;
  }
  .attached {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 1.25rem;
    color: #536887;
    margin: 0 4px 10px;
  }
  .attached span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .composer {
    display: flex;
    align-items: flex-end;
    gap: 4px;
  }
  .composer textarea {
    font: inherit;
    font-size: 16px;
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    background: transparent;
    color: #192332;
    padding: 4px;
    resize: none;
  }
  .composer button {
    background: #235db4;
    color: white;
    border-radius: 50%;
  }
  @media (hover: hover) and (pointer: fine) {
    .composer button:hover:not(:disabled) {
      background: #16478f;
      color: white;
    }
  }
`;
