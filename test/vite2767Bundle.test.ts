// 2.7.67 bundle: the Word Battle leaderboard (Word Master Battles tab +
// Monster Den 🏆 Rankings) and promoting another member's Lumine app
// (1.5× Champion Bonus offer, promoter shelf, creator royalty receipts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as battle from '../src/helpers/wordBattleRankings';
import WordBattleRankingsView from '../src/components/WordBattleRankings/View';
import * as payout from '../src/helpers/lumineCampaignPayout';
import LumineCampaignOffer from '../src/components/LumineCampaignOffer';
import type { ShareAnalyticsReport } from '../src/containers/Home/Store/KarmaStatus/shareAnalytics';
import * as royalties from '../src/helpers/rewardRoyalties';
import NotiReducer from '../src/contexts/Notification/reducer';
import {
  stripLeadingActorName,
  summaryNamesApp
} from '../src/helpers/buildAppNotificationSummary';
import usernameText from './helpers/usernameText.cjs';

usernameText.stubUsernameText();
const { default: ShareAnalyticsView } = await import(
  '../src/containers/Home/Store/KarmaStatus/ShareAnalyticsView'
);

const require = createRequire(import.meta.url);
const { compile } = require('./helpers/chatDialogHarness.cjs');
const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');
const css = (parts: TemplateStringsArray, ...values: unknown[]) =>
  parts.reduce((s, part, i) => s + part + (values[i] ?? ''), '');
const leaf = () => null;

// Pillar 1 · Word Battle leaderboard ---------------------------------------

function row(id: number, rank: number, score: number, extra: Partial<battle.WordBattleRankingRow> = {}) {
  return {
    id,
    username: `member${id}`,
    profilePicUrl: null,
    rank,
    score,
    wins: 10,
    level5Wins: 2,
    flawlessWins: 4,
    flawlessRate: 40,
    ...extra
  };
}

const monthBoard = battle.normalizeWordBattleRankings(
  {
    scope: 'month',
    monthLabel: 'December 2026',
    top30s: [row(5, 1, 48), row(2, 2, 30), row(9, 2, 30), row(4, 4, 18)],
    all: [row(9, 2, 30), row(4, 4, 18), row(7, 5, 12)],
    myRank: row(7, 5, 12)
  },
  'month'
);

test('server competition ranks and scores are kept exactly (1, 2, 2, 4)', () => {
  assert.deepEqual(monthBoard.top30s.map((r) => r.rank), [1, 2, 2, 4]);
  assert.deepEqual(monthBoard.top30s.map((r) => r.score), [48, 30, 30, 18]);
  assert.equal(monthBoard.monthLabel, 'December 2026');
  assert.equal(battle.selectWordBattleRows(monthBoard, 'top30'), monthBoard.top30s);
  assert.equal(battle.selectWordBattleRows(monthBoard, 'aroundMe'), monthBoard.all);
  const empty = battle.normalizeWordBattleRankings({ scope: 'all', all: [], top30s: [], myRank: null, monthLabel: null }, 'all');
  assert.deepEqual(empty, { scope: 'all', monthLabel: null, all: [], top30s: [], myRank: null });
  assert.equal(battle.wordBattleScopeCaption(empty), 'Every battle won');
});

test('row copy: Battle Score and "N beaten · X Lv.5 · Y% flawless"', () => {
  assert.equal(battle.wordBattleScoreLabel(1234), '1,234 pts');
  assert.equal(battle.wordBattleScoreLabel(1), '1 pt');
  assert.equal(battle.wordBattleBreakdown(row(1, 1, 5, { wins: 12, level5Wins: 3, flawlessRate: 67 })), '12 beaten · 3 Lv.5 · 67% flawless');
  assert.equal(battle.WORD_BATTLE_LEGEND, 'Lv.1–5: 1/2/4/7/12 pts · Flawless +50%');
  assert.equal(battle.wordBattleMedal(1), 'gold');
  assert.equal(battle.wordBattleMedal(4), null);
});

function renderBoard(props: Partial<React.ComponentProps<typeof WordBattleRankingsView>>) {
  return renderToStaticMarkup(
    React.createElement(WordBattleRankingsView, {
      scope: 'month',
      view: 'top30',
      rankings: monthBoard,
      myId: 7,
      onScopeChange() {},
      onViewChange() {},
      ...props
    })
  );
}

