import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, stop } from 'esbuild';

const repo = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const shots = process.env.EARN_SHOTS;
const read = (file) => readFileSync(path.join(repo, file), 'utf8');

// Mount the real Earn section, store reducer, composer and recommendation
// controls. Hold each request until the test supplies a server response.
const contexts = `
import {useSyncExternalStore} from 'react';
import HomeReducer from './src/contexts/Home/reducer';
import HomeActions from './src/contexts/Home/actions';
import {initialEarnHomeState} from './src/contexts/Home/earnCache';
let version=0;
const listeners = new Set();
const subscribe = fn => {listeners.add(fn);return () => listeners.delete(fn)};
function notify() {version++;listeners.forEach(fn=>fn())}
const watch = store => select => {
  useSyncExternalStore(subscribe, ()=>version);
  return select(store);
};
const home={state:{...initialEarnHomeState,topMenuSection:'start'},actions:HomeActions(action=>{
  home.state=HomeReducer(home.state,action);
  window.home=home.state;
  notify();
})};
const key={myState:{userId:7, level:2, twinkleXP:80000, karmaPoints:311},
  helpers:{checkUserChange:id=>id!==key.myState.userId}};
const content={state:{},actions:{
  onSetContentState({contentType,contentId,newState}) {
    content.state[contentType+contentId]=newState; notify();
  },
  onRecommendContent({contentType,contentId,recommendations}) {
    const id=contentType+contentId;
    content.state[id]={...content.state[id], recommendations};notify();
  },
  onUploadComment:comment=>window.uploaded=comment
}};
const requests=window.requests={};
const pending=name=>payload=>new Promise((resolve,reject)=>{
  (requests[name] ||= []).push({payload,resolve,reject});
});
const app={requestHelpers:{
  auth:()=>({headers:{authorization:'h.'+btoa(JSON.stringify({sub:key.myState.userId,version:window.credential}))+'.s'}}),
  loadPicksStatus:async()=>({picksV2:true}),
  loadKarmaPoints:async()=>({picksV2:true}),
  skipEarnPreview:payload=>window.holdSkip?pending('skip')(payload):Promise.resolve(payload),
  loadEarnSubjects:pending('subjects'),loadSecondLookGems:pending('gems'),
  uploadComment:pending('reply'), recommendContent:pending('recommend'),
  editRecommendationNote:pending('note')
},user:{state:{myState:key.myState,loaded:true},actions:{
  onSetUserState:({newState})=>{Object.assign(key.myState,newState);notify()},
  onOpenSigninModal:()=>window.signedIn=true
}}};
window.viewer=id=>{
  key.myState.userId=id;
  content.state={};
  home.state=HomeReducer(home.state,{type:'RESET_FEEDS'});
  notify();
};
export const useAppContext=watch(app),useKeyContext=watch(key),useHomeContext=watch(home),
 useContentContext=watch(content),useChatContext=watch({state:{chatStatus:{}}}),
 useInputContext=watch({state:{},actions:{}});
`;

const fixture = `
import React from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {library} from '@fortawesome/fontawesome-svg-core';
import {faLock,faBolt,faHeart,faSpinner,faPaperPlane,faCheck,faArrowRight,faPaperclip,faStar,faTimes,faPencil} from '@fortawesome/pro-solid-svg-icons';
import {RootThemeProvider} from './src/theme/RootThemeProvider';
import {Center} from './src/containers/Home/Styles';
import Earn from './src/containers/Home/Earn';
library.add(faLock,faBolt,faHeart,faSpinner,faPaperPlane,faCheck,faArrowRight,faPaperclip,faStar,faTimes,faPencil);
const root=createRoot(document.getElementById('root'));
window.mount=visible=>root.render(visible?
  <MemoryRouter initialEntries={['/earn']}><RootThemeProvider>
    <main className={Center}><div style={{width:'100%',minWidth:0,maxWidth:'700px'}}><Earn/></div></main>
  </RootThemeProvider></MemoryRouter>:null);
window.mount(true);
`;

