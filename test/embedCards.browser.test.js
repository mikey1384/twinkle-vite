import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE ||
    '/Users/mikey/.npm-packages/lib/node_modules/playwright'
);

// Keep the real application providers, stylesheet, icons and navigation. Replace
// only the route tree, seeding the same content store that hydration populates.
const fixture = `
import FeedCard from '~/containers/Home/Stories/FeedCard';
import Comments from '~/components/Comments';
import Embedly from '~/components/Embedly';
import ContentPanel from '~/components/ContentPanel';
import ContentListItem from '~/components/ContentListItem';
import ContentPage from '~/containers/ContentPage';
import { Routes, Route, useNavigate } from 'react-router-dom';
import RichText from '~/components/Texts/RichText';
import { KeyContext, useContentContext, useChatContext } from '~/contexts';
import { initialMyState } from '~/contexts/AppContext';
import { useRootTheme } from '~/theme/RootThemeProvider';

const uploader = { id: 55, username: 'Chu_Xn', profileTheme: 'logoBlue' };
const base = {
  loaded: true,
  uploader,
  timeStamp: Math.floor(Date.now() / 1000) - 300,
  likes: [],
  recommendations: [],
  rewards: [],
  comments: [],
  commentsLoaded: true
};
function item(id, contentType, fields) {
  return { ...base, id, contentId: id, contentType, ...fields };
}
const thumbnail = 'https://fixture.test/landscape.jpg';
const picture = item(1, 'picture', {
  src: '/portrait.jpg',
  caption: 'My keyring!!:)'
});
const subject = item(2, 'subject', {
  title: 'Our first night hike',
  description: 'What should we bring for the walk?',
  bookAvailable: false
});
const video = item(3, 'video', {
  title: 'A night under the stars',
  content: '12345678901',
  description: 'Read the **field notes** for this video.',
  ytChannelName: 'Sky Club',
  rewardLevel: 3
});
const url = item(4, 'url', {
  content: 'https://example.org/',
  actualTitle: 'A field guide to the stars',
  actualDescription: 'Find your first constellation.',
  thumbUrl: thumbnail,
  siteUrl: 'example.org'
});
const build = item(5, 'build', {
  title: 'Moonrise',
  description: 'Explore a tiny mountain world.',
  thumbnailUrl: thumbnail,
  userId: 55,
  username: uploader.username,
  isPublic: true
});
const quote = item(6, 'comment', {
  content: 'Can we go again when the moon is full?',
  rootType: 'subject',
  rootId: 2,
  rootObj: subject
});
const landscape = item(7, 'picture', {
  src: '/landscape.jpg',
  caption: 'The view from the summit'
});
const long = item(8, 'picture', {
  src: '/portrait.jpg',
  caption:
    'MyKeyringWithAReallyLongUnbrokenCaptionThatStillNeedsToWrapOnSmallScreens'
});
const attachment = item(9, 'subject', {
  title: 'Our first night hike in the mountains',
  description: 'What should we bring for the walk?',
  bookAvailable: false,
  filePath: 'fixture',
  fileName: 'portrait.jpg'
});
const screenshot = item(13, 'subject', {
  title: 'Our first night hike in the mountains',
  description:
    'Here is the route!\\n\\n![Trail map](https://fixture.test/portrait.jpg)',
  bookAvailable: false
});
const issue = item(14, 'subject', {
  title: "Twinkle Website's very own magazine is HERE!",
  description: '![](https://www.twin-kle.com/magazine/1)',
  bookAvailable: false
});
const mission = item(15, 'mission', {
  missionType: 'reading',
  title: 'Read together',
  description: 'Try this book.\\n\\n![](https://www.twin-kle.com/app/884/88)'
});
const journal = item(16, 'subject', {
  title: 'Our trail journal',
  description: 'Some notes from the hike. '.repeat(140) +
    '\\n\\n![](https://www.twin-kle.com/subjects/14)',
  bookAvailable: false
});
const recap = item(17, 'subject', {
  title: 'This issue and our field notes',
  description: issue.description + '\\n\\n' + 'Notes from the hike. '.repeat(120)
});
const album = item(18, 'subject', {
  title: 'Trail album',
  description: Array.from({ length: 5 }, (_, i) =>
    '![Hike ' + i + '](https://fixture.test/' + i + '/portrait.jpg)'
  ).join('\\n\\n')
});
const altOnly = item(19, 'subject', {
  title: 'Night on the ridge',
  description: '![' + 'Details of the ridgeline at sunset. '.repeat(45) +
    '](https://fixture.test/portrait.jpg)'
});
const reply = item(12, 'comment', {
  content: 'I wrote about it! ![](https://www.twin-kle.com/app/884/88)',
  uploader: { id: 54, username: 'Chlo_e' }
});
const parent = item(11, 'comment', {
  content: 'Look at this ![](https://www.twin-kle.com/subjects/2)',
  replies: [reply],
  numReplies: 1
});
const lengthy = item(10, 'url', {
  ...url,
  id: 10,
  contentId: 10,
  actualTitle: 'A field guide to watching the stars from your own backyard'
});
const roots = {
  lengthy,
  picture,
  subject,
  video,
  url,
  build,
  quote,
  landscape,
  long,
  attachment,
  issue,
  mission,
  journal,
  recap,
  album,
  altOnly,
  screenshot
};
const feeds = Object.fromEntries(
  Object.entries(roots).map(([name, target]) => {
    const root = target === quote ? subject : target;
    return [
      name,
      item(100 + target.id, 'comment', {
        content:
          target === quote
            ? 'Count me in!'
            : target === picture
              ? "It's so pretty!"
              : 'I love this!',
        uploader: { id: 54, username: 'Chlo_e' },
        typingDurationSec: 10,
        rootType: root.contentType,
        rootId: root.id,
        rootObj: root,
        targetObj:
          target === quote
            ? { comment: quote, subject }
            : target.contentType === 'subject'
              ? { subject: target }
              : undefined
      })
    ];
  })
);
const bookLink = '![](https://www.twin-kle.com/app/884/88)';
const appLink = '![](https://www.twin-kle.com/app/5)';
const quoteLink = '![](https://www.twin-kle.com/comments/6)';
const markdown = {
  photo: '![Night](https://fixture.test/portrait.jpg)',
  'compact-link': '![](https://www.twin-kle.com/links/4)',
  'compact-quote': quoteLink,
  chat: bookLink,
  book: bookLink,
  app: appLink,
  wide: appLink,
  comment: quoteLink,
  inline: '![](https://www.twin-kle.com/subjects/2)'
};
function App() {
  const navigate = useNavigate();
  const ciel = useChatContext((v) => v.actions.onSetCielChannelId);
  const init = useContentContext((v) => v.actions.onInitContent);
  const remove = useContentContext((v) => v.actions.onDeleteContent);
  const { themeRoles } = useRootTheme();
  const [name, show] = React.useState('picture');
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    [...Object.values(roots), ...Object.values(feeds), parent, reply].forEach(
      init
    );
    localStorage.setItem('homeCallAssistant:711', 'Ciel');
    ciel(333);
    window.deletePartialSubject = () => remove({ contentType: 'subject', contentId: 23 });
    window.showSample = sample => {
      if (sample === 'page-issue') navigate('/comments/' + feeds.issue.id);
      show(sample);
    };
    setReady(true);
  }, []);
  const viewer = {
    myState: {
      ...initialMyState,
      userId: 711,
      username: 'Visitor',
      level: 20,
      rewardBoostLvl: 0
    },
    theme: themeRoles,
    helpers: { checkUserChange: () => false }
  };
  if (!ready) return null;
  return (
    <KeyContext.Provider value={viewer}>
      <main
        key={name}
        data-sample={name}
        style={{
          maxWidth: name === 'page-issue' ? '100%' : name === 'wide' ? 920 : 660,
          margin: '0 auto',
          paddingBlock: 24
        }}
      >
        {name === 'page-issue' ? (
          <Routes>
            <Route path="/comments/:contentId" element={<ContentPage />} />
            <Route path="*" element={null} />
          </Routes>
        ) : name === 'partial' ? (
          <ContentListItem
            embedMode="joined"
            contentObj={{ ...issue, id: 23, contentId: 23 }}
          />
        ) : name === 'thread' ? (
          <Comments
            style={{ padding: '0 1rem 0.5rem' }}
            commentsShown
            autoExpand
            noInput
            userId={711}
            comments={[parent]}
            parent={video}
            rootContent={video}
            inputTypeLabel="Comment"
          />
        ) : name === 'link' ? (
          <div style={{ padding: 18, background: 'white' }}>
            <Embedly contentId={4} />
          </div>
        ) : feeds[name] ? (
          <FeedCard feed={feeds[name]} index={0} totalCount={1} />
        ) : name.startsWith('panel') ? (
          <ContentPanel
            alwaysShow
            contentType="comment"
            contentId={feeds[name.slice(6)].id}
          />
        ) : (
          <div style={{ padding: 18, background: 'white', borderRadius: 10 }}>
            <RichText
              contentId={900}
              compactEmbedPreview={name.startsWith('compact')}
              contentType={name === 'chat' ? 'chat' : 'comment'}
              section="content"
            >
              {markdown[name]}
            </RichText>
          </div>
        )}
      </main>
    </KeyContext.Provider>
  );
}
`;

