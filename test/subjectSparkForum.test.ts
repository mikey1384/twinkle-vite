import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import {
  SPARK_FORUM_BRANCH_POINT_LEVELS,
  SPARK_FORUM_FEATURE_ORDER,
  SPARK_FORUM_MAX_BRANCH_POINTS,
  SPARK_FORUM_PATHS,
  SPARK_FORUM_PERKS,
  SPARK_FORUM_RESPEC_COOLDOWN_SECONDS,
  SPARK_FORUM_SLUG_PATTERN,
  SPARK_FORUM_TEXT_LIMITS,
  assignSparkSlugIds,
  createSparkForumResponseGate,
  createSparkMutationQueue,
  formatRespecWait,
  getAvailableCoverKeys,
  getAvailableThemeKeys,
  getBranchPointsForLevel,
  getMaxCoKeepersForLevel,
  getPerkState,
  getPerksForPath,
  getPinboardCapacity,
  getRespecSecondsLeft,
  getSparkForumRequestSpec,
  hasSovereignAccent,
  isFeatureUnlocked,
  isFeatureVisible,
  isSparkForumActive,
  normalizeSparkForumState,
  resolveCoverKey,
  resolveThemeKey,
  shouldShowSparkTreeButton,
  shouldUseBlogLayout,
  slugifySparkId,
  type SparkForumPerkId,
  type SubjectSparkForumState
} from '../src/helpers/subjectSparkForum';

const ALL_PERKS = SPARK_FORUM_PERKS.map((perk) => perk.id);

function forum(overrides: Record<string, any> = {}): SubjectSparkForumState {
  const level = overrides.level ?? 10;
  const unlockedPerks = overrides.unlockedPerks ?? [];
  const state = normalizeSparkForumState({
    subjectId: 42,
    ownerUserId: 7,
    level,
    sparkPoints: 1000,
    totalBranchPoints: getBranchPointsForLevel(level),
    spentBranchPoints: unlockedPerks.length,
    availableBranchPoints: getBranchPointsForLevel(level) - unlockedPerks.length,
    viewerRole: 'owner',
    respecAvailableAt: null,
    config: {},
    ...overrides,
    unlockedPerks
  });
  assert(state);
  return state;
}

function allOn() {
  return Object.fromEntries(SPARK_FORUM_FEATURE_ORDER.map((key) => [key, true]));
}

test('catalog: 9 Branch Points across 3 paths × 5 tiers forces tradeoffs', () => {
  assert.deepEqual(
    [...SPARK_FORUM_BRANCH_POINT_LEVELS],
    [10, 15, 20, 25, 35, 50, 65, 80, 100]
  );
  assert.equal(SPARK_FORUM_MAX_BRANCH_POINTS, 9);
  assert.equal(SPARK_FORUM_PERKS.length, 15);
  assert.ok(SPARK_FORUM_MAX_BRANCH_POINTS < SPARK_FORUM_PERKS.length);
  assert.deepEqual(
    SPARK_FORUM_PATHS.map((path) => path.key),
    ['curator', 'hearth', 'guild']
  );
  const expected: Record<string, number[]> = {
    curator: [10, 20, 35, 50, 75],
    hearth: [10, 20, 35, 50, 75],
    guild: [10, 20, 35, 50, 100]
  };
  for (const path of SPARK_FORUM_PATHS) {
    const perks = getPerksForPath(path.key);
    assert.deepEqual(
      perks.map((perk) => perk.id),
      [1, 2, 3, 4, 5].map((tier) => `${path.key}_${tier}`)
    );
    assert.deepEqual(
      perks.map((perk) => perk.minLevel),
      expected[path.key]
    );
    // each tier requires the one before it
    perks.forEach((perk, index) =>
      assert.equal(perk.prereq, index === 0 ? null : perks[index - 1].id)
    );
  }
  assert.deepEqual(
    [0, 9, 10, 14, 15, 34, 35, 64, 65, 99, 100, 250].map(getBranchPointsForLevel),
    [0, 0, 1, 1, 2, 4, 5, 6, 7, 8, 9, 9]
  );
  assert.equal(SPARK_FORUM_RESPEC_COOLDOWN_SECONDS, 604800);
});

