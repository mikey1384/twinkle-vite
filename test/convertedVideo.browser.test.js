import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { v1 as uuidv1 } from 'uuid';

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
import ContentFileViewer from './src/components/ContentFileViewer';
import FileAttachment from './src/containers/Chat/Message/MessageBody/FileAttachment';
import ChatContext from './src/containers/Chat/Context';
library.add(faDownload, faExpand, faFilm, faPause, faPlay, faVolume, faVolumeXmark);
const surface = window.surface;
const chat = { actions: { onSetMediaStarted() {} }, requests: {}, state: {}, onFileUpload: null };
// Where the box really sits, as wide as window.width.
const places = {
  attachment: (file) => <ChatContext.Provider value={chat}><FileAttachment messageId={1} fileSize={9} theme="logoBlue" thumbUrl="" isUploader={window.mine} {...file} /></ChatContext.Provider>,
  window: (file) => <ContentFileViewer contentType="chat" contentId={1} userIsUploader={window.mine} style={{ marginTop: '1rem' }} {...file} />,
  comment: (file) => <ContentFileViewer contentType="comment" contentId={1} userIsUploader={window.mine} videoHeight="100%" {...file} />
};
const root = createRoot(document.getElementById('react-view'));
window.show = (src, copies = 1) => root.render(places[surface] ? (
  <main style={{ width: window.width, padding: '1rem 0 0 1rem', fontSize: '1.6rem' }}>
    <p>Our trip last summer</p>
    <div id="place" style={{ width: '100%' }}>{places[surface]({ fileName: src.split('/').pop(), filePath: src.split('/').at(-2) })}</div>
    <p id="below">What a view</p>
  </main>
) : (
  <main style={{ maxWidth: 720, margin: '0 auto', padding: '2rem 1.2rem' }}>
    <p style={{ fontSize: '1.6rem', margin: '0 0 1.2rem' }}>Our trip last summer</p>
    {Array.from({ length: copies }, (_, key) => surface === 'post'
      ? <VideoFrame key={key} src={src} posterUrl={window.poster} isUploader={window.mine} themeName={window.theme} />
      : <VideoPlayer key={key} src={src} isUploader={window.mine} playing={window.playing} fileType="video" customControls width="100%" height="320px" onPlay={() => { window.played = true; }} />)}
  </main>
));
window.show('${CDN}original/trip.avi', window.copies);
`;
let bundled;

async function inBrowser({ engine = 'chromium', surface, copies = 1, viewport = { width: 1280, height: 800 }, mine = false, theme = 'logoBlue', width = 0, reducedMotion = 'no-preference' }, run) {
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
        // Not under test, and they bring in most of the website.
        builder.onResolve({ filter: /^~\/components\/ErrorBoundary$/ }, () => ({ path: 'boundary', namespace: 'stub' }));
        builder.onResolve({ filter: /^\.\/(ImagePreview|FileInfo)$|\/UsernameText$/ }, () => ({ path: 'other', namespace: 'stub' }));
        builder.onResolve({ filter: /^~\// }, (args) =>
          builder.resolve(path.join(repo, 'src', args.path.slice(2)), { resolveDir: repo, kind: args.kind }));
        builder.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => ({
          contents: args.path === 'role'
            ? 'export const useRoleColor=()=>({themeName:window.theme,colorKey:"logoBlue",getColor:()=>"#418CEB"})'
            : args.path === 'boundary' ? 'export default ({children})=>children' : args.path === 'other' ? 'export default ()=>null' : 'const none=()=>{};const all=new Proxy({},{get:()=>none});export const useViewContext=(pick)=>pick({state:{},myState:{},actions:all,requestHelpers:all});' + ['App', 'Build', 'Chat', 'Chess', 'Content', 'Explore', 'Home', 'Input', 'Interactive', 'Key', 'Management', 'Mission', 'Noti', 'Profile'].map((name) => `export const use${name}Context=useViewContext;`).join('')
        }));
      }
    }]
  });
  const bundle = await bundled;
  const browser = await playwright[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] });
  try {
    const phone = viewport.width < 500;
    const page = await browser.newPage({ viewport, isMobile: phone, hasTouch: phone, reducedMotion, locale: 'en-US', timezoneId: 'Asia/Seoul' });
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
        if (server.answer === 'no route') return route.fulfill({ status: 404, headers });
        return server.answer
          ? route.fulfill({ json: server.answer, headers })
          : route.fulfill({ status: 500, headers });
      }
      if (/\/(original|chat)[^?]*\/trip\.avi$/.test(url) && !server.repaired) return route.fulfill({ body: 'RIFF    AVI nope', contentType: 'video/x-msvideo', headers });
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
    await page.evaluate(([name, picture, count, own, color, wide]) => { Object.assign(window, { surface: name, poster: picture, copies: count, mine: own, theme: color, width: wide }); }, [surface, poster ? 'https://pictures.test/poster.jpg' : '', copies, mine, theme, width]);
    const start = () => page.addScriptTag({ content: bundle.outputFiles[0].text });
    await run({ page, server, start, says: (text) => page.getByText(text).waitFor() }).catch((error) => { throw errors.length ? new Error(errors.join(), { cause: error }) : error; });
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
      await page.clock.runFor(30_000);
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
    await inBrowser({ surface }, async ({ server, start, says, page }) => {
      server.answer = 'no route';
      await start();
      await says(CANNOT);
      await page.clock.runFor(120_000);
      assert.equal(server.asked.length, 1);
    });
    // A server in trouble is asked again, and meanwhile the player is not
    // left there doing nothing.
    await inBrowser({ surface }, async ({ server, start, says, page }) => {
      server.answer = null;
      await start();
      await says(CANNOT);
      assert.equal(server.asked.length, 1);
      server.answer = { status: 'converting' };
      await page.clock.runFor(4100);
      await says(READY);
      assert.equal(server.asked.length, 2);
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
    server.answer = { status: 'none' };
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

for (const surface of ['post', 'chat']) {
  test(`${surface}: the member who posted it follows each step to the video`, { timeout: 60_000 }, async () => {
    await inBrowser({ surface, mine: true }, async ({ page, server, start, says }) => {
      const bar = page.getByRole('progressbar', { name: READY });
      const reads = async (label, value) => {
        await page.waitForFunction((text) => document.querySelector('[role=progressbar]')?.getAttribute('aria-valuetext') === text, label);
        assert.equal(await bar.getAttribute('aria-valuenow'), String(value));
        assert.ok(await bar.getByText(label, { exact: true }).isVisible());
      };
      const next = async (answer, wait = 2100) => {
        const asked = server.asked.length;
        server.answer = answer;
        await page.clock.runFor(wait);
        await until(() => server.asked.length === asked + 1);
      };
      // No play button that does nothing, and no promise, before it is known.
      let answer;
      server.hold = new Promise((resolve) => { answer = resolve; });
      server.answer = { status: 'converting', step: 'starting' };
      await start();
      await says('Checking this video');
      assert.equal(await playButton(page, surface).and(page.locator(':not([inert] *)')).count(), 0);
      answer();
      await reads('Starting', 3);
      await next({ status: 'converting', step: 'copying' });
      await reads('Copying', 8);
      await next({ status: 'converting', step: 'converting' });
      await reads('Converting', 12);
      await next({ status: 'converting', step: 'converting', percent: 45 });
      await reads('Converting 45%', 48);
      await next(null);
      await reads('Converting 45%', 48);
      server.answer = { status: 'converting', step: 'converting', percent: 45 };
      await page.clock.runFor(2100);
      // A step done over again does not take it back.
      await next({ status: 'converting', step: 'copying' });
      await reads('Copying', 48);
      // In line there is nothing to fill a bar with.
      await next({ status: 'converting', step: 'waiting' });
      await says('This video is waiting for its turn');
      assert.equal(await bar.count(), 0);
      await next({ status: 'converting', step: 'converting', percent: 100 });
      await reads('Converting 99%', 91);
      await next({ status: 'converting', step: 'finishing' }, 2500);
      await reads('Finishing', 95);
      await next({ status: 'ready', url: `${CDN}copy/trip.mp4` }, 2500);
      await loaded(page);
      assert.equal(await page.getByText(READY).count(), 0);
      await playButton(page, surface).click();
      await playing(page);
    });
  });

  test(`${surface}: past the day's limit it says when, and asks seldom`, { timeout: 60_000 }, async () => {
    const limit = { status: 'none', step: 'daily_limit' };
    await inBrowser({ surface, mine: true }, async ({ page, server, start, says }) => {
      await page.clock.setSystemTime(new Date('2026-12-27T10:00:00Z'));
      server.answer = limit;
      await start();
      await says('This video will be ready later');
      await says(/starts by itself after 9:00.AM tomorrow\./);
      assert.equal(await page.getByRole('progressbar').count(), 0);
      await page.clock.runFor(290_000);
      assert.equal(server.asked.length, 1);
      server.answer = { status: 'converting', step: 'starting' };
      await page.clock.runFor(11_000);
      await page.getByRole('progressbar').waitFor();
    });
    await inBrowser({ surface }, async ({ page, server, start, says }) => {
      server.answer = limit;
      await start();
      await says(CANNOT);
      await page.clock.runFor(120_000);
      assert.equal(await page.getByText(/limit/).count(), 0, 'for its author only');
      assert.equal(server.asked.length, 1);
      // It turns out to be its author who is looking.
      await page.evaluate((src) => { window.mine = true; window.show(src); }, ORIGINAL);
      await says('This video will be ready later');
      server.answer = { status: 'converting', step: 'starting' };
      await page.clock.runFor(301_000);
      await page.getByRole('progressbar').waitFor();
    });
  });

  test(`${surface}: everyone else keeps the calm box, and asks as seldom as before`, { timeout: 60_000 }, async () => {
    await inBrowser({ surface }, async ({ page, server, start, says }) => {
      server.answer = { status: 'converting', step: 'converting', percent: 45 };
      await start();
      await says(READY);
      await says('It will play here as soon as it is ready.');
      assert.equal(await page.getByRole('progressbar').count(), 0);
      await page.clock.runFor(9000);
      await page.waitForTimeout(200);
      assert.equal(server.asked.length, 1);
    });
  });

  test(`${surface}: the author's video that plays by itself shows nothing of it`, { timeout: 60_000 }, async () => {
    await inBrowser({ surface, mine: true }, async ({ page, server, start }) => {
      server.answer = { status: 'none' };
      server.repaired = true;
      // Named AVI, but it plays and no copy is coming.
      await start();
      await loaded(page);
      assert.equal(server.asked.length, 1);
      // All of the player is alive.
      await playButton(page, surface).first().click();
      await playing(page);
      if (surface === 'chat') {
        assert.equal(await page.evaluate(() => window.played), true);
        await page.getByRole('button', { name: 'Pause' }).first().click();
        await page.waitForFunction(() => document.querySelector('video').paused);
      }
      server.answer = { status: 'converting', step: 'converting' };
      await page.evaluate((src) => window.show(src), `${CDN}original/trip.webm`);
      await loaded(page);
      await page.clock.runFor(30_000);
      await page.waitForTimeout(200);
      assert.equal(server.asked.length, 1);
      assert.equal(await page.getByRole('status').count(), 0);
    });
    // It does not play, and none is coming.
    await inBrowser({ surface, mine: true }, async ({ page, server, start, says }) => {
      server.answer = { status: 'none' };
      await start();
      await says(CANNOT);
      await page.clock.runFor(120_000);
      assert.equal(server.asked.length, 1, 'known already when the file is refused');
    });
  });
}

