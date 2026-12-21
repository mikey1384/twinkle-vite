import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { unified } from 'unified';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import {
  AI_CARD_GROUP_ATTR,
  MAX_AI_CARD_GROUP_SIZE,
  extractSingleAICardId,
  parseAICardGroupIds
} from '../src/helpers/aiCardEmbedHelpers';
import { prepareMarkdownText } from '../src/components/Texts/RichText/Markdown/helpers';
import rehypeGroupAICards from '../src/components/Texts/RichText/Markdown/helpers/rehypeGroupAICards';

function renderMarkdownWithGrouping(
  markdown: string,
  { isAIMessage = false }: { isAIMessage?: boolean } = {}
) {
  const prepared = prepareMarkdownText(markdown, { isAIMessage });
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeGroupAICards)
    .use(rehypeStringify)
    .processSync(prepared)
    .toString();
}

test('extractSingleAICardId recognizes valid single AI card URLs and rejects search filters or external URLs', () => {
  assert.equal(
    extractSingleAICardId('https://www.twin-kle.com/ai-cards/?cardId=83620'),
    83620
  );
  assert.equal(
    extractSingleAICardId('https://twin-kle.com/ai-cards?cardId=83628'),
    83628
  );
  assert.equal(
    extractSingleAICardId('https://twinkle.network/chat/ai-cards/?cardId=83627'),
    83627
  );
  assert.equal(
    extractSingleAICardId('http://localhost:3000/chat/ai-cards?cardId=42'),
    42
  );
  assert.equal(
    extractSingleAICardId('www.twin-kle.com/ai-cards/?cardId=99'),
    99
  );
  assert.equal(
    extractSingleAICardId('https://www.twin-kle.com/ai\\-cards/?cardId\\=105'),
    105
  );

  // Multi-card search-filter URLs and non-card URLs must return null.
  assert.equal(
    extractSingleAICardId('https://www.twin-kle.com/ai-cards/?color=gold'),
    null
  );
  assert.equal(
    extractSingleAICardId(
      'https://www.twin-kle.com/ai-cards/?search[color]=gold'
    ),
    null
  );
  assert.equal(
    extractSingleAICardId(
      'https://www.twin-kle.com/chat/ai-cards/?search[engine]=DALL-E%203'
    ),
    null
  );
  assert.equal(
    extractSingleAICardId(
      'https://www.twin-kle.com/ai-cards/?cardId=83620&search[color]=gold'
    ),
    null
  );
  assert.equal(
    extractSingleAICardId('https://example.com/ai-cards/?cardId=83620'),
    null
  );
  assert.equal(
    extractSingleAICardId('https://www.twin-kle.com/subjects/123?cardId=83620'),
    null
  );
  assert.equal(
    extractSingleAICardId('https://www.twin-kle.com/ai-cards/?cardId=0'),
    null
  );
  assert.equal(
    extractSingleAICardId('https://www.twin-kle.com/ai-cards/?cardId=-5'),
    null
  );
  assert.equal(
    extractSingleAICardId('https://www.twin-kle.com/ai-cards/?cardId=12.5'),
    null
  );
  assert.equal(
    extractSingleAICardId(
      'https://www.twin-kle.com/ai-cards/?cardId=99999999999999999999999'
    ),
    null
  );
  assert.equal(extractSingleAICardId('/ai-cards/?cardId=83620'), null);
});

test('parseAICardGroupIds validates positive integers, preserves duplicates, and caps at MAX_AI_CARD_GROUP_SIZE', () => {
  assert.deepEqual(parseAICardGroupIds('83620,83628,83627'), [
    83620, 83628, 83627
  ]);
  assert.deepEqual(parseAICardGroupIds('83620, 83620, invalid, -1, 0, 99'), [
    83620, 83620, 99
  ]);
  assert.deepEqual(parseAICardGroupIds(''), []);
  assert.deepEqual(parseAICardGroupIds(null), []);

  const manyIds = Array.from({ length: 70 }, (_, i) => i + 1).join(',');
  const parsed = parseAICardGroupIds(manyIds);
  assert.equal(parsed.length, MAX_AI_CARD_GROUP_SIZE);
  assert.equal(parsed[0], 1);
  assert.equal(parsed[parsed.length - 1], MAX_AI_CARD_GROUP_SIZE);
});

test('rehypeGroupAICards groups 3 single-newline AI cards into one data-ai-card-group div', () => {
  const md = [
    '![](https://www.twin-kle.com/ai-cards/?cardId=83620)',
    '![](https://www.twin-kle.com/ai-cards/?cardId=83628)',
    '![](https://www.twin-kle.com/ai-cards/?cardId=83627)'
  ].join('\n');

  const html = renderMarkdownWithGrouping(md, { isAIMessage: false });
  assert.equal(
    html,
    `<div ${AI_CARD_GROUP_ATTR}="83620,83628,83627"></div>`
  );
});

