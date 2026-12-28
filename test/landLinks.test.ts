import test from 'node:test';
import assert from 'node:assert/strict';
import { unified } from 'unified';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import rehypeLandLinks from '../src/components/Texts/RichText/Markdown/helpers/rehypeLandLinks';
import { isLandVisitTarget, landPeopleLine, landVisitState, parseLandLink } from '../src/helpers/landLinks';
import { embedStandalonePreviewLinks } from '../src/helpers/openWandLinks';
import {
  getInternalEmbedCommentLabel,
  getInternalEmbedPreviewInfo
} from '../src/helpers/aiCardEmbedHelpers';

const path = '/app/363/visit-ocean-world-fw3-123';

test('a land link is Twinkle Explorers and one claim, on Twinkle only', () => {
  for (const src of [
    path,
    `${path}/`,
    `${path}?utm=1#x`,
    `https://www.twin-kle.com${path}`,
    `https://twin-kle.com${path}`,
    `www.twin-kle.com${path}`
  ])
    assert.deepEqual(
      parseLandLink(src),
      { buildId: 363, region: 'ocean-world-fw3', receiptId: 123, path },
      src
    );
  for (const src of [
    '',
    null,
    '/app/363',
    '/app/9/visit-ocean-world-fw3-123',
    '/app/363/visit-ocean-world-fw3-0',
    '/app/363/visit-ocean-world-fw3-123/more',
    '/app/363/visit-ocean%2F-1',
    '/app/363/trail-ocean-world-fw3-123',
    `//evil.example${path}`,
    `https://evil.example${path}`,
    `https://www.twin-kle.com.evil.example${path}`,
    `https://user:pw@www.twin-kle.com${path}`,
    `javascript:${path}`
  ])
    assert.equal(parseLandLink(src), null, String(src));
});

test('a visit from the card says so to the game and keeps the plain path for its address', () => {
  assert.deepEqual(landVisitState(parseLandLink(path)!), {
    buildLaunchTarget: {
      source: 'deepLink',
      target: { path: 'visit-ocean-world-fw3-123', from: 'post' }
    }
  });
});

test('previews call it a land; the app itself is still an app', () => {
  const info = getInternalEmbedPreviewInfo(path);
  assert.equal(info?.kind, 'land');
  assert.equal(getInternalEmbedCommentLabel(info), 'shared a land');
  assert.equal(getInternalEmbedPreviewInfo('/app/363')?.kind, 'build');
  assert.deepEqual([0, 1, 14].map(landPeopleLine), [
    '',
    '1 person visited this week',
    '14 people visited this week'
  ]);
});

test('a pasted land link draws the card; own words, code and other links stay links', () => {
  const html = (text: string) =>
    unified().use(remarkParse).use(remarkGfm).use(remarkRehype).use(rehypeLandLinks)
      .use(rehypeStringify).processSync(text).toString();
  const url = `https://www.twin-kle.com${path}`;
  const cards = (text: string) => (html(text).match(/<img /g) || []).length;
  assert.equal(cards(`Can anyone visit my land? ${url}`), 1);
  assert.match(html(url), new RegExp(`<img src="${url}"`));
  assert.equal(cards(`[Visit Coral House in Firestar’s World](${url})`), 1);
  assert.equal(cards(`![Visit Coral House in Firestar’s World](${url})`), 1);
  assert.equal(cards(`[my house](${url})`), 0);
  assert.equal(cards('`' + url + '`'), 0);
  assert.equal(cards('https://www.twin-kle.com/app/363'), 0);
  assert.equal(cards(`[Visit a in Firestar’s World](https://evil.example${path})`), 0);
  assert.equal(cards(Array(9).fill(url).join('\n\n')), 3);
});

test('only a visit to a land counts as a land visit, not the game or another app', () => {
  const land = { source: 'deepLink', target: { path: 'visit-ocean-world-fw3-123' } };
  assert.equal(isLandVisitTarget(363, land), true);
  assert.equal(isLandVisitTarget(9, land), false);
  for (const target of [null, undefined, {}, { target: {} }, { target: { path: 'trail-1' } }, { target: { path: 5 } }])
    assert.equal(isLandVisitTarget(363, target), false);
});

test('a path that climbs out of another app is no land visit', () => {
  assert.equal(isLandVisitTarget(999, { target: { path: '../363/visit-ocean-world-fw3-1' } }), false);
  assert.equal(isLandVisitTarget(363, { target: { path: '../363/visit-ocean-world-fw3-1' } }), false);
});

test('feed and comment previews see a pasted land link and the old invitation, not a link in a sentence', () => {
  const url = 'https://www.twin-kle.com/app/363/visit-ocean-world-fw3-123';
  const card = '![Land card](/app/363/visit-ocean-world-fw3-123)';
  assert.equal(embedStandalonePreviewLinks(`Look!\n\n${url}`), `Look!\n\n${card}`);
  assert.equal(embedStandalonePreviewLinks(`[Visit Coral House in Firestar’s World](${url})`), card);
  for (const text of [`come to ${url} now`, `[my own words](${url})`, `\`\`\`\n${url}\n\`\`\``])
    assert.equal(embedStandalonePreviewLinks(text), text);
});
