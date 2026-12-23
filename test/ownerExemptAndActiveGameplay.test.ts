// Mikey 12-09 rulings:
// (1) Higher-level recommender protection never blocks the content's own
//     author: it only stops lower-level managers/moderators who did not write
//     the post.
// (2) A silent client-update reload never lands during live timed gameplay
//     (AdorableBunny's Word Battle tab reloaded mid-turn and her timer ran
//     out): the reload waits until the game's marker is gone.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getCommentActionPermissions } from '../src/components/Comments/permissions';
import {
  ACTIVE_GAMEPLAY_SELECTOR,
  activeGameplayProps
} from '../src/constants/appShell';
import {
  applyClientUpdateAtHiddenBoundary,
  applyClientVersionResult,
  clearSilentClientUpdateMemory,
  hasActiveTimedGameplay,
  hasUnsavedUserWork,
  markClientUpdatePending,
  noteStaleClientActionError
} from '../src/helpers/clientUpdate';
import {
  RECOMMENDER_PROTECTION_NOTICE,
  canReplaceContentAttachment,
  isProtectedByHigherRecommender,
  isRecommenderProtectionError,
  isViewerContentOwner,
  maxRecommenderLevelOfList,
  readHierarchyLevel,
  resolveMaxRecommenderLevel
} from '../src/helpers/contentPermissions';
import {
  getOwnPageTabDismissalKey,
  resolveOwnPageTabVisit
} from '../src/containers/App/Header/MainNavs/ownPageTabs';

const root = path.resolve(
  import.meta.dirname ?? path.dirname(new URL(import.meta.url).pathname),
  '..'
);
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

// ---------------------------------------------------------------------------
// (1) owner exemption

const AUTHOR_ID = 12;
const HEADMASTER_PICK = 9;

test('the author keeps Edit/Delete under any recommender, by id or as a known fact', () => {
  for (const maxRecommenderLevel of [1, 7, 9, 11]) {
    assert.equal(
      isProtectedByHigherRecommender({
        maxRecommenderLevel,
        viewerHierarchyLevel: 1,
        viewerId: AUTHOR_ID,
        ownerId: AUTHOR_ID
      }),
      false,
      `owner by id, pick level ${maxRecommenderLevel}`
    );
    assert.equal(
      isProtectedByHigherRecommender({
        maxRecommenderLevel,
        viewerHierarchyLevel: 0,
        viewerIsOwner: true
      }),
      false,
      `owner by flag, pick level ${maxRecommenderLevel}`
    );
  }
});

test('a lower-level moderator who did not write the post stays blocked', () => {
  assert.equal(
    isProtectedByHigherRecommender({
      maxRecommenderLevel: HEADMASTER_PICK,
      viewerHierarchyLevel: 7,
      viewerId: 40,
      ownerId: AUTHOR_ID
    }),
    true
  );
  assert.equal(
    isProtectedByHigherRecommender({
      maxRecommenderLevel: HEADMASTER_PICK,
      viewerHierarchyLevel: 7,
      viewerIsOwner: false
    }),
    true
  );
});

test('an equal- or higher-level moderator is not blocked', () => {
  for (const viewerHierarchyLevel of [HEADMASTER_PICK, 11]) {
    assert.equal(
      isProtectedByHigherRecommender({
        maxRecommenderLevel: HEADMASTER_PICK,
        viewerHierarchyLevel,
        viewerId: 43,
        ownerId: AUTHOR_ID
      }),
      false,
      `viewer level ${viewerHierarchyLevel}`
    );
  }
});

test('unknown ids never count as ownership', () => {
  assert.equal(isViewerContentOwner({ viewerId: 0, ownerId: 0 }), false);
  assert.equal(isViewerContentOwner({ viewerId: undefined, ownerId: undefined }), false);
  assert.equal(isViewerContentOwner({ viewerId: null, ownerId: 12 }), false);
  assert.equal(isViewerContentOwner({ viewerId: 12, ownerId: null }), false);
  assert.equal(isViewerContentOwner({ viewerId: 12, ownerId: 12 }), true);
  // a logged-out viewer on a protected post stays locked out
  assert.equal(
    isProtectedByHigherRecommender({ maxRecommenderLevel: 9, viewerHierarchyLevel: 0, viewerId: 0, ownerId: 0 }),
    true
  );
});

