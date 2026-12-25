const harness = require('./helpers/chatDialogHarness.cjs');
const { bundle, loadStatus, recommendationNotes } = require('./helpers/recommendationStatus.cjs');

const { assert, driver, test } = harness;
const { withLegacyRewards } = bundle('helpers/legacyRewardRecommendations.ts');
const { readShownNote } = recommendationNotes;
const reward = (rewarderId, rewardComment, timeStamp = 10) => ({
  rewarderId, rewarderUsername: `user${rewarderId}`, rewarderProfilePicUrl: '/p.png', rewardComment, rewardAmount: 3, timeStamp
});

test('a post with no old rewards keeps the very same rows', () => {
  const rows = [{ userId: 2 }];
  assert.equal(withLegacyRewards(rows, [], 1), rows);
  assert.equal(withLegacyRewards(rows, undefined, 1), rows);
});

test('a rewarder who also recommended stays one row, keeps the boost and gains the old note', () => {
  const rows = [{ id: 5, userId: 2, username: 'user2', weight: 5 }];
  const shown = withLegacyRewards(rows, [reward(2, 'Fantastic!'), reward(3, null)], 1);
  assert.equal(shown.length, 2);
  assert.deepEqual(shown[0], { ...rows[0], legacyNote: 'Fantastic!' });
  assert.equal(rows[0].legacyNote, undefined);
  assert.equal(shown[1].isLegacyReward, true);
});

test('several notes from one person are all kept in one row', () => {
  const shown = withLegacyRewards([], [reward(2, 'One'), reward(2, ''), reward(2, 'Two')], 1);
  assert.equal(shown.length, 1);
  assert.equal(readShownNote(shown[0]), 'One\nTwo');
});

test('the viewer sees their own reward only when they wrote a note', () => {
  assert.equal(withLegacyRewards([], [reward(1, '')], 1).length, 0);
  assert.equal(withLegacyRewards([], [reward(1, 'Mine')], 1).length, 1);
});

test('a recommendation note wins over an old one, and a promoted note never shows twice', () => {
  assert.equal(readShownNote({ reason: 'New', legacyNote: 'Old' }), 'New');
  assert.equal(readShownNote({ reason: ' ', legacyNote: 'Old' }), 'Old');
  assert.equal(readShownNote({ reason: 'In thread', promotedCommentId: 9 }), '');
  assert.equal(readShownNote({ reason: 'In thread', promotedCommentId: 9, legacyNote: 'Old' }), 'Old');
});

function render(recommendations, rewards, props = {}, userId = 1) {
  const view = driver();
  const Status = loadStatus(view, undefined, undefined, { userId });
  return view.render(() => Status({ contentId: 1, contentType: 'comment', uploaderId: 50, recommendations, rewards, allowNoteEdit: true, ...props }));
}

function draw(...args) {
  const tree = render(...args);
  const out = [];
  (function walk(node) {
    if (node === null || node === undefined || typeof node === 'boolean') return;
    if (Array.isArray(node)) return node.forEach(walk);
    if (typeof node !== 'object') return out.push(String(node));
    if (node.props?.text) out.push(node.props.text);
    walk(node.props?.children);
  })(tree);
  return out.join('').replace(/\s+/g, ' ');
}

test('the strip names old rewarders and shows their notes', () => {
  const text = draw([], [reward(2, 'Fantastic Wyatt!'), reward(3, null)]);
  assert.match(text, /Recommended by/);
  assert.match(text, /user2/);
  assert.match(text, /user3/);
  assert.match(text, /Fantastic Wyatt!/);
  assert.doesNotMatch(text, /rewarded|Twinkle/);
});

test('my old note shows as mine but offers no editing until I really recommend', () => {
  const legacyOnly = draw([], [reward(1, 'My words')]);
  assert.match(legacyOnly, /Your note/);
  assert.match(legacyOnly, /My words/);
  assert.doesNotMatch(legacyOnly, /Add note|Edit note/);
  const both = draw([{ id: 3, userId: 1, username: 'user1' }], [reward(1, 'My words')]);
  assert.match(both, /Add note/);
  assert.match(both, /My words/);
});

test('old rewards never add to the recommendation weight', () => {
  const boosted = { id: 3, userId: 9, username: 'boosted', weight: 5 };
  const rewards = [reward(2, null), reward(3, null)];
  assert.match(draw([boosted], rewards), /5×/);
  assert.doesNotMatch(draw([boosted], rewards), /7×/);
  assert.doesNotMatch(draw([], rewards), /×/);
});

test('an old reward does not replace that friend\'s newer pick', () => {
  const text = draw([], [reward(2, null)], { friendPick: { userId: 2, username: 'user2', reason: 'Great explanation!' } });
  assert.match(text, /Friend pick from user2/);
  assert.match(text, /Great explanation!/);
});

test('an author reply to a promoted note is not pinned under the older reward note', () => {
  const row = { id: 4, userId: 2, username: 'user2', reason: 'In thread', promotedCommentId: 9, authorReply: 'Thanks for that' };
  const json = JSON.stringify(render([row], [reward(2, 'Older note')]), (key, value) => typeof value === 'function' ? value.name : value);
  assert.match(json, /Older note/);
  assert.doesNotMatch(json, /Thanks for that/);
  const blank = JSON.stringify(render([{ ...row, reason: '', promotedCommentId: null }], [reward(2, 'Older note')]), (key, value) => typeof value === 'function' ? value.name : value);
  assert.match(blank, /Older note/);
  assert.doesNotMatch(blank, /Thanks for that/);
  const own = JSON.stringify(render([{ ...row, promotedCommentId: null }], []), (key, value) => typeof value === 'function' ? value.name : value);
  assert.match(own, /Thanks for that/);
});

test('my private note tells me when my older note is still public', () => {
  const row = { id: 4, userId: 1, username: 'user1', reason: '', isNotePrivate: true, privateReason: 'Secret' };
  const text = draw([row], [reward(1, 'Older note')]);
  assert.match(text, /Your older note on this post/);
  assert.match(text, /Older note/);
  assert.doesNotMatch(text, /Nothing shown publicly/);
  assert.match(draw([row], []), /Nothing shown publicly/);
});