test('perk state: level lock, chain, opportunity cost, unlocked', () => {
  const lv20 = forum({ level: 20, unlockedPerks: ['curator_1'] });
  assert.equal(getPerkState('curator_1', lv20), 'unlocked');
  assert.equal(getPerkState('curator_2', lv20), 'available');
  assert.equal(getPerkState('hearth_2', lv20), 'needs_prereq');
  assert.equal(getPerkState('curator_3', lv20), 'level_locked');
  assert.equal(getPerkState('guild_5', forum({ level: 99 })), 'level_locked');
  const spent = forum({
    level: 15,
    unlockedPerks: ['curator_1', 'hearth_1']
  });
  assert.equal(spent.availableBranchPoints, 0);
  assert.equal(getPerkState('guild_1', spent), 'no_points');
  // Lv.100 with every point spent still cannot own all 15 perks
  const maxed = forum({
    level: 100,
    unlockedPerks: [
      'curator_1',
      'curator_2',
      'curator_3',
      'curator_4',
      'curator_5',
      'guild_1',
      'guild_2',
      'guild_3',
      'guild_4'
    ]
  });
  assert.equal(maxed.availableBranchPoints, 0);
  const stillLocked = ALL_PERKS.filter(
    (id) => getPerkState(id as SparkForumPerkId, maxed) !== 'unlocked'
  );
  assert.equal(stillLocked.length, 6);
});

test('Co-Keeper slots and pinboard capacity follow the level', () => {
  assert.deepEqual(
    [0, 24, 25, 49, 50, 79, 80, 100].map(getMaxCoKeepersForLevel),
    [0, 0, 1, 1, 2, 2, 4, 4]
  );
  assert.equal(getPinboardCapacity(34), 1);
  assert.equal(getPinboardCapacity(35), 3);
});

test('normalize: everything defaults to plain and OFF', () => {
  const state = normalizeSparkForumState({ subjectId: 5, level: 100 })!;
  assert.equal(state.plainMode, true);
  assert.equal(state.themeKey, 'plain');
  assert.equal(state.coverKey, 'none');
  assert.equal(state.layoutMode, 'standard');
  assert.deepEqual(state.activeFeatures, {});
  assert.equal(state.viewerRole, 'viewer');
  assert.equal(state.totalBranchPoints, 9);
  assert.equal(normalizeSparkForumState(null), null);
  assert.equal(normalizeSparkForumState({ subjectId: 0 }), null);
  // unknown keys never leak into the UI
  const junk = normalizeSparkForumState({
    subjectId: 5,
    themeKey: 'neon',
    coverKey: 'space',
    layoutMode: 'grid',
    unlockedPerks: ['curator_1', 'hack_9'],
    plainMode: 'false'
  })!;
  assert.equal(junk.themeKey, 'plain');
  assert.equal(junk.coverKey, 'none');
  assert.equal(junk.layoutMode, 'standard');
  assert.deepEqual(junk.unlockedPerks, ['curator_1']);
  assert.equal(junk.plainMode, true, 'only an explicit false opts in');
});

