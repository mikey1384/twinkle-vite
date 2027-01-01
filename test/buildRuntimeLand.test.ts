import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  attachWorldAckDetails,
  createLandGrantKeeper,
  createLandGuestTokens,
  stripLandGuestToken,
  LAND_REQUEST_TYPES,
  landEventTargetWindows,
  landGrantExpiresAt,
  landRequestRuntimeGrant,
  planLandRequest,
  askReloadVersion,
  worldEditPayload,
  worldJoinLand
} from '../src/containers/Build/PreviewPanel/helpers/buildRuntimeLand';
import {
  isForegroundOnlyPreviewRequestType,
  isMutatingPreviewRequestType
} from '../src/containers/Build/PreviewPanel/helpers/previewRequestPolicy';
import {
  formatBuildLandLine,
  LAND_TALLY_PLAIN_WORDS,
  LAND_TALLY_REMAINING_RISK,
  landReviewText,
  landTerrainText,
  landZoneText
} from '../src/helpers/buildRewardReviewCard';
import { hostSupportsFeature } from '../src/containers/Build/PreviewPanel/helpers/hostReload';

// Twinkle.land, website side (phase 2, 11-08). The frame packs cells; the
// host only forwards documented fields, adds the token/grant, routes
// Twinkle's events and draws the reload banner.

const fakeGrant = (exp: number) =>
  `h.${Buffer.from(JSON.stringify({ purpose: 'build-published-rewards', exp })).toString('base64url')}.s`;

test('only a published member runtime can replace Explorer Friends, while preview can still read', () => {
  const live = { runtimeOnly: true, appMcpControlled: false, grant: 'published-grant' };
  assert.equal(landRequestRuntimeGrant('set-app-friends', live), live.grant);
  for (const context of [{ ...live, runtimeOnly: false }, { ...live, grant: null }, { ...live, appMcpControlled: true }]) {
    assert.throws(() => landRequestRuntimeGrant('set-app-friends', context), { code: 'land_not_live' });
    assert.equal(landRequestRuntimeGrant('app-friends', context), null);
    assert.equal(landRequestRuntimeGrant('my-friends', context), null);
  }
});

test('land visits: a guest is only their Twinkle-issued token, names and settings are for members, and writes need the live app', () => {
  const sent = { receiptId: 5, source: 'link', stay: 9, reaction: 'heart', userId: 9, hideName: true, fileId: 3 };
  const guest = { signedIn: false, publicApp: true, guestToken: 'g.t.s' };
  assert.deepEqual(planLandRequest('land:visit', sent, guest), {
    operation: 'visit', scope: 'land:write', body: { receiptId: 5, source: 'link', stay: 9 }, publicRead: true, guestToken: 'g.t.s'
  });
  assert.equal(planLandRequest('land:card', sent, guest).guestToken, null);
  assert.equal(planLandRequest('land:card', sent, guest).publicRead, true);
  for (const type of ['land:visitors', 'land:visit-settings', 'land:visit-note', 'land:set-picture'])
    assert.equal(planLandRequest(type, sent, guest).publicRead, false, type);
  const member = { signedIn: true, publicApp: true };
  assert.deepEqual(planLandRequest('land:visit', sent, member).body, { receiptId: 5, source: 'link', stay: 9, reaction: 'heart' });
  assert.deepEqual(planLandRequest('land:visitors', sent, member).body, { receiptId: 5 });
  assert.deepEqual(planLandRequest('land:visit-settings', sent, member).body, { hideName: true });
  assert.deepEqual(planLandRequest('land:set-picture', sent, member).body, { receiptId: 5, fileId: 3 });
  const live = { runtimeOnly: true, appMcpControlled: false, grant: 'grant' };
  const bridge = readFileSync(new URL('../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts', import.meta.url), 'utf8');
  for (const op of ['visit', 'visit-settings', 'visit-note', 'set-picture']) {
    assert.equal(isMutatingPreviewRequestType(`land:${op}`), true);
    assert.equal(landRequestRuntimeGrant(op, live), 'grant');
    assert.throws(() => landRequestRuntimeGrant(op, { ...live, runtimeOnly: false }), { code: 'land_not_live' });
  }
  for (const op of ['card', 'visitors', 'visit', 'visit-settings', 'visit-note', 'set-picture'])
    assert.ok(bridge.includes(`case 'land:${op}':`), op);
});

test('card invites need the live app, are announced to the app, and carry only their own fields', () => {
  assert.equal(hostSupportsFeature('land-card-invites'), true);
  const live = { runtimeOnly: true, appMcpControlled: false, grant: 'published-grant' };
  const sent = { key: 'main:0:0', cardId: 7, x: 1, y: 2, z: 3, yaw: 0, ownerId: 9, userId: 9, accept: true };
  for (const [type, body] of [
    ['invite-entity', { key: 'main:0:0', cardId: 7, x: 1, y: 2, z: 3, yaw: 0 }],
    ['end-invite', { key: 'main:0:0', cardId: 7 }]
  ] as const) {
    assert.equal(isMutatingPreviewRequestType(`land:${type}`), true);
    assert.equal(landRequestRuntimeGrant(type, live), live.grant);
    for (const context of [{ ...live, runtimeOnly: false }, { ...live, grant: null }, { ...live, appMcpControlled: true }])
      assert.throws(() => landRequestRuntimeGrant(type, context), { code: 'land_not_live' });
    assert.deepEqual(planLandRequest(`land:${type}`, sent, { signedIn: true, publicApp: true }), {
      operation: type,
      scope: 'land:write',
      body,
      publicRead: false,
      guestToken: null
    });
    // A signed-out visitor never reaches the public route with these.
    assert.equal(planLandRequest(`land:${type}`, sent, { signedIn: false, publicApp: true }).publicRead, false);
  }
});

