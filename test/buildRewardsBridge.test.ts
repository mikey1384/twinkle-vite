import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import { isMutatingPreviewRequestType } from '../src/containers/Build/PreviewPanel/helpers/previewRequestPolicy';
import { rewardApprovalPresentation } from '../src/components/Build/Rewards/approvalPresentation';

// Creators never prepare anything: every state explains itself and points at
// one action (send, wait, publish, or fix and send again). No Lumine step.
test('creator-facing reward status never asks the creator or Lumine to prepare rules', () => {
  const base = {
    policy: null,
    approvalRequired: true,
    configured: true,
    canSubmit: true,
    isUpdate: false,
    liveActive: false,
    reviewId: null,
    reviewNote: '',
    sourceVersionId: 3,
    summary: [],
    approvalMatches: false,
    canPublish: false
  } as const;
  for (const state of [
    'needs_review',
    'in_review',
    'approved',
    'published',
    'changes_requested',
    'paused'
  ] as const) {
    const text = JSON.stringify(rewardApprovalPresentation({ ...base, state }));
    assert.ok(!/prepare|Lumine/i.test(text), `${state}: ${text}`);
  }
  const sending = rewardApprovalPresentation({
    ...base,
    state: 'needs_review'
  });
  assert.match(sending.detail, /checked by a Twinkle admin first/);
  // Unsaved edits on an approved version fall back to "needs approval".
  assert.equal(
    rewardApprovalPresentation({ ...base, state: 'approved' }, true).state,
    'needs_review'
  );
  // A request already waiting for the admin stays "waiting" through unsaved
  // edits (it never asks the creator to send again) and says what saving does.
  const waitingWithEdits = rewardApprovalPresentation(
    { ...base, state: 'in_review' },
    true
  );
  assert.equal(waitingWithEdits.state, 'in_review');
  assert.match(waitingWithEdits.detail, /don’t need to do anything else/);
  assert.match(waitingWithEdits.detail, /if you save them, this request closes/);
  // While Lumine is generating, its result saves on its own and closes the
  // request, so the creator is told to send the new version (not to wait).
  assert.equal(
    rewardApprovalPresentation({ ...base, state: 'in_review' }, true, true)
      .state,
    'needs_review'
  );
  // A removed SDK with unsaved edits is checked at publish time, not blocked.
  assert.equal(
    rewardApprovalPresentation(
      { ...base, approvalRequired: false, state: 'removed' },
      true
    ).state,
    'check_changes'
  );
  // An app that never had rewards is told how to add them, not that they
  // were removed, and is never offered a review to send.
  const never = rewardApprovalPresentation({
    ...base,
    approvalRequired: false,
    canSubmit: false,
    neverHadRewards: true,
    state: 'removed'
  });
  assert.equal(never.state, 'removed');
  assert.match(never.title, /doesn’t give XP or Coins/);
  assert.doesNotMatch(never.detail, /removed|no longer/);
});

