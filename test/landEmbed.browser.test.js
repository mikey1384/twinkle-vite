import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE ||
    '/Users/mikey/.npm-packages/lib/node_modules/playwright'
);
const repo = fileURLToPath(new URL('..', import.meta.url));
// LAND_EMBED_SHOTS: a folder for pictures; LAND_EMBED_PICTURE: a jpg for the card.
const shots = process.env.LAND_EMBED_SHOTS;
const picture = process.env.LAND_EMBED_PICTURE;

// The real link routing (InternalComponent) and card, with the website's
// services replaced. All network is answered here.
const fixture = `
import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter,useLocation} from 'react-router-dom';
import InternalComponent from './src/components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent';
function Probe(){const l=useLocation();window.at={path:l.pathname,state:l.state};return null;}
function Fixture(){
 const [c,set]=useState({id:1});
 window.show=v=>{window.clicks=0;set({...v});};
 window.loadLand=async land=>{window.asked.push(land);if(window.answer==='fail')throw Error('offline');return {card:window.answer==='old'?undefined:window.answer};};
 return <MemoryRouter key={c.id}><Probe/><main onClick={()=>window.clicks++}>
  <article className="comment"><div className="who"><i>M</i><b>mina_builds</b><small>3 minutes ago</small></div>
  <p>Come see what I built this week!</p>
  {c.today?<a href="#" style={{color:'#418ceb'}}>Visit Coral House in Firestar’s World</a>:<InternalComponent src={'/app/363/visit-ocean-world-fw3-'+c.id} rootType="comment" rootId={1} buildPreviewVariant={c.compact?'compact':undefined} isProfileComponent={c.profile}/>}</article></main></MemoryRouter>;
}
window.asked=[];window.answer=null;
createRoot(document.getElementById('root')).render(<Fixture/>);
`;
const none = 'export default ()=>null;';
const stubs = {
  '~/contexts':
    'const s={myState:{userId:1},requestHelpers:{loadLandCard:l=>window.loadLand(l)},actions:{},state:{}};export const useAppContext=f=>f(s);export const useContentContext=f=>f(s);export const useKeyContext=f=>f(s);',
  '~/helpers/hooks/useScrollAnchorRestoration':
    'export const saveScrollAnchorForElement=()=>{};',
  '~/components/Icon':
    'import React from "react";export default ()=><svg viewBox="0 0 24 32" width="36" height="48" fill="currentColor"><path d="M12 0a12 12 0 0 0-12 12c0 9 12 20 12 20s12-11 12-20A12 12 0 0 0 12 0m0 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10"/></svg>;',
  './MainContentComponent':
    'import React from "react";export const LazyProfileAppEmbed=()=><span data-app>App</span>;export default ({appPath})=><span data-app>{appPath}</span>;',
  './LumineAppHostEmbed': none,
  '../LumineAppHostEmbed': none,
  '~/components/ErrorBoundary': 'export default ({children})=>children;'
};
for (const name of [
  '~/components/Books/BookEmbed',
  '~/components/SponsoredHelp/OpenWandCard',
  ...'MissionComponent MissionPassComponent UserComponent DefaultComponent MagazineEmbed NewspaperEmbed AICardComponent SharedPromptComponent AchievementUnlockComponent AchievementComponent'
    .split(' ')
    .map((n) => './' + n)
])
  stubs[name] = none;

async function compile() {
  const result = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    alias: { '~': path.join(repo, 'src') },
    define: {
      'import.meta.env': '{}',
      'process.env.NODE_ENV': '"development"'
    },
    plugins: [
      {
        name: 'land-fixture',
        setup(b) {
          b.onResolve({ filter: /.*/ }, ({ path }) =>
            stubs[path] ? { path, namespace: 'fixture' } : undefined
          );
          b.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({
            contents: stubs[path],
            loader: 'jsx',
            resolveDir: repo
          }));
        }
      }
    ]
  });
  return result.outputFiles[0].text;
}