test('land requests forward only documented fields, with the right scope', () => {
  assert.deepEqual([...LAND_REQUEST_TYPES].sort(), [
    'land:adventure',
    'land:app-friends',
    'land:card',
    'land:cells',
    'land:check',
    'land:edit',
    'land:end-invite',
    'land:entities',
    'land:get-construction',
    'land:history',
    'land:invite-entity',
    'land:mine',
    'land:my-friends',
    'land:place-entity',
    'land:plan',
    'land:plots',
    'land:remove-entity',
    'land:reset',
    'land:set-app-friends',
    'land:set-picture',
    'land:set-rules',
    'land:start-construction',
    'land:taint',
    'land:taint-buy',
    'land:taint-city',
    'land:taint-hit',
    'land:taint-travel',
    'land:undo-construction',
    'land:visit',
    'land:visit-note',
    'land:visit-settings',
    'land:visitors'
  ]);
  const edit = planLandRequest(
    'land:edit',
    { region: 'fw3', cells: 'AgI=', format: 1, cause: 'tnt', at: 5, userId: 9, grant: 'x', credit: true },
    { signedIn: true, publicApp: true }
  );
  assert.deepEqual(edit, {
    operation: 'edit',
    scope: 'land:write',
    body: { region: 'fw3', cells: 'AgI=', format: 1, cause: 'tnt', at: 5 },
    publicRead: false,
    guestToken: null
  });
  const rules = planLandRequest('land:set-rules', { key: 'fw3:0:0', build: 'friends', holderId: 2 }, { signedIn: true, publicApp: true });
  assert.equal(rules.operation, 'set-rules');
  assert.deepEqual(rules.body, { key: 'fw3:0:0', build: 'friends' });
  assert.equal(planLandRequest('land:check', { key: 'k', priceId: 'p', coins: 0 }, { signedIn: true, publicApp: false }).scope, 'land:read');
  assert.deepEqual(planLandRequest('land:check', { key: 'fw3:0:0:7:11', trim: true, coins: 500 }, { signedIn: true, publicApp: true }).body,
    { key: 'fw3:0:0:7:11', trim: true });
  assert.deepEqual(planLandRequest('land:my-friends', { userId: 9 }, { signedIn: true, publicApp: true }),
    { operation: 'my-friends', scope: 'land:read', body: {}, publicRead: false, guestToken: null });
  const selection = { friends: [4, 8], userId: 9, buildId: 3 };
  const member = { signedIn: true, publicApp: true };
  assert.deepEqual(planLandRequest('land:app-friends', selection, member),
    { operation: 'app-friends', scope: 'land:read', body: {}, publicRead: false, guestToken: null });
  assert.deepEqual(planLandRequest('land:set-app-friends', selection, member),
    { operation: 'set-app-friends', scope: 'land:write', body: { friends: [4, 8] }, publicRead: false, guestToken: null });
  assert.equal(isMutatingPreviewRequestType('land:app-friends'), false);
  assert.equal(isMutatingPreviewRequestType('land:set-app-friends'), true);
  const patch = { key: 'fw3:0:0', build: 'allow', visitor: 'friends', allowed: [4], signName: 'Home', signWelcome: 'Hi!' };
  assert.deepEqual(planLandRequest('land:set-rules', { ...patch, holderId: 9 }, { signedIn: true, publicApp: true }).body, patch);
  assert.equal(hostSupportsFeature('land-selection-and-rules'), true);
  assert.throws(() => planLandRequest('land:grant', {}, { signedIn: true, publicApp: true }), /Unknown land request/);
  // Phase 3b: the player's own blocks (identity from the token only) and a plot's history newest first.
  assert.deepEqual(planLandRequest('land:mine', { region: 'fw3', ignore: [8], userId: 9 }, { signedIn: true, publicApp: true }), {
    operation: 'mine',
    scope: 'land:read',
    body: { region: 'fw3', ignore: [8] },
    publicRead: false,
    guestToken: null
  });
  assert.deepEqual(
    planLandRequest('land:history', { key: 'fw3:0:0', order: 'newest', sinceAt: 5, before: 9, viewerId: 2 }, { signedIn: true, publicApp: true }).body,
    { key: 'fw3:0:0', order: 'newest', sinceAt: 5, before: 9 }
  );
});

test('signed-out visitors can read plot entities by region in a public app', () => {
  const guest = { signedIn: false, publicApp: true, guestToken: 'guest-token' };
  const payload = { region: 'fw3', key: 'fw3:0:0', cardId: 17, userId: 9 };
  assert.deepEqual(planLandRequest('land:entities', payload, guest), {
    operation: 'entities',
    scope: 'land:read',
    body: { region: 'fw3' },
    publicRead: true,
    guestToken: null
  });
  assert.equal(planLandRequest('land:entities', payload, { ...guest, publicApp: false }).publicRead, false);
  assert.equal(planLandRequest('land:entities', payload, { ...guest, signedIn: true }).publicRead, false);
  assert.equal(isMutatingPreviewRequestType('land:entities'), false);
});