test('chat: told to play while still checking, a file that plays starts by itself', { timeout: 60_000 }, async () => {
  await inBrowser({ surface: 'chat', mine: true }, async ({ page, server, start, says }) => {
    let answer;
    server.hold = new Promise((resolve) => { answer = resolve; });
    server.answer = { status: 'none' };
    server.repaired = true;
    await start();
    await says('Checking this video');
    await page.getByText('Our trip last summer').click();
    await page.evaluate((src) => { window.playing = true; window.show(src); }, ORIGINAL);
    answer();
    await playing(page);
  });
});

// Wide pages scroll inside the page's body, narrow ones as a whole.
const scrollTo = (page, top) => page.evaluate((y) => { window.scrollTo(0, y); document.body.scrollTo(0, y); }, top);
const WIDTHS = [{ width: 1280, height: 800 }, { width: 700, height: 800 }];

test('post: far below the screen or in a hidden tab it does not ask yet', { timeout: 60_000 }, async () => {
  for (const viewport of WIDTHS) {
    await inBrowser({ surface: 'post', mine: true, viewport }, async ({ page, server, start }) => {
      server.answer = { status: 'converting', step: 'copying' };
      await page.addStyleTag({ content: '#react-view { padding-top: 3000px }' });
      await start();
      await page.waitForTimeout(400);
      assert.equal(server.asked.length, 0);
      await scrollTo(page, 3000);
      await page.getByRole('progressbar').waitFor();
    });
  }
  await inBrowser({ surface: 'chat', mine: true }, async ({ page, server, start }) => {
    const hide = (hidden) => page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    server.answer = { status: 'converting', step: 'copying' };
    await hide(true);
    await start();
    await page.waitForTimeout(400);
    assert.equal(server.asked.length, 0);
    await hide(false);
    await page.getByRole('progressbar').waitFor();
  });
});

