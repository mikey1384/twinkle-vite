import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';
import { ideaCardReplacesFollowUp } from '../src/containers/Build/Editor/helpers/ideaCard.ts';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(
  process.env.PLAYWRIGHT_MODULE ||
    '/Users/mikey/.npm-packages/lib/node_modules/playwright'
);
const repo = fileURLToPath(new URL('..', import.meta.url));
// Set to a folder to also draw before (at IDEA_CARD_BASE) and after pictures.
const pictures = process.env.IDEA_CARD_PICTURES;
const base = process.env.IDEA_CARD_BASE || 'origin/master';

// Inlined, since nothing here may reach the network.
const styles =
  readFileSync(path.join(repo, 'src/styles.css'), 'utf8').replace(
    /@import '(.+?)';/g,
    (_, file) => readFileSync(path.join(repo, 'src', file), 'utf8')
  ) + 'body{margin:0;background:#fff}*{box-sizing:border-box}';
const nothing = 'export default function Empty(){return null;}';
const stubs = {
  '~/contexts': `const c=()=>window.fixtureContext;
    export const useAppContext=fn=>fn(c());
    export const useKeyContext=fn=>fn({myState:{userId:1}});
    export const useViewContext=fn=>fn({state:{aiFeaturesDisabled:false,aiDisabledNotice:''}});

    export const useContentContext=()=>undefined;
    ${['Build','Chat','Chess','Explore','Home','Input','Interactive','Management','Noti','Profile','Mission'].map((n)=>`export const use${n}Context=()=>undefined;`).join('')}`,
  '~/constants/sockets/api': `const handlers={};
    export const socket={connected:true,on(n,f){(handlers[n]||=new Set()).add(f)},off(n,f){handlers[n]?.delete(f)},emit(){}};
    export const socketKeepalive={subscribe:()=>()=>{}};
    window.fire=(n,p)=>[...(handlers[n]||[])].forEach(f=>f(p));`,
  // The real one is a large shared component; replies here are plain text.
  '~/components/Texts/RichText': `import React from 'react';
    export default function RichText({children,style}){return <div style={{whiteSpace:'pre-wrap',...style}}>{children}</div>;}`,
  '~/components/ErrorBoundary': `export default function ErrorBoundary({children}){return children;}`,
  '~/components/LumineRescueEntry': nothing,
  '~/components/AiEnergyDashboardModal': nothing,
  '~/components/Modals/RechargeAiEnergyConfirmModal': nothing,
  './RuntimeUploadsModal': nothing,
  './BranchSendToOwnerStrip': nothing,
  '../BranchMainUpdateNotice': nothing,
  '../ThreeVendorUpgradeNotice': nothing,
  './AppReferencePicker': nothing
};
const changedFiles =
  /(components\/Build\/ReplyShow|ChatPanel\/(index|Transcript|LatestReplyShow))\.tsx$/;

const bundles = {};
function bundle(before = false) {
  return (bundles[before] ||= build({
    entryPoints: [path.join(repo, 'test/fixtures/ideaCardView.tsx')],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    outdir: path.join(repo, 'out'),
    logLevel: 'error',
    loader: Object.fromEntries(
      'png svg jpg jpeg webp avif gif woff woff2 ttf mp3 wav ogg mp4 webm wasm'
        .split(' ')
        .map((type) => [`.${type}`, 'empty'])
    ),
    define: {
      'process.env.NODE_ENV': '"development"',
      'import.meta.env': '{}'
    },
    plugins: [
      {
        name: 'idea-card-fixture',
        setup(builder) {
          builder.onResolve({ filter: /.*/ }, (args) => {
            if (args.path in stubs)
              return { path: args.path, namespace: 'fixture' };
            if (args.path.startsWith('~/'))
              return builder.resolve(
                path.join(repo, 'src', args.path.slice(2)),
                { resolveDir: repo, kind: args.kind }
              );
          });
          if (before)
            builder.onLoad({ filter: changedFiles }, (args) => ({
              contents: execFileSync(
                'git',
                ['show', `${base}:${path.relative(repo, args.path)}`],
                { cwd: repo, encoding: 'utf8' }
              ),
              loader: 'tsx'
            }));
          builder.onLoad({ filter: /.*/, namespace: 'fixture' }, (args) => ({
            contents: stubs[args.path],
            loader: 'jsx',
            resolveDir: repo
          }));
        }
      }
    ]
  }).then((result) => result.outputFiles.find((f) => /js$/.test(f.path)).text));
}