test('comment actions: author unblocked, lower mod blocked, equal/higher mod allowed', () => {
  // the author, a level-1 member, under a headmaster's pick
  assert.deepEqual(
    getCommentActionPermissions({
      canDelete: false, canEdit: false,
      uploaderId: AUTHOR_ID, uploaderLevel: 1, userId: AUTHOR_ID, userLevel: 1,
      maxRecommenderLevel: HEADMASTER_PICK, viewerHierarchyLevel: 1
    }),
    { userCanDeleteThis: true, userCanEditThis: true, userIsUploader: true }
  );
  // a supermod (7) under a headmaster's pick (9)
  assert.deepEqual(
    getCommentActionPermissions({
      canDelete: true, canEdit: true,
      uploaderId: AUTHOR_ID, uploaderLevel: 1, userId: 40, userLevel: 7,
      maxRecommenderLevel: HEADMASTER_PICK, viewerHierarchyLevel: 7
    }),
    { userCanDeleteThis: false, userCanEditThis: false, userIsUploader: false }
  );
  // a headmaster (9) under an equal pick, and an admin (11) above it
  for (const [userId, viewerHierarchyLevel] of [[42, 9], [43, 11]]) {
    assert.deepEqual(
      getCommentActionPermissions({
        canDelete: true, canEdit: true,
        uploaderId: AUTHOR_ID, uploaderLevel: 1, userId, userLevel: 4,
        maxRecommenderLevel: HEADMASTER_PICK, viewerHierarchyLevel
      }),
      { userCanDeleteThis: true, userCanEditThis: true, userIsUploader: false },
      `viewer level ${viewerHierarchyLevel}`
    );
  }
});

test('the notice names moderator protection, and both API messages are recognised', () => {
  assert.doesNotMatch(RECOMMENDER_PROTECTION_NOTICE, /no longer be edited/);
  assert.match(RECOMMENDER_PROTECTION_NOTICE, /only its author/);
  for (const message of [
    'This post was recommended by a higher-level member and cannot be edited or deleted.',
    'A higher-level member recommended a post you do not own. You cannot edit or delete that post.'
  ]) {
    assert.equal(isRecommenderProtectionError({ status: 403, message }), true, message);
  }
});

test('every useRecommenderProtection call names the post owner', () => {
  const callers = [
    'src/components/SecretAnswer.tsx',
    'src/components/Comments/CompactCommentEmbedPreview.tsx',
    'src/components/Comments/Container/Comment.tsx',
    'src/components/Comments/Container/Replies/Reply.tsx',
    'src/components/Subjects/SubjectPanel.tsx',
    'src/components/Subjects/SubjectMediaPreview.tsx',
    'src/components/ContentPanel/Body/MainContent/FileViewer.tsx',
    'src/components/ContentPanel/Body/BottomInterface.tsx',
    'src/components/ContentPanel/TargetContent/Comment.tsx',
    'src/containers/LinkPage/index.tsx',
    'src/containers/LinkPage/Description.tsx',
    'src/containers/Explore/Links/LinkItem.tsx',
    'src/containers/Profile/Body/Home/Pictures/Frame.tsx',
    'src/containers/Profile/Body/Home/Pictures/AddPictureModal/ArchivedPicture.tsx',
    'src/containers/VideoPage/Content.tsx',
    'src/containers/VideoPage/Details/index.tsx'
  ];
  for (const file of callers) {
    const calls = read(file).match(/useRecommenderProtection\(\{[\s\S]*?\}\);/g) || [];
    assert.ok(calls.length > 0, file);
    for (const call of calls) {
      assert.match(call, /\b(ownerId|viewerIsOwner):/, file);
    }
  }
});

// ---------------------------------------------------------------------------
// (2) active gameplay holds silent reloads