const source = readFileSync(
  new URL(
    '../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts',
    import.meta.url
  ),
  'utf8'
);
const start = source.indexOf("          case 'rewards:status':");
const end = source.indexOf(
  "          case 'notifications:get-subject-update-subscription':",
  start
);
assert.ok(start > 0 && end > start);
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const execute = new AsyncFunction(
  'type',
  'payload',
  'runtimeOnly',
  'appMcpSessionId',
  'appHelperAttached',
  'activeBuild',
  'ensureBuildApiToken',
  'previewAuth',
  'requestRefs',
  'onSetUserStateRef',
  // A paired "Connect AI helper" session counts like a dedicated app-mcp tab.
  // The block is TypeScript (it has type casts), so strip types first.
  `function appMcpControlsThisTab() {
     return Boolean(appMcpSessionId) || Boolean(appHelperAttached);
   }
   function isGuestViewerActive(auth) {
     return auth?.guest === true;
   }
   function triggerGuestRestriction(auth) {
     auth.restrictions = (auth.restrictions || 0) + 1;
   }
   function createPreviewBridgeError(message, code) {
     return Object.assign(new Error(message), { code });
   }
   ${
     transformSync(
       `async function bridgeCase() { let response; switch(type) { ${source.slice(start, end)} } return response; }`,
       { loader: 'ts' }
     ).code
   }
   return bridgeCase();`
);
function harness({
  runtimeOnly = true,
  automated = false,
  helperAttached = false,
  grant = 'server-published-grant',
  changeUser = false,
  guest = false,
  preview,
  failWith,
  result = { awarded: true, balances: { xp: 120, coins: 15 } }
}: any = {}) {
  const calls: any[] = [],
    balances: any[] = [];
  const auth: any = { userIdRef: { current: 2 }, guest };
  const invoke = (type: string, payload: any = {}) =>
    execute(
      type,
      payload,
      runtimeOnly,
      automated ? 'app-mcp' : null,
      helperAttached,
      { id: 2460, rewardRuntimeGrant: grant },
      async () => 'scoped-token',
      auth,
      {
        requestBuildRewardPreviewRef: preview ? { current: preview } : undefined,
        requestBuildRewardsRef: {
          current: async (request: any) => {
            calls.push(request);
            if (changeUser) auth.userIdRef.current = 3;
            if (failWith) throw failWith;
            return result;
          }
        }
      },
      { current: (value: any) => balances.push(value) }
    );
  return { invoke, calls, balances, auth };
}
test('editor, workspace and automated preview requests cannot reach the award API', async () => {
  for (const options of [
    { runtimeOnly: false },
    { grant: null },
    { automated: true },
    { helperAttached: true }
  ]) {
    const h = harness(options);
    assert.equal((await h.invoke('rewards:status')).mode, 'preview');
    assert.deepEqual(
      await h.invoke('rewards:receipt', { challengeId: 'old' }),
      {
        mode: 'preview',
        status: 'not_found',
        receipt: null,
        message: 'Real rewards require the approved published app.'
      }
    );
    await assert.rejects(h.invoke('rewards:start', { ruleId: 'angles' }));
    await assert.rejects(
      h.invoke('rewards:claim', { challengeId: 'fake', answers: [720] })
    );
    assert.equal(h.calls.length, 0);
    assert.equal(h.balances.length, 0);
  }
});
test('published bridge uses only the host grant, strips award controls and applies confirmed balances', async () => {
  const h = harness();
  await h.invoke('rewards:claim', {
    challengeId: 'challenge',
    answers: [720],
    runtimeGrant: 'forged',
    buildId: 7,
    userId: 99,
    xp: 9999,
    coins: 999
  });
  assert.deepEqual(h.calls, [
    {
      buildId: 2460,
      diagnosticUserId: 2,
      operation: 'claim',
      payload: {
        ruleId: undefined,
        challengeId: 'challenge',
        answers: [720],
        metric: undefined,
        period: undefined,
        limit: undefined
      },
      token: 'scoped-token',
      runtimeGrant: 'server-published-grant',
      // the harness build has no published version to renew against
      runtimeArtifactVersionId: undefined
    }
  ]);
  assert.deepEqual(h.balances, [
    { userId: 2, newState: { twinkleXP: 120, twinkleCoins: 15 } }
  ]);
});

