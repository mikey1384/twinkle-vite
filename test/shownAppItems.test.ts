import assert from 'node:assert/strict';
import test from 'node:test';
import { createShownAppItems } from '../src/containers/Build/PreviewPanel/helpers/shownAppItems';

const CDN = 'https://d3jvoamd2k4p0s.cloudfront.net/attachments/build-runtime/';
const ME = 1;
const entry = (id: number, data: any, extra: any = {}) => ({ id, userId: 42, username: 'maple', data, createdAt: id, ...extra });
function shown(entries: any[], topicName = 'wall') {
  const list = createShownAppItems();
  list.record({ type: 'shared-db:get-entries', payload: { topicName }, response: { entries }, buildId: 363 });
  return list;
}

test('entries become rows with their words, picture and what to send', () => {
  const { items } = shown([
    entry(1, { title: 'Bridge', text: 'needs two people', x: 3 }),
    entry(2, { origPath: '363/42/9/selfie.png', w: 4 }),
    entry(3, { said: 'an odd field name' })
  ]).list(ME);
  assert.deepEqual(items.map((item) => [item.noun, item.text, item.image]), [
    ['post', 'an odd field name', undefined],
    ['picture', '', `${CDN}363/42/9/selfie.png`],
    ['post', 'Bridge\nneeds two people', undefined]
  ]);
  assert.deepEqual(items[2].target, { source: 'entry', entryId: 1, kind: 'post', titleField: 'title', textField: 'text', imageField: undefined });
  assert.equal(shown([entry(1, { text: 'first!' })], 'photo-comments').list(ME).items[0].noun, 'comment');
});

test('only pictures this app uploaded are shown', () => {
  for (const value of ['https://evil.test/a.png', '999/42/9/a.png', `${CDN}999/a.png`, '363/../999/a.png', `${CDN}363/notes.txt`]) {
    assert.equal(shown([entry(1, { text: 'hi', pic: value })]).list(ME).items[0].image, undefined, value);
  }
});

test('the player’s own things are left out; people are listed once, with why', () => {
  const list = shown([
    entry(1, { text: 'one' }),
    entry(2, { text: 'two' }),
    entry(3, { score: 9 }),
    entry(4, { text: 'mine' }, { userId: ME, username: 'me' }),
    entry(5, { score: 1 }, { userId: 7, username: 'pat~363' }),
    entry(6, { text: 'claimed' }, { claimedByUserId: 8 })
  ]);
  const { items, people } = list.list(ME);
  // a claimed entry is its claimer's: the name on it is someone else's
  assert.deepEqual(items.map((item) => [item.key, item.username]), [['entry:6', ''], ['entry:2', 'maple'], ['entry:1', 'maple']]);
  assert.deepEqual(people.map((p) => [p.username, p.item.key, p.alsoEntryIds, p.counts]), [
    ['pat', 'entry:5', [], []],
    ['maple', 'entry:2', [1], [['post', 2]]]
  ]);
});

test('app chat and Twinkle World chat, live messages and removals', () => {
  const list = createShownAppItems();
  const message = { id: 9, roomKey: 'ocean', userId: 42, username: 'maple', role: 'user', text: 'quit', createdAt: 50 };
  list.record({ type: 'chat:list-messages', payload: {}, response: { messages: [message, { ...message, id: 8, userId: null }] }, buildId: 363 });
  list.recordChatEvent({ type: 'message.created', message: { ...message, id: 10, text: 'lol' } });
  list.record({
    type: 'minecraft:chat',
    payload: {},
    response: { events: [
      { seq: 3, at: '1970-01-01T00:01:40.000Z', kind: 'chat', name: 'Steve', text: 'hey', userId: null },
      { seq: 4, at: '1970-01-01T00:01:41.000Z', kind: 'join', name: 'Steve', text: '', userId: null }
    ] },
    buildId: 363
  });
  assert.deepEqual(list.list(ME).items.map((item) => item.target), [
    { source: 'minecraft', seq: 3, at: '1970-01-01T00:01:40.000Z' },
    { source: 'app', roomKey: 'ocean', messageId: 10 },
    { source: 'app', roomKey: 'ocean', messageId: 9 }
  ]);
  // someone without a Twinkle account can't be reported as a person
  assert.deepEqual(list.list(ME).people.map((p) => p.userId), [42]);
  list.recordChatEvent({ type: 'message.deleted', messageId: 10 });
  assert.equal(list.list(ME).items.length, 2);
  list.clear();
  assert.equal(list.list(ME).items.length, 0);
});

test('odd answers never break the app’s own request, and the list stays small', () => {
  const list = createShownAppItems();
  for (const response of [null, undefined, 'x', { entries: 'x' }, { entries: [null, 1, { id: 1 }, { id: 1, userId: 2, data: null }] }, { entries: [{ get id() { throw new Error('no'); } }] }]) {
    list.record({ type: 'shared-db:get-entries', payload: null, response, buildId: 363 });
  }
  list.recordChatEvent(null);
  list.record({ type: 'private-db:get', payload: {}, response: { entries: [entry(1, { text: 'private' })] }, buildId: 363 });
  assert.equal(list.list(ME).items.length, 0);
  list.record({ type: 'shared-db:query-entries', payload: {}, response: { entries: Array.from({ length: 900 }, (_, i) => entry(i + 1, { text: `post ${i}` })) }, buildId: 363 });
  assert.equal(list.list(ME).items.length, 300);
});
