// Word Battle leaderboard (API 2.7.67, GET /chat/vocabulary/battle/rankings).
// Rank, Battle Score and every count are the server's; the client only
// formats them. Kept free of app-env imports so node tests can load it.

export type WordBattleRankingScope = 'month' | 'all';
export type WordBattleRankingView = 'top30' | 'aroundMe';

export interface WordBattleRankingRow {
  id: number;
  username: string;
  profilePicUrl: string | null;
  rank: number;
  score: number;
  wins: number;
  level5Wins: number;
  flawlessWins: number;
  flawlessRate: number;
}

export interface WordBattleRankings {
  scope: WordBattleRankingScope;
  monthLabel: string | null;
  all: WordBattleRankingRow[];
  top30s: WordBattleRankingRow[];
  myRank: WordBattleRankingRow | null;
}

// Mirrors the API scoring table; shown as the legend only. Scores are
// never computed on the client.
export const WORD_BATTLE_LEVEL_POINTS = [1, 2, 4, 7, 12] as const;
export const WORD_BATTLE_LEGEND = `Lv.1–5: ${WORD_BATTLE_LEVEL_POINTS.join(
  '/'
)} pts · Flawless +50%`;
export const WORD_BATTLE_EMPTY_TEXT =
  'No battles won yet — defeat a Word Monster to claim #1!';

function toCount(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function normalizeRow(raw: any): WordBattleRankingRow | null {
  const id = Number(raw?.id);
  if (!Number.isInteger(id) || id <= 0) return null;
  return {
    id,
    username: String(raw?.username || ''),
    profilePicUrl: raw?.profilePicUrl ? String(raw.profilePicUrl) : null,
    rank: toCount(raw?.rank),
    score: toCount(raw?.score),
    wins: toCount(raw?.wins),
    level5Wins: toCount(raw?.level5Wins),
    flawlessWins: toCount(raw?.flawlessWins),
    flawlessRate: Math.min(100, toCount(raw?.flawlessRate))
  };
}

function normalizeRows(rows: unknown): WordBattleRankingRow[] {
  if (!Array.isArray(rows)) return [];
  const seen = new Set<number>();
  const result: WordBattleRankingRow[] = [];
  for (const raw of rows) {
    const row = normalizeRow(raw);
    if (!row || seen.has(row.id)) continue;
    seen.add(row.id);
    result.push(row);
  }
  return result;
}

export function normalizeWordBattleRankings(
  data: any,
  scope: WordBattleRankingScope
): WordBattleRankings {
  return {
    scope: data?.scope === 'all' || data?.scope === 'month' ? data.scope : scope,
    monthLabel: data?.monthLabel ? String(data.monthLabel) : null,
    all: normalizeRows(data?.all),
    top30s: normalizeRows(data?.top30s),
    myRank: normalizeRow(data?.myRank)
  };
}

// "Around Me" is the server's `all` window (two rows above the viewer, or
// the leaders for an unranked viewer); "Top 30" is `top30s`.
export function selectWordBattleRows(
  rankings: WordBattleRankings | null,
  view: WordBattleRankingView
) {
  if (!rankings) return [];
  return view === 'aroundMe' ? rankings.all : rankings.top30s;
}

export function wordBattleScoreLabel(score: number) {
  const value = toCount(score);
  return `${value.toLocaleString('en-US')} ${value === 1 ? 'pt' : 'pts'}`;
}

export function wordBattleBreakdown(row: WordBattleRankingRow) {
  return `${row.wins.toLocaleString('en-US')} beaten · ${row.level5Wins.toLocaleString(
    'en-US'
  )} Lv.5 · ${row.flawlessRate}% flawless`;
}

export function wordBattleScopeCaption(rankings: WordBattleRankings | null) {
  if (!rankings) return '';
  return rankings.scope === 'month'
    ? rankings.monthLabel || 'This month'
    : 'Every battle won';
}

export function wordBattleMedal(rank: number): 'gold' | 'silver' | 'bronze' | null {
  if (rank === 1) return 'gold';
  if (rank === 2) return 'silver';
  if (rank === 3) return 'bronze';
  return null;
}
