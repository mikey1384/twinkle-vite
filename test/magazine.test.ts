import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import {
  canvasHeight,
  launchSlot,
  onlineText
} from '../src/containers/Magazine/issue01';
import {
  editionSearch,
  pageNumber,
  resolvePageLink,
  type Issue,
  safeDestination,
  spread
} from '../src/containers/Magazine/issue';
import {
  createMagazineReturnTracker,
  resolveMagazineReturnTarget,
  sanitizeMagazineReturnPath
} from '../src/containers/Magazine/returnNavigation';
import { validateEvent } from '../src/helpers/analyticsEvents';

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: '' };
    }
    return nextLoad(url, context);
  }
});

test('desktop spreads pair the two halves of artwork, with one cover at either end', () => {
  let page = 1;
  const seen: number[] = [];
  while (true) {
    const { first, last, next } = spread(page, 28, true);
    seen.push(first);
    if (first !== last) seen.push(last);
    if (last === 28) break;
    assert.equal(spread(next, 28, true).previous, first);
    page = next;
  }
  assert.deepEqual(
    seen,
    Array.from({ length: 28 }, (_, i) => i + 1)
  );
  assert.deepEqual(spread(19, 28, true), {
    first: 18,
    last: 19,
    previous: 16,
    next: 20
  });
  assert.deepEqual(spread(19, 28, false), {
    first: 19,
    last: 19,
    previous: 18,
    next: 20
  });
});

test('invalid bookmark or link values always have a readable fallback', () => {
  for (const value of [null, '-1', '29', '18.5', 'NaN'])
    assert.equal(pageNumber(value, 28), 1);
  assert.equal(pageNumber('18', 28), 18);
  for (const href of [
    '//example.org',
    '/\\example.org',
    '/\t/example.org',
    'javascript:void(0)',
    'https://example.org'
  ])
    assert.equal(safeDestination(href), false);
  for (const href of [
    '/app/363/visit-mountains1-107',
    '/magazine/1?page=3',
    'tel:+123',
    'mailto:help@example.org'
  ])
    assert.equal(safeDestination(href), true);
});

test('magazine event fields omit player details and the full destination', () => {
  const safe = { issue_number: 1, page_number: 18, app_id: 363 };
  assert.deepEqual(
    validateEvent('magazine_launch', {
      ...safe,
      member_id: 7,
      href: '/app/363/visit-mountains1-107'
    }),
    safe
  );
});

test('switching languages keeps the same story and email context, English is canonical', () => {
  const entry = new URLSearchParams('page=19&utm_source=email');
  const korean = editionSearch(entry, 'ko');
  assert.equal(korean, '?page=19&utm_source=email&lang=ko');
  assert.equal(
    editionSearch(new URLSearchParams(korean), 'en'),
    '?page=19&utm_source=email'
  );
  assert.equal(editionSearch(new URLSearchParams('lang=ko'), 'en'), '');
  assert.equal(editionSearch(new URLSearchParams(), 'ko'), '?lang=ko');
  assert.equal(entry.get('lang'), null);
});

test('reader links localize shelf and issue URLs and validate page independently of query order', () => {
  const issue: Issue = {
    issue: 1,
    language: 'ko',
    title: '',
    cover: '',
    pdf: '',
    pages: new Array(28)
  };
  const resolve = (href: string) =>
    resolvePageLink(href, issue, 'https://www.twin-kle.com');
  assert.deepEqual(resolve('/magazine'), {
    target: '/magazine?lang=ko',
    page: null
  });
  assert.deepEqual(resolve('/magazine/2'), {
    target: '/magazine/2?lang=ko',
    page: null
  });
  assert.deepEqual(resolve('/magazine/1?lang=en&page=19&lang=ko#story'), {
    target: '/magazine/1?lang=ko&page=19#story',
    page: 19
  });
  assert.deepEqual(resolve('/magazine/1?page=18&lang=ko'), {
    target: '/magazine/1?page=18&lang=ko',
    page: 18
  });
  assert.equal(resolve('/magazine/1?page=29&lang=ko').page, 1);
  assert.equal(resolve('/app/363?mode=demo').target, '/app/363?mode=demo');
  assert.equal(
    resolve('mailto:help@example.org').target,
    'mailto:help@example.org'
  );
  issue.language = 'en';
  assert.equal(
    resolve('/magazine/1?page=18&lang=ko').target,
    '/magazine/1?page=18'
  );
});

