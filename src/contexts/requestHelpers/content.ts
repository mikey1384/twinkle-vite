import type { LandCard, LandLink } from '~/helpers/landLinks';
import type { DailyKind } from '~/helpers/homeDailyStacks';
import type { WritingProvenance } from '~/helpers/hooks/useWritingProvenance';
import {
  imageEngineRequestFields,
  type AiImageQuality,
  type OpenAiImageModel
} from '~/helpers/aiImageModels';
import {
  normalizeAIImageCollection,
  type AIImageCollection,
  type AIImageCollectionImage,
  type AIImageHistoryItem
} from '~/helpers/aiImageHistory';
import request from './axiosInstance';

// A picture as a collection save sends it.
type AIImageCollectionPictureInput = Pick<
  AIImageCollectionImage,
  'id' | 'role' | 'label' | 'note'
>;
import { type BookPreview } from '~/helpers/bookEmbedHelpers';
import URL from '~/constants/URL';
import {
  bindRequestToAccount,
  bindRequestToRequiredAccount,
  isAccountChangedError
} from '~/helpers/authTokenIdentity';
import axios from 'axios';
import { RequestHelpers, type UploadCompletionMeta } from '~/types';
import {
  adaptRecommendationNoteStatus,
  adaptRecommendResponse,
  type RecommendationNoteStatusResult
} from '~/helpers/recommendationResponses';
import { queryStringForArray, stringIsEmpty } from '~/helpers/stringHelpers';
import { attemptUpload } from '~/helpers';
import { trackCoinSpend, trackEvent } from '~/helpers/analytics';
import {
  getLiveObservedAt,
  withFeedRowsObservedAt
} from '~/helpers/liveComments';
import { invalidateFeaturedSubjectsRequests } from '~/helpers/featuredSubjects';
import {
  HOME_FEED_IMPRESSION_BATCH_SIZE,
  isPositiveFeedId
} from '~/helpers/homeFeedImpressions';
import {
  createContentBatcher,
  type ContentBatchItem
} from '~/helpers/contentBatch';
import {
  getSparkForumRequestSpec,
  type SparkForumAction,
  type SparkForumCommentMetaPatch,
  type SparkForumPerkId,
  type SparkForumSettingsPatch,
  type SubjectSparkForumState
} from '~/helpers/subjectSparkForum';

const HOME_FEED_LOAD_MORE_TOTAL_TIMEOUT_MS = 60000;
// As long as one per-card request gets before its first retry.
const FEED_CONTENT_BATCH_TIMEOUT_MS = 15000;

// How long to stop batching after a failed batch. An API without the route
// (the API and the website deploy separately) is asked again in ten minutes.
// A busy API that refused the batch (429/503) is left alone for as long as it
// asked, so the cards' own requests are not joined by more batches.
function batchPauseMs(error: any) {
  const status = Number(error?.response?.status);
  if (status === 404) return 10 * 60 * 1000;
  if (status === 429 || status === 503) {
    const retryAfter = Number(error?.response?.headers?.['retry-after']);
    return Math.min(
      120_000,
      Math.max(30_000, Number.isFinite(retryAfter) ? retryAfter * 1000 : 0)
    );
  }
  return 0;
}

