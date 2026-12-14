import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  embeddedAppPath,
  isLumineAppHostLink,
  parseLumineAppHostLink
} from '../src/helpers/lumineAppEmbedLinks';
import { getInternalEmbedPreviewInfo } from '../src/helpers/aiCardEmbedHelpers';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('app addresses on lumine.app are Lumine app embeds (default and named slugs)', () => {
  for (const [src, slug] of [
    ['https://app-863.lumine.app/', 'app-863'],
    ['https://app-863.lumine.app', 'app-863'],
    ['https://app-863.lumine.app/?play=1', 'app-863'],
    ['https://app-863.lumine.app/levels/2#top', 'app-863'],
    ['https://app-863.lumine.app/index.html', 'app-863'],
    ['https://app-863.lumine.app/u/john.doe', 'app-863'],
    ['https://app-863.lumine.app/v1.2', 'app-863'],
    ['http://APP-863.Lumine.App/', 'app-863'],
    ['app-863.lumine.app', 'app-863'],
    ['https://infinity-craft.lumine.app/', 'infinity-craft'],
    ['https://infinity-craft.lumine.app', 'infinity-craft']
  ]) {
    const link = parseLumineAppHostLink(src);
    assert.ok(link, src);
    assert.equal(link.slug, slug, src);
    assert.equal(link.host, `${slug}.lumine.app`, src);
    assert.match(link.href, /^https?:\/\//, src);
    assert.equal(link.origin, `https://${slug}.lumine.app/`, src);
  }
});

test('files the app serves, Twinkle infra hosts and look-alikes are not app embeds', () => {
  for (const src of [
    'https://app-863.lumine.app/cover.png',
    'https://app-863.lumine.app/assets/notes.pdf',
    'https://preview.lumine.app/',
    'https://link.lumine.app/x',
    'https://status.lumine.app/',
    'https://app-863.lumine.app/bundle.js',
    'https://app-863.lumine.app/song.mp3',
    'https://www.lumine.app/',
    'https://lumine.app/',
    'https://b863.run.lumine.app/',
    'https://b863.lumine.app/',
    'https://a.b.lumine.app/',
    'https://app-863.lumine.app.evil.com/',
    'https://app-863.lumine.application/',
    'https://evil.com/?x=app-863.lumine.app',
    'https://user:pw@app-863.lumine.app/',
    'https://app-863.lumine.app:8443/',
    'javascript:alert(1)//app-863.lumine.app',
    'https://ab.lumine.app/',
    'https://bad--slug.lumine.app/',
    'https://www.twin-kle.com/app/863',
    '/app-863.lumine.app',
    '//app-863.lumine.app/',
    '\\\\app-863.lumine.app',
    'https://cdn.example.com/uploads/report.pdf',
    '',
    null,
    undefined
  ]) {
    assert.equal(isLumineAppHostLink(src), false, String(src));
  }
});

test('Twinkle app links keep resolving to /app/<id> (with slash, query or path)', () => {
  for (const src of [
    'https://www.twinkle.network/app/863',
    'https://www.twin-kle.com/app/863',
    'https://twin-kle.com/app/863/',
    'https://www.twin-kle.com/app/863?play=1'
  ]) {
    assert.equal(isLumineAppHostLink(src), false, src);
    const info = getInternalEmbedPreviewInfo(src);
    assert.equal(info?.kind, 'build', src);
    assert.equal(info?.contentId, 863, src);
  }
});

test('preview info names a lumine.app embed a Lumine App with its slug, never a file', () => {
  const info = getInternalEmbedPreviewInfo('https://app-863.lumine.app/');
  assert.equal(info?.kind, 'build');
  assert.equal(info?.appSlug, 'app-863');
  assert.equal(info?.label, 'Lumine App');
  // the digits are never trusted: the API resolves the slug
  assert.equal(info?.contentId, undefined);
  assert.equal(getInternalEmbedPreviewInfo('https://infinity-craft.lumine.app')?.appSlug, 'infinity-craft');
  assert.equal(getInternalEmbedPreviewInfo('https://cdn.example.com/a.pdf'), null);
});

test('every embed surface routes lumine.app addresses to the app card', () => {
  const embedded = read('src/components/Texts/RichText/Markdown/EmbeddedComponent/index.tsx');
  assert.match(embedded, /parseLumineAppHostLink\(src\)/);
  assert.match(embedded, /const appAddressSrc = lumineAppLink\?\.href \|\| appDomainLink\?\.origin \|\| '';/);
  assert.match(embedded, /\{isInternalLink \|\| appAddressSrc \? \(\s*<InternalComponent/);
  assert.match(embedded, /src=\{appAddressSrc \|\| cleanReplacedLink\}/);

  const internal = read('src/components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent/index.tsx');
  assert.match(internal, /const lumineAppLink = src\.startsWith\('\/'\)\s*\? null\s*: parseLumineAppHostLink\(src\);/);
  assert.match(internal, /appAddressLink && isProfileComponent && !showProfileApps/);
  assert.match(internal, /src=\{`\/app\/\$\{buildId\}`\}\s*appAddress=\{address\}/);

  const sizing = read('src/containers/Home/Stories/FeedCard/helpers/sizing.ts');
  assert.match(sizing, /function isInternalEmbedSrc\(src: string\) \{\s*\/\/[^\n]*\n\s*if \(isLumineAppHostLink\(src\) \|\| parseAppDomainEmbedLink\(src\)\)/);

  const feed = read('src/containers/Home/Stories/FeedCard/Body/PreviewPrimitives.tsx');
  assert.match(feed, /embed=\{\{ \.\.\.embed, src: `\/app\/\$\{buildId\}` \}\}/);

  const compact = read('src/components/Comments/CompactCommentEmbedPreview.tsx');
  assert.match(compact, /<MarkdownBuildPreview\s+contentId=\{buildId\}\s+label=\{appSlug \? label : 'Lumine App'\}\s+\/>/);

  const body = read('src/containers/Home/Stories/FeedCard/Body/index.tsx');
  assert.match(body, /kind: 'appHost'/);
  assert.match(body, /<PreviewCommentBuildMedia\s+contentId=\{buildId\}\s+label=\{media\.appSlug \? media\.label : 'Lumine App'\}\s+\/>/);

  // every "no app live here" link opens the bare address, never the full href
  assert.match(read('src/components/Texts/RichText/Markdown/EmbeddedComponent/LumineAppHostEmbed.tsx'), /src=\{link\.origin\}/);
  assert.match(feed, /src=\{lumineAppLink\.origin\}/);
  assert.match(internal, /href=\{appAddressLink\.origin\}/);
  for (const source of [feed, internal]) assert.doesNotMatch(source, /(?:src|href)=\{lumineAppLink\.href\}/);

  const helpers = read('src/contexts/requestHelpers/build.ts');
  assert.match(helpers, /request\.get\(`\$\{URL\}\/build\/app-address\/resolve`, \{ params \}\)/);
  assert.match(helpers, /normalizePublicAppAddress\(data\?\.address\)/);
  assert.match(read('src/contexts/requestHelpers/index.ts'), /'resolveAppAddress'/);
  assert.match(read('src/contexts/requestHelpers/index.ts'), /'loadPublicAppAddresses'/);
});

test('host resolution cache expires stale entries in effect, bounds size, and seeds public app addresses', () => {
  const hook = read('src/helpers/hooks/useLumineAppHostBuildId.ts');
  assert.match(hook, /const MISSING_TTL_MS = 30_000;/);
  assert.match(hook, /const RESOLVED_TTL_MS = 5 \* 60_000;/);
  assert.match(hook, /const MAX_CACHE_ENTRIES = 500;/);
  assert.match(hook, /const ttl = answer\.buildId \? RESOLVED_TTL_MS : MISSING_TTL_MS;\s*return Date\.now\(\) - answer\.at < ttl;/);
  assert.match(hook, /seedPublicAppAddress\(answer\.buildId, answer\.address\)/);
  // expiry only in the effect: render never turns a settled answer back into loading
  assert.match(hook, /if \(isFreshAnswer\(key\)\) \{/);
  assert.match(hook, /if \(!cancelled && !cachedResolution\(key\)\)/);
  assert.match(hook, /if \(fetched\?\.key === key\) return fetched\.resolution;\s*return cachedResolution\(key\) \|\| LOADING;/);
  const cachedFn = hook.slice(hook.indexOf('function cachedResolution'), hook.indexOf('function isFreshAnswer'));
  assert.doesNotMatch(cachedFn, /delete/);
  const publicHook = read('src/helpers/hooks/usePublicAppAddress.ts');
  assert.match(publicHook, /const MAX_CACHE_ENTRIES = 500;/);
  assert.match(publicHook, /export function seedPublicAppAddress/);
});

test('app invitations keep their own destination while sharing one card identity', () => {
  for (const path of ['/app/363/plot-main-5-22', '/app/363/trail-mountains1-8', '/app/42/Scene-2']) {
    assert.equal(embeddedAppPath(path), path);
    assert.equal(embeddedAppPath(path + '/?by=alice#top'), path);
  }
  for (const src of [
    '/app/363', '/app/363?ref=1', '/build/363/edit', '/apps/363/preview',
    '/app/363/../42', '/app/363/a/b', '/app/363/a%2Fb', '/app/363//evil.com',
    'https://outside.example/app/363/plot-main-5-22'
  ]) assert.equal(embeddedAppPath(src), undefined, src);
});