test('completion progress and claims forward evidence without trusting client identities or wins', async () => {
  const h = harness({
    result: { completion: { token: 'confirmed', completed: false } }
  });
  const frames = [[0.05, 0, 0, 0, -1, 0, 0, 1]];
  await h.invoke('rewards:progress', {
    challengeId: 'challenge',
    completionToken: 'signed',
    frames,
    userId: 99,
    runtimeGrant: 'forged',
    won: true,
    position: { y: 230 }
  });
  assert.equal(h.calls[0].runtimeGrant, 'server-published-grant');
  assert.deepEqual(h.calls[0].payload.frames, frames);
  assert.equal(h.calls[0].payload.completionToken, 'signed');
  assert.equal('userId' in h.calls[0].payload, false);
  assert.equal('won' in h.calls[0].payload, false);
  assert.equal('position' in h.calls[0].payload, false);
  assert.equal(h.balances.length, 0);
  await h.invoke('rewards:claim', {
    challengeId: 'challenge',
    completionToken: 'finished'
  });
  assert.equal(h.calls[1].payload.completionToken, 'finished');
  assert.equal(isMutatingPreviewRequestType('rewards:progress'), true);
  await assert.rejects(
    harness({ automated: true }).invoke('rewards:progress', { frames })
  );
});
test('listening starts forward the song, and claims forward the subject for the server to validate', async () => {
  const h = harness({ result: { completion: { listenSeconds: 23 } } });
  await h.invoke('rewards:start', {
    ruleId: 'listen-song',
    completionToken: '40',
    userId: 99
  });
  assert.equal(h.calls[0].payload.ruleId, 'listen-song');
  assert.equal(h.calls[0].payload.completionToken, '40');
  assert.equal('userId' in h.calls[0].payload, false);
  const subject = { kind: 'song', title: 'Night Drive', path: 'song-40-night-drive' };
  await h.invoke('rewards:claim', {
    challengeId: 'challenge',
    completionToken: '40',
    subject,
    xp: 9999,
    creatorId: 5
  });
  assert.deepEqual(h.calls[1].payload.subject, subject);
  assert.equal('xp' in h.calls[1].payload, false);
  assert.equal('creatorId' in h.calls[1].payload, false);
  // a start without a song and a claim without a subject send neither field
  await h.invoke('rewards:start', { ruleId: 'publish-song' });
  await h.invoke('rewards:claim', { challengeId: 'c2' });
  assert.equal('completionToken' in h.calls[2].payload, false);
  assert.equal('subject' in h.calls[3].payload, false);
});
test('keyed reward calls preserve the key and use distinct HTTP operations', async () => {
  const h = harness({ result: { mode: 'live' } });
  await h.invoke('rewards:once-start', { ruleId: 'prize', onceKey: 'contest-42:1st', levelIndex: 7 });
  await h.invoke('rewards:once-claim', { challengeId: 'c', onceKey: 'contest-42:1st', completionToken: 'proof' });
  await h.invoke('rewards:once-receipt', { ruleId: 'prize', onceKey: 'contest-42:1st' });
  await h.invoke('rewards:progress', { challengeId: 'c', onceKey: 'unexpected' });
  await h.invoke('rewards:start', { ruleId: 'prize' });
  assert.deepEqual(h.calls.map((call) => call.operation), [
    'once-start', 'once-claim', 'once-receipt', 'progress', 'start'
  ]);
  for (const call of h.calls.slice(0, 3))
    assert.equal(call.payload.onceKey, 'contest-42:1st');
  assert.equal(h.calls[0].payload.levelIndex, 7);
  assert.equal(h.calls[1].payload.completionToken, 'proof');
  assert.equal(h.calls[2].payload.ruleId, 'prize');
  assert.equal('onceKey' in h.calls[3].payload, false);
  assert.equal('onceKey' in h.calls[4].payload, false);
  assert.equal(isMutatingPreviewRequestType('rewards:once-start'), true);
  assert.equal(isMutatingPreviewRequestType('rewards:once-claim'), true);
  assert.equal(isMutatingPreviewRequestType('rewards:once-receipt'), false);
});

