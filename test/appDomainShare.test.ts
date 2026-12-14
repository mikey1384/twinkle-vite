import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  getShareOptions,
  normalizePublicAppAddress
} from '../src/helpers/publicAppAddress';
import { parseAppDomainEmbedLink } from '../src/helpers/lumineAppEmbedLinks';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('only a plain web address the API named is opened or copied', () => {
  assert.deepEqual(
    normalizePublicAppAddress({ kind: 'domain', host: 'skydash.app', url: 'https://skydash.app' }),
    { kind: 'domain', host: 'skydash.app', url: 'https://skydash.app/' }
  );
  assert.deepEqual(
    normalizePublicAppAddress({
      kind: 'free',
      host: 'small-ghosts-adventure.lumine.app',
      url: 'https://small-ghosts-adventure.lumine.app/'
    }),
    {
      kind: 'free',
      host: 'small-ghosts-adventure.lumine.app',
      url: 'https://small-ghosts-adventure.lumine.app/'
    }
  );
  // a dev root keeps its port as part of the host
  assert.equal(
    normalizePublicAppAddress({ kind: 'free', host: 'my-app.lumine.test:5173', url: 'http://my-app.lumine.test:5173' })?.url,
    'http://my-app.lumine.test:5173/'
  );
  for (const raw of [
    null,
    'https://skydash.app',
    { kind: 'other', host: 'skydash.app', url: 'https://skydash.app' },
    // url and host disagree
    { kind: 'domain', host: 'skydash.app', url: 'https://evil.com' },
    { kind: 'domain', host: 'skydash.app', url: 'javascript:alert(1)' },
    { kind: 'domain', host: 'skydash.app', url: 'https://skydash.app/phish' },
    { kind: 'domain', host: 'skydash.app', url: 'https://skydash.app/?next=evil' },
    { kind: 'domain', host: 'skydash.app', url: 'https://user@skydash.app' },
    { kind: 'domain', host: 'localhost', url: 'https://localhost' }
  ]) {
    assert.equal(normalizePublicAppAddress(raw), null, JSON.stringify(raw));
  }
});

test('every app Share menu offers the app’s own address first, then Twinkle, then an embed of each', () => {
  const shareUrl = 'https://www.twin-kle.com/app/863';
  const options = getShareOptions({
    shareUrl,
    siteAddress: { kind: 'domain', host: 'skydash.app', url: 'https://skydash.app' }
  });
  assert.deepEqual(
    options.map(({ key, label, text }) => ({ key, label, text })),
    [
      { key: 'site', label: 'Copy skydash.app', text: 'https://skydash.app/' },
      { key: 'twinkle', label: 'Copy Twinkle link', text: shareUrl },
      { key: 'site-embed', label: 'Copy embed (app address)', text: '![](https://skydash.app/)' },
      { key: 'twinkle-embed', label: 'Copy embed (Twinkle)', text: `![](${shareUrl})` }
    ]
  );
  assert.equal(options[1].detail, 'twin-kle.com/app/863');

  const free = getShareOptions({
    shareUrl,
    siteAddress: {
      kind: 'free',
      host: 'small-ghosts-adventure.lumine.app',
      url: 'https://small-ghosts-adventure.lumine.app'
    }
  });
  assert.equal(free[0].label, 'Copy small-ghosts-adventure.lumine.app');
  assert.equal(free[2].text, '![](https://small-ghosts-adventure.lumine.app/)');

  // no address (private app, not live yet, not an app at all): the old menu
  for (const siteAddress of [null, undefined, { kind: 'domain', host: 'a.com', url: 'https://b.com' } as any]) {
    assert.deepEqual(
      getShareOptions({ shareUrl, siteAddress }).map(({ label, text }) => ({ label, text })),
      [
        { label: 'Copy link', text: shareUrl },
        { label: 'Copy embed', text: `![](${shareUrl})` }
      ]
    );
  }
});

test('a bare custom-domain address is an app-domain candidate; anything else is not', () => {
  for (const [src, host] of [
    ['https://alzebra.app/', 'alzebra.app'],
    ['https://alzebra.app', 'alzebra.app'],
    ['http://WWW.Alzebra.App/', 'www.alzebra.app'],
    ['https://lilys-game.co.uk/', 'lilys-game.co.uk']
  ]) {
    const link = parseAppDomainEmbedLink(src);
    assert.ok(link, src);
    assert.equal(link.host, host, src);
    assert.equal(link.origin, `https://${host}/`, src);
  }
  for (const src of [
    '',
    'alzebra.app',
    'https://alzebra.app/cover.png',
    'https://alzebra.app/?x=1',
    'https://alzebra.app/#top',
    'https://alzebra.app:8443/',
    'https://user@alzebra.app/',
    'https://127.0.0.1/',
    'https://localhost/',
    'javascript:alert(1)',
    'https://www.twin-kle.com/',
    'https://twinkle.network/',
    'https://app-863.lumine.app/',
    'https://lumine.app/'
  ]) {
    assert.equal(parseAppDomainEmbedLink(src), null, src);
  }
});

