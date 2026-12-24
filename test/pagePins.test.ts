import assert from 'node:assert/strict';
import test from 'node:test';
import { EXPLORE_TABS } from '../src/helpers/exploreNav';
import {
  getNavSessionMeta,
  noteNavAuthTokenChange,
  sanitizeCustomNavTabs,
  type CustomNavTab
} from '../src/helpers/navTabOrder';
import { getOwnPageTab } from '../src/containers/App/Header/MainNavs/ownPageTabs';
import {
  findPageTab,
  getContentPage,
  getContentTab,
  getPagePinState,
  getProfileTab,
  pinsDiffer
} from '../src/containers/App/Header/MainNavs/pageTabs';

test('category pins ignore filters, while edition and detail pins preserve the intended destination', () => {
  for (const tab of EXPLORE_TABS) {
    const page = getContentPage(tab.path + '/', '?filter=recent', 0);
    if (tab.key === 'discover') {
      assert.equal(page, null);
    } else {
      assert.ok(page);
      assert.equal(page.to, tab.path);
      assert.equal(getContentTab(page, 'Previous page').label, tab.label);
    }
  }
  assert.equal(
    getContentPage('/newspaper/12', '?page=3', 0)?.to,
    '/newspaper/12?page=3'
  );
  const video = getContentPage('/videos/12/questions', '?playlist=2', 0);
  assert.ok(video);
  assert.deepEqual(getContentTab(video, 'Title'), {
    to: '/videos/12/questions?playlist=2',
    icon: 'film',
    label: 'Title'
  });
});

test('a pinned page has its own icon, also when it was pinned with another one', () => {
  for (const { key, path, label, icon: own } of EXPLORE_TABS.filter((tab) => tab.key !== 'discover')) {
    // the Chat tab has the Subjects icon, and a spark in the nav means Lumine
    const icon = key === 'subjects' ? 'bolt' : key === 'ai-cards' ? 'cards-blank' : own;
    const page = getContentPage(path, '', 0);
    assert.ok(page);
    assert.deepEqual(getContentTab(page), { to: path, icon, label });
    assert.equal(
      sanitizeCustomNavTabs([{ id: 'a', to: path, icon: 'comment-alt', label, pinned: true }])[0].icon,
      icon
    );
  }
  const saved = (to: string, icon: string) =>
    sanitizeCustomNavTabs([{ id: 'a', to, icon, label: 'x', pinned: true }])[0].icon;
  assert.equal(saved('/comments/5?x=1', 'clone'), 'comment-alt');
  assert.equal(saved('/arena', 'trophy'), 'trophy');
  assert.equal(saved('/app/17', 'rocket-launch'), 'rocket-launch');
  assert.equal(saved('/users/Example', 'user'), 'user');
});

test('fixed and unauthorized tabs stay ineligible, profiles and games use their tab targets', () => {
  for (const path of [
    '/',
    '/explore',
    '/missions',
    '/chat/2',
    '/build',
    '/users',
    '/management'
  ]) {
    assert.equal(
      getContentPage(path, '', 0) || getProfileTab(path) || getOwnPageTab(path),
      null
    );
  }
  assert.equal(
    getContentPage('/management/tools', '', 1)?.to,
    '/management/tools'
  );
  assert.deepEqual(getProfileTab('/users/Example/highlights'), {
    to: '/users/Example/highlights',
    icon: 'user',
    label: 'Example'
  });
  assert.equal(getOwnPageTab('/arena')?.label, 'Arena');
});

test('the current pin never reads an older dynamic slot or a pending draft as accepted', () => {
  const app: CustomNavTab = {
    id: 'a',
    to: '/app/17/play',
    icon: 'rocket-launch',
    label: 'App',
    pinned: true
  };
  const card: CustomNavTab = {
    id: 'b',
    to: '/ai-cards',
    icon: 'cards-blank',
    label: 'AI Cards',
    pinned: false
  };
  const accepted = [app, card];
  assert.equal(findPageTab(accepted, '/app/17/deep?source=live'), app);
  assert.equal(findPageTab(accepted, '/app/170'), undefined);
  assert.equal(findPageTab(accepted, '/ai-cards/12'), undefined);
  const session = getNavSessionMeta('pin-test');
  const updates: boolean[] = [];
  const stop = session.subscribeToDraft(() => updates.push(!!session.draft));
  const proposed = [
    { ...app, pinned: false },
    { ...card, pinned: true }
  ];
  session.draft = {
    customTabs: proposed,
    order: [],
    minimized: [],
    menuDiscovered: false
  };
  assert.deepEqual(getPagePinState('/ai-cards', accepted, session.draft), {
    pinned: false,
    pending: true
  });
  assert.deepEqual(getPagePinState('/app/17', accepted, session.draft), {
    pinned: true,
    pending: true
  });
  assert.deepEqual(getPagePinState('/videos', accepted, session.draft), {
    pinned: false,
    pending: false
  });
  assert.equal(pinsDiffer(accepted, [proposed[1]]), true);
  assert.equal(pinsDiffer(accepted, [app]), false);
  session.draft = null;
  stop();
  assert.deepEqual(updates, [true, false]);
  assert.deepEqual(getPagePinState('/ai-cards', accepted, session.draft), {
    pinned: false,
    pending: false
  });
  assert.deepEqual(getPagePinState('/ai-cards', proposed, session.draft), {
    pinned: true,
    pending: false
  });
});

test('pending pins survive token refresh but expire on logout even with no header mounted', () => {
  const id = 'pin-test-auth';
  const token = 'test.' + btoa(JSON.stringify({ sub: id })) + '.a';
  const rotated = token + 'b';
  const meta = getNavSessionMeta(id);
  const generation = meta.sessionGen;
  const tab = {
    id: 'custom-1',
    to: '/ai-cards',
    icon: 'cards-blank',
    label: 'AI Cards',
    pinned: true
  };
  meta.customized = true;
  meta.dirtyFields.custom = true;
  meta.touchedIds.add(tab.id);
  meta.createdIds.add(tab.id);
  meta.minimizedIntents[tab.id] = true;
  meta.draft = {
    customTabs: [tab],
    order: [],
    minimized: [tab.id],
    menuDiscovered: false
  };
  noteNavAuthTokenChange({
    previousToken: token,
    nextToken: rotated,
    preserveSameUserSession: true
  });
  assert.equal(meta.sessionGen, generation);
  assert.equal(getPagePinState(tab.to, [], meta.draft).pending, true);

  noteNavAuthTokenChange({ previousToken: rotated, nextToken: null });
  assert.equal(meta.sessionGen, generation + 1);
  assert.equal(meta.draft, null);
  assert.equal(meta.customized, false);
  assert.equal(meta.touchedIds.size, 0);
  assert.equal(meta.createdIds.size, 0);
  assert.deepEqual(meta.minimizedIntents, {});
  noteNavAuthTokenChange({ previousToken: null, nextToken: token });
  const remounted = getNavSessionMeta(id);
  assert.deepEqual(getPagePinState(tab.to, [], remounted.draft), {
    pinned: false,
    pending: false
  });
});
