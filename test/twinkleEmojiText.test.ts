import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { build } from 'esbuild';
import rehypeTwinkleEmoji from '../src/components/Texts/RichText/Markdown/helpers/rehypeTwinkleEmoji';
import {
  emojiToken, emojiTokensToText, parseEmojiToken, supportsTwinkleEmoji, type TwinkleEmoji
} from '../src/helpers/twinkleEmoji';
import { findStandardEmoji, markEmoji, standardEmojiSource } from '../src/helpers/standardEmojiArt';
import { AI_CARD_GROUP_ATTR } from '../src/helpers/aiCardEmbedHelpers';
import { readAloudText } from '../src/components/Texts/RichText/readAloud';
import { STANDARD_EMOJI_DRAWN } from '../src/helpers/standardEmojiList';
import { STANDARD_EMOJI } from '../src/components/Emoji/standardEmoji';
import { RED_SQUARE_CAST, RED_SQUARE_EMOJI } from '../src/helpers/redSquareCast';

// stringHelpers reads Vite's build settings, which plain Node does not have.
const bundled = await build({
  stdin: {
    contents: "export { addEmoji, finalizeEmoji, getPlainPreviewText, truncateText } from '~/helpers/stringHelpers';",
    resolveDir: process.cwd()
  },
  bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent',
  alias: { '~': `${process.cwd()}/src` },
  define: { 'import.meta.env': '{}' },
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(process.cwd() + '/package.json');" }
});
const { addEmoji, finalizeEmoji, getPlainPreviewText, truncateText } = await import(
  `data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].contents).toString('base64')}`
);

const p = (...children: any[]): any => ({ type: 'root', children: [{ type: 'element', tagName: 'p', properties: {}, children }] });
const text = (value: string) => ({ type: 'text', value });
const emojiIn = (tree: any): any[] =>
  (tree.properties?.['data-twinkle-emoji'] ? [tree] : []).concat(...(tree.children || []).map(emojiIn));

test('codes survive a round trip, including words with spaces and capitals', () => {
  const emoji: TwinkleEmoji[] = [
    { kind: 'monster', pose: 'sleep', level: 4, word: 'ice cream' },
    { kind: 'craft', cardId: 77, level: 2, word: "o'clock" },
    { kind: 'redsquare', name: 'king' },
    { kind: 'boss', examKey: 'gmat-quant', expression: 'respect' }
  ];
  for (const one of emoji) assert.deepEqual(parseEmojiToken(emojiToken(one)), one);
  assert.equal(parseEmojiToken(':monster-fossil-9:'), null);
});

test('typing right after an emoji code never breaks it, and emoticons still convert', () => {
  assert.ok(addEmoji(':monster-fossil-2:heart: ').startsWith(':monster-fossil-2:'));
  assert.ok(finalizeEmoji(':redsquare-king:fire:').startsWith(':redsquare-king:'));
  assert.notEqual(addEmoji('hi :heart: '), 'hi :heart: ');
});

test('previews read as words and are never cut inside a code', () => {
  assert.equal(emojiTokensToText('go :monster-fossil-2:!'), 'go (fossil monster)!');
  assert.equal(getPlainPreviewText('go :monster-fossil-2:!'), 'go (fossil monster)!');
  assert.equal(readAloudText('go :monster-fossil-2:!'), 'go (fossil monster)!');
  assert.doesNotMatch(truncateText({ text: 'x'.repeat(95) + ':monster-fossil-2:', limit: 100 }), /:monster/);
});

test('up to three emoji alone are big; text, code and links are left alone', () => {
  const big = p(text(':monster-fossil-2: :redsquare-king:'));
  rehypeTwinkleEmoji({ earned: true })(big);
  assert.deepEqual(emojiIn(big).map((node) => node.properties['data-big']), ['true', 'true']);
  const inline = p(text('hi :monster-fossil-2:'));
  rehypeTwinkleEmoji({ earned: true })(inline);
  assert.equal(emojiIn(inline)[0].properties['data-big'], undefined);
  const group: any = { type: 'element', tagName: 'div', properties: { [AI_CARD_GROUP_ATTR]: '1,2' }, children: [] };
  const beside: any = { type: 'root', children: [group, p(text(markEmoji('🔥'))).children[0]] }; // two AI cards, then an emoji
  rehypeTwinkleEmoji()(beside);
  const [fire] = beside.children[1].children;
  assert.equal(fire.properties['data-standard-emoji'], '🔥');
  assert.equal(fire.properties['data-big'], undefined);
  const code = p({ type: 'element', tagName: 'code', properties: {}, children: [text(':monster-fossil-2:')] });
  rehypeTwinkleEmoji({ earned: true })(code);
  assert.equal(emojiIn(code).length, 0);
});