test('plain mode keeps a Lv.100 fully-built forum completely plain', () => {
  const sovereign = forum({
    level: 100,
    plainMode: true,
    unlockedPerks: [
      'hearth_1',
      'hearth_2',
      'hearth_3',
      'hearth_4',
      'hearth_5',
      'guild_1',
      'guild_2',
      'guild_3',
      'guild_4'
    ],
    activeFeatures: allOn(),
    themeKey: 'midnight',
    coverKey: 'starlight',
    layoutMode: 'blog'
  });
  assert.equal(isSparkForumActive(sovereign), false);
  for (const feature of SPARK_FORUM_FEATURE_ORDER) {
    assert.equal(isFeatureVisible(sovereign, feature), false, feature);
  }
  assert.equal(resolveThemeKey(sovereign), 'plain');
  assert.equal(resolveCoverKey(sovereign), 'none');
  assert.equal(shouldUseBlogLayout(sovereign), false);
  assert.equal(hasSovereignAccent(sovereign), false);
  // the saved config survives: flipping plain off restores it as-is
  const opened = { ...sovereign, plainMode: false };
  assert.equal(resolveThemeKey(opened), 'midnight');
  assert.equal(resolveCoverKey(opened), 'starlight');
  assert.equal(shouldUseBlogLayout(opened), true);
  assert.equal(hasSovereignAccent(opened), true);
});

test('opted in but every switch OFF shows nothing', () => {
  const state = forum({
    level: 100,
    plainMode: false,
    unlockedPerks: ['curator_1', 'hearth_1', 'guild_1'],
    themeKey: 'arcade',
    coverKey: 'arcade',
    layoutMode: 'blog'
  });
  assert.equal(isSparkForumActive(state), true);
  for (const feature of SPARK_FORUM_FEATURE_ORDER) {
    assert.equal(isFeatureVisible(state, feature), false, feature);
  }
  assert.equal(resolveThemeKey(state), 'plain');
  assert.equal(resolveCoverKey(state), 'none');
  assert.equal(shouldUseBlogLayout(state), false);
});

test('Lv.0-9 never activates, even with a stale opted-in payload', () => {
  const state = forum({
    level: 9,
    plainMode: false,
    activeFeatures: allOn(),
    themeKey: 'parchment'
  });
  assert.equal(isSparkForumActive(state), false);
  assert.equal(isFeatureVisible(state, 'theme'), false);
  assert.equal(shouldShowSparkTreeButton(state), false);
});

test('the quiet Spark Tree button: owner even in plain mode, never viewers', () => {
  assert.equal(shouldShowSparkTreeButton(forum({ level: 10 })), true);
  assert.equal(
    shouldShowSparkTreeButton(forum({ level: 10, viewerRole: 'viewer' })),
    false
  );
  assert.equal(
    shouldShowSparkTreeButton(forum({ level: 30, viewerRole: 'co_keeper' })),
    false,
    'a plain forum has nothing for a Co-Keeper to tend'
  );
  assert.equal(
    shouldShowSparkTreeButton(
      forum({ level: 30, viewerRole: 'co_keeper', plainMode: false })
    ),
    true
  );
  assert.equal(shouldShowSparkTreeButton(null), false);
});

test('theme gating: starters at Lv.10, the rest need Cozy Themes', () => {
  assert.deepEqual(getAvailableThemeKeys(forum({ level: 9 })), ['plain']);
  assert.deepEqual(getAvailableThemeKeys(forum({ level: 10 })), [
    'plain',
    'parchment',
    'woodland'
  ]);
  assert.deepEqual(
    getAvailableThemeKeys(forum({ level: 10, unlockedPerks: ['hearth_1'] })),
    ['plain', 'parchment', 'woodland', 'midnight', 'arcade', 'pastel']
  );
  const base = { plainMode: false, activeFeatures: { theme: true } };
  assert.equal(resolveThemeKey(forum({ ...base, themeKey: 'woodland' })), 'woodland');
  // a saved premium theme without the perk falls back to plain
  assert.equal(resolveThemeKey(forum({ ...base, themeKey: 'midnight' })), 'plain');
  assert.equal(
    resolveThemeKey(
      forum({ ...base, themeKey: 'midnight', unlockedPerks: ['hearth_1'] })
    ),
    'midnight'
  );
});