test('English and Korean web actions fit inside their actual game links and replace print directions', () => {
  for (const edition of ['', 'ko/']) {
    const path = new URL(
      '../public/magazine-assets/1/' + edition + 'manifest.json',
      import.meta.url
    );
    const issue: Issue = JSON.parse(readFileSync(path, 'utf8'));
    const launches: string[] = [];
    for (const page of issue.pages) {
      assert.doesNotMatch(onlineText(issue.issue, page.text), /scan|QR|스캔/i);
      for (const link of page.links) {
        const tile = launchSlot(issue.issue, page.number, link);
        if (!tile) continue;
        const { x, y, width, height } = tile;
        const epsilon = 0.006;
        assert.ok(
          x / 6 >= link.x - epsilon &&
            (x + width) / 6 <= link.x + link.w + epsilon,
          'width on page ' + page.number
        );
        assert.ok(
          (y * 100) / canvasHeight >= link.y - epsilon &&
            ((y + height) * 100) / canvasHeight <= link.y + link.h + epsilon,
          'height on page ' + page.number
        );
        launches.push(page.number + ':' + link.href);
      }
    }
    assert.deepEqual(launches, [
      '2:/',
      '3:/videos',
      '4:/app/2813',
      '6:/build',
      '8:/grammarbles',
      '9:/grammarbles',
      '10:/app/2',
      '10:/app/316',
      '11:/app/1499',
      '12:/app/1366',
      '13:/app/2799',
      '14:/chat/vocabulary',
      ...[18, 19, 21].map((page) => page + ':/app/363/visit-mountains1-107'),
      '22:/build/community/recent',
      '24:/daily-reflection',
      '28:/'
    ]);
  }
});

test('Issue 01 renders web LaunchArt overlays, captions, and mini previews while Issue 02+ renders none', async () => {
  const { LaunchArt, Preview, ReaderCaptions } = await import(
    '../src/containers/Magazine/LaunchArt'
  );
  const manifestPath = new URL(
    '../public/magazine-assets/1/manifest.json',
    import.meta.url
  );
  const issue01: Issue = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const page4 = issue01.pages[3];
  const page18 = issue01.pages[17];
  const page4LaunchLink = page4.links.find((link) =>
    Boolean(launchSlot(1, page4.number, link))
  );
  assert.ok(page4LaunchLink, 'expected Issue 01 page 4 launch link');

  // Issue 01 renders LaunchArt button, ReaderCaptions, and mini preview badge
  const issue1Art = renderToStaticMarkup(
    React.createElement(LaunchArt, {
      issueNumber: 1,
      page: page4,
      link: page4LaunchLink,
      language: 'en'
    })
  );
  assert.match(issue1Art, /tw-launch-tile/);
  assert.match(issue1Art, /Play!/);

  const issue1CaptionsEn = renderToStaticMarkup(
    React.createElement(ReaderCaptions, {
      issueNumber: 1,
      number: 18,
      language: 'en'
    })
  );
  assert.match(issue1CaptionsEn, /Tap Visit/);
  assert.match(issue1CaptionsEn, /TAP TO VISIT FIRESTAR/);

  const issue1CaptionsKo = renderToStaticMarkup(
    React.createElement(ReaderCaptions, {
      issueNumber: 1,
      number: 2,
      language: 'ko'
    })
  );
  assert.match(issue1CaptionsKo, /오른쪽 버튼을 눌러 트윈클을 열어 보세요/);

  const issue1Preview = renderToStaticMarkup(
    React.createElement(Preview, { issueNumber: 1, page: page4 })
  );
  assert.match(issue1Preview, /class="tw-mini"/);
  assert.match(issue1Preview, /aria-hidden="true"/);

  // Issue 02+ renders ZERO Issue 01 overlays, captions, mini badges, or transcript rewrites
  for (const futureIssue of [2, 3]) {
    assert.equal(launchSlot(futureIssue, page4.number, page4LaunchLink), undefined);
    assert.equal(onlineText(futureIssue, page18.text), page18.text);
    assert.equal(
      renderToStaticMarkup(
        React.createElement(LaunchArt, {
          issueNumber: futureIssue,
          page: page4,
          link: page4LaunchLink,
          language: 'en'
        })
      ),
      ''
    );
    for (const pageNum of [2, 3, 18]) {
      for (const language of ['en', 'ko'] as const) {
        assert.equal(
          renderToStaticMarkup(
            React.createElement(ReaderCaptions, {
              issueNumber: futureIssue,
              number: pageNum,
              language
            })
          ),
          ''
        );
      }
    }
    const futurePreview = renderToStaticMarkup(
      React.createElement(Preview, { issueNumber: futureIssue, page: page4 })
    );
    assert.match(futurePreview, /<img/);
    assert.doesNotMatch(futurePreview, /aria-hidden="true"/);
  }
});

