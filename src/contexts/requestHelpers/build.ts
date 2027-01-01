import { readReplyShow } from '~/helpers/replyShow';
import type { PlayerFrameTarget, PlayerWorld } from '~/contexts/Chat/worldFrame';
import type { TeamJoinPolicy } from '~/helpers/buildProjectHelpers';
import { assertNoBuildSecret } from '~/helpers/buildSecretScan';
import { currentCampaign } from '~/helpers/analyticsCampaign';
import {
  type AiImageQuality,
  type OpenAiImageModel
} from '~/helpers/aiImageModels';
import axios from 'axios';
import request from './axiosInstance';
import URL from '~/constants/URL';
import { UPDATE_NOTE_RELEASE_STATE_TIMEOUT_MS } from '~/helpers/buildUpdateNote';
import { trackCoinSpend, trackEvent } from '~/helpers/analytics';
import { getFileInfoFromFileName } from '~/helpers/stringHelpers';
import {
  normalizePublicAppAddress,
  type PublicAppAddress
} from '~/helpers/publicAppAddress';
import type { BuildRuntimeSource } from '~/helpers/buildRuntimeSource';
import {
  extractRewardRetryAfterSeconds,
  isBuildRewardRateLimitError,
  toBuildRewardRequestError
} from '~/helpers/buildRewardRequestError';
import {
  createRewardRateLimitCooldown,
  DEFAULT_REWARD_RATE_LIMIT_COOLDOWN_MS,
  MAX_REWARD_RATE_LIMIT_COOLDOWN_MS
} from '~/helpers/buildRewardRateLimitCooldown';
import { normalizeBuildRuntimeAiDecisionError } from '~/helpers/errorMessageHelpers';
import { bindRequestToAccount, bindRequestToRequiredAccount } from '~/helpers/authTokenIdentity';
import { runRewardBankGeneration } from '~/helpers/buildRewardBankRecovery';
import {
  xpSdkResultFromData,
  xpSdkResultFromError
} from '~/helpers/buildXpSdk';
import { createRewardRuntimeRenewal } from '~/helpers/buildRewardRuntimeRenewal';
import {
  queueRewardDiagnostic,
  rewardClientDiagnostic,
  rewardTraceId,
  observeRewardBankLifecycle,
  type RewardClientDiagnostic,
  REWARD_TRACE_OPERATIONS
} from '~/helpers/buildRewardDiagnostics';
import { RequestHelpers } from '~/types';
import {
  readBuildRuntimeAiStream,
  type BuildRuntimeAiStreamEvent
} from './buildRuntimeAiStream';

const BRANCH_MAIN_SYNC_TOTAL_TIMEOUT_MS = 90_000;
const canRecoverBankTransport = (error: unknown) =>
  axios.isAxiosError(error) &&
  ((error.response?.status || 0) >= 500 ||
    ['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT'].includes(error.code || '') ||
    (error.code === 'ERR_CANCELED' && error.message === 'total-timeout'));
// The server's own answer about a bank job (failed, expired, not found): it
// carries a reward code. A restarting worker, gateway error or rate limit does not.
const isCanonicalBankFailure = (error: unknown) =>
  axios.isAxiosError(error) &&
  !!error.response &&
  typeof error.response.data?.code === 'string' &&
  error.response.data.code !== 'server_worker_restarting' &&
  !isBuildRewardRateLimitError(error);
const getBankRetryAfterMs = (error: unknown) => {
  const seconds = extractRewardRetryAfterSeconds(error);
  if (seconds != null) {
    return Math.min(seconds * 1000, MAX_REWARD_RATE_LIMIT_COOLDOWN_MS) + 250;
  }
  const err = error as Record<string, any>;
  const code = err?.response ? err.response.data?.code : err?.code;
  // Per-challenge 2s wrong-answer throttle does not record a 5s bucket cooldown.
  if (code === 'build_reward_throttled') return null;
  return DEFAULT_REWARD_RATE_LIMIT_COOLDOWN_MS + 250;
};
const hasBankRequestId = (payload: unknown) =>
  typeof (payload as any)?.requestId === 'string' &&
  /^[A-Za-z0-9_-]{16,64}$/.test((payload as any).requestId);


export interface BuildAppMcpInvocationContext {
  appMcpSessionId: string;
  appMcpCallId: string;
}

// The purchase progress and email-code calls answer on screen (the chip,
// the Contact step), so every failure comes back as a plain error with the
// server's message: no global error dialog for a background poll.
function quietPurchaseError(error: any): never {
  const known: any = new Error(error?.response?.data?.error || 'Something went wrong');
  known.status = Number(error?.response?.status || 0);
  known.code = error?.response?.data?.code;
  known.attemptsLeft = error?.response?.data?.attemptsLeft;
  throw known;
}

function throwLumineAppHostingError(error: any, handleError: (error: any) => any) {
  const status = Number(error?.response?.status || 0);
  // 12-01: a busy domain search is a known, retryable answer, never a generic error
  if (status === 503 && error?.response?.data?.code === 'search_busy') {
    const busy: any = new Error(error?.response?.data?.error || 'search_busy');
    busy.status = status;
    busy.code = 'search_busy';
    busy.retryAfterSeconds = Number(error?.response?.data?.retryAfterSeconds || 0) || 5;
    throw busy;
  }
  if (status >= 400 && status < 500) {
    const known: any = new Error(error?.response?.data?.error || 'Something went wrong');
    known.status = status;
    known.code = error?.response?.data?.code;
    throw known;
  }
  return handleError(error);
}