test('cover gating follows the free unlock ladder and hearth_1', () => {
  assert.deepEqual(getAvailableCoverKeys(forum({ level: 10 })), ['none']);
  assert.equal(isFeatureUnlocked('cover', forum({ level: 10 })), false);
  assert.deepEqual(getAvailableCoverKeys(forum({ level: 20 })), [
    'none',
    'library',
    'meadow'
  ]);
  assert.deepEqual(
    getAvailableCoverKeys(forum({ level: 10, unlockedPerks: ['hearth_1'] })),
    ['none', 'library', 'meadow', 'arcade', 'atelier']
  );
  assert.deepEqual(getAvailableCoverKeys(forum({ level: 50 })), [
    'none',
    'library',
    'meadow',
    'twilight',
    'atelier'
  ]);
  assert.ok(getAvailableCoverKeys(forum({ level: 75 })).includes('starlight'));
  assert.ok(!getAvailableCoverKeys(forum({ level: 75 })).includes('arcade'));
  const shown = forum({
    level: 50,
    plainMode: false,
    activeFeatures: { cover: true },
    coverKey: 'twilight'
  });
  assert.equal(resolveCoverKey(shown), 'twilight');
  assert.equal(resolveCoverKey({ ...shown, coverKey: 'starlight' }), 'none');
});

test('blog layout needs Lv.35, layoutMode blog and its own switch', () => {
  const on = {
    plainMode: false,
    layoutMode: 'blog',
    activeFeatures: { blogLayout: true }
  };
  assert.equal(shouldUseBlogLayout(forum({ ...on, level: 34 })), false);
  assert.equal(shouldUseBlogLayout(forum({ ...on, level: 35 })), true);
  assert.equal(
    shouldUseBlogLayout(forum({ ...on, level: 35, layoutMode: 'standard' })),
    false
  );
  assert.equal(
    shouldUseBlogLayout(forum({ ...on, level: 35, activeFeatures: {} })),
    false
  );
});

test('perk features show only when unlocked AND switched on', () => {
  const state = forum({
    level: 50,
    plainMode: false,
    unlockedPerks: ['curator_1', 'curator_2', 'guild_1'],
    activeFeatures: { pinboard: true, flairs: false, weeklyPrompt: true, poll: true }
  });
  assert.equal(isFeatureVisible(state, 'pinboard'), true);
  assert.equal(isFeatureVisible(state, 'flairs'), false, 'switched off');
  assert.equal(isFeatureVisible(state, 'weeklyPrompt'), true);
  assert.equal(isFeatureVisible(state, 'poll'), false, 'not unlocked');
});

test('respec cooldown: null means available now', () => {
  assert.equal(getRespecSecondsLeft(null, 1000), 0);
  assert.equal(getRespecSecondsLeft(900, 1000), 0);
  assert.equal(getRespecSecondsLeft(1000 + 3 * 86400 + 7200, 1000), 3 * 86400 + 7200);
  assert.equal(formatRespecWait(0), 'Respec available now');
  assert.equal(formatRespecWait(3 * 86400 + 7200), 'Respec in 3d 2h');
  assert.equal(formatRespecWait(1800), 'Respec in 1h');
});

