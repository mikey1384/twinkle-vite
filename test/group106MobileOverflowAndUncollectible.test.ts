import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function read(relPath: string) {
  return readFileSync(new URL(`../${relPath}`, import.meta.url), 'utf8');
}

test('Report 1: mobile grid tracks, flex children, and subject-with-attachment padding prevent phone text spill', () => {
  const rootContent = read('src/components/ContentListItem/RootContent.tsx');
  assert.match(rootContent, /&\.no-thumb\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\);/);
  assert.match(rootContent, /grid-template-columns:\s*minmax\(0,\s*6fr\)\s+minmax\(0,\s*3fr\);/);
  assert.match(rootContent, /grid-template-columns:\s*minmax\(0,\s*2fr\)\s+minmax\(0,\s*3fr\);/);
  assert.match(rootContent, />\s*\.description\s*\{[\s\S]*?min-width:\s*0;[\s\S]*?overflow-wrap:\s*anywhere;/);

  const mobilePreview = read(
    'src/containers/Home/Stories/FeedCard/Body/styles/mobilePreviewStyles.ts'
  );
  const attachBlock = mobilePreview.slice(
    mobilePreview.indexOf('article:not(.home-feed-card--showcase)')
  );
  assert.match(
    attachBlock,
    /\.home-feed-card__subject-main--with-attachment\s*\{[\s\S]*?padding:\s*0\.85rem\s+1rem;/
  );
  assert.doesNotMatch(
    attachBlock,
    /\.home-feed-card__subject-main--with-attachment\s*\{[\s\S]*?padding:\s*0;/
  );

  const targetTextMessage = read(
    'src/containers/Chat/Message/MessageBody/TargetMessage/TextMessage/index.tsx'
  );
  assert.match(
    targetTextMessage,
    /style=\{\{\s*width:\s*'100%',\s*minWidth:\s*0,\s*overflowWrap:\s*'anywhere'\s*\}\}/
  );

  const defaultLayout = read(
    'src/containers/Chat/Body/Collect/Vocabulary/FeedsContainer/Feed/DefaultLayout.tsx'
  );
  assert.match(defaultLayout, /grid-template-columns:\s*80px\s+minmax\(0,\s*1fr\);/);
  assert.match(defaultLayout, /grid-area:\s*content;[\s\S]*?min-width:\s*0;/);
  assert.match(defaultLayout, /@media\s*\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)/);
});

test('Report 2: Word Master private dictionary-only flow surfaces clear neutral uncollectible state', () => {
  const vocab = read('src/containers/Chat/Body/Collect/Vocabulary/index.tsx');
  assert.match(vocab, /Not collectible · Dictionary only/);
  assert.match(vocab, /privateLookup[\s\S]*?'Look up privately'/);
  assert.match(vocab, /isPrivateLookup=\{privateLookup\}/);

  const promptMessage = read(
    'src/containers/Chat/Body/Collect/Vocabulary/VocabularyWidget/PromptMessage/index.tsx'
  );
  assert.match(promptMessage, /Looking up privately\.\.\./);
  assert.match(promptMessage, /if\s*\(isPrivateDictionary\)\s*return\s*'#475569';/);

  const input = read('src/containers/Chat/Body/Collect/Vocabulary/Input.tsx');
  assert.match(input, /isPrivateLookup\?:\s*boolean;/);
  assert.match(input, /color=\{isPrivateLookup\s*\?\s*'neutral'\s*:\s*sendButtonColorKey\}/);
  assert.match(input, /shape="rounded"/);
  assert.match(input, /border-radius:\s*8px;/);

  const definition = read(
    'src/containers/Chat/Body/Collect/Vocabulary/Definition/index.tsx'
  );
  assert.match(definition, /NotCollectibleBadge/);
  assert.match(definition, /Private dictionary lookup/);

  const wordModal = read(
    'src/containers/Chat/Body/Collect/Vocabulary/WordModal/index.tsx'
  );
  assert.match(wordModal, /if\s*\(entry\.dictionaryOnly\)/);
  assert.match(wordModal, /<NotCollectibleBadge\s*\/>/);
});
