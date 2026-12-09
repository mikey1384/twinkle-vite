const { assert, test, compile, driver, find, nodes, css } = require('./helpers/chatDialogHarness.cjs');
const { renderToStaticMarkup } = require('react-dom/server');

function fixture(state = {}) {
  const ui = driver();
  const Badge = compile('src/components/WritingProvenanceBadge.tsx', {
    react: ui.hooks,
    '~/contexts': { useContentContext: select => select({state}) },
    '@emotion/css': { css: () => 'metadata' }
  }).default;
  return (fields) => ui.render(() => Badge(fields));
}

test('only substantial active typing displays a duration on original writing', () => {
  const render = fixture();
  assert.equal(render({}), null);
  assert.equal(render({ typingDurationSec: 4, isAiPolished: 0, isCopyPasted: 0 }), null);
  assert.match(renderToStaticMarkup(render({ typingDurationSec: 28 })), /Typed in 28s/);
  assert.match(renderToStaticMarkup(render({ typingDurationSec: 102 })), /Typed in 1m 42s/);
  const pasted = renderToStaticMarkup(render({ typingDurationSec: 102, isCopyPasted: 1 }));
  assert.match(pasted, /Pasted/);
  assert.doesNotMatch(pasted, /Typed in/);
});

test('polish disclosure toggles the original draft as plain text', () => {
  const render = fixture();
  const fields = { isAiPolished: true, isCopyPasted: true, originalContent: '<b>첫 번째 초안</b>' };
  for (const expanded of [false, true, false]) {
    const tree = render(fields);
    const button = find(tree, node => node.type === 'button');
    const draft = find(tree, node => node.type === 'p');
    assert.equal(button.props['aria-expanded'], expanded);
    assert.equal(button.props['aria-controls'], draft.props.id);
    assert.equal(draft.props.hidden, !expanded);
    assert.match(renderToStaticMarkup(tree), /&lt;b&gt;첫 번째 초안&lt;\/b&gt;/);
    button.props.onClick({ stopPropagation() {} });
  }
  assert.equal(nodes(render({ isAiPolished: true }), node => node.type === 'button').length, 0);
});

test('a draft removal closes an expanded badge even on an older subject card', () => {
  const state = {};
  const render = fixture(state);
  const fields = { contentType: 'subject', contentId: 11, isAiPolished: true, originalContent: 'remove this' };
  find(render(fields), node => node.type === 'button').props.onClick({stopPropagation() {}});
  assert.equal(find(render(fields), node => node.type === 'p').props.hidden, false);
  state.subject11 = {originalContent: null};
  const updated = renderToStaticMarkup(render(fields));
  assert.match(updated, /AI-polished/);
  assert.doesNotMatch(updated, /Original draft|remove this|button/);
});

test('editing a comment patches its canonical entry and each embedded copy', () => {
  const original = {id: 7, content: 'old', originalContent: 'removed draft'};
  let state = {
    video7: {contentType:'video',contentId:7,content:'video',comments:[original],
      targetObj:{comment:original},subjects:[{id:9,comments:[{id:8,replies:[original]}]}]}
  };
  const live = {getLiveObservedAt: () => 9};
  const reduce = compile('src/contexts/Content/reducer.ts', {
    '~/constants/defaultValues': {defaultContentState:{comments:[],subjects:[]}},
    uuid:{}, './idListHelpers':{}, '~/helpers/liveComments':live,
    '~/helpers/contentPageSeed':{}, './spoilerState':{}
  }).default;
  const actions = compile('src/contexts/Content/actions.ts', {
    '~/helpers/liveComments':live,'~/helpers/rewardLevelRevision':{},
    '~/helpers/contentPermissions':{}
  }).default(action => { state=reduce(state,action); });
  actions.onEditComment({commentId:7,editedComment:'new'});
  const video = state.video7;
  for (const copy of [state.comment7,video.comments[0],video.targetObj.comment,video.subjects[0].comments[0].replies[0]]) {
    assert.equal(copy.originalContent,null);
    assert.equal(copy.content,'new');
  }
  assert.equal(state.comment7.liveObservedAt,9);
  assert.equal(video.content,'video');
});

test('recommendation notifications show the stored award above the target and note', () => {
  const ui = driver();
  const leaf = () => null;
  const RewardItem = compile('src/components/Notification/MainFeeds/RewardItem/index.tsx', {
    react: ui.hooks,
    '~/helpers/timeStampHelpers': { timeSince: () => 'just now' },
    '../../Styles': { notiFeedListItem: '' },
    './RewardText': leaf,
    './RewardRecommendationResponse': leaf,
    '~/components/Icon': leaf,
    '~/components/SubjectPrestigeBadge': leaf,
    '~/helpers/profileGalleryPicture': {},
    '~/components/ContentLink': leaf,
    '@emotion/css': { css },
    '~/constants/css': { Color: { darkerGray: () => '#333' } },
    '~/helpers/stringHelpers': { addCommasToNumber: n => n.toLocaleString('en-US') },
    '../../notificationLabels': { getNotificationContentTypeLabel: () => 'subject' },
    'react-router-dom': { Link: leaf },
    '~/helpers/rewardRoyalties': compile('src/helpers/rewardRoyalties.ts', {})
  }).default;
  const render = xpAwarded => renderToStaticMarkup(RewardItem({
    reward: { source: 'recommendation', contentType: 'subject', contentId: 4, reason: 'Thoughtful note', xpAwarded }
  }));
  assert.match(render(50000), /\+50,000 XP[\s\S]*recommended your[\s\S]*Thoughtful note/);
  assert.doesNotMatch(render(0), /\+[^<]+ XP/);
});

test('subject edits survive older hydration and a later request can refresh the subject', () => {
  let state = {};
  let now = 20;
  const live = { getLiveObservedAt: () => now };
  const reduce = compile('src/contexts/Content/reducer.ts', {
    '~/constants/defaultValues': { defaultContentState: {} },
    uuid: {}, './idListHelpers': {}, '~/helpers/liveComments': live,
    '~/helpers/contentPageSeed': {}, './spoilerState': {}
  }).default;
  const actions = compile('src/contexts/Content/actions.ts', {
    '~/helpers/liveComments': live,
    '~/helpers/rewardLevelRevision': { reconcileHydratedRewardLevels: ({ data }) => data },
    '~/helpers/contentPermissions': {}
  }).default(action => { state = reduce(state, action); });
  const target = { contentType: 'subject', contentId: 7 };
  const old = { title: 'old', description: 'old', content: 'old', isAiPolished: true, originalContent: 'removed' };
  const edited = { title: 'new', description: '', content: 'new', isAiPolished: false, originalContent: null };

  actions.onEditContent({ ...target, data: { originalContent: null } });
  actions.onInitContent({ ...target, ...old, requestStartedAt: 10 });
  assert.equal(state.subject7.originalContent, null);
  assert.equal(state.subject7.title, 'old');

  now = 30;
  actions.onEditSubject({ subjectId: 7, editedSubject: edited });
  for (const requestStartedAt of [25, undefined]) {
    actions.onInitContent({ ...target, ...old, viewCount: 9, requestStartedAt });
    for (const [field, value] of Object.entries(edited)) assert.equal(state.subject7[field], value);
    assert.equal(state.subject7.liveObservedAt, 30);
    assert.equal(state.subject7.viewCount, 9);
  }
  actions.onInitContent({ ...target, title: 'later', requestStartedAt: 40 });
  assert.equal(state.subject7.title, 'later');
  assert.equal(state.subject7.liveObservedAt, 40);
});