test('keyed owner preview keeps validation errors and never calls the live award API', async () => {
  const calls: any[] = [];
  const invalidKey = Object.assign(new Error('Invalid key'), {
    code: 'build_reward_once_key_invalid'
  });
  const h = harness({
    runtimeOnly: false,
    preview: async (request: any) => {
      calls.push(request);
      if (request.payload.onceKey === null) throw invalidKey;
      return { mode: 'preview' };
    }
  });
  await h.invoke('rewards:once-start', { ruleId: 'prize', onceKey: 'contest:1' });
  await assert.rejects(
    h.invoke('rewards:once-receipt', { ruleId: 'prize', onceKey: null }),
    (error) => error === invalidKey
  );
  assert.deepEqual(calls.map((call) => [call.operation, call.payload.onceKey]), [
    ['once-start', 'contest:1'], ['once-receipt', null]
  ]);
  assert.equal(h.calls.length, 0);
});
test('receipt recovery forwards the exact challenge and only applies canonical balances', async () => {
  const result = {
    mode: 'live',
    status: 'awarded',
    receipt: { challengeId: 'old' },
    balances: { xp: 140, coins: 19 }
  };
  const h = harness({ result });
  assert.deepEqual(
    await h.invoke('rewards:receipt', {
      challengeId: 'old',
      buildId: 7,
      userId: 99,
      xp: 9000,
      runtimeGrant: 'forged'
    }),
    result
  );
  assert.equal(h.calls[0].operation, 'receipt');
  assert.equal(h.calls[0].buildId, 2460);
  assert.equal(h.calls[0].runtimeGrant, 'server-published-grant');
  assert.deepEqual(h.calls[0].payload, {
    ruleId: undefined,
    challengeId: 'old',
    answers: undefined,
    metric: undefined,
    period: undefined,
    limit: undefined
  });
  assert.deepEqual(h.balances, [
    { userId: 2, newState: { twinkleXP: 140, twinkleCoins: 19 } }
  ]);
});
test('a sign-in change during a claim cannot replace the next viewer’s displayed balance', async () => {
  const h = harness({ changeUser: true });
  await h.invoke('rewards:claim', { challengeId: 'challenge', answers: [720] });
  assert.equal(h.balances.length, 0);
});
test('earning requests use the preview transition write guard', () => {
  assert.equal(isMutatingPreviewRequestType('rewards:start'), true);
  assert.equal(isMutatingPreviewRequestType('rewards:claim'), true);
  assert.equal(isMutatingPreviewRequestType('rewards:status'), false);
  assert.equal(isMutatingPreviewRequestType('rewards:timeline'), false);
  assert.equal(isMutatingPreviewRequestType('rewards:archived-problem'), false);
});

test('archive reads use the current host grant and forward no client clock or permission', async () => {
  const result = { mode: 'live', entries: [], nextCursor: null };
  const h = harness({ result });
  assert.deepEqual(
    await h.invoke('rewards:timeline', {
      ruleId: 'e1-daily',
      cursor: '4',
      now: 9999999999,
      runtimeGrant: 'fake'
    }),
    result
  );
  await h.invoke('rewards:archived-problem', {
    receiptId: 2,
    userId: 999,
    dayKey: '2099-01-01'
  });
  assert.equal(h.calls[0].operation, 'timeline');
  assert.equal(h.calls[0].payload.cursor, '4');
  assert.equal(h.calls[0].payload.now, undefined);
  assert.equal(h.calls[0].runtimeGrant, 'server-published-grant');
  assert.equal(h.calls[1].operation, 'archived-problem');
  assert.equal(h.calls[1].payload.receiptId, 2);
  assert.equal(h.calls[1].payload.dayKey, undefined);
  assert.equal(h.balances.length, 0);
  for (const options of [
    { runtimeOnly: false },
    { grant: null },
    { automated: true },
    { helperAttached: true }
  ]) {
    const preview = harness(options);
    assert.equal((await preview.invoke('rewards:timeline')).mode, 'preview');
    assert.equal(
      (await preview.invoke('rewards:archived-problem', { receiptId: 2 }))
        .entry,
      null
    );
    assert.equal(preview.calls.length, 0);
  }
});

