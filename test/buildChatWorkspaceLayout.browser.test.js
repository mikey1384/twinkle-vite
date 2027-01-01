import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(
  process.env.PLAYWRIGHT_MODULE ||
    '/Users/mikey/.npm-packages/lib/node_modules/playwright'
);
const repo = fileURLToPath(new URL('..', import.meta.url));
const artifacts = process.env.BUILD_CHAT_LAYOUT_ARTIFACTS;
const baseline = process.env.BUILD_CHAT_LAYOUT_BASELINE === '1';
const fixture = `
import React, {useState, useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {library} from '@fortawesome/fontawesome-svg-core';
import {faBolt, faRobot, faLock, faUsers, faGlobe, faChevronDown, faChevronRight, faArrowLeft, faSliders, faSparkles, faCheck, faFlag, faTimes, faWrench, faHourglassHalf, faWandMagicSparkles, faInfoCircle, faUpload, faPaperPlane, faLayerGroup, faGear, faCompress, faExpand, faSpinner, faEye, faClockRotateLeft, faRotateRight, faUsersLine, faComments, faCodeBranch, faCopy, faVolume, faPause, faTimesCircle, faChevronUp, faExclamationTriangle} from '@fortawesome/pro-solid-svg-icons';
import ChatPanel from './src/containers/Build/Editor/ChatPanel';
import Shell from './src/components/ArtifactWorkspace/ArtifactWorkspaceShell';
library.add(faBolt, faRobot, faLock, faUsers, faGlobe, faChevronDown, faChevronRight, faArrowLeft, faSliders, faSparkles, faCheck, faFlag, faTimes, faWrench, faHourglassHalf, faWandMagicSparkles, faInfoCircle, faUpload, faPaperPlane, faLayerGroup, faGear, faCompress, faExpand, faSpinner, faEye, faClockRotateLeft, faRotateRight, faUsersLine, faComments, faCodeBranch, faCopy, faVolume, faPause, faTimesCircle, faChevronUp, faExclamationTriangle);
const noop = () => {};
const now = Math.floor(Date.now() / 1000);
const CHAT = [
 ['user','make a room escape game with a clock puzzle'],
 ['assistant','Your room is ready. You start in an old study with a locked desk, a stopped clock and a strange painting.'],
 ['user','add a second room'],
 ['assistant','Done! The bookcase now slides open to a hidden workshop.\\n\\nTry this: set the clock to **7:45**, then look behind the painting.'],
 ['user','can the key be harder to find?'],
 ['assistant','I moved the key inside the music box. Players have to play the right three notes first. Want a hint button too?']
].map(([role,content],i)=>({id:i+1,role,content,createdAt:now-3600+i*300,codeGenerated:null}));
const options = ['auto', 'light', 'medium', 'heavy'].map((mode,i) => ({model:['auto','gpt-6.1-terra','claude-sonnet-5-6','claude-opus-5-6'][i], mode, label:mode, description:mode, defaultReasoningEffort:'medium', supportedReasoningEfforts:['medium'], typicalCallEnergyUnits:1000, handoffReserveEnergyUnits:1000}));
const policy = {energyPercent:57, energySegments:5, energySegmentsRemaining:2.85, energyUnitsRemaining:684000, dailyEnergyUnits:1200000};
const copilot = {limits:{maxProjectBytes:10000000,maxPublishedBuildStorageBytes:100000000,maxRuntimeFileStorageBytes:10000000,maxFilesPerProject:100,maxFileLines:2000,maxRuntimeFileBytes:1000000},usage:{currentProjectBytes:2000,projectBytesRemaining:9998000,publishedBuildStorageBytes:10000,publishedBuildStorageRemaining:99990000,publishedBuildCount:1,runtimeFileStorageBytes:1000,runtimeFileStorageRemaining:9999000,runtimeFileCount:2,projectFileCount:4}};
function makePlan(config) {
 return {buildId:42,mode:'large',status:config.proposal?'awaiting_confirmation':'running',summary:'Word Search adventure',createdByUserId:1,createdAt:500,updatedAt:900,currentBigChunkId:'m3',currentChunkId:'s3',plan:{version:1,mode:'large',kind:'roadmap',title:config.long?'The Super Ultimate Word Search Adventure With Daily Challenges And A Community Collection':'Word Search: Adventure',energyDays:6,chunks:Array.from({length:7},(_,i)=>({id:'m'+(i+1),kind:'big_chunk',title:['Find your first words','A new adventure map','Daily puzzles and rewards','More worlds to discover','A collection of words','A polished title screen','Play with friends'][i],playable:'A complete puzzle you can play',energyDays:0.75,status:config.proposal?'pending':i<2?'completed':i===2?'in_progress':'pending',completedAt:!config.proposal&&i<2?800+i:null,stall:i===2&&config.stalled?{at:900,reason:'unverified'}:null,chunks:[{id:'s'+(i+1),kind:'chunk',title:'Complete the puzzle, save progress and collect rewards without losing your place.',status:config.proposal?'pending':i<2?'completed':'in_progress',chunks:[]}]}))}};
}
function Fixture() {
 const [config,setConfig]=useState({width:320,height:490,stalled:false,long:false,owner:true,generating:false});
 const [draft,setDraft]=useState('Please keep the adventure map colorful.');
 const [refs,setRefs]=useState([]), [feedback,setFeedback]=useState([]);
 const [mode,setMode]=useState({model:'auto',mode:'auto',reasoningEffort:'medium'});
 const [visibility,setVisibility]=useState('private');
 const chatScrollRef=useRef(null), chatEndRef=useRef(null);
 window.setLayoutCase=patch=>setConfig(previous=>({...previous,...patch}));
 window.chatGeometry=()=>({height:chatScrollRef.current.clientHeight,top:chatScrollRef.current.scrollTop,scrollHeight:chatScrollRef.current.scrollHeight});
 window.wordsShown=()=>{const room=chatScrollRef.current.getBoundingClientRect(),lines=new Set(),last=new Set();const walk=document.createTreeWalker(chatScrollRef.current,NodeFilter.SHOW_TEXT);for(let node;(node=walk.nextNode());){if(!node.data.trim()||/ago$|just now/i.test(node.data))continue;const range=document.createRange();range.selectNodeContents(node);for(const line of range.getClientRects())if(line.width>2&&line.top>=room.top-1&&line.bottom<=room.bottom+1){lines.add(Math.round(line.top));if(/music box/.test(node.data))last.add(Math.round(line.top));}}return {lines:lines.size,newest:last.size};};
 window.scrollChat=top=>{chatScrollRef.current.scrollTop=top;};
 window.actions ||= [];
 window.fixtureContext={requestHelpers:{loadLatestBuildReplyShow:async()=>null,setLumineHeaderMinimized:async value=>({lumineHeaderMinimized:value}),prepareBuildChatAppReferences:async()=>({apps:[]})},user:{state:{myState:{lumineHeaderMinimized:false}},actions:{onSetLumineHeaderMinimized:noop}}};
 const [sheetOpen,setSheetOpen]=useState(true); window.setSheetOpen=setSheetOpen;
 const inSheet=chat=>!config.phone?chat():<Shell mode="page" title="Room Escape" badge="Draft" onReload={noop} versionNav={{onHistory:noop,historyLabel:'Version history'}} tabs={['Preview','Code','Changes','Manual'].map(label=>({id:label.toLowerCase(),label}))} activeTabId="preview" onTabChange={noop} enableFullscreen
  mobileSheetInitialSize={config.opensHalf?'half':'tall'} mobileSheetOpen={sheetOpen} onMobileSheetOpenChange={setSheetOpen} mobileChatTriggerLabel="Lumine" stageSlot={<div style={{height:'100%',background:'#14110f',color:'#d8c39a',padding:20,font:'700 17px Arial'}}>The Watchmaker's Study</div>} conversationSlot={({narrow,closeSheet,sheetSize})=>chat({sheetSize,peoplePanel:<div/>,versionsPanel:<div/>,onSeeApp:narrow?closeSheet:undefined})} />;
 return <MemoryRouter><main style={{height:config.height,width:config.width,display:'grid',gridTemplateRows:'minmax(0,1fr)',border:'1px solid #e3e7ef',borderRadius:12,overflow:'hidden'}}>
 {inSheet(extra=><ChatPanel {...extra} buildId={42} isOwner={config.owner} runMode="user" generating={config.generating} generatingStatus={null} assistantStatusSteps={[]} runEvents={[]} pageFeedbackEvents={[]} runError={null} activeStreamMessageIds={[]}
 messages={config.phone?CHAT:Array.from({length:10},(_,i)=>({id:i+1,role:i%2?'assistant':'user',content:i%2?'I saved the daily puzzle and the adventure map. The next step is the reward screen.':'Please keep going with the next part.',createdAt:800+i,codeGenerated:null}))}
 executionPlan={makePlan(config)} copilotPolicy={copilot} aiUsagePolicy={policy}
 lumineModelSelectionControl={{value:mode,savedValue:mode,modelOptions:options,loading:false,error:'',onSave:value=>{window.actions.push(['mode',value]);setMode(value);}}}
 lumineChatVisibilityControl={{value:visibility,savedValue:visibility,loading:false,error:'',choiceRecorded:true,onSave:value=>{window.actions.push(['visibility',value]);setVisibility(value);}}}
 chatScrollRef={chatScrollRef} chatEndRef={chatEndRef} onChatScroll={noop} draftMessage={draft} onDraftMessageChange={setDraft}
 draftAppReferences={refs} onDraftAppReferencesChange={setRefs} draftCommentFeedback={feedback} onDraftCommentFeedbackChange={setFeedback}
 onSendMessage={async message=>{window.actions.push(['message',message]);return true;}} onContinueScopedPlan={noop} onCancelScopedPlan={noop} onRoadmapAction={async request=>{window.actions.push(['plan',request]);setConfig(previous=>({...previous,generating:true}));}}
 onAcceptFollowUpPrompt={noop} onDismissFollowUpPrompt={noop} onOpenBuildChatUpload={noop} uploadInFlight={false} runtimeUploadsModalShown={false} runtimeUploadAssets={[]} runtimeUploadsNextCursor={null} runtimeUploadsLoading={false} runtimeUploadsLoadingMore={false} runtimeUploadsError="" runtimeUploadDeletingId={null} onOpenRuntimeUploadsManager={()=>window.actions.push(['uploads'])} onCloseRuntimeUploadsManager={noop} onLoadMoreRuntimeUploads={noop} onDeleteRuntimeUpload={noop} onCreateGeneratedRuntimeAsset={noop} twinkleCoins={10000} purchasingGenerationReset={false} generationResetError="" onPurchaseGenerationReset={noop} onStopGeneration={noop} onFixRuntimeObservationMessage={noop} onDeleteMessage={noop}/>)}
 </main></MemoryRouter>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
`;