test('every action maps to its canonical REST endpoint', () => {
  const base = '/content/subject/42/spark-forum';
  const cases: Array<[Parameters<typeof getSparkForumRequestSpec>[1], any]> = [
    [{ type: 'load' }, { method: 'get', path: base }],
    [
      { type: 'unlockPerk', perkId: 'hearth_1' },
      { method: 'post', path: `${base}/perks/unlock`, body: { perkId: 'hearth_1' } }
    ],
    [{ type: 'respec' }, { method: 'post', path: `${base}/perks/respec`, body: {} }],
    [
      { type: 'updateSettings', settings: { plainMode: false } },
      { method: 'put', path: `${base}/settings`, body: { plainMode: false } }
    ],
    [
      { type: 'addCoKeeper', username: '  mina ' },
      { method: 'post', path: `${base}/co-keepers`, body: { username: 'mina' } }
    ],
    [
      { type: 'removeCoKeeper', userId: 9 },
      { method: 'delete', path: `${base}/co-keepers/9` }
    ],
    [
      { type: 'updateMemberTitle', userId: 9, title: ' Sage ' },
      { method: 'put', path: `${base}/titles/9`, body: { title: 'Sage' } }
    ],
    [
      { type: 'updateCommentMeta', commentId: 77, meta: { isTucked: true } },
      { method: 'put', path: `${base}/comments/77`, body: { isTucked: true } }
    ],
    [
      { type: 'createPoll', question: ' Best? ', options: [' a ', 'b'] },
      {
        method: 'post',
        path: `${base}/polls`,
        body: { question: 'Best?', options: ['a', 'b'] }
      }
    ],
    [
      { type: 'closePoll', pollId: 3 },
      { method: 'post', path: `${base}/polls/3/close`, body: {} }
    ],
    [
      { type: 'votePoll', pollId: 3, optionIndex: 1 },
      { method: 'post', path: `${base}/polls/3/vote`, body: { optionIndex: 1 } }
    ]
  ];
  for (const [action, expected] of cases) {
    assert.deepEqual(getSparkForumRequestSpec(42, action), expected, action.type);
  }
});

const HELPERS = [
  'loadSubjectSparkForum',
  'unlockSubjectSparkPerk',
  'respecSubjectSparkPerks',
  'updateSubjectSparkSettings',
  'addSubjectSparkCoKeeper',
  'removeSubjectSparkCoKeeper',
  'updateSubjectSparkMemberTitle',
  'updateSubjectSparkCommentMeta',
  'createSubjectSparkPoll',
  'closeSubjectSparkPoll',
  'voteSubjectSparkPoll'
];

