const { assert, test, compile, source, deferred } = require('./helpers/chatDialogHarness.cjs');
const ts = require('typescript');
const { transformSync } = require('esbuild');

const file = 'src/containers/Chat/Main.tsx';
const ast = ts.createSourceFile(file, source(file), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const main = ast.statements.find(node => node.name?.text === 'Main');
const enter = main.body.statements.find(node => node.name?.text === 'handleChannelEnter');
const code = transformSync('module.exports = ' + enter.getText(ast), { loader: 'ts', format: 'cjs' }).code;
const tools = {
  ...compile('src/helpers/chatUnavailable.ts', {}),
  ...compile('src/containers/Chat/inFlightRequests.ts', {})
};

// Run the actual entry handler with synthetic membership and history reads.
// Any navigation or selection, including an accidental General redirect, is recorded.
function fixture({ access, join, cached, load } = {}) {
  const calls = [];
  const activeParamsRef = { current: { pathId: '10071' } };
  const deps = {
    ...tools,
    GENERAL_CHAT_ID: 2, GENERAL_CHAT_PATH_ID: 10002,
    userIdRef: { current: 9 }, currentSelectedChannelIdRef: { current: 71 },
    usernameRef: { current: 'Member' }, profilePicUrlRef: { current: '' },
    activeParamsRef, currentPathIdRef: { current: '10071' },
    isUsingCollectRef: { current: false }, isMounted: { current: true },
    parseChannelPath: id => Number(id) - 10000,
    channelsObj: { 71: cached }, channelPathIdHash: {}, visitedChannelIds: {},
    loadingPromises: {}, socket: {},
    onUpdateVisitedChannel() {}, onUpdateChannelPathIdHash() {}, onUpdateChatType() {},
    setCheckingPath() {},
    checkChatAccessible: async () => access,
    acceptInvitation: async id => { calls.push(['join', id]); return join; },
    emitAcceptedChatGroupMembership: e => calls.push(['joined', e.response.channel.id]),
    loadChatChannel: async args => { calls.push(['load', args.channelId]); return load; },
    onEnterChannelWithId: ({ data }) => calls.push(['enter', data.channel.id]),
    onUpdateSelectedChannelId: id => calls.push(['select', id]),
    onSetChannelState: ({ channelId, newState }) => {
      if (newState.channelUnavailable) calls.push(['unavailable', channelId, newState.pathId, newState.loaded]);
    },
    navigate: path => calls.push(['navigate', path])
  };
  const module = { exports: {} };
  new Function('module', ...Object.keys(deps), code)(module, ...Object.values(deps));
  return { calls, activeParamsRef, open: () => module.exports({ pathId: '10071', isChannelChange: true }) };
}

const denied = { isAccessible: false, isPublic: false, stayOnPath: true };
const joinable = { ...denied, isPublic: true };
const unavailable = ['unavailable', 71, 10071, false];
const room = { id: 71, pathId: 10071, playerWorld: 'firestar' };

test('a stale room link or failed join cannot open or select General', async () => {
  const paused = fixture({ access: denied });
  await paused.open();
  assert.deepEqual(paused.calls, [unavailable]);
  const failed = fixture({ access: joinable, join: null });
  await failed.open();
  assert.deepEqual(failed.calls, [['join', 71], unavailable]);
  const cached = fixture({ access: { isAccessible: false }, cached: { ...room, loaded: true } });
  await cached.open();
  assert.deepEqual(cached.calls, [unavailable]);
  const offline = fixture({ access: Promise.reject(new Error('offline')) });
  await offline.open();
  assert.deepEqual(offline.calls, [unavailable]);
});

test('a writer denial between link resolution and history load keeps the requested destination', async () => {
  const result = deferred();
  const app = fixture({ access: { isAccessible: true }, load: result.promise });
  const opening = app.open();
  await Promise.resolve();
  result.reject({ status: 404, code: 'chat_channel_unavailable' });
  await opening;
  assert.deepEqual(app.calls, [['load', 71], unavailable]);
  const older = fixture({
    access: { isAccessible: true }, cached: { ...room, loaded: false },
    load: { channel: { id: 2, pathId: 10002 } }
  });
  await older.open();
  assert.deepEqual(older.calls, [['load', 71], unavailable]);
});

test('retrying a join loads the room and invalidates any old projection', async () => {
  const app = fixture({
    access: joinable, join: { channel: room },
    cached: { ...room, loaded: true }, load: { channel: room }
  });
  await app.open();
  assert.deepEqual(app.calls, [
    ['join', 71], ['joined', 71], ['load', 71], ['enter', 71], ['navigate', '/chat/10071']
  ]);
});

test('an unrelated denied private link keeps the normal fallback, a stale response cannot redirect', async () => {
  const other = fixture({ access: { isAccessible: false, isPublic: false } });
  await other.open();
  assert.deepEqual(other.calls, [['select', 2], ['navigate', '/chat/10002']]);
  const result = deferred();
  const moved = fixture({ access: result.promise });
  const opening = moved.open();
  moved.activeParamsRef.current.pathId = '10072';
  result.resolve(denied);
  await opening;
  assert.deepEqual(moved.calls, []);
});