// The page can't fetch the site's imported tokens here, so they are put in place.
function siteStyles(file = path.join(repo, 'src/styles.css')) {
  return readFileSync(file, 'utf8').replace(
    /@import '(\.[^']+)';/g,
    (_, next) => siteStyles(path.join(path.dirname(file), next))
  );
}

let compiled;
async function bundle() {
  if (compiled) return compiled;
  // The layout owners, Header/Energy, plan, composer, Modal and controls are real.
  // Services, unopened auxiliary panels and message rendering have no live effects.
  const nullComponent = 'export default function Empty(){return null;}';
  const stubs = {
    '~/contexts': `export const useAppContext=fn=>fn(window.fixtureContext); export const useKeyContext=fn=>fn({myState:{userId:1}}); export const useViewContext=fn=>fn({state:{aiFeaturesDisabled:false,aiDisabledNotice:'',audioKey:''},actions:{onSetAudioKey(){}}});`,
    '~/components/ContentActions': `export {default as TactileActionButton,getTactileActionClass} from '~/components/ContentActions/TactileActionButton';`,
    '~/helpers/hooks': `import {useState} from 'react'; export const useLazyLoad=()=>{}; export const useOutsideClick=()=>{}; export const useOutsideTap=()=>{};`,
    '~/helpers': `export const isMobile=()=>false; export const isTablet=()=>false; export const throttle=fn=>fn;`,
    '~/theme/hooks/useRoleColor': `export const useRoleColor=()=>({color:'blue',rgba:'#2563eb',getColor:()=> '#2563eb'});`,
    '~/components/ErrorBoundary': `export default function ErrorBoundary({children}){return children;}`,
    '~/components/LumineRescueEntry': nullComponent,
    '~/components/AiEnergyDashboardModal': nullComponent,
    '~/components/Modals/RechargeAiEnergyConfirmModal': nullComponent,
    // What a message can embed. None do here; the bubbles and text are real.
    './EmbeddedComponent': nullComponent,
    './EmbeddedComponent/InternalComponent/AICardComponent/AICardGroupComponent': nullComponent,
    '~/components/Texts/UsernameText': nullComponent,
    '~/components/Emoji/StandardEmojiImage': nullComponent,
    '~/components/Emoji/TwinkleEmojiImage': nullComponent,
    '~/components/PdfAttachment/Link': nullComponent,
    './LazyCodeBlockWrapper': nullComponent,
    '~/helpers/assistantVoice': `export const useUserReadAloudVoice=()=>'zero';`,
    './RuntimeUploadsModal': nullComponent,
    './BranchSendToOwnerStrip': nullComponent,
    '../BranchMainUpdateNotice': nullComponent,
    '../ThreeVendorUpgradeNotice': nullComponent,
    './AppReferencePicker': nullComponent
  };
  const result = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'transform',
    loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.svg': 'dataurl', '.webp': 'dataurl', '.gif': 'dataurl', '.mp3': 'dataurl', '.woff2': 'dataurl', '.ttf': 'dataurl' },
    define: {
      'process.env.NODE_ENV': '"development"',
      'import.meta.env': '{}'
    },
    plugins: [
      {
        name: 'workspace-fixture',
        setup(builder) {
          if (baseline)
            builder.onLoad(
              {
                filter:
                  /ChatPanel\/(index\.tsx|Header\.tsx|Composer\.tsx|Roadmap\/index\.tsx|Roadmap\/RoadmapPanel\.tsx)$/
              },
              (args) => ({
                contents: execFileSync(
                  'git',
                  ['show', 'HEAD:' + path.relative(repo, args.path)],
                  { cwd: repo, encoding: 'utf8' }
                ),
                loader: 'tsx'
              })
            );
          builder.onResolve({ filter: /.*/ }, (args) => {
            if (args.path in stubs)
              return { path: args.path, namespace: 'fixture' };
            if (args.path.startsWith('~/'))
              return builder.resolve(
                path.join(repo, 'src', args.path.slice(2)),
                { resolveDir: repo, kind: args.kind }
              );
          });
          builder.onLoad({ filter: /.*/, namespace: 'fixture' }, (args) => ({
            contents: stubs[args.path],
            loader: 'jsx',
            resolveDir: repo
          }));
        }
      }
    ]
  });
  compiled = result.outputFiles[0].text;
  return compiled;
}

