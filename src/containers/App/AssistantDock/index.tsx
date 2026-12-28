import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { css, keyframes } from '@emotion/css';
import { Color } from '~/constants/css';
import { APP_SHELL_FIXED_BOTTOM_OFFSET_STYLE } from '~/constants/appShell';
import {
  CHAT_ID_BASE_NUMBER,
  ZERO_TWINKLE_ID,
  CIEL_TWINKLE_ID,
  mb,
  returnMaxUploadSize
} from '~/constants/defaultValues';
import { getChatReaction } from '~/constants/chatReactions';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { isMobile } from '~/helpers';
import { uiScale } from '~/helpers/uiScale';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import AssistantFace from '~/components/AssistantFace';
import RichText from '~/components/Texts/RichText';
import SponsoredHelpCard from '~/containers/Chat/Message/MessageBody/SponsoredHelpCard';
import WandCard from '~/components/SponsoredHelp/WandCard';
import type {
  SponsoredHelpCardView,
  SponsoredHelpView
} from '~/helpers/sponsoredHelp';
import { latestThoughtLine } from '~/containers/Chat/Message/MessageBody/TextMessage/ThinkingIndicator';
import AgentSuggestions from '~/containers/Chat/Body/MessagesContainer/MessageInput/AgentSuggestions';
import { WEBSITE_AGENT_UI_ATTRIBUTE } from '~/helpers/websiteAgentPage';
import {
  aiVoiceSession,
  startAiVoiceCall,
  endAiVoiceCall,
  updateAiVoiceContext,
  AI_VOICE_RESUME_MICROPHONE
} from '~/helpers/aiVoiceCall';
import {
  useGuideSpotlightState,
  useWebsiteAgentOverlayActive
} from '../WebsiteAgentSpotlight';
import { EnergyChip, useDraggableWindow } from './frame';
import AssistantReplyView, {
  AssistantReplyNotice
} from './AssistantReplyView';
import { askIdeasFor } from './askIdeas';
import {
  attachAssistantConversationListeners,
  ensureAssistantReplyForSession,
  getAssistantTranscript,
  subscribeAssistantReplies
} from './conversationStore';
import {
  ASSISTANT_DOCK_NARROW_MAX_WIDTH,
  clearAssistantAskContext,
  clearAssistantDockWand,
  consumeAssistantAskContext,
  closeAssistantDock,
  openAssistantDock,
  getAssistantAskContext,
  getAssistantDockAskedFromItem,
  getAssistantDock,
  getAssistantDockMinimized,
  getAssistantDockTopic,
  getAssistantDockWand,
  getAssistantAccountEpoch,
  getAssistantDraft,
  notifyAssistantDockLayoutChanged,
  setAssistantDockDragging,
  setAssistantDockMinimized,
  setAssistantDraft,
  subscribeAssistantDockPosition,
  updateAssistantDockWandChannel,
  getAssistantWindowView,
  setAssistantWindowView,
  getAssistantScroll,
  setAssistantScroll,
  subscribeAssistantDock,
  type AssistantAskContext,
  type AssistantDockWandSession
} from './dockState';
import useAssistantConversation from './useAssistantConversation';
import AssistantModeBar from '../QuickAsk/AssistantModeBar';
import { useAssistantMode } from '../QuickAsk/assistantMode';
import { openQuickAsk } from '../QuickAsk/state';
import useUserPlace from '~/helpers/hooks/useUserPlace';

const WINDOW_WIDTH = 360;
const appear = keyframes`from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; }`;
const pulse = keyframes`0%,100% { opacity: .45; } 50% { opacity: 1; }`;

// One shell for both transports. Temporary overlays hide it without throwing
// away its input, position, transcript scroll or pending permission card.
export default function AssistantDock() {
  useEffect(() => attachAssistantConversationListeners(), []);
  const assistant = useSyncExternalStore(
    subscribeAssistantDock,
    getAssistantDock
  );
  const topicId = useSyncExternalStore(
    subscribeAssistantDock,
    getAssistantDockTopic
  );
  const askContext = useSyncExternalStore(
    subscribeAssistantDock,
    getAssistantAskContext
  );
  const askedFromItem = useSyncExternalStore(
    subscribeAssistantDock,
    getAssistantDockAskedFromItem
  );
  const wandSession = useSyncExternalStore(
    subscribeAssistantDock,
    getAssistantDockWand
  );
  const minimized = useSyncExternalStore(
    subscribeAssistantDock,
    getAssistantDockMinimized
  );
  const voice = useSyncExternalStore(
    aiVoiceSession.subscribe,
    aiVoiceSession.getSnapshot
  );
  const zeroChannelId = useChatContext((v) => v.state.zeroChannelId);
  const cielChannelId = useChatContext((v) => v.state.cielChannelId);
  const selectedChannelId = useChatContext((v) => v.state.selectedChannelId);
  const overlayActive = useWebsiteAgentOverlayActive();
  const modalOpen = useModalOpen(!!assistant);
  const location = useLocation();
  const channelId =
    Number(
      assistant === 'Ciel'
        ? cielChannelId
        : assistant === 'Zero'
          ? zeroChannelId
          : 0
    ) || Number(wandSession?.channelId || 0);
  const conversationOnScreen =
    location.pathname.startsWith('/chat') &&
    channelId > 0 &&
    Number(selectedChannelId) === channelId;
  const hidden =
    (overlayActive && voice.phase === 'text') ||
    (voice.phase === 'text' &&
      conversationOnScreen &&
      !modalOpen &&
      !askContext &&
      !askedFromItem &&
      !wandSession);
  useUserPlace(
    assistant === 'Ciel'
      ? { kind: 'chat-companion', targetId: 'ciel', state: 'active' }
      : assistant === 'Zero'
        ? { kind: 'chat-companion', targetId: 'zero', state: 'active' }
        : null,
    {
      active: Boolean(
        assistant && (channelId || wandSession) && !minimized && !hidden
      ),
      priority: 10
    }
  );
  if (!assistant || (!channelId && !wandSession)) return null;
  return createPortal(
    <DockWindow
      assistant={assistant}
      channelId={channelId}
      topicId={topicId}
      askContext={askContext}
      wandSession={wandSession}
      minimized={minimized}
      hidden={hidden}
      compact={overlayActive}
    />,
    document.body
  );
}

