const { assert, test, compile, driver, css, find, deferred, settle } = require('./helpers/chatDialogHarness.cjs');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const hookFile = 'src/containers/Chat/RightMenu/ChatInfo/Members/useMemberSearch.ts';
const loaded = [
  { id: 1, username: 'HalfMoon' },
  { id: 2, username: 'Otter', realName: 'Moon Park' }
];
const person = (id, username) => ({ id, username });

function setup() {
  const runtime = driver(), requests = [], timers = new Map();
  let id = 0, channelId = 7;
  const searchChannelMembers = payload => {
    const work = deferred();
    requests.push({ ...work, payload });
    return work.promise;
  };
  const useMemberSearch = compile(hookFile, {
    react: runtime.hooks,
    '~/contexts': { useAppContext: fn => fn({ requestHelpers: { searchChannelMembers } }) }
  }, {
    setTimeout: (fn, ms) => { assert.equal(ms, 350); timers.set(++id, fn); return id; },
    clearTimeout: value => timers.delete(value)
  }).default;
  const render = () => runtime.render(() => useMemberSearch(channelId, loaded));
  return {
    runtime, requests, timers, render,
    openChannel(value) { channelId = value; return render(); },
    type(text) { render().setQuery(text); return render(); },
    tick() { const tasks = [...timers.values()]; timers.clear(); tasks.forEach(fn => fn()); }
  };
}
const names = search => search.found.map(member => member.username);

test('typing waits, asks once, and the server answer takes over in its own order', async () => {
  const env = setup();
  env.type('m'); env.type('mo');
  let search = env.type(' moon ');
  assert.deepEqual(names(search), ['HalfMoon']);
  assert.equal(search.searching, true);
  assert.equal(env.requests.length, 0);
  assert.equal(env.timers.size, 1);
  env.tick();
  assert.equal(env.requests.length, 1);
  const { signal, ...sent } = env.requests[0].payload;
  assert.deepEqual(sent, { channelId: 7, searchText: 'moon', offset: 0 });
  assert.equal(signal.aborted, false);
  env.requests[0].resolve({ members: [person(9, 'moon'), loaded[1], loaded[0]], nextOffset: null });
  await settle();
  search = env.render();
  assert.deepEqual(names(search), ['moon', 'Otter', 'HalfMoon']);
  assert.equal(search.searching, false);
  assert.equal(search.loadMoreShown, false);
});

test('newer text, clearing and changing group cancel the old request and ignore its answer', async () => {
  const env = setup();
  env.type('moon'); env.tick();
  env.type('zebra'); env.tick();
  assert.equal(env.requests[0].payload.signal.aborted, true);
  env.requests[0].resolve({ members: [person(9, 'moon')], nextOffset: null });
  await settle();
  assert.deepEqual(names(env.render()), []);
  assert.equal(env.render().searching, true);
  env.openChannel(8); env.tick();
  assert.equal(env.requests[1].payload.signal.aborted, true);
  assert.equal(env.requests[2].payload.channelId, 8);
  env.type('');
  assert.equal(env.requests[2].payload.signal.aborted, true);
  assert.equal(env.timers.size, 0);
  env.type('late');
  env.runtime.dispose();
  assert.equal(env.timers.size, 0);
  assert.equal(env.runtime.lateUpdates, 0);
});

test('Load More adds the next page once, and a failure can be pressed again', async () => {
  const env = setup();
  env.type('s'); env.tick();
  env.requests[0].resolve({ members: [person(1, 'a'), person(2, 'b')], nextOffset: 20 });
  await settle();
  let search = env.render();
  assert.equal(search.loadMoreShown, true);
  search.loadMore();
  search = env.render();
  assert.equal(search.loadingMore, true);
  search.loadMore();
  assert.equal(env.requests.length, 2);
  assert.equal(env.requests[1].payload.offset, 20);
  env.requests[1].reject(new Error('down'));
  await settle();
  search = env.render();
  assert.equal(search.loadMoreFailed, true);
  assert.equal(search.loadMoreShown, true);
  assert.deepEqual(names(search), ['a', 'b']);
  search.loadMore();
  search = env.render();
  assert.equal(search.loadMoreFailed, false);
  env.requests[2].resolve({ members: [person(2, 'b'), person(3, 'c')], nextOffset: null });
  await settle();
  search = env.render();
  assert.deepEqual(names(search), ['a', 'b', 'c']);
  assert.equal(search.loadMoreShown, false);
});

