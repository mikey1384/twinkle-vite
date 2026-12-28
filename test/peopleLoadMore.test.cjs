const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { transformSync } = require('esbuild');

const LAST_ONLINE_FILTER_LABEL = 'Last Online';
const RANKING_FILTER_LABEL = 'Ranking';

function loadTsModule(relativePath, dependencies) {
  const source = readFileSync(
    path.resolve(__dirname, '..', relativePath),
    'utf8'
  );
  const mod = { exports: {} };
  const compiled = transformSync(source, {
    loader: relativePath.endsWith('.tsx') ? 'tsx' : 'ts',
    format: 'cjs',
    jsx: 'transform'
  }).code;
  new Function('require', 'module', 'exports', 'console', compiled)(
    (name) => {
      assert.ok(
        Object.hasOwn(dependencies, name),
        `Unexpected dependency in ${relativePath}: ${name}`
      );
      return dependencies[name];
    },
    mod,
    mod.exports,
    { error() {} }
  );
  return mod.exports;
}

function makePage(startId, count, { nullTail = false } = {}) {
  return Array.from({ length: count }, (_, idx) => {
    const id = startId - idx;
    return {
      id,
      username: `member_${id}`,
      lastActive: nullTail ? null : id * 1000,
      twinkleXP: nullTail ? 0 : id * 50
    };
  });
}

function loadUserReducer() {
  const directoryPagination = loadTsModule(
    'src/contexts/User/directoryPagination.ts',
    {}
  );
  return loadTsModule('src/contexts/User/reducer.ts', {
    '../AppContext': { initialMyState: {} },
    '~/constants/defaultValues': {
      achievementTypeToId: {},
      achievementIdToType: {}
    },
    './profileState': {
      applyCanonicalUserProfileStatePatch: () => ({}),
      applyCanonicalUserSettingsPatch: () => ({})
    },
    './directoryPagination': directoryPagination,
    '~/helpers/profileAppearance': {
      reconcileProfileAppearancePatch: (_prev, next) => next
    }
  }).default;
}