test('shelf mini-thumbnail CSS cannot be clobbered by .tw-stories span and hover rules are fine-pointer scoped', () => {
  const indexSource = readFileSync(
    new URL('../src/containers/Magazine/index.tsx', import.meta.url),
    'utf8'
  );
  const magazineCssImport = indexSource.indexOf("import './magazine.css';");
  const readerImport = indexSource.indexOf("import Reader from './Reader';");
  const launchArtImport = indexSource.indexOf("from './LaunchArt';");
  assert.ok(magazineCssImport >= 0, 'index.tsx must import magazine.css');
  assert.ok(
    magazineCssImport < readerImport && magazineCssImport < launchArtImport,
    'magazine.css must be imported before Reader and LaunchArt so launch.css wins the cascade'
  );

  const launchCss = readFileSync(
    new URL('../src/containers/Magazine/launch.css', import.meta.url),
    'utf8'
  );
  // Specificity: .tw-stories .tw-mini > span (0,2,1) beats .tw-stories span (0,1,1)
  assert.match(
    launchCss,
    /\.tw-stories\s+\.tw-mini\s*>\s*span[\s\S]*?font-size:\s*5cqw;/
  );
  assert.match(
    launchCss,
    /\.tw-stories\s+\.tw-mini\s*>\s*span[\s\S]*?color:\s*#081530;/
  );

  // Every :hover rule in launch.css must be inside @media (hover: hover) and (pointer: fine)
  const hoverRuleBlocks = launchCss.match(/@media\s*\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)\s*\{[\s\S]*?\}\s*\}/g) || [];
  const withoutFineHover = hoverRuleBlocks.reduce(
    (acc, block) => acc.replace(block, ''),
    launchCss
  );
  assert.doesNotMatch(
    withoutFineHover,
    /:hover/,
    'all :hover rules in launch.css must be scoped under @media (hover: hover) and (pointer: fine)'
  );
});