test('the board renders tabs, ranked rows, my rank and the legend', () => {
  const html = renderBoard({});
  for (const label of ['This Month', 'All-Time', 'Top 30', 'Around Me', 'December 2026']) {
    assert.match(html, new RegExp(label));
  }
  assert.deepEqual([...html.matchAll(/data-rank="(\d+)"/g)].map((m) => m[1]), ['1', '2', '2', '4']);
  assert.match(html, /48 pts/);
  assert.match(html, /10 beaten · 2 Lv\.5 · 40% flawless/);
  // the viewer (#5) is not in the Top 30 list, so a "Your rank" line shows
  assert.match(html, /data-testid="word-battle-my-rank"[\s\S]*#5[\s\S]*12 pts/);
  assert.match(html, /Flawless \+50%/);

  const around = renderBoard({ view: 'aroundMe' });
  assert.deepEqual([...around.matchAll(/data-rank="(\d+)"/g)].map((m) => m[1]), ['2', '4', '5']);
  assert.doesNotMatch(around, /word-battle-my-rank/, 'my row is already in the list');
});

test('empty, loading, error and stale-scope states', () => {
  const empty = battle.normalizeWordBattleRankings({ scope: 'all', all: [], top30s: [] }, 'all');
  assert.match(renderBoard({ scope: 'all', rankings: empty }), /No battles won yet — defeat a Word Monster to claim #1!/);
  // a month board never shows under All-Time while All-Time loads
  const loading = renderBoard({ scope: 'all', rankings: monthBoard, loading: true });
  assert.match(loading, /aria-busy="true"/);
  assert.doesNotMatch(loading, /data-rank=/);
  const failed = renderBoard({ rankings: null, error: 'Could not load the battle rankings right now.', onRetry() {} });
  assert.match(failed, /role="alert"[\s\S]*Could not load[\s\S]*Try again/);
});

test('one shared component is wired into Word Master and the Monster Den', () => {
  const bottomMenu = read('src/containers/Chat/RightMenu/VocabInfo/BottomMenu/index.tsx');
  assert.match(bottomMenu, /import WordBattleRankings from '~\/components\/WordBattleRankings'/);
  assert.match(bottomMenu, />\s*Battles\s*</);
  assert.match(bottomMenu, /selected === 'battles' \?/);
  const den = read('src/containers/Chat/Body/Collect/Vocabulary/MonsterDen/index.tsx');
  assert.match(den, /import WordBattleRankings from '~\/components\/WordBattleRankings'/);
  assert.match(den, /data-testid="den-rankings-btn"/);
  assert.match(den, /RANKINGS/);
  assert.match(den, /title="Word Battle Rankings"[\s\S]*<WordBattleRankings \/>/);
  assert.match(read('src/contexts/requestHelpers/index.ts'), /'loadWordBattleRankings'/);
});

test('loadWordBattleRankings requests the month or all-time scope', async () => {
  const source = read('src/contexts/requestHelpers/chat.ts');
  const gets: string[] = [];
  const imports = Array.from(source.matchAll(/from '([^']+)'/g)).map((m) => m[1]);
  const generic: any = new Proxy(function () {}, { get: (_t, key) => (key === '__esModule' ? true : generic), apply: () => generic });
  const deps: Record<string, any> = {};
  for (const name of imports) deps[name] = generic;
  deps['./axiosInstance'] = { __esModule: true, default: { get: async (url: string) => (gets.push(url), { data: { scope: 'month' } }) } };
  deps['~/constants/URL'] = { __esModule: true, default: 'https://api.test' };
  const helpers = compile('src/contexts/requestHelpers/chat.ts', deps).default({
    auth: () => ({ headers: {} }),
    handleError: (e: unknown) => Promise.reject(e)
  });
  await helpers.loadWordBattleRankings({ scope: 'month' });
  await helpers.loadWordBattleRankings({ scope: 'all' });
  assert.deepEqual(gets, [
    'https://api.test/chat/vocabulary/battle/rankings?scope=month',
    'https://api.test/chat/vocabulary/battle/rankings?scope=all'
  ]);
});

// Pillar 2 · Champion Bonus offer -------------------------------------------

const otherRates = { outsideVisitKp: 15, memberClickKp: 3, signupKp: 300, creatorVisitRoyaltyKp: 3, creatorSignupRoyaltyKp: 50 };
const ownRates = { outsideVisitKp: 10, memberClickKp: 2, signupKp: 200, creatorVisitRoyaltyKp: 0, creatorSignupRoyaltyKp: 0 };
const zeroRates = { outsideVisitKp: 0, memberClickKp: 0, signupKp: 0, creatorVisitRoyaltyKp: 0, creatorSignupRoyaltyKp: 0 };

test('the offer reads isOtherCreatorApp + payoutRates and never hardcodes KP', () => {
  const other = payout.describeCampaignOffer({ isOtherCreatorApp: true, payoutRates: otherRates });
  assert.equal(other.championBonus, true);
  assert.deepEqual(other.rates.map((r) => `${r.amount} / ${r.label}`), [
    '+15 KP / outside visit',
    '+3 KP / member click',
    '+300 KP / activated signup'
  ]);
  assert.equal(other.royaltyNote, 'The creator also earns a royalty: +3 KP per outside visit and +50 KP per new member.');

  const own = payout.describeCampaignOffer({ isOtherCreatorApp: false, payoutRates: ownRates });
  assert.equal(own.championBonus, false);
  assert.equal(own.royaltyNote, null);
  assert.equal(payout.campaignOfferSummary({ isOtherCreatorApp: false, payoutRates: ownRates }), '+10 KP / outside visit · +2 KP / member click · +200 KP / activated signup');

  // a server rate change shows as-is
  const changed = payout.describeCampaignOffer({ isOtherCreatorApp: true, payoutRates: { ...otherRates, outsideVisitKp: 21 } });
  assert.equal(changed.rates[0].amount, '+21 KP');

  // Karma V2 off: every rate 0 → no badge, paused copy
  const paused = payout.describeCampaignOffer({ isOtherCreatorApp: true, payoutRates: zeroRates });
  assert.equal(paused.championBonus, false);
  assert.equal(paused.paused, true);
  assert.equal(paused.royaltyNote, null);

  // an older response without payout metadata shows no offer
  assert.equal(payout.readCampaignPayout({ isOwnApp: false }), null);
  assert.deepEqual(payout.readCampaignPayout({ isOtherCreatorApp: true, payoutRates: otherRates }), { isOtherCreatorApp: true, payoutRates: otherRates });
  // isOwnApp never decides the classification
  assert.equal(payout.readCampaignPayout({ isOwnApp: false, isOtherCreatorApp: false, payoutRates: ownRates })!.isOtherCreatorApp, false);

  for (const file of [
    'src/components/LumineCampaignOffer.tsx',
    'src/components/Modals/LumineShareLinkModal.tsx',
    'src/containers/Home/Store/KarmaStatus/ShareAnalyticsView.tsx',
    'src/helpers/lumineCampaignPayout.ts'
  ]) {
    assert.doesNotMatch(read(file), /\+(10|15|2|3|200|300|50) KP/, `${file} hardcodes a payout`);
  }
});

test('the offer card shows the 1.5× Champion Bonus only for another creator’s app', () => {
  const other = renderToStaticMarkup(React.createElement(LumineCampaignOffer, { payout: { isOtherCreatorApp: true, payoutRates: otherRates } }));
  assert.match(other, /1\.5× Champion Bonus/);
  assert.match(other, /Promoting another creator’s app/);
  assert.match(other, /\+300 KP/);
  assert.match(other, /\+50 KP per new member/);
  const own = renderToStaticMarkup(React.createElement(LumineCampaignOffer, { payout: { isOtherCreatorApp: false, payoutRates: ownRates } }));
  assert.doesNotMatch(own, /Champion/);
  assert.match(own, /\+10 KP/);
});

function analyticsReport(over: Partial<ShareAnalyticsReport> = {}): ShareAnalyticsReport {
  return {
    summary: {
      outsideVisits: 3, engagedOutsideVisits: 2, engagedRate: 0.66, avgDwellSec: 40, memberVisits: 1,
      signupsJoined: 1, signupsActivated: 0, totalKpEarned: 48, cpcKpEarned: 45, cpaKpEarned: 0,
      royaltyKpEarned: 3, todayOutsideVisits: 1, dailyOutsideCap: 30, todayMemberVisits: 0, dailyMemberCap: 10
    },
    nextCursor: null,
    dailySeries: [],
    links: [
      {
        id: 4, code: 'abc', buildId: 9, appTitle: 'Red Square', appThumbUrl: null, isOwnApp: false,
        isOtherCreatorApp: true, payoutRates: otherRates, label: 'Discord', url: 'https://red-square.lumine.app/?r=abc',
        host: 'red-square.lumine.app', isCustomDomain: false, showCustomDomainTip: false, isArchived: false, clicks: 3,
        outsideVisits: 3, engagedOutsideVisits: 2, avgDwellSec: 40, memberVisits: 1, signupsJoined: 0,
        signupsActivated: 0, kpEarned: 45, createdAt: 1
      }
    ],
    featuredAppsToShare: [
      { buildId: 9, appTitle: 'Red Square', appThumbUrl: null, isOwnApp: false, isOtherCreatorApp: true, payoutRates: otherRates, standaloneUrl: 'https://red-square.lumine.app/', host: 'red-square.lumine.app', isCustomDomain: false },
      { buildId: 7, appTitle: 'Math Lab', appThumbUrl: null, isOwnApp: true, isOtherCreatorApp: false, payoutRates: ownRates, standaloneUrl: 'https://themathlab.app/', host: 'themathlab.app', isCustomDomain: true }
    ],
    promotedByOthers: [{ promoterUserId: 11, username: 'Mina', buildId: 7, appTitle: 'Math Lab' }],
    ...over
  };
}

test('the dashboard shows the selected app’s server offer and the promoter shelf', () => {
  const html = renderToStaticMarkup(
    React.createElement(ShareAnalyticsView, { report: analyticsReport(), onCreate() {}, onCopy() {}, onArchive() {}, onRetry() {}, onOpenBuild() {} })
  );
  // first featured app (another creator's) is selected by default
  assert.match(html, /data-testid="lumine-campaign-offer"[\s\S]*1\.5× Champion Bonus[\s\S]*\+15 KP/);
  assert.match(html, /data-testid="link-champion-badge"/);
  assert.match(html, /Members promoting your apps/);
  assert.match(html, /href="\/users\/Mina"/);
  assert.match(html, /href="\/app\/7"[^>]*>Math Lab</);

  const quiet = renderToStaticMarkup(
    React.createElement(ShareAnalyticsView, {
      report: analyticsReport({ promotedByOthers: [], featuredAppsToShare: [{ buildId: 7, appTitle: 'Math Lab', appThumbUrl: null, isOwnApp: true, standaloneUrl: 'https://themathlab.app/', host: 'themathlab.app', isCustomDomain: true }] }),
      onCreate() {}, onCopy() {}, onArchive() {}, onRetry() {}, onOpenBuild() {}
    })
  );
  assert.doesNotMatch(quiet, /promoted-by-others/);
  assert.doesNotMatch(quiet, /lumine-campaign-offer/, 'no payout metadata → no guessed offer');

  const created = renderToStaticMarkup(
    React.createElement(ShareAnalyticsView, {
      report: analyticsReport(),
      createdLink: { id: 5, code: 'xyz', buildId: 9, appTitle: 'Red Square', label: 'Default', url: 'https://red-square.lumine.app/?r=xyz', host: 'red-square.lumine.app', isCustomDomain: false, createdAt: 2, isOtherCreatorApp: true, payoutRates: { ...otherRates, signupKp: 450 } },
      onCreate() {}, onCopy() {}, onArchive() {}, onRetry() {}, onOpenBuild() {}
    })
  );
  assert.match(created, /\+450 KP/, 'the created link shows its own returned rates');
});

test('the Share & Earn modal reads the created link’s payout metadata', () => {
  const modal = read('src/components/Modals/LumineShareLinkModal.tsx');
  assert.match(modal, /payout: readCampaignPayout\(created\)/);
  assert.match(modal, /<LumineCampaignOffer payout=\{link\.payout\}/);
});

// Pillar 2 · royalty receipts in Rewards -------------------------------------

test('Rewards reads opt in to royalties on both pages with the full cursor', () => {
  assert.equal(royalties.rewardsFirstPagePath(), '/notification/rewards?includeRoyalties=1');
  assert.equal(
    royalties.rewardsMorePagePath('royalty:17', 1791450000),
    '/notification/more/rewards?includeRoyalties=1&lastId=royalty%3A17&lastTimeStamp=1791450000'
  );
  assert.equal(royalties.rewardsMorePagePath(42), '/notification/more/rewards?includeRoyalties=1&lastId=42');
});

test('viewed acknowledges only positive watermarks', () => {
  assert.deepEqual(royalties.buildRewardsViewedBody({ throughId: 42, throughRoyaltyId: 17 }), { throughRoyaltyId: 17, throughId: 42 });
  assert.deepEqual(royalties.buildRewardsViewedBody({ throughId: 0, throughRoyaltyId: 17 }), { throughRoyaltyId: 17 });
  assert.deepEqual(royalties.buildRewardsViewedBody({ throughId: 42, throughRoyaltyId: 0 }), { throughId: 42 });
  assert.equal(royalties.buildRewardsViewedBody({ throughId: 0, throughRoyaltyId: 0 }), null);
  assert.equal(royalties.hasUnreadRewardReceipts({ unreadRecommendationId: 0, unreadRoyaltyId: 3 }), true);
  assert.equal(royalties.hasUnreadRewardReceipts({ unreadRecommendationId: 0, unreadRoyaltyId: 0 }), false);
  assert.equal(royalties.hasUnreadRewardReceipts(null), false);
});

function requestHelpers(sent: any[], responses: Record<string, any>) {
  const respond = (method: string) => (url: string, ...rest: any[]) => {
    sent.push({ method, url: url.replace('https://api.test', ''), body: method === 'post' ? rest[0] : undefined });
    return Promise.resolve({ data: responses[`${method} ${url.replace('https://api.test', '')}`] });
  };
  return compile('src/contexts/requestHelpers/notification.ts', {
    './axiosInstance': { get: respond('get'), post: respond('post'), put: respond('put') },
    axios: { get: respond('get') },
    '~/constants/URL': 'https://api.test',
    '~/helpers/analytics': { trackCoinSpend() {} },
    '~/types': {},
    '~/constants/defaultValues': { clientVersion: '2.7.67' },
    '~/helpers/clientUpdate': { buildClientVersionCheckUrl: () => '' },
    '~/helpers/authTokenIdentity': { bindRequestToAccount: (auth: any) => ({ config: auth(), assertStillBound() {} }), isAccountChangedError: () => false },
    '~/helpers/rewardRoyalties': royalties,
    '~/helpers/recommendationAuthorResponses': { tickRecommendationResponseClock: () => 0 },
    '~/types/rewardsVault': {}
  }).default({ auth: () => ({ headers: { authorization: 'token' } }), handleError: (e: unknown) => Promise.reject(e) });
}

test('loadRewards posts both watermarks, then reads the opted-in first page', async () => {
  const sent: any[] = [];
  const helpers = requestHelpers(sent, {
    'get /notification/rewards?includeRoyalties=1': { rewards: [], loadMoreRewards: true, unreadRecommendationId: 0, unreadRoyaltyId: 21 }
  });
  const data = await helpers.loadRewards({ viewedThroughId: 42, viewedThroughRoyaltyId: 17 });
  assert.deepEqual(sent.map((c) => [c.method, c.url, c.body]), [
    ['post', '/notification/rewards/viewed', { throughRoyaltyId: 17, throughId: 42 }],
    ['get', '/notification/rewards?includeRoyalties=1', undefined]
  ]);
  assert.equal(data.unreadRoyaltyId, 21);

  sent.length = 0;
  await helpers.loadRewards({ viewedThroughId: 0, viewedThroughRoyaltyId: 0 });
  assert.deepEqual(sent.map((c) => c.method), ['get'], 'zero watermarks post nothing');

  sent.length = 0;
  await helpers.loadMoreRewards('royalty:17', 1791450000);
  assert.equal(sent[0].url, '/notification/more/rewards?includeRoyalties=1&lastId=royalty%3A17&lastTimeStamp=1791450000');
});

test('LOAD_REWARDS keeps the royalty watermark for the badges', () => {
  const next = NotiReducer({ notiObj: { 7: {} } } as any, {
    type: 'LOAD_REWARDS',
    rewards: [],
    loadMoreRewards: false,
    unreadRecommendationId: 0,
    unreadRoyaltyId: 17,
    totalRewardedTwinkles: 0,
    totalRewardedTwinkleCoins: 0,
    requestOrder: 1,
    userId: 7
  });
  assert.equal(next.notiObj[7].unreadRoyaltyId, 17);
  assert.equal(royalties.hasUnreadRewardReceipts(next.notiObj[7]), true);
  for (const file of ['src/components/Notification/index.tsx', 'src/containers/App/Header/index.tsx', 'src/containers/VideoPage/NavMenu.tsx']) {
    assert.match(read(file), /hasUnreadRewardReceipts\(/, `${file} badge ignores royalties`);
  }
  assert.match(read('src/components/Notification/index.tsx'), /viewedThroughRoyaltyId: unreadRoyaltyId/);
});

function loadRewardItem() {
  return compile('src/components/Notification/MainFeeds/RewardItem/index.tsx', {
    react: React,
    '@emotion/css': { css },
    'react-router-dom': { Link: ({ to, children, className }: any) => React.createElement('a', { href: to, className }, children) },
    '~/helpers/rewardRoyalties': royalties,
    '~/helpers/timeStampHelpers': { timeSince: () => '2h ago' },
    '../../Styles': { notiFeedListItem: '' },
    './RewardText': leaf,
    './RewardRecommendationResponse': leaf,
    '~/helpers/profileGalleryPicture': {},
    '~/components/ContentLink': leaf,
    '~/components/Icon': leaf,
    '~/components/Texts/UsernameText': leaf,
    '~/components/SubjectPrestigeBadge': leaf,
    '~/constants/css': { Color: { darkerGray: () => '#333' } },
    '~/helpers/stringHelpers': { addCommasToNumber: (n: number) => n.toLocaleString('en-US'), truncateText: ({ text }: any) => text },
    '../../notificationLabels': { getNotificationContentTypeLabel: () => 'app', shouldShowNotificationContentDetail: () => true }
  }).default;
}

test('a royalty receipt renders its message, KP chip and app link, with no Collect', () => {
  const Item = loadRewardItem();
  const reward: any = {
    id: 'royalty:17', source: 'royalty', noticeKind: 'signup_royalty', contentId: 7, contentType: 'build',
    targetObj: { id: 7, title: 'Moon Garden' }, rewardType: 'KP', rewardAmount: 50, rewarderId: 11,
    rewarderUsername: 'Mina', message: 'Mina brought a new Twinkle member through Moon Garden (+50 KP royalty!)',
    claimed: 1, unread: 1, timeStamp: 1791450000
  };
  const html = renderToStaticMarkup(React.createElement(Item, { reward }));
  assert.match(html, /data-testid="royalty-reward-item"/);
  assert.match(html, /\+50 KP/);
  assert.match(html, /New member royalty/);
  assert.match(html, /<a href="\/app\/7"[^>]*>Mina brought a new Twinkle member through Moon Garden \(\+50 KP royalty!\)<\/a>/);
  assert.match(html, /New · 2h ago/);
  assert.doesNotMatch(html, /Collect|Ready to collect/);

  const gone = renderToStaticMarkup(React.createElement(Item, { reward: { ...reward, noticeKind: 'visit_royalty', unread: 0, targetObj: { notFound: true } } }));
  assert.doesNotMatch(gone, /href=/);
  assert.match(gone, /Visit royalty/);
  assert.equal(royalties.royaltyAppPath({ contentId: 7, targetObj: { notFound: true } }), null);
});

// Pillar 2 · creator News --------------------------------------------------

test('promotion.started reads "<promoter> started promoting your Lumine app <App>!" once', () => {
  const summary = stripLeadingActorName('started promoting your Lumine app Moon Garden!', 'Mina');
  assert.equal(summary, 'started promoting your Lumine app Moon Garden!');
  // the summary names the app, so no trailing " in Moon Garden"
  assert.equal(summaryNamesApp(summary, 'Moon Garden'), true);
  const item = read('src/components/Notification/MainFeeds/NotiItem/index.tsx');
  assert.match(item, /navigate\(`\/app\/\$\{buildId\}\?notificationId=\$\{id\}`/);
});
