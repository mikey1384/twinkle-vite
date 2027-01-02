import type { BuildGiftOptions } from '~/helpers/buildCeo';
import type { DutyChoice, SuggestionDuty } from '~/helpers/websiteSuggestionDuty';
import type { PrivateAnswer } from '~/helpers/websiteSuggestionThread';
import { setFullBatteryUnits } from '~/helpers/battery';
import {
  normalizeVocabRouletteOdds,
  toVocabRouletteSpinResult
} from '~/helpers/vocabRouletteOdds';
import type { SharedMediaPage, SharedMediaQuery, SharedAttachment } from '~/helpers/chatSharedMedia';
import { getMemberPageQuery, resolveMemberPage } from '../Chat/memberPage';
import type { PlayerWorld } from '../Chat/worldFrame';
import URL from '~/constants/URL';
import { trackCoinSpend, trackEvent } from '~/helpers/analytics';
import { RequestHelpers } from '~/types';
import request, { type RequestAttemptTiming } from './axiosInstance';
import axios from 'axios';
import { attemptUpload, emitAdminTelemetry } from '~/helpers';
import {
  emitPromptStudioCloneConfirmed,
  emitPromptStudioShareStateUpdated
} from '~/constants/systemPrompt';
import { pollCanonicalRequestStatus } from '~/helpers/aiImageStatus';
import {
  acceptAICardSummonQuotaMutationProjection,
  acceptAICardSummonQuotaReadProjection,
  captureAICardSummonQuotaProjectionRequest
} from '~/helpers/aiCardSummonQuotaProjection';
import { recordChatBootstrapEvent } from '~/helpers/chatBootstrapDebug';
import type { ChatPinScope } from '~/helpers/chatPins';
import {
  changeChatMembership,
  type ConfirmTeam,
  type TeamAction
} from '~/helpers/teamMembership';
import {
  bindRequestToAccount,
  bindRequestToRequiredAccount,
  isAccountChangedError
} from '~/helpers/authTokenIdentity';
import { getPresencePageSessionId } from '~/helpers/presenceContinuity';
import type {
  TopicBrain,
  TopicBrainProposal,
  TopicBrainVersion,
  TopicBrainVersionSummary
} from '~/helpers/topicBrain';

