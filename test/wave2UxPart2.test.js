import harness from './helpers/chatDialogHarness.cjs';

const { assert, compile, css, driver, nodes, source } = harness;
// This suite also runs with the repository's native Node test runner.
const test = globalThis.test ?? harness.test;

const celebration = compile(
  'src/containers/Home/Store/karmaUpgradeCelebration.ts',
  {}
);

function fakeWindow({ reducedMotion = false } = {}) {
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  const frames = new Map();
  return {
    matchMedia: (query) => ({
      matches: reducedMotion && query.includes('prefers-reduced-motion')
    }),
    setTimeout(fn, ms) {
      const id = nextId++;
      timers.set(id, { fn, at: now + ms });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    requestAnimationFrame(fn) {
      const id = nextId++;
      frames.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) {
      frames.delete(id);
    },
    advance(ms) {
      now += ms;
      for (const [id, timer] of [...timers].sort((a, b) => a[1].at - b[1].at)) {
        if (timer.at <= now) {
          timers.delete(id);
          timer.fn();
        }
      }
    },
    flushFrames() {
      for (const [id, fn] of frames) { frames.delete(id); fn(); }
    }
  };
}

function compileItemPanel({ userId = 5, window }) {
  const ui = driver();
  ui.hooks.useLayoutEffect = ui.hooks.useEffect;
  const ItemPanel = compile(
    'src/containers/Home/Store/ItemPanel.tsx',
    {
      react: ui.hooks,
      '~/components/Icon': 'i',
      '~/components/Button': 'button',
      '~/components/ProgressBar': 'progress-bar',
      '@emotion/css': { css },
      '~/helpers/stringHelpers': { addCommasToNumber: (n) => String(n) },
      '~/constants/defaultValues': {
        karmaPointTable: { recommendationBoost: [500, 1500, 4000] }
      },
      '~/constants/css': {
        Color: new Proxy({}, { get: () => () => '#000' }),
        mobileMaxWidth: '767px'
      },
      '~/contexts': {
        useKeyContext: (select) => select({ myState: { userId: typeof userId === 'function' ? userId() : userId } })
      },
      '~/theme/homePanels': { homePanelClass: 'home-panel' },
      '~/theme/hooks/useHomePanelVars': {
        useHomePanelVars: () => ({ accentTint: '', panelVars: {}, themeStyles: {} })
      },
      './karmaItemEmblems': {
        KARMA_ITEM_EMBLEMS: { recommendationBoost: '/emblem.png' }
      },
      './karmaUpgradeCelebration': celebration,
      './MaxLevelItemInfo': 'max-level-info',
      './celebrationBadge': { celebrationBadgeClass: 'badge' }
    },
    { window }
  ).default;
  return { ui, ItemPanel };
}

function recommendationBoostProps(level) {
  // what RecommendationBoostItem hands ItemPanel at this level
  const ui = driver();
  const Item = compile('src/containers/Home/Store/RecommendationBoostItem.tsx', {
    react: ui.hooks,
    '~/helpers/analytics': { trackEvent() {} },
    '@emotion/css': { css },
    './ItemPanel': 'item-panel',
    '~/components/Icon': 'i',
    './MaxLevelItemInfo': 'max-level-info',
    '~/contexts': {
      useKeyContext: (select) =>
        select({
          myState: { userId: 5, recommendationBoostLvl: level, karmaPoints: 9000 }
        }),
      useAppContext: (select) =>
        select({
          requestHelpers: { upgradeRecommendationBoost: async () => ({}) },
          user: { actions: { onSetUserState() {} } }
        })
    },
    '~/constants/defaultValues': {
      karmaPointTable: { recommendationBoost: [500, 1500, 4000] },
      RECOMMENDATION_BOOST_MULTIPLIERS: { 0: 1, 1: 2, 2: 3, 3: 5 }
    },
    '~/helpers/stringHelpers': { addCommasToNumber: (n) => String(n) },
    '~/constants/css': { mobileMaxWidth: '767px' }
  }).default;
  const element = ui.render(() => Item({}));
  return element.props;
}

const flat = (children) => [children].flat(Infinity).filter(Boolean);
const emblems = (tree) => nodes(tree, (node) => node.props?.['data-karma-emblem']);
const maxBodies = (tree) => nodes(tree, (node) => node.type === 'max-level-info');
const statusPills = (tree) => nodes(tree, (node) => node.props?.role === 'status');
const bars = (tree) => nodes(tree, (node) => node.type === 'progress-bar');

test('Recommendation Boost at Lv.3 renders a single header (MaxLevelItemInfo only)', () => {
  const props = recommendationBoostProps(3);
  assert.equal(props.itemName, undefined);
  const { ui, ItemPanel } = compileItemPanel({ window: fakeWindow() });
  const tree = ui.render(() => ItemPanel(props));
  assert.equal(maxBodies(tree).length, 1);
  assert.equal(emblems(tree).length, 0, 'the outer emblem header is gone');
});

test('a leveled item at max level never renders the outer header, even when given a name', () => {
  const props = { ...recommendationBoostProps(3), itemName: 'XP Video Reward Boost' };
  const { ui, ItemPanel } = compileItemPanel({ window: fakeWindow() });
  const tree = ui.render(() => ItemPanel(props));
  assert.equal(emblems(tree).length, 0);
  assert.equal(maxBodies(tree).length, 1);
  assert.equal(
    celebration.shouldShowItemHeader({
      itemName: 'File size',
      locked: false,
      isLeveled: true,
      currentLvl: 5,
      maxLvl: 5,
      hasMaxLevelBody: false
    }),
    true,
    'a signed-out viewer (no max-level body) still sees the item name'
  );
});

test('below max level the header still renders once with the next tier name', () => {
  const props = recommendationBoostProps(1);
  assert.equal(props.itemName, 'Recommendation Boost (Level 2)');
  const { ui, ItemPanel } = compileItemPanel({ window: fakeWindow() });
  const tree = ui.render(() => ItemPanel(props));
  assert.equal(emblems(tree).length, 1);
  assert.equal(maxBodies(tree).length, 0);
});

test('a purchase gesture cannot celebrate another account and pending animation frames stop on unmount', async () => {
  const win = fakeWindow();
  let id = 5;
  let level = 1;
  const {ui, ItemPanel} = compileItemPanel({userId: () => id, window: win});
  const render = () => ui.render(() => ItemPanel({...recommendationBoostProps(level), onUnlock: async () => {}}));
  await nodes(render(), n => n.type === 'button')[0].props.onClick();
  id = 6;
  level = 2;
  assert.equal(statusPills(render()).length, 0);
  level = 1;
  await nodes(render(), n => n.type === 'button')[0].props.onClick();
  level = 2;
  assert.equal(statusPills(render()).length, 1);
  win.advance(celebration.BAR_FILL_HOLD_MS);
  ui.dispose();
  win.flushFrames();
  win.advance(celebration.CELEBRATION_MS);
  assert.equal(ui.lateUpdates, 0);
});

test('an upgrade from the panel plays the celebration and the bar fill-and-reset', async () => {
  const win = fakeWindow();
  const { ui, ItemPanel } = compileItemPanel({ window: win });
  let level = 1;
  const props = () => ({ ...recommendationBoostProps(level), onUnlock: async () => {} });
  let tree = ui.render(() => ItemPanel(props()));
  assert.equal(statusPills(tree).length, 0);
  assert.equal(bars(tree)[0].props.progress, 100, 'ready: the bar is full');

  const upgrade = nodes(tree, (node) => node.type === 'button')[0];
  await upgrade.props.onClick();
  level = 2;
  tree = ui.render(() => ItemPanel(props()));
  const [pill] = statusPills(tree);
  assert.equal(pill.props.children, '✨ Upgraded to Level 2!');
  const footer = nodes(tree, (node) =>
    flat(node.props?.children).some((child) => child?.props?.role === 'status')
  ).at(-1);
  assert.ok(
    flat(footer.props.children).some((child) => child?.type === 'button'),
    'the badge sits beside the Upgrade button, replacing the footer status line'
  );
  assert.equal(
    nodes(tree, (node) => node.props?.['data-karma-status-pill']).length,
    1,
    'the header keeps its status pill (no layout shift)'
  );
  let [bar] = bars(tree);
  assert.equal(bar.props.progress, 100, 'holds at 100%');
  assert.equal(bar.props.color, '#f59e0b', 'golden while held');
  assert.ok(bar.props.fillStyle?.boxShadow, 'glows while held');

  win.advance(celebration.BAR_FILL_HOLD_MS);
  tree = ui.render(() => ItemPanel(props()));
  [bar] = bars(tree);
  assert.equal(bar.props.progress, 0, 'resets to empty');
  assert.equal(bar.props.fillTransition, 'none');

  win.flushFrames();
  tree = ui.render(() => ItemPanel(props()));
  [bar] = bars(tree);
  // 9000 KP is past the Level 3 cost, so the next tier reads full
  assert.equal(bar.props.progress, 100);
  assert.equal(bar.props.fillTransition, celebration.BAR_EASE_TRANSITION);
  assert.equal(
    celebration.BAR_EASE_TRANSITION,
    'width 0.55s cubic-bezier(0.22, 1, 0.36, 1)'
  );

  win.advance(celebration.CELEBRATION_MS);
  tree = ui.render(() => ItemPanel(props()));
  assert.equal(statusPills(tree).length, 0, 'the badge clears after ~1.4s');
});

test('reaching max level celebrates on the max-level body; account loads never celebrate', async () => {
  const win = fakeWindow();
  const { ui, ItemPanel } = compileItemPanel({ window: win });
  let level = 0;
  const props = () => ({ ...recommendationBoostProps(level), onUnlock: async () => {} });
  ui.render(() => ItemPanel(props()));
  // the account state arrives without anyone pressing Upgrade
  level = 2;
  let tree = ui.render(() => ItemPanel(props()));
  assert.equal(statusPills(tree).length, 0);

  const upgrade = nodes(tree, (node) => node.type === 'button')[0];
  await upgrade.props.onClick();
  level = 3;
  tree = ui.render(() => ItemPanel(props()));
  // the badge takes the max-level body's own status slot
  assert.equal(statusPills(tree).length, 0);
  assert.equal(maxBodies(tree).length, 1);
  assert.equal(maxBodies(tree)[0].props.celebrationLabel, '✨ Max Level Reached!');
  assert.equal(emblems(tree).length, 0);
});

test('reduced motion keeps the badge but skips the bar animation and the shimmer', async () => {
  const win = fakeWindow({ reducedMotion: true });
  const { ui, ItemPanel } = compileItemPanel({ window: win });
  let level = 1;
  const props = () => ({ ...recommendationBoostProps(level), onUnlock: async () => {} });
  let tree = ui.render(() => ItemPanel(props()));
  await nodes(tree, (node) => node.type === 'button')[0].props.onClick();
  level = 2;
  tree = ui.render(() => ItemPanel(props()));
  assert.equal(statusPills(tree).length, 1);
  assert.equal(nodes(tree, (node) => node.props?.['aria-hidden'] === 'true' && node.type === 'span').length, 0);
  assert.notEqual(bars(tree)[0].props.color, '#f59e0b');
});

test('detectKarmaUpgrade labels unlocks, level-ups and max level', () => {
  const { detectKarmaUpgrade } = celebration;
  assert.equal(
    detectKarmaUpgrade({
      prev: { notUnlocked: true, level: 0 },
      next: { notUnlocked: false, level: 0 }
    }).label,
    '✨ Unlocked!'
  );
  assert.equal(
    detectKarmaUpgrade({
      prev: { notUnlocked: false, level: 1 },
      next: { notUnlocked: false, level: 2 },
      isLeveled: true,
      maxLvl: 3
    }).label,
    '✨ Upgraded to Level 2!'
  );
  assert.equal(
    detectKarmaUpgrade({
      prev: { notUnlocked: false, level: 2 },
      next: { notUnlocked: false, level: 3 },
      isLeveled: true,
      maxLvl: 3
    }).kind,
    'max'
  );
  assert.equal(
    detectKarmaUpgrade({
      prev: { notUnlocked: false, level: 2 },
      next: { notUnlocked: false, level: 1 },
      isLeveled: true,
      maxLvl: 3
    }),
    null
  );
});

test('the celebration styles respect prefers-reduced-motion', () => {
  const panel = source('src/containers/Home/Store/ItemPanel.tsx');
  const reduced = /@media \(prefers-reduced-motion: reduce\)/g;
  assert.ok((panel.match(reduced) || []).length >= 2, 'card glow and shimmer');
  assert.match(
    source('src/containers/Home/Store/celebrationBadge.ts'),
    /@media \(prefers-reduced-motion: reduce\) \{\s*animation: none;/
  );
  assert.match(panel, /scale\(1\.12\)/);
});

function compileGalleryPicture(pathname) {
  const ui = driver();
  const GalleryPicture = compile('src/components/GalleryPicture.tsx', {
    react: ui.hooks,
    '@emotion/css': { css },
    'react-router-dom': { Link: 'a', useLocation: () => ({ pathname }) },
    '~/components/MediaFrame': 'media-frame',
    '~/components/Texts/RichText': 'rich-text',
    '~/helpers/stringHelpers': {
      // stand-in: the real one is covered by the string helper tests
      getPlainPreviewText: (text) => (text || '').replace(/[a-z]\[|\][a-z]/g, '')
    },
    '~/components/embedCardStyles': {},
    '~/components/Modals/ImageModal': 'image-modal',
    '~/helpers/profileGalleryPicture': {
      galleryPictureUrl: (src) => `https://cdn.test${src}`
    },
    '~/constants/css': { mobileMaxWidth: '767px' },
    '~/containers/Home/Stories/FeedCard/helpers/typography': {
      HOME_FEED_MARKDOWN_FONT_REM: { desktop: 1.8, mobile: 1.7 },
      HOME_FEED_MARKDOWN_LINE_HEIGHT: 1.36,
      homeFeedMarkdownPreviewClass: 'markdown-preview'
    },
    '~/containers/Home/Stories/FeedCard/helpers/sizing': {
      removeMarkdownImageEmbeds: (text) =>
        text.replace(/!\[[^\]]*\]\([^)]*\)/g, '').trim()
    }
  }).default;
  return { ui, GalleryPicture };
}


