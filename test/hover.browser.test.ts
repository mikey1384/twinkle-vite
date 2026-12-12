import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';
import { build, loadConfigFromFile } from 'vite';
import { hoverQuery } from '../src/styles/hover';

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE ||
    '/Users/mikey/.npm-packages/lib/node_modules/playwright'
);

// Use the website's actual resolver, PostCSS and production Emotion sheet.
// Keep routing, account state, heavy modals and the YouTube API offline.
const stubs = new Map(
  Object.entries({
    'react-router-dom':
      'export const Link = () => null, useNavigate = () => path => window.route = path',
    'components/ErrorBoundary': 'export default ({children}) => children',
    'components/Texts/UsernameText': 'export default ({user}) => user.username',
    'components/PlayButton':
      'export const PLAYER_PLAY_BUTTON_SIZE = 40; export default () => null',
    'components/CinemaMode':
      'export const getCinemaToggles = () => [{key: 1, label: "Theater", nextLevel: 1}]',
    'helpers/timeStampHelpers': 'export const timeSince = () => "2 hours ago"',
    'helpers/analytics': 'export const trackEvent = () => {}',
    'helpers/stringHelpers':
      'export const getPlainPreviewText = s => s, stringIsEmpty = s => !s, truncateText = ({text}) => text',
    'helpers/buildNavigationHelpers':
      'export const getBuildWorkspacePath = () => ""',
    'helpers/recommendationAuthorResponses':
      'export const getRecommendationResponseNoticeText = () => ""',
    'helpers/hooks/useContributionInviteStatusUpdater':
      'export const useContributionInviteStatusUpdater = () => null',
    contexts: 'export const useAppContext = () => null',
    'theme/resolveColor': 'export const resolveColorValue = color => color',
    'theme/hooks/useRoleColor': 'export const useRoleColor = () => ({})',
    'constants/siteBrand': 'export const SITE_NAME = "Twinkle"',
    './BuildAppNotificationSettingsModal':
      'export default ({isOpen}) => isOpen ? "Settings open" : null',
    '../../ImageEditor': 'export default () => "Editor open"',
    ...Object.fromEntries(
      [
        'components/Icon',
        'components/FriendButton',
        'components/ContentLink',
        './RecommendationResponseTargetLink',
        './FollowUpInput'
      ].map((id) => [id, 'export default () => null'])
    )
  })
);

async function bundle() {
  const config = await loadConfigFromFile(
    { command: 'serve', mode: 'test' },
    'vite.config.ts'
  );
  assert.ok(config);
  const output = await build({
    configFile: false,
    css: config.config.css,
    resolve: config.config.resolve,
    publicDir: false,
    logLevel: 'error',
    plugins: [
      {
        name: 'offline-hover-fixture',
        enforce: 'pre',
        resolveId(id) {
          const key = id.replace(resolve('src') + '/', '');
          if (stubs.has(key)) return '\0' + key;
        },
        load(id) {
          if (id.startsWith('\0')) return stubs.get(id.slice(1));
        }
      }
    ],
    build: {
      write: false,
      cssCodeSplit: false,
      minify: false,
      rollupOptions: {
        input: 'test/fixtures/hover.jsx',
        output: { format: 'iife' }
      }
    }
  });
  assert.ok('output' in output);
  const script = output.output.find((file) => file.type === 'chunk');
  const css = output.output.find(
    (file) => file.type === 'asset' && file.fileName.endsWith('.css')
  );
  assert.ok(script && css?.type === 'asset');
  return { script: script.code, styles: String(css.source) };
}

