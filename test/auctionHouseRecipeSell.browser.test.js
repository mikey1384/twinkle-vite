import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import { build } from 'esbuild';

// The Auction House materials panel rendered for real against an in-page fake
// server: "✓ Completes this recipe!" follows the buy quantity live, "Buy N to
// complete" buys exactly the missing amount, the recipe popover opens on hover
// and tap and closes on Escape / outside click, the Sell tab lists in one step
// with caret-safe price typing and a 100% payout (0% fee), owned counts come
// back from the server, and the panel fits a 390×844 phone.
// AH_RECIPE_SHOTS=<dir> saves screenshots.

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
const HEADLESS_SHELL = '/Users/mikey/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell';

const contexts = `
const server = window.__ahServer;
function recipeUses(slug){return server.recipes.filter(r=>r.ingredients.some(i=>i.itemSlug===slug)).map(r=>({recipeSlug:r.slug,recipeName:r.name,category:r.category,rarity:r.rarity,outputType:r.outputType,requiredQty:r.ingredients.find(i=>i.itemSlug===slug).quantity}));}
function commodities(){
  return server.items.map(it=>{
    const levels=(server.listings[it.itemSlug]||[]).filter(l=>l.qty>0).map(l=>({unitPriceCoins:l.price,quantity:l.qty,listingCount:1}));
    const mine=server.myListed[it.itemSlug]||0;
    return {...it,flavorText:it.name+' flavor.',lowestUnitPrice:levels[0]?.unitPriceCoins??null,totalAvailable:levels.reduce((s,l)=>s+l.quantity,0),priceLevels:levels,marketLowestUnitPrice:levels[0]?.unitPriceCoins??null,marketTotalAvailable:levels.reduce((s,l)=>s+l.quantity,0)+mine,myListedQuantity:mine,myAvailableQuantity:server.inventory[it.itemSlug]||0,usedInRecipes:recipeUses(it.itemSlug),dropSources:[{key:'word_battle',label:'Word Battles',detail:'Lv1 8% · Lv2 16%'}],disenchantIntoSlug:'ink_dust',disenchantIntoName:'Ink Dust',disenchantQty:6};
  });
}
const app={
  user:{actions:{onSetUserState:({newState})=>{window.__coins=newState.twinkleCoins;}}},
  requestHelpers:{
    loadAuctionHouseCommodities:async()=>({commodities:commodities(),recipes:server.recipes,feeRatePercent:0,listingDurationHours:48,updatedAt:1}),
    buyAuctionHouseCommodity:async(args)=>{
      window.buyCalls.push(args);
      let left=args.quantity,total=0;
      for(const l of server.listings[args.itemSlug]){const take=Math.min(left,l.qty);l.qty-=take;left-=take;total+=take*l.price;}
      if(total>args.maxTotalCoins) throw new Error('PRICE_CHANGED');
      server.inventory[args.itemSlug]=(server.inventory[args.itemSlug]||0)+args.quantity;
      server.coins-=total;
      return {coins:server.coins,quantityBought:args.quantity,itemName:server.items.find(i=>i.itemSlug===args.itemSlug).name,totalCoinsPaid:total};
    },
    listAuctionHouseItem:async(args)=>{
      window.listCalls.push(args);
      server.inventory[args.itemSlug]-=args.quantity;
      server.myListed[args.itemSlug]=(server.myListed[args.itemSlug]||0)+args.quantity;
      return {listing:{quantityTotal:args.quantity,itemName:server.items.find(i=>i.itemSlug===args.itemSlug).name,unitPriceCoins:args.unitPriceCoins}};
    },
    loadMyAuctionHouseActivity:async()=>({activeListings:[],pastListings:[],recentTrades:[],reclaimedItems:[],buyOrders:[]}),
    loadMarketPriceHistory:async()=>null,
    loadListedAICards:async()=>({cards:[],loadMoreShown:false})
  }
};
export const useAppContext=fn=>fn(app);
export const useKeyContext=fn=>fn({myState:{userId:7,username:'kid',twinkleCoins:window.__coins??5000,profileTheme:'logoBlue'}});
export const useChatContext=fn=>fn({state:{cardObj:{}},actions:{}});
export const useViewContext=fn=>fn({state:{}});
export const useNotiContext=fn=>fn({state:{todayStats:{}},actions:{}});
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
`;

