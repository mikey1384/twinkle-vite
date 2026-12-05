// The two things a member can let an AI app do through Twinkle's hosted MCP
// server (twinkle-api helpers/lumineMcp/config.ts). Each is its own OAuth
// scope with its own checkbox on the consent page and its own badge on
// Connected AI Apps. Plain words only: kids and parents read these.
export const BUILD_SCOPE = 'lumine:builds';
export const STUDY_SCOPE = 'twinkle:study';

export type McpScope = typeof BUILD_SCOPE | typeof STUDY_SCOPE;

export interface McpScopeInfo {
  id: McpScope;
  label: string;
  icon: string;
  summary: string;
  can: string[];
}

export const SCOPE_INFO: Record<McpScope, McpScopeInfo> = {
  [BUILD_SCOPE]: {
    id: BUILD_SCOPE,
    label: 'Lumine Builds',
    icon: 'code',
    summary: 'Help you build your own Lumine apps.',
    can: [
      'Read, edit, check, and save drafts of your own Lumine projects.',
      'Look up how Twinkle’s app tools work, so your app is built right.'
    ]
  },
  [STUDY_SCOPE]: {
    id: STUDY_SCOPE,
    label: 'Study Context',
    icon: 'book-open',
    summary: 'See your own learning progress, so it can tutor you better.',
    can: [
      'See your level, XP, and today’s Daily Tasks.',
      'See your own Grammarbles, Word Master, Wordle, AI Story words, Arena, and Math Lab progress, and which topics you miss most.',
      'See real exam scores you reported on Twinkle.',
      'See your missions and your own Daily Reflection answers.',
      'Look only. It can’t change anything.'
    ]
  }
};

// What no connected app can ever do, whatever the member allows.
export const CANNOT_ITEMS = [
  'Read your chats or messages, including your chats with Zero and Ciel.',
  'See other members’ posts, profiles, or reflections.',
  'Answer questions, finish missions, or collect XP or rewards for you.',
  'Spend your Coins or AI Energy.',
  'Change your account, email, or password.',
  'Publish your apps without your review.'
];

export function parseScopes(raw: unknown): McpScope[] {
  const values = new Set(
    (typeof raw === 'string' ? raw : '').split(/\s+/).filter(Boolean)
  );
  return [BUILD_SCOPE, STUDY_SCOPE].filter((scope) =>
    values.has(scope)
  ) as McpScope[];
}
