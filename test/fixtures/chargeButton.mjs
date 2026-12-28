import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { compileChat, openChat } from './chatComposerHeight.mjs';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const src = path.join(repo, 'src');
const stubs = {
  requests:
    'const never = () => new Promise(() => {}); export default () => new Proxy({}, { get: (_, name) => window.requests?.[name] || never });',
  socket: `
    const none = () => {};
    const socket = { connected: true, on: () => socket, off: () => socket, emit: none, connect: none, disconnect: none, io: { on: none, off: none } };
    module.exports = { socket, socketKeepalive: { connected: none, disconnected: none, ping: none, subscribe: () => none, visibilityChanged: none } };
  `,
  url: 'export default "";'
};

async function compilePlaces() {
  const { outputFiles } = await build({
    entryPoints: [path.join(repo, 'test/fixtures/chargeButton.tsx')],
    bundle: true,
    write: false,
    outdir: path.join(repo, 'out'),
    jsx: 'automatic',
    logLevel: 'error',
    loader: Object.fromEntries(
      'png svg jpg jpeg webp avif gif woff woff2 ttf mp3 wav ogg mp4 webm wasm bin md txt'
        .split(' ')
        .map((type) => [`.${type}`, 'empty'])
    ),
    define: {
      'import.meta.env': '{"MODE":"test"}',
      'process.env.NODE_ENV': '"production"',
      global: 'window'
    },
    plugins: [
      {
        name: 'places',
        setup(b) {
          const stub = (filter, name) =>
            b.onResolve({ filter }, () => ({ path: name, namespace: 'stub' }));
          stub(/requestHelpers$/, 'requests');
          stub(/^~\/constants\/sockets\/api$/, 'socket');
          stub(/\?url$/, 'url');
          b.onLoad({ filter: /.*/, namespace: 'stub' }, ({ path: name }) => ({
            contents: stubs[name],
            loader: 'js',
            resolveDir: repo
          }));
          b.onResolve({ filter: /^react-sanitized-html$/ }, () => ({
            path: path.join(src, 'shims/react-sanitized-html.tsx')
          }));
          b.onResolve({ filter: /^(buffer|util)$/ }, (args) =>
            b.resolve(`${args.path}/`, { resolveDir: repo, kind: args.kind })
          );
          b.onResolve({ filter: /^~\// }, (args) =>
            b.resolve(`./${args.path.slice(2)}`, {
              resolveDir: src,
              kind: args.kind
            })
          );
        }
      }
    ]
  });
  const text = (type) =>
    outputFiles.find(({ path: name }) => name.endsWith(type)).text;
  return { js: text('.js'), css: text('.css') };
}

export async function compileScenes() {
  const chat = await compileChat();
  // The free look needs community funds to pay from.
  const js = chat.js.replace(
    /twinkleCoins: 500\b/,
    'twinkleCoins: 500, communityFunds: 5000'
  );
  assert.notEqual(js, chat.js, 'the chat fixture still sets its Coins');
  return { chat: { ...chat, js }, places: await compilePlaces() };
}

// `scene.place` is 'chat <words of chatComposerHeight>' or a place in
// chargeButton.tsx. `scene.charged` shows the same place with a full battery,
// `scene.gift` the one-time gift under an empty one.
export async function openScene(context, bundles, scene, errors = []) {
  const { place, width: _, view, free, mode, charged, gift } = scene;
  const [width, height] = view;
  if (place.startsWith('chat ')) {
    const page = await openChat(
      {
        newPage: async () => {
          const next = await context.newPage();
          await next.addInitScript(
            ([more, offer]) => {
              let requests;
              Object.defineProperty(window, 'requests', {
                get: () => requests,
                set: (given) => {
                  const load = given.getAiEnergyPolicy;
                  requests = {
                    ...given,
                    ...(offer
                      ? { resolveLumineRescue: async () => offer }
                      : {}),
                    getAiEnergyPolicy: async () => {
                      const { aiUsagePolicy } = await load();
                      return { aiUsagePolicy: { ...aiUsagePolicy, ...more } };
                    }
                  };
                }
              });
            },
            [{
              ...(gift ? { energyPercent: 0, energyRemaining: 0 } : {}),
              ...(mode ? { currentMode: mode } : {}),
              ...(charged ? { canRecharge: false, energyPercent: 80 } : {}),
              ...(free
                ? {
                    communityFundRechargeCoinsRemaining: 1000,
                    communityFundResetEligibility: {
                      eligible: true,
                      requirements: []
                    }
                  }
                : {})
            }, gift ? { offerAvailable: true } : null]
          );
          return next;
        }
      },
      bundles.chat,
      { chatCase: place.slice(5), width, height, errors }
    );
    await page.locator('[role="meter"]').waitFor();
    if (gift) await closeGift(page);
    return page;
  }
  const page = await context.newPage();
  await page.setViewportSize({ width, height });
  page.on('pageerror', (error) => errors.push(`${place}: ${error.message}`));
  // Nothing leaves the page.
  await page.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta name="viewport" content="width=device-width"><body><div id="App"></div><div id="modal"></div><div id="outer-layer"></div></body>'
    })
  );
  await page.goto('http://places.test/');
  await page.addStyleTag({ content: bundles.places.css });
  await page.evaluate((value) => (window.scene = value), scene);
  await page.addScriptTag({ content: bundles.places.js });
  await page.locator('[role="meter"]').first().waitFor({ timeout: 8000 });
  // Windows slide in.
  await page.waitForTimeout(500);
  if (gift) await closeGift(page);
  await page.locator('[role="meter"]').first().scrollIntoViewIfNeeded();
  return page;
}