// A document stand-in: `live` toggles whether a marked game container exists.
function gameRoot() {
  const state = { live: false };
  const doc = {
    querySelectorAll: (selector: string) =>
      selector === ACTIVE_GAMEPLAY_SELECTOR && state.live ? [{}] : []
  } as unknown as ParentNode;
  return { state, doc };
}

function createStorage() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) || null,
    setItem: (key: string, value: string) => void entries.set(key, value)
  };
}

const gate = (doc: ParentNode) => () =>
  hasUnsavedUserWork({ inputState: {}, moduleStores: [{}], root: doc });

test('the marker is exactly data-active-gameplay="true" and only present while live', () => {
  assert.equal(ACTIVE_GAMEPLAY_SELECTOR, '[data-active-gameplay="true"]');
  assert.deepEqual(activeGameplayProps(false), {});
  assert.deepEqual(activeGameplayProps(true), { 'data-active-gameplay': 'true' });
  assert.equal(
    renderToStaticMarkup(React.createElement('div', activeGameplayProps(true))),
    '<div data-active-gameplay="true"></div>'
  );
  assert.equal(
    renderToStaticMarkup(React.createElement('div', activeGameplayProps(false))),
    '<div></div>'
  );
});

test('hasUnsavedUserWork holds while a game is live and releases once it ends', () => {
  const { state, doc } = gameRoot();
  assert.equal(hasActiveTimedGameplay(null), false);
  assert.equal(hasActiveTimedGameplay(doc), false);
  assert.equal(gate(doc)(), false);
  state.live = true;
  assert.equal(hasActiveTimedGameplay(doc), true);
  assert.equal(gate(doc)(), true, 'live gameplay counts as unsaved work on its own');
  state.live = false;
  assert.equal(gate(doc)(), false);
});

test('a hidden-tab silent reload defers mid-game and goes through after it', () => {
  clearSilentClientUpdateMemory();
  const { state, doc } = gameRoot();
  let reloads = 0;
  const reload = () => void (reloads += 1);
  markClientUpdatePending();
  state.live = true;
  assert.equal(
    applyClientUpdateAtHiddenBoundary({
      version: '2.7.68', storage: createStorage(), now: 1000, reload,
      hasUnsavedWork: gate(doc)
    }),
    'deferred'
  );
  assert.equal(reloads, 0);
  state.live = false;
  assert.equal(
    applyClientUpdateAtHiddenBoundary({
      version: '2.7.68', storage: createStorage(), now: 2000, reload,
      hasUnsavedWork: gate(doc)
    }),
    'reloading'
  );
  assert.equal(reloads, 1);
  clearSilentClientUpdateMemory();
});

test('a stale-bundle arrival check never silently reloads into a live game', () => {
  clearSilentClientUpdateMemory();
  const { state, doc } = gameRoot();
  let reloads = 0;
  const reload = () => void (reloads += 1);
  const args = {
    data: { match: false },
    trigger: 'arrival' as const,
    version: '2.7.68',
    interactedSinceArrival: false,
    onVersionStatus: () => {},
    onCompatibleArrival: () => {},
    reload
  };
  state.live = true;
  assert.equal(
    applyClientVersionResult({ ...args, storage: createStorage(), now: 1000, hasUnsavedWork: gate(doc) }),
    'deferred'
  );
  assert.equal(reloads, 0);
  clearSilentClientUpdateMemory();
  state.live = false;
  assert.equal(
    applyClientVersionResult({ ...args, storage: createStorage(), now: 2000, hasUnsavedWork: gate(doc) }),
    'reloading'
  );
  assert.equal(reloads, 1);
  clearSilentClientUpdateMemory();
});

test('a stale-action error during play never reloads silently', () => {
  clearSilentClientUpdateMemory();
  const { state, doc } = gameRoot();
  let reloads = 0;
  const reload = () => void (reloads += 1);
  markClientUpdatePending();
  state.live = true;
  assert.equal(
    noteStaleClientActionError({
      version: '2.7.68', storage: createStorage(), now: 10_000, reload,
      hasUnsavedWork: gate(doc), allowPopup: false
    }),
    'deferred'
  );
  assert.equal(reloads, 0);
  clearSilentClientUpdateMemory();
});

