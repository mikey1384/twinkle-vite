import type {
  ReflectionStatAxis,
  ReflectionStatAxisShape
} from '~/components/ReflectionStatShape';
import type { ParentLang } from './copy';

export type CheerKind = 'applause' | 'played_together' | 'proud_note';

export interface DashboardPreferences {
  digestLang: ParentLang;
  weeklyDigestEnabled: boolean;
  coPlayRemindersEnabled: boolean;
  updatedAt: number | null;
}

type Said = Record<ParentLang, string>;

// A finished mock exam. new: unseen questions, no AI help, natural pace.
export interface ExamResult {
  at: number;
  exam: Said;
  right: number;
  total: number;
  answered: number;
  // essays or spoken answers, marked apart, aren't counted here
  partly?: true;
  kind: 'new' | 'practice' | 'helped';
}

// How other students got where they are, approved before any parent sees it.
// Each story opens a public page. Nobody is named.
export interface ShownMember {
  username: string;
  pictureUrl: string | null;
  since: Said;
  url: string;
}

export interface StudentsWeek {
  from: string;
  to: string;
  url: Said;
  items: Array<{
    slug: string;
    kind: string;
    // the title the member was picked with
    honor?: Record<ParentLang, string>;
    member: ShownMember;
    subject: Said;
    title: Said;
    // what a child who hasn't started this, or who has, can do next
    first: Said;
    next: Said;
    url: Said;
    // the real work: a question they answered, or the app they made
    question?: { promptHtml: string; choicesHtml: string[]; answer: number; lang: ParentLang; when: Said };
    app?: { title: string; imageUrl: string; playUrl: string };
    // from the first try to the latest
    steps?: Array<{ when: Said; how: Said; right?: number; total?: number; alone?: boolean }>;
  }>;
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
      | 'parent_account'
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
    // a parent account's membership card (missing before the server has it)
    card?: 'start' | 'manage' | null;
    arenaExcludedFromPaidOffer: true;
  };
  // missing before the server sends it; newest day first
  activity?: Array<{ date: string; kinds: Array<{ kind: string; count: number | null }> }>;
  // missing before the server sends them; oldest first
  exams?: ExamResult[];
  // the page this parent made of them; missing when they can't share
  examsShared?: Said | null;
  // missing until a week is approved
  studentsWeek?: StudentsWeek | null;
  // the child wants their name on work that others are shown, and a parent
  // has to agree: null is not answered yet
  childShowings?: Array<{ id: number; subject: Said; title: Said; said: boolean | null }> | null;
  // null until the new-member missions launch
  missions?: Array<{ key: string; done: number; total: number }> | null;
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
    cheersMuted: boolean;
    recentCheers: Array<{
      id: number;
      buildId: number;
      buildTitle: string;
      cheerKind: CheerKind;
      noteText: string;
      reply?: 'thanks' | 'play_together' | null;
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
