import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import StudioPage, {
  Edition
} from '../src/containers/Profile/Body/Highlights/Studio';
import {
  consentChange,
  toggle,
  type Preferences,
  type Projection,
  type Studio,
  type HighlightsApi,
  type Item
} from '../src/containers/Profile/Body/Highlights/model';
const app: Item = {
  section: 'builds',
  id: 42,
  title: 'My game',
  detail: '6 players',
  suggested: true
};
const p: Preferences = {
  theme: 'pixel',
  coverStyle: 'horizon',
  layoutMode: 'spotlight',
  sectionOrder: ['posts', 'builds', 'comments', 'mastery'],
  hiddenSections: ['comments'],
  heroBuildId: 42,
  spotlight: { type: 'build', id: 42 },
  selectedBuildIds: [42],
  selectedPostIds: [],
  selectedCommentIds: [9],
  selectedMetricKeys: [],
  customTagline: null,
  showEditorNote: true,
  visibility: 'private'
};
const view: Projection = {
  theme: p.theme,
  coverStyle: p.coverStyle,
  layoutMode: p.layoutMode,
  username: 'Sam',
  tagline: '<Hello>',
  notes: ['Game creator'],
  banner: null,
  spotlight: app,
  groups: [{ section: 'builds', items: [app] }]
};
const studio: Studio = {
  revision: 2,
  id: 5,
  memberCustomizationJson: p,
  linkExpiresAt: null,
  needsReview: false,
  candidates: [
    app,
    { section: 'comments', id: 9, title: 'Hidden comment', detail: '3 recs' }
  ]
};
test('studio includes editable hidden cards, choices and explicit privacy controls', () => {
  const html = renderToStaticMarkup(
    React.createElement(StudioPage, {
      initial: { projection: view, studio },
      api: {} as HighlightsApi
    })
  );
  for (const text of [
    'Page settings',
    'Hidden comment',
    'Customize',
    'Outsider View',
    'Everyone on Twinkle',
    'Share Link',
    'Only me',
    'Twinkle Friends',
    'textarea',
    'canvas',
    'My game',
    'Game creator'
  ])
    assert.ok(html.includes(text), text);
  const removed = toggle(p, app);
  assert.deepEqual(removed.selectedBuildIds, []);
  assert.equal(removed.heroBuildId, null);
  assert.equal(removed.spotlight, null);
  assert.deepEqual(toggle(removed, app, true), p);
});
test('public highlights show public status and one-click save options', () => {
  const publicPrefs: Preferences = { ...p, visibility: 'public' };
  const html = renderToStaticMarkup(
    React.createElement(StudioPage, {
      initial: {
        projection: view,
        studio: { ...studio, memberCustomizationJson: publicPrefs },
        previewHash: 'pub-hash'
      },
      api: {} as HighlightsApi
    })
  );
  assert.match(html, /Now visible to everyone on Twinkle\./);
  assert.match(html, /Review &amp; save/);
  assert.match(html, /value="public" selected=""/);
});
test('covers show real work or words, and link to them', () => {
  const words: Item = {
    section: 'comments',
    id: 9,
    title: 'Is tracing okay?',
    detail: '1 rec',
    excerpt: 'Credit the artist.',
    date: '2026-12-21'
  };
  const render = (v: Partial<Projection>) =>
    renderToStaticMarkup(
      React.createElement(Edition, { view: { ...view, spotlight: null, ...v } })
    );
  const quoted = render({
    coverStyle: 'gradient',
    groups: [{ section: 'comments', items: [words] }]
  });
  assert.match(quoted, /class="gradient quote" href="\/comments\/9"/);
  assert.equal(quoted.split('Credit the artist.').length, 2);
  assert.doesNotMatch(quoted, /No highlights to show/);
  const pictured = { ...app, thumbnailUrl: 'https://example.com/a.png' };
  const art = render({
    coverStyle: 'banner',
    banner: pictured,
    groups: [{ section: 'builds', items: [pictured] }]
  });
  assert.equal(
    art.match(/<img[^>]+src="https:\/\/example\.com\/a\.png"/g)?.length,
    2
  );
  assert.doesNotMatch(render({ coverStyle: 'gradient' }), /class="gradient quote"/);
});
test('outsider renders the same edition as visitors plus only a return bar', () => {
  const visitor = renderToStaticMarkup(React.createElement(Edition, { view }));
  const outside = renderToStaticMarkup(
    React.createElement(Edition, { view, back: () => {} })
  );
  assert.ok(outside.endsWith(visitor));
  assert.match(outside, /Back to editing/);
  assert.match(outside, /&lt;Hello&gt;/);
  assert.match(outside, /href="\/app\/42"/);
  assert.doesNotMatch(
    outside,
    /Customize|textarea|Hidden comment|Page settings|Share Link|Suggested|In the Conversation/
  );
});
test('only confirmed nonempty previews can be shared', () => {
  const preview = { projection: view, previewHash: 'proof' };
  for (const visibility of ['public', 'friends', 'link'] as const) {
    const prefs = { ...p, visibility };
    assert.equal(consentChange(2, prefs, preview, false), null);
    assert.equal(
      consentChange(
        2,
        prefs,
        { ...preview, projection: { ...view, groups: [] } },
        true
      ),
      null
    );
    assert.deepEqual(consentChange(2, prefs, preview, true), {
      revision: 2,
      memberCustomizationJson: prefs,
      previewHash: 'proof',
      confirmVisibilityChange: true
    });
  }
  assert.deepEqual(consentChange(2, p, preview, false), {
    revision: 2,
    memberCustomizationJson: p
  });
});
test('link remount, outsider preview, confirmed save and mint in the Studio', async (t) => {
  const require = createRequire(import.meta.url);
  const { chromium } = require(
    require.resolve('playwright', {
      paths: [process.cwd(), homedir() + '/.npm-packages/lib']
    })
  );
  const startup = readFileSync('index.html', 'utf8')
    .split('// Remove unlisted highlights')[1]
    .split('// Capture and immediately')[0];
  const metric: Item = {
    section: 'mastery',
    id: 'words',
    title: 'Word Master',
    detail: '8 battles',
    value: '2,087',
    unit: 'words discovered',
    badge: 'Top 25%'
  };
  const projection = {
    ...view,
    groups: [...view.groups, { section: 'mastery', items: [metric] }]
  };
  const bundle = await build({
    bundle: true,
    write: false,
    outdir: 'out',
    define: {
      'process.env.NODE_ENV': '"production"',
      'import.meta.env': '{}'
    },
    stdin: {
      resolveDir: process.cwd(),
      loader: 'tsx',
      contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {MemoryRouter,useNavigate} from 'react-router-dom';
      import Highlights from './src/containers/Profile/Body/Highlights';
      const studio=${JSON.stringify(studio)};
      const projection=${JSON.stringify(projection)};
      const data=p=>({projection:{...projection,theme:p.theme},visitorProjection:{...projection,theme:p.theme,tagline:'Visitor '+p.visibility},previewHash:'hash-'+p.visibility});
      function save(kind,change){
        window.calls.push([kind,change]);
        studio.revision++;
        studio.memberCustomizationJson=change.memberCustomizationJson;
        if(kind==='mint')studio.linkExpiresAt=Date.now()/1000+3600;
        return {...data(studio.memberCustomizationJson),studio:{...studio},token:kind==='mint'?'newtoken':undefined};
      }
      window.calls=[];
      window.api={
        loadHighlights:async(name,token)=>{
          window.calls.push(['load',token]);
          return {...data(studio.memberCustomizationJson),studio};
        },
        previewHighlights:async(id,p)=>{window.calls.push(['preview',p.visibility]);return data(p)},
        saveHighlights:async(id,c)=>save('save',c),
        manageHighlightsLink:async(id,c)=>save('mint',c)
      };
      function Page(){
        const navigate=useNavigate();
        window.remount=()=>navigate('/');
        return <Highlights username="Sam"/>;
      }
      createRoot(document.getElementById('root')).render(<MemoryRouter><Page/></MemoryRouter>);
    `
    },
    plugins: [
      {
        name: 'profile-context',
        setup(builder) {
          builder.onResolve({ filter: /^~\/contexts$/ }, () => ({
            path: 'contexts',
            namespace: 'fixture'
          }));
          builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
            contents:
              'export const useAppContext=f=>f({requestHelpers:window.api}),useKeyContext=f=>f({myState:{userId:2}})'
          }));
        }
      }
    ]
  });
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.route('**/*', (route: any) =>
    route.fulfill({
      contentType: 'text/html',
      body:
        '<script>' +
        startup.slice(startup.indexOf('(function')) +
        '</script><div id="root"></div>'
    })
  );
  await page.goto('http://localhost/users/Sam/highlights#token=secret');
  for (const file of bundle.outputFiles) {
    if (file.path.endsWith('.css'))
      await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  const calls = () => page.evaluate('window.calls');
  await button('Outsider View').waitFor();
  assert.doesNotMatch(page.url(), /#/);
  await page.evaluate(
    "history.replaceState(null,'','/users/sam/highlights/');window.remount()"
  );
  await page.waitForFunction('window.calls.length===2');
  assert.deepEqual(await calls(), [
    ['load', 'secret'],
    ['load', 'secret']
  ]);
  assert.equal(
    await page.evaluate(
      "history.replaceState(null,'','/users/Other/highlights');window.__highlightsToken()"
    ),
    undefined
  );
  async function outside(visibility: string, note: RegExp) {
    await button('Outsider View').click();
    await page.getByText('Visitor ' + visibility).waitFor();
    assert.equal(
      await page.locator('.controls,textarea,.tools,.tray').count(),
      0
    );
    assert.match(await page.locator('.return').innerText(), note);
    await button('← Back to editing').click();
  }
  await outside('private', /Private preview/);
  for (const [visibility, action, kind] of [
    ['public', 'Review & share', 'save'],
    ['friends', 'Review & share', 'save'],
    ['link', 'Create link', 'mint']
  ]) {
    await page
      .locator('select')
      .filter({ has: page.locator('option[value="friends"]') })
      .selectOption(visibility);
    await outside(visibility, /unsaved changes/);
    await button(action).click();
    assert.deepEqual((await calls()).at(-1), ['preview', visibility]);
    if (visibility === 'public') {
      await page.getByText(/everyone on Twinkle/i).first().waitFor();
    }
    await button('Confirm sharing').click();
    await page.getByText('Saved', { exact: true }).waitFor();
    const [method, change] = (await calls()).at(-1);
    assert.equal(method, kind);
    assert.equal(change.previewHash, 'hash-' + visibility);
    assert.equal(change.confirmVisibilityChange, true);
    await outside(visibility, /exactly what visitors see/);
  }
  // Switching back to Only me saves immediately without a share-confirmation step.
  await page
    .locator('select')
    .filter({ has: page.locator('option[value="friends"]') })
    .selectOption('public');
  await button('Review & share').click();
  await button('Confirm sharing').click();
  await page.getByText('Now visible to everyone on Twinkle.').waitFor();
  await page
    .locator('select')
    .filter({ has: page.locator('option[value="friends"]') })
    .selectOption('private');
  await button('Make private').click();
  await page.getByText('Saved', { exact: true }).waitFor();
  await page.getByText('Now visible to only you.').waitFor();
  await outside('private', /Private preview/);
  // Re-mint link so Copy link check below stays exercised.
  await page
    .locator('select')
    .filter({ has: page.locator('option[value="friends"]') })
    .selectOption('link');
  await button('Create link').click();
  await button('Confirm sharing').click();
  await page.getByText('Saved', { exact: true }).waitFor();
  assert.ok(await button('Copy link').isEnabled());
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    // Phones fold the settings behind one button; wider screens show them.
    assert.equal(await page.getByLabel('Theme').isVisible(), width > 640);
    if (width <= 640) await button('Page settings').click();
    for (const theme of ['clean', 'midnight', 'ink', 'pixel']) {
      await page.getByLabel('Theme').selectOption(theme);
      const badge = page.locator('.member-studio.' + theme + ' .percentile');
      await badge.waitFor();
      assert.equal(await badge.innerText(), 'Top 25%');
      assert.equal(
        await page.locator('.stat strong small').innerText(),
        'words discovered'
      );
      assert.ok(
        await badge.evaluate((el: HTMLElement) => {
          const rect = el.getBoundingClientRect();
          const value = el
            .closest('.stat')!
            .querySelector('strong')!
            .getBoundingClientRect();
          return (
            rect.right <= value.left &&
            rect.height < 26 &&
            document.documentElement.scrollWidth <= innerWidth
          );
        }),
        theme + ' ' + width
      );
    }
  }
});
