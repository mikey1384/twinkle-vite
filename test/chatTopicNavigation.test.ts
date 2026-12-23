import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getHeaderTopicId,
  getTopicNavigation
} from '../src/containers/Chat/LeftMenu/helpers/topicNavigation';

test('empty and unloaded topics do not reserve a second navigation column', () => {
  for (const options of [
    {},
    { topicObj: null, pinnedTopicIds: null },
    { topicObj: { null: { content: 'Main chat' } } },
    { featuredTopicId: 99, pinnedTopicIds: [98], lastTopicId: 97, topicObj: {} }
  ]) {
    assert.equal(getTopicNavigation(options).isVisible, false);
  }
});

test('featured, pinned, recent and additional topics preserve their canonical order', () => {
  const topics = {
    1: { id: 1, content: 'Featured' },
    2: { id: 2, content: 'Second pin' },
    3: { id: 3, content: 'First pin' },
    4: { id: 4, content: 'Recent' },
    5: { id: 5, content: 'Other' }
  };
  const result = getTopicNavigation({
    featuredTopicId: 1, pinnedTopicIds: [3, 1, 99, 2], lastTopicId: 4, topicObj: topics
  });
  assert.equal(result.featuredTopic, topics[1]);
  assert.deepEqual(result.pinnedTopics, [topics[3], topics[2]]);
  assert.equal(result.lastTopic, topics[4]);
  assert.deepEqual(result.additionalTopics, [topics[5]]);
  assert.equal(result.isVisible, true);
});

test('recent topics already featured or pinned are not repeated', () => {
  const topicObj = { 1: { id: 1, content: 'Featured' }, 2: { id: 2, content: 'Pinned' } };
  for (const lastTopicId of [1, 2]) {
    const result = getTopicNavigation({ featuredTopicId: 1, pinnedTopicIds: [2], lastTopicId, topicObj });
    assert.equal(result.lastTopic, null);
  }
});

test('DM fallback ignores the main-chat placeholder and preserves subject IDs', () => {
  const topic = { id: 8, subjectId: 18, content: 'Latest topic' };
  const result = getTopicNavigation({
    featuredTopicId: null,
    pinnedTopicIds: [18],
    topicObj: { 18: topic, null: { content: 'Main chat' } }
  });
  assert.equal(result.featuredTopic, topic);
  assert.equal(result.appliedFeaturedTopicId, 18);
  assert.deepEqual(result.pinnedTopics, []);
});

test('an unused Welcome! topic is not listed until it is used or open', () => {
  const welcome = { id: 1, content: 'Welcome!', hasMessages: false };
  const named = { id: 2, content: 'Named but empty', hasMessages: false };
  const nav = (topic: any, x = {}) => getTopicNavigation({
    featuredTopicId: 1, pinnedTopicIds: [1, 2], lastTopicId: 1,
    topicObj: { 1: topic, 2: named }, ...x
  });
  const hidden = nav(welcome);
  assert.equal(hidden.featuredTopic, null);
  assert.equal(hidden.lastTopic, null);
  assert.deepEqual(hidden.pinnedTopics, [named]);
  assert.deepEqual(hidden.additionalTopics, []);
  assert.equal(hidden.hasUnlistedTopic, true);
  for (const shown of [
    nav({ ...welcome, hasMessages: true }),
    nav({ ...welcome, messageIds: [9] }),
    nav({ ...welcome, hasMessages: undefined }),
    nav(welcome, { openTopicId: 1 })
  ]) {
    assert.equal(shown.featuredTopic?.id, 1);
    assert.equal(shown.hasUnlistedTopic, false);
  }
});

test('a Lumine team chat hides Welcome! even before the server says it is unused', () => {
  const topicObj = { 1: { id: 1, content: 'Welcome!' } };
  assert.equal(getTopicNavigation({ featuredTopicId: 1, topicObj, isTeamChat: true }).isVisible, false);
  assert.equal(getTopicNavigation({
    featuredTopicId: 1, isTeamChat: true, topicObj: { 1: { ...topicObj[1], hasMessages: true } }
  }).isVisible, true);
});

test('the topic bar skips an unused Welcome! topic', () => {
  const topicObj = {
    1: { id: 1, content: 'Welcome!', hasMessages: false },
    2: { id: 2, content: 'Boss ideas' }
  };
  assert.equal(getHeaderTopicId({ featuredTopicId: 1, topicObj }), 0);
  assert.equal(getHeaderTopicId({ featuredTopicId: 2, lastTopicId: 1, topicObj }), 2);
  assert.equal(getHeaderTopicId({ selectedTab: 'topic', selectedTopicId: 1, topicObj }), 1);
});

test('used topics stay in the menu when the featured one is an unused Welcome!', () => {
  const topicObj = {
    1: { id: 1, content: 'Welcome!', hasMessages: false },
    2: { id: 2, content: 'Boss ideas' },
    3: { id: 3, content: 'New music' },
    undefined: { messageIds: [5] }
  };
  for (const isTeamChat of [false, true]) {
    const nav = getTopicNavigation({ featuredTopicId: 1, isTeamChat, topicObj });
    assert.equal(nav.isVisible, true);
    assert.equal(nav.lastTopic?.id, 3);
    assert.deepEqual(nav.additionalTopics.map(({ id }: any) => id), [2]);
  }
});

test('an entry without a title never becomes a menu row', () => {
  for (const key of ['undefined', '0']) {
    const nav = getTopicNavigation({ isTeamChat: true, topicObj: { [key]: { messageIds: [5] } } });
    assert.equal(nav.isVisible, false);
    assert.deepEqual(nav.additionalTopics, []);
  }
});
