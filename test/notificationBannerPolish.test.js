import harness from './helpers/chatDialogHarness.cjs';

const { assert, compile, css, driver, find, test } = harness;

test('news cards keep relative timestamps for older items', () => {
  const view = driver();
  const deps = {
    react: view.hooks,
    '@emotion/css': { css },
    '~/constants/css': { Color: { gray: () => 'gray' } }
  };
  const NotiItem = compile('src/components/Notification/MainFeeds/NotiItem/index.tsx', {
    ...deps,
    '../../Styles': compile('src/components/Notification/Styles.tsx', deps),
    'react-router-dom': { useNavigate: () => () => {} },
    '~/components/ErrorBoundary': 'div', './NotiMessage': 'span',
    '~/helpers/timeStampHelpers': { timeSince: () => '2 days ago' },
    '~/components/Texts/UsernameText': 'span', '~/theme/resolveColor': { resolveColorValue: String },
    '~/components/Icon': 'i', './BuildAppNotificationSettingsModal': 'section',
    '~/helpers/analytics': {},
    '~/helpers/promoterAnalyticsLink': compile('src/helpers/promoterAnalyticsLink.ts', {})
  }).default;
  const tree = view.render(() => NotiItem({ notification: {
    id: 5, timeStamp: String(Math.floor(Date.now() / 1000) - 2 * 86400)
  } }));
  assert.equal(find(tree, n => n.type === 'small').props.children, '2 days ago');
  assert.match(find(tree, n => n.type === 'nav').props.className, /border: 1px solid #e2e8f0/);
  view.dispose();
});

test('a status banner keeps its opaque tint while loading and supports keyboard activation', () => {
  const view = driver();
  const Banner = compile('src/components/Banner.tsx', {
    react: view.hooks, '@emotion/css': { css }, '~/components/Icon': 'i',
    '~/constants/css': { Color: { gold: () => '#fc0' } },
    '~/theme/hooks/useRoleColor': { useRoleColor: () => ({ colorKey: 'gold' }) }
  }).default;
  let clicks = 0;
  const render = props => view.render(() => Banner({ children: 'Status', ...props }));
  assert.equal(render({}).props.role, 'status');
  const onClick = () => { clicks++; };
  const button = render({ onClick });
  assert.equal(button.props.tabIndex, 0);
  button.props.onKeyDown({ key: 'Enter', preventDefault() {} });
  assert.equal(clicks, 1);
  const busy = render({ onClick, loading: true });
  assert.equal(busy.props.onClick, undefined);
  assert.match(busy.props.className, /background: color-mix\(in srgb, #fc0 14%, #ffffff\)/);
  assert.match(busy.props.className, /color: #0f172a/);
  assert.doesNotMatch(busy.props.className, /opacity: 0\./);
  assert.ok(find(busy, n => n.props['aria-hidden'] === 'true'));
  view.dispose();
});
