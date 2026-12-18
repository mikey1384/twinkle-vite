import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const TERMS_PATH = path.resolve(
  process.cwd(),
  'src/containers/Chat/Trade/helpers/terms.ts'
);
const AUCTION_PANEL_PATH = path.resolve(
  process.cwd(),
  'src/components/Satchel/AuctionHousePanel.tsx'
);
const PROFILE_SECTIONS_PATH = path.resolve(
  process.cwd(),
  'src/containers/Profile/Body/Home/profileSections.ts'
);

test('Trade terms helper wires projectShares across emptyBundle, hasTradeAssets, summarizeBundle, normalizeBundle, and tradeTermsKey', () => {
  const src = fs.readFileSync(TERMS_PATH, 'utf8');
  assert.match(src, /projectShares:\s*\[\]/);
  assert.match(src, /bundle\.projectShares\?\.length/);
  assert.match(src, /normalizeProjectSharesList/);
  assert.match(src, /project shares/);
  assert.match(src, /normalized\.projectShares \|\| \[\]/);
});

test('AuctionHousePanel exposes project_shares tab and mounts ProjectSharesAuctionTab', () => {
  const src = fs.readFileSync(AUCTION_PANEL_PATH, 'utf8');
  assert.match(src, /'project_shares'/);
  assert.match(src, /ProjectSharesAuctionTab/);
  assert.match(src, /<span>Project Shares<\/span>/);
});

test('Profile sections register projectsPortfolio shelf', () => {
  const src = fs.readFileSync(PROFILE_SECTIONS_PATH, 'utf8');
  assert.match(src, /'projectsPortfolio'/);
  assert.match(src, /projectsPortfolio:\s*'Projects I Build & Back'/);
});