function artwork(portrait) {
  return portrait
    ? `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="600" viewBox="0 0 420 600">
    <rect width="420" height="600" fill="#efdac2"/>
    <g transform="rotate(-12 210 300)" stroke-linejoin="round">
      <g fill="none" stroke="#9f6830" stroke-width="14"><circle cx="210" cy="138" r="94"/><ellipse cx="210" cy="255" rx="19" ry="37"/><ellipse cx="210" cy="314" rx="19" ry="37"/></g>
      <g fill="none" stroke="#ffe09c" stroke-width="6"><circle cx="210" cy="136" r="94"/><ellipse cx="210" cy="253" rx="19" ry="37"/><ellipse cx="210" cy="312" rx="19" ry="37"/></g>
      <path d="M210 331L249 394L327 405L273 463L286 541L210 505L134 541L147 463L93 405L171 394Z" fill="#265796" stroke="#bf853d" stroke-width="13"/>
      <path d="M210 355L236 410L302 418L254 455L263 515L210 486L157 515L166 455L118 418L184 410Z" fill="#4388cc"/>
      <path d="M165 425L205 417L219 397" stroke="white" stroke-width="9" stroke-linecap="round" fill="none"/>
      <circle cx="255" cy="439" r="8" fill="white"/>
    </g></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450">
    <rect width="800" height="450" fill="#28476c"/><circle cx="530" cy="153" r="85" fill="#ffe9bb"/>
    <path fill="#688fa3" d="M0 305L190 119L428 325L651 173L800 308V450H0Z"/>
    <path fill="#16334d" d="M0 331L230 241L482 359L800 232V450H0Z"/>
    <path fill="#d9eafa" d="M115 192L190 119L266 185L212 175L194 193L174 170Z"/>
    </svg>`;
}