async function compile() {
  const mocks = {
    '~/contexts': contexts,
    '~/helpers/scrollAnchorRestorationCoordinator':
      'export const releaseScrollAnchorTopPin=()=>{};',
    '~/helpers/hooks/useScrollAnchorRestoration':
      'export const useScrollAnchorRestoration=()=>{};',
    '~/helpers/analytics': 'export const trackEvent=()=>{};',
    '~/helpers/featureHealthBeacon':
      'export const featureHealthErrorCode=()=>{}, reportFeatureHealth=()=>{};',
    '~/helpers': 'export const isMobile=()=>false,isTablet=()=>false;',
    '~/helpers/hooks':
      'export const useDraft=()=>({loadDraft:async()=>null,saveDraft(){},deleteDraft(){},cancelPendingSave(){}});',
    '~/helpers/hooks/useEmbedFileUpload':
      'export default ()=>({errorModalContent:{}});',
    '~/helpers/imageHelpers':
      'export const needsImageConversion=()=>false,convertToWebFriendlyFormat=()=>{};',
    '~/components/SponsoredHelp/CommentWandButton':
      'export const useCommentOpenWand=()=>({}),CommentWandTrigger=()=>null,CommentWandModal=()=>null;',
    '~/components/ErrorBoundary': 'export default ({children})=>children;',
    '~/components/Texts/UsernameText':
      'export default ({user,children})=>children||user.username;'
  };
  for (const name of [
    '../TopMenu',
    './Bounties',
    './Leaderboards',
    './Leaderboards/RewardBoards',
    './RewardPosts',
    './RecommendPosts',
    '~/components/ContentListItem',
    './ActivityBadge',
    './StatusTag',
    './ChangePicture',
    ...[
      'FilterBar',
      'ContentPreview',
      'Link',
      'Loading',
      'Modals/UserListModal',
      'Buttons/UploadButton',
      'Attachment',
      'Modals/ConfirmModal',
      'Texts/FullTextReveal',
      'Modals/AlertModal',
      'Modals/PhotoUploadModal',
      'Modals/UploadModal',
      'FileUploadStatusIndicator',
      'SponsoredHelp/WandDraftPreview'
    ].map((x) => '~/components/' + x)
  ])
    mocks[name] = 'export default ()=>null;';
  try {
    const result = await build({
      stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
      bundle: true,
      write: false,
      define: {
        'import.meta.env': '{"VITE_CLOUDFRONT_KEY":"example"}',
        'process.env.NODE_ENV': '"production"'
      },
      plugins: [
        {
          name: 'community',
          setup(builder) {
            builder.onResolve({ filter: /.*/ }, (args) => {
              if (Object.hasOwn(mocks, args.path))
                return { path: args.path, namespace: 'fixture' };
              if (args.path.startsWith('~/'))
                return builder.resolve(
                  path.join(repo, 'src', args.path.slice(2)),
                  { kind: args.kind, resolveDir: repo }
                );
            });
            builder.onLoad({ filter: /.*/, namespace: 'fixture' }, (args) => ({
              contents: mocks[args.path],
              loader: 'tsx',
              resolveDir: repo
            }));
          }
        }
      ]
    });
    return result.outputFiles[0].text;
  } finally {
    stop();
  }
}

