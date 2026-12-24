const test = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const rewardLevelModule = loadTypeScriptModule(
  path.resolve(__dirname, '../src/helpers/rewardLevel.ts')
);
const {
  resolveCommentRewardLevel,
  resolveContentRewardLevel,
  resolveDirectSubjectRewardLevel,
  resolveSubjectRewardLevel
} = rewardLevelModule.exports;

const twinkleXpValue = 200;

test('direct level-2 subject keeps the old standalone subject cap', () => {
  const rewardLevel = resolveDirectSubjectRewardLevel({
    rootRewardLevel: 0,
    subject: { byUser: false, id: 7, rewardLevel: 2 }
  });
  const cap = rewardLevelToTwinkleCap(rewardLevel);

  assert.equal(rewardLevel, 0);
  assert.equal(cap, 5);
  assert.equal(cap * twinkleXpValue, 1_000);
});

test('direct level-2 subject under a rewarded root keeps the old root fallback cap', () => {
  assert.equal(
    resolveDirectSubjectRewardLevel({
      rootRewardLevel: 5,
      subject: { byUser: false, id: 7, rewardLevel: 2 }
    }),
    1
  );
});

test('subject response reward level still uses the stored subject level', () => {
  assert.equal(
    resolveSubjectRewardLevel({
      rootId: 10,
      rootRewardLevel: 1,
      rootType: 'video',
      subject: { byUser: false, id: 7, rewardLevel: 2 }
    }),
    2
  );
});

test('a by-user subject is worth 5 as content but does not raise its responses', () => {
  // The server caps responses at the subject's stored rewardLevel
  // (resolveSubjectResponseRewardLevelFromRow). When the client applied the
  // direct-subject by-user rule here, it offered 3 stars on a level-0 by-user
  // subject whose comment already had 3 of its 5 allowed, and every attempt
  // came back `alreadyRewarded` — comment 341430 on subject 36324.
  assert.equal(
    resolveDirectSubjectRewardLevel({
      rootRewardLevel: 0,
      subject: { byUser: 1, id: 36324, rewardLevel: 0 }
    }),
    5
  );
  assert.equal(
    resolveSubjectRewardLevel({
      rootId: 36324,
      rootRewardLevel: 0,
      rootType: 'subject',
      subject: { byUser: 1, id: 36324, rewardLevel: 0 }
    }),
    0
  );
  assert.equal(
    rewardLevelToTwinkleCap(
      resolveCommentRewardLevel({
        parent: {
          byUser: 1,
          contentType: 'subject',
          id: 36324,
          rewardLevel: 0,
          rootId: 36324,
          rootType: 'subject'
        },
        rootContent: { contentType: 'subject', id: 36324, rewardLevel: 0 }
      })
    ),
    5
  );
});

test('direct subject content surfaces ignore stored subject level for caps', () => {
  assert.equal(
    resolveContentRewardLevel({
      content: {
        contentType: 'subject',
        id: 7,
        rewardLevel: 2,
        rootId: 10,
        rootType: 'video'
      },
      rootObj: { contentType: 'video', id: 10, rewardLevel: 0 }
    }),
    0
  );
});

test('comments and replies attached to a level-2 subject use level 2', () => {
  const rewardLevel = resolveCommentRewardLevel({
    parent: { contentId: 10, contentType: 'url', rewardLevel: 0 },
    rootContent: { contentType: 'url', id: 10 },
    subject: { id: 7, rewardLevel: 2 }
  });
  const cap = rewardLevelToTwinkleCap(rewardLevel);

  assert.equal(rewardLevel, 2);
  assert.equal(cap, 20);
  assert.equal(cap * twinkleXpValue, 4_000);
});

test('subject reward surfaces are wired to the shared resolver', () => {
  assertSourceIncludes(
    '../src/components/ContentPanel/Body/index.tsx',
    /resolveContentRewardLevel/
  );
  assertSourceIncludes(
    '../src/containers/Home/Stories/FeedCard/helpers/actionState.ts',
    /resolveContentRewardLevel/
  );
  for (const sourcePath of [
    '../src/components/Comments/Container/Comment.tsx',
    '../src/components/Comments/Container/PinnedComment/Comment.tsx',
    '../src/components/Comments/Container/Searched/Comment.tsx',
    '../src/components/Comments/Container/Replies/Reply.tsx',
    '../src/components/ContentPanel/TargetContent/index.tsx'
  ]) {
    assertSourceIncludes(sourcePath, /resolveCommentRewardLevel/);
  }
});

test('posts keep the notes written with old rewards, without a reward bar or bare amounts', () => {
  const status = readFileSync(path.resolve(__dirname, '../src/components/RewardStatus/index.tsx'), 'utf8');
  assert.match(status, /!stringIsEmpty\(reward\?\.rewardComment\)/);
  assert.doesNotMatch(status, /ProgressBar|returnMaxRewards/);
});

test('home feed subject cards show writing provenance and omit the legacy effort strip', () => {
  assertSourceIncludes('../src/containers/Home/Stories/FeedCard/index.tsx', /<WritingProvenanceBadge/);
  const body = readFileSync(path.resolve(__dirname, '../src/containers/Home/Stories/FeedCard/Body/index.tsx'), 'utf8');
  assert.doesNotMatch(body, /CompactEffortStrip/);
});

function rewardLevelToTwinkleCap(rewardLevel) {
  return rewardLevel > 0 ? rewardLevel * 10 : 5;
}

function assertSourceIncludes(sourcePath, pattern) {
  const source = readFileSync(path.resolve(__dirname, sourcePath), 'utf8');
  assert.match(source, pattern);
}

function loadTypeScriptModule(entryPoint) {
  const output = esbuild.buildSync({
    bundle: true,
    entryPoints: [entryPoint],
    format: 'cjs',
    platform: 'node',
    write: false
  }).outputFiles[0].text;
  const mod = { exports: {} };
  const localRequire = createRequire(entryPoint);
  const compiled = new Function('require', 'module', 'exports', output);

  compiled(localRequire, mod, mod.exports);

  return mod;
}