test(
  'embed cards in Home, ContentPanel and RichText',
  { timeout: 180000 },
  async (t) => {
    const cacheDir = await mkdtemp(path.resolve('.embed-test-'));
    const vite = await createServer({
      cacheDir,
      plugins: [
        {
          name: 'embed-fixture',
          enforce: 'pre',
          transform(source, id) {
            if (id.endsWith('/src/main.tsx'))
              return source.replace(
                "import App from './containers/App';",
                fixture
              );
          }
        }
      ],
      define: {
        'import.meta.env.VITE_CIEL_PFP_URL': JSON.stringify(
          'https://fixture.test/ciel.png'
        ),
        'import.meta.env.VITE_URL': JSON.stringify('http://127.0.0.1:3500')
      },
      server: { host: '127.0.0.1', port: 0, hmr: false }
    });
    t.after(async () => {
      await vite.close();
      await rm(cacheDir, { recursive: true, force: true });
    });
    await vite.listen();
    const origin = new URL(vite.resolvedUrls.local[0]).origin;
    const browser = await chromium.launch({
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    });
    t.after(() => browser.close());
    const errors = [];
    for (const [device, width, height] of [
      ['desktop', 1280, 720],
      ['mobile', 375, 812]
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: width === 375
      });
      await page.routeWebSocket('**/*', (socket) => {
        if (new URL(socket.url()).host === new URL(origin).host)
          socket.connectToServer();
        else socket.close();
      });
      await page.route('**/*', (route) => {
        const url = new URL(route.request().url());
        if (url.pathname === '/ciel.png')
          return route.fulfill({ path: 'public/img/default-avatar-3.png' });
        if (url.origin === origin) return route.continue();
        if (url.pathname === '/content/check')
          return route.fulfill({ json: { exists: true } });
        if (url.pathname.includes('/content/books/88/preview'))
          return route.fulfill({
            json: {
              book: {
                subjectId: 88,
                title: 'Moonlight Trail',
                description: 'A hike through the pines.',
                author: { id: 55, username: 'Chu_Xn' },
                coverUrl: null
              }
            }
          });
        if (url.port === '3500') return route.fulfill({ json: {} });
        if (route.request().resourceType() === 'image')
          return route.fulfill({
            contentType: 'image/svg+xml',
            body: artwork(url.pathname.endsWith('portrait.jpg'))
          });
        return route.abort();
      });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(origin, { waitUntil: 'domcontentloaded' });
      await page.locator('main[data-sample]').waitFor({ timeout: 60000 });
      await page.addStyleTag({
        content: 'body, #react-view {background:#f5f7fa}'
      });
      for (const sample of [
        'picture',
        'landscape',
        'subject',
        'video',
        'url',
        'build',
        'quote',
        'book',
        'app',
        'comment',
        'inline',
        'photo',
        'compact-quote',
        'compact-link',
        'chat',
        'panel-picture',
        'panel-video',
        'panel-build',
        'panel-subject',
        'panel-screenshot',
        'panel-mission',
        'panel-journal',
        'panel-recap',
        'panel-album',
        'panel-altOnly',
        'partial',
        'panel-url',
        'panel-quote',
        'thread',
        'long',
        'attachment',
        'screenshot',
        'link',
        'wide',
        'lengthy',
        'page-issue'
      ]) {
        await page.evaluate((name) => window.showSample(name), sample);
        const card = page.locator('main[data-sample="' + sample + '"]');
        await card.waitFor();
        if (sample === 'page-issue' || sample === 'panel-recap') {
          await card.getByRole('link', { name: 'Read Issue 01' }).waitFor({
            timeout: 5000
          });
        }
        if (sample === 'panel-album' || sample === 'panel-altOnly') {
          await card.locator('.joined-description img').first().waitFor({
            timeout: 5000
          });
        }
        if (['thread', 'book', 'chat', 'panel-mission'].includes(sample)) {
          await card
            .locator('.book-embed:visible[aria-busy="false"]')
            .waitFor();
        }
        const picture = [
          'picture',
          'landscape',
          'long',
          'panel-picture'
        ].includes(sample);
        if (picture)
          await card
            .locator('[data-media-frame][data-loaded="true"]')
            .waitFor();
        await card.evaluate(async (el) => {
          await document.fonts.ready;
          await Promise.all(
            [...el.querySelectorAll('img')]
              .filter((img) => img.getBoundingClientRect().height > 0)
              .map((img) => img.decode().catch(() => {}))
          );
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
          );
        });
        if (sample === 'panel-url') {
          await card.locator('a[href="https://example.org/"] img').waitFor();
        }
        if (process.env.EMBED_CAPTURE === 'after') {
          await page.waitForTimeout(320);
          await page.screenshot({
            path: path.join(
              process.env.EMBED_CAPTURE_DIR || '../screenshots',
              sample + '-' + device + '-after.png'
            ),
            fullPage: sample === 'page-issue'
          });
        }
        try {
          assert.ok(
            await card.evaluate(
              (el) =>
                document.documentElement.scrollWidth <= innerWidth &&
                el.scrollWidth <= el.clientWidth
            ),
            'horizontal overflow'
          );
          // RichText also renders hidden copies for measuring text.
          const frames = {
            subject: '.home-feed-card__target-subject',
            attachment: '.home-feed-card__target-subject',
            screenshot: '.home-feed-card__target-subject',
            video: '.home-feed-card__target-preview',
            url: '.home-feed-card__target-preview',
            lengthy: '.home-feed-card__target-preview',
            app: 'div:has(> .build-mini-card__copy)',
            wide:
              width === 375
                ? 'div:has(> .build-mini-card__copy)'
                : 'div:has(> article.embedded)',
            build: '.home-feed-card__target-preview',
            quote: '.home-feed-card__target-preview',
            'compact-link': '.compact-main-content-embed--url',
            'compact-quote': '[data-compact-comment-embed]',
            comment: '.embedded',
            inline: '.embedded',
            'panel-subject': '.embedded',
            'panel-screenshot': '.embedded',
            'panel-mission': '.embedded',
            'page-issue': '.embedded',
            'panel-quote': '.embedded',
            'panel-video': '.embedded',
            'panel-build': '.embedded',
            thread: '.book-embed',
            book: '.book-embed',
            chat: '.book-embed',
            link: 'div:has(> a[href="https://example.org/"] > img)'
          };
          const selector = picture ? 'figure[data-embedded]' : frames[sample];
          if (selector) {
            const frame = card.locator(selector + ':visible').first();
            assert.ok(await frame.count(), selector);
            const box = await frame.evaluate((el) => {
              const css = getComputedStyle(el);
              const inner =
                el.querySelector(
                  ':scope > .home-feed-card__target-content, :scope > .home-feed-card__target-build-card, :scope > [data-compact-comment-embed]'
                ) || el;
              const padding = getComputedStyle(inner);
              return [
                css.borderBottomLeftRadius,
                css.borderLeftWidth,
                parseFloat(padding.paddingLeft),
                parseFloat(padding.paddingTop),
                el.scrollWidth - el.clientWidth
              ];
            });
            assert.deepEqual(box.slice(0, 2), ['10px', '1px']);
            assert.ok(
              box[2] >= 12 && box[3] >= 12 && box[4] <= 1,
              JSON.stringify(box)
            );
          }
          if (sample === 'photo') {
            const image = card.locator('img[alt="Night"]:visible');
            assert.ok(
              await image.evaluate(
                (el) =>
                  el.naturalWidth > 0 &&
                  Math.abs(
                    el.clientWidth / el.clientHeight -
                      el.naturalWidth / el.naturalHeight
                  ) < 0.01
              )
            );
          }
          if (picture) {
            const img = card.locator('figure .media-frame__image');
            const metrics = await img.evaluate((el) => [
              el.clientHeight,
              getComputedStyle(el).objectFit,
              getComputedStyle(el.parentElement).borderRadius,
              el.naturalWidth
            ]);
            assert.ok(
              metrics[0] >= 175 &&
                metrics[0] <= (width === 375 ? 192 : 300) &&
                metrics[3] > 0,
              JSON.stringify(metrics)
            );
            assert.deepEqual(metrics.slice(1, 3), ['contain', '7px']);
            assert.ok(
              await card
                .locator('figure figcaption')
                .evaluate(
                  (el) =>
                    el.scrollWidth <= el.clientWidth &&
                    el.scrollHeight <= el.clientHeight
                )
            );
            if (sample === 'panel-picture')
              assert.equal(
                await card.locator('figure a').getAttribute('href'),
                '/pictures/1'
              );
            else
              assert.equal(
                await card.locator('[role="link"] figure a').count(),
                0
              );
          }
          if (sample === 'page-issue') {
            const panel = card.locator('.embedded:visible').first();
            // Even the invisible overflow measurement must not mount a
            // second interactive copy of this embed.
            assert.equal(await panel.locator('a.cover').count(), 1);
            const english = panel.getByRole('link', { name: 'Read Issue 01' });
            const korean = panel.getByRole('link', { name: '한국어로 읽기' });
            assert.equal(await english.getAttribute('href'), '/magazine/1');
            assert.equal(
              await korean.getAttribute('href'),
              '/magazine/1?lang=ko'
            );
            const cover = panel.locator('a.cover:visible img');
            await cover.scrollIntoViewIfNeeded();
            await cover.evaluate((img) => img.decode());
            await english.click({ trial: true, timeout: 3000 });
            await korean.click({ trial: true, timeout: 3000 });
            if (width === 375) await korean.tap();
            else await english.press('Enter');
            await page.waitForURL(
              (url) =>
                url.pathname === '/magazine/1' &&
                url.search === (width === 375 ? '?lang=ko' : ''),
              { timeout: 3000 }
            );
          }
          if (['panel-recap', 'panel-album', 'panel-altOnly'].includes(sample)) {
            const body = card.locator('.joined-description');
            const expand = body.getByRole('button', { name: 'Show more' });
            const contained = (el) => {
              const box = el.getBoundingClientRect();
              for (let p = el.parentElement; p; p = p.parentElement) {
                if (p.classList.contains('joined-description')) break;
                if (['hidden', 'clip'].includes(getComputedStyle(p).overflowY) &&
                    box.bottom > p.getBoundingClientRect().bottom + 1) return false;
              }
              return box.height > 0;
            };
            if (sample === 'panel-altOnly') {
              const image = body.locator('img[alt^="Details of the ridgeline"]');
              await image.evaluate((img) => img.decode());
              await page.waitForFunction(contained, await image.elementHandle(), { timeout: 3000 });
              assert.equal(await expand.count(), 0, 'image alt text is not prose');
            } else {
              await expand.waitFor({ timeout: 3000 });
              const before = page.url();
              if (sample === 'panel-recap') {
                const read = body.locator('a[lang="ko"]');
                await page.waitForFunction(contained, await read.elementHandle(), { timeout: 3000 });
                await read.click({ trial: true, timeout: 3000 });
              } else {
                assert.equal(await body.locator('img[alt^="Hike "]').count(), 5);
                assert.equal(await body.locator('img[alt="Hike 4"]').evaluate(contained), false);
                // A missing first attachment leaves its wrapper in the tree.
                // The next available image must still be visible in full.
                await body.locator('img[alt="Hike 0"]').evaluate((img) => {
                  img.closest('.rich-text-embedded-component').style.display = 'none';
                });
                const second = body.locator('img[alt="Hike 1"]');
                await page.waitForFunction(contained, await second.elementHandle(), { timeout: 3000 });
                await expand.waitFor({ timeout: 3000 });
              }
              await expand.click({ timeout: 3000 });
              await body.getByRole('button', { name: 'Show less' }).waitFor({ timeout: 3000 });
              if (sample === 'panel-album') {
                const last = body.locator('img[alt="Hike 4"]');
                await page.waitForFunction(contained, await last.elementHandle(), { timeout: 3000 });
              }
              assert.equal(page.url(), before);
            }
          }
          if (sample === 'partial') {
            const cover = card.locator('a.cover');
            await cover.waitFor({ timeout: 3000 });
            await page.evaluate(() => window.deletePartialSubject());
            await cover.waitFor({ state: 'detached', timeout: 3000 });
          }
          if (sample === 'panel-journal') {
            const panel = card.locator('.embedded:visible').first();
            const before = page.url();
            const expand = panel.getByRole('button', { name: 'Show more' });
            await expand.click({ timeout: 3000 });
            assert.equal(page.url(), before);
            await panel.getByRole('button', { name: 'Show less' }).waitFor({
              timeout: 3000
            });
            // Inline references stay shallow even when the referenced
            // subject has a rich body of its own.
            const nested = panel.locator('.embedded:visible');
            assert.equal(await nested.count(), 1);
            assert.equal(await nested.locator('a.cover').count(), 0);
            await nested.getByText(/magazine is HERE/).click({ timeout: 3000 });
            await page.waitForURL('**/subjects/14', { timeout: 3000 });
          }
          if (sample === 'panel-mission') {
            const panel = card.locator('.embedded:visible').first();
            assert.equal(await panel.locator('.book-embed').count(), 1);
            assert.ok(
              await panel.locator('.book-embed').evaluate((book) => {
                const card = book.closest('.embedded');
                const thumb = card.querySelector(':scope > .thumb');
                return book.getBoundingClientRect().top >=
                  thumb.getBoundingClientRect().bottom;
              }),
              'the book should start below the parent thumbnail'
            );
          }
          if (sample === 'panel-screenshot') {
            const panel = card.locator('.embedded:visible').first();
            assert.match(await panel.innerText(), /Here is the route!/);
            const map = panel.locator('img[alt="Trail map"]:visible');
            assert.equal(await map.count(), 1);
            await map.evaluate((img) => img.decode());
            await panel
              .getByText('Our first night hike in the mountains')
              .click({ timeout: 3000 });
            await page.waitForURL('**/subjects/13', { timeout: 3000 });
          }
          if (sample === 'panel-video') {
            await card
              .locator('.embedded em:visible')
              .filter({ hasText: 'field notes' })
              .waitFor({ timeout: 3000 });
          }
          if (['chat', 'thread', 'book', 'panel-mission'].includes(sample))
            assert.equal(
              await card.locator('.book-embed:visible').getAttribute('href'),
              '/app/884/88'
            );
          if (sample === 'lengthy')
            assert.ok(
              await card
                .locator('.home-feed-card__target-site')
                .evaluate(
                  (el) =>
                    el.getBoundingClientRect().bottom <=
                    el
                      .closest('.home-feed-card__target-preview')
                      .getBoundingClientRect().bottom -
                      11
                )
            );
          if (sample === 'attachment' || sample === 'screenshot') {
            const image = card.locator(
              sample === 'attachment'
                ? '[data-attachment-preview-kind="image"] img'
                : '.home-feed-card__target-subject-embed-slot > img'
            );
            const layout = await image.evaluate(async (img) => {
              await img.decode();
              const subject = img.closest('.home-feed-card__target-subject');
              const target = subject.closest('.home-feed-card__target-preview');
              const description = subject.querySelector(
                '.home-feed-card__target-subject-description'
              );
              const actions = subject
                .closest('article')
                .querySelector('.home-feed-card__actions');
              const frame =
                img.closest('[data-attachment-preview-kind]') || img;
              const bounds = target.getBoundingClientRect();
              return {
                height: img.clientHeight,
                frameHeight: frame.clientHeight,
                fit: getComputedStyle(img).objectFit,
                radius: getComputedStyle(frame).borderRadius,
                textFits:
                  description.clientHeight > 0 &&
                  description.scrollHeight <= description.clientHeight + 1 &&
                  description.getBoundingClientRect().bottom <= bounds.bottom,
                mediaFits: img.getBoundingClientRect().bottom <= bounds.bottom,
                actionsClear: actions.getBoundingClientRect().top >= bounds.bottom
              };
            });
            const limit = width === 375 ? 160 : 180;
            assert.ok(
              layout.height > 0 &&
                layout.height <= layout.frameHeight &&
                layout.frameHeight <= limit,
              JSON.stringify(layout)
            );
            assert.equal(layout.fit, 'contain');
            assert.equal(layout.radius, '7px');
            assert.ok(
              layout.textFits && layout.mediaFits && layout.actionsClear,
              JSON.stringify(layout)
            );
          }
          if (sample === 'thread')
            assert.ok(
              (await card.innerText()).includes('Our first night hike')
            );
          if (sample === 'compact-link')
            assert.ok(
              await card
                .locator('.compact-main-content-embed__media:visible')
                .evaluate((el) => el.clientHeight >= 140)
            );
          if (sample === 'quote' || sample === 'compact-quote') {
            const avatar = card
              .locator('.compact-comment-embed__avatar img')
              .first();
            assert.ok(
              (await avatar.count()) &&
                (await avatar.evaluate(
                  (el) =>
                    el.clientWidth > 0 && el.clientWidth === el.clientHeight
                )),
              'avatar'
            );
          }
        } catch (error) {
          errors.push(device + ' ' + sample + ' ' + error.message);
        }
      }
      await page.evaluate(() => window.showSample('picture'));
      const target = page.locator(
        '.home-feed-card__target-preview--type-picture[role="link"]'
      );
      if (width === 375) await target.tap();
      else await target.press('Enter');
      await page.waitForURL('**/pictures/1', { timeout: 5000 });
      await page.close();
    }
    assert.deepEqual(errors, []);
  }
);
