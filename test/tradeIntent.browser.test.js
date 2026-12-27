import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, compile, open as openTrade } from './tradeIntent.fixture.js';

// Trade does what the member came for: it lets them choose what to sell, never
// offers to buy back what they just sold, shows results where they can see
// them, and keeps their place.

let browser, bundle;
test.before(async () => {
  bundle = await compile();
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
});
test.after(() => browser?.close());

const widths = [1280, 390];
const tab = (page, name) => page.getByRole('tab', { name, exact: true });
const button = (page, name) => page.getByRole('button', { name });
const row = (page, name) => button(page, new RegExp(`^${name},`));
const side = (page, name) => page.getByTestId('ah-action-card').locator('nav[aria-selected=true]').filter({ hasText: new RegExp(`^${name}`) });
const receipt = (page) => page.getByTestId('ah-receipt');
async function onScreen(page, locator) {
  await locator.waitFor();
  await page.waitForTimeout(600); // smooth scroll
  const box = await locator.boundingBox();
  return box.y >= 0 && box.y + Math.min(box.height, 80) <= page.viewportSize().height;
}
function each(name, run) {
  for (const width of widths) {
    test(`${width}px: ${name}`, { timeout: 60000 }, async () => {
      const page = await run((options) => openTrade(browser, bundle, { width, ...options }), width < 861);
      assert.deepEqual(page.errors, []);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
      await page.close();
    });
  }
}

each('“Sell a material” shows what they own and lets them choose', async (open, phone) => {
  const page = await open({ startAt: '/trade?tab=my_trades' });
  await button(page, 'Sell a material').click();
  await row(page, 'Ink Dust').waitFor();
  assert.equal(await button(page, 'In My Bag').getAttribute('aria-pressed') === 'false', false);
  assert.equal(await row(page, 'Elite Prism').count(), 0, 'only what they own');
  assert.equal(await page.evaluate(() => window.search), '?tab=auction', 'nothing is opened for them');
  if (phone) assert.equal(await page.getByTestId('ah-action-card').isVisible(), false);
  await row(page, 'Silent-Letter Fossil').click();
  await side(page, 'Sell').waitFor();
  return page;
});

test('an empty bag says so and offers a way on', async () => {
  const page = await openTrade(browser, bundle, { startAt: '/trade?tab=my_trades', owned: {} });
  await button(page, 'Sell a material').click();
  await page.getByText('Nothing in your bag to sell right now.').waitFor();
  await button(page, 'Browse materials').click();
  await row(page, 'Elite Prism').waitFor();
  await page.close();
});

each('after selling the last one, Done never offers to buy it back', async (open, phone) => {
  const page = await open();
  await row(page, 'Silent-Letter Fossil').click();
  await page.getByTestId('ah-action-card').locator('nav').filter({ hasText: /^Sell/ }).click();
  await page.getByTestId('ah-action-card').getByRole('button', { name: /^(Instant )?Sell .*1,200/ }).click();
  await receipt(page).waitFor();
  await button(page, 'Done').click();
  if (phone) {
    await row(page, 'Ink Dust').waitFor();
    assert.equal(await page.getByTestId('ah-action-card').isVisible(), false);
  } else {
    await side(page, 'Sell').waitFor();
    assert.doesNotMatch(await page.getByTestId('ah-action-card').getAttribute('aria-label'), /Fossil/);
    // Still so once the new prices and counts are in.
    await page.waitForTimeout(300);
    await side(page, 'Sell').waitFor();
  }
  return page;
});

each('what the Forge made is on screen, and a second tap is not primed', async (open) => {
  const page = await open({ startAt: '/trade?tab=forge', owned: { ink_dust: 130, parchment_essence: 12, elite_prism: 6 } });
  // Opens on something they can make.
  await page.locator('.anvil-title').getByText('Bound Ink Ingot').waitFor();
  const forge = page.locator('.anvil-cta button');
  await forge.scrollIntoViewIfNeeded();
  await forge.click();
  assert.ok(await onScreen(page, page.getByText('FORGE COMPLETE')));

  await tab(page, 'My Bag').click();
  await page.getByRole('button', { name: /Elite Prism/ }).first().click();
  const amount = page.getByLabel('Quantity to disenchant');
  await amount.fill('3');
  await button(page, /^Disenchant 3/).click();
  assert.ok(await onScreen(page, page.getByText('Disenchanted 3× Elite Prism')));
  assert.equal(await amount.inputValue(), '1');
  return page;
});