test('rehypeGroupAICards groups 3 blank-line AI cards on both non-AI (&nbsp;) and isAIMessage paths', () => {
  const md = [
    '![](https://www.twin-kle.com/ai-cards/?cardId=83620)',
    '',
    '![](https://www.twin-kle.com/ai-cards/?cardId=83628)',
    '',
    '![](https://www.twin-kle.com/ai-cards/?cardId=83627)'
  ].join('\n');

  const nonAiHtml = renderMarkdownWithGrouping(md, { isAIMessage: false });
  assert.equal(
    nonAiHtml,
    `<div ${AI_CARD_GROUP_ATTR}="83620,83628,83627"></div>`
  );

  const aiHtml = renderMarkdownWithGrouping(md, { isAIMessage: true });
  assert.equal(
    aiHtml,
    `<div ${AI_CARD_GROUP_ATTR}="83620,83628,83627"></div>`
  );
});

test('rehypeGroupAICards merges mixed inline group + standalone sibling card block across blank lines', () => {
  const md = [
    '![](https://www.twin-kle.com/ai-cards/?cardId=83620)',
    '![](https://www.twin-kle.com/ai-cards/?cardId=83628)',
    '',
    '![](https://www.twin-kle.com/ai-cards/?cardId=83627)'
  ].join('\n');

  const aiHtml = renderMarkdownWithGrouping(md, { isAIMessage: true });
  assert.equal(
    aiHtml,
    `<div ${AI_CARD_GROUP_ATTR}="83620,83628,83627"></div>`
  );
});

test('rehypeGroupAICards preserves surrounding prose as valid sibling paragraphs', () => {
  const md = [
    'Check out these three cards!',
    '![](https://www.twin-kle.com/ai-cards/?cardId=83620)',
    '![](https://www.twin-kle.com/ai-cards/?cardId=83628)',
    '![](https://www.twin-kle.com/ai-cards/?cardId=83627)',
    'Which one is your favorite?'
  ].join('\n');

  const html = renderMarkdownWithGrouping(md, { isAIMessage: false });
  assert.equal(
    html,
    `<p>Check out these three cards!</p><div ${AI_CARD_GROUP_ATTR}="83620,83628,83627"></div><p>Which one is your favorite?</p>`
  );
  assert.doesNotMatch(html, /<p>[^<]*<div/);
});

test('rehypeGroupAICards groups cards inside blockquotes and list items', () => {
  const blockquoteMd = [
    '> ![](https://www.twin-kle.com/ai-cards/?cardId=101)',
    '> ![](https://www.twin-kle.com/ai-cards/?cardId=102)'
  ].join('\n');
  const blockquoteHtml = renderMarkdownWithGrouping(blockquoteMd, {
    isAIMessage: true
  });
  assert.match(
    blockquoteHtml,
    /<blockquote>[\s\S]*<div data-ai-card-group="101,102"><\/div>[\s\S]*<\/blockquote>/
  );

  const listMd = [
    '- ![](https://www.twin-kle.com/ai-cards/?cardId=201)',
    '  ![](https://www.twin-kle.com/ai-cards/?cardId=202)'
  ].join('\n');
  const listHtml = renderMarkdownWithGrouping(listMd, { isAIMessage: true });
  assert.match(
    listHtml,
    /<li><div data-ai-card-group="201,202"><\/div><\/li>/
  );
});

test('rehypeGroupAICards leaves single isolated AI cards untouched', () => {
  const md = '![](https://www.twin-kle.com/ai-cards/?cardId=83620)';
  const html = renderMarkdownWithGrouping(md, { isAIMessage: false });
  assert.doesNotMatch(html, /data-ai-card-group/);
  assert.match(
    html,
    /<p><img src="https:\/\/www\.twin-kle\.com\/ai-cards\/\?cardId=83620" alt=""><\/p>/
  );

  const withProse = [
    'Single card:',
    '![](https://www.twin-kle.com/ai-cards/?cardId=83620)',
    'Still full size!'
  ].join('\n');
  const withProseHtml = renderMarkdownWithGrouping(withProse, {
    isAIMessage: false
  });
  assert.doesNotMatch(withProseHtml, /data-ai-card-group/);
  assert.match(withProseHtml, /<img src="https:\/\/www\.twin-kle\.com\/ai-cards\/\?cardId=83620"/);
});