async function settle(page, config) {
  await page.evaluate((config) => window.setLayoutCase(config), config);
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
  );
}

// A 360px Android phone. The workspace is 499px tall, 259px once the keyboard
// is open. Lumine's words used to get 43px of it.
for (const [engine, browserType] of Object.entries({ chromium, webkit })) {
  test(
    `On a phone most of the sheet is the conversation (${engine})`,
    { timeout: 60000 },
    async () => {
      const browser = await browserType.launch({ timeout: 10000 });
      const rows = {};
      try {
        const page = await browser.newPage({
          viewport: { width: 360, height: 640 },
          deviceScaleFactor: 2
        });
        page.setDefaultTimeout(5000);
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.route('**/*', (route) =>
          route.request().url() === 'http://localhost:3000/'
            ? route.fulfill({
                contentType: 'text/html',
                body: '<!doctype html><div id="root"></div><div id="outer-layer"></div>'
              })
            : route.abort()
        );
        await page.goto('http://localhost:3000/');
        await page.addStyleTag({
          content:
            siteStyles() +
            'body{margin:0;padding:6px;font-family:Arial}*{box-sizing:border-box}#root .aw-sheet-handle{background:#fff}'
        });
        await page.addScriptTag({ content: await bundle() });
        await page.getByRole('textbox', { name: 'Message Lumine' }).waitFor();
        const phone = { phone: true, width: 348, height: 499, stalled: true };
        const shot = async (name) => {
          await page.waitForTimeout(260);
          const chat = await page.evaluate(() => window.chatGeometry());
          const sheet = await page.locator('aside').boundingBox();
          rows[name] = {
            chat: chat.height,
            sheet: Math.round(sheet.height),
            ...(await page.evaluate(() => window.wordsShown()))
          };
          const box = await page
            .getByRole('textbox', { name: 'Message Lumine' })
            .boundingBox();
          const main = await page.locator('main').boundingBox();
          rows[name].inputShown =
            box.y >= main.y && box.y + box.height <= main.y + main.height;
          rows[name].tabsApart = await page.evaluate(() =>
            [...document.querySelectorAll('aside [role="tablist"] button, aside [aria-label="Switch communication mode"] button')]
              .every((tab) => tab.scrollWidth <= tab.clientWidth + 1)
          );
          rows[name].atEnd = chat.top + chat.height >= chat.scrollHeight - 2;
          if (artifacts) {
            mkdirSync(artifacts, { recursive: true });
            await page.locator('main').screenshot({
              path: path.join(artifacts, `${engine}-phone-${name}.png`)
            });
          }
        };
        await settle(page, phone);
        await shot('reading');
        const input = page.getByRole('textbox', { name: 'Message Lumine' });
        await input.focus();
        await settle(page, { height: 259 });
        await shot('typing');
        await input.blur();
        await settle(page, { height: 499, width: 308 });
        await shot('small');
        await settle(page, { height: 499, width: 348 });
        if (baseline) return;
        const handle = page.getByRole('button', {
          name: /^(Shrink|Enlarge) conversation$/
        });
        const drag = async (by) => {
          const box = await handle.boundingBox();
          const y = box.y + box.height / 2;
          await page.mouse.move(180, y);
          await page.mouse.down();
          await page.mouse.move(180, y + by / 2, { steps: 4 });
          await page.mouse.move(180, y + by, { steps: 4 });
          await page.waitForTimeout(150);
          await page.mouse.up();
        };
        await drag(170);
        await shot('half');
        await settle(page, { stalled: false });
        await shot('half-no-choice');
        await settle(page, { stalled: true });
        await drag(-170);
        await shot('tall-again');
        assert.deepEqual(rows['tall-again'], rows.reading);
        await handle.click();
        await shot('tapped');
        assert.equal(rows.tapped.sheet, rows.half.sheet, 'a tap shrinks it');
        await drag(240);
        await page.getByRole('button', { name: 'Lumine', exact: true }).click();
        await handle.click();
        await page.getByRole('button', { name: 'See app' }).click();
        await page.locator('aside').waitFor({ state: 'hidden' });
        const open = async (next) => {
          await page.evaluate((value) => window.setSheetOpen(value), next);
          await page
            .locator('aside')
            .waitFor({ state: next ? 'visible' : 'hidden' });
        };
        const sheetState = () =>
          page.locator('aside').evaluate((aside) => ({
            size: aside.dataset.size,
            height: aside.style.height,
            dragging: aside.dataset.dragging || ''
          }));
        const fresh = { size: 'tall', height: '', dragging: '' };
        await open(true);
        assert.deepEqual(await sheetState(), fresh, 'it opens tall again');

        // It can close in the middle of a drag; the handle still works after.
        const grip = await handle.boundingBox();
        await page.mouse.move(180, grip.y + 8);
        await page.mouse.down();
        await page.mouse.move(180, grip.y + 90, { steps: 4 });
        await open(false);
        await page.mouse.up();
        await open(true);
        assert.deepEqual(await sheetState(), fresh, 'no left-over drag');
        await page.waitForTimeout(260);
        await handle.click();
        assert.equal((await sheetState()).size, 'half', 'a tap still works');
        await handle.click();

        // A short phone, then a sideways one: settings are there until typing.
        const settings = page.getByRole('button', {
          name: 'Settings',
          exact: true
        });
        for (const [name, view] of Object.entries({
          'short-phone': { height: 322, width: 363 },
          sideways: { height: 250, width: 655 }
        })) {
          await page.setViewportSize({ width: view.width + 12, height: 640 });
          await settle(page, view);
          await shot(name);
          assert.ok(rows[name].tabsApart, `${name}: the tabs fit`);
          assert.ok(rows[name].inputShown, `${name}: message box is shown`);
          const room = await page.locator('aside').boundingBox();
          const spot = await settings.boundingBox();
          assert.ok(spot, `${name}: settings are there`);
          assert.ok(
            spot.x + spot.width <= room.x + room.width,
            `${name}: settings fit`
          );
          await input.focus();
          await settings.waitFor({ state: 'hidden' });
          await input.blur();
          await settings.waitFor({ state: 'visible' });
        }

        // Closing it in the middle of typing does not leave settings hidden.
        await input.focus();
        await settings.waitFor({ state: 'hidden' });
        await open(false);
        await open(true);
        await settings.waitFor({ state: 'visible' });

        // Turning the phone moves the settings row, not what is open in it.
        await settings.click();
        const dialog = page.getByRole('dialog');
        await dialog.waitFor();
        await dialog.evaluate((node) => (node.dataset.same = 'yes'));
        await settle(page, { height: 499, width: 348 });
        assert.equal(
          await dialog.evaluate((node) => node.dataset.same),
          'yes',
          'settings stay open'
        );
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        await settings.waitFor({ state: 'visible' });

        // Other screens open at half with no close button: a tap closes them.
        await page.setViewportSize({ width: 360, height: 640 });
        await settle(page, { ...phone, opensHalf: true });
        await page
          .getByRole('button', { name: /^Collapse conversation$/ })
          .click();
        await page.locator('aside').waitFor({ state: 'hidden' });
        for (const [name, least] of Object.entries({
          reading: 220,
          typing: 80,
          small: 220,
          half: 85,
          'half-no-choice': 120
        })) {
          assert.ok(rows[name].chat >= least, `${name}: ${rows[name].chat}`);
          assert.ok(rows[name].newest >= 2, `${name}: ${rows[name].newest} lines of the newest reply`);
          assert.ok(rows[name].inputShown, `${name}: message box is shown`);
          assert.ok(rows[name].tabsApart, `${name}: the tabs fit`);
          assert.ok(rows[name].atEnd, `${name}: the newest words are shown`);
        }
        assert.deepEqual(errors, []);
      } finally {
        await browser.close();
        if (artifacts) {
          mkdirSync(artifacts, { recursive: true });
          writeFileSync(
            path.join(artifacts, `${engine}-phone.json`),
            JSON.stringify(rows, null, 1)
          );
        }
      }
    }
  );
}

