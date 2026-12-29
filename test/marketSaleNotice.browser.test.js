import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// 12-29 (Mikey): materials, items, wearables and shares sold without a word in
// chat, while AI cards always had a notice. They all share one notice now.
const { chromium } = createRequire(import.meta.url)('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
const shots = process.env.SALE_SHOTS;
// A folder with earlier copies of the two card notices, to compare with.
const old = process.env.SALE_OLD;

const stubs = {
  '~/contexts': 'const s = { state: { cardObj: {}, aiCardOfferNoticeStatusById: {} } }; export const useChatContext = (f) => f(s);',
  '~/components/Texts/UsernameText': "import React from 'react'; export default ({ displayedName, user }) => <b data-user={user.id}>{displayedName || user.username}</b>;",
  '~/components/CardThumb': "import React from 'react'; export default ({ card }) => <div style={{ width: 40, height: 56, background: '#8ab4f8' }}>{card.id}</div>;",
  '~/components/ErrorBoundary': 'export default ({ children }) => children;',
  'react-router-dom': 'export const useNavigate = () => (to) => { window.went = to; };'
};

let browser;
let bundle;
test.before(async () => {
  const dir = '~/containers/Chat/Message/MessageBody';
  bundle = (await build({
    stdin: {
      contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { library } from '@fortawesome/fontawesome-svg-core';
        import { faChartPie } from '@fortawesome/pro-solid-svg-icons/faChartPie';
        library.add(faChartPie);
        import { flushSync } from 'react-dom';
        import Sale from '${dir}/MarketSaleMessage';
        import Transfer from '${dir}/TransferMessage';
        import Offer from '${dir}/AICardOfferMessage';
        import { normalizeMarketSale } from '~/helpers/marketSaleNotice';
        import { ReplyCardPresentationContext as Reply } from '${dir}/ReplyCardPresentation';
        ${old ? `import OldTransfer from '${old}/TransferMessage'; import OldOffer from '${old}/AICardOfferMessage';` : 'const OldTransfer = null, OldOffer = null;'}
        const kinds = { Sale, Transfer, Offer, OldTransfer, OldOffer };
        const root = createRoot(document.getElementById('root'));
        window.show = (kind, props, inReply = false) => {
          const Notice = kinds[kind];
          if (props.sale) props.sale = normalizeMarketSale(props.sale);
          flushSync(() => root.render(<Reply.Provider value={inReply}><Notice myId={8} myUsername="mikey" partner={{ id: 7, username: 'LG_Twins' }} senderUsername="LG_Twins" onSetAICardModalCardId={(id) => { window.card = id; }} {...props} /></Reply.Provider>));
        };`,
      resolveDir: repo, loader: 'tsx'
    },
    bundle: true, write: false, format: 'iife', platform: 'browser', logLevel: 'error',
    nodePaths: [path.join(repo, 'node_modules')],
    alias: { '~': path.join(repo, 'src') },
    define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"development"' },
    plugins: [{
      name: 'stubs',
      setup(b) {
        b.onResolve({ filter: /.*/ }, ({ path: id }) => (id in stubs ? { path: id, namespace: 'stub' } : null));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, ({ path: id }) => ({ contents: stubs[id], loader: 'tsx', resolveDir: repo }));
      }
    }]
  })).outputFiles[0].text;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
});
test.after(() => browser?.close());

async function open(width) {
  const page = await browser.newPage({ viewport: { width, height: 420 } });
  // Wearable pictures are files on the site; nothing else may leave the page.
  await page.route('**/*', (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>*{box-sizing:border-box}html{font-size:10px}body{margin:0;font-family:Arial,sans-serif}</style><div id="root"></div>' });
    if (pathname.startsWith('/img/')) return route.fulfill({ path: path.join(repo, 'public', pathname) });
    return route.abort();
  });
  await page.goto('http://twinkle.test/');
  await page.addScriptTag({ content: bundle });
  return page;
}

const fossil = { kind: 'item', itemSlug: 'silent_letter_fossil', iconKey: 'silent_letter_fossil', name: 'Silent-Letter Fossil', quantity: 2, coins: 2400, buyerId: 7, sellerId: 8 };
const hat = { kind: 'item', itemSlug: 'avatar_wizard_hat', name: 'Wizard Hat', quantity: 1, coins: 1, buyerId: 8, sellerId: 7 };
const shares = { kind: 'projectShare', buildId: 2, name: 'The Adventure of a Red Square', quantity: 3, coins: 1234567, buyerId: 7, sellerId: 8 };
const text = async (page) => (await page.locator('#root').innerText()).replace(/\s+/g, ' ');

test('each side reads who bought what, and pressing it opens the thing', async () => {
  for (const width of [1000, 390, 320]) {
    const page = await open(width);
    for (const [name, sale, senderId, words, link] of [
      ['material', fossil, 7, 'LG_Twins bought 2 Silent-Letter Fossil from you for 2,400', '/trade?item=silent_letter_fossil'],
      ['wearable', hat, 7, 'LG_Twins sold Wizard Hat to you for 1 Twinkle Coin ', '/trade?item=avatar_wizard_hat'],
      ['shares', shares, 7, 'LG_Twins bought 3 shares of The Adventure of a Red Square from you for 1,234,567', '/trade?category=project_shares&project=2'],
      ['mine', hat, 8, 'You bought Wizard Hat from LG_Twins for 1 Twinkle Coin ', '/trade?item=avatar_wizard_hat']
    ]) {
      await page.evaluate((props) => window.show('Sale', props), { sale, senderId, timeStamp: 1798500000 });
      assert.ok((await text(page)).includes(words), `${await text(page)} / ${words}`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} fits ${width}`);
      await page.waitForFunction(() => [...document.images].every((i) => i.complete));
      assert.ok(await page.evaluate(() => [...document.images].every((i) => i.naturalWidth > 0)), `${name} has its picture`);
      await page.mouse.move(0, 419);
      if (shots) await page.locator('#root').screenshot({ path: path.join(shots, `${name}-${width}.png`) });
      await page.locator('[data-quote-own-click]').click({ position: { x: 5, y: 5 } });
      assert.equal(await page.evaluate(() => window.went), link);
    }
    await page.close();
  }
});

// Every word and picture: where it is, how big, and in what style.
// Splitting a sentence differently can round a word by one pixel.
function alike(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1;
  if (!a || typeof a !== 'object') return a === b;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b || {}).length && keys.every((key) => alike(a[key], b[key]));
}

function look() {
  const box = (rect) => [rect.x, rect.y, rect.width, rect.height].map(Math.round);
  const style = (el) => { const c = getComputedStyle(el); return [c.color, c.fontSize, c.fontWeight, c.fontFamily].join(); };
  const notice = document.querySelector('[data-quote-own-click]');
  const { backgroundColor, borderRadius, margin, cursor } = getComputedStyle(notice);
  return {
    text: notice.innerText,
    notice: [box(notice.getBoundingClientRect()), backgroundColor, borderRadius, margin, cursor],
    parts: [...notice.querySelectorAll('b, [style*="background"]')].map((el) => [el.textContent, box(el.getBoundingClientRect()), style(el)]),
    lines: [...notice.querySelectorAll('div')].filter((el) => !el.querySelector('div')).map((el) => [el.textContent, box(el.getBoundingClientRect()), style(el)])
  };
}

test('the card notices look the same as before they shared the layout', { skip: !old }, async () => {
  const transfer = (props) => ({ transferDetails: { card: { id: 12 }, from: 8, to: 7, timeStamp: 1798500000, ...props } });
  const offer = (status) => ({ offerDetails: { offerId: 4, cardId: 12, price: 300, offererId: 7, ownerId: 8, status }, timeStamp: 1798500000 });
  for (const width of [1000, 390]) {
    const page = await open(width);
    for (const [kind, props] of [
      ['Transfer', transfer({ askId: 1, ask: { price: 450 } })],
      ['Transfer', transfer({ offerId: 1, offer: { price: 1 } })],
      ['Transfer', transfer({})],
      ['Offer', offer('open')],
      ['Offer', offer('accepted')],
      ['Offer', offer('withdrawn')]
    ]) {
      for (const inReply of [false, true]) {
        const seen = [];
        for (const name of [`Old${kind}`, kind]) {
          await page.evaluate(([k, p, r]) => window.show(k, p, r), [name, props, inReply]);
          seen.push(await page.evaluate(look));
        }
        assert.ok(alike(seen[1], seen[0]), `${kind} ${JSON.stringify(props)} reply=${inReply} at ${width}`);
        if (shots && !inReply && props.transferDetails?.askId) await page.locator('#root').screenshot({ path: path.join(shots, `card-${width}.png`) });
      }
    }
    await page.close();
  }
});