function createPeopleFixture(initialUserState = {}) {
  const directoryPagination = loadTsModule(
    'src/contexts/User/directoryPagination.ts',
    {}
  );
  const UserReducer = loadUserReducer();

  let userState = {
    loadMoreButton: false,
    profilesLoaded: false,
    profiles: [],
    orderUsersBy: LAST_ONLINE_FILTER_LABEL,
    searchedProfiles: [],
    searchedProfilesFor: '',
    ...initialUserState
  };

  const slots = [];
  const effects = [];
  const loadUsersRequests = [];
  const appliedCards = [];
  let infiniteScrollArgs = null;
  let cursor = 0;
  let dirty = false;
  let disposed = false;
  let updatesAfterDispose = 0;

  function dispatch(action) {
    if (disposed) updatesAfterDispose += 1;
    userState = UserReducer(userState, action);
    dirty = true;
  }

  const hooks = {
    ...React,
    memo: (fn) => fn,
    useMemo: (fn) => fn(),
    useRef(initial) {
      const index = cursor++;
      slots[index] ??= { current: initial };
      return slots[index];
    },
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) {
        slots[index] = typeof initial === 'function' ? initial() : initial;
      }
      return [
        slots[index],
        (next) => {
          if (disposed) updatesAfterDispose += 1;
          const value =
            typeof next === 'function' ? next(slots[index]) : next;
          if (!Object.is(value, slots[index])) {
            slots[index] = value;
            dirty = true;
          }
        }
      ];
    },
    useEffect(effect, deps) {
      const index = cursor++;
      const previous = slots[index];
      if (
        !previous ||
        !deps ||
        deps.some((value, i) => !Object.is(value, previous.deps[i]))
      ) {
        slots[index] = { deps, cleanup: previous?.cleanup };
        effects.push(() => {
          slots[index].cleanup?.();
          slots[index].cleanup = effect();
        });
      }
    }
  };

  const LoadMoreButton = ({ onClick, loading, label }) =>
    React.createElement(
      'button',
      {
        'data-load-more': '1',
        'data-loading': loading ? 'true' : 'false',
        onClick
      },
      loading ? 'Loading…' : label || 'Load More'
    );
  const Loading = ({ text }) =>
    React.createElement('div', { 'data-loading-spinner': '1' }, text);
  const ProfilePanel = ({ profileId }) =>
    React.createElement(
      'article',
      { 'data-profile-id': String(profileId) },
      `Profile ${profileId}`
    );
  const PeopleFilterBar = ({ orderByText, dropdownLabel, onSetOrderByText }) =>
    React.createElement(
      'button',
      {
        'data-filter-bar': '1',
        onClick: () => onSetOrderByText(dropdownLabel)
      },
      `${orderByText} -> ${dropdownLabel}`
    );

  const appContext = {
    requestHelpers: {
      loadUsers(params) {
        const queryString = directoryPagination.buildLoadUsersQueryString(params);
        return new Promise((resolve, reject) => {
          loadUsersRequests.push({ params, queryString, resolve, reject });
        });
      },
      searchUsers: async () => []
    },
    user: {
      get state() {
        return userState;
      },
      actions: {
        onLoadUsers: (data) => dispatch({ type: 'LOAD_USERS', data }),
        onLoadMoreUsers: (data) => dispatch({ type: 'LOAD_MORE_USERS', data }),
        onSearchUsers: ({ users, searchText }) =>
          dispatch({ type: 'SEARCH_USERS', users, searchText }),
        onSetOrderUsersBy: (label) =>
          dispatch({ type: 'SET_ORDER_USERS_BY', label }),
        onClearUserSearch: () => dispatch({ type: 'CLEAR_USER_SEARCH' })
      }
    }
  };

  const inputContext = {
    state: { userSearchText: '' },
    actions: { onSetSearchText: () => {} }
  };

  const People = loadTsModule('src/containers/Home/People/index.tsx', {
    react: hooks,
    '~/components/Texts/SearchInput': () => null,
    '~/components/ProfilePanel': ProfilePanel,
    '~/components/ProfilePanel/useApplyUserCards': {
      useApplyUserCards: () => (cards) => appliedCards.push(cards)
    },
    '~/components/Buttons/LoadMoreButton': LoadMoreButton,
    '~/components/Loading': Loading,
    './FilterBar': PeopleFilterBar,
    '~/helpers/stringHelpers': {
      stringIsEmpty: (str) => !str || String(str).trim().length === 0
    },
    '@emotion/css': { css: () => 'css-stub' },
    '~/constants/css': { mobileMaxWidth: '767px' },
    '~/contexts': {
      useAppContext: (selector) => selector(appContext),
      useInputContext: (selector) => selector(inputContext),
      useKeyContext: (selector) => selector({ myState: { userId: 7 } })
    },
    '~/helpers/hooks': {
      useInfiniteScroll: (args) => {
        infiniteScrollArgs = args;
      },
      useSearch: ({ onSetSearchText }) => ({
        handleSearch: onSetSearchText,
        searching: false
      })
    },
    '~/helpers/hooks/useScrollAnchorRestoration': {
      useScrollAnchorRestoration: () => {}
    },
    '~/constants/defaultValues': {
      LAST_ONLINE_FILTER_LABEL,
      RANKING_FILTER_LABEL
    },
    '~/theme/hooks/useRoleColor': {
      useRoleColor: () => ({ color: 'logoBlue' })
    }
  }).default;

  let tree;

  function render() {
    for (let pass = 0; pass < 12; pass++) {
      cursor = 0;
      dirty = false;
      tree = People();
      while (effects.length) effects.shift()();
      if (!dirty) return renderToStaticMarkup(tree);
    }
    throw new Error('Unexpected render loop in People fixture');
  }

  function nodes(value = tree) {
    if (!React.isValidElement(value)) return [];
    return [
      value,
      ...React.Children.toArray(value.props.children).flatMap((child) =>
        nodes(child)
      )
    ];
  }

  return {
    render,
    requests: loadUsersRequests,
    appliedCards,
    get state() {
      return userState;
    },
    get infiniteScroll() {
      return infiniteScrollArgs;
    },
    loadMoreButtonProps() {
      return nodes().find((node) => node.type === LoadMoreButton)?.props;
    },
    loadingSpinnerProps() {
      return nodes().find((node) => node.type === Loading)?.props;
    },
    filterBarProps() {
      return nodes().find((node) => node.type === PeopleFilterBar)?.props;
    },
    setOrderUsersBy(label) {
      dispatch({ type: 'SET_ORDER_USERS_BY', label });
    },
    resetProfilesLoaded() {
      dispatch({ type: 'SET_PROFILES_LOADED', loaded: false });
    },
    dispose() {
      disposed = true;
      for (const slot of slots) slot?.cleanup?.();
    },
    get updatesAfterDispose() {
      return updatesAfterDispose;
    }
  };
}

