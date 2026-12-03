import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const readSrc = (rel: string) =>
  readFileSync(path.join(process.cwd(), 'src', rel), 'utf8');

test('SelectBuildsModal pins All apps / Selected tabs cleanly inside scrolling Modal body', () => {
  const modal = readSrc(
    'containers/Chat/Modals/TransactionModal/SelectBuildsModal.tsx'
  );
  // Modal body is display:flex (row, stretch); align-self:flex-start ensures
  // natural content height so sticky tabs remain pinned for the entire list.
  assert.match(modal, /align-self:\s*flex-start;/);
  assert.match(
    modal,
    /\.picker-tabs\s*\{[\s\S]*?position:\s*sticky;[\s\S]*?top:\s*0;[\s\S]*?background:\s*#fff;/
  );
  assert.match(
    modal,
    /<div className="picker-tabs">\s*<FilterBar style=\{\{\s*marginBottom:\s*0\s*\}\}>/
  );
  // Keyboard focus scrolling (Shift+Tab) must clear the sticky tabs bar.
  assert.match(
    modal,
    /\.picker-results > div > div,[\s\S]*?scroll-margin-top:\s*7\.5rem;/
  );
});

test('Build Runtime hides Sell / Give and AppTransferModal for reward-review proposal builds', () => {
  const runtime = readSrc('containers/Build/Runtime/index.tsx');
  assert.match(
    runtime,
    /!build\.isRewardReviewProposal\s*&&\s*!build\.contributionRootBuildId/
  );
  assert.match(
    runtime,
    /appTransferShown\s*&&\s*!build\.isRewardReviewProposal\s*&&\s*\(\s*<AppTransferModal/
  );
});