const fixture = `
import React, { useCallback, useState } from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {library} from '@fortawesome/fontawesome-svg-core';
import {faHammer,faCoins,faTag,faSpinner,faCheck,faCircleCheck,faExclamationTriangle,faExclamationCircle,faSync,faCubes,faArrowsRotate,faBolt,faChartLine,faChevronDown,faChevronLeft,faChevronUp,faHandshake} from '@fortawesome/pro-solid-svg-icons';
import AuctionHousePanel from './src/components/Satchel/AuctionHousePanel';
library.add(faHammer,faCoins,faTag,faSpinner,faCheck,faCircleCheck,faExclamationTriangle,faExclamationCircle,faSync,faCubes,faArrowsRotate,faBolt,faChartLine,faChevronDown,faChevronLeft,faChevronUp,faHandshake);
const server=window.__ahServer;
function satchel(){return Object.entries(server.inventory).filter(([,q])=>q>0).map(([itemSlug,q])=>({itemSlug,availableQuantity:q,quantity:q,tradable:true}));}
function Harness(){
  const [items,setItems]=useState(satchel());
  const onMutated=useCallback(async()=>{setItems(satchel());},[]);
  return <AuctionHousePanel category="materials" onChangeCategory={()=>{}} satchelItems={items}
    onMutated={onMutated} onOpenMyTrades={()=>{}} onInspectCard={()=>{}} onNavigateExternal={()=>{}} />;
}
createRoot(document.getElementById('root')).render(<MemoryRouter><Harness/></MemoryRouter>);
`;

function serverState() {
  const ing = (itemSlug, name, rarity, quantity) => ({ itemSlug, name, rarity, iconKey: itemSlug, quantity });
  const recipe = (slug, name, rarity, sortOrder, ingredients) => ({
    slug, name, category: 'black_ai_card', rarity, outputType: 'word_battle_black_card',
    outputItemSlug: null, description: '', sortOrder, ingredients
  });
  return {
    coins: 5000,
    items: [
      { itemSlug: 'root_word_amber', name: 'Root-Word Amber', category: 'shard', rarity: 'uncommon', iconKey: 'root_word_amber' },
      { itemSlug: 'arcane_lexicon_seal', name: 'Arcane Lexicon Seal', category: 'catalyst', rarity: 'rare', iconKey: 'arcane_lexicon_seal' },
      { itemSlug: 'boss_lexicon_core', name: 'Boss Lexicon Core', category: 'core', rarity: 'epic', iconKey: 'boss_lexicon_core' }
    ],
    inventory: {
      bound_ink_ingot: 2, silent_letter_fossil: 15, arcane_lexicon_seal: 4,
      mythic_vowel_shard: 8, syntax_crystal: 4, rare_spark: 2
    },
    listings: {
      root_word_amber: [{ price: 50, qty: 1 }, { price: 52, qty: 5 }, { price: 55, qty: 8 }],
      arcane_lexicon_seal: [{ price: 180, qty: 1 }, { price: 185, qty: 3 }, { price: 199, qty: 2 }],
      boss_lexicon_core: []
    },
    myListed: {},
    recipes: [
      recipe('forge_wb_black_superior', 'Superior Word Battle Black Card', 'uncommon', 20, [
        ing('bound_ink_ingot', 'Bound Ink Ingot', 'uncommon', 2),
        ing('silent_letter_fossil', 'Silent-Letter Fossil', 'uncommon', 15),
        ing('root_word_amber', 'Root-Word Amber', 'uncommon', 12)
      ]),
      recipe('forge_wb_black_rare', 'Rare Word Battle Black Card', 'rare', 30, [
        ing('arcane_lexicon_seal', 'Arcane Lexicon Seal', 'rare', 2),
        ing('mythic_vowel_shard', 'Mythic Vowel Shard', 'rare', 8),
        ing('syntax_crystal', 'Syntax Crystal', 'rare', 6),
        ing('rare_spark', 'Rare Spark', 'rare', 2)
      ]),
      recipe('forge_wb_black_elite', 'Elite Word Battle Black Card', 'epic', 40, [
        ing('arcane_lexicon_seal', 'Arcane Lexicon Seal', 'rare', 6),
        ing('boss_lexicon_core', 'Boss Lexicon Core', 'epic', 25)
      ])
    ]
  };
}

