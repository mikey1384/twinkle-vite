import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const require = createRequire(import.meta.url);
const {
  chromium
} = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');

test('a button that spends Coins is lit up for the member, never tapped by the agent', async () => {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'agent-own-tap-'));
  const bundled = await build({
    entryPoints: ['src/helpers/websiteAgentPage.ts'],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'agentPage',
    platform: 'browser',
    define: { 'process.env.NODE_ENV': '"test"' }
  });
  const browser = await chromium.launchPersistentContext(profile, {
    headless: true,
    channel: 'chrome'
  });
  try {
    const page = await browser.newPage();
    await page.route('http://fixture.test/**', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<div id="react-view">
          <button id="more">More</button>
          <button id="buy" data-agent-own-tap="">Buy 2 for 80 Coins</button>
          <button id="broke" data-agent-own-tap="" disabled>Buy 9 for 900 Coins</button>
        </div>`
      })
    );
    await page.goto('http://fixture.test/');
    await page.addScriptTag({
      content:
        'if (!crypto.randomUUID) crypto.randomUUID = () => "f4ed6839-8261-49fd-8b0b-974b1487be30";'
    });
    await page.addScriptTag({ content: bundled.outputFiles[0].text });
    const result = await page.evaluate(async () => {
      window.taps = [];
      document.addEventListener('click', (e) => window.taps.push(e.target.id));
      const look = JSON.stringify(agentPage.readWebsiteAgentPage());
      const tap = (id, effect) =>
        agentPage.performWebsiteAgentClick({
          ref: document.getElementById(id).getAttribute('data-agent-ref'),
          effect
        });
      return {
        look,
        more: await tap('more', 'view'),
        view: await tap('buy', 'view'),
        change: await tap('buy', 'change'),
        broke: await tap('broke', 'change'),
        brokeView: await tap('broke', 'view'),
        taps: [...window.taps]
      };
    });
    assert.match(result.look, /Buy 2 for 80 Coins[^\n]*?their own tap is the yes/);
    assert.equal(result.more.ok, true);
    for (const refused of [result.view, result.change]) {
      assert.equal(refused.ok, false);
      assert.equal(refused.code, 'own_tap');
      assert.match(refused.error, /Nothing was tapped or spent/);
    }
    // Not enough Coins: no point lighting up a button they cannot press.
    assert.match(result.broke.error, /disabled/);
    assert.match(result.brokeView.error, /disabled/);
    assert.doesNotMatch(result.look, /Buy 9 for 900 Coins[^\n]*?their own tap is the yes/);
    assert.deepEqual(result.taps, ['more']);
    // The member's own tap goes straight through.
    await page.click('#buy');
    assert.deepEqual(await page.evaluate(() => window.taps), ['more', 'buy']);
  } finally {
    await browser.close();
    await fs.rm(profile, { recursive: true, force: true });
  }
});
