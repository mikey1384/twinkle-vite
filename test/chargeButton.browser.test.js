import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import {
  compileScenes,
  measureCharge,
  openScene
} from './fixtures/chargeButton.mjs';

const require = createRequire(import.meta.url);
const {
  chromium,
  webkit
} = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');

const phones = [
  [320, 640],
  [390, 844]
];
const tablet = [820, 1180];
const desktops = [
  [1180, 801],
  [1920, 1080]
];
const everywhere = [...phones, tablet, ...desktops];
const scenes = [
  ...everywhere.map((view) => ({ place: 'chat team draft', view })),
  ...[phones[1], desktops[0]].flatMap((view) =>
    ['chat energy', 'chat team chess', 'chat team reply'].map((place) => ({
      place,
      view,
      mode: 'low_energy'
    }))
  ),
  ...['generator', 'followUp', 'imageEdit', 'story'].flatMap((place) =>
    [...phones, tablet, desktops[0]].map((view) => ({ place, view }))
  ),
  // Today's Progress takes the width of its column.
  ...[185, 241, 300].map((width) => ({
    place: 'today',
    view: desktops[0],
    width
  })),
  ...[...phones, tablet].map((view) => ({ place: 'today', view })),
  ...phones.map((view) => ({ place: 'studioPhone', view })),
  ...['studio', 'studioMinimized'].flatMap((place) =>
    [320, 420, 700].map((width) => ({ place, view: desktops[0], width }))
  ),
  // A tablet lying down has these same columns, pressed with a finger.
  ...[185, 241, 300].map((width) => ({
    place: 'today',
    view: desktops[0],
    width,
    touch: true
  })),
  ...[320, 420, 700].flatMap((width) => [
    { place: 'studio', view: desktops[0], width, touch: true },
    {
      place: 'studioMinimized',
      view: desktops[0],
      width,
      touch: true,
      wraps: width === 320
    }
  ]),
  // The one-time gift sits right under the row.
  ...['chat energy', 'today', 'generator', 'story'].flatMap((place) =>
    [phones[1], tablet, desktops[0]].map((view) => ({ place, view, gift: true }))
  ),
  ...['gold', 'green'].flatMap((theme) =>
    [phones[1], tablet, desktops[0]].map((view) => ({
      place: 'today',
      view,
      theme
    }))
  )
];
// The studio has no free look, and the looks differ only in their colours.
const cases = scenes.flatMap((scene) =>
  scene.place.startsWith('studio') || scene.touch || scene.gift || scene.theme
    ? [scene]
    : [scene, { ...scene, free: true }]
);

let bundles;
for (const [name, engine] of Object.entries({ chromium, webkit })) {
  test(
    `the Charge button keeps to its row everywhere (${name})`,
    { timeout: 400000 },
    async (suite) => {
      bundles ||= await compileScenes();
      const launch = () =>
        engine.launch({
          headless: true,
          args: name === 'chromium' ? ['--mute-audio'] : []
        });
      let browser = await launch();
      const errors = [];
      const measure = async (scene, touch = false) => {
        const context = await browser.newContext(
          touch ? { isMobile: true, hasTouch: true } : {}
        );
        try {
          const page = await openScene(context, bundles, scene, errors);
          return await page.evaluate(measureCharge);
        } finally {
          await context.close();
        }
      };
      try {
        const check = async (scene) => {
          const phone = scene.view[0] < 768;
          const touch = phone || scene.view === tablet || !!scene.touch;
          const label = `${scene.place}, ${scene.free ? 'free' : 'paid'}, ${scene.view.join('x')}${scene.width ? `, column ${scene.width}` : ''}${scene.touch ? ', finger' : ''}${scene.gift ? ', gift' : ''}${scene.theme ? `, ${scene.theme}` : ''}`;
          let box;
          try {
            box = await measure(scene, touch);
          } catch (error) {
            box = { error };
          }
          await suite.test(label, () => {
            if (box.error) throw box.error;
            assert.equal(box.label, 'Charge');
            assert.ok(box.outside <= 0.5, `${box.outside}px out of its row`);
            assert.deepEqual(box.covered, [], 'covers nothing');
            assert.deepEqual(box.stolen, [], 'takes no press from a neighbour');
            assert.ok(box.rowPastCard <= 0, `row ${box.rowPastCard}px too wide`);
            assert.ok(box.meterWidth >= 24, `bar ${box.meterWidth}px wide`);
            if (scene.theme) {
              // Not the blue of the usual theme.
              assert.doesNotMatch(box.badge, /^rgba?\(65, 140, 235/);
            }
            if ('wraps' in scene) assert.equal(box.underMode, scene.wraps);
            if (touch) {
              assert.ok(box.tapHeight >= 31.8, `${box.tapHeight}px tall to press`);
              assert.ok(box.tapWidth >= 80, `${box.tapWidth}px wide to press`);
            }
          });
        };
        // WebKit stops opening pages after some sixty of them.
        for (let from = 0; from < cases.length; from += 30) {
          if (from) {
            await browser.close();
            browser = await launch();
          }
          const queue = cases.slice(from, from + 30);
          await Promise.all(
            Array.from({ length: 4 }, async () => {
              while (queue.length) await check(queue.shift());
            })
          );
        }
        await suite.test('takes no height from the messages on a computer', async () => {
          const scene = { place: 'chat team', view: desktops[0] };
          const low = await measure(scene);
          const full = await measure({ ...scene, charged: true });
          assert.equal(full.label, 'Energy');
          assert.ok(low.row <= full.row, `${low.row}px, ${full.row}px when full`);
        });
        assert.deepEqual(errors, []);
      } finally {
        await browser.close();
      }
    }
  );
}