for (const surface of ['post', 'chat']) {
  test(`${surface}: posted moments ago, "none" is not believed at once`, { timeout: 60_000 }, async () => {
    const JUST_POSTED = `${CDN}original/${uuidv1()}/trip.avi`;
    for (const mine of [true, false]) {
      await inBrowser({ surface, mine }, async ({ page, server, start, says }) => {
        server.answer = { status: 'none' };
        await start();
        await page.evaluate((src) => { window.show(src); }, JUST_POSTED);
        const asked = () => server.asked.filter((url) => url === JUST_POSTED).length;
        await until(() => asked() === 1);
        await says(mine ? 'Checking this video' : CANNOT);
        await page.clock.runFor(3100);
        await until(() => asked() === 2);
        if (mine) assert.equal(await page.getByText(CANNOT).count(), 0);
        await page.waitForTimeout(100);
        server.answer = { status: 'converting', step: 'copying' };
        await page.clock.runFor(5100);
        await says(READY);
        assert.equal(await page.getByRole('progressbar').count(), mine ? 1 : 0);
        assert.equal(asked(), 3);
      });
    }
  });
}

test('post: scrolled away it stops asking, and goes on when it is back', { timeout: 60_000 }, async () => {
  for (const [mine, viewport] of [true, false].flatMap((own) => WIDTHS.map((size) => [own, size]))) {
    await inBrowser({ surface: 'post', mine, viewport }, async ({ page, server, start, says }) => {
      server.answer = { status: 'converting', step: 'converting', percent: 45 };
      await page.addStyleTag({ content: '#react-view { padding-bottom: 3000px }' });
      await start();
      await says(READY);
      await scrollTo(page, 3000);
      await page.waitForTimeout(300);
      const asked = server.asked.length;
      await page.clock.runFor(120_000);
      assert.equal(server.asked.length, asked);
      await scrollTo(page, 0);
      await until(() => server.asked.length === asked + 1);
    });
  }
});