test('only writing the server checks can show earned emoji', () => {
  assert.ok(supportsTwinkleEmoji('comment'));
  for (const other of ['user', 'sharedTopic', 'rewardComment', undefined]) assert.equal(supportsTwinkleEmoji(other), false);
});

test('every Red Square emoji has its own code, a spoken name and a picture', () => {
  const faces = RED_SQUARE_CAST.reduce((sum, [, key, , list]) => sum + (key ? 1 : 0) + list.split(' ').filter(Boolean).length, 0);
  assert.equal(RED_SQUARE_EMOJI.size, faces, 'two emoji share a name');
  for (const [name, { character }] of RED_SQUARE_EMOJI) {
    const token = emojiToken({ kind: 'redsquare', name });
    assert.deepEqual(parseEmojiToken(token), { kind: 'redsquare', name });
    assert.ok(emojiTokensToText(token).startsWith(`(${character}`), token);
  }
  const pictures = readdirSync(new URL('../public/img/emoji/red-square/', import.meta.url)).map((file) => file.replace('.webp', ''));
  // Starman ones move, so each also has a still for locked and reduced-motion use.
  const names = [...RED_SQUARE_EMOJI.keys()];
  const stills = names.filter((name) => /(^|-)star/.test(name)).map((name) => `${name}-still`);
  assert.equal(stills.length, 4);
  assert.deepEqual(pictures.sort(), [...names, ...stills].sort());
});

test('only emoji from our keyboard are found', () => {
  const found = (value: string) => findStandardEmoji(value).map(({ emoji }) => emoji);
  assert.deepEqual(found('hi 😂😎 ok ❤️! 👋🏽 🇰🇷 plain'), []);
  const ours = ['😂', '❤️', '👮‍♂️', '🧑‍🎓', '🇰🇷'];
  assert.deepEqual(found('😂 🇪🇺' + ours.map(markEmoji).join('') + ' 😎'), ours);
  assert.equal(markEmoji('👋🏽'), '👋🏽', 'one we have not drawn stays the device\'s');
  const long = '한국어 텍스트 😂'.repeat(20000), start = performance.now();
  assert.deepEqual(found(long + markEmoji('😂')), ['😂']);
  assert.ok(performance.now() - start < 200);
});

test('a preview never ends in half an emoji', () => {
  assert.equal(truncateText({ text: 'ab😂cd', limit: 3 }), 'ab...');
});

test('earned emoji stay text where the server does not check them, ordinary ones never do', () => {
  const tree: any = p(text(`😂${markEmoji('😂')} :monster-fossil-2:`));
  rehypeTwinkleEmoji()(tree);
  const [device, first, rest] = tree.children[0].children;
  assert.equal(device.value, '😂', "a device's own emoji stays as typed");
  assert.equal(first.properties['data-standard-emoji'], '😂');
  assert.equal(rest.value, ' :monster-fossil-2:');
});

test('every emoji in the keyboard has a picture', () => {
  const all = [...STANDARD_EMOJI.flatMap(([, list]) => list.split(' ')), ...STANDARD_EMOJI_DRAWN.split(' ')];
  for (const emoji of all) {
    const source = standardEmojiSource(emoji);
    assert.ok(source, emoji);
    assert.ok(existsSync(new URL(`../public${source}`, import.meta.url)), `${emoji} ${source}`);
    assert.equal(findStandardEmoji(markEmoji(emoji))[0]?.emoji, emoji);
  }
});

test('one moving emoji moves in a message; any other stays still', () => {
  const tree = p(text('hi :move-zero-hi: and :move-ciel-wow:'));
  rehypeTwinkleEmoji({ earned: true })(tree);
  assert.deepEqual(emojiIn(tree).map((node) => node.properties['data-moving-emoji']), ['true', undefined]);
  assert.equal(emojiTokensToText(':move-zero-hi:'), '(Zero saying hi)');
});