export function DockWindow({
  assistant,
  channelId,
  topicId,
  askContext,
  wandSession = null,
  minimized = false,
  hidden = false,
  compact = false
}: {
  assistant: 'Zero' | 'Ciel';
  channelId: number;
  topicId: number;
  askContext: AssistantAskContext | null;
  wandSession?: AssistantDockWandSession | null;
  minimized?: boolean;
  hidden?: boolean;
  compact?: boolean;
}) {
  const navigate = useNavigate();
  const [phone] = useState(() => isMobile(navigator));
  const isNarrow = useNarrowViewport();
  const guideSpotlight = useGuideSpotlightState();
  const { position, setPosition, dragging, viewport, windowRef, handleStart } =
    useDraggableWindow(
      getAssistantWindowView().position || {
        x: Math.max(
          8,
          window.innerWidth -
            Math.min(WINDOW_WIDTH * uiScale(), window.innerWidth - 16) -
            8
        ),
        y: phone ? 8 : 70 * uiScale()
      }
    );
  const [expanded, setExpanded] = useState(
    getAssistantWindowView().expanded ?? !phone
  );
  const showExpanded = expanded && !compact;
  const text = useSyncExternalStore(subscribeAssistantDock, () =>
    getAssistantDraft(assistant, topicId)
  );
  const voice = useSyncExternalStore(
    aiVoiceSession.subscribe,
    aiVoiceSession.getSnapshot
  );
  const transcript = useSyncExternalStore(subscribeAssistantReplies, () =>
    getAssistantTranscript(channelId, topicId)
  );
  const { reply, replying, sending, send, sendPhoto, sendError } =
    useAssistantConversation({ assistantName: assistant, channelId, topicId });
  const fileUploadLvl = useKeyContext((v) => v.myState.fileUploadLvl);
  const { mode: assistantMode, saveMode } = useAssistantMode();
  // set while this box itself switches, so the watcher below stays out
  const selfModeSwitchRef = useRef(false);
  const [modeSwitching, setModeSwitching] = useState(false);
  const [modeError, setModeError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  // A photo to send with the next message (the window's photo button).
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState('');
  useEffect(() => {
    setPhoto(null);
    setPhotoError('');
  }, [assistant, topicId]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const followBottom = useRef(true);
  const [voiceQueued, setVoiceQueued] = useState(false);
  const [contextError, setContextError] = useState('');
  const [contextSending, setContextSending] = useState(false);
  const contextRevision = useRef(0);
  const contextResumeMuted = useRef<boolean | null>(null);
  const sharedContext = useRef<AssistantAskContext | null | undefined>(
    undefined
  );
  const active = voice.phase !== 'text';
  const sameCall = voice.channelId === channelId && voice.topicId === topicId;
  const connected = voice.phase === 'voice' && sameCall;
  const transitioning =
    voice.phase === 'connecting' || voice.phase === 'ending';
  const askIdeas = askIdeasFor(askContext);
  const awaitingAnswer =
    !!reply?.card &&
    (!reply.card.status ||
      ['pending', 'processing'].includes(reply.card.status)) &&
    !reply.card.answer;
  const status =
    voice.phase === 'connecting'
      ? `Connecting to ${voice.assistant || assistant}…`
      : voice.phase === 'ending'
        ? 'Microphone off · finishing voice'
        : voice.phase === 'voice'
          ? `${voice.assistant || assistant} · ${voice.microphonePaused ? 'Microphone paused' : voice.muted ? 'Microphone muted' : voice.speaking ? 'Speaking' : 'Listening'}`
          : voiceQueued
            ? 'Voice starts after this reply or choice'
            : replying
              ? expanded
                ? `${assistant} is working on it…`
                : latestThoughtLine(reply?.thoughts || '') ||
                  `${assistant} is working on it…`
              : reply?.text
                ? plainPreview(reply.text)
                : reply?.reaction
                  ? `${assistant} reacted ${getChatReaction(reply.reaction)?.fallback || ''}`.trim()
                  : `Talk to ${assistant} here`;

  useLayoutEffect(() => {
    const node = scrollRef.current;
    const saved = getAssistantScroll(assistant, topicId);
    followBottom.current = saved?.pinned ?? true;
    if (node)
      node.scrollTop = followBottom.current
        ? node.scrollHeight
        : saved?.top || 0;
  }, [assistant, topicId, showExpanded]);
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (node && followBottom.current) node.scrollTop = node.scrollHeight;
  }, [transcript, reply?.text, reply?.thoughts]);
  const draggingRef = useRef(dragging);
  draggingRef.current = dragging;
  useEffect(() => {
    setAssistantWindowView({ position, expanded });
  }, [position, expanded]);
  useEffect(() => {
    setAssistantDockDragging(dragging);
    return () => {
      setAssistantDockDragging(false);
    };
  }, [dragging]);
  useEffect(() => {
    return subscribeAssistantDockPosition((nextPosition) => {
      if (draggingRef.current) return;
      setPosition(nextPosition);
    });
  }, [setPosition]);
  useLayoutEffect(() => {
    if (!dragging) notifyAssistantDockLayoutChanged();
  }, [
    dragging,
    position.x,
    position.y,
    minimized,
    hidden,
    showExpanded,
    isNarrow
  ]);
  useEffect(() => {
    return () => notifyAssistantDockLayoutChanged();
  }, []);
  // The member switched to Temporary somewhere else (the Home box, the
  // header): this box follows, as a fresh temporary conversation keeping
  // what they pressed Ask on. A live voice call stays until it ends.
  const prevAssistantModeRef = useRef(assistantMode);
  // a switch made during a voice call waits for the call to end
  const pendingTemporaryRef = useRef(false);
  useEffect(() => {
    const changed = prevAssistantModeRef.current !== assistantMode;
    prevAssistantModeRef.current = assistantMode;
    if (assistantMode !== 'temporary') {
      pendingTemporaryRef.current = false;
      return;
    }
    if (!changed && !pendingTemporaryRef.current) return;
    if (selfModeSwitchRef.current) return;
    if (active) {
      pendingTemporaryRef.current = true;
      return;
    }
    pendingTemporaryRef.current = false;
    closeAssistantDock();
    openQuickAsk({ agent: assistant, context: askContext });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistantMode, active]);
  useEffect(() => {
    setVoiceQueued(false);
    setContextError('');
  }, [assistant, topicId]);
  useEffect(() => {
    if (!askContext) return;
    setExpanded(true);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => window.clearTimeout(timer);
  }, [askContext]);
  useEffect(() => {
    if (!wandSession) return;
    setExpanded(true);
  }, [wandSession]);
  // The attachment follows speech too. Pause the microphone until the server
  // has verified it; typing the next message never races ahead of that context.
  useEffect(() => {
    if (!connected) {
      sharedContext.current = undefined;
      contextResumeMuted.current = null;
      setContextSending(false);
      setContextError('');
      return;
    }
    if (sharedContext.current === askContext) return;
    const revision = ++contextRevision.current;
    contextResumeMuted.current ??= aiVoiceSession.getSnapshot().muted;
    aiVoiceSession.setMuted(true);
    setContextSending(true);
    setContextError('');
    void updateAiVoiceContext(askContext)
      .then(() => {
        if (
          revision !== contextRevision.current ||
          !aiVoiceSession.matches(voice.callId || undefined)
        )
          return;
        sharedContext.current = askContext;
        aiVoiceSession.setMuted(contextResumeMuted.current ?? true);
        contextResumeMuted.current = null;
      })
      .catch((error) => {
        if (revision === contextRevision.current)
          setContextError(error.message);
      })
      .finally(() => {
        if (revision === contextRevision.current) setContextSending(false);
      });
    return () => {
      contextRevision.current = revision + 1;
    };
  }, [askContext, connected, voice.callId]);
  useEffect(() => {
    if (!voiceQueued || replying || awaitingAnswer || sending || active) return;
    setVoiceQueued(false);
    void startAiVoiceCall(channelId, topicId, {
      assistant,
      askedAbout: askContext,
      continuation: true
    }).catch(() => {});
  }, [
    voiceQueued,
    replying,
    awaitingAnswer,
    sending,
    active,
    channelId,
    topicId,
    assistant,
    askContext
  ]);

  if (minimized && !hidden) {
    const accent = assistant === 'Ciel' ? '#F3677B' : '#418CEB';
    const peekAtTop = guideSpotlight.active && guideSpotlight.targetNearBottom;
    const pillSubtitle = formatAssistantPeekSubtitle({
      voicePhase: voice.phase,
      voiceSpeaking: voice.speaking,
      replyText: reply?.text,
      replying,
      guideSpotlightActive: guideSpotlight.active,
      guideTargetLabel: guideSpotlight.targetLabel
    });
    return (
      <button
        {...{ [WEBSITE_AGENT_UI_ATTRIBUTE]: '' }}
        type="button"
        data-assistant-peek-pill="dock"
        aria-label={`Open ${assistant} companion`}
        onClick={() => setAssistantDockMinimized(false)}
        className={css`
          position: fixed;
          z-index: ${active && compact ? 2147483003 : 2147482999};
          right: ${peekAtTop ? '10px' : '12px'};
          ${peekAtTop
            ? 'top: 8px;'
            : isNarrow
              ? `bottom: calc(${APP_SHELL_FIXED_BOTTOM_OFFSET_STYLE} + 12px);`
              : 'bottom: 16px;'}
          display: inline-flex;
          align-items: center;
          gap: ${peekAtTop ? '0.55rem' : '0.7rem'};
          max-width: ${peekAtTop ? 'calc(100vw - 130px)' : 'calc(100vw - 24px)'};
          padding: ${peekAtTop ? '0.35rem 1rem 0.35rem 0.45rem' : '0.6rem 1.2rem 0.6rem 0.7rem'};
          border-radius: 999px;
          border: 1.5px solid ${accent};
          background: #ffffff;
          color: #1f2937;
          box-shadow: 0 4px 16px rgba(15, 23, 42, 0.14);
          cursor: pointer;
          font-family: inherit;
          &:focus-visible {
            outline: 2px solid ${accent};
            outline-offset: 2px;
          }
        `}
      >
        <AssistantFace assistant={assistant} size={peekAtTop ? '2.6rem' : '3.2rem'} />
        <span
          className={css`
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            min-width: 0;
            text-align: left;
          `}
        >
          <span
            className={css`
              font-size: ${peekAtTop ? '1.2rem' : '1.3rem'};
              font-weight: 800;
              color: ${accent};
              line-height: 1.15;
            `}
          >
            {assistant}
          </span>
          {!peekAtTop ? (
            <span
              className={css`
                font-size: 1.15rem;
                font-weight: 600;
                color: #4b5563;
                max-width: 18rem;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
              `}
            >
              {pillSubtitle}
            </span>
          ) : null}
        </span>
        <Icon
          icon={peekAtTop ? 'chevron-down' : 'chevron-up'}
          style={{ color: accent, fontSize: '1.1rem' }}
        />
      </button>
    );
  }

  return (
    <div
      {...{ [WEBSITE_AGENT_UI_ATTRIBUTE]: '' }}
      data-assistant-dock="true"
      ref={windowRef}
      role="dialog"
      aria-label={`Chat with ${assistant}`}
      onPointerDown={isNarrow ? undefined : handleStart}
      style={
        isNarrow
          ? { display: hidden ? 'none' : 'flex' }
          : {
              top: position.y,
              left: position.x,
              display: hidden ? 'none' : 'flex'
            }
      }
      className={css`
        position: fixed;
        z-index: ${active && compact ? 2147483003 : 2147482999};
        width: calc(${WINDOW_WIDTH} * var(--px));
        max-width: calc(100vw - 16px);
        max-height: ${Math.max(100, viewport.top + viewport.height - position.y - 16)}px;
        flex-direction: column;
        background: #f5f7fa;
        border: 1px solid var(--ui-border);
        border-radius: 12px;
        box-shadow: 0 4px 18px rgba(0, 0, 0, 0.16);
        overflow: hidden;
        animation: ${appear} 0.2s ease-out;
        ${isNarrow
          ? `
          left: 8px;
          right: 8px;
          width: auto;
          max-width: none;
          bottom: calc(${APP_SHELL_FIXED_BOTTOM_OFFSET_STYLE} + 8px);
          max-height: calc(100dvh - ${APP_SHELL_FIXED_BOTTOM_OFFSET_STYLE} - 24px);
        `
          : ''}
        @media (prefers-reduced-motion: reduce) {
          animation: none;
        }
        button:focus-visible {
          outline: 2px solid ${Color.logoBlue()};
          outline-offset: -3px;
        }
      `}
    >
      <div
        className={`${isNarrow ? '' : 'draggable-area'} ${css`
          display: flex;
          align-items: stretch;
          height: calc(${phone && isNarrow ? 60 : 76} * var(--px));
          flex-shrink: 0;
          touch-action: ${isNarrow ? 'auto' : 'none'};
          cursor: ${isNarrow ? 'default' : 'move'};
          user-select: none;
        `}`}
      >
        <div
          className={css`
            display: flex;
            align-items: center;
            padding-left: 0.8rem;
          `}
        >
          <AssistantFace
            assistant={assistant}
            size={phone ? '4.4rem' : '5.4rem'}
          />
        </div>
        <button
          type="button"
          disabled={compact}
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={showExpanded}
          className={css`
            flex: 1;
            min-width: 0;
            border: none;
            background: none;
            padding: 0 0.8rem;
            text-align: left;
            cursor: inherit;
            display: flex;
            flex-direction: column;
            justify-content: center;
            gap: 0.3rem;
          `}
        >
          <span
            className={css`
              font-size: 1.45rem;
              font-weight: 700;
              color: ${Color.logoBlue()};
            `}
          >
            {assistant}{' '}
            <Icon
              icon={expanded ? 'chevron-up' : 'chevron-down'}
              style={{ fontSize: '1rem', marginLeft: '.4rem' }}
            />
          </span>
          <span
            aria-live="polite"
            className={css`
              font-size: 1.2rem;
              color: ${Color.darkGray()};
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
              max-width: 100%;
            `}
          >
            {voice.phase === 'voice' && (
              <span
                className={css`
                  display: inline-block;
                  width: 0.6rem;
                  height: 0.6rem;
                  margin-right: 0.5rem;
                  border-radius: 50%;
                  background: ${voice.muted ? '#8b93a0' : '#259366'};
                  animation: ${voice.speaking ? `${pulse} 1s infinite` : 'none'};
                  @media (prefers-reduced-motion: reduce) {
                    animation: none;
                  }
                `}
              />
            )}
            {status}
          </span>
        </button>
        <div className={css`display: flex; align-items: center;`}>
          <EnergyChip />
        </div>
        <button
          type="button"
          data-no-drag=""
          aria-label={`Minimize ${assistant} window`}
          title="Minimize to pill"
          onClick={() => setAssistantDockMinimized(true)}
          className={css`
            width: 32px;
            flex-shrink: 0;
            border: none;
            border-left: 1px solid var(--ui-border);
            background: none;
            color: ${Color.darkGray()};
            font-size: 1.35rem;
            cursor: pointer;
            &:hover {
              background: ${Color.logoBlue(0.08)};
              color: ${Color.logoBlue()};
            }
          `}
        >
          <Icon icon="chevron-down" />
        </button>
        <div
          data-no-drag=""
          className={css`
            display: flex;
            flex-direction: column;
            width: 34px;
            flex-shrink: 0;
            border-left: 1px solid var(--ui-border);
          `}
        >
          <button
            type="button"
            className={windowButtonClass}
            aria-label={
              active
                ? 'Minimize conversation'
                : `Close the chat with ${assistant}`
            }
            onClick={() =>
              active ? setAssistantDockMinimized(true) : closeAssistantDock()
            }
          >
            <Icon icon={active ? 'minus' : 'times'} />
          </button>
          <button
            type="button"
            className={windowButtonClass}
            aria-label={`Open the full chat with ${assistant}`}
            disabled={!channelId}
            onClick={() => {
              if (!channelId) return;
              if (active) setExpanded(false);
              else closeAssistantDock();
              navigate(
                `/chat/${Number(CHAT_ID_BASE_NUMBER) + channelId}${topicId ? `/topic/${topicId}` : ''}`
              );
            }}
          >
            <Icon icon="comments" />
          </button>
        </div>
      </div>
      <AssistantModeBar
        assistant={assistant}
        mode="saved"
        busy={modeSwitching || active || replying || sending}
        onChange={handleSwitchToTemporary}
      />
      {modeError && (
        <div role="alert" className={noticeClass}>
          {modeError}
        </div>
      )}
      <div
        data-no-drag=""
        className={css`
          display: flex;
          gap: 0.5rem;
          padding: 0.6rem 0.9rem 0.8rem;
          flex-shrink: 0;
        `}
      >
        <div
          role="group"
          aria-label="Conversation mode"
          className={css`
            display: flex;
            flex: 1;
            padding: 3px;
            border: 1px solid var(--ui-border);
            border-radius: 9px;
            background: #e8edf3;
          `}
        >
          <button
            type="button"
            className={modeButtonClass}
            aria-pressed={!active && !voiceQueued}
            onClick={handleText}
          >
            <Icon icon="comment" /> Text
          </button>
          <button
            type="button"
            className={modeButtonClass}
            aria-pressed={active || voiceQueued}
            disabled={active}
            onClick={handleVoice}
          >
            <Icon
              icon={transitioning || voiceQueued ? 'spinner' : 'phone-volume'}
              spin={transitioning || voiceQueued}
            />{' '}
            {voice.phase === 'connecting'
              ? 'Connecting'
              : voice.phase === 'ending'
                ? 'Finishing'
                : 'Voice'}
          </button>
        </div>
        {connected && (
          <button
            type="button"
            className={controlButtonClass}
            disabled={contextSending || !!contextError}
            aria-label={voice.muted ? 'Unmute microphone' : 'Mute microphone'}
            aria-pressed={voice.muted}
            onClick={() => aiVoiceSession.setMuted(!voice.muted)}
          >
            <Icon icon={voice.muted ? 'microphone-slash' : 'microphone'} />
          </button>
        )}
        {active && (
          <button
            type="button"
            className={controlButtonClass}
            aria-label="End voice and return to text"
            onClick={handleText}
          >
            <Icon icon="phone-slash" />
          </button>
        )}
      </div>
      {connected && voice.microphonePaused && (
        <div className={noticeClass}>
          <button
            type="button"
            className={linkButtonClass}
            onClick={() =>
              window.dispatchEvent(new Event(AI_VOICE_RESUME_MICROPHONE))
            }
          >
            Resume microphone
          </button>{' '}
          · You can keep typing.
        </div>
      )}
      {(voice.error || contextError || sendError) && (
        <div role="alert" className={noticeClass}>
          {contextError || sendError || voice.error}
        </div>
      )}
      {voice.phase === 'ending' && (
        <div role="status" className={noticeClass}>
          Microphone off. Saving the conversation and finishing any current
          action. Voice Energy use ends when the call closes.
          <button
            type="button"
            className={linkButtonClass}
            onClick={() => {
              void endAiVoiceCall(false).catch(() => {});
            }}
          >
            End now and cancel pending work
          </button>
        </div>
      )}
      {active && !sameCall && (
        <div className={noticeClass}>
          Voice is with {voice.assistant} in another conversation.{' '}
          <button
            type="button"
            className={linkButtonClass}
            onClick={() =>
              voice.assistant &&
              openAssistantDock(voice.assistant, undefined, voice.topicId)
            }
          >
            Return to call
          </button>
        </div>
      )}
      {showExpanded && (
        <div
          className={css`
            display: flex;
            flex-direction: column;
            gap: 0.7rem;
            padding: 0 0.9rem 0.9rem;
            min-height: 0;
            overflow-y: auto;
          `}
        >
          {wandSession ? (
            <DockWandCardHost
              key={wandSession.nonce}
              session={wandSession}
              channelId={channelId}
              onSessionStarted={(sessionMessageId, resolvedChannelId) => {
                const targetChannel = resolvedChannelId || channelId;
                if (targetChannel > 0) {
                  updateAssistantDockWandChannel(targetChannel);
                  ensureAssistantReplyForSession(targetChannel, sessionMessageId, 0);
                }
              }}
            />
          ) : null}
          {(reply || transcript.some((line) => line.content || line.notice)) && (
            <div
              ref={scrollRef}
              onScroll={(event) => {
                const node = event.currentTarget;
                followBottom.current =
                  node.scrollHeight - node.clientHeight - node.scrollTop < 40;
                setAssistantScroll(assistant, topicId, {
                  top: node.scrollTop,
                  pinned: followBottom.current
                });
              }}
              aria-label="Conversation"
              className={css`
                padding: 0.9rem 1rem;
                background: #fff;
                border: 1px solid var(--ui-border);
                border-radius: 8px;
                font-size: 1.4rem;
                overflow-y: auto;
                max-height: 38vh;
                flex-shrink: 1;
                min-height: 70px;
              `}
            >
              {transcript
                .filter(
                  (line) => (line.content || line.notice) && line.id !== reply?.messageId
                )
                .map((line) => (
                  <div
                    key={line.id}
                    className={css`
                      margin-bottom: 1rem;
                    `}
                  >
                    {line.content && line.notice !== 'declined' && (
                      <>
                        <div
                          className={css`
                            font-size: 1.1rem;
                            color: ${Color.darkGray()};
                            font-weight: 600;
                            margin-bottom: 0.3rem;
                          `}
                        >
                          {[ZERO_TWINKLE_ID, CIEL_TWINKLE_ID]
                            .map(Number)
                            .includes(line.userId)
                            ? assistant
                            : 'You'}
                        </div>
                        <RichText
                          contentType="chat"
                          contentId={`assistant-transcript-${line.id}`}
                          maxLines={12}
                        >
                          {line.content}
                        </RichText>
                      </>
                    )}
                    {line.notice && (
                      <AssistantReplyNotice
                        assistant={assistant}
                        notice={line.notice}
                      />
                    )}
                  </div>
                ))}
              {reply && (
                <AssistantReplyView
                  key={assistant + channelId + '-' + topicId}
                  assistant={assistant}
                  reply={reply}
                  channelId={channelId}
                  topicId={topicId}
                  contentKey="assistant-dock"
                  maxLines={12}
                  compactThinking
                  onAnswer={(answer) => {
                    void handleSend(answer);
                  }}
                />
              )}
            </div>
          )}
          {!replying &&
          !text.trim() &&
          !active &&
          (askIdeas.length || reply?.suggestions?.length) ? (
            <AgentSuggestions
              ideas={askIdeas.length ? askIdeas : reply?.suggestions || []}
              onPick={(idea) => {
                void handleSend(idea);
              }}
            />
          ) : null}
          {askContext && (
            <div
              className={css`
                display: flex;
                align-items: center;
                gap: 0.6rem;
                padding: 0.5rem 0.7rem;
                border-radius: 8px;
                background: ${Color.logoBlue(0.08)};
                font-size: 1.25rem;
                color: ${Color.darkerGray()};
              `}
            >
              <Icon
                icon={contextSending ? 'spinner' : 'paperclip'}
                spin={contextSending}
              />
              <span
                className={css`
                  flex: 1;
                  min-width: 0;
                  overflow: hidden;
                  text-overflow: ellipsis;
                  white-space: nowrap;
                `}
              >
                About {askContext.label}
              </span>
              <button
                type="button"
                aria-label="Don’t attach this"
                className={windowButtonClass}
                style={{ flex: '0 0 auto', padding: '.3rem' }}
                onClick={clearAssistantAskContext}
              >
                <Icon icon="times" />
              </button>
            </div>
          )}
          {(photo || photoError) && (
            <div
              className={css`
                display: flex;
                align-items: center;
                gap: 0.6rem;
                flex-shrink: 0;
                padding: 0.5rem 0.7rem;
                border-radius: 8px;
                background: ${Color.logoBlue(0.08)};
                font-size: 1.25rem;
                color: ${photoError ? Color.rose() : Color.darkerGray()};
              `}
            >
              <Icon icon={photoError ? 'exclamation-triangle' : 'image'} />
              <span
                className={css`
                  flex: 1;
                  min-width: 0;
                  overflow: hidden;
                  text-overflow: ellipsis;
                  white-space: nowrap;
                `}
              >
                {photoError || photo?.name}
              </span>
              <button
                type="button"
                aria-label={photoError ? 'Dismiss' : 'Don’t send this photo'}
                className={windowButtonClass}
                style={{ flex: '0 0 auto', padding: '.3rem' }}
                onClick={() => {
                  setPhoto(null);
                  setPhotoError('');
                }}
              >
                <Icon icon="times" />
              </button>
            </div>
          )}
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0] || null;
              event.target.value = '';
              if (!file) return;
              if (!file.type.startsWith('image/')) {
                setPhoto(null);
                setPhotoError('Choose a photo or picture.');
                return;
              }
              const maxSize = returnMaxUploadSize(fileUploadLvl);
              if (file.size > maxSize) {
                setPhoto(null);
                setPhotoError(
                  `This photo is bigger than ${Math.floor(maxSize / mb)} MB.`
                );
                return;
              }
              setPhotoError('');
              setPhoto(file);
              inputRef.current?.focus();
            }}
          />
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleSend();
            }}
            className={css`
              display: flex;
              gap: 0.6rem;
              flex-shrink: 0;
            `}
          >
            {!connected && !askContext && (
              <button
                type="button"
                aria-label={`Send ${assistant} a photo`}
                title="Send a photo"
                disabled={sending || replying || transitioning || active}
                onClick={() => photoInputRef.current?.click()}
                className={css`
                  flex: 0 0 auto;
                  border: 1px solid ${Color.logoBlue(0.3)};
                  border-radius: 9px;
                  background: #fff;
                  color: ${Color.logoBlue()};
                  padding: 0 0.9rem;
                  font-size: 1.4rem;
                  cursor: pointer;
                  &:disabled {
                    opacity: 0.45;
                    cursor: default;
                  }
                `}
              >
                <Icon icon="image" />
              </button>
            )}
            <input
              ref={inputRef}
              value={text}
              onChange={(event) =>
                setAssistantDraft(assistant, topicId, event.target.value)
              }
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  event.stopPropagation();
                  setExpanded(false);
                }
              }}
              placeholder={
                connected
                  ? `Type while you talk to ${assistant}`
                  : askContext
                    ? `Ask ${assistant} about this`
                    : `Reply to ${assistant}`
              }
              aria-label={`Message ${assistant}`}
              maxLength={2000}
              className={css`
                flex: 1;
                min-width: 0;
                padding: 0.8rem 1rem;
                font-size: 1.4rem;
                border: 1px solid ${Color.logoBlue(0.3)};
                border-radius: 9px;
                background: #fff;
                outline: none;
                &:focus {
                  border-color: ${Color.logoBlue(0.6)};
                  box-shadow: 0 0 0 3px ${Color.logoBlue(0.12)};
                }
              `}
            />
            <button
              aria-busy={sending}
              type="submit"
              disabled={
                (!text.trim() && !askContext && !photo) ||
                sending ||
                replying ||
                transitioning ||
                contextSending ||
                !!contextError ||
                (active && !sameCall)
              }
              className={css`
                border: none;
                border-radius: 9px;
                padding: 0.7rem 1rem;
                font-size: 1.3rem;
                font-weight: 700;
                color: #fff;
                background: ${Color.logoBlue()};
                cursor: pointer;
                &:disabled {
                  opacity: 0.45;
                  cursor: default;
                }
              `}
            >
              {sending ? <Icon icon="spinner" spin /> : 'Send'}
            </button>
          </form>
        </div>
      )}
    </div>
  );

  async function handleSend(content?: string) {
    const epoch = getAssistantAccountEpoch();
    const sentContext = askContext;
    const sentText = content ?? text;
    if (photo && content === undefined && !sentContext) {
      const sentPhoto = photo;
      if (await sendPhoto(sentPhoto, sentText)) {
        if (epoch !== getAssistantAccountEpoch()) return;
        setPhoto((current) => (current === sentPhoto ? null : current));
        if (getAssistantDraft(assistant, topicId) === text)
          setAssistantDraft(assistant, topicId, '');
      }
      return;
    }
    if (await send(sentText, sentContext)) {
      if (epoch !== getAssistantAccountEpoch()) return;
      if (getAssistantDraft(assistant, topicId) === text)
        setAssistantDraft(assistant, topicId, '');
      consumeAssistantAskContext(assistant, topicId, sentContext);
    }
  }
  // Saved -> Temporary: the account's choice changes and this box becomes a
  // fresh temporary conversation, keeping what they pressed Ask on.
  async function handleSwitchToTemporary() {
    if (modeSwitching || active) return;
    setModeSwitching(true);
    setModeError('');
    selfModeSwitchRef.current = true;
    try {
      const sentContext = askContext;
      if (!(await saveMode('temporary'))) throw new Error('mode');
      closeAssistantDock();
      openQuickAsk({ agent: assistant, context: sentContext });
    } catch {
      selfModeSwitchRef.current = false;
      setModeError('Couldn’t switch to Temporary. Try again.');
    } finally {
      setModeSwitching(false);
    }
  }
  function handleText() {
    setVoiceQueued(false);
    if (active) void endAiVoiceCall().catch(() => {});
    setExpanded(true);
  }
  function handleVoice() {
    setExpanded(true);
    if (replying || awaitingAnswer || sending) {
      setVoiceQueued(true);
      return;
    }
    void startAiVoiceCall(channelId, topicId, {
      assistant,
      askedAbout: askContext,
      continuation: true
    }).catch(() => {});
  }
}