test('post: without a connection it waits, and goes on when that is back', { timeout: 60_000 }, async () => {
  await inBrowser({ surface: 'post', mine: true }, async ({ page, server, start, says }) => {
    server.answer = { status: 'converting', step: 'converting', percent: 45 };
    await start();
    await says('Converting 45%');
    const asked = server.asked.length;
    await page.context().setOffline(true);
    await page.clock.runFor(300_000);
    await says(/No news of it right now/);
    assert.equal(server.asked.length, asked);
    server.answer = { status: 'converting', step: 'converting', percent: 80 };
    await page.context().setOffline(false);
    await says('Converting 80%');
    assert.equal(await page.getByText(/No news/).count(), 0);
  });
});

test('post: a server in trouble is asked less and less, and says nothing wrong', { timeout: 60_000 }, async () => {
  await inBrowser({ surface: 'post', mine: true }, async ({ page, server, start, says }) => {
    server.answer = { status: 'converting', step: 'converting', percent: 45 };
    await start();
    await says('Converting 45%');
    server.answer = null;
    const asked = server.asked.length;
    for (let i = 0; i < 120; i += 1) {
      await page.clock.runFor(10_000);
      await page.waitForTimeout(10);
    }
    await says(/No news of it right now/);
    await says('Converting 45%');
    assert.ok(server.asked.length - asked < 14, String(server.asked.length - asked));
  });
  // From the start: some more tries, then the file itself.
  await inBrowser({ surface: 'post', mine: true }, async ({ page, server, start, says }) => {
    server.answer = null;
    await start();
    await says('Checking this video');
    await until(() => server.asked.length === 1);
    server.answer = { status: 'converting', step: 'copying' };
    await page.waitForTimeout(100);
    await page.clock.runFor(4100);
    await says('Copying');
  });
});