async function settle() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

test('People LoadMoreButton invokes handleLoadMoreProfiles, deduplicates, slices sentinels without mutation, and hides on final page', async () => {
  const app = createPeopleFixture();
  app.render();
  assert.equal(app.requests.length, 1);
  assert.equal(app.requests[0].queryString, '');
  assert.equal(app.loadingSpinnerProps()?.text, 'Loading Users...');
  assert.equal(app.infiniteScroll.scrollable, false);

  // Page 1: 10 cards + 1 bare sentinel (11 rows)
  const page1 = makePage(30, 11);
  app.requests[0].resolve(page1);
  await settle();
  app.render();

  assert.equal(page1.length, 11, 'reducer must not mutate action.data');
  assert.equal(app.state.profiles.length, 10);
  assert.equal(app.state.loadMoreButton, true);
  assert.equal(app.infiniteScroll.scrollable, true);
  assert.equal(app.loadMoreButtonProps()?.loading, false);

  // Clicking Load More actually calls loadUsers (was previously stuck on setLoading(true)!)
  app.loadMoreButtonProps().onClick();
  app.render();
  assert.equal(app.loadMoreButtonProps()?.loading, true);
  assert.equal(app.infiniteScroll.scrollable, false);
  assert.equal(app.requests.length, 2);
  assert.equal(
    app.requests[1].queryString,
    '?lastUserId=21&lastActive=21000&lastTwinkleXP=1050'
  );

  // Concurrent click / scroll while in flight is ignored by loadingMoreRef
  app.loadMoreButtonProps().onClick();
  app.infiniteScroll.onScrollToBottom();
  assert.equal(app.requests.length, 2);

  // Page 2 overlaps with id=21 and ends in NULL tail, 10 cards + 1 sentinel (11 rows)
  const page2 = [
    ...makePage(21, 1),
    ...makePage(20, 10, { nullTail: true })
  ];
  app.requests[1].resolve(page2);
  await settle();
  app.render();

  assert.equal(page2.length, 11, 'reducer must not mutate load-more data');
  // 10 from page 1 + 9 new from page 2 (id 21 deduplicated, 11th sentinel dropped)
  assert.equal(app.state.profiles.length, 19);
  assert.equal(app.state.profiles[app.state.profiles.length - 1].id, 12);
  assert.equal(app.state.profiles[app.state.profiles.length - 1].lastActive, null);
  assert.equal(app.loadMoreButtonProps()?.loading, false);

  // Page 3 from NULL tail: must NOT emit lastActive=null
  app.loadMoreButtonProps().onClick();
  app.render();
  assert.equal(app.requests.length, 3);
  assert.equal(
    app.requests[2].queryString,
    '?lastUserId=12&lastTwinkleXP=0'
  );
  assert.doesNotMatch(app.requests[2].queryString, /null|undefined/);

  // Final page has 3 rows (<= 10): keeps all 3 and sets loadMoreButton = false
  const finalPage = makePage(11, 3, { nullTail: true });
  app.requests[2].resolve(finalPage);
  await settle();
  app.render();

  assert.equal(finalPage.length, 3);
  assert.equal(app.state.profiles.length, 22);
  assert.equal(app.state.loadMoreButton, false);
  assert.equal(app.loadMoreButtonProps(), undefined);
  assert.equal(app.infiniteScroll.scrollable, false);
});