test('request helpers are implemented, registered and canonical', () => {
  const content = readFileSync(
    new URL('../src/contexts/requestHelpers/content.ts', import.meta.url),
    'utf8'
  );
  const registry = readFileSync(
    new URL('../src/contexts/requestHelpers/index.ts', import.meta.url),
    'utf8'
  );
  const contentBlock = registry.match(
    /registerMethods\('content', \[([\s\S]*?)\]\);/
  )?.[1];
  assert(contentBlock);
  for (const name of HELPERS) {
    assert.match(content, new RegExp(`^ {4}async ${name}\\(`, 'm'), name);
    assert.ok(contentBlock.includes(`'${name}'`), `${name} registered`);
  }
  // every helper goes through the one sender that returns { sparkForum }
  assert.equal(
    (content.match(/return sendSparkForumRequest\(/g) || []).length,
    HELPERS.length
  );
  assert.match(content, /return \{ sparkForum: data\?\.sparkForum \};/);
});

function readSource(path: string) {
  return readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
}

test('mutations apply only the canonical answer (no optimistic state)', () => {
  const context = readSource('components/SubjectSparkForum/SparkForumContext.tsx');
  const runMutation = context.slice(
    context.indexOf('const runMutation'),
    context.indexOf('const toggleRevealComment')
  );
  const awaitAt = runMutation.indexOf('await send()');
  assert.ok(awaitAt > 0);
  const applyAt = runMutation.indexOf('applyCanonical(');
  assert.ok(applyAt > awaitAt, 'state changes only after the server answers');
  assert.doesNotMatch(runMutation, /setSparkForum\(/);
  // the only writers: the gated canonical apply and the session reset (null)
  const writes = context.match(/setSparkForum\([^)]*\)/g) || [];
  assert.deepEqual(writes.sort(), ['setSparkForum(next)', 'setSparkForum(null)']);
  const apply = context.slice(
    context.indexOf('const applyCanonical'),
    context.indexOf('const runMutation')
  );
  assert.ok(
    apply.indexOf('gate.accept(ticket)') < apply.indexOf('setSparkForum(next)'),
    'every canonical answer passes the ordering gate first'
  );
});

test('response gate: stale viewer, Subject (A -> B -> A) and order never win', () => {
  const gate = createSparkForumResponseGate();
  gate.nextSession(); // Subject A
  const getA = gate.begin();
  gate.nextSession(); // Subject B
  const getB = gate.begin();
  gate.nextSession(); // back to Subject A, fresh session
  const getA2 = gate.begin();
  assert.equal(gate.accept(getA), false, 'first visit to A is a previous session');
  assert.equal(gate.accept(getB), false, 'B is a previous session');
  assert.equal(gate.accept(getA2), true);

  // a GET sent before a mutation must not overwrite the mutation's answer
  const lateGet = gate.begin();
  const mutation = gate.begin();
  assert.equal(gate.accept(mutation), true);
  assert.equal(gate.accept(lateGet), false);

  // out-of-order mutation answers: only the newest lands
  const first = gate.begin();
  const second = gate.begin();
  assert.equal(gate.accept(second), true);
  assert.equal(gate.accept(first), false);

  // viewer change (sign out / switch account) drops in-flight answers
  const beforeLogout = gate.begin();
  const epoch = gate.epoch;
  gate.nextSession();
  assert.equal(gate.isCurrent(epoch), false);
  assert.equal(gate.accept(beforeLogout), false);
  assert.equal(gate.accept(gate.begin()), true);
});

test('mutation queue runs one write at a time in call order', async () => {
  const queue = createSparkMutationQueue();
  const log: string[] = [];
  let releaseSlow: () => void = () => {};
  const slow = queue.run(
    () =>
      new Promise<string>((resolve) => {
        log.push('theme:start');
        releaseSlow = () => {
          log.push('theme:end');
          resolve('theme');
        };
      })
  );
  const fast = queue.run(async () => {
    log.push('cover:start');
    return 'cover';
  });
  const failing = queue.run(async () => {
    throw new Error('boom');
  });
  const after = queue.run(async () => 'after');
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.deepEqual(log, ['theme:start'], 'cover waits for theme');
  releaseSlow();
  assert.equal(await slow, 'theme');
  assert.equal(await fast, 'cover');
  await assert.rejects(failing, /boom/);
  assert.equal(await after, 'after', 'a failure never blocks the queue');
  assert.deepEqual(log, ['theme:start', 'theme:end', 'cover:start']);

  // reset() does not wait for the previous session's hung request
  const hung = createSparkMutationQueue();
  void hung.run(() => new Promise(() => {}));
  hung.reset();
  assert.equal(await hung.run(async () => 'fresh'), 'fresh');
});

test('context: fresh session per Subject/viewer, secret unlock refetch, Lv.0-9 skip', () => {
  const context = readSource('components/SubjectSparkForum/SparkForumContext.tsx');
  const session = context.slice(
    context.indexOf('gate.nextSession()'),
    context.indexOf('const applyCanonical')
  );
  assert.match(session, /\[gate, mutationQueue, subjectId, userId\]/);
  assert.match(session, /mutationQueue\.reset\(\)/);
  const load = context.slice(
    context.indexOf('const ticket = gate.begin();\n    load();'),
    context.indexOf('// Dropped filters')
  );
  for (const dep of ['secretShown', 'skipLoad', 'subjectId', 'userId']) {
    assert.match(load, new RegExp(`\\b${dep},?\\n`), dep);
  }
  assert.match(load, /if \(active\) applyCanonical\(/);
  assert.match(context, /if \(!\(subjectId > 0\) \|\| skipLoad\) return;/);
  assert.match(context, /subjectLevel < SPARK_FORUM_BRANCH_POINT_LEVELS\[0\]/);
  assert.match(context, /mutationQueue\.run\(/);
});

test('feature switches send only the toggled key (API merges activeFeatures)', () => {
  for (const file of [
    'components/SubjectSparkForum/SparkForumControls.tsx',
    'components/SubjectSparkForum/SparkTreeDrawer.tsx'
  ]) {
    const source = readSource(file);
    assert.doesNotMatch(source, /\.\.\.sparkForum\.activeFeatures/, file);
    assert.match(source, /activeFeatures: \{ \[feature\]: next \}/, file);
  }
});

test('slugs: Korean and other non-ASCII labels get clean unique ids', () => {
  assert.equal(slugifySparkId('Fan Art!'), 'fan-art');
  assert.equal(slugifySparkId('Café Résumé'), 'cafe-resume');
  assert.equal(slugifySparkId('팬아트'), '');
  const flairs = assignSparkSlugIds(
    [
      { id: '', label: '팬아트', color: 'sky' },
      { id: '', label: '공략', color: 'rose' },
      { id: '', label: 'Fan Art', color: 'amber' },
      { id: '', label: 'fan-art', color: 'slate' },
      { id: 'flair-1', label: '질문', color: 'violet' }
    ],
    'flair'
  );
  assert.deepEqual(
    flairs.map((flair) => flair.id),
    ['flair-2', 'flair-3', 'fan-art', 'fan-art-2', 'flair-1'],
    'saved ids are kept; fallbacks skip ids already in the list'
  );
  assert.deepEqual(
    flairs.map((flair) => flair.label),
    ['팬아트', '공략', 'Fan Art', 'fan-art', '질문'],
    'labels stay exactly as typed'
  );
  for (const flair of flairs) assert.match(flair.id, SPARK_FORUM_SLUG_PATTERN);
  assert.equal(new Set(flairs.map((flair) => flair.id)).size, flairs.length);
  const boards = assignSparkSlugIds(
    [
      { id: '', label: '1장' },
      { id: '', label: '🌙' }
    ],
    'board'
  );
  assert.deepEqual(
    boards.map((board) => board.id),
    ['1', 'board-1']
  );
  // a long label never exceeds 24 chars, even with a suffix
  const long = assignSparkSlugIds(
    [
      { id: '', label: 'a'.repeat(40) },
      { id: '', label: 'a'.repeat(40) }
    ],
    'flair'
  );
  for (const item of long) assert.match(item.id, SPARK_FORUM_SLUG_PATTERN);
  assert.notEqual(long[0].id, long[1].id);
  // deterministic
  assert.deepEqual(
    assignSparkSlugIds([{ id: '', label: '팬아트' }], 'flair'),
    assignSparkSlugIds([{ id: '', label: '팬아트' }], 'flair')
  );
});

const API_CATALOG = new URL(
  '../../twinkle-api/helpers/karma/subjectSparkForumCatalog.ts',
  import.meta.url
);

test(
  'text caps match the API validators exactly',
  { skip: !existsSync(API_CATALOG) && 'twinkle-api sibling checkout not found' },
  () => {
    const api = readFileSync(API_CATALOG, 'utf8');
    const cap = (pattern: RegExp) => Number(api.match(pattern)?.[1]);
    const L = SPARK_FORUM_TEXT_LIMITS;
    assert.equal(cap(/plainText\(label, 'flair label', (\d+)\)/), L.flairLabel);
    assert.equal(cap(/plainText\(label, 'chapter label', (\d+)\)/), L.subBoardLabel);
    assert.equal(
      cap(/plainText\(description, 'chapter description', (\d+)/),
      L.subBoardDescription
    );
    assert.equal(cap(/plainText\(title, 'title', (\d+)\)/), L.noticeTitle);
    assert.equal(cap(/plainText\(body, 'body', (\d+)/), L.noticeBody);
    assert.equal(cap(/plainText\(question, 'poll question', (\d+)\)/), L.pollQuestion);
    assert.equal(cap(/plainText\(v, 'poll option', (\d+)\)/), L.pollOption);
    assert.equal(cap(/plainText\(value, 'member title', (\d+)/), L.memberTitle);
    assert.equal(cap(/plainText\(v, key, (\d+), true\)/), L.guestbookGreeting);
    assert.equal(L.aboutBlurb, L.guestbookGreeting);
    const forumApi = readFileSync(
      new URL('../../twinkle-api/helpers/karma/subjectSparkForum.ts', import.meta.url),
      'utf8'
    );
    assert.equal(
      Number(forumApi.match(/'tuck reason', (\d+)/)?.[1]),
      L.tuckReason
    );
  }
);

test('inputs use the shared caps; charter saves with title or body alone', () => {
  const controls = readSource('components/SubjectSparkForum/SparkForumControls.tsx');
  const comment = readSource('components/SubjectSparkForum/SparkForumComment.tsx');
  const caps = [...controls.matchAll(/maxLength=\{([^}]+)\}/g), ...comment.matchAll(/maxLength=\{([^}]+)\}/g)]
    .map((match) => match[1])
    .filter((value) => value !== 'maxLength');
  assert.ok(caps.length >= 13);
  for (const value of caps) {
    assert.match(value, /^SPARK_FORUM_TEXT_LIMITS\.\w+$/, value);
  }
  const charter = controls.slice(
    controls.indexOf('function CharterCard'),
    controls.indexOf('function FlairsCard')
  );
  assert.match(charter, /disabled=\{!title\.trim\(\) && !body\.trim\(\)\}/);
  assert.match(charter, /title\.trim\(\) \|\| SPARK_FORUM_DEFAULT_CHARTER_TITLE/);
  assert.match(controls, /assignSparkSlugIds\(/);
  assert.doesNotMatch(controls, /slugifySparkId/);
});

test('soft-tuck hides text, attachment and excerpts until revealed', () => {
  const comment = readSource('components/Comments/Container/Comment.tsx');
  assert.match(comment, /const sparkTuckHidden = !!sparkComment\?\.tuckedPlaceholder;/);
  const fileBlock = comment.slice(
    comment.indexOf('{filePath &&\n'),
    comment.indexOf('<ContentFileViewer')
  );
  assert.match(fileBlock, /!sparkTuckHidden/, 'attachment hidden while tucked');
  assert.match(comment, /\) : sparkComment\?\.tuckedPlaceholder \? \(/);
  assert.match(comment, /!wandCardId &&\s+!sparkTuckHidden/, 'no read-aloud of a tucked reply');
  const experience = readSource('components/SubjectSparkForum/SparkForumExperience.tsx');
  const excerpt = experience.slice(
    experience.indexOf('function useCommentExcerpt'),
    experience.indexOf('function goToComment')
  );
  assert.match(excerpt, /getCommentMeta\(forum\.sparkForum, commentId\)\?\.isTucked/);
  assert.match(excerpt, /tucked \? SPARK_FORUM_TUCKED_EXCERPT :/);
  // every excerpt surface goes through the hook
  assert.equal((experience.match(/useCommentExcerpt\(commentId\)/g) || []).length, 2);
});

test('tuck rules mirror the API: owner tucks anything, Co-Keepers not the owner', () => {
  const source = readSource('components/SubjectSparkForum/SparkForumComment.tsx');
  assert.doesNotMatch(source, /keeperMode && !ownerReply/);
  assert.match(
    source,
    /!viewerIsOwner && \(meta\?\.isTucked \? tuckedByOwner : ownerReply\)/
  );
  assert.match(source, /\{tuckLockedForKeeper \? null : meta\?\.isTucked \?/);
});

test('drawer traps Tab and Shift+Tab inside the dialog', () => {
  const source = readSource('components/SubjectSparkForum/SparkDrawerShell.tsx');
  assert.match(source, /event\.key === 'Tab'/);
  assert.match(source, /event\.shiftKey/);
  assert.match(source, /last\.focus\(\)/);
  assert.match(source, /first\.focus\(\)/);
});

test('Keeper tools never offer deletion', () => {
  const source = readFileSync(
    new URL('../src/components/SubjectSparkForum/SparkForumComment.tsx', import.meta.url),
    'utf8'
  );
  const code = source.replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(code, /\bdelete\b|trash|onDelete|removeComment/i);
  assert.match(source, /SPARK_FORUM_TUCKED_LABEL/);
});