// The gift opens its own window once; the banner stays under the row.
async function closeGift(page) {
  await page.getByRole('button', { name: 'Maybe later' }).click();
  await page
    .getByRole('button', { name: 'Maybe later' })
    .waitFor({ state: 'detached' });
  await page.getByText('One-time gift:').waitFor();
  await page.waitForTimeout(300);
}

// What the Charge button (or the Energy badge) does to everything around it.
export function measureCharge() {
  const meter = document.querySelector('[role="meter"]');
  const row = meter.parentElement.parentElement;
  const button = row.querySelector('button');
  const box = (element) => {
    const { left, top, right, bottom } = element.getBoundingClientRect();
    return { left, top, right, bottom };
  };
  // The part of an element that its scrolling parents let through.
  const seen = (element) => {
    const area = box(element);
    for (let up = element.parentElement; up; up = up.parentElement) {
      if (getComputedStyle(up).overflow === 'visible') continue;
      const clip = box(up);
      area.left = Math.max(area.left, clip.left);
      area.top = Math.max(area.top, clip.top);
      area.right = Math.min(area.right, clip.right);
      area.bottom = Math.min(area.bottom, clip.bottom);
    }
    return area;
  };
  const shared = (a, b) => ({
    x: Math.min(a.right, b.right) - Math.max(a.left, b.left),
    y: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
  });
  const layer = button.closest('#modal') || document;
  const charge = box(button);
  // The lip under the button is a shadow, so it is not in its box.
  charge.bottom += Math.max(
    0,
    ...[...getComputedStyle(button).boxShadow.matchAll(/0px ([\d.]+)px 0px/g)].map(
      ([, lip]) => +lip
    )
  );
  const controls = 'textarea, input, button, select, a, nav';
  const covered = [];
  for (const element of layer.querySelectorAll('*')) {
    if (button.contains(element) || element.contains(button)) continue;
    const matters =
      element.matches(`${controls}, [role="meter"]`) ||
      [...element.childNodes].some(
        (node) => node.nodeType === 3 && node.textContent.trim()
      );
    if (!matters || !element.checkVisibility()) continue;
    const { x, y } = shared(charge, seen(element));
    if (x > 0.5 && y > 0.5)
      covered.push(
        `${element.tagName} "${(element.textContent || '').slice(0, 20)}" by ${x.toFixed(1)}x${y.toFixed(1)}`
      );
  }
  const rowBox = box(row);
  // How far a finger can be from the middle and still press the button.
  const middle = {
    x: (box(button).left + box(button).right) / 2,
    y: (box(button).top + box(button).bottom) / 2
  };
  const reach = (dx, dy) => {
    let far = 0;
    while (
      far < 100 &&
      button.contains(
        document.elementFromPoint(
          middle.x + dx * (far + 0.1),
          middle.y + dy * (far + 0.1)
        )
      )
    )
      far += 0.1;
    return far;
  };
  // Other controls that a press meant for them would miss.
  const stolen = new Set();
  const others = [...layer.querySelectorAll(controls)].filter(
    (element) => element !== button && element.checkVisibility()
  );
  for (let x = charge.left - 60; x < charge.right + 60; x += 2) {
    for (let y = charge.top - 40; y < charge.bottom + 40; y += 1) {
      if (!button.contains(document.elementFromPoint(x, y))) continue;
      for (const other of others) {
        const area = seen(other);
        if (x > area.left && x < area.right && y > area.top && y < area.bottom)
          stolen.add(other.getAttribute('aria-label') || other.tagName);
      }
    }
  }
  const mode = document.querySelector('select[aria-label="Mode"]');
  const round = (value) => Math.round(value * 10) / 10;
  return {
    label: button.textContent.trim(),
    outside: round(
      Math.max(
        rowBox.left - box(button).left,
        rowBox.top - box(button).top,
        box(button).right - rowBox.right,
        box(button).bottom - rowBox.bottom
      )
    ),
    covered,
    stolen: [...stolen],
    width: round(charge.right - charge.left),
    height: round(charge.bottom - charge.top),
    row: round(rowBox.bottom - rowBox.top),
    meterWidth: round(box(meter).right - box(meter).left),
    rowPastCard: round(row.scrollWidth - row.clientWidth),
    tapWidth: round(reach(-1, 0) + reach(1, 0)),
    tapHeight: round(reach(0, -1) + reach(0, 1)),
    badge: getComputedStyle(row.querySelector('span[aria-label]') || row)
      .backgroundColor,
    underMode: !!mode && box(mode).bottom <= charge.top,
    tapUp: round(reach(0, -1)),
    tapDown: round(reach(0, 1))
  };
}