each('the Forge remembers the recipe, and carries the amount', async (open) => {
  const page = await open({ startAt: '/trade?tab=forge' });
  const title = (name) => page.locator('.anvil-title').getByText(name, { exact: true });
  const choose = (name) => page.getByRole('button', { name: new RegExp(name) }).first().click();
  await title('Syntax Crystal').waitFor();
  await choose('Bound Ink Ingot');
  await title('Bound Ink Ingot').waitFor();
  // Six needed, and the cheapest ones are for sale.
  await page.locator('.slot-row-wrap', { hasText: 'Parchment Essence' }).locator('.slot-ah-btn').click();
  await page.locator('#ah-buy-qty').waitFor();
  assert.equal(await page.locator('#ah-buy-qty').inputValue(), '6');
  await page.getByTestId('ah-primary-buy-cta').click();
  await receipt(page).waitFor();
  await button(page, 'Back to recipe').click();
  await title('Bound Ink Ingot').waitFor();

  // Nobody sells this one: the buy order starts at the amount needed.
  await choose('Elite Prism');
  await title('Elite Prism').waitFor();
  await page.locator('.slot-row-wrap', { hasText: 'Syntax Crystal' }).locator('.slot-ah-btn').click();
  await page.locator('#ah-bid-qty').waitFor();
  assert.equal(await page.locator('#ah-bid-qty').inputValue(), '5');
  // By way of the tabs, too.
  await page.locator('#trade-tab-satchel').click();
  await title('Elite Prism').waitFor();
  return page;
});

each('the Auction House keeps their place, never their amounts', async (open, phone) => {
  const page = await open();
  await page.getByLabel('Search Auction House materials').fill('i');
  await button(page, 'In My Bag').click();
  await row(page, 'Ink Dust').click();
  await page.locator('#ah-instant-qty').fill('9');
  if (phone) await button(page, 'All materials').click();
  await page.locator('#trade-tab-mine').click();
  await page.getByText('Open now').waitFor();
  await page.locator('#trade-tab-auction').click();
  await row(page, 'Ink Dust').waitFor();
  assert.equal(await page.getByLabel('Search Auction House materials').inputValue(), 'i');
  assert.equal(await row(page, 'Elite Prism').count(), 0, 'still In My Bag');
  if (phone) await row(page, 'Ink Dust').click();
  await side(page, 'Sell').waitFor();
  assert.match(await page.getByTestId('ah-action-card').getAttribute('aria-label'), /Ink Dust/);
  assert.equal(await page.locator('#ah-instant-qty').inputValue(), '1');
  return page;
});

each('“See shares” opens that project, or says there are none', async (open) => {
  const page = await open({ startAt: '/trade' });
  await button(page, /See shares/).first().click();
  const lot = (price) => page.locator('.lot-row', { hasText: `${price} Coins each` });
  await lot(150).waitFor();
  assert.equal(await lot(150).getAttribute('aria-expanded'), 'true', 'its cheapest lot');
  assert.equal(await lot(90).getAttribute('aria-expanded'), 'false');
  assert.ok(await onScreen(page, lot(150)));
  await page.locator('#trade-tab-feed').click();
  await button(page, /See shares/).nth(1).click();
  await page.getByText('No shares of Paper Town for sale right now.').waitFor();
  return page;
});

test('a link to one project opens it', async () => {
  const page = await openTrade(browser, bundle, { startAt: '/trade?category=project_shares&project=11' });
  await page.locator('.lot-row[aria-expanded=true]', { hasText: 'Sky Garden' }).waitFor();
  await page.close();
});

each('“See My Trades” shows the trade just made, and where share orders are', async (open) => {
  const page = await open();
  await row(page, 'Parchment Essence').click();
  await page.getByTestId('ah-primary-buy-cta').click();
  await receipt(page).waitFor();
  await button(page, 'See My Trades').click();
  assert.ok(await onScreen(page, page.getByText('1× Parchment Essence')));
  await button(page, 'See share orders').click();
  await button(page, 'Sell my shares').waitFor();
  // On any other visit the past stays folded.
  await page.locator('#trade-tab-mine').click();
  await button(page, /^Past trades/).waitFor();
  assert.equal(await page.getByText('1× Parchment Essence').count(), 0);
  return page;
});

each('Max is the most they can pay for', async (open) => {
  const page = await open(); // 3,200 Coins: 4 at 100, then 5 at 500
  await row(page, 'Parchment Essence').click();
  await button(page, 'Max').click();
  assert.equal(await page.locator('#ah-buy-qty').inputValue(), '9');
  assert.equal(await page.getByTestId('ah-primary-buy-cta').isEnabled(), true);
  return page;
});

each('selling shares starts from a real offer, or from no price', async (open) => {
  const page = await open({ startAt: '/trade?category=project_shares' });
  await button(page, 'Sell my shares').click();
  const price = page.getByLabel('Coins per share');
  await price.waitFor();
  assert.equal(await price.inputValue(), '500');
  await page.getByText('Someone will pay 500 Coins a share right now.').waitFor();
  await button(page, 'Sky Garden').last().click();
  await page.getByText('Moon Racer').last().click();
  assert.equal(await price.inputValue(), '', 'nobody has offered, so no price is made up');
  return page;
});