test('a land link draws the land, opens that exact claim, and says so when it has moved on', { timeout: 90000 }, async () => {
  const script = await compile();
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await (
      await browser.newContext({ serviceWorkers: 'block', deviceScaleFactor: 2 })
    ).newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const css = readFileSync(path.join(repo, 'src/styles.css'), 'utf8');
    await page.route('**/*', (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === '/land.jpg')
        return route.fulfill({
          contentType: picture ? 'image/jpeg' : 'image/svg+xml',
          body: picture
            ? readFileSync(picture)
            : '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540"><rect width="960" height="540" fill="#4a82a8"/></svg>'
        });
      if (pathname === '/broken.jpg') return route.fulfill({ status: 404 });
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><meta name="viewport" content="width=device-width"><style>${css}
          body{background:#eef2f6;margin:0}main{max-width:660px;margin:0 auto;padding:12px}
          .comment{background:#fff;border:1px solid #dbe2ea;border-radius:12px;padding:16px;font-size:15px}
          .who{display:flex;align-items:center;gap:8px}.who i{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:#2f8f6b;color:#fff;font-style:normal;font-weight:700}
          .who small{color:#64748b;font-size:12px}.comment p{margin:12px 0}</style><div id="root"></div>`
      });
    });
    await page.goto('http://localhost:3000/fixture');
    await page.addScriptTag({ content: script });
    await page.waitForFunction(() => window.show);
    const card = (over = {}) => ({
      receiptId: 1, region: 'ocean-world-fw3', worldName: 'Ocean World', name: 'Coral House',
      owner: null, pictureUrl: '/land.jpg', people: 14, path: '', ...over
    });
    let id = 1;
    const show = async (answer, more = {}) => {
      id += 1;
      await page.evaluate(([answer, more, id]) => { window.answer = answer; window.show({ ...more, id }); }, [answer, more, id]);
      await page.waitForFunction((id) => window.asked.some((a) => a.receiptId === id) && !document.querySelector('[aria-busy="true"]'), id);
      await page.waitForFunction(() => [...document.images].every((i) => i.complete));
      return page.locator('article').innerText();
    };
    const snap = async (name) => {
      if (shots) await page.screenshot({ path: path.join(shots, `${name}.png`), clip: await page.locator('main').boundingBox() });
    };
    for (const [device, width, height] of [['desktop', 900, 700], ['phone', 390, 760], ['small', 320, 700], ['wide', 844, 390]]) {
      await page.setViewportSize({ width, height });
      for (const [name, answer, more] of [
        ['card', card()],
        ['compact', card(), { compact: true }],
        ['no-picture', card({ pictureUrl: null, name: null, people: 0 })],
        ['long', card({ name: '아주 길고 멋진 이름의 바닷가 작은 산호 집과 정원입니다요', worldName: 'Snow Mountain' }), { compact: true }]
      ]) {
        const text = await show(answer, more);
        assert.match(text, /Visit/);
        const fits = await page.locator('article a').evaluate((a) => {
          const visit = [...a.querySelectorAll('span')].find((s) => s.textContent === 'Visit').getBoundingClientRect();
          return a.scrollWidth <= a.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth && visit.height >= 44 && visit.width >= 44;
        });
        assert.ok(fits, `${device} ${name}`);
        await snap(`web-${name}-${device}`);
      }
      const moved = await show(null);
      assert.match(moved, /This land has moved on/);
      assert.doesNotMatch(moved, /Coral|Visit\b/);
      await snap(`web-moved-${device}`);
    }
    // For the before/after page only: what the same comment looked like before.
    if (shots)
      for (const [device, width] of [['desktop', 900], ['phone', 390]]) {
        await page.setViewportSize({ width, height: 700 });
        await page.evaluate(() => window.show({ today: true, id: 1 }));
        await page.getByText('Visit Coral House in').waitFor();
        await snap(`web-today-${device}`);
      }
    await page.setViewportSize({ width: 900, height: 700 });
    const full = await show(card());
    assert.match(full, /Coral House\s+Ocean World\s+14 people visited this week\s+Visit/);
    // Keyboard and pointer both land on this claim, and say it came from a post.
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Visit Coral House');
    await page.keyboard.press('Enter');
    const target = { path: `/app/363/visit-ocean-world-fw3-${id}`, state: { buildLaunchTarget: { source: 'deepLink', target: { path: `visit-ocean-world-fw3-${id}`, from: 'post' } } } };
    assert.deepEqual(await page.evaluate(() => window.at), target);
    assert.equal(await page.evaluate(() => window.clicks), 0);
    assert.match(await show(card({ name: null })), /A player’s land/);
    await show(card({ pictureUrl: '/broken.jpg' }));
    await page.waitForFunction(() => !document.querySelector('article img') && document.querySelector('article svg'));
    // An older server: the app's own card, as today. A lost connection: try again.
    await show('old');
    assert.equal(await page.locator('[data-app]').innerText(), `/app/363/visit-ocean-world-fw3-${id}`);
    assert.match(await show('fail'), /couldn’t load/);
    await page.evaluate((answer) => { window.answer = answer; }, card());
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.getByRole('link', { name: 'Visit Coral House' }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
