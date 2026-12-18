const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const React = require('react');
const { transformSync } = require('esbuild');

const repoRoot = path.resolve(__dirname, '..');

function loadTsx(relPath, deps, globals = {}) {
  const source = readFileSync(path.join(repoRoot, relPath), 'utf8');
  const { code } = transformSync(source, {
    loader: 'tsx',
    format: 'cjs',
    jsx: 'transform'
  });
  const mod = { exports: {} };
  const fn = new Function(
    'require',
    'module',
    'exports',
    'document',
    'window',
    'navigator',
    code
  );
  fn(
    (name) => {
      if (Object.hasOwn(deps, name)) return deps[name];
      throw new Error(`Unexpected dependency ${name} in ${relPath}`);
    },
    mod,
    mod.exports,
    globals.document,
    globals.window,
    globals.navigator || {}
  );
  return mod.exports;
}

function findElements(node, predicate, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    for (const item of node) findElements(item, predicate, out);
    return out;
  }
  if (predicate(node)) out.push(node);
  if (node.props && 'children' in node.props) {
    findElements(node.props.children, predicate, out);
  }
  return out;
}

function textContent(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textContent).join('');
  if (node && typeof node === 'object' && node.props && 'children' in node.props) {
    return textContent(node.props.children);
  }
  return '';
}

function createHarness(liveApps) {
  const slots = [];
  const refs = [];
  let stateCursor = 0;
  let refCursor = 0;
  const navigated = [];
  const events = [];
  const walkups = [];

  const reactStub = {
    ...React,
    useState(initial) {
      const idx = stateCursor++;
      if (!(idx in slots)) {
        slots[idx] = typeof initial === 'function' ? initial() : initial;
      }
      return [
        slots[idx],
        (next) => {
          slots[idx] = typeof next === 'function' ? next(slots[idx]) : next;
        }
      ];
    },
    useRef(initial) {
      const idx = refCursor++;
      if (!(idx in refs)) refs[idx] = { current: initial };
      return refs[idx];
    },
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
    useEffect() {},
    useLayoutEffect() {},
    useId: () => 'picker-title-id'
  };

  const socialWalkups = loadTsx('src/helpers/socialWalkups.ts', {
    './presenceVisibility': loadTsx('src/helpers/presenceVisibility.ts', {})
  });
  const liveNowHelper = loadTsx('src/helpers/liveNow.ts', {
    './presenceVisibility': loadTsx('src/helpers/presenceVisibility.ts', {}),
    './socialWalkups': socialWalkups
  });

  const portalTarget = { id: 'outer-layer' };
  const fakeDoc = {
    getElementById: (id) => (id === 'outer-layer' ? portalTarget : null),
    body: portalTarget
  };
  const fakeWin = {
    matchMedia: () => ({ matches: false }),
    clearTimeout() {},
    setTimeout: () => 1,
    addEventListener() {},
    removeEventListener() {}
  };

  const pickerDeps = {
    react: reactStub,
    'react-dom': {
      createPortal: (children) => ({ portal: true, props: { children } })
    },
    '@emotion/css': { css: () => 'picker-css' },
    '~/components/Button': function Button(props) {
      return React.createElement('button', props, props.children);
    },
    '~/components/Icon': function Icon() {
      return null;
    },
    '~/components/ProfilePic': function ProfilePic() {
      return null;
    },
    '~/constants/css': {
      Color: new Proxy({}, { get: () => () => '#334155' }),
      mobileMaxWidth: '767px'
    },
    '~/constants/zIndex': { Z_INDEX: { popover: 1000 } },
    '~/helpers/modalStack': {
      modalStack: { getOverlayZIndexAboveModals: (z) => z }
    },
    '~/helpers/hooks': { useOutsideClick() {} },
    '~/helpers/bodyScrollLock': { lockBodyScroll: () => () => {} },
    '~/helpers/socialWalkups': socialWalkups,
    '~/helpers/hooks/useSocialWalkups': { useActiveDirectChallenge: () => null },
    '~/helpers/liveNow': liveNowHelper
  };

  const LiveNowPicker = loadTsx(
    'src/components/Notification/TodayStats/LiveNowPicker.tsx',
    pickerDeps,
    { document: fakeDoc, window: fakeWin }
  ).default;

  const chatStatus = {};
  for (const app of liveApps) {
    for (const m of app.members) {
      chatStatus[m.id] = {
        id: m.id,
        username: m.username,
        profilePicUrl: m.profilePicUrl,
        isOnline: true,
        isAway: false,
        activity: {
          kind: 'app',
          id: app.appId,
          title: app.title,
          thumbnailUrl: app.thumbnailUrl,
          multiplayer: app.multiplayer,
          ...(m.joinable ? { joinable: m.joinable } : {})
        }
      };
    }
  }

  const liveNowDeps = {
    react: reactStub,
    'react-router-dom': {
      useNavigate: () => (to, opts) => navigated.push({ to, opts })
    },
    '@emotion/css': { css: () => 'live-now-css' },
    '~/components/Button': function Button(props) {
      return React.createElement('button', props, props.children);
    },
    '~/components/ProfilePic': function ProfilePic() {
      return null;
    },
    '~/components/UserPopup/useUserPopupTrigger': () => ({
      triggerRef: { current: null },
      shown: false,
      popup: null,
      onMouseEnter() {},
      onMouseLeave() {},
      onClick() {}
    }),
    '~/contexts': {
      useAppContext: (sel) =>
        sel({ requestHelpers: { walkAwayFromMember: async () => undefined } }),
      useChatContext: (sel) => sel({ state: { chatStatus } }),
      useKeyContext: (sel) => sel({ myState: { userId: 7 } })
    },
    '~/constants/css': { Color: new Proxy({}, { get: () => () => '#334155' }) },
    '~/helpers/hiddenPresence': { PRESENCE_HIDDEN_USER_IDS: [] },
    '~/helpers/analytics': {
      trackEvent: (name, payload) => events.push({ name, payload })
    },
    '~/helpers/analyticsActivity': {
      isAnalyticsTabVisible: () => true,
      isAnalyticsUserRecentlyActive: () => true,
      subscribeToAnalyticsForegroundResume: () => () => {}
    },
    '~/helpers/hooks/useBlockedUsers': () => ({ blockedIds: new Set() }),
    '~/helpers/stringHelpers': {
      abbreviateNumber: (n) => String(n),
      addCommasToNumber: (n) => String(n)
    },
    '~/helpers/hooks/useSocialWalkups': {
      matchedLaunchTarget: () => ({}),
      useActiveDirectChallenge: () => null,
      useWalkUp: () => async (args) => {
        walkups.push(args);
      }
    },
    '~/contexts/Toast': { useToast: () => () => {} },
    '~/helpers/socialWalkups': socialWalkups,
    '~/helpers/liveNow': liveNowHelper,
    './LiveNowPicker': { __esModule: true, default: LiveNowPicker }
  };

  const LiveNow = loadTsx(
    'src/components/Notification/TodayStats/LiveNow.tsx',
    liveNowDeps,
    { document: fakeDoc, window: fakeWin }
  ).default;

  function renderLiveNow() {
    stateCursor = 0;
    refCursor = 0;
    return LiveNow({
      apps: liveApps,
      accentColor: '#1d5bb8',
      buttonColor: 'logoBlue'
    });
  }

  function renderPicker(pickerElement) {
    // Render picker in isolated hook slots so it doesn't collide with LiveNow's state.
    const savedState = stateCursor;
    const savedRef = refCursor;
    stateCursor = 1000;
    refCursor = 1000;
    const tree = LiveNowPicker(pickerElement.props);
    stateCursor = savedState;
    refCursor = savedRef;
    return tree;
  }

  return { renderLiveNow, renderPicker, navigated, events, walkups, LiveNowPicker };
}