async function compileFixture() {
  return build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true, write: false, format: 'iife', platform: 'browser',
    jsx: 'transform',
    alias: {
      'react-sanitized-html': path.join(repo, 'src/shims/react-sanitized-html.tsx')
    },
    loader: { '.gif': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.ttf': 'dataurl', '.mp3': 'dataurl' },
    define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{}' },
    plugins: [{
      name: 'auction-house-fixture',
      setup(builder) {
        const stubs = {
          '~/contexts': contexts,
          '~/theme/hooks/useRoleColor': 'export function useRoleColor(){return {color:"#418ceb",colorKey:"logoBlue",themeName:"logoBlue",getColor:()=>"#418ceb"}}',
          '~/components/AICard': 'export default function AICard(){return null}',
          '~/helpers/analytics': 'export const trackEvent = (name, params) => window.measurements.push([name, params]);'
        };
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

async function openPage(browser, bundle, width, height, errors) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(4000);
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => route.abort());
  await page.setContent('<div id="root"></div><div id="outer-layer"></div>');
  await page.addStyleTag({ content: '*{box-sizing:border-box}html{font-size:10px;--px: 1px}body{margin:0;padding:12px;background:#f5f7fa;font-family:-apple-system,Segoe UI,Arial,sans-serif}' });
  await page.evaluate(state => {
    window.__ahServer = state;
    window.measurements = [];
    window.buyCalls = [];
    window.listCalls = [];
  }, serverState());
  await page.addScriptTag({ content: bundle });
  await page.getByRole('button', { name: /^Root-Word Amber(,|$)/ }).waitFor();
  return page;
}

test('Auction House: live recipe completion, buy-to-complete, recipe popover, 1-step inline sell at 0% fee, phone layout', { timeout: 90000 }, async () => {
  const result = await compileFixture();
  const bundle = result.outputFiles[0].text;
  const shots = process.env.AH_RECIPE_SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });
  const errors = [];
  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      timeout: 10000,
      ...(existsSync(HEADLESS_SHELL) ? { executablePath: HEADLESS_SHELL } : {})
    });
    const page = await openPage(browser, bundle, 1280, 1000, errors);
    const completes = page.getByText('✓ Completes this recipe!');

    // 1. Buy tab: the badge follows the quantity live.
    await page.getByRole('button', { name: /^Root-Word Amber(,|$)/ }).click();
    await page.getByRole('button', { name: /^What it makes/ }).click();
    const buyQty = page.locator('#ah-buy-qty');
    await buyQty.fill('11');
    await page.getByText('vs. your bag + 11 bought').waitFor();
    assert.equal(await completes.count(), 0, 'not complete at 11');
    await page.getByRole('button', { name: 'Increase buy quantity' }).click();
    await page.getByText('vs. your bag + 12 bought').waitFor();
    await completes.waitFor();
    if (shots) await page.screenshot({ path: path.join(shots, '01-buy-completes.png'), fullPage: true });
    await page.getByRole('button', { name: 'Decrease buy quantity' }).click();
    await page.waitForFunction(() => !document.body.innerText.includes('✓ Completes this recipe!'));

    // 2. "Buy 12 to complete" buys exactly the missing amount at the quoted total.
    await buyQty.fill('1');
    const buyToComplete = page.getByRole('button', { name: /Buy 12 to complete · 640 Coins/ });
    await buyToComplete.click();
    await page.getByText('Bought 12× Root-Word Amber for 640 Coins!').waitFor();
    assert.deepEqual(
      await page.evaluate(() => window.buyCalls.map(c => [c.itemSlug, c.quantity, c.maxTotalCoins])),
      [['root_word_amber', 12, 640]]
    );
    await page.getByText('Ready to forge').first().waitFor();

    // 3. Recipe popover: hover opens it, Escape closes it; tap toggles it and an
    //    outside click closes it, without changing the selected row.
    const sealChip = page.getByRole('button', { name: /Arcane Lexicon Seal crafts 2 recipes/ });
    await sealChip.hover();
    const popover = page.getByRole('dialog', { name: 'About Arcane Lexicon Seal' });
    await popover.waitFor();
    assert.ok((await popover.innerText()).includes('Rare Word Battle Black Card'));
    assert.ok((await popover.innerText()).includes('Found in'));
    const popBox = await popover.boundingBox();
    assert.ok(popBox.x >= 0 && popBox.x + popBox.width <= 1280 && popBox.y >= 0 && popBox.y + popBox.height <= 1000, 'popover inside the viewport');
    if (shots) await page.screenshot({ path: path.join(shots, '03-popover.png'), fullPage: false });
    await page.keyboard.press('Escape');
    await popover.waitFor({ state: 'detached' });
    await page.mouse.move(5, 5);
    await sealChip.click();
    await popover.waitFor();
    await page.mouse.click(1270, 990);
    await popover.waitFor({ state: 'detached' });
    assert.equal(await page.getByRole('button', { name: /^Root-Word Amber(,|$)/ }).getAttribute('aria-pressed'), 'true');

    // 4. Unowned material: Sell is shown but disabled.
    await page.getByRole('button', { name: /^Boss Lexicon Core(,|$)/ }).click();
    const sellTab = page.getByRole('tab', { name: /Sell/ });
    assert.equal(await sellTab.getAttribute('aria-disabled'), 'true');
    assert.ok((await sellTab.innerText()).includes('none owned'));

    // 5. Inline 1-step sell with undercut prefill, recipe-keep warning, 100% payout.
    await page.getByRole('button', { name: /^Arcane Lexicon Seal(,|$)/ }).click();
    await sellTab.click();
    const price = page.locator('#ah-sell-price');
    assert.equal(await price.inputValue(), '179');
    await page.getByRole('button', { name: 'Undercut (179)' }).waitFor();
    await page.getByRole('button', { name: 'Match lowest (180)' }).waitFor();
    await page.getByRole('button', { name: 'Increase sell quantity' }).click();
    await page.getByRole('button', { name: 'Increase sell quantity' }).click();
    await page.getByText('You’d keep 1 — Rare Word Battle Black Card needs 2').waitFor();
    await page.getByText('537 Coins').waitFor();
    const panelText = await page.locator('form[aria-label="Sell Arcane Lexicon Seal"]').innerText();
    assert.ok(!/fee/i.test(panelText), 'no fee line at 0%');

    // Caret-safe typing: digits stay in order and a mid-string insert lands at the caret.
    await price.click();
    await price.fill('');
    await price.pressSequentially('1234');
    assert.equal(await price.inputValue(), '1234');
    await price.press('Home');
    await price.pressSequentially('9');
    assert.equal(await price.inputValue(), '91234');
    await price.pressSequentially('x');
    assert.equal(await price.inputValue(), '91234', 'non-digits are dropped');
    await page.getByRole('button', { name: 'Undercut (179)' }).click();
    assert.equal(await price.inputValue(), '179');
    if (shots) await page.screenshot({ path: path.join(shots, '02-inline-sell.png'), fullPage: true });

    await page.getByRole('button', { name: 'List 3× for 179 Coins / ea' }).click();
    await page.getByText('Listed 3× Arcane Lexicon Seal at 179 Coins each for 48h.').waitFor();
    assert.deepEqual(
      await page.evaluate(() => window.listCalls.map(c => [c.itemSlug, c.quantity, c.unitPriceCoins])),
      [['arcane_lexicon_seal', 3, 179]]
    );
    assert.deepEqual(await page.evaluate(() => window.measurements), [
      ['trade_action', { action: 'buy' }],
      ['trade_action', { action: 'list' }]
    ]);
    // Owned count is the server's answer after the listing.
    await page.locator('.owned-pill', { hasText: 'You own 1' }).waitFor();
    assert.ok((await page.getByRole('tab', { name: /Sell/ }).innerText()).includes('You own 1'));
    if (shots) await page.screenshot({ path: path.join(shots, '02b-after-list.png'), fullPage: true });
    assert.ok(!/5% fee|trade fee/i.test(await page.locator('#root').innerText()));
    await page.close();

    // 6. Phone 390×844: no horizontal overflow, the List button fits.
    const phone = await openPage(browser, bundle, 390, 844, errors);
    await phone.getByRole('button', { name: /^Arcane Lexicon Seal(,|$)/ }).click();
    await phone.getByRole('tab', { name: /Sell/ }).click();
    const listBtn = phone.getByRole('button', { name: /^List 1× for 179 Coins/ });
    await listBtn.scrollIntoViewIfNeeded();
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no horizontal scroll at 390px');
    const btnBox = await listBtn.boundingBox();
    assert.ok(btnBox.x >= 0 && btnBox.x + btnBox.width <= 390, 'List button fits the phone width');
    const priceBox = await phone.locator('#ah-sell-price').boundingBox();
    assert.ok(priceBox.x + priceBox.width <= 390, 'price input fits');
    if (shots) {
      await phone.locator('form[aria-label="Sell Arcane Lexicon Seal"]').scrollIntoViewIfNeeded();
      await phone.screenshot({ path: path.join(shots, '04-mobile-390-sell.png'), fullPage: true });
    }
    await phone.close();

    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
  }
});