test('feed picture posts put the caption above a flush frame that fills the slot', () => {
  const { ui, GalleryPicture } = compileGalleryPicture('/');
  const figure = ui.render(() =>
    GalleryPicture({ id: 837, src: '/p/garden.jpg', caption: 'Seeds', compact: true })
  );
  assert.equal(figure.type, 'figure');
  const [caption, media] = flat(figure.props.children);
  assert.equal(caption.type, 'figcaption');
  assert.equal(caption.props.children.props.children, 'Seeds');
  assert.equal(media.type, 'a');
  assert.equal(media.props.to, '/pictures/837');
  assert.equal(media.props['aria-label'], 'Open picture post');
  const frame = media.props.children;
  assert.equal(frame.type, 'media-frame');
  assert.equal(frame.props.fit, 'fill');
  assert.equal(frame.props.zoomable, true);
  assert.equal(frame.props.src, 'https://cdn.test/p/garden.jpg');
});

test('a picture target keeps the entire image inside one parent link', () => {
  const { ui, GalleryPicture } = compileGalleryPicture('/');
  const figure = ui.render(() =>
    GalleryPicture({
      id: 837,
      src: '/p/garden.jpg',
      caption: 'Seeds',
      embedMode: 'inline',
      linked: false
    })
  );
  const [caption, media] = flat(figure.props.children);
  assert.equal(caption.props.children.props.children, 'Seeds');
  assert.equal(media.type, 'div');
  assert.equal(media.props.children.props.fit, 'natural');
  assert.equal(media.props.children.props.zoomable, false);
});

