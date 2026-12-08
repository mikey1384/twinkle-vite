const { assert, test, compile, driver, find, nodes, css } = require('./helpers/chatDialogHarness.cjs');
const { renderToStaticMarkup } = require('react-dom/server');

function fixture() {
  const ui = driver();
  const Badge = compile('src/components/WritingProvenanceBadge.tsx', {
    react: ui.hooks,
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

test('recommendation notifications show the stored award above the target and note', () => {
  const ui = driver();
  const leaf = () => null;
  const RewardItem = compile('src/components/Notification/MainFeeds/RewardItem/index.tsx', {
    react: ui.hooks,
    '~/helpers/timeStampHelpers': { timeSince: () => 'just now' },
    '../../Styles': { notiFeedListItem: '' },
    './RewardText': leaf,
    '~/helpers/profileGalleryPicture': {},
    '~/components/ContentLink': leaf,
    '@emotion/css': { css },
    '~/constants/css': { Color: { darkerGray: () => '#333' } },
    '~/helpers/stringHelpers': { addCommasToNumber: n => n.toLocaleString('en-US') },
    '../../notificationLabels': { getNotificationContentTypeLabel: () => 'subject' }
  }).default;
  const render = xpAwarded => renderToStaticMarkup(RewardItem({
    reward: { source: 'recommendation', contentType: 'subject', contentId: 4, reason: 'Thoughtful note', xpAwarded }
  }));
  assert.match(render(50000), /\+50,000 XP[\s\S]*recommended your[\s\S]*Thoughtful note/);
  assert.doesNotMatch(render(0), /\+[^<]+ XP/);
});