export default function chatRequestHelpers({
  auth: baseAuth,
  handleError
}: RequestHelpers) {
  // This website marks a Lumine reply as read when the project owner watches it
  // finish, so the server may count her replies as unread for them.
  const auth: typeof baseAuth = () => {
    const config = baseAuth();
    return {
      ...config,
      headers: { ...config.headers, 'x-twinkle-lumine-reply-alerts': '1' }
    };
  };
  let chatReadRequestSequence = 0;

  async function changeMembership(
    action: TeamAction,
    channelId: number,
    expectedUserId?: number,
    confirm?: ConfirmTeam,
    teamBuildId?: number
  ) {
    const { config, assertStillBound } = bindRequestToAccount(auth, expectedUserId);
    try {
      return await changeChatMembership({
        action,
        channelId,
        viewerId: expectedUserId,
        teamBuildId,
        assertStillBound,
        confirm,
        async ask(team) {
          await request.post(
            `${URL}/build/${team.buildId}/collaboration-requests`,
            {
              joinMode: 'invite_only',
              expectedOwnerUserId: team.ownerId,
              message: ''
            },
            { ...config, meta: { maxRetries: 0 } }
          );
        },
        async send(fields) {
          const options = fields ? { ...config, meta: { maxRetries: 0 } } : config;
          const response = action === 'join'
            ? await request.post(
                `${URL}/chat/invitation/accept`, { channelId, ...fields }, options
              )
            : await request.delete(`${URL}/chat/channel`, {
                ...options, params: { channelId, teamBuildId, ...fields }
              });
          return response.data;
        }
      });
    } catch (error) {
      if (isAccountChangedError(error)) throw error;
      return handleError(error);
    }
  }

  function wordleRequestOptions() {
    return {
      ...auth(),
      meta: {
        channel: 'ui' as const,
        totalTimeoutMs: 20000,
        maxRetries: 0
      }
    };
  }

  function nextChatReadRequestTelemetry() {
    chatReadRequestSequence += 1;
    return {
      readRequestId: `chat-read-${Date.now()}-${chatReadRequestSequence}`,
      readRequestSequence: chatReadRequestSequence
    };
  }

  function getWordMasterBreakPayload(error: any) {
    if (
      error?.response?.status === 423 &&
      error?.response?.data?.wordMasterBreak
    ) {
      return error.response.data;
    }
    return null;
  }

  function handleChatError(error: any) {
    const status = error?.response?.status;
    const data = error?.response?.data;
    if (status === 401 || status === 301) {
      return handleError(error);
    }
    const errorCode = typeof data?.code === 'string' ? data.code : '';
    if (
      status &&
      data &&
      typeof data === 'object' &&
      (data.aiUsagePolicy ||
        (data.card && typeof data.card === 'object') ||
        errorCode.startsWith('zero_ciel_ai_') ||
        // who can post in this topic: the reply carries the topic's rule
        errorCode === 'topic_posting_restricted' ||
        // the same for a Team Chat
        errorCode === 'team_chat_posting_restricted')
    ) {
      return Promise.reject({
        status,
        ...data,
        message: data.message || data.error || 'An unexpected error occurred'
      });
    }
    return handleError(error);
  }

  async function loadCanonicalChatRequestStatus({
    path,
    payload,
    fallbackError
  }: {
    path: string;
    payload: Record<string, unknown>;
    fallbackError: string;
  }) {
    try {
      const { data } = await request.post(`${URL}${path}`, payload, auth());
      return data;
    } catch (statusError: any) {
      const responseData = statusError?.response?.data;
      let normalizedStatusError: any = null;
      try {
        await handleChatError(statusError);
      } catch (handledStatusError) {
        normalizedStatusError = handledStatusError;
      }
      return {
        success: false,
        generationStatus: responseData?.status || 'unknown',
        error:
          responseData?.error ||
          normalizedStatusError?.message ||
          fallbackError,
        code: responseData?.code || normalizedStatusError?.code,
        retryable:
          responseData?.retryable === true ||
          normalizedStatusError?.isTransportError === true,
        retryAfterSeconds:
          responseData?.retryAfterSeconds ||
          normalizedStatusError?.retryAfterSeconds,
        isTransportError: normalizedStatusError?.isTransportError === true
      };
    }
  }

  async function loadCanonicalChatChannelUnreadState({
    channelId,
    subchannelId = 0,
    includeSidebarState = false,
    includeChannelSummary = false
  }: {
    channelId: number;
    subchannelId?: number;
    includeSidebarState?: boolean;
    includeChannelSummary?: boolean;
  }) {
    const { data } = await request.get(
      `${URL}/chat/channel/unread-state?channelId=${channelId}&subchannelId=${subchannelId}${
        includeSidebarState ? '&includeSidebarState=1' : ''
      }${includeChannelSummary ? '&includeChannelSummary=1' : ''}`,
      {
        ...auth(),
        meta: {
          collapseKey: null,
          enforceTimeout: true,
          allowExtendedTimeout: false
        }
      }
    );
    return data;
  }

  async function recoverCanonicalChatChannelUnreadState({
    channelId,
    subchannelId = 0,
    writeError
  }: {
    channelId: number;
    subchannelId?: number;
    writeError: unknown;
  }) {
    try {
      // A lost POST response has an unknown outcome. The writer snapshot is
      // authoritative whether the mutation committed or failed, so callers
      // never need to guess or synthesize a read state.
      return await loadCanonicalChatChannelUnreadState({
        channelId,
        subchannelId,
        includeSidebarState: subchannelId === 0
      });
    } catch (readError) {
      // Prefer the failed canonical read because it reflects the current
      // connectivity/auth state, falling back to the original write failure
      // only for runtimes that reject without an error value.
      return handleError(readError || writeError);
    }
  }

  return {
    async requestLandTrade(
      userId: number,
      action: string,
      payload: Record<string, unknown>
    ) {
      const binding = bindRequestToRequiredAccount(auth, userId);
      try {
        const { data } = await request.post(
          `${URL}/build/world/land-trades/${action}`,
          payload,
          binding.config
        );
        binding.assertStillBound();
        return data;
      } catch (error: any) {
        binding.assertStillBound();
        throw new Error(
          error.response?.data?.error ||
            'Could not confirm this trade. Check again before retrying.'
        );
      }
    },
    async loadWebsiteSuggestionDuty(userId: number): Promise<SuggestionDuty> {
      const binding = bindRequestToRequiredAccount(auth, userId);
      const { data } = await request.get(
        `${URL}/chat/website-suggestions/duty`,
        { ...binding.config, timeout: 12000 }
      );
      binding.assertStillBound();
      return data;
    },
    async saveWebsiteSuggestionDuty(
      userId: number,
      choice: DutyChoice
    ): Promise<SuggestionDuty> {
      const binding = bindRequestToRequiredAccount(auth, userId);
      const { data } = await request.post(
        `${URL}/chat/website-suggestions/duty`,
        choice,
        { ...binding.config, timeout: 12000 }
      );
      binding.assertStillBound();
      return data;
    },
    async loadWebsiteSuggestionThread(userId: number, messageId: number) {
      const binding = bindRequestToRequiredAccount(auth, userId);
      const { data } = await request.get(
        `${URL}/chat/website-suggestions/${messageId}/thread`,
        { ...binding.config, timeout: 12000 }
      );
      binding.assertStillBound();
      return data;
    },
    async answerWebsiteSuggestionThread(
      userId: number,
      messageId: number,
      answer: PrivateAnswer
    ) {
      const binding = bindRequestToRequiredAccount(auth, userId);
      const { data } = await request.post(
        `${URL}/chat/website-suggestions/${messageId}/thread`,
        answer,
        { ...binding.config, timeout: 12000 }
      );
      binding.assertStillBound();
      return data;
    },
    async loadWebsiteSuggestionStatuses(userId: number, messageIds: number[]) {
      const binding = bindRequestToRequiredAccount(auth, userId);
      const { data } = await request.post(
        `${URL}/chat/website-suggestions/statuses`,
        { messageIds },
        { ...binding.config, timeout: 12000 }
      );
      binding.assertStillBound();
      return data.suggestions;
    },
    async loadChatSharedMedia(input: SharedMediaQuery): Promise<SharedMediaPage> {
      try {
        const { data } = await request.get(`${URL}/chat/shared-media`, { ...auth(), params: input });
        return data;
      } catch (error) { return handleError(error); }
    },
    async loadChatSharedMediaItem(input: { channelId: number; messageId: number; download?: boolean }): Promise<SharedAttachment> {
      try {
        const { data } = await request.get(`${URL}/chat/shared-media/item`, { ...auth(), params: input });
        return data;
      } catch (error) { return handleError(error); }
    },
    async loadChatPins(input: ChatPinScope & { beforeId?: number }) {
      try {
        const { data } = await request.get(`${URL}/chat/pins`, {
          ...auth(),
          params: input
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateChatPin(
      input: ChatPinScope & { messageId: number; pinned: boolean }
    ) {
      try {
        const { data } = await request.put(`${URL}/chat/pins`, input, auth());
        return data;
      } catch (error: any) {
        if (error?.response?.status === 401) return handleError(error);
        throw new Error(
          error?.response?.data?.error ||
            'Couldn’t update this pin. Please try again.'
        );
      }
    },
    async loadChatPinContext(
      input: ChatPinScope & {
        messageId: number;
        cursor?: number;
        direction?: 'older' | 'newer';
      }
    ) {
      try {
        const { data } = await request.get(`${URL}/chat/pins/context`, {
          ...auth(),
          params: input
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async requestFirestarMarket(
      userId: number,
      channelId: number,
      operation: string,
      payload: Record<string, unknown>
    ) {
      const { config, assertStillBound } = bindRequestToRequiredAccount(auth, userId);
      try {
        const { data } = await request.post(
          `${URL}/chat/player-rooms/firestar/market`,
          { channelId, operation, payload },
          { ...config, meta: { maxRetries: 0 } }
        );
        assertStillBound();
        return data;
      } catch (error: any) {
        assertStillBound();
        const data = error?.response?.data;
        const message = typeof data?.error === 'string' ? data.error : data?.message;
        throw Object.assign(new Error(
          typeof message === 'string' ? message : 'Could not open Firestar Atlas.'
        ), { code: data?.code, details: data?.details, status: error?.response?.status });
      }
    },
    async loadPlayerRooms(userId: number) {
      const { config, assertStillBound } = bindRequestToRequiredAccount(auth, userId);
      const { data } = await request.get(`${URL}/chat/player-rooms`, config);
      assertStillBound();
      return data;
    },
    async loadPlayerHistory(userId: number, world: PlayerWorld, before?: string) {
      const binding = bindRequestToRequiredAccount(auth, userId);
      try {
        const { data } = await request.get(
          `${URL}/chat/player-rooms/${world}/history`,
          {
            ...binding.config,
            params: before ? { before } : {},
            meta: { collapseKey: null, totalTimeoutMs: 15000, maxRetries: 0 }
          }
        );
        binding.assertStillBound();
        return data;
      } catch (error) {
        binding.assertStillBound();
        return handleError(error);
      }
    },
    async acceptInvitation(channelId: number, expectedUserId?: number, confirm?: ConfirmTeam) {
      return changeMembership('join', channelId, expectedUserId, confirm);
    },
    async acceptTrade({
      channelId,
      transactionId,
      reviewedBuildIds,
      reviewedBatteryUnits,
      reviewedMaterials,
      reviewedProjectShares
    }: {
      channelId: number;
      transactionId: number;
      reviewedBuildIds?: number[];
      reviewedBatteryUnits?: number;
      reviewedMaterials?: {
        offer: Array<{ itemSlug: string; quantity: number }>;
        want: Array<{ itemSlug: string; quantity: number }>;
      };
      reviewedProjectShares?: {
        offer: Array<{ buildId: number; shares: number }>;
        want: Array<{ buildId: number; shares: number }>;
      };
    }) {
      try {
        const { data } = await request.put(
          `${URL}/chat/trade/accept`,
          {
            channelId,
            transactionId,
            reviewedBuildIds,
            reviewedBatteryUnits,
            reviewedMaterials,
            reviewedProjectShares
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadTradeProjectShares({
      partnerId,
      type
    }: {
      partnerId: number;
      type: 'offer' | 'want';
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/trade/project-shares?partnerId=${partnerId}&type=${type}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async burnAICard(cardId: number) {
      try {
        const {
          data: { card, newXp, newCoins }
        } = await request.delete(
          `${URL}/chat/aiCard/burn?cardId=${cardId}`,
          auth()
        );
        return { card, newXp, newCoins };
      } catch (error) {
        return handleError(error);
      }
    },
    async distillAICard({
      cardId,
      clientRequestId,
      yieldVersion = 2
    }: {
      cardId: number;
      clientRequestId: string;
      // the server preview version whose items the member confirmed
      yieldVersion?: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/aiCard/distill`,
          { cardId, clientRequestId, yieldVersion },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async buyAICard(cardId: number, maxPrice: number, userId: number) {
      const binding = bindRequestToRequiredAccount(auth, userId);
      if (!Number.isSafeInteger(maxPrice) || maxPrice <= 0) {
        throw new Error('Missing confirmed purchase price');
      }
      try {
        const { data } = await request.request({
          ...binding.config,
          method: 'put',
          url: `${URL}/ai-card/buy`,
          data: { cardId, maxPrice },
          meta: { maxRetries: 0 }
        });
        binding.assertStillBound();
        trackEvent('ai_card_buy', { card_id: Number(cardId) });
        trackCoinSpend('ai_card');
        return data;
      } catch (error) {
        binding.assertStillBound();
        return handleError(error);
      }
    },
    async buyChatSubject(channelId: number) {
      try {
        const {
          data: { coins, topic }
        } = await request.put(
          `${URL}/chat/chatSubject/buy`,
          {
            channelId
          },
          auth()
        );
        trackCoinSpend('chat_topic');
        return {
          coins,
          topic
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async buyChatTheme({
      channelId,
      theme
    }: {
      channelId: number;
      theme: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/chat/theme/buy`,
          {
            channelId,
            theme
          },
          auth()
        );
        trackCoinSpend('chat_theme');
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async cancelAIMessage({ AIMessageId }: { AIMessageId: number }) {
      try {
        const queryParams = new URLSearchParams();
        queryParams.append('AIMessageId', AIMessageId.toString());

        const url = `${URL}/chat/aiMessage?${queryParams.toString()}`;

        await request.delete(url, auth());
        return { success: true };
      } catch (error) {
        return handleError(error);
      }
    },
    async closeTransaction({
      transactionId,
      channelId,
      cancelReason
    }: {
      transactionId: number;
      channelId: number;
      cancelReason: string;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/chat/trade?transactionId=${transactionId}&channelId=${channelId}${
            cancelReason ? `&cancelReason=${cancelReason}` : ''
          }`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async changeChannelOwner({
      channelId,
      newOwner
    }: {
      channelId: number;
      newOwner: object;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/chat/owner`,
          { channelId, newOwner },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async checkTransactionPossible(transactionId: number) {
      try {
        const {
          data: { disableReason, responsibleParty, isDisabled }
        } = await request.get(
          `${URL}/chat/trade/check?transactionId=${transactionId}`,
          auth()
        );
        return { disableReason, responsibleParty, isDisabled };
      } catch (error) {
        return handleError(error);
      }
    },
    // Battery picker data for a trade with this partner (canonical values).
    async loadBatteryTradeInfo(partnerId: number) {
      try {
        const { data } = await request.get(
          `${URL}/chat/trade/battery?partnerId=${Number(partnerId)}`,
          auth()
        );
        setFullBatteryUnits(data?.fullBatteryUnits);
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // The live deliverability verdict of open trade cards on screen.
    async loadTradeDeliverability(ids: number[]) {
      try {
        const { data } = await request.get(
          `${URL}/chat/trade/deliverability?ids=${ids
            .map((id) => Number(id))
            .filter((id) => id > 0)
            .join(',')}`,
          auth()
        );
        return (data?.deliverability || {}) as Record<
          number,
          { ok: boolean; reason: string | null; responsibleUserId: number | null }
        >;
      } catch (error) {
        return handleError(error);
      }
    },
    async checkChatAccessible(pathId: number) {
      try {
        const {
          data: { isAccessible, isPublic, channelId, stayOnPath }
        } = await request.get(`${URL}/chat/check/accessible?pathId=${pathId}`, {
          ...auth(),
          timeout: 10000,
          meta: {
            collapseKey: null
          }
        });
        return { isAccessible, isPublic, channelId, stayOnPath };
      } catch (error) {
        return handleError(error);
      }
    },
    async createNewChat({
      channelName,
      isClosed,
      isPublic,
      selectedUsers = []
    }: {
      channelName: string;
      isClosed: boolean;
      // API 2.7.65: optional, defaults to a private group
      isPublic?: boolean;
      selectedUsers?: number[];
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/channel`,
          {
            channelName,
            isClosed,
            ...(isPublic === true ? { isPublic: true } : {}),
            selectedUsers
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async cancelChessRewind(channelId: number) {
      try {
        const {
          data: { messageId, cancelMessage, timeStamp }
        } = await request.put(
          `${URL}/chat/chess/rewind/cancel`,
          { channelId },
          auth()
        );
        return { messageId, cancelMessage, timeStamp };
      } catch (error) {
        return handleError(error);
      }
    },
    async declineChessRewind(channelId: number) {
      try {
        const {
          data: { messageId, declineMessage, timeStamp }
        } = await request.post(
          `${URL}/chat/chess/rewind/decline`,
          { channelId },
          auth()
        );
        return { messageId, declineMessage, timeStamp };
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteChatSubject(subjectId: number) {
      try {
        await request.delete(
          `${URL}/chat/chatSubject?subjectId=${subjectId}`,
          auth()
        );
        return { success: true };
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteChatMessage({
      messageId,
      isUndo
    }: {
      messageId: number;
      isUndo: boolean;
    }) {
      try {
        const {
          data: { success, isRecovered, deletionEvent }
        } = await request.delete(
          `${URL}/chat/message?messageId=${messageId}${
            isUndo ? '&isUndo=1' : ''
          }`,
          auth()
        );
        return { success, isRecovered, deletionEvent };
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteAIChatFile(fileId: number) {
      try {
        await request.delete(`${URL}/chat/file/ai?fileId=${fileId}`, auth());
        return { success: true };
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteTopic({
      topicId,
      channelId
    }: {
      topicId: number;
      channelId: number;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/chat/topic?topicId=${topicId}&channelId=${channelId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadDeletedTopics({ channelId }: { channelId: number }) {
      try {
        const {
          data: { topics }
        } = await request.get(
          `${URL}/chat/topic/deleted?channelId=${channelId}`,
          auth()
        );
        return topics;
      } catch (error) {
        return handleError(error);
      }
    },
    async restoreDeletedTopic({
      channelId,
      topicId
    }: {
      channelId: number;
      topicId: number;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/chat/topic/restore`,
          { channelId, topicId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async permanentlyDeleteTopic({
      channelId,
      topicId
    }: {
      channelId: number;
      topicId: number;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/chat/topic/permanentlyDelete`,
          { channelId, topicId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async reportChatMessage({
      messageId,
      reason,
      note
    }: {
      messageId: number;
      reason: string;
      note?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/message/report`,
          { messageId, reason, note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // A member's platinum cover photo, through the same report pipeline.
    // coverKey: the photo the member was looking at (refused if it changed)
    async reportProfileCover({
      userId,
      coverKey,
      reason,
      note
    }: {
      userId: number;
      coverKey: string;
      reason: string;
      note?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/profile-cover/report`,
          { userId, coverKey, reason, note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // A shared-moment notice, from its Report button: the revision on screen.
    async reportSocialMoment({
      momentId,
      revision,
      reason,
      note
    }: {
      momentId: number;
      revision: number;
      reason: string;
      note?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/social-moment/report`,
          { momentId, revision, reason, note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async reportGrammarQuestion(params: {
      questionId: number;
      questionVersion?: number;
      runId: number;
      position: number;
      note: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/grammar-question/report`,
          params,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async reportWordBattleQuestion(params: {
      mode: 'battle' | 'rehunt' | 'practice';
      playId: number;
      questionIndex: number;
      claimIndex?: number | null;
      note: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/word-battle-question/report`,
          params,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadBlockedUsers() {
      try {
        const { data } = await request.get(`${URL}/chat/blocks`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async blockUser(userId: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/blocks`,
          { userId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async unblockUser(userId: number) {
      try {
        const { data } = await request.delete(
          `${URL}/chat/blocks?userId=${Number(userId)}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async bookmarkChatMessage({
      messageId,
      channelId,
      topicId
    }: {
      messageId: number;
      channelId: number;
      topicId?: number;
    }) {
      try {
        const {
          data: { bookmark }
        } = await request.put(
          `${URL}/chat/ai/bookmark`,
          { messageId, channelId, topicId },
          auth()
        );
        return bookmark;
      } catch (error) {
        return handleError(error);
      }
    },
    async unbookmarkChatMessage({
      messageId,
      channelId,
      topicId
    }: {
      messageId: number;
      channelId: number;
      topicId?: number;
    }) {
      try {
        const data = await request.delete(
          `${URL}/chat/ai/bookmark?messageId=${messageId}&channelId=${channelId}${
            topicId ? `&topicId=${topicId}` : ''
          }`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // The topic brain (API helpers/topicBrain.ts): what Zero or Ciel keep in
    // mind for one of the member's own topics. Every write answers with the
    // canonical brain; the page shows only that.
    async loadTopicBrain({
      channelId,
      topicId
    }: {
      channelId: number;
      topicId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/topic/brain?channelId=${channelId}&topicId=${topicId}`,
          auth()
        );
        return data as { brain: TopicBrain };
      } catch (error) {
        return handleError(error);
      }
    },
    async saveTopicBrainNotes({
      channelId,
      topicId,
      baseRevision,
      notes,
      fromFile = false
    }: {
      channelId: number;
      topicId: number;
      baseRevision: number;
      notes: string;
      fromFile?: boolean;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/chat/topic/brain`,
          { channelId, topicId, baseRevision, notes, fromFile },
          auth()
        );
        return data as { brain: TopicBrain };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadTopicBrainVersions({
      channelId,
      topicId
    }: {
      channelId: number;
      topicId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/topic/brain/versions?channelId=${channelId}&topicId=${topicId}`,
          auth()
        );
        return data as { versions: TopicBrainVersionSummary[] };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadTopicBrainVersion({
      channelId,
      topicId,
      versionId
    }: {
      channelId: number;
      topicId: number;
      versionId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/topic/brain/versions/${versionId}?channelId=${channelId}&topicId=${topicId}`,
          auth()
        );
        return data as { version: TopicBrainVersion };
      } catch (error) {
        return handleError(error);
      }
    },
    async restoreTopicBrainVersion({
      channelId,
      topicId,
      versionId,
      baseRevision
    }: {
      channelId: number;
      topicId: number;
      versionId: number;
      baseRevision: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/topic/brain/restore`,
          { channelId, topicId, versionId, baseRevision },
          auth()
        );
        return data as { brain: TopicBrain };
      } catch (error) {
        return handleError(error);
      }
    },
    // Reads a file's words without keeping it (for notes or instructions)
    async readTopicBrainFile({
      channelId,
      topicId,
      fileName,
      mimeType,
      dataBase64
    }: {
      channelId: number;
      topicId: number;
      fileName: string;
      mimeType: string;
      dataBase64: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/topic/brain/files/read`,
          { channelId, topicId, fileName, mimeType, dataBase64 },
          auth()
        );
        return data as { fileName: string; text: string };
      } catch (error) {
        return handleError(error);
      }
    },
    async addTopicBrainFile({
      channelId,
      topicId,
      fileName,
      mimeType,
      dataBase64
    }: {
      channelId: number;
      topicId: number;
      fileName: string;
      mimeType: string;
      dataBase64: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/topic/brain/files`,
          { channelId, topicId, fileName, mimeType, dataBase64 },
          auth()
        );
        return data as { brain: TopicBrain };
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteTopicBrainFile({
      channelId,
      topicId,
      fileId
    }: {
      channelId: number;
      topicId: number;
      fileId: number;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/chat/topic/brain/files/${fileId}?channelId=${channelId}&topicId=${topicId}`,
          auth()
        );
        return data as { brain: TopicBrain };
      } catch (error) {
        return handleError(error);
      }
    },
    async exportTopicBrain({
      channelId,
      topicId
    }: {
      channelId: number;
      topicId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/topic/brain/export?channelId=${channelId}&topicId=${topicId}`,
          auth()
        );
        return data as { fileName: string; markdown: string; empty: boolean };
      } catch (error) {
        return handleError(error);
      }
    },
    // What Zero or Ciel proposed, for the approval card's "See what changes"
    async loadTopicBrainProposal({
      channelId,
      topicId,
      proposalId
    }: {
      channelId: number;
      topicId: number;
      proposalId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/topic/brain/proposals/${proposalId}?channelId=${channelId}&topicId=${topicId}`,
          auth()
        );
        return data as { proposal: TopicBrainProposal };
      } catch (error) {
        return handleError(error);
      }
    },
    async editTopic({
      channelId,
      topicId,
      topicText,
      isOwnerPostingOnly,
      postingMode,
      posterIds,
      isAIChat,
      customInstructions
    }: {
      channelId: number;
      topicId: number;
      topicText: string;
      isOwnerPostingOnly: boolean;
      postingMode?: 'everyone' | 'owner' | 'chosen';
      posterIds?: number[];
      isAIChat: boolean;
      customInstructions?: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/chat/topic`,
          {
            channelId,
            topicId,
            topicText,
            isOwnerPostingOnly,
            postingMode,
            posterIds,
            isAIChat,
            customInstructions
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadTopicPosting({
      channelId,
      topicId
    }: {
      channelId: number;
      topicId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/topic/posting?channelId=${channelId}&topicId=${topicId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Who can post in a project's Team Chat. An older server has no such
    // address, which reads the same as the controls being off.
    async loadTeamPosting({
      channelId,
      subchannelId
    }: {
      channelId: number;
      subchannelId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/team-posting?channelId=${channelId}&subchannelId=${subchannelId}`,
          auth()
        );
        return data;
      } catch (error: any) {
        if (error?.response?.status === 404) return { enabled: false };
        return handleError(error);
      }
    },
    async saveTeamPosting(params: {
      channelId: number;
      subchannelId: number;
      mode: 'everyone' | 'chosen' | 'owner';
      posterIds: number[];
      slowMode: boolean;
    }) {
      try {
        const { data } = await request.put(`${URL}/chat/team-posting`, params, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // length null unmutes
    async muteTeamChatMember(params: {
      channelId: number;
      subchannelId: number;
      mutedUserId: number;
      length: 'hour' | 'day' | 'undone' | null;
    }) {
      try {
        const { data } = await request.put(`${URL}/chat/team-posting/mute`, params, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMyCustomInstructionTopics({
      limit,
      lastId
    }: {
      limit?: number;
      lastId?: number;
    } = {}) {
      try {
        const params = new URLSearchParams();
        if (limit) params.append('limit', String(limit));
        if (lastId) params.append('lastId', String(lastId));
        const queryString = params.toString();
        const {
          data: { topics, loadMoreButton }
        } = await request.get(
          `${URL}/chat/topic/myCustomInstructionTopics${queryString ? `?${queryString}` : ''}`,
          auth()
        );
        return { topics, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMySharedPrompts({
      limit,
      lastId,
      lastSharedAt,
      searchText
    }: {
      limit?: number;
      lastId?: number;
      lastSharedAt?: number;
      searchText?: string;
    } = {}) {
      try {
        const params = new URLSearchParams();
        if (limit) params.append('limit', String(limit));
        if (lastId) params.append('lastId', String(lastId));
        if (lastSharedAt) params.append('lastSharedAt', String(lastSharedAt));
        if (searchText) params.append('searchText', searchText);
        const queryString = params.toString();
        const {
          data: {
            prompts,
            loadMoreButton,
            totalCount,
            totalClones,
            totalMessages
          }
        } = await request.get(
          `${URL}/chat/topic/mySharedPrompts${queryString ? `?${queryString}` : ''}`,
          auth()
        );
        return {
          prompts,
          loadMoreButton,
          totalCount,
          totalClones,
          totalMessages
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadSharedPromptActivity({
      cursor,
      limit = 12
    }: {
      cursor?: string;
      limit?: number;
    } = {}) {
      try {
        const params: Record<string, string | number> = { limit };
        if (cursor) {
          params.cursor = cursor;
        }
        const { data } = await request.get(`${URL}/chat/topic/activity`, {
          ...auth(),
          params
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateTopicShareState({
      channelId,
      topicId,
      shareWithOtherUsers
    }: {
      channelId: number;
      topicId: number;
      shareWithOtherUsers: boolean;
    }) {
      try {
        const {
          data: { success }
        } = await request.put(
          `${URL}/chat/topic/share`,
          { channelId, topicId, shareWithOtherUsers },
          auth()
        );
        if (success) {
          emitPromptStudioShareStateUpdated({ channelId, topicId });
        }
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async cloneSharedTopic({
      channelId,
      sharedTopicId
    }: {
      channelId: number;
      sharedTopicId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/topic/cloneShared`,
          { channelId, sharedTopicId },
          auth()
        );
        if (
          typeof data?.subjectId === 'number' &&
          typeof data?.channelId === 'number'
        ) {
          emitPromptStudioCloneConfirmed({
            sharedTopicId,
            topicId: data.subjectId,
            channelId: data.channelId
          });
        }
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async editCanChangeTopic({
      channelId,
      canChangeTopic
    }: {
      channelId: number;
      canChangeTopic: boolean;
    }) {
      try {
        const {
          data: { message }
        } = await request.put(
          `${URL}/chat/canChangeTopic`,
          { channelId, canChangeTopic },
          auth()
        );
        return message;
      } catch (error) {
        return handleError(error);
      }
    },
    async editChannelSettings(params: object) {
      try {
        const { data } = await request.put(
          `${URL}/chat/settings`,
          params,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async editChatMessage({
      editedMessage,
      messageId,
      isSubject,
      subjectId
    }: {
      editedMessage: string;
      messageId: number;
      isSubject: boolean;
      subjectId: number;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/chat/message`,
          { editedMessage, messageId, isSubject, subjectId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async editWord({
      deletedDefIds,
      editedDefinitionOrder,
      partOfSpeeches,
      word
    }: {
      deletedDefIds: number[];
      editedDefinitionOrder: any[];
      partOfSpeeches: any[];
      word: string;
    }) {
      try {
        const data = await request.put(
          `${URL}/chat/vocabulary/word`,
          { deletedDefIds, editedDefinitionOrder, partOfSpeeches, word },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async fetchCurrentChessState({
      channelId,
      recentChessMessage,
      gameType = 'chess'
    }: {
      channelId: number;
      recentChessMessage: any;
      gameType?: 'chess' | 'omok';
    }) {
      try {
        const { data } = await request.put(
          `${URL}/chat/chess`,
          {
            channelId,
            recentChessMessage,
            gameType
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async fetchChessGameRecord({
      channelId,
      messageId
    }: {
      channelId: number;
      messageId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/chess/record?channelId=${channelId}&messageId=${messageId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async fetchCurrentRewindRequest({
      channelId,
      rewindRequestId
    }: {
      channelId: number;
      rewindRequestId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/chess/rewind?channelId=${channelId}&rewindRequestId=${rewindRequestId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async fetchCurrentOmokState({
      channelId,
      recentOmokMessage
    }: {
      channelId: number;
      recentOmokMessage: any;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/chat/chess`,
          {
            channelId,
            recentChessMessage: recentOmokMessage,
            gameType: 'omok'
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async getCustomInstructionsForTopic(topicText: string) {
      try {
        const {
          data: { customInstructions }
        } = await request.get(
          `${URL}/chat/topic/customInstructions?topicText=${topicText}`,
          {
            ...auth(),
            meta: { enforceTimeout: false }
          }
        );
        return customInstructions;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAIChatFiles({
      channelId,
      lastFileLastUsed
    }: {
      channelId: number;
      lastFileLastUsed: string | number;
    }) {
      try {
        const {
          data: { files, fileDataObj }
        } = await request.get(
          `${URL}/chat/file/ai?channelId=${channelId}${
            lastFileLastUsed ? `&lastFileLastUsed=${lastFileLastUsed}` : ''
          }`,
          auth()
        );
        return {
          files,
          fileDataObj
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async improveCustomInstructions({
      customInstructions,
      topicText
    }: {
      customInstructions: string;
      topicText: string;
    }) {
      try {
        const {
          data: { improvedInstructions }
        } = await request.post(
          `${URL}/chat/topic/customInstructions/improve`,
          { customInstructions, topicText },
          auth()
        );
        return improvedInstructions;
      } catch (error) {
        return handleError(error);
      }
    },
    async generateAICardImage({ cardId }: { cardId: number }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/aiCard/image`,
          { cardId },
          auth()
        );
        return data;
      } catch (error: any) {
        let normalizedError: any = null;
        try {
          await handleChatError(error);
        } catch (handledError) {
          normalizedError = handledError;
        }
        if (normalizedError?.isTransportError !== true) {
          return Promise.reject(normalizedError || error);
        }
        const canonicalResult = await pollCanonicalRequestStatus({
          loadStatus: () =>
            loadCanonicalChatRequestStatus({
              path: '/chat/aiCard/image/status',
              payload: { cardId },
              fallbackError: 'Unable to check card image generation status'
            }),
          isComplete: (result) => result?.success === true && !!result?.card,
          transientInitialStatuses: ['not_found'],
          transientInitialStatusTimeoutMs: 10_000
        });
        if (canonicalResult?.success === true) return canonicalResult;
        return Promise.reject({
          ...normalizedError,
          ...canonicalResult,
          message:
            canonicalResult?.error ||
            normalizedError?.message ||
            'Unable to recover the completed card image.'
        });
      }
    },
    async loadAICardImageStatus({ cardId }: { cardId: number }) {
      return loadCanonicalChatRequestStatus({
        path: '/chat/aiCard/image/status',
        payload: { cardId },
        fallbackError: 'Unable to check card image generation status'
      });
    },
    async loadAICardHistory(cardId: number) {
      try {
        const { data } = await request.get(
          `${URL}/chat/aiCard/history?cardId=${cardId}`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async getOffersForCard({
      cardId,
      lastPrice,
      fromWriter
    }: {
      cardId: number;
      lastPrice?: number;
      fromWriter?: boolean;
    }) {
      try {
        const {
          data: { offers, loadMoreShown, hiddenOfferIds }
        } = await request.get(
          `${URL}/chat/aiCard/offer/card?cardId=${cardId}${
            lastPrice ? `&lastPrice=${lastPrice}` : ''
          }${fromWriter ? '&fromWriter=1' : ''}`,
          auth()
        );
        return { offers, loadMoreShown, hiddenOfferIds };
      } catch (error) {
        return handleError(error);
      }
    },
    async hideAICardOffer({
      cardId,
      offerId
    }: {
      cardId: number;
      offerId: number;
    }) {
      try {
        const {
          data: { success, hiddenOfferIds }
        } = await request.post(
          `${URL}/chat/aiCard/offer/hide`,
          { cardId, offerId },
          auth()
        );
        return { success, hiddenOfferIds };
      } catch (error) {
        return handleError(error);
      }
    },
    async unhideAICardOffer({
      cardId,
      offerId
    }: {
      cardId: number;
      offerId: number;
    }) {
      try {
        const {
          data: { success, hiddenOfferIds }
        } = await request.delete(
          `${URL}/chat/aiCard/offer/hide?offerId=${offerId}&cardId=${cardId}`,
          auth()
        );
        return { success, hiddenOfferIds };
      } catch (error) {
        return handleError(error);
      }
    },
    async getOffersForCardByPrice({
      cardId,
      price,
      lastTimeStamp
    }: {
      cardId: number;
      price: number;
      lastTimeStamp?: number;
    }) {
      try {
        const {
          data: { offers, loadMoreShown }
        } = await request.get(
          `${URL}/chat/aiCard/offer/card/price?cardId=${cardId}&price=${price}${
            lastTimeStamp ? `&lastTimeStamp=${lastTimeStamp}` : ''
          }`,
          auth()
        );
        return { offers, loadMoreShown };
      } catch (error) {
        return handleError(error);
      }
    },
    async getIncomingCardOffers(lastPrice?: number, markChecked = true) {
      try {
        const query = new URLSearchParams();
        if (typeof lastPrice === 'number') {
          query.set('lastPrice', String(lastPrice));
        }
        if (!markChecked) {
          query.set('markChecked', '0');
        }
        const queryString = query.toString();
        const {
          data: {
            offers,
            loadMoreShown,
            mostRecentOfferTimeStamp,
            recentAICardOfferCheckTimeStamp
          }
        } = await request.get(
          `${URL}/chat/aiCard/offer/incoming${
            queryString ? `?${queryString}` : ''
          }`,
          auth()
        );
        return {
          offers,
          loadMoreShown,
          mostRecentOfferTimeStamp,
          recentAICardOfferCheckTimeStamp
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async getMyAICardOffers(lastId: number) {
      try {
        const {
          data: { offers, loadMoreShown }
        } = await request.get(
          `${URL}/chat/aiCard/offer/outgoing${
            lastId ? `?lastId=${lastId}` : ''
          }`,
          auth()
        );
        return { offers, loadMoreShown };
      } catch (error) {
        return handleError(error);
      }
    },
    async getVocabRouletteOdds() {
      try {
        const { data } = await axios.get(
          `${URL}/chat/vocabulary/bonus/odds`,
          auth()
        );
        // Anything but a complete v2+ table falls back to the canonical one.
        return normalizeVocabRouletteOdds(data);
      } catch (error) {
        return handleError(error);
      }
    },
    // A spin wagers 500 Coins, so it is bound to the viewer on screen (see
    // bindRequestToRequiredAccount): another tab's account can never pay for
    // it, and a receipt whose credential changed in flight is rejected with
    // account_changed instead of reaching this viewer's wallet.
    async getVocabRouletteResult({
      word,
      expectedUserId
    }: {
      word: string;
      expectedUserId: number | null | undefined;
    }) {
      try {
        const binding = bindRequestToRequiredAccount(auth, expectedUserId);
        // auth() carries x-twinkle-client-version (the 2.7.68 spin gate).
        const { data } = await axios.get(
          `${URL}/chat/vocabulary/bonus?word=${encodeURIComponent(word)}`,
          binding.config
        );
        binding.assertStillBound();
        // Server-owned spin: outcome, message, absolute coins and the
        // materialGrant (ink_dust / material) exactly as sent.
        return toVocabRouletteSpinResult(data);
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        const wordMasterBreakPayload = getWordMasterBreakPayload(error);
        if (wordMasterBreakPayload) return wordMasterBreakPayload;
        return handleError(error);
      }
    },
    async fetchWordMasterBreakStatus() {
      try {
        const { data } = await request.get(
          `${URL}/chat/vocabulary/break/status`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async clearWordMasterBreak(method: 'requirement' | 'pay') {
      try {
        const { data } = await request.post(
          `${URL}/chat/vocabulary/break/clear`,
          { method },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async spinBreakPassRoulette() {
      try {
        const { data } = await request.post(
          `${URL}/chat/vocabulary/break/spin`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadWordMasterQuizQuestion() {
      try {
        const { data } = await request.get(
          `${URL}/chat/vocabulary/break/quiz`,
          {
            ...auth(),
            timeout: 180000,
            meta: { allowExtendedTimeout: true, enforceTimeout: false }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async submitWordMasterQuizAnswer(selectedIndex: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/vocabulary/break/quiz/answer`,
          { selectedIndex },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async postAICardOffer({
      cardId,
      price,
      userId
    }: {
      cardId: number;
      price: number;
      userId: number;
    }) {
      const binding = bindRequestToRequiredAccount(auth, userId);
      try {
        const { data } = await request.post(
          `${URL}/chat/aiCard/offer`,
          { cardId, price },
          binding.config
        );
        binding.assertStillBound();
        trackEvent('ai_card_offer', {
          card_id: Number(cardId),
          price: Number(price)
        });
        return data;
      } catch (error) {
        binding.assertStillBound();
        return handleError(error);
      }
    },
    async deleteAICardOffer({
      cardId,
      offerId,
      userId
    }: {
      cardId: number;
      offerId: number;
      userId: number;
    }) {
      const binding = bindRequestToRequiredAccount(auth, userId);
      try {
        const { data } = await request.delete(
          `${URL}/chat/aiCard/offer?offerId=${offerId}&cardId=${cardId}`,
          binding.config
        );
        binding.assertStillBound();
        return data;
      } catch (error) {
        binding.assertStillBound();
        return handleError(error);
      }
    },
    async generateAICard() {
      const quotaProjectionRequest =
        captureAICardSummonQuotaProjectionRequest();
      const clientRequestId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      try {
        const { data } = await request.post(
          `${URL}/chat/aiCard/generate`,
          { clientRequestId },
          auth()
        );
        const quotaProjectionAccepted =
          acceptAICardSummonQuotaMutationProjection(quotaProjectionRequest);
        return quotaProjectionAccepted &&
          Number.isSafeInteger(data?.numCardSummoned) &&
          data.numCardSummoned >= 0
          ? data
          : { ...data, numCardSummoned: undefined };
      } catch (error: any) {
        let normalizedError: any = null;
        try {
          await handleChatError(error);
        } catch (handledError) {
          normalizedError = handledError;
        }
        if (normalizedError?.isTransportError !== true) {
          return Promise.reject(normalizedError || error);
        }

        const canonicalResult = await pollCanonicalRequestStatus({
          loadStatus: () =>
            loadCanonicalChatRequestStatus({
              path: '/chat/aiCard/generate/status',
              payload: { clientRequestId },
              fallbackError: 'Unable to check card generation status'
            }),
          isComplete: (result) => result?.success === true,
          transientInitialStatuses: ['not_found'],
          transientInitialStatusTimeoutMs: 10_000
        });
        if (canonicalResult?.success === true) {
          const quotaProjectionAccepted =
            acceptAICardSummonQuotaMutationProjection(quotaProjectionRequest);
          return quotaProjectionAccepted &&
            Number.isSafeInteger(canonicalResult?.numCardSummoned) &&
            canonicalResult.numCardSummoned >= 0
            ? canonicalResult
            : { ...canonicalResult, numCardSummoned: undefined };
        }
        return Promise.reject({
          ...normalizedError,
          ...canonicalResult,
          message:
            canonicalResult?.error ||
            normalizedError?.message ||
            'Unable to recover the completed card.'
        });
      }
    },
    async getCurrentNextDayTimeStamp() {
      try {
        const {
          data: { nextDayTimeStamp }
        } = await request.get(`${URL}/chat/wordle/nextDayTimeStamp`);
        return nextDayTimeStamp;
      } catch (error) {
        return handleError(error);
      }
    },
    async getNumberOfUnreadMessages({
      fromWriter = false
    }: { fromWriter?: boolean } = {}) {
      if (auth() === null) return 0;
      try {
        const {
          data: { numUnreads }
        } = await request.get(
          `${URL}/chat/numUnreads${fromWriter ? '?fromWriter=1' : ''}`,
          auth()
        );
        return Number(numUnreads);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadChatChannelUnreadState({
      channelId,
      subchannelId = 0,
      includeChannelSummary = false
    }: {
      channelId: number;
      subchannelId?: number;
      includeChannelSummary?: boolean;
    }) {
      try {
        return await loadCanonicalChatChannelUnreadState({
          channelId,
          subchannelId,
          includeChannelSummary
        });
      } catch (error) {
        return handleError(error);
      }
    },
    async hideChatAttachment(messageId: number) {
      try {
        const { data } = await request.put(
          `${URL}/chat/hide/attachment`,
          { messageId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async hideChat(channelId: number) {
      try {
        const { data } = await request.put(
          `${URL}/chat/hide/chat`,
          { channelId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async leaveChannel(
      channelId: number, expectedUserId?: number, confirm?: ConfirmTeam, teamBuildId?: number
    ) {
      return changeMembership('leave', channelId, expectedUserId, confirm, teamBuildId);
    },
    async listAICard({ cardId, price }: { cardId: number; price: number }) {
      try {
        const { data } = await request.post(
          `${URL}/ai-card/list`,
          { cardId, price },
          auth()
        );
        trackEvent('ai_card_list', {
          card_id: Number(cardId),
          price: Number(price)
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async delistAICard(cardId: number) {
      try {
        const { data } = await request.delete(
          `${URL}/chat/aiCard/list?cardId=${cardId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadChat({
      bootstrapId,
      channelId,
      subchannelPath,
      fromWriter = false,
      bounded = false,
      compactGeneralTopics = false,
      topicIds = [],
      recoveryId,
      hydrateMessages = false,
      onAttemptTiming
    }: {
      bootstrapId?: string;
      channelId: number;
      subchannelPath: string;
      fromWriter?: boolean;
      bounded?: boolean;
      compactGeneralTopics?: boolean;
      topicIds?: number[];
      recoveryId?: string;
      // complete messages, so no message on screen asks for itself again
      hydrateMessages?: boolean;
      onAttemptTiming?: (timing: RequestAttemptTiming) => void;
    }) {
      const quotaProjectionRequest =
        captureAICardSummonQuotaProjectionRequest();
      try {
        const { data } = await request.get(
          `${URL}/chat?channelId=${channelId}${
            subchannelPath ? `&subchannelPath=${subchannelPath}` : ''
          }${fromWriter ? '&fromWriter=1' : ''}${
            compactGeneralTopics ? '&compactGeneralTopics=1' : ''
          }${topicIds.length ? `&topicIds=${topicIds.join(',')}` : ''}${
            hydrateMessages ? '&hydrateMessages=1' : ''
          }`,
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(bootstrapId
                ? { 'x-twinkle-chat-bootstrap-id': bootstrapId }
                : {}),
              ...(recoveryId
                ? {
                    'x-twinkle-chat-recovery-id': recoveryId,
                    'x-twinkle-chat-page-id': getPresencePageSessionId()
                  }
                : {})
            },
            meta: {
              collapseKey: null,
              // Every full Chat bootstrap gates the entire Chat surface. The
              // priority lane is about that interaction boundary, not about
              // whether General happens to request a compact topic catalog.
              // Keeping DMs in the ordinary lane made a cold routed DM wait
              // behind unrelated page GETs while General bypassed them.
              priority: 'high',
              onAttemptTiming,
              // An ordinary initial bootstrap can tolerate a throttled tab's
              // long request. Canonical reconnect repair owns an outer retry
              // loop, so bound each writer attempt instead of leaving chat
              // interactions gated forever if a request never settles.
              enforceTimeout: bounded,
              allowExtendedTimeout: bounded ? false : undefined,
              maxRetries: bounded ? 0 : undefined,
              totalTimeoutMs: bounded ? 60000 : undefined
            }
          }
        );
        return Number.isSafeInteger(data?.numCardSummonedToday) &&
          data.numCardSummonedToday >= 0 &&
          acceptAICardSummonQuotaReadProjection(quotaProjectionRequest)
          ? data
          : { ...data, numCardSummonedToday: undefined };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadChatChannel({
      channelId,
      isForInvitation,
      invitationSourceChannelId,
      invitationMessageId,
      subchannelPath,
      skipUpdateChannelId,
      hydrateMessages = false,
      fromWriter,
      bounded = false,
      compactGeneralTopics = false,
      topicIds = [],
      recoveryId
    }: {
      channelId: number;
      isForInvitation?: boolean;
      invitationSourceChannelId?: number;
      invitationMessageId?: number;
      subchannelPath?: string;
      skipUpdateChannelId?: boolean;
      hydrateMessages?: boolean;
      fromWriter?: boolean;
      bounded?: boolean;
      compactGeneralTopics?: boolean;
      topicIds?: number[];
      recoveryId?: string;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/channel?channelId=${channelId}${
            subchannelPath ? `&subchannelPath=${subchannelPath}` : ''
          }${skipUpdateChannelId ? '&skipUpdateChannelId=1' : ''}${
            hydrateMessages ? '&hydrateMessages=1' : ''
          }${isForInvitation ? '&isForInvitation=1' : ''}${
            isForInvitation && invitationSourceChannelId
              ? `&invitationSourceChannelId=${invitationSourceChannelId}`
              : ''
          }${
            isForInvitation && invitationMessageId
              ? `&invitationMessageId=${invitationMessageId}`
              : ''
          }${fromWriter ? '&fromWriter=1' : ''}${
            compactGeneralTopics ? '&compactGeneralTopics=1' : ''
          }${topicIds.length ? `&topicIds=${topicIds.join(',')}` : ''}`,
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(recoveryId
                ? {
                    'x-twinkle-chat-recovery-id': recoveryId,
                    'x-twinkle-chat-page-id': getPresencePageSessionId()
                  }
                : {})
            },
            meta: {
              collapseKey: null,
              priority: compactGeneralTopics ? 'high' : 'normal',
              // Ordinary channel navigation may legitimately sit behind a
              // long throttled-tab request. Canonical recovery has its own
              // retry loop, so give each attempt a hard boundary and let that
              // owner retry rather than leaving interaction gated forever.
              enforceTimeout: bounded,
              allowExtendedTimeout: bounded ? false : undefined,
              maxRetries: bounded ? 0 : undefined,
              totalTimeoutMs: bounded ? 60000 : undefined
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Several messages complete in one reply (GET /chat/message/batch); the
    // ids it could not return come back in missingIds.
    async loadChatMessages({
      messageIds,
      fromWriter = false
    }: {
      messageIds: number[];
      fromWriter?: boolean;
    }) {
      try {
        const queryParams = new URLSearchParams({
          messageIds: messageIds.join(',')
        });
        if (fromWriter) queryParams.set('fromWriter', 'true');
        const { data } = await request.get(
          `${URL}/chat/message/batch?${queryParams.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadChatMessage({
      messageId,
      fromWriter = false
    }: {
      messageId: number;
      fromWriter?: boolean;
    }) {
      try {
        const queryParams = new URLSearchParams({
          messageId: String(messageId)
        });
        if (fromWriter) queryParams.set('fromWriter', 'true');
        const { data } = await request.get(
          `${URL}/chat/message?${queryParams.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAICardFeed({ feedId }: { feedId: number }) {
      try {
        const { data: feed } = await request.get(
          `${URL}/chat/aiCard/feed?feedId=${feedId}`,
          auth()
        );
        return feed;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAICardFeeds(lastId: number) {
      const quotaProjectionRequest =
        captureAICardSummonQuotaProjectionRequest();
      try {
        const {
          data: {
            cardFeeds,
            cardObj,
            loadMoreShown,
            mostRecentOfferTimeStamp,
            numCardSummonedToday
          }
        } = await request.get(
          `${URL}/chat/aiCard${lastId ? `?lastId=${lastId}` : ''}`,
          auth()
        );
        return {
          cardFeeds,
          cardObj,
          loadMoreShown,
          mostRecentOfferTimeStamp,
          numCardSummonedToday:
            Number.isSafeInteger(numCardSummonedToday) &&
            numCardSummonedToday >= 0 &&
            acceptAICardSummonQuotaReadProjection(quotaProjectionRequest)
              ? numCardSummonedToday
              : undefined
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadBookmarksForTopic({
      channelId,
      topicId
    }: {
      channelId: number;
      topicId?: number;
    }) {
      try {
        const {
          data: { bookmarkedMessages, loadMoreBookmarksShown }
        } = await request.get(
          `${URL}/chat/ai/bookmark?channelId=${channelId}&topicId=${
            topicId ?? ''
          }`,
          auth()
        );
        return { bookmarkedMessages, loadMoreBookmarksShown };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMoreBookmarks({
      channelId,
      topicId,
      lastBookmarkId,
      view
    }: {
      channelId: number;
      topicId?: number;
      lastBookmarkId: number;
      view: 'ai' | 'me';
    }) {
      try {
        const {
          data: { bookmarks, loadMoreShown }
        } = await request.get(
          `${URL}/chat/ai/bookmark/more?channelId=${channelId}&topicId=${
            topicId ?? ''
          }&lastBookmarkId=${lastBookmarkId}&view=${view}`,
          auth()
        );
        return { bookmarks, loadMoreShown };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMoreChannelMembers({
      channelId,
      memberCursor,
      isForInvitation = false,
      invitationSourceChannelId,
      invitationMessageId
    }: {
      channelId: number;
      memberCursor: number;
      isForInvitation?: boolean;
      invitationSourceChannelId?: number;
      invitationMessageId?: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/channel/members/more?channelId=${channelId}&${getMemberPageQuery(memberCursor)}${
            isForInvitation ? '&isForInvitation=1' : ''
          }${
            isForInvitation && invitationSourceChannelId
              ? `&invitationSourceChannelId=${invitationSourceChannelId}`
              : ''
          }${
            isForInvitation && invitationMessageId
              ? `&invitationMessageId=${invitationMessageId}`
              : ''
          }`,
          auth()
        );
        return resolveMemberPage(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadSubchannel({
      channelId,
      subchannelId,
      hydrateMessages = false
    }: {
      channelId: number;
      subchannelId: number;
      // complete messages, so no message asks for itself again
      hydrateMessages?: boolean;
    }) {
      try {
        const { data: subchannel } = await request.get(
          `${URL}/chat/channel/subchannel?channelId=${channelId}&subchannelId=${subchannelId}${
            hydrateMessages ? '&hydrateMessages=1' : ''
          }`,
          auth()
        );
        return subchannel;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadPublicGroups({
      lastUpdated,
      limit
    }: {
      lastUpdated?: number;
      limit?: number;
    } = {}) {
      try {
        const queryParams = new URLSearchParams();
        if (lastUpdated)
          queryParams.append('lastUpdated', lastUpdated.toString());
        if (limit) queryParams.append('limit', limit.toString());

        const queryString = queryParams.toString();
        const url = `${URL}/chat/groups${queryString ? `?${queryString}` : ''}`;

        const {
          data: { results, loadMoreShown }
        } = await request.get(url);

        return {
          results,
          loadMoreShown
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadBuildsForTrade({
      partnerId,
      type,
      search = '',
      lastId = 0
    }: {
      partnerId: number;
      type: 'want' | 'offer';
      search?: string;
      lastId?: number;
    }) {
      try {
        const { data } = await request.get(`${URL}/chat/trade/builds`, {
          ...auth(),
          params: { partnerId, type, search, lastId }
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadGroupsForTrade({
      partnerId,
      lastId,
      type
    }: {
      partnerId: number;
      lastId?: number;
      type: 'want' | 'offer';
    }) {
      try {
        const queryParams = new URLSearchParams({
          partnerId: partnerId.toString(),
          type
        });
        if (lastId) queryParams.append('lastId', lastId.toString());

        const url = `${URL}/chat/trade/group?${queryParams.toString()}`;

        const {
          data: { results, loadMoreShown }
        } = await request.get(url, auth());

        return {
          results,
          loadMoreShown
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async searchGroups({ searchQuery }: { searchQuery: string }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/groups/search?queryString=${encodeURIComponent(
            searchQuery
          )}`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async searchGroupsForTrade({
      partnerId,
      searchQuery,
      type,
      lastId
    }: {
      partnerId: number;
      searchQuery: string;
      type: 'want' | 'offer';
      lastId?: number;
    }) {
      try {
        const queryParams = new URLSearchParams({
          partnerId: partnerId.toString(),
          searchQuery,
          type
        });
        if (lastId) queryParams.append('lastId', lastId.toString());

        const url = `${URL}/chat/trade/group/search?${queryParams.toString()}`;

        const {
          data: { results, loadMoreShown }
        } = await request.get(url, auth());

        return {
          results,
          loadMoreShown
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadTopicMessages({
      channelId,
      topicId,
      lastMessageId,
      messageIdToScrollTo,
      fromWriter = false,
      bounded = false,
      recoveryId
    }: {
      channelId: number;
      topicId: number;
      lastMessageId?: number;
      messageIdToScrollTo?: number;
      fromWriter?: boolean;
      bounded?: boolean;
      recoveryId?: string;
    }) {
      try {
        const {
          data: {
            topicObj,
            messages,
            messagesHydrated,
            loadMoreShown,
            loadMoreShownAtBottom
          }
        } = await request.get(
          `${URL}/chat/topic/messages?channelId=${channelId}&topicId=${topicId}${
            lastMessageId ? `&lastMessageId=${lastMessageId}` : ''
          }${
            messageIdToScrollTo
              ? `&messageIdToScrollTo=${messageIdToScrollTo}`
              : ''
          }${fromWriter ? '&fromWriter=1' : ''}`,
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(recoveryId
                ? {
                    'x-twinkle-chat-recovery-id': recoveryId,
                    'x-twinkle-chat-page-id': getPresencePageSessionId()
                  }
                : {})
            },
            meta: {
              allowExtendedTimeout: bounded ? false : true,
              enforceTimeout: bounded,
              maxRetries: bounded ? 0 : undefined,
              totalTimeoutMs: bounded ? 60000 : undefined
            }
          }
        );
        return {
          topicObj,
          messages,
          messagesHydrated: messagesHydrated === true,
          loadMoreShown,
          loadMoreShownAtBottom
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMoreRecentTopicMessages({
      channelId,
      topicId,
      lastMessageId
    }: {
      channelId: number;
      topicId: number;
      lastMessageId: number;
    }) {
      try {
        const {
          data: { messages, loadMoreShownAtBottom }
        } = await request.get(
          `${URL}/chat/topic/messages/more/recent?channelId=${channelId}&topicId=${topicId}&lastMessageId=${lastMessageId}`,
          {
            ...auth(),
            meta: {
              allowExtendedTimeout: true,
              enforceTimeout: false
            }
          }
        );
        return { messages, loadMoreShownAtBottom };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadChatSubject({
      channelId,
      subchannelId,
      fromWriter = false,
      bounded = false,
      recoveryId
    }: {
      channelId: number;
      subchannelId?: number;
      fromWriter?: boolean;
      bounded?: boolean;
      recoveryId?: string;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/chatSubject?channelId=${channelId}${
            subchannelId ? `&subchannelId=${subchannelId}` : ''
          }${fromWriter ? '&fromWriter=1' : ''}`,
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(recoveryId
                ? {
                    'x-twinkle-chat-recovery-id': recoveryId,
                    'x-twinkle-chat-page-id': getPresencePageSessionId()
                  }
                : {})
            },
            meta: {
              enforceTimeout: bounded,
              allowExtendedTimeout: bounded ? false : undefined,
              maxRetries: bounded ? 0 : undefined,
              totalTimeoutMs: bounded ? 60000 : undefined
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadDMChannel({
      recipient,
      createIfNotExist
    }: {
      recipient: { id: number };
      createIfNotExist?: boolean;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/channel/check?partnerId=${recipient.id}${
            createIfNotExist ? '&createIfNotExist=1' : ''
          }`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadActiveBoardGames() {
      try {
        const { data } = await request.get(
          `${URL}/chat/active-board-games`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadChatQuickAccess() {
      try {
        const { data } = await request.get(
          `${URL}/chat/channel/quick-access`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMoreChannels({
      currentChannelId,
      lastId,
      lastUpdated,
      type
    }: {
      currentChannelId: number;
      lastId: number;
      lastUpdated: number;
      type: string;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/more/channels?type=${type}&currentChannelId=${currentChannelId}&lastUpdated=${lastUpdated}&lastId=${lastId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMoreChatMessages({
      userId,
      messageId,
      channelId,
      subchannelId
    }: {
      userId: number;
      messageId: number;
      channelId: number;
      subchannelId?: number;
    }) {
      try {
        const {
          data: { messageIds, messagesObj, loadedChannelId, loadedSubchannelId }
        } = await request.get(
          `${URL}/chat/more/messages?userId=${userId}&messageId=${messageId}&channelId=${channelId}${
            subchannelId ? `&subchannelId=${subchannelId}` : ''
          }`,
          auth()
        );
        return {
          messageIds,
          messagesObj,
          loadedChannelId,
          loadedSubchannelId
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadChatSubjects({ channelId }: { channelId: number }) {
      try {
        const {
          data: { mySubjects, allSubjects }
        } = await request.get(
          `${URL}/chat/chatSubject/modal?channelId=${channelId}`,
          auth()
        );
        return { mySubjects, allSubjects };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadChatSubjectMessages({
      subjectId,
      messageIds = []
    }: {
      subjectId: number;
      messageIds?: number[];
    }) {
      try {
        const params = new URLSearchParams({
          subjectId: String(subjectId)
        });
        for (const messageId of messageIds) {
          params.append('messageIds', String(messageId));
        }
        const endpoint = messageIds.length
          ? 'chatSubject/messages/more'
          : 'chatSubject/messages';
        const { data } = await request.get(
          `${URL}/chat/${endpoint}?${params.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMoreChatSubjects({
      channelId,
      mineOnly,
      lastSubject
    }: {
      channelId: number;
      mineOnly: boolean;
      lastSubject: { id: number; timeStamp: number; reloadTimeStamp: number };
    }) {
      try {
        const {
          data: { subjects, loadMoreButton }
        } = await request.get(
          `${URL}/chat/chatSubject/modal/more?channelId=${channelId}&lastTimeStamp=${
            lastSubject.reloadTimeStamp || lastSubject.timeStamp
          }&lastId=${lastSubject.id}${mineOnly ? `&mineOnly=1` : ''}`,
          auth()
        );
        return { subjects, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadOtherUserTopics({
      sortBy
    }: {
      sortBy?: 'new' | 'cloned' | 'used';
    } = {}) {
      try {
        const {
          data: { subjects, loadMoreButton }
        } = await request.get(
          `${URL}/chat/chatSubject/otherUsers${
            sortBy ? `?sortBy=${sortBy}` : ''
          }`,
          auth()
        );
        return { subjects, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMoreOtherUserTopics({
      lastSubject,
      sortBy
    }: {
      lastSubject: {
        id: number;
        timeStamp: number;
        sharedAt?: number;
        reloadTimeStamp?: number;
        cloneCount?: number;
        messageCount?: number;
      };
      sortBy?: 'new' | 'cloned' | 'used';
    }) {
      if (!lastSubject) {
        return { subjects: [], loadMoreButton: false };
      }
      try {
        const params: string[] = [`lastId=${lastSubject.id}`];

        if (sortBy) {
          params.push(`sortBy=${sortBy}`);
        }

        if (sortBy === 'new') {
          params.push(
            `lastSharedAt=${lastSubject.sharedAt || lastSubject.timeStamp}`
          );
        } else {
          params.push(
            `lastTimeStamp=${lastSubject.reloadTimeStamp || lastSubject.timeStamp}`
          );
        }

        if (sortBy === 'cloned') {
          params.push(`lastCloneCount=${lastSubject.cloneCount || 0}`);
        }

        if (sortBy === 'used') {
          params.push(`lastCloneCount=${lastSubject.cloneCount || 0}`);
          params.push(`lastMessageCount=${lastSubject.messageCount || 0}`);
        }

        const {
          data: { subjects, loadMoreButton }
        } = await request.get(
          `${URL}/chat/chatSubject/otherUsers/more?${params.join('&')}`,
          auth()
        );
        return { subjects, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadSharedPrompt(promptId: number) {
      try {
        const { data } = await request.get(
          `${URL}/chat/topic/shared/${promptId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadListedAICards({
      lastPrice,
      lastId,
      color,
      quality,
      search
    }: {
      lastPrice?: number;
      lastId?: number;
      color?: string;
      quality?: string;
      search?: string;
    } = {}) {
      try {
        const params = new URLSearchParams();
        const parsedLastPrice = lastPrice != null ? Number(lastPrice) : NaN;
        const parsedLastId = lastId != null ? Number(lastId) : NaN;
        if (
          Number.isFinite(parsedLastPrice) &&
          parsedLastPrice >= 0 &&
          Number.isFinite(parsedLastId) &&
          parsedLastId > 0
        ) {
          params.set('lastPrice', String(parsedLastPrice));
          params.set('lastId', String(parsedLastId));
        }
        if (color && color !== 'all' && color !== 'any') {
          params.set('color', color);
        }
        if (quality && quality !== 'all' && quality !== 'any') {
          params.set('quality', quality);
        }
        const trimmedSearch = typeof search === 'string' ? search.trim() : '';
        if (trimmedSearch) {
          params.set('search', trimmedSearch);
        }
        const queryString = params.toString();
        const url = `${URL}/chat/aiCard/listed${
          queryString ? `?${queryString}` : ''
        }`;
        const {
          data: { cards, loadMoreShown }
        } = await request.get(url, auth());
        return { cards, loadMoreShown };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMyListedAICards(lastId: number) {
      try {
        const {
          data: { cards, loadMoreShown }
        } = await request.get(
          `${URL}/chat/aiCard/listed/my${lastId ? `?lastId=${lastId}` : ''}`,
          auth()
        );
        return { cards, loadMoreShown };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMyAICardCollections(
      {
        lastTimeStamp,
        lastId
      }: {
        lastTimeStamp: number;
        lastId: number;
      } = { lastTimeStamp: 0, lastId: 0 }
    ) {
      try {
        const {
          data: { cards, loadMoreShown }
        } = await request.get(
          `${URL}/chat/aiCard/myCollections${
            lastTimeStamp
              ? `?lastTimeStamp=${lastTimeStamp}&lastId=${lastId}`
              : ''
          }`,
          auth()
        );
        return {
          myCards: cards,
          myCardsLoadMoreShown: loadMoreShown
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadSavedAICards(userId: number, before?: string) {
      const binding = bindRequestToRequiredAccount(auth, userId);
      try {
        const { data } = await request.request({
          ...binding.config,
          method: 'get',
          url: `${URL}/chat/aiCard/saved`,
          params: before ? { before } : undefined,
          meta: { collapseKey: null, totalTimeoutMs: 15000 }
        });
        binding.assertStillBound();
        return data;
      } catch (error) {
        binding.assertStillBound();
        return handleError(error);
      }
    },
    async requestAICardSave(userId: number, cardId: number, saved?: boolean) {
      const binding = bindRequestToRequiredAccount(auth, userId);
      try {
        const { data } = await request.request({
          ...binding.config,
          method: saved === undefined ? 'get' : saved ? 'put' : 'delete',
          url: `${URL}/chat/aiCard/saved/${cardId}`,
          meta: { collapseKey: null, totalTimeoutMs: 15000, maxRetries: 0 }
        });
        binding.assertStillBound();
        return data;
      } catch (error) {
        binding.assertStillBound();
        return handleError(error);
      }
    },
    async loadAICard(cardId: number, userId?: number) {
      const binding = bindRequestToAccount(auth, userId);
      try {
        const {
          data: { card, prevCardId, nextCardId }
        } = await request.request({
          ...binding.config,
          method: 'get',
          url: `${URL}/chat/aiCard/card?cardId=${cardId}`,
          ...(userId ? { meta: { collapseKey: null, totalTimeoutMs: 15000 } } : {})
        });
        binding.assertStillBound();
        return { card, prevCardId, nextCardId };
      } catch (error) {
        binding.assertStillBound();
        return handleError(error);
      }
    },
    async loadAICardDefinition(cardId: number) {
      try {
        const { data } = await request.get(
          `${URL}/chat/aiCard/definition?cardId=${cardId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Sponsored Zero/Ciel help buttons (twinkle-api
    // helpers/sponsoredHelp/service.ts).
    async loadSponsoredHelpConfig() {
      try {
        const { data } = await request.get(
          `${URL}/chat/sponsored-help/config`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async sendSponsoredHelp({
      channelId,
      task,
      persona,
      percent
    }: {
      channelId: number;
      task: string;
      persona: 'zero' | 'ciel';
      percent: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help`,
          { channelId, task, persona, percent },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadSponsoredHelp(requestId: number) {
      try {
        const { data } = await request.get(
          `${URL}/chat/sponsored-help/${requestId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // memberChoice: the welcome card's "What do you want to make?" answer
    async pressSponsoredHelp(requestId: number, memberChoice?: string) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/${requestId}/press`,
          memberChoice ? { memberChoice } : {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async changeSponsoredHelp({
      requestId,
      note
    }: {
      requestId: number;
      note: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/${requestId}/change`,
          { note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async confirmSponsoredHelp({
      requestId,
      planHash
    }: {
      requestId: number;
      planHash: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/${requestId}/confirm`,
          { planHash },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async declineSponsoredHelp(requestId: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/${requestId}/decline`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async cancelSponsoredHelp(requestId: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/${requestId}/cancel`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Wand cards with 1 to 3 objectives, in DMs and on comments (twinkle-api
    // helpers/sponsoredHelp/cards.ts).
    async previewSponsoredHelp({
      objectives,
      persona,
      percent,
      target
    }: {
      objectives: string[];
      persona: 'zero' | 'ciel';
      percent: number;
      target: {
        channelId?: number;
        parentType?: string;
        parentId?: number;
        rootCommentId?: number | null;
        targetCommentId?: number | null;
        subjectId?: number | null;
      };
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/preview`,
          { objectives, persona, percent, target },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async sendSponsoredHelpCard(previewId: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/cards`,
          { previewId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadSponsoredHelpCard(cardId: number) {
      try {
        const { data } = await request.get(
          `${URL}/chat/sponsored-help/cards/${cardId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // open wand cards embedded in rich text (twinkle-api
    // helpers/sponsoredHelp/openCards.ts)
    async createOpenWandCard({
      task,
      persona,
      sponsorCap,
      clientKey,
      presetKey
    }: {
      task: string;
      persona: 'zero' | 'ciel';
      sponsorCap: number;
      // one Insert: a retried request returns the same card
      clientKey?: string;
      // one of the sheet's picks: the server fixes its task and capability
      presetKey?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/open-cards`,
          { task, persona, sponsorCap, clientKey, presetKey },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadOpenWandCard(openCardId: number) {
      try {
        const { data } = await request.get(
          `${URL}/chat/sponsored-help/open-cards/${openCardId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // expectedPayer: who pays as the card showed it ('sponsor' | 'self');
    // the server refuses with payer_changed when that is no longer true
    async pressOpenWandCard(openCardId: number, expectedPayer?: 'sponsor' | 'self') {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/open-cards/${openCardId}/press`,
          { expectedPayer },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Copy link: a draft card becomes public (a posted Subject that embeds
    // it does the same on the server)
    async shareOpenWandCard(openCardId: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/open-cards/${openCardId}/share`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // the author edits a posted card: new words are re-checked by the
    // server; presses already made keep theirs. Returns { card }.
    async editOpenWandCard(
      openCardId: number,
      {
        task,
        polishOriginal,
        persona,
        sponsorCap,
        presetKey
      }: {
        task: string;
        polishOriginal?: string;
        persona: 'zero' | 'ciel';
        sponsorCap: number;
        presetKey?: string;
      }
    ) {
      try {
        const { data } = await request.patch(
          `${URL}/chat/sponsored-help/open-cards/${openCardId}`,
          { task, polishOriginal, persona, sponsorCap, presetKey },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // the author's "Try it myself": Zero/Ciel plans it for them in their own
    // chat, on their own AI Energy; the card stays open for others.
    // Returns { card, request } (request.assistantPathId is the chat).
    async tryOpenWandCardMyself(openCardId: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/open-cards/${openCardId}/try`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async closeOpenWandCard(openCardId: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/open-cards/${openCardId}/close`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async pressAllSponsoredHelp(cardId: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/cards/${cardId}/press-all`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async confirmAllSponsoredHelp({
      cardId,
      planHashes
    }: {
      cardId: number;
      planHashes: Record<string, string>;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/cards/${cardId}/confirm-all`,
          { planHashes },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async declineSponsoredHelpCard(cardId: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/cards/${cardId}/decline`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async cancelSponsoredHelpCard(cardId: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/cards/${cardId}/cancel`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async answerSponsoredHelp({
      requestId,
      answer
    }: {
      requestId: number;
      answer: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/${requestId}/answer`,
          { answer },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadSponsoredHelpAgain(requestId: number) {
      try {
        const { data } = await request.get(
          `${URL}/chat/sponsored-help/${requestId}/again`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async startSponsoredHelpAgain(requestId: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/sponsored-help/${requestId}/again`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadPendingTransaction(channelId: number) {
      try {
        const {
          data: { transaction }
        } = await request.get(
          `${URL}/chat/trade?channelId=${channelId}`,
          auth()
        );
        return { transaction };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadVocabularyFeeds(lastFeedId: number) {
      try {
        const {
          data: {
            vocabFeeds,
            wordsObj,
            collectorRankings,
            monthlyVocabRankings,
            yearlyVocabRankings,
            currentMonth,
            currentYear
          }
        } = await request.get(
          `${URL}/chat/vocabulary${
            lastFeedId ? `?lastFeedId=${lastFeedId}` : ''
          }`,
          auth()
        );
        return {
          vocabFeeds,
          wordsObj,
          collectorRankings,
          monthlyVocabRankings,
          yearlyVocabRankings,
          currentMonth,
          currentYear
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadVocabularyLeaderboards() {
      try {
        const {
          data: { collectorRankings, monthlyVocabRankings, yearlyVocabRankings }
        } = await request.get(
          `${URL}/chat/vocabulary/leaderboards?_t=${Date.now()}`,
          auth()
        );
        return {
          collectorRankings,
          monthlyVocabRankings,
          yearlyVocabRankings
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadWordleSkipShield(channelId: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/wordle/skipShield/resolve`,
          { channelId },
          wordleRequestOptions()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadWordle(channelId: number) {
      try {
        const { data } = await request.get(
          `${URL}/chat/wordle?channelId=${channelId}`,
          wordleRequestOptions()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadWordleRankings(channelId: number) {
      try {
        const {
          data: { all, top30s, myRank }
        } = await request.get(
          `${URL}/chat/wordle/leaderBoard?channelId=${channelId}&_t=${Date.now()}`,
          auth()
        );
        return {
          all,
          top30s,
          myRank
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadWordleStreaks(channelId: number) {
      try {
        const {
          data: { bestStreaks, bestStreakObj }
        } = await request.get(
          `${URL}/chat/wordle/leaderBoard/streak?channelId=${channelId}&_t=${Date.now()}`,
          auth()
        );
        return { bestStreaks, bestStreakObj };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadWordleDoubleStreaks(channelId: number) {
      try {
        const {
          data: { bestStreaks, bestStreakObj }
        } = await request.get(
          `${URL}/chat/wordle/leaderBoard/streak/double?channelId=${channelId}&_t=${Date.now()}`,
          auth()
        );
        return { bestStreaks, bestStreakObj };
      } catch (error) {
        return handleError(error);
      }
    },
    async reloadChatSubject({
      subjectId,
      subchannelId,
      channelId
    }: {
      subjectId: number;
      subchannelId: number;
      channelId: number;
    }) {
      try {
        const {
          data: { subject, message }
        } = await request.put(
          `${URL}/chat/chatSubject/reload`,
          { channelId, subchannelId, subjectId },
          auth()
        );
        return { subject, message };
      } catch (error) {
        return handleError(error);
      }
    },
    // Word battles (twinkle-api helpers/wordBattle): the gate in front of an
    // unplayed word's definition. The server keeps the answer key.
    // The word battle for a Wordle answer: a General Chat result card
    // (messageId) or the member's own finished Wordle today (channelId).
    // { status: 'finish_first' } carries nothing about the word.
    async loadWordleBattle({
      messageId,
      channelId
    }: {
      messageId?: number;
      channelId?: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/wordle/battle?${
            messageId ? `messageId=${messageId}` : `channelId=${channelId}`
          }`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadWordBattle(wordId: number) {
      try {
        const { data } = await request.get(
          `${URL}/chat/vocabulary/battle?wordId=${wordId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // practice: a Monster Den rematch of a beaten word (no loot, no daily
    // battle; the server enforces it). engine 2: this website plays the
    // turn-based battle (word battles v2); the server decides per member
    // (staged rollout) and says which engine in its reply.
    async startWordBattle(wordId: number, seenForm?: string, practice?: boolean, acceptHalfPay?: boolean) {
      try {
        const { data } = await request.post(
          `${URL}/chat/vocabulary/battle/start`,
          {
            wordId,
            engine: 2,
            // this website can play a last word
            lastWordReady: true,
            ...(seenForm ? { seenForm } : {}),
            ...(practice ? { practice: true } : {}),
            // the member saw that today's full-pay battles are used up
            ...(acceptHalfPay ? { acceptHalfPay: true } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async answerWordBattle({
      playId,
      questionIndex,
      answer,
      elapsedMs,
      practice,
      rehunt,
      manualWrongContinue = true,
      deferNextQuestion = true,
      parryReady = false
    }: {
      playId: number;
      questionIndex: number;
      answer: number | Array<boolean | null> | string;
      elapsedMs?: number;
      practice?: boolean;
      // A re-hunt's answer (playId is the re-hunt's own id).
      rehunt?: boolean;
      // Hold next question server-side on wrong answers until manual Continue.
      manualWrongContinue?: boolean;
      // Withhold next question server-side on both right and wrong answers until
      // Turn N animations finish and /battle/continue starts Q_{N+1}'s clock.
      deferNextQuestion?: boolean;
      // This screen can play a surprise parry.
      parryReady?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/vocabulary/battle/answer`,
          {
            playId,
            questionIndex,
            answer,
            elapsedMs,
            ...(practice ? { practice: true } : {}),
            ...(rehunt ? { rehunt: true } : {}),
            ...(manualWrongContinue ? { manualWrongContinue: true } : {}),
            ...(deferNextQuestion ? { deferNextQuestion: true } : {}),
            ...(parryReady ? { parryReady: true, lastWordReady: true } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // A surprise parry: no answer opens it, an answer (-1: out of time) ends it.
    async parryWordBattle({
      playId,
      answer,
      elapsedMs
    }: {
      playId: number;
      answer?: number;
      elapsedMs?: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/vocabulary/battle/parry`,
          { playId, lastWordReady: true, ...(typeof answer === 'number' ? { answer, elapsedMs } : {}) },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // How long a battle's word meanings were read: times only, once per
    // battle. keepalive lets it finish after the page is gone. Never fails
    // the page.
    async recordWordBattleReads({ playId, reads }: { playId: number; reads: Record<string, number> }) {
      try {
        if (typeof fetch === 'function') {
          const { headers } = auth() as { headers?: Record<string, any> };
          await fetch(`${URL}/chat/vocabulary/battle/reads`, {
            method: 'POST',
            keepalive: true,
            headers: { ...(headers || {}), 'Content-Type': 'application/json' },
            body: JSON.stringify({ playId, reads })
          });
          return;
        }
        await request.post(`${URL}/chat/vocabulary/battle/reads`, { playId, reads }, auth());
      } catch {
        // telemetry
      }
    },
    // A regular's last word: no answer opens it, an answer (0-3, or -1: out of
    // time) ends it.
    async lastWordBattle({
      playId,
      answer,
      elapsedMs
    }: {
      playId: number;
      answer?: number;
      elapsedMs?: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/vocabulary/battle/last-word`,
          { playId, ...(typeof answer === 'number' ? { answer, elapsedMs } : {}) },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async continueWordBattle({
      playId,
      questionIndex,
      practice,
      rehunt
    }: {
      playId: number;
      questionIndex?: number;
      practice?: boolean;
      rehunt?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/vocabulary/battle/continue`,
          {
            playId,
            lastWordReady: true,
            ...(typeof questionIndex === 'number' ? { questionIndex } : {}),
            ...(practice ? { practice: true } : {}),
            ...(rehunt ? { rehunt: true } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Monster Den: capture a word (it waits locked in the Den).
    async captureWordBattle(wordId: number) {
      try {
        const { data } = await request.post(
          `${URL}/chat/vocabulary/battle/capture`,
          { wordId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Re-hunt: battle an escaped word again, a day after it ran away (a
    // daily battle; full loot on a catch, once per word; the server enforces
    // all of it).
    async startWordRehunt(wordId: number, acceptHalfPay?: boolean) {
      try {
        const { data } = await request.post(
          `${URL}/chat/vocabulary/battle/start`,
          { wordId, rehunt: true, engine: 2, allowPreparing: true, ...(acceptHalfPay ? { acceptHalfPay: true } : {}) },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadWordBattleDen({
      section,
      cursor
    }: {
      section: 'escaped' | 'waiting' | 'beaten';
      cursor?: number | null;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/vocabulary/battle/den?section=${section}${cursor ? `&cursor=${cursor}` : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Word Battle leaderboard (API 2.7.67): server ranks and Battle Score.
    // "Around Me" and "Your rank" are the viewer's own, so the read is bound
    // to the displayed viewer (see bindRequestToAccount).
    async loadWordBattleRankings({
      scope,
      userId
    }: {
      scope: 'month' | 'all';
      userId?: number | null;
    }) {
      try {
        const binding = bindRequestToAccount(auth, userId);
        const { data } = await request.get(
          `${URL}/chat/vocabulary/battle/rankings?scope=${scope === 'all' ? 'all' : 'month'}`,
          binding.config
        );
        binding.assertStillBound();
        return data;
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    },
    async loadWordBattleLog(wordId: number) {
      try {
        const { data } = await request.get(
          `${URL}/chat/vocabulary/battle/${wordId}/log`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async challengeWordBattleQuestion({
      mode,
      playId,
      questionIndex,
      claimIndex
    }: {
      mode: 'battle' | 'rehunt' | 'practice';
      playId: number;
      questionIndex: number;
      claimIndex?: number | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/vocabulary/battle/challenge`,
          {
            mode,
            playId,
            questionIndex,
            ...(typeof claimIndex === 'number' ? { claimIndex } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error).catch((handledError) => {
          const aiUsagePolicy = (error as any)?.response?.data?.aiUsagePolicy;
          const challengeReview = (error as any)?.response?.data?.challengeReview;
          const rewritten = !!(error as any)?.response?.data?.rewritten;
          if (!aiUsagePolicy && !challengeReview && !rewritten) {
            throw handledError;
          }
          throw {
            ...handledError,
            ...(aiUsagePolicy ? { aiUsagePolicy } : {}),
            ...(challengeReview ? { challengeReview } : {}),
            ...(rewritten ? { rewritten } : {})
          };
        });
      }
    },
    async loadWordBattleAudio({
      playId,
      kind,
      rehunt
    }: {
      playId: number;
      kind: 'word' | 'sentence';
      rehunt?: boolean;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/vocabulary/battle/${playId}/audio?kind=${kind}${rehunt ? '&rehunt=1' : ''}`,
          { ...auth(), responseType: 'blob' }
        );
        return data as Blob;
      } catch (error) {
        return handleError(error);
      }
    },
    async lookUpWord(word: string, { dictionaryOnly = false } = {}) {
      try {
        const { data } = await request.get(
          `${URL}/chat/vocabulary/word?word=${encodeURIComponent(word)}${dictionaryOnly ? '&dictionaryOnly=1' : ''}`,
          {
            ...auth(),
            timeout: 35000
          }
        );
        return data;
      } catch (error) {
        const wordMasterBreakPayload = getWordMasterBreakPayload(error);
        if (wordMasterBreakPayload) return wordMasterBreakPayload;
        return handleError(error);
      }
    },
    async pinChatTopic({
      channelId,
      topicId
    }: {
      channelId: number;
      topicId: number;
    }) {
      try {
        const { data: pinnedTopicIds } = await request.put(
          `${URL}/chat/topic/pin`,
          { channelId, topicId },
          auth()
        );
        return pinnedTopicIds;
      } catch (error) {
        return handleError(error);
      }
    },
    async postChatReaction({
      messageId,
      reaction
    }: {
      messageId: number;
      reaction: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/reaction`,
          { messageId, reaction },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async syncLegacyChatReaction({
      channelId,
      messageId,
      mutation,
      reaction,
      reactorId,
      timeStamp
    }: {
      channelId: number;
      messageId: number;
      mutation: 'add' | 'remove';
      reaction: string;
      reactorId: number;
      timeStamp?: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/reaction/legacy-sync`,
          {
            channelId,
            messageId,
            mutation,
            reaction,
            reactorId,
            timeStamp
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async postTradeRequest({
      type,
      wanted,
      offered,
      targetId,
      clientRequestId,
      giftOptions
    }: {
      type: string;
      wanted: {
        coins: number;
        cardIds: number[];
        groupIds: number[];
        buildIds?: number[];
      };
      offered: {
        coins: number;
        cardIds: number[];
        groupIds: number[];
        buildIds?: number[];
      };
      targetId: number;
      clientRequestId: string;
      giftOptions?: BuildGiftOptions[];
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/trade`,
          { type, wanted, offered, targetId, clientRequestId, giftOptions },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async putFavoriteChannel(channelId: number) {
      try {
        const { data } = await request.put(
          `${URL}/chat/channel/favorite`,
          { channelId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async saveChatQuickAccess(partnerIds: number[]) {
      try {
        const { data } = await request.put(
          `${URL}/chat/channel/quick-access`,
          { partnerIds },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async resetChatQuickAccess() {
      try {
        const { data } = await request.delete(
          `${URL}/chat/channel/quick-access`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async removeChatReaction({
      messageId,
      reaction
    }: {
      messageId: number;
      reaction: string;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/chat/reaction?messageId=${messageId}&reaction=${reaction}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async rewindChessMove({
      channelId,
      chessState
    }: {
      channelId: number;
      chessState: string;
    }) {
      try {
        await request.post(
          `${URL}/chat/chess/rewind`,
          { channelId, chessState },
          auth()
        );
        return { success: true };
      } catch (error) {
        return handleError(error);
      }
    },
    async collectVocabulary(wordObject: any) {
      try {
        const { validationReceipt, ...wordPayload } = wordObject || {};
        const requestConfig = auth();
        const { data } = await request.post(
          `${URL}/chat/vocabulary/word`,
          wordPayload,
          {
            ...requestConfig,
            headers: {
              ...requestConfig.headers,
              ...(typeof validationReceipt === 'string'
                ? {
                    'x-twinkle-word-validation-receipt': validationReceipt
                  }
                : {})
            }
          }
        );
        return data;
      } catch (error: any) {
        const wordMasterBreakPayload = getWordMasterBreakPayload(error);
        if (wordMasterBreakPayload) return wordMasterBreakPayload;
        // Two members discovering the same new word at once: the caller
        // settles it quietly (the other discovery wins), never as an error.
        const raceCode = error?.response?.data?.error;
        if (
          error?.response?.status === 409 &&
          (raceCode === 'word_registration_in_progress' ||
            raceCode === 'word_already_discovered')
        ) {
          return { discoveryRace: raceCode };
        }
        return handleError(error);
      }
    },
    // TURN credentials for a call (a day long); errors go to the caller, which
    // falls back to a direct connection instead of showing an error
    async loadCallRelay() {
      const { data } = await request.get(`${URL}/chat/call-relay`, auth());
      return data;
    },
    async getAiEnergyPolicy() {
      try {
        const { data } = await request.get(
          `${URL}/chat/ai-usage-policy`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAiUsageHistory(lastId?: number) {
      try {
        const { data } = await request.get(
          `${URL}/chat/ai-usage-history${lastId ? `?lastId=${lastId}` : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async purchaseAiEnergyRecharge({
      useCommunityFunds = false
    }: {
      useCommunityFunds?: boolean;
    } = {}) {
      try {
        const { data } = await request.post(
          `${URL}/chat/ai-usage-reset`,
          { useCommunityFunds },
          auth()
        );
        if (!useCommunityFunds) {
          trackCoinSpend(
            'ai_energy_recharge',
            Number(data?.costCharged) || null
          );
        }
        return data;
      } catch (error) {
        return handleChatError(error);
      }
    },
    async saveChatMessage({
      message,
      targetMessageId,
      targetSubject,
      isCielChat,
      isZeroChat,
      thinkHard,
      lumineAskIntent
    }: {
      message: string | Record<string, any>;
      targetMessageId: number;
      targetSubject: string;
      isCielChat: boolean;
      isZeroChat: boolean;
      thinkHard: boolean;
      lumineAskIntent?: Record<string, any> | null;
    }) {
      try {
        const {
          data: {
            messageId,
            timeStamp,
            netCoins,
            aiUsagePolicy,
            lumineAutoPrompt,
            askIntentReceipt
          }
        } = await request.post(
          `${URL}/chat`,
          {
            message:
              typeof message === 'object'
                ? {
                    ...(message as any),
                    subjectId: (message as any).subjectId ?? 0
                  }
                : message,
            targetMessageId,
            targetSubject,
            isCielChat,
            isZeroChat,
            thinkHard,
            ...(lumineAskIntent ? { lumineAskIntent } : {})
          },
          auth()
        );
        return {
          messageId,
          timeStamp,
          netCoins,
          aiUsagePolicy,
          lumineAutoPrompt,
          askIntentReceipt
        };
      } catch (error) {
        return handleChatError(error);
      }
    },
    async checkIfDuplicateWordleAttempt({
      channelId,
      numGuesses,
      solution
    }: {
      channelId: number;
      numGuesses: number;
      solution: string;
    }) {
      try {
        const {
          data: { isDuplicate, actualSolution, actualWordLevel, needsReload }
        } = await request.get(
          `${URL}/chat/wordle/attempt/duplicate?channelId=${channelId}&numGuesses=${numGuesses}&solution=${solution}`,
          auth()
        );
        return {
          isDuplicate,
          actualSolution,
          actualWordLevel,
          needsReload
        };
      } catch (error) {
        // This probe is deliberately fail-closed: on request failure, treat
        // the attempt as a duplicate immediately while the shared error path
        // reconciles any 401 against the canonical session in the background.
        void handleError(error).catch(() => undefined);
        return {
          isDuplicate: true,
          actualSolution: null,
          actualWordLevel: null,
          needsReload: true
        };
      }
    },
    async updateWordleAttempt({
      channelName,
      channelId,
      guesses,
      expectedSolution
    }: {
      channelName?: string;
      channelId: number;
      guesses: string[];
      expectedSolution: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/chat/wordle/attempt`,
          { channelName, channelId, guesses, expectedSolution },
          // If the response is lost, Game reads the writer's canonical state.
          // Never leave input locked indefinitely or replay the mutation here.
          wordleRequestOptions()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async searchChat(
      text: string,
      { peopleOnly = false }: { peopleOnly?: boolean } = {}
    ) {
      try {
        const searchParams = new URLSearchParams({ text });
        const { data } = await request.get(
          `${URL}/chat/search/chat${
            peopleOnly ? '/people' : ''
          }?${searchParams.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async searchChatMessages({
      channelId,
      topicId,
      text,
      lastId
    }: {
      channelId: number;
      topicId?: number;
      text: string;
      lastId?: number;
    }) {
      try {
        const searchParams = new URLSearchParams();
        searchParams.set('channelId', String(channelId));
        searchParams.set('searchText', text);
        if (topicId) searchParams.set('topicId', String(topicId));
        if (lastId) searchParams.set('lastId', String(lastId));
        const {
          data: { searchText, messageIds, messagesObj, loadMoreButton }
        } = await request.get(
          `${URL}/chat/search/message?${searchParams.toString()}`,
          auth()
        );
        return { searchText, messageIds, messagesObj, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async searchChatSubject({
      text,
      channelId
    }: {
      text: string;
      channelId: number;
    }) {
      try {
        const searchParams = new URLSearchParams();
        searchParams.set('text', text);
        searchParams.set('channelId', String(channelId));
        const { data } = await request.get(
          `${URL}/chat/search/subject?${searchParams.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async searchUserToInvite({
      channelId,
      searchText
    }: {
      channelId: number;
      searchText: string;
    }) {
      try {
        const searchParams = new URLSearchParams();
        searchParams.set('text', searchText);
        searchParams.set('channelId', String(channelId));
        const { data } = await request.get(
          `${URL}/chat/search/users?${searchParams.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // With an offset: one page of { members, nextOffset }, closest names first.
    // Without one: a plain array of up to about ten people.
    async searchChannelMembers({
      channelId,
      searchText,
      offset,
      signal
    }: {
      channelId: number;
      searchText: string;
      offset?: number;
      signal?: AbortSignal;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/search/members?text=${encodeURIComponent(
            searchText
          )}&channelId=${channelId}${
            offset === undefined ? '' : `&offset=${offset}`
          }`,
          { ...auth(), signal }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async sellAICard({ offerId }: { offerId: number }) {
      try {
        const { data } = await request.put(
          `${URL}/ai-card/sell`,
          { offerId },
          auth()
        );
        trackEvent('ai_card_sell', { offer_id: Number(offerId) });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async sendInvitationMessage({
      origin,
      recipients
    }: {
      origin: string | number;
      recipients: number[];
    }) {
      try {
        const {
          data: { invitationMessage, channels, messages }
        } = await request.post(
          `${URL}/chat/invitation`,
          { origin, recipients },
          auth()
        );
        return { invitationMessage, channels, messages };
      } catch (error) {
        return handleError(error);
      }
    },
    async setChessMoveViewTimeStamp({
      channelId,
      message,
      gameType = 'chess'
    }: {
      channelId: number;
      message: any;
      gameType?: 'chess' | 'omok';
    }) {
      try {
        await request.put(
          `${URL}/chat/chess/timeStamp`,
          { channelId, message, gameType },
          auth()
        );
        return { success: true };
      } catch (error) {
        return handleError(error);
      }
    },
    async startNewDMChannel(params: object) {
      try {
        const {
          data: {
            alreadyExists,
            channel,
            message,
            pathId,
            aiUsagePolicy,
            quickAccess
          }
        } = await request.post(`${URL}/chat/channel/twoPeople`, params, auth());
        return {
          alreadyExists,
          channel,
          message,
          pathId,
          aiUsagePolicy,
          quickAccess
        };
      } catch (error) {
        return handleChatError(error);
      }
    },
    async setOmokMoveViewTimeStamp({
      channelId,
      message
    }: {
      channelId: number;
      message: any;
    }) {
      try {
        await request.put(
          `${URL}/chat/chess/timeStamp`,
          { channelId, message, gameType: 'omok' },
          auth()
        );
        return { success: true };
      } catch (error) {
        return handleError(error);
      }
    },
    async updateLastChannelId(channelId: number) {
      try {
        await request.put(`${URL}/chat/lastChannelId`, { channelId }, auth());
        return { success: true };
      } catch (error) {
        return handleError(error);
      }
    },
    async updateChatLastRead({
      channelId,
      lastReadMessageId,
      readSource,
      visibleMessageCount = 0,
      lumineReplyOnly = false
    }: {
      channelId: number;
      lastReadMessageId: number;
      readSource: string;
      visibleMessageCount?: number;
      // Lumine's finished reply was seen; every message keeps its state.
      lumineReplyOnly?: boolean;
    }) {
      if (channelId <= 0) return { success: false };
      const readTelemetry = nextChatReadRequestTelemetry();
      recordChatBootstrapEvent('chat-last-read-request-start', {
        channelId,
        lastReadMessageId,
        readSource,
        subchannelId: 0,
        visibleMessageCount,
        ...readTelemetry
      });
      try {
        const { data } = await request.post(
          `${URL}/chat/lastRead`,
          {
            channelId,
            lastReadMessageId,
            readSource,
            visibleMessageCount,
            ...(lumineReplyOnly ? { lumineReplyOnly } : {}),
            ...readTelemetry
          },
          {
            ...auth(),
            meta: {
              collapseKey: null,
              enforceTimeout: true,
              allowExtendedTimeout: false
            }
          }
        );
        recordChatBootstrapEvent('chat-last-read-request-complete', {
          channelId,
          subchannelId: 0,
          ...readTelemetry
        });
        return data;
      } catch (error) {
        recordChatBootstrapEvent('chat-last-read-request-failed', {
          channelId,
          status: Number(
            (error as { response?: { status?: number } })?.response?.status || 0
          ),
          subchannelId: 0,
          ...readTelemetry
        });
        return recoverCanonicalChatChannelUnreadState({
          channelId,
          writeError: error
        });
      }
    },
    async updateSubchannelLastRead({
      channelId,
      subchannelId,
      lastReadMessageId,
      readSource,
      visibleMessageCount = 0,
      lumineReplyOnly = false
    }: {
      channelId: number;
      subchannelId: number;
      lastReadMessageId: number;
      readSource: string;
      visibleMessageCount?: number;
      // Lumine's finished reply was seen; every message keeps its state.
      lumineReplyOnly?: boolean;
    }) {
      const readTelemetry = nextChatReadRequestTelemetry();
      recordChatBootstrapEvent('chat-last-read-request-start', {
        channelId,
        lastReadMessageId,
        readSource,
        subchannelId,
        visibleMessageCount,
        ...readTelemetry
      });
      try {
        const { data } = await request.post(
          `${URL}/chat/lastRead/subchannel`,
          {
            channelId,
            subchannelId,
            lastReadMessageId,
            readSource,
            visibleMessageCount,
            ...(lumineReplyOnly ? { lumineReplyOnly } : {}),
            ...readTelemetry
          },
          {
            ...auth(),
            meta: {
              collapseKey: null,
              enforceTimeout: true,
              allowExtendedTimeout: false
            }
          }
        );
        recordChatBootstrapEvent('chat-last-read-request-complete', {
          channelId,
          subchannelId,
          ...readTelemetry
        });
        return data;
      } catch (error) {
        recordChatBootstrapEvent('chat-last-read-request-failed', {
          channelId,
          status: Number(
            (error as { response?: { status?: number } })?.response?.status || 0
          ),
          subchannelId,
          ...readTelemetry
        });
        return recoverCanonicalChatChannelUnreadState({
          channelId,
          subchannelId,
          writeError: error
        });
      }
    },
    async uploadChatTopic({
      channelId,
      content,
      subchannelId,
      isFeatured = true
    }: {
      channelId: number;
      content: string;
      subchannelId: number;
      isFeatured: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/chat/chatSubject`,
          { channelId, content, subchannelId, isFeatured },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateFeaturedTopic({
      channelId,
      topicId
    }: {
      channelId: number;
      topicId: number;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/chat/topic/featured`,
          { channelId, topicId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateLastTopicId({
      channelId,
      topicId
    }: {
      channelId: number;
      topicId: number;
    }) {
      try {
        await request.put(
          `${URL}/chat/topic/lastTopicId`,
          { channelId, topicId },
          auth()
        );
        return { success: true };
      } catch (error) {
        return handleError(error);
      }
    },
    async checkIfAIFileSupported({ fileName }: { fileName: string }) {
      try {
        const { data } = await request.get(
          `${URL}/chat/file/ai/supported?fileName=${encodeURIComponent(fileName)}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadFileOnChat({
      fileName,
      selectedFile,
      onUploadProgress,
      isAIChat,
      path
    }: {
      fileName: string;
      selectedFile: File;
      isAIChat: boolean;
      onUploadProgress: (progressEvent: any) => void;
      path: string;
    }) {
      try {
        emitAdminTelemetry({
          message: `Uploading file ${fileName} to chat`
        });
        let uploadId = '';
        let uploadToken = '';
        await attemptUpload({
          fileName,
          selectedFile,
          onUploadProgress,
          path,
          isAIChat,
          context: 'chat',
          onUploadCompletedMeta: (meta) => {
            uploadId = meta.uploadId;
            uploadToken = meta.uploadToken;
          },
          auth
        });
        return { uploadId, uploadToken };
      } catch (error) {
        return handleError(error);
      }
    },
    async saveChatMessageWithFileAttachment({
      channelId,
      chessState,
      content,
      actualFileName,
      fileName,
      fileSize,
      path,
      recipientId,
      targetMessageId,
      subchannelId,
      topicId,
      thumbUrl,
      isCielChat,
      isZeroChat,
      thinkHard = false
    }: {
      channelId: number;
      chessState: object;
      content: string;
      actualFileName: string;
      fileName: string;
      fileSize: number;
      path: string;
      recipientId: number;
      targetMessageId: number;
      subchannelId: number;
      topicId: number;
      thumbUrl: string;
      isCielChat: boolean;
      isZeroChat: boolean;
      thinkHard?: boolean;
    }) {
      try {
        const {
          data: {
            channel,
            message,
            messageId,
            alreadyExists,
            netCoins,
            aiUsagePolicy,
            quickAccess
          }
        } = await request.post(
          `${URL}/chat/file`,
          {
            actualFileName,
            fileName,
            fileSize,
            path,
            channelId,
            content,
            chessState,
            recipientId,
            targetMessageId,
            subchannelId,
            topicId: topicId || 0,
            thumbUrl,
            isCielChat,
            isZeroChat,
            thinkHard
          },
          auth()
        );
        return {
          channel,
          message,
          messageId,
          alreadyExists,
          fileName,
          netCoins,
          aiUsagePolicy,
          quickAccess
        };
      } catch (error) {
        return handleChatError(error);
      }
    },

    async loadConceptLab(labId: number) {
      try {
        const { data } = await request.get(
          `${URL}/chat/concept-lab/${encodeURIComponent(String(labId))}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleChatError(error);
      }
    }
  };
}