test('a picture caption goes through RichText and its codes stay out of the alt text', () => {
  const { ui, GalleryPicture } = compileGalleryPicture('/');
  const caption = 's[first snow]s\ns[dec.4]s';
  const parts = (props) =>
    flat(
      ui.render(() =>
        GalleryPicture({ id: 837, src: '/p/garden.jpg', caption, ...props })
      ).props.children
    );
  const [feed, media] = parts({ compact: true });
  const text = feed.props.children;
  assert.equal(text.type, 'rich-text');
  assert.equal(text.props.children, caption);
  assert.equal(text.props.contentType, 'picture');
  assert.equal(text.props.contentId, 837);
  // the fixed feed slot: RichText's own two-line limit, no second clamp
  assert.equal(text.props.isPreview, true);
  assert.equal(text.props.maxLines, 2);
  assert.equal(media.props.children.props.alt, 'first snow\ndec.4');
  const quoted = parts({ embedMode: 'inline', linked: false })[0].props.children;
  assert.equal(quoted.type, 'rich-text');
  // inside the card link: a short preview, never a Show more button
  assert.equal(quoted.props.isPreview, true);
  assert.equal(quoted.props.maxLines, 3);
  const joined = parts({ embedMode: 'joined' })[0].props.children;
  assert.equal(joined.props.isPreview, false);
  assert.equal(joined.props.children, caption);
  const sections = [text, quoted, joined].map((node) => node.props.section);
  assert.equal(new Set(sections).size, 3);
});