test('a page for old text never lands in the new results', async () => {
  const env = setup();
  env.type('s'); env.tick();
  env.requests[0].resolve({ members: [person(1, 'a')], nextOffset: 20 });
  await settle();
  env.render().loadMore();
  env.type('st'); env.tick();
  assert.equal(env.requests[1].payload.signal.aborted, true);
  env.requests[1].resolve({ members: [person(5, 'old')], nextOffset: null });
  env.requests[2].resolve({ members: [person(6, 'new')], nextOffset: null });
  await settle();
  assert.deepEqual(names(env.render()), ['new']);
});

test('a failed search keeps the loaded matches and Try again asks again', async () => {
  const env = setup();
  env.type('moon'); env.tick();
  env.requests[0].resolve({ error: 'what' });
  await settle();
  let search = env.render();
  assert.equal(search.failed, true);
  assert.deepEqual(names(search), ['HalfMoon']);
  search.retry();
  search = env.render();
  assert.equal(search.failed, false);
  assert.equal(search.searching, true);
  env.tick();
  // a server from before ranked pages answers with a plain array
  env.requests[1].resolve([person(9, 'moon')]);
  await settle();
  search = env.render();
  assert.deepEqual(names(search), ['moon']);
  assert.equal(search.loadMoreShown, false);
});

test('the request encodes the text and old callers still ask for the plain array', () => {
  const root = path.resolve(__dirname, '..');
  const chat = readFileSync(path.join(root, 'src/contexts/requestHelpers/chat.ts'), 'utf8');
  const template = chat.match(/`(\$\{URL\}\/chat\/search\/members[\s\S]*?&offset=\$\{offset\}`\s*\})`/)[0];
  const url = (searchText, offset) => new URL(new Function(
    'URL', 'searchText', 'channelId', 'offset', `return ${template}`
  )('https://api.test', searchText, 7, offset));
  assert.equal(url('a&channelId=9 #50%').searchParams.get('text'), 'a&channelId=9 #50%');
  assert.equal(url('a&channelId=9').searchParams.get('channelId'), '7');
  assert.equal(url('별사탕', 20).searchParams.get('text'), '별사탕');
  assert.equal(url('별사탕', 20).searchParams.get('offset'), '20');
  assert.equal(url('별사탕').searchParams.has('offset'), false);
  // This caller used to encode for itself; twice would search for "%EB...".
  const summons = readFileSync(path.join(root, 'src/containers/Chat/FirestarMarket/Summons.tsx'), 'utf8');
  assert.doesNotMatch(summons, /encodeURIComponent\(query\)/);
});

test('names open by keyboard only where a list asks for it', () => {
  const calls = [];
  let shown = false, last;
  const runtime = driver();
  const UsernameText = compile('src/components/Texts/UsernameText.tsx', {
    react: runtime.hooks,
    '@emotion/css': { css },
    '~/constants/css': { Color: new Proxy({}, { get: () => () => '#000' }) },
    '~/components/UserPopup/useUserPopupTrigger': options => ({
      triggerRef: { current: { querySelector: () => ({ focus: () => calls.push('focus') }) } },
      shown, popup: (last = options) && null,
      onClick: () => calls.push('open'),
      hide: () => calls.push('hide')
    })
  }).default;
  const render = props => runtime.render(() => UsernameText({ user: { id: 2, username: 'Mina' }, ...props }));
  const key = value => ({ key: value, preventDefault() {}, stopPropagation() {} });
  const name = tree => find(tree, node => node.props?.style?.cursor === 'pointer');

  const plain = render({});
  assert.equal(name(plain).props.tabIndex, undefined);
  assert.equal(name(plain).props.role, undefined);
  assert.equal(plain.props.onKeyDown, undefined);

  const tree = render({ keyboardAccessible: true });
  assert.equal(name(tree).props.role, 'button');
  assert.equal(name(tree).props.tabIndex, 0);
  name(tree).props.onKeyDown(key('a'));
  assert.deepEqual(calls, []);
  name(tree).props.onKeyDown(key('Enter'));
  name(tree).props.onKeyDown(key(' '));
  assert.deepEqual(calls, ['open', 'open']);
  render({ keyboardAccessible: true });
  assert.equal(last.popupProps.focusOnOpen, true);
  last.onShownChange(false);
  render({ keyboardAccessible: true });
  assert.equal(last.popupProps.focusOnOpen, false);
  shown = true;
  render({ keyboardAccessible: true }).props.onKeyDown(key('Escape'));
  assert.deepEqual(calls.slice(2), ['hide', 'focus']);
});