async function open(browser, { width, height, query = '', before = false }) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: pictures ? 2 : 1
  });
  page.setDefaultTimeout(8000);
  page.errors = [];
  page.on('pageerror', (error) => page.errors.push(error.message));
  // Nothing may reach a real server.
  await page.route('**/*', (route) =>
    route.request().url().startsWith('http://localhost:3000/?')
      ? route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>${styles}</style></head><body><div id="root"></div><div id="outer-layer"></div></body></html>`
        })
      : route.abort()
  );
  await page.goto(`http://localhost:3000/?${query}`);
  await page.addScriptTag({ content: await bundle(before) });
  await page.getByRole('textbox', { name: 'Message Lumine' }).waitFor();
  await page.waitForTimeout(600);
  return page;
}

async function cardArrives(page) {
  await page.evaluate(() =>
    window.fire('build_reply_show_ready', {
      buildId: 42,
      messageId: 4,
      showId: 7
    })
  );
  await page.waitForTimeout(900);
}

const view = (page) =>
  page.evaluate(() => {
    const pane = window.pane();
    const box = pane.getBoundingClientRect();
    const card = [...pane.querySelectorAll('section')].find((el) =>
      el.getAttribute('aria-label')?.startsWith('Where should')
    );
    const at = (text) => {
      const el = [...pane.querySelectorAll('div')]
        .filter((e) => e.textContent.includes(text))
        .pop();
      return el ? Math.round(el.getBoundingClientRect().top - box.top) : null;
    };
    const r = card?.getBoundingClientRect();
    const shown = r
      ? Math.max(0, Math.min(box.bottom, r.bottom) - Math.max(box.top, r.top))
      : 0;
    return {
      paneHeight: Math.round(box.height),
      scrollTop: Math.round(pane.scrollTop),
      fromBottom: Math.round(
        pane.scrollHeight - pane.scrollTop - pane.clientHeight
      ),
      cardTop: r ? Math.round(r.top - box.top) : null,
      cardHeight: r ? Math.round(r.height) : 0,
      cardShownPx: Math.round(shown),
      cardShownPercent: r ? Math.round((100 * shown) / r.height) : 0,
      question: at('second level to Star Hopper?') ?? at('falling off the edge'),
      thumbnail: at("doesn't have a thumbnail"),
      countedSeen: (window.events || []).includes('seen')
    };
  });

test('only a plain next-step question for the same reply gives way', () => {
  const next = { mode: 'product_next_step' };
  assert.equal(ideaCardReplacesFollowUp(4, next), true);
  assert.equal(ideaCardReplacesFollowUp(4, { ...next, sourceMessageId: 4 }), true);
  assert.equal(ideaCardReplacesFollowUp(4, { ...next, sourceMessageId: 9 }), false);
  assert.equal(ideaCardReplacesFollowUp(0, next), false);
  assert.equal(ideaCardReplacesFollowUp(4, null), false);
  assert.equal(ideaCardReplacesFollowUp(4, { ...next, modelSwitch: {} }), false);
  for (const mode of [
    'clarify_direction',
    'sdk_opportunity',
    'continue_unfinished_work',
    undefined
  ])
    assert.equal(ideaCardReplacesFollowUp(4, { mode }), false);
});

