import { readChildLimits } from '~/helpers/childLimitResponse';
import { readPromoArrival } from '~/helpers/promoArrival';
import type { Change, Preferences, ResponseData } from '~/containers/Profile/Body/Highlights/model';
import {
  type AiImageQuality,
  type OpenAiImageModel
} from '~/helpers/aiImageModels';
import {
  TWINKLE_WORLD_VERSION,
  type TwinkleWorldPreference
} from '~/helpers/twinkleWorldEmail';
import request from './axiosInstance';
import axios from 'axios';
import URL from '~/constants/URL';
import { trackEvent } from '~/helpers/analytics';
import {
  postClientFeatureHealth,
  type ClientFeatureHealthPayload
} from '~/helpers/featureHealthBeacon';
import { clientVersion } from '~/constants/defaultValues';
import { RequestHelpers } from '~/types';
import { queryStringForArray } from '~/helpers/stringHelpers';
import {
  getTwinkleDeviceId,
  persistAuthToken
} from '~/helpers/userDataHelpers';
import type {
  ChatNotificationPreferences,
  ChatNotificationSettings
} from '~/types/chat';
import { SITE_NAME } from '~/constants/siteBrand';
import { getEmailTicket, rememberEmailTicket } from '~/helpers/signupPasses';
import type { SignupReason } from '~/helpers/signupReason';
import {
  buildLoadUsersQueryString,
  type LoadUsersParams
} from '~/contexts/User/directoryPagination';
import { withLoadedProfileAppearance } from '~/helpers/profileAppearance';
import {
  bindRequestToAccount,
  isAccountChangedError
} from '~/helpers/authTokenIdentity';

interface GuardianConsentView {
  status: 'pending' | 'approved' | 'declined' | 'expired' | 'used';
  childFirstName: string;
  inviteSource: 'guest' | 'minecraft' | 'app' | 'app-account' | 'direct';
  inviterName: string;
  minecraftName?: string;
  expiresAt: number;
}

const SESSION_STORAGE_ERROR_MESSAGE = `${SITE_NAME} could not save your login on this device. Check that browser storage is enabled, then try again.`;

function createSessionPersistenceError(code: string, message: string) {
  const error: any = new Error(message);
  error.status = 500;
  error.code = code;
  return error;
}

function persistReturnedSessionToken(
  token: unknown,
  options: { preserveNavSession?: boolean } = {}
) {
  if (typeof token !== 'string' || !token) {
    throw createSessionPersistenceError(
      'auth_session_missing',
      `${SITE_NAME} did not receive a login session. Please try again.`
    );
  }
  if (!persistAuthToken(token, options)) {
    throw createSessionPersistenceError(
      'auth_token_storage_unavailable',
      SESSION_STORAGE_ERROR_MESSAGE
    );
  }
}

