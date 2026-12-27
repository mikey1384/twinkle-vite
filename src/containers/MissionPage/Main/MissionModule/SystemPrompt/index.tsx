import React, { useEffect, useRef, useState } from 'react';
import AIDisabledNotice from '~/components/AIDisabledNotice';
import ErrorBoundary from '~/components/ErrorBoundary';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { socket } from '~/constants/sockets/api';
import {
  useAppContext,
  useChatContext,
  useKeyContext,
  useMissionContext,
  useViewContext
} from '~/contexts';
import { deriveImprovedInstructionsText } from '~/helpers/improveCustomInstructions';
import { getStoredItem, setStoredItem } from '~/helpers/userDataHelpers';
import Checklist from './Checklist';
import Editor from './Editor';
import TargetSelector from './TargetSelector';
import Preview from './Preview';
import TaskComplete from '../components/TaskComplete';
import MissionStatusCard from '~/components/MissionStatusCard';
import MyTopicsManager from '../../../SystemPromptShared/MyTopicsManager';

const layoutClass = css`
  display: grid;
  grid-template-columns: minmax(26rem, 30rem) 1fr;
  gap: 1.5rem;
  align-items: flex-start;
  width: 100%;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
    gap: 1.2rem;
  }
`;

const sidebarClass = css`
  position: sticky;
  top: 1.4rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  @media (max-width: ${mobileMaxWidth}) {
    position: static;
  }
`;

const contentClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: 100%;
`;

type ErrorPlace = 'editor' | 'preview' | 'use';

interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  streamComplete?: boolean;
}

interface SystemPromptState {
  title: string;
  prompt: string;
  userMessage: string;
  missionPromptId?: number | null;
  chatMessages: ChatMessage[];
  promptEverGenerated?: boolean;
}

const EMPTY_SYSTEM_PROMPT_STATE: SystemPromptState = {
  title: '',
  prompt: '',
  userMessage: '',
  chatMessages: []
};

export default function SystemPromptMission({
  mission,
  onSetMissionState,
  style
}: {
  mission: {
    id: number;
    missionType: 'systemPrompt';
    xpReward: number;
    coinReward: number;
    prevUserId?: number | null;
    systemPromptState: SystemPromptState;
  };
  onSetMissionState: (v: any) => void;
  style?: React.CSSProperties;
}) {
  const AI_FEATURES_DISABLED = useViewContext(
    (v) => v.state.aiFeaturesDisabled
  );
  const [improving, setImproving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [errorPlace, setErrorPlace] = useState<ErrorPlace>('editor');
  const [applyingTarget, setApplyingTarget] = useState<null | 'zero' | 'ciel'>(
    null
  );
  const [progressLoading, setProgressLoading] = useState(true);
  const [progressError, setProgressError] = useState('');
  const [progress, setProgress] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  savingRef.current = saving;

  const loadSystemPromptProgress = useAppContext(
    (v) => v.requestHelpers.loadSystemPromptProgress
  );
  const applySystemPromptToAIChat = useAppContext(
    (v) => v.requestHelpers.applySystemPromptToAIChat
  );
  const onSetThinkHardForTopic = useChatContext(
    (v) => v.actions.onSetThinkHardForTopic
  );
  const myAttempts = useMissionContext((v) => v.state.myAttempts);
  const onResetSystemPromptStateForUser = useMissionContext(
    (v) => v.actions.onResetSystemPromptStateForUser
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);

  const myAttempt = myAttempts?.[mission.id];

  const messageListRef = useRef<HTMLDivElement | null>(null);
  const draftTimeoutRef = useRef<any>(null);
  const latestSystemPromptStateRef = useRef<SystemPromptState>(
    mission.systemPromptState || EMPTY_SYSTEM_PROMPT_STATE
  );
  latestSystemPromptStateRef.current =
    mission.systemPromptState || EMPTY_SYSTEM_PROMPT_STATE;
  const missionIdRef = useRef(mission.id);
  missionIdRef.current = mission.id;
  const onSetMissionStateRef = useRef(onSetMissionState);
  onSetMissionStateRef.current = onSetMissionState;
  const previewRequestIdRef = useRef<string | null>(null);
  const previewReplyRef = useRef('');
  const streamingMessageIdRef = useRef<number | null>(null);
  const improveRequestIdRef = useRef<string | null>(null);
  const improveOriginalPromptRef = useRef('');
  const improvedDraftRef = useRef('');
  const generateRequestIdRef = useRef<string | null>(null);
  const generatedDraftRef = useRef('');
  const previewDedupWaitTimeoutRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const generateDedupWaitTimeoutRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);

  useEffect(() => {
    previewRequestIdRef.current = null;
    previewReplyRef.current = '';
    streamingMessageIdRef.current = null;
    improveRequestIdRef.current = null;
    improveOriginalPromptRef.current = '';
    generateRequestIdRef.current = null;
    if (previewDedupWaitTimeoutRef.current) {
      clearTimeout(previewDedupWaitTimeoutRef.current);
      previewDedupWaitTimeoutRef.current = null;
    }
    if (generateDedupWaitTimeoutRef.current) {
      clearTimeout(generateDedupWaitTimeoutRef.current);
      generateDedupWaitTimeoutRef.current = null;
    }
    setSending(false);
    setImproving(false);
    setGenerating(false);
    setError('');
  }, [mission.id]);

  useEffect(() => {
    return () => {
      if (previewDedupWaitTimeoutRef.current) {
        clearTimeout(previewDedupWaitTimeoutRef.current);
      }
      if (generateDedupWaitTimeoutRef.current) {
        clearTimeout(generateDedupWaitTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (userId && mission.prevUserId && userId !== mission.prevUserId) {
      onResetSystemPromptStateForUser({ missionId: mission.id, userId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, mission.prevUserId, mission.id]);

  const currentSystemPromptState =
    mission.systemPromptState || EMPTY_SYSTEM_PROMPT_STATE;

  const {
    title = '',
    prompt = '',
    userMessage = '',
    chatMessages = [],
    promptEverGenerated
  } = currentSystemPromptState;
  const safeChatMessages = Array.isArray(chatMessages) ? chatMessages : [];
  const trimmedPrompt = prompt.trim();
  const trimmedMessage = userMessage.trim();
  const trimmedTitle = title.trim();
  const hasPrompt = trimmedPrompt.length > 0;

  const canSend = Boolean(hasPrompt && trimmedMessage && !sending);
  const createdPrompt =
    Boolean(progress?.previewed) ||
    safeChatMessages.some((message) => message.role === 'assistant');

  const aiMessageCount = progress?.aiTopic?.messageCount || 0;
  const sharedMessageCount = progress?.sharedTopic?.messageCount || 0;
  const hasAiTopic = Boolean(progress?.aiTopic?.id);
  const aiTopicId =
    progress?.pendingPromptForChat?.topicId || progress?.aiTopic?.id || null;
  const hasSharedTopic = Boolean(progress?.sharedTopic?.id);

  const missionCleared =
    myAttempt?.status === 'pass' || (hasSharedTopic && sharedMessageCount >= 1);

  const isMissionPassed = myAttempt?.status === 'pass';

  const step3HasProgress = hasSharedTopic;
  const step2HasProgress =
    hasAiTopic || Boolean(progress?.pendingPromptForChat?.topicId);

  const step1Complete =
    isMissionPassed || createdPrompt || step2HasProgress || step3HasProgress;
  const step2Complete =
    isMissionPassed || (hasAiTopic && aiMessageCount >= 2) || step3HasProgress;
  const step3Complete =
    isMissionPassed || (hasSharedTopic && sharedMessageCount >= 1);

  const checklistItems = [
    {
      label: 'Draft and test a system prompt',
      complete: step1Complete,
      detail: step1Complete
        ? 'Prompt created and previewed'
        : 'Create a prompt and preview it with a test message'
    },
    {
      label: 'Use it with Zero or Ciel',
      complete: step2Complete,
      detail: step2Complete
        ? '2/2 messages in your AI topic'
        : aiTopicId
          ? `${Math.min(
              aiMessageCount,
              2
            )}/2 messages in your AI topic (Topic ID: ${aiTopicId})`
          : 'Apply the prompt to a Zero/Ciel topic and send 2+ messages'
    },
    {
      label: `Clone a shared prompt`,
      complete: step3Complete,
      detail: step3Complete
        ? '1/1 message in your cloned shared prompt'
        : 'Browse Shared Prompts, clone one, and send a message'
    }
  ];

  useEffect(() => {
    function updateStreamingContent(
      content: string,
      streamComplete = false
    ) {
      const streamingMessageId = streamingMessageIdRef.current;
      if (!streamingMessageId) return;
      const currentState = latestSystemPromptStateRef.current;
      const messages = Array.isArray(currentState.chatMessages)
        ? currentState.chatMessages
        : [];
      const targetIndex = messages.findIndex(
        (message) => message.id === streamingMessageId
      );
      if (targetIndex < 0) return;

      const updatedMessages = [...messages];
      updatedMessages[targetIndex] = {
        ...updatedMessages[targetIndex],
        content,
        streamComplete
      };

      handleSetSystemPromptState({
        ...currentState,
        chatMessages: updatedMessages,
        promptEverGenerated: true
      });
    }

    function finalizeStreaming(finalReply?: string) {
      if (typeof finalReply === 'string') {
        previewReplyRef.current = finalReply;
      }
      updateStreamingContent(previewReplyRef.current, true);
      streamingMessageIdRef.current = null;
      previewRequestIdRef.current = null;
      setSending(false);
    }

    function handleStreamingError(message: string) {
      const fallbackMessage =
        message || 'Unable to get a preview response. Please try again.';
      updateStreamingContent(fallbackMessage);
      setError(fallbackMessage);
      streamingMessageIdRef.current = null;
      previewRequestIdRef.current = null;
      setSending(false);
    }

    function onPreviewUpdate({
      requestId,
      reply
    }: {
      requestId?: string;
      reply?: string;
    }) {
      if (!requestId || requestId !== previewRequestIdRef.current) return;
      if (previewDedupWaitTimeoutRef.current) {
        clearTimeout(previewDedupWaitTimeoutRef.current);
        previewDedupWaitTimeoutRef.current = null;
      }
      previewReplyRef.current = reply || '';
      updateStreamingContent(previewReplyRef.current);
    }

    function onPreviewDelta({
      requestId,
      delta
    }: {
      requestId?: string;
      delta?: string;
    }) {
      if (!requestId || requestId !== previewRequestIdRef.current || !delta) {
        return;
      }
      previewReplyRef.current += delta;
      updateStreamingContent(previewReplyRef.current);
    }

    function onPreviewComplete({
      requestId,
      reply
    }: {
      requestId?: string;
      reply?: string;
    }) {
      if (!requestId || requestId !== previewRequestIdRef.current) return;
      if (previewDedupWaitTimeoutRef.current) {
        clearTimeout(previewDedupWaitTimeoutRef.current);
        previewDedupWaitTimeoutRef.current = null;
      }
      finalizeStreaming(reply);
    }

    function onPreviewError({
      requestId,
      error: errorMessage,
      transient,
      guardStatus
    }: {
      requestId?: string;
      error?: string;
      transient?: boolean;
      guardStatus?: 'processing' | 'completed' | 'conflict';
    }) {
      if (!requestId || requestId !== previewRequestIdRef.current) return;
      if (transient && guardStatus === 'processing') {
        if (previewDedupWaitTimeoutRef.current) {
          clearTimeout(previewDedupWaitTimeoutRef.current);
        }
        const pendingRequestId = requestId;
        previewDedupWaitTimeoutRef.current = setTimeout(() => {
          if (previewRequestIdRef.current !== pendingRequestId) return;
          handleStreamingError(
            'A duplicate preview request is still processing. Please retry if no result appears.'
          );
          previewDedupWaitTimeoutRef.current = null;
        }, 15000);
        setError(
          errorMessage || 'This preview request is already in progress.'
        );
        return;
      }
      if (previewDedupWaitTimeoutRef.current) {
        clearTimeout(previewDedupWaitTimeoutRef.current);
        previewDedupWaitTimeoutRef.current = null;
      }
      handleStreamingError(errorMessage || '');
    }

    socket.on('system_prompt_preview_update', onPreviewUpdate);
    socket.on('system_prompt_preview_delta', onPreviewDelta);
    socket.on('system_prompt_preview_complete', onPreviewComplete);
    socket.on('system_prompt_preview_error', onPreviewError);

    return () => {
      socket.off('system_prompt_preview_update', onPreviewUpdate);
      socket.off('system_prompt_preview_delta', onPreviewDelta);
      socket.off('system_prompt_preview_complete', onPreviewComplete);
      socket.off('system_prompt_preview_error', onPreviewError);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function onImproveUpdate({
      requestId,
      content,
      structuredContent
    }: {
      requestId?: string;
      content?: string;
      structuredContent?: string;
    }) {
      if (!requestId || requestId !== improveRequestIdRef.current) return;
      const currentState = latestSystemPromptStateRef.current;

      const formatted = deriveImprovedInstructionsText({
        structuredContent,
        topicText: currentState.title,
        fallbackText: content || ''
      });
      improvedDraftRef.current = formatted;

      handleSetSystemPromptState({
        ...currentState,
        prompt: formatted,
        promptEverGenerated: true
      });
    }

    function onImproveDelta({
      requestId,
      delta
    }: {
      requestId?: string;
      delta?: string;
    }) {
      if (!requestId || requestId !== improveRequestIdRef.current || !delta) {
        return;
      }
      improvedDraftRef.current += delta;
      const currentState = latestSystemPromptStateRef.current;
      handleSetSystemPromptState({
        ...currentState,
        prompt: improvedDraftRef.current,
        promptEverGenerated: true
      });
    }

    function onImproveComplete({
      requestId,
      content,
      structuredContent
    }: {
      requestId?: string;
      content?: string;
      structuredContent?: string;
    }) {
      if (!requestId || requestId !== improveRequestIdRef.current) return;
      const currentState = latestSystemPromptStateRef.current;

      const formatted = deriveImprovedInstructionsText({
        structuredContent,
        topicText: currentState.title,
        fallbackText: content || currentState.prompt
      });
      improvedDraftRef.current = formatted;

      handleSetSystemPromptState({
        ...currentState,
        prompt: formatted,
        promptEverGenerated: true
      });
      improveRequestIdRef.current = null;
      setImproving(false);
    }

    function onImproveError({
      requestId,
      error: errorMessage
    }: {
      requestId?: string;
      error?: string;
    }) {
      if (!requestId || requestId !== improveRequestIdRef.current) return;
      const currentState = latestSystemPromptStateRef.current;
      handleSetSystemPromptState({
        ...currentState,
        prompt: improveOriginalPromptRef.current,
        promptEverGenerated: true
      });
      improveRequestIdRef.current = null;
      setImproving(false);
      setError(
        errorMessage || 'Unable to improve the prompt. Please try again.'
      );
    }

    socket.on('improve_custom_instructions_update', onImproveUpdate);
    socket.on('improve_custom_instructions_delta', onImproveDelta);
    socket.on('improve_custom_instructions_complete', onImproveComplete);
    socket.on('improve_custom_instructions_error', onImproveError);

    return () => {
      socket.off('improve_custom_instructions_update', onImproveUpdate);
      socket.off('improve_custom_instructions_delta', onImproveDelta);
      socket.off('improve_custom_instructions_complete', onImproveComplete);
      socket.off('improve_custom_instructions_error', onImproveError);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function onGenerateUpdate({
      requestId,
      content
    }: {
      requestId?: string;
      content?: string;
    }) {
      if (!requestId || requestId !== generateRequestIdRef.current) return;
      if (generateDedupWaitTimeoutRef.current) {
        clearTimeout(generateDedupWaitTimeoutRef.current);
        generateDedupWaitTimeoutRef.current = null;
      }
      const currentState = latestSystemPromptStateRef.current;
      generatedDraftRef.current = content || '';
      handleSetSystemPromptState({
        ...currentState,
        prompt: generatedDraftRef.current,
        promptEverGenerated: true
      });
    }

    function onGenerateDelta({
      requestId,
      delta
    }: {
      requestId?: string;
      delta?: string;
    }) {
      if (!requestId || requestId !== generateRequestIdRef.current || !delta) {
        return;
      }
      generatedDraftRef.current += delta;
      const currentState = latestSystemPromptStateRef.current;
      handleSetSystemPromptState({
        ...currentState,
        prompt: generatedDraftRef.current,
        promptEverGenerated: true
      });
    }

    function onGenerateComplete({
      requestId,
      content
    }: {
      requestId?: string;
      content?: string;
    }) {
      if (!requestId || requestId !== generateRequestIdRef.current) return;
      if (generateDedupWaitTimeoutRef.current) {
        clearTimeout(generateDedupWaitTimeoutRef.current);
        generateDedupWaitTimeoutRef.current = null;
      }
      const currentState = latestSystemPromptStateRef.current;
      generatedDraftRef.current = content || '';
      handleSetSystemPromptState({
        ...currentState,
        prompt: generatedDraftRef.current,
        promptEverGenerated: true
      });
      generateRequestIdRef.current = null;
      setGenerating(false);
    }

    function onGenerateError({
      requestId,
      error: errorMessage,
      transient,
      guardStatus
    }: {
      requestId?: string;
      error?: string;
      transient?: boolean;
      guardStatus?: 'processing' | 'completed' | 'conflict';
    }) {
      if (!requestId || requestId !== generateRequestIdRef.current) return;
      if (transient && guardStatus === 'processing') {
        if (generateDedupWaitTimeoutRef.current) {
          clearTimeout(generateDedupWaitTimeoutRef.current);
        }
        const pendingRequestId = requestId;
        generateDedupWaitTimeoutRef.current = setTimeout(() => {
          if (generateRequestIdRef.current !== pendingRequestId) return;
          generateRequestIdRef.current = null;
          setGenerating(false);
          setError(
            'A duplicate generation request is still processing. Please retry if no result appears.'
          );
          generateDedupWaitTimeoutRef.current = null;
        }, 15000);
        setError(
          errorMessage || 'This generation request is already in progress.'
        );
        return;
      }
      if (generateDedupWaitTimeoutRef.current) {
        clearTimeout(generateDedupWaitTimeoutRef.current);
        generateDedupWaitTimeoutRef.current = null;
      }
      generateRequestIdRef.current = null;
      setGenerating(false);
      setError(
        errorMessage || 'Unable to generate the prompt. Please try again.'
      );
    }

    socket.on('generate_custom_instructions_update', onGenerateUpdate);
    socket.on('generate_custom_instructions_delta', onGenerateDelta);
    socket.on('generate_custom_instructions_complete', onGenerateComplete);
    socket.on('generate_custom_instructions_error', onGenerateError);

    return () => {
      socket.off('generate_custom_instructions_update', onGenerateUpdate);
      socket.off('generate_custom_instructions_delta', onGenerateDelta);
      socket.off('generate_custom_instructions_complete', onGenerateComplete);
      socket.off('generate_custom_instructions_error', onGenerateError);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadProgress() {
      try {
        const data = await loadSystemPromptProgress();
        if (!mounted) return;
        setProgress(data || {});
        if (
          data?.systemPromptState &&
          (!mission.systemPromptState?.prompt ||
            !mission.systemPromptState?.title)
        ) {
          latestSystemPromptStateRef.current = data.systemPromptState;
          onSetMissionState({
            missionId: mission.id,
            newState: { systemPromptState: data.systemPromptState }
          });
        }
      } catch {
        if (!mounted) return;
        setProgressError('Could not load your mission progress.');
      } finally {
        if (mounted) setProgressLoading(false);
      }
    }
    loadProgress();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mission.id]);

  // Poll for progress updates while mission is not cleared
  useEffect(() => {
    if (missionCleared) return;

    let mounted = true;
    const pollInterval = setInterval(async () => {
      try {
        const data = await loadSystemPromptProgress();
        if (!mounted) return;
        setProgress(data || {});
      } catch (error) {
        // Silently fail on polling errors to avoid disrupting UX
        if (mounted) {
          console.error('Failed to poll mission progress:', error);
        }
      }
    }, 5000); // Poll every 5 seconds

    return () => {
      mounted = false;
      clearInterval(pollInterval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missionCleared, mission.id]);

  const lastMessageContentLength =
    safeChatMessages[safeChatMessages.length - 1]?.content?.length || 0;

  useEffect(() => {
    if (messageListRef.current) {
      messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
    }
  }, [safeChatMessages.length, lastMessageContentLength]);

  useEffect(() => {
    clearTimeout(draftTimeoutRef.current);
    const isClearing = !trimmedTitle && !trimmedPrompt;
    if (isClearing) {
      socket.emit('save_system_prompt_draft', {
        title: trimmedTitle,
        prompt: trimmedPrompt
      });
      if (savingRef.current) {
        setSaving(false);
      }
      return;
    }

    if (!savingRef.current) {
      setSaving(true);
    }
    draftTimeoutRef.current = setTimeout(() => {
      socket.emit('save_system_prompt_draft', {
        title: trimmedTitle,
        prompt: trimmedPrompt
      });
      if (savingRef.current) {
        setSaving(false);
      }
    }, 1000);

    return () => clearTimeout(draftTimeoutRef.current);
  }, [trimmedTitle, trimmedPrompt]);

  const showEditor = !missionCleared;
  // next to what they pressed
  const errorIn = (place: ErrorPlace) => (errorPlace === place ? error : '');
  const showPreview = !missionCleared && !!(trimmedTitle && hasPrompt);
  const showTargetSelector = !missionCleared && !!createdPrompt;

  if (AI_FEATURES_DISABLED) {
    return (
      <ErrorBoundary componentPath="MissionPage/Main/MissionModule/SystemPrompt">
        <AIDisabledNotice title="System Prompt Tools Are Unavailable" />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary componentPath="MissionModule/SystemPrompt">
      <div className={layoutClass} style={style}>
        <ErrorBoundary componentPath="MissionModule/SystemPrompt/Checklist">
          <Checklist
            checklistItems={checklistItems}
            missionCleared={!!missionCleared}
            progressLoading={progressLoading}
            progressError={progressError}
            themeColor={profileTheme}
            className={sidebarClass}
          />
        </ErrorBoundary>
        <div className={contentClass}>
          {showEditor && (
            <ErrorBoundary componentPath="MissionModule/SystemPrompt/Editor">
              <Editor
                title={title}
                prompt={prompt}
                improving={improving}
                generating={generating}
                hasPrompt={hasPrompt}
                promptEverGenerated={!!promptEverGenerated}
                missionCleared={!!missionCleared}
                saving={saving}
                error={errorIn('editor')}
                onTitleChange={(text) =>
                  handleSetSystemPromptState({
                    ...mission.systemPromptState,
                    title: text
                  })
                }
                onPromptChange={(text) =>
                  handleSetSystemPromptState({
                    ...mission.systemPromptState,
                    prompt: text
                  })
                }
                onImprovePrompt={handleImprovePrompt}
                onGeneratePrompt={handleGeneratePrompt}
              />
            </ErrorBoundary>
          )}

          {showPreview && (
            <ErrorBoundary componentPath="MissionModule/SystemPrompt/Preview">
              <Preview
                chatMessages={safeChatMessages}
                error={errorIn('preview')}
                userMessage={userMessage}
                hasPrompt={hasPrompt}
                canSend={canSend}
                sending={sending}
                trimmedTitle={trimmedTitle}
                messageListRef={messageListRef}
                onClear={() => {
                  setError('');
                  handleSetSystemPromptState({
                    ...mission.systemPromptState,
                    chatMessages: []
                  });
                }}
                onUserMessageChange={(text) =>
                  handleSetSystemPromptState({
                    ...mission.systemPromptState,
                    userMessage: text
                  })
                }
                onSendMessage={handleSendMessage}
              />
            </ErrorBoundary>
          )}

          {showTargetSelector && (
            <ErrorBoundary componentPath="MissionModule/SystemPrompt/TargetSelector">
              <TargetSelector
                hasPrompt={hasPrompt}
                applyingTarget={applyingTarget}
                sending={sending}
                improving={improving}
                generating={generating}
                progress={progress}
                hasAiTopic={hasAiTopic}
                aiMessageCount={aiMessageCount}
                hasSharedTopic={hasSharedTopic}
                missionType={mission.missionType}
                isMissionPassed={isMissionPassed}
                onApplyToAIChat={handleApplyToAIChat}
              />
              {errorIn('use') && (
                <p role="alert" style={{ margin: '1rem 0 0', color: Color.red(), fontSize: '1.4rem' }}>
                  {errorIn('use')}
                </p>
              )}
            </ErrorBoundary>
          )}
          {isMissionPassed && (
            <div
              className={css`
                display: flex;
                justify-content: center;
                width: 100%;
                margin-top: 1rem;
              `}
            >
              <MissionStatusCard
                status="success"
                title="Mission Accomplished"
                message="You've mastered creating and using custom system prompts!"
                rewards={{
                  xp: mission.xpReward,
                  coins: mission.coinReward
                }}
              />
            </div>
          )}
          <TaskComplete
            taskId={mission.id}
            allTasksComplete={checklistItems.every((item) => item.complete)}
            style={{ marginTop: '1rem' }}
          />
          <MyTopicsManager />
        </div>
      </div>
    </ErrorBoundary>
  );

  function handleSendMessage() {
    if (!canSend) return;
    setErrorPlace('preview');
    if (previewDedupWaitTimeoutRef.current) {
      clearTimeout(previewDedupWaitTimeoutRef.current);
      previewDedupWaitTimeoutRef.current = null;
    }
    setError('');
    const userMessageObj: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: trimmedMessage
    };
    const baseMessages = [...safeChatMessages, userMessageObj];
    const assistantMessageId = Date.now() + 1;
    const nextState: SystemPromptState = {
      ...currentSystemPromptState,
      chatMessages: [
        ...baseMessages,
        {
          id: assistantMessageId,
          role: 'assistant',
          content: '',
          streamComplete: false
        }
      ],
      userMessage: ''
    };
    handleSetSystemPromptState(nextState);
    streamingMessageIdRef.current = assistantMessageId;
    previewReplyRef.current = '';
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    previewRequestIdRef.current = requestId;
    setSending(true);
    socket.emit('system_prompt_preview', {
      requestId,
      promptTitle: trimmedTitle || 'Custom Agent',
      systemPrompt: trimmedPrompt,
      messages: baseMessages.map(({ role, content }) => ({
        role,
        content: typeof content === 'string' ? content : ''
      }))
    });
  }

  function handleImprovePrompt() {
    if (!hasPrompt || improving) return;
    setErrorPlace('editor');
    setError('');
    improveOriginalPromptRef.current = prompt;
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    improveRequestIdRef.current = requestId;
    improvedDraftRef.current = '';
    setImproving(true);
    socket.emit('improve_custom_instructions', {
      requestId,
      topicText: trimmedTitle || 'Custom System Prompt',
      customInstructions: trimmedPrompt
    });
  }

  function handleGeneratePrompt() {
    if (!trimmedTitle || generating) return;
    setErrorPlace('editor');
    if (generateDedupWaitTimeoutRef.current) {
      clearTimeout(generateDedupWaitTimeoutRef.current);
      generateDedupWaitTimeoutRef.current = null;
    }
    setError('');
    setGenerating(true);
    // Clear chatMessages so user must re-preview the new prompt
    handleSetSystemPromptState({
      ...currentSystemPromptState,
      promptEverGenerated: true,
      chatMessages: [],
      userMessage: ''
    });
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    generateRequestIdRef.current = requestId;
    generatedDraftRef.current = '';
    socket.emit('generate_custom_instructions', {
      requestId,
      topicText: trimmedTitle
    });
  }

  async function handleApplyToAIChat(target: 'zero' | 'ciel') {
    if (!hasPrompt || applyingTarget) return;
    setErrorPlace('use');
    setError('');
    setApplyingTarget(target);
    try {
      const data = await applySystemPromptToAIChat({
        promptTitle: trimmedTitle || 'Custom Agent',
        systemPrompt: trimmedPrompt,
        target
      });
      if (data?.progress) {
        setProgress(data.progress);
      }
      if (typeof data?.missionPromptId === 'number') {
        handleSetSystemPromptState({
          ...currentSystemPromptState,
          missionPromptId: data.missionPromptId
        });
      }
      if (typeof data?.topicId === 'number') {
        onSetThinkHardForTopic({
          aiType: target,
          topicId: data.topicId,
          thinkHard: false
        });
        // Also persist to localStorage
        try {
          const stored = getStoredItem('thinkHard', '{}');
          const parsed = JSON.parse(stored);
          const updated = {
            ...parsed,
            [target]: {
              ...(parsed[target] || {}),
              [data.topicId]: false
            }
          };
          setStoredItem('thinkHard', JSON.stringify(updated));
        } catch {
          // Ignore localStorage errors
        }
      }
    } catch (err: any) {
      const message =
        err?.response?.data?.error ||
        err?.message ||
        'Unable to export prompt to chat.';
      setError(message);
    } finally {
      setApplyingTarget(null);
    }
  }

  function handleSetSystemPromptState(nextState: SystemPromptState) {
    const hasPromptText =
      typeof nextState.prompt === 'string' &&
      nextState.prompt.trim().length > 0;
    const shouldSetPromptFlag = hasPromptText && !nextState.promptEverGenerated;
    const finalState = shouldSetPromptFlag
      ? { ...nextState, promptEverGenerated: true }
      : nextState;
    const currentState: SystemPromptState = latestSystemPromptStateRef.current;

    if (isSameSystemPromptState(currentState, finalState)) {
      return;
    }

    latestSystemPromptStateRef.current = finalState;
    onSetMissionStateRef.current({
      missionId: missionIdRef.current,
      newState: { systemPromptState: finalState }
    });
  }

  function isSameSystemPromptState(
    a: SystemPromptState,
    b: SystemPromptState
  ): boolean {
    if (
      a.title !== b.title ||
      a.prompt !== b.prompt ||
      a.userMessage !== b.userMessage ||
      a.missionPromptId !== b.missionPromptId ||
      Boolean(a.promptEverGenerated) !== Boolean(b.promptEverGenerated)
    ) {
      return false;
    }

    const aMessages = Array.isArray(a.chatMessages) ? a.chatMessages : [];
    const bMessages = Array.isArray(b.chatMessages) ? b.chatMessages : [];
    if (aMessages.length !== bMessages.length) return false;
    for (let i = 0; i < aMessages.length; i += 1) {
      if (
        aMessages[i].id !== bMessages[i].id ||
        aMessages[i].role !== bMessages[i].role ||
        aMessages[i].content !== bMessages[i].content
      ) {
        return false;
      }
    }

    return true;
  }
}
