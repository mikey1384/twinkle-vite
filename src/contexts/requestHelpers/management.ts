import type { SignupReason } from '~/helpers/signupReason';
import request from './axiosInstance';
import URL from '~/constants/URL';
import { RequestHelpers } from '~/types';
import axios from 'axios';

interface AiCostEventCursor {
  createdAt: number;
  sourceRank: number;
  eventId: number;
}

function appendAiCostEventCursor(
  params: URLSearchParams,
  cursor?: AiCostEventCursor | null
) {
  if (!cursor) return;
  params.set('beforeCreatedAt', String(cursor.createdAt));
  params.set('beforeSourceRank', String(cursor.sourceRank));
  params.set('beforeEventId', String(cursor.eventId));
}

export default function managementRequestHelpers({
  auth,
  handleError
}: RequestHelpers) {
  // Build review requests (XP & Coin rewards, project room, file storage, card
  // crafting): one queue for Mikey, plus the card crafting creator calls the
  // workspace notice needs. Errors carry the server's plain message.
  function reviewRequestError(error: unknown, fallback: string) {
    return new Error(
      axios.isAxiosError(error)
        ? error.response?.data?.error || error.message
        : fallback
    );
  }

  return {
    async loadBuildReviewRequests({
      status,
      type,
      cursor
    }: {
      status?: string;
      type?: string;
      cursor?: string | null;
    } = {}) {
      try {
        const { data } = await request.get(`${URL}/build/review-requests`, {
          ...auth(),
          params: {
            ...(status ? { status } : {}),
            ...(type ? { type } : {}),
            ...(cursor ? { cursor } : {})
          }
        });
        return data;
      } catch (error) {
        throw reviewRequestError(error, 'Could not load the review queue.');
      }
    },
    async loadBuildReviewRequest(type: string, id: number) {
      try {
        const { data } = await request.get(
          `${URL}/build/review-requests/${encodeURIComponent(type)}/${id}`,
          { ...auth(), params: { files: 0 } }
        );
        return data;
      } catch (error) {
        throw reviewRequestError(error, 'Could not load this request.');
      }
    },
    async decideBuildReviewRequest({
      type,
      id,
      decision,
      reason,
      sizeBytes
    }: {
      type: string;
      id: number;
      decision: 'approve' | 'reject' | 'revoke';
      reason?: string;
      sizeBytes?: number | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/build/review-requests/${encodeURIComponent(type)}/${id}`,
          {
            decision,
            reason: reason || '',
            ...(sizeBytes ? { sizeBytes } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        throw reviewRequestError(error, 'Could not save this decision.');
      }
    },
    async loadBuildCardCraftSettings(buildId: number) {
      try {
        const { data } = await request.get(
          `${URL}/build/${buildId}/cardcraft`,
          auth()
        );
        return data;
      } catch (error) {
        throw reviewRequestError(
          error,
          'Could not check card crafting approval.'
        );
      }
    },
    async requestBuildCardCraftReview(buildId: number) {
      try {
        const { data } = await request.post(
          `${URL}/build/${buildId}/cardcraft/reviews`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        throw reviewRequestError(error, 'Could not send the request.');
      }
    },
    async addAccountType(accountType: string) {
      try {
        const { data } = await request.post(
          `${URL}/user/management/accountType`,
          { accountType },
          auth()
        );
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async changeAccountType({
      userId,
      selectedAccountType
    }: {
      userId: number;
      selectedAccountType: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/management/moderator`,
          { userId, selectedAccountType },
          auth()
        );
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadModerators() {
      try {
        const {
          data: { moderators }
        } = await request.get(`${URL}/user/management/moderator`, auth());
        return moderators;
      } catch (error) {
        // the list is for approved teachers, staff types and the admin; the
        // page only renders it for staff, so a refusal is just an empty list
        // (after the usual handling, e.g. a dead session's 401)
        try {
          return await handleError(error);
        } catch (handledError: any) {
          if (handledError?.status === 401 || handledError?.status === 403) {
            return [];
          }
          throw handledError;
        }
      }
    },
    async loadModeratorsCSV() {
      try {
        const { data } = await axios.get(
          `${URL}/user/management/moderator/csv`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadWealthData() {
      try {
        const { data } = await request.get(`${URL}/user/management/wealth`);
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadWealthDataCSV() {
      try {
        const { data } = await axios.get(`${URL}/user/management/wealth/csv`);
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAiCostReport(days: number) {
      try {
        const { data } = await request.get(
          `${URL}/management/ai-costs/report?days=${days}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAiCostEvents({
      days,
      cursor
    }: {
      days: number;
      cursor?: AiCostEventCursor | null;
    }) {
      try {
        const params = new URLSearchParams({
          days: String(days)
        });
        appendAiCostEventCursor(params, cursor);
        const { data } = await request.get(
          `${URL}/management/ai-costs/events?${params.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAiCostAccount({
      days,
      userId
    }: {
      days: number;
      userId: number;
    }) {
      try {
        const params = new URLSearchParams({
          days: String(days),
          userId: String(userId)
        });
        const { data } = await request.get(
          `${URL}/management/ai-costs/account?${params.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAiCostAccountEvents({
      days,
      userId,
      cursor
    }: {
      days: number;
      userId: number;
      cursor?: AiCostEventCursor | null;
    }) {
      try {
        const params = new URLSearchParams({
          days: String(days),
          userId: String(userId)
        });
        appendAiCostEventCursor(params, cursor);
        const { data } = await request.get(
          `${URL}/management/ai-costs/account/events?${params.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAiCostReportCSV(days: number) {
      try {
        const { data } = await request.get(
          `${URL}/management/ai-costs/report.csv?days=${days}`,
          {
            ...auth(),
            responseType: 'blob'
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadTwinkleAiCostsPaymentOverview({
      checkoutSessionId
    }: {
      checkoutSessionId?: string;
    } = {}) {
      try {
        const params = new URLSearchParams({
          invoiceLimit: '24',
          subscriptionLimit: '10'
        });
        if (checkoutSessionId) {
          params.set('checkoutSessionId', checkoutSessionId);
        }
        const { data } = await request.get(
          `${URL}/billing/twinkle-ai-costs/payment?${params.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setTwinkleAiCostsPaymentActive(active: boolean) {
      try {
        const { data } = await request.post(
          `${URL}/billing/twinkle-ai-costs/payment-active`,
          {
            active,
            successPath: '/management/payment',
            cancelPath: '/management/payment'
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async createTwinkleInfraCostsCheckoutSession() {
      try {
        const { data } = await request.post(
          `${URL}/billing/twinkle-infra-costs/checkout-session`,
          {
            successPath: '/management/payment',
            cancelPath: '/management/payment'
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async createTwinkleAiCostsPortalSession() {
      try {
        const { data } = await request.post(
          `${URL}/billing/twinkle-ai-costs/portal-session`,
          {
            returnPath: '/management/payment'
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAiCostRiskGroup({
      days,
      riskKeyType,
      riskKeyHash
    }: {
      days: number;
      riskKeyType: string;
      riskKeyHash: string;
    }) {
      try {
        const params = new URLSearchParams({
          days: String(days),
          riskKeyType,
          riskKeyHash
        });
        const { data } = await request.get(
          `${URL}/management/ai-costs/risk-group?${params.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAiCostRiskGroupEvents({
      days,
      riskKeyType,
      riskKeyHash,
      cursor
    }: {
      days: number;
      riskKeyType: string;
      riskKeyHash: string;
      cursor?: AiCostEventCursor | null;
    }) {
      try {
        const params = new URLSearchParams({
          days: String(days),
          riskKeyType,
          riskKeyHash
        });
        appendAiCostEventCursor(params, cursor);
        const { data } = await request.get(
          `${URL}/management/ai-costs/risk-group/events?${params.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAiEnergyManualIdentityBuckets({
      bucketId,
      days
    }: {
      bucketId?: number;
      days: number;
    }) {
      try {
        const params = new URLSearchParams({
          days: String(days)
        });
        if (bucketId) {
          params.set('bucketId', String(bucketId));
        }
        const { data } = await request.get(
          `${URL}/management/ai-costs/manual-identity-buckets?${params.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async createAiEnergyManualIdentityBucket({
      label,
      note
    }: {
      label: string;
      note?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/management/ai-costs/manual-identity-buckets`,
          { label, note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateAiEnergyManualIdentityBucket({
      bucketId,
      label
    }: {
      bucketId: number;
      label: string;
    }) {
      try {
        const { data } = await request.patch(
          `${URL}/management/ai-costs/manual-identity-buckets/${bucketId}`,
          { label },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async saveAiEnergyManualIdentityRule({
      bucketId,
      matchType,
      userId,
      email,
      riskKeyType,
      riskKeyHash,
      riskKeyValue,
      note,
      explicitEmailRule
    }: {
      bucketId: number;
      matchType: 'email' | 'user' | 'risk_key';
      userId?: number;
      email?: string;
      riskKeyType?: string;
      riskKeyHash?: string;
      riskKeyValue?: string;
      note?: string;
      explicitEmailRule?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/management/ai-costs/manual-identity-buckets/${bucketId}/rules`,
          {
            matchType,
            userId,
            email,
            riskKeyType,
            riskKeyHash,
            riskKeyValue,
            note,
            explicitEmailRule
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async disableAiEnergyManualIdentityRule(ruleId: number) {
      try {
        const { data } = await request.delete(
          `${URL}/management/ai-costs/manual-identity-rules/${ruleId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async migrateLegacyBansIntoBucket() {
      try {
        const { data } = await request.post(
          `${URL}/management/ai-costs/manual-identity-buckets/migrate-legacy`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async mergeAiEnergyManualIdentityBuckets({
      sourceBucketIds,
      label
    }: {
      sourceBucketIds: number[];
      label: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/management/ai-costs/manual-identity-buckets/merge`,
          { sourceBucketIds, label },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async addAiEnergyManualIdentityAccount({
      bucketId,
      userId,
      note
    }: {
      bucketId: number;
      userId: number;
      note?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/management/ai-costs/manual-identity-buckets/${bucketId}/account`,
          { userId, note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async addAiEnergyManualIdentityIpSignal({
      bucketId,
      ip,
      note,
      includePrefix,
      scope
    }: {
      bucketId: number;
      ip: string;
      note?: string;
      includePrefix?: boolean;
      scope?: 'full' | 'signup';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/management/ai-costs/manual-identity-buckets/${bucketId}/ip`,
          { ip, note, includePrefix, scope },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setAiEnergyManualIdentityBucketBan({
      bucketId,
      isBanned,
      banScope,
      banMessage
    }: {
      bucketId: number;
      isBanned: boolean;
      banScope?: 'full' | 'signup';
      banMessage?: string;
    }) {
      try {
        const { data } = await request.patch(
          `${URL}/management/ai-costs/manual-identity-buckets/${bucketId}/ban`,
          { isBanned, banScope, banMessage },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadHomeFeedPerformanceReport(hours: number) {
      try {
        const { data } = await request.get(
          `${URL}/management/home-feed-performance/report?hours=${hours}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAICardIssueReport(hours: number) {
      try {
        const { data } = await request.get(
          `${URL}/management/ai-card-issues/report?hours=${hours}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadEffortLevelPerformanceReport(hours: number) {
      try {
        const { data } = await request.get(
          `${URL}/management/performance/effort-level/report?hours=${hours}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadGrammarPerformanceReport(hours: number) {
      try {
        const { data } = await request.get(
          `${URL}/management/performance/grammar/report?hours=${hours}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadHomeFeedPerformanceExport({
      hours,
      format
    }: {
      hours: number;
      format: 'csv' | 'json';
    }) {
      try {
        const { data } = await request.get(
          `${URL}/management/home-feed-performance/export.${format}?hours=${hours}`,
          {
            ...auth(),
            responseType: 'blob'
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadPerformanceExport({
      hours,
      source,
      format
    }: {
      hours: number;
      source: string;
      format: 'csv' | 'json';
    }) {
      try {
        const { data } = await request.get(
          `${URL}/management/performance/export.${format}?source=${encodeURIComponent(
            source
          )}&hours=${hours}`,
          {
            ...auth(),
            responseType: 'blob'
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadNotableUsers() {
      try {
        const {
          data: { notableUsers }
        } = await request.get(`${URL}/management/notable-users`, auth());
        return notableUsers;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadNotableUsersCSV() {
      try {
        const { data } = await request.get(
          `${URL}/management/notable-users.csv`,
          {
            ...auth(),
            responseType: 'blob'
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // ranked by the site (twinkle-api notableScoring.ts), Mikey decides
    async loadNotableSuggestions({
      archetype,
      limit = 30
    }: {
      archetype?: string | null;
      limit?: number;
    } = {}) {
      try {
        const params = new URLSearchParams({ limit: String(limit) });
        if (archetype) params.set('archetype', archetype);
        const { data } = await request.get(
          `${URL}/management/notable-users/suggestions?${params.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadNotableReview() {
      try {
        const { data } = await request.get(
          `${URL}/management/notable-users/review`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async dismissNotableSuggestion({
      userId,
      note
    }: {
      userId: number;
      note: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/management/notable-users/suggestions/${userId}/dismiss`,
          { note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async addNotableUser(userId: number) {
      try {
        const { data } = await request.post(
          `${URL}/management/notable-users`,
          { userId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadNotableUsersAnalytics({
      start,
      end,
      granularity
    }: {
      start: number;
      end: number;
      granularity: 'day' | 'month' | 'year';
    }) {
      try {
        const { data } = await request.get(
          `${URL}/management/notable-users/analytics?start=${start}&end=${end}&granularity=${granularity}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadNotableUserAnalytics({
      userId,
      start,
      end,
      granularity
    }: {
      userId: number;
      start: number;
      end: number;
      granularity: 'day' | 'month' | 'year';
    }) {
      try {
        const { data } = await request.get(
          `${URL}/management/notable-users/${userId}/analytics?start=${start}&end=${end}&granularity=${granularity}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async clearHomeFeedPerformanceData(hours: number) {
      try {
        const { data } = await request.delete(
          `${URL}/management/home-feed-performance/events?hours=${hours}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadBuildWorldTelemetryReport({
      buildId,
      hours
    }: {
      buildId: number;
      hours: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/management/build-world-telemetry/report?buildId=${buildId}&hours=${hours}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadBuildWorldTelemetryExport({
      buildId,
      hours,
      format
    }: {
      buildId: number;
      hours: number;
      format: 'csv' | 'json';
    }) {
      try {
        const { data } = await request.get(
          `${URL}/management/build-world-telemetry/export.${format}?buildId=${buildId}&hours=${hours}`,
          {
            ...auth(),
            responseType: 'blob'
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async clearBuildWorldTelemetry({
      buildId,
      hours
    }: {
      buildId: number;
      hours: number;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/management/build-world-telemetry/events?buildId=${buildId}&hours=${hours}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async addModerators(newModerators: { id: number; userType: string }[]) {
      try {
        const {
          data: { moderators }
        } = await request.post(
          `${URL}/user/management/moderator`,
          { newModerators },
          auth()
        );
        return moderators;
      } catch (error) {
        return handleError(error);
      }
    },
    async addSupermods(supermods: { userId: number; role: string }[]) {
      try {
        const {
          data: { supermods: newSupermods }
        } = await request.post(
          `${URL}/user/management/supermod`,
          { supermods },
          auth()
        );
        return Promise.resolve(newSupermods);
      } catch (error) {
        return handleError(error);
      }
    },
    async approveRequest({
      type,
      data,
      isApproved,
      userId
    }: {
      type: string;
      data: {
        dob?: string;
        fingerprint?: string;
        itemId?: number;
        orderId?: number;
      };
      isApproved: boolean;
      userId: number;
    }) {
      try {
        const params = { isApproved, userId, data, type };
        const {
          data: { status }
        } = await request.put(
          `${URL}/management/approval/${type}`,
          params,
          auth()
        );
        return status;
      } catch (error) {
        return handleError(error);
      }
    },
    async changeSupermodRole({
      userId,
      role
    }: {
      userId: number;
      role?: string;
    }) {
      try {
        const {
          data: { unlockedAchievementIds, level, achievementPoints, title }
        } = await request.put(
          `${URL}/user/management/supermod`,
          { userId, role },
          auth()
        );
        return {
          unlockedAchievementIds,
          level,
          achievementPoints,
          title
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async checkDobApprovalSubmission() {
      try {
        const {
          data: { isSubmitted, content, status, hasSignupReason }
        } = await request.get(`${URL}/management/approval/dob`, auth());
        return {
          isSubmitted,
          content,
          status,
          hasSignupReason
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async convertUser(userId: number) {
      try {
        const {
          data: { success }
        } = await request.put(`${URL}/management/convert`, { userId }, auth());
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteMessagePermanently({ messageId }: { messageId: number }) {
      try {
        const {
          data: { success }
        } = await request.delete(
          `${URL}/chat/message/permanently?messageId=${messageId}`,
          auth()
        );
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async deletePostPermanently({
      contentId,
      contentType
    }: {
      contentId: number;
      contentType: string;
    }) {
      try {
        const {
          data: { success }
        } = await request.delete(
          `${URL}/content/permanently?contentId=${contentId}&contentType=${contentType}`,
          auth()
        );
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async grantAchievements({
      targetUserIds,
      achievementType
    }: {
      targetUserIds: number[];
      achievementType: string;
    }) {
      try {
        const {
          data: { results }
        } = await request.post(
          `${URL}/management/grant`,
          { targetUserIds, achievementType },
          auth()
        );
        return results;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAccountTypes() {
      try {
        const { data } = await request.get(
          `${URL}/user/management/accountType`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteAccountType(accountTypeLabel: string) {
      try {
        const {
          data: { success }
        } = await request.delete(
          `${URL}/user/management/accountType?accountTypeLabel=${accountTypeLabel}`,
          auth()
        );
        return Promise.resolve(success);
      } catch (error) {
        return handleError(error);
      }
    },
    async editAccountType({
      label,
      editedAccountType
    }: {
      label: string;
      editedAccountType: string;
    }) {
      try {
        const {
          data: { success }
        } = await request.put(
          `${URL}/user/management/accountType`,
          {
            label,
            editedAccountType
          },
          auth()
        );
        return Promise.resolve(success);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAllAchievements() {
      try {
        const { data } = await request.get(`${URL}/management/achievements`);
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMeetupReviewEvidence({
      userId,
      crewId,
      revocation = false
    }: {
      userId?: number;
      crewId?: number;
      revocation?: boolean;
    }) {
      try {
        const path = crewId
          ? `/user/meetup-quest/crews/${crewId}/checkin-review`
          : `/management/approval/meetup/${revocation ? 'revocation' : 'evidence'}?userId=${userId}`;
        const { data } = await request.get(`${URL}${path}`, auth());
        return data;
      } catch (error) { return handleError(error); }
    },
    async decideMeetupCrewCompletion({ crewId, isApproved, fingerprint }: { crewId: number; isApproved: boolean; fingerprint: string }) {
      try {
        const { data } = await request.post(`${URL}/user/meetup-quest/crews/${crewId}/checkin-review`, { isApproved, fingerprint }, auth());
        return data;
      } catch (error) { return handleError(error); }
    },
    async makeRequesterParent(userId: number) {
      try {
        const {
          data: { status }
        } = await request.put(
          `${URL}/management/approval/dob/parent`,
          { userId },
          auth()
        );
        return status;
      } catch (error) {
        return handleError(error);
      }
    },
    async approveRequesterAsStaff(userId: number) {
      try {
        const {
          data: { status }
        } = await request.put(
          `${URL}/management/approval/mentor/staff`,
          { userId },
          auth()
        );
        return status;
      } catch (error) {
        return handleError(error);
      }
    },
    // `yes` null takes the answer back
    async answerParentRequest(answer: { itemId: number; yes: boolean | null }) {
      try {
        const {
          data: { status }
        } = await request.put(
          `${URL}/management/approval/parentLink`,
          answer,
          auth()
        );
        return status;
      } catch (error) {
        return handleError(error);
      }
    },
    // the parent confirms with a card before Mikey answers
    async askParentForCard(itemId: number) {
      try {
        await request.put(
          `${URL}/management/approval/parentLink/card`,
          { itemId },
          auth()
        );
      } catch (error) {
        return handleError(error);
      }
    },
    // a parent's emailed reply; `answer` null takes back "not yet"
    async answerParentReply(answer: {
      itemId: number;
      answer: 'approve' | 'answer' | 'decline' | 'wait' | null;
      text?: string;
    }) {
      try {
        const {
          data: { status }
        } = await request.put(
          `${URL}/management/approval/parentReply`,
          answer,
          auth()
        );
        return status;
      } catch (error) {
        return handleError(error);
      }
    },
    // stop one Learner from building (`refund` ends their plan too), let them go
    // on, or open and close the public link of the version on the card
    async setLearnerAppClosed(
      choice: { itemId: number } & (
        | { closed: boolean; refund?: boolean }
        | { link: boolean }
      )
    ) {
      try {
        const { data } = await request.put(`${URL}/management/approval/learnerApp`, choice, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // a parent's idea or feedback: write back, or mark it read
    async answerParentFeedback(answer: { itemId: number; answer: 'reply' | 'read' | 'letin'; text?: string }) {
      try {
        const {
          data: { status }
        } = await request.put(`${URL}/management/approval/parentFeedback`, answer, auth());
        return status;
      } catch (error) {
        return handleError(error);
      }
    },
    // a parent named their child's hagwon branch: yes enrolls the child
    async answerParentHagwon(answer: { itemId: number; yes: boolean; anyway?: boolean }) {
      try {
        const {
          data: { status }
        } = await request.put(`${URL}/management/approval/parentHagwon`, answer, auth());
        return status;
      } catch (error) {
        return handleError(error);
      }
    },
    // free days about to end without the branch: 14 more, for all or for some
    async answerHagwonEnding(answer: { itemId: number; yes: boolean; userIds?: number[] }) {
      try {
        const {
          data: { status }
        } = await request.put(`${URL}/management/approval/hagwonEnding`, answer, auth());
        return status;
      } catch (error) {
        return handleError(error);
      }
    },
    async answerAccountClosing(answer: { itemId: number; close: boolean }) {
      try {
        const {
          data: { status }
        } = await request.put(`${URL}/management/approval/accountClosing`, answer, auth());
        return status;
      } catch (error) {
        return handleError(error);
      }
    },
    async answerParentProof(answer: { itemId: number; yes: boolean; anyway?: boolean }) {
      try {
        const {
          data: { status }
        } = await request.put(`${URL}/management/approval/parentProof`, answer, auth());
        return status;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadApprovalItemById(approvalId: number) {
      try {
        const { data: approvalItem } = await request.get(
          `${URL}/management/approval/byId?approvalId=${approvalId}`,
          auth()
        );
        return approvalItem;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadApprovalItems() {
      try {
        const { data: approvalItems } = await request.get(
          `${URL}/management/approval`,
          auth()
        );
        return approvalItems;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadBannedUsers() {
      try {
        const { data } = await request.get(
          `${URL}/user/management/banned`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadDeletedContent({
      contentId,
      contentType
    }: {
      contentId: number;
      contentType: string;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/management/deleted/content?contentId=${contentId}&contentType=${contentType}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadDeletedMessage(messageId: number) {
      try {
        const { data } = await request.get(
          `${URL}/management/deleted/message?messageId=${messageId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadDeletedPosts(
      params:
        | string
        | {
            contentType: string;
            limit?: number;
            offset?: number;
            cursor?: {
              timeStamp: number;
              id: number;
            } | null;
          }
    ) {
      try {
        const contentType =
          typeof params === 'string' ? params : params.contentType;
        const limit =
          typeof params === 'string' ? undefined : Number(params.limit);
        const offset =
          typeof params === 'string' ? undefined : Number(params.offset);
        const cursorTimeStamp =
          typeof params === 'string' ? NaN : Number(params.cursor?.timeStamp);
        const cursorId =
          typeof params === 'string' ? NaN : Number(params.cursor?.id);
        const searchParams = new URLSearchParams();
        searchParams.set('contentType', contentType);
        if (Number.isFinite(limit) && (limit as number) > 0) {
          searchParams.set('limit', String(Math.floor(limit as number)));
        }
        if (Number.isFinite(cursorTimeStamp) && Number.isFinite(cursorId)) {
          searchParams.set(
            'cursorTimeStamp',
            String(Math.floor(cursorTimeStamp))
          );
          searchParams.set('cursorId', String(Math.floor(cursorId)));
        }
        if (Number.isFinite(offset) && (offset as number) >= 0) {
          searchParams.set('offset', String(Math.floor(offset as number)));
        }
        const { data } = await request.get(
          `${URL}/management/deleted?${searchParams.toString()}`,
          auth()
        );
        if (Array.isArray(data)) {
          return {
            items: data,
            hasMore: false,
            nextOffset: null,
            nextCursor: null
          };
        }
        return {
          items: Array.isArray(data?.items) ? data.items : [],
          hasMore: !!data?.hasMore,
          nextOffset:
            typeof data?.nextOffset === 'number' ? data.nextOffset : null,
          nextCursor:
            Number.isFinite(Number(data?.nextCursor?.timeStamp)) &&
            Number.isFinite(Number(data?.nextCursor?.id))
              ? {
                  timeStamp: Number(data.nextCursor.timeStamp),
                  id: Number(data.nextCursor.id)
                }
              : null
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadModificationItem(modificationId: number) {
      try {
        const { data: modificationItem } = await request.get(
          `${URL}/management/modification${
            modificationId ? `?modificationId=${modificationId}` : ''
          }}`,
          auth()
        );
        return modificationItem;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadSupermods() {
      try {
        const {
          data: { supermods }
        } = await request.get(`${URL}/user/management/supermod`);
        return supermods;
      } catch (error) {
        return handleError(error);
      }
    },
    async retryDobApproval(dob: string, signupReason?: SignupReason) {
      try {
        const {
          data: { status }
        } = await request.put(
          `${URL}/management/approval/dob/retry`,
          { dob, signupReason },
          auth()
        );
        return status;
      } catch (error) {
        return handleError(error);
      }
    },
    async revertApproval({
      userId,
      type,
      fingerprint
    }: {
      userId: number;
      type: string;
      fingerprint?: string;
    }) {
      try {
        const {
          data: { status }
        } = await request.put(
          `${URL}/management/approval/revert`,
          { userId, approvalType: type, fingerprint },
          auth()
        );
        return status;
      } catch (error) {
        return handleError(error);
      }
    },
    async submitDobForApproval(dob: string, signupReason?: SignupReason) {
      try {
        const data = await request.post(
          `${URL}/management/approval/dob`,
          { dob, signupReason },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateBanStatus({
      userId,
      banStatus
    }: {
      userId: number;
      banStatus: object;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/management/banned`,
          { userId, banStatus },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAICardForImageRegeneration(cardId: number) {
      try {
        const { data } = await request.get(
          `${URL}/management/ai-card-image?cardId=${cardId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // a hagwon branch's own waiting students (errors go to the page)
    async loadHagwonStudents() {
      const { data } = await request.get(
        `${URL}/management/hagwon-students`,
        auth()
      );
      return data;
    },
    async manageHagwonSheet(answer: Record<string, unknown>) {
      const { data } = await request.post(`${URL}/management/hagwon-students/sheet`, answer, auth());
      return data;
    },
    async messageHagwonStaff(text: string) {
      const { data } = await request.post(`${URL}/management/hagwon-students/message`, { text }, auth());
      return data;
    },
    async leaveHagwonBranch(answer: {
      branchKey: string;
      who: { userId: number } | { name: string } | null;
    }) {
      const { data } = await request.post(`${URL}/management/hagwon-students/not-me`, answer, auth());
      return data;
    },
    async undoLeaveHagwonBranch(branchKey: string) {
      const { data } = await request.post(`${URL}/management/hagwon-students/not-me/undo`, { branchKey }, auth());
      return data;
    },
    async answerBranchChecker(answer: { itemId: number; yes: boolean; username?: string }) {
      const { data } = await request.post(`${URL}/management/approval/branchChecker`, answer, auth());
      return data;
    },
    async answerHagwonStudents(answer: {
      branchKey: string;
      userIds: number[];
      yes: boolean;
    }) {
      const { data } = await request.post(
        `${URL}/management/hagwon-students/answer`,
        answer,
        auth()
      );
      return data;
    },
    // what branch staff did with their check emails (Mikey only)
    async loadHagwonStaffActivity() {
      const { data } = await request.get(`${URL}/management/hagwon-students/activity`, auth());
      return data;
    },
    // the check email's own list: its token, never a session
    async loadHagwonCheck(token: string) {
      const { data } = await request.post(`${URL}/management/hagwon-check/list`, { token });
      return data;
    },
    async answerHagwonCheck(answer: { token: string; userIds: number[]; yes: boolean }) {
      const { data } = await request.post(`${URL}/management/hagwon-check/answer`, answer);
      return data;
    },
    async keepHagwonCheckStep(step: { token: string; step: string; visit: string; phone: boolean }) {
      const { data } = await request.post(`${URL}/management/hagwon-check/step`, step);
      return data;
    },
    // Mikey's own letter drafts (Mikey only; nothing is sent from here)
    async loadLetters() {
      try {
        const { data } = await request.get(`${URL}/management/letters`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async addLetter(letter: Record<string, unknown>) {
      try {
        const { data } = await request.post(
          `${URL}/management/letters`,
          letter,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async saveLetter(letterId: number, letter: Record<string, unknown>) {
      try {
        const { data } = await request.put(
          `${URL}/management/letters/${letterId}`,
          letter,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setLetterDeleted(letterId: number, deleted: boolean) {
      try {
        const { data } = await request.put(
          `${URL}/management/letters/${letterId}/deleted`,
          { deleted },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Mikey's Apprentice applications (Mikey only; read-only)
    async loadApprenticeApplications() {
      try {
        const { data } = await request.get(
          `${URL}/management/apprentice/applications`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadApprenticeApplicationDetail(userId: number) {
      try {
        const { data } = await request.get(
          `${URL}/management/apprentice/applications/${userId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async regenerateAICardImage({
      cardId,
      prompt
    }: {
      cardId: number;
      prompt?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/management/ai-card-image/regenerate`,
          { cardId, prompt },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    }
  };
}