test('logo return navigation returns to previous Twinkle page and rejects untrusted or magazine URLs', () => {
  const origin = 'https://www.twin-kle.com';

  // Accepts valid internal paths and same-origin non-magazine URLs
  assert.equal(sanitizeMagazineReturnPath('/explore', origin), '/explore');
  assert.equal(
    sanitizeMagazineReturnPath('/explore?tab=videos#top', origin),
    '/explore?tab=videos#top'
  );
  assert.equal(
    sanitizeMagazineReturnPath('https://www.twin-kle.com/explore?p=2', origin),
    '/explore?p=2'
  );

  // Rejects cross-origin, protocol-relative, backslash, normalized double-slash,
  // scheme, whitespace, and magazine self-loops
  for (const unsafe of [
    'https://evil.example/explore',
    'http://www.twin-kle.com/explore',
    'https://www.twin-kle.com//evil.com',
    'https://www.twin-kle.com/\\evil.com',
    '/a/..//evil.com',
    '//evil.example/explore',
    '/\\evil.example/explore',
    'javascript:alert(1)',
    'data:text/html,hi',
    '/explore\nSet-Cookie: a=1',
    '/magazine',
    '/magazine/',
    '/magazine/1?page=4',
    'https://www.twin-kle.com/magazine/1',
    '',
    null,
    undefined
  ]) {
    assert.equal(
      sanitizeMagazineReturnPath(unsafe, origin),
      null,
      'expected unsafe return candidate to be rejected: ' + String(unsafe)
    );
  }

  // Direct visit / external referrer falls back cleanly to '/'
  assert.deepEqual(
    resolveMagazineReturnTarget({
      referrer: 'https://mail.google.com/mail/u/0/',
      sessionReturnTo: '/explore',
      documentNavigationType: 'navigate',
      currentOrigin: origin
    }),
    { to: '/', useHistoryBack: false }
  );

  // Reload preserves session-stored Twinkle return path
  assert.deepEqual(
    resolveMagazineReturnTarget({
      referrer: '',
      sessionReturnTo: '/explore',
      documentNavigationType: 'reload',
      currentOrigin: origin
    }),
    { to: '/explore', useHistoryBack: false }
  );

  // Full-page navigation from same-origin Twinkle page uses referrer
  assert.deepEqual(
    resolveMagazineReturnTarget({
      referrer: 'https://www.twin-kle.com/explore',
      documentNavigationType: 'navigate',
      currentOrigin: origin
    }),
    { to: '/explore', useHistoryBack: false }
  );
});

