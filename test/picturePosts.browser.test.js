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
const picture = {
  id: 837,
  contentType: 'picture',
  contentId: 837,
  src: '/profile/711/garden.jpg',
  caption: 'Seeds in recycled cups',
  uploader: { id: 711, username: 'GardenClub' },
  timeStamp: 1764840000,
  numComments: 0,
  likes: [],
  recommendations: [],
  rewards: []
};

test(
  'gallery viewer opens the interactive picture permalink on desktop and mobile',
  { timeout: 180000 },
  async (t) => {
    let origin = process.env.PICTURE_BROWSER_ORIGIN;
    if (!origin) {
      const cacheDir = await mkdtemp(path.resolve('.picture-browser-'));
      const vite = await createServer({
        cacheDir,
        define: {
          'import.meta.env.VITE_URL': JSON.stringify('http://127.0.0.1:3500')
        },
        server: { port: 0, host: '127.0.0.1' }
      });
      await vite.listen();
      t.after(async () => {
        await vite.close();
        await rm(cacheDir, { recursive: true, force: true });
      });
      origin = vite.resolvedUrls.local[0];
    }
    const browser = await chromium.launch({
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    });
    t.after(() => browser.close());
    for (const width of [1280, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.routeWebSocket('**/*', (socket) => socket.close());
      const requests = new Set();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(() => {
        localStorage.setItem('token', 'picture-test');
        localStorage.setItem('userId', '712');
        localStorage.setItem('username', 'Visitor');
      });
      try {
        await page.route('**/*', (route) => {
          const url = new URL(route.request().url());
          if (url.pathname === picture.src) {
            return route.fulfill({
              contentType: 'image/svg+xml',
              body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="green"/></svg>'
            });
          }
          if (url.origin === new URL(origin).origin) return route.continue();
          if (url.port !== '3500') return route.abort();
          requests.add(url.pathname);
          let payload = {};
          switch (url.pathname) {
            case '/user/state/mission':
              payload = [];
              break;
            case '/content/noteworthy':
              payload = { results: [], loadMoreButton: false };
              break;
            case '/user/featured/items':
              payload = { items: [] };
              break;
            case '/user/referrals':
              payload = { referrals: [] };
              break;
            case '/user/session':
              payload = {
                id: 712,
                userId: 712,
                username: 'Visitor',
                state: {}
              };
              break;
            case '/notification':
              payload = { notifications: [], loadMoreNotifications: false };
              break;
            case '/notification/rewards':
              payload = {
                rewards: [
                  {
                    id: 18,
                    source: 'recommendation',
                    rewarderUsername: 'Lily',
                    rewarderId: 713,
                    contentType: 'picture',
                    contentId: picture.id,
                    pictureSrc: picture.src,
                    targetTitle: picture.caption,
                    reason: 'I tried your idea.',
                    timeStamp: picture.timeStamp
                  }
                ],
                loadMoreRewards: false
              };
              break;
            case '/notification/version':
              payload = { match: true };
              break;
            case '/user/username/check':
              payload = {
                user: {
                  ...picture.uploader,
                  pictures: [picture],
                  numPics: 7,
                  profileTheme: 'logoBlue'
                }
              };
              break;
            case '/content/check':
              payload = {
                exists: url.searchParams.get('contentId') === String(picture.id)
              };
              break;
            case '/content':
              payload = picture;
              break;
            case '/content/comments':
              payload = { comments: [], loadMoreButton: false };
              break;
            case '/content/feeds':
            case '/content/feeds/gems':
              payload = {
                feeds: [
                  {
                    feedId: 992,
                    contentType: 'picture',
                    contentId: picture.id,
                    rootId: picture.id,
                    rootType: 'picture',
                    uploaderId: 711,
                    timeStamp: picture.timeStamp,
                    previewContent: picture
                  }
                ],
                loadMoreButton: false
              };
              break;
          }
          return route.fulfill({ json: payload });
        });
        await page.goto(new URL('/users/GardenClub', origin).href);
        const thumbnail = page
          .locator('img[src$="/profile/711/garden.jpg"]')
          .first();
        // the profile thumbnail links straight to the permalink (ca589e0f1)
        await thumbnail.click({ timeout: 30000 });
        await page.waitForURL('**/pictures/837');
        const figure = page
          .locator('figure')
          .filter({ hasText: picture.caption });
        await figure.waitFor();
        assert.ok(
          await figure
            .locator('img.media-frame__image')
            .evaluate(async (img) => {
                await img.decode();
                return img.naturalWidth > 0;
              })
        );
        assert.ok(
          await page
            .getByText(/posted a picture/)
            .first()
            .isVisible()
        );
        await figure.getByRole('button', { name: 'View full picture' }).click();
        const download = page.getByRole('button', { name: 'Download', exact: true });
        await download.waitFor();
        assert.equal(await page.getByAltText(picture.caption, { exact: true }).count(), 2);
        await page.getByRole('button', { name: 'Close', exact: true }).last().click();
        await download.waitFor({ state: 'detached' });
        for (const name of ['Like', 'Comment', 'Recommend']) {
          assert.ok(
            await page
              .getByRole('button', { name: new RegExp(name, 'i') })
              .first()
              .isVisible(),
            name
          );
        }
        await page.goto(new URL('/', origin).href);
        await page
          .locator('figure')
          .filter({ hasText: picture.caption })
          .waitFor();
        await page
          .getByRole('button', { name: /comment/i })
          .first()
          .click();
        await page.getByPlaceholder('Enter your comment here...').first().waitFor();
        assert.equal(new URL(page.url()).pathname, '/');
        if (width === 1280) {
          await page.getByText('Rewards', { exact: true }).first().click();
          const reward = page.getByRole('link', {
            name: 'picture “Seeds in recycled cups”'
          });
          await reward.waitFor();
          assert.equal(await reward.getAttribute('href'), '/pictures/837');
          assert.ok(
            await page
              .getByText('I tried your idea.', { exact: true })
              .isVisible()
          );
        }
        await page
          .getByRole('link', { name: 'Open picture post' })
          .first()
          .click();
        await page.waitForURL('**/pictures/837');
        await page.goto(new URL('/pictures/99999', origin).href);
        await page.getByText('The page you requested does not exist').waitFor();
      } catch (error) {
        t.diagnostic(
          JSON.stringify({
            path: page.url(),
            requests: [...requests],
            errors,
            screen: (await page.locator('body').innerText()).slice(0, 1600)
          })
        );
        throw error;
      } finally {
        await page.close();
      }
    }
  }
);