test('rehypeGroupAICards leaves non-card images and search-filter AI card embeds untouched', () => {
  const md = [
    '![](https://www.twin-kle.com/ai-cards/?color=gold)',
    '![](https://www.twin-kle.com/ai-cards/?search[color]=gold)',
    '![](https://example.com/photo.png)'
  ].join('\n');

  const html = renderMarkdownWithGrouping(md, { isAIMessage: false });
  assert.doesNotMatch(html, /data-ai-card-group/);
  assert.equal((html.match(/<img /g) || []).length, 3);
});

test('rehypeGroupAICards preserves duplicate pasted card IDs and bounds very large groups', () => {
  const dupMd = [
    '![](https://www.twin-kle.com/ai-cards/?cardId=83620)',
    '![](https://www.twin-kle.com/ai-cards/?cardId=83620)',
    '![](https://www.twin-kle.com/ai-cards/?cardId=83628)'
  ].join('\n');
  const dupHtml = renderMarkdownWithGrouping(dupMd, { isAIMessage: false });
  assert.equal(dupHtml, `<div ${AI_CARD_GROUP_ATTR}="83620,83620,83628"></div>`);

  const fiftyTwoMd = Array.from(
    { length: 52 },
    (_, i) => `![](https://www.twin-kle.com/ai-cards/?cardId=${i + 1})`
  ).join('\n');
  const fiftyTwoHtml = renderMarkdownWithGrouping(fiftyTwoMd, {
    isAIMessage: true
  });
  const groupMatches = [...fiftyTwoHtml.matchAll(/data-ai-card-group="([^"]+)"/g)];
  assert.equal(groupMatches.length, 2);
  assert.equal(groupMatches[0][1].split(',').length, MAX_AI_CARD_GROUP_SIZE);
  assert.equal(groupMatches[1][1].split(',').length, 2);
});

test('rehypeGroupAICards uses balanced-tail chunking (49 + 2) for 51 inline cards and 25 + 26 merged blocks without dropping cards', () => {
  const expected51 = Array.from({ length: 51 }, (_, i) => i + 1);

  // 51 inline cards in a single paragraph
  const inline51Md = expected51
    .map((id) => `![](https://www.twin-kle.com/ai-cards/?cardId=${id})`)
    .join('\n');
  const inline51Html = renderMarkdownWithGrouping(inline51Md, {
    isAIMessage: true
  });
  const inlineMatches = [
    ...inline51Html.matchAll(/data-ai-card-group="([^"]+)"/g)
  ];
  assert.equal(inlineMatches.length, 2);
  const inlineChunk1 = inlineMatches[0][1].split(',').map(Number);
  const inlineChunk2 = inlineMatches[1][1].split(',').map(Number);
  assert.equal(inlineChunk1.length, MAX_AI_CARD_GROUP_SIZE - 1);
  assert.equal(inlineChunk2.length, 2);
  assert.deepEqual([...inlineChunk1, ...inlineChunk2], expected51);

  // 25 + blank line + 26 across two sibling blocks (isAIMessage path)
  const block51Md = [
    ...expected51
      .slice(0, 25)
      .map((id) => `![](https://www.twin-kle.com/ai-cards/?cardId=${id})`),
    '',
    ...expected51
      .slice(25)
      .map((id) => `![](https://www.twin-kle.com/ai-cards/?cardId=${id})`)
  ].join('\n');
  const block51Html = renderMarkdownWithGrouping(block51Md, {
    isAIMessage: true
  });
  const blockMatches = [
    ...block51Html.matchAll(/data-ai-card-group="([^"]+)"/g)
  ];
  assert.equal(blockMatches.length, 2);
  const blockChunk1 = blockMatches[0][1].split(',').map(Number);
  const blockChunk2 = blockMatches[1][1].split(',').map(Number);
  assert.equal(blockChunk1.length, MAX_AI_CARD_GROUP_SIZE - 1);
  assert.equal(blockChunk2.length, 2);
  assert.deepEqual([...blockChunk1, ...blockChunk2], expected51);

  // 101 cards across blocks -> 50 + 49 + 2
  const expected101 = Array.from({ length: 101 }, (_, i) => i + 1);
  const block101Md = [
    ...expected101
      .slice(0, 50)
      .map((id) => `![](https://www.twin-kle.com/ai-cards/?cardId=${id})`),
    '',
    ...expected101
      .slice(50)
      .map((id) => `![](https://www.twin-kle.com/ai-cards/?cardId=${id})`)
  ].join('\n');
  const block101Html = renderMarkdownWithGrouping(block101Md, {
    isAIMessage: true
  });
  const block101Matches = [
    ...block101Html.matchAll(/data-ai-card-group="([^"]+)"/g)
  ];
  assert.equal(block101Matches.length, 3);
  const chunkSizes = block101Matches.map((m) => m[1].split(',').length);
  assert.deepEqual(chunkSizes, [50, 49, 2]);
  assert.deepEqual(
    block101Matches.flatMap((m) => m[1].split(',').map(Number)),
    expected101
  );
});

