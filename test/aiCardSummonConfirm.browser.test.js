import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import { build } from 'esbuild';

// Twinkle.aiCards.summon's host box (useAiCardSummonConfirm), rendered for
// real: the app frame goes inert, Summon stays off until the box has been
// visible and the mouse moved over it, an early click does nothing, Cancel
// and Summon resolve the request, and the box fits desktop and phone widths.
// AI_CARD_SUMMON_SHOTS=<dir> saves 1280px and 390px screenshots.

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
// The headless shell installed on this Mac (the global Playwright may
// expect another revision); falls back to Playwright's own.
const HEADLESS_SHELL = '/Users/mikey/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell';

const contexts = `
const policy={energyRemaining:540000,energyPercent:60,dayKey:'2026-12-05'};
const app={requestHelpers:{getAiEnergyPolicy:async()=>({aiUsagePolicy:policy})}};
export const useAppContext=fn=>fn(app);
export const useKeyContext=fn=>fn({myState:{userId:7,profileTheme:'logoBlue'}});
export const useViewContext=fn=>fn({state:{}});
export const useNotiContext=fn=>fn({state:{todayStats:{}},actions:{}});
export const useChatContext=fn=>fn({state:{},actions:{}});
export const useHomeContext=fn=>fn({state:{},actions:{}});
export const useInputContext=fn=>fn({state:{},actions:{}});
export const useContentContext=fn=>fn({state:{},actions:{}});
export const useProfileContext=fn=>fn({state:{},actions:{}});
export const useMissionContext=fn=>fn({state:{},actions:{}});
export const useExploreContext=fn=>fn({state:{},actions:{}});
export const useManagementContext=fn=>fn({state:{},actions:{}});
export const useBuildContext=fn=>fn({state:{},actions:{}});
export const useChessContext=fn=>fn({state:{},actions:{}});
export const useInteractiveContext=fn=>fn({state:{},actions:{}});
export const KeyContext={};
export const AppContextProvider=({children})=>children;
export const BuildContextProvider=({children})=>children;
`;
const fixture = `
import React, { useRef } from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {library} from '@fortawesome/fontawesome-svg-core';
import {faBolt,faBatteryEmpty,faSpinner,faTimes,faXmark} from '@fortawesome/pro-solid-svg-icons';
import useAiCardSummonConfirm from './src/components/Build/AiCardSummon/useAiCardSummonConfirm';
library.add(faBolt,faBatteryEmpty,faSpinner,faTimes,faXmark);
function Harness(){
  const frameRootRef=useRef(null);
  const {aiCardSummonModal,requestAiCardSummonConfirm}=useAiCardSummonConfirm({frameRootRef});
  window.openSummon=(appTitle)=>{window.summonAnswer=undefined;requestAiCardSummonConfirm({appTitle}).then(v=>{window.summonAnswer=v})};
  return <div>
    <div ref={frameRootRef} id="frame-root" style={{height:400,background:'#0b1220'}}><button id="game-button">Game button</button></div>
    {aiCardSummonModal}
  </div>;
}
const root=createRoot(document.getElementById('root'));
root.render(<MemoryRouter><Harness/></MemoryRouter>);
`;

async function compileFixture() {
  return build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true, write: false, format: 'iife', platform: 'browser',
    jsx: 'transform',
    alias: {
      'react-sanitized-html': path.join(repo, 'src/shims/react-sanitized-html.tsx')
    },
    loader: { '.gif': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.mp3': 'dataurl' },
    define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{}' },
    plugins: [{
      name: 'summon-box-fixture',
      setup(builder) {
        const stubs = {
          '~/contexts': contexts,
          '~/theme/hooks/useRoleColor': 'export function useRoleColor(){return {color:"#418ceb",colorKey:"logoBlue",getColor:()=>"#418ceb"}}',
          '~/helpers/analytics': 'export function trackEvent(){}'
        };
        // Vite ?url / ?worker imports: an empty asset address is enough here.
        builder.onResolve({ filter: /\?(url|worker|raw)$/ }, args => ({ path: args.path, namespace: 'asset-url' }));
        builder.onLoad({ filter: /.*/, namespace: 'asset-url' }, () => ({ contents: 'export default ""', loader: 'js' }));
        builder.onResolve({ filter: /.*/ }, args => {
          if (args.path in stubs) return { path: args.path, namespace: 'fixture' };
          if (args.path.startsWith('~/')) return builder.resolve(path.join(repo, 'src', args.path.slice(2)), { resolveDir: repo, kind: args.kind });
        });
        builder.onLoad({ filter: /.*/, namespace: 'fixture' }, args => ({ contents: stubs[args.path], loader: 'jsx', resolveDir: repo }));
      }
    }]
  });
}

