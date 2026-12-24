import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  SITE,
  articlePath,
  articles,
  magazineFiles
} from '../scripts/magazineArticles/index.mjs';
import { isMagazineArticle } from '../src/containers/Magazine/articles';

const files: Record<string, string> = magazineFiles();
const robots = readFileSync(
  new URL('../public/robots.txt', import.meta.url),
  'utf8'
);

function rulesFor(agent: string) {
  const group = robots
    .split(/\n\s*\n/)
    .find((block) => block.split('\n').includes(`User-agent: ${agent}`));
  return (group || '').split('\n').filter((l) => /^(Allow|Disallow):/.test(l));
}

test('each story has a finished page per language that the app and sitemap know', () => {
  for (const article of articles) {
    assert.ok(isMagazineArticle(String(article.issue), article.slug));
    for (const language of ['en', 'ko']) {
      const path = articlePath(article, language);
      const html = files[`${path.slice(1)}/index.html`];
      assert.ok(html.includes(`<link rel="canonical" href="${SITE}${path}" />`));
      assert.ok(files['sitemap.xml'].includes(`<loc>${SITE}${path}</loc>`));
      assert.doesNotMatch(html, /undefined|\[object Object\]/);
      for (const [, asset] of html.matchAll(/(\/magazine-assets\/[^\s"&]+\.\w+)/g)) {
        assert.ok(
          existsSync(new URL(`../public${asset}`, import.meta.url)),
          asset
        );
      }
    }
  }
});

test('AI search may read the magazine only; training crawlers read nothing', () => {
  for (const agent of [
    'OAI-SearchBot',
    'ChatGPT-User',
    'Claude-SearchBot',
    'PerplexityBot'
  ]) {
    assert.deepEqual(rulesFor(agent), [
      'Allow: /magazine$',
      'Allow: /magazine?',
      'Allow: /magazine/',
      'Allow: /magazine-assets/',
      'Disallow: /'
    ]);
  }
  for (const agent of ['GPTBot', 'ClaudeBot', 'CCBot', 'Bytespider']) {
    assert.deepEqual(rulesFor(agent), ['Disallow: /']);
  }
});

test('Lumine sends article and sitemap addresses to Twinkle', () => {
  const { redirects } = JSON.parse(
    readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')
  );
  for (const source of [
    '/magazine/:issue/:story',
    '/magazine/:issue/ko/:story',
    '/magazine/:issue/:story/',
    '/magazine/:issue/ko/:story/',
    '/sitemap.xml'
  ]) {
    const rule = redirects.find((r: any) => r.source === source);
    assert.equal(rule.destination, SITE + source.replace(/\/$/, ''));
    const host = new RegExp(rule.has[0].value);
    assert.ok(host.test('www.lumine.network') && host.test('lumine.network'));
    assert.ok(!host.test('www.twin-kle.com'));
  }
});

test("the Grammarbles story names the game's own worlds and levels", async () => {
  const { worlds } = await import('../scripts/magazineArticles/grammarbles.mjs');
  const map = JSON.parse(
    readFileSync(new URL('./fixtures/grammarQuestMap.json', import.meta.url), 'utf8')
  );
  assert.deepEqual(worlds, map.map((world: any) => [world.name, world.tier]));
  assert.equal(
    map.flatMap((world: any) => world.nodes).filter((node: any) => node.kind !== 'stop').length,
    34
  );
});

test('the Korean Word Battle and Grammarbles stories lead parents to their page', () => {
  const withButton = Object.keys(files).filter((path) =>
    files[path].includes('<a href="/parent">학부모이신가요?</a>')
  );
  assert.deepEqual(withButton.sort(), [
    'magazine/1/ko/grammarbles/index.html',
    'magazine/1/ko/word-battle/index.html'
  ]);
});