test('mobile taps and desktop hover through Vite and Emotion', async (t) => {
  const { script, styles } = await bundle();
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH
  });
  t.after(() => browser.close());
  for (const touch of [true, false]) {
    await t.test(touch ? 'coarse touch' : 'fine mouse', async (t) => {
      const page = await browser.newPage({
        hasTouch: touch,
        isMobile: touch,
        viewport: { width: touch ? 390 : 1200, height: 900 }
      });
      t.after(() => page.close());
      page.setDefaultTimeout(4000);
      const errors: string[] = [];
      page.on('pageerror', (error: Error) => errors.push(error.message));
      await page.route(
        'https://fixture.test/',
        (route: { fulfill(options: object): Promise<void> }) =>
          route.fulfill({
            contentType: 'text/html',
            body: '<meta name="viewport" content="width=device-width"><main></main>'
          })
      );
      await page.goto('https://fixture.test/');
      await page.addStyleTag({ content: styles });
      await page.addScriptTag({
        content: 'window.YT = {Player: class {}};\n' + script
      });
      assert.equal(
        await page.evaluate(
          (q: string) => matchMedia(q).matches,
          touch ? '(hover: none) and (pointer: coarse)' : hoverQuery
        ),
        true
      );
      const list = page.locator('#list');
      const row = page.locator('nav');
      const gear = page.getByLabel('Notification settings');
      const host = page.locator('.lh-twinkle-button');
      const button = page.getByText('Shared button');
      const current = page.getByText('Channel');
      const card = page.getByLabel('Chat card');
      const menu = page.getByText('Menu');
      const volume = page.locator('.video-controls__volume-slider');
      const theater = page.locator('.theater-btn');
      const actions = page.locator('.action-buttons');
      const style = (locator: typeof row, key = 'backgroundColor') =>
        locator.evaluate(
          (el: HTMLElement, prop: string) =>
            getComputedStyle(el)[prop as keyof CSSStyleDeclaration],
          key
        );
      const state = () =>
        page.evaluate(() => {
          const { clicked, over, route, menu, volume, cinema } =
            window as Window & {
              clicked?: boolean;
              over?: boolean;
              route?: string;
              menu?: boolean;
              volume?: number;
              cinema?: number;
            };
          return { clicked, over, route, menu, volume, cinema };
        });
      await page
        .waitForFunction(() => document.querySelector('nav') !== null)
        .catch(() =>
          assert.fail(errors.join(', ') || 'Notification did not render')
        );
      assert.match(
        await row.innerText(),
        /Lemon78717 shared a daily reflection in Daily Echos/
      );
      assert.equal(await style(row), 'rgb(255, 255, 255)');
      assert.equal(await style(current), 'rgb(234, 243, 254)');
      if (touch) {
        // Chromium versions differ in when they release :hover. Force it
        // after each real tap too, and prove an unguarded rule would match.
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('DOM.enable');
        await cdp.send('CSS.enable');
        const { root } = await cdp.send('DOM.getDocument');
        await page.addStyleTag({
          content: '[data-probe]:hover { --ungated: yes; }'
        });
        for (const el of [list, row, gear, host, button, current, card]) {
          const before = await style(el);
          await el.tap();
          // Touch browsers briefly hold :active to make a quick press visible.
          await page.waitForFunction(() => !document.querySelector(':active'));
          assert.equal(await style(el), before, String(el));
          await el.evaluate((node: HTMLElement) =>
            node.setAttribute('data-probe', '')
          );
          const { nodeId } = await cdp.send('DOM.querySelector', {
            nodeId: root.nodeId,
            selector: '[data-probe]'
          });
          await cdp.send('CSS.forcePseudoState', {
            nodeId,
            forcedPseudoClasses: ['hover']
          });
          assert.equal(
            await el.evaluate((node: HTMLElement) =>
              getComputedStyle(node).getPropertyValue('--ungated').trim()
            ),
            'yes'
          );
          assert.equal(await style(el), before, String(el));
          if (el === list) {
            await list.dispatchEvent('mouseover', { bubbles: true });
            assert.equal(await list.getAttribute('data-entered'), 'false');
            assert.equal((await state()).over, undefined);
            assert.equal((await state()).clicked, true);
            assert.notEqual(await style(list, 'color'), 'rgb(0, 128, 0)');
            assert.notEqual(
              await style(list.locator('strong'), 'color'),
              'rgb(255, 0, 0)'
            );
            assert.notEqual(await style(list, 'outlineWidth'), '4px');
            await cdp.send('CSS.forcePseudoState', {
              nodeId,
              forcedPseudoClasses: ['active']
            });
            assert.match(await style(list, 'transform'), /matrix\(0\.9/);
          }
          if (el === row) {
            assert.equal((await state()).route, '/app/9?notificationId=20');
          }
          await cdp.send('CSS.forcePseudoState', {
            nodeId,
            forcedPseudoClasses: []
          });
          if (el === list) {
            await page.waitForFunction(() =>
              getComputedStyle(document.querySelector('#list')!).transform === 'none'
            );
          }
          await el.evaluate((node: HTMLElement) =>
            node.removeAttribute('data-probe')
          );
        }
        assert.equal(await page.getByText('Settings open').count(), 1);
        await menu.tap();
        assert.equal((await state()).menu, true);
        assert.equal(await style(volume, 'opacity'), '1');
        await volume.tap();
        assert.ok(((await state()).volume ?? 0) > 0);
        assert.equal(await style(theater, 'opacity'), '1');
        await theater.locator('button').tap();
        assert.equal((await state()).cinema, 1);
        assert.equal(await style(actions, 'opacity'), '1');
        const [download] = await Promise.all([
          page.waitForEvent('download'),
          page.getByText('Download').tap()
        ]);
        assert.match(download.suggestedFilename(), /^twinkle-image-/);
        await page.getByText('Edit Image').tap();
        assert.equal(await page.getByText('Editor open').count(), 1);
      } else {
        await page.keyboard.press('Tab');
        assert.equal(await style(list, 'color'), 'rgb(0, 128, 0)');
        await page.keyboard.press('Tab');
        await list.hover();
        assert.equal((await state()).over, true);
        assert.equal(await list.getAttribute('data-entered'), 'true');
        assert.equal(await style(list), 'rgb(255, 0, 0)');
        assert.equal(await style(list, 'outlineWidth'), '4px');
        assert.equal(
          await style(list.locator('strong'), 'color'),
          'rgb(255, 0, 0)'
        );
        await page.mouse.down();
        assert.match(await style(list, 'transform'), /matrix\(0\.9/);
        await page.mouse.up();
        await row.hover();
        assert.equal(await list.getAttribute('data-entered'), 'false');
        assert.equal(await style(row), 'rgba(65, 140, 235, 0.06)');
        await gear.hover();
        assert.equal(await style(gear), 'rgba(65, 140, 235, 0.08)');
        for (const el of [host, button, current]) {
          const before = await style(el);
          await el.hover();
          assert.notEqual(await style(el), before, String(el));
        }
        assert.equal(await menu.isVisible(), false);
        await card.hover();
        assert.equal(await menu.isVisible(), true);
        for (const [control, trigger] of [
          [volume, page.getByLabel('Mute')],
          [theater, theater.locator('..')],
          [actions, actions.locator('..')]
        ]) {
          assert.equal(await style(control, 'opacity'), '0');
          await trigger.hover();
          assert.equal(await style(control, 'opacity'), '1');
        }
      }
      assert.deepEqual(errors, []);
    });
  }
});