test('RichText Show more uses accentTint compact by default while preserving isStatusMsg and caller overrides', () => {
  const richTextSource = readFileSync(
    new URL('../src/components/Texts/RichText/index.tsx', import.meta.url),
    'utf8'
  );

  assert.match(richTextSource, /margin-top:\s*0\.55rem;/);
  assert.match(richTextSource, /showMoreButtonVariant\s*=\s*'accentTint'/);
  assert.match(
    richTextSource,
    /isStatusMsg\s*\?\s*getTactileActionClass\(\{\s*variant:\s*'subtle'\s*\}\)\s*:\s*getTactileActionClass\(\{\s*variant:\s*showMoreButtonVariant,\s*size:\s*'compact'\s*\}\)/
  );
  assert.match(
    richTextSource,
    /\.\.\.\(showMoreButtonStyle \|\| \{\}\),\s*\.\.\.\(readMoreColor \? \{ color: readMoreColor \} : \{\}\)/
  );
});

test('CardStrip uses duplicate-safe keys and CardThumb guards null loadedCard against state overwrite and loops', () => {
  const cardStripSource = readFileSync(
    new URL(
      '../src/components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent/AICardComponent/CardStrip.tsx',
      import.meta.url
    ),
    'utf8'
  );
  const cardThumbSource = readFileSync(
    new URL('../src/components/CardThumb/index.tsx', import.meta.url),
    'utf8'
  );
  const markdownSource = readFileSync(
    new URL(
      '../src/components/Texts/RichText/Markdown/index.tsx',
      import.meta.url
    ),
    'utf8'
  );

  assert.match(cardStripSource, /key=\{`\$\{cardId\}-\$\{index\}`\}/);
  assert.match(cardThumbSource, /if \(loadedCard\) \{\s*onUpdateAICard\(/);
  assert.match(cardThumbSource, /setCardNotFound\(true\)/);
  assert.match(
    cardThumbSource,
    /useEffect\(\(\) => \{\s*setCardNotFound\(false\);\s*setLoading\(false\);\s*\}, \[cardId\]\);/
  );
  assert.match(
    cardThumbSource,
    /if \(card\?\.quality \|\| cardState\?\.quality\) \{\s*setLoading\(false\);\s*return;\s*\}/
  );
  assert.match(
    markdownSource,
    /const shouldGroupAICards = !isProfileComponent && contentType !== 'user';/
  );
  assert.match(
    markdownSource,
    /rich-text-embedded-component--fluid/
  );
});

test('CardStrip centers sparse rows via an overflow-safe inner max-content track without justify-content: center on the scroller', () => {
  const cardStripSource = readFileSync(
    new URL(
      '../src/components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent/AICardComponent/CardStrip.tsx',
      import.meta.url
    ),
    'utf8'
  );
  const aiCardGroupSource = readFileSync(
    new URL(
      '../src/components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent/AICardComponent/AICardGroupComponent.tsx',
      import.meta.url
    ),
    'utf8'
  );

  // Outer scroller must own overflow-x: auto and never use justify-content: center
  // (which clips leftmost cards off-screen when overflowing horizontally).
  assert.match(cardStripSource, /overflow-x:\s*auto;/);
  assert.doesNotMatch(cardStripSource, /justify-content:\s*center/);

  // Inner flex track centers when narrower than the scroller and collapses cleanly when overflowing.
  assert.match(cardStripSource, /className="compact-ai-card-multi__track"/);
  assert.match(
    cardStripSource,
    /\.compact-ai-card-multi__track\s*\{[\s\S]*?display:\s*flex;[\s\S]*?align-items:\s*flex-start;[\s\S]*?gap:\s*var\(--card-strip-gap,\s*1rem\);[\s\S]*?width:\s*max-content;[\s\S]*?margin:\s*0 auto;[\s\S]*?\}/
  );

  // AICardGroupComponent gap overrides flow into the inner track via --card-strip-gap.
  assert.match(aiCardGroupSource, /--card-strip-gap:\s*1\.1rem;/);
  assert.match(aiCardGroupSource, /--card-strip-gap:\s*0\.9rem;/);
  assert.match(aiCardGroupSource, /--card-strip-gap:\s*0\.85rem;/);
});
