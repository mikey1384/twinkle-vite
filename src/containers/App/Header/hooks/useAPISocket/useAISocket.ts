import { noticePlanNeeded } from '~/helpers/familyPlanWayIn';
import { WebsiteAgentDelivery } from '~/helpers/websiteAgentDelivery';
import { previewArtifact } from '~/helpers/artifactPreview';
import {
  beginWebsiteAgentDelivery,
  finishWebsiteAgentDelivery
} from '~/helpers/websiteAgentAction';
import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { socket } from '~/constants/sockets/api';
import { emitLatestState } from '~/helpers/socketStateEmit';
import { TWINKLE_SOCKET_AUTH_READY_EVENT } from '~/constants/socketEvents';
import { PRESENCE_RESYNC_EVENT } from '~/helpers/presenceLive';
import { showDesktopNotification } from '~/helpers/desktopNotifications';
import { shouldShowBackgroundAiReplyNotification } from '~/helpers/chatNotificationPolicy';
import {
  useChatContext,
  useNotiContext,
  useViewContext,
  useManagementContext,
  useHomeContext,
  useKeyContext
} from '~/contexts';
import {
  ZERO_PFP_URL,
  ZERO_TWINKLE_ID,
  CIEL_PFP_URL,
  CIEL_TWINKLE_ID,
  CHAT_ID_BASE_NUMBER,
  isWebsiteAgentEnabledFor
} from '~/constants/defaultValues';
import { markChatUnreadActivity } from '~/helpers/chatUnreadActivity';
import {
  describeWebsiteAgentOverlays,
  performWebsiteAgentClick,
  performWebsiteAgentType,
  readWebsiteAgentPage
} from '~/helpers/websiteAgentPage';
import {
  askWebsiteAgentPermission,
  noteWebsiteAgentWorking,
  showGuideSpotlight,
  showWebsiteAgentSpotlight,
  startGuideTour,
  type WebsiteAgentPurchase
} from '~/containers/App/WebsiteAgentSpotlight';
import {
  isTwinkleGuideTarget,
  sanitizeGuideTourRoute
} from '~/helpers/guideSpotlight';
import { waitForGuideTargetElement } from '~/helpers/guidePhoneMenu';
import {
  normalizeGuideTourSteps,
  safeGuideTourResultPath
} from '~/helpers/guideTour';
import { chatRealtimeChannelNeedsCanonicalSummary } from '~/helpers/chatUnreadProjection';
import useChatLastReadReconciler from '~/helpers/hooks/useChatLastReadReconciler';
import { useToast } from '~/contexts/Toast';
import { extractAiVoiceScreenHTML } from '~/helpers/aiVoiceScreen';
import { AiVoicePlayback } from '~/helpers/aiVoicePlayback';
import {
  saveHomeCallAssistant,
  aiVoiceSession,
  AI_VOICE_STOP_LOCAL,
  AI_VOICE_RESUME_MICROPHONE,
  endAiVoiceCall,
  needsVoiceReconciliation
} from '~/helpers/aiVoiceCall';
import { seedAssistantTranscript } from '~/containers/App/AssistantDock/conversationStore';
import { openAssistantDock } from '~/containers/App/AssistantDock/dockState';
import { createAiVoiceCaptureSender } from '~/helpers/aiVoiceCaptureSender';

const browserDelivery = new WebsiteAgentDelivery();