test('return tracker preserves exact SPA origin across edition switches, shelf->reader, and modals', () => {
  const store = new Map<string, string>();
  let historyIdx = 1;
  let referrer = '';
  let navType = 'navigate';

  const tracker = createMagazineReturnTracker({
    storage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
      removeItem: (k) => {
        store.delete(k);
      }
    },
    getCurrentOrigin: () => 'https://www.twin-kle.com',
    getReferrer: () => referrer,
    getHistoryIdx: () => historyIdx,
    getDocumentNavigationType: () => navType
  });

  // 1. User visits /explore (idx 1) -> clicks Magazine shelf (/magazine, idx 2)
  tracker.observe({ pathname: '/explore', key: 'exp1' }, 'PUSH');
  historyIdx = 2;
  tracker.observe(
    {
      pathname: '/magazine',
      key: 'mag1',
      state: { magazineReturnTo: '/explore' }
    },
    'PUSH'
  );
  assert.deepEqual(tracker.getDestination({ magazineReturnTo: '/explore' }), {
    to: '/explore',
    useHistoryBack: true
  });

  // 2. Switching language via REPLACE keeps depth=1 so logo still uses history back
  tracker.observe(
    {
      pathname: '/magazine',
      search: '?lang=ko',
      key: 'mag1-ko',
      state: { magazineReturnTo: '/explore' }
    },
    'REPLACE'
  );
  assert.deepEqual(tracker.getDestination({ magazineReturnTo: '/explore' }), {
    to: '/explore',
    useHistoryBack: true
  });

  // 3. Navigating deeper from shelf -> reader (idx 3, PUSH) keeps '/explore' but disables history(-1)
  historyIdx = 3;
  tracker.observe(
    {
      pathname: '/magazine/1',
      search: '?page=1',
      key: 'mag2',
      state: { magazineReturnTo: '/explore' }
    },
    'PUSH'
  );
  assert.deepEqual(tracker.getDestination({ magazineReturnTo: '/explore' }), {
    to: '/explore',
    useHistoryBack: false
  });

  // 4. Returning via POP back to entry restores useHistoryBack=true
  historyIdx = 2;
  tracker.observe(
    {
      pathname: '/magazine',
      key: 'mag1',
      state: { magazineReturnTo: '/explore' }
    },
    'POP'
  );
  assert.deepEqual(tracker.getDestination({ magazineReturnTo: '/explore' }), {
    to: '/explore',
    useHistoryBack: true
  });

  // 5. Navigating out to a game (/app/2813, idx 3) then Browser Back to /magazine (idx 2)
  // must NOT use history(-1) to the game, and must NEVER treat /app/2813 as return target
  // even when location.state is absent (uses session-saved '/explore' instead).
  historyIdx = 3;
  tracker.observe({ pathname: '/app/2813', key: 'app1' }, 'PUSH');
  historyIdx = 2;
  // Before observe runs (pending render), still must not pick /app/2813
  assert.deepEqual(tracker.getDestination(null), {
    to: '/explore',
    useHistoryBack: false
  });
  tracker.observe({ pathname: '/magazine', key: 'mag1' }, 'POP');
  assert.deepEqual(tracker.getDestination(null), {
    to: '/explore',
    useHistoryBack: false
  });
  assert.deepEqual(tracker.getDestination({ magazineReturnTo: '/explore' }), {
    to: '/explore',
    useHistoryBack: false
  });

  // 5b. Fail closed when historyIdx is null (e.g. non-router pushState) or 0
  for (const badIdx of [null, 0] as const) {
    let idx: number | null = badIdx === null ? null : 0;
    const failClosed = createMagazineReturnTracker({
      getCurrentOrigin: () => 'https://www.twin-kle.com',
      getReferrer: () => '',
      getHistoryIdx: () => idx,
      getDocumentNavigationType: () => 'navigate'
    });
    failClosed.observe({ pathname: '/explore', key: 'exp-fc' }, 'PUSH');
    idx = badIdx;
    failClosed.observe(
      {
        pathname: '/magazine',
        key: 'mag-fc',
        state: { magazineReturnTo: '/explore' }
      },
      'PUSH'
    );
    assert.deepEqual(
      failClosed.getDestination({ magazineReturnTo: '/explore' }),
      { to: '/explore', useHistoryBack: false },
      'must fail closed on historyIdx=' + String(badIdx)
    );
  }

  // 6. Fresh direct tracker with external referrer falls back to '/'
  referrer = 'https://external.example/';
  navType = 'navigate';
  const directTracker = createMagazineReturnTracker({
    storage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
      removeItem: (k) => {
        store.delete(k);
      }
    },
    getCurrentOrigin: () => 'https://www.twin-kle.com',
    getReferrer: () => referrer,
    getHistoryIdx: () => 0,
    getDocumentNavigationType: () => navType
  });
  directTracker.observe({ pathname: '/magazine', key: 'direct' }, 'POP');
  assert.deepEqual(directTracker.getDestination(null), {
    to: '/',
    useHistoryBack: false
  });
});

test('Brand links to previous Twinkle page from state and falls back to / when direct or unsafe', async () => {
  const { Brand } = await import('../src/containers/Magazine/Header');

  const fromExplore = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      {
        initialEntries: [
          { pathname: '/magazine', state: { magazineReturnTo: '/explore' } }
        ]
      },
      React.createElement(Brand, { language: 'en' })
    )
  );
  assert.match(fromExplore, /href="\/explore"/);

  const direct = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/magazine'] },
      React.createElement(Brand, { language: 'en' })
    )
  );
  assert.match(direct, /href="\/"/);

  const unsafeState = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      {
        initialEntries: [
          {
            pathname: '/magazine',
            state: { magazineReturnTo: 'https://evil.example/phish' }
          }
        ]
      },
      React.createElement(Brand, { language: 'en' })
    )
  );
  assert.match(unsafeState, /href="\/"/);
});