test('picture previews leave embeds to the picture page', () => {
  const { ui, GalleryPicture } = compileGalleryPicture('/');
  const embed = '![snow](https://x.test/snow.png)';
  const shown = (caption, props) =>
    flat(
      ui.render(() =>
        GalleryPicture({ id: 837, src: '/p/garden.jpg', caption, ...props })
      ).props.children
    )[0];
  for (const props of [{ compact: true }, { embedMode: 'inline' }]) {
    assert.equal(shown(`Snow ${embed}`, props).props.children.props.children, 'Snow');
    assert.notEqual(shown(embed, props).type, 'figcaption');
  }
  assert.equal(shown(embed, {}).props.children.props.children, embed);
});

test('home feed panels clamp the photo at 520px and open the permalink', () => {
  const { ui, GalleryPicture } = compileGalleryPicture('/');
  const figure = ui.render(() =>
    GalleryPicture({ id: 837, src: '/p/garden.jpg', caption: 'Seeds' })
  );
  const [caption, media] = flat(figure.props.children);
  assert.equal(caption.type, 'figcaption');
  assert.equal(media.type, 'a');
  assert.equal(media.props.to, '/pictures/837');
  assert.equal(media.props.children.props.fit, 'clamp');
  assert.equal(media.props.children.props.maxHeight, '520px');
  assert.equal(media.props.children.props.zoomable, true);
});