export default function contentRequestHelpers({
  auth,
  handleError
}: RequestHelpers) {
  // Home feed cards that ask within one short window share a single request
  // (helpers/contentBatch.ts). Each answer is what loadContent would return.
  // Not for pinned comments: the batch has no isPinnedComment.
  const feedContentBatcher = createContentBatcher<any>({
    loadSingle: (item: ContentBatchItem) => helpers.loadContent(item),
    sendBatch: (items: ContentBatchItem[]) =>
      helpers.loadFeedContentBatch(items),
    batchPauseMs
  });

  // Subject Spark forum (12-10): every call answers with the canonical
  // { sparkForum }. Callers wait for it; nothing is applied optimistically.
  async function sendSparkForumRequest(
    subjectId: number,
    action: SparkForumAction
  ): Promise<{ sparkForum: SubjectSparkForumState }> {
    const { method, path, body } = getSparkForumRequestSpec(subjectId, action);
    try {
      const url = `${URL}${path}`;
      const { data } =
        method === 'get'
          ? await request.get(url, auth())
          : method === 'delete'
            ? await request.delete(url, auth())
            : await request[method](url, body || {}, auth());
      return { sparkForum: data?.sparkForum };
    } catch (error) {
      return handleError(error);
    }
  }

  const helpers = {
    async loadFeedContent(item: ContentBatchItem) {
      return feedContentBatcher.load({
        contentId: item.contentId,
        contentType: item.contentType,
        ...(item.rootType ? { rootType: item.rootType } : {})
      });
    },
    // The one request behind loadFeedContent. It rejects on any failure: the
    // batcher then asks for each card with loadContent, which has the
    // retries and error handling. No retry and a short deadline here, so a
    // stalled link reaches that fallback instead of leaving cards waiting.
    async loadFeedContentBatch(items: ContentBatchItem[]) {
      const requestStartedAt = getLiveObservedAt();
      const { data } = await request.post(
        `${URL}/content/batch`,
        { items },
        {
          ...auth(),
          meta: {
            channel: 'ui',
            maxRetries: 0,
            enforceTimeout: true,
            allowExtendedTimeout: false,
            totalTimeoutMs: FEED_CONTENT_BATCH_TIMEOUT_MS
          }
        }
      );
      if (!Array.isArray(data?.results)) return [];
      return data.results.map((result: any, index: number) =>
        (items[index]?.contentType === 'comment' ||
          items[index]?.contentType === 'subject') &&
        result &&
        result.error !== true
          ? { ...result, requestStartedAt }
          : result
      );
    },
    async loadAssetHandoffPreview(proposalId: string): Promise<Blob> {
      const { data } = await request.get(
        `${URL}/content/assets/proposals/${encodeURIComponent(proposalId)}/image`,
        { ...auth(), responseType: 'blob' }
      );
      return data;
    },
    // One of the member's own pictures as a file (a Zero/Ciel download card).
    async loadOwnedAssetFile(source: {
      kind: string;
      id: string;
    }): Promise<{ bytes: ArrayBuffer; type: string }> {
      const response = await request.get(
        `${URL}/content/assets/file?kind=${encodeURIComponent(source.kind)}&id=${encodeURIComponent(source.id)}`,
        { ...auth(), responseType: 'arraybuffer' }
      );
      return {
        bytes: response.data,
        type: String(response.headers?.['content-type'] || 'image/png')
      };
    },
    async loadBookPreview(subjectId: number): Promise<{ book: BookPreview | null }> {
      const { data } = await request.get(`${URL}/content/books/${subjectId}/preview`);
      return data;
    },
    // A shared Twinkle Explorers land. card null: that claim has ended. A server
    // from before land cards has no such address: undefined, and the app's own
    // card is shown instead.
    async loadLandCard({
      buildId,
      region,
      receiptId
    }: Pick<LandLink, 'buildId' | 'region' | 'receiptId'>): Promise<{
      card: LandCard | null | undefined;
    }> {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/land-card/${region}/${receiptId}`
        );
        return data;
      } catch (error: any) {
        if (error?.response?.status === 404) return { card: undefined };
        throw error;
      }
    },
    // "Ask about Twinkle" on /parents: no account needed. Limit and busy
    // replies come back as { error } so the page can explain them.
    async askParentGuide({
      question,
      history,
      lang,
      visitorId
    }: {
      question: string;
      history: { role: 'user' | 'assistant'; content: string }[];
      lang: 'ko' | 'en';
      visitorId: string;
    }): Promise<{ answer?: string; remainingToday?: number; error?: string }> {
      try {
        const { data } = await request.post(`${URL}/parents/ask`, {
          question,
          history,
          lang,
          visitorId
        });
        return data;
      } catch (error: any) {
        const status = Number(error?.response?.status || 0);
        if (status && status !== 401 && status !== 403) {
          return { error: String(error?.response?.data?.error || 'failed') };
        }
        return handleError(error);
      }
    },
    async replaceSubjectAttachment({
      subjectId,
      fileName,
      filePath,
      fileSize,
      thumbUrl
    }: {
      subjectId: number;
      fileName: string;
      filePath: string;
      fileSize: number;
      thumbUrl?: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/content/subjects/attachment`,
          {
            subjectId,
            fileName,
            filePath,
            fileSize,
            thumbUrl
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async replaceCommentAttachment({
      commentId,
      fileName,
      filePath,
      fileSize,
      thumbUrl
    }: {
      commentId: number;
      fileName: string;
      filePath: string;
      fileSize: number;
      thumbUrl?: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/content/comments/attachment`,
          {
            commentId,
            fileName,
            filePath,
            fileSize,
            thumbUrl
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async addVideoToPlaylists({
      videoId,
      playlistIds
    }: {
      videoId: number | string;
      playlistIds: number[];
    }) {
      try {
        await request.post(
          `${URL}/playlist/videoToPlaylists`,
          { videoId, playlistIds },
          auth()
        );
        return { success: true };
      } catch (error) {
        return handleError(error);
      }
    },
    async checkDrafts({
      contentType,
      rootType,
      rootId
    }: {
      contentType: string;
      rootType?: string;
      rootId?: number;
    }) {
      try {
        if (!auth()?.headers?.authorization) {
          return [] as any;
        }
        const { data } = await request.get(
          `${URL}/content/draft?type=${contentType}${
            rootType ? `&rootType=${rootType}` : ''
          }${rootId ? `&rootId=${rootId}` : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async saveFileData({
      fileName,
      filePath,
      actualFileName,
      rootType,
      uploadId,
      uploadToken
    }: {
      fileName: string;
      filePath: string;
      actualFileName: string;
      rootType: string;
      uploadId: string;
      uploadToken: string;
    }) {
      const body = {
        fileName,
        filePath,
        actualFileName,
        rootType,
        uploadId,
        uploadToken
      };
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          const { data } = await request.post(
            `${URL}/content/file`,
            body,
            auth()
          );
          return data;
        } catch (error: any) {
          const status = Number(error?.response?.status || 0);
          const retryable = !error?.response || status >= 500;
          if (!retryable || attempt === 3) {
            return handleError(error);
          }
          await new Promise((resolve) => setTimeout(resolve, attempt * 500));
        }
      }
    },
    async saveDraft({
      contentType,
      draftId,
      title,
      description,
      content,
      rootType,
      rootId,
      secretAnswer,
      extras
    }: {
      contentType: string;
      draftId?: number;
      title: string;
      description: string;
      content: string;
      rootType?: string;
      rootId?: number;
      secretAnswer?: string;
      // post drafts: attachment (link/video), secret switch, reward level,
      // "I made this myself"; left out, the saved value stays as it is
      extras?: Record<string, any> | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/draft`,
          {
            draftId,
            type: contentType,
            title,
            description,
            content,
            rootType,
            rootId,
            secretAnswer,
            ...(extras !== undefined ? { extras } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteDraft(draftId: number) {
      try {
        await request.delete(`${URL}/content/draft/${draftId}`, auth());
        return true;
      } catch (error) {
        return handleError(error);
      }
    },
    async addVideoView(params: object) {
      try {
        request.post(`${URL}/video/view`, params);
        return true;
      } catch (error) {
        return handleError(error);
      }
    },
    // What text typed into Home's Post Something field is for (a post, or
    // a question for Zero/Ciel); null when that can't be decided now, and
    // the full form opens instead.
    async decidePostIntent(text: string) {
      try {
        const {
          data: { decision }
        } = await request.post(
          `${URL}/content/post-intent`,
          { text },
          { ...auth(), timeout: 4000 }
        );
        return decision || null;
      } catch {
        return null;
      }
    },
    async checkContentUrl({
      url,
      videoCode,
      contentType
    }: {
      url: string;
      videoCode?: string;
      contentType: string;
    }) {
      try {
        const {
          data: { exists, content, ytDetails }
        } = await request.get(
          `${URL}/content/checkUrl?url=${encodeURIComponent(
            url
          )}&contentType=${contentType}${
            videoCode ? `&videoCode=${videoCode}` : ''
          }`,
          auth()
        );
        return {
          exists,
          content,
          ytDetails
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async checkIfHomeOutdated({
      lastInteraction,
      category,
      subFilter,
      topFeedIds
    }: {
      lastInteraction: number;
      category: string;
      subFilter: string;
      topFeedIds?: number[];
    }) {
      try {
        const ids = topFeedIds?.filter(isPositiveFeedId).slice(0, 15);
        const topIdsQuery = ids?.length ? `&topFeedIds=${ids.join(',')}` : '';
        const { data } = await request.get(
          `${URL}/content/outdated?lastInteraction=${lastInteraction}&category=${category}&subFilter=${subFilter}${topIdsQuery}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async checkIfUserResponded(subjectId: number) {
      try {
        const {
          data: { responded }
        } = await request.get(
          `${URL}/content/checkResponded?subjectId=${subjectId}`,
          auth()
        );
        return { responded };
      } catch (error) {
        return handleError(error);
      }
    },
    async checkNumGrammarGamesPlayedToday() {
      try {
        const {
          data: {
            attemptResults,
            attemptNumber,
            earnedCoins,
            nextDayTimeStamp,
            dailyTaskStatus,
            dailyTask
          }
        } = await request.get(
          `${URL}/content/game/grammar/gamesPlayedToday`,
          auth()
        );
        return {
          attemptResults,
          attemptNumber,
          earnedCoins,
          nextDayTimeStamp,
          dailyTaskStatus,
          dailyTask
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async closeContent({
      contentId,
      contentType
    }: {
      contentId: number;
      contentType: string;
    }) {
      try {
        const {
          data: { isClosedBy, cannotChange, moderatorName }
        } = await request.put(
          `${URL}/content/close`,
          { contentId, contentType },
          auth()
        );
        return { isClosedBy, cannotChange, moderatorName };
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteContent({
      id,
      contentType,
      undo
    }: {
      id: number;
      contentType: string;
      undo?: boolean;
    }) {
      try {
        const {
          data: { success, isRecovered, pictures, userId }
        } = await request.delete(
          `${URL}/content?contentId=${id}&contentType=${contentType}${
            undo ? '&undo=1' : ''
          }`,
          auth()
        );
        return {
          contentId: id,
          contentType,
          success,
          isRecovered,
          ...(contentType === 'picture' ? { pictures, userId } : {})
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async deletePlaylist(playlistId: number) {
      try {
        await request.delete(
          `${URL}/playlist?playlistId=${playlistId}`,
          auth()
        );
        return true;
      } catch (error) {
        return handleError(error);
      }
    },
    async editContent({
      contentId,
      editedComment,
      polishOriginal,
      polishTitleOriginal,
      editedDescription,
      editedSecretAnswer,
      editedTitle,
      editedUrl,
      contentType
    }: {
      contentId: number;
      editedComment?: string;
      polishOriginal?: string;
      polishTitleOriginal?: string;
      editedDescription?: string;
      editedSecretAnswer?: string;
      editedTitle?: string;
      editedUrl?: string;
      contentType: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/content`,
          {
            contentId,
            editedComment,
            polishOriginal,
            polishTitleOriginal,
            editedDescription,
            editedSecretAnswer,
            editedTitle,
            editedUrl,
            contentType
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async editPlaylistTitle(params: object) {
      try {
        const { data } = await request.put(`${URL}/playlist/title`, params, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async editPlaylistVideos({
      addedVideoIds,
      removedVideoIds,
      playlistId
    }: {
      addedVideoIds: number[];
      removedVideoIds: number[];
      playlistId: number;
    }) {
      try {
        const { data: playlist } = await request.put(
          `${URL}/playlist/videos`,
          { addedVideoIds, removedVideoIds, playlistId },
          auth()
        );
        return playlist;
      } catch (error) {
        return handleError(error);
      }
    },
    async fetchPlaylistsContaining({ videoId }: { videoId: number }) {
      try {
        const { data: playlists } = await request.get(
          `${URL}/playlist/containing?videoId=${videoId}`
        );
        return playlists;
      } catch (error) {
        return handleError(error);
      }
    },
    async fetchUrlEmbedData(url: string) {
      try {
        const { data } = await request.get(
          `${URL}/content/embed?url=${url}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateUrlEmbedData({
      url,
      contentId,
      contentType
    }: {
      url: string;
      contentId: number;
      contentType: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/content/embed`,
          { url, contentId, contentType },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async createThumbnailUpload({
      fileSize,
      path
    }: {
      fileSize: number;
      path?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/thumb`,
          { fileSize, path },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async finishWatchingVideo(videoId: number) {
      try {
        const { data } = await request.put(
          `${URL}/video/finish`,
          { videoId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async likeContent({
      id,
      contentType,
      rootType
    }: {
      id: number;
      contentType: string;
      rootType?: string;
    }) {
      try {
        const {
          data: { likes }
        } = await request.post(
          `${URL}/content/like`,
          { id, contentType, rootType },
          auth()
        );
        return likes;
      } catch (error) {
        return handleError(error);
      }
    },
    async batchSellAICards({
      selectedCardIds,
      price,
      cardIdsToSellNow
    }: {
      selectedCardIds: number[];
      price: number;
      cardIdsToSellNow: number[];
    }) {
      try {
        const { data } = await request.post(
          `${URL}/ai-card/batchSell`,
          { selectedCardIds, price, cardIdsToSellNow },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAICards(lastInteraction: number, lastId: number) {
      try {
        const {
          data: { cards, loadMoreShown, numCards }
        } = await request.get(
          `${URL}/ai-card${
            lastInteraction ? `?lastInteraction=${lastInteraction}` : ''
          }${lastId ? `&lastId=${lastId}` : ''}`
        );
        return { cards, loadMoreShown, numCards };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadDiscoverAICards({ limit }: { limit?: number } = {}) {
      try {
        const {
          data: { spotlightCard, cards }
        } = await request.get(
          `${URL}/ai-card/discover${limit ? `?limit=${limit}` : ''}`,
          auth()
        );
        return {
          spotlightCard: spotlightCard || null,
          cards: Array.isArray(cards) ? cards : []
        };
      } catch (error) {
        return handleError(error);
      }
    },
    // Explore Discover's Trending Videos: recent, actively recommended public
    // videos ranked by the API (GET /content/discover/videos, limit 1-24,
    // default 12), in render order.
    async loadDiscoverVideos({
      limit = 12,
      signal
    }: { limit?: number; signal?: AbortSignal } = {}) {
      try {
        const { data } = await request.get(
          `${URL}/content/discover/videos?limit=${Math.max(
            1,
            Math.min(24, Math.trunc(Number(limit) || 12))
          )}`,
          { ...auth(), signal }
        );
        return { videos: Array.isArray(data?.videos) ? data.videos : [] };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadFilteredAICards({
      lastInteraction,
      lastPrice,
      lastId,
      filters,
      limit,
      excludeMyCards
    }: {
      lastInteraction: number;
      lastPrice: number;
      lastId: number;
      limit: number;
      filters: { [key: string]: string };
      excludeMyCards: boolean;
    }) {
      try {
        const filterString = Object.keys(filters)
          .filter((key) => filters[key])
          .map((key) => `${key}=${filters[key]}`)
          .join('&');

        let urlString = `${URL}/ai-card/search?${filterString}`;

        if (filters.isBuyNow) {
          if (lastPrice && lastId) {
            urlString += `&lastPrice=${lastPrice}&lastId=${lastId}`;
          }
        } else if (lastInteraction) {
          urlString += `&lastInteraction=${lastInteraction}&lastId=${lastId}`;
        }
        if (excludeMyCards) {
          urlString += '&excludeMyCards=true';
        }

        const {
          data: { cards, loadMoreShown, numCards, totalBv, numHiddenBvCards }
        } = await request.get(
          `${urlString}${limit ? `&limit=${limit}` : ''}`,
          auth()
        );

        return {
          cards,
          loadMoreShown,
          numCards,
          totalBv,
          numHiddenBvCards: numHiddenBvCards || 0
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadComments({
      contentId,
      contentType,
      lastCommentId,
      limit,
      isRepliesOfReply,
      isPreview
    }: {
      contentId: number;
      contentType: string;
      lastCommentId?: number;
      limit?: number;
      isRepliesOfReply?: boolean;
      isPreview?: boolean;
    }) {
      try {
        const {
          data: { comments, loadMoreButton }
        } = await request.get(
          `${URL}/content/comments?contentId=${contentId}&contentType=${contentType}${
            lastCommentId ? `&lastCommentId=${lastCommentId}` : ''
          }${isPreview ? '&isPreview=1' : ''}${
            isRepliesOfReply ? '&isRepliesOfReply=1' : ''
          }${limit ? `&limit=${limit}` : ''}`,
          // signed in: comments under private builds the member can open and
          // secrets they unlocked (the API hides them from everyone else)
          auth()
        );
        return { comments, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadCommentsByPoster({
      contentId,
      contentType,
      lastCommentId,
      posterId
    }: {
      contentId: number;
      contentType: string;
      lastCommentId?: number;
      posterId: number;
    }) {
      try {
        const {
          data: { comments, loadMoreButton }
        } = await request.get(
          `${URL}/content/comments/byPoster?contentId=${contentId}&contentType=${contentType}&posterId=${posterId}${
            lastCommentId ? `&lastCommentId=${lastCommentId}` : ''
          }`,
          auth()
        );
        return { comments, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadContent({
      contentId,
      contentType,
      rootType,
      isPinnedComment,
      uncoalesced
    }: {
      contentId: number;
      contentType: string;
      rootType?: string;
      isPinnedComment?: boolean;
      // A recommendation invalidation must read state from after its event:
      // it never joins an identical detail request already in flight.
      uncoalesced?: boolean;
    }) {
      try {
        // A socket edit can land while this subject or comment is loading.
        const requestStartedAt = getLiveObservedAt();
        const { data } = await request.get(
          `${URL}/content?contentId=${contentId}&contentType=${contentType}${
            rootType ? `&rootType=${rootType}` : ''
          }${isPinnedComment ? '&isPinnedComment=1' : ''}`,
          {
            ...auth(),
            ...(uncoalesced ? { meta: { collapseKey: null } } : {})
          }
        );
        // Every detail carries when it was issued: live comment/subject
        // fields use it, and so do recommendations, so a detail that started
        // before a newer invalidation read never restores older rows (Content
        // reducer INIT_CONTENT, RECOMMEND_CONTENT observedAt).
        return data && typeof data === 'object'
          ? { ...data, requestStartedAt }
          : data;
      } catch (error) {
        return handleError(error);
      }
    },
    async recordContentView({
      contentId,
      contentType,
      rootType
    }: {
      contentId: number;
      contentType: string;
      rootType?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/view`,
          {
            contentId,
            contentType,
            ...(rootType ? { rootType } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadContinueWatching(lastTimeStamp: number) {
      try {
        const {
          data: { videos, loadMoreButton, noVideosToContinue }
        } = await request.get(
          `${URL}/video/continue${
            lastTimeStamp ? `?lastTimeStamp=${lastTimeStamp}` : ''
          }`,
          auth()
        );
        return { videos, loadMoreButton, noVideosToContinue };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadFeaturedPlaylists() {
      try {
        const { data } = await request.get(
          `${URL}/content/featured/playlists`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadFeaturedSubjects() {
      try {
        const { data } = await request.get(
          `${URL}/content/featured/subjects`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadHomeSpotlight({ offset = 0, limit = 12, signal }: {
      offset?: number;
      limit?: number;
      signal?: AbortSignal;
    } = {}) {
      try {
        const { data } = await request.get(`${URL}/content/spotlight`, {
          ...auth(),
          params: { offset, limit },
          signal
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async toggleSpotlightHelpful(momentId: number) {
      try {
        const { data } = await request.post(
          `${URL}/content/spotlight/${momentId}/helpful`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadFeeds({
      lastFeedId,
      lastTimeStamp,
      lastRewardLevel,
      lastViewDuration,
      clientRequestId,
      feedPerformanceSample,
      isRecommended,
      filter = 'all',
      order = 'desc',
      orderBy = 'lastInteraction',
      searchBeforeId,
      searchText,
      username,
      sinceLastInteraction,
      refresh,
      signal
    }: {
      lastFeedId?: number;
      lastTimeStamp?: number | string;
      lastRewardLevel?: number;
      lastViewDuration?: number;
      clientRequestId?: string;
      feedPerformanceSample?: boolean;
      isRecommended?: boolean;
      filter?: string;
      order?: string;
      orderBy?: string;
      // Only with username: words that must all appear in the member's post.
      searchText?: string;
      // Next search page: the nextCursor.searchBeforeId of the previous one.
      searchBeforeId?: number;
      username?: string;
      sinceLastInteraction?: number;
      refresh?: boolean;
      signal?: AbortSignal;
    } = {}) {
      try {
        const params = new URLSearchParams({
          filter,
          order,
          orderByLabel: orderBy
        });
        if (username) {
          params.set('username', username);
          if (searchText?.trim()) {
            params.set('searchText', searchText.trim());
            if (searchBeforeId) {
              params.set('searchBeforeId', String(searchBeforeId));
            }
          }
        }
        if (isRecommended) {
          params.set('isRecommended', '1');
        }
        if (sinceLastInteraction && sinceLastInteraction > 0) {
          params.set(
            'sinceLastInteraction',
            String(Math.floor(sinceLastInteraction))
          );
        }
        if (refresh) {
          params.set('refresh', '1');
        }
        if (lastFeedId) {
          params.set('lastFeedId', String(lastFeedId));
          params.set('lastTimeStamp', String(lastTimeStamp));
          params.set('lastRewardLevel', String(lastRewardLevel));
          params.set('lastViewDuration', String(lastViewDuration));
        }
        if (clientRequestId) {
          params.set('clientRequestId', clientRequestId);
        }
        if (feedPerformanceSample) {
          params.set('feedPerf', '1');
        }
        const isLoadMoreRequest = Boolean(lastFeedId);
        // Stamped before the request goes out: the rows reflect server state as
        // of this moment, so an edit broadcast that lands while the response is
        // in flight is newer than they are.
        const observedAt = getLiveObservedAt();
        const { data } = await request.get(
          `${URL}/content/feeds?${params.toString()}`,
          {
            ...auth(),
            ...(signal ? { signal } : {}),
            ...(isLoadMoreRequest
              ? {
                  // The scheduler is the sole timeout/retry owner. Its total
                  // deadline includes queue, breaker, backoff, and HTTP time,
                  // while one automatic retry absorbs a transient failure.
                  // A component AbortSignal is only for scope/unmount cancel.
                  meta: {
                    collapseKey: null,
                    maxRetries: 1,
                    totalTimeoutMs: HOME_FEED_LOAD_MORE_TOTAL_TIMEOUT_MS
                  }
                }
              : {})
          }
        );
        return {
          data: withFeedRowsObservedAt(data, observedAt),
          filter,
          searchText: searchText?.trim() || ''
        };
      } catch (error) {
        return handleError(error);
      }
    },
    // Resolves true once the server stored the batch, false when it was not
    // (network error or non-2xx: the caller keeps the ids for a retry), and
    // undefined when the batch belongs to a signed-out or switched account
    // and is dropped.
    async recordFeedImpressions(
      feedIds: number[],
      expectedAuthHeader: string
    ): Promise<boolean | undefined> {
      const ids = [...new Set(feedIds.filter(isPositiveFeedId))].slice(
        0,
        HOME_FEED_IMPRESSION_BATCH_SIZE
      );
      if (!ids.length) return undefined;
      try {
        const { headers } = auth();
        if (!expectedAuthHeader || headers.authorization !== expectedAuthHeader) {
          return undefined;
        }
        const response = await fetch(`${URL}/content/feeds/impressions`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ feedIds: ids }),
          keepalive: true
        });
        return response.ok;
      } catch {
        // Impressions are best effort, including when the page is closing.
        return false;
      }
    },
    async recordHomeFeedPerformance(payload: Record<string, unknown>) {
      try {
        await request.post(`${URL}/content/feeds/performance`, payload, auth());
        return { success: true };
      } catch {
        return { success: false };
      }
    },
    async loadAIStoryTopic(difficulty: number) {
      try {
        const {
          data: {
            topic,
            topicKey,
            type,
            dailyTaskStatus,
            dailyTask,
            imageGeneratedCount,
            readCount,
            listenCount,
            listeningImageGeneratedCount,
            readingImageGeneratedCount
          }
        } = await request.get(
          `${URL}/content/game/story/topic?difficulty=${difficulty}`,
          auth()
        );
        return {
          topic,
          topicKey,
          type,
          dailyTaskStatus,
          dailyTask,
          imageGeneratedCount,
          readCount,
          listenCount,
          listeningImageGeneratedCount,
          readingImageGeneratedCount
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAIStoryClear(storyId: number) {
      try {
        const { data } = await request.get(
          `${URL}/content/game/story/clear?storyId=${storyId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAIStory({
      difficulty,
      topic,
      topicKey,
      type
    }: {
      difficulty: number;
      topic: string;
      topicKey: string;
      type: string;
    }) {
      try {
        const {
          data: { imageUrl, attemptId, storyObj }
        } = await request.get(
          `${URL}/content/game/story?difficulty=${difficulty}&topic=${topic}&topicKey=${topicKey}&type=${type}`,
          auth()
        );
        return { imageUrl, attemptId, storyObj };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAIStoryListeningAudio({
      difficulty,
      topic,
      topicKey,
      type
    }: {
      difficulty: number;
      topic: string;
      topicKey: string;
      type: string;
    }) {
      try {
        const { data } = await axios.get(
          `${URL}/content/game/story/listening/audio?difficulty=${difficulty}&topic=${topic}&topicKey=${topicKey}&type=${type}`,
          {
            ...auth(),
            responseType: 'json'
          }
        );
        const audioBlob = new Blob(
          [Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0))],
          { type: 'audio/mpeg' }
        );
        return { attemptId: data.attemptId, storyId: data.storyId, audioBlob };
      } catch (error) {
        console.error('Error fetching audio:', error);
        throw error;
      }
    },
    async loadAIStoryListeningImage({
      storyText,
      storyId
    }: {
      storyText: string;
      storyId: number | string;
    }) {
      try {
        const {
          data: { imageUrl, aiUsagePolicy }
        } = await request.post(
          `${URL}/content/game/story/listening/image`,
          {
            story: storyText,
            storyId
          },
          {
            ...auth(),
            responseType: 'json'
          }
        );
        return { imageUrl, aiUsagePolicy };
      } catch (error) {
        console.error('Error fetching image:', error);
        throw error;
      }
    },
    async loadAIStoryQuestions(storyId: number) {
      try {
        const {
          data: { questions }
        } = await axios.get(
          `${URL}/content/game/story/questions?storyId=${storyId}`,
          auth()
        );
        return questions;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAIStoryVocabSummary(storyId: number) {
      try {
        const { data } = await request.get(
          `${URL}/content/game/story/vocab/summary?storyId=${storyId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAIStoryVocabQuiz(storyId: number) {
      try {
        const { data } = await request.post(
          `${URL}/content/game/story/vocab/quiz`,
          { storyId },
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
    async submitAIStoryVocabQuizAnswer({
      storyId,
      questionId,
      selectedIndex
    }: {
      storyId: number;
      questionId: number;
      selectedIndex: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/game/story/vocab/quiz/answer`,
          { storyId, questionId, selectedIndex },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadAIStoryAttempt({
      attemptId,
      answers
    }: {
      attemptId: number;
      answers: {
        questionId: number;
        selectedChoiceIndex: number | null;
      }[];
    }) {
      try {
        const {
          data: {
            newXp,
            newCoins,
            isPassed,
            numCorrect,
            totalQuestions,
            answers: gradedAnswers,
            dailyTaskStatus,
            dailyTask
          }
        } = await request.post(
          `${URL}/content/game/story/attempt`,
          { attemptId, answers },
          auth()
        );
        return {
          newXp,
          newCoins,
          isPassed,
          numCorrect,
          totalQuestions,
          answers: gradedAnswers,
          dailyTaskStatus,
          dailyTask
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAIStoryRankings() {
      try {
        const {
          data: { all, top30s, myRank }
        } = await request.get(
          `${URL}/content/game/story/leaderBoard?_t=${Date.now()}`,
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
    async generateAIStoryImage({
      storyId,
      style,
      engine = 'openai'
    }: {
      storyId: number | string;
      style?: string;
      engine?: 'gemini' | 'openai';
    }) {
      try {
        const {
          data: { imageUrl, aiUsagePolicy }
        } = await request.post(
          `${URL}/content/game/story/image`,
          { storyId, style, engine },
          auth()
        );
        return { imageUrl, aiUsagePolicy };
      } catch (error) {
        const response = (error as any)?.response;
        if (response?.data?.aiUsagePolicy) {
          return Promise.reject({
            status: response.status,
            message:
              response.data.error ||
              response.data.message ||
              'Unable to generate image.',
            code: response.data.code,
            aiUsagePolicy: response.data.aiUsagePolicy
          });
        }
        return handleError(error);
      }
    },
    async loadAIStoryImageStatus({ storyId }: { storyId: number | string }) {
      try {
        const { data } = await request.post(
          `${URL}/content/game/story/image/status`,
          { storyId },
          auth()
        );
        return {
          ...data,
          success: data?.status === 'completed' && !!data?.imageUrl
        };
      } catch (error: any) {
        const responseData = error?.response?.data;
        let normalizedError: any = null;
        try {
          await handleError(error);
        } catch (handledError) {
          normalizedError = handledError;
        }
        return {
          success: false,
          generationStatus: responseData?.status || 'unknown',
          error:
            responseData?.error ||
            normalizedError?.message ||
            'Unable to check story image status',
          code: responseData?.code || normalizedError?.code,
          retryable:
            responseData?.retryable === true ||
            normalizedError?.isTransportError === true,
          retryAfterSeconds:
            responseData?.retryAfterSeconds ||
            normalizedError?.retryAfterSeconds,
          isTransportError: normalizedError?.isTransportError === true
        };
      }
    },
    // Starts a server-graded round: the server keeps the answer key and
    // hands out the first question only.
    // `resumable`: this page can show a resumed round, so reopening during an
    // unfinished round continues it (same questions, picks kept).
    async startGrammarSession() {
      try {
        const { data } = await request.post(
          `${URL}/content/game/grammar/session`,
          { resumable: true },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Tells the server the current question is on screen, so a reopened
    // round knows whether it was already seen. Best effort.
    async markGrammarQuestionShown({
      sessionId,
      questionIndex
    }: {
      sessionId: number;
      questionIndex: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/game/grammar/shown`,
          { sessionId, questionIndex },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Checks one pick on the server. Resending the same clickId never counts
    // twice, so a transport failure can be retried safely.
    async checkGrammarAnswer({
      sessionId,
      questionIndex,
      choiceIndex,
      clickId,
      elapsedMs
    }: {
      sessionId: number;
      questionIndex: number;
      choiceIndex: number;
      clickId: number;
      elapsedMs: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/game/grammar/answer`,
          { sessionId, questionIndex, choiceIndex, clickId, elapsedMs },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async cancelGrammarGame({
      attemptNumber,
      answeredCount
    }: {
      attemptNumber: number;
      answeredCount: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/game/grammar/cancel`,
          { attemptNumber, answeredCount },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadGrammarRankings() {
      try {
        const {
          data: { all, top30s, myRank }
        } = await request.get(
          `${URL}/content/game/grammar/leaderBoard?_t=${Date.now()}`,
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
    async loadGrammarReview({
      lastId,
      limit = 10
    }: { lastId?: number; limit?: number } = {}) {
      try {
        const { data } = await request.get(
          `${URL}/content/game/grammar/review?${[
            typeof lastId === 'number' ? `lastId=${lastId}` : '',
            `limit=${limit}`
          ]
            .filter(Boolean)
            .join('&')}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Grammar Quest: every answer is graded on the server one click at a time
    async loadGrammarQuestRankings() {
      try {
        const { data } = await request.get(
          `${URL}/content/game/quest/rankings`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Arena (10-24): authentic mock-exam battles
    // Arena challenges (Mikey 10-24): share a battle; sit someone's paper
    async shareArenaBattle(battleId: number) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/battle/${battleId}/share`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async shareArenaBattleWithAI(battleId: number, target: 'zero' | 'ciel') {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/battle/${battleId}/share-ai`,
          { target },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Arena parent email (Mikey 10-24): after a timed win, send the result
    // to a parent; the parent confirms on /exam-report (no account)
    async loadArenaParentPrompt(battleId: number) {
      try {
        const { data } = await request.get(
          `${URL}/content/arena/battle/${battleId}/parent`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async sendArenaParentReport(
      battleId: number,
      body: { email?: string; useOnFile?: boolean }
    ) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/battle/${battleId}/parent`,
          body,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async dismissArenaParentPrompt(battleId: number) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/battle/${battleId}/parent/dismiss`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadArenaParentReport(token: string) {
      try {
        const { data } = await request.get(
          `${URL}/content/arena/parent?token=${encodeURIComponent(token)}`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async confirmArenaParentReport(token: string) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/parent/confirm`,
          { token }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadArenaChallenge(challengeId: number) {
      try {
        const { data } = await request.get(
          `${URL}/content/arena/challenge/${challengeId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async startArenaChallenge(challengeId: number, previewToken?: string, companion: 'Zero' | 'Ciel' | 'solo' = 'solo') {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/challenge/${challengeId}/start`,
          { previewToken, companion, guidedExams: true, componentTiming: true, rewardQualifications: true, extendedScoring: true },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Train's exam-skill record and type drills (helpers/arena/drills.ts)
    async loadArenaSkills() {
      try {
        const { data } = await request.get(
          `${URL}/content/arena/train/skills`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async startArenaDrill({
      examKey,
      types
    }: {
      examKey: string;
      types: string[];
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/train/drill`,
          { examKey, types },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async answerArenaDrill({
      itemId,
      version,
      answer
    }: {
      itemId: number;
      version: number;
      answer: number | string | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/train/drill/answer`,
          { itemId, version, answer },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Train's paper submissions (helpers/arena/reports.ts on the API):
    // choices, rewards and the member's own history
    async loadArenaReports() {
      try {
        const { data } = await request.get(`${URL}/content/arena/reports`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async submitArenaPaper(paper: {
      fileKeys: string[];
      examKind: string;
      school?: string;
      gradeLevel?: string;
      year?: number | null;
      term?: string;
      subject: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/reports/paper`,
          paper,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Train's 오답 deck (helpers/arena/train.ts on the API)
    async loadArenaDeck() {
      try {
        const { data } = await request.get(
          `${URL}/content/arena/train/deck`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadArenaCard(itemId: number) {
      try {
        const { data } = await request.get(
          `${URL}/content/arena/train/card/${itemId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async tagArenaCard({ itemId, tag }: { itemId: number; tag: string }) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/train/card/${itemId}/tag`,
          { tag },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async answerArenaCard({
      itemId,
      answer
    }: {
      itemId: number;
      answer: number | string | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/train/card/${itemId}/answer`,
          { answer },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Arena's Boss Records (Mikey 10-24)
    async loadArenaRecords(params: {
      examKey: string;
      length: string;
      difficulty: string;
      period: string;
      band: string;
    }) {
      try {
        const { data } = await request.get(`${URL}/content/arena/records`, {
          ...auth(),
          params
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // "Hide me" on Arena's public boards (Boss Records, challenge boards)
    async loadArenaBoardVisibility() {
      try {
        const { data } = await request.get(
          `${URL}/content/arena/board-visibility`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setArenaBoardHidden(hidden: boolean) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/board-visibility`,
          { hidden },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async arenaToday(action: 'open' | 'profile' | 'action', body: Record<string, unknown> = {}) {
      try {
        const { data } = await request.post(`${URL}/content/arena/today/${action}`, body, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // another member's cleared question, from their Home story (Mikey 11-01)
    async arenaShared(action: 'open' | 'action', body: Record<string, unknown> = {}) {
      try {
        const { data } = await request.post(
          action === 'open'
            ? `${URL}/content/arena/shared/${Number(body.challengeId)}/open`
            : `${URL}/content/arena/shared/action`,
          action === 'open' ? {} : body,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadArenaState() {
      try {
        const { data } = await request.get(
          `${URL}/content/arena/state`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async prepareArenaBattle(target: { examKey?: string; length?: 'short' | 'medium' | 'full'; difficulty?: 'easy' | 'normal' | 'hard'; challengeId?: number }) {
      try {
        const { data } = await request.post(`${URL}/content/arena/battle/preview`, { ...target, guidedExams: true, componentTiming: true, rewardQualifications: true, extendedScoring: true }, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async startArenaBattle(
      target:
        | {
            examKey: string;
            length: 'short' | 'medium' | 'full';
            difficulty?: 'easy' | 'normal' | 'hard';
            previewToken?: string;
            companion?: 'Zero' | 'Ciel' | 'solo';
          }
        | { examKey: string; mode: 'untimed'; sourceBattleId: number }
    ) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/battle`,
          { ...target, guidedExams: true, componentTiming: true, rewardQualifications: true, extendedScoring: true },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Train's taken papers (API helpers/arena/practice.ts, Mikey 11-01):
    // trophies, misses-only re-sits and rematches. None of them pay or rank.
    async loadArenaTrainPapers() {
      try {
        const { data } = await request.get(
          `${URL}/content/arena/train/papers`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async startArenaPractice({
      battleId,
      kind,
      timed = false
    }: {
      battleId: number;
      kind: 'resit' | 'rematch';
      timed?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/train/practice`,
          { battleId, kind, timed },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadArenaPractice(runId: number) {
      try {
        const { data } = await request.get(
          `${URL}/content/arena/train/practice/${runId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async saveArenaPracticeAnswer({
      runId,
      no,
      answer
    }: {
      runId: number;
      no: number;
      answer: number | string | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/train/practice/${runId}/answer`,
          { no, answer },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async submitArenaPractice(runId: number) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/train/practice/${runId}/submit`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadArenaBattle(battleId: number) {
      try {
        const { data } = await request.get(
          `${URL}/content/arena/battle/${battleId}?componentTiming=true&rewardQualifications=true&extendedScoring=true`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async saveArenaAnswer({
      battleId,
      no,
      answer,
      responseMs
    }: {
      battleId: number;
      no: number;
      answer: number | string | null;
      responseMs?: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/battle/${battleId}/answer`,
          { no, answer, responseMs },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // a spoken answer: the private upload's key and how long it runs
    async saveArenaRecording({
      battleId,
      no,
      key,
      seconds
    }: {
      battleId: number;
      no: number;
      key: string;
      seconds: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/battle/${battleId}/recording`,
          { no, key, seconds },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // essay or spoken answers that waited for AI Energy (or failed): mark now
    async requestArenaMarking(battleId: number) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/battle/${battleId}/mark`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async submitArenaBattle(battleId: number) {
      try {
        const { data } = await request.post(
          `${URL}/content/arena/battle/${battleId}/submit`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async changeArenaComponent(battleId: number, index: number, action: 'start' | 'finish') {
      try {
        const { data } = await request.post(`${URL}/content/arena/battle/${battleId}/component`, { index, action }, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadGrammarQuestState() {
      try {
        const { data } = await request.get(
          `${URL}/content/game/quest/state?formatEdition=2`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async claimGrammarQuestWorldMastery(worldId: number) {
      try {
        const { data } = await request.post(
          `${URL}/content/game/quest/world/${worldId}/mastery`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async startGrammarQuestRun(target: { nodeId: string } | { nemesis: true; practiceOf?: number }) {
      try {
        const { data } = await request.post(
          `${URL}/content/game/quest/run`,
          { ...target, formatEdition: 2 },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // refresh: the open screen re-reading its questions (a boss clock keeps
    // running), not a reopen
    async loadGrammarQuestRun(
      runId: number,
      { refresh = false }: { refresh?: boolean } = {}
    ) {
      try {
        const { data } = await request.get(
          `${URL}/content/game/quest/run/${runId}?formatEdition=2&manualReview=1${refresh ? '&refresh=1' : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async answerGrammarQuestQuestion({
      runId,
      position,
      choiceIndex,
      responseMs
    }: {
      runId: number;
      position: number;
      choiceIndex: number;
      responseMs?: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/game/quest/run/${runId}/answer`,
          { position, choiceIndex, responseMs, formatEdition: 2, manualReview: true },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async resumeGrammarQuestRun(runId: number, position: number) {
      try {
        const { data } = await request.post(
          `${URL}/content/game/quest/run/${runId}/resume`,
          { position },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // every Quest miss, newest first, so one can be challenged any time
    // after its run (next: the cursor for the page after this one)
    async loadGrammarQuestMisses({
      before,
      limit = 20
    }: { before?: string | null; limit?: number } = {}) {
      try {
        const { data } = await request.get(
          `${URL}/content/game/quest/misses?${[
            'formatEdition=2',
            before ? `before=${encodeURIComponent(before)}` : '',
            `limit=${limit}`
          ]
            .filter(Boolean)
            .join('&')}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async finishGrammarQuestRun(runId: number) {
      try {
        const { data } = await request.post(
          `${URL}/content/game/quest/run/${runId}/finish`,
          {},
          auth()
        );
        if (data && !data.alreadyFinished) trackEvent('grammarbles_quest_complete', {result:'complete'});
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async challengeGrammarQuestion({
      questionId,
      quest
    }: {
      questionId: number;
      // a Quest question: the run and position it was asked at, so the
      // review sees it the way the learner did
      quest?: { runId: number; position: number };
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/game/grammar/challenge`,
          { questionId, ...(quest ? { quest } : {}) },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error).catch((handledError) => {
          const aiUsagePolicy = (error as any)?.response?.data?.aiUsagePolicy;
          const challengeReview = (error as any)?.response?.data
            ?.challengeReview;
          // a Quest miss met on a wording rewritten since: the reply says why
          const rewritten = !!(error as any)?.response?.data?.rewritten;
          if (!aiUsagePolicy && !challengeReview && !rewritten)
            throw handledError;
          throw {
            ...handledError,
            ...(aiUsagePolicy ? { aiUsagePolicy } : {}),
            ...(challengeReview ? { challengeReview } : {}),
            ...(rewritten ? { rewritten } : {})
          };
        });
      }
    },
    async loadLikedFeeds({
      filter = 'all',
      lastFeedId,
      lastTimeStamp,
      searchBeforeId,
      searchText,
      signal,
      username
    }: {
      filter?: string;
      lastFeedId?: number;
      lastTimeStamp?: number;
      // Words that must all appear in the liked post.
      searchText?: string;
      searchBeforeId?: number;
      signal?: AbortSignal;
      username?: string;
    } = {}) {
      try {
        const observedAt = getLiveObservedAt();
        const params = new URLSearchParams({
          filter,
          username: username || ''
        });
        if (lastFeedId) {
          params.set('lastFeedId', String(lastFeedId));
          params.set('lastTimeStamp', String(lastTimeStamp));
        }
        if (searchText?.trim()) {
          params.set('searchText', searchText.trim());
          if (searchBeforeId) {
            params.set('searchBeforeId', String(searchBeforeId));
          }
        }
        const { data } = await request.get(
          `${URL}/content/feeds/liked?${params.toString()}`,
          { ...auth(), ...(signal ? { signal } : {}) }
        );
        return {
          data: withFeedRowsObservedAt(data, observedAt),
          filter,
          searchText: searchText?.trim() || ''
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadFeedsByUser({
      lastFeedId,
      lastTimeStamp,
      searchBeforeId,
      searchText,
      section = 'all',
      signal,
      username
    }: {
      lastFeedId?: number;
      lastTimeStamp?: number;
      // Words that must all appear in the member's post.
      searchText?: string;
      searchBeforeId?: number;
      section?: string;
      signal?: AbortSignal;
      username?: string;
    } = {}) {
      try {
        const observedAt = getLiveObservedAt();
        const params = new URLSearchParams({
          section,
          username: username || ''
        });
        if (lastFeedId) {
          params.set('lastFeedId', String(lastFeedId));
          params.set('lastTimeStamp', String(lastTimeStamp));
        }
        if (searchText?.trim()) {
          params.set('searchText', searchText.trim());
          if (searchBeforeId) {
            params.set('searchBeforeId', String(searchBeforeId));
          }
        }
        const { data } = await request.get(
          `${URL}/content/feeds/byUser?${params.toString()}`,
          { ...auth(), ...(signal ? { signal } : {}) }
        );
        return {
          data: withFeedRowsObservedAt(data, observedAt),
          section,
          searchText: searchText?.trim() || ''
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadPostsToReward() {
      try {
        const { data } = await axios.get(
          `${URL}/content/earn/karma/reward`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadPicksStatus() {
      try {
        const { data } = await request.get(`${URL}/content/picks/status`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async claimDailyFeedStack(kind: DailyKind, dayIndex: number, displayId: string) {
      try {
        const { data } = await request.post(
          `${URL}/content/feeds/daily-stack/claim`,
          { kind, dayIndex, displayId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadDailyFeedStack(kind: DailyKind, dayIndex: number, offset: number) {
      try {
        const observedAt = getLiveObservedAt();
        const { data } = await request.get(
          `${URL}/content/feeds/daily-stack`,
          { ...auth(), params: { kind, dayIndex, offset } }
        );
        return { ...data, items: withFeedRowsObservedAt(data.items, observedAt) };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadGemFeed({
      offset = 0,
      anchor,
      refresh
    }: {
      offset?: number;
      anchor?: number;
      refresh?: boolean;
    }) {
      try {
        const params = new URLSearchParams({ offset: String(offset) });
        if (anchor) params.set('anchor', String(anchor));
        if (refresh) params.set('refresh', '1');
        const { data } = await request.get(
          `${URL}/content/feeds/gems?${params.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async skipEarnPreview({
      expectedUserId,
      section,
      contentType,
      contentId
    }: {
      expectedUserId: number;
      section: 'subject' | 'secondLook';
      contentType: string;
      contentId: number;
    }) {
      try {
        const binding = bindRequestToRequiredAccount(auth, expectedUserId);
        const { data } = await request.post(
          `${URL}/content/earn/preview-skip`,
          { section, contentType, contentId },
          binding.config
        );
        binding.assertStillBound();
        return data;
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    },
    async loadEarnSubjects(preview = false) {
      try {
        const { data } = await request.get(
          `${URL}/content/earn/subjects`,
          { ...auth(), params: preview ? { preview: 1 } : undefined }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadSecondLookGems(preview = false) {
      try {
        const { data } = await request.get(
          `${URL}/content/earn/gems`,
          { ...auth(), params: preview ? { preview: 1 } : undefined }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadStarterPicks() {
      try {
        const { data } = await request.get(
          `${URL}/content/earn/starter-picks`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadPostsToRecommend() {
      try {
        const { data } = await axios.get(
          `${URL}/content/earn/karma/recommend`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadHighXPSubjects() {
      try {
        const { data } = await request.get(`${URL}/content/earn/xp/subjects`, {
          timeout: 10000
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async markPostAsSkipped({
      earnType,
      action,
      contentType,
      contentId
    }: {
      earnType: string;
      action: string;
      contentType: string;
      contentId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/earn/skip`,
          { earnType, action, contentType, contentId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMorePlaylistList(playlistId: number) {
      try {
        const { data } = await request.get(
          `${URL}/playlist/list?playlistId=${playlistId}`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMoreNotableContents({
      userId,
      lastFeedId
    }: {
      userId: number;
      lastFeedId: number;
    }) {
      try {
        const {
          data: { results, loadMoreButton }
        } = await request.get(
          `${URL}/content/noteworthy?userId=${userId}&lastFeedId=${lastFeedId}`,
          auth()
        );
        return { results, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadNotableContent({ userId }: { userId: number }) {
      try {
        const {
          data: { results, loadMoreButton }
        } = await request.get(
          `${URL}/content/noteworthy?userId=${userId}&limit=1`,
          auth()
        );
        return { results, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadNewFeeds({ lastInteraction }: { lastInteraction: number }) {
      try {
        // The route's enrichment uses the requester's identity for
        // subject-secret/attachment visibility; without auth() signed-in
        // users would get anonymous-stripped rows.
        const observedAt = getLiveObservedAt();
        const { data } = await request.get(
          `${URL}/content/newFeeds?lastInteraction=${lastInteraction}`,
          auth()
        );
        return withFeedRowsObservedAt(data, observedAt);
      } catch (error: any) {
        console.error('[loadNewFeeds] Raw error:', {
          message: error?.message,
          code: error?.code,
          name: error?.name,
          response: error?.response?.status,
          isCancel: error?.constructor?.name
        });
        return handleError(error);
      }
    },
    async countNewFeeds({ lastInteraction }: { lastInteraction: number }) {
      try {
        const {
          data: { count }
        } = await request.get(
          `${URL}/content/newFeeds/count?lastInteraction=${lastInteraction}`,
          auth()
        );
        return Number(count || 0);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadPlaylistList(playlistId: number) {
      try {
        const { data } = await request.get(
          `${URL}/playlist/list${playlistId ? `?playlistId=${playlistId}` : ''}`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadPlaylists({
      shownPlaylists
    }: {
      shownPlaylists?: number[];
    } = {}) {
      try {
        const {
          data: { results, loadMoreButton }
        } = await request.get(
          `${URL}/playlist${
            shownPlaylists
              ? `/?${queryStringForArray({
                  array: shownPlaylists,
                  originVar: 'id',
                  destinationVar: 'shownPlaylists'
                })}`
              : ''
          }`,
          auth()
        );
        return { results, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadPlaylistVideos({
      limit,
      shownVideos,
      targetVideos,
      playlistId
    }: {
      limit: number;
      shownVideos?: number[];
      targetVideos?: number[];
      playlistId: number;
    }) {
      try {
        const {
          data: { title, editedAt, isAiPolished, videos, loadMoreButton }
        } = await request.get(
          `${URL}/playlist/playlist?playlistId=${playlistId}${
            shownVideos
              ? '&' +
                queryStringForArray({
                  array: shownVideos,
                  originVar: 'id',
                  destinationVar: 'shownVideos'
                })
              : ''
          }${
            targetVideos
              ? '&' +
                queryStringForArray({
                  array: targetVideos,
                  originVar: 'id',
                  destinationVar: 'targetVideos'
                })
              : ''
          }${limit ? `&limit=${limit}` : ''}`
        );
        return { title, editedAt, isAiPolished, results: videos, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadReplies({
      lastReplyId,
      commentId,
      isReverse,
      isLoadingRepliesOfReply
    }: {
      lastReplyId?: number;
      commentId: number;
      isReverse?: boolean;
      isLoadingRepliesOfReply?: boolean;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/content/replies?${
            lastReplyId ? `lastReplyId=${lastReplyId}&` : ''
          }commentId=${commentId}${isReverse ? '&isReverse=true' : ''}${
            isLoadingRepliesOfReply ? '&isLoadingRepliesOfReply=true' : ''
          }`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadRightMenuVideos({
      playlistId,
      videoId,
      isContinuing
    }: {
      playlistId?: number;
      videoId: number;
      isContinuing?: boolean;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/${
            playlistId ? 'playlist' : 'video'
          }/rightMenu?videoId=${videoId}${
            playlistId ? `&playlistId=${playlistId}` : ''
          }${isContinuing ? '&isContinuing=true' : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadSubjects({
      contentType,
      contentId,
      lastSubjectId
    }: {
      contentType: string;
      contentId: number;
      lastSubjectId?: number;
    }) {
      try {
        const {
          data: { results, loadMoreButton }
        } = await request.get(
          `${URL}/content/subjects?contentId=${contentId}&contentType=${contentType}&lastSubjectId=${lastSubjectId}`,
          auth()
        );
        return { results, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadContentRewardLevel({
      contentId,
      contentType
    }: {
      contentId: number;
      contentType: 'subject' | 'video';
    }) {
      try {
        const { data } = await request.get(
          `${URL}/content/reward-level?contentId=${contentId}&contentType=${contentType}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadByUserUploads({
      contentType,
      lastId,
      limit
    }: {
      contentType: string;
      lastId?: number;
      limit: number;
    }) {
      try {
        const {
          data: { results, loadMoreButton }
        } = await request.get(
          `${URL}/content/uploads/byUser?numberToLoad=${limit}&contentType=${contentType}${
            lastId ? `&lastId=${lastId}` : ''
          }`,
          auth()
        );
        return { results, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadRecommendedUploads({
      limit,
      lastRecommendationId,
      lastInteraction,
      contentType
    }: {
      limit: number;
      lastRecommendationId?: number;
      lastInteraction?: number;
      contentType: string;
    }) {
      try {
        const {
          data: { results, loadMoreButton }
        } = await request.get(
          `${URL}/content/uploads/recommended?numberToLoad=${limit}&contentType=${contentType}${
            lastRecommendationId
              ? `&lastRecommendationId=${lastRecommendationId}&lastInteraction=${lastInteraction}`
              : ''
          }`,
          auth()
        );
        return { results, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadUploads({
      limit,
      contentId,
      includeRoot,
      excludeContentIds = [],
      contentType
    }: {
      limit: number;
      contentId: number;
      includeRoot?: boolean;
      excludeContentIds?: number[];
      contentType: string;
    }) {
      try {
        const {
          data: { results, loadMoreButton }
        } = await request.get(
          `${URL}/content/uploads?numberToLoad=${limit}&contentType=${contentType}&contentId=${contentId}${
            excludeContentIds.length > 0
              ? `&${queryStringForArray({
                  array: excludeContentIds,
                  destinationVar: 'excludes'
                })}`
              : ''
          }${includeRoot ? '&includeRoot=true' : ''}`,
          auth()
        );
        return { results, loadMoreButton };
      } catch (error) {
        return handleError(error);
      }
    },
    async makeThumbnailSecure({
      contentId,
      contentType,
      thumbUrl
    }: {
      contentId: number;
      contentType: string;
      thumbUrl: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/content/thumb/secure`,
          { contentId, contentType, thumbUrl },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadVideoCurrentTime(videoId: number) {
      try {
        const {
          data: { currentTime, userViewDuration }
        } = await request.get(
          `${URL}/video/currentTime?videoId=${videoId}`,
          auth()
        );
        return { currentTime, userViewDuration };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadVideoWatchPercentage(videoId: number) {
      try {
        const {
          data: { percentage }
        } = await request.get(
          `${URL}/video/percentage?videoId=${videoId}`,
          auth()
        );
        return percentage;
      } catch (error) {
        return handleError(error);
      }
    },
    // The status carries the owner's private note but no owner id: it is
    // bound to the expected viewer before it is sent and again before it is
    // returned (an account switch in another tab rejects it).
    async loadRecommendationNoteStatus(
      target: { contentId: number; contentType: string; rootType?: string },
      signal: AbortSignal,
      expectedUserId?: number | null
    ): Promise<RecommendationNoteStatusResult> {
      const binding = bindRequestToAccount(auth, expectedUserId);
      const { data } = await request.get(`${URL}/content/recommendation-note-status`, {
        ...binding.config, params: target, signal, timeout: 1500
      });
      binding.assertStillBound();
      return adaptRecommendationNoteStatus(data);
    },
    // Advisory live typing-time JEV classifier for Note vs Reply/Comment.
    // Always fails soft with { audience: null } so typing never lags or errors.
    async classifyRecommendationNoteAudience(
      payload: {
        contentId: number;
        contentType: string;
        rootType?: string;
        text: string;
        isPrivateNote?: boolean;
      },
      signal?: AbortSignal
    ): Promise<{ audience: 'note' | 'reply' | null }> {
      try {
        const { data } = await request.post(
          `${URL}/content/recommend/classify-audience`,
          payload,
          { ...auth(), signal, timeout: 2500 }
        );
        const audience =
          data?.audience === 'note' || data?.audience === 'reply'
            ? data.audience
            : null;
        return { audience };
      } catch {
        return { audience: null };
      }
    },
    async recommendContent({
      contentId,
      contentType,
      rootType,
      currentRecommendations,
      shouldRecommend,
      confirmPaid,
      confirmPaidResetAt,
      uploaderId,
      reason,
      isPrivateNote,
      privateReason,
      publicReason,
      hidePublicLine,
      writingProvenance,
      requestedAudience,
      audienceSource,
      keepAsNote
    }: {
      contentId: number;
      contentType: string;
      rootType?: string;
      currentRecommendations?: any[];
      shouldRecommend: boolean;
      confirmPaid?: boolean;
      confirmPaidResetAt?: number;
      uploaderId: number;
      reason?: string;
      isPrivateNote?: boolean;
      privateReason?: string;
      publicReason?: string | null;
      hidePublicLine?: boolean;
      writingProvenance?: unknown;
      requestedAudience?: 'author_reply' | 'karma_justification';
      audienceSource?: 'manual' | 'auto';
      keepAsNote?: boolean;
    }) {
      // A private write sends its text only in privateReason and never
      // `reason` or `writingProvenance`: legacy workers read `reason` as a
      // public note and private drafts must never persist in public provenance.
      const isPrivateWrite =
        isPrivateNote === true || privateReason !== undefined || hidePublicLine === true;
      try {
        const { data } = await request.post(
          `${URL}/content/recommend`,
          {
            contentId,
            contentType,
            rootType,
            currentRecommendations,
            uploaderId,
            shouldRecommend,
            ...(confirmPaid === true ? { confirmPaid: true, confirmPaidResetAt } : {}),
            ...(isPrivateWrite
              ? {
                  isPrivateNote: true,
                  ...(privateReason !== undefined ? { privateReason } : {}),
                  ...(publicReason !== undefined ? { publicReason } : {}),
                  ...(hidePublicLine !== undefined ? { hidePublicLine } : {})
                }
              : reason
                ? {
                    reason,
                    ...(writingProvenance ? { writingProvenance } : {}),
                    ...(requestedAudience ? { requestedAudience } : {}),
                    ...(audienceSource ? { audienceSource } : {}),
                    ...(keepAsNote === true ? { keepAsNote: true } : {})
                  }
                : {})
          },
          auth()
        );
        // Picks redesign fields are canonical server state (picks left,
        // Karma, Welcome Scout); absent on the legacy API. The protection
        // level and note eligibility are kept for the menus and note bar.
        return adaptRecommendResponse(data);
      } catch (error: any) {
        const quote = error?.response?.data;
        if (error?.response?.status === 409 &&
            ['paid_recommend_confirmation_required', 'insufficient_recommend_coins'].includes(quote?.code)) {
          throw Object.assign(new Error(quote.error), { quote });
        }
        return handleError(error);
      }
    },
    // Thanks ♥ (API 2.7.68): permanent; a repeat tap returns the original
    // thank time. The caller renders only the canonical { response }. Both
    // response writes are bound to the author on screen (see
    // bindRequestToRequiredAccount): another tab's account never thanks or
    // replies in this author's name, and a response whose credential
    // changed in flight rejects with account_changed instead of merging.
    async thankRecommendation({
      recommendationId,
      expectedUserId
    }: {
      recommendationId: number;
      expectedUserId: number | null | undefined;
    }) {
      try {
        const binding = bindRequestToRequiredAccount(auth, expectedUserId);
        const { data } = await request.post(
          `${URL}/content/recommendations/${Number(recommendationId)}/thank`,
          {},
          binding.config
        );
        binding.assertStillBound();
        // canonical response fields, normalized by the caller
        return { response: data?.response };
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    },
    // The author's single one-line public reply; null (or blank) clears it.
    async replyToRecommendation({
      recommendationId,
      replyText,
      editAiPolished,
      expectedUserId
    }: {
      recommendationId: number;
      replyText: string | null;
      editAiPolished?: boolean;
      expectedUserId: number | null | undefined;
    }) {
      try {
        const binding = bindRequestToRequiredAccount(auth, expectedUserId);
        const { data } = await request.put(
          `${URL}/content/recommendations/${Number(recommendationId)}/reply`,
          { replyText, ...(editAiPolished === true ? { editAiPolished } : {}) },
          binding.config
        );
        binding.assertStillBound();
        // canonical response fields, normalized by the caller
        return { response: data?.response };
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    },
    // PUT /content/recommend/note: edits a live recommendation's note for
    // free (404 when it is gone). Omitting isPrivateNote keeps the privacy
    // mode; publicReason alone edits "What others see" on a private note.
    // Private text goes only in privateReason (`reason` is dropped on any
    // private write). Publishing sends { isPrivateNote: false, reason } with
    // the exact saved private text; a stale copy rejects with 409
    // private_note_confirmation_required. With expectedUserId the write is
    // bound to that viewer (see bindRequestToAccount): another account's
    // token never carries this owner's note, and a response that arrives
    // after a switch is rejected instead of applied.
    async editRecommendationNote({
      contentId,
      contentType,
      rootType,
      reason,
      isPrivateNote,
      privateReason,
      publicReason,
      hidePublicLine,
      editAiPolished,
      writingProvenance,
      requestedAudience,
      audienceSource,
      keepAsNote,
      expectedUserId
    }: {
      contentId: number;
      contentType: string;
      rootType?: string;
      reason?: string;
      isPrivateNote?: boolean;
      privateReason?: string;
      publicReason?: string | null;
      hidePublicLine?: boolean;
      editAiPolished?: boolean;
      writingProvenance?: unknown;
      requestedAudience?: 'author_reply' | 'karma_justification';
      audienceSource?: 'manual' | 'auto';
      keepAsNote?: boolean;
      expectedUserId?: number | null;
    }) {
      const isPrivateWrite =
        isPrivateNote === true || privateReason !== undefined || hidePublicLine === true;
      const binding = bindRequestToAccount(auth, expectedUserId);
      try {
        const { data } = await request.put(
          `${URL}/content/recommend/note`,
          {
            contentId,
            contentType,
            rootType,
            ...(!isPrivateWrite && reason !== undefined ? { reason } : {}),
            ...(!isPrivateWrite && writingProvenance ? { writingProvenance } : {}),
            ...(!isPrivateWrite && requestedAudience ? { requestedAudience } : {}),
            ...(!isPrivateWrite && audienceSource ? { audienceSource } : {}),
            ...(!isPrivateWrite && keepAsNote === true ? { keepAsNote: true } : {}),
            ...(isPrivateNote !== undefined ? { isPrivateNote } : {}),
            ...(privateReason !== undefined ? { privateReason } : {}),
            ...(editAiPolished === true ? { editAiPolished } : {}),
            ...(publicReason !== undefined ? { publicReason } : {}),
            ...(hidePublicLine !== undefined ? { hidePublicLine } : {})
          },
          binding.config
        );
        binding.assertStillBound();
        return adaptRecommendResponse(data);
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    },
    async reorderPlaylistVideos({
      originalVideoIds,
      reorderedVideoIds,
      playlistId
    }: {
      originalVideoIds: number[];
      reorderedVideoIds: number[];
      playlistId: number;
    }) {
      try {
        const { data: playlist } = await request.put(
          `${URL}/playlist/videos`,
          { originalVideoIds, reorderedVideoIds, playlistId },
          auth()
        );
        return playlist;
      } catch (error) {
        return handleError(error);
      }
    },
    async searchContent({
      filter,
      limit,
      searchText,
      shownResults
    }: {
      filter: string;
      limit: number;
      searchText: string;
      shownResults?: number[];
    }) {
      try {
        const { data } = await request.get(
          `${URL}/content/search?filter=${filter}&searchText=${encodeURIComponent(searchText)}${
            limit ? `&limit=${limit}` : ''
          }${
            shownResults
              ? `&${queryStringForArray({
                  array: shownResults,
                  originVar: 'id',
                  destinationVar: 'shownResults'
                })}`
              : ''
          }`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async getHigherAICardBids(cardIds: number[], price: number) {
      try {
        const { data: result } = await request.post(
          `${URL}/ai-card/price/higherOffers`,
          {
            cardIds,
            price
          },
          auth()
        );
        return result;
      } catch (error) {
        return handleError(error);
      }
    },
    async searchAICardIds(cardId: string) {
      try {
        const { data: ids } = await request.get(
          `${URL}/ai-card/search/id?cardId=${cardId}`
        );
        return ids;
      } catch (error) {
        return handleError(error);
      }
    },
    async searchAICardStyles(style: string) {
      try {
        const { data: styles } = await request.get(
          `${URL}/ai-card/search/style?style=${style}`
        );
        return styles;
      } catch (error) {
        return handleError(error);
      }
    },
    async searchAICardWords(word: string) {
      try {
        const { data: words } = await request.get(
          `${URL}/ai-card/search/word?word=${word}`
        );
        return words;
      } catch (error) {
        return handleError(error);
      }
    },
    async setByUser({
      contentType,
      contentId
    }: {
      contentType: string;
      contentId: number;
    }) {
      try {
        const {
          data: { byUser, cannotChange, moderatorName }
        } = await request.put(
          `${URL}/content/byUser`,
          { contentType, contentId },
          auth()
        );
        return { byUser, cannotChange, moderatorName };
      } catch (error) {
        return handleError(error);
      }
    },
    async updateCommentPinStatus({
      commentId,
      contentType,
      contentId
    }: {
      commentId: number;
      contentType: string;
      contentId: number;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/content/pin`,
          { commentId, contentType, contentId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateRewardLevel({
      rewardLevel,
      contentId,
      contentType
    }: {
      rewardLevel: number;
      contentId: number;
      contentType: string;
    }) {
      try {
        const {
          data: {
            cannotChange,
            success,
            moderatorName,
            rewardLevel: canonicalRewardLevel,
            rewardLevelRevision: canonicalRewardLevelRevision
          }
        } = await request.put(
          `${URL}/content/rewardLevel`,
          { rewardLevel, contentId, contentType },
          auth()
        );
        return {
          cannotChange,
          success,
          moderatorName,
          rewardLevel: canonicalRewardLevel,
          rewardLevelRevision: canonicalRewardLevelRevision
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async checkCurrentlyWatchingAnotherVideo({
      rewardLevel,
      watchCode
    }: {
      rewardLevel: number;
      watchCode: string;
    }) {
      try {
        const {
          data: { currentlyWatchingAnotherVideo }
        } = await request.get(
          `${URL}/video/currentlyWatching?watchCode=${watchCode}&rewardLevel=${rewardLevel}`,
          auth()
        );
        return currentlyWatchingAnotherVideo;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateTotalViewDuration({
      videoId,
      currentTime,
      totalTime,
      watchCode
    }: {
      videoId: number;
      currentTime: number;
      totalTime: number;
      watchCode?: number;
    }) {
      try {
        const {
          data: { currentlyWatchingAnotherVideo }
        } = await request.put(
          `${URL}/video/duration`,
          {
            videoId,
            currentTime,
            totalTime,
            watchCode
          },
          auth()
        );
        return { success: true, currentlyWatchingAnotherVideo };
      } catch (error) {
        return handleError(error);
      }
    },
    // context 'recommendation_note' polishes a short (<= 140 char) note on a
    // recommendation; it is never marked as AI-polished. 'wand_objective'
    // polishes one wand card instruction (<= 300 chars, one line) inline in
    // SponsoredHelpModal, also unmarked.
    async polishWriting(
      text: string,
      options?: {
        context?: 'post' | 'recommendation_note' | 'wand_objective';
      }
    ): Promise<{ polishedText: string; unchanged: boolean }> {
      const context = options?.context;
      const { data } = await request.post(
        `${URL}/content/polish-writing`,
        context ? { text, context } : { text },
        auth()
      );
      return data;
    },
    async uploadComment({
      content,
      writingProvenance,
      parent,
      rootCommentId,
      subjectId,
      targetCommentId,
      attachment,
      filePath,
      fileName,
      fileSize,
      isNotification,
      thumbUrl,
      aiAssistant
    }: {
      content: string;
      writingProvenance?: WritingProvenance;
      parent: object;
      rootCommentId: number;
      subjectId: number;
      targetCommentId: number | null;
      attachment: object;
      filePath: string;
      fileName: string;
      fileSize: number;
      isNotification: boolean;
      thumbUrl: string;
      // The commenter's own Zero or Ciel (userAssistant): it answers their
      // comments under an AI Prompt post, in that prompt's character.
      aiAssistant?: 'Zero' | 'Ciel';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/comments`,
          {
            content,
            writingProvenance,
            parent,
            rootCommentId,
            subjectId,
            targetCommentId,
            attachment,
            filePath,
            fileName,
            fileSize,
            isNotification,
            thumbUrl,
            ...(aiAssistant ? { aiAssistant } : {})
          },
          auth()
        );
        if (!isNotification) {
          trackEvent('content_post', {
            content_type:
              targetCommentId || rootCommentId ? 'reply' : 'comment',
            parent_content_type: (parent as any)?.contentType,
            has_attachment: !!(fileName || attachment)
          });
        }
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async sponsorAiEnergyCommentReply({
      placeholderCommentId
    }: {
      placeholderCommentId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/comments/ai-energy/sponsor`,
          {
            placeholderCommentId
          },
          auth()
        );
        return data;
      } catch (error) {
        const response = (error as any)?.response;
        if (response?.data?.aiUsagePolicy) {
          return Promise.reject({
            status: response.status,
            message:
              response.data.error ||
              response.data.message ||
              'Unable to sponsor this reply.',
            code: response.data.code,
            aiUsagePolicy: response.data.aiUsagePolicy
          });
        }
        return handleError(error);
      }
    },
    async loadAiEnergyCommentReplySponsorStatus({
      placeholderCommentId,
      statusToken
    }: {
      placeholderCommentId: number;
      statusToken?: string;
    }) {
      try {
        const params = new URLSearchParams({
          placeholderCommentId: String(placeholderCommentId)
        });
        if (statusToken) {
          params.set('statusToken', statusToken);
        }
        const { data } = await request.get(
          `${URL}/content/comments/ai-energy/sponsor/status?${params.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadContent({
      byUser,
      url,
      isVideo,
      title,
      description,
      writingProvenance,
      fileName,
      filePath,
      fileSize,
      rewardLevel,
      rootId,
      rootType,
      secretAnswer,
      secretAttachmentFilePath,
      secretAttachmentFileName,
      secretAttachmentFileSize,
      secretAttachmentThumbUrl,
      thumbUrl,
      ytDetails
    }: {
      byUser: boolean;
      url: string;
      isVideo: boolean;
      title: string;
      description: string;
      writingProvenance?: WritingProvenance;
      fileName: string;
      filePath: string;
      fileSize: number;
      rewardLevel: number;
      rootId: number;
      rootType: string;
      secretAnswer: string;
      secretAttachmentFilePath: string;
      secretAttachmentFileName: string;
      secretAttachmentFileSize: number;
      secretAttachmentThumbUrl: string;
      thumbUrl: string;
      ytDetails: object;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content`,
          {
            byUser,
            url,
            isVideo,
            title,
            description,
            writingProvenance,
            fileName,
            filePath,
            fileSize,
            rewardLevel,
            rootId,
            rootType,
            secretAnswer,
            secretAttachmentFilePath,
            secretAttachmentFileName,
            secretAttachmentFileSize,
            secretAttachmentThumbUrl,
            thumbUrl,
            ytDetails
          },
          auth()
        );
        trackEvent('content_post', {
          content_type: isVideo ? 'video' : url ? 'link' : 'subject'
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadFeaturedPlaylists({
      selectedPlaylists
    }: {
      selectedPlaylists: number[];
    }) {
      try {
        const {
          data: { playlists }
        } = await request.post(
          `${URL}/playlist/pinned`,
          { selectedPlaylists },
          auth()
        );
        return playlists;
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadFeaturedSubjects({ selected }: { selected: number[] }) {
      try {
        const { data: subjects } = await request.post(
          `${URL}/content/featured/subjects`,
          { selectedSubjects: selected },
          auth()
        );
        invalidateFeaturedSubjectsRequests();
        return subjects;
      } catch (error) {
        return handleError(error);
      }
    },
    // Ends a round. The server scores it from its own records; the result
    // (XP, coins, grades) comes back canonical. Resending is safe: a second
    // finish answers isDuplicate and pays nothing.
    async finishGrammarSession({ sessionId }: { sessionId: number }) {
      try {
        const {
          data: {
            newXp,
            newCoins,
            isDuplicate,
            allLevelsClearedBonusApplied,
            fullClearBonusAmount,
            fullClearBonusBase,
            dailyTaskStatus,
            dailyTask,
            scoreArray
          }
        } = await request.post(
          `${URL}/content/game/grammar/finish`,
          { sessionId },
          auth()
        );
        if (!isDuplicate) {
          const grades = Array.isArray(scoreArray) ? scoreArray : [];
          trackEvent('grammarbles_complete', {
            questions: grades.length,
            perfect: grades.length > 0 && grades.every((g: any) => g === 'S'),
            all_levels_cleared: Boolean(allLevelsClearedBonusApplied)
          });
        }
        return {
          isDuplicate,
          newXp,
          newCoins,
          allLevelsClearedBonusApplied,
          fullClearBonusAmount,
          fullClearBonusBase,
          dailyTaskStatus,
          dailyTask,
          scoreArray
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadQuestions({
      questions,
      videoId
    }: {
      questions: {
        title: string;
        choiceIds: number[];
        choicesObj: {
          [key: number]: string;
        };
        correctChoice: number;
      }[];
      videoId: number;
    }) {
      const data = {
        videoId,
        questions: questions.map((question) => {
          const choices = question.choiceIds
            .map((id) => ({ id, label: question.choicesObj[id] }))
            .filter((choice) => choice.label && !stringIsEmpty(choice.label));
          return {
            videoId,
            title: question.title,
            correctChoice:
              choices
                .map((choice) => choice.id)
                .indexOf(question.correctChoice) + 1,
            choice1: choices[0].label,
            choice2: choices[1].label,
            choice3: choices[2]?.label,
            choice4: choices[3]?.label,
            choice5: choices[4]?.label
          };
        })
      };
      try {
        await request.post(`${URL}/video/questions`, data, auth());
        const questions = data.questions.map((question) => {
          return {
            title: question.title,
            choices: [
              question.choice1,
              question.choice2,
              question.choice3,
              question.choice4,
              question.choice5
            ],
            correctChoice: question.correctChoice
          };
        });
        return questions;
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadFile({
      signal,
      context = 'feed',
      filePath,
      file,
      fileName,
      isProfilePic,
      isAIChat = false,
      onSignedUploadMeta,
      onUploadCompletedMeta,
      onUploadProgress
    }: {
      signal?: AbortSignal;
      context?: string;
      filePath: string;
      file: File;
      fileName?: string;
      isProfilePic?: boolean;
      isAIChat?: boolean;
      onSignedUploadMeta?: (meta: { profileUploadToken?: string }) => void;
      onUploadCompletedMeta?: (meta: UploadCompletionMeta) => void;
      onUploadProgress?: (progressEvent: any) => void;
    }) {
      const path = await attemptUpload({
        signal,
        fileName: fileName ?? file.name,
        selectedFile: file,
        onUploadProgress: onUploadProgress ?? (() => {}),
        path: filePath,
        context,
        isProfilePic,
        isAIChat,
        onSignedUploadMeta,
        onUploadCompletedMeta,
        auth
      });
      return path;
    },
    async uploadPlaylist({
      title,
      description,
      selectedVideos
    }: {
      title: string;
      description: string;
      selectedVideos: number[];
    }) {
      try {
        const {
          data: { result }
        } = await request.post(
          `${URL}/playlist`,
          { title, description, selectedVideos },
          auth()
        );
        return result;
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadSubject({
      contentType,
      contentId,
      title,
      description,
      writingProvenance,

      secretAnswer,
      secretAttachmentFilePath,
      secretAttachmentFileName,
      secretAttachmentFileSize,
      secretAttachmentThumbUrl
    }: {
      contentType: string;
      contentId: number;
      title: string;
      description: string;
      writingProvenance?: WritingProvenance;

      secretAnswer: string;
      secretAttachmentFilePath: string;
      secretAttachmentFileName: string;
      secretAttachmentFileSize: number;
      secretAttachmentThumbUrl: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/subjects`,
          {
            title,
            description,
            writingProvenance,
            contentId,

            secretAnswer,
            contentType,
            secretAttachmentFilePath,
            secretAttachmentFileName,
            secretAttachmentFileSize,
            secretAttachmentThumbUrl
          },
          auth()
        );
        trackEvent('content_post', {
          content_type: 'subject',
          parent_content_type: contentType
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadThumb({
      sourceFilePath,
      contentId,
      contentType,
      file,
      isSecretAttachment,
      path
    }: {
      sourceFilePath?: string;
      contentId?: number;
      contentType?: string;
      file: File;
      isSecretAttachment?: boolean;
      path?: string;
    }) {
      try {
        const { data: url } = await request.post(
          `${URL}/content/thumb`,
          { fileSize: file.size, path },
          auth()
        );
        await request.put(url.signedRequest, file);
        const {
          data: { thumbUrl }
        } = await request.put(
          `${URL}/content/thumb`,
          {
            path: url.path,
            sourceFilePath,
            contentId,
            contentType,
            isSecretAttachment
          },
          auth()
        );
        return thumbUrl;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAIImageGenerationEstimate({
      model,
      quality,
      referenceImageCount = 0
    }: {
      model: OpenAiImageModel;
      quality: AiImageQuality;
      // pictures sent along (added image, picture being edited, collection)
      referenceImageCount?: number;
    }) {
      const { data } = await request.post(
        `${URL}/content/image/ai/estimate`,
        { model, quality, referenceImageCount },
        auth()
      );
      return data as {
        model: OpenAiImageModel;
        quality: AiImageQuality;
        energyUnits: number;
        fullBatteryUnits: number;
      };
    },
    async generateAIImage({
      prompt,
      previousImageId,
      previousResponseId,
      referenceImageB64,
      engine = 'openai',
      model,
      quality,
      requestId,
      displayPrompt,
      historySource,
      collections,
      collectionId,
      collectionRevision,
      editSource
    }: {
      prompt: string;
      previousResponseId?: string;
      previousImageId?: string;
      referenceImageB64?: string;
      engine?: 'gemini' | 'openai';
      model?: OpenAiImageModel;
      quality?: AiImageQuality;
      requestId?: string;
      // what the member's image history shows, when prompt wraps their words
      displayPrompt?: string;
      // which screen asked, for the history label and resume
      historySource?: 'generator' | 'edit' | 'thumbnail';
      // the picked image collections, in order: the server adds their
      // pictures and tells the model each one's job
      // (buildAIImageCollectionRequest also fills the single fields)
      collections?: { id: number; revision: number }[];
      collectionId?: number;
      collectionRevision?: number;
      // a Picture Day picture's edit (the image editor): what it was made from
      editSource?: {
        kind: 'picture_day';
        responseId: number;
        path: string;
        parentRequestId?: string;
      };
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/image/ai`,
          {
            prompt,
            previousImageId,
            previousResponseId,
            referenceImageB64,
            // model and quality only for OpenAI
            ...imageEngineRequestFields({ engine, model, quality }),
            requestId,
            displayPrompt,
            historySource,
            collections,
            collectionId,
            collectionRevision,
            editSource
          },
          {
            ...auth(),
            timeout: 360000,
            meta: { allowExtendedTimeout: true, enforceTimeout: false }
          }
        );
        return {
          success: true,
          requestId: data.requestId,
          imageUrl: data.imageUrl,
          responseId: data.responseId,
          imageId: data.imageId,
          engine: data.engine,
          model: data.model,
          quality: data.quality,
          aiUsagePolicy: data.aiUsagePolicy
        };
      } catch (error: any) {
        console.error('AI image generation error:', error);
        let errorMessage = 'Failed to generate image';

        const reason = error?.response?.data?.reason;
        const code = error?.response?.data?.code;
        const aiUsagePolicy = error?.response?.data?.aiUsagePolicy;

        if (error?.response?.data?.error) {
          const apiError = error.response.data.error;
          if (typeof apiError === 'string') {
            errorMessage = apiError;
          } else if (apiError?.message) {
            errorMessage = apiError.message;
          } else {
            try {
              errorMessage = JSON.stringify(apiError);
            } catch {
              errorMessage = String(apiError);
            }
          }
        } else if (error?.message) {
          errorMessage = error.message;
        } else if (typeof error === 'string') {
          errorMessage = error;
        } else {
          try {
            errorMessage = JSON.stringify(error);
          } catch {
            errorMessage = 'Failed to generate image';
          }
        }

        return {
          success: false,
          error: errorMessage,
          reason,
          code,
          reachedServer:
            !!String(requestId || '').trim() &&
            String(error?.response?.data?.requestId || '').trim() ===
              String(requestId || '').trim(),
          aiUsagePolicy
        };
      }
    },
    async loadAIImageGenerationStatus({
      prompt,
      previousImageId,
      previousResponseId,
      referenceImageB64,
      engine = 'openai',
      model,
      quality,
      requestId,
      requestFingerprint,
      collections,
      collectionId,
      collectionRevision
    }: {
      prompt: string;
      previousResponseId?: string;
      previousImageId?: string;
      referenceImageB64?: string;
      engine?: 'gemini' | 'openai';
      model?: OpenAiImageModel;
      quality?: AiImageQuality;
      requestId: string;
      requestFingerprint?: string;
      collections?: { id: number; revision: number }[];
      collectionId?: number;
      collectionRevision?: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/image/ai/status`,
          requestFingerprint
            ? {
                requestId,
                requestFingerprint,
                ...imageEngineRequestFields({ engine, model, quality })
              }
            : {
                prompt,
                previousImageId,
                previousResponseId,
                referenceImageB64,
                ...imageEngineRequestFields({ engine, model, quality }),
                requestId,
                collections,
                collectionId,
                collectionRevision
              },
          auth()
        );
        return data;
      } catch (error: any) {
        const responseData = error?.response?.data;
        let normalizedError: any = null;
        try {
          await handleError(error);
        } catch (handledError) {
          normalizedError = handledError;
        }
        return {
          success: false,
          generationStatus: responseData?.status || 'unknown',
          error:
            responseData?.error ||
            normalizedError?.message ||
            'Unable to check image generation status',
          code: responseData?.code || normalizedError?.code,
          retryable:
            responseData?.retryable === true ||
            normalizedError?.isTransportError === true,
          retryAfterSeconds:
            responseData?.retryAfterSeconds ||
            normalizedError?.retryAfterSeconds,
          isTransportError: normalizedError?.isTransportError === true
        };
      }
    },
    // The member's own image history, newest first (private)
    async loadAIImageHistory({
      before,
      limit
    }: { before?: number | null; limit?: number } = {}) {
      try {
        const params = new URLSearchParams();
        if (before) params.set('before', String(before));
        if (limit) params.set('limit', String(limit));
        const { data } = await request.get(
          `${URL}/content/image/ai/history?${params.toString()}`,
          auth()
        );
        return data as {
          images: AIImageHistoryItem[];
          nextBefore: number | null;
        };
      } catch (error) {
        return handleError(error);
      }
    },
    // The owner deletes an image from My Images (also from its Picture Day
    // when it is one of those pictures)
    async deleteAIImageHistoryItem(id: number) {
      try {
        const { data } = await request.delete(
          `${URL}/content/image/ai/history/${id}`,
          auth()
        );
        return data as {
          success: boolean;
          id: number;
          pictureDays: Array<{
            questionId: number;
            responseId?: number | null;
            picturePath: string;
            pictureStyle?: string;
          }>;
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAIImageHistoryItem(id: number) {
      try {
        const { data } = await request.get(
          `${URL}/content/image/ai/history/${id}`,
          auth()
        );
        return data as { image: AIImageHistoryItem };
      } catch (error) {
        return handleError(error);
      }
    },
    // The full image as a data URL, plus the ids that let a follow-up edit
    // continue from it
    async loadAIImageHistoryImage(id: number) {
      try {
        const { data } = await request.get(
          `${URL}/content/image/ai/history/${id}/image`,
          auth()
        );
        return data as {
          imageUrl: string;
          responseId: string | null;
          imageId: string | null;
        };
      } catch (error) {
        return handleError(error);
      }
    },
    // The member's own image collections (private), most recently used first
    async loadAIImageCollections({ fresh = false }: { fresh?: boolean } = {}) {
      try {
        const { data } = await request.get(
          `${URL}/content/image/ai/collections${fresh ? '?fresh=1' : ''}`,
          auth()
        );
        const collections = (data?.collections || []) as AIImageCollection[];
        return { ...data, collections: collections.map(normalizeAIImageCollection) };
      } catch (error) {
        return handleError(error);
      }
    },
    async createAIImageCollection({
      name,
      note,
      images
    }: {
      name: string;
      note?: string;
      // each picture with its job, name and note, in order
      images?: AIImageCollectionPictureInput[];
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/image/ai/collections`,
          {
            name,
            note,
            images,
            // an API from before v2 reads only the ids
            imageIds: images?.map((image) => image.id)
          },
          auth()
        );
        return {
          ...data,
          collection: normalizeAIImageCollection(data?.collection)
        } as { collection: AIImageCollection };
      } catch (error) {
        return handleError(error);
      }
    },
    // Only the fields given change; images replaces the set, in order
    async updateAIImageCollection({
      id,
      name,
      note,
      images
    }: {
      id: number;
      name?: string;
      note?: string;
      images?: AIImageCollectionPictureInput[];
    }) {
      try {
        const { data } = await request.put(
          `${URL}/content/image/ai/collections/${id}`,
          {
            name,
            note,
            images,
            // an API from before v2 reads only the ids
            imageIds: images?.map((image) => image.id)
          },
          auth()
        );
        return {
          ...data,
          collection: normalizeAIImageCollection(data?.collection)
        } as { collection: AIImageCollection };
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteAIImageCollection(id: number) {
      try {
        const { data } = await request.delete(
          `${URL}/content/image/ai/collections/${id}`,
          auth()
        );
        return data as { deleted: boolean };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAIImageResult({
      recovery
    }: {
      recovery: { objectKey: string; format: string };
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/image/ai/result`,
          { recovery },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async getDailyQuestion({
      signal
    }: { forceFresh?: boolean; signal?: AbortSignal } = {}) {
      try {
        const { data } = await request.get(`${URL}/content/daily-question`, {
          ...auth(),
          timeout: 195000,
          ...(signal ? { signal } : {}),
          meta: {
            allowExtendedTimeout: true,
            enforceTimeout: false,
            collapseKey: null
          }
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async getDailyQuestionGenerationStatus({
      mode = 'classic',
      signal
    }: { mode?: 'classic' | 'training' | 'free'; signal?: AbortSignal } = {}) {
      try {
        const { data } = await request.get(
          `${URL}/content/daily-question/generation-status?mode=${encodeURIComponent(
            mode
          )}`,
          {
            ...auth(),
            timeout: 10000,
            ...(signal ? { signal } : {}),
            meta: { collapseKey: null, maxRetries: 0 }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async submitDailyQuestionResponse({
      questionId,
      response,
      typingMetadata,
      clientRequestId,
      freeKind,
      topic
    }: {
      questionId: number;
      response: string;
      // Free Page: the line above the writing, the member's to change
      topic?: string;
      clientRequestId?: string;
      // Free Page: the kind this answer was made on
      freeKind?: string;
      typingMetadata?: {
        startTime: number;
        endTime: number;
        keystrokeCount: number;
        totalCharsTyped: number;
        maxBurstSize: number;
        burstCount: number;
        burstPauseThresholdMs?: number;
        inputEventCount?: number;
        inputGapMeanMs?: number;
        inputGapMedianMs?: number;
        inputGapP10Ms?: number;
        inputGapP90Ms?: number;
        inputGapP95Ms?: number;
        inputGapStdDevMs?: number;
        inputGapCoefficientOfVariation?: number;
        longestPauseMs?: number;
        typingSpanMs?: number;
        activeTypingMs?: number;
        longestBurstDurationMs?: number;
        fastestBurstEventsPerSecond?: number;
      };
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/daily-question/response`,
          { questionId, response, typingMetadata, clientRequestId, freeKind, topic },
          { ...auth(), timeout: 180000, meta: { enforceTimeout: false } }
        );
        if (data && !data.error) {
          trackEvent('daily_reflection_submit', {
            grade:
              data.grade ||
              (data.isThoughtful === false ? 'Keyword' : undefined),
            masterpiece_type: data.masterpieceType || undefined,
            streak: typeof data.streak === 'number' ? data.streak : undefined,
            streak_multiplier:
              typeof data.streakMultiplier === 'number'
                ? data.streakMultiplier
                : undefined,
            xp_awarded:
              typeof data.xpAwarded === 'number' ? data.xpAwarded : undefined,
            used_repair: Boolean(data.usedRepair)
          });
        }
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async recoverDailyQuestionSubmission({
      questionId,
      clientRequestId
    }: {
      questionId: number;
      clientRequestId: string;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/content/daily-question/recover`,
          {
            ...auth(),
            params: { questionId, clientRequestId },
            timeout: 30000,
            meta: { enforceTimeout: false }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async shareDailyQuestionResponse({
      responseId,
      responseText,
      version
    }: {
      responseId: number;
      responseText: string;
      version: 'original' | 'refined';
    }) {
      const shareRequest = () =>
        request.post(
          `${URL}/content/daily-question/share`,
          { responseId, responseText, version },
          auth()
        );

      try {
        const { data } = await shareRequest();
        trackEvent('daily_reflection_share', { target: 'public', version });
        return data;
      } catch (error: any) {
        // The API uses responseId as the durable idempotency boundary. If the
        // response was interrupted after the canonical share committed, one
        // retry resumes any remaining side effects and returns the settled
        // feed/coin state instead of showing a false failure.
        if (!error?.response) {
          try {
            const { data } = await shareRequest();
            trackEvent('daily_reflection_share', { target: 'public', version });
            return data;
          } catch (retryError) {
            return handleError(retryError);
          }
        }
        return handleError(error);
      }
    },
    async shareDailyQuestionWithAI({
      responseId,
      questionId,
      question,
      target,
      version,
      responseText,
      originalResponse,
      grade,
      feedback,
      thinkHard
    }: {
      responseId?: number;
      questionId?: number | null;
      question?: string;
      target: 'zero' | 'ciel';
      version: 'original' | 'refined' | 'both';
      responseText?: string;
      originalResponse?: string;
      grade?: string;
      feedback?: string;
      thinkHard?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/daily-question/share-ai`,
          {
            responseId,
            questionId,
            question,
            target,
            version,
            responseText,
            originalResponse,
            grade,
            feedback,
            thinkHard
          },
          auth()
        );
        trackEvent('daily_reflection_share', { target, version });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // The author edits the public text of their own shared reflection. The
    // server keeps the original record and never re-grades or pays for it.
    async editDailyReflection({
      responseId,
      text,
      topic,
      polishOriginal
    }: {
      responseId: number;
      text: string;
      // left out, the topic stays as it is
      topic?: string;
      polishOriginal?: string;
    }): Promise<{
      responseId: number;
      description: string;
      editedAt: number | null;
      isEdited: boolean;
      isRefined: boolean;
      question?: string;
      reflectionKind?: string;
    }> {
      try {
        const { data } = await request.put(
          `${URL}/content/daily-question/edit`,
          { responseId, text, topic, polishOriginal },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async refineDailyQuestionResponse({ responseId }: { responseId: number }) {
      try {
        const { data } = await request.post(
          `${URL}/content/daily-question/refine`,
          { responseId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async simplifyDailyQuestion({ questionId }: { questionId: number }) {
      try {
        const { data } = await request.post(
          `${URL}/content/daily-question/simplify`,
          { questionId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async purchaseDailyQuestionRepair() {
      try {
        const { data } = await request.post(
          `${URL}/content/daily-question/purchase-repair`,
          {},
          auth()
        );
        trackCoinSpend('daily_reflection_streak_repair');
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setDailyQuestionNextCategory({
      category,
      content,
      answer
    }: {
      category: string;
      content?: string;
      answer?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/daily-question/next-category`,
          { category, content, answer },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async getDailyTrainingQuestion({
      axis,
      signal
    }: {
      axis?: string | null;
      forceFresh?: boolean;
      signal?: AbortSignal;
    } = {}) {
      try {
        const { data } = await request.get(
          `${URL}/content/daily-question/training${
            axis ? `?axis=${encodeURIComponent(axis)}` : ''
          }`,
          {
            ...auth(),
            timeout: 195000,
            ...(signal ? { signal } : {}),
            meta: {
              allowExtendedTimeout: true,
              enforceTimeout: false,
              collapseKey: null
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Free Page (12-26): today's page; `kind` starts it, or switches it
    async getDailyFreePage({
      kind,
      signal
    }: {
      kind?: string | null;
      signal?: AbortSignal;
    } = {}) {
      const options = {
        ...auth(),
        timeout: 195000,
        ...(signal ? { signal } : {}),
        meta: {
          allowExtendedTimeout: true,
          enforceTimeout: false,
          collapseKey: null
        }
      };
      try {
        const { data } = kind
          ? await request.post(
              `${URL}/content/daily-question/free/kind`,
              { kind },
              options
            )
          : await request.get(`${URL}/content/daily-question/free`, options);
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Picture Day (10-24): paint one picture from the member's description.
    // The first at default settings is on the site; the rest use AI Battery.
    async generateDailyPicture({
      questionId,
      prompt,
      style,
      quality,
      requestId
    }: {
      questionId: number;
      prompt: string;
      style: string;
      quality?: string;
      requestId?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/daily-question/picture`,
          { questionId, prompt, style, quality, requestId },
          { ...auth(), timeout: 330000, meta: { enforceTimeout: false } }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Today's pictures as stored: after a failed or dropped generation the
    // server may still have finished (and charged) it
    async loadDailyPicture(questionId?: number) {
      try {
        const { data } = await request.get(
          `${URL}/content/daily-question/picture${questionId ? `?questionId=${questionId}` : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // The member's own Picture Day pictures, newest day first (private)
    async loadMyPictures({
      before,
      limit
    }: { before?: number | null; limit?: number } = {}) {
      try {
        const params = new URLSearchParams();
        if (before) params.set('before', String(before));
        if (limit) params.set('limit', String(limit));
        const { data } = await request.get(
          `${URL}/content/daily-question/pictures?${params.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Picture Day is finished with the picture the member chose (or words
    // alone: picturePath '')
    async submitDailyPicture({
      questionId,
      response,
      picturePath,
      clientRequestId,
      freeKind,
      topic
    }: {
      questionId: number;
      response: string;
      topic?: string;
      picturePath: string;
      clientRequestId: string;
      freeKind?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/daily-question/response`,
          { questionId, response, picturePath, clientRequestId, freeKind, topic },
          { ...auth(), timeout: 180000, meta: { enforceTimeout: false } }
        );
        if (data && !data.error) trackEvent('daily_reflection_submit', { grade: 'Picture' });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Picture Day edits (11-15): the owner makes an edit from the image
    // editor (already paid from their AI Battery), or one of that day's
    // pictures, their reflection's picture. Returns the canonical picture.
    async applyDailyPicture({
      responseId,
      editRequestId,
      path,
      surface
    }: {
      responseId: number;
      editRequestId?: string;
      path?: string;
      surface: 'result' | 'post' | 'gallery';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/daily-question/picture/use`,
          { responseId, editRequestId, path, surface },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // The owner deletes one of their own Picture Day pictures (by the day
    // in the gallery, or by the reflection on its post)
    async deleteDailyPicture({
      questionId,
      responseId,
      path
    }: {
      questionId?: number | null;
      responseId?: number | null;
      path: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/daily-question/picture/delete`,
          {
            path,
            ...(questionId ? { questionId } : {}),
            ...(responseId && !questionId ? { responseId } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Picture Day edit telemetry; fire-and-forget, never shown to anyone.
    async trackDailyPictureEdit({
      surface,
      event
    }: {
      surface: 'result' | 'post' | 'gallery';
      event: 'opened' | 'started' | 'completed' | 'failed';
    }) {
      try {
        await request.post(
          `${URL}/content/daily-question/picture/edit-event`,
          { surface, event },
          auth()
        );
      } catch (_error) {
        // telemetry never interrupts the page
      }
    },
    async loadDailyReflectionModes() {
      try {
        const { data } = await request.get(
          `${URL}/content/daily-question/modes/today`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadReflectionStats({ responseId }: { responseId?: number } = {}) {
      try {
        const { data } = await request.get(
          `${URL}/content/daily-question/stats${
            responseId ? `?responseId=${responseId}` : ''
          }`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setReflectionStatsVisibility({
      showOnProfile
    }: {
      showOnProfile: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/daily-question/stats/visibility`,
          { showOnProfile },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadUserReflectionStats(userId: number) {
      try {
        const { data } = await request.get(
          `${URL}/content/daily-question/stats/user/${userId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setDailyQuestionCurrentFocus({
      currentFocus
    }: {
      currentFocus: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/daily-question/current-focus`,
          { currentFocus },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async getDailyQuestionHistory({
      limit,
      offset
    }: {
      limit?: number;
      offset?: number;
    } = {}) {
      try {
        const params = new URLSearchParams();
        if (limit) params.append('limit', String(limit));
        if (offset) params.append('offset', String(offset));
        const queryString = params.toString();
        const { data } = await request.get(
          `${URL}/content/daily-question/history${
            queryString ? `?${queryString}` : ''
          }`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async recordContentReadDwell({
      contentType,
      contentId,
      dwellSeconds,
      openedDetail
    }: {
      contentType: string;
      contentId: number;
      dwellSeconds: number;
      openedDetail: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/content/read-dwell`,
          {
            contentType,
            contentId,
            dwellSeconds,
            openedDetail
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadSubjectSparkForum(subjectId: number) {
      return sendSparkForumRequest(subjectId, { type: 'load' });
    },
    async unlockSubjectSparkPerk({
      subjectId,
      perkId
    }: {
      subjectId: number;
      perkId: SparkForumPerkId;
    }) {
      return sendSparkForumRequest(subjectId, { type: 'unlockPerk', perkId });
    },
    async respecSubjectSparkPerks(subjectId: number) {
      return sendSparkForumRequest(subjectId, { type: 'respec' });
    },
    async updateSubjectSparkSettings({
      subjectId,
      settings
    }: {
      subjectId: number;
      settings: SparkForumSettingsPatch;
    }) {
      return sendSparkForumRequest(subjectId, {
        type: 'updateSettings',
        settings
      });
    },
    async addSubjectSparkCoKeeper({
      subjectId,
      username
    }: {
      subjectId: number;
      username: string;
    }) {
      return sendSparkForumRequest(subjectId, {
        type: 'addCoKeeper',
        username
      });
    },
    async removeSubjectSparkCoKeeper({
      subjectId,
      userId
    }: {
      subjectId: number;
      userId: number;
    }) {
      return sendSparkForumRequest(subjectId, {
        type: 'removeCoKeeper',
        userId
      });
    },
    async updateSubjectSparkMemberTitle({
      subjectId,
      userId,
      title
    }: {
      subjectId: number;
      userId: number;
      title: string;
    }) {
      return sendSparkForumRequest(subjectId, {
        type: 'updateMemberTitle',
        userId,
        title
      });
    },
    async updateSubjectSparkCommentMeta({
      subjectId,
      commentId,
      meta
    }: {
      subjectId: number;
      commentId: number;
      meta: SparkForumCommentMetaPatch;
    }) {
      return sendSparkForumRequest(subjectId, {
        type: 'updateCommentMeta',
        commentId,
        meta
      });
    },
    async createSubjectSparkPoll({
      subjectId,
      question,
      options
    }: {
      subjectId: number;
      question: string;
      options: string[];
    }) {
      return sendSparkForumRequest(subjectId, {
        type: 'createPoll',
        question,
        options
      });
    },
    async closeSubjectSparkPoll({
      subjectId,
      pollId
    }: {
      subjectId: number;
      pollId: number;
    }) {
      return sendSparkForumRequest(subjectId, { type: 'closePoll', pollId });
    },
    async voteSubjectSparkPoll({
      subjectId,
      pollId,
      optionIndex
    }: {
      subjectId: number;
      pollId: number;
      optionIndex: number;
    }) {
      return sendSparkForumRequest(subjectId, {
        type: 'votePoll',
        pollId,
        optionIndex
      });
    }
  };
  return helpers;
}
