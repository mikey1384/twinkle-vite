import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { chromium, compile, open } from './tradeIntent.fixture.js';

// 12-30 (Mikey): members spell their own username with beaten monsters and
// forge one Black card of it.
const shots = process.env.FORGE_SHOTS;
let browser;
test.before(async () => {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
});
test.after(() => browser?.close());

const L = (letter, word = null, wordLevel = null) => ({ letter, word, wordLevel });
const short = {
  username: 'Lemon78717', minLevel: 3, made: false, missing: ['O', 'N'],
  letters: [L('l', 'lament', 4), L('e', 'elegy', 5), L('m', 'mosaic', 3), L('o'), L('n')],
  blockedReason: 'Still to beat: a level 3+ monster for O, N.'
};
const ready = {
  ...short, missing: [], blockedReason: null,
  letters: [...short.letters.slice(0, 3), L('o', 'obsidian', 4), L('n', 'nocturnal', 4)]
};
const bench = async (nameSeal, width) => open(browser, await compile(), {
  width, startAt: '/trade?tab=forge', nameSeal,
  owned: { ink_dust: 5, arcane_lexicon_seal: 2 },
  recipes: [
    ['forge_wb_black_common', 'Common Word Battle Black Card', { ink_dust: 100 }],
    ['forge_name_seal', 'Name Seal', { arcane_lexicon_seal: 2 }]
  ]
});
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const width of [390, 820, 1280]) {
  test(`${width}px: missing letters show, and the forge stays closed`, async () => {
    const page = await bench(short, width);
    const recipe = page.getByRole('button', { name: /NAME SEAL/ }).last();
    await recipe.waitFor();
    assert.match(await recipe.innerText(), /3 of 5 letters/);
    await recipe.click();
    const letters = page.getByRole('list', { name: 'Your letters' }).getByRole('listitem');
    await letters.first().waitFor();
    assert.deepEqual((await letters.allInnerTexts()).map((text) => text.replace(/\s+/g, ' ')),
      ['L lament', 'E elegy', 'M mosaic', 'O ? not yet', 'N ? not yet']);
    await page.getByText('Still to beat: a level 3+ monster for O, N.').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Forge my name' }).isDisabled(), true);
    // Not for names: a word to pick, or a stamp.
    assert.equal(await page.locator('#forge-word-select').count(), 0);
    assert.ok(await fits(page));
    if (shots) { await page.waitForTimeout(700); await page.screenshot({ path: path.join(shots, `name-short-${width}.png`), fullPage: true }); }
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test(`${width}px: they agree first, then exactly their name is forged`, async () => {
    const page = await bench(ready, width);
    await page.getByRole('button', { name: /NAME SEAL/ }).last().click();
    await page.getByRole('button', { name: 'Forge my name' }).click();
    const ask = page.getByRole('alert').filter({ hasText: 'Everyone can see this card' });
    await ask.waitFor();
    assert.equal(await page.evaluate(() => window.server.forged), 0);
    if (shots) { await ask.scrollIntoViewIfNeeded(); await page.waitForTimeout(500); await page.screenshot({ path: path.join(shots, `name-agree-${width}.png`), fullPage: true }); }
    await page.getByRole('button', { name: 'Not now' }).click();
    assert.equal(await ask.count(), 0);
    await page.getByRole('button', { name: 'Forge my name' }).click();
    await page.getByRole('button', { name: 'Yes, forge it' }).click();
    await page.getByText('FORGE COMPLETE').waitFor();
    assert.equal(await page.evaluate(() => window.server.sentName), 'Lemon78717');
    await page.getByText('Name Seal', { exact: true }).first().waitFor();
    await page.getByText('This name already has its card.').waitFor();
    assert.equal(await page.evaluate(() => window.server.forged), 1);
    assert.ok(await fits(page));
    assert.deepEqual(page.errors, []);
    await page.close();
  });
}