const roomOpen = {
  state: 'open',
  label: 'Waiting for players',
  mode: 'room',
  dropIn: true
};

const darkCitadel = {
  appId: 3283,
  title: 'Dark Citadel',
  thumbnailUrl: null,
  multiplayer: true,
  count: 2,
  members: [
    { id: 11, username: 'KenGo', profilePicUrl: '', joinable: roomOpen },
    { id: 12, username: 'ana', profilePicUrl: '', joinable: roomOpen }
  ],
  joinable: 2,
  choices: [
    { id: 11, username: 'KenGo', profilePicUrl: '', joinable: roomOpen },
    { id: 12, username: 'ana', profilePicUrl: '', joinable: roomOpen }
  ]
};

const amongUs = {
  appId: 2809,
  title: 'Among Us',
  thumbnailUrl: null,
  multiplayer: true,
  count: 1,
  members: [{ id: 14, username: 'dew', profilePicUrl: '', joinable: roomOpen }],
  joinable: 1,
  choices: [{ id: 14, username: 'dew', profilePicUrl: '', joinable: roomOpen }]
};

test('tapping the app row opens /app/:buildId directly while Join opens Which room? with a direct-open footer', () => {
  const h = createHarness([darkCitadel, amongUs]);
  const tree = h.renderLiveNow();

  const rows = findElements(tree, (el) => el.type === 'li');
  assert.equal(rows.length, 2);

  // 1. Tapping the multi-room app row (outside Join) opens /app/3283 directly.
  rows[0].props.onClick();
  assert.deepEqual(h.navigated, [{ to: '/app/3283', opts: undefined }]);
  assert.deepEqual(h.walkups, []);
  assert.deepEqual(h.events, [
    { name: 'live_now_tap', payload: { target: 'app', app_id: 3283 } },
    {
      name: 'live_now_join',
      payload: {
        app_id: 3283,
        people: 2,
        multiplayer: true,
        position: 1,
        action: 'open'
      }
    }
  ]);

  // Picker was NOT opened.
  const afterAppTap = h.renderLiveNow();
  assert.equal(
    findElements(afterAppTap, (el) => el.type === h.LiveNowPicker).length,
    0
  );

  // 2. Tapping the single-room app row also opens /app/2809 directly without joining.
  h.navigated.length = 0;
  h.events.length = 0;
  rows[1].props.onClick();
  assert.deepEqual(h.navigated, [{ to: '/app/2809', opts: undefined }]);
  assert.deepEqual(h.walkups, []);
  assert.equal(h.events[0].payload.target, 'app');
  assert.equal(h.events[1].payload.action, 'open');

  // 3. Tapping the Join button on the multi-room app opens "Which room?" picker.
  h.navigated.length = 0;
  h.events.length = 0;
  const rowButtons = findElements(
    afterAppTap,
    (el) => typeof el.type === 'function' && el.type.name === 'LiveNowRowButton'
  );
  assert.equal(rowButtons.length, 2);
  rowButtons[0].props.onJoin();
  assert.deepEqual(h.navigated, []);
  assert.deepEqual(h.walkups, []);
  assert.deepEqual(h.events, [
    { name: 'live_now_tap', payload: { target: 'join', app_id: 3283 } },
    {
      name: 'live_now_picker_shown',
      payload: { app_id: 3283, verb: 'join', people: 2 }
    }
  ]);

  const withPicker = h.renderLiveNow();
  const pickerEls = findElements(withPicker, (el) => el.type === h.LiveNowPicker);
  assert.equal(pickerEls.length, 1);
  assert.equal(pickerEls[0].props.verb, 'join');
  assert.equal(typeof pickerEls[0].props.onOpenApp, 'function');

  // 4. Inside "Which room?", verify heading and direct-open footer button, and tap it.
  const pickerTree = h.renderPicker(pickerEls[0]);
  const headings = findElements(pickerTree, (el) => el.type === 'h2');
  assert.equal(textContent(headings[0]), 'Which room?');

  const openButtons = findElements(
    pickerTree,
    (el) => el.type === 'button' && el.props.className === 'live-picker-open'
  );
  assert.equal(openButtons.length, 1);
  assert.match(textContent(openButtons[0]), /Open Dark Citadel/);

  h.events.length = 0;
  openButtons[0].props.onClick();
  assert.deepEqual(h.navigated, [{ to: '/app/3283', opts: undefined }]);
  assert.deepEqual(h.walkups, []);
  assert.deepEqual(h.events, [
    {
      name: 'live_now_picker_choose',
      payload: { app_id: 3283, verb: 'open', people: 2 }
    },
    {
      name: 'live_now_join',
      payload: {
        app_id: 3283,
        people: 2,
        multiplayer: true,
        position: 1,
        action: 'open'
      }
    }
  ]);

  // Picker closed cleanly after direct open.
  const afterPickerOpen = h.renderLiveNow();
  assert.equal(
    findElements(afterPickerOpen, (el) => el.type === h.LiveNowPicker).length,
    0
  );

  // 5. Tapping the Join button on a 1-room app still walks up directly.
  h.events.length = 0;
  const buttonsAfter = findElements(
    afterPickerOpen,
    (el) => typeof el.type === 'function' && el.type.name === 'LiveNowRowButton'
  );
  buttonsAfter[1].props.onJoin();
  assert.equal(h.walkups.length, 1);
  assert.equal(h.walkups[0].buildId, 2809);
  assert.equal(h.walkups[0].host.id, 14);
  assert.equal(h.walkups[0].verb, 'join');
});

test('LiveNowPicker footer uses zero gradients and guards hover with pointer: fine', () => {
  const pickerSource = readFileSync(
    path.join(repoRoot, 'src/components/Notification/TodayStats/LiveNowPicker.tsx'),
    'utf8'
  );
  assert.doesNotMatch(pickerSource, /gradient\(/i);
  assert.match(
    pickerSource,
    /@media \(hover: hover\) and \(pointer: fine\)\s*\{\s*\.live-picker-open:hover\s*\{/
  );
});
