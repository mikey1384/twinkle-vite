import type { AICardTransitionRitual } from '~/helpers/aiCardBurnTransition';

export interface Achievement {
  ap: number;
  isUnlocked: boolean;
  title: string;
  description: string;
  milestones: { name: string; completed: boolean }[];
  key?:
    | 'mission'
    | 'summoner'
    | 'grammar'
    | 'teenager'
    | 'mentor'
    | 'sage'
    | 'founder';
}

export interface SrtSegment {
  index: number;
  start: number;
  end: number;
  text: string;
}

export interface Attachment {
  contentType?: string;
  id: number;
  file: File;
  fileType: string;
  imageUrl?: string;
  title: string;
}

export interface Card {
  askPrice: number;
  burnRitual?: AICardTransitionRitual | null;
  lastRitualResult?: AICardTransitionRitual | null;
  // Server distill preview (API 2.7.66); null when the card cannot distill.
  distillationYield?: Record<string, unknown> | null;
  id: number;
  edition?: number;
  creator?: User | null;
  creatorId?: number;
  imagePath: string;
  isImageGenerating?: boolean;
  isBurned: boolean;
  isDistilled?: boolean;
  isBurning?: boolean;
  isMysteryCard?: boolean;
  isTotalMystery?: boolean | number;
  level: number;
  owner: User;
  ownerId: number;
  prompt?: string;
  // '???' is the server-side sentinel for an unrevealed total mystery card
  // whose quality stays hidden until the image reveal.
  quality: 'common' | 'superior' | 'rare' | 'elite' | 'legendary' | '???';
  style: string;
  timeStamp: number;
  word: string;
  wordDefinitions?: Array<{
    id?: number;
    partOfSpeech: string;
    definition: string;
  }>;
  engine?: string;
}
export interface WritingProvenanceFields {
  editedAt?: number | null;
  typingDurationSec?: number | null;
  isCopyPasted?: boolean | number | null;
  isAiPolished?: boolean | number | null;
  originalContent?: string | null;
}

export interface Comment extends WritingProvenanceFields {
  secretHidden?: boolean;
  id: number;
  comments: Comment[];
  commentId: number | null;
  content: string;
  fileName: string;
  filePath: string;
  fileSize: number;
  isDeleted: boolean;
  isExpanded: boolean;
  isNotification: boolean;
  lastReplyId: number;
  likes: any[];
  loadMoreButton: boolean;
  isDeleteNotification: boolean;
  isLoadMoreButton: boolean;
  notFound: boolean;
  numReplies: number;
  parent: Content | User;
  recommendations: Recommendation[];
  rewards: Reward[];
  replyId: number;
  replies: Comment[];
  rootReplyId: number;
  settings?: any;
  targetObj: any;
  targetUserId: number;
  targetUserName: string;
  thumbUrl: string;
  timeStamp: number;
  uploader: User;
  // highest hierarchy level among its recommenders (higher-level protection)
  maxRecommenderLevel?: number;
  // the API's note-reward eligibility for the viewer (bot posts earn 0 KP)
  isBotAuthor?: boolean;
  noteRewardEligible?: boolean;
  noteRewardSkipReason?: RecommendationNoteSkipReason | null;
}

export interface Content extends WritingProvenanceFields {
  contentId: number;
  maxRecommenderLevel?: number;
  prestigeLevel?: number;
  prestigeQualifiedCommenters?: number;
  sparkPoints?: number;
  sparkLevelMin?: number;
  sparkNextLevelAt?: number | null;
  contentType: string;
  deleterId?: number;
  description?: string;
  key?: string;
  id?: number;
  isClosedBy?: number | User;
  isTask?: boolean;
  missionId?: number;
  missionType?: string;
  reviewTimeStamp?: number;
  rootId?: number;
  rootMissionId?: number;
  rootObj?: Content | User;
  rootType?: string;
  settings?: any;
  timeStamp?: number;
  uploader?: User;
  [key: string]: any;
}

export type Dispatch = (action: { type: string; [key: string]: any }) => void;

export interface FileData {
  id: number;
  fileName: string;
  actualFileName: string;
  messageId: number;
  messageContent: string;
  timeStamp: number;
  lastUsed: string | number;
  filePath: string;
}

export interface UploadCompletionMeta {
  uploadId: string;
  uploadToken: string;
}

export interface Link {
  id: number;
  numComments: number;
  title: string;
}

export interface PlaylistVideo {
  id: number;
  videoId: number;
}

export interface Playlist {
  id: number;
  title: string;
  playlist: PlaylistVideo[];
}

export interface Recommendation {
  promotedCommentId?: number | null;
  promotedCommentDeleted?: boolean;
  noteAudience?: 'author_reply' | 'karma_justification' | null;
  id: number;
  userId: number;
  recommendationBoostLvl?: number;
  weight?: number;
  // the recommender's hierarchy level (supermod/headteacher 7, headmaster 9,
  // admin 11+); the post is protected from anyone below the highest one
  actualUserHierarchyLevel?: number;
}

export type RecommendationNoteSkipReason =
  | 'bot_author'
  | 'self'
  | 'bot_account'
  | 'unavailable';