function useNarrowViewport() {
  const [narrow, setNarrow] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.innerWidth <= ASSISTANT_DOCK_NARROW_MAX_WIDTH
  );
  useEffect(() => {
    const update = () =>
      setNarrow(window.innerWidth <= ASSISTANT_DOCK_NARROW_MAX_WIDTH);
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return narrow;
}

function DockWandCardHost({
  session,
  channelId,
  onSessionStarted
}: {
  session: AssistantDockWandSession;
  channelId: number;
  onSessionStarted: (sessionMessageId: number, resolvedChannelId?: number) => void;
}) {
  const loadSponsoredHelp = useAppContext(
    (v) => v.requestHelpers.loadSponsoredHelp
  );
  const loadSponsoredHelpCard = useAppContext(
    (v) => v.requestHelpers.loadSponsoredHelpCard
  );
  const [request, setRequest] = useState<SponsoredHelpView | null>(
    session.kind === 'request' && session.initialRequest
      ? (session.initialRequest as SponsoredHelpView)
      : null
  );
  const [card, setCard] = useState<SponsoredHelpCardView | null>(
    session.kind === 'card' && session.initialCard
      ? (session.initialCard as SponsoredHelpCardView)
      : null
  );
  const [loadFailed, setLoadFailed] = useState(false);
  // Prevent a slow mount refetch from clobbering state after the member taps
  // Let's go! / Not now / Tweak on an immediately-rendered initial card.
  const userActedRef = useRef(false);

  const deriveChannelFromPath = (assistantPathId?: number) => {
    const pathNum = Number(assistantPathId || 0);
    return pathNum > Number(CHAT_ID_BASE_NUMBER)
      ? pathNum - Number(CHAT_ID_BASE_NUMBER)
      : 0;
  };

  useEffect(() => {
    let cancelled = false;
    userActedRef.current = false;
    setLoadFailed(false);
    // Always fetch the full recipient view on mount unless we already have a
    // verified full recipient snapshot (`planHash`/steps for awaiting_confirm,
    // or full recipient card view). `userActedRef` still prevents a slow mount
    // refetch from overwriting a quick confirm/decline tap.
    const initReq = session.initialRequest as SponsoredHelpView | undefined;
    const initReqStatus = String(initReq?.status || '');
    const hasFullRequest =
      !!initReq &&
      initReqStatus !== 'sent' &&
      initReqStatus !== 'planning' &&
      (initReqStatus !== 'awaiting_confirm' ||
        (!!initReq.planHash && Array.isArray(initReq.steps)));
    const needsRequestFetch =
      session.kind === 'request' && !!session.requestId && !hasFullRequest;

    const initCard = session.initialCard as SponsoredHelpCardView | undefined;
    const hasFullCard =
      !!initCard &&
      initCard.viewer === 'recipient' &&
      Array.isArray(initCard.objectives) &&
      initCard.objectives.every(
        (obj) =>
          obj.status !== 'sent' &&
          obj.status !== 'planning' &&
          (obj.status !== 'awaiting_confirm' ||
            (!!obj.planHash && Array.isArray(obj.steps)))
      );
    const needsCardFetch =
      session.kind === 'card' && !!session.cardId && !hasFullCard;

    if (needsRequestFetch && session.requestId) {
      Promise.resolve(loadSponsoredHelp(session.requestId))
        .then((data: any) => {
          if (cancelled || userActedRef.current) return;
          if (data?.request) {
            setRequest(data.request);
            const derived = deriveChannelFromPath(data.request.assistantPathId);
            if (derived > 0) updateAssistantDockWandChannel(derived);
          } else if (!session.initialRequest) {
            setLoadFailed(true);
          }
        })
        .catch(() => {
          if (!cancelled && !userActedRef.current && !session.initialRequest) {
            setLoadFailed(true);
          }
        });
    } else if (needsCardFetch && session.cardId) {
      Promise.resolve(loadSponsoredHelpCard(session.cardId))
        .then((data: any) => {
          if (cancelled || userActedRef.current) return;
          if (data?.card) {
            setCard(data.card);
            const derived = deriveChannelFromPath(data.card.assistantPathId);
            if (derived > 0) updateAssistantDockWandChannel(derived);
          } else if (!session.initialCard) {
            setLoadFailed(true);
          }
        })
        .catch(() => {
          if (!cancelled && !userActedRef.current && !session.initialCard) {
            setLoadFailed(true);
          }
        });
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.kind, session.requestId, session.cardId, session.nonce]);

  if (session.kind === 'request') {
    if (!request) {
      if (loadFailed) return null;
      return (
        <div
          className={css`
            background: #ffffff;
            border: 1px solid #d9e2ec;
            border-radius: 14px;
            padding: 1.2rem;
          `}
        >
          <Loading style={{ height: '3.6rem' }} />
        </div>
      );
    }
    return (
      <SponsoredHelpCard
        request={request}
        variant="assistant"
        inDock
        onUserAction={() => {
          userActedRef.current = true;
        }}
        onDismissDockCard={clearAssistantDockWand}
        onSessionStarted={(updated, sessionMessageId) => {
          const derived =
            deriveChannelFromPath(updated?.assistantPathId) || channelId;
          onSessionStarted(sessionMessageId, derived);
        }}
      />
    );
  }

  if (!card) {
    if (loadFailed) return null;
    return (
      <div
        className={css`
          background: #ffffff;
          border: 1px solid #d9e2ec;
          border-radius: 14px;
          padding: 1.2rem;
        `}
      >
        <Loading style={{ height: '3.6rem' }} />
      </div>
    );
  }
  return (
    <WandCard
      card={card}
      place="assistant"
      inDock
      onUserAction={() => {
        userActedRef.current = true;
      }}
      onDismissDockCard={clearAssistantDockWand}
      onSessionStarted={(sessionMessageId, assistantPathId) => {
        const derived = deriveChannelFromPath(assistantPathId) || channelId;
        onSessionStarted(sessionMessageId, derived);
      }}
    />
  );
}

export function formatAssistantPeekSubtitle({
  voicePhase,
  voiceSpeaking,
  replyText,
  replying,
  guideSpotlightActive,
  guideTargetLabel
}: {
  voicePhase?: string;
  voiceSpeaking?: boolean;
  replyText?: string;
  replying?: boolean;
  guideSpotlightActive?: boolean;
  guideTargetLabel?: string;
}) {
  if (voicePhase === 'voice') {
    return voiceSpeaking ? 'Speaking' : 'Listening';
  }
  const preview = replyText ? plainPreview(replyText) : '';
  if (preview) return preview;
  if (replying) return 'Working on it…';
  if (guideSpotlightActive && guideTargetLabel) {
    return `Tap ${guideTargetLabel}`;
  }
  return 'Tap to open';
}

function plainPreview(text: string) {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
function useModalOpen(enabled: boolean) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const root = document.getElementById('modal');
    const check = () =>
      setOpen(!!document.querySelector('[aria-modal="true"]'));
    check();
    if (!root) return;
    const observer = new MutationObserver(check);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [enabled]);
  return open;
}
const windowButtonClass = css`
  flex: 1;
  border: none;
  background: none;
  color: ${Color.darkGray()};
  font-size: 1.4rem;
  cursor: pointer;
  &:hover {
    background: ${Color.logoBlue(0.08)};
    color: ${Color.logoBlue()};
  }
`;
const modeButtonClass = css`
  flex: 1;
  border: none;
  border-radius: 6px;
  background: transparent;
  padding: 0.6rem 0.7rem;
  font-size: 1.25rem;
  font-weight: 650;
  color: #536278;
  cursor: pointer;
  &[aria-pressed='true'] {
    background: #fff;
    color: ${Color.logoBlue()};
    box-shadow: 0 1px 3px #0002;
  }
  &:disabled {
    cursor: default;
  }
  svg {
    margin-right: 0.4rem;
  }
`;
const controlButtonClass = css`
  width: 35px;
  border: 1px solid var(--ui-border);
  border-radius: 8px;
  background: #fff;
  color: ${Color.logoBlue()};
  font-size: 1.3rem;
  cursor: pointer;
  &[aria-pressed='true'] {
    background: #e8edf3;
  }
`;
const noticeClass = css`
  padding: 0.6rem 1rem;
  font-size: 1.2rem;
  color: #4c5767;
  background: #edf1f6;
  line-height: 1.5;
  flex-shrink: 0;
`;
const linkButtonClass = css`
  display: inline;
  border: none;
  background: none;
  padding: 0.3rem 0;
  color: ${Color.logoBlue()};
  font-size: inherit;
  text-decoration: underline;
  cursor: pointer;
`;