// Every reward operation an app can call must be in the bridge's explicit list,
// and the free-form answer text must be forwarded on both the draft-preview and
// the published-app paths. A missing case silently drops the call in a browser
// (rewards:challenge-board and rewards:interpret-answer were once absent).
test('the host bridge forwards the challenge board and answer interpretation', () => {
  const source = readFileSync(
    new URL(
      '../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts',
      import.meta.url
    ),
    'utf8'
  );
  for (const type of ['challenge-board', 'interpret-answer', 'leaderboard'])
    assert.ok(
      source.includes(`case 'rewards:${type}':`),
      `rewards:${type} must be handled by the host bridge`
    );
  const forwardsText = source.match(
    /type === 'rewards:interpret-answer'\s*\?\s*\{ text: payload\?\.text \}/g
  );
  assert.equal(forwardsText?.length, 2, 'text is forwarded on both request paths');
  // The draft/unapproved fallback never reaches paid reward code.
  assert.match(source, /type === 'rewards:challenge-board'\)\s*\{\s*response = \{\s*mode: 'preview'/);
});

// Puzzle vault: practice, related puzzles and explanations reach the server
// with only their own fields, never a client rating, user or clock.
test('the host bridge forwards puzzle-vault operations with only their fields', async () => {
  const result = { mode: 'live', entries: [] };
  const h = harness({ result });
  await h.invoke('rewards:practice-check', {
    receiptId: 7,
    answer: 13,
    rating: 3000,
    userId: 9,
    now: 1
  });
  await h.invoke('rewards:practice-check', { receiptId: 7, text: '13 cards' });
  await h.invoke('rewards:practice-board', { userId: 9 });
  await h.invoke('rewards:related-archive', { ruleId: 'e1-daily' });
  await h.invoke('rewards:related-archive', { receiptId: 3 });
  await h.invoke('rewards:explanations', { receiptId: 3 });
  await h.invoke('rewards:explanation-post', {
    receiptId: 3,
    text: 'Pair the ends',
    votes: 99
  });
  await h.invoke('rewards:explanation-vote', { id: 4, vote: 1, userId: 9 });
  await h.invoke('rewards:explanation-delete', { id: 4, userId: 9 });
  await h.invoke('rewards:rematch', { userId: 9 });
  await h.invoke('rewards:practice-check', { receiptId: 7, answers: [1, 2] });
  await h.invoke('rewards:rematch-claim', { answers: [3, 4] });
  await h.invoke('rewards:archived-problem', {
    receiptId: 7,
    withGuide: true,
    userId: 9
  });
  await h.invoke('rewards:rematch-claim', {
    answer: 13,
    receiptId: 5,
    xp: 99999
  });
  const strip = (payload: any) =>
    Object.fromEntries(
      Object.entries(payload).filter(([, value]) => value !== undefined)
    );
  assert.deepEqual(
    h.calls.map((call) => [call.operation, strip(call.payload)]),
    [
      ['practice-check', { receiptId: 7, answer: 13 }],
      ['practice-check', { receiptId: 7, text: '13 cards' }],
      ['practice-board', {}],
      ['related-archive', { ruleId: 'e1-daily' }],
      ['related-archive', { receiptId: 3 }],
      ['explanations', { receiptId: 3 }],
      ['explanation-post', { receiptId: 3, text: 'Pair the ends' }],
      ['explanation-vote', { id: 4, vote: 1 }],
      ['explanation-delete', { id: 4 }],
      ['rematch', {}],
      ['practice-check', { receiptId: 7, answers: [1, 2] }],
      ['rematch-claim', { answers: [3, 4] }],
      ['archived-problem', { receiptId: 7, withGuide: true }],
      ['rematch-claim', { answer: 13 }]
    ]
  );
  assert.ok(
    h.calls.every((call) => call.runtimeGrant === 'server-published-grant')
  );
  for (const type of [
    'practice-check',
    'explanation-post',
    'explanation-vote',
    'explanation-delete',
    'rematch-claim'
  ])
    assert.equal(isMutatingPreviewRequestType(`rewards:${type}`), true);
  // Drafts get empty previews for reads and refuse writes, never calling the API.
  const preview = harness({ runtimeOnly: false });
  assert.equal(
    (await preview.invoke('rewards:practice-board')).mode,
    'preview'
  );
  assert.equal((await preview.invoke('rewards:rematch')).eligible, false);
  await assert.rejects(preview.invoke('rewards:rematch-claim', { answer: 1 }));
  assert.deepEqual(
    (await preview.invoke('rewards:explanations', { receiptId: 3 })).entries,
    []
  );
  await assert.rejects(
    preview.invoke('rewards:explanation-post', { receiptId: 3, text: 'x' })
  );
  assert.equal(preview.calls.length, 0);
});

// Concept Lab: published app only, puzzle identity only, exact reply and codes.
test('rewards:concept-lab forwards only the puzzle identity on the published app', async () => {
  const lab = {
    ok: true,
    interactiveLab: {
      title: 'Pairing',
      subject: 'math',
      summary: 's',
      html: '<p>lab</p>',
      actions: []
    },
    source: 'generated'
  };
  const h = harness({ result: lab });
  assert.deepEqual(
    await h.invoke('rewards:concept-lab', {
      ruleId: 'e1-daily',
      setKey: '2026-12-12',
      questionIndex: 2,
      receiptId: 9,
      runtimeGrant: 'forged',
      userId: 99,
      buildId: 7,
      html: '<script>x</script>',
      force: true
    }),
    lab
  );
  await h.invoke('rewards:concept-lab', { ruleId: 'standing', setKey: null });
  await h.invoke('rewards:concept-lab', { ruleId: 'only' });
  assert.deepEqual(
    h.calls.map((call) => [call.operation, call.payload]),
    [
      [
        'concept-lab',
        { ruleId: 'e1-daily', setKey: '2026-12-12', questionIndex: 2, receiptId: 9 }
      ],
      ['concept-lab', { ruleId: 'standing', setKey: null }],
      ['concept-lab', { ruleId: 'only' }]
    ]
  );
  for (const call of h.calls) {
    assert.equal(call.buildId, 2460);
    assert.equal(call.token, 'scoped-token');
    assert.equal(call.runtimeGrant, 'server-published-grant');
  }
  assert.equal(h.balances.length, 0);
  assert.equal(isMutatingPreviewRequestType('rewards:concept-lab'), false);
});

test('rewards:concept-lab never reaches the API from drafts, automation or guests', async () => {
  for (const options of [
    { runtimeOnly: false },
    { grant: null },
    { automated: true },
    { helperAttached: true }
  ]) {
    const h = harness({ ...options, preview: async () => ({ mode: 'preview' }) });
    await assert.rejects(
      h.invoke('rewards:concept-lab', { ruleId: 'e1-daily' }),
      (error: any) => error.code === 'CONCEPT_LAB_PREVIEW'
    );
    assert.equal(h.calls.length, 0);
  }
  const guest = harness({ guest: true });
  await assert.rejects(
    guest.invoke('rewards:concept-lab', { ruleId: 'e1-daily' }),
    (error: any) => error.code === 'guest_restricted'
  );
  assert.equal(guest.auth.restrictions, 1);
  assert.equal(guest.calls.length, 0);
  // A published guest has no reward grant: they still get the sign-in
  // banner, not the preview refusal.
  const grantlessGuest = harness({ guest: true, grant: null });
  await assert.rejects(
    grantlessGuest.invoke('rewards:concept-lab', { ruleId: 'e1-daily' }),
    (error: any) => error.code === 'guest_restricted'
  );
  assert.equal(grantlessGuest.auth.restrictions, 1);
  assert.equal(grantlessGuest.calls.length, 0);
  // Drafts and automated tabs are refused before the guest banner.
  for (const options of [
    { runtimeOnly: false },
    { automated: true },
    { helperAttached: true }
  ]) {
    const h = harness({
      ...options,
      guest: true,
      grant: null,
      preview: async () => ({ mode: 'preview' })
    });
    await assert.rejects(
      h.invoke('rewards:concept-lab', { ruleId: 'e1-daily' }),
      (error: any) => error.code === 'CONCEPT_LAB_PREVIEW'
    );
    assert.equal(h.auth.restrictions, undefined);
    assert.equal(h.calls.length, 0);
  }
});

test('rewards:concept-lab preserves the API error codes', async () => {
  for (const [code, status] of [
    ['LESSON_LOCKED', 403],
    ['CONCEPT_LAB_RATE_LIMIT', 429],
    ['CONCEPT_LAB_BUSY', 503]
  ] as const) {
    const failure = Object.assign(new Error(code), { code, status });
    const h = harness({ failWith: failure });
    await assert.rejects(
      h.invoke('rewards:concept-lab', { ruleId: 'e1-daily', setKey: 'a' }),
      (error) => error === failure
    );
  }
});

test('the reward request helper gives a cold Concept Lab the SDK’s 240s deadline', () => {
  const helpers = readFileSync(
    new URL('../src/contexts/requestHelpers/build.ts', import.meta.url),
    'utf8'
  );
  assert.match(helpers, /const CONCEPT_LAB_REQUEST_TIMEOUT_MS = 240_000;/);
  const start = helpers.indexOf('async requestBuildRewards(');
  const end = helpers.indexOf('async requestBuildCardCraft(', start);
  assert.match(
    helpers.slice(start, end),
    /op === 'concept-lab'\s*\?\s*\{ totalTimeoutMs: CONCEPT_LAB_REQUEST_TIMEOUT_MS \}/
  );
});

test('published guests route allowlisted guestPlay operations to public-rewards without opening sign-in modal', async () => {
  const publicCalls: any[] = [];
  const auth: any = { userIdRef: { current: null }, guest: true };
  const invoke = (type: string, payload: any = {}, publicImpl?: any) =>
    execute(
      type,
      payload,
      true,
      null,
      false,
      { id: 2460, rewardRuntimeGrant: null },
      async () => 'unused-token',
      auth,
      {
        requestBuildPublicRewardsRef: {
          current: async (req: any) => {
            publicCalls.push(req);
            if (publicImpl) return publicImpl(req);
            return { mode: 'guest', signedIn: false, ok: true };
          }
        },
        requestBuildRewardsRef: {
          current: async () => {
            throw new Error('paid rewards API must never be called for guests');
          }
        }
      },
      { current: () => {} }
    );

  const st = await invoke('rewards:status');
  assert.equal(st.mode, 'guest');
  assert.equal(auth.restrictions, undefined);

  await invoke('rewards:start', { ruleId: 'guest-showcase', setKey: 'gs-01' });
  await invoke('rewards:claim', { challengeId: 'guest.tok', answers: [16] });
  await invoke('rewards:waitlist', {
    email: 'parent@example.com',
    role: 'parent',
    adultOrParentConfirmed: true
  });
  assert.equal(auth.restrictions, undefined);
  assert.deepEqual(
    publicCalls.map((c) => c.operation),
    ['status', 'start', 'claim', 'waitlist']
  );

  // Attempting a paid XP rule triggers guest restriction cleanly
  await assert.rejects(
    invoke('rewards:start', { ruleId: 'e1-daily', setKey: 'e1-01' }, async () => {
      throw Object.assign(new Error('Sign in required'), {
        code: 'guest_restricted',
        status: 403
      });
    }),
    (err: any) => err.code === 'guest_restricted'
  );
  assert.equal(auth.restrictions, 1);
});