for (const surface of ['post', 'chat']) {
  test(`${surface}: learning later who posted it changes nothing that is under way`, { timeout: 60_000 }, async () => {
    await inBrowser({ surface }, async ({ page, server, start, says }) => {
      const own = (mine) => page.evaluate(([value, src]) => { window.mine = value; window.show(src); }, [mine, ORIGINAL]);
      server.answer = { status: 'converting', step: 'converting', percent: 45 };
      await start();
      await says(READY);
      await own(true);
      await says('Converting 45%');
      assert.equal(server.asked.length, 1);
      server.answer = { status: 'converting', step: 'converting', percent: 80 };
      await page.clock.runFor(10_100);
      await says('Converting 80%');
      // From then on as often as for any author.
      server.answer = { status: 'ready', url: `${CDN}copy/trip.mp4` };
      await page.clock.runFor(2500);
      await loaded(page);
      await playButton(page, surface).first().click();
      await playing(page);
      const asked = server.asked.length;
      for (const mine of [false, true]) {
        await own(mine);
        await page.waitForTimeout(100);
        assert.ok(await page.evaluate(() => !document.querySelector('video').paused && document.querySelector('video').src.endsWith('/copy/trip.mp4')));
      }
      assert.equal(server.asked.length, asked);
    });
  });
}

// The real chat attachment, chat topic window and comment, in the narrowest
// places phones give them. Letters are 8px to the rem there.
const NARROW = [['attachment', 360, 240], ['attachment', 390, 270], ['window', 360, 260], ['window', 390, 290], ['comment', 360, 180], ['comment', 390, 330]];
const BOXES = [
  ['checking', null, 'Checking this video'],
  ['waiting', { status: 'converting', step: 'waiting' }, 'This video is waiting for its turn'],
  ['half-way', { status: 'converting', step: 'converting', percent: 50 }, 'Converting 50%'],
  ['daily-limit', { status: 'none', step: 'daily_limit' }, 'This video will be ready later'],
  ['no-news', { status: 'converting', step: 'converting', percent: 50 }, 'Converting 50%'],
  ['others-getting-ready', { status: 'converting' }, READY, false],
  ['others-cannot-play', { status: 'none' }, CANNOT, false]
];
for (const [surface, screen, width] of NARROW) {
  test(`${surface} at ${screen}: every message fits its box`, { timeout: 90_000 }, async () => {
    const misfits = [];
    for (const [name, answer, text, mine = true] of BOXES) {
      await inBrowser({ surface, width, mine, viewport: { width: screen, height: 420 } }, async ({ page, server, start, says }) => {
        await page.clock.setSystemTime(new Date('2026-12-27T10:00:00Z'));
        if (!answer) server.hold = new Promise(() => {});
        server.answer = answer;
        await start();
        await says(text);
        if (name === 'no-news') {
          await page.context().setOffline(true);
          await page.clock.runFor(3000);
          await says(/No news of it/);
        }
        await page.waitForTimeout(100);
        if (process.env.SCREENSHOT_DIR) {
          mkdirSync(process.env.SCREENSHOT_DIR, { recursive: true });
          await page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, `narrow-${surface}-${screen}-${name}.png`) });
        }
        const over = await page.evaluate(() => {
          const box = document.querySelector('[role=status]');
          const outer = box.getBoundingClientRect();
          const place = document.getElementById('place').getBoundingClientRect();
          return Math.max(
            place.top - outer.top, outer.bottom - place.bottom,
            ...[...box.querySelectorAll('*')].map((node) => node.getBoundingClientRect())
              .flatMap(({ top, bottom, left, right }) => [outer.top - top, bottom - outer.bottom, outer.left - left, right - outer.right])
          );
        });
        if (over > 1) misfits.push(`${name} sticks out by ${over}px`);
      });
    }
    assert.deepEqual(misfits, []);
  });
}

