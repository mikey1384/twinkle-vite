import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// A video the browser refuses, while the server makes one it can play: the
// real post frame and the real chat player, with a stubbed server.
// SCREENSHOT_DIR=<dir> also saves desktop and phone pictures; VIDEO_FILE and
// POSTER_FILE give those something nicer to show.
const require = createRequire(import.meta.url);
const playwright = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
const tinyWebm = Buffer.from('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', 'base64');
const video = process.env.VIDEO_FILE ? readFileSync(process.env.VIDEO_FILE) : tinyWebm;
const poster = process.env.POSTER_FILE ? readFileSync(process.env.POSTER_FILE) : null;
const CDN = 'https://d3jvoamd2k4p0s.cloudfront.net/attachments/feed/';

const fixture = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { library } from '@fortawesome/fontawesome-svg-core';
import { faDownload, faExpand, faFilm, faPause, faPlay, faVolume, faVolumeXmark } from '@fortawesome/pro-solid-svg-icons';
import VideoFrame from './src/components/VideoFrame';
import VideoPlayer from './src/components/VideoPlayer';
library.add(faDownload, faExpand, faFilm, faPause, faPlay, faVolume, faVolumeXmark);
const surface = window.surface;
const root = createRoot(document.getElementById('react-view'));
window.show = (src, copies = 1) => root.render(
  <main style={{ maxWidth: 720, margin: '0 auto', padding: '2rem 1.2rem' }}>
    <p style={{ fontSize: '1.6rem', margin: '0 0 1.2rem' }}>Our trip last summer</p>
    {Array.from({ length: copies }, (_, key) => surface === 'post'
      ? <VideoFrame key={key} src={src} posterUrl={window.poster} />
      : <VideoPlayer key={key} src={src} fileType="video" customControls width="100%" height="320px" onPlay={() => { window.played = true; }} />)}
  </main>
);
window.show('${CDN}original/trip.avi', window.copies);
`;
let bundled;

async function inBrowser({ engine = 'chromium', surface, copies = 1, viewport = { width: 1280, height: 800 } }, run) {
  bundled ||= build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'transform',
    define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{"VITE_CLOUDFRONT_KEY":"d3jvoamd2k4p0s"}' },
    loader: { '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.mp3': 'dataurl', '.gif': 'dataurl' },
    plugins: [{
      name: 'fixture',
      setup(builder) {
        builder.onResolve({ filter: /^~\/theme\/hooks\/useRoleColor$/ }, () => ({ path: 'role', namespace: 'stub' }));
        builder.onResolve({ filter: /^~\/contexts$/ }, () => ({ path: 'contexts', namespace: 'stub' }));
        builder.onResolve({ filter: /^~\// }, (args) =>
          builder.resolve(path.join(repo, 'src', args.path.slice(2)), { resolveDir: repo, kind: args.kind }));
        builder.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => ({
          contents: args.path === 'role'
            ? 'export const useRoleColor=()=>({themeName:"logoBlue",colorKey:"logoBlue",getColor:()=>"#418CEB"})'
            : 'const none=()=>{};export const useViewContext=(pick)=>pick({state:{},actions:new Proxy({},{get:()=>none})});export const useAppContext=useViewContext;export const useKeyContext=useViewContext;'
        }));
      }
    }]
  });
  const bundle = await bundled;
  const browser = await playwright[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] });
  try {
    const phone = viewport.width < 500;
    const page = await browser.newPage({ viewport, isMobile: phone, hasTouch: phone });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const server = { answer: { status: 'converting' }, asked: [] };
    await page.route('**/*', async (route) => {
      const url = route.request().url();
      const headers = { 'access-control-allow-origin': '*' };
      if (url.includes('/content/video/converted?')) {
        server.asked.push(new URL(url).searchParams.get('url'));
        await server.hold;
        return server.answer
          ? route.fulfill({ json: server.answer, headers })
          : route.fulfill({ status: 500, headers });
      }
      if (url.endsWith('/original/trip.avi') && !server.repaired) return route.fulfill({ body: 'RIFF    AVI nope', contentType: 'video/x-msvideo', headers });
      if (url.endsWith('/trip.webm') || url.endsWith('/original/trip.avi')) return route.fulfill({ body: video, contentType: 'video/webm', headers });
      if (url.endsWith('/slow/trip.avi')) {
        await server.holdFile;
        return route.fulfill({ body: 'RIFF    AVI nope', contentType: 'video/x-msvideo', headers });
      }
      if (url.endsWith('/copy/trip.mp4')) await server.holdCopy;
      if (url.endsWith('/copy/trip.mp4')) return route.fulfill({ body: video, contentType: 'video/webm', headers });
      if (url.endsWith('/poster.jpg')) return route.fulfill({ body: poster, contentType: 'image/jpeg' });
      return route.abort();
    });
    await page.clock.install();
    await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="react-view"></div><div id="modal"></div>');
    await page.addStyleTag({ content: ['styles.css', 'styles/twinkleUiTokens.css', 'styles/v6FusionTokens.css']
      .map((name) => readFileSync(path.join(repo, 'src', name), 'utf8').replace(/@import[^;]+;/g, '')).join('\n') });
    await page.evaluate(([name, picture, count]) => { window.surface = name; window.poster = picture; window.copies = count; }, [surface, poster ? 'https://pictures.test/poster.jpg' : '', copies]);
    const start = () => page.addScriptTag({ content: bundle.outputFiles[0].text });
    await run({ page, server, start, says: (text) => page.getByText(text).waitFor() });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

const READY = 'Getting this video ready';
const ORIGINAL = `${CDN}original/trip.avi`;
async function until(isSo) {
  for (let i = 0; !isSo(); i += 1) {
    assert.ok(i < 100, 'waited too long');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}
const CANNOT = "This video can't play on this device";

for (const surface of ['post', 'chat']) {
  test(`${surface}: getting ready, then the video, without a reload`, { timeout: 60_000 }, async () => {
    await inBrowser({ surface }, async ({ page, server, start, says }) => {
      await start();
      await says(READY);
      assert.deepEqual(server.asked, [`${CDN}original/trip.avi`]);
      assert.equal(await page.getByRole('status').getByRole('link', { name: /Download/ }).getAttribute('href'), `${CDN}original/trip.avi`);
      // One lost answer changes nothing.
      server.answer = null;
      await page.clock.runFor(11_000);
      await page.waitForTimeout(200);
      await says(READY);
      assert.equal(server.asked.length, 2);
      server.answer = { status: 'ready', url: `${CDN}copy/trip.mp4` };
      // Not further: the page's clock also runs out the request's own limit.
      await page.clock.runFor(15_000);
      await page.getByText(READY).waitFor({ state: 'detached' });
      const player = page.locator('video').first();
      await page.waitForFunction(() => document.querySelector('video')?.videoWidth > 0);
      assert.equal(await player.getAttribute('src'), `${CDN}copy/trip.mp4`);
      await page.getByRole('button', { name: surface === 'post' ? /^Play video/ : /play/i }).first().click();
      await page.waitForFunction(() => !document.querySelector('video').paused && document.querySelector('video').currentTime > 0);
      const asked = server.asked.length;
      await page.clock.runFor(120_000);
      assert.equal(server.asked.length, asked, 'it stops asking');
    });
  });

  test(`${surface}: nothing coming, or a copy that also fails, says what it says today`, { timeout: 60_000 }, async () => {
    await inBrowser({ surface }, async ({ server, start, says, page }) => {
      server.answer = { status: 'none' };
      await start();
      await says(CANNOT);
      await page.clock.runFor(120_000);
      assert.equal(server.asked.length, 1);
    });
    // One that plays never asks.
    await inBrowser({ surface }, async ({ server, start, page }) => {
      server.hold = new Promise(() => {});
      await start();
      await until(() => server.asked.length === 1);
      await page.evaluate((src) => window.show(src), `${CDN}original/trip.webm`);
      await page.waitForFunction(() => document.querySelector('video')?.videoWidth > 0);
      await page.waitForTimeout(200);
      assert.equal(server.asked.length, 1);
    });
    await inBrowser({ surface }, async ({ server, start, says, page }) => {
      server.answer = { status: 'ready', url: `${CDN}missing/trip.mp4` };
      await start();
      await says(CANNOT);
      assert.equal(server.asked.length, 1);
      assert.equal(await page.getByRole('status').getByRole('link', { name: /Download/ }).getAttribute('href'), ORIGINAL, 'the upload, not the copy that failed');
    });
    // No such route, or a server in trouble.
    await inBrowser({ surface }, async ({ server, start, says, page }) => {
      server.answer = null;
      await start();
      await says(CANNOT);
      await page.clock.runFor(120_000);
      assert.equal(server.asked.length, 1);
    });
  });

  test(`${surface}: several players of one video ask once, and leaving stops it`, { timeout: 60_000 }, async () => {
    await inBrowser({ surface, copies: 3, viewport: { width: 1280, height: 2400 } }, async ({ page, server, start }) => {
      await start();
      await page.waitForFunction((text) => document.body.innerText.split(text).length === 4, READY);
      assert.equal(server.asked.length, 1);
      await page.evaluate((src) => window.show(src, 1), ORIGINAL);
      await page.clock.runFor(11_000);
      await until(() => server.asked.length === 2);
      // Another video in its place, one that plays.
      await page.evaluate((src) => window.show(src, 1), `${CDN}original/trip.webm`);
      await page.waitForFunction(() => document.querySelector('video')?.videoWidth > 0);
      assert.equal(await page.getByText(READY).count(), 0);
      await page.clock.runFor(120_000);
      assert.equal(server.asked.length, 2);
    });
  });
}

test('post: the copy starts out in the shape the original had', { timeout: 60_000 }, async () => {
  await inBrowser({ surface: 'post', viewport: { width: 700, height: 900 } }, async ({ page, server, start, says }) => {
    // An upright picture saved with the post gives the shape; the copy opens
    // without it, while its own details are still on the way.
    const picture = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="90" height="120"/>');
    await page.evaluate((src) => { window.poster = src; }, picture);
    server.holdCopy = new Promise(() => {});
    await start();
    await says(READY);
    const shape = () => page.locator('.video-frame__shape').evaluate((node) => node.style.aspectRatio);
    const before = await shape();
    assert.match(before, /^0\.75/);
    await page.evaluate((src) => { window.poster = ''; window.show(src); }, ORIGINAL);
    server.answer = { status: 'ready', url: `${CDN}copy/trip.mp4` };
    await page.clock.runFor(15_000);
    await page.getByText(READY).waitFor({ state: 'detached' });
    assert.equal(await shape(), before);
  });
});

test('post: scrolled away and back, the copy keeps the shape', { timeout: 60_000 }, async () => {
  await inBrowser({ surface: 'post' }, async ({ page, server, start }) => {
    // An upright video, and a picture of the same shape.
    await page.evaluate((src) => {
      window.poster = src;
      for (const [side, size] of [['videoWidth', 90], ['videoHeight', 120]]) {
        Object.defineProperty(HTMLVideoElement.prototype, side, { get: () => size });
      }
    }, 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="90" height="120"/>'));
    await start();
    await page.getByText(READY).waitFor();
    server.answer = { status: 'ready', url: `${CDN}copy/trip.mp4` };
    await page.clock.runFor(15_000);
    await page.getByRole('button', { name: /^Play video, / }).waitFor();
    const shape = () => page.locator('.video-frame__shape').evaluate((node) => node.style.aspectRatio);
    const before = await shape();
    assert.match(before, /^0\.75/);
    server.holdCopy = new Promise(() => {});
    await page.evaluate((src) => { window.poster = ''; window.show(src, 0); }, ORIGINAL);
    await page.locator('.video-frame__shape').waitFor({ state: 'detached' });
    // The copy itself is what the post holds once it is reloaded.
    await page.evaluate((src) => window.show(src), `${CDN}copy/trip.mp4`);
    assert.equal(await shape(), before);
  });
});

const playing = (page) => page.waitForFunction(() => document.querySelector('video')?.currentTime > 0);
const loaded = (page) => page.waitForFunction(() => document.querySelector('video')?.videoWidth > 0);
const playButton = (page, surface) => surface === 'post'
  ? page.getByRole('button', { name: /^Play video/ })
  : page.getByRole('button', { name: 'Play', exact: true });

// Both engines: only Chrome sends `pause` when a file it was told to play is refused.
for (const engine of ['chromium', 'webkit']) {
  for (const surface of ['post', 'chat']) {
    const name = `${surface} in ${engine}`;
    test(`${name}: a tap while it is still asking leaves nothing dead behind`, { timeout: 60_000 }, async () => {
      await inBrowser({ engine, surface }, async ({ page, server, start }) => {
        let answer;
        server.hold = new Promise((resolve) => { answer = resolve; });
        server.answer = { status: 'ready', url: `${CDN}copy/trip.mp4` };
        await start();
        await until(() => server.asked.length === 1);
        await playButton(page, surface).click();
        await page.waitForTimeout(200);
        if (surface === 'post') assert.ok(await playButton(page, surface).isVisible(), 'the play button stays');
        answer();
        await loaded(page);
        await playButton(page, surface).click();
        await playing(page);
      });
    });

    test(`${name}: a tap before the file is refused does not stop the copy from playing`, { timeout: 60_000 }, async () => {
      await inBrowser({ engine, surface }, async ({ page, server, start }) => {
        let refuse;
        server.holdFile = new Promise((resolve) => { refuse = resolve; });
        let answer;
        server.hold = new Promise((resolve) => { answer = resolve; });
        server.answer = { status: 'ready', url: `${CDN}copy/trip.mp4` };
        await start();
        await page.evaluate((src) => window.show(src), `${CDN}slow/trip.avi`);
        const play = playButton(page, surface);
        await play.click();
        await play.waitFor({ state: 'detached' });
        refuse();
        // The picture is back while it asks.
        if (surface === 'post') await play.waitFor();
        answer();
        await loaded(page);
        await play.click();
        await playing(page);
      });
    });

    test(`${name}: back from another video that was playing, the copy plays`, { timeout: 60_000 }, async () => {
      await inBrowser({ engine, surface }, async ({ page, server, start, says }) => {
        server.answer = { status: 'none' };
        await start();
        await says(CANNOT);
        await page.evaluate((src) => window.show(src), `${CDN}original/trip.webm`);
        await loaded(page);
        await playButton(page, surface).click();
        await playing(page);
        server.answer = { status: 'ready', url: `${CDN}copy/trip.mp4` };
        await page.evaluate((src) => window.show(src), ORIGINAL);
        await page.waitForFunction(() => document.querySelector('video')?.src.endsWith('/copy/trip.mp4'));
        await loaded(page);
        await playButton(page, surface).click();
        await playing(page);
      });
    });
  }
}

for (const surface of ['post', 'chat']) {
  test(`${surface}: refused once, a file that plays when it comes back is played`, { timeout: 60_000 }, async () => {
    await inBrowser({ surface }, async ({ page, server, start, says }) => {
      server.answer = { status: 'none' };
      await start();
      await says(CANNOT);
      await page.evaluate((src) => window.show(src), `${CDN}original/trip.webm`);
      await loaded(page);
      server.repaired = true;
      await page.evaluate((src) => window.show(src), ORIGINAL);
      await page.waitForFunction(() => document.querySelector('video')?.src.endsWith('/trip.avi'));
      await loaded(page);
      await page.waitForTimeout(200);
      assert.equal(await page.getByText(CANNOT).count(), 0);
      assert.equal(server.asked.length, 1, 'nothing to ask about');
    });
  });
}

test('post: scrolled away and back without a picture, the original has the shape of its copy', { timeout: 60_000 }, async () => {
  await inBrowser({ surface: 'post' }, async ({ page, server, start }) => {
    await page.evaluate(() => {
      window.poster = '';
      for (const [side, size] of [['videoWidth', 90], ['videoHeight', 120]]) {
        Object.defineProperty(HTMLVideoElement.prototype, side, { get: () => size });
      }
    });
    server.answer = { status: 'ready', url: `${CDN}copy/trip.mp4` };
    await start();
    await page.getByRole('button', { name: /^Play video, / }).waitFor();
    const shape = () => page.locator('.video-frame__shape').evaluate((node) => node.style.aspectRatio);
    assert.match(await shape(), /^0\.75/);
    server.holdCopy = new Promise(() => {});
    await page.evaluate((src) => window.show(src, 0), ORIGINAL);
    await page.locator('.video-frame__shape').waitFor({ state: 'detached' });
    await page.evaluate((src) => window.show(src), ORIGINAL);
    assert.match(await shape(), /^0\.75/);
  });
});

test('post: Try again asks once more, and plays the copy made meanwhile', { timeout: 60_000 }, async () => {
  await inBrowser({ surface: 'post', copies: 2, viewport: { width: 1280, height: 2400 } }, async ({ page, server, start }) => {
    server.answer = null;
    await start();
    const retry = page.getByRole('button', { name: 'Try again' });
    await page.waitForFunction((text) => document.body.innerText.split(text).length === 3, CANNOT);
    const asked = server.asked.length;
    // Still none: it says so again.
    await retry.first().click();
    await until(() => server.asked.length === asked + 1);
    await page.waitForFunction((text) => document.body.innerText.split(text).length === 3, CANNOT);
    server.answer = { status: 'ready', url: `${CDN}copy/trip.mp4` };
    await retry.first().click();
    await loaded(page);
    await page.getByRole('button', { name: /^Play video/ }).click();
    await playing(page);
    assert.equal(server.asked.length, asked + 2);
  });
});

test('chat: a video that comes back gets a fresh chance', { timeout: 60_000 }, async () => {
  await inBrowser({ surface: 'chat' }, async ({ page, server, start, says }) => {
    server.answer = { status: 'none' };
    await start();
    await says(CANNOT);
    await page.evaluate((src) => window.show(src), `${CDN}original/trip.webm`);
    await page.waitForFunction(() => document.querySelector('video')?.videoWidth > 0);
    let answer;
    server.hold = new Promise((resolve) => { answer = resolve; });
    await page.evaluate((src) => window.show(src), ORIGINAL);
    await until(() => server.asked.length === 2);
    await page.waitForTimeout(200);
    assert.equal(await page.getByText(CANNOT).count(), 0);
    answer();
    await says(CANNOT);
  });
});

test('a hidden tab does not ask, and asks at once when seen again', { timeout: 60_000 }, async () => {
  await inBrowser({ surface: 'post' }, async ({ page, server, start, says }) => {
    const hide = (hidden) => page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    await start();
    await says(READY);
    await hide(true);
    await page.clock.runFor(120_000);
    await page.waitForTimeout(200);
    assert.equal(server.asked.length, 1);
    server.answer = { status: 'ready', url: `${CDN}copy/trip.mp4` };
    await hide(false);
    await page.waitForFunction(() => document.querySelector('video')?.videoWidth > 0);
    assert.equal(server.asked.length, 2);
  });
});

test('a page left open stops asking after half an hour', { timeout: 60_000 }, async () => {
  await inBrowser({ surface: 'post' }, async ({ page, server, start, says }) => {
    await start();
    await says(READY);
    for (let i = 0; i < 75; i += 1) {
      await page.clock.runFor(31_000);
      await page.waitForTimeout(15);
    }
    await says(CANNOT);
    const asked = server.asked.length;
    await page.clock.runFor(120_000);
    assert.equal(server.asked.length, asked);
  });
});

test('pictures of each state', { skip: !process.env.SCREENSHOT_DIR, timeout: 90_000 }, async () => {
  const shots = process.env.SCREENSHOT_DIR;
  mkdirSync(shots, { recursive: true });
  for (const [size, viewport] of [['computer', { width: 1280, height: 800 }], ['phone', { width: 390, height: 760 }]]) {
    for (const surface of ['post', 'chat']) {
      for (const [name, answer, text] of [
        ['1-getting-ready', { status: 'converting' }, READY],
        ['2-finished', { status: 'ready', url: `${CDN}copy/trip.mp4` }, ''],
        ['3-failed', { status: 'none' }, CANNOT]
      ]) {
        await inBrowser({ surface, viewport }, async ({ page, server, start, says }) => {
          server.answer = answer;
          await start();
          if (text) await says(text);
          else await page.waitForFunction(() => document.querySelector('video')?.videoWidth > 0);
          await page.waitForTimeout(400);
          await page.screenshot({ path: path.join(shots, `${name}-${surface}-${size}.png`) });
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        });
      }
    }
  }
});