export default function buildRequestHelpers({
  auth,
  handleError
}: RequestHelpers) {
  const BUILD_RUNTIME_UPLOAD_CHUNK_SIZE = 5 * 1024 * 1024;
  const PUBLIC_BUILD_LEADERBOARD_ORDER_VERSION = 2;
  const withRewardRuntime = createRewardRuntimeRenewal();
  const rewardRateLimitCooldown = createRewardRateLimitCooldown();
  // A cold Concept Lab is generated on request; the iframe SDK waits 240s.
  const CONCEPT_LAB_REQUEST_TIMEOUT_MS = 240_000;

  function getBuildRequestConfig({
    collapseKey,
    maxRetries,
    totalTimeoutMs
  }: {
    collapseKey?: string | null;
    maxRetries?: number;
    totalTimeoutMs?: number;
  } = {}) {
    const config = auth() || {};
    if (
      collapseKey === undefined &&
      maxRetries == null &&
      totalTimeoutMs == null
    ) {
      return config;
    }
    return {
      ...config,
      meta: {
        ...(config.meta || {}),
        ...(collapseKey === undefined ? {} : { collapseKey }),
        ...(maxRetries == null ? {} : { maxRetries }),
        ...(totalTimeoutMs == null ? {} : { totalTimeoutMs })
      }
    };
  }

  // Also used by Twinkle.craft: aiUsagePolicy rides along when a failed AI
  // step still used Energy, so the host can refresh the battery.
  function toCardCraftRequestError(
    error: unknown,
    fallback = 'Could not complete the card crafting request.'
  ) {
    const data = axios.isAxiosError(error) ? error.response?.data : null;
    const result = new Error(
      data?.error || (error instanceof Error ? error.message : fallback)
    ) as Error & {
      code?: string;
      status?: number;
      details?: unknown;
      aiUsagePolicy?: unknown;
    };
    if (typeof data?.code === 'string') result.code = data.code;
    if (axios.isAxiosError(error) && error.response?.status) {
      result.status = error.response.status;
    }
    if (data?.details && typeof data.details === 'object') {
      result.details = data.details;
    }
    if (data?.aiUsagePolicy && typeof data.aiUsagePolicy === 'object') {
      result.aiUsagePolicy = data.aiUsagePolicy;
    }
    return result;
  }

  function getBuildApiConfig(token?: string) {
    return {
      ...auth(),
      headers: {
        ...auth().headers,
        ...(token ? { 'x-build-api-token': token } : {})
      }
    };
  }

  // Content-write 429/403 payloads carry writeStatus/code for cooldown bars.
  // Generic handleError collapses those fields — preserve them like stale-save.
  function handleContentWriteError(error: any) {
    const data = error?.response?.data;
    if (error?.response && data && typeof data === 'object') {
      const status = error.response.status;
      const message =
        (typeof data.error === 'string' && data.error) ||
        (typeof data.message === 'string' && data.message) ||
        'Content write failed';
      return Promise.reject({
        status,
        message,
        ...(typeof data.code === 'string' ? { code: data.code } : {}),
        ...(data.retryAfterSeconds != null
          ? { retryAfterSeconds: data.retryAfterSeconds }
          : {}),
        ...(data.writeStatus ? { writeStatus: data.writeStatus } : {})
      });
    }
    return handleError(error);
  }

  function handleBuildMediaError(error: any) {
    const data = error?.response?.data;
    if (error?.response && data && typeof data === 'object') {
      const retryAfterSeconds =
        data.retryAfterSeconds != null
          ? data.retryAfterSeconds
          : data.retryAfter;
      return Promise.reject({
        status: error.response.status,
        message:
          (typeof data.error === 'string' && data.error) ||
          'Media request failed',
        ...(typeof data.code === 'string' ? { code: data.code } : {}),
        ...(typeof data.scope === 'string' ? { scope: data.scope } : {}),
        ...(retryAfterSeconds != null ? { retryAfterSeconds } : {}),
        ...(data.mediaEnergy ? { mediaEnergy: data.mediaEnergy } : {})
      });
    }
    return handleError(error);
  }

  function getFetchAuthHeaders(extraHeaders?: Record<string, string>) {
    const headers = new Headers();
    const authHeaders = auth()?.headers || {};
    Object.entries(authHeaders).forEach(([key, value]) => {
      if (value == null) return;
      headers.set(key, String(value));
    });
    Object.entries(extraHeaders || {}).forEach(([key, value]) => {
      headers.set(key, value);
    });
    return headers;
  }

  function handleBuildCanonicalActionError(error: any) {
    const responseData = error?.response?.data || {};
    return Promise.resolve((handleError as any)(error)).catch((handledError) =>
      Promise.reject({
        ...handledError,
        responseData,
        eventTimeMs: responseData.eventTimeMs,
        invite: responseData.invite,
        request: responseData.request
      })
    );
  }

  function isVideoRuntimeUploadCandidate(file: File) {
    const mimeType = String(file?.type || '').toLowerCase();
    if (mimeType.startsWith('video/')) {
      return true;
    }
    return getFileInfoFromFileName(file?.name || '').fileType === 'video';
  }

  function isRuntimeUploadFileCandidate(file: unknown): file is File {
    if (!file || typeof file !== 'object') return false;
    if (typeof File !== 'undefined' && file instanceof File) return true;
    const candidate = file as File;
    return (
      typeof candidate.name === 'string' &&
      typeof candidate.slice === 'function' &&
      Number.isFinite(Number(candidate.size)) &&
      Number(candidate.size) > 0
    );
  }

  async function prepareBuildRuntimeFileUpload({
    buildId,
    file,
    moderate,
    token
  }: {
    buildId: number;
    file: File;
    moderate?: boolean;
    token?: string;
  }) {
    const { data } = await request.post(
      `${URL}/build/${buildId}/api/files/prepare-upload`,
      {
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || null,
        ...(moderate === true ? { moderate: true } : {})
      },
      getBuildApiConfig(token)
    );
    return data;
  }

  async function completeBuildRuntimeFileUpload({
    buildId,
    assetId,
    uploadId,
    key,
    parts,
    moderate,
    token
  }: {
    buildId: number;
    assetId: number;
    uploadId: string;
    key: string;
    parts: Array<{ ETag: string; PartNumber: number }>;
    moderate?: boolean;
    token?: string;
  }) {
    const { data } = await request.post(
      `${URL}/build/${buildId}/api/files/complete-upload`,
      {
        assetId,
        uploadId,
        key,
        parts,
        ...(moderate === true ? { moderate: true } : {})
      },
      getBuildApiConfig(token)
    );
    return data;
  }

  async function abortBuildRuntimeFileUpload({
    buildId,
    assetId,
    reason,
    token
  }: {
    buildId: number;
    assetId: number;
    reason?: string;
    token?: string;
  }) {
    const { data } = await request.post(
      `${URL}/build/${buildId}/api/files/abort-upload`,
      {
        assetId,
        reason
      },
      getBuildApiConfig(token)
    );
    return data;
  }

  async function prepareBuildRuntimeClipUpload({
    buildId,
    file,
    requestId,
    token
  }: {
    buildId: number;
    file: File;
    requestId: string;
    token?: string;
  }) {
    const { data } = await request.post(
      `${URL}/build/${buildId}/api/media/clips/prepare-upload`,
      {
        requestId,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || null
      },
      getBuildApiConfig(token)
    );
    return data;
  }

  async function completeBuildRuntimeClipUpload({
    buildId,
    assetId,
    uploadId,
    key,
    parts,
    token
  }: {
    buildId: number;
    assetId: number;
    uploadId: string;
    key: string;
    parts: Array<{ ETag: string; PartNumber: number }>;
    token?: string;
  }) {
    const { data } = await request.post(
      `${URL}/build/${buildId}/api/media/clips/complete-upload`,
      { assetId, uploadId, key, parts },
      getBuildApiConfig(token)
    );
    return data;
  }

  async function abortBuildRuntimeClipUpload({
    buildId,
    assetId,
    token
  }: {
    buildId: number;
    assetId: number;
    token?: string;
  }) {
    const { data } = await request.post(
      `${URL}/build/${buildId}/api/media/clips/abort-upload`,
      { assetId },
      getBuildApiConfig(token)
    );
    return data;
  }

  async function listBuildRuntimeFiles({
    buildId,
    cursor,
    limit,
    token
  }: {
    buildId: number;
    cursor?: number | null;
    limit?: number;
    token?: string;
  }) {
    const { data } = await request.post(
      `${URL}/build/${buildId}/api/files/list`,
      {
        cursor,
        limit
      },
      getBuildApiConfig(token)
    );
    return data;
  }

  async function deleteBuildRuntimeFile({
    buildId,
    assetId,
    token
  }: {
    buildId: number;
    assetId: number;
    token?: string;
  }) {
    const { data } = await request.post(
      `${URL}/build/${buildId}/api/files/delete`,
      {
        assetId
      },
      getBuildApiConfig(token)
    );
    return data;
  }

  async function uploadBuildRuntimeMultipartFile({
    file,
    onUploadProgress,
    prepare,
    complete,
    abort
  }: {
    file: File;
    onUploadProgress?: (event: {
      file: File;
      loaded: number;
      total: number;
    }) => void;
    prepare: () => Promise<any>;
    complete: (payload: {
      assetId: number;
      uploadId: string;
      key: string;
      parts: Array<{ ETag: string; PartNumber: number }>;
    }) => Promise<any>;
    abort: (assetId: number) => Promise<any>;
  }) {
    const prepared = await prepare();
    if (
      prepared?.clip &&
      ['completing', 'processing', 'ready'].includes(
        String(prepared.clip.status || '')
      )
    ) {
      return prepared;
    }
    const uploadId = String(prepared?.uploadId || '');
    const key = String(prepared?.key || '');
    const urls = Array.isArray(prepared?.urls) ? prepared.urls : [];
    const assetId = Number(prepared?.asset?.id || prepared?.clip?.id);

    if (!uploadId || !key || urls.length === 0 || !assetId) {
      throw new Error('Failed to prepare upload.');
    }

    let start = 0;
    const parts: Array<{ ETag: string; PartNumber: number }> = [];
    try {
      for (let partNumber = 0; partNumber < urls.length; partNumber += 1) {
        const end = Math.min(
          start + BUILD_RUNTIME_UPLOAD_CHUNK_SIZE,
          file.size
        );
        const chunk = file.slice(start, end);
        const response = await axios.put(urls[partNumber], chunk, {
          timeout: 0,
          headers: {
            'Content-Type': file.type || prepared?.asset?.mimeType || undefined
          },
          onUploadProgress: (progressEvent) => {
            if (!onUploadProgress) return;
            const loaded =
              partNumber * BUILD_RUNTIME_UPLOAD_CHUNK_SIZE +
              Number(progressEvent.loaded || 0);
            onUploadProgress({
              file,
              loaded: Math.min(loaded, file.size),
              total: file.size
            });
          }
        });
        const etag = response.headers?.etag || response.headers?.ETag;
        if (!etag) {
          throw new Error(
            `Missing ETag in upload response for part ${partNumber + 1}.`
          );
        }
        parts.push({
          ETag: String(etag).replace(/['"]/g, ''),
          PartNumber: partNumber + 1
        });
        start = end;
      }

      const completed = await complete({
        assetId,
        uploadId,
        key,
        parts
      });
      onUploadProgress?.({
        file,
        loaded: file.size,
        total: file.size
      });
      return completed;
    } catch (error) {
      await abort(assetId).catch(() => {});
      throw error;
    }
  }

  async function uploadBuildRuntimeFile({
    buildId,
    file,
    moderate,
    token,
    onUploadProgress
  }: {
    buildId: number;
    file: File;
    moderate?: boolean;
    token?: string;
    onUploadProgress?: (event: {
      file: File;
      loaded: number;
      total: number;
    }) => void;
  }) {
    if (isVideoRuntimeUploadCandidate(file)) {
      throw new Error('Video uploads are not supported in Twinkle.files yet.');
    }
    const completed = await uploadBuildRuntimeMultipartFile({
      file,
      onUploadProgress,
      prepare: () =>
        prepareBuildRuntimeFileUpload({
          buildId,
          file,
          ...(moderate === true ? { moderate: true } : {}),
          token
        }),
      complete: (payload) =>
        completeBuildRuntimeFileUpload({
          buildId,
          token,
          ...(moderate === true ? { moderate: true } : {}),
          ...payload
        }),
      abort: (assetId) =>
        abortBuildRuntimeFileUpload({
          buildId,
          assetId,
          reason: 'upload_failed',
          token
        })
    });
    return completed?.asset || null;
  }

  async function uploadBuildRuntimeClip({
    buildId,
    file,
    requestId,
    token,
    onUploadProgress
  }: {
    buildId: number;
    file: File;
    requestId: string;
    token?: string;
    onUploadProgress?: (event: {
      file: File;
      loaded: number;
      total: number;
    }) => void;
  }) {
    if (!isVideoRuntimeUploadCandidate(file)) {
      throw new Error('Twinkle.media clips must be video files.');
    }
    return await uploadBuildRuntimeMultipartFile({
      file,
      onUploadProgress,
      prepare: () =>
        prepareBuildRuntimeClipUpload({
          buildId,
          file,
          requestId,
          token
        }),
      complete: (payload) =>
        completeBuildRuntimeClipUpload({ buildId, token, ...payload }),
      abort: (assetId) =>
        abortBuildRuntimeClipUpload({ buildId, assetId, token })
    });
  }

  return {
    // Lumine app hosting (twinkle-api controllers/build/routes/appHosting.ts):
    // the app's lumine.app address, sign-in on that address, the member's
    // own domains and buying a domain (parent-approved). A 4xx throws the
    // server's plain message with .status and .code for the screen to show.
    // billingReturn: back from Stripe's card page, so the card shown is fresh
    async loadAppAddress({ buildId, billingReturn }: { buildId: number; billingReturn?: boolean; }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/app-address`, { ...auth(), params: billingReturn ? { billingReturn: 1 } : undefined });
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // <slug>.lumine.app ({ slug }) or a verified custom domain ({ host }) ->
    // its public app's id and canonical public address (the address its
    // embed card opens), or null when no public app is live there; for embed
    // cards of an app address in a post. Public (no auth). A failed request
    // throws so the caller can retry it later.
    async resolveAppAddress(
      target: { slug: string } | { host: string }
    ): Promise<{ buildId: number; address: PublicAppAddress | null } | null> {
      const params = 'host' in target ? { host: target.host } : { slug: target.slug };
      const { data } = await request.get(`${URL}/build/app-address/resolve`, { params });
      const buildId = Number(data?.buildId || 0);
      if (!(Number.isSafeInteger(buildId) && buildId > 0)) return null;
      return { buildId, address: normalizePublicAppAddress(data?.address) };
    },
    // Public addresses of up to 40 apps at once ({ [buildId]: address | null }),
    // so every Share menu that shares an app can offer its own address.
    // Public (no auth). A failed request throws so the caller can retry.
    async loadPublicAppAddresses(buildIds: number[]): Promise<Record<number, PublicAppAddress | null>> {
      const { data } = await request.get(`${URL}/build/app-address/public`, {
        params: { ids: buildIds.join(',') }
      });
      const result: Record<number, PublicAppAddress | null> = {};
      for (const id of buildIds) {
        result[id] = normalizePublicAppAddress(data?.addresses?.[id]);
      }
      return result;
    },
    async checkAppAddressSlug({ buildId, slug }: { buildId: number; slug?: string; }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/app-address/check`, { ...auth(), params: { slug } });
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async renameAppAddress({ buildId, slug }: { buildId: number; slug?: string; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/app-address`, { slug }, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async loadAppSigninInfo({ buildId, origin }: { buildId: number; origin?: string; }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/app-session/info`, { ...auth(), params: { origin } });
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async authorizeAppSignin({ buildId, origin, codeChallenge, returnUrl, token }: {
      buildId: number;
      origin?: string;
      codeChallenge?: string;
      returnUrl?: string;
      // an account other than the one signed in here
      token?: string;
    }) {
      const config = auth();
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/app-session/authorize`, { origin, codeChallenge, returnUrl }, token
          ? { ...config, headers: { ...config.headers, authorization: token } }
          : config);
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // "Create a free account" in an app's sign-in window: the app's sign-up
    // pass (the app's maker invites the new member)
    // `shareCode` is the standalone campaign code forwarded as `?r=`; the API
    // verifies it and signs it into the pass.
    async loadAppSignupPass({ buildId, origin, shareCode }: { buildId: number; origin?: string; shareCode?: string; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/app-session/signup-pass`, { origin, ...(shareCode ? { shareCode } : {}) });
        return data as { token: string; expiresAt: number; inviterName: string; appTitle: string };
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // Standalone campaign links: any member may share any eligible published
    // app; the returned `url` is the canonical standalone address with ?r=.
    async createLumineShareLink({ buildId, label }: { buildId: number; label?: string }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/share-links`, label ? { label } : {}, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async archiveLumineShareLink(linkId: number) {
      try {
        const { data } = await request.delete(`${URL}/build/share-links/${linkId}`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Creator Reach & Visits: the owner's canonical visit stats (owner only).
    async loadBuildReach(buildId: number) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/reach`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Dedicated Creator App Analytics page (/build/:buildId/analytics).
    async loadBuildAnalytics({
      buildId,
      days = 30,
      surface = 'all',
      host
    }: {
      buildId: number;
      days?: 7 | 30 | 90;
      surface?: 'all' | 'custom_domain' | 'lumine_subdomain' | 'twinkle';
      host?: string | null;
    }) {
      try {
        const params: Record<string, string | number> = { days, surface };
        if (host) params.host = host;
        const { data } = await request.get(`${URL}/build/${buildId}/analytics`, {
          ...auth(),
          params
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // The owner's players page and the app's account setting (Twinkle
    // accounts, the app's own, or both)
    async loadAppPlayers({ buildId, before }: { buildId: number; before?: number; }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/app-players`, { ...auth(), params: { before } });
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async setAppAccountMode({ buildId, mode }: { buildId: number; mode: string; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/account-mode`, { mode }, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // "Maker pays" AI: on/off and the daily caps (Coins)
    async setMakerAi({ buildId, on, dailyCoins, playerDailyCoins }: { buildId: number; on: boolean; dailyCoins: number; playerDailyCoins: number; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/maker-ai`, { on, dailyCoins, playerDailyCoins }, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async setAppPlayerDisabled({ buildId, playerId, disabled }: { buildId: number; playerId: number; disabled: boolean; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/app-players/${playerId}/disabled`, { disabled }, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // The member's connected apps (settings): apps they let sign in with
    // Twinkle, an app account linked to them, Unlink and Remove
    async loadAppConnections() {
      try {
        const { data } = await request.get(`${URL}/build/app-connections`, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async unlinkAppConnection({ buildId }: { buildId: number; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/app-connections/unlink`, {}, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async removeAppConnection({ buildId }: { buildId: number; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/app-session/remove`, {}, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // Twinkle.auth.describePlayers: member / app account / linked, and the
    // name to show, for players an app shows (public)
    async describeAppPlayers({ buildId, ids }: { buildId: number; ids: number[]; }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/players/describe`, {
          ...auth(),
          params: { ids: (ids || []).join(',') }
        });
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async addAppDomain({ buildId, hostname }: { buildId: number; hostname?: string; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/app-domains`, { hostname }, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async checkAppDomain({ buildId, domainId }: { buildId: number; domainId: number; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/app-domains/${domainId}/check`, {}, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async loadAppDomainConnect({ buildId, domainId }: { buildId: number; domainId: number; }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/app-domains/${domainId}/connect`, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async removeAppDomain({ buildId, domainId }: { buildId: number; domainId: number; }) {
      try {
        const { data } = await request.delete(`${URL}/build/${buildId}/app-domains/${domainId}`, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // the payer's card and receipts (Stripe's page; payer only)
    async openAppDomainBilling({ buildId, domainId }: { buildId: number; domainId: number; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/app-domains/${domainId}/billing`, {}, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // /domains/manage (the payer, signed in by email; no Twinkle login).
    // The manage session goes to these routes only, never with auth().
    async requestDomainManageLink({ email, lang }: { email: string; lang?: string; }) {
      try {
        const { data } = await request.post(`${URL}/domain-manage/link`, { email, lang });
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async startDomainManageSession({ token }: { token: string; }) {
      try {
        const { data } = await request.post(`${URL}/domain-manage/session`, { token });
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async loadManagedDomains({ sessionToken, billingReturn }: { sessionToken: string; billingReturn?: boolean; }) {
      try {
        const { data } = await request.get(`${URL}/domain-manage/domains`, {
          headers: { Authorization: `Bearer ${sessionToken}` },
          params: billingReturn ? { billingReturn: 1 } : undefined
        });
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async setManagedDomainAutoRenew({ sessionToken, orderId, autoRenew }: { sessionToken: string; orderId: number; autoRenew: boolean; }) {
      try {
        const { data } = await request.post(`${URL}/domain-manage/domains/${orderId}/auto-renew`, { autoRenew }, { headers: { Authorization: `Bearer ${sessionToken}` } });
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async openManagedDomainBilling({ sessionToken, orderId }: { sessionToken: string; orderId: number; }) {
      try {
        const { data } = await request.post(`${URL}/domain-manage/domains/${orderId}/billing`, {}, { headers: { Authorization: `Bearer ${sessionToken}` } });
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // a bought domain's yearly auto-renew: off (owner or payer) or back on (payer only)
    async setAppDomainAutoRenew({ buildId, domainId, autoRenew }: { buildId: number; domainId: number; autoRenew: boolean; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/app-domains/${domainId}/auto-renew`, { autoRenew }, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // a bought domain not on any app, onto one of the buyer's own apps
    async attachAppDomainOrder({ buildId, orderId }: { buildId: number; orderId: number; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/app-domain-orders/${orderId}/attach`, {}, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async loadDomainIdeas({ buildId, hint, more, exclude }: { buildId: number; hint?: string; more?: string; exclude?: string; }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/domain-ideas`, { ...auth(), params: { hint, more, exclude } });
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async searchDomains({ q }: { q?: string; }) {
      try {
        const { data } = await request.get(`${URL}/build/domain-search`, { ...auth(), params: { q } });
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async startDomainOrder({ buildId, domain, parentEmail, lang, priceCents, autoRenew }: { buildId: number; domain?: string; parentEmail?: string; lang?: string; priceCents?: number; autoRenew?: boolean; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/domain-orders`, { domain, parentEmail, lang, priceCents, autoRenew }, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // The member's own saved owner details from their last purchase (prefill),
    // and "Forget my saved details".
    async loadSavedRegistrant() {
      try {
        const { data } = await request.get(`${URL}/build/domain-orders/saved-registrant`, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async forgetSavedRegistrant() {
      try {
        const { data } = await request.delete(`${URL}/build/domain-orders/saved-registrant`, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // Adults buy a domain for their own app (twinkle-api routes/appDomainPurchases.ts).
    async loadDomainPurchase({ buildId }: { buildId: number; }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/domain-purchase`, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async startSelfDomainOrder({ buildId, domain, registrant, agreed, priceCents, saveDetails, emailToken, autoRenew, useIncluded, lang }: { buildId: number; domain?: string; registrant?: Record<string, string>; agreed?: boolean; priceCents?: number; saveDetails?: boolean; emailToken?: string; autoRenew?: boolean; useIncluded?: boolean; lang?: string; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/domain-orders/self`, { domain, registrant, agreed, priceCents, saveDetails, emailToken, autoRenew, useIncluded, ...(lang ? { lang } : {}) }, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // Paid → Registered → Secure connection → Live → Email confirmed, with
    // the Name.com confirmation's days left (owner only; null: no order)
    async loadDomainProgress({ buildId, orderId }: { buildId: number; orderId?: number; }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/domain-progress`, { ...auth(), params: { orderId: orderId || undefined } });
        return data;
      } catch (error: any) {
        return quietPurchaseError(error);
      }
    },
    // "Waiting on" trackers: everything the member is waiting on (domain
    // purchases, reviews, builds), from one server list
    async loadTrackers() {
      try {
        const { data } = await request.get(`${URL}/user/trackers`, auth());
        return data;
      } catch (error: any) {
        return quietPurchaseError(error);
      }
    },
    async resendParentEmail({ buildId, orderId, parentEmail }: { buildId: number; orderId: number; parentEmail?: string; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/domain-orders/${orderId}/resend-parent`, parentEmail ? { parentEmail } : {}, auth());
        return data;
      } catch (error: any) {
        const known: any = new Error(error?.response?.data?.error || 'Something went wrong');
        known.status = Number(error?.response?.status || 0);
        known.code = error?.response?.data?.code;
        known.resendAvailableAt = Number(error?.response?.data?.resendAvailableAt || 0) || null;
        throw known;
      }
    },
    // 12-01: the parent's page continues an unfinished payment (token in the body, never a URL)
    async resumeDomainParentCheckout({ token, acceptPriceCents, lang }: { token: string; acceptPriceCents?: number; lang?: string; }) {
      try {
        const { data } = await request.post(`${URL}/build/domain-orders/parent/resume-checkout`, { token, ...(acceptPriceCents ? { acceptPriceCents } : {}), ...(lang ? { lang } : {}) }, auth());
        return data as { checkoutUrl?: string; priceChanged?: boolean; oldPriceCents?: number; priceCents?: number; unavailable?: boolean };
      } catch (error: any) {
        const known: any = new Error(error?.response?.data?.error || 'Something went wrong');
        known.status = Number(error?.response?.status || 0);
        known.code = error?.response?.data?.code;
        throw known;
      }
    },
    // 12-01: go back to paying an unfinished order (same order, same details)
    async resumeDomainCheckout({ buildId, orderId, acceptPriceCents, lang }: { buildId: number; orderId: number; acceptPriceCents?: number; lang?: string; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/domain-orders/${orderId}/resume-checkout`, { ...(acceptPriceCents ? { acceptPriceCents } : {}), ...(lang ? { lang } : {}) }, auth());
        return data as { checkoutUrl?: string; priceChanged?: boolean; oldPriceCents?: number; priceCents?: number; unavailable?: boolean };
      } catch (error: any) {
        const known: any = new Error(error?.response?.data?.error || 'Something went wrong');
        known.status = Number(error?.response?.status || 0);
        known.code = error?.response?.data?.code;
        throw known;
      }
    },
    async resendDomainVerification({ buildId, orderId }: { buildId: number; orderId: number; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/domain-orders/${orderId}/verification/resend`, {}, auth());
        return data;
      } catch (error: any) {
        return quietPurchaseError(error);
      }
    },
    async confirmDomainVerification({ buildId, orderId }: { buildId: number; orderId: number; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/domain-orders/${orderId}/verification/confirm`, {}, auth());
        return data;
      } catch (error: any) {
        const serverError = typeof error?.response?.data?.error === 'string' ? error.response.data.error.trim() : '';
        const known: any = new Error(serverError);
        known.status = Number(error?.response?.status || 0);
        known.code = error?.response?.data?.code;
        throw known;
      }
    },
    // the member's verified Twinkle email (prefills the Contact step)
    async loadPurchaseAccountEmail() {
      try {
        const { data } = await request.get(`${URL}/build/domain-orders/account-email`, auth());
        return data;
      } catch (error: any) {
        return quietPurchaseError(error);
      }
    },
    async requestPurchaseEmailCode({ email, lang }: { email: string; lang?: string; }) {
      try {
        const { data } = await request.post(`${URL}/build/domain-orders/email-code`, { email, ...(lang ? { lang } : {}) }, auth());
        return data;
      } catch (error: any) {
        return quietPurchaseError(error);
      }
    },
    async verifyPurchaseEmailCode({ email, code }: { email: string; code: string; }) {
      try {
        const { data } = await request.post(`${URL}/build/domain-orders/email-code/verify`, { email, code }, auth());
        return data;
      } catch (error: any) {
        return quietPurchaseError(error);
      }
    },
    async loadDomainStatus({ buildId, hostname }: { buildId: number; hostname?: string; }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/domain-status`, { ...auth(), params: { hostname } });
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async loadLatestDomainOrder({ buildId }: { buildId: number; }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/domain-orders/latest`, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async loadDomainOrder({ buildId, orderId }: { buildId: number; orderId: number; }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/domain-orders/${orderId}`, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async loadDomainParentOrder({ token }: { token?: string; }) {
      try {
        // the token goes in the body: never in a URL (logs, Referer)
        const { data } = await request.post(`${URL}/build/domain-orders/parent/view`, { token }, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // lumine.app host only (src/liteHost/react): Twinkle's Coins box was
    // confirmed for this exact request; the server returns a one-time nonce
    // the Coins route consumes (twinkle-api appHosting/coinConfirmation.ts).
    async createLumineAppCoinConfirmation({ buildId, operation, payload }: { buildId: number; operation: string; payload: unknown; }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/app-session/coin-confirmation`, { operation, payload }, auth());
        return data as { nonce: string; expiresAt: number };
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    // lumine.app host only: the signed-in member as this app sees them, plus
    // the published runtime grants the website's app payload carries.
    async loadLumineAppViewer({ buildId }: { buildId: number; }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/app-session/me`, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async decideDomainParentOrder({ token, approve, registrant, adultConfirmed, autoRenew, useIncluded, lang }: { token?: string; approve?: boolean; registrant?: Record<string, string>; adultConfirmed?: boolean; autoRenew?: boolean; useIncluded?: boolean; lang?: string; }) {
      try {
        const { data } = await request.post(`${URL}/build/domain-orders/parent`, { token, approve, registrant, adultConfirmed, autoRenew, useIncluded, ...(lang ? { lang } : {}) }, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },
    async reportDomainParentNotMyChild({ token }: { token?: string; }) {
      try {
        const { data } = await request.post(`${URL}/build/domain-orders/parent/not-my-child`, { token }, auth());
        return data;
      } catch (error: any) {
        return throwLumineAppHostingError(error, handleError);
      }
    },

    // Twinkle.app.openLink sheet counts, tallied on the page and sent at
    // most every 45 s or when the page hides (useAppLinkConfirm.tsx);
    // counts only, never the link. keepalive lets the page-hide send finish
    // after the page is gone. Never fails the page.
    async recordBuildAppLinkEvents({
      buildId,
      counts,
      keepalive = false
    }: {
      buildId: number;
      counts: Partial<
        Record<'shown' | 'opened' | 'cancelled' | 'rejected' | 'blocked', number>
      >;
      keepalive?: boolean;
    }) {
      try {
        const url = `${URL}/build/${buildId}/app-link-events`;
        if (keepalive && typeof fetch === 'function') {
          const { headers } = auth() as { headers?: Record<string, any> };
          await fetch(url, {
            method: 'POST',
            keepalive: true,
            headers: { ...(headers || {}), 'Content-Type': 'application/json' },
            body: JSON.stringify({ counts })
          });
          return;
        }
        await request.post(url, { counts }, auth());
      } catch {
        // telemetry
      }
    },
    // Blocked-site taps on posted links (helpers/postedLinkGuard.ts):
    // blocked / unchecked, tallied on the page and sent at most every 45 s
    // or when the page hides (components/PostedLinkGuard). Counts only,
    // never the link. Never fails the page.
    async recordPostedLinkEvents({
      counts,
      keepalive = false
    }: {
      counts: Partial<Record<'blocked' | 'unchecked', number>>;
      keepalive?: boolean;
    }) {
      try {
        const url = `${URL}/build/posted-link-events`;
        if (keepalive && typeof fetch === 'function') {
          const { headers } = auth() as { headers?: Record<string, any> };
          await fetch(url, {
            method: 'POST',
            keepalive: true,
            headers: { ...(headers || {}), 'Content-Type': 'application/json' },
            body: JSON.stringify({ counts })
          });
          return;
        }
        await request.post(url, { counts }, auth());
      } catch {
        // telemetry
      }
    },
    // Twinkle's whole blocked-site list for the page to match links against
    // (helpers/linkBlocklistClient.ts). No sign-in; the server and the
    // browser cache it. Errors carry the HTTP status (0 for no answer).
    async loadLinkBlocklist() {
      try {
        const { data } = await request.get(`${URL}/build/link-blocklist`, {
          timeout: 8000,
          maxRetries: 0
        } as any);
        return { hosts: Array.isArray(data?.hosts) ? data.hosts : [] };
      } catch (error: any) {
        throw Object.assign(new Error('link blocklist unavailable'), {
          status: Number(error?.response?.status || error?.status || 0)
        });
      }
    },
    async loadBuildRewardSettings(buildId: number) {
      const { data } = await request.get(
        `${URL}/build/${buildId}/rewards`,
        auth()
      );
      return data;
    },
    async requestBuildRewardReview(buildId: number) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/rewards/reviews`,
          {},
          getBuildRequestConfig({ maxRetries: 0 })
        );
        trackEvent('build_reward_review_request', { build_id: Number(buildId) });
        return data;
      } catch (error) {
        throw Object.assign(
          new Error(
            axios.isAxiosError(error)
              ? error.response?.data?.error || error.message
              : 'Could not submit reward review.'
          ),
          {
            code: axios.isAxiosError(error)
              ? error.response?.data?.code || null
              : null
          }
        );
      }
    },
    async loadBuildRewardReview(reviewId: number) {
      const { data } = await request.get(
        `${URL}/build/reward-reviews/${reviewId}`,
        auth()
      );
      return data;
    },
    async loadBuildRewardReviews(beforeId?: number) {
      const { data } = await request.get(`${URL}/build/reward-reviews`, {
        ...auth(),
        params: { beforeId }
      });
      return data;
    },
    // Creator side of a reviewer proposal: the comparison and the answer.
    async loadBuildRewardProposal(buildId: number) {
      const { data } = await request.get(
        `${URL}/build/${buildId}/rewards/proposal`,
        auth()
      );
      return data;
    },
    async respondToBuildRewardProposal(
      buildId: number,
      decision: 'accept' | 'decline',
      offer: { reviewId: number; proposalRevision: number }
    ) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/rewards/proposal/${decision}`,
          offer,
          getBuildRequestConfig({ maxRetries: 0 })
        );
        return data;
      } catch (error) {
        throw new Error(
          axios.isAxiosError(error)
            ? error.response?.data?.error || error.message
            : 'Could not answer the proposal.'
        );
      }
    },
    // Reviewer side: a private editable copy, the offer, and the comparison.
    async openBuildRewardReviewWorkspace(reviewId: number) {
      try {
        const { data } = await request.post(
          `${URL}/build/reward-reviews/${reviewId}/workspace`,
          {},
          getBuildRequestConfig({ maxRetries: 0 })
        );
        return data;
      } catch (error) {
        throw new Error(
          axios.isAxiosError(error)
            ? error.response?.data?.error || error.message
            : 'Could not open the proposal workspace.'
        );
      }
    },
    async proposeBuildRewardReviewChanges(
      reviewId: number,
      {
        config,
        reason,
        title,
        thumbnailFrom
      }: {
        config: unknown;
        reason: string;
        // A new app name, and 'workspace' to offer the copy's thumbnail.
        title?: string;
        thumbnailFrom?: 'workspace';
      }
    ) {
      try {
        const { data } = await request.post(
          `${URL}/build/reward-reviews/${reviewId}/propose`,
          { config, reason, title, thumbnailFrom },
          getBuildRequestConfig({ maxRetries: 0 })
        );
        return data;
      } catch (error) {
        throw new Error(
          axios.isAxiosError(error)
            ? error.response?.data?.error || error.message
            : 'Could not offer these changes.'
        );
      }
    },
    async loadBuildRewardReviewProposal(reviewId: number) {
      const { data } = await request.get(
        `${URL}/build/reward-reviews/${reviewId}/proposal`,
        auth()
      );
      return data;
    },
    // "Try this version" on a pending/open review: the authorized reviewer
    // runs the exact frozen submitted snapshot as an isolated preview.
    async openBuildRewardReviewPreview(reviewId: number) {
      try {
        const { data } = await request.post(
          `${URL}/build/reward-reviews/${reviewId}/preview`,
          {},
          getBuildRequestConfig({ maxRetries: 0 })
        );
        return data;
      } catch (error) {
        throw new Error(
          axios.isAxiosError(error)
            ? error.response?.data?.error || error.message
            : 'Could not open the submitted version.'
        );
      }
    },
    // Rewards inside that submitted-version preview: simulated, never paid.
    async requestBuildRewardReviewRewardPreview({
      reviewId,
      operation,
      payload
    }: {
      reviewId: number;
      operation: string;
      payload: unknown;
    }) {
      try {
        const send = async (op: string) => {
          const { data } = await request.post(
            `${URL}/build/reward-reviews/${reviewId}/preview/rewards/${op}`,
            payload,
            getBuildRequestConfig({
              maxRetries: 0,
              ...(op === 'bank-result' || op === 'bank-progress'
                ? { totalTimeoutMs: 10_000 }
                : {})
            })
          );
          return data;
        };
        return operation === 'bank-generate' && hasBankRequestId(payload)
          ? await runRewardBankGeneration({
              generate: () => send(operation),
              readProgress: () => send('bank-progress'),
              readResult: () => send('bank-result'),
              transient: canRecoverBankTransport,
              canonicalFailure: isCanonicalBankFailure,
              isRateLimited: isBuildRewardRateLimitError,
              getRetryAfterMs: getBankRetryAfterMs
            })
          : await send(operation);
      } catch (error) {
        if (operation.startsWith('once-') || operation.startsWith('bank-')) {
          throw toBuildRewardRequestError(error);
        }
        throw new Error(
          axios.isAxiosError(error)
            ? error.response?.data?.error || error.message
            : 'Could not complete the reward preview.'
        );
      }
    },
    // Coins inside that submitted-version preview: simulated, never charged.
    async requestBuildRewardReviewCoinPreview({
      reviewId,
      operation,
      payload
    }: {
      reviewId: number;
      operation: string;
      payload: unknown;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/reward-reviews/${reviewId}/preview/coins/${operation}`,
          payload,
          getBuildRequestConfig({ maxRetries: 0 })
        );
        return data;
      } catch (error) {
        throw toCardCraftRequestError(
          error,
          'Could not complete the Coins preview.'
        );
      }
    },
    // "Try this version": the owner or the reviewer runs the suggested
    // snapshot as a preview. The server signs a frame path for this review.
    async openBuildRewardProposalPreview(reviewId: number) {
      try {
        const { data } = await request.post(
          `${URL}/build/reward-reviews/${reviewId}/proposal/preview`,
          {},
          getBuildRequestConfig({ maxRetries: 0 })
        );
        return data;
      } catch (error) {
        throw new Error(
          axios.isAxiosError(error)
            ? error.response?.data?.error || error.message
            : 'Could not open the suggested version.'
        );
      }
    },
    // Coins inside a suggested-version preview: simulated, never charged.
    async requestBuildRewardProposalCoinPreview({
      reviewId,
      operation,
      payload
    }: {
      reviewId: number;
      operation: string;
      payload: unknown;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/reward-reviews/${reviewId}/proposal/coins/${operation}`,
          payload,
          getBuildRequestConfig({ maxRetries: 0 })
        );
        return data;
      } catch (error) {
        throw toCardCraftRequestError(
          error,
          'Could not complete the Coins preview.'
        );
      }
    },
    // Rewards inside that preview: the offered economy, simulated, never paid.
    async requestBuildRewardProposalRewardPreview({
      reviewId,
      operation,
      payload
    }: {
      reviewId: number;
      operation: string;
      payload: unknown;
    }) {
      try {
        const send = async (op: string) => {
          const { data } = await request.post(
            `${URL}/build/reward-reviews/${reviewId}/proposal/rewards/${op}`,
            payload,
            getBuildRequestConfig({ maxRetries: 0, ...(op === 'bank-result' || op === 'bank-progress' ? { totalTimeoutMs: 10_000 } : {}) })
          );
          return data;
        };
        return operation === 'bank-generate' && hasBankRequestId(payload)
          ? await runRewardBankGeneration({
              generate: () => send(operation),
              readProgress: () => send('bank-progress'),
              readResult: () => send('bank-result'),
              transient: canRecoverBankTransport,
              canonicalFailure: isCanonicalBankFailure,
              isRateLimited: isBuildRewardRateLimitError,
              getRetryAfterMs: getBankRetryAfterMs
            })
          : await send(operation);
      } catch (error) {
        if (operation.startsWith('once-') || operation.startsWith('bank-')) {
          throw toBuildRewardRequestError(error);
        }
        throw new Error(
          axios.isAxiosError(error)
            ? error.response?.data?.error || error.message
            : 'Could not complete reward preview.'
        );
      }
    },
    async decideBuildRewardReview(
      reviewId: number,
      decision: string,
      reason: string,
      config?: unknown
    ) {
      try {
        const { data } = await request.post(
          `${URL}/build/reward-reviews/${reviewId}`,
          { decision, reason, ...(config === undefined ? {} : { config }) },
          getBuildRequestConfig({ maxRetries: 0 })
        );
        return data;
      } catch (error) {
        throw new Error(
          axios.isAxiosError(error)
            ? error.response?.data?.error || error.message
            : 'Could not save reward decision.'
        );
      }
    },
    // Owner draft preview: the app's own rewards.json and question sheet,
    // simulated by the server without paying anything.
    async requestBuildRewardPreview({
      buildId,
      operation,
      payload
    }: {
      buildId: number;
      operation: string;
      payload: unknown;
    }) {
      try {
        const send = async (op: string) => {
          const { data } = await request.post(
            `${URL}/build/${buildId}/rewards/preview/${op}`,
            payload,
            getBuildRequestConfig({ maxRetries: 0, ...(op === 'bank-result' || op === 'bank-progress' ? { totalTimeoutMs: 10_000 } : {}) })
          );
          return data;
        };
        return operation === 'bank-generate' && hasBankRequestId(payload)
          ? await runRewardBankGeneration({
              generate: () => send(operation),
              readProgress: () => send('bank-progress'),
              readResult: () => send('bank-result'),
              transient: canRecoverBankTransport,
              canonicalFailure: isCanonicalBankFailure,
              isRateLimited: isBuildRewardRateLimitError,
              getRetryAfterMs: getBankRetryAfterMs
            })
          : await send(operation);
      } catch (error) {
        if (operation.startsWith('once-') || operation.startsWith('bank-')) {
          throw toBuildRewardRequestError(error);
        }
        throw new Error(
          axios.isAxiosError(error)
            ? error.response?.data?.error || error.message
            : 'Could not complete reward preview.'
        );
      }
    },
    // Zero-login guest play for published apps declaring guestPlay: true rules
    // (0 XP / 0 Coins disjoint showcase) plus privacy-safe challenge board and
    // waitlist capture. Never sends auth headers or touches reward ledgers.
    async requestBuildPublicRewards({
      buildId,
      operation,
      payload
    }: {
      buildId: number;
      operation: string;
      payload: unknown;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/public-rewards/${operation}`,
          payload,
          getBuildRequestConfig({ maxRetries: 0, totalTimeoutMs: 12_000 })
        );
        return data;
      } catch (error) {
        const message = axios.isAxiosError(error)
          ? error.response?.data?.error || error.message
          : 'Could not complete the guest puzzle request.';
        const err = new Error(message) as Error & {
          code?: string;
          status?: number;
        };
        if (axios.isAxiosError(error)) {
          if (typeof error.response?.data?.code === 'string') {
            err.code = error.response.data.code;
          }
          if (typeof error.response?.status === 'number') {
            err.status = error.response.status;
          }
        }
        throw err;
      }
    },
    async requestBuildRewards({
      buildId,
      operation,
      payload,
      token,
      runtimeGrant,
      runtimeArtifactVersionId,
      diagnosticUserId
    }: {
      buildId: number;
      operation: string;
      payload: unknown;
      token: string;
      runtimeGrant: string;
      runtimeArtifactVersionId?: number | null;
      diagnosticUserId?: number;
    }) {
      const requestId = REWARD_TRACE_OPERATIONS.has(operation.replace(/^once-/, ''))
        ? rewardTraceId()
        : null;
      const beganAt = Date.now();
      const sessionKey = String(auth().headers?.Authorization || auth().headers?.authorization || '');
      const activeCooldownError = rewardRateLimitCooldown.toActiveError(
        sessionKey,
        buildId,
        operation
      );
      if (activeCooldownError) {
        throw activeCooldownError;
      }
      const sessionIsCurrent = () => sessionKey === String(auth().headers?.Authorization || auth().headers?.authorization || '');
      const headers = {
        ...auth().headers,
        'x-build-api-token': token,
        'x-build-reward-runtime': runtimeGrant
      };
      const reportEvent = (event: RewardClientDiagnostic) => {
        if (!diagnosticUserId || !sessionIsCurrent()) return;
        void queueRewardDiagnostic({
          userId: diagnosticUserId,
          buildId,
          event,
          send: (event) =>
            request.post(
              `${URL}/build/${buildId}/api/rewards/diagnostic`,
              event,
              {
                ...getBuildRequestConfig({
                  maxRetries: 0,
                  totalTimeoutMs: 5000
                }),
                headers
              }
            )
        }).catch(() => {});
      };
      const report = (result?: unknown, error?: unknown, op = operation, traceId = requestId, started = beganAt) => {
        if (!traceId) return;
        reportEvent(rewardClientDiagnostic({ requestId: traceId, operation: op.replace(/^once-/, ''), payload, result,
          error: axios.isAxiosError(error) ? error : error ? {} : undefined, durationMs: Date.now() - started }));
      };
      let sentOriginalRequest = false;
      const sendOnce = async (op: string, grant: string, traced = true) => {
        const cooldownError = rewardRateLimitCooldown.toActiveError(
          sessionKey,
          buildId,
          op
        );
        if (cooldownError) throw cooldownError;
        const traceId = !traced
          ? null
          : !sentOriginalRequest && op === operation
            ? requestId
            : rewardTraceId();
        sentOriginalRequest = true;
        const started = Date.now();
        try {
          const { data } = await request.post(
            `${URL}/build/${buildId}/api/rewards/${op}`,
            payload,
            {
              ...getBuildRequestConfig({
                maxRetries: 0,
                ...(op === 'bank-result' || op === 'bank-progress'
                  ? { totalTimeoutMs: 10_000 }
                  : op === 'concept-lab'
                    ? { totalTimeoutMs: CONCEPT_LAB_REQUEST_TIMEOUT_MS }
                    : {})
              }),
              headers: { ...headers, 'x-build-reward-runtime': grant, ...(traceId ? { 'x-build-reward-request': traceId } : {}) }
            }
          );
          report(data, undefined, op, traceId, started);
          return data;
        } catch (error) {
          if (isBuildRewardRateLimitError(error)) {
            rewardRateLimitCooldown.record(sessionKey, buildId, op, error);
          }
          report(undefined, error, op, traceId, started);
          throw error;
        }
      };
      const send = (op: string, { traced = true }: { traced?: boolean } = {}) => withRewardRuntime({
        sessionKey, isCurrentSession: sessionIsCurrent, userId: diagnosticUserId || 0,
        buildId, artifactVersionId: runtimeArtifactVersionId, runtimeGrant,
        isRuntimeRequired: (error) => axios.isAxiosError(error) && error.response?.status === 403 &&
          error.response?.data?.code === 'build_reward_runtime_required',
        send: (grant) => sendOnce(op, grant, traced),
        renew: async (grant) => {
          const { data } = await request.post(`${URL}/build/${buildId}/api/rewards/runtime-grant`,
            { artifactVersionId: runtimeArtifactVersionId },
            { ...getBuildRequestConfig({ maxRetries: 0, totalTimeoutMs: 10_000 }),
              headers: { ...headers, 'x-build-reward-runtime': grant } });
          return data;
        }
      });
      const stopLifecycle = operation === 'bank-generate' && requestId && diagnosticUserId && hasBankRequestId(payload)
        ? observeRewardBankLifecycle({ requestId, payload, report: reportEvent, beganAt }) : () => {};
      try {
        return operation === 'bank-generate' && hasBankRequestId(payload)
          ? await runRewardBankGeneration({
              generate: () => send(operation),
              // The wait's own progress reads are not traced: the app's
              // progress bar already reports bank-progress.
              readProgress: () => send('bank-progress', { traced: false }),
              readResult: () => send('bank-result'),
              transient: canRecoverBankTransport,
              canonicalFailure: isCanonicalBankFailure,
              isRateLimited: isBuildRewardRateLimitError,
              getRetryAfterMs: getBankRetryAfterMs
            })
          : await send(operation);
      } catch (error) {
        throw toBuildRewardRequestError(error);
      } finally {
        stopLifecycle();
      }
    },
    // Twinkle.cardCraft runtime calls. Errors keep the server's code and
    // details so the app can tell "already crafted" from "try again".
    async requestBuildCardCraft({
      buildId,
      operation,
      payload,
      token,
      runtimeGrant
    }: {
      buildId: number;
      operation: string;
      payload: unknown;
      token: string;
      runtimeGrant?: string | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/card-craft/${operation}`,
          payload,
          {
            ...getBuildRequestConfig({ maxRetries: 0 }),
            headers: {
              ...auth().headers,
              'x-build-api-token': token,
              ...(runtimeGrant
                ? { 'x-build-cardcraft-runtime': runtimeGrant }
                : {})
            }
          }
        );
        return data;
      } catch (error) {
        throw toCardCraftRequestError(error);
      }
    },
    // Owner draft dry run: the draft recipe, nothing stored, card untouched.
    async requestBuildCardCraftPreview({
      buildId,
      cardId
    }: {
      buildId: number;
      cardId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/card-craft/preview/craft`,
          { cardId },
          getBuildRequestConfig({ maxRetries: 0 })
        );
        return data;
      } catch (error) {
        throw toCardCraftRequestError(error);
      }
    },
    // Twinkle.coins runtime calls (balance, quote, charge, receipts, offers).
    // The published-runtime grant is the rewards one and renews the same way.
    // Errors keep the server's code and details so the app can tell "not
    // enough Coins" from "someone already has it".
    async requestBuildCoins({
      buildId,
      operation,
      payload,
      token,
      runtimeGrant,
      runtimeArtifactVersionId,
      userId,
      coinConfirmation
    }: {
      buildId: number;
      operation: string;
      payload: unknown;
      token: string;
      runtimeGrant: string;
      runtimeArtifactVersionId?: number | null;
      userId?: number;
      // lumine.app only: the member's confirmation of this exact spend
      // (createLumineAppCoinConfirmation), consumed once by the server.
      coinConfirmation?: string;
    }) {
      const sessionKey = String(auth().headers?.Authorization || auth().headers?.authorization || '');
      const sessionIsCurrent = () => sessionKey === String(auth().headers?.Authorization || auth().headers?.authorization || '');
      const headers = {
        ...auth().headers,
        'x-build-api-token': token,
        ...(coinConfirmation ? { 'x-lumine-coin-confirmation': coinConfirmation } : {})
      };
      try {
        return await withRewardRuntime({
          sessionKey, isCurrentSession: sessionIsCurrent, userId: userId || 0,
          buildId, artifactVersionId: runtimeArtifactVersionId, runtimeGrant,
          isRuntimeRequired: (error) => axios.isAxiosError(error) && error.response?.status === 403 &&
            error.response?.data?.code === 'build_reward_runtime_required',
          send: async (grant) => {
            const { data } = await request.post(
              `${URL}/build/${buildId}/api/coins/${operation}`,
              payload,
              { ...getBuildRequestConfig({ maxRetries: 0 }), headers: { ...headers, 'x-build-reward-runtime': grant } }
            );
            return data;
          },
          renew: async (grant) => {
            const { data } = await request.post(`${URL}/build/${buildId}/api/rewards/runtime-grant`,
              { artifactVersionId: runtimeArtifactVersionId },
              { ...getBuildRequestConfig({ maxRetries: 0, totalTimeoutMs: 10_000 }),
                headers: { ...headers, 'x-build-reward-runtime': grant } });
            return data;
          }
        });
      } catch (error) {
        throw toCardCraftRequestError(error, 'Could not complete the Coins request.');
      }
    },
    // Twinkle.land runtime calls (edit, cells, plots, set-rules, check,
    // history). The grant header is the published-runtime one; without it
    // (drafts, previews) edits are still checked and stored, never credited.
    // Errors keep the server's code and details (land_throttled carries
    // retryAfterSeconds).
    async requestBuildLand({
      buildId,
      operation,
      payload,
      token,
      runtimeGrant
    }: {
      buildId: number;
      operation: string;
      payload: unknown;
      token: string;
      runtimeGrant?: string | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/land/${operation}`,
          payload,
          {
            ...getBuildRequestConfig({ maxRetries: 0 }),
            headers: {
              ...auth().headers,
              'x-build-api-token': token,
              ...(runtimeGrant ? { 'x-build-reward-runtime': runtimeGrant } : {})
            }
          }
        );
        return data;
      } catch (error) {
        throw toCardCraftRequestError(error, 'Could not complete the land request.');
      }
    },
    // Signed-out visitors of a public app: reads, and (as their server-issued
    // land guest identity, header x-land-guest) edits and one cell's history.
    async requestBuildLandPublic({
      buildId,
      operation,
      payload,
      guestToken
    }: {
      buildId: number;
      operation: 'cells' | 'plots' | 'entities' | 'edit' | 'history' | 'card' | 'visit';
      payload: unknown;
      guestToken?: string | null;
    }) {
      try {
        const config = getBuildRequestConfig({ maxRetries: 0 });
        const { data } = await request.post(
          `${URL}/build/${buildId}/public-land/${operation}`,
          payload,
          guestToken
            ? { ...config, headers: { ...(config as any)?.headers, 'x-land-guest': guestToken } }
            : config
        );
        return data;
      } catch (error) {
        throw toCardCraftRequestError(error, operation === 'edit' ? 'Could not save the blocks.' : 'Could not read the land.');
      }
    },
    async requestBuildRuntimeRtcIceServers({
      buildId,
      sessionId
    }: {
      buildId: number;
      sessionId: string;
    }) {
      const { data } = await request.post(
        `${URL}/build/${buildId}/runtime/rtc/ice-servers`,
        { buildId, sessionId },
        {
          ...getBuildRequestConfig({ maxRetries: 0 }),
          headers: auth().headers
        }
      );
      return data;
    },
    async requestBuildRuntimeVoiceIceServers() {
      const { data } = await request.post(
        `${URL}/build/runtime/rtc/voice-ice-servers`,
        {},
        {
          ...getBuildRequestConfig({ maxRetries: 0 }),
          headers: auth().headers
        }
      );
      return data;
    },
    // A fresh published-runtime grant for the same mounted version (it lives
    // an hour; a land world can stay open longer).
    async renewBuildRuntimeGrant({
      buildId,
      artifactVersionId,
      token,
      runtimeGrant
    }: {
      buildId: number;
      artifactVersionId: number;
      token: string;
      runtimeGrant: string;
    }) {
      const { data } = await request.post(
        `${URL}/build/${buildId}/api/rewards/runtime-grant`,
        { artifactVersionId },
        {
          ...getBuildRequestConfig({ maxRetries: 0, totalTimeoutMs: 10_000 }),
          headers: {
            ...auth().headers,
            'x-build-api-token': token,
            'x-build-reward-runtime': runtimeGrant
          }
        }
      );
      if (data?.artifactVersionId !== artifactVersionId || typeof data?.runtimeGrant !== 'string')
        throw new Error('This app version could not renew its grant.');
      return data.runtimeGrant as string;
    },
    // Owner draft preview: the draft's own prices, never charged.
    async requestBuildCoinPreview({
      buildId,
      operation,
      payload
    }: {
      buildId: number;
      operation: string;
      payload: unknown;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/coins/preview/${operation}`,
          payload,
          getBuildRequestConfig({ maxRetries: 0 })
        );
        return data;
      } catch (error) {
        throw toCardCraftRequestError(error, 'Could not complete the Coins preview.');
      }
    },
    // Twinkle.craft runtime calls (state, list, merge, item, journey,
    // rankings). Errors keep the server's code so the app can tell "someone
    // is discovering this pair" from "out of Energy".
    async requestBuildCraft({
      buildId,
      operation,
      payload,
      token
    }: {
      buildId: number;
      operation: string;
      payload: unknown;
      token: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/craft/${operation}`,
          payload,
          {
            ...getBuildRequestConfig({ maxRetries: 0 }),
            headers: { ...auth().headers, 'x-build-api-token': token }
          }
        );
        return data;
      } catch (error) {
        throw toCardCraftRequestError(error, 'Could not complete the crafting request.');
      }
    },
    // "Crafted into …" badges for up to 50 cards in one request.
    async loadCardCraftBadges(cardIds: number[]) {
      const ids = Array.from(
        new Set(
          cardIds.filter((id) => Number.isSafeInteger(id) && id > 0)
        )
      ).slice(0, 50);
      if (!ids.length) return [];
      const { data } = await request.get(`${URL}/build/card-crafts/cards`, {
        params: { ids: ids.join(',') }
      });
      return Array.isArray(data?.crafts) ? data.crafts : [];
    },
    async loadRewardEarnHub({
      period
    }: { period?: 'day' | 'week' | 'all' } = {}) {
      try {
        const { data } = await request.get(`${URL}/build/rewards/earn`, {
          // The Earn hub shares concurrent reads itself. A return/day-change
          // refresh must not collapse into a request from before that event.
          ...getBuildRequestConfig({ collapseKey: null }),
          params: period ? { period } : {}
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // What the Bounties shelf showed this member and what they played (the
    // recommender's signals). Best effort: never interrupts the page.
    async recordEarnImpressions({
      seen,
      played
    }: {
      seen?: Array<{ buildId: number; slot: string }>;
      played?: { buildId: number; slot: string } | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/rewards/earn/impressions`,
          { seen, played },
          auth()
        );
        return data;
      } catch {
        return null;
      }
    },
    async loadRewardEarnStandings({
      period,
      cursor
    }: {
      period: 'day' | 'week' | 'all';
      cursor: string;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/rewards/earn/standings`,
          {
            ...getBuildRequestConfig({ collapseKey: null }),
            params: { period, cursor }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadBuildWorkshopStatus({ persona }: { persona: 'zero' | 'ciel' }) {
      try {
        const { data } = await request.get(`${URL}/build/workshop/status`, {
          ...auth(),
          params: { persona }
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async cancelBuildWorkshopJob({ jobId }: { jobId: number }) {
      try {
        const { data } = await request.post(
          `${URL}/build/workshop/jobs/${jobId}/cancel`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async requestBuildProjectLimitIncrease({
      buildId,
      files,
      size
    }: {
      buildId: number;
      files: boolean;
      size: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-limit-request`,
          { files, size },
          auth()
        );
        return data;
      } catch (error) {
        return handleBuildCanonicalActionError(error);
      }
    },
    async requestBuildStorageLimitIncrease({
      buildId,
      requestedBytes
    }: {
      buildId?: number;
      requestedBytes: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/runtime-storage-limit-request`,
          { buildId, requestedBytes },
          auth()
        );
        return data;
      } catch (error) {
        return handleBuildCanonicalActionError(error);
      }
    },
    async reviewBuildProjectLimitRequest({
      requestId,
      approved
    }: {
      requestId: number;
      approved: boolean;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/build/project-limit-requests/${requestId}`,
          { approved },
          auth()
        );
        return data;
      } catch (error) {
        return handleBuildCanonicalActionError(error);
      }
    },
    async movieRequest(
      userId: number,
      path: string,
      method: 'get' | 'post' | 'put' = 'get',
      body?: unknown
    ) {
      const binding = bindRequestToRequiredAccount(auth, userId);
      const url = `${URL}/build/movies${path}`;
      const response =
        method === 'get'
          ? await request.get(url, binding.config)
          : await request[method](url, body, binding.config);
      binding.assertStillBound();
      return response.data;
    },

    async createBuild({
      title,
      description
    }: {
      title: string;
      description?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/create`,
          { title, description },
          auth()
        );
        if (data?.build?.id) {
          trackEvent('build_create', { build_id: Number(data.build.id) });
        }
        return data;
      } catch (error: any) {
        if (error?.response?.data?.aiUsagePolicy) {
          return Promise.reject({
            status: error.response.status,
            message: error.response.data.error || 'AI chat failed',
            code: error.response.data.code,
            aiUsagePolicy: error.response.data.aiUsagePolicy
          });
        }
        return handleError(error);
      }
    },

    async loadBuild(
      buildId: number,
      options?: {
        fromWriter?: boolean;
        collapseKey?: string | null;
        maxRetries?: number;
        totalTimeoutMs?: number;
      }
    ) {
      try {
        const qs = options?.fromWriter ? '?fromWriter=1' : '';
        const { data } = await request.get(
          `${URL}/build/${buildId}${qs}`,
          getBuildRequestConfig(options)
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildPublishedVersion(buildId: number) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/published-version`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // Lumine update notes (twinkle-api routes/updateNotes.ts).
    async loadBuildUpdateNoteState(
      buildId: number,
      surface?: 'release' | 'link' | 'chat'
    ) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/update-note${surface ? `?surface=${surface}` : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // The one-tap decision when Update is pressed: short, no retries, and it
    // rejects (the caller then updates in one tap) instead of handleError.
    async loadBuildUpdateNoteReleaseState(buildId: number) {
      const { data } = await request.get(
        `${URL}/build/${buildId}/update-note?surface=release`,
        {
          ...auth(),
          meta: {
            channel: 'ui' as const,
            totalTimeoutMs: UPDATE_NOTE_RELEASE_STATE_TIMEOUT_MS,
            maxRetries: 0
          }
        } as any
      );
      return data;
    },

    async saveBuildUpdateNotePreference({
      buildId,
      enabled,
      onlyIfUnset
    }: {
      buildId: number;
      enabled: boolean;
      // store only when the owner has no choice yet (first-time default)
      onlyIfUnset?: boolean;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/build/${buildId}/update-note/preference`,
          { enabled, ...(onlyIfUnset ? { onlyIfUnset: true } : {}) },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // Rejects instead of going through handleError: a failed draft is an
    // ordinary outcome the dialog shows, never a site error.
    async draftBuildUpdateNote(
      buildId: number,
      options?: { target?: 'live' }
    ) {
      const { data } = await request.post(
        `${URL}/build/${buildId}/update-note/draft`,
        options?.target ? { target: options.target } : {},
        auth()
      );
      return data;
    },

    async postBuildUpdateNote({
      buildId,
      artifactVersionId,
      content,
      draftId,
      source
    }: {
      buildId: number;
      artifactVersionId: number;
      content: string;
      draftId?: number | null;
      source: 'dialog' | 'link' | 'chat';
    }) {
      const { data } = await request.post(
        `${URL}/build/${buildId}/update-note`,
        { artifactVersionId, content, draftId, source },
        auth()
      );
      return data;
    },

    async skipBuildUpdateNote({
      buildId,
      draftId,
      dismissDialogDrafts
    }: {
      buildId: number;
      draftId?: number | null;
      // the dialog closed without a note: close its drafts, not a skip
      dismissDialogDrafts?: boolean;
    }) {
      const { data } = await request.post(
        `${URL}/build/${buildId}/update-note/skip`,
        { draftId, ...(dismissDialogDrafts ? { dismissDialogDrafts: true } : {}) },
        auth()
      );
      return data;
    },

    async loadBuildUpdateNoteForVersion({
      buildId,
      artifactVersionId
    }: {
      buildId: number;
      artifactVersionId: number;
    }) {
      const { data } = await request.get(
        `${URL}/build/${buildId}/update-note/version/${artifactVersionId}`
      );
      return data;
    },

    async recordBuildUpdateNoteWhatsNewTap(buildId: number) {
      try {
        await request.post(
          `${URL}/build/${buildId}/update-note/whats-new-tap`,
          {},
          auth()
        );
      } catch {
        // A counter only; never surfaces.
      }
    },

    // Counts-only telemetry: the open saved-workspace preview loaded a new
    // save by itself (auto) or from its "New version · Reload" pill.
    async recordBuildPreviewReload(buildId: number, kind: 'auto' | 'pill') {
      try {
        await request.post(
          `${URL}/build/${buildId}/preview-reloads`,
          { kind },
          auth()
        );
      } catch {
        // A counter only; never surfaces.
      }
    },

    async loadBuildForkHistory(
      buildId: number,
      options?: { fromWriter?: boolean }
    ) {
      try {
        const qs = options?.fromWriter ? '?fromWriter=1' : '';
        const { data } = await request.get(
          `${URL}/build/${buildId}/fork-history${qs}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildForkers(
      buildId: number,
      options?: {
        cursor?: { forkBuildId?: number; forkedAt?: number } | null;
        fromWriter?: boolean;
        limit?: number;
      }
    ) {
      try {
        const params = new URLSearchParams();
        if (options?.fromWriter) params.set('fromWriter', '1');
        if (options?.limit) params.set('limit', String(options.limit));
        if (options?.cursor?.forkBuildId) {
          params.set('cursorForkBuildId', String(options.cursor.forkBuildId));
        }
        if (options?.cursor?.forkedAt) {
          params.set('cursorForkedAt', String(options.cursor.forkedAt));
        }
        const qs = params.toString() ? `?${params.toString()}` : '';
        const { data } = await request.get(
          `${URL}/build/${buildId}/forkers${qs}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildTeamMembers(
      buildId: number,
      options?: {
        cursor?: { acceptedAt?: number; membershipId?: number } | null;
        fromWriter?: boolean;
        limit?: number;
      }
    ) {
      try {
        const params = new URLSearchParams();
        if (options?.fromWriter) params.set('fromWriter', '1');
        if (options?.limit) params.set('limit', String(options.limit));
        if (options?.cursor?.acceptedAt) {
          params.set('cursorAcceptedAt', String(options.cursor.acceptedAt));
        }
        if (options?.cursor?.membershipId) {
          params.set('cursorMembershipId', String(options.cursor.membershipId));
        }
        const qs = params.toString() ? `?${params.toString()}` : '';
        const { data } = await request.get(
          `${URL}/build/${buildId}/team-members${qs}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildBranch({
      buildId,
      branchNumber,
      options
    }: {
      buildId: number;
      branchNumber: number;
      options?: { fromWriter?: boolean };
    }) {
      try {
        const qs = options?.fromWriter ? '?fromWriter=1' : '';
        const { data } = await request.get(
          `${URL}/build/${buildId}/branches/${branchNumber}${qs}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildRuntimeUploads(options?: {
      cursor?: number | null;
      limit?: number;
      // 'build': sections per build (cursor pages builds); buildId: one
      // build's next files.
      groupBy?: 'build';
      perBuild?: number;
      buildId?: number;
    }) {
      try {
        const params: Record<string, any> = {};
        if (options?.groupBy === 'build') {
          params.groupBy = 'build';
        }
        for (const key of ['perBuild', 'buildId'] as const) {
          const value = Number(options?.[key]);
          if (Number.isFinite(value) && value > 0) {
            params[key] = Math.floor(value);
          }
        }
        if (
          Number.isFinite(Number(options?.cursor)) &&
          Number(options?.cursor) > 0
        ) {
          params.cursor = Math.floor(Number(options?.cursor));
        }
        if (
          Number.isFinite(Number(options?.limit)) &&
          Number(options?.limit) > 0
        ) {
          params.limit = Math.floor(Number(options?.limit));
        }
        const { data } = await request.get(`${URL}/build/runtime-files`, {
          ...auth(),
          params
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async deleteBuildRuntimeUpload(assetId: number, usageBuildId?: number) {
      try {
        const { data } = await request.delete(
          `${URL}/build/runtime-files/${assetId}`,
          { ...auth(), params: { usageBuildId } }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadRuntimeBuild(
      buildId: number,
      options?: {
        fromWriter?: boolean;
        runtimeSource?: BuildRuntimeSource;
        viewSource?: string;
        // 'external': this tab opened straight onto the app from an outside
        // link (Creator Reach; helpers/buildReach.ts)
        entrySource?: string;
      }
    ) {
      try {
        const params = new URLSearchParams();
        if (options?.fromWriter) {
          params.set('fromWriter', '1');
        }
        if (options?.viewSource) {
          params.set('viewSource', options.viewSource);
        }
        if (options?.entrySource) {
          params.set('entrySource', options.entrySource);
        }
        if (options?.runtimeSource === 'workspace') {
          params.set('runtimeSource', options.runtimeSource);
        }
        const queryString = params.toString();
        const qs = queryString ? `?${queryString}` : '';
        const { data } = await request.get(
          `${URL}/build/${buildId}/runtime${qs}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildInstanceRuntime(buildId: number) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/instance`,
          auth()
        );
        return { ok: true as const, data };
      } catch (error: any) {
        const status = Number(error?.response?.status || error?.status || 0);
        const serverReason = String(error?.response?.data?.reason || '').trim();
        if (
          status === 429 ||
          (status === 403 && serverReason === 'not_allowed')
        ) {
          return { ok: false as const, reason: 'not_allowed' as const };
        }
        if (status === 404 || status === 400 || serverReason === 'not_found') {
          return { ok: false as const, reason: 'not_found' as const };
        }
        return { ok: false as const, reason: 'cancelled' as const };
      }
    },

    async loadBuildAppMcpSession(buildId: number, sessionId: string) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/app-mcp/sessions/${sessionId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async connectBuildAppMcpRuntime({
      buildId,
      sessionId,
      connectionId,
      handlerNames
    }: {
      buildId: number;
      sessionId: string;
      connectionId: string;
      handlerNames: string[];
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/app-mcp/sessions/${sessionId}/connect`,
          { connectionId, handlerNames },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async pollBuildAppMcpCall({
      buildId,
      sessionId,
      connectionId,
      activeCallId
    }: {
      buildId: number;
      sessionId: string;
      connectionId: string;
      activeCallId?: string | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/app-mcp/sessions/${sessionId}/calls/next`,
          { connectionId, activeCallId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async completeBuildAppMcpCall({
      buildId,
      sessionId,
      callId,
      connectionId,
      result,
      error: callError
    }: {
      buildId: number;
      sessionId: string;
      callId: string;
      connectionId: string;
      result?: any;
      error?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/app-mcp/sessions/${sessionId}/calls/${callId}/complete`,
          { connectionId, result, error: callError },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // "Connect AI helper": a pairing code bound to this open tab's session.
    async createBuildAppMcpPairing({
      buildId,
      source,
      artifactVersionId
    }: {
      buildId: number;
      source: 'published' | 'workspace';
      artifactVersionId?: number | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/app-mcp/pairings`,
          { source, artifactVersionId: artifactVersionId || null },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async setBuildAppMcpAllowEdits({
      buildId,
      sessionId,
      allowEdits
    }: {
      buildId: number;
      sessionId: string;
      allowEdits: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/app-mcp/sessions/${sessionId}/permissions`,
          { allowEdits },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async closeBuildAppMcpSession({
      buildId,
      sessionId
    }: {
      buildId: number;
      sessionId: string;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/build/${buildId}/app-mcp/sessions/${sessionId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async updateBuildMetadata({
      buildId,
      title,
      description,
      thumbnailUrl
    }: {
      buildId: number;
      title?: string;
      description?: string | null;
      thumbnailUrl?: string | null;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/build/${buildId}`,
          { title, description, thumbnailUrl },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // Covers for the apps the desktop tab strip has tabs for, in one call.
    async loadBuildTabThumbnails(buildIds: string[]) {
      try {
        const { data } = await request.get(
          `${URL}/build/tab-thumbnails?ids=${buildIds.join(',')}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildThumbnailOptions(buildId: number) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/thumbnail-options`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async uploadBuildThumbnail({
      buildId,
      file
    }: {
      buildId: number;
      file: File;
    }) {
      try {
        const {
          data: { signedRequest, thumbnailUrl }
        } = await request.post(
          `${URL}/build/${buildId}/thumbnail`,
          {
            fileSize: file.size,
            contentType: file.type || 'image/jpeg'
          },
          auth()
        );
        await axios.put(signedRequest, file, {
          headers: {
            'Content-Type': file.type || 'image/jpeg'
          }
        });
        const { data } = await request.put(
          `${URL}/build/${buildId}`,
          { thumbnailUrl },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async captureBuildThumbnailPreview({
      buildId,
      previewPath
    }: {
      buildId: number;
      previewPath: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/thumbnail/capture-preview`,
          { previewPath },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async generateBuildThumbnail({
      buildId,
      model,
      quality,
      prompt,
      estimateOnly
    }: {
      buildId: number;
      model: string;
      quality?: string;
      prompt?: string;
      estimateOnly?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/thumbnail/generate`,
          {
            model,
            ...(quality ? { quality } : {}),
            ...(prompt ? { prompt } : {}),
            ...(estimateOnly ? { estimateOnly: true } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async deleteBuildChatMessage({
      buildId,
      messageId
    }: {
      buildId: number;
      messageId: number;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/build/${buildId}/chat/message/${messageId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async routeBuildChatUpload({
      buildId,
      inputRequestId,
      messageText,
      files,
      videoFrameReferences = false
    }: {
      buildId: number;
      inputRequestId?: string;
      messageText?: string;
      files: Array<{
        fileName: string;
        mimeType?: string | null;
        sizeBytes?: number | null;
      }>;
      videoFrameReferences?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/chat/upload-route`,
          {
            messageText,
            inputRequestId,
            files,
            videoFrameReferences,
            // This client reads `handling`, so a format refusal comes back
            // as data instead of an error.
            uploadHandling: true
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createBuildChatAssistantNote({
      buildId,
      text
    }: {
      buildId: number;
      text: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/chat/assistant-note`,
          { text },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createBuildChatUserNote({
      buildId,
      text
    }: {
      buildId: number;
      text: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/chat/user-note`,
          { text },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createBuildChatReferenceNote({
      buildId,
      inputRequestId,
      messageText,
      references,
      hidden
    }: {
      buildId: number;
      inputRequestId?: string;
      messageText?: string;
      references: Array<{
        fileName: string;
        url: string;
        mimeType?: string | null;
      }>;
      hidden?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/chat/reference-note`,
          {
            messageText,
            inputRequestId,
            references,
            hidden: Boolean(hidden)
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createBuildChatReferenceDocuments({
      buildId,
      inputRequestId,
      messageText,
      uploads
    }: {
      buildId: number;
      inputRequestId?: string;
      messageText?: string;
      uploads: Array<{
        url: string;
        fileName: string;
        mimeType?: string | null;
        sizeBytes?: number | null;
      }>;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/chat/reference-documents`,
          { messageText, uploads, inputRequestId },
          { ...auth(), timeout: 5 * 60 * 1000 }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildReferenceDocuments({ buildId }: { buildId: number }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/chat/reference-documents`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async deleteBuildReferenceDocument({
      buildId,
      documentId
    }: {
      buildId: number;
      documentId: number;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/build/${buildId}/chat/reference-documents/${documentId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async cleanupBuildChatReferenceUploads({
      buildId,
      uploads
    }: {
      buildId: number;
      uploads: Array<{
        filePath: string;
        storedFileName: string;
      }>;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/chat/reference-upload-cleanup`,
          { uploads },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildChatReferenceApps({
      buildId,
      search,
      cursor,
      limit = 20
    }: {
      buildId: number;
      search?: string;
      cursor?: string;
      limit?: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/chat/reference-apps`,
          {
            ...auth(),
            params: { search, cursor, limit }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async prepareBuildChatAppReferences({
      buildId,
      referenceBuildIds
    }: {
      buildId: number;
      referenceBuildIds: number[];
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/chat/reference-apps/prepare`,
          { referenceBuildIds },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadMyBuilds({ search }: { search?: string } = {}) {
      try {
        const params: Record<string, any> = {};
        if (search) {
          params.search = search;
        }
        const { data } = await request.get(`${URL}/build/list/mine`, {
          ...auth(),
          params
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadCollaboratingBuilds({
      limit = 20,
      cursor,
      search
    }: {
      limit?: number;
      cursor?: string;
      search?: string;
    } = {}) {
      try {
        const params: Record<string, any> = { limit };
        if (cursor) {
          params.cursor = cursor;
        }
        if (search) {
          params.search = search;
        }
        const { data } = await request.get(`${URL}/build/list/collaborating`, {
          ...auth(),
          params
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildActivity({
      cursor,
      kind = 'notifications',
      limit = 12,
      scope = 'mine'
    }: {
      cursor?: string;
      kind?: 'all' | 'notifications' | 'branch_updates';
      limit?: number;
      scope?: 'all' | 'mine' | 'collaborating' | 'favorites';
    } = {}) {
      try {
        const params: Record<string, any> = { kind, limit, scope };
        if (cursor) {
          params.cursor = cursor;
        }
        const { data } = await request.get(`${URL}/build/activity`, {
          ...auth(),
          params
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async updateBuildActivityViewed({
      lastViewedAllActivityAt,
      lastViewedAllActivitySourceRank,
      lastViewedAllActivitySortId
    }: {
      lastViewedAllActivityAt: number;
      lastViewedAllActivitySourceRank: number;
      lastViewedAllActivitySortId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/activity/viewed`,
          {
            lastViewedAllActivityAt,
            lastViewedAllActivitySourceRank,
            lastViewedAllActivitySortId
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadTodayTopViewedBuild() {
      try {
        const { data } = await request.get(
          `${URL}/build/today-top-viewed`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadRecentlyUsedBuilds({
      cursor,
      limit = 8
    }: {
      cursor?: string;
      limit?: number;
    } = {}) {
      try {
        const params: Record<string, any> = { limit };
        if (cursor) {
          params.cursor = cursor;
        }
        const { data } = await request.get(`${URL}/build/list/recently-used`, {
          ...auth(),
          params
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadFavoriteBuilds({
      cursor,
      limit = 8
    }: {
      cursor?: string;
      limit?: number;
    } = {}) {
      try {
        const params: Record<string, any> = { limit };
        if (cursor) {
          params.cursor = cursor;
        }
        const { data } = await request.get(`${URL}/build/list/favorites`, {
          ...auth(),
          params
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async updateBuildFavorite({
      buildId,
      favorited
    }: {
      buildId: number;
      favorited: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/favorite`,
          { favorited },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadMyPublicBuildsForPinning() {
      try {
        const { data } = await request.get(
          `${URL}/build/list/mine/public`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadUserBuilds({
      userId,
      limit = 20,
      lastId
    }: {
      userId: number;
      limit?: number;
      lastId?: number;
    }) {
      try {
        const params: Record<string, any> = { limit };
        if (lastId) params.lastId = lastId;
        const { data } = await request.get(`${URL}/build/user/${userId}`, {
          ...auth(),
          params
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildProjectFiles(
      buildId: number,
      options?: { fromWriter?: boolean }
    ) {
      try {
        const qs = options?.fromWriter ? '?fromWriter=1' : '';
        const { data } = await request.get(
          `${URL}/build/${buildId}/project-files${qs}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async updateBuildProjectFiles({
      buildId,
      files,
      createVersion,
      summary,
      baseFilesHash
    }: {
      buildId: number;
      files: Array<{ path: string; content: string }>;
      createVersion?: boolean;
      summary?: string;
      baseFilesHash?: string | null;
    }) {
      for (const file of files) {
        assertNoBuildSecret(file.path);
        assertNoBuildSecret(file.content, file.path);
      }
      try {
        const { data } = await request.put(
          `${URL}/build/${buildId}/project-files`,
          {
            files,
            createVersion,
            summary,
            ...(baseFilesHash ? { baseFilesHash } : {})
          },
          auth()
        );
        return data;
      } catch (error: any) {
        // handleError collapses rejections to { status, message }, which would
        // discard the stale-save payload callers need to resync. Preserve it
        // as a typed rejection instead (same pattern as the AI chat helper).
        if (error?.response?.data?.code === 'build_project_files_stale') {
          const staleData = error.response.data;
          return Promise.reject({
            status: error.response.status,
            code: staleData.code,
            message:
              staleData.error ||
              'This project changed since these files were loaded. Review the latest files before saving again.',
            currentFilesHash: staleData.currentFilesHash || null,
            currentProjectFiles: Array.isArray(staleData.currentProjectFiles)
              ? staleData.currentProjectFiles
              : null
          });
        }
        return handleError(error);
      }
    },

    async createBuildPreviewSession({
      buildId,
      sessionId,
      entryPath,
      codeSignature,
      files
    }: {
      buildId: number;
      sessionId?: string;
      entryPath?: string | null;
      codeSignature?: string | null;
      files: Array<{ path: string; content: string }>;
    }) {
      for (const file of files) {
        assertNoBuildSecret(file.path);
        assertNoBuildSecret(file.content, file.path);
      }
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/preview-session`,
          {
            sessionId,
            entryPath,
            codeSignature,
            files
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // The thumbnail capture host reports what the preview SDK observed while a
    // Lumine view_preview capture renders, so Lumine sees errors and layout
    // evidence beside the screenshot. Best effort: a failed report only
    // leaves the screenshot without that evidence.
    async reportLuminePreviewCaptureEvidence({
      buildId,
      captureId,
      evidence
    }: {
      buildId: number;
      captureId: string;
      evidence: {
        viewport: { mode: 'phone' | 'desktop'; width: number; height: number };
        observation: unknown;
      };
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/lumine-preview-capture/${captureId}/evidence`,
          { evidence },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildProjectFileChangeLogs(
      buildId: number,
      options?: { fromWriter?: boolean; limit?: number }
    ) {
      try {
        const queryParts: string[] = [];
        if (options?.fromWriter) {
          queryParts.push('fromWriter=1');
        }
        if (
          Number.isFinite(Number(options?.limit)) &&
          Number(options?.limit) > 0
        ) {
          queryParts.push(`limit=${Math.floor(Number(options?.limit))}`);
        }
        const qs = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
        const { data } = await request.get(
          `${URL}/build/${buildId}/project-file-change-logs${qs}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // Hosted Lumine MCP server: the consent page (/mcp/authorize) and the
    // Connected AI Apps list (/mcp/connections).
    async loadLumineMcpAuthorizationRequest(params: Record<string, string>) {
      try {
        const { data } = await request.get(
          `${URL}/mcp/oauth/authorize/request`,
          { params }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async approveLumineMcpAuthorization(params: Record<string, string>) {
      try {
        const { data } = await request.post(
          `${URL}/mcp/oauth/authorize/approve`,
          params,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async denyLumineMcpAuthorization(params: Record<string, string>) {
      try {
        const { data } = await request.post(
          `${URL}/mcp/oauth/authorize/deny`,
          params
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadLumineMcpConnections() {
      try {
        const { data } = await request.get(`${URL}/mcp/connections`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async revokeLumineMcpConnection(connectionId: number) {
      try {
        const { data } = await request.delete(
          `${URL}/mcp/connections/${connectionId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteBuild({
      buildId,
      confirmTitle
    }: {
      buildId: number;
      confirmTitle: string;
    }) {
      try {
        const { data } = await request.delete(`${URL}/build/${buildId}`, {
          ...auth(),
          data: { confirmTitle }
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async downloadBuildProjectArchive(buildId: number) {
      try {
        const response = await request.get(
          `${URL}/build/${buildId}/project-export`,
          {
            ...auth(),
            responseType: 'arraybuffer',
            timeout: 0,
            meta: {
              enforceTimeout: false,
              allowExtendedTimeout: true
            }
          }
        );
        return response.data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildAiPrompts() {
      try {
        const { data } = await request.get(`${URL}/build/ai-prompts`);
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async callBuildRuntimeAiChat({
      buildId,
      promptId,
      message,
      history,
      systemPrompt,
      webSearch,
      appMcpInvocation
    }: {
      buildId: number;
      promptId?: number;
      message: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      systemPrompt?: string;
      webSearch?: boolean;
      appMcpInvocation?: BuildAppMcpInvocationContext;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/runtime-ai-chat`,
          {
            promptId,
            message,
            history,
            systemPrompt,
            webSearch,
            ...appMcpInvocation
          },
          auth()
        );
        return data;
      } catch (error: any) {
        const response = error?.response;
        if (response?.data?.code || response?.data?.aiUsagePolicy) {
          return Promise.reject({
            status: response.status,
            message:
              response.data.error || response.data.message || 'AI chat failed',
            code: response.data.code,
            aiUsagePolicy: response.data.aiUsagePolicy
          });
        }
        return handleError(error);
      }
    },

    async callBuildRuntimeAiImage({
      buildId,
      prompt,
      previousImageId,
      previousResponseId,
      referenceImageB64,
      engine = 'openai',
      model,
      quality = 'high',
      requestId,
      appMcpInvocation
    }: {
      buildId: number;
      prompt: string;
      previousResponseId?: string;
      previousImageId?: string;
      referenceImageB64?: string;
      engine?: 'gemini' | 'openai';
      model?: OpenAiImageModel;
      quality?: AiImageQuality;
      requestId?: string;
      appMcpInvocation?: BuildAppMcpInvocationContext;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/runtime-ai-image`,
          {
            prompt,
            previousImageId,
            previousResponseId,
            referenceImageB64,
            engine,
            model,
            quality,
            requestId,
            ...appMcpInvocation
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
        const errorData = error?.response?.data;
        return {
          success: false,
          error:
            (typeof errorData?.error === 'string' && errorData.error) ||
            error?.message ||
            'Failed to generate image',
          reason: errorData?.reason,
          code: errorData?.code,
          reachedServer:
            !!String(requestId || '').trim() &&
            String(errorData?.requestId || '').trim() ===
              String(requestId || '').trim(),
          aiUsagePolicy: errorData?.aiUsagePolicy
        };
      }
    },

    async callBuildRuntimeAiAudio({ buildId, kind, payload, appMcpInvocation }: {
      buildId: number;
      kind: 'speech' | 'transcription';
      payload: { text?: string; voice?: string; style?: string; language?: string; audioBase64?: string; requestId: string };
      appMcpInvocation?: BuildAppMcpInvocationContext;
    }) {
      try {
        const { data } = await request.post(`${URL}/build/${buildId}/runtime-ai-${kind}`,
          { ...payload, ...appMcpInvocation }, { ...auth(), timeout: 150000 });
        return data;
      } catch (error: any) {
        const data = error?.response?.data;
        return { success: false, error: data?.error || error?.message || 'Audio request failed',
          code: data?.code, requestId: data?.requestId, status: error?.response?.status,
          reachedServer: Boolean(error?.response), aiUsagePolicy: data?.aiUsagePolicy };
      }
    },

    // Twinkle.ai.generateMusic: Lyria music saved to the viewer's Twinkle.files.
    // Idempotent by requestId: a retry returns the finished song, or
    // music_in_progress while it is still being made.
    async callBuildRuntimeAiMusic({
      buildId,
      prompt,
      length = 'full',
      instrumental = false,
      requestId,
      appMcpInvocation
    }: {
      buildId: number;
      prompt: string;
      length?: 'full' | 'clip';
      instrumental?: boolean;
      requestId: string;
      appMcpInvocation?: BuildAppMcpInvocationContext;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/runtime-ai-music`,
          { prompt, length, instrumental, requestId, ...appMcpInvocation },
          {
            ...auth(),
            timeout: 540000,
            meta: { allowExtendedTimeout: true, enforceTimeout: false }
          }
        );
        return data;
      } catch (error: any) {
        const errorData = error?.response?.data;
        return {
          success: false,
          reachedServer: Boolean(error?.response),
          status: error?.response?.status,
          error:
            (typeof errorData?.error === 'string' && errorData.error) ||
            error?.message ||
            'Music generation failed',
          code: errorData?.code,
          aiUsagePolicy: errorData?.aiUsagePolicy
        };
      }
    },

    async loadBuildRuntimeAiMusicEstimate({
      buildId,
      length = 'full'
    }: {
      buildId: number;
      length?: 'full' | 'clip';
    }) {
      const { data } = await request.post(
        `${URL}/build/${buildId}/runtime-ai-music/estimate`,
        { length },
        auth()
      );
      return data as {
        length: 'full' | 'clip';
        model: string;
        label: string;
        energyUnits: number;
        fullBatteryUnits: number;
      };
    },

    async loadBuildRuntimeAiImageStatus({
      buildId,
      prompt,
      previousImageId,
      previousResponseId,
      referenceImageB64,
      engine = 'openai',
      model,
      quality = 'high',
      requestId,
      requestFingerprint
    }: {
      buildId: number;
      prompt: string;
      previousResponseId?: string;
      previousImageId?: string;
      referenceImageB64?: string;
      engine?: 'gemini' | 'openai';
      model?: OpenAiImageModel;
      quality?: AiImageQuality;
      requestId: string;
      requestFingerprint?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/runtime-ai-image/status`,
          requestFingerprint
            ? { requestId, requestFingerprint, engine, model, quality }
            : {
                prompt,
                previousImageId,
                previousResponseId,
                referenceImageB64,
                engine,
                model,
                quality,
                requestId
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

    async callBuildRuntimeAiChatStream({
      buildId,
      promptId,
      message,
      history,
      systemPrompt,
      webSearch,
      appMcpInvocation,
      onEvent
    }: {
      buildId: number;
      promptId?: number;
      message: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      systemPrompt?: string;
      webSearch?: boolean;
      appMcpInvocation?: BuildAppMcpInvocationContext;
      onEvent?: (event: BuildRuntimeAiStreamEvent) => void;
    }) {
      try {
        const response = await fetch(
          `${URL}/build/${buildId}/runtime-ai-chat/stream`,
          {
            method: 'POST',
            headers: getFetchAuthHeaders({
              Accept: 'application/x-ndjson',
              'Content-Type': 'application/json'
            }),
            body: JSON.stringify({
              promptId,
              message,
              history,
              systemPrompt,
              webSearch,
              ...appMcpInvocation
            })
          }
        );
        if (!response.ok) {
          const errorPayload = await response.json().catch(() => null);
          const error: any = new Error(
            errorPayload?.error || 'AI chat stream failed'
          );
          if (errorPayload?.code) error.code = errorPayload.code;
          if (errorPayload?.aiUsagePolicy) {
            error.aiUsagePolicy = errorPayload.aiUsagePolicy;
          }
          throw error;
        }
        return await readBuildRuntimeAiStream({ response, onEvent });
      } catch (error: any) {
        if (error?.aiUsagePolicy || error?.code) {
          return Promise.reject(error);
        }
        return handleError(error);
      }
    },

    async callBuildRuntimeAiDecision({
      buildId,
      state,
      questions,
      images,
      runtimeRelease,
      appMcpInvocation,
      guest = false,
      guestSessionId
    }: {
      buildId: number;
      state: unknown;
      questions: Record<string, unknown>;
      // a guest on a published public app: the public decision route (no
      // account; counted per address on the server), never with images
      guest?: boolean;
      guestSessionId?: string;
      // Twinkle.ai.decide with images (preview): already serialized by the host
      images?: Record<string, unknown>;
      runtimeRelease?: { source: 'published' | 'workspace'; artifactVersionId: number | null };
      appMcpInvocation?: BuildAppMcpInvocationContext;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/${guest ? 'public-ai-decision' : 'runtime-ai-decision'}`,
          guest
            ? { state, questions, guestSessionId, runtimeRelease }
            : { state, questions, ...(images ? { images } : {}), runtimeRelease, ...appMcpInvocation },
          guest ? undefined : auth()
        );
        return data;
      } catch (error: any) {
        const response = error?.response;
        const status = Number(response?.status || 0);
        if (
          !response ||
          status === 401 ||
          status === 426 ||
          status === 301 ||
          response?.data?.code === 'client_refresh_required'
        ) {
          try {
            await handleError(error);
          } catch {
            // Host-level side effects (401/426/301) ran; normalize below.
          }
        }
        return Promise.reject(normalizeBuildRuntimeAiDecisionError(error));
      }
    },

    async callBuildRuntimeAiObject({
      buildId,
      prompt,
      expectedStructure,
      images,
      thinkingMode,
      mode,
      model,
      instructions,
      systemPrompt,
      webSearch,
      appMcpInvocation,
      onEvent
    }: {
      buildId: number;
      prompt: string;
      expectedStructure: Record<string, unknown>;
      // reference image URLs (Twinkle-hosted uploads; the API checks them)
      images?: string[];
      thinkingMode?: 'low' | 'medium' | 'mid' | 'high';
      mode?: 'low' | 'medium' | 'mid' | 'high';
      model?:
        | 'claude-sonnet-5-6'
        | 'claude-opus-5-6'
        | 'gpt-6.1-sol'
        | 'claude-sonnet-5-5'
        | 'claude-opus-5-5';
      instructions?: string;
      systemPrompt?: string;
      webSearch?: boolean;
      appMcpInvocation?: BuildAppMcpInvocationContext;
      onEvent?: (event: BuildRuntimeAiStreamEvent) => void;
    }) {
      try {
        if (onEvent) {
          const response = await fetch(
            `${URL}/build/${buildId}/runtime-ai-object/stream`,
            {
              method: 'POST',
              headers: getFetchAuthHeaders({
                Accept: 'application/x-ndjson',
                'Content-Type': 'application/json'
              }),
              body: JSON.stringify({
                prompt,
                expectedStructure,
                images,
                thinkingMode,
                mode,
                model,
                instructions,
                systemPrompt,
                webSearch,
                ...appMcpInvocation
              })
            }
          );
          if (!response.ok) {
            const errorPayload = await response.json().catch(() => null);
            const error: any = new Error(
              errorPayload?.error || 'Object generation stream failed'
            );
            if (errorPayload?.code) error.code = errorPayload.code;
            if (errorPayload?.aiUsagePolicy) {
              error.aiUsagePolicy = errorPayload.aiUsagePolicy;
            }
            throw error;
          }
          return await readBuildRuntimeAiStream({ response, onEvent });
        }

        const { data } = await request.post(
          `${URL}/build/${buildId}/runtime-ai-object`,
          {
            prompt,
            expectedStructure,
            images,
            thinkingMode,
            mode,
            model,
            instructions,
            systemPrompt,
            webSearch,
            ...appMcpInvocation
          },
          auth()
        );
        return data;
      } catch (error: any) {
        if (error?.aiUsagePolicy || (error?.code && !error?.response)) {
          return Promise.reject(error);
        }
        const response = error?.response;
        if (response?.data?.code || response?.data?.aiUsagePolicy) {
          return Promise.reject({
            status: response.status,
            message:
              response.data.error ||
              response.data.message ||
              'Object generation failed',
            code: response.data.code,
            aiUsagePolicy: response.data.aiUsagePolicy
          });
        }
        return handleError(error);
      }
    },

    async getBuildTwinkleNews({ buildId }: { buildId: number }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/news/current`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async listBuildTwinkleNewsEditions({
      buildId,
      limit,
      cursor
    }: {
      buildId: number;
      limit?: number;
      cursor?: number | string | null;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/news/editions`,
          {
            ...auth(),
            params: {
              ...(limit != null ? { limit } : {}),
              ...(cursor != null ? { cursor } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async requestBuildSpotlight({
      buildId,
      operation,
      payload,
      runtimeGrant
    }: {
      buildId: number;
      operation: 'publish' | 'engage';
      payload: unknown;
      runtimeGrant: string;
    }) {
      const config = getBuildRequestConfig({ maxRetries: 0 });
      const { data } = await request.post(
        `${URL}/build/${buildId}/spotlight/${operation}`,
        payload,
        {
          ...config,
          headers: { ...config.headers, 'x-build-reward-runtime': runtimeGrant }
        }
      );
      return data;
    },

    // Twinkle.feed.listHome reads the public Home feed as a signed-out visitor.
    async listBuildHomeFeed({
      buildId,
      limit,
      cursor
    }: {
      buildId: number;
      limit?: number;
      cursor?: string | null;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/feed/home`,
          {
            params: {
              ...(limit != null ? { limit } : {}),
              ...(cursor != null && cursor !== '' ? { cursor } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // Twinkle.xp: the signed-in member's own XP (twinkle-api
    // controllers/build/routes/xp.ts decides who that is). Always resolves
    // with { ok: true, ... } or the documented { ok: false, reason }.
    async getBuildXpMine({ buildId, days }: { buildId: number; days?: number }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/xp/mine`, {
          // No retries: a throttled or failed read answers the app at once.
          ...getBuildRequestConfig({ maxRetries: 0 }),
          params: { ...(days != null ? { days } : {}) }
        });
        return xpSdkResultFromData(data);
      } catch (error) {
        return xpSdkResultFromError(error);
      }
    },

    async getBuildXpSprintProgress({
      buildId,
      since,
      until
    }: {
      buildId: number;
      since?: number | string;
      until?: number | string;
    }) {
      try {
        const { data } = await request.get(`${URL}/build/${buildId}/xp/sprint`, {
          // No retries: a throttled or failed read answers the app at once.
          ...getBuildRequestConfig({ maxRetries: 0 }),
          params: {
            ...(since != null ? { since } : {}),
            ...(until != null ? { until } : {})
          }
        });
        return xpSdkResultFromData(data);
      } catch (error) {
        return xpSdkResultFromError(error);
      }
    },

    async getBuildTwinkleNewsEdition({
      buildId,
      dayIndex,
      revisionNumber
    }: {
      buildId: number;
      dayIndex: number;
      revisionNumber?: number | null;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/news/editions/${dayIndex}`,
          {
            ...auth(),
            params: {
              ...(revisionNumber != null ? { revision: revisionNumber } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async generateBuildTwinkleNews({
      buildId,
      refresh = false,
      appMcpInvocation
    }: {
      buildId: number;
      refresh?: boolean;
      appMcpInvocation?: BuildAppMcpInvocationContext;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/news/generate`,
          { refresh, ...appMcpInvocation },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async callBuildRuntimeCharacterChat({
      buildId,
      character,
      thinkingMode,
      message,
      history,
      roomContext,
      scene,
      systemPrompt,
      instructions,
      includeWebsiteContext,
      webSearch,
      appMcpInvocation
    }: {
      buildId: number;
      character: 'zero' | 'ciel';
      thinkingMode?: 'low' | 'medium' | 'high';
      message: string;
      history?: Array<{
        role: 'user' | 'assistant';
        content: string;
        speaker?: string;
      }>;
      roomContext?: unknown;
      scene?: unknown;
      systemPrompt?: string;
      instructions?: string;
      includeWebsiteContext?: boolean;
      webSearch?: boolean;
      appMcpInvocation?: BuildAppMcpInvocationContext;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/runtime-character-chat`,
          {
            character,
            thinkingMode,
            message,
            history,
            roomContext,
            scene,
            systemPrompt,
            instructions,
            includeWebsiteContext,
            webSearch,
            ...appMcpInvocation
          },
          auth()
        );
        return data;
      } catch (error: any) {
        const response = error?.response;
        if (response?.data?.code || response?.data?.aiUsagePolicy) {
          return Promise.reject({
            status: response.status,
            message:
              response.data.error ||
              response.data.message ||
              'Character chat failed',
            code: response.data.code,
            aiUsagePolicy: response.data.aiUsagePolicy
          });
        }
        return handleError(error);
      }
    },

    async callBuildRuntimeCharacterChatStream({
      buildId,
      character,
      thinkingMode,
      message,
      history,
      roomContext,
      scene,
      systemPrompt,
      instructions,
      includeWebsiteContext,
      webSearch,
      appMcpInvocation,
      onEvent
    }: {
      buildId: number;
      character: 'zero' | 'ciel';
      thinkingMode?: 'low' | 'medium' | 'high';
      message: string;
      history?: Array<{
        role: 'user' | 'assistant';
        content: string;
        speaker?: string;
      }>;
      roomContext?: unknown;
      scene?: unknown;
      systemPrompt?: string;
      instructions?: string;
      includeWebsiteContext?: boolean;
      webSearch?: boolean;
      appMcpInvocation?: BuildAppMcpInvocationContext;
      onEvent?: (event: BuildRuntimeAiStreamEvent) => void;
    }) {
      try {
        const response = await fetch(
          `${URL}/build/${buildId}/runtime-character-chat/stream`,
          {
            method: 'POST',
            headers: getFetchAuthHeaders({
              Accept: 'application/x-ndjson',
              'Content-Type': 'application/json'
            }),
            body: JSON.stringify({
              character,
              thinkingMode,
              message,
              history,
              roomContext,
              scene,
              systemPrompt,
              instructions,
              includeWebsiteContext,
              webSearch,
              ...appMcpInvocation
            })
          }
        );
        if (!response.ok) {
          const errorPayload = await response.json().catch(() => null);
          const error: any = new Error(
            errorPayload?.error || 'Character chat stream failed'
          );
          if (errorPayload?.code) error.code = errorPayload.code;
          if (errorPayload?.aiUsagePolicy) {
            error.aiUsagePolicy = errorPayload.aiUsagePolicy;
          }
          throw error;
        }
        return await readBuildRuntimeAiStream({ response, onEvent });
      } catch (error: any) {
        if (error?.aiUsagePolicy || error?.code) {
          return Promise.reject(error);
        }
        return handleError(error);
      }
    },

    async listBuildArtifacts(buildId: number) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/artifacts`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async listBuildArtifactVersions({
      buildId,
      artifactId,
      limit
    }: {
      buildId: number;
      artifactId: number;
      limit?: number;
    }) {
      try {
        const params = limit ? { limit } : undefined;
        const { data } = await request.get(
          `${URL}/build/${buildId}/artifacts/${artifactId}/versions`,
          {
            ...auth(),
            params
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildArtifactVersionFiles({
      buildId,
      artifactId,
      versionId
    }: {
      buildId: number;
      artifactId: number;
      versionId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/artifacts/${artifactId}/versions/${versionId}/files`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async restoreBuildArtifactVersion({
      buildId,
      artifactId,
      versionId
    }: {
      buildId: number;
      artifactId: number;
      versionId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/artifacts/${artifactId}/restore`,
          { versionId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async publishBuild({
      buildId,
      thumbnailUrl
    }: {
      buildId: number;
      thumbnailUrl?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/publish`,
          { thumbnailUrl },
          auth()
        );
        trackEvent('build_publish', { build_id: Number(buildId) });
        return data;
      } catch (error: any) {
        if (
          error?.response &&
          error.response.status !== 401 &&
          error.response.status !== 301
        ) {
          const responseData = error.response.data || {};
          const nextError: any = new Error(
            responseData.error ||
              responseData.message ||
              error.message ||
              'Unable to publish Build'
          );
          nextError.status = error.response.status;
          nextError.response = error.response;
          if (responseData.code) {
            nextError.code = responseData.code;
          }
          if (responseData.releaseStatus) {
            nextError.releaseStatus = responseData.releaseStatus;
          }
          if (Array.isArray(responseData.conflictMarkerPaths)) {
            nextError.conflictMarkerPaths = responseData.conflictMarkerPaths;
          }
          if (responseData.mergingContributionBuildId) {
            nextError.mergingContributionBuildId =
              responseData.mergingContributionBuildId;
          }
          return Promise.reject(nextError);
        }
        return handleError(error);
      }
    },

    async unpublishBuild(buildId: number) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/unpublish`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async purchaseBuildGenerationReset(buildId: number) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/purchase-generation-reset`,
          {},
          auth()
        );
        trackCoinSpend('build_generation_reset', Number(data?.costCharged) || null);
        return data;
      } catch (error: any) {
        if (
          error?.response &&
          error.response.status !== 401 &&
          error.response.status !== 301
        ) {
          const nextError: any = new Error(
            error.response.data?.error ||
              error.response.data?.message ||
              error.message ||
              'Failed to recharge AI Energy'
          );
          nextError.status = error.response.status;
          if (error.response.data?.code) {
            nextError.code = error.response.data.code;
          }
          if (typeof error.response.data?.requiredCoins === 'number') {
            nextError.requiredCoins = error.response.data.requiredCoins;
          }
          if (typeof error.response.data?.currentCoins === 'number') {
            nextError.currentCoins = error.response.data.currentCoins;
          }
          if (error.response.data?.requestLimits) {
            nextError.requestLimits = error.response.data.requestLimits;
          }
          return Promise.reject(nextError);
        }
        return handleError(error);
      }
    },

    async loadPublicBuilds({
      sort = 'recent',
      scope = 'all',
      excludeMine = false,
      limit = 20,
      lastId,
      cursor,
      search,
      owner
    }: {
      sort?: 'recent' | 'popular' | 'forks';
      scope?: 'all' | 'open_source';
      excludeMine?: boolean;
      limit?: number;
      lastId?: number;
      cursor?: string;
      search?: string;
      owner?: string;
    } = {}) {
      try {
        const params: Record<string, any> = { sort, scope, limit };
        if (sort === 'popular' || sort === 'forks') {
          params.leaderboardOrderVersion =
            PUBLIC_BUILD_LEADERBOARD_ORDER_VERSION;
        }
        if (excludeMine) {
          params.excludeMine = 1;
        }
        if (search) {
          params.search = search;
        }
        if (owner) {
          params.owner = owner;
        }
        if (cursor) {
          params.cursor = cursor;
        } else if (lastId) {
          params.lastId = lastId;
        }
        const { data } = cursor
          ? await request.post(`${URL}/build/public/list`, params, auth())
          : await request.get(`${URL}/build/public/list`, {
              ...auth(),
              params
            });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async generateBuildTags({
      buildId,
      mode
    }: {
      buildId: number;
      mode: 'add' | 'refresh';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/tags/generate`,
          { mode },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async forkBuild(buildId: number) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/fork`,
          {},
          auth()
        );
        if (data?.build?.id) {
          trackEvent('build_fork', {
            source_build_id: Number(buildId),
            build_id: Number(data.build.id)
          });
        }
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async setBuildCeo({ buildId, userId }: { buildId: number; userId: number }) {
      try {
        const { data } = await request.put(
          `${URL}/build/${buildId}/ceo`,
          { userId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async endBuildCeo({ buildId, userId }: { buildId: number; userId: number }) {
      try {
        const { data } = await request.delete(
          `${URL}/build/${buildId}/ceo?userId=${userId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildGiftChoices(buildId: number) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/gift-choices`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async updateBuildCollaboration({
      buildId,
      collaborationMode,
      teamJoinPolicy,
      lumineFixReviewRequired
    }: {
      buildId: number;
      collaborationMode?: 'private' | 'contribution' | 'open_source';
      teamJoinPolicy?: TeamJoinPolicy;
      lumineFixReviewRequired?: boolean;
    }) {
      try {
        const { data } = await request.patch(
          `${URL}/build/${buildId}/collaboration`,
          {
            collaborationMode,
            teamJoinPolicy,
            ...(lumineFixReviewRequired === undefined
              ? {}
              : { lumineFixReviewRequired })
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async updateBuildLumineChatVisibility({
      buildId,
      visibility
    }: {
      buildId: number;
      visibility: 'private' | 'collaborators';
    }) {
      try {
        const { data } = await request.patch(
          `${URL}/build/${buildId}/lumine-chat-visibility`,
          { visibility },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async updateBuildLumineModelPreference({
      buildId,
      model,
      reasoningEffort
    }: {
      buildId: number;
      model: string;
      reasoningEffort: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/build/${buildId}/lumine-model-preference`,
          { model, reasoningEffort },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildLumineChatHistory(buildId: number) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/lumine-chat-history`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildContributors(
      buildId: number,
      // collapseKey null: a reload after a change never shares the reply of a
      // request sent before it
      options?: { collapseKey?: string | null }
    ) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/contributors`,
          getBuildRequestConfig(options)
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildContributionMembership({
      buildId,
      userId
    }: {
      buildId: number;
      userId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/contributors/${userId}/membership`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async inviteBuildContributor({
      buildId,
      userId
    }: {
      buildId: number;
      userId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributors`,
          { userId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async revokeBuildContributor({
      buildId,
      userId
    }: {
      buildId: number;
      userId: number;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/build/${buildId}/contributors/${userId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async acceptBuildContributorInvite({
      buildId,
      inviteId,
      expectedViewerId
    }: {
      buildId: number;
      inviteId: number;
      expectedViewerId?: number;
    }) {
      const binding = bindRequestToAccount(auth, expectedViewerId);
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributor-invites/${inviteId}/accept`,
          {},
          binding.config
        );
        binding.assertStillBound();
        return data;
      } catch (error) {
        return handleBuildCanonicalActionError(error);
      }
    },

    async declineBuildContributorInvite({
      buildId,
      inviteId,
      expectedViewerId
    }: {
      buildId: number;
      inviteId: number;
      expectedViewerId?: number;
    }) {
      const binding = bindRequestToAccount(auth, expectedViewerId);
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributor-invites/${inviteId}/decline`,
          {},
          binding.config
        );
        binding.assertStillBound();
        return data;
      } catch (error) {
        return handleBuildCanonicalActionError(error);
      }
    },

    async leaveBuildTeam({
      buildId,
      expectedViewerId
    }: { buildId: number; expectedViewerId: number }) {
      const binding = bindRequestToRequiredAccount(auth, expectedViewerId);
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/team-members/leave`,
          {},
          binding.config
        );
        binding.assertStillBound();
        return data;
      } catch (error) {
        return handleBuildCanonicalActionError(error);
      }
    },

    async loadMyBuildCollaborationRequest(buildId: number) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/collaboration-requests/mine`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createBuildCollaborationRequest({
      buildId,
      expectedViewerId,
      ...intent
    }: { buildId: number; expectedViewerId: number } & (
      | { joinMode: 'invite_only'; expectedOwnerUserId: number; message: string }
      | { joinMode: 'open_team'; expectedOwnerUserId: number }
    )) {
      const binding = bindRequestToRequiredAccount(auth, expectedViewerId);
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/collaboration-requests`,
          intent,
          binding.config
        );
        binding.assertStillBound();
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildCollaborationRequests({
      buildId,
      hidden = false
    }: {
      buildId: number;
      hidden?: boolean;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/collaboration-requests`,
          {
            ...auth(),
            params: hidden ? { hidden: 1 } : undefined
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async acceptBuildCollaborationRequest({
      buildId,
      requestId
    }: {
      buildId: number;
      requestId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/collaboration-requests/${requestId}/accept`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleBuildCanonicalActionError(error);
      }
    },

    async rejectBuildCollaborationRequest({
      buildId,
      requestId
    }: {
      buildId: number;
      requestId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/collaboration-requests/${requestId}/reject`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleBuildCanonicalActionError(error);
      }
    },

    async hideBuildCollaborationRequest({
      buildId,
      requestId
    }: {
      buildId: number;
      requestId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/collaboration-requests/${requestId}/hide`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async cancelBuildCollaborationRequest({
      buildId,
      requestId
    }: {
      buildId: number;
      requestId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/collaboration-requests/${requestId}/cancel`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createBuildContributionFork(input: {
      buildId: number;
      name: string;
    }) {
      const buildId = input.buildId;
      const name = input.name;
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/fork`,
          { name },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async ensureDefaultBuildContributionBranch(buildId: number) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/default-branch`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildContributions(buildId: number) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/contributions`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildContribution({
      buildId,
      contributionBuildId,
      mainStatusOnly,
      collapseKey,
      maxRetries,
      totalTimeoutMs
    }: {
      buildId: number;
      contributionBuildId: number;
      mainStatusOnly?: boolean;
      collapseKey?: string | null;
      maxRetries?: number;
      totalTimeoutMs?: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}`,
          {
            ...getBuildRequestConfig({ collapseKey, maxRetries, totalTimeoutMs }),
            ...(mainStatusOnly ? { params: { mainStatusOnly: 1 } } : {})
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async resetBuildContributionToMain({
      buildId,
      contributionBuildId,
      assetTransferOperationId
    }: {
      buildId: number;
      contributionBuildId: number;
      assetTransferOperationId?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/reset-to-main`,
          {
            ...(assetTransferOperationId ? { assetTransferOperationId } : {})
          },
          getBuildRequestConfig({
            maxRetries: 0,
            totalTimeoutMs: BRANCH_MAIN_SYNC_TOTAL_TIMEOUT_MS
          })
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async updateBuildContributionFromMain({
      buildId,
      contributionBuildId,
      fromBranchChat,
      assetTransferOperationId,
      projectFiles,
      baseFilesHash,
      stopActiveRun
    }: {
      buildId: number;
      contributionBuildId: number;
      fromBranchChat?: boolean;
      assetTransferOperationId?: string;
      projectFiles?: Array<{ path: string; content?: string }>;
      baseFilesHash?: string | null;
      // The member chose "Stop Lumine and update now".
      stopActiveRun?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/update-from-main`,
          {
            ...(fromBranchChat ? { fromBranchChat: true } : {}),
            ...(projectFiles ? { projectFiles, baseFilesHash } : {}),
            ...(stopActiveRun ? { stopActiveRun: true } : {}),
            ...(assetTransferOperationId ? { assetTransferOperationId } : {})
          },
          getBuildRequestConfig({
            maxRetries: 0,
            totalTimeoutMs: BRANCH_MAIN_SYNC_TOTAL_TIMEOUT_MS
          })
        );
        return data;
      } catch (error: any) {
        if (
          error?.response?.data?.code ===
          'build_contribution_conflict_markers_remaining'
        ) {
          return error.response.data;
        }
        return handleError(error);
      }
    },

    async loadBuildContributionMergeIntoMyBranch({
      buildId,
      contributionBuildId,
      targetContributionBuildId
    }: {
      buildId: number;
      contributionBuildId: number;
      targetContributionBuildId?: number | null;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/merge-into-my-branch`,
          {
            ...auth(),
            params: targetContributionBuildId
              ? { targetContributionBuildId }
              : undefined
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async mergeBuildContributionIntoMyBranch({
      buildId,
      contributionBuildId,
      assetTransferOperationId,
      targetContributionBuildId
    }: {
      buildId: number;
      contributionBuildId: number;
      assetTransferOperationId?: string;
      targetContributionBuildId?: number | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/merge-into-my-branch`,
          {
            ...(targetContributionBuildId ? { targetContributionBuildId } : {}),
            ...(assetTransferOperationId ? { assetTransferOperationId } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async mergeBuildContribution({
      buildId,
      contributionBuildId,
      assetTransferOperationId,
      filePaths,
      projectFiles,
      rootProjectFiles
    }: {
      buildId: number;
      contributionBuildId: number;
      assetTransferOperationId?: string;
      filePaths?: string[];
      projectFiles?: Array<{ path: string; content?: string }>;
      rootProjectFiles?: Array<{ path: string; content?: string }>;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/merge`,
          {
            filePaths,
            ...(assetTransferOperationId ? { assetTransferOperationId } : {}),
            ...(projectFiles ? { projectFiles } : {}),
            ...(rootProjectFiles ? { rootProjectFiles } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadContributionSubmissionTarget({
      buildId,
      contributionBuildId
    }: {
      buildId: number;
      contributionBuildId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/submission-target`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async checkBuildSuggestion({
      buildId,
      contributionBuildId,
      note
    }: {
      buildId: number;
      contributionBuildId: number;
      note: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/suggestion-check`,
          { note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // Lumine switches the listed things on the branch to the creator's version.
    async useCreatorVersionOnBranch({
      buildId,
      contributionBuildId,
      note,
      checkKey
    }: {
      buildId: number;
      contributionBuildId: number;
      note: string;
      checkKey: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/use-creator-version`,
          { note, checkKey },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // choices: 'mine' or 'theirs' for each listed change. Left out, the first
    // answers stand (covering the energy, or trying again).
    async acceptBuildSuggestion({
      buildId,
      contributionBuildId,
      suggestionMessageId,
      choices,
      payer
    }: {
      buildId: number;
      contributionBuildId: number;
      suggestionMessageId: number;
      choices?: Array<'mine' | 'theirs'>;
      payer: 'branch_owner' | 'creator';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/accept-suggestion`,
          { suggestionMessageId, choices, payer },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // How the switch of that list went: 'done', or null once it isn't known.
    async loadCreatorVersionSwitch({
      buildId,
      contributionBuildId,
      checkKey
    }: {
      buildId: number;
      contributionBuildId: number;
      checkKey: string;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/use-creator-version?checkKey=${encodeURIComponent(checkKey)}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // A suggestion card as it is now, in case a live update was missed.
    async loadBuildSuggestionCard({
      buildId,
      contributionBuildId,
      messageId
    }: {
      buildId: number;
      contributionBuildId: number;
      messageId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/suggestion-card?messageId=${messageId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async openBuildSuggestionPlay({
      buildId,
      contributionBuildId,
      suggestionMessageId
    }: {
      buildId: number;
      contributionBuildId: number;
      // Left out: the author's own branch as it is now.
      suggestionMessageId?: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/play-suggestion`,
          { suggestionMessageId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async notifyBuildOwnerOfContribution({
      buildId,
      contributionBuildId,
      note,
      team,
      delivery,
      clientRequestId,
      agreedCheckKey
    }: {
      buildId: number;
      contributionBuildId: number;
      note: string;
      team?: { channelId: number; bindingId: number };
      delivery?: 'auto';
      clientRequestId?: string;
      // The list of changes to the creator's work that the sender agreed to.
      agreedCheckKey?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/notify-owner`,
          { note, team, delivery, clientRequestId, agreedCheckKey },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async suggestBuildThumbnailToOwner({
      buildId,
      contributionBuildId
    }: {
      buildId: number;
      contributionBuildId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/suggest-thumbnail`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async adoptBuildThumbnailSuggestion({
      buildId,
      contributionBuildId,
      suggestionMessageId,
      thumbnailUrl
    }: {
      buildId: number;
      contributionBuildId: number;
      suggestionMessageId: number;
      thumbnailUrl?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/adopt-thumbnail`,
          { suggestionMessageId, thumbnailUrl },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async suggestBuildTitleToOwner({
      buildId,
      contributionBuildId,
      title,
      note
    }: {
      buildId: number;
      contributionBuildId: number;
      title: string;
      note?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/suggest-title`,
          { title, note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async adoptBuildTitleSuggestion({
      buildId,
      contributionBuildId,
      suggestionMessageId
    }: {
      buildId: number;
      contributionBuildId: number;
      suggestionMessageId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/adopt-title`,
          { suggestionMessageId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async declineBuildOwnerSuggestion({
      buildId,
      contributionBuildId,
      suggestionMessageId
    }: {
      buildId: number;
      contributionBuildId: number;
      suggestionMessageId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/decline-suggestion`,
          { suggestionMessageId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async replaceMainWithBuildContribution({
      buildId,
      contributionBuildId,
      assetTransferOperationId,
      projectFiles,
      rootProjectFiles
    }: {
      buildId: number;
      contributionBuildId: number;
      assetTransferOperationId?: string;
      projectFiles?: Array<{ path: string; content?: string }>;
      rootProjectFiles?: Array<{ path: string; content?: string }>;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/replace-main`,
          {
            ...(assetTransferOperationId ? { assetTransferOperationId } : {}),
            ...(projectFiles ? { projectFiles } : {}),
            ...(rootProjectFiles ? { rootProjectFiles } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildContributionLumineFix({
      buildId,
      contributionBuildId,
      stateOnly = false
    }: {
      buildId: number;
      contributionBuildId: number;
      stateOnly?: boolean;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/lumine-fix`,
          {
            ...auth(),
            ...(stateOnly ? { params: { stateOnly: 1 } } : {})
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildProjectLumineFix({
      buildId,
      stateOnly = false
    }: {
      buildId: number;
      stateOnly?: boolean;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/lumine-fix`,
          {
            ...auth(),
            ...(stateOnly ? { params: { stateOnly: 1 } } : {})
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async sponsorBuildProjectLumineFix({
      buildId,
      model,
      reasoningEffort
    }: {
      buildId: number;
      model?: string;
      reasoningEffort?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/lumine-fix`,
          { model, reasoningEffort },
          auth()
        );
        return data;
      } catch (error) {
        return handleBuildCanonicalActionError(error);
      }
    },

    async sponsorBuildContributionLumineFix({
      buildId,
      contributionBuildId,
      model,
      reasoningEffort
    }: {
      buildId: number;
      contributionBuildId: number;
      model?: string;
      reasoningEffort?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/lumine-fix`,
          { model, reasoningEffort },
          auth()
        );
        return data;
      } catch (error) {
        return handleBuildCanonicalActionError(error);
      }
    },

    async applyBuildContributionLumineFix({
      buildId,
      contributionBuildId
    }: {
      buildId: number;
      contributionBuildId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/lumine-fix/apply`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleBuildCanonicalActionError(error);
      }
    },

    async replaceBuildContributionIntoMyBranch({
      buildId,
      contributionBuildId,
      assetTransferOperationId,
      targetContributionBuildId
    }: {
      buildId: number;
      contributionBuildId: number;
      assetTransferOperationId?: string;
      targetContributionBuildId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/replace-my-branch`,
          {
            targetContributionBuildId,
            ...(assetTransferOperationId ? { assetTransferOperationId } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async completeBuildContributionMerge({
      buildId,
      contributionBuildId
    }: {
      buildId: number;
      contributionBuildId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contributions/${contributionBuildId}/complete-merge`,
          {},
          auth()
        );
        return data;
      } catch (error: any) {
        if (
          error?.response?.data?.code ===
          'build_contribution_conflict_markers_remaining'
        ) {
          return error.response.data;
        }
        return handleError(error);
      }
    },

    async loadBuildContributionForumThreads({
      buildId,
      contributionBuildId,
      scope
    }: {
      buildId: number;
      contributionBuildId?: number | null;
      scope?: 'all';
    }) {
      try {
        const params = {
          ...(contributionBuildId ? { contributionBuildId } : {}),
          ...(scope === 'all' ? { scope: 'all' } : {})
        };
        const { data } = await request.get(
          `${URL}/build/${buildId}/contribution-forum-threads`,
          {
            ...auth(),
            params: Object.keys(params).length > 0 ? params : undefined
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async markBuildContributionForumViewed({
      buildId,
      contributionBuildId,
      forumActivityPosition,
      scope
    }: {
      buildId: number;
      contributionBuildId?: number | null;
      forumActivityPosition: {
        activitySeq: number;
      };
      scope?: 'all';
    }) {
      try {
        const { data } = await request.put(
          `${URL}/build/${buildId}/contribution-forum-viewed`,
          {
            contributionBuildId: contributionBuildId || null,
            forumActivityPosition,
            ...(scope === 'all' ? { scope: 'all' } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createBuildContributionForumThread({
      buildId,
      contributionBuildId,
      title,
      body
    }: {
      buildId: number;
      contributionBuildId?: number | null;
      title: string;
      body: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contribution-forum-threads`,
          { contributionBuildId, title, body },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildContributionForumThread({
      buildId,
      threadId
    }: {
      buildId: number;
      threadId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/contribution-forum-threads/${threadId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createBuildContributionForumReply({
      buildId,
      threadId,
      body,
      replyToReplyId
    }: {
      buildId: number;
      threadId: number;
      body: string;
      replyToReplyId?: number | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contribution-forum-threads/${threadId}/replies`,
          { body, replyToReplyId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async deleteBuildContributionForumThread({
      buildId,
      threadId
    }: {
      buildId: number;
      threadId: number;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/build/${buildId}/contribution-forum-threads/${threadId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async deleteBuildContributionForumReply({
      buildId,
      threadId,
      replyId
    }: {
      buildId: number;
      threadId: number;
      replyId: number;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/build/${buildId}/contribution-forum-threads/${threadId}/replies/${replyId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async likeBuildContributionForumThread({
      buildId,
      threadId
    }: {
      buildId: number;
      threadId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contribution-forum-threads/${threadId}/like`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async likeBuildContributionForumReply({
      buildId,
      threadId,
      replyId
    }: {
      buildId: number;
      threadId: number;
      replyId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/contribution-forum-threads/${threadId}/replies/${replyId}/like`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async queryViewerDb({
      buildId,
      sql,
      params
    }: {
      buildId: number;
      sql: string;
      params?: any[];
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/viewer-db/query`,
          { sql, params },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // The viewer's own database as one SQLite image (base64), read-only. Only
    // a Lumine capture uses it, to open its throwaway copy in sql.js.
    async exportViewerDb({ buildId }: { buildId: number }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/viewer-db/file`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async execViewerDb({
      buildId,
      sql,
      params
    }: {
      buildId: number;
      sql: string;
      params?: any[];
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/viewer-db/exec`,
          { sql, params },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async fetchBuildSecret({
      buildId,
      token,
      name,
      operation,
      input
    }: {
      buildId: number;
      token: string;
      name: string;
      operation: string;
      input: Record<string, unknown>;
    }) {
      try {
        // A retry can bill the owner twice for one tap.
        const config = getBuildRequestConfig({
          maxRetries: 0,
          totalTimeoutMs: 25000
        });
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/secrets/fetch`,
          { name, operation, input },
          { ...config, headers: { ...config.headers, 'x-build-api-token': token } }
        );
        return data;
      } catch (error: any) {
        // No transport errors, request configs or headers in iframe replies.
        const body = error?.response?.data;
        const code = body?.code;
        if (code === 'rate_limited' || code === 'invalid_input') {
          throw Object.assign(
            new Error(
              code === 'rate_limited'
                ? 'Please wait a little before trying again.'
                : 'Check the settings for this connection.'
            ),
            { code }
          );
        }
        throw Object.assign(new Error('This service is unavailable right now.'), {
          code: 'secret_unavailable'
        });
      }
    },

    async getBuildApiToken({
      buildId,
      scopes
    }: {
      buildId: number;
      scopes?: string[];
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/token`,
          { scopes },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async uploadBuildRuntimeClip({
      buildId,
      file,
      requestId,
      token,
      onUploadProgress
    }: {
      buildId: number;
      file: File;
      requestId: string;
      token?: string;
      onUploadProgress?: (event: {
        file: File;
        loaded: number;
        total: number;
      }) => void;
    }) {
      try {
        return await uploadBuildRuntimeClip({
          buildId,
          file,
          requestId,
          token,
          onUploadProgress
        });
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async getBuildRuntimeClipStatus({
      buildId,
      assetId,
      token
    }: {
      buildId: number;
      assetId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/media/clips/status`,
          { assetId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async listBuildRuntimeClips({
      buildId,
      cursor,
      limit,
      token
    }: {
      buildId: number;
      cursor?: number | null;
      limit?: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/media/clips/list`,
          { cursor, limit },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async getBuildMediaEnergy({
      buildId,
      token
    }: {
      buildId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/media/usage`,
          {},
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async startBuildLiveSession({
      buildId,
      requestId,
      durationSeconds,
      maxViewers,
      saveReplay,
      token
    }: {
      buildId: number;
      requestId: string;
      durationSeconds?: number;
      maxViewers?: number;
      saveReplay?: boolean;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/live/start`,
          { requestId, durationSeconds, maxViewers, saveReplay },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async markBuildLiveSessionStarted({
      buildId,
      sessionId,
      token
    }: {
      buildId: number;
      sessionId: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/live/started`,
          { sessionId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async listBuildLiveSessions({
      buildId,
      token
    }: {
      buildId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/live/list`,
          {},
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async listBuildLiveHostSessions({
      buildId,
      token
    }: {
      buildId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/live/host-sessions`,
          {},
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async getBuildLiveSessionStatus({
      buildId,
      sessionId,
      token
    }: {
      buildId: number;
      sessionId: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/live/status`,
          { sessionId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async joinBuildLiveSession({
      buildId,
      sessionId,
      requestId,
      token
    }: {
      buildId: number;
      sessionId: string;
      requestId: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/live/join`,
          { sessionId, requestId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async leaveBuildLiveSession({
      buildId,
      sessionId,
      viewerGrantId,
      token
    }: {
      buildId: number;
      sessionId: string;
      viewerGrantId: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/live/leave`,
          { sessionId, viewerGrantId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async stopBuildLiveSession({
      buildId,
      sessionId,
      token
    }: {
      buildId: number;
      sessionId: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/live/stop`,
          { sessionId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async listBuildLiveReplays({
      buildId,
      limit,
      token
    }: {
      buildId: number;
      limit?: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/live/replays/list`,
          { limit },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async getBuildLiveReplayStatus({
      buildId,
      replayId,
      token
    }: {
      buildId: number;
      replayId: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/live/replays/status`,
          { replayId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async joinBuildLiveReplay({
      buildId,
      replayId,
      requestId,
      token
    }: {
      buildId: number;
      replayId: string;
      requestId: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/live/replays/join`,
          { replayId, requestId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async leaveBuildLiveReplay({
      buildId,
      replayId,
      viewerGrantId,
      token
    }: {
      buildId: number;
      replayId: string;
      viewerGrantId: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/live/replays/leave`,
          { replayId, viewerGrantId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async deleteBuildLiveReplay({
      buildId,
      replayId,
      token
    }: {
      buildId: number;
      replayId: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/live/replays/delete`,
          { replayId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleBuildMediaError(error);
      }
    },

    async uploadBuildRuntimeFiles({
      buildId,
      files,
      moderate,
      token,
      onUploadProgress
    }: {
      buildId: number;
      files: File[];
      moderate?: boolean;
      token?: string;
      onUploadProgress?: (event: {
        file: File;
        loaded: number;
        total: number;
      }) => void;
    }) {
      let allFailedError: any = null;
      try {
        const normalizedFiles = Array.isArray(files)
          ? files.filter(isRuntimeUploadFileCandidate)
          : [];
        if (normalizedFiles.length === 0) {
          console.warn('[build-runtime-files-upload] no uploadable files', {
            receivedCount: Array.isArray(files) ? files.length : 0
          });
          return { assets: [] };
        }

        const assets = [];
        const failed: Array<{
          fileName: string;
          message: string;
          code?: string;
          status?: number;
        }> = [];
        for (const file of normalizedFiles) {
          try {
            const asset = await uploadBuildRuntimeFile({
              buildId,
              file,
              ...(moderate === true ? { moderate: true } : {}),
              token,
              onUploadProgress
            });
            if (asset) {
              assets.push(asset);
            }
          } catch (error: any) {
            const serverCode =
              typeof error?.response?.data?.code === 'string'
                ? error.response.data.code
                : typeof error?.code === 'string'
                  ? error.code
                  : undefined;
            const serverStatus =
              Number(error?.response?.status || error?.status || 0) ||
              undefined;
            failed.push({
              fileName: String(file?.name || 'file'),
              message: String(
                error?.response?.data?.error ||
                  error?.message ||
                  'Upload failed'
              ),
              ...(serverCode ? { code: serverCode } : {}),
              ...(serverStatus ? { status: serverStatus } : {})
            });
          }
        }

        if (assets.length === 0 && failed.length > 0) {
          const error: any = new Error(
            failed[0]?.message || 'Failed to upload files.'
          );
          error.code = failed[0]?.code || 'build_runtime_upload_failed';
          if (failed[0]?.status) {
            error.status = failed[0].status;
          }
          error.failed = failed;
          allFailedError = error;
        }

        if (!allFailedError) {
          return failed.length > 0 ? { assets, failed } : { assets };
        }
      } catch (error) {
        return handleError(error);
      }
      // Throw outside handleError so structured moderation codes (e.g.
      // image_unsafe / image_review_unavailable) and `failed` survive intact.
      throw allFailedError;
    },

    async listBuildRuntimeFiles({
      buildId,
      cursor,
      limit,
      token
    }: {
      buildId: number;
      cursor?: number | null;
      limit?: number;
      token?: string;
    }) {
      try {
        return await listBuildRuntimeFiles({
          buildId,
          cursor,
          limit,
          token
        });
      } catch (error) {
        return handleError(error);
      }
    },

    async deleteBuildRuntimeFile({
      buildId,
      assetId,
      token
    }: {
      buildId: number;
      assetId: number;
      token?: string;
    }) {
      try {
        return await deleteBuildRuntimeFile({
          buildId,
          assetId,
          token
        });
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildApiUser({
      buildId,
      userId,
      token
    }: {
      buildId: number;
      userId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/user`,
          { userId },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildApiUsers({
      buildId,
      search,
      userIds,
      cursor,
      limit,
      token
    }: {
      buildId: number;
      search?: string;
      userIds?: number[];
      cursor?: { id?: number };
      limit?: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/users`,
          { search, userIds, cursor, limit },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildDailyReflections({
      buildId,
      userIds,
      lastId,
      cursor,
      limit,
      token
    }: {
      buildId: number;
      userIds?: number[];
      lastId?: number;
      cursor?: { id?: number; sharedAt?: number };
      limit?: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/daily-reflections`,
          { userIds, lastId, cursor, limit },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildMySubjects({
      buildId,
      limit,
      cursor,
      token
    }: {
      buildId: number;
      limit?: number;
      cursor?: { id?: number };
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/my-subjects`,
          { limit, cursor },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async searchBuildSubjects({
      buildId,
      query,
      limit,
      cursor,
      token
    }: {
      buildId: number;
      query: string;
      limit?: number;
      cursor?: { id?: number };
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/subjects/search`,
          { query, limit, cursor },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async listBuildAiCards({
      buildId,
      limit,
      cursor,
      level,
      minLevel,
      maxLevel,
      quality,
      userId,
      hasImage,
      hasExample,
      token
    }: {
      buildId: number;
      limit?: number;
      cursor?: { id?: number };
      level?: number | null;
      minLevel?: number | null;
      maxLevel?: number | null;
      quality?: string | null;
      userId?: number | null;
      hasImage?: boolean | null;
      hasExample?: boolean | null;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/ai-cards/list`,
          {
            limit,
            cursor,
            level,
            minLevel,
            maxLevel,
            quality,
            userId,
            hasImage,
            hasExample
          },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async searchBuildAiCards({
      buildId,
      query,
      limit,
      cursor,
      level,
      minLevel,
      maxLevel,
      quality,
      userId,
      hasImage,
      hasExample,
      token
    }: {
      buildId: number;
      query: string;
      limit?: number;
      cursor?: { id?: number };
      level?: number | null;
      minLevel?: number | null;
      maxLevel?: number | null;
      quality?: string | null;
      userId?: number | null;
      hasImage?: boolean | null;
      hasExample?: boolean | null;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/ai-cards/search`,
          {
            query,
            limit,
            cursor,
            level,
            minLevel,
            maxLevel,
            quality,
            userId,
            hasImage,
            hasExample
          },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildAiCard({
      buildId,
      cardId,
      token
    }: {
      buildId: number;
      cardId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/ai-card`,
          { cardId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async listBuildAiStories({
      buildId,
      limit,
      cursor,
      order,
      difficulty,
      type,
      topicKey,
      storyBy,
      isListening,
      userId,
      hasImage,
      hasQuestions,
      token
    }: {
      buildId: number;
      limit?: number;
      cursor?: { id?: number; timeStamp?: number };
      order?: 'newest' | 'oldest';
      difficulty?: number | null;
      type?: string | null;
      topicKey?: string | null;
      storyBy?: string | string[] | null;
      isListening?: boolean | null;
      userId?: number | null;
      hasImage?: boolean | null;
      hasQuestions?: boolean | null;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/ai-stories/list`,
          {
            limit,
            cursor,
            order,
            difficulty,
            type,
            topicKey,
            storyBy,
            isListening,
            userId,
            hasImage,
            hasQuestions
          },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async listBuildAiStoryChapters({
      buildId,
      limit,
      cursor,
      groupBy,
      difficulty,
      type,
      topicKey,
      storyBy,
      isListening,
      userId,
      hasImage,
      hasQuestions,
      token
    }: {
      buildId: number;
      limit?: number;
      cursor?: { type?: string; topicKey?: string; storyBy?: string };
      groupBy?: 'topicKey' | 'type' | 'author' | null;
      difficulty?: number | null;
      type?: string | null;
      topicKey?: string | null;
      storyBy?: string | string[] | null;
      isListening?: boolean | null;
      userId?: number | null;
      hasImage?: boolean | null;
      hasQuestions?: boolean | null;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/ai-stories/chapters`,
          {
            limit,
            cursor,
            groupBy,
            difficulty,
            type,
            topicKey,
            storyBy,
            isListening,
            userId,
            hasImage,
            hasQuestions
          },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async searchBuildAiStories({
      buildId,
      query,
      limit,
      cursor,
      order,
      difficulty,
      type,
      topicKey,
      storyBy,
      isListening,
      userId,
      hasImage,
      hasQuestions,
      token
    }: {
      buildId: number;
      query: string;
      limit?: number;
      cursor?: { id?: number; timeStamp?: number };
      order?: 'newest' | 'oldest';
      difficulty?: number | null;
      type?: string | null;
      topicKey?: string | null;
      storyBy?: string | string[] | null;
      isListening?: boolean | null;
      userId?: number | null;
      hasImage?: boolean | null;
      hasQuestions?: boolean | null;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/ai-stories/search`,
          {
            query,
            limit,
            cursor,
            order,
            difficulty,
            type,
            topicKey,
            storyBy,
            isListening,
            userId,
            hasImage,
            hasQuestions
          },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildAiStory({
      buildId,
      storyId,
      token
    }: {
      buildId: number;
      storyId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/ai-story`,
          { storyId },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async requestBuildWordMaster({ buildId, operation, payload, token }: {
      buildId: number;
      operation: string;
      payload: Record<string, unknown>;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/word-master/${encodeURIComponent(operation)}`,
          payload,
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async checkBuildGrammarblesAnswer({
      buildId,
      questionId,
      choiceIndex,
      token
    }: {
      buildId: number;
      questionId: number;
      choiceIndex: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/grammarbles/check`,
          { questionId, choiceIndex },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async listBuildGrammarblesQuestions({
      buildId,
      level,
      limit,
      cursor,
      token
    }: {
      buildId: number;
      level?: number;
      limit?: number;
      cursor?: { rating?: number; id?: number };
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/grammarbles/questions`,
          { level, limit, cursor },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // Twinkle.minecraft: reads (worlds | players | zero | zero/builds |
    // people | chat | chat/history), web chat sends (chat/send) and the
    // owner-only writes (people/role, chat/mute).
    async getBuildMinecraftData({
      buildId,
      resource,
      body,
      token,
      runtimeGrant,
      publicRead = false
    }: {
      buildId: number;
      resource:
        | 'worlds'
        | 'players'
        | 'zero'
        | 'zero/builds'
        | 'people'
        | 'people/role'
        | 'chat'
        | 'chat/history'
        | 'chat/send'
        | 'chat/mute'
        | 'link'
        | 'link/code'
        | 'link/unlink'
        | 'designs'
        | 'design'
        | 'designs/save'
        | 'designs/update'
        | 'designs/delete'
        | 'placement/check'
        | 'placement/build'
        | 'zero/stop'
        | 'zero/undo'
        // generic relay (minecraft:read:<route> / minecraft:write:<route>)
        | (string & {});
      body?: Record<string, unknown>;
      token?: string;
      runtimeGrant?: string | null;
      // a signed-out visitor's play-area read: the public route, no sign-in
      publicRead?: boolean;
    }) {
      try {
        if (!/^[a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)?$/.test(resource)) {
          throw new Error('Unknown Twinkle.minecraft route');
        }
        const { data } = publicRead
          ? await request.post(
              `${URL}/build/${buildId}/public-minecraft/${resource}`,
              body || {}
            )
          : await request.post(
              `${URL}/build/${buildId}/api/minecraft/${resource}`,
              body || {},
              {
                ...auth(),
                headers: {
                  ...auth().headers,
                  ...(runtimeGrant && resource === 'christmas'
                    ? { 'x-build-reward-runtime': runtimeGrant }
                    : {}),
                  ...(token ? { 'x-build-api-token': token } : {})
                }
              }
            );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildGrammarblesHistory({
      buildId,
      level,
      limit,
      cursor,
      token
    }: {
      buildId: number;
      level?: number;
      limit?: number;
      cursor?: { id?: number };
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/grammarbles/history`,
          { level, limit, cursor },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildSubject({
      buildId,
      subjectId,
      token
    }: {
      buildId: number;
      subjectId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/subject`,
          { subjectId },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildSubjectComments({
      buildId,
      subjectId,
      limit,
      cursor,
      token
    }: {
      buildId: number;
      subjectId: number;
      limit?: number;
      cursor?: { id?: number };
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/subject-comments`,
          { subjectId, limit, cursor },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildContentWriteStatus({
      buildId,
      subjectId,
      commentId,
      token
    }: {
      buildId: number;
      subjectId?: number;
      commentId?: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/write-status`,
          { subjectId, commentId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleContentWriteError(error);
      }
    },

    async createBuildContentSubject({
      buildId,
      title,
      description,
      attachment,
      token
    }: {
      buildId: number;
      title: string;
      description?: string;
      // { runtimeFileId } names one of the viewer's Twinkle.files uploads.
      attachment?: { runtimeFileId?: number; assetId?: number } | null;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/subject/create`,
          {
            title,
            description,
            ...(attachment !== undefined ? { attachment } : {})
          },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleContentWriteError(error);
      }
    },

    async editBuildContentSubject({
      buildId,
      subjectId,
      title,
      description,
      attachment,
      token
    }: {
      buildId: number;
      subjectId: number;
      title: string;
      description?: string;
      // undefined keeps the attachment; null removes it; { runtimeFileId } replaces it.
      attachment?: { runtimeFileId?: number; assetId?: number } | null;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/subject/edit`,
          {
            subjectId,
            title,
            description,
            ...(attachment !== undefined ? { attachment } : {})
          },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleContentWriteError(error);
      }
    },

    async createBuildContentComment({
      buildId,
      subjectId,
      content,
      attachment,
      token
    }: {
      buildId: number;
      subjectId: number;
      content: string;
      attachment?: { runtimeFileId?: number; assetId?: number } | null;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/comment/create`,
          {
            subjectId,
            content,
            ...(attachment !== undefined ? { attachment } : {})
          },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleContentWriteError(error);
      }
    },

    async editBuildContentComment({
      buildId,
      commentId,
      content,
      token
    }: {
      buildId: number;
      commentId: number;
      content: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/comment/edit`,
          { commentId, content },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleContentWriteError(error);
      }
    },

    async listBuildSubjectComments({
      buildId,
      subjectId,
      limit,
      cursor,
      sortBy,
      includeReplies,
      author,
      authorUserId,
      replyScope,
      token
    }: {
      buildId: number;
      subjectId: number;
      limit?: number;
      cursor?: { id?: number };
      sortBy?: 'newest' | 'oldest';
      includeReplies?: boolean;
      author?: 'all' | 'viewer' | 'subjectPoster';
      authorUserId?: number | null;
      replyScope?: 'all' | 'ownThread';
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/subject-comment-list`,
          {
            subjectId,
            limit,
            cursor,
            sortBy,
            includeReplies,
            author,
            authorUserId,
            replyScope
          },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildProfileComments({
      buildId,
      profileUserId,
      limit,
      offset,
      sortBy,
      includeReplies,
      range,
      since,
      until,
      token
    }: {
      buildId: number;
      profileUserId?: number;
      limit?: number;
      offset?: number;
      sortBy?: 'newest' | 'oldest';
      includeReplies?: boolean;
      range?: 'today';
      since?: number;
      until?: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/profile-comments`,
          {
            profileUserId,
            limit,
            offset,
            sortBy,
            includeReplies,
            range,
            since,
            until
          },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildProfileCommentIds({
      buildId,
      profileUserId,
      limit,
      offset,
      sortBy,
      includeReplies,
      range,
      since,
      until,
      token
    }: {
      buildId: number;
      profileUserId?: number;
      limit?: number;
      offset?: number;
      sortBy?: 'newest' | 'oldest';
      includeReplies?: boolean;
      range?: 'today';
      since?: number;
      until?: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/profile-comment-ids`,
          {
            profileUserId,
            limit,
            offset,
            sortBy,
            includeReplies,
            range,
            since,
            until
          },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildProfileCommentsByIds({
      buildId,
      ids,
      token
    }: {
      buildId: number;
      ids: number[];
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/profile-comments-by-ids`,
          { ids },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildProfileCommentCounts({
      buildId,
      ids,
      token
    }: {
      buildId: number;
      ids: number[];
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/content/profile-comment-counts`,
          { ids },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getSharedDbTopics({
      buildId,
      token,
      publicRead = false
    }: {
      buildId: number;
      token?: string;
      publicRead?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/${publicRead ? 'public-shared-db' : 'api/shared-db'}/topics`,
          {},
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createSharedDbTopic({
      buildId,
      name,
      token
    }: {
      buildId: number;
      name: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/shared-db/topic`,
          { name },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getSharedDbEntries({
      buildId,
      topicName,
      topicId,
      limit,
      pageSize,
      cursor,
      order,
      query,
      token,
      publicRead = false
    }: {
      buildId: number;
      topicName?: string;
      topicId?: number;
      limit?: number;
      pageSize?: number;
      cursor?: { id?: number };
      order?: string;
      query?: {
        authorUserId?: number;
        fields?: string[];
        where?: {
          field: string;
          equals?: string | number | boolean | null;
          truthy?: true;
        };
        countBy?: string;
        includeAuthor?: boolean;
      };
      token?: string;
      publicRead?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/${publicRead ? 'public-shared-db' : 'api/shared-db'}/entries`,
          { topicName, topicId, limit, pageSize, cursor, order, query },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getSharedDbEntriesByIds({
      buildId,
      entryIds,
      token,
      publicRead = false
    }: {
      buildId: number;
      entryIds: number[];
      token?: string;
      publicRead?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/${publicRead ? 'public-shared-db' : 'api/shared-db'}/entries/by-ids`,
          { entryIds },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async addSharedDbEntry({
      buildId,
      topicName,
      topicId,
      data: entryData,
      notify,
      subjectRef,
      token
    }: {
      buildId: number;
      topicName?: string;
      topicId?: number;
      data: Record<string, any>;
      notify?: Record<string, any>;
      subjectRef?: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/shared-db/entry`,
          { topicName, topicId, data: entryData, notify, subjectRef },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async addSharedDbEntries({
      buildId,
      topicName,
      topicId,
      items,
      token
    }: {
      buildId: number;
      topicName?: string;
      topicId?: number;
      items: Array<Record<string, any>>;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/shared-db/entries/batch`,
          { topicName, topicId, items },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async updateSharedDbEntry({
      buildId,
      entryId,
      data: entryData,
      notify,
      token
    }: {
      buildId: number;
      entryId: number;
      data: Record<string, any>;
      notify?: Record<string, any>;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/shared-db/entry/update`,
          { entryId, data: entryData, notify },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async deleteSharedDbEntry({
      buildId,
      entryId,
      token
    }: {
      buildId: number;
      entryId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/shared-db/entry/delete`,
          { entryId },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async deleteSharedDbEntries({
      buildId,
      entryIds,
      token
    }: {
      buildId: number;
      entryIds: number[];
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/shared-db/entries/delete`,
          { entryIds },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async claimSharedDbEntry({
      buildId,
      entryId,
      token
    }: {
      buildId: number;
      entryId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/shared-db/entry/claim`,
          { entryId },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getSharedDbKvItem({
      buildId,
      namespace,
      key,
      token
    }: {
      buildId: number;
      namespace: string;
      key: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/shared-db/kv/get`,
          { namespace, key },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async listSharedDbKvItems({
      buildId,
      namespace,
      limit,
      cursor,
      since,
      token
    }: {
      buildId: number;
      namespace: string;
      limit?: number;
      cursor?: { changeSeq?: number; id?: number };
      since?: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/shared-db/kv/list`,
          { namespace, limit, cursor, since },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async setSharedDbKvItems({
      buildId,
      namespace,
      items,
      token
    }: {
      buildId: number;
      namespace: string;
      items: Array<{ key: string; value: any }>;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/shared-db/kv/set`,
          { namespace, items },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async deleteSharedDbKvItem({
      buildId,
      namespace,
      key,
      token
    }: {
      buildId: number;
      namespace: string;
      key: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/shared-db/kv/delete`,
          { namespace, key },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildLeaderboard({
      buildId,
      boardKey,
      limit,
      cursor,
      guestSessionId
    }: {
      buildId: number;
      boardKey?: string;
      limit?: number;
      cursor?: string | null;
      guestSessionId?: string | null;
    }) {
      try {
        const normalizedBoardKey = encodeURIComponent(boardKey || 'default');
        const { data } = await request.get(
          `${URL}/build/${buildId}/leaderboards/${normalizedBoardKey}`,
          {
            ...auth(),
            params: {
              ...(limit != null ? { limit } : {}),
              ...(cursor ? { cursor } : {}),
              ...(guestSessionId ? { guestSessionId } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async submitBuildLeaderboardScore({
      buildId,
      boardKey,
      score,
      displayName,
      meta,
      guestSessionId
    }: {
      buildId: number;
      boardKey?: string;
      score: number;
      displayName?: string;
      meta?: Record<string, any> | null;
      guestSessionId?: string | null;
    }) {
      try {
        const normalizedBoardKey = encodeURIComponent(boardKey || 'default');
        const { data } = await request.post(
          `${URL}/build/${buildId}/leaderboards/${normalizedBoardKey}/submit`,
          {
            score,
            displayName,
            meta,
            guestSessionId
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async listBuildChatRooms({
      buildId,
      token
    }: {
      buildId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/chat/rooms/list`,
          {},
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createBuildChatRoom({
      buildId,
      roomKey,
      name,
      members,
      token
    }: {
      buildId: number;
      roomKey?: string;
      name?: string | null;
      members?: unknown[];
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/chat/rooms/create`,
          members != null ? { name, members } : { roomKey, name },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // Twinkle.chat.getRoom / addMembers / removeMembers / leaveRoom
    // (members-only rooms).
    async postBuildChatRoomAction({
      buildId,
      action,
      roomKey,
      userIds,
      token
    }: {
      buildId: number;
      action: 'get' | 'members/add' | 'members/remove' | 'leave';
      roomKey: string;
      userIds?: unknown[];
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/chat/rooms/${action}`,
          userIds ? { roomKey, userIds } : { roomKey },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async listBuildChatMessages({
      buildId,
      roomKey,
      cursor,
      limit,
      token
    }: {
      buildId: number;
      roomKey: string;
      cursor?: { id?: number };
      limit?: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/chat/messages/list`,
          { roomKey, cursor, limit },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async requestPlayerChat({
      world,
      action,
      body,
      token
    }: {
      world: PlayerWorld;
      action: 'send' | 'list';
      body: Record<string, unknown>;
      token: string;
    }) {
      const { data } = await request.post(
        `${URL}/chat/player-rooms/${world}/${action}`,
        body,
        getBuildApiConfig(token)
      );
      return data;
    },

    async uploadWorldChatFrame(
      messageId: number,
      image: string,
      token: string,
      player?: PlayerFrameTarget
    ) {
      const { data } = await request.post(
        `${URL}/chat/${messageId}/world-frame`,
        { image, player },
        { ...getBuildApiConfig(token), timeout: 10000 }
      );
      return data;
    },

    async sendBuildChatMessage({
      buildId,
      roomKey,
      roomName,
      text,
      metadata,
      clientMessageId,
      token
    }: {
      buildId: number;
      roomKey: string;
      roomName?: string | null;
      text: string;
      metadata?: Record<string, any> | null;
      clientMessageId?: string | null;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/chat/messages/send`,
          { roomKey, roomName, text, metadata, clientMessageId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // A member's report of another player's message in an app's chat, or of a
    // post, comment or picture saved in the app (entry). The server looks it
    // up itself; minecraft = Twinkle World's chat.
    async reportBuildChatMessage({
      buildId,
      target,
      reason,
      note,
      screenshot,
      about,
      alsoEntryIds,
      token
    }: {
      buildId: number;
      target:
        | { source: 'app'; roomKey: string; messageId: number }
        | { source: 'minecraft'; seq: number; at: string }
        | { source: 'entry'; entryId: number };
      reason: string;
      note?: string;
      screenshot?: string;
      about?: 'person';
      alsoEntryIds?: number[];
      token?: string;
    }) {
      const { source, ...message } = target;
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/${
            source === 'minecraft'
              ? 'minecraft/chat/report'
              : source === 'entry'
                ? 'shared-db/entry/report'
                : 'chat/messages/report'
          }`,
          { ...message, reason, note, screenshot, about, alsoEntryIds },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // Works signed out too, and on an app's own address.
    async reportWholeApp({ buildId, reason, note }: { buildId: number; reason: string; note?: string }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/app-report`,
          { reason, note, host: window.location.host },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async deleteBuildRuntimeChatMessage({
      buildId,
      messageId,
      token
    }: {
      buildId: number;
      messageId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/chat/messages/delete`,
          { messageId },
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getPrivateDbItem({
      buildId,
      key,
      token
    }: {
      buildId: number;
      key: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/private-db/get`,
          { key },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async listPrivateDbItems({
      buildId,
      prefix,
      limit,
      cursor,
      token
    }: {
      buildId: number;
      prefix?: string;
      limit?: number;
      cursor?: { id?: number };
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/private-db/list`,
          { prefix, limit, cursor },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async comparePrivateDbItem({
      buildId,
      key,
      expectedValue,
      value,
      operationId,
      expectedUserId,
      token
    }: {
      buildId: number;
      key: string;
      expectedValue: unknown;
      value: unknown;
      operationId: string;
      expectedUserId?: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/private-db/compare-and-set`,
          { key, expectedValue, value, operationId, expectedUserId },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    // Meet people in apps (twinkle-api controllers/build/routes/social.ts).
    // Walking up never fails loudly: anything but "you're next" just opens
    // the app.
    async walkUpToMember({
      buildId,
      hostUserId,
      intent,
      dropIn = false,
      fromWatchRoomKey,
      directChallenge = false
    }: {
      buildId: number;
      hostUserId: number;
      intent: 'play' | 'next' | 'watch';
      // this page can take a drop-in into an open room
      dropIn?: boolean;
      // Only the Watch bar can require this exact broadcast to still be open.
      fromWatchRoomKey?: string;
      // this page supports bounded 45s 1v1 challenges (staying on Home until accepted)
      directChallenge?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/social/walkups`,
          {
            hostUserId,
            intent,
            ...(dropIn ? { dropIn: true } : {}),
            ...(fromWatchRoomKey !== undefined ? { fromWatchRoomKey } : {}),
            ...(directChallenge ? { directChallenge: true } : {})
          },
          auth()
        );
        return data;
      } catch {
        // A page that can drop in says "try again" on a network failure
        // instead of opening the app as if nobody were there.
        return { status: dropIn ? 'retry' : 'unavailable' };
      }
    },

    async acceptSocialChallenge({
      buildId,
      walkupId
    }: {
      buildId: number;
      walkupId: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/social/walkups/${encodeURIComponent(walkupId)}/accept`,
          {},
          auth()
        );
        return { ok: true as const, ...data };
      } catch (error: any) {
        return {
          ok: false as const,
          code: error?.response?.data?.code || 'social_failed',
          waiting: error?.response?.data?.details?.waiting
        };
      }
    },

    async declineSocialChallenge({
      buildId,
      walkupId
    }: {
      buildId: number;
      walkupId: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/social/walkups/${encodeURIComponent(walkupId)}/decline`,
          {},
          auth()
        );
        return data;
      } catch {
        return { declined: false };
      }
    },

    async cancelSocialMatch({
      buildId,
      matchKey
    }: {
      buildId: number;
      matchKey: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/social/matches/${encodeURIComponent(matchKey)}/cancel`,
          {},
          auth()
        );
        return data;
      } catch {
        return { cancelled: false };
      }
    },

    // True once the walk-up is gone (withdrawn now, or already ended: 404).
    // False when the withdrawal did not get through; callers that cancel a
    // challenge keep it and let the member try again. Never throws.
    async walkAwayFromMember({
      buildId,
      walkupId
    }: {
      buildId: number;
      walkupId: string;
    }): Promise<boolean> {
      try {
        await request.delete(
          `${URL}/build/${buildId}/social/walkups/mine?walkupId=${encodeURIComponent(walkupId)}`,
          auth()
        );
        return true;
      } catch (error: any) {
        // the walk-up expires on its own
        const status = Number(error?.response?.status);
        return status === 404 || status === 410;
      }
    },

    async leaveSocialHost({ buildId }: { buildId: number }) {
      try {
        await request.post(`${URL}/build/${buildId}/social/leave`, {}, auth());
      } catch {
        // people waiting are released when their walk-ups expire
      }
    },

    async markSocialMomentSeen({ momentId }: { momentId: number }) {
      try {
        const { data } = await request.post(
          `${URL}/build/social-moments/${momentId}/seen`,
          {},
          auth()
        );
        return data;
      } catch {
        return { firstView: false, firstChat: false };
      }
    },

    async requestBuildSocial({ buildId, action, payload, token }: {
      buildId: number;
      action: 'queue' | 'accept' | 'decline' | 'joined' | 'together';
      payload: Record<string, unknown>;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/social/${action}`,
          payload,
          getBuildApiConfig(token)
        );
        return data;
      } catch (error) {
        return handleContentWriteError(error);
      }
    },

    async requestBuildSoundtracks({ buildId, action, payload, token, publicRead = false }: {
      buildId: number;
      action: 'song' | 'songs' | 'sources' | 'tags' | 'recommendations' | 'request-tag' | 'remove-tag';
      payload: Record<string, unknown>;
      token?: string;
      // a signed-out visitor's song/catalog read (public route, no sign-in)
      publicRead?: boolean;
    }) {
      try {
        const { data } =
          publicRead && (action === 'song' || action === 'songs')
            ? await request.post(`${URL}/build/${buildId}/public-soundtracks/${action}`, payload)
            : await request.post(
                `${URL}/build/${buildId}/api/soundtracks/${action}`,
                payload,
                getBuildApiConfig(token)
              );
        return data;
      } catch (error) {
        return handleContentWriteError(error);
      }
    },

    async requestBuildArena({
      buildId,
      action,
      payload,
      token
    }: {
      buildId: number;
      action: 'board' | 'publish' | 'challenge' | 'bouts' | 'get-bout';
      payload: Record<string, unknown>;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/arena/${action}`,
          payload,
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleContentWriteError(error);
      }
    },

    async requestBuildNetwork({ buildId, action, payload, token, publicRead = false }: {
      buildId: number;
      action: string;
      payload: Record<string, unknown>;
      token?: string;
      publicRead?: boolean;
    }) {
      try {
        const { data } = publicRead
          ? await request.get(`${URL}/build/${buildId}/network/${action}`, { params: payload })
          : await request.post(`${URL}/build/${buildId}/api/network/${action}`, payload, {
              ...auth(), headers: { ...auth().headers, ...(token ? { 'x-build-api-token': token } : {}) }
            });
        return data;
      } catch (error) {
        return handleContentWriteError(error);
      }
    },

    // Twinkle.town (Starhaven Life, app 2610): one route per action; the
    // server checks the build gate, the scope and every input.
    async requestBuildTown({
      buildId,
      action,
      payload,
      token
    }: {
      buildId: number;
      action: string;
      payload: Record<string, unknown>;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/town/${action}`,
          payload,
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleContentWriteError(error);
      }
    },

    async setPrivateDbItem({
      buildId,
      key,
      value,
      token
    }: {
      buildId: number;
      key: string;
      value: any;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/private-db/set`,
          { key, value },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async deletePrivateDbItem({
      buildId,
      key,
      token
    }: {
      buildId: number;
      key: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/private-db/delete`,
          { key },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async listBuildReminders({
      buildId,
      includeDisabled,
      limit,
      token
    }: {
      buildId: number;
      includeDisabled?: boolean;
      limit?: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/reminders/list`,
          { includeDisabled, limit },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createBuildReminder({
      buildId,
      title,
      body,
      targetPath,
      payload,
      schedule,
      isEnabled,
      token
    }: {
      buildId: number;
      title: string;
      body?: string | null;
      targetPath?: string | null;
      payload?: any;
      schedule: Record<string, any>;
      isEnabled?: boolean;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/reminders/create`,
          { title, body, targetPath, payload, schedule, isEnabled },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async updateBuildReminder({
      buildId,
      reminderId,
      title,
      body,
      targetPath,
      payload,
      schedule,
      isEnabled,
      token
    }: {
      buildId: number;
      reminderId: number;
      title?: string;
      body?: string | null;
      targetPath?: string | null;
      payload?: any;
      schedule?: Record<string, any>;
      isEnabled?: boolean;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/reminders/update`,
          { reminderId, title, body, targetPath, payload, schedule, isEnabled },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async deleteBuildReminder({
      buildId,
      reminderId,
      token
    }: {
      buildId: number;
      reminderId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/reminders/delete`,
          { reminderId },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getDueBuildReminders({
      buildId,
      now,
      autoAcknowledge,
      limit,
      token
    }: {
      buildId: number;
      now?: number;
      autoAcknowledge?: boolean;
      limit?: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/reminders/due`,
          { now, autoAcknowledge, limit },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildSubjectUpdateSubscription({
      buildId,
      subjectId,
      token
    }: {
      buildId: number;
      subjectId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/notifications/subject-update-subscription`,
          { subjectId },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getBuildNotificationSubscription({
      buildId,
      channelKey,
      targetKey,
      token
    }: {
      buildId: number;
      channelKey: string;
      targetKey: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/notifications/subscription`,
          { channelKey, targetKey },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async subscribeToBuildNotifications({
      buildId,
      channelKey,
      targetKey,
      launchTarget,
      token
    }: {
      buildId: number;
      channelKey: string;
      targetKey: string;
      launchTarget?: any;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/notifications/subscription/subscribe`,
          { channelKey, targetKey, launchTarget },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async unsubscribeFromBuildNotifications({
      buildId,
      channelKey,
      targetKey,
      token
    }: {
      buildId: number;
      channelKey: string;
      targetKey: string;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/notifications/subscription/unsubscribe`,
          { channelKey, targetKey },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async subscribeToBuildNotificationsBatch({
      buildId,
      subscriptions,
      token
    }: {
      buildId: number;
      subscriptions: Array<{
        channelKey: string;
        targetKey: string;
        launchTarget?: any;
        target?: any;
      }>;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/notifications/subscriptions/subscribe`,
          { subscriptions },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async unsubscribeFromBuildNotificationsBatch({
      buildId,
      subscriptions,
      token
    }: {
      buildId: number;
      subscriptions: Array<{
        channelKey: string;
        targetKey: string;
      }>;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/notifications/subscriptions/unsubscribe`,
          { subscriptions },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async notifyBuildSubscribers({
      buildId,
      channelKey,
      targetKey,
      eventKey,
      label,
      title,
      summary,
      body,
      launchTarget,
      payload,
      token
    }: {
      buildId: number;
      channelKey: string;
      targetKey: string;
      eventKey?: string;
      label?: string;
      title?: string;
      summary?: string;
      body?: string;
      launchTarget?: any;
      payload?: any;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/notifications/notify-subscribers`,
          {
            channelKey,
            targetKey,
            eventKey,
            label,
            title,
            summary,
            body,
            launchTarget,
            payload
          },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async subscribeToBuildSubjectUpdates({
      buildId,
      subjectId,
      target,
      token
    }: {
      buildId: number;
      subjectId: number;
      target?: any;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/notifications/subject-update-subscription/subscribe`,
          { subjectId, target },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async unsubscribeFromBuildSubjectUpdates({
      buildId,
      subjectId,
      token
    }: {
      buildId: number;
      subjectId: number;
      token?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/api/notifications/subject-update-subscription/unsubscribe`,
          { subjectId },
          {
            ...auth(),
            headers: {
              ...auth().headers,
              ...(token ? { 'x-build-api-token': token } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadOffenseBetaStatus({
      simulateLoggedOut = false,
      pass = false
    }: { simulateLoggedOut?: boolean; pass?: boolean } = {}) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const { data } = await request.get(`${URL}/offense-beta/status`, {
          params: pass ? { scope: 'pass' } : undefined,
          ...authConfig,
          withCredentials: true
        });
        return data;
      } catch {
        return { allowed: false, loggedOutPreview: false, via: null };
      }
    },

    async enableOffenseBetaSession() {
      try {
        const { data } = await request.post(
          `${URL}/offense-beta/session`,
          {},
          {
            ...auth(),
            withCredentials: true
          }
        );
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async disableOffenseBetaSession() {
      try {
        const { data } = await request.delete(`${URL}/offense-beta/session`, {
          withCredentials: true
        });
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async loadShowcaseBeta({
      simulateLoggedOut = false
    }: { simulateLoggedOut?: boolean } = {}) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const { data } = await request.get(`${URL}/showcase/beta`, {
          ...authConfig,
          withCredentials: true
        });
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async recordShowcaseEvent({
      payload,
      simulateLoggedOut = false
    }: {
      payload: Record<string, unknown>;
      simulateLoggedOut?: boolean;
    }) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const { data } = await request.post(`${URL}/showcase/events`, payload, {
          ...authConfig,
          withCredentials: true
        });
        return data;
      } catch {
        return { ok: false };
      }
    },

    async loadOffenseBetaOgPreview({
      buildId,
      lang = 'ko',
      simulateLoggedOut = false
    }: {
      buildId: number;
      lang?: 'ko' | 'en';
      simulateLoggedOut?: boolean;
    }) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const { data } = await request.get(
          `${URL}/offense-beta/og-preview/${encodeURIComponent(String(buildId))}?lang=${encodeURIComponent(lang)}`,
          {
            ...authConfig,
            withCredentials: true
          }
        );
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    // --- Offense Piece A: Lumine Builder Pass & Term Pass -----------------

    async loadLuminePassOffer({
      simulateLoggedOut = false
    }: { simulateLoggedOut?: boolean } = {}) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const { data } = await request.get(`${URL}/lumine-pass/offer`, {
          ...authConfig,
          withCredentials: true
        });
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async requestLuminePassParentApproval({
      payerEmail,
      useSavedEmail,
      payerName,
      lang = 'ko',
      priceTier = 'founding_50'
    }: {
      payerEmail?: string;
      // the address from the child's sign-up, which only the server knows
      useSavedEmail?: boolean;
      payerName?: string;
      lang?: 'ko' | 'en';
      priceTier?: 'founding_50' | 'standard' | 'annual';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/lumine-pass/parent-request`,
          { payerEmail, useSavedEmail, payerName, lang, priceTier, campaign: currentCampaign() },
          {
            ...auth(),
            withCredentials: true
          }
        );
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async loadFamilyPlanWayIn() {
      try {
        const { data } = await request.get(`${URL}/user/family-plan`, auth());
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    // A parent account's membership card: the address of their own page
    async openLuminePassParentPage(asked: {
      childUserId: number;
      lang: 'ko' | 'en';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/lumine-pass/parent/open`,
          asked,
          { ...auth(), withCredentials: true }
        );
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async loadLuminePassParentPreview({
      token,
      simulateLoggedOut = false
    }: {
      token: string;
      simulateLoggedOut?: boolean;
    }) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const { data } = await request.post(
          `${URL}/lumine-pass/parent/preview`,
          { token },
          {
            ...authConfig,
            withCredentials: true
          }
        );
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async startLuminePassZeroCardTrial({
      token,
      freeLink,
      hagwonBranch,
      payerEmail,
      payerName,
      lang = 'ko',
      priceTier = 'founding_50',
      consentAccepted,
      consentCheckboxText,
      simulateLoggedOut = false
    }: {
      token?: string;
      freeLink?: boolean;
      hagwonBranch?: string | null;
      payerEmail?: string;
      payerName?: string;
      lang?: 'ko' | 'en';
      priceTier?: 'founding_50' | 'standard' | 'annual';
      consentAccepted: boolean;
      consentCheckboxText?: string;
      simulateLoggedOut?: boolean;
    }) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const { data } = await request.post(
          `${URL}/lumine-pass/trial/start`,
          {
            token,
            freeLink,
            hagwonBranch,
            payerEmail,
            payerName,
            lang,
            priceTier,
            consentAccepted,
            consentCheckboxText
          },
          {
            ...authConfig,
            withCredentials: true
          }
        );
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async declineLuminePassParentRequest({
      token,
      notMyChild = false,
      simulateLoggedOut = false
    }: {
      token: string;
      notMyChild?: boolean;
      simulateLoggedOut?: boolean;
    }) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const { data } = await request.post(
          `${URL}/lumine-pass/parent/decline`,
          { token, notMyChild },
          {
            ...authConfig,
            withCredentials: true
          }
        );
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async startLuminePassCheckout({
      analytics,
      subscriptionId,
      firstChargeAt,
      parentToken,
      manageSessionToken,
      priceTier,
      payerEmail,
      lang = 'ko',
      withdrawalNoticeAccepted,
      consentAccepted = false,
      consentCheckboxText,
      simulateLoggedOut = false
    }: {
      analytics?: { campaign: object; gaClientId?: string; gaSessionId?: string };
      subscriptionId?: number;
      firstChargeAt?: number;
      parentToken?: string;
      manageSessionToken?: string;
      priceTier: 'founding_50' | 'standard' | 'annual';
      payerEmail?: string;
      lang?: 'ko' | 'en';
      withdrawalNoticeAccepted: boolean;
      consentAccepted?: boolean;
      consentCheckboxText?: string;
      simulateLoggedOut?: boolean;
    }) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const headers: Record<string, any> = {
          ...(authConfig as any).headers,
          ...(manageSessionToken ? { 'x-billing-session': manageSessionToken } : {})
        };
        const { data } = await request.post(
          `${URL}/lumine-pass/checkout`,
          {
            analytics,
            subscriptionId,
            firstChargeAt,
            parentToken,
            manageSessionToken,
            priceTier,
            payerEmail,
            lang,
            withdrawalNoticeAccepted,
            consentAccepted,
            consentCheckboxText
          },
          {
            ...authConfig,
            headers,
            withCredentials: true
          }
        );
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async loadLuminePassCheckoutStatus({
      sessionId,
      sessionToken,
      simulateLoggedOut = false
    }: {
      sessionId: string;
      sessionToken?: string;
      simulateLoggedOut?: boolean;
    }) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const { data } = await request.get(
          `${URL}/lumine-pass/checkout/status?session_id=${encodeURIComponent(sessionId)}`,
          {
            ...authConfig,
            headers: {
              ...(authConfig as any).headers,
              ...(sessionToken ? { 'x-billing-session': sessionToken } : {})
            },
            withCredentials: true
          }
        );
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async requestLuminePassManageLink({
      email,
      lang = 'ko',
      simulateLoggedOut = false
    }: {
      email: string;
      lang?: 'ko' | 'en';
      simulateLoggedOut?: boolean;
    }) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const { data } = await request.post(
          `${URL}/lumine-pass/manage/link`,
          { email, lang },
          {
            ...authConfig,
            withCredentials: true
          }
        );
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async startLuminePassManageSession({
      token,
      simulateLoggedOut = false
    }: {
      token: string;
      simulateLoggedOut?: boolean;
    }) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const { data } = await request.post(
          `${URL}/lumine-pass/manage/session`,
          { token },
          {
            ...authConfig,
            withCredentials: true
          }
        );
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async loadLuminePassManageSummary({
      sessionToken,
      simulateLoggedOut = false
    }: {
      sessionToken?: string;
      simulateLoggedOut?: boolean;
    } = {}) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const headers: Record<string, any> = {
          ...(authConfig as any).headers,
          ...(sessionToken ? { 'x-billing-session': sessionToken } : {})
        };
        const { data } = await request.get(`${URL}/lumine-pass/manage/summary`, {
          ...authConfig,
          headers,
          withCredentials: true
        });
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async openLuminePassBillingPortal({
      sessionToken,
      subscriptionId,
      simulateLoggedOut = false
    }: {
      sessionToken: string;
      subscriptionId: number;
      simulateLoggedOut?: boolean;
    }) {
      try {
        const authConfig = simulateLoggedOut ? {} : auth();
        const headers: Record<string, any> = {
          ...(authConfig as any).headers,
          'x-billing-session': sessionToken
        };
        const { data } = await request.post(
          `${URL}/lumine-pass/manage/portal`,
          { subscriptionId },
          {
            ...authConfig,
            headers,
            withCredentials: true
          }
        );
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async loadAcademyTermPassStatus() {
      try {
        const { data } = await request.get(`${URL}/term-pass/status`, {
          ...auth(),
          withCredentials: true
        });
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async redeemAcademyTermPass({ code }: { code: string }) {
      try {
        const { data } = await request.post(
          `${URL}/term-pass/redeem`,
          { code },
          {
            ...auth(),
            withCredentials: true
          }
        );
        return data;
      } catch (error) {
        return quietPurchaseError(error);
      }
    },

    async remixConceptLab(params: {
      labId?: number;
      source?: 'math_lab';
      buildId?: number;
      ruleId?: string;
      setKey?: string | null;
      questionIndex?: number;
      receiptId?: number;
      title?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/remix-concept-lab`,
          params,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadLatestBuildReplyShow(
      buildId: number
    ): Promise<{ showId: number; messageId: number } | null> {
      const { data } = await request.get(
        `${URL}/build/${buildId}/reply-show/latest`,
        auth()
      );
      return data?.latest || null;
    },
    // Counted for the daily report; a card works the same if this is lost.
    recordBuildReplyShowEvent({
      buildId,
      showId,
      event,
      card
    }: {
      buildId: number;
      showId: number;
      event: 'seen' | 'touched' | 'chosen';
      card?: number;
    }) {
      return request
        .post(
          `${URL}/build/${buildId}/reply-show/${showId}/event`,
          { event, card },
          auth()
        )
        .then(
          () => {},
          () => {}
        );
    },
    async loadBuildReplyShow({
      buildId,
      showId
    }: {
      buildId: number;
      showId: number;
    }) {
      const { data } = await request.get(
        `${URL}/build/${buildId}/reply-show/${showId}`,
        auth()
      );
      return readReplyShow(data?.show);
    },

    async loadProjectChannelScreenshot({
      buildId,
      messageId,
      artifactVersionId,
      signal
    }: {
      buildId: number;
      messageId: number;
      artifactVersionId: number;
      signal: AbortSignal;
    }): Promise<Blob | null> {
      const { data } = await request.get(
        `${URL}/build/${buildId}/project-channel/messages/${messageId}/preview/${artifactVersionId}`,
        { ...auth(), responseType: 'blob', signal }
      );
      return data instanceof Blob && data.type === 'image/jpeg' ? data : null;
    },

    async loadProjectChannel({
      buildId,
      subchannelId,
      limit,
      beforeMessageId
    }: {
      buildId: number;
      subchannelId?: number;
      limit?: number;
      beforeMessageId?: number;
    }) {
      try {
        const params = new URLSearchParams();
        if (!beforeMessageId) params.set('includeActive', '1');
        if (subchannelId && subchannelId > 0) {
          params.set('subchannelId', String(subchannelId));
        }
        if (limit) params.set('limit', String(limit));
        if (beforeMessageId) {
          params.set('beforeMessageId', String(beforeMessageId));
        }
        const query = params.toString();
        const { data } = await request.get(
          `${URL}/build/${buildId}/project-channel${query ? `?${query}` : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadProjectChannelByChatId({
      channelId,
      subchannelId,
      limit,
      beforeMessageId
    }: {
      channelId: number;
      subchannelId?: number;
      limit?: number;
      beforeMessageId?: number;
    }) {
      try {
        const params = new URLSearchParams();
        if (!beforeMessageId) params.set('includeActive', '1');
        if (subchannelId && subchannelId > 0) {
          params.set('subchannelId', String(subchannelId));
        }
        if (limit) params.set('limit', String(limit));
        if (beforeMessageId) {
          params.set('beforeMessageId', String(beforeMessageId));
        }
        const query = params.toString();
        const { data } = await request.get(
          `${URL}/build/project-channel/by-channel/${channelId}${query ? `?${query}` : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createOrOpenBuildBranchSubchannel({
      buildId,
      branchBuildId,
      branchTitle,
      audienceMode
    }: {
      buildId: number;
      branchBuildId?: number | null;
      branchTitle?: string | null;
      audienceMode?: 'team_all' | 'owner_and_founder';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/channel/branch-subchannels`,
          {
            ...(branchBuildId ? { branchBuildId } : {}),
            ...(branchTitle ? { branchTitle } : {}),
            ...(audienceMode ? { audienceMode } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async activateStudioProjectChannel({
      buildId,
      lumineDutyMode
    }: {
      buildId: number;
      lumineDutyMode?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-channel/studio`,
          lumineDutyMode ? { lumineDutyMode } : {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async requestBuildTeamChat({
      buildId,
      note
    }: {
      buildId: number;
      note?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-channel/request`,
          note ? { note } : {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async respondBuildTeamChatRequest({
      buildId,
      messageId,
      decision
    }: {
      buildId: number;
      messageId: number;
      decision: 'activate' | 'decline';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-channel/request/${messageId}/respond`,
          { decision },
          auth()
        );
        return data;
      } catch (error: any) {
        const res = error?.response;
        if (res?.status === 409 && res?.data?.code === 'already_activated') {
          return Promise.reject({
            status: 409,
            code: 'already_activated',
            message:
              res.data.error ||
              'Team Chat is already active for this project.',
            channelId: res.data.channelId ?? null,
            pathId: res.data.pathId ?? null,
            request: res.data.request ?? null
          });
        }
        return handleError(error);
      }
    },

    async linkBuildProjectChannel({
      buildId,
      channelId,
      lumineDutyMode
    }: {
      buildId: number;
      channelId: number;
      lumineDutyMode?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-channel/link`,
          { channelId, ...(lumineDutyMode ? { lumineDutyMode } : {}) },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async unlinkBuildProjectChannel({ buildId }: { buildId: number }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-channel/unlink`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async updateProjectChannelDutyMode({
      buildId,
      lumineDutyMode
    }: {
      buildId: number;
      lumineDutyMode: string;
    }) {
      try {
        const { data } = await request.patch(
          `${URL}/build/${buildId}/project-channel/duty`,
          { lumineDutyMode },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async postProjectChannelMessage({
      buildId,
      content,
      kind,
      sourceMessageId,
      targetMessageId
    }: {
      buildId: number;
      content: string;
      kind?: 'member_idea';
      sourceMessageId?: number;
      targetMessageId?: number | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-channel/messages`,
          {
            content,
            ...(kind ? { kind } : {}),
            ...(sourceMessageId ? { sourceMessageId } : {}),
            ...(targetMessageId ? { targetMessageId } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createProjectChannelProposal({
      buildId,
      sourceMessageId,
      optionLabel
    }: {
      buildId: number;
      sourceMessageId: number;
      optionLabel?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-channel/proposals`,
          { sourceMessageId, ...(optionLabel ? { optionLabel } : {}) },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async approveProjectChannelProposal({
      buildId,
      messageId,
      runRequestId
    }: {
      buildId: number;
      messageId: number;
      runRequestId?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-channel/proposals/${messageId}/approve`,
          runRequestId ? { runRequestId } : {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async askLumineOnProjectChannelMessage({
      buildId,
      messageId,
      subchannelId,
      runRequestId,
      targetRunner,
      targetAgentId,
      batteryOfferId,
      queueDraft
    }: {
      buildId: number;
      messageId: number;
      subchannelId?: number;
      runRequestId?: string;
      targetRunner?: 'builtin' | 'cli';
      queueDraft?: boolean;
      targetAgentId?: number | null;
      batteryOfferId?: number | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-channel/messages/${messageId}/ask-lumine`,
          {
            ...(subchannelId && subchannelId > 0 ? { subchannelId } : {}),
            ...(queueDraft ? { queueDraft } : {}),
            ...(runRequestId ? { runRequestId } : {}),
            ...(targetRunner ? { targetRunner } : {}),
            ...(targetAgentId ? { targetAgentId } : {}),
            ...(batteryOfferId && batteryOfferId > 0 ? { batteryOfferId } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async retryBuildChannelAskIntent({
      buildId,
      intentId,
      targetRunner,
      targetAgentId,
      batteryOfferId,
      queueDraft
    }: {
      buildId: number;
      intentId: number;
      targetRunner?: 'builtin' | 'cli' | null;
      targetAgentId?: number | null;
      batteryOfferId?: number | null;
      queueDraft?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/channel/ask-intents/${intentId}/retry`,
          {
            ...(targetRunner ? { targetRunner } : {}),
            ...(targetAgentId ? { targetAgentId } : {}),
            ...(batteryOfferId !== undefined ? { batteryOfferId } : {}),
            ...(typeof queueDraft === 'boolean' ? { queueDraft } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async reconcileBuildChannelAskIntentByNonce({
      buildId,
      clientNonce,
      subchannelId = 0
    }: {
      buildId: number;
      clientNonce: string;
      subchannelId?: number;
    }) {
      try {
        const query =
          subchannelId && subchannelId > 0
            ? `?subchannelId=${encodeURIComponent(String(subchannelId))}`
            : '';
        const { data } = await request.get(
          `${URL}/build/${buildId}/channel/ask-intents/${encodeURIComponent(clientNonce)}${query}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildChannelCliAgents({ buildId }: { buildId: number }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/channel/cli-agents`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildChannelBatteryOffers({ buildId }: { buildId: number }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/channel/battery-offers`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createBuildChannelBatteryOffer({
      buildId,
      capEnergyUnits,
      percent
    }: {
      buildId: number;
      capEnergyUnits?: number | null;
      percent?: number | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/channel/battery-offers`,
          {
            ...(capEnergyUnits !== undefined && capEnergyUnits !== null
              ? { capEnergyUnits }
              : {}),
            ...(percent !== undefined && percent !== null ? { percent } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async revokeBuildChannelBatteryOffer({
      buildId,
      offerId
    }: {
      buildId: number;
      offerId: number;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/build/${buildId}/channel/battery-offers/${offerId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async assignBuildChannelCliAgent({
      buildId,
      agentName,
      providerLabel,
      dailyTaskLimit,
      setAsDefault
    }: {
      buildId: number;
      agentName: string;
      providerLabel?: string;
      dailyTaskLimit?: number | null;
      setAsDefault?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/channel/cli-agents`,
          {
            agentName,
            ...(providerLabel !== undefined ? { providerLabel } : {}),
            ...(dailyTaskLimit !== undefined ? { dailyTaskLimit } : {}),
            ...(setAsDefault !== undefined ? { setAsDefault } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async updateBuildChannelCliAgent({
      buildId,
      agentId,
      agentName,
      providerLabel,
      dailyTaskLimit,
      isEnabled
    }: {
      buildId: number;
      agentId: number;
      agentName?: string;
      providerLabel?: string;
      dailyTaskLimit?: number | null;
      isEnabled?: boolean;
    }) {
      try {
        const { data } = await request.patch(
          `${URL}/build/${buildId}/channel/cli-agents/${agentId}`,
          {
            ...(agentName !== undefined ? { agentName } : {}),
            ...(providerLabel !== undefined ? { providerLabel } : {}),
            ...(dailyTaskLimit !== undefined ? { dailyTaskLimit } : {}),
            ...(isEnabled !== undefined ? { isEnabled } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async removeBuildChannelCliAgent({
      buildId,
      agentId
    }: {
      buildId: number;
      agentId: number;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/build/${buildId}/channel/cli-agents/${agentId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async setBuildChannelDefaultRunner({
      buildId,
      defaultCliAgentId
    }: {
      buildId: number;
      defaultCliAgentId: number | null;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/build/${buildId}/channel/default-runner`,
          { defaultCliAgentId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async fallbackBuildChannelCliTask({
      buildId,
      taskId
    }: {
      buildId: number;
      taskId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/channel/cli-tasks/${taskId}/fallback`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async cancelBuildChannelCliTask({
      buildId,
      taskId
    }: {
      buildId: number;
      taskId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/channel/cli-tasks/${taskId}/cancel`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async completeProjectChannelProposal({
      buildId,
      messageId,
      artifactVersionId,
      diffSummary,
      replyContent,
      status
    }: {
      buildId: number;
      messageId: number;
      artifactVersionId?: number;
      diffSummary?: unknown;
      replyContent?: string;
      status?: 'preview_ready' | 'failed';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-channel/proposals/${messageId}/complete`,
          {
            artifactVersionId,
            diffSummary,
            ...(typeof replyContent === 'string' ? { replyContent } : {}),
            status
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async dismissProjectChannelProposal({
      buildId,
      messageId
    }: {
      buildId: number;
      messageId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-channel/proposals/${messageId}/dismiss`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async toggleProjectChannelVote({
      buildId,
      messageId,
      voteKind
    }: {
      buildId: number;
      messageId: number;
      voteKind: 'upvote_idea' | 'playtest_fixed' | 'playtest_bug';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-channel/messages/${messageId}/vote`,
          { voteKind },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async grantProjectChannelCredit({
      buildId,
      userId,
      role,
      sourceMessageId,
      artifactVersionId,
      note
    }: {
      buildId: number;
      userId: number;
      role: 'idea' | 'builder' | 'playtester';
      sourceMessageId?: number;
      artifactVersionId?: number;
      note?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/project-channel/credits`,
          { userId, role, sourceMessageId, artifactVersionId, note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildChannelShareholderAsks({ buildId }: { buildId: number }) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/channel/shareholder-asks`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async setBuildShareholderAskSetting({
      buildId,
      allowShareholderAsk
    }: {
      buildId: number;
      allowShareholderAsk: boolean;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/build/${buildId}/channel/shareholder-ask-setting`,
          { allowShareholderAsk },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async createBuildShareholderAsk({
      buildId,
      messageId
    }: {
      buildId: number;
      messageId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/channel/shareholder-asks`,
          { messageId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async voteBuildShareholderAsk({
      buildId,
      requestId,
      vote
    }: {
      buildId: number;
      requestId: number;
      vote: 'yes' | 'no';
    }) {
      try {
        const { data } = await request.put(
          `${URL}/build/${buildId}/channel/shareholder-asks/${requestId}/vote`,
          { vote },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async decideBuildShareholderAsk({
      buildId,
      requestId,
      decision
    }: {
      buildId: number;
      requestId: number;
      decision: 'approve' | 'dismiss';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/channel/shareholder-asks/${requestId}/decide`,
          { decision },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async loadBuildProjectShares(buildId: number) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/shares`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async enableBuildProjectShares(
      buildId: number,
      dividendMode: 'revenue_share' | 'platform_pool' = 'revenue_share'
    ) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/shares/enable`,
          { dividendMode },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async grantBuildProjectShares({
      buildId,
      recipientUserId,
      shares,
      roleLabel,
      roleNote,
      creditId,
      clientRequestId
    }: {
      buildId: number;
      recipientUserId: number;
      shares: number;
      roleLabel?: 'team' | 'backer';
      roleNote?: string;
      creditId?: number;
      clientRequestId?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/shares/grant`,
          {
            recipientUserId,
            shares,
            roleLabel,
            roleNote,
            creditId,
            clientRequestId
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    }
  };
}