test('Magazine scroll performance regressions stay eliminated (no background-attachment fixed, isolated starfield, async images, fine-pointer hover)', () => {
  const magazineCss = readFileSync(
    new URL('../src/containers/Magazine/magazine.css', import.meta.url),
    'utf8'
  );
  const discussionCss = readFileSync(
    new URL('../src/containers/Magazine/discussion.css', import.meta.url),
    'utf8'
  );
  const indexSource = readFileSync(
    new URL('../src/containers/Magazine/index.tsx', import.meta.url),
    'utf8'
  );
  const readerSource = readFileSync(
    new URL('../src/containers/Magazine/Reader.tsx', import.meta.url),
    'utf8'
  );
  const launchArtSource = readFileSync(
    new URL('../src/containers/Magazine/LaunchArt.tsx', import.meta.url),
    'utf8'
  );
  const heroSource = readFileSync(
    new URL(
      '../src/containers/Explore/Discover/DiscoverNewspaperHero.tsx',
      import.meta.url
    ),
    'utf8'
  );

  // Never use background-attachment: fixed or paint SVG starfield directly on a scrolling element
  assert.doesNotMatch(magazineCss, /background-attachment\s*:\s*fixed/);
  assert.match(
    magazineCss,
    /\.tw-shelf-backdrop\s*\{[\s\S]*?background-image:\s*url\("data:image\/svg\+xml[\s\S]*?transform:\s*translateZ\(0\)/
  );
  assert.match(
    magazineCss,
    /\.tw-shelf-scroll\s*\{[\s\S]*?overflow-y:\s*auto;/
  );
  // Giant 8rem Gaussian blur box-shadow replaced with radial-gradient halo
  assert.doesNotMatch(magazineCss, /0\s+0\s+8rem/);
  assert.match(magazineCss, /\.tw-cover::before\s*\{[\s\S]*?radial-gradient/);

  // Every :hover rule in magazine.css and discussion.css must be fine-pointer scoped
  for (const [name, cssText] of [
    ['magazine.css', magazineCss],
    ['discussion.css', discussionCss]
  ] as const) {
    const hoverBlocks =
      cssText.match(
        /@media\s*\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)\s*\{[\s\S]*?\}\s*\}/g
      ) || [];
    const stripped = hoverBlocks.reduce(
      (acc, block) => acc.replace(block, ''),
      cssText
    );
    assert.doesNotMatch(
      stripped,
      /:hover/,
      `all :hover rules in ${name} must be scoped under @media (hover: hover) and (pointer: fine)`
    );
  }

  // No unthrottled scroll listeners or setState-on-scroll in Magazine components
  for (const src of [indexSource, readerSource, launchArtSource]) {
    assert.doesNotMatch(src, /addEventListener\(\s*['"]scroll['"]/);
  }

  // Images use async decoding so scrolling never stalls on main-thread WebP decode
  assert.match(indexSource, /decoding="async"/);
  assert.match(readerSource, /decoding="async"/);
  assert.match(launchArtSource, /decoding="async"/);

  // Discover hero Magazine links pass magazineReturnTo state and save scroll anchor
  assert.match(heroSource, /magazineReturnTo/);
  assert.match(heroSource, /saveScrollAnchorForElement/);

  // Brand guards navigate(-1) against double-click and stale history key
  const headerSource = readFileSync(
    new URL('../src/containers/Magazine/Header.tsx', import.meta.url),
    'utf8'
  );
  assert.match(headerSource, /navigatingBackRef/);
  assert.match(headerSource, /window\.history\.state\?\.key\s*!==\s*location\.key/);

  // usePageGestures keeps only zoomed boolean in React state and never binds transform via JSX style
  const gesturesSource = readFileSync(
    new URL('../src/containers/Magazine/usePageGestures.ts', import.meta.url),
    'utf8'
  );
  assert.match(gesturesSource, /const \[zoomed, setZoomed\] = useState\(false\)/);
  assert.match(gesturesSource, /useLayoutEffect\(\(\) => \{\s*syncTransform\(\);/);
  assert.doesNotMatch(gesturesSource, /style:\s*\{\s*transform:/);
});