test('each timed game marks its live container, gated on its live state', () => {
  const wiring: Array<[string, RegExp]> = [
    // Word Battle (WordModal gate, RanAway re-hunt and MonsterDen all render it)
    ['src/containers/Chat/Body/Collect/Vocabulary/WordBattle/BattleScreen.tsx',
      /activeGameplayProps\(phase === 'talk' \|\| phase === 'question'\)/],
    // a submitted paper that is grading has its answers disabled
    ['src/containers/Arena/BattleRunner.tsx', /activeGameplayProps\(timed && !grading\)/],
    ['src/containers/Home/GrammarGameModal/index.tsx', /activeGameplayProps\(gameState === 'started'\)/],
    ['src/containers/Home/GrammarGameModal/Quest/index.tsx', /activeGameplayProps\(!!run && !result\)/],
    // only while the board is the open tab (not Top Scorers / Top Streaks)
    ['src/containers/Chat/Modals/WordleModal/index.tsx',
      /activeGameplayProps\(\s*activeTab === 'game' &&\s*\(wordleSubmissionPending \|\|\s*\(guesses\.length > 0 && !isGameOver\)\)\s*\)/]
  ];
  for (const [file, pattern] of wiring) assert.match(read(file), pattern, file);
  for (const file of [
    'src/containers/Chat/Body/Collect/Vocabulary/WordBattle/index.tsx',
    'src/containers/Chat/Body/Collect/Vocabulary/WordBattle/RanAwayCard.tsx',
    'src/containers/Chat/Body/Collect/Vocabulary/MonsterDen/index.tsx'
  ]) {
    assert.match(read(file), /<BattleScreen\b/, file);
  }
});

// ---------------------------------------------------------------------------
// (1b) Gate 2: a recommender whose level is unknown never reads as level 0

test('a null/undefined/NaN recommender level never hides a positive maxRecommenderLevel', () => {
  for (const unknown of [null, undefined, NaN, '', 'x']) {
    assert.equal(readHierarchyLevel(unknown), undefined, String(unknown));
    const recommendations = [{ actualUserHierarchyLevel: unknown as any }];
    const level = resolveMaxRecommenderLevel({
      maxRecommenderLevel: HEADMASTER_PICK,
      recommendations
    });
    assert.equal(level, HEADMASTER_PICK, `pick level ${String(unknown)}`);
    assert.equal(maxRecommenderLevelOfList(recommendations), undefined);
    // a supermod (7) who did not write the post stays locked out
    assert.equal(
      isProtectedByHigherRecommender({
        maxRecommenderLevel: level,
        viewerHierarchyLevel: 7,
        viewerId: 40,
        ownerId: AUTHOR_ID
      }),
      true,
      `lower mod, pick level ${String(unknown)}`
    );
    assert.deepEqual(
      getCommentActionPermissions({
        canDelete: true, canEdit: true,
        uploaderId: AUTHOR_ID, uploaderLevel: 1, userId: 40, userLevel: 7,
        maxRecommenderLevel: level, viewerHierarchyLevel: 7
      }),
      { userCanDeleteThis: false, userCanEditThis: false, userIsUploader: false }
    );
  }
  // a known level 0 (a real level-0 pick) still counts as known
  assert.equal(readHierarchyLevel(0), 0);
  assert.equal(
    resolveMaxRecommenderLevel({
      maxRecommenderLevel: HEADMASTER_PICK,
      recommendations: [{ actualUserHierarchyLevel: 0 }]
    }),
    0
  );
  // one unknown among known picks keeps the reported level as the floor
  assert.equal(
    resolveMaxRecommenderLevel({
      maxRecommenderLevel: HEADMASTER_PICK,
      recommendations: [{ actualUserHierarchyLevel: 3 }, { actualUserHierarchyLevel: null }]
    }),
    HEADMASTER_PICK
  );
});

// ---------------------------------------------------------------------------
// (1c) Gate 2: authors keep Change Image on their own recommended comment