export default function userRequestHelpers({
  auth,
  handleError,
  token
}: RequestHelpers) {
  return {
    async loadHighlights(username: string, token?: string): Promise<ResponseData> {
      const url = `${URL}/user/highlights`;
      const response = token !== undefined
        ? await request.post(`${url}/resolve`, { username, token }, auth())
        : await request.get(url, { ...auth(), params: { username } });
      return response.data;
    },
    async previewHighlights(id: number, memberCustomizationJson: Preferences): Promise<ResponseData> {
      return (await request.post(`${URL}/user/highlights/${id}/preview`, { memberCustomizationJson }, auth())).data;
    },
    async saveHighlights(id: number, change: Change): Promise<ResponseData> {
      return (await request.patch(`${URL}/user/highlights/${id}`, change, auth())).data;
    },
    async manageHighlightsLink(id: number, change: Change, revoke: boolean): Promise<ResponseData> {
      const url = `${URL}/user/highlights/${id}/link`;
      return (revoke
        ? await request.delete(url, { ...auth(), data: change })
        : await request.post(url, change, auth())).data;
    },
    async loadUserProjectPortfolio(userId: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/${userId}/project-portfolio`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async checkIfPasswordMatches(password: string) {
      try {
        const {
          data: { passwordMatches }
        } = await request.get(
          `${URL}/user/password?password=${password}`,
          auth()
        );
        return passwordMatches;
      } catch (error) {
        return handleError(error);
      }
    },
    async checkIfUsernameExists(username: string) {
      try {
        const {
          data: { exists }
        } = await request.get(
          `${URL}/user/username/exists?username=${username}`,
          auth()
        );
        return exists;
      } catch (error) {
        return handleError(error);
      }
    },
    async changePassword({
      password,
      resetToken
    }: {
      password: string;
      resetToken: string;
    }) {
      let data;
      try {
        ({ data } = await request.put(`${URL}/user/password/reset`, {
          password,
          resetToken
        }));
      } catch (error) {
        return handleError(error);
      }
      persistReturnedSessionToken(data.token);
      return data;
    },
    async changePasswordFromStore({
      currentPassword,
      googleIdToken,
      newPassword
    }: {
      currentPassword: string;
      googleIdToken?: string;
      newPassword: string;
    }) {
      let data;
      try {
        ({ data } = await request.put(
          `${URL}/user/password/change`,
          {
            currentPassword,
            ...(googleIdToken ? { googleIdToken } : {}),
            newPassword
          },
          auth()
        ));
      } catch (error) {
        return handleError(error);
      }
      const { isSuccess, token: nextToken } = data;
      if (isSuccess) {
        persistReturnedSessionToken(nextToken, { preserveNavSession: true });
      }
      return { isSuccess };
    },
    async changeUsername(newUsername: string) {
      try {
        const {
          data: { alreadyExists, coins }
        } = await request.put(`${URL}/user/username`, { newUsername }, auth());
        return { alreadyExists, coins };
      } catch (error) {
        return handleError(error);
      }
    },
    async updateImageGenerationSettings({
      engine,
      followUpEngine,
      model,
      followUpModel,
      quality,
      followUpQuality
    }: {
      engine?: 'gemini' | 'openai';
      followUpEngine?: 'gemini' | 'openai';
      model?: OpenAiImageModel;
      followUpModel?: OpenAiImageModel;
      quality?: AiImageQuality;
      followUpQuality?: AiImageQuality;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/settings/imageGeneration`,
          {
            engine,
            followUpEngine,
            model,
            followUpModel,
            quality,
            followUpQuality
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateGrammarblesSettings({
      sound,
      music
    }: {
      sound?: boolean;
      music?: boolean;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/settings/grammarbles`,
          { sound, music },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // The member's own Zero or Ciel, kept on the account (every device).
    async updateHomeAssistant(assistant: 'Zero' | 'Ciel') {
      try {
        const { data } = await request.put(
          `${URL}/user/settings/assistant`,
          { assistant },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // How Zero and Ciel open everywhere: 'saved' (main chat) or 'temporary'
    // (Quick Ask). Kept on the account, so it follows every device.
    async updateAssistantMode(mode: 'saved' | 'temporary') {
      try {
        const { data } = await request.put(
          `${URL}/user/settings/assistant-mode`,
          { mode },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // "Don't let people walk up while I play" (meet people in apps).
    async updateSocialSettings({ walkups }: { walkups: boolean }) {
      try {
        const { data } = await request.put(
          `${URL}/user/settings/social`,
          { walkups },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateImageEditorSettings({
      color,
      recentColors
    }: {
      color?: string;
      recentColors?: string[];
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/settings/imageEditor`,
          { color, recentColors },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async confirmPassword(password: string) {
      try {
        const {
          data: { success }
        } = await request.post(
          `${URL}/user/password/confirm`,
          { password },
          auth()
        );
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async confirmPasswordWithGoogle(googleIdToken: string) {
      try {
        const {
          data: { success }
        } = await request.post(
          `${URL}/user/password/confirm`,
          { googleIdToken },
          auth()
        );
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async deletePreviousUsername(username: string) {
      try {
        const {
          data: { success }
        } = await request.delete(
          `${URL}/user/username/previous?username=${username}`,
          auth()
        );
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteProfilePictures(remainingPictures: object[]) {
      const queryString = queryStringForArray({
        array: remainingPictures,
        originVar: 'id',
        destinationVar: 'remainingPictureIds'
      });
      try {
        const { data } = await request.delete(
          `${URL}/user/picture?${queryString}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteArchivedPicture(pictureId: number) {
      try {
        const { data } = await request.delete(
          `${URL}/user/picture/archive?pictureId=${pictureId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async editRewardComment({
      polishOriginal,
      editedComment,
      contentId
    }: {
      polishOriginal?: string;
      editedComment: string;
      contentId: number;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/reward`,
          { polishOriginal, editedComment, contentId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async resolveLumineRescue(eventType: string, params?: Record<string, any>) {
      try {
        const { data } = await request.post(
          `${URL}/user/lumine-rescue/resolve`,
          { eventType, ...(params || {}) },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async redeemLumineRescue(eventType: string, params?: Record<string, any>) {
      try {
        const { data } = await request.post(
          `${URL}/user/lumine-rescue/redeem`,
          { eventType, ...(params || {}) },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadFeaturedSubjectsOnProfile(userId: number) {
      try {
        const { data: subjects } = await request.get(
          `${URL}/user/featured/subjects?userId=${userId}`,
          auth()
        );
        return subjects;
      } catch (error) {
        return handleError(error);
      }
    },
    async featureSubjectsOnProfile({ selected }: { selected: number[] }) {
      try {
        const { data: subjects } = await request.post(
          `${URL}/user/featured/subjects`,
          { selectedSubjects: selected },
          auth()
        );
        return subjects;
      } catch (error) {
        return handleError(error);
      }
    },
    // Profile "Featured": subjects and the member's own comments, in order.
    async loadProfileFeaturedItems(userId: number) {
      try {
        const {
          data: { items }
        } = await request.get(
          `${URL}/user/featured/items?userId=${userId}`,
          auth()
        );
        return items;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMyProfileFeaturedRefs() {
      try {
        const { data } = await request.get(`${URL}/user/featured/mine`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMyCommentsForFeatured({
      lastId,
      searchText
    }: {
      lastId?: number;
      searchText?: string;
    } = {}) {
      try {
        const params = new URLSearchParams();
        if (lastId) params.set('lastId', String(lastId));
        if (searchText) params.set('searchText', searchText);
        const { data } = await request.get(
          `${URL}/user/featured/candidates/comments?${params.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // The owner's Select/Reorder windows: the whole list (entries they
    // can't open right now come back as unavailable) and its revision.
    async loadMyProfileFeaturedManageList() {
      try {
        const { data } = await request.get(
          `${URL}/user/featured/manage`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // expectedRevision: the list's revision when the window loaded it; a
    // stale save is refused (409, code PROFILE_FEATURED_STALE).
    async saveProfileFeaturedItems(
      items: Array<{ contentType: 'subject' | 'comment'; contentId: number }>,
      expectedRevision?: string
    ) {
      try {
        const { data } = await request.put(
          `${URL}/user/featured/items`,
          { items, expectedRevision },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setCommentFeaturedOnProfile({
      commentId,
      featured,
      position
    }: {
      commentId: number;
      featured: boolean;
      position?: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/featured/comment`,
          { commentId, featured, position },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadPinnedAICardsOnProfile(userId: number) {
      try {
        const config = token?.() ? auth() : undefined;
        const { data } = await request.get(
          `${URL}/user/profile/pinnedAICards?userId=${userId}`,
          config
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadPinnedBuildsOnProfile(userId: number) {
      try {
        const config = token?.() ? auth() : undefined;
        const { data } = await request.get(
          `${URL}/user/profile/pinnedBuilds?userId=${userId}`,
          config
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async pinAICardsOnProfile({ cardIds }: { cardIds: number[] }) {
      try {
        const { data } = await request.put(
          `${URL}/user/profile/pinnedAICards`,
          { cardIds },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async pinBuildsOnProfile({ buildIds }: { buildIds: number[] }) {
      try {
        const { data } = await request.put(
          `${URL}/user/profile/pinnedBuilds`,
          { buildIds },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateProfileSectionOrder(sectionOrder: string[], sectionDisplayModes?: Record<string, string>) {
      try {
        const { data } = await request.put(
          `${URL}/user/profile/sections`,
          { sectionOrder, sectionDisplayModes },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async revokeReward(rewardId: number) {
      try {
        const {
          data: { success }
        } = await request.delete(
          `${URL}/user/reward?rewardId=${rewardId}`,
          auth()
        );
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async recordUserTraffic(pathname: string) {
      if (!token?.()) {
        request.post(`${URL}/user/recordAnonTraffic`, { pathname });
        return {};
      }
      try {
        const { data } = await request.get(
          `${URL}/user/traffic?pathname=${pathname}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Bridge Builder meetup quest (achievement type 'meetup'):
    // /achievements/bridge-builder and the admin review controls there.
    async loadMeetupQuest(crewId?: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest${crewId ? `?crewId=${crewId}` : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMeetupPublicCrew(crewId: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/crews/${crewId}/public`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMeetupCrew(crewId: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/crews/${crewId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateMeetupCrewProfile({
      crewId,
      name,
      about,
      cover
    }: {
      crewId: number;
      name?: string;
      about?: string;
      cover?: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/meetup-quest/crews/${crewId}/profile`,
          { name, about, cover },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setMeetupCrewOpen({
      crewId,
      isOpen
    }: {
      crewId: number;
      isOpen: boolean;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/meetup-quest/crews/${crewId}/open`,
          { isOpen },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async inviteToMeetupCrew({
      crewId,
      username
    }: {
      crewId: number;
      username: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/crews/${crewId}/invites`,
          { username },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async cancelMeetupInvite({
      crewId,
      inviteId
    }: {
      crewId: number;
      inviteId: number;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/user/meetup-quest/crews/${crewId}/invites/${inviteId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async acceptMeetupInvite({
      inviteId,
      branch
    }: {
      inviteId: number;
      branch: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/invites/${inviteId}/accept`,
          { branch },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async declineMeetupInvite(inviteId: number) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/invites/${inviteId}/decline`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async makeMeetupCrewFounder({
      crewId,
      userId
    }: {
      crewId: number;
      userId: number;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/meetup-quest/crews/${crewId}/founder`,
          { userId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async disbandMeetupCrew(crewId: number) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/crews/${crewId}/disband`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Feature Health Telemetry (2.7.74): one allowlisted client health event,
    // through the same direct keepalive sender reportFeatureHealth uses.
    // Logged-out viewers send nothing; every failure (a 404 mid-deploy
    // included) is swallowed and never reaches handleError.
    async recordClientFeatureHealth(payload: ClientFeatureHealthPayload) {
      try {
        if (!auth()?.headers?.authorization) return false;
        return await postClientFeatureHealth({
          auth,
          url: `${URL}/telemetry/client-event`,
          payload
        });
      } catch {
        return false;
      }
    },
    // Bridge Builder funnel telemetry; fire-and-forget, never shown to anyone.
    async trackMeetupQuestView(kind: string) {
      try {
        await request.post(`${URL}/user/meetup-quest/track`, { kind }, auth());
      } catch (_error) {
        // telemetry never interrupts the page
      }
    },
    // Bridge Builder check-ins (QR): my people and the unlock, a fresh code,
    // a scan, and the grown-up's side (a teacher's code, a parent invite, the
    // parent's no-account page)
    async loadMeetupCheckins() {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/checkin`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Bridge Builder path 3: my show-around tours and the next step
    // The welcome greeter and guided tour (twinkle-api helpers/welcomeTour):
    // the stops and words, whether the banner shows, where the member is.
    // fresh: resuming, so read where they are from the server's writer
    async loadWelcomeTour({ fresh = false }: { fresh?: boolean } = {}) {
      try {
        const { data } = await request.get(
          `${URL}/user/welcome-tour${fresh ? '?fresh=1' : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // skip = "Skip tour" (ended early at stopKey); each event is also the
    // daily run's tour telemetry. source: where a tour was started from.
    async updateWelcomeTourState({
      event,
      guide,
      stopKey,
      source,
      runKey,
      runId,
      seq
    }: {
      event: 'shown' | 'start' | 'stop' | 'skip' | 'finish' | 'decline';
      guide?: 'zero' | 'ciel';
      stopKey?: string;
      source?: 'card' | 'banner' | 'chip';
      // runs: the start's key; a step's run and number
      runKey?: string;
      runId?: number;
      seq?: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/welcome-tour/state`,
          { event, guide, stopKey, source, runKey, runId, seq },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // The tour's Lumine stop: makes the project from "What do you want to
    // make?"; on the first tour Twinkle pays its first Lumine run (free).
    // expectFree: the stop showed it as free (the server then sends no
    // prompt if it isn't free by now)
    async startWelcomeTourBuild({
      idea,
      title,
      expectFree = false
    }: {
      idea: string;
      title: string;
      expectFree?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/welcome-tour/build`,
          { idea, title, expectFree },
          auth()
        );
        return data;
      } catch (error: any) {
        // a refusal because a first project exists names it (opened, never
        // remade)
        const project = error?.response?.data?.project;
        try {
          return await handleError(error);
        } catch (handled: any) {
          throw project ? { ...handled, project } : handled;
        }
      }
    },
    async loadBridgeTour() {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/tour`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadBridgeAmbassador() {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/ambassador`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async validateBridgeAmbassadorCode(code: string) {
      try {
        const { data } = await request.get(
          `${URL}/user/bridge-ambassador/validate-code?code=${encodeURIComponent(
            code
          )}`
        );
        return data;
      } catch {
        return { valid: false, handle: null };
      }
    },
    async recordBridgeAmbassadorVisit({
      buildId,
      host,
      by
    }: {
      buildId?: number | null;
      host?: string | null;
      by?: string | null;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/bridge-ambassador/visit`,
          {
            ...(buildId ? { buildId } : {}),
            ...(host ? { host } : {}),
            ...(by ? { by } : {})
          }
        );
        return data;
      } catch {
        return { attributed: false, token: null };
      }
    },
    // Bridge Builder path 3: start a tour with a named friend, or answer one
    async startBridgeTour(username: string) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/tour/invite`,
          { username },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async respondBridgeTour({
      sessionId,
      action
    }: {
      sessionId: string;
      action: 'accept' | 'decline' | 'end';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/tour/${action}`,
          { sessionId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // where a brought-in friend goes in their first two weeks (route pattern
    // only; the server decides whether to record it)
    async trackOnboardingNav({
      route,
      sessionStart
    }: {
      route: string;
      sessionStart?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/onboard-nav`,
          { route, sessionStart: !!sessionStart },
          auth()
        );
        return data?.recorded === true;
      } catch (_error) {
        return false;
      }
    },
    async loadLatestMeetupCheckin() {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/checkin/latest`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async issueMeetupCheckinCode() {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/checkin/code`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // heard / sound: the proximity ladder's sound check (Checkin/soundCode.ts)
    async scanMeetupCheckinCode(
      token: string,
      { heard, sound }: { heard?: string[]; sound?: string } = {}
    ) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/checkin/scan`,
          { token, heard, sound },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMeetupCheckinCodeOwner(token: string) {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/checkin/code-owner?token=${encodeURIComponent(token)}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async issueMeetupCheckinSignupPass(token: string) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/checkin/signup-pass`,
          { token }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async startMeetupWitness() {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/checkin/witness/start`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async endMeetupWitness() {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/checkin/witness/end`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async inviteParentToWitness({
      email,
      language
    }: {
      email?: string;
      language?: 'ko' | 'en';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/checkin/witness/parent-invite`,
          { email, language },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadParentWitnessPage(token: string) {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/witness/parent?token=${encodeURIComponent(token)}`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async openParentWitness(token: string) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/witness/parent/open`,
          { token }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async dismissMeetupNotice(crewId: number) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/notices/${crewId}/dismiss`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // "People you already know on Twinkle" (the viewer's own chats / comment replies)
    async loadMeetupKnownPeople(crewId?: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/known-people${crewId ? `?crewId=${crewId}` : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Bridge Builder branch registry: choices for the pickers, and the admin's
    // review of one branch (the owner alert's card)
    async loadMeetupBranchChoices() {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/branches`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMeetupBranch(branchId: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/branches/${branchId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async reviewMeetupBranch({
      branchId,
      action,
      mergeIntoId,
      note
    }: {
      branchId: number;
      action: 'official' | 'reject' | 'merge';
      mergeIntoId?: number;
      note?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/branches/${branchId}/review`,
          { action, mergeIntoId, note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadInviteCandidateStatuses({
      crewId,
      userIds
    }: {
      crewId: number;
      userIds: number[];
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/crews/${crewId}/invite-status`,
          { userIds },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMyMeetupQuestSummary() {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/me`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async startMeetupCrew(
      params:
        | string
        | { branch: string; name?: string; about?: string; cover?: string }
    ) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/crews`,
          typeof params === 'string' ? { branch: params } : params,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async joinMeetupCrew({
      crewId,
      branch
    }: {
      crewId: number;
      branch: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/crews/${crewId}/join`,
          { branch },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async leaveMeetupCrew(crewId: number) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/crews/${crewId}/leave`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async removeMeetupCrewMember({
      crewId,
      memberId
    }: {
      crewId: number;
      memberId: number;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/user/meetup-quest/crews/${crewId}/members/${memberId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // the crew manager asks a member to correct their branch answer
    async nudgeMeetupBranch({
      crewId,
      userId
    }: {
      crewId: number;
      userId: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/crews/${crewId}/members/${userId}/nudge-branch`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // staff's "who are you" check: admins ask / accept / ask again / withdraw
    async decideMeetupInfoCheck({
      crewId,
      userId,
      action,
      note
    }: {
      crewId: number;
      userId: number;
      action: string;
      note?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/crews/${crewId}/members/${userId}/info-check`,
          { action, note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // admins set a member's branch (an official branch or "Not a Twinkle
    // student") with an optional private note
    async setMeetupMemberBranch({
      crewId,
      userId,
      branch,
      note
    }: {
      crewId: number;
      userId: number;
      branch: string;
      note?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/crews/${crewId}/members/${userId}/branch`,
          { branch, note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Mikey approves a class name for this branch, separately from the member.
    async approveMeetupClass({
      crewId,
      userId,
      checkId,
      answerRevision,
      expectedBranch
    }: {
      crewId: number;
      userId: number;
      checkId: number;
      answerRevision: number;
      expectedBranch: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/crews/${crewId}/members/${userId}/official-class`,
          { checkId, answerRevision, expectedBranch },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // the asked member answers: teacher + class, or how they know the crew
    async answerMeetupInfoCheck({
      crewId,
      teacherName,
      className,
      relationship
    }: {
      crewId: number;
      teacherName: string;
      className: string;
      relationship: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/meetup-quest/crews/${crewId}/me/info`,
          { teacherName, className, relationship },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // the owner reviews parent emails before they go out
    async loadMeetupEmails() {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/emails`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async saveMeetupEmail({
      id,
      subject,
      body,
      revision
    }: {
      id: number;
      subject: string;
      body: string;
      revision?: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/meetup-quest/emails/${id}`,
          { subject, body, revision },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async sendMeetupEmail({
      id,
      subject,
      body,
      revision
    }: {
      id: number;
      subject: string;
      body: string;
      revision?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/emails/${id}/send`,
          { subject, body, revision },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async discardMeetupEmail(id: number) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/emails/${id}/discard`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setMeetupEmailReview(on: boolean) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/emails/review`,
          { on },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // the friends kill switch (owner only)
    async loadFriendsSwitch() {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/friends-switch`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setFriendsSwitch(on: boolean) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/friends-switch`,
          { on },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // friends: a simple link between two members (profile button)
    async loadFriendsOverview() {
      try {
        const { data } = await request.get(`${URL}/user/friends`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadIdentityMarks(userId: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/identity-marks?userId=${userId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async saveTeacherName(name: string) {
      try {
        const { data } = await request.put(
          `${URL}/user/teacher-name`,
          { name },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadFriendshipCard(otherId: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/friendship-card/${otherId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async changeFriendshipCard(
      otherId: number,
      action: 'make' | 'put-away' | 'bring-back'
    ) {
      try {
        const { data } = await request.post(
          `${URL}/user/friendship-card/${otherId}${action === 'make' ? '' : `/${action}`}`,
          {},
          { ...auth(), timeout: 120_000 }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadFriendStatus(targetId: number) {
      try {
        const { data } = await request.get(`${URL}/user/friends/status`, {
          ...auth(),
          params: { targetId }
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async addFriend(targetId: number) {
      try {
        const { data } = await request.post(
          `${URL}/user/friends/${targetId}`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async removeFriend(targetId: number) {
      try {
        const { data } = await request.delete(
          `${URL}/user/friends/${targetId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateMyMeetupMembership({
      crewId,
      branch
    }: {
      crewId: number;
      branch?: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/meetup-quest/crews/${crewId}/me`,
          { branch },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Bridge Builder story pages (twinkle-api user/routes/meetupStory.ts):
    // examples, the history hall, story pages, the crew's editor, the
    // parents' consent page and Mikey's approval.
    async loadMeetupSampleStories() {
      try {
        const { data } = await request.get(`${URL}/user/meetup-quest/samples`);
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMeetupSampleStory(slug: string) {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/samples/${encodeURIComponent(slug)}`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMeetupStoryHall(before?: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/stories${before ? `?before=${before}` : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMeetupStoriesOverview() {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/stories-overview`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMeetupStory(storyId: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/stories/${storyId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadUserMeetupStories(userId: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/users/${userId}/stories`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMyMeetupStoryReveals() {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/story-reveals`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async markMeetupStoryRevealSeen(storyId: number) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/stories/${storyId}/reveal-seen`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMeetupStoryEditor(crewId: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/crews/${crewId}/story`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async startMeetupStory(crewId: number) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/crews/${crewId}/story`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async saveMeetupStory({
      storyId,
      patch
    }: {
      storyId: number;
      patch: Record<string, unknown>;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/meetup-quest/stories/${storyId}`,
          { patch },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async addMeetupStoryMedia({
      storyId,
      ...input
    }: {
      storyId: number;
      kind: 'photo' | 'clip';
      key: string;
      posterKey?: string;
      width?: number;
      height?: number;
      durationSec?: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/stories/${storyId}/media`,
          input,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateMeetupStoryMedia({
      storyId,
      mediaId,
      ...input
    }: {
      storyId: number;
      mediaId: number;
      caption?: string;
      taggedUserIds?: number[];
      noFaces?: boolean;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/meetup-quest/stories/${storyId}/media/${mediaId}`,
          input,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async removeMeetupStoryMedia({
      storyId,
      mediaId
    }: {
      storyId: number;
      mediaId: number;
    }) {
      try {
        const { data } = await request.delete(
          `${URL}/user/meetup-quest/stories/${storyId}/media/${mediaId}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async reorderMeetupStoryMedia({
      storyId,
      mediaIds
    }: {
      storyId: number;
      mediaIds: number[];
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/meetup-quest/stories/${storyId}/media-order`,
          { mediaIds },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setMeetupStoryParentEmail({
      storyId,
      userId,
      email
    }: {
      storyId: number;
      userId: number;
      email: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/meetup-quest/stories/${storyId}/parent-email`,
          { userId, email },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async requestMeetupStoryConsents(storyId: number) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/stories/${storyId}/consents`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async submitMeetupStory(storyId: number) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/stories/${storyId}/submit`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async reviewMeetupStory({
      storyId,
      action,
      note,
      announce
    }: {
      storyId: number;
      action: 'publish' | 'send-back' | 'unpublish';
      note?: string;
      announce?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/stories/${storyId}/review`,
          { action, note, announce },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // owner-only: things only the Twinkle organization can decide
    async loadMeetupOrgAsks() {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/org-asks`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setMeetupOrgAskStatus({
      slug,
      status,
      note
    }: {
      slug: string;
      status: string;
      note?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/org-asks/${encodeURIComponent(slug)}/status`,
          { status, note },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async saveMeetupOrgRecipient(email: string) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/org-asks/recipient`,
          { email },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async composeMeetupOrgEmail(slugs: string[]) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/org-asks/compose`,
          { slugs },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMeetupStoryConsent(token: string) {
      try {
        const { data } = await request.get(
          `${URL}/user/meetup-quest/story-consent?token=${encodeURIComponent(token)}`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async decideMeetupStoryConsent({
      token,
      decision
    }: {
      token: string;
      decision: 'approve' | 'decline' | 'withdraw';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/meetup-quest/story-consent/decision`,
          { token, decision }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMyAchievements() {
      try {
        const { data } = await request.get(`${URL}/user/achievements`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadProfileAchievements(userId: number) {
      try {
        const config = token?.() ? auth() : undefined;
        const { data } = await request.get(
          `${URL}/user/achievements/profile?userId=${userId}`,
          config
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAchievementsByUserId(userId: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/achievements/byId?userId=${userId}`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadUsersByAchievementId(achievementId: number) {
      try {
        const {
          data: { users, hasMore }
        } = await request.get(
          `${URL}/user/achievements/users?achievementId=${achievementId}`,
          auth()
        );
        return { users, hasMore };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadCoinHistory(lastId: number) {
      try {
        const {
          data: { totalCoins, changes, loadMoreShown }
        } = await request.get(
          `${URL}/user/coin/history${lastId ? `?lastId=${lastId}` : ''}`,
          auth()
        );
        return { totalCoins, changes, loadMoreShown };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadKarmaHistory({
      lastCreatedAt,
      lastId,
      limit
    }: {
      lastCreatedAt?: number | null;
      lastId?: number | null;
      limit?: number;
    } = {}) {
      try {
        const params = new URLSearchParams();
        if (lastCreatedAt) params.set('lastCreatedAt', String(lastCreatedAt));
        if (lastId) params.set('lastId', String(lastId));
        if (limit) params.set('limit', String(limit));
        const qs = params.toString();
        const { data } = await request.get(
          `${URL}/user/karma/history${qs ? `?${qs}` : ''}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMyData(sessionAuth = auth()) {
      try {
        const { data } = await request.get(`${URL}/user/session`, {
          ...sessionAuth,
          meta: {
            collapseKey: null,
            // The App session pipeline owns its bounded retry chain. Letting
            // the shared GET scheduler retry each one of those attempts would
            // multiply a lost-route recovery into as many as sixteen HTTP
            // attempts, keeping a mobile radio hot while providing no extra
            // canonical evidence.
            maxRetries: 0,
            totalTimeoutMs: 15_000
          }
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadUsernameHistory({
      userId,
      lastId
    }: {
      userId: number;
      lastId?: number;
    }) {
      try {
        let url = `${URL}/user/username?userId=${userId}`;
        if (lastId) {
          url += `&lastId=${lastId}`;
        }

        const {
          data: { usernames, loadMoreShown }
        } = await request.get(url);

        return {
          usernames,
          loadMoreShown
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadUserPictures({
      lastPictureId,
      exclude
    }: {
      lastPictureId: number;
      exclude: number[];
    }) {
      const queryString = exclude
        ? queryStringForArray({
            array: exclude,
            originVar: 'id',
            destinationVar: 'currentPictureIds'
          })
        : '';
      try {
        const {
          data: { pictures, loadMoreShown }
        } = await request.get(
          `${URL}/user/picture/archive${
            queryString || lastPictureId ? '?' : ''
          }${queryString}${
            lastPictureId
              ? `${queryString ? '&' : ''}lastPictureId=${lastPictureId}`
              : ''
          }`,
          auth()
        );
        return { pictures, loadMoreShown };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadUserTitles() {
      try {
        const {
          data: { titles }
        } = await request.get(`${URL}/user/title`, auth());
        return titles;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateUserTitle(title: string) {
      try {
        const {
          data: { success }
        } = await request.put(`${URL}/user/title`, { title }, auth());
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    // Per-link campaign report for standalone Lumine share links (UTC days,
    // clamped 1–14 by the server). Links page 25 at a time: pass the previous
    // page's nextCursor with the same days.
    // Campaign labels, links and promoters are the viewer's own: every page
    // (including cursor pages) is bound to the displayed viewer, so a
    // response read with another account's credential never lands.
    async loadKarmaShareAnalytics({
      days = 14,
      cursor,
      userId
    }: { days?: number; cursor?: string | null; userId?: number | null } = {}) {
      try {
        const binding = bindRequestToAccount(auth, userId);
        const params = new URLSearchParams({ days: String(days) });
        if (cursor) params.set('cursor', cursor);
        const { data } = await request.get(
          `${URL}/user/karma/share-analytics?${params.toString()}`,
          binding.config
        );
        binding.assertStillBound();
        return data;
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    },
    async loadKarmaGains(afterId?: number) {
      try {
        const { data } = await request.get(`${URL}/user/karma/gains`, {
          ...auth(),
          params: { afterId }
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadKarmaPoints() {
      try {
        const { data } = await request.get(`${URL}/user/karma`, auth());
        const {
          karmaPoints,
          numTwinklesRewarded,
          numApprovedRecommendations,
          numPostsRewarded,
          numRecommended,
          numSponsoredBuildHandoffs
        } = data;
        return {
          karmaPoints,
          numTwinklesRewarded,
          numApprovedRecommendations,
          numPostsRewarded,
          numRecommended,
          numSponsoredBuildHandoffs,
          // Picks redesign (server-driven; absent on the legacy formula).
          picksV2: Boolean(data.picksV2),
          userId: data.userId,
          legacyKarma: data.legacyKarma,
          scoutKarma: data.scoutKarma,
          creatorKarma: data.creatorKarma,
          sponsorKarma: data.sponsorKarma,
          welcomeScoutKarma: data.welcomeScoutKarma,
          recommendNoteKarma: data.recommendNoteKarma,
          peerHelperKarma: data.peerHelperKarma,
          creatorRippleKarma: data.creatorRippleKarma,
          appReferralKarma: data.appReferralKarma,
          adjustmentKarma: data.adjustmentKarma,
          validatedScoutCount: data.validatedScoutCount,
          validatedCreatorCount: data.validatedCreatorCount,
          thoughtfulNoteCount: data.thoughtfulNoteCount,
          peerHelperCount: data.peerHelperCount,
          creatorRippleCount: data.creatorRippleCount,
          appReferralCount: data.appReferralCount,
          picks: data.picks,
          pendingPicks: data.pendingPicks,
          launchpad: data.launchpad || null,
          recommendationBoostLvl:
            typeof data.recommendationBoostLvl === 'number'
              ? data.recommendationBoostLvl
              : undefined,
          recentRecommendations: Array.isArray(data.recentRecommendations)
            ? data.recentRecommendations
            : []
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMonthlyLeaderboards(year: number) {
      try {
        const { data: leaderboards } = await axios.get(
          `${URL}/user/leaderBoard/monthly?year=${year}`
        );
        return leaderboards;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMonthlyXp(userId: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/monthlyXp?userId=${userId}`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadProfile(userId: number) {
      const requestedAt = Date.now();
      try {
        // signed in: the profile carries the viewer's friend button state
        const { data } = await request.get(
          `${URL}/user?userId=${userId}`,
          auth()
        );
        return withLoadedProfileAppearance(data, requestedAt);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadProfileViaUsername(username: string) {
      const requestedAt = Date.now();
      try {
        const {
          data: { pageNotExists, user }
        } = await request.get(
          `${URL}/user/username/check?username=${username}`,
          // signed in: emails follow the viewer (shown to members, both to the owner)
          auth()
        );
        return {
          pageNotExists,
          user: withLoadedProfileAppearance(user, requestedAt)
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadUserReferrals(userId: number) {
      try {
        const {
          data: { referrals }
        } = await request.get(`${URL}/user/referrals`, {
          params: { userId }
        });
        return referrals;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadRankings() {
      try {
        const {
          data: {
            all,
            top30s,
            allMonthly,
            top30sMonthly,
            myAllTimeRank,
            myMonthlyRank,
            myAllTimeXP,
            myMonthlyXP
          }
        } = await request.get(
          `${URL}/user/leaderBoard?_t=${Date.now()}`,
          auth()
        );
        return {
          all,
          top30s,
          allMonthly,
          top30sMonthly,
          myAllTimeRank,
          myMonthlyRank,
          myAllTimeXP,
          myMonthlyXP
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadTodayRankings() {
      try {
        const {
          data: { all, hasMore, myTodayRank, myTodayXP }
        } = await request.get(
          `${URL}/user/leaderBoard/today?_t=${Date.now()}`,
          auth()
        );
        return {
          all,
          hasMore,
          myTodayRank,
          myTodayXP
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadAllTodayRankings() {
      try {
        const {
          data: { all, myTodayRank, myTodayXP }
        } = await request.get(
          `${URL}/user/leaderBoard/today/all?_t=${Date.now()}`,
          auth()
        );
        return {
          all,
          myTodayRank,
          myTodayXP
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadTop30TodayRankings() {
      try {
        const {
          data: { all, myTodayRank, myTodayXP }
        } = await request.get(
          `${URL}/user/leaderBoard/today/top30?_t=${Date.now()}`,
          auth()
        );
        return {
          all,
          myTodayRank,
          myTodayXP
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadUsers({
      orderBy,
      lastUserId,
      lastActive,
      lastTwinkleXP
    }: LoadUsersParams = {}) {
      try {
        const queryString = buildLoadUsersQueryString({
          orderBy,
          lastUserId,
          lastActive,
          lastTwinkleXP
        });
        const { data } = await request.get(
          `${URL}/user/users${queryString}`,
          // signed in: each card carries the viewer's friend button state
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadCoins() {
      try {
        const {
          data: { coins }
        } = await request.get(`${URL}/user/coin`, auth());
        return coins;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadXP() {
      try {
        const {
          data: { rank, xp }
        } = await request.get(`${URL}/user/xp`, auth());
        return { rank, xp };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMissionProgress(userId: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/state/mission?userId=${userId}`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadXpAcquisition(userId: number) {
      try {
        const { data } = await request.get(
          `${URL}/user/xp/acquisition?userId=${userId}`
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async login(params: { username: string; password: string }) {
      let data;
      try {
        ({ data } = await axios.post(`${URL}/user/login`, params, {
          headers: {
            'x-twinkle-device-id': getTwinkleDeviceId()
          }
        }));
      } catch (error: any) {
        if (error?.response?.status === 401) {
          return Promise.reject('Wrong username/password combination');
        }
        return handleError(error);
      }
      persistReturnedSessionToken(data.token);
      return data;
    },
    async getGoogleAuthConfig() {
      try {
        const { data } = await request.get(`${URL}/user/auth/google/config`);
        return data;
      } catch {
        return { enabled: false, clientId: null };
      }
    },
    async loginWithGoogle({
      idToken,
      userId
    }: {
      idToken: string;
      userId?: number;
    }) {
      let data;
      try {
        ({ data } = await axios.post(
          `${URL}/user/login/google`,
          { idToken, ...(userId ? { userId } : {}) },
          {
            headers: {
              'x-twinkle-device-id': getTwinkleDeviceId()
            }
          }
        ));
      } catch (error: any) {
        return handleError(error);
      }
      if (data?.token) {
        persistReturnedSessionToken(data.token);
      }
      if (data?.noAccount && data?.email && data?.emailTicket) {
        rememberEmailTicket(data.email, data.emailTicket);
      }
      return data;
    },
    async verifySignupEmailWithGoogle(idToken: string) {
      try {
        const { data } = await axios.post(
          `${URL}/user/signup/email/google`,
          { idToken },
          {
            headers: {
              'x-twinkle-device-id': getTwinkleDeviceId()
            }
          }
        );
        if (data?.success && data?.email && data?.emailTicket) {
          rememberEmailTicket(data.email, data.emailTicket);
          trackEvent('sign_up_email_verify', { method: 'google' });
        }
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async verifyEmailWithGoogle(idToken: string) {
      try {
        const { data } = await request.post(
          `${URL}/user/email/verify/google`,
          { idToken },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async recordLogout(authorization = auth()) {
      try {
        await request.post(`${URL}/user/logout`, null, authorization);
        return true;
      } catch (error) {
        console.error('Failed to record logout:', error);
        return false;
      }
    },
    async reorderProfilePictures(reorderedPictureIds: number[]) {
      try {
        const { data } = await request.put(
          `${URL}/user/picture/reorder`,
          { reorderedPictureIds },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async reportError({
      componentPath,
      info,
      message
    }: {
      componentPath: string;
      info?: string;
      message: string;
    }) {
      try {
        const {
          data: { success }
        } = await request.post(
          `${URL}/user/error`,
          { componentPath, info, message, clientVersion },
          auth()
        );
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async rewardUser({
      maxRewardAmountForOnePerson,
      explanation,
      amount,
      contentType,
      contentId,
      rootType,
      rootId,
      rewardContextType,
      rewardContextId,
      uploaderId,
      rewardType
    }: {
      maxRewardAmountForOnePerson: number;
      explanation?: string;
      amount: number;
      contentType: string;
      contentId: number;
      rootType?: string;
      rootId?: number;
      rewardContextType?: string;
      rewardContextId?: number;
      uploaderId: number;
      rewardType?: string;
    }) {
      try {
        const {
          data: {
            alreadyRewarded,
            reward,
            netCoins,
            rewardCaps,
            rewards,
            pairCapReached
          }
        } = await request.post(
          `${URL}/user/reward`,
          {
            maxRewardAmountForOnePerson,
            rewardExplanation: explanation || '',
            amount,
            contentType,
            contentId,
            rootType,
            rootId,
            rewardContextType,
            rewardContextId,
            uploaderId,
            rewardType
          },
          {
            ...auth(),
            timeout: 30_000
          }
        );
        return {
          alreadyRewarded,
          reward,
          netCoins,
          rewardCaps,
          rewards,
          pairCapReached: Boolean(pairCapReached)
        };
      } catch (error) {
        return handleError(error);
      }
    },
    // withCards: complete profile cards (the Users page), with the viewer's
    // friend button state when signed in
    async searchUsers(query: string, { withCards = false } = {}) {
      try {
        const { data: users } = await axios.get(
          `${URL}/user/users/search?queryString=${encodeURIComponent(query)}${
            withCards ? '&withCards=1' : ''
          }`,
          withCards ? auth() : undefined
        );
        return users;
      } catch (error) {
        return handleError(error);
      }
    },
    async searchUsersWithAchievements(query: string) {
      try {
        const { data: users } = await request.get(
          `${URL}/user/users/search/achievements?queryString=${encodeURIComponent(
            query
          )}`
        );
        return users;
      } catch (error) {
        return handleError(error);
      }
    },
    // one email with every account on the address; the answer never says
    // whether there is one
    async recoverByEmail(email: string) {
      try {
        const { data } = await request.put(
          `${URL}/user/account/recover`,
          { email },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async askForAccountHelp(ask: {
      userId: number;
      email: string;
      text: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/account/recover/help`,
          ask,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async sendVerificationEmail({
      email,
      which,
      userId,
      isPasswordReset
    }: {
      email?: string;
      // account recovery names the address; the server looks it up
      which?: 'email' | 'verifiedEmail';
      userId: number;
      isPasswordReset: boolean;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/email/verify`,
          {
            email,
            which,
            userId,
            isPasswordReset
          },
          // Carry x-twinkle-device-id so device-id bans suppress this recovery/
          // verification send (this is an unauthenticated flow, so the header is
          // only delivered when passed explicitly).
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async sendVerificationOTPEmail(email: string) {
      try {
        const { data } = await request.put(
          `${URL}/user/email/verify/otp`,
          {
            email
          },
          auth()
        );
        return {
          success: !!data?.success,
          deliveryCheckToken:
            typeof data?.deliveryCheckToken === 'string'
              ? data.deliveryCheckToken
              : undefined
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async sendVerificationOTPEmailForSignup(email: string) {
      try {
        const { data } = await request.put(
          `${URL}/user/signup/email/otp`,
          {
            email
          },
          // Carry x-twinkle-device-id so device-id bans suppress this signup OTP
          // send (unauthenticated flow — header only sent when passed explicitly).
          auth()
        );
        return {
          success: !!data?.success,
          deliveryCheckToken:
            typeof data?.deliveryCheckToken === 'string'
              ? data.deliveryCheckToken
              : undefined
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async checkEmailDomainHint(domain: string) {
      try {
        const { data } = await request.get(
          `${URL}/user/email/domain-hint?domain=${encodeURIComponent(domain)}`,
          auth()
        );
        return {
          domain: typeof data?.domain === 'string' ? data.domain : '',
          hint: (data?.hint ?? null) as
            | 'observed_blocked'
            | 'school_pattern'
            | null,
          suggestion:
            typeof data?.suggestion === 'string' ? data.suggestion : null,
          undeliverable: data?.undeliverable === true
        };
      } catch {
        return {
          domain: '',
          hint: null as null,
          suggestion: null as null,
          undeliverable: false
        };
      }
    },
    async checkEmailDeliveryStatus(deliveryCheckToken: string) {
      try {
        const { data } = await request.post(
          `${URL}/user/email/delivery-status`,
          { deliveryCheckToken },
          auth()
        );
        return {
          status: (data?.status || 'pending') as
            | 'pending'
            | 'policy_blocked'
            | 'user_not_found'
            | 'domain_unreachable'
            | 'other_bounce'
            | 'expired',
          domain: typeof data?.domain === 'string' ? data.domain : ''
        };
      } catch {
        return { status: 'pending' as const, domain: '' };
      }
    },
    async setBuildQuickAccessMode(mode: 'recent' | 'favorites') {
      try {
        const { data } = await request.post(
          `${URL}/user/buildQuickAccessMode`,
          { mode },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setBuildHeaderCollapsed(collapsed: boolean) {
      try {
        const { data } = await request.post(
          `${URL}/user/buildHeaderCollapsed`,
          { collapsed },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setLumineHeaderMinimized(minimized: boolean) {
      try {
        const { data } = await request.post(
          `${URL}/user/lumineHeaderMinimized`,
          { minimized },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateBuildStudioState(buildStudio: {
      activeTab?: string;
      browseModes?: {
        community?: string;
        open_source?: string;
      };
      section?: 'apps' | 'prompts';
      promptTab?: 'my' | 'community';
      promptBrowseModes?: {
        community?: 'recent' | 'leaderboard';
      };
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/state/build-studio`,
          { buildStudio },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateNavTabsState(navTabs: {
      order: string[];
      orderVersion: number;
      pinnedTabs: {
        id: string;
        to: string;
        icon: string;
        label: string;
        pinned: boolean;
      }[];
      minimized: string[];
      menuDiscovered?: boolean;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/state/nav-tabs`,
          { navTabs },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Platinum cover photo: the image is uploaded through uploadFile (context
    // profilePic), whose upload token proves the server built its key.
    async setProfileCover({
      uploadToken,
      position
    }: {
      uploadToken: string;
      position?: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/cover`,
          { uploadToken, position },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateProfileCoverSettings({
      position,
      shine
    }: {
      position?: string;
      shine?: boolean;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/cover/settings`,
          { position, shine },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async removeProfileCover() {
      try {
        const { data } = await request.delete(`${URL}/user/cover`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // Only Mikey can remove another member's cover; bind it to the image reviewed.
    async removeMemberProfileCover(memberId: number, expectedCoverUrl: string) {
      try {
        const { data } = await request.delete(
          `${URL}/user/cover/member/${memberId}`,
          { ...auth(), data: { expectedCoverUrl } }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setTheme({ color }: { color: string }) {
      try {
        const { data } = await request.put(
          `${URL}/user/theme`,
          { color },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async getTwinkleWorldPreference(): Promise<TwinkleWorldPreference> {
      try {
        const { data } = await request.get(`${URL}/user/twinkle-world`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setTwinkleWorldPreference({
      subscribe,
      addressBinding,
      emailTicket,
      ageConfirmed,
      resubscribe
    }: {
      subscribe: boolean;
      addressBinding: string;
      emailTicket?: string;
      ageConfirmed?: boolean;
      resubscribe?: boolean;
    }): Promise<TwinkleWorldPreference> {
      try {
        const { data } = await request.post(
          `${URL}/user/twinkle-world`,
          {
            subscribe,
            addressBinding,
            version: TWINKLE_WORLD_VERSION,
            ...(subscribe ? { emailTicket } : {}),
            ...(subscribe && ageConfirmed ? { ageConfirmed: true } : {}),
            ...(subscribe && resubscribe ? { resubscribe: true } : {})
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async signup({
      twinkleWorldOptIn,
      twinkleWorldAgeConfirmed,
      username,
      firstname,
      lastname,
      branchName,
      className,
      email,
      verifiedEmail,
      password,
      passphrase,
      invite,
      birthYear,
      birthMonth,
      birthDate,
      signupReason,
      hagwonBranch,
      hagwonName, hagwonDetail, hagwonPassphrase,
      guardianConsent,
      referralBuildId,
      userType,
      workRole,
      referralCode,
      ambassadorToken
    }: {
      twinkleWorldOptIn?: boolean;
      twinkleWorldAgeConfirmed?: boolean;
      branchName: string;
      className: string;
      username: string;
      firstname: string;
      lastname: string;
      email: string;
      verifiedEmail: string;
      password: string;
      passphrase: string;
      invite?: string;
      birthYear?: number;
      birthMonth?: number;
      birthDate?: string;
      signupReason?: SignupReason;
      hagwonBranch?: string | null;
      hagwonDetail?:string; hagwonName?: string; hagwonPassphrase?: string;
      guardianConsent?: { consentId: number; secret: string };
      referralBuildId?: number;
      userType: string;
      // office staff, not a teacher
      workRole?: 'staff';
      referralCode?: string;
      ambassadorToken?: string;
    }) {
      let data;
      try {
        ({ data } = await request.post(
          `${URL}/user/signup`,
          {
            username,
            firstname,
            lastname,
            branchName,
            className,
            email,
            verifiedEmail,
            referralBuildId,
            ...(twinkleWorldOptIn === true
              ? {
                  twinkleWorldOptIn: true,
                  twinkleWorldConsentVersion: TWINKLE_WORLD_VERSION,
                  ...(twinkleWorldAgeConfirmed === true
                    ? { twinkleWorldAgeConfirmed: true }
                    : {})
                }
              : {}),
            // the emailed code's proof, and who invited them (if anyone)
            emailTicket: getEmailTicket(email),
            invite: invite || undefined,
            // when they were born (13 and older: the day goes to Mikey for the
            // age achievements), and under 14 the guardian's approved consent
            birthYear,
            birthMonth,
            birthDate,
            // what brings a grown-up here, for the same approval
            signupReason,
            // the hagwon branch a member under 18 says they go to
            hagwonBranch,
            hagwonName, hagwonDetail, hagwonPassphrase,
            guardianConsentId: guardianConsent?.consentId,
            guardianConsentSecret: guardianConsent?.secret,
            password,
            passphrase,
            userType,
            // what brought them: it is open for them from the start
            promo: readPromoArrival(),
            workRole,
            ...(referralCode ? { referralCode } : {}),
            ...(ambassadorToken ? { ambassadorToken } : {})
          },
          {
            headers: {
              'x-twinkle-device-id': getTwinkleDeviceId()
            }
          }
        ));
      } catch (error) {
        return handleError(error);
      }
      persistReturnedSessionToken(data.token);
      return data;
    },
    async createDevAccount() {
      let data;
      try {
        ({ data } = await request.post(`${URL}/user/dev/signup`, null, {
          headers: {
            'x-twinkle-device-id': getTwinkleDeviceId()
          }
        }));
      } catch (error) {
        return handleError(error);
      }
      persistReturnedSessionToken(data.token);
      return data;
    },
    async toggleHideWatched() {
      try {
        const {
          data: { hideWatched }
        } = await request.put(`${URL}/user/hideWatched`, {}, auth());
        return hideWatched;
      } catch (error) {
        return handleError(error);
      }
    },
    async toggleWordleStrictMode(strictMode: boolean) {
      try {
        const { data } = await request.put(
          `${URL}/user/wordleStrictMode`,
          { strictMode },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateCollectType(collectType: string) {
      try {
        const {
          data: { success }
        } = await request.put(
          `${URL}/user/collectType`,
          { collectType },
          auth()
        );
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateCurrentlyWatching({ watchCode }: { watchCode: string }) {
      const authorization = auth();
      const authExists = !!authorization.headers.authorization;
      if (authExists) {
        try {
          request.put(
            `${URL}/video/currentlyWatching`,
            { watchCode },
            authorization
          );
          return;
        } catch (error) {
          return handleError(error);
        }
      }
    },
    async collectRewardedCoins() {
      try {
        const {
          data: { coins }
        } = await request.post(`${URL}/user/coin/collect`, null, auth());
        return coins;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateUserCoins({
      action,
      type,
      amount,
      target,
      targetId,
      totalDuration
    }: {
      action: string;
      type: string;
      amount: number;
      target: string;
      targetId: number;
      totalDuration: number;
    }) {
      try {
        const {
          data: { alreadyDone, coins }
        } = await request.post(
          `${URL}/user/coin`,
          { amount, action, target, targetId, totalDuration, type },
          auth()
        );
        return { alreadyDone, coins };
      } catch (error) {
        return handleError(error);
      }
    },
    async updateUserXP({
      amount,
      action,
      target,
      targetId,
      totalDuration,
      type,
      userId
    }: {
      amount: number;
      action: string;
      target: string;
      targetId: number;
      totalDuration: number;
      type: string;
      userId: number;
    }) {
      try {
        const {
          data: { xp, alreadyDone, maxReached, rank, coins }
        } = await request.post(
          `${URL}/user/xp`,
          { amount, action, target, targetId, totalDuration, type, userId },
          auth()
        );
        return { xp, alreadyDone, maxReached, rank, coins };
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadBio(params: object) {
      try {
        const { data } = await request.post(`${URL}/user/bio`, params, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadGreeting({ greeting, isAiPolished }: {
      greeting: string;
      isAiPolished?: boolean;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/greeting`,
          { greeting, isAiPolished },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadHagwonBranches() {
      const { data } = await request.get(`${URL}/user/hagwon-branches`);
      return data;
    },
    async loadHagwonBranch() {
      const { data } = await request.get(`${URL}/user/hagwon-branch`, auth());
      return data;
    },
    async saveHagwonBranch(branchKey: string | null, studentName?: string, hagwonDetail?:string, passphrase?: string) {
      return answerOf(
        request.put(`${URL}/user/hagwon-branch`, { branchKey, studentName, hagwonDetail, passphrase }, auth())
      );
    },
    async uploadProfileInfo({
      email,
      website,
      youtubeName,
      youtubeUrl
    }: {
      email: string;
      website: string;
      youtubeName: string;
      youtubeUrl: string;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/info`,
          {
            email,
            website,
            youtubeName,
            youtubeUrl
          },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async unlockAICardGeneration() {
      try {
        const {
          data: { success }
        } = await request.put(`${URL}/user/unlock/aiCard`, null, auth());
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async unlockUsernameChange() {
      try {
        const {
          data: { success }
        } = await request.put(`${URL}/user/unlock/username`, null, auth());
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async unlockDonorLicense() {
      try {
        const {
          data: { success }
        } = await request.put(`${URL}/user/unlock/donor`, null, auth());
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async makeDonation(amount: number) {
      try {
        const {
          data: { coins, donatedCoins, achievementUnlocked, kpAwarded, karmaPoints }
        } = await request.post(`${URL}/user/donate`, { amount }, auth());
        return { coins, donatedCoins, achievementUnlocked, kpAwarded, karmaPoints };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadChatNotificationSettings(): Promise<ChatNotificationSettings> {
      try {
        const { data } = await request.get(
          `${URL}/user/chatNotificationSettings`,
          auth()
        );
        return data;
      } catch (error) {
        await handleError(error);
        throw error;
      }
    },
    async updateChatNotificationPreferences(
      preferences: Partial<ChatNotificationPreferences>
    ): Promise<ChatNotificationSettings> {
      try {
        const { data } = await request.put(
          `${URL}/user/chatNotificationSettings/preferences`,
          { preferences },
          auth()
        );
        return data;
      } catch (error) {
        await handleError(error);
        throw error;
      }
    },
    async updateChatNotificationMute({
      channelId,
      muted
    }: {
      channelId: number;
      muted: boolean;
    }): Promise<ChatNotificationSettings> {
      try {
        const { data } = await request.put(
          `${URL}/user/chatNotificationSettings/mutes/${channelId}`,
          { muted },
          auth()
        );
        return data;
      } catch (error) {
        await handleError(error);
        throw error;
      }
    },
    async loadPushVapidKey() {
      try {
        const {
          data: { publicKey }
        } = await request.get(`${URL}/user/pushSubscriptions/vapidKey`, auth());
        return publicKey;
      } catch (error) {
        return handleError(error);
      }
    },
    async savePushSubscription(subscription: {
      endpoint: string;
      keys: { p256dh: string; auth: string };
    }) {
      try {
        const {
          data: { success, chatNotificationSettings }
        } = await request.post(
          `${URL}/user/pushSubscriptions`,
          subscription,
          auth()
        );
        return { success, chatNotificationSettings };
      } catch (error) {
        return handleError(error);
      }
    },
    async deletePushSubscription(endpoint: string, authorization = auth()) {
      try {
        const {
          data: { success, chatNotificationSettings }
        } = await request.delete(
          `${URL}/user/pushSubscriptions?endpoint=${encodeURIComponent(
            endpoint
          )}`,
          authorization
        );
        return { success, chatNotificationSettings };
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadUserPic({
      caption,
      src,
      isProfilePic,
      uploadToken
    }: {
      caption: string;
      src: string;
      isProfilePic: boolean;
      uploadToken?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/picture`,
          { caption, src, isProfilePic, uploadToken },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateUserPictureCaption({
      polishOriginal,
      caption,
      pictureId
    }: {
      polishOriginal?: string;
      caption: string;
      pictureId: number;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/user/picture/caption`,
          { polishOriginal, caption, pictureId },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateUserPictures(pictureIds: number[]) {
      try {
        const { data } = await request.put(
          `${URL}/user/picture/archive`,
          { pictureIds },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async upgradeFileUploadSize(target: number) {
      try {
        const { data } = await request.put(`${URL}/user/upgrade/uploadSize`, { target }, auth());
        return data.fileUploadLvl as number;
      } catch (error) {
        return handleError(error);
      }
    },
    async upgradeNumPics(target: number) {
      try {
        const { data } = await request.put(`${URL}/user/upgrade/numPics`, { target }, auth());
        return data.numPics as number;
      } catch (error) {
        return handleError(error);
      }
    },
    async upgradeRewardBoost(targetLevel: number) {
      try {
        const { data } = await request.put(
          `${URL}/user/upgrade/rewardBoost`, { targetLevel }, auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async upgradeRecommendationBoost(targetLevel: number) {
      try {
        const { data } = await request.put(
          `${URL}/user/upgrade/recommendationBoost`,
          { targetLevel },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async verifyEmailViaOTP({ otp, email }: { otp: string; email: string }) {
      try {
        const {
          data: { success }
        } = await request.get(
          `${URL}/user/email/verify/otp?otp=${otp}&email=${email}`,
          auth()
        );
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async verifyEmailViaOTPForSignup({
      otp,
      email,
      purpose
    }: {
      otp: string;
      email: string;
      purpose?: 'twinkleWorld';
    }) {
      try {
        const {
          data: { success, emailTicket }
        } = await request.get(
          `${URL}/user/signup/email/otp?otp=${encodeURIComponent(
            otp
          )}&email=${encodeURIComponent(email)}`,
          auth()
        );
        // Return only this fresh proof for settings. Do not cache the code
        // as a signup ticket or record a signup verification event.
        if (purpose === 'twinkleWorld') {
          return success && typeof emailTicket === 'string' ? emailTicket : '';
        }
        if (success) {
          rememberEmailTicket(email, emailTicket);
          trackEvent('sign_up_email_verify');
        }
        return success;
      } catch (error) {
        return handleError(error);
      }
    },
    async verifyEmail({
      token,
      forPasswordReset
    }: {
      token: string;
      forPasswordReset: boolean;
    }) {
      try {
        const {
          data: { profilePicUrl, userId, username, errorMsg }
        } = await request.get(
          `${URL}/user/email/verify?token=${token}${
            forPasswordReset ? '&forPasswordReset=1' : ''
          }`,
          auth()
        );
        return { profilePicUrl, userId, username, errorMsg };
      } catch (error) {
        return handleError(error);
      }
    },
    // a free account from an app's sign-in window: the app's sign-up pass,
    // a username, a password and a birth month (and a guardian's approval
    // under 14)
    async signupFromApp({
      invite,
      username,
      password,
      birthYear,
      birthMonth,
      email,
      guardianConsent,
      referralCode,
      ambassadorToken,
      signin,
      keepSession
    }: {
      invite: string;
      username: string;
      password: string;
      birthYear: number;
      birthMonth: number;
      // optional, for password resets
      email?: string;
      guardianConsent?: { consentId: number; secret: string };
      referralCode?: string;
      ambassadorToken?: string;
      // a grown-up's account is for the app alone and signs in there at once
      signin?: { origin: string; codeChallenge: string; returnUrl: string };
      // the caller uses the returned token itself
      keepSession?: boolean;
    }) {
      let data;
      try {
        ({ data } = await request.post(
          `${URL}/user/signup/app`,
          {
            invite,
            username,
            password,
            birthYear,
            birthMonth,
            ...(email ? { email } : {}),
            ...signin,
            guardianConsentId: guardianConsent?.consentId,
            guardianConsentSecret: guardianConsent?.secret,
            ...(referralCode ? { referralCode } : {}),
            ...(ambassadorToken ? { ambassadorToken } : {})
          },
          {
            headers: {
              'x-twinkle-device-id': getTwinkleDeviceId()
            }
          }
        ));
      } catch (error) {
        return handleError(error);
      }
      // no Twinkle session: whoever is signed in here stays signed in
      if (data.appSignin || keepSession) return data;
      persistReturnedSessionToken(data.token);
      return data;
    },
    async getSignupInvite(token: string) {
      try {
        const { data } = await request.get(
          `${URL}/user/signup/invite?token=${encodeURIComponent(token)}`
        );
        return data as {
          invite: {
            source: 'guest' | 'minecraft';
            inviterName: string;
            minecraftName?: string;
            expiresAt?: number;
          } | null;
          unavailable?: boolean;
        };
      } catch (error) {
        return handleError(error);
      }
    },
    // signed in with a Minecraft vouch link: link that player to this account
    async linkMinecraftInvite(token: string) {
      try {
        const { data } = await request.post(
          `${URL}/user/signup/invite/link`,
          { token },
          auth()
        );
        return data as
          | { linked: true; minecraftName: string; inviterName: string }
          | {
              linked: false;
              reason: 'invalid' | 'linked_elsewhere' | 'unavailable';
            };
      } catch (error) {
        return handleError(error);
      }
    },
    async requestGuardianConsent({
      referralBuildId,
      guardianEmail,
      childFirstName,
      invite,
      birthYear,
      birthMonth
    }: {
      referralBuildId?: number;
      guardianEmail: string;
      childFirstName: string;
      invite: string;
      birthYear: number;
      birthMonth: number;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/signup/guardian-consent`,
          {
            referralBuildId,
            guardianEmail,
            childFirstName,
            invite,
            birthYear,
            birthMonth,
            // the guardian email leads with Korean for a Korean browser
            language:
              (typeof navigator !== 'undefined' && navigator.language) || ''
          },
          // an app sign-up's under-14 answer is remembered for this device
          // too (appSignupAgeMarks.ts), not just the network
          { headers: { 'x-twinkle-device-id': getTwinkleDeviceId() } }
        );
        trackEvent('guardian_consent_request');
        return data as {
          consentId: number;
          secret: string;
          guardianEmail: string;
          expiresAt: number;
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async getGuardianConsentStatus({
      consentId,
      secret
    }: {
      consentId: number;
      secret: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/signup/guardian-consent/status`,
          { consentId, secret }
        );
        return data as {
          status: 'pending' | 'approved' | 'declined' | 'expired' | 'used';
          expiresAt: number;
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadGuardianConsentReview(token: string) {
      try {
        const { data } = await request.get(
          `${URL}/user/signup/guardian-consent/review?token=${encodeURIComponent(
            token
          )}`
        );
        return data as {
          consent: GuardianConsentView | null;
          // the words to agree to before the card check; null: no check
          agreement?: string | null;
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async decideGuardianConsent({
      token,
      decision
    }: {
      token: string;
      decision: 'approve' | 'decline';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/signup/guardian-consent/decision`,
          { token, decision }
        );
        trackEvent('guardian_consent_decision', { decision });
        return data as { consent: GuardianConsentView };
      } catch (error) {
        return handleError(error);
      }
    },
    // the guardian agreed: Stripe's page for confirming their card (no charge)
    async startGuardianCheck({
      token,
      agreed,
      language
    }: {
      token: string;
      agreed: string;
      language: 'ko' | 'en';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/user/signup/guardian-consent/check/start`,
          { token, agreed, language }
        );
        return data as { url: string };
      } catch (error) {
        return handleError(error);
      }
    },
    // back from Stripe's page: the server asks how it went
    async finishGuardianCheck(token: string) {
      try {
        const { data } = await request.post(
          `${URL}/user/signup/guardian-consent/check/finish`,
          { token }
        );
        trackEvent('guardian_consent_decision', { decision: 'approve' });
        return data as { consent: GuardianConsentView };
      } catch (error) {
        return handleError(error);
      }
    },
    // right after approving: is there a parent account to make, and making it
    async loadParentOffer(token: string) {
      return parentLinkRequest(
        'post',
        '/user/signup/guardian-consent/parent/offer',
        { token }
      );
    },
    async shareChildRecord(childUserId: number) {
      return parentLinkRequest('post', 'links/share', { childUserId });
    },
    async stopChildShare(childUserId: number) {
      return parentLinkRequest('post', 'links/share/stop', { childUserId });
    },
    async answerChildShowing(childUserId: number, showingId: number, yes: boolean) {
      return parentLinkRequest('post', 'links/showing', { childUserId, showingId, yes });
    },
    async markStudentsSeen(slugs: string[]) {
      return parentLinkRequest('post', 'students/seen', { slugs });
    },
    async loadShowings() {
      return (await request.get(`${URL}/user/showings`, auth())).data;
    },
    async loadTrailblazers() {
      return (await request.get(`${URL}/user/showings/trailblazers`, auth())).data;
    },
    async openTrailblazer(slug: string) {
      return (await request.post(`${URL}/user/showings/opened`, { slug }, auth())).data;
    },
    async chooseShowing(id: number, show: boolean) {
      return (await request.post(`${URL}/user/showings/${id}`, { show }, auth())).data;
    },
    async makeApprovedParentAccount(account: {
      token: string;
      username: string;
      password: string;
    }) {
      const data = await parentLinkRequest(
        'post',
        '/user/signup/guardian-consent/parent/account',
        account
      );
      persistReturnedSessionToken(data.token);
      return data;
    },
    // Mikey's Apprentice application (/apprentice; twinkle-api
    // controllers/user/routes/apprentice.ts). The server's answer is the
    // canonical application every time.
    async loadApprenticeApplication() {
      try {
        const { data } = await request.get(
          `${URL}/user/apprentice/application`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadApprenticeChoices() {
      try {
        const { data } = await request.get(
          `${URL}/user/apprentice/choices`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // basedOnRevision: the version this draft was written against; a save
    // that arrives after a newer send is ignored by the server
    async saveApprenticeDraft(
      answers: Record<string, any>,
      basedOnRevision?: number
    ) {
      try {
        const { data } = await request.put(
          `${URL}/user/apprentice/application/draft`,
          { answers, basedOnRevision },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async submitApprenticeApplication(answers: Record<string, any>) {
      try {
        const { data } = await request.post(
          `${URL}/user/apprentice/application/submit`,
          { answers },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadApprenticeAdvisor() {
      try {
        const { data } = await request.get(
          `${URL}/user/apprentice/advisor`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    // counts only (page_view, form_opened); never blocks the page
    async recordApprenticeEvent(kind: 'page_view' | 'form_opened') {
      try {
        await request.post(`${URL}/user/apprentice/events`, { kind }, auth());
      } catch {
        // telemetry
      }
    },
    async verifyPassphrase(passphrase: string) {
      try {
        const {
          data: { isMatch }
        } = await request.post(`${URL}/user/signup/passphrase`, { passphrase });
        return isMatch;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadParentCreatorSnapshot() {
      const { data } = await request.get(`${URL}/parent-dashboard/creator`, auth());
      return data;
    },
    async loadParentCheerInbox() {
      const { data } = await request.get(`${URL}/parent-dashboard/inbox`, auth());
      return data;
    },
    async updateParentCheerInbox(
      action: { muted: boolean } | { cheerId: number; reply: 'thanks' | 'play_together' | 'dismiss' }
    ) {
      const { data } = await request.post(`${URL}/parent-dashboard/inbox`, action, auth());
      return data;
    },
    async requestParentDashboardLink({
      email,
      lang = 'ko',
      simulateLoggedOut = false
    }: {
      email: string;
      lang?: 'ko' | 'en';
      simulateLoggedOut?: boolean;
    }) {
      try {
        const baseAuth = simulateLoggedOut ? {} : auth();
        const { data } = await request.post(
          `${URL}/parent-dashboard/auth/link`,
          { email, lang },
          {
            ...baseAuth,
            withCredentials: true
          }
        );
        return data;
      } catch (error: any) {
        const err: any = new Error(
          error?.response?.data?.error || 'Could not send sign-in link.'
        );
        err.status = Number(error?.response?.status || 0);
        err.code = error?.response?.data?.code;
        throw err;
      }
    },
    async startParentDashboardSession({
      token,
      simulateLoggedOut = false
    }: {
      token: string;
      simulateLoggedOut?: boolean;
    }) {
      try {
        const baseAuth = simulateLoggedOut ? {} : auth();
        const { data } = await request.post(
          `${URL}/parent-dashboard/auth/session`,
          { token },
          {
            ...baseAuth,
            withCredentials: true
          }
        );
        return data;
      } catch (error: any) {
        const err: any = new Error(
          error?.response?.data?.error || 'Sign-in link expired.'
        );
        err.status = Number(error?.response?.status || 0);
        err.code = error?.response?.data?.code;
        throw err;
      }
    },
    async loadParentDashboardView({
      childUserId,
      lang = 'ko',
      sessionToken,
      simulateLoggedOut = false
    }: {
      childUserId?: number;
      lang?: 'ko' | 'en';
      sessionToken?: string;
      simulateLoggedOut?: boolean;
    } = {}) {
      try {
        const baseAuth = simulateLoggedOut
          ? { headers: {} as Record<string, string> }
          : auth();
        const headers: Record<string, string> = {
          ...(baseAuth.headers || {})
        };
        if (sessionToken) {
          headers['x-parent-session'] = sessionToken;
        }
        const params = new URLSearchParams({ lang });
        if (childUserId) params.set('childUserId', String(childUserId));
        const { data } = await request.get(
          `${URL}/parent-dashboard/view?${params.toString()}`,
          {
            headers,
            withCredentials: true
          }
        );
        return data;
      } catch (error: any) {
        const err: any = new Error(
          error?.response?.data?.error || 'Could not load Parent Dashboard.'
        );
        err.status = Number(error?.response?.status || 0);
        err.code = error?.response?.data?.code;
        throw err;
      }
    },
    async saveParentDashboardPreferences({
      childUserId,
      patch,
      sessionToken,
      simulateLoggedOut = false
    }: {
      childUserId: number;
      patch: Record<string, unknown>;
      sessionToken?: string;
      simulateLoggedOut?: boolean;
    }) {
      try {
        const baseAuth = simulateLoggedOut
          ? { headers: {} as Record<string, string> }
          : auth();
        const headers: Record<string, string> = {
          ...(baseAuth.headers || {})
        };
        if (sessionToken) {
          headers['x-parent-session'] = sessionToken;
        }
        const { data } = await request.post(
          `${URL}/parent-dashboard/preferences`,
          { childUserId, ...patch },
          {
            headers,
            withCredentials: true
          }
        );
        return data;
      } catch (error: any) {
        const err: any = new Error(
          error?.response?.data?.error || 'Could not save preferences.'
        );
        err.status = Number(error?.response?.status || 0);
        err.code = error?.response?.data?.code;
        throw err;
      }
    },
    async sendParentDashboardCheer({
      childUserId,
      buildId,
      cheerKind,
      noteText,
      lang = 'ko',
      sessionToken,
      simulateLoggedOut = false
    }: {
      childUserId: number;
      buildId: number;
      cheerKind: string;
      noteText: string;
      lang?: 'ko' | 'en';
      sessionToken?: string;
      simulateLoggedOut?: boolean;
    }) {
      try {
        const baseAuth = simulateLoggedOut
          ? { headers: {} as Record<string, string> }
          : auth();
        const headers: Record<string, string> = {
          ...(baseAuth.headers || {})
        };
        if (sessionToken) {
          headers['x-parent-session'] = sessionToken;
        }
        const { data } = await request.post(
          `${URL}/parent-dashboard/cheer`,
          { childUserId, buildId, cheerKind, noteText, lang },
          {
            headers,
            withCredentials: true
          }
        );
        return data;
      } catch (error: any) {
        const err: any = new Error(
          error?.response?.data?.error || 'Could not send cheer.'
        );
        err.status = Number(error?.response?.status || 0);
        err.code = error?.response?.data?.code;
        throw err;
      }
    },
    async markParentConciergeNoteRead({
      childUserId,
      noteId,
      source = 'entry',
      sessionToken,
      simulateLoggedOut = false
    }: {
      childUserId: number;
      noteId: number;
      source?: 'entry' | 'piece_a_note';
      sessionToken?: string;
      simulateLoggedOut?: boolean;
    }) {
      try {
        const baseAuth = simulateLoggedOut
          ? { headers: {} as Record<string, string> }
          : auth();
        const headers: Record<string, string> = {
          ...(baseAuth.headers || {})
        };
        if (sessionToken) {
          headers['x-parent-session'] = sessionToken;
        }
        const { data } = await request.post(
          `${URL}/parent-dashboard/concierge/read`,
          { childUserId, noteId, source },
          {
            headers,
            withCredentials: true
          }
        );
        return data;
      } catch (error: any) {
        const err: any = new Error(
          error?.response?.data?.error || 'Could not mark note read.'
        );
        err.status = Number(error?.response?.status || 0);
        err.code = error?.response?.data?.code;
        throw err;
      }
    },
    // Parent accounts and their children (server: parentLinks.ts)
    // ideas and feedback, from a parent account or an emailed-link parent
    async loadParentFeedback({ sessionToken }: { sessionToken?: string }) {
      const { data } = await request.get(
        `${URL}/parent-dashboard/feedback`,
        parentFeedbackAuth(sessionToken)
      );
      return data;
    },
    async sendParentFeedback({
      kind,
      text,
      sessionToken
    }: {
      kind: string;
      text: string;
      sessionToken?: string;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/parent-dashboard/feedback`,
          { kind, text },
          parentFeedbackAuth(sessionToken)
        );
        return data;
      } catch (error: any) {
        throw Object.assign(new Error('Something went wrong.'), {
          code: error?.response?.data?.code
        });
      }
    },
    async markParentFeedbackSeen({ sessionToken }: { sessionToken?: string }) {
      const { data } = await request.post(
        `${URL}/parent-dashboard/feedback/seen`,
        {},
        parentFeedbackAuth(sessionToken)
      );
      return data;
    },
    async loadParentLinks() {
      return parentLinkRequest('get', 'links');
    },
    async connectChildWithCode({ code }: { code: string }) {
      return parentLinkRequest('post', 'links/code', { code });
    },
    async connectChildByName({ name }: { name: string }) {
      return parentLinkRequest('post', 'links/name', { name });
    },
    async loadMyParentLinks() {
      return parentLinkRequest('get', 'child/links');
    },
    async makeParentCode({ asLink = false }: { asLink?: boolean } = {}) {
      return parentLinkRequest('post', 'child/code', { asLink });
    },
    async hideParentInvite() {
      return parentLinkRequest('post', 'invite/later', {});
    },
    async answerParentLink(answer: { linkId: number; yes: boolean }) {
      return parentLinkRequest('post', 'child/answer', answer);
    },
    async setChildPassword(change: { linkId: number; password: string }) {
      return parentLinkRequest('post', 'links/password', change);
    },
    // the Twinkle hagwon a child goes to: said at sign-up, then for each child
    async loadSignupHagwonAnswer() {
      return parentLinkRequest('get', 'hagwon');
    },
    // Zero or Ciel explains anything on Twinkle to a parent account
    // posts and app notices for teachers (src/ko/InKorean.tsx)
    // ready: only Korean that is already there; nothing is translated
    async putInKorean(texts: string[], ready?: boolean) {
      return parentLinkRequest('post', '/user/in-korean', { texts, ready });
    },
    async askTwinkleGuide(body: {
      question: string;
      who: 'Zero' | 'Ciel';
      about?: string;
      aboutText?: string;
      pages: { id: string; name: string }[];
      turns: { question: string; answer: string }[];
    }) {
      return parentLinkRequest('post', 'guide/ask', body);
    },
    async loadChildHagwon(linkId: number) {
      return parentLinkRequest('post', 'links/hagwon', { linkId });
    },
    async saveChildHagwon(answer: { linkId: number; branchKey: string | null; studentName?: string; hagwonDetail?:string; passphrase?: string }) {
      return parentLinkRequest('post', 'links/hagwon/save', answer);
    },
    async askChildBranch(linkId: number) {
      return parentLinkRequest('post', 'links/hagwon/ask', { linkId });
    },
    // the same from our email: its token, never a session
    async loadHagwonAsk(token: string) {
      return (await request.post(`${URL}/parent-dashboard/hagwon-ask`, { token })).data;
    },
    async sendHagwonAsk(token: string) {
      return (await request.post(`${URL}/parent-dashboard/hagwon-ask/send`, { token })).data;
    },
    // the child's other accounts, which share their parent's limits
    async loadChildAccounts(linkId: number) {
      return parentLinkRequest('post', 'links/accounts', { linkId });
    },
    async askAboutChildAccount(asked: { linkId: number; name: string }) {
      return parentLinkRequest('post', 'links/accounts/ask', asked);
    },
    async loadChildLimitsForParent(linkId: number) {
      return parentLinkRequest('post', 'links/limits', { linkId });
    },
    async saveChildLimit(change: { linkId: number; limit: object }) {
      return parentLinkRequest('post', 'links/limits/save', change);
    },
    async loadChildClosing(linkId: number) {
      return parentLinkRequest('post', 'links/closing', { linkId });
    },
    async askToCloseChild(linkId: number) {
      return parentLinkRequest('post', 'links/closing/ask', { linkId });
    },
    async undoChildClosing(linkId: number) {
      return parentLinkRequest('post', 'links/closing/undo', { linkId });
    },
    async loadChildSettingsForParent(linkId: number) {
      return parentLinkRequest('post', 'links/settings', { linkId });
    },
    async saveChildSetting(change: { linkId: number; kind: 'chat' | 'pause'; value: string }) {
      return parentLinkRequest('post', 'links/settings/save', change);
    },
    async answerMySetting(answer: { linkId: number; kind: 'chat' | 'pause'; value: string; yes: boolean }) {
      return parentLinkRequest('post', '/user/limits/settings/answer', answer).then(readChildLimits);
    },
    // the child's own side
    async loadMyClosing() {
      return parentLinkRequest('get', '/user/limits/closing');
    },
    async answerMyClosing(answer: { askedAt: number; yes: boolean }) {
      return parentLinkRequest('post', '/user/limits/closing/answer', answer);
    },
    async loadMyLimits() {
      return parentLinkRequest('get', '/user/limits').then(readChildLimits);
    },
    async countMyTime() {
      return parentLinkRequest('post', '/user/limits/time', {});
    },
    async loadMyHelpers(withUserId: number) {
      const { data } = await request.get(
        `${URL}/user/limits/help?with=${withUserId}`,
        auth()
      );
      return data;
    },
    async writeToHelper(message: { with: number; text: string }) {
      return parentLinkRequest('post', '/user/limits/help', message);
    },
    async answerMyLimit(answer: { linkId: number; yes: boolean; limit: object }) {
      return parentLinkRequest('post', '/user/limits/answer', answer).then(readChildLimits);
    },
    async makeOtherParentCode(linkId: number) {
      return parentLinkRequest('post', 'links/invite', { linkId });
    },
    // under 14: Stripe's page for confirming the parent's card (no charge)
    async startChildCheck(child: {
      firstname: string;
      birthYear: number;
      birthMonth: number;
      agreed: string;
      language: 'ko' | 'en';
    }) {
      return parentLinkRequest('post', '/user/signup/child/check/start', child);
    },
    // the same agreement by email: they reply instead of using a card
    async emailChildAgreement(child: {
      firstname: string;
      birthYear: number;
      birthMonth: number;
      agreed: string;
      language: 'ko' | 'en';
    }) {
      return parentLinkRequest('post', '/user/signup/child/check/email', child);
    },
    async lookUpChildUsername(username: string) {
      return answerOf(
        request.get(`${URL}/user/signup/child/username`, {
          ...auth(),
          params: { username }
        })
      );
    },
    // a teen's account they made already: the check opens the rest of Twinkle
    async startMadeChildCheck(child: {
      childUserId: number;
      language: 'ko' | 'en';
    }) {
      return parentLinkRequest('post', '/user/signup/child/check/start', child);
    },
    // the approval that is ready to use, or null, and the children it opened
    async finishChildCheck(asked: {
      returned: 'finished' | 'left' | null;
      // the check was for this child, who has an account
      childUserId?: number;
    }) {
      return parentLinkRequest(
        'post',
        '/user/signup/child/check/finish',
        asked
      );
    },
    // the learning pages of someone not in the community yet
    async loadLearnerHome() {
      return parentLinkRequest('get', '/learner/home');
    },
    async loadLearnerStories(level: number) {
      return answerOf(
        request.get(`${URL}/learner/stories?level=${level}`, auth())
      );
    },
    async loadLearnerExams() {
      return parentLinkRequest('get', '/learner/exams');
    },
    async startLearnerRound(round: Record<string, unknown>) {
      return parentLinkRequest('post', '/learner/round', round);
    },
    async answerLearnerRound(answer: {
      roundId: number;
      index: number;
      answer: number | string | null;
    }) {
      return parentLinkRequest('post', '/learner/answer', answer);
    },
    // why they are here, to Mikey only
    async sendLearnerNote(note: { kind: string; text: string }) {
      return parentLinkRequest('post', '/learner/note', note);
    },
    // the apps a Learner builds alone; without an id, the newest
    async loadLearnerApp(app?: number) {
      return answerOf(
        request.get(`${URL}/learner/app?app=${app || ''}`, auth())
      );
    },
    async loadLearnerAppFiles(app?: number) {
      return answerOf(
        request.get(`${URL}/learner/app/files?app=${app || ''}`, auth())
      );
    },
    async askLearnerLumine(ask: {
      message: string;
      title?: string;
      app?: number;
      another?: boolean;
    }) {
      return parentLinkRequest('post', '/learner/app/ask', ask);
    },
    async stopLearnerLumine(app?: number) {
      return parentLinkRequest('post', '/learner/app/stop', { app });
    },
    async showLearnerApp(shown: { note: string; app?: number; link?: boolean }) {
      return parentLinkRequest('post', '/learner/app/show', shown);
    },
    // paying for Lumine
    async loadLearnerPlan() {
      return parentLinkRequest('get', '/learner/plan');
    },
    async startLearnerPlan(order: { email: string; agreed: boolean }) {
      return parentLinkRequest('post', '/learner/plan/start', order);
    },
    async manageLearnerPlan() {
      return parentLinkRequest('post', '/learner/plan/manage', {});
    },
    // an app Mikey gave a public link, for anyone who has it
    async loadMadeApp(key: string) {
      return answerOf(
        request.get(`${URL}/learner/made/${encodeURIComponent(key)}`)
      );
    },
    async markLearnerNotesSeen() {
      return parentLinkRequest('post', '/learner/note/seen', {});
    },
    // under 14 the approval says who the child is
    async createChildAccount(
      child: { username: string; password: string; hagwonBranch?: string | null; hagwonDetail?:string; hagwonName?: string; hagwonPassphrase?: string } & (
        | { approvalId: number }
        | {
            firstname: string;
            birthYear: number;
            birthMonth: number;
            agreed: string;
          }
      )
    ) {
      return parentLinkRequest('post', '/user/signup/child', child);
    },
    // the parent's side, and the child's
    // no card to confirm with: we look ourselves
    async askForParentProof(linkId: number) {
      return parentLinkRequest('post', 'links/proof/ask', { linkId });
    },
    async stopParentLink(linkId: number) {
      return parentLinkRequest('post', 'links/stop', { linkId });
    },
    async stopMyParentLink(linkId: number) {
      return parentLinkRequest('post', 'child/stop', { linkId });
    },
    async loadParentDashboardAdminCandidates({
      queryText = ''
    }: { queryText?: string } = {}) {
      try {
        const params = new URLSearchParams();
        if (queryText) params.set('q', queryText);
        const suffix = params.toString() ? `?${params.toString()}` : '';
        const { data } = await request.get(
          `${URL}/parent-dashboard/admin/candidates${suffix}`,
          {
            ...auth(),
            withCredentials: true
          }
        );
        return data;
      } catch (error: any) {
        const err: any = new Error(
          error?.response?.data?.error || 'Could not load candidates.'
        );
        err.status = Number(error?.response?.status || 0);
        err.code = error?.response?.data?.code;
        throw err;
      }
    }
  };

  // here by the emailed link, or signed in to a parent account. Never both: a
  // child may be signed in on the same device.
  function parentFeedbackAuth(sessionToken?: string) {
    return {
      ...(sessionToken
        ? { headers: { 'x-parent-session': sessionToken } }
        : auth()),
      withCredentials: true
    };
  }

  async function parentLinkRequest(
    method: 'get' | 'post',
    path: string,
    body?: Record<string, unknown>
  ) {
    const url = `${URL}${path.startsWith('/') ? path : `/parent-dashboard/${path}`}`;
    return answerOf(
      method === 'get'
        ? request.get(url, auth())
        : request.post(url, body, auth())
    );
  }

  // the answer, or the server's own words for what went wrong
  async function answerOf(asked: Promise<{ data: any }>) {
    try {
      return (await asked).data;
    } catch (error: any) {
      const { data, status } = error?.response || {};
      throw Object.assign(new Error(data?.error || 'Something went wrong.'), {
        status: Number(status || 0),
        code: data?.code
      });
    }
  }
}
