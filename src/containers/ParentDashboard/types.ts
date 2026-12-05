import type {
  ReflectionStatAxis,
  ReflectionStatAxisShape
} from '~/components/ReflectionStatShape';
import type { ParentLang } from './copy';

export type FocusAreaKey =
  | 'building'
  | 'math_puzzles'
  | 'vocab_grammar'
  | 'creative_music_writing';

export type CheerKind = 'applause' | 'played_together' | 'proud_note';

export interface DashboardPreferences {
  digestLang: ParentLang;
  weeklyDigestEnabled: boolean;
  coPlayRemindersEnabled: boolean;
  focusAreas: FocusAreaKey[];
  quietHoursStartHour: number | null;
  quietHoursEndHour: number | null;
  dailyScreenGoalMinutes: number;
  encouragementBadgeEnabled: boolean;
  updatedAt: number | null;
}

export interface DashboardPayload {
  version: string;
  lang: ParentLang;
  generatedAt: number;
  child: {
    userId: number;
    username: string;
    displayInitial: string;
    joinDate: number;
  };
  viewer: {
    accessMode:
      | 'parent_session'
      | 'owner_designated_live'
      | 'owner_preview_simulated';
    canWriteLive: boolean;
    simulatedWrites: boolean;
    parentEmailMasked: string | null;
    ownerAdminUserId: number | null;
    designatedByOwner: boolean;
    linkedChildren: Array<{
      userId: number;
      username: string;
      writeMode: 'live' | 'simulated';
    }>;
  };
  plan: {
    kind:
      | 'lumine_pass_active'
      | 'lumine_pass_trial'
      | 'academy_enrolled'
      | 'grandfathered_legacy'
      | 'free_alumni'
      | 'free_external';
    statusLabel: { ko: string; en: string };
    summary: { ko: string; en: string };
    includedHighlights: Array<{ ko: string; en: string }>;
    graduationNote: { ko: string; en: string } | null;
    trialDaysLeft: number | null;
    nextBillingDate: string | null;
    cancelAtPeriodEnd: boolean;
    includedDomainEligible: boolean;
    termKey: string | null;
    branchKey: string | null;
    billingManageUrl: string;
    upgradeUrl: string;
    arenaExcludedFromPaidOffer: true;
  };
  portfolio: Array<{
    buildId: number;
    title: string;
    thumbnailUrl: string | null;
    playUrl: string;
    hostLabel: string;
    hasCustomDomain: boolean;
    customDomain: string | null;
    versionCount: number;
    uniquePlayers: number;
    updatedAt: number;
    cheersCount: number;
  }>;
  learningSnapshots: {
    alzebra: {
      buildId: number;
      milestonesEarned: number;
      solvesCount: number;
      lastPlayedAt: number | null;
    };
    wordBattle: {
      wordsMasteredTotal: number;
      wordsMastered7d: number;
      recentMasteredWords: string[];
    };
    grammarbles: {
      skillsMastered: number;
      questsCleared: number;
      worldsMastered: number;
    };
    mathLab: {
      buildId: number;
      puzzlesSolved: number;
      persistedSolves: number;
      lastPlayedAt: number | null;
    };
    logicAndArena: {
      nonogramBuildId: number;
      nonogramClears: number;
      arenaEffortSessions: number;
      arenaEffort30d: number;
    };
  };
  weeklyRhythm: {
    activeDays7d: number;
    activeDays28d: number;
    calendar7d: Array<{ date: string; active: boolean }>;
    buildsUpdated14d: number;
    wordsMastered7d: number;
    mathGrammarMilestones7d: number;
  };
  fiveStatGrowth: {
    shape: ReflectionStatAxisShape[];
    leadingAxes: ReflectionStatAxis[];
    activeAxesCount: number;
  };
  concierge: {
    notes: Array<{
      id: number;
      source: 'entry' | 'piece_a_note';
      weekKey: string;
      headline: { ko: string; en: string };
      body: { ko: string; en: string };
      dinnerStarter: { ko: string; en: string };
      featuredBuildIds: number[];
      authorLabel: string;
      publishedAt: number;
      parentReadAt: number | null;
    }>;
    fallbackConversationStarter: {
      ko: string;
      en: string;
      isLiveMentorNote: false;
    };
  };
  controls: {
    preferences: DashboardPreferences;
    recentCheers: Array<{
      id: number;
      buildId: number;
      buildTitle: string;
      cheerKind: CheerKind;
      noteText: string;
      parentDisplayLabel: string;
      lang: ParentLang;
      createdAt: number;
    }>;
  };
  privacyGuarantee: {
    privateChatsExcluded: true;
    privateDmsExcluded: true;
    rawReflectionsExcluded: true;
  };
}

export type PortfolioApp = DashboardPayload['portfolio'][number];
export type ConciergeNote = DashboardPayload['concierge']['notes'][number];