test('Change Image: the author keeps it, a non-author never has it', () => {
  const base = { isReplaceable: true, contentType: 'comment', contentId: 9 };
  // the author's lock is computed owner-aware, so it is never set for them
  const authorLock = isProtectedByHigherRecommender({
    maxRecommenderLevel: HEADMASTER_PICK, viewerHierarchyLevel: 1,
    viewerId: AUTHOR_ID, ownerId: AUTHOR_ID
  });
  assert.equal(authorLock, false);
  assert.equal(
    canReplaceContentAttachment({ ...base, userIsUploader: true, attachmentLocked: authorLock }),
    true
  );
  assert.equal(canReplaceContentAttachment({ ...base, userIsUploader: false }), false);
  assert.equal(canReplaceContentAttachment({ ...base, userIsUploader: undefined }), false);
  assert.equal(canReplaceContentAttachment({ ...base, contentType: 'video', userIsUploader: true }), false);
  assert.equal(canReplaceContentAttachment({ ...base, contentId: 0, userIsUploader: true }), false);
});

test('every comment view hands the author and the owner-aware lock to the image viewer', () => {
  for (const file of [
    'src/components/Comments/Container/PinnedComment/Comment.tsx',
    'src/components/Comments/Container/Searched/Comment.tsx'
  ]) {
    const src = read(file);
    assert.match(src, /userIsUploader=\{userIsUploader\}/, file);
    assert.match(src, /attachmentLocked=\{attachmentLocked\}/, file);
    assert.match(
      src,
      /const attachmentLocked = useMemo\(\s*\(\) =>\s*isProtectedByHigherRecommender\(\{[\s\S]*?ownerId: uploader\?\.id\s*\}\)/,
      file
    );
  }
  const target = read('src/components/ContentPanel/TargetContent/Comment.tsx');
  assert.match(target, /userIsUploader=\{isViewerContentOwner\(\{\s*viewerId: userId,\s*ownerId: uploader\.id\s*\}\)\}/);
  assert.match(target, /attachmentLocked=\{isProtectedByRecommender\}/);
  assert.match(read('src/components/Modals/ImageModal/index.tsx'), /canReplaceContentAttachment\(\{/);
  // the markdown comment embed knows who is viewing, so the author's
  // attachment tile is theirs
  assert.match(
    read('src/components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent/MainContentComponent.tsx'),
    /<CompactCommentEmbedPreview[\s\S]*?userId=\{userId\}[\s\S]*?\/>/
  );
});

// ---------------------------------------------------------------------------
// (3) own-page nav tabs stay closed while their page is open

test('closing the active Arena/Grammarbles/Daily Reflection tab keeps it closed until the page is left', () => {
  const userId = 12;
  for (const page of ['/arena', '/grammarbles', '/daily-reflection']) {
    let dismissedKey: string | null = null;
    const visit = (pathname: string) => {
      const result = resolveOwnPageTabVisit({ pathname, userId, dismissedKey });
      dismissedKey = result.dismissedKey;
      return result.open;
    };
    assert.equal(visit(page), true, `${page} opens its tab`);
    // the member clicks x on the tab while on the page (e.g. /arena?mode=train)
    dismissedKey = getOwnPageTabDismissalKey({ removedTo: page, pathname: page, userId }) ?? dismissedKey;
    assert.ok(dismissedKey, page);
    // customTabs changed: the effect runs again, and again
    assert.equal(visit(page), false, `${page} stays closed`);
    assert.equal(visit(page), false, `${page} still closed`);
    // leave and come back
    assert.equal(visit('/'), false);
    assert.equal(dismissedKey, null, 'leaving forgets the dismissal');
    assert.equal(visit(page), true, `${page} reopens on return`);
  }
  // closing another tab, or this one from elsewhere, remembers nothing
  assert.equal(getOwnPageTabDismissalKey({ removedTo: '/arena', pathname: '/', userId }), null);
  assert.equal(getOwnPageTabDismissalKey({ removedTo: '/videos/3', pathname: '/videos/3', userId }), null);
  // a dismissal for one own page never blocks another
  let dismissedKey: string | null = getOwnPageTabDismissalKey({ removedTo: '/arena', pathname: '/arena', userId });
  const other = resolveOwnPageTabVisit({ pathname: '/grammarbles', userId, dismissedKey });
  assert.equal(other.open, true);
  assert.equal(other.dismissedKey, null);
  // another account's dismissal does not carry over
  dismissedKey = getOwnPageTabDismissalKey({ removedTo: '/arena', pathname: '/arena', userId });
  assert.equal(resolveOwnPageTabVisit({ pathname: '/arena', userId: 99, dismissedKey }).open, true);
});

test('MainNavs wires the own-page dismissal into the close and the auto-open', () => {
  const src = read('src/containers/App/Header/MainNavs/index.tsx');
  assert.match(src, /const dismissedOwnPageTabRef = useRef<string \| null>\(null\);/);
  assert.match(
    src,
    /resolveOwnPageTabVisit\(\{\s*pathname,\s*userId,\s*dismissedKey: dismissedOwnPageTabRef\.current\s*\}\);\s*dismissedOwnPageTabRef\.current = visit\.dismissedKey;\s*const ownPage = visit\.ownPage;\s*if \(!ownPage \|\| !visit\.open\) return;/
  );
  const dismiss = src.slice(src.indexOf('function dismissDynamicReplacementForRemovedTab'));
  assert.match(dismiss, /getOwnPageTabDismissalKey\(\{\s*removedTo: removedTab\.to,\s*pathname,\s*userId\s*\}\)/);
  assert.match(dismiss, /dismissedOwnPageTabRef\.current = ownPageDismissalKey;/);
});

// ---------------------------------------------------------------------------
// (2b) a background chunk failure never reloads into a live game

const PAGE = 'https://www.twin-kle.com';
const CHUNK = `${PAGE}/assets/content-CA8FY4Cc.js`;

function installLazyBrowser() {
  const store = new Map<string, string>();
  const replaced: string[] = [];
  const state = { live: false };
  const previous = {
    window: (globalThis as any).window,
    document: (globalThis as any).document,
    fetch: (globalThis as any).fetch
  };
  const doc = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    body: null,
    getElementById: () => null,
    querySelectorAll: (selector: string) =>
      selector === ACTIVE_GAMEPLAY_SELECTOR && state.live ? [{}] : []
  });
  const win = Object.assign(new EventTarget(), {
    location: {
      href: `${PAGE}/chat/vocabulary`,
      origin: PAGE,
      pathname: '/chat/vocabulary',
      replace: (url: string) => void replaced.push(url),
      reload: () => void replaced.push('reload')
    },
    sessionStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key)
    },
    setTimeout,
    clearTimeout
  });
  Object.assign(globalThis, { window: win, document: doc });
  // the stale probe: a deploy replaced the chunk
  (globalThis as any).fetch = async () => new Response('', { status: 404 });
  return {
    state,
    replaced,
    store,
    restore() {
      Object.assign(globalThis, { window: previous.window, document: previous.document });
      (globalThis as any).fetch = previous.fetch;
    }
  };
}

test('stale-chunk recovery defers its silent reload during live gameplay, keeps the budget, and a manual Reload still works', async () => {
  const browser = installLazyBrowser();
  try {
    const helpers = await import('../src/helpers/lazyImportHelpers');
    const chunkError = () =>
      new TypeError(`Failed to fetch dynamically imported module: ${CHUNK}`);
    browser.state.live = true;
    assert.equal(await helpers.recoverFromLazyImportLoadError(chunkError()), false);
    assert.deepEqual(browser.replaced, [], 'no reload mid-game');
    assert.equal(browser.store.size, 0, 'the reload budget is untouched');

    // the member's own Reload button is never held back
    await helpers.reloadForLazyImportRecovery();
    assert.equal(browser.replaced.length, 1);
    assert.match(browser.replaced[0], /_twinkleLazyImportRecovery=/);
    browser.replaced.length = 0;

    // the game ended: the next failure recovers automatically as before
    browser.state.live = false;
    assert.equal(await helpers.recoverFromLazyImportLoadError(chunkError()), true);
    assert.equal(browser.replaced.length, 1);
  } finally {
    browser.restore();
  }
});
