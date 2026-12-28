import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { createTradePreviewPage } from './fixtures/tradePreview.js';

// Giving a whole app away: the giver picks what stays on, and the new owner
// sees it on the gift and can turn the giver's CEO role off there.
const require = createRequire(import.meta.url);
const {
  chromium
} = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const dialog = (page) => page.getByRole('dialog').last();
const button = (root, name) => root.getByRole('button', { name, exact: true });

async function withPage(viewport, run) {
  const html = await createTradePreviewPage();
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  });
  try {
    const page = await browser.newPage({ viewport });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', (route) =>
      route.request().url().startsWith('http://localhost:3002')
        ? route.fulfill({ contentType: 'text/html', body: html })
        : route.abort()
    );
    await page.goto('http://localhost:3002/?view=messages');
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

test(
  'the giver keeps open joining and stays on as CEO',
  { timeout: 120000 },
  () =>
    withPage({ width: 1280, height: 1000 }, async (page) => {
      await page.evaluate(() => {
        window.giftChoices = {
          published: true,
          openSource: true,
          openJoining: true,
          teamChat: true,
          hasTeammates: true
        };
        window.openFixture('app');
      });
      await button(page, 'Give as a gift').click();
      await page.getByPlaceholder('Search by username').fill('nova');
      await page.getByText('Nova', { exact: true }).last().click();
      await button(page, 'Continue').click();
      await button(page, 'Review gift').click();
      const review = dialog(page);
      const openJoining = review.getByRole('checkbox', {
        name: /Keep “Anyone can join” on/
      });
      const stay = review.getByRole('checkbox', { name: /Stay on the team/ });
      const ceo = review.getByRole('checkbox', { name: /Stay on as CEO/ });
      await ceo.waitFor();
      assert.equal(await openJoining.isChecked(), true);
      assert.equal(await stay.isChecked(), true);
      assert.equal(await ceo.isChecked(), false);
      await ceo.check();
      assert.equal(await stay.isDisabled(), true);
      await button(review, 'Give gift to Nova').click();
      await page.waitForFunction(() => window.posts.length === 1);
      const post = await page.evaluate(() => window.posts[0]);
      assert.equal(post.type, 'send');
      assert.deepEqual(post.giftOptions, [
        {
          buildId: 21,
          keepOpenTeam: true,
          stayOnTeam: true,
          becomeCeo: true
        }
      ]);
    })
);

test(
  'the new owner sees what is on and turns the CEO role off in one tap',
  { timeout: 120000 },
  () =>
    withPage({ width: 360, height: 800 }, async (page) => {
      await button(page, 'Gift with CEO').click();
      const chat = page.getByRole('region', { name: 'Chat message preview' });
      await chat.getByText('Nova is the CEO').waitFor();
      const text = await chat.innerText();
      for (const label of [
        'Published',
        'Open source',
        'Anyone can join',
        'Team Chat',
        'publish and merge branches into Main'
      ]) {
        assert.ok(text.includes(label), label);
      }
      const off = button(chat, 'Turn off CEO role');
      assert.ok((await off.boundingBox()).height >= 44);
      await off.click();
      await chat.getByText('Nova is still on the team.').waitFor();
      assert.equal(await off.count(), 0);
      assert.deepEqual(await page.evaluate(() => window.ceoEnds), [
        { buildId: 21, userId: 2 }
      ]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth
      );
      assert.ok(overflow <= 0, `page is ${overflow}px too wide`);
    })
);