test('the summon box is armed, fits phone and desktop, and only a real armed tap confirms', { timeout: 60000 }, async () => {
  const result = await compileFixture();
  const output = process.env.AI_CARD_SUMMON_SHOTS;
  if (output) mkdirSync(output, { recursive: true });
  let browser;
  const errors = [];
  try {
    browser = await chromium.launch({
      headless: true,
      timeout: 10000,
      ...(existsSync(HEADLESS_SHELL) ? { executablePath: HEADLESS_SHELL } : {})
    });
    for (const [width, height] of [[1280, 800], [390, 844]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      page.setDefaultTimeout(4000);
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => route.abort());
      await page.setContent('<div id="root"></div><div id="modal-root"></div>');
      await page.addStyleTag({ content: '*{box-sizing:border-box}html{font-size:10px}body{margin:0;font-family:-apple-system,Segoe UI,Arial,sans-serif;--ui-border:#cbd5e1}' });
      await page.addScriptTag({ content: result.outputFiles[0].text });
      await page.waitForFunction(() => typeof window.openSummon === 'function');

      // Cancel resolves false and gives the frame back.
      await page.evaluate(() => window.openSummon('Twinkle MC Explorers'));
      const dialog = page.getByRole('dialog');
      await dialog.waitFor();
      assert.equal(await page.locator('#frame-root').getAttribute('inert'), '');
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      await page.waitForFunction(() => window.summonAnswer === false);
      assert.equal(await page.locator('#frame-root').getAttribute('inert'), null);

      // A new box: an immediate click on Summon does nothing.
      await page.evaluate(() => window.openSummon('Twinkle MC Explorers'));
      await dialog.waitFor();
      const summon = page.getByRole('button', { name: 'Summon', exact: true });
      await summon.waitFor();
      assert.equal(await summon.getAttribute('aria-disabled'), 'true');
      await summon.click({ force: true });
      assert.equal(await page.evaluate(() => window.summonAnswer), undefined);
      await page.getByRole('meter').first().waitFor();
      await page.waitForTimeout(150);

      // Layout: no horizontal overflow; the dialog and its buttons fit.
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      const box = await dialog.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 0.5, 'dialog fits the width');
      const summonBox = await summon.boundingBox();
      assert.ok(summonBox.x + summonBox.width <= width && summonBox.y + summonBox.height <= height, 'Summon on screen');
      assert.equal(await page.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        return [...dlg.querySelectorAll('*')].every(el => el.scrollWidth <= el.clientWidth + 1 || getComputedStyle(el).overflowX !== 'visible' || el.clientWidth === 0);
      }), true, 'no clipped text inside the dialog');
      // No gradients or left stripes anywhere in the box.
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] *')].some(el => /gradient/.test(getComputedStyle(el).backgroundImage))), false);

      if (output) {
        await page.screenshot({ path: path.join(output, `summon-box-${width}-waiting.png`) });
      }

      // Arm: the box has been visible and a real mouse moved over it.
      await page.mouse.move(box.x + 20, box.y + 20);
      await page.mouse.move(box.x + 60, box.y + 40, { steps: 4 });
      await page.waitForFunction(() => document.querySelector('[aria-describedby]')?.getAttribute('aria-disabled') === 'false', null, { timeout: 4000 });
      if (output) {
        await page.screenshot({ path: path.join(output, `summon-box-${width}.png`) });
      }
      await summon.click();
      await page.waitForFunction(() => window.summonAnswer === true);
      assert.equal(await page.locator('#frame-root').getAttribute('inert'), null);
      await page.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
  }
});