test('placing and removing plot entities filter their fields and require a live land write', () => {
  const placement = { key: 'fw3:0:0', cardId: 17, x: 0, y: 8, z: 3, yaw: 0 };
  const payload = { ...placement, region: 'fw3', userId: 9, grant: 'frame-grant' };
  const live = { runtimeOnly: true, appMcpControlled: false, grant: 'published-grant' };
  for (const [operation, body] of [
    ['place-entity', placement],
    ['remove-entity', { cardId: placement.cardId }]
  ] as const) {
    const type = `land:${operation}`;
    assert.deepEqual(planLandRequest(type, payload, { signedIn: true, publicApp: true }), {
      operation, scope: 'land:write', body, publicRead: false, guestToken: null
    });
    assert.equal(planLandRequest(type, payload, { signedIn: false, publicApp: true, guestToken: 'guest-token' }).publicRead, false);
    assert.equal(isMutatingPreviewRequestType(type), true);
    assert.equal(landRequestRuntimeGrant(operation, live), live.grant);
    for (const context of [{ ...live, runtimeOnly: false }, { ...live, grant: null }, { ...live, appMcpControlled: true }]) {
      assert.throws(() => landRequestRuntimeGrant(operation, context), { code: 'land_not_live' });
    }
  }
});

test('land zones (11-10): resetArea forwards only region and id, needs sign-in and counts as a write', () => {
  assert.deepEqual(planLandRequest('land:reset', { region: 'tnt-world-v2', id: 'castle', userId: 9, area: { x0: 0 } }, { signedIn: true, publicApp: true }), {
    operation: 'reset',
    scope: 'land:write',
    body: { region: 'tnt-world-v2', id: 'castle' },
    publicRead: false,
    guestToken: null
  });
  assert.equal(planLandRequest('land:reset', { region: 'tnt-world-v2', id: 'castle' }, { signedIn: false, publicApp: true, guestToken: 'g.t.s' }).publicRead, false);
  assert.equal(isMutatingPreviewRequestType('land:reset'), true);
  const bridge = readFileSync(new URL('../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts', import.meta.url), 'utf8');
  assert.ok(bridge.includes("case 'land:reset':"));
});

test('signed-out visitors use the public route: reads, and (as their land guest) edits and one cell\'s history (review L5)', () => {
  const guest = { signedIn: false, publicApp: true, guestToken: 'gabc.123.sig' };
  assert.equal(planLandRequest('land:cells', { region: 'fw3' }, guest).publicRead, true);
  assert.equal(planLandRequest('land:plots', { region: 'fw3' }, guest).publicRead, true);
  // A world switch's flush and "who changed this block?" never ask a guest to sign in.
  const edit = planLandRequest('land:edit', { region: 'fw3', cells: 'AgI=', at: 5 }, guest);
  assert.equal(edit.publicRead, true);
  assert.equal(edit.guestToken, 'gabc.123.sig');
  assert.deepEqual(edit.body, { region: 'fw3', cells: 'AgI=' }, 'a guest never sends a carried-over time');
  const who = planLandRequest('land:history', { region: 'fw3', x: 1, y: 2, z: 3 }, guest);
  assert.equal(who.publicRead, true);
  assert.equal(who.guestToken, null);
  // Plot history, rules, prices and "my blocks" stay members-only.
  assert.equal(planLandRequest('land:history', { key: 'fw3:0:0', order: 'newest' }, guest).publicRead, false);
  for (const type of ['land:set-rules', 'land:check', 'land:mine', 'land:my-friends', 'land:app-friends', 'land:set-app-friends'])
    assert.equal(planLandRequest(type, { region: 'fw3' }, guest).publicRead, false, type);
  assert.equal(planLandRequest('land:cells', { region: 'fw3' }, { signedIn: false, publicApp: false }).publicRead, false);
  assert.equal(planLandRequest('land:cells', { region: 'fw3' }, { signedIn: true, publicApp: true }).publicRead, false);
});