test('People clears loading on load-more error and allows immediate retry without sticky latch', async () => {
  const app = createPeopleFixture();
  app.render();
  app.requests[0].resolve(makePage(30, 11));
  await settle();
  app.render();

  app.loadMoreButtonProps().onClick();
  app.render();
  assert.equal(app.loadMoreButtonProps()?.loading, true);
  assert.equal(app.requests.length, 2);

  // Reject the load-more request
  app.requests[1].reject(new Error('network error'));
  await settle();
  app.render();

  // Loading cleared and retry is allowed immediately for the same lastUserId
  assert.equal(app.loadMoreButtonProps()?.loading, false);
  assert.equal(app.infiniteScroll.scrollable, true);

  app.loadMoreButtonProps().onClick();
  app.render();
  assert.equal(app.requests.length, 3);
  assert.equal(app.requests[2].params.lastUserId, 21);

  app.requests[2].resolve(makePage(20, 4));
  await settle();
  app.render();

  assert.equal(app.state.profiles.length, 14);
  assert.equal(app.state.loadMoreButton, false);
});

test('People initial load error clears Loading Users spinner and allows working retry', async () => {
  const app = createPeopleFixture();
  app.render();
  assert.equal(app.loadingSpinnerProps()?.text, 'Loading Users...');

  app.requests[0].reject(new Error('500'));
  await settle();
  app.render();

  assert.equal(app.loadingSpinnerProps(), undefined);
  assert.match(app.loadMoreButtonProps()?.label || '', /Try Again/);

  // Clicking retry reloads cleanly
  app.loadMoreButtonProps().onClick();
  app.render();
  assert.equal(app.requests.length, 2);
  assert.equal(app.loadingSpinnerProps()?.text, 'Loading Users...');

  app.requests[1].resolve(makePage(15, 5));
  await settle();
  app.render();

  assert.equal(app.loadingSpinnerProps(), undefined);
  assert.equal(app.state.profilesLoaded, true);
  assert.equal(app.state.profiles.length, 5);
  assert.equal(app.state.loadMoreButton, false);
});

test('People changing orderUsersBy invalidates stale load-more and init responses via requestSeqRef', async () => {
  const app = createPeopleFixture();
  app.render();
  app.requests[0].resolve(makePage(30, 11));
  await settle();
  app.render();

  // Start load-more under Last Online
  app.loadMoreButtonProps().onClick();
  app.render();
  assert.equal(app.requests.length, 2);
  assert.equal(app.requests[1].params.orderBy, '');

  // Switch sort to Ranking while load-more is still in flight
  app.filterBarProps().onSetOrderByText(app.filterBarProps().dropdownLabel);
  app.render();
  assert.equal(app.state.orderUsersBy, RANKING_FILTER_LABEL);
  assert.equal(app.requests.length, 3);
  assert.equal(app.requests[2].queryString, '?orderBy=twinkleXP');

  // Resolve Ranking first
  const rankingPage = makePage(500, 11);
  app.requests[2].resolve(rankingPage);
  await settle();
  app.render();
  assert.deepEqual(
    app.state.profiles.map((p) => p.id),
    rankingPage.slice(0, 10).map((p) => p.id)
  );

  // Now the stale Last Online load-more resolves late: MUST NOT append onto Ranking list
  app.requests[1].resolve(makePage(20, 5));
  await settle();
  app.render();
  assert.deepEqual(
    app.state.profiles.map((p) => p.id),
    rankingPage.slice(0, 10).map((p) => p.id)
  );
  assert.equal(app.state.loadMoreButton, true);

  // Unmount while a Ranking load-more is in flight: settling after dispose must not update state
  app.loadMoreButtonProps().onClick();
  app.render();
  assert.equal(app.requests.length, 4);
  app.dispose();
  app.requests[3].resolve(makePage(489, 5));
  await settle();
  assert.equal(app.updatesAfterDispose, 0);
});