for (const [engine, type] of Object.entries({ chromium, webkit })) {
  test(`an idea card arrives in view (${engine})`, { timeout: 120000 }, async () => {
    const browser = await type.launch({ headless: true });
    try {
      for (const size of [
        { width: 390, height: 640 },
        { width: 380, height: 720 },
        { width: 320, height: 460 }
      ]) {
        const page = await open(browser, size);
        assert.ok((await view(page)).question !== null, 'question before a card');
        await cardArrives(page);
        const seen = await view(page);
        assert.ok(
          seen.cardTop >= 0 && seen.cardTop <= 20,
          `card top in view ${JSON.stringify({ size, seen })}`
        );
        assert.equal(seen.question, null, 'repeated question is hidden');
        assert.ok(seen.thumbnail < seen.cardTop, 'thumbnail above the card');
        // Later growth never pulls back a member who read on to the end.
        await page.evaluate(() => {
          window.pane().scrollTop = window.pane().scrollHeight;
        });
        await page.waitForTimeout(100);
        await page.evaluate(() => window.setNudge(false));
        await page.waitForTimeout(200);
        await page.evaluate(() => window.setNudge(true));
        await page.waitForTimeout(200);
        assert.ok((await view(page)).fromBottom <= 2, 'stays at the end');
        // Writing again takes the card away.
        await page.evaluate(() => window.addUserMessage());
        await page.waitForTimeout(100);
        assert.equal((await view(page)).cardTop, null);
        assert.deepEqual(page.errors, []);
        await page.close();
      }

      const small = { width: 390, height: 520 };
      let page = await open(browser, small);
      await page.evaluate(() => {
        window.pane().scrollTop -= 60;
      });
      await page.waitForTimeout(100);
      let before = await view(page);
      await cardArrives(page);
      assert.equal((await view(page)).scrollTop, before.scrollTop, 'scrolled up');
      await page.close();

      page = await open(browser, small);
      await page.getByRole('textbox', { name: 'Message Lumine' }).fill('Make the star');
      await page.waitForTimeout(200);
      before = await view(page);
      await cardArrives(page);
      assert.equal((await view(page)).scrollTop, before.scrollTop, 'typing');
      await page.close();

      page = await open(browser, { ...small, query: 'mode=clarify' });
      await cardArrives(page);
      const kept = await view(page);
      assert.ok(kept.question !== null && kept.question < kept.cardTop);
      assert.ok(kept.cardTop >= 0 && kept.cardTop <= 20);
      await page.close();

      page = await open(browser, small);
      await page.evaluate(() => {
        window.cardFails = true;
      });
      await cardArrives(page);
      const failed = await view(page);
      assert.equal(failed.cardTop, null);
      assert.ok(failed.question !== null, 'no card, so the question stays');
      await page.close();
    } finally {
      await browser.close();
    }
  });
}

test('before and after pictures', { skip: !pictures, timeout: 120000 }, async () => {
  mkdirSync(pictures, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const measured = {};
  try {
    for (const [device, size] of Object.entries({
      phone: { width: 390, height: 640 },
      desktop: { width: 380, height: 720 },
      'small-phone': { width: 320, height: 460 }
    }))
      for (const [state, query] of [
        ['', ''],
        ['-kept', 'mode=clarify'],
        ['-nothumb', 'nudge=0']
      ])
        for (const before of [true, false]) {
          const page = await open(browser, { ...size, query, before });
          const name = `${device}${state}-${before ? 'before' : 'after'}`;
          if (!state && before)
            await page.screenshot({ path: path.join(pictures, `${device}-waiting.png`) });
          await cardArrives(page);
          measured[name] = await view(page);
          await page.screenshot({ path: path.join(pictures, `${name}.png`) });
          if (state === '-kept' && !before) {
            await page.evaluate(() => (window.pane().scrollTop -= 290));
            await page.waitForTimeout(100);
            await page.screenshot({ path: path.join(pictures, `${device}-kept-up.png`) });
          }
          assert.deepEqual(page.errors, []);
          await page.close();
        }
    writeFileSync(
      path.join(pictures, 'measured.json'),
      JSON.stringify(measured, null, 2)
    );
  } finally {
    await browser.close();
  }
});