test('world edits and joins carry only the session, cells, cause and the website grant', () => {
  assert.deepEqual(
    worldEditPayload({ sessionId: 's1', cells: 'AgI=', format: 2, cause: 'fluid', actorId: 4, region: 'x' }, 'g'),
    { sessionId: 's1', cells: 'AgI=', format: 2, cause: 'fluid', grant: 'g' }
  );
  assert.deepEqual(worldEditPayload({ sessionId: 's1', cells: 'AgI=', cause: '' }, null), { sessionId: 's1', cells: 'AgI=' });
  assert.equal(worldJoinLand({}, 'g'), undefined);
  assert.deepEqual(worldJoinLand({ land: { region: 'fw3', grant: 'forged' } }, null), { region: 'fw3' });
  assert.deepEqual(worldJoinLand({ land: { region: 'fw3' } }, 'g'), { region: 'fw3', grant: 'g' });
  // A guest's land token from the previous join goes back; the frame never sees it (review H1).
  assert.deepEqual(worldJoinLand({ land: { region: 'fw3', guest: 'forged' } }, null, 'gtoken'), { region: 'fw3', guest: 'gtoken' });
  assert.deepEqual(stripLandGuestToken({ ok: true, land: { region: 'fw3', credit: false, guest: 'gtoken' } }), { ok: true, land: { region: 'fw3', credit: false } });
  const stored = new Map<string, string>();
  const tokens = createLandGuestTokens({ getItem: (k) => stored.get(k) ?? null, setItem: (k, v) => void stored.set(k, v) });
  assert.equal(tokens.get(363), null);
  tokens.set(363, 'gtoken');
  assert.equal(createLandGuestTokens({ getItem: (k) => stored.get(k) ?? null, setItem: () => {} }).get(363), 'gtoken', 'kept for the next visit');
  const blocked = createLandGuestTokens({ getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
  blocked.set(363, 'gmem');
  assert.equal(blocked.get(363), 'gmem', 'blocked storage keeps it for this page');
  for (const type of ['land:edit', 'land:set-rules', 'world:edit']) assert.equal(isMutatingPreviewRequestType(type), true, type);
  assert.equal(isMutatingPreviewRequestType('land:cells'), false);
});

test('review L1: a world socket refusal carries the server\'s retry time to the frame', () => {
  const error = attachWorldAckDetails(new Error('Blocks are changing too fast.'), { ok: false, code: 'land_throttled', details: { retryAfterSeconds: 34 } }) as any;
  assert.deepEqual(error.details, { retryAfterSeconds: 34 });
  assert.equal(error.retryAfterSeconds, 34);
  assert.equal((attachWorldAckDetails(new Error('x'), { ok: false }) as any).details, undefined);
  const bridge = readFileSync(new URL('../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts', import.meta.url), 'utf8');
  assert.ok(bridge.includes('attachWorldAckDetails(serverError, response)'));
});

test('Twinkle land events go to each frame bound to that world once', () => {
  const a = { name: 'a' } as unknown as Window;
  const b = { name: 'b' } as unknown as Window;
  const sessions = [
    { sourceWindow: a, buildId: 363, landRegion: 'fw3' },
    { sourceWindow: a, buildId: 363, landRegion: 'fw3' },
    { sourceWindow: b, buildId: 363, landRegion: 'mountains1' },
    { sourceWindow: b, buildId: 9, landRegion: 'fw3' },
    { sourceWindow: b, buildId: 363, landRegion: null }
  ];
  const event = { type: 'cells.changed', fromSeq: 1, toSeq: 1, cells: 'AgI=' };
  assert.deepEqual(landEventTargetWindows(sessions, { buildId: 363, region: 'fw3', event }), [a]);
  assert.deepEqual(landEventTargetWindows(sessions, { buildId: 363, region: 'mountains1', event }), [b]);
  assert.deepEqual(landEventTargetWindows(sessions, { buildId: 363, region: 'fw3' }), []);
});

test('the grant is renewed shortly before it ends, once, and kept when renewal fails', async () => {
  let clock = 1_000_000;
  const calls: string[] = [];
  let fail = false;
  const keeper = createLandGrantKeeper({
    now: () => clock,
    renew: async (grant) => {
      calls.push(grant);
      if (fail) throw new Error('offline');
      return fakeGrant(clock + 3600);
    }
  });
  const first = fakeGrant(clock + 3600);
  assert.equal(landGrantExpiresAt(first), clock + 3600);
  assert.equal(await keeper(first), first);
  assert.equal(calls.length, 0);
  clock += 3400;
  const [x, y] = await Promise.all([keeper(first), keeper(first)]);
  assert.equal(x, y);
  assert.equal(calls.length, 1, 'one renewal for parallel calls');
  assert.equal(landGrantExpiresAt(x), clock + 3600);
  assert.equal(await keeper(first), x, 'the renewed grant is reused');
  clock += 3500;
  fail = true;
  assert.equal(await keeper(first), x, 'a failed renewal keeps the last grant');
  assert.equal(await keeper(null), null);
  assert.equal(landGrantExpiresAt('not-a-jwt'), null);
});

test('the server update ask feeds the one update notice only on a published tab running another version', () => {
  const event = { buildId: 363, artifactVersionId: 9002, askReload: true };
  assert.equal(askReloadVersion({ event, buildId: 363, loadedVersion: 9001 }), Number(event.artifactVersionId));
  assert.equal(askReloadVersion({ event, buildId: 363, loadedVersion: 9002 }), null);
  assert.equal(askReloadVersion({ event, buildId: 364, loadedVersion: 9001 }), null);
  assert.equal(askReloadVersion({ event, buildId: 363, loadedVersion: null }), null, 'drafts never');
  assert.equal(askReloadVersion({ event: { ...event, askReload: false }, buildId: 363, loadedVersion: 1 }), null);
  // A rollback asks newer tabs to reload too.
  assert.equal(askReloadVersion({ event: { ...event, artifactVersionId: 9000 }, buildId: 363, loadedVersion: 9001 }), 9000);
});

test('review words: the land sentence and builder copy match the API', () => {
  const land = {
    keyGroup: 'plots',
    plotSize: 16,
    keyFormat: 'region:x:z',
    regions: ['mountains1', 'fw3'],
    reserved: [{ x: 49, z: 57, radius: 24, why: 'spawn' }],
    switches: [
      { name: 'tnt', cause: 'tnt', values: [0] },
      { name: 'fluids', cause: 'fluid', values: [8, 2, 10, 32] }
    ]
  };
  // Review L3: a switch lets anyone (guests too) set any block of the plot to its values; free worlds named.
  assert.equal(
    landReviewText({ ...land, freeRegions: ['tnt-world-fw3'] }),
    'Land. Twinkle holds the land in these worlds: mountains1, fw3; players also build in tnt-world-fw3 (no plots). Plot holders choose who can build or use their plot: only me, the plot\'s allow list, Twinkle friends and the allow list, or everyone. When the holder turns on tnt or fluids, anyone, guests too, may set any block in the plot to tnt 0, fluids 8/2/10/32. Plots are 16×16, full height, named by their corner (key group "plots"). No plots within 24 blocks of spawn (49, 57).'
  );
  assert.equal(
    formatBuildLandLine(land),
    'Land in 2 worlds: inside a 16×16 plot someone holds, only they and the players they allow can change blocks; turning on tnt or fluids lets anyone set blocks there to their values.'
  );
  const spawn = { x0: -2, z0: 1, x1: 3, z1: 5, why: 'spawn', region: 'fw3' };
  assert.match(landReviewText({ ...land, reserved: [spawn] }), /No plots inside spawn \(x -2\.\.3, z 1\.\.5\) in fw3/);
  assert.match(landReviewText({ ...land, flexibleArea: {} }), /sides of 4 to 32 blocks.*16×16 reference plot/);
  assert.match(LAND_TALLY_PLAIN_WORDS, /bought from Twinkle \(then those builders are paid, once\); a Sell, a takeover or a grant does not use it up\. A player earns credit for at most 20,000 new blocks a day\./);
  assert.match(LAND_TALLY_REMAINING_RISK, /a buyer may pay for a block that is gone/);
  assert.doesNotMatch(LAND_TALLY_REMAINING_RISK, /tally-clear/);
});

test('the host bridge wires land through the documented pieces', () => {
  const bridge = readFileSync(new URL('../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts', import.meta.url), 'utf8');
  for (const piece of [
    "case 'world:edit':",
    "'build_app_world_edit'",
    "case 'land:edit':",
    "case 'land:entities':",
    "case 'land:place-entity':",
    "case 'land:remove-entity':",
    "case 'land:invite-entity':",
    "case 'land:end-invite':",
    "case 'land:my-friends':",
    "socket.on('build_app_land_event', handleBuildRuntimeLandEvent)",
    "socket.off('build_app_land_event', handleBuildRuntimeLandEvent)",
    "type: 'land:event'",
    '...(joinLand ? { land: joinLand } : {})'
  ])
    assert.ok(bridge.includes(piece), piece);
  const helpers = readFileSync(new URL('../src/contexts/requestHelpers/index.ts', import.meta.url), 'utf8');
  for (const name of ['requestBuildLand', 'requestBuildLandPublic', 'renewBuildRuntimeGrant'])
    assert.ok(helpers.includes(`'${name}'`), name);
});

// Land zones (11-10): the same words as the API's landZoneText (its
// buildLandZones test asserts this exact string), and one short chat line.
test('land zones: the review words match the API and the chat card counts the areas', () => {
  const land = {
    keyGroup: 'plots',
    plotSize: 16,
    keyFormat: 'region:x:z',
    regions: ['main'],
    freeRegions: ['tnt-world-v2', 'maze-world-v2'],
    locked: [{ region: 'maze-world-v2', x0: 10, z0: 20, x1: 85, z1: 95, why: 'the Star Maze' }],
    resettable: [
      { id: 'castle', region: 'tnt-world-v2', x0: 33, z0: 80, x1: 65, z1: 112, why: 'the Castle' },
      { id: 'dam', region: 'tnt-world-v2', x0: 66, z0: 41, x1: 107, z1: 73, cooldownSeconds: 30, why: 'the Dam' }
    ]
  };
  assert.equal(
    landZoneText(land),
    ' Locked: nobody can change blocks in the Star Maze (maze-world-v2, x 10..85, z 20..95). Resettable: any signed-in player can put the Castle (tnt-world-v2, x 33..65, z 80..112); the Dam (tnt-world-v2, x 66..107, z 41..73) back the way the world made them, at most once every 30 seconds each; anything built there is removed.'
  );
  assert.ok(landReviewText(land).endsWith(landZoneText(land)));
  assert.ok(
    formatBuildLandLine({ ...land, switches: [] }).endsWith(' 1 locked area nobody can change; 2 resettable areas any player can put back.')
  );
  assert.ok(!formatBuildLandLine({ ...land, locked: [], resettable: [] }).includes('area'));
  // zones review M1: an allowed cause is named with its values, as the server enforces it
  assert.equal(
    landZoneText({ locked: [{ region: 'main', x0: 0, z0: 0, x1: 3, z1: 3, why: 'fountain', allowCauses: [{ cause: 'fluid', values: [8, 2] }] }] }),
    ' Locked: nobody can change blocks in fountain (main, x 0..3, z 0..3), except fluid setting 8/2.'
  );
});

// Terrain versions (11-10): the app states the terrain version it generates;
// the server refuses edits from a lower one. An older page dropped the field
// without a word, so the SDK asks host:supports first.
test('terrain versions: the stated version reaches the server on joins and edits, for members and guests', () => {
  assert.deepEqual(
    planLandRequest('land:edit', { region: 'tnt-world-v2', cells: 'AgI=', terrain: 2, userId: 9 }, { signedIn: true, publicApp: true }).body,
    { region: 'tnt-world-v2', cells: 'AgI=', terrain: 2 }
  );
  const guest = planLandRequest('land:edit', { region: 'tnt-world-v2', cells: 'AgI=', terrain: 2, at: 5 }, { signedIn: false, publicApp: true, guestToken: 'g.t.s' });
  assert.deepEqual(guest.body, { region: 'tnt-world-v2', cells: 'AgI=', terrain: 2 });
  assert.equal(guest.publicRead, true);
  // reads never carry it (they are never refused)
  assert.deepEqual(planLandRequest('land:cells', { region: 'tnt-world-v2', terrain: 2 }, { signedIn: true, publicApp: true }).body, { region: 'tnt-world-v2' });
  assert.deepEqual(worldJoinLand({ land: { region: 'tnt-world-v2', terrain: 2, grant: 'forged' } }, 'g'), { region: 'tnt-world-v2', terrain: 2, grant: 'g' });
  assert.deepEqual(worldJoinLand({ land: { region: 'tnt-world-v2', terrain: null } }, null), { region: 'tnt-world-v2' });
  // the value is the server's to check: a wrong one is forwarded, never repaired here
  assert.deepEqual(worldJoinLand({ land: { region: 'tnt-world-v2', terrain: '2' } }, null), { region: 'tnt-world-v2', terrain: '2' });
  // the join's answer (land.terrain) passes through to the frame
  assert.deepEqual(
    stripLandGuestToken({ ok: true, land: { region: 'tnt-world-v2', credit: false, guest: 'gtoken', terrain: { required: 2, stated: 1, outdated: true } } }),
    { ok: true, land: { region: 'tnt-world-v2', credit: false, terrain: { required: 2, stated: 1, outdated: true } } }
  );
});

test('the host advertises visitor rule support and forwards the whole patch', () => {
  assert.equal(hostSupportsFeature('land-visitor-rules'), true);
  const patch = { key: 'main:0:0', use: 'me', visitor: { allowFly: false, exemptUsers: [4, 5] } };
  const request = planLandRequest('land:set-rules', patch, { signedIn: true, publicApp: true });
  assert.deepEqual(request.body, patch);
});

test('terrain versions: host:supports answers for known features only, and the bridge treats an unknown one as an old page', () => {
  assert.equal(hostSupportsFeature('land-terrain'), true);
  for (const feature of ['land-terrain-2', '', undefined, null, 7, ['land-terrain']]) assert.equal(hostSupportsFeature(feature), false, String(feature));
  const bridge = readFileSync(new URL('../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts', import.meta.url), 'utf8');
  const at = bridge.indexOf("case 'host:supports':");
  assert.ok(at > 0);
  const branch = bridge.slice(at, bridge.indexOf("case 'mount:get':", at));
  for (const piece of ['hostSupportsFeature(payload?.feature)', 'noteHostUpdateRequired()', "'host_update_required'", 'response = { supported: true }'])
    assert.ok(branch.includes(piece), piece);
});

test('terrain versions: the review words match the API', () => {
  const land = { keyGroup: 'plots', plotSize: 16, keyFormat: 'region:x:z', regions: ['main'], freeRegions: ['tnt-world-v2', 'maze-world-v2'] };
  const words = ' Terrain versions: tnt-world-v2 2, maze-world-v2 3. A tab still running an older version of a world cannot change blocks there until it reloads.';
  assert.equal(landTerrainText({ terrain: { 'tnt-world-v2': 2, 'maze-world-v2': 3 } }), words);
  // the server's summary shape
  assert.equal(landTerrainText({ terrain: [{ region: 'tnt-world-v2', version: 2 }, { region: 'maze-world-v2', version: 3 }] }), words);
  assert.equal(landTerrainText({}), '');
  assert.ok(landReviewText({ ...land, terrain: { 'tnt-world-v2': 2, 'maze-world-v2': 3 } }).endsWith(words));
  assert.ok(!landReviewText(land).includes('Terrain'));
});

test('construction requests carry only the selected plan, never a supplied actor or completion', () => {
  const ctx = { signedIn: true, publicApp: true };
  const guest = { signedIn: false, publicApp: true };
  assert.equal(planLandRequest('land:get-construction', {nearby: true}, guest).publicRead, true);
  assert.equal(planLandRequest('land:get-construction', {requestId: 'one'}, guest).publicRead, false);
  const plan = { requestId: 'abc', region: 'mountains1', builder: 'ciel', edits: [], terrain: null };
  const req = planLandRequest('land:start-construction', { ...plan, userId: 5, status: 'done' }, ctx);
  assert.deepEqual(req.body, plan);
  assert.equal(req.scope, 'land:write');
  assert.equal(isMutatingPreviewRequestType('land:start-construction'), true);
  assert.equal(isMutatingPreviewRequestType('land:undo-construction'), true);
  assert.deepEqual(planLandRequest('land:get-construction', plan, ctx).body, { region: plan.region, requestId: 'abc' });
});

test('piece edits carry only the compare values and ordinary edit fields', () => {
  const body = { region: 'mountains1', cells: 'AgI=', format: 1, pieceBefore: [294, 550] };
  const plan = planLandRequest('land:edit', {
    ...body, actor: 77, creditable: true, pieceCommitted: true, grant: 'spoof'
  }, { signedIn: true, publicApp: true });
  assert.deepEqual(plan.body, body);
  assert.equal(plan.scope, 'land:write');
});

test('unified multi-rect land plan forwards only region and area, requires sign-in, and advertises land-area-plan', () => {
  const area = { x0: -20, z0: -10, x1: 20, z1: 18 };
  const plan = planLandRequest(
    'land:plan',
    { region: 'mountains1', area, userId: 9, coins: 0, grant: 'forged' },
    { signedIn: true, publicApp: true }
  );
  assert.deepEqual(plan, {
    operation: 'plan',
    scope: 'land:read',
    body: { region: 'mountains1', area },
    publicRead: false,
    guestToken: null
  });
  assert.equal(
    planLandRequest('land:plan', { region: 'mountains1', area }, { signedIn: false, publicApp: true }).publicRead,
    false
  );
  assert.equal(isMutatingPreviewRequestType('land:plan'), false);
  assert.equal(hostSupportsFeature('land-area-plan'), true);
  const bridge = readFileSync(new URL('../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts', import.meta.url), 'utf8');
  assert.ok(bridge.includes("case 'land:plan':"));
});

test('land:set-rules forwards batch keys, friend deltas, and visitor teleport/exempt deltas while stripping disallowed fields and requiring sign-in', () => {
  const batchPatch = {
    keys: ['fw3:0:0', 'fw3:16:0'],
    build: 'friends',
    use: 'allow',
    switches: { tnt: false },
    addFriends: [11, 12],
    removeFriends: [13],
    visitor: {
      allowFly: false,
      allowTeleportIn: false,
      addExemptUsers: [21, 22],
      removeExemptUsers: [23]
    },
    signName: 'Town Square',
    signWelcome: 'Welcome!'
  };
  const batchPlan = planLandRequest(
    'land:set-rules',
    { ...batchPatch, holderId: 9, userId: 42, grant: 'forged', isAdmin: true },
    { signedIn: true, publicApp: true }
  );
  assert.deepEqual(batchPlan, {
    operation: 'set-rules',
    scope: 'land:write',
    body: batchPatch,
    publicRead: false,
    guestToken: null
  });
  const guestPlan = planLandRequest('land:set-rules', batchPatch, {
    signedIn: false,
    publicApp: true,
    guestToken: 'g.t.s'
  });
  assert.equal(guestPlan.publicRead, false);
  assert.equal(guestPlan.guestToken, null);
  assert.equal(isMutatingPreviewRequestType('land:set-rules'), true);
  assert.equal(hostSupportsFeature('land-batch-rules'), true);

  const singlePatch = {
    key: 'fw3:0:0',
    build: 'me',
    use: 'friends',
    friends: [4, 8],
    allowed: [4],
    visitor: { allowFly: true, allowTeleportIn: true, exemptUsers: [4] },
    switches: { fluids: true },
    signName: 'Home',
    signWelcome: 'Hi!'
  };
  assert.deepEqual(
    planLandRequest('land:set-rules', { ...singlePatch, holderId: 2, actorId: 7 }, { signedIn: true, publicApp: true }),
    {
      operation: 'set-rules',
      scope: 'land:write',
      body: singlePatch,
      publicRead: false,
      guestToken: null
    }
  );
});

test('Wave 4: soundtracks:list-songs advertises host feature and wires signed-in and public routes', () => {
  assert.equal(hostSupportsFeature('soundtracks-list-songs'), true);
  assert.equal(isMutatingPreviewRequestType('soundtracks:list-songs'), false);

  const bridge = readFileSync(
    new URL('../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts', import.meta.url),
    'utf8'
  );
  const start = bridge.indexOf("case 'soundtracks:list-songs':");
  const end = bridge.indexOf("case 'social:watch-session':", start);
  assert.ok(start > 0 && end > start, 'soundtracks:list-songs case must be present in useHostBridge');
  const block = bridge.slice(start, end);
  for (const piece of [
    'isGuestViewerActive(previewAuth)',
    "ensureBuildApiToken(['sharedDb:read'], previewAuth)",
    "action: 'songs'",
    'payload?.query !== undefined',
    'payload?.filter !== undefined',
    'payload?.limit !== undefined',
    'payload?.cursor !== undefined',
    'requestBuildSoundtracksRef.current'
  ]) {
    assert.ok(block.includes(piece), `soundtracks:list-songs block missing ${piece}`);
  }

  const buildHelpers = readFileSync(
    new URL('../src/contexts/requestHelpers/build.ts', import.meta.url),
    'utf8'
  );
  const helperStart = buildHelpers.indexOf('async requestBuildSoundtracks(');
  const helperEnd = buildHelpers.indexOf('async requestBuildArena(', helperStart);
  assert.ok(helperStart > 0 && helperEnd > helperStart);
  const helperBlock = buildHelpers.slice(helperStart, helperEnd);
  assert.ok(helperBlock.includes("'songs'"), 'requestBuildSoundtracks must accept songs action');
  assert.ok(
    helperBlock.includes("action === 'song' || action === 'songs'"),
    'requestBuildSoundtracks must route publicRead songs to public-soundtracks'
  );
  assert.ok(
    helperBlock.includes('/public-soundtracks/${action}') &&
      helperBlock.includes('/api/soundtracks/${action}'),
    'requestBuildSoundtracks must post to public-soundtracks/songs and api/soundtracks/songs'
  );
});

test('tainted land: anybody may look, guests carry their token for hits and travel, and writes need the live app', () => {
  const guest = { signedIn: false, publicApp: true, guestToken: 'g.t.s' };
  const member = { signedIn: true, publicApp: true, guestToken: 'g.t.s' };
  const live = { runtimeOnly: true, appMcpControlled: false, grant: 'published-grant' };
  const hits = [{ no: 1 }];

  // land:taint forwards region and optional zoneId, strips unknown fields, and is publicRead without guestToken.
  assert.deepEqual(planLandRequest('land:taint', { region: 'mountains1', userId: 9 }, guest), {
    operation: 'taint',
    scope: 'land:read',
    body: { region: 'mountains1' },
    publicRead: true,
    guestToken: null
  });
  assert.deepEqual(
    planLandRequest('land:taint', { region: 'mountains1', zoneId: 'city-01', userId: 9, itemId: 'trail' }, guest),
    {
      operation: 'taint',
      scope: 'land:read',
      body: { region: 'mountains1', zoneId: 'city-01' },
      publicRead: true,
      guestToken: null
    }
  );
  assert.deepEqual(planLandRequest('land:taint', { region: 'mountains1', zoneId: 'city-01' }, member), {
    operation: 'taint',
    scope: 'land:read',
    body: { region: 'mountains1', zoneId: 'city-01' },
    publicRead: false,
    guestToken: null
  });
  assert.equal(planLandRequest('land:taint', { region: 'mountains1' }, { ...guest, publicApp: false }).publicRead, false);

  // land:taint-city forwards only region, is publicRead without guestToken, and is read-only.
  assert.deepEqual(
    planLandRequest('land:taint-city', { region: 'mountains1', zoneId: 'city-01', itemId: 'trail', userId: 9 }, guest),
    {
      operation: 'taint-city',
      scope: 'land:read',
      body: { region: 'mountains1' },
      publicRead: true,
      guestToken: null
    }
  );
  assert.equal(planLandRequest('land:taint-city', { region: 'mountains1' }, member).publicRead, false);
  assert.equal(planLandRequest('land:taint-city', { region: 'mountains1' }, { ...guest, publicApp: false }).publicRead, false);

  // land:taint-travel forwards region and zoneId, is publicRead with guestToken for guests on public apps.
  assert.deepEqual(
    planLandRequest('land:taint-travel', { region: 'mountains1', zoneId: 'city-01', x: 1, z: 2, userId: 9 }, guest),
    {
      operation: 'taint-travel',
      scope: 'land:read',
      body: { region: 'mountains1', zoneId: 'city-01' },
      publicRead: true,
      guestToken: 'g.t.s'
    }
  );
  assert.deepEqual(
    planLandRequest('land:taint-travel', { region: 'mountains1', zoneId: 'city-01' }, { signedIn: false, publicApp: true }),
    {
      operation: 'taint-travel',
      scope: 'land:read',
      body: { region: 'mountains1', zoneId: 'city-01' },
      publicRead: true,
      guestToken: null
    }
  );
  assert.deepEqual(planLandRequest('land:taint-travel', { region: 'mountains1', zoneId: 'city-01' }, member), {
    operation: 'taint-travel',
    scope: 'land:read',
    body: { region: 'mountains1', zoneId: 'city-01' },
    publicRead: false,
    guestToken: null
  });
  assert.deepEqual(
    planLandRequest('land:taint-travel', { region: 'mountains1', zoneId: 'city-01' }, { ...guest, publicApp: false }),
    {
      operation: 'taint-travel',
      scope: 'land:read',
      body: { region: 'mountains1', zoneId: 'city-01' },
      publicRead: false,
      guestToken: null
    }
  );

  // land:taint-buy forwards only itemId, is member-only land:write, never publicRead or guestToken.
  assert.deepEqual(
    planLandRequest('land:taint-buy', { itemId: 'trail', region: 'mountains1', zoneId: 'city-01', cost: 0, userId: 9 }, member),
    {
      operation: 'taint-buy',
      scope: 'land:write',
      body: { itemId: 'trail' },
      publicRead: false,
      guestToken: null
    }
  );
  assert.deepEqual(planLandRequest('land:taint-buy', { itemId: 'trail' }, guest), {
    operation: 'taint-buy',
    scope: 'land:write',
    body: { itemId: 'trail' },
    publicRead: false,
    guestToken: null
  });

  // land:taint-hit stays publicGuest land:write with guestToken.
  assert.deepEqual(planLandRequest('land:taint-hit', { region: 'mountains1', zoneId: 'first', hits, callId: 'a', userId: 9 }, guest), {
    operation: 'taint-hit',
    scope: 'land:write',
    body: { region: 'mountains1', zoneId: 'first', hits, callId: 'a' },
    publicRead: true,
    guestToken: 'g.t.s'
  });
  assert.equal(planLandRequest('land:taint-hit', { hits }, member).publicRead, false);

  // Write policies, foreground-only enforcement, and published live-grant gating.
  for (const op of ['taint', 'taint-city', 'taint-travel']) {
    assert.equal(isMutatingPreviewRequestType(`land:${op}`), false, op);
    assert.equal(isForegroundOnlyPreviewRequestType(`land:${op}`), true, op);
    assert.equal(landRequestRuntimeGrant(op, { ...live, runtimeOnly: false }), null, op);
  }
  for (const op of ['taint-hit', 'taint-buy']) {
    assert.equal(isMutatingPreviewRequestType(`land:${op}`), true, op);
    assert.equal(isForegroundOnlyPreviewRequestType(`land:${op}`), true, op);
    assert.equal(landRequestRuntimeGrant(op, live), live.grant, op);
    for (const context of [{ ...live, runtimeOnly: false }, { ...live, grant: null }, { ...live, appMcpControlled: true }]) {
      assert.throws(() => landRequestRuntimeGrant(op, context), { code: 'land_not_live' }, op);
    }
  }

  // Host bridge routes every tainted-land operation through the shared land handler.
  const bridge = readFileSync(new URL('../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts', import.meta.url), 'utf8');
  for (const op of ['taint', 'taint-city', 'taint-travel', 'taint-buy', 'taint-hit']) {
    assert.ok(bridge.includes(`case 'land:${op}':`), op);
  }
});

test('an adventure forwards what opens a door, and nobody asks for a door in the name of somebody else', () => {
  const sent = { action: 'open', receiptId: 1, at: '1:2:3', code: '3142', visit: 'abcd1234', friend: true, session: 's', userId: 9 };
  for (const signedIn of [true, false])
    assert.deepEqual(planLandRequest('land:adventure', sent, { signedIn, publicApp: true }).body, { action: 'open', receiptId: 1, at: '1:2:3', code: '3142', visit: 'abcd1234' });
});

test('an AI block: the holder saves what it does, a guest only says that a rule began', () => {
  const sent = { action: 'fire', receiptId: 1, at: '1:2:3', visit: 'abcd1234', rule: 2, version: 4, said: 'open sesame', program: { rules: [] }, wish: 'open the gate', on: true, friend: true };
  const guest = planLandRequest('land:adventure', sent, { signedIn: false, publicApp: true }), holder = planLandRequest('land:adventure', sent, { signedIn: true, publicApp: true });
  assert.deepEqual(guest.body, { action: 'fire', receiptId: 1, at: '1:2:3', visit: 'abcd1234', rule: 2, version: 4, said: 'open sesame' });
  assert.deepEqual(holder.body, { ...guest.body, program: { rules: [] }, wish: 'open the gate', on: true });
});