test('post: a long video is still on its way after half an hour, and asking ends after some hours', { timeout: 60_000 }, async () => {
  await inBrowser({ surface: 'post', mine: true }, async ({ page, server, start, says }) => {
    server.answer = { status: 'converting', step: 'converting', percent: 45 };
    await start();
    await says('Converting 45%');
    for (let i = 0; i < 130; i += 1) {
      await page.clock.runFor(15_000);
      await page.waitForTimeout(10);
    }
    await says('Converting 45%');
    assert.equal(await page.getByText(/No news/).count(), 0);
    assert.ok(server.asked.length < 170, String(server.asked.length));
    await page.clock.fastForward(5 * 60 * 60_000);
    await says(/No news of it right now/);
    const asked = server.asked.length;
    await page.clock.runFor(600_000);
    assert.equal(server.asked.length, asked);
  });
});

test('post: the bar slides, but not for who asked for less motion', { timeout: 60_000 }, async () => {
  for (const [reducedMotion, seconds] of [['no-preference', '2s'], ['reduce', '0s']]) {
    await inBrowser({ surface: 'post', mine: true, reducedMotion }, async ({ page, server, start }) => {
      server.answer = { status: 'converting', step: 'copying' };
      await start();
      await page.getByRole('progressbar').waitFor();
      assert.equal(await page.locator('[role=progressbar] section').evaluate((node) => getComputedStyle(node).transitionDuration), seconds);
    });
  }
});

test('pictures for the member who posted it', { skip: !process.env.SCREENSHOT_DIR, timeout: 180_000 }, async () => {
  const shots = process.env.SCREENSHOT_DIR;
  mkdirSync(shots, { recursive: true });
  const take = async (name, options, answer) => {
    await inBrowser({ mine: true, ...options }, async ({ page, server, start }) => {
      await page.clock.setSystemTime(new Date('2026-12-27T10:00:00Z'));
      server.answer = answer;
      await start();
      if (answer.status === 'ready') await loaded(page);
      else await page.getByRole('status').getByText(/video (is|will)|\d%|Starting|Finishing|Getting/).first().waitFor();
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(shots, `${name}.png`) });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const cut = await page.evaluate(() => [...document.querySelectorAll('[role=status], .video-frame__failure')]
        .some((node) => node.scrollHeight > node.clientHeight + 1));
      assert.ok(!cut, `${name}: nothing is cut off`);
    });
  };
  for (const [size, viewport] of [['1280', { width: 1280, height: 800 }], ['390', { width: 390, height: 760 }]]) {
    for (const surface of ['post', 'chat']) {
      for (const [name, answer] of [
        ['1-starting', { status: 'converting', step: 'starting' }],
        ['2-waiting', { status: 'converting', step: 'waiting' }],
        ['3-half-way', { status: 'converting', step: 'converting', percent: 50 }],
        ['4-nearly-done', { status: 'converting', step: 'finishing' }],
        ['5-finished', { status: 'ready', url: `${CDN}copy/trip.mp4` }],
        ['6-daily-limit', { status: 'none', step: 'daily_limit' }]
      ]) await take(`${surface}-${size}-${name}`, { surface, viewport }, answer);
    }
  }
  for (const theme of (process.env.THEMES || '').split(',').filter(Boolean)) {
    await take(`theme-${theme}`, { surface: 'post', theme, viewport: { width: 390, height: 330 } }, { status: 'converting', step: 'converting', percent: 50 });
  }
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
