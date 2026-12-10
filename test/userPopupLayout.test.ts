import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

function readSource(relPath: string) {
  return readFileSync(path.join(repoRoot, relPath), 'utf8');
}

const popupSource = readSource('src/components/UserPopup/index.tsx');
const badgesSource = readSource('src/components/AchievementBadges.tsx');

function indexOrFail(source: string, needle: string, from = 0) {
  const index = source.indexOf(needle, from);
  assert.notEqual(index, -1, `expected to find ${needle}`);
  return index;
}

test('Option B header: username, then real name row, then title + tenure row', () => {
  const usernameAt = indexOrFail(popupSource, '{user.username}');
  const realNameRowAt = indexOrFail(
    popupSource,
    'data-popup-row="real-name"',
    usernameAt
  );
  const metadataRowAt = indexOrFail(
    popupSource,
    'data-popup-row="metadata"',
    realNameRowAt
  );
  const userTitleAt = indexOrFail(popupSource, '<UserTitle', metadataRowAt);
  const tenureAt = indexOrFail(popupSource, '<MemberTenureBadge', userTitleAt);
  const chessAt = indexOrFail(popupSource, '<ChessLevelBadge', tenureAt);

  // The real name sits alone on its own row and only renders when present.
  const realNameBlock = popupSource.slice(realNameRowAt, metadataRowAt);
  assert.match(realNameBlock, /\{appliedRealName\}/);
  assert.match(
    popupSource.slice(usernameAt, realNameRowAt),
    /\{appliedRealName \? \(/
  );
  assert.doesNotMatch(realNameBlock, /<UserTitle|<MemberTenureBadge/);

  // It never trails inline after the badges any more.
  const metadataBlock = popupSource.slice(metadataRowAt, chessAt);
  assert.doesNotMatch(metadataBlock, /\{appliedRealName\}/);
  assert.match(metadataBlock, /display: flex;/);
  assert.match(metadataBlock, /align-items: center;/);
  assert.match(metadataBlock, /flex-wrap: wrap;/);
  assert.match(metadataBlock, /gap: 0\.45rem;/);
  assert.match(metadataBlock, /variant="popup"/);

  // The text column is top-aligned next to the avatar.
  const identityRow = popupSource.slice(
    popupSource.lastIndexOf('<ProfilePic', usernameAt) - 900,
    usernameAt
  );
  assert.match(identityRow, /alignItems: 'flex-start'/);

  // Username history click is preserved.
  assert.match(popupSource, /hasUsernameChanged && setUsernameHistoryShown\(true\)/);
});

test('Top strip polish: rounded card, roomier strip, framed badge tiles', () => {
  assert.match(popupSource, /borderRadius: '10px',\s*overflow: 'hidden'/);
  assert.match(
    popupSource,
    /minHeight: platinum\.photoUrl \? '5\.5rem' : '4\.2rem'/
  );
  assert.match(popupSource, /padding: '0\.7rem 1rem'/);
  assert.match(popupSource, /<AchievementBadges\s+framed\s/);

  assert.match(badgesSource, /framed = false/);
  assert.match(badgesSource, /border-radius: 6px;/);
  assert.match(
    badgesSource,
    /border: 1px solid rgba\(255, 255, 255, 0\.32\);/
  );
  assert.match(badgesSource, /overflow: hidden;/);
});

test('Framed badge tiles stay scoped to UserPopup', () => {
  for (const relPath of [
    'src/components/ProfilePanel/Content.tsx',
    'src/containers/Management/Modals/AwardUserAchievementModal.tsx',
    'src/containers/Profile/Cover.tsx'
  ]) {
    const source = readSource(relPath);
    const at = indexOrFail(source, '<AchievementBadges');
    const tag = source.slice(at, source.indexOf('/>', at));
    assert.doesNotMatch(tag, /\bframed\b/, `${relPath} should stay unframed`);
  }
});