test('Earn community previews', { timeout: 60000 }, async () => {
  const bundle = await compile();
  let chromium;
  try {
    ({ chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright'));
  } catch {
    ({ chromium } = require(
      path.join(homedir(), '.npm-packages/lib/node_modules/playwright')
    ));
  }
  const browser = await chromium
    .launch({ headless: true })
    .catch(() => chromium.launch({ channel: 'chrome', headless: true }));
  try {
    for (const [size, width, height] of [
      ['desktop', 1280, 720],
      ['mobile', 375, 812]
    ]) {
      const page = await browser.newPage({ viewport: { width, height } });
      page.setDefaultTimeout(3500);
      const errors = [];
      page.on('pageerror', (e) => {
        errors.push(e.message);
        console.error(e.stack);
      });
      await page.route('**/*', (route) => {
        const file = path.basename(new URL(route.request().url()).pathname);
        if (/^cover-(classic|training)\.jpg$/.test(file))
          return route.fulfill({
            path: path.join(repo, 'public/img/daily-reflection', file)
          });
        return /^(default-avatar(-[234])?|march-cover)\.png$/.test(file)
          ? route.fulfill({ path: path.join(repo, 'public/img', file) })
          : route.abort();
      });
      await page.setContent(
        '<base href="https://example.test/"><div id="scroll"><div id="root"></div></div>'
      );
      await page.addStyleTag({
        content:
          read('src/styles.css')
            .replace(/@import .*?;/, read('src/styles/twinkleUiTokens.css'))
            .replace(/@import .*?;/g, read('src/styles/v6FusionTokens.css')) +
          '#scroll{height:100vh;overflow-y:auto;overflow-anchor:none}#root{padding-top:5rem;min-height:150vh} @media(max-width:767px){#root{padding-top:1.5rem}}'
      });
      await page.addScriptTag({ content: bundle });
      const shot = async (name) => {
        await checkFit();
        if (!shots) return;
        mkdirSync(shots, { recursive: true });
        if (size === 'desktop' || !['note', 'feedback'].includes(name)) {
          await page.evaluate(() =>
            document.getElementById('scroll').scrollTo(0, 0)
          );
        }
        await page.screenshot({
          path: path.join(shots, size + '-' + name + '.png'),
          animations: 'disabled'
        });
      };
      await page.getByText('Worth recommending?', { exact: true }).waitFor();
      const subject = page.getByRole('article', { name: 'Answer Subjects' });
      const gem = page.getByRole('article', { name: 'Worth recommending?' });
      const reply = subject.getByRole('button', { name: 'Reply' });
      const recommend = gem.getByRole('button', {
        name: 'Recommend',
        exact: true
      });
      const note = gem.getByLabel('Recommendation note', { exact: true });
      const next = (card) => card.getByRole('button', { name: 'Next →' });
      async function resolve(name, data, index = 0) {
        await page.waitForFunction(
          ([name, index]) => window.requests[name]?.[index],
          [name, index]
        );
        await page.evaluate(
          ([name, index, data]) => window.requests[name][index].resolve(data),
          [name, index, data]
        );
      }
      async function checkFit() {
        const metrics = await page.evaluate(() => ({
          overflow:
            Math.max(
              document.documentElement.scrollWidth,
              document.getElementById('scroll').scrollWidth
            ) - window.innerWidth,
          avatars: [...document.querySelectorAll('img[alt=Thumbnail]')].map(
            (img) => {
              const { width, height } = img.getBoundingClientRect();
              return [width, height];
            }
          ),
          cards: [...document.querySelectorAll('article')].map((e) => [
            e.offsetLeft,
            e.offsetWidth,
            e.scrollWidth
          ]),
          small: [
            ...document.querySelectorAll(
              'article .tw-tactile-btn,article header button'
            )
          ]
            .filter((e) => e.offsetWidth && e.offsetHeight < 36)
            .map((e) => e.textContent),
          buttons: [...document.querySelectorAll('article button')]
            .filter(
              (e) =>
                e.offsetWidth &&
                e.getBoundingClientRect().right >
                  e.closest('article').getBoundingClientRect().right + 1
            )
            .map((e) => e.textContent)
        }));
        assert.equal(metrics.overflow, 0);
        assert.deepEqual(metrics.buttons, []);
        assert.deepEqual(metrics.small, []);
        for (const [, w, scroll] of metrics.cards) assert.ok(scroll <= w);
        if (metrics.avatars.length)
          assert.deepEqual(metrics.avatars, [
            [36, 36],
            [36, 36]
          ]);
        if (metrics.cards.length === 2) {
          assert.equal(
            metrics.cards[0][0] === metrics.cards[1][0],
            width === 375
          );
        }
      }
      const first = {
        id: 41,
        contentType: 'subject',
        numComments: 0,
        title: 'What makes a puzzle fair?',
        description:
          'I want players to feel stuck for a minute, then spot the trick. When would you offer a hint?',
        uploader: {
          id: 21,
          username: 'Mira',
          profilePicUrl: '/img/default-avatar-3.png'
        }
      };
      const second = {
        ...first,
        id: 42,
        title: 'Which colors feel like spring?',
        numComments: 3,
        description: 'I tried a softer palette. Which part would you change?',
        fileName: 'cover-classic.jpg',
        filePath: 'drawing'
      };
      const post = {
        id: 51,
        contentType: 'comment',
        rootType: 'subject',
        reasonKind: 'read_recently',
        content:
          'I let my brother play without instructions. The first place he stopped told me exactly where the tutorial needed work.',
        uploader: {
          id: 22,
          username: 'Juniper',
          profilePicUrl: '/img/default-avatar-4.png'
        },
        recommendations: []
      };
      const other = {
        ...post,
        id: 52,
        contentType: 'subject',
        reasonKind: 'second_look',
        title: 'A map of my neighborhood',
        content:
          'Every corner has a story. I asked my neighbors to mark their favorite places.',
        gemPick: { username: 'Lemon78717' },
        thumbUrl: 'https://example.test/img/cover-training.jpg'
      };
      const subjects = { subjects: [first, second] },
        gems = { posts: [post, other], picksV2: true };
      const mine = { userId: 7, username: 'Jamie', weight: 1 };
      await page.getByLabel('Loading Answer Subjects').waitFor();
      await shot('loading');
      await resolve('subjects', subjects);
      await resolve('gems', gems);
      await reply.waitFor();
      await recommend.waitFor();
      await page.waitForFunction(() =>
        [...document.images].every((img) => img.complete)
      );
      assert.equal(
        await subject.getByRole('link').getAttribute('href'),
        '/subjects/41'
      );
      assert.equal(
        await gem.getByRole('link').getAttribute('href'),
        '/comments/51'
      );
      await shot('populated');
      const message = 'I’d offer a hint after the same wrong move twice.';
      await subject.getByRole('textbox').fill(message);
      await reply.click();
      assert.equal(await next(subject).isDisabled(), true);
      assert.equal(await reply.getAttribute('aria-busy'), 'true');
      assert.equal(await page.getByText('✓ Reply posted!').count(), 0);
      await resolve('reply', { error: 'unavailable' });
      await subject.getByRole('alert').waitFor();
      assert.equal(await subject.getByRole('textbox').inputValue(), message);
      await reply.click();
      await recommend.click();
      assert.equal(await next(gem).isDisabled(), true);
      assert.equal(await recommend.getAttribute('aria-pressed'), 'false');
      await shot('pending');
      const payload = await page.evaluate(
        () => window.requests.reply[1].payload
      );
      assert.equal(payload.subjectId, 41);
      assert.equal(payload.parent.contentType, 'subject');
      assert.ok(payload.writingProvenance);
      assert.equal(payload.aiAssistant, 'Zero');
      await resolve(
        'reply',
        { comment: { id: 99, subjectId: 41, content: message } },
        1
      );
      await subject.getByText('✓ Reply posted!').waitFor();
      assert.equal(await page.evaluate(() => window.uploaded.id), 99);
      await resolve('recommend', { recommendations: [mine] });
      const reason =
        'Watching where the player stops is a clever way to test a tutorial.';
      await note.fill(reason);
      await checkFit();
      const noteActions = await gem
        .locator('form button:not([role="radio"])')
        .evaluateAll((buttons) =>
          buttons.map((button) => button.getBoundingClientRect().top)
        );
      assert.equal(noteActions.length, 3);
      assert.equal(
        new Set(noteActions).size,
        1,
        'Polish, Save and Dismiss fit one row'
      );
      await shot('note');
      await gem.getByRole('button', { name: /^Save/ }).click();
      await page.waitForFunction(() => window.requests.note?.length === 1);
      await gem
        .getByRole('button', { name: 'Next →', disabled: true })
        .waitFor();
      assert.equal(await next(gem).isDisabled(), true);
      assert.equal(await page.getByText(/KP earned/).count(), 0);
      await resolve('note', {
        recommendations: [{ ...mine, reason }],
        karmaPoints: 411,
        noteReward: { status: 'awarded', points: 100 }
      });
      await gem.getByText(/100 KP earned/).waitFor();
      await shot('confirmed');
      await page.evaluate(() => window.holdSkip = true);
      await next(subject).click();
      await next(gem).click();
      assert.equal(await next(subject).isDisabled(), true);
      assert.equal(await next(gem).isDisabled(), true);
      const [skipSubject, skipGem] = await page.evaluate(() =>
        window.requests.skip.map((request) => request.payload)
      );
      assert.deepEqual(skipSubject, {
        section: 'subject', expectedUserId: 7, contentType: 'subject', contentId: first.id
      });
      assert.deepEqual(skipGem, {
        section: 'secondLook', expectedUserId: 7, contentType: post.contentType, contentId: post.id
      });
      await resolve('skip', {}, 0);
      await subject.getByRole('alert').waitFor();
      await subject.getByText(first.title).waitFor();
      await resolve('skip', skipGem, 1);
      await page.evaluate(() => window.holdSkip = false);
      await next(subject).click();
      await subject.getByText('3 replies').waitFor();
      await gem.getByText('Recommended by Lemon78717').waitFor();
      await page.waitForFunction(
        () =>
          document.images.length === 4 &&
          [...document.images].every(
            (img) => img.complete && img.naturalWidth > 0
          )
      );
      assert.equal(
        await page
          .locator('article img[alt=""]')
          .evaluateAll((images) =>
            images.every((img) => img.height <= 60 && img.width <= 100)
          ),
        true
      );
      await shot('next');
      // Keep the surrounding page scrollable when the Earn section unmounts.
      await page.evaluate(() =>
        document.getElementById('scroll').scrollTo(0, 40)
      );
      assert.equal(
        await page.evaluate(() => document.getElementById('scroll').scrollTop),
        40
      );
      const previousBoxes = await page
        .locator('article')
        .evaluateAll((cards) =>
          cards.map((card) => card.getBoundingClientRect().toJSON())
        );
      await page.evaluate(() => window.mount(false));
      await subject.waitFor({ state: 'detached' });
      await page.evaluate(() => window.mount(true));
      await subject.getByText(second.title).waitFor();
      await gem.getByText(other.title).waitFor();
      assert.equal(await page.locator('[aria-label^=Loading]').count(), 0);
      assert.deepEqual(
        await page
          .locator('article')
          .evaluateAll((cards) =>
            cards.map((card) => card.getBoundingClientRect().toJSON())
          ),
        previousBoxes
      );
      await resolve('subjects', null, 1);
      await resolve('gems', null, 1);
      await gem.getByRole('alert').waitFor();
      await subject.getByText(second.title).waitFor();
      await gem.getByText(other.title).waitFor();
      await shot('refresh-error');
      await subject.getByText('Try again').click();
      await gem.getByText('Try again').click();
      await resolve('subjects', subjects, 2);
      await resolve('gems', gems, 2);
      await next(subject).click();
      await next(gem).click();
      await subject.getByText('All caught up').waitFor();
      await gem.getByText('All caught up').waitFor();
      await shot('caught-up');
      await page.evaluate(() => window.viewer(0));
      await subject.getByText('Sign in to reply').waitFor();
      await shot('guest');
      await gem.getByText('Sign in to recommend').click();
      assert.equal(await page.evaluate(() => window.signedIn), true);
      // A viewer switch while both reads are outstanding must discard both.
      await page.evaluate(() => window.viewer(8));
      await page.waitForFunction(
        () =>
          window.requests.gems.length === 4 &&
          window.requests.subjects.length === 4
      );
      await page.evaluate(() => window.viewer(9));
      await resolve('subjects', subjects, 3);
      await resolve('gems', gems, 3);
      await resolve('subjects', { subjects: [] }, 4);
      await resolve('gems', { posts: [] }, 4);
      await subject.getByText('All caught up').waitFor();
      await gem.getByText('All caught up').waitFor();
      assert.equal(
        await subject.getByRole('link').getAttribute('href'),
        '/subjects'
      );
      assert.equal(
        await gem.getByRole('link').getAttribute('href'),
        '/explore'
      );

      // The lists are still reachable, including from empty queues.
      await subject.getByText('See all →').click();
      await resolve('subjects', subjects, 5);
      await subject.getByText(first.title).waitFor();
      await subject.getByText(second.title).waitFor();
      assert.deepEqual(
        await subject
          .getByRole('link')
          .evaluateAll((links) =>
            links.map((link) => link.getAttribute('href'))
          ),
        ['/subjects/41', '/subjects/42']
      );
      await page.waitForFunction(() =>
        [...document.images].every((img) => img.complete)
      );
      await shot('subjects');
      await page.getByText('← Community').click();
      await resolve('subjects', subjects, 6);
      await resolve('gems', gems, 5);
      await gem.getByText('See all →').click();
      await page.getByText('Karma Scout', { exact: true }).waitFor();
      await resolve('gems', gems, 6);
      assert.deepEqual(await page.evaluate(() => [
        window.requests.subjects[0].payload,
        window.requests.gems[0].payload,
        window.requests.subjects[5].payload,
        window.requests.gems[6].payload
      ]), [true, true, false, false]);
      await page.getByText('← Community').click();
      await reply.waitFor();
      await recommend.waitFor();
      // Hold the refresh until a member interacts with the cached content.
      await subject.getByRole('textbox').fill('A draft about the puzzle');
      await recommend.click();
      await resolve(
        'recommend',
        { recommendations: [{ ...mine, userId: 9 }] },
        1
      );
      await note.fill(reason);
      await resolve('subjects', { subjects: [second] }, 7);
      await resolve('gems', { posts: [] }, 7);
      assert.equal(
        await subject.getByRole('textbox').inputValue(),
        'A draft about the puzzle'
      );
      assert.equal(await note.inputValue(), reason);
      await gem.getByRole('button', { name: /^Save/ }).click();
      await resolve(
        'note',
        {
          recommendations: [{ ...mine, userId: 9, reason }],
          noteReward: { status: 'rejected', rejectCode: 'post_not_worthy' }
        },
        1
      );
      await gem
        .getByText(/applies when recommending thoughtful posts/)
        .waitFor();
      assert.equal(await page.getByText(/KP earned/).count(), 0);
      await shot('feedback');

      await reply.click();
      await page.waitForFunction(() => window.requests.reply.length === 3);
      await page.evaluate(() => window.mount(false));
      await subject.waitFor({ state: 'detached' });
      await page.evaluate(() => window.mount(true));
      await subject.getByText('Posting reply…').waitFor();
      assert.equal(await reply.count(), 0);
      await resolve('reply', { comment: { id: 100, subjectId: 41 } }, 2);
      await subject.getByText('✓ Reply posted!').waitFor();
      await resolve('subjects', { subjects: [second] }, 8);
      await resolve('gems', { posts: [other] }, 8);
      await page.waitForFunction(
        () =>
          window.home.communityCache.subjects[0]?.id === 42 &&
          window.home.secondLookCache.posts[0]?.id === 52
      );
      await subject.getByText('✓ Reply posted!').waitFor();
      await gem
        .getByText(/applies when recommending thoughtful posts/)
        .waitFor();

      // Leave *after* confirmation. Both responses omit the completed items.
      const cardRects = () =>
        page
          .locator('article')
          .evaluateAll((cards) =>
            cards.map((card) => card.getBoundingClientRect().toJSON())
          );
      const remount = async () => {
        await page.evaluate(() => window.mount(false));
        await subject.waitFor({ state: 'detached' });
        await page.evaluate(() => window.mount(true));
        await subject.waitFor();
      };
      await page.evaluate(() =>
        document.getElementById('scroll').scrollTo(0, 40)
      );
      const postedBoxes = await cardRects();
      await remount();
      await subject.getByText('✓ Reply posted!').waitFor();
      await resolve('subjects', { subjects: [second] }, 9);
      await resolve('gems', { posts: [other] }, 9);
      await page.evaluate(
        () =>
          new Promise((done) =>
            requestAnimationFrame(() => requestAnimationFrame(done))
          )
      );
      await subject.getByText(first.title).waitFor();
      await subject.getByText('✓ Reply posted!').waitFor();
      await gem
        .getByText(/applies when recommending thoughtful posts/)
        .waitFor();
      assert.deepEqual(await cardRects(), postedBoxes);
      await next(subject).click();
      await subject.getByText(second.title).waitFor();
      await gem
        .getByText(/applies when recommending thoughtful posts/)
        .waitFor();
      await next(gem).click();
      await gem.getByText(other.title).waitFor();
      await recommend.click();
      await resolve(
        'recommend',
        { recommendations: [{ ...mine, userId: 9 }] },
        2
      );
      const mapNote =
        'The neighbors’ favorite spots make this map feel personal.';
      await note.fill(mapNote);
      await gem.getByRole('button', { name: /^Save/ }).click();
      await resolve(
        'note',
        {
          recommendations: [{ ...mine, userId: 9, reason: mapNote }],
          karmaPoints: 421,
          noteReward: { status: 'awarded', points: 10 }
        },
        2
      );
      await gem.getByText(/\+10 KP earned/).waitFor();

      // A failure while away must be visible alongside the original draft.
      const draft = 'Try adding pale pink to the green leaves.';
      await subject.getByRole('textbox').fill(draft);
      await reply.click();
      await page.waitForFunction(() => window.requests.reply.length === 4);
      await page.evaluate(() => window.mount(false));
      await subject.waitFor({ state: 'detached' });
      await resolve('reply', { error: 'unavailable' }, 3);
      await page.evaluate(() => window.mount(true));
      await subject.getByRole('alert').waitFor();
      assert.equal(await subject.getByRole('textbox').inputValue(), draft);
      await gem.getByText(/\+10 KP earned/).waitFor();
      await resolve('subjects', { subjects: [] }, 10);
      await resolve('gems', { posts: [] }, 10);
      await shot('reply-error');
      await subject.getByRole('textbox').fill('New draft');
      assert.equal(await subject.getByRole('alert').count(), 0);
      await reply.click();
      await page.waitForFunction(() => window.requests.reply.length === 5);
      await page.evaluate(() => {
        window.credential = 2;
      });
      await resolve('reply', { comment: { id: 101, subjectId: 42 } }, 4);
      await page.waitForFunction(
        () => !window.home.communityCache.pendingReply
      );
      assert.equal(await subject.getByRole('alert').count(), 0);
      assert.equal(await page.evaluate(() => window.uploaded.id), 100);
      await page.waitForFunction(
        () =>
          document.querySelector(
            'article[aria-label="Answer Subjects"] textarea'
          )?.value === ''
      );

      await gem.getByText('See all →').click();
      await page.getByText('Karma Scout', { exact: true }).waitFor();
      await page.evaluate(() => window.viewer(10));
      await subject.waitFor();
      await resolve('subjects', subjects, 11);
      await resolve('gems', gems, 12);
      await recommend.click();
      await resolve(
        'recommend',
        { recommendations: [{ ...mine, userId: 10 }] },
        3
      );
      await note.fill(reason);
      await remount();
      await resolve('subjects', subjects, 12);
      await resolve('gems', { posts: [other, post] }, 13);
      await note.waitFor();
      assert.equal(await note.inputValue(), reason);
      await gem.getByRole('button', { name: /^Save/ }).click();
      await resolve(
        'note',
        {
          recommendations: [{ ...mine, userId: 10, reason }],
          noteReward: { status: 'pending' }
        },
        3
      );
      await gem.getByText('Checking for KP…').waitFor();
      await gem
        .getByRole('button', { name: 'Next →', disabled: false })
        .waitFor();
      assert.equal(
        await gem.locator('[aria-pressed=true]').isDisabled(),
        false
      );
      await shot('judging');
      await next(gem).click();
      await gem.getByText(other.title).waitFor();
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