export interface RecommendationNoteReward {
  dailyUsed?: number;
  dailyCap?: number;
  canRetry?: boolean;
  status?: 'awarded' | 'rejected' | 'skipped' | 'pending' | 'own';
  points?: number;
  rejectCode?:
    | 'post_not_worthy'
    | 'note_too_generic'
    | 'superseded'
    | 'exploit'
    | 'too_short'
    | 'cap_reached'
    | null;
  reason?: string;
}

export interface RequestHelpers {
  auth: () => any;
  handleError: (error: unknown) => Promise<never>;
  token?: () => string | null;
}

export interface Reward {
  id: number;
  rewarderId: number;
  rewardComment: string;
}

export interface RewardCaps {
  clientRewardLevel?: number;
  maxRewardAmount: number;
  maxRewardAmountForOnePerson: number;
}

export interface Subject {
  comments: Comment[];
  hasSecretAnswer?: boolean;
  hasSecretAttachment?: boolean;
  id: number;
  pinnedCommentId: number;
  rewards?: Reward[];
  secretAnswer: string;
  secretAttachment: Attachment;
  secretShown?: boolean;
  title: string;
  rewardLevel: number;
  rewardLevelRevision?: number;
  userId?: number;
  uploader: User;
  maxRecommenderLevel?: number;
  // earned Subject Spark: Lv.1-100 from sustained recommended human activity
  prestigeLevel?: number;
  prestigeQualifiedCommenters?: number;
  sparkPoints?: number;
  sparkLevelMin?: number;
  sparkNextLevelAt?: number | null;
  isBotAuthor?: boolean;
  noteRewardEligible?: boolean;
  noteRewardSkipReason?: RecommendationNoteSkipReason | null;
}

export interface User {
  banned?: {
    posting?: boolean;
  };
  canChangeUsername?: boolean;
  canDelete?: boolean;
  canEdit?: boolean;
  canEditPlaylists?: boolean;
  canPinPlaylists?: boolean;
  canEditRewardLevel?: boolean;
  // own session only: may see Deleted (Mod Activities) and Approvals. The API
  // decides it (approved teacher, staff account type or the admin), never
  // managementLevel, which 1000 AP alone grants
  canAccessSensitiveManagement?: boolean;
  // own session only: an approved teacher, who may make classes (class
  // codes); the API decides it and checks again on every class request
  canMakeClasses?: boolean;
  // may connect a parent account to their own (the API says when it's ready)
  canConnectParent?: boolean;
  // a parent, or a grown-up waiting to be let in (App/LimitedAccount)
  limitedAccountKind?: 'parent' | 'waiting' | 'declined' | null;
  // only for a new member whose features open chapter by chapter
  lockedFeatures?: string[];
  // the Explore chapter that opens each one
  lockedChapters?: Record<string, string>;
  nextMission?: 'explore' | null;
  // their chat with Mikey, open while chat is locked (0: none yet)
  ownerChatPathId?: number;
  // AI Cards can be seen and summoned while trading ('cards') is locked
  aiCardsOpen?: boolean;
  canGenerateAICard?: boolean;
  // own session only: where the user stands on invitation rewards
  inviteRewardsStatus?:
    | 'eligible'
    | 'needs_birthday'
    | 'pending'
    | 'adult'
    | 'rejected'
    | 'unavailable';
  canReward?: boolean;
  chatType?: string;
  collectType?: string;
  fileUploadLvl?: number;
  id: number;
  isOnline?: boolean;
  level?: number;
  joinDate?: number;
  karmaPoints?: number;
  karmaGainCursor?: number;
  lastChannelId?: number;
  managementLevel?: number;
  numPics?: number;
  otpHash?: string;
  pictures?: any[];
  profilePicUrl?: string;
  profileFirstRow?: string;
  rewardBoostLvl?: number;
  recommendationBoostLvl?: number;
  state?: any;
  twinkleCoins?: number;
  twinkleXP?: number;
  unlockedAchievementIds?: number[];
  canDonate?: boolean;
  donatedCoins?: number;
  username: string;
  value?: number;
  [key: string]: any;
}

export interface UserLevel {
  ap: number;
  level: number;
  canEdit: boolean;
  canDelete: boolean;
  canReward: boolean;
  canPinPlaylists: boolean;
  canEditPlaylists: boolean;
  canEditRewardLevel: boolean;
  nextLevelAp: number | null;
}

// Home Spotlight (Hottest Today, 12-09): every story from one Lumine app
// shares one ranked slot; the lead story carries up to two more highlights.
export interface SpotlightExtraHighlight {
  id: number;
  contentType: string;
  title: string;
  signalLabel: string;
  badgeLabel?: string;
  path: string;
  // Additive celebration page path (/moments/:id) so older clients keep
  // using legacy `path` safely during rolling deploys.
  momentPath?: string;
  uploaderUsername?: string;
  timeStamp: number;
  // optional: lets a highlight open in place like its lead (AI Card modal,
  // Chess puzzle, Wordle) when the API supplies them
  category?: string;
  cardId?: number;
}

export interface SpotlightAppGrouping {
  buildId?: number;
  appTitle?: string;
  appHighlightCount?: number;
  // grouped slots (a Lumine App or a playground game): every member counted
  groupHighlightCount?: number;
  extraHighlights?: SpotlightExtraHighlight[];
}