test('hosted-address embeds open the verified address; every app share surface uses the shared menu', () => {
  const main = read('src/components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent/MainContentComponent.tsx');
  // RichText wide and narrow cards, the feed preview and status cards open the verified address
  assert.match(main, /onCardClick=\{appAddress \|\| appPath \? handleOpenApp : undefined\}/);
  assert.match(main, /if \(openPublicAppAddress\(appAddress\)\) return;\s*navigate\(appPath \|\| `\/app\/\$\{contentId\}`\);/);
  assert.equal((main.match(/openPublicAppAddress\(appAddress\) \|\|\s*navigate\(/g) || []).length, 3);
  assert.match(main, /showShareAction\s*siteAddress=\{appAddress\}/);

  const resolver = read('src/components/Texts/RichText/Markdown/EmbeddedComponent/LumineAppHostEmbed.tsx');
  assert.match(resolver, /renderApp\(buildId, address\)/);

  const feed = read('src/containers/Home/Stories/FeedCard/Body/PreviewPrimitives.tsx');
  assert.match(feed, /appAddress=\{address\}/);
  assert.match(feed, /if \(openPublicAppAddress\(appAddress\)\) return;/);

  // the one Share menu: every app surface either knows the address or looks it up
  const share = read('src/components/Buttons/ShareButton.tsx');
  assert.match(share, /getShareOptions\(/);
  assert.match(share, /usePublicAppAddress\(\s*siteAddress === undefined \? appBuildId : 0\s*\)/);
  assert.match(read('src/components/Build/Cards/BuildWideCard.tsx'), /\{\.\.\.\(siteAddress \? \{ siteAddress \} : \{ appBuildId: buildId \}\)\}/);
  assert.match(read('src/components/Build/Cards/BuildMiniCard.tsx'), /\{\.\.\.\(siteAddress \? \{ siteAddress \} : \{ appBuildId: Number\(buildId\) \|\| 0 \}\)\}/);
  assert.match(read('src/components/ContentPanel/Body/BottomInterface.tsx'), /appBuildId=\{\s*contentType === 'build' \? Number\(contentId\) \|\| 0 : undefined\s*\}/);
  assert.match(read('src/containers/Build/Runtime/index.tsx'), /siteAddress=\{build\.publicAddress\}/);
  assert.match(read('src/containers/Home/Stories/FeedCard/Body/index.tsx'), /showActions\s*\/\/[^\n]*\n\s*showShareAction/);
});

test('a custom-domain embed is an app candidate in feed and compact previews too', async () => {
  const { getInternalEmbedCommentLabel, getInternalEmbedPreviewInfo } = await import('../src/helpers/aiCardEmbedHelpers');
  assert.equal(getInternalEmbedCommentLabel(getInternalEmbedPreviewInfo('https://alzebra.app/')), 'shared a link');
  assert.equal(getInternalEmbedCommentLabel(getInternalEmbedPreviewInfo('https://skydash.lumine.app/')), 'shared an app');
  assert.deepEqual(getInternalEmbedPreviewInfo('https://alzebra.app/'), {
    appHost: 'alzebra.app',
    contentType: 'build',
    icon: 'globe',
    kind: 'build',
    label: 'Website',
    normalizedSrc: 'https://alzebra.app/'
  });
  assert.equal(getInternalEmbedPreviewInfo('https://alzebra.app/cover.png'), null);
  assert.equal(getInternalEmbedPreviewInfo('https://small-ghosts-adventure.lumine.app/')?.appSlug, 'small-ghosts-adventure');
  assert.match(read('src/containers/Home/Stories/FeedCard/helpers/sizing.ts'), /isLumineAppHostLink\(src\) \|\| parseAppDomainEmbedLink\(src\)/);
  assert.match(read('src/components/Comments/CompactCommentEmbedPreview.tsx'), /host=\{appSlug \? undefined : appHost\}/);
  assert.match(read('src/containers/Home/Stories/FeedCard/Body/index.tsx'), /host=\{media\.appSlug \? undefined : media\.appHost\}/);
  assert.match(read('src/containers/Home/Stories/FeedCard/Body/PreviewPrimitives.tsx'), /host=\{lumineHostLink \? undefined : lumineAppLink\.host\}/);
  // an unverified domain is never branded Lumine until the API confirms the app
  assert.match(read('src/containers/Home/Stories/FeedCard/Body/PreviewPrimitives.tsx'), /kindLabel=\{lumineHostLink \? 'Lumine app' : 'Website'\}/);
  // tapping a feed card only to close its Share menu never opens the card
  assert.match(read('src/components/DropdownList.tsx'), /suppressFeedCardNavigation: true/);
});

test('a tap that reached a feed card through a portal (its Share menu) never navigates the card', async () => {
  class FakeNode {
    parentElement: any = null;
  }
  class FakeElement extends FakeNode {
    constructor(public inside: boolean, public interactive = false) {
      super();
    }
    closest() {
      return null;
    }
  }
  const g = globalThis as any;
  const saved = { Element: g.Element, Node: g.Node };
  g.Element = FakeElement;
  g.Node = FakeNode;
  try {
    const { shouldSkipFeedCardNavigation } = await import('../src/containers/Home/Stories/FeedCard/helpers/navigation');
    const card: any = { contains: (el: any) => Boolean(el?.inside) };
    // a portaled menu row: not in the card's DOM
    assert.equal(
      shouldSkipFeedCardNavigation({ currentTarget: card, defaultPrevented: false, target: new FakeElement(false) as any }),
      true
    );
    // a plain tap on the card body still navigates
    assert.equal(
      shouldSkipFeedCardNavigation({ currentTarget: card, defaultPrevented: false, target: new FakeElement(true) as any }),
      false
    );
  } finally {
    g.Element = saved.Element;
    g.Node = saved.Node;
  }
});