test('the picture permalink shows the whole photo and zooms into the image viewer', () => {
  const { ui, GalleryPicture } = compileGalleryPicture('/pictures/837');
  const props = { id: 837, src: '/p/garden.jpg', caption: 'Seeds' };
  let figure = ui.render(() => GalleryPicture(props));
  const [caption, zoom] = flat(figure.props.children);
  assert.equal(caption.type, 'figcaption');
  assert.equal(zoom.type, 'button');
  assert.equal(zoom.props.children.props.fit, 'natural');
  assert.equal(zoom.props.children.props.maxHeight, '680px');
  zoom.props.onClick();
  figure = ui.render(() => GalleryPicture(props));
  const viewer = flat(figure.props.children).find((node) => node.type === 'image-modal');
  assert.equal(viewer.props.src, 'https://cdn.test/p/garden.jpg');
});

test('the media frame is a 14px hairline ring, covers in the feed and contains on detail', () => {
  const frame = source('src/components/MediaFrame.tsx');
  assert.match(frame, /MEDIA_FRAME_RADIUS = '14px'/);
  assert.match(frame, /border-radius: \$\{MEDIA_FRAME_RADIUS\}/);
  assert.match(frame, /border: 1px solid rgba\(15, 23, 42, 0\.08\)/);
  assert.match(frame, /background: #f8fafc/);
  assert.match(frame, /overflow: hidden/);
  assert.match(frame, /&\[data-media-frame='fill'\][\s\S]*?object-fit: cover/);
  assert.match(frame, /&\[data-media-frame='clamp'\][\s\S]*?object-fit: cover/);
  assert.match(frame, /&\[data-media-frame='natural'\][\s\S]*?object-fit: contain/);
  assert.match(frame, /cursor: zoom-in/);
  const preview = source('src/components/ContentFileViewer/ImagePreview.tsx');
  assert.match(preview, /if \(framed && !compactMode && !isThumb && !fillPreview\)/);
  const fileViewer = source('src/components/ContentPanel/Body/MainContent/FileViewer.tsx');
  assert.match(fileViewer, /framedImage=\{contentType === 'subject'\}/);
});

test('picture posts get their own feed slot sized in step with the CSS', () => {
  const sizing = source('src/containers/Home/Stories/FeedCard/helpers/sizing.ts');
  assert.match(sizing, /if \(kind === 'picture'\) return 'picture-post';/);
  assert.match(sizing, /'picture-post': \{ desktop: 46, mobile: 42 \}/);
  assert.match(
    source('src/containers/Home/Stories/FeedCard/Body/styles/panelPreviewStyles.ts'),
    /--size-picture-post \{\s*height: max\(46rem, 460px\);/
  );
  assert.match(
    source('src/containers/Home/Stories/FeedCard/Body/styles/mobilePreviewStyles.ts'),
    /--size-picture-post \{\s*height: max\(42rem, 420px\);/
  );
});

test('Spotlight thumbnails take the artwork shape', () => {
  const { spotlightThumbShape } = compile(
    'src/containers/Home/Stories/Featured/spotlightThumbShape.ts',
    {}
  );
  assert.equal(spotlightThumbShape(320, 128), 'wide', 'Quest fort painting');
  assert.equal(spotlightThumbShape(1400, 788), 'wide', 'Quest world painting');
  assert.equal(spotlightThumbShape(600, 800), 'portrait', 'Arena boss');
  assert.equal(spotlightThumbShape(512, 512), 'square');
  assert.equal(spotlightThumbShape(0, 0), 'square');
});