for (const [engine, browserType] of Object.entries({ chromium, webkit })) {
  test(
    `Lumine gives chat and plan usable space and preserves actions (${engine})`,
    { timeout: 90000 },
    async () => {
      const script = await bundle();
      const browser = await browserType.launch({
        headless: true,
        timeout: 10000
      });
      const measurements = [];
      try {
        const page = await browser.newPage({
          viewport: { width: 1280, height: 800 }
        });
        page.setDefaultTimeout(5000);
        const errors = [];
        page.on('pageerror', (error) => {
          errors.push(error.message);
          process.stderr.write(error.stack + '\n');
        });
        await page.route('**/*', (route) =>
          route.request().url() === 'http://localhost:3000/'
            ? route.fulfill({
                contentType: 'text/html',
                body: '<!doctype html><html><head></head><body><div id="root"></div><div id="outer-layer"></div></body></html>'
              })
            : route.abort()
        );
        await page.goto('http://localhost:3000/');
        await page.addStyleTag({
          content:
            siteStyles() +
            'body{margin:0;padding:12px;background:#f1f5f9;font-family:Arial}*{box-sizing:border-box}'
        });
        await page.addScriptTag({ content: script });
        if (baseline) {
          await page.getByRole('textbox', { name: 'Message Lumine' }).waitFor();
          const before = await page.evaluate(() => ({
            chat: window.chatGeometry(),
            scrollAreas: [...document.querySelectorAll('main *')]
              .filter(
                (el) =>
                  getComputedStyle(el).overflowY === 'auto' &&
                  el.scrollHeight > el.clientHeight
              )
              .map((el) => ({
                label: el.getAttribute('aria-label'),
                height: el.clientHeight,
                scrollHeight: el.scrollHeight
              }))
          }));
          assert.deepEqual(errors, []);
          mkdirSync(artifacts, { recursive: true });
          writeFileSync(
            path.join(artifacts, engine + '-before.json'),
            JSON.stringify(before, null, 2)
          );
          await page.locator('main').screenshot({
            path: path.join(artifacts, engine + '-before-320.png')
          });
          return;
        }
        await page.getByRole('button', { name: /Open build plan/ }).waitFor();
        for (const config of [
          { width: 320, height: 490, viewport: [1280, 800] },
          { width: 336, height: 600, viewport: [360, 780] },
          { width: 366, height: 400, viewport: [390, 540] },
          { width: 380, height: 330, viewport: [844, 390] },
          { width: 620, height: 720, viewport: [1440, 900] }
        ]) {
          await page.setViewportSize({
            width: config.viewport[0],
            height: config.viewport[1]
          });
          await settle(page, {
            ...config,
            stalled: false,
            long: true,
            generating: false
          });
          const geometry = await page.evaluate(() => window.chatGeometry());
          measurements.push({
            ...config,
            chatHeight: geometry.height,
            scrollTop: geometry.top,
            scrollHeight: geometry.scrollHeight
          });
          assert.ok(
            geometry.height >= (config.height <= 330 ? 85 : 160),
            `chat too short: ${JSON.stringify(measurements.at(-1))}`
          );
          assert.equal(
            await page
              .locator('main')
              .evaluate((el) => el.scrollWidth > el.clientWidth + 1),
            false,
            'no horizontal overflow'
          );
          const input = page.getByRole('textbox', { name: 'Message Lumine' });
          assert.equal(
            await input.inputValue(),
            'Please keep the adventure map colorful.'
          );
          const box = await input.boundingBox(),
            main = await page.locator('main').boundingBox();
          assert.ok(
            box.y + box.height <= main.y + main.height,
            'composer stays in the workspace'
          );
          await page.evaluate(() => window.scrollChat(35));
          const oldTop = (await page.evaluate(() => window.chatGeometry())).top;
          const open = page.getByRole('button', { name: /Open build plan/ });
          await open.click();
          const plan = page.getByRole('region', {
            name: 'Build plan workspace'
          });
          await plan.waitFor();
          const planScroll = plan.locator('section').first();
          assert.ok(
            (await planScroll.evaluate((el) => el.clientHeight)) >
              config.height - 60,
            'plan gets the whole workspace'
          );
          assert.match(
            await plan.locator('h3').innerText(),
            /^The Super Ultimate Word Search/
          );
          assert.equal(
            await input.isVisible(),
            false,
            'chat input does not compete with the plan'
          );
          await plan
            .getByRole('button', { name: 'Stop build plan', exact: true })
            .scrollIntoViewIfNeeded();
          await plan
            .getByRole('button', { name: 'Stop build plan', exact: true })
            .click();
          await plan
            .getByRole('button', { name: 'Keep it', exact: true })
            .click();
          if (artifacts && config.width === 320) {
            mkdirSync(artifacts, { recursive: true });
            await planScroll.evaluate((el) => (el.scrollTop = 0));
            await page.locator('main').screenshot({
              path: path.join(artifacts, engine + '-plan-320.png')
            });
          }
          await plan
            .getByRole('button', { name: 'Back to conversation' })
            .click();
          assert.equal(
            await input.inputValue(),
            'Please keep the adventure map colorful.'
          );
          assert.equal(
            (await page.evaluate(() => window.chatGeometry())).top,
            oldTop,
            'chat scroll is preserved'
          );
          assert.equal(
            await open.evaluate((el) => el === document.activeElement),
            true,
            'focus returns to the opener'
          );
          if (config.width < 480) {
            await page
              .getByRole('button', { name: 'Settings', exact: true })
              .click();
            const dialog = page.getByRole('dialog', {
              name: 'Lumine settings'
            });
            await dialog.waitFor();
            await dialog
              .getByRole('button', { name: 'Expand', exact: true })
              .click();
            await dialog
              .getByRole('button', { name: 'Manage uploads', exact: true })
              .scrollIntoViewIfNeeded();
            await page.keyboard.press('Escape');
            await dialog.waitFor({ state: 'hidden' });
            assert.equal(
              await input.isVisible(),
              true,
              'settings never remove the composer'
            );
          }
          if (artifacts && config.width === 320) {
            await page.locator('main').screenshot({
              path: path.join(artifacts, engine + '-chat-320.png')
            });
          }
        }
        await settle(page, { width: 320, height: 490 });
        await page
          .getByRole('button', { name: 'Settings', exact: true })
          .click();
        await page
          .getByRole('dialog', { name: 'Lumine settings' })
          .getByRole('button', { name: 'Expand', exact: true })
          .click();
        await settle(page, { width: 620, height: 720 });
        await page
          .getByRole('dialog', { name: 'Lumine settings' })
          .waitFor({ state: 'hidden' });
        assert.equal(
          await page
            .getByRole('textbox', { name: 'Message Lumine' })
            .isVisible(),
          true
        );
        await settle(page, { width: 320, height: 490 });
        assert.equal(
          await page.getByRole('dialog', { name: 'Lumine settings' }).count(),
          0,
          'closed settings do not reappear after resize'
        );
        // Settings reuse the existing controls. Nesting the sharing dialog
        // must keep its save/cancel behavior and close only the top dialog.
        await page
          .getByRole('combobox', { name: 'Mode', exact: true })
          .selectOption('light');
        assert.equal(
          await page.evaluate(
            () => window.actions.filter((a) => a[0] === 'mode').length
          ),
          1
        );
        await page
          .getByRole('button', { name: 'Settings', exact: true })
          .click();
        const settings = page.getByRole('dialog', { name: 'Lumine settings' });
        await settings
          .getByRole('button', { name: 'Change Lumine chat sharing' })
          .click();
        let sharing = page.getByRole('dialog').last();
        await sharing.getByRole('button', { name: /^Team/ }).click();
        await page.keyboard.press('Escape');
        await page.waitForFunction(
          () => document.querySelectorAll('[role="dialog"]').length === 1
        );
        assert.equal(
          await settings.isVisible(),
          true,
          'Escape preserves the underlying settings'
        );
        assert.equal(
          await page.evaluate(
            () => window.actions.filter((a) => a[0] === 'visibility').length
          ),
          0,
          'cancelling never saves sharing'
        );
        await settings
          .getByRole('button', { name: 'Change Lumine chat sharing' })
          .click();
        sharing = page.getByRole('dialog').last();
        assert.equal(
          await sharing
            .getByRole('button', { name: 'Save', exact: true })
            .isDisabled(),
          true,
          'cancelled choice is reset'
        );
        await sharing.getByRole('button', { name: /^Team/ }).click();
        await sharing
          .getByRole('button', { name: 'Save', exact: true })
          .click();
        await page.waitForFunction(
          () => document.querySelectorAll('[role="dialog"]').length === 1
        );
        await page.keyboard.press('Escape');
        await settings.waitFor({ state: 'hidden' });
        await page
          .getByRole('button', {
            name: 'Share Lumine chat with Team',
            exact: true
          })
          .waitFor();
        assert.equal(
          await page.evaluate(
            () => window.actions.filter((a) => a[0] === 'visibility').length
          ),
          1,
          'saving sharing sends exactly one request'
        );
        await settle(page, {
          width: 336,
          height: 600,
          stalled: true,
          long: false,
          owner: true
        });
        await page
          .getByRole('button', { name: /Open build plan.*Needs your choice/ })
          .click();
        await page
          .getByRole('button', { name: 'It works, mark it done', exact: true })
          .click();
        await page
          .getByRole('region', { name: 'Build plan workspace' })
          .waitFor({ state: 'hidden' });
        assert.equal(
          await page.evaluate(
            () => window.actions.filter((a) => a[0] === 'plan').length
          ),
          1
        );
        await settle(page, { owner: false, generating: false });
        await page
          .getByRole('button', {
            name: /Open build plan.*Waiting for the owner/
          })
          .click();
        assert.equal(
          await page
            .getByRole('button', {
              name: 'It works, mark it done',
              exact: true
            })
            .count(),
          0
        );
        await page.keyboard.press('Escape');
        await page
          .getByRole('region', { name: 'Build plan workspace' })
          .waitFor({ state: 'hidden' });
        await settle(page, {
          owner: true,
          proposal: true,
          generating: true,
          width: 320,
          height: 490
        });
        const proposal = page.getByRole('region', {
          name: 'Your build plan is ready'
        });
        await proposal.waitFor();
        assert.equal(
          await page
            .locator('main')
            .evaluate((el) => el.scrollWidth > el.clientWidth + 1),
          false
        );
        await proposal
          .getByRole('button', { name: 'View', exact: true })
          .click();
        await page
          .getByRole('region', { name: 'Build plan workspace' })
          .waitFor();
        await page.keyboard.press('Escape');
        assert.deepEqual(errors, []);
        if (artifacts)
          writeFileSync(
            path.join(artifacts, engine + '-measurements.json'),
            JSON.stringify(measurements, null, 2)
          );
      } finally {
        await browser.close();
      }
    }
  );
}