// This tab, among the user's open tabs and devices (see the website agent's
// active-tab handling below).
const WEBSITE_AGENT_TAB_ID = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 10)}`;

const batteryEmptyMessage =
  'Your AI battery is empty, so the call ended. It refills every day.';

export default function useAISocket({
  activeChatChannelIdRef,
  usingChatRef,
  subchannelId,
  aiCallChannelId
}: {
  activeChatChannelIdRef: React.RefObject<number | null>;
  usingChatRef: React.RefObject<boolean>;
  subchannelId: number;
  aiCallChannelId: number;
}) {
  const navigate = useNavigate();
  const showToast = useToast();
  const userId = useKeyContext((v) => v.myState.userId);
  const aiCallEnding = useChatContext((v) => v.state.aiCallEnding);
  const pageVisible = useViewContext((v) => v.state.pageVisible);

  const onReceiveMessage = useChatContext((v) => v.actions.onReceiveMessage);
  const onReceiveMessageOnDifferentChannel = useChatContext(
    (v) => v.actions.onReceiveMessageOnDifferentChannel
  );
  const { reconcileChannelLastRead, reconcileChannelUnreadActivity } =
    useChatLastReadReconciler();
  const onSetChannelState = useChatContext((v) => v.actions.onSetChannelState);
  const onFinishAIMessage = useChatContext((v) => v.actions.onFinishAIMessage);
  const onConfirmCanonicalAIGeneration = useChatContext(
    (v) => v.actions.onConfirmCanonicalAIGeneration
  );
  const channelsObj = useChatContext((v) => v.state.channelsObj);
  const homeChannelIds = useChatContext((v) => v.state.homeChannelIds);
  const lumineChannelIds = useChatContext((v) => v.state.lumineChannelIds);
  const favoriteChannelIds = useChatContext((v) => v.state.favoriteChannelIds);
  const chatNotificationSettings = useChatContext(
    (v) => v.state.chatNotificationSettings
  );
  const onSetAICall = useChatContext((v) => v.actions.onSetAICall);
  const onSetAICallEnding = useChatContext((v) => v.actions.onSetAICallEnding);
  const onUpdateAIGeneratedFile = useChatContext(
    (v) => v.actions.onUpdateAIGeneratedFile
  );
  const onApplyCanonicalAIMessageFailure = useChatContext(
    (v) => v.actions.onApplyCanonicalAIMessageFailure
  );

  const channelsObjRef = useRef(channelsObj);
  const listedChannelIdsRef = useRef(new Set<number>());
  const pendingAIReplyRef = useRef<
    Record<
      number,
      { aiName: string; messageId: number; pathId: number; topicId: number }
    >
  >({});
  const scheduledAIReplyNotifyRef = useRef<
    Record<number, { timer: ReturnType<typeof setTimeout>; messageId: number }>
  >({});
  const pageVisibleRef = useRef(pageVisible);
  const subchannelIdRef = useRef(subchannelId);
  const aiCallChannelIdRef = useRef(aiCallChannelId);
  const chatNotificationSettingsRef = useRef(chatNotificationSettings);
  const userIdRef = useRef(userId);
  channelsObjRef.current = channelsObj;
  listedChannelIdsRef.current = new Set(
    [
      ...(homeChannelIds || []),
      ...(favoriteChannelIds || []),
      ...Object.values(lumineChannelIds || {}).flatMap((ids) => ids || [])
    ].map(Number)
  );
  pageVisibleRef.current = pageVisible;
  subchannelIdRef.current = subchannelId;
  aiCallChannelIdRef.current = aiCallChannelId;
  chatNotificationSettingsRef.current = chatNotificationSettings;
  userIdRef.current = userId;
  const onUpdateLastUsedFiles = useChatContext(
    (v) => v.actions.onUpdateLastUsedFiles
  );

  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions.onUpdateTodayStats
  );

  const onUpdateGrammarLoadingStatus = useHomeContext(
    (v) => v.actions.onUpdateGrammarLoadingStatus
  );
  const onUpdateGrammarGenerationProgress = useHomeContext(
    (v) => v.actions.onUpdateGrammarGenerationProgress
  );

  const onSetSubtitleTranslationProgress = useManagementContext(
    (v) => v.actions.onSetSubtitleTranslationProgress
  );

  const onSetSubtitleMergeProgress = useManagementContext(
    (v) => v.actions.onSetSubtitleMergeProgress
  );

  const voicePlaybackRef = useRef<AiVoicePlayback | null>(null);
  const voiceState = useSyncExternalStore(
    aiVoiceSession.subscribe,
    aiVoiceSession.getSnapshot
  );
  const lastScreenInformationRef = useRef('');

  useEffect(() => {
    onSetAICallEnding(voiceState.phase === 'ending');
    if (voiceState.phase === 'text') onSetAICall(null);
    // Context actions are stable; the canonical phase drives reconciliation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceState.phase]);

  useEffect(() => {
    lastScreenInformationRef.current = '';
    if (!aiCallChannelId || aiCallEnding) return;
    // Keep navigation, scrolling, and modal changes current even before the
    // next transcript fragment arrives. Unchanged snapshots are not resent.
    const interval = window.setInterval(sendAIUIInformation, 2_000);
    return () => window.clearInterval(interval);
  }, [aiCallChannelId, aiCallEnding]);

  useEffect(() => {
    const captureCallId = voiceState.callId;
    let cancelled = false;
    let audioContext: AudioContext | null = null;
    let mediaStream: MediaStream | null = null;
    let audioWorkletNode: AudioWorkletNode | null = null;
    const captureSender = createAiVoiceCaptureSender({
      send: (pcm) => {
        if (
          cancelled ||
          !socket.connected ||
          !aiVoiceSession.matches(captureCallId || undefined)
        )
          return;
        socket.emit('ai_user_audio', {
          audio: arrayBufferToBase64(pcm.buffer as ArrayBuffer),
          callId: captureCallId
        });
      },
      onOverflow: () => {
        mediaStream?.getTracks().forEach((track) => track.stop());
        showToast({
          message:
            'The microphone fell too far behind. Please start the call again.'
        });
        void endAiVoiceCall(false).catch(() => {});
      }
    });

    if (aiCallChannelId && !aiCallEnding && voiceState.phase === 'voice') {
      Promise.resolve(aiVoiceSession.getStream())
        .then(async (stream) => {
          if (!stream) throw new Error('Microphone is unavailable.');
          if (cancelled) {
            stream.getTracks().forEach((track) => track.stop());
            return;
          }
          mediaStream = stream;
          stream.getAudioTracks().forEach((track) =>
            track.addEventListener(
              'ended',
              () => {
                if (
                  !cancelled &&
                  aiVoiceSession.getSnapshot().phase === 'voice'
                ) {
                  showToast({
                    message:
                      'The microphone disconnected. Continue in text or reconnect voice.'
                  });
                  void endAiVoiceCall().catch(() => {});
                }
              },
              { once: true }
            )
          );
          audioContext = new AudioContext({ sampleRate: 24000 });
          audioContext.onstatechange = () => {
            if (!cancelled && audioWorkletNode)
              aiVoiceSession.setMicrophonePaused(
                captureCallId || undefined,
                audioContext?.state !== 'running'
              );
          };

          try {
            await audioContext.audioWorklet.addModule(
              '/js/audio-processor.js?v=2'
            );
          } catch (error) {
            throw new Error('Unable to prepare the microphone.', {
              cause: error
            });
          }
          if (cancelled) return;

          const microphoneStream = audioContext.createMediaStreamSource(stream);
          audioWorkletNode = new AudioWorkletNode(
            audioContext,
            'audio-processor'
          );

          audioWorkletNode.port.onmessage = (
            event: MessageEvent<Int16Array>
          ) => {
            if (
              cancelled ||
              !socket.connected ||
              !aiVoiceSession.matches(captureCallId || undefined)
            )
              return;
            captureSender.enqueue(event.data);
          };

          microphoneStream.connect(audioWorkletNode);
          // The processor's output is silence. Keep it connected so browsers
          // continue rendering the capture graph while the caller is quiet.
          audioWorkletNode.connect(audioContext.destination);
          // Safari may leave resume() pending until another direct tap. Show
          // that control before awaiting it, so the caller can recover.
          aiVoiceSession.setMicrophonePaused(
            captureCallId || undefined,
            audioContext.state !== 'running'
          );
          await audioContext.resume();
          if (!cancelled)
            aiVoiceSession.setMicrophonePaused(
              captureCallId || undefined,
              audioContext.state !== 'running'
            );
        })
        .catch((error) => {
          console.error('Error accessing microphone:', error);
          if (!cancelled) {
            mediaStream?.getTracks().forEach((track) => track.stop());
            showToast({
              message:
                'Unable to use your microphone. Check its permission and try the call again.'
            });
            void endAiVoiceCall(false).catch(() => {});
          }
        });
    }

    function resumeMicrophone() {
      if (
        cancelled ||
        !audioContext ||
        !aiVoiceSession.matches(captureCallId || undefined) ||
        aiVoiceSession.getSnapshot().phase !== 'voice'
      )
        return;
      voicePlaybackRef.current?.resume();
      void audioContext
        .resume()
        .then(() => {
          if (!cancelled)
            aiVoiceSession.setMicrophonePaused(
              captureCallId || undefined,
              audioContext?.state !== 'running'
            );
        })
        .catch(() => {
          aiVoiceSession.setMicrophonePaused(captureCallId || undefined, true);
        });
    }
    function onVisible() {
      if (!document.hidden) resumeMicrophone();
    }
    window.addEventListener(AI_VOICE_RESUME_MICROPHONE, resumeMicrophone);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.removeEventListener(AI_VOICE_RESUME_MICROPHONE, resumeMicrophone);
      document.removeEventListener('visibilitychange', onVisible);
      captureSender.stop();
      if (audioWorkletNode) {
        audioWorkletNode.disconnect();
      }
      if (audioContext) {
        audioContext.close();
      }
      if (mediaStream) {
        mediaStream.getTracks().forEach((track) => track.stop());
      }
    };
    // Context dispatchers are stable and do not belong in dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiCallChannelId, aiCallEnding, voiceState.phase, voiceState.callId]);

  function arrayBufferToBase64(buffer: ArrayBuffer): string {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  }

  function toAgentAssistant(value: unknown) {
    return value === 'Zero' || value === 'Ciel' ? value : null;
  }

  // A coin purchase card, written by the server from the purchase itself.
  function toAgentPurchase(value: any): WebsiteAgentPurchase | undefined {
    const headline = String(value?.headline || '').slice(0, 300);
    const price = Number(value?.price);
    const balance = Number(value?.balance);
    const left = Number(value?.left);
    if (!headline || ![price, balance, left].every(Number.isFinite)) {
      return undefined;
    }
    return {
      headline,
      note: String(value?.note || '').slice(0, 200) || undefined,
      price,
      balance,
      left
    };
  }

  // During a call, the assistant learns about its own prompt or spotlight as
  // soon as it appears, so it can say where to tap.
  useEffect(() => {
    function handleAgentUiChange() {
      if (aiCallChannelIdRef.current) sendAIUIInformation();
    }
    window.addEventListener('website-agent-ui-changed', handleAgentUiChange);
    return () =>
      window.removeEventListener(
        'website-agent-ui-changed',
        handleAgentUiChange
      );
  }, []);

  // During a call, Lumine's updates reach the call too: only the job's id is
  // passed on; the server reads the dialogue itself.
  useEffect(() => {
    if (!aiCallChannelId) return;
    function handleLumineDialogueUpdated(payload: { jobId?: number }) {
      const jobId = Number(payload?.jobId || 0);
      if (jobId) socket.emit('ai_call_lumine_update', { jobId });
    }
    socket.on('build_workshop_dialogue_updated', handleLumineDialogueUpdated);
    return () => {
      socket.off(
        'build_workshop_dialogue_updated',
        handleLumineDialogueUpdated
      );
    };
  }, [aiCallChannelId]);

  // Zero and Ciel act in one place: the tab or device the user last used
  // (each tab reports trusted taps and keys; every tab hears which one it
  // was). Before any report, only a focused tab answers.
  const activeAgentTabIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isWebsiteAgentEnabledFor(Number(userId))) return;
    let lastSentAt = 0;
    function reportActive(event?: Event) {
      if (event && !event.isTrusted) return;
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastSentAt < 3_000) return;
      lastSentAt = now;
      activeAgentTabIdRef.current = WEBSITE_AGENT_TAB_ID;
      emitLatestState(socket, 'website_agent_active', {
        tabId: WEBSITE_AGENT_TAB_ID
      });
    }
    function handleActiveTab({ tabId }: { tabId?: string }) {
      if (typeof tabId === 'string') activeAgentTabIdRef.current = tabId;
    }
    // Owner changes are skipped while this tab is paused (hidden or frozen),
    // so the last one it heard may be stale: fall back to "only a focused tab
    // answers" until the next report.
    function handleResync() {
      activeAgentTabIdRef.current = null;
      lastSentAt = 0;
      reportActive();
    }
    // Switching to a tab counts too, so a hidden tab never keeps the role.
    window.addEventListener('pointerdown', reportActive, true);
    window.addEventListener('keydown', reportActive, true);
    window.addEventListener('focus', reportActive);
    document.addEventListener('visibilitychange', reportActive);
    socket.on('website_agent_active_tab', handleActiveTab);
    socket.on(PRESENCE_RESYNC_EVENT, handleResync);
    window.addEventListener(TWINKLE_SOCKET_AUTH_READY_EVENT, handleResync);
    reportActive();
    return () => {
      window.removeEventListener('pointerdown', reportActive, true);
      window.removeEventListener('keydown', reportActive, true);
      window.removeEventListener('focus', reportActive);
      document.removeEventListener('visibilitychange', reportActive);
      socket.off('website_agent_active_tab', handleActiveTab);
      socket.off(PRESENCE_RESYNC_EVENT, handleResync);
      window.removeEventListener(TWINKLE_SOCKET_AUTH_READY_EVENT, handleResync);
    };
  }, [userId]);

  // Zero or Ciel looking at this user's page, pointing at something, or
  // taking them somewhere (website agent). Only the tab the user is looking
  // at answers.
  useEffect(() => {
    async function handleWebsiteAgentRequest({
      requestId,
      kind,
      payload,
      expiresAt,
      protocol
    }: {
      requestId?: string;
      kind?: string;
      payload?: any;
      expiresAt?: number;
      protocol?: number;
    }) {
      if (protocol !== 2 || !expiresAt) return;
      if (!isWebsiteAgentEnabledFor(Number(userId))) return;
      if (!requestId || document.visibilityState !== 'visible') return;
      const activeTabId = activeAgentTabIdRef.current;
      if (
        activeTabId
          ? activeTabId !== WEBSITE_AGENT_TAB_ID
          : !document.hasFocus()
      ) {
        return;
      }
      if (import.meta.env.DEV) {
        console.info(`[WebsiteAgent] received ${kind}`);
      }
      await browserDelivery.run({
        id: requestId,
        expiresAt,
        claim: () =>
          new Promise((resolve) => {
            socket
              .timeout(3_000)
              .emit(
                'website_agent_browser_claim',
                { requestId, connectionId: WEBSITE_AGENT_TAB_ID },
                (error: unknown, answer: { token?: string } | undefined) =>
                  resolve(error ? null : answer?.token || null)
              );
          }),
        execute: async (token) => {
          if (document.visibilityState !== 'visible')
            return {
              ok: false,
              code: 'browser_hidden',
              error:
                'Page became hidden before execution; no interaction performed.'
            };
          const tracksWrites = kind === 'click' || kind === 'type';
          if (tracksWrites) beginWebsiteAgentDelivery(requestId, token);
          noteWebsiteAgentWorking(toAgentAssistant(payload?.assistant));
          let result: unknown;
          try {
            if (kind === 'artifact_preview') {
              result = await previewArtifact(payload?.html);
            } else if (kind === 'read_page') {
              result = readWebsiteAgentPage();
            } else if (kind === 'navigate') {
              const path = String(payload?.path || '');
              if (!path.startsWith('/') || path.startsWith('//')) {
                result = { error: 'Not a page on this site.' };
              } else {
                navigate(path);
                // Give the new page a moment to render before it is read.
                await new Promise((resolve) => setTimeout(resolve, 900));
                result = {
                  path: `${window.location.pathname}${window.location.search}`,
                  title: document.title
                };
              }
            } else if (kind === 'click') {
              result = await performWebsiteAgentClick({
                ref: String(payload?.ref || ''),
                effect: payload?.effect === 'change' ? 'change' : 'view'
              });
            } else if (kind === 'type') {
              result = await performWebsiteAgentType({
                ref: String(payload?.ref || ''),
                text: String(payload?.text ?? ''),
                pressEnter: payload?.pressEnter === true
              });
            } else if (kind === 'permission') {
              result = await askWebsiteAgentPermission({
                summary: String(payload?.summary || ''),
                details: String(payload?.details || ''),
                confirmLabel: String(payload?.confirmLabel || '').slice(0, 60),
                purchase: toAgentPurchase(payload?.purchase),
                assistant: toAgentAssistant(payload?.assistant)
              });
            } else if (kind === 'highlight') {
              result = await showWebsiteAgentSpotlight({
                ref: String(payload?.ref || ''),
                caption: String(payload?.caption || ''),
                waitForUser: payload?.waitForUser === true,
                assistant: toAgentAssistant(payload?.assistant)
              });
            } else if (
              kind === 'spotlight_ui' &&
              normalizeGuideTourSteps(payload?.steps)
            ) {
              // Multi-step guided tour: answers once Step 1 is on screen;
              // the member steps through with Back / Next / Done.
              result = await startGuideTour({
                steps: normalizeGuideTourSteps(payload?.steps)!,
                assistant: toAgentAssistant(payload?.assistant),
                navigate: (to, options) => navigate(to, options)
              });
            } else if (kind === 'spotlight_ui') {
              const rawTarget = String(payload?.target || '').trim();
              if (!isTwinkleGuideTarget(rawTarget)) {
                result = { ok: false, error: 'Unknown guide spotlight target.' };
              } else {
                const rawNavigateTo =
                  typeof payload?.navigateTo === 'string'
                    ? payload.navigateTo.trim()
                    : '';
                const safeNav = rawNavigateTo
                  ? sanitizeGuideTourRoute(rawNavigateTo)
                  : null;
                if (rawNavigateTo && !safeNav) {
                  result = { ok: false, error: 'Not a supported Twinkle page.' };
                } else {
                  const currentRoute = `${window.location.pathname}${window.location.search}`;
                  if (safeNav && currentRoute !== safeNav) {
                    navigate(safeNav);
                    await new Promise((resolve) => setTimeout(resolve, 250));
                  }
                  const element = await waitForGuideTargetElement(
                    rawTarget,
                    4_000
                  );
                  if (!element) {
                    result = {
                      ok: false,
                      target: rawTarget,
                      path: safeGuideTourResultPath(
                        `${window.location.pathname}${window.location.search}`
                      ),
                      error:
                        'That button is not visible on the current screen right now.'
                    };
                  } else {
                    const autoDismissMs = Math.max(
                      3_000,
                      Math.min(15_000, Number(payload?.autoDismissMs) || 10_000)
                    );
                    const outcome: any = await showGuideSpotlight({
                      target: rawTarget,
                      element,
                      caption: String(payload?.caption || '').slice(0, 200),
                      assistant: toAgentAssistant(payload?.assistant),
                      autoDismissMs
                    });
                    if (outcome?.shown === false) {
                      result = {
                        ok: false,
                        shown: false,
                        target: rawTarget,
                        path: safeGuideTourResultPath(
                          `${window.location.pathname}${window.location.search}`
                        ),
                        error:
                          outcome?.error ||
                          'Something is covering that control on screen right now.'
                      };
                    } else {
                      result = {
                        ok: true,
                        shown: true,
                        target: rawTarget,
                        path: safeGuideTourResultPath(
                          `${window.location.pathname}${window.location.search}`
                        )
                      };
                    }
                  }
                }
              }
            } else {
              result = { error: `Unknown request ${kind}.` };
            }
          } catch (error: any) {
            result = {
              error: String(error?.message || error),
              ...(tracksWrites ? { code: 'outcome_unknown' } : {})
            };
          }
          if (import.meta.env.DEV && kind !== 'artifact_preview') {
            console.info(
              `[WebsiteAgent] ${kind} ${JSON.stringify(payload || {}).slice(0, 200)} -> ${JSON.stringify(result ?? null).slice(0, 300)}`
            );
          }
          if (tracksWrites) await finishWebsiteAgentDelivery();
          return result;
        },
        respond: (result, claimToken) =>
          socket.emit('website_agent_browser_response', {
            requestId,
            result,
            claimToken
          })
      });
    }
    socket.on('website_agent_browser_request_v2', handleWebsiteAgentRequest);
    return function cleanUp() {
      socket.off('website_agent_browser_request_v2', handleWebsiteAgentRequest);
    };
  }, [navigate, userId]);

  useEffect(() => {
    socket.on('ai_voice_session_started', handleAIVoiceSessionStarted);
    socket.on('disconnect', handleVoiceDisconnected);
    window.addEventListener(
      TWINKLE_SOCKET_AUTH_READY_EVENT,
      reconcileDisconnectedVoice
    );
    window.addEventListener(AI_VOICE_STOP_LOCAL, stopLocalVoicePlayback);
    socket.on('ai_realtime_audio', handleOpenAIAudio);
    socket.on('ai_realtime_response_stopped', handleAssistantResponseStopped);
    socket.on('ai_realtime_input_received', sendAIUIInformation);

    socket.on('ai_message_done', handleAIMessageDone);
    socket.on('chat_message_deleted', handleAIMessageDiscardedForNotify);
    socket.on('chat_message_edited', handleUnfinishedReplyForNotify);
    socket.on('new_ai_message_received', handleReceiveAIMessage);
    socket.on('ai_message_error', handleAIMessageError);
    socket.on('ai_call_duration_updated', handleAICallDurationUpdate);
    socket.on('ai_usage_policy_updated', handleAiUsagePolicyUpdate);
    socket.on('ai_voice_error', handleAIVoiceError);
    socket.on('ai_realtime_error', handleAIVoiceError);
    socket.on('ai_call_max_duration_reached', handleAICallMaxDurationReached);
    socket.on('openai_voice_session_ended', handleAIVoiceSessionEnded);
    socket.on('last_used_files_updated', onUpdateLastUsedFiles);
    socket.on('grammar_generation_progress_update', handleGrammarProgress);
    socket.on('subtitle_translation_progress_update', handleSubtitleProgress);
    socket.on('subtitle_merge_progress_update', handleSubtitleMergeProgress);
    socket.on('ai_file_generated', handleAIFileGenerated);

    return function cleanUp() {
      socket.off('ai_voice_session_started', handleAIVoiceSessionStarted);
      socket.off('disconnect', handleVoiceDisconnected);
      window.removeEventListener(
        TWINKLE_SOCKET_AUTH_READY_EVENT,
        reconcileDisconnectedVoice
      );
      window.removeEventListener(AI_VOICE_STOP_LOCAL, stopLocalVoicePlayback);
      socket.off('ai_realtime_audio', handleOpenAIAudio);
      socket.off(
        'ai_realtime_response_stopped',
        handleAssistantResponseStopped
      );
      socket.off('ai_realtime_input_received', sendAIUIInformation);
      socket.off('ai_message_done', handleAIMessageDone);
      socket.off('chat_message_deleted', handleAIMessageDiscardedForNotify);
      socket.off('chat_message_edited', handleUnfinishedReplyForNotify);
      for (const scheduled of Object.values(
        scheduledAIReplyNotifyRef.current
      )) {
        clearTimeout(scheduled.timer);
      }
      scheduledAIReplyNotifyRef.current = {};
      pendingAIReplyRef.current = {};
      socket.off('new_ai_message_received', handleReceiveAIMessage);
      socket.off('ai_message_error', handleAIMessageError);
      socket.off('ai_call_duration_updated', handleAICallDurationUpdate);
      socket.off('ai_usage_policy_updated', handleAiUsagePolicyUpdate);
      socket.off('ai_voice_error', handleAIVoiceError);
      socket.off('ai_realtime_error', handleAIVoiceError);
      socket.off(
        'ai_call_max_duration_reached',
        handleAICallMaxDurationReached
      );
      socket.off('openai_voice_session_ended', handleAIVoiceSessionEnded);
      socket.off('last_used_files_updated', onUpdateLastUsedFiles);
      socket.off('grammar_generation_progress_update', handleGrammarProgress);
      socket.off(
        'subtitle_translation_progress_update',
        handleSubtitleProgress
      );
      socket.off('subtitle_merge_progress_update', handleSubtitleMergeProgress);
      socket.off('ai_file_generated', handleAIFileGenerated);
    };

    function handleSubtitleProgress(data: {
      channelId: number;
      messageId: number;
      progress: number;
      stage: string;
      current?: number;
      total?: number;
      error?: string;
      warning?: string;
    }) {
      onSetSubtitleTranslationProgress({
        progress: data.progress,
        stage: data.stage,
        current: data.current,
        total: data.total,
        error: data.error,
        warning: data.warning
      });

      onSetChannelState({
        channelId: data.channelId,
        newState: {
          subtitleTranslationProgress: {
            progress: data.progress,
            stage: data.stage,
            messageId: data.messageId,
            current: data.current,
            total: data.total,
            error: data.error,
            warning: data.warning
          }
        }
      });
    }
    function handleGrammarProgress(data: { current: number; total: number }) {
      try {
        const { current, total } = data || { current: 0, total: 10 };
        const clamped = Math.max(0, Math.min(current, total));
        const modalRoot = document.getElementById('modal');
        const hasOpenModal = !!(modalRoot && modalRoot.children.length > 0);
        if (!hasOpenModal) {
          onUpdateGrammarLoadingStatus('');
          onUpdateGrammarGenerationProgress(null);
          return;
        }
        onUpdateGrammarLoadingStatus('');
        if (total && clamped >= total) {
          onUpdateGrammarGenerationProgress(null);
        } else {
          onUpdateGrammarGenerationProgress({ current: clamped, total });
        }
      } catch {
        // no-op
      }
    }

    function handleSubtitleMergeProgress(data: {
      progress: number;
      stage: string;
      error?: string;
    }) {
      onSetSubtitleMergeProgress({
        progress: data.progress,
        stage: data.stage,
        error: data.error
      });
    }

    function handleAssistantResponseStopped(meta?: { callId?: string }) {
      if (!aiVoiceSession.matches(meta?.callId)) return;
      stopLocalVoicePlayback();
    }
    function stopLocalVoicePlayback() {
      voicePlaybackRef.current?.stop();
      voicePlaybackRef.current = null;
    }

    function handleAICallMaxDurationReached(meta?: { callId?: string }) {
      if (!aiVoiceSession.matches(meta?.callId)) return;
      // said here and where they were talking: a call that just stops looks broken
      showToast({ message: batteryEmptyMessage });
      onSetAICallEnding(false);
      onSetAICall(null);
      void endAiVoiceCall(false, batteryEmptyMessage).catch(() => {});
    }

    function handleAIVoiceSessionStarted({
      channelId,
      assistantName,
      callId,
      topicId,
      history
    }: {
      channelId: number;
      callId?: string;
      topicId?: number;
      history?: any[];
      assistantName: 'Zero' | 'Ciel';
    }) {
      const requested = aiVoiceSession.getSnapshot();
      if (
        requested.channelId !== channelId ||
        requested.topicId !== (topicId || 0) ||
        !aiVoiceSession.started(callId, assistantName)
      )
        return;
      if (Array.isArray(history))
        seedAssistantTranscript(history, channelId, topicId || 0);
      openAssistantDock(assistantName, undefined, topicId || 0);
      aiCallChannelIdRef.current = channelId;
      onSetAICallEnding(false);
      onSetAICall(channelId, assistantName);
      // Whoever they call becomes their pick: Home shows them, and read-aloud
      // uses their voice.
      if (assistantName === 'Zero' || assistantName === 'Ciel') {
        saveHomeCallAssistant(userIdRef.current, assistantName);
      }
      sendAIUIInformation();
    }

    function reconcileDisconnectedVoice() {
      if (
        aiVoiceSession.getSnapshot().phase === 'ending' &&
        needsVoiceReconciliation()
      )
        void endAiVoiceCall(false).catch(() => {});
    }
    function handleVoiceDisconnected() {
      aiVoiceSession.disconnected();
      clearVoiceState();
    }
    function handleAIVoiceSessionEnded(meta?: { callId?: string }) {
      if (!aiVoiceSession.ended(meta?.callId)) return;
      clearVoiceState();
    }
    function clearVoiceState() {
      aiCallChannelIdRef.current = 0;
      stopLocalVoicePlayback();
      onSetAICallEnding(false);
      onSetAICall(null);
    }

    function handleOpenAIAudio(
      base64AudioDelta: string,
      meta?: { callId?: string }
    ) {
      if (
        !aiCallChannelIdRef.current ||
        !aiVoiceSession.matches(meta?.callId) ||
        aiVoiceSession.getSnapshot().phase !== 'voice'
      )
        return;
      if (base64AudioDelta) {
        const audioBuffer = base64ToArrayBuffer(base64AudioDelta);
        if (audioBuffer.byteLength > 0) {
          playAudioChunk(audioBuffer);
        } else {
          console.error('Received empty audio buffer');
        }
      } else {
        console.error('Received empty base64 audio delta');
      }
    }

    function playAudioChunk(arrayBuffer: ArrayBuffer) {
      try {
        const callId = aiVoiceSession.getSnapshot().callId || undefined;
        voicePlaybackRef.current ||= new AiVoicePlayback(
          new window.AudioContext({
            sampleRate: 24_000,
            latencyHint: 'interactive'
          }),
          (speaking) => aiVoiceSession.setSpeaking(callId, speaking)
        );
        voicePlaybackRef.current.enqueue(arrayBuffer);
      } catch (error) {
        console.error('Error processing call audio:', error);
      }
    }

    function handleAIMessageDone(channelId: number, messageId?: number) {
      const normalizedMessageId = Number(messageId || 0);
      const pendingReply = pendingAIReplyRef.current[channelId];
      onFinishAIMessage({
        channelId,
        messageId: normalizedMessageId || undefined
      });
      if (
        !pendingReply ||
        (normalizedMessageId && pendingReply.messageId !== normalizedMessageId)
      ) {
        return;
      }
      delete pendingAIReplyRef.current[channelId];
      if (!document.hidden) return;
      // The terminal error/delete event normally arrives before done. Keep a
      // short grace period for rolling deployments and network reordering.
      cancelScheduledAIReplyNotification({ channelId });
      scheduledAIReplyNotifyRef.current[channelId] = {
        messageId: pendingReply.messageId,
        timer: setTimeout(() => {
          delete scheduledAIReplyNotifyRef.current[channelId];
          if (
            !document.hidden ||
            !shouldShowBackgroundAiReplyNotification({
              channelId,
              settings: chatNotificationSettingsRef.current,
              userId: userIdRef.current
            })
          ) {
            return;
          }
          showDesktopNotification({
            title: `${pendingReply.aiName} replied`,
            body: 'Click to view the reply',
            tag: `chat-${channelId}`,
            onClick: () =>
              navigate(
                `/chat/${pendingReply.pathId}${
                  pendingReply.topicId ? `/topic/${pendingReply.topicId}` : ''
                }`
              )
          });
        }, 2000)
      };
    }

    function cancelScheduledAIReplyNotification({
      channelId,
      messageId
    }: {
      channelId: number;
      messageId?: number;
    }) {
      const scheduled = scheduledAIReplyNotifyRef.current[channelId];
      if (!scheduled) return;
      if (messageId && scheduled.messageId !== messageId) return;
      clearTimeout(scheduled.timer);
      delete scheduledAIReplyNotifyRef.current[channelId];
    }

    function handleUnfinishedReplyForNotify({
      channelId,
      messageId,
      editedMessage,
      settings
    }: {
      channelId: number;
      messageId: number;
      editedMessage?: string;
      settings?: Record<string, unknown>;
    }) {
      if (
        !editedMessage?.trim() &&
        (settings?.websiteAgentOutcome === 'empty' ||
          settings?.websiteAgentOutcome === 'incomplete')
      ) {
        handleAIMessageDiscardedForNotify({ channelId, messageId });
      }
    }

    function handleAIMessageDiscardedForNotify({
      channelId,
      messageId
    }: {
      channelId: number;
      messageId: number;
    }) {
      if (pendingAIReplyRef.current[channelId]?.messageId === messageId) {
        delete pendingAIReplyRef.current[channelId];
      }
      cancelScheduledAIReplyNotification({ channelId, messageId });
    }

    function handleReceiveAIMessage({
      message,
      channelId
    }: {
      message: any;
      channelId: number;
    }) {
      const currentChannelsObj = channelsObjRef.current;
      const currentPageVisible = pageVisibleRef.current;
      const currentSubchannelId = Number(subchannelIdRef.current || 0);
      const channelState = currentChannelsObj[channelId];
      const channelSummaryIsNeeded = chatRealtimeChannelNeedsCanonicalSummary({
        channel: channelState,
        isListed: listedChannelIdsRef.current.has(Number(channelId))
      });
      // AI replies use their own socket event and never pass through the
      // generic chat receipt handler. Invalidate older writer snapshots before
      // either applying this message or reconciling its read watermark.
      markChatUnreadActivity();
      if (channelState?.id) {
        onConfirmCanonicalAIGeneration({ channelId, message });
      }
      const isZeroMessage = message.userId === ZERO_TWINKLE_ID;
      const computedPathId =
        currentChannelsObj[channelId]?.pathId ??
        Number(channelId) + Number(CHAT_ID_BASE_NUMBER);
      const existingPendingReply = pendingAIReplyRef.current[channelId];
      if (
        !existingPendingReply ||
        Number(message.id || 0) >= Number(existingPendingReply.messageId || 0)
      ) {
        pendingAIReplyRef.current[channelId] = {
          aiName: isZeroMessage ? 'Zero' : 'Ciel',
          messageId: message.id,
          pathId: computedPathId,
          topicId: Number(message.subjectId || message.targetSubject?.id) || 0
        };
      }
      const messageIsForActiveChannel =
        channelId === activeChatChannelIdRef.current;
      const messageScopeIsActivelyVisible = Boolean(
        messageIsForActiveChannel &&
        currentPageVisible &&
        usingChatRef.current &&
        currentSubchannelId === 0
      );
      const appliedMessage = {
        ...message,
        channelId,
        profilePicUrl:
          message.userId === ZERO_TWINKLE_ID ? ZERO_PFP_URL : CIEL_PFP_URL
      };
      if (messageScopeIsActivelyVisible) {
        // The AI placeholder was persisted before this server event, but it is
        // not in channelsObj until the reducer below runs. Carry that exact
        // confirmed id into the writer-backed read mutation so the arriving
        // reply, rather than only the previous message, becomes read.
        void reconcileChannelLastRead(channelId, appliedMessage);
        onReceiveMessage({
          message: appliedMessage,
          pageVisible: currentPageVisible,
          usingChat: usingChatRef.current,
          currentSubchannelId
        });
      } else if (messageIsForActiveChannel) {
        // The selected channel remains mounted while Safari is hidden or the
        // user is on another section. Do not mark that unseen AI reply read;
        // hydrate its scoped and global unread projections from the writer.
        void reconcileChannelUnreadActivity({
          channelId,
          includeChannelSummary: channelSummaryIsNeeded
        });
        onReceiveMessage({
          message: appliedMessage,
          pageVisible: currentPageVisible,
          usingChat: usingChatRef.current,
          currentSubchannelId
        });
      } else {
        void reconcileChannelUnreadActivity({
          channelId,
          includeChannelSummary: channelSummaryIsNeeded
        });
        const prevChannelObj = currentChannelsObj[channelId];
        const aiUsername = isZeroMessage ? 'Zero' : 'Ciel';
        const aiUserId = isZeroMessage ? ZERO_TWINKLE_ID : CIEL_TWINKLE_ID;
        const aiProfilePicUrl = isZeroMessage ? ZERO_PFP_URL : CIEL_PFP_URL;
        onReceiveMessageOnDifferentChannel({
          pageVisible: currentPageVisible,
          usingChat: usingChatRef.current,
          isMyMessage: false,
          deferChannelListProjection: channelSummaryIsNeeded,
          message: appliedMessage,
          channel: {
            id: channelId,
            pathId: computedPathId,
            channelName: prevChannelObj?.channelName || aiUsername,
            twoPeople: prevChannelObj?.twoPeople ?? true,
            members: prevChannelObj?.members || [
              {
                id: aiUserId,
                username: aiUsername,
                profilePicUrl: aiProfilePicUrl
              }
            ],
            isHidden: false
          }
        });
        if (!channelState?.id) {
          // Keep the confirmed placeholder and subsequent stream deltas in a
          // non-rendered cache while the canonical summary decides whether
          // this channel belongs in the sidebar.
          onConfirmCanonicalAIGeneration({ channelId, message });
        }
      }
    }

    function handleAIMessageError({
      channelId,
      messageId,
      content,
      error,
      errorType,
      settings
    }: {
      channelId: number;
      messageId: number;
      content?: string;
      error?: string;
      errorType?: 'moderation' | 'general' | 'declined' | 'output_limit';
      settings?: Record<string, unknown>;
    }) {
      handleAIMessageDiscardedForNotify({ channelId, messageId });
      if (settings) {
        onApplyCanonicalAIMessageFailure({
          channelId,
          messageId,
          content,
          settings
        });
      } else {
        onFinishAIMessage({ channelId, messageId });
        console.error('AI message failure lacked canonical settings', {
          channelId,
          messageId,
          error: error || 'An error occurred',
          errorType: errorType || 'general'
        });
      }
    }

    function handleAICallDurationUpdate({
      totalDuration
    }: {
      totalDuration: number;
    }) {
      onUpdateTodayStats({
        newStats: {
          aiCallDuration: totalDuration
        }
      });
    }

    function handleAiUsagePolicyUpdate({
      aiUsagePolicy
    }: {
      aiUsagePolicy: any;
    }) {
      onUpdateTodayStats({
        newStats: {
          aiUsagePolicy
        }
      });
    }

    function handleAIVoiceError({
      aiUsagePolicy,
      error,
      callId,
      ...denial
    }: {
      aiUsagePolicy?: any;
      error?: string;
      callId?: string;
      code?: string;
      feature?: string;
      wayIn?: boolean;
    } = {}) {
      if (!aiVoiceSession.matches(callId)) return;
      noticePlanNeeded(denial);
      if (aiUsagePolicy) {
        handleAiUsagePolicyUpdate({ aiUsagePolicy });
      }
      if (aiCallChannelIdRef.current && error) showToast({ message: error });
      void endAiVoiceCall(
        false,
        error || 'The call ended. You can keep typing.'
      ).catch(() => {});
      clearVoiceState();
    }

    function handleAIFileGenerated({
      channelId,
      messageId,
      file
    }: {
      channelId: number;
      messageId: number;
      file: {
        fileName: string;
        filePath: string;
        fileSize: number;
      };
    }) {
      onUpdateAIGeneratedFile({
        channelId,
        messageId,
        fileName: file.fileName,
        filePath: file.filePath,
        fileSize: file.fileSize
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function sendAIUIInformation() {
    if (!aiCallChannelIdRef.current) {
      return;
    }
    const mainContent = document.getElementById('react-view');
    const modalContent = document.getElementById('modal');
    const outerLayerContent = document.getElementById('outer-layer');
    let essentialContent = '';

    if (mainContent) {
      essentialContent += 'MAIN:\n';
      essentialContent += extractAiVoiceScreenHTML(mainContent);
      essentialContent += '\n';
    }

    if (modalContent) {
      essentialContent += 'MODAL:\n';
      essentialContent += extractAiVoiceScreenHTML(modalContent);
      essentialContent += '\n';
    }

    if (outerLayerContent) {
      essentialContent += 'OVERLAY:\n';
      essentialContent += extractAiVoiceScreenHTML(outerLayerContent);
    }

    const agentOverlays = describeWebsiteAgentOverlays();
    if (agentOverlays) {
      essentialContent += `\nSHOWN BY YOU (the assistant) ON THE SCREEN:\n${agentOverlays}\n`;
    }

    const uiInformation = essentialContent.trim();
    if (uiInformation === lastScreenInformationRef.current) return;
    lastScreenInformationRef.current = uiInformation;
    socket.emit('ai_ui_information_input', { uiInformation });
  }

  function base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = window.atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }
}