test('what one viewer was served about others does not outlive the session', () => {
  const UserReducer = loadUserReducer();
  const member = {
    id: 8,
    username: 'kairos',
    realName: 'Made Up',
    email: 'made@up.test',
    verifiedEmail: 'made@up.test',
    friendStatus: 'friends',
    twinkleXP: 50,
    loaded: true
  };
  const me = { ...member, id: 7, username: 'turtle' };
  const state = {
    myState: { id: 7, userId: 7 },
    userObj: { 7: me, 8: member },
    profiles: [member],
    profilesLoaded: true,
    searchedProfiles: [member],
    searchedProfilesFor: 'kairos'
  };
  const publicPart = { id: 8, username: 'kairos', twinkleXP: 50, loaded: false };
  const interruption = { code: 'session_token_invalid' };
  for (const action of [
    { type: 'LOGOUT' },
    { type: 'SESSION_INTERRUPTED', interruption },
    { type: 'SIGNUP', data: { id: 9 } },
    { type: 'LOGIN', data: { id: 9 } },
    { type: 'INIT_MY_STATE', data: { id: 9 } }
  ]) {
    const next = UserReducer(state, action);
    assert.deepEqual(next.userObj[8], publicPart, action.type);
    assert.deepEqual(next.profiles, [], action.type);
    assert.deepEqual(next.searchedProfiles, [], action.type);
    assert.equal(next.searchedProfilesFor, '', action.type);
  }

  // the same session answering again keeps everything
  const again = UserReducer(state, { type: 'INIT_MY_STATE', data: { id: 7 } });
  assert.equal(again.userObj, state.userObj);
  assert.equal(again.profiles, state.profiles);

  // the saved sign-in coming back reloads visitor copies, keeps the member's own
  const interrupted = UserReducer(state, {
    type: 'SESSION_INTERRUPTED',
    interruption
  });
  assert.equal(interrupted.sessionInterruption, interruption);
  assert.equal(interrupted.signinModalShown, true);
  const visited = {
    ...interrupted,
    userObj: { 7: me, 8: { id: 8, username: 'kairos', loaded: true } }
  };
  const back = UserReducer(visited, { type: 'INIT_MY_STATE', data: { id: 7 } });
  assert.equal(back.userObj[8].loaded, false);
  assert.equal(back.userObj[7], me);
  assert.equal(back.sessionInterruption, null);

  // another tab signs in on an open signed-out page: visitor copies reload
  const visitor = { ...state, loaded: true, myState: {} };
  const init = { type: 'INIT_MY_STATE', data: { id: 7 } };
  assert.equal(UserReducer(visitor, init).userObj[8].loaded, false);
  // the first answer of a fresh page has nothing to clear
  assert.equal(UserReducer({ ...visitor, loaded: false }, init).userObj, state.userObj);

  // a switched account starts clean, without the last member's own settings
  const switched = UserReducer(
    { ...state, myState: { id: 7, userId: 7, lastChatPath: '/abc' } },
    { type: 'INIT_MY_STATE', data: { id: 9 } }
  );
  assert.equal(switched.myState.id, 9);
  assert.notEqual(switched.myState.lastChatPath, '/abc');
});
