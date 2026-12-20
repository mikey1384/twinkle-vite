import type { TeacherHomeCache } from '~/containers/Home/TeacherHome/model';
import type { RecommendationNoteSession } from '~/components/RecommendationStatus';
import { Dispatch } from '~/types';
import type { HomeFeedPaginationCursor } from './types';
import type {
  EarnBoardTab,
  EarnSubject,
  EarnRewardBoardPeriod,
  SecondLookCache
} from './earnCache';

export default function HomeActions(dispatch: Dispatch) {
  return {
    // a confirmed Thanks ♥ / reply (or clear) for every cached copy
    onApplyRecommendationResponse(response: object) {
      return dispatch({ type: 'APPLY_RECOMMENDATION_RESPONSE', response });
    },
    // a build changed hands: drop its cached response state
    onInvalidateBuildRecommendationResponses(buildId: number) {
      return dispatch({
        type: 'INVALIDATE_BUILD_RECOMMENDATION_RESPONSES',
        buildId: Number(buildId)
      });
    },
    onClearFileUploadProgress(filePath: string) {
      return dispatch({
        type: 'CLEAR_FILE_UPLOAD_PROGRESS',
        filePath
      });
    },
    onChangeCategory(category: string) {
      return dispatch({
        type: 'CHANGE_CATEGORY',
        category
      });
    },
    onChangeSubFilter(subFilter: string) {
      return dispatch({
        type: 'CHANGE_SUB_FILTER',
        subFilter
      });
    },
    onDeleteComment(commentId: number) {
      return dispatch({
        type: 'DELETE_COMMENT',
        commentId
      });
    },
    onLoadFeeds({
      feeds,
      loadMoreButton,
      feedPaginationCursor
    }: {
      feeds: object[];
      loadMoreButton: boolean;
      feedPaginationCursor: HomeFeedPaginationCursor | null;
    }) {
      return dispatch({
        type: 'LOAD_FEEDS',
        feeds,
        loadMoreButton,
        feedPaginationCursor
      });
    },
    onLoadMonthlyLeaderboards({
      leaderboards,
      year
    }: {
      leaderboards: object[];
      year: number;
    }) {
      return dispatch({
        type: 'LOAD_MONTHLY_LEADERBOARDS',
        leaderboards,
        year
      });
    },
    onLoadMoreFeeds({
      feeds,
      loadMoreButton,
      feedPaginationCursor
    }: {
      feeds: object[];
      loadMoreButton: boolean;
      feedPaginationCursor: HomeFeedPaginationCursor | null;
    }) {
      return dispatch({
        type: 'LOAD_MORE_FEEDS',
        feeds,
        loadMoreButton,
        feedPaginationCursor
      });
    },
    onResetFeeds() {
      return dispatch({
        type: 'RESET_FEEDS'
      });
    },
    onLoadNewFeeds(data: object) {
      return dispatch({
        type: 'LOAD_NEW_FEEDS',
        data
      });
    },
    onSetCurrentFeaturedIndex(index: number) {
      return dispatch({
        type: 'SET_CURRENT_FEATURED_INDEX',
        index
      });
    },
    onSetDisplayOrder(order: string[]) {
      return dispatch({
        type: 'SET_DISPLAY_ORDER',
        order
      });
    },
    onSetTopMenuSectionSection(section: string) {
      return dispatch({
        type: 'SET_TOP_MENU_SECTION',
        section
      });
    },
    onSetFeaturedSubjectsLoaded(loaded: boolean) {
      return dispatch({
        type: 'SET_FEATURED_SUBJECTS_LOADED',
        loaded
      });
    },
    onSetFeedsOutdated(outdated: boolean) {
      return dispatch({
        type: 'SET_FEEDS_OUTDATED',
        outdated
      });
    },
    onSetLeaderboardsExpanded({
      expanded,
      year
    }: {
      expanded: boolean;
      year: number;
    }) {
      return dispatch({
        type: 'SET_LEADERBOARDS_EXPANDED',
        expanded,
        year
      });
    },
    onLoadGroups({
      groups,
      loadMoreShown
    }: {
      groups: any[];
      loadMoreShown: boolean;
    }) {
      return dispatch({
        type: 'LOAD_GROUPS',
        groupIds: groups.map((group) => group.id),
        groupsObj: groups.reduce((obj, group) => {
          obj[group.id] = group;
          return obj;
        }, {}),
        loadMoreShown
      });
    },
    onLoadMoreGroups({
      groups,
      loadMoreShown
    }: {
      groups: any[];
      loadMoreShown: boolean;
    }) {
      return dispatch({
        type: 'LOAD_MORE_GROUPS',
        groupIds: groups.map((group: any) => group.id),
        groupsObj: groups.reduce((obj: any, group: any) => {
          obj[group.id] = group;
          return obj;
        }, {}),
        loadMoreShown
      });
    },
    onResetGroups() {
      return dispatch({
        type: 'RESET_GROUPS'
      });
    },
    onClearSearchedGroups() {
      return dispatch({
        type: 'CLEAR_SEARCHED_GROUPS'
      });
    },
    onSearchGroups(groups: any[]) {
      return dispatch({
        type: 'SEARCH_GROUPS',
        groupIds: groups.map((group) => group.id),
        groupsObj: groups.reduce((obj, group) => {
          obj[group.id] = group;
          return obj;
        }, {})
      });
    },
    onSetGroupMemberState({
      groupId,
      action,
      memberId
    }: {
      groupId: number;
      action: 'add' | 'remove';
      memberId: number;
    }) {
      return dispatch({
        type: 'SET_GROUP_MEMBER_STATE',
        groupId,
        action,
        memberId
      });
    },
    onSetGroupsPreview(groups: object[]) {
      return dispatch({
        type: 'SET_GROUPS_PREVIEW',
        groups
      });
    },
    onUpdateGrammarLoadingStatus(status: string) {
      return dispatch({
        type: 'UPDATE_GRAMMAR_LOADING_STATUS',
        status
      });
    },
    onUpdateGrammarGenerationProgress(
      progress: {
        current: number;
        total: number;
      } | null
    ) {
      return dispatch({
        type: 'UPDATE_GRAMMAR_GENERATION_PROGRESS',
        progress
      });
    },
    onSetTeacherHomeCache(cache: TeacherHomeCache | null) {
      return dispatch({ type: 'SET_TEACHER_HOME_CACHE', cache });
    },
    onSetSpotlightCache(
      cache: {
        viewerId: number;
        items: any[];
        nextOffset: number | null;
        currentIndex: number;
        fetchedAt: number;
      } | null
    ) {
      return dispatch({
        type: 'SET_SPOTLIGHT_CACHE',
        cache
      });
    },
    // /earn: keep the last good Earn Hub per `${viewerId}:${period}`
    onSetEarnHub({ key, hub }: { key: string; hub: object }) {
      return dispatch({ type: 'SET_EARN_HUB', key, hub });
    },
    onSetEarnBoardTab({
      viewerId,
      tab
    }: {
      viewerId: number;
      tab: EarnBoardTab;
    }) {
      return dispatch({ type: 'SET_EARN_BOARD_TAB', viewerId, tab });
    },
    onSetEarnRewardBoardPeriod({
      viewerId,
      period
    }: {
      viewerId: number;
      period: EarnRewardBoardPeriod;
    }) {
      return dispatch({ type: 'SET_EARN_REWARD_BOARD_PERIOD', viewerId, period });
    },
    onSetEarnBountiesShowAll({
      viewerId,
      showAll
    }: {
      viewerId: number;
      showAll: boolean;
    }) {
      return dispatch({ type: 'SET_EARN_BOUNTIES_SHOW_ALL', viewerId, showAll });
    },
    onUpdateEarnCommunity(update: {
      viewerId: number;
      subjects?: EarnSubject[];
      skip?: { section: 'subject' | 'secondLook'; key: string };
      pendingReply?: number;
      editReply?: number;
      finishReply?: {
        subjectId: number;
        outcome: 'posted' | 'failed' | 'detached';
      };
      secondLook?: {
        key: string;
        recommendations?: any[];
        note?: RecommendationNoteSession;
      };
    }) {
      return dispatch({ type: 'UPDATE_EARN_COMMUNITY', ...update });
    },
    onSetSecondLookCache(cache: SecondLookCache | null) {
      return dispatch({ type: 'SET_SECOND_LOOK_CACHE', cache });
    },
    onSetChessPuzzleModalShown(shown: boolean) {
      return dispatch({
        type: 'SET_CHESS_PUZZLE_MODAL_SHOWN',
        shown
      });
    },
    onSetChessOptionsTargetUser(targetUser: object | null) {
      return dispatch({
        type: 'SET_CHESS_OPTIONS_TARGET_USER',
        targetUser
      });
    },
    onSetInputModalShown({
      shown,
      modalType
    }: {
      shown: boolean;
      modalType: string;
    }) {
      return dispatch({
        type: 'SET_INPUT_MODAL_SHOWN',
        shown,
        modalType
      });
    },
    onSetSubmittingSubject(submitting: boolean) {
      return dispatch({
        type: 'SET_SUBMITTING_SUBJECT',
        submitting
      });
    },
    onSetUploadingFile(uploading: boolean) {
      return dispatch({
        type: 'SET_UPLOADING_FILE',
        uploading
      });
    },
    onUpdateFileUploadProgress(progress: number) {
      return dispatch({
        type: 'UPDATE_FILE_UPLOAD_PROGRESS',
        progress
      });
    },
    onUpdateSecretAttachmentUploadProgress(progress: number) {
      return dispatch({
        type: 'UPDATE_SECRET_ATTACHMENT_UPLOAD_PROGRESS',
        progress
      });
    }
  };
}
