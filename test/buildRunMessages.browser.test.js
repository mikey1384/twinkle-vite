import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

// A message sent while Lumine works: the real chat panel, send handler and
// useRunMessages, against a stand-in socket. All network is blocked.
const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE ||
    '/Users/mikey/.npm-packages/lib/node_modules/playwright'
);
const repo = fileURLToPath(new URL('..', import.meta.url));
const fixture = String.raw`
import React, {useState, useRef, useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {library} from '@fortawesome/fontawesome-svg-core';
import {faBolt, faRobot, faLock, faUsers, faGlobe, faChevronDown, faChevronRight, faArrowLeft, faSliders, faSparkles, faCheck, faFlag, faTimes, faWrench, faHourglassHalf, faWandMagicSparkles, faInfoCircle, faUpload, faPaperPlane, faLayerGroup, faGear, faCompress, faExpand, faSpinner, faEye, faClockRotateLeft, faRotateRight, faUsersLine, faComments, faCodeBranch, faCopy, faVolume, faPause, faTimesCircle, faChevronUp, faExclamationTriangle, faClock} from '@fortawesome/pro-solid-svg-icons';
import ChatPanel from './src/containers/Build/Editor/ChatPanel';
import useRunMessages from './src/containers/Build/Editor/hooks/useRunMessages';
import useChatCommandActions from './src/containers/Build/Editor/hooks/useChatCommandActions';
library.add(faBolt, faRobot, faLock, faUsers, faGlobe, faChevronDown, faChevronRight, faArrowLeft, faSliders, faSparkles, faCheck, faFlag, faTimes, faWrench, faHourglassHalf, faWandMagicSparkles, faInfoCircle, faUpload, faPaperPlane, faLayerGroup, faGear, faCompress, faExpand, faSpinner, faEye, faClockRotateLeft, faRotateRight, faUsersLine, faComments, faCodeBranch, faCopy, faVolume, faPause, faTimesCircle, faChevronUp, faExclamationTriangle, faClock);
const noop = () => {};
const options = ['auto','light','medium','heavy'].map((mode,i)=>({model:['auto','gpt-6.1-terra','claude-sonnet-5-6','claude-opus-5-6'][i],mode,label:mode,description:mode,defaultReasoningEffort:'medium',supportedReasoningEfforts:['medium'],typicalCallEnergyUnits:1000,handoffReserveEnergyUnits:1000}));
const policy = {energyPercent:57,energySegments:5,energySegmentsRemaining:2.85,energyUnitsRemaining:684000,dailyEnergyUnits:1200000};
const copilot = {limits:{maxProjectBytes:10000000,maxPublishedBuildStorageBytes:100000000,maxRuntimeFileStorageBytes:10000000,maxFilesPerProject:100,maxFileLines:2000,maxRuntimeFileBytes:1000000},usage:{currentProjectBytes:2000,projectBytesRemaining:9998000,publishedBuildStorageBytes:10000,publishedBuildStorageRemaining:99990000,publishedBuildCount:1,runtimeFileStorageBytes:1000,runtimeFileStorageRemaining:9999000,runtimeFileCount:2,projectFileCount:4}};
window.fixtureContext={requestHelpers:{loadLatestBuildReplyShow:async()=>null,setLumineHeaderMinimized:async value=>({lumineHeaderMinimized:value}),prepareBuildChatAppReferences:async()=>({apps:[]})},user:{state:{myState:{lumineHeaderMinimized:true}},actions:{onSetLumineHeaderMinimized:noop}}};
window.ordinary=[]; window.stops=[];
function Fixture(){
 const scene=window.scene;
 const [messages,setMessages]=useState(scene.messages);
 const [generating,setGenerating]=useState(scene.generating!==false);
 const latest=useRef(messages); latest.current=messages;
 const [draft,setDraft]=useState(''), [refs,setRefs]=useState([]), [feedback,setFeedback]=useState([]);
 const mode={model:'auto',mode:'auto',reasoningEffort:'medium'};
 const chatScrollRef=useRef(null), chatEndRef=useRef(null);
 const replaceChatMessages=next=>{latest.current=next;setMessages(next);};
 const {runMessages,sendToRun}=useRunMessages({buildId:42,enabled:true,getLatestChatMessages:()=>latest.current,replaceChatMessages});
 const {handleSendMessage,handleStopGeneration}=useChatCommandActions({
  onSecretDetected:()=>window.ordinary.push('SECRET'),build:{id:42,userId:1},buildChatUploadInFlight:false,lumineModelSelectionControl:null,currentBuildIsContributionFork:false,currentBuildRunView:{},
  deleteBuildChatMessage:noop,enqueueLatestBuildRequest:(text)=>window.ordinary.push(text),getBuildRunIdentity:()=>null,getCurrentPageRunActivityRequestId:()=>'run-1',getLatestBuild:()=>({id:42}),isOwner:true,isRunActivityInFlight:()=>generating,
  mergedChatMessages:messages,navigate:noop,onUpdateBuildRunStatus:noop,removeDeletedBuildRunMessage:noop,requestStopForRecoveredBuildRun:noop,runOrchestration:{isDedupedProcessingInFlight:()=>false,setUserRequestedStop:noop,markReplacementStop:noop},runtimeFollowUp:{},scheduleDedupedProcessingReconcile:noop,scrollChatToBottom:noop,sendToRun,
  setDismissedFollowUpPromptKey:noop,setMobilePanelTab:noop,startGeneration:async text=>{window.ordinary.push('START '+text);return true;},syncChatMessagesFromServer:noop,userId:1});
 window.ui={setGenerating,messages:()=>latest.current,send:handleSendMessage};
 return <MemoryRouter><main style={{height:'100%',width:'100%',display:'grid',gridTemplateRows:'minmax(0,1fr)',overflow:'hidden'}}>
 <ChatPanel buildId={42} isOwner runMode="user" generating={generating} generatingStatus={scene.status||null} assistantStatusSteps={scene.steps||[]} runQueue={scene.queue||null} runEvents={[]} pageFeedbackEvents={[]} runError={null} activeStreamMessageIds={generating?[messages.filter(m=>m.role==='assistant').at(-1)?.id].filter(Boolean):[]}
 messages={messages} runMessages={runMessages} executionPlan={null} copilotPolicy={copilot} aiUsagePolicy={policy}
 lumineModelSelectionControl={{value:mode,savedValue:mode,modelOptions:options,loading:false,error:'',onSave:noop}}
 lumineChatVisibilityControl={{value:'private',savedValue:'private',loading:false,error:'',choiceRecorded:true,onSave:noop}}
 chatScrollRef={chatScrollRef} chatEndRef={chatEndRef} onChatScroll={noop} draftMessage={draft} onDraftMessageChange={setDraft}
 draftAppReferences={refs} onDraftAppReferencesChange={setRefs} draftCommentFeedback={feedback} onDraftCommentFeedbackChange={setFeedback}
 onSendMessage={handleSendMessage} onContinueScopedPlan={noop} onCancelScopedPlan={noop} onRoadmapAction={noop}
 onAcceptFollowUpPrompt={noop} onDismissFollowUpPrompt={noop} onOpenBuildChatUpload={noop} uploadInFlight={false} runtimeUploadsModalShown={false} runtimeUploadAssets={[]} runtimeUploadsNextCursor={null} runtimeUploadsLoading={false} runtimeUploadsLoadingMore={false} runtimeUploadsError="" runtimeUploadDeletingId={null} onOpenRuntimeUploadsManager={noop} onCloseRuntimeUploadsManager={noop} onLoadMoreRuntimeUploads={noop} onDeleteRuntimeUpload={noop} onCreateGeneratedRuntimeAsset={noop} twinkleCoins={10000} purchasingGenerationReset={false} generationResetError="" onPurchaseGenerationReset={noop} onStopGeneration={()=>{window.stops.push(1);handleStopGeneration();}} onFixRuntimeObservationMessage={noop} onDeleteMessage={noop}/>
 </main></MemoryRouter>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
`;

// A socket the test answers by hand: window.answer(event, input) is the ack.
const fakeSocket = `
const handlers = {};
export const socket = {
  connected: true,
  on(event, handler) { (handlers[event] ||= new Set()).add(handler); return socket; },
  off(event, handler) { handlers[event]?.delete(handler); return socket; },
  emit(event, input, ack) {
    window.sent.push({ event, input });
    Promise.resolve(window.answer?.(event, input)).then((value) => value !== undefined && ack?.(value));
    return socket;
  },
  timeout() {
    return { emit(event, input, ack) {
      window.sent.push({ event, input });
      Promise.resolve(window.answer?.(event, input)).then((value) =>
        value === 'NO_ANSWER' || value === undefined ? ack(new Error('timeout')) : ack(null, value));
    } };
  }
};
export const socketKeepalive = { subscribe: () => () => {} };
window.sent = [];
window.push = (event, payload) => handlers[event]?.forEach((handler) => handler(payload));
`;

function siteStyles(file = path.join(repo, 'src/styles.css')) {
  return readFileSync(file, 'utf8').replace(
    /@import '(\.[^']+)';/g,
    (_, next) => siteStyles(path.join(path.dirname(file), next))
  );
}

let compiled;
async function bundle() {
  if (compiled) return compiled;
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
  stubs['~/constants/sockets/api'] = fakeSocket;
  const result = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
    platform: 'browser',
    jsx: 'transform',
    loader: Object.fromEntries(
      ['png', 'jpg', 'svg', 'webp', 'gif', 'mp3', 'woff2', 'ttf'].map((type) => [`.${type}`, 'dataurl'])
    ),
    define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{}' },
    plugins: [
      {
        name: 'run-messages-fixture',
        setup(builder) {
          builder.onResolve({ filter: /.*/ }, (args) => {
            if (args.path in stubs)
              return { path: args.path, namespace: 'fixture' };
            if (args.path.startsWith('~/'))
              return builder.resolve(path.join(repo, 'src', args.path.slice(2)), {
                resolveDir: repo,
                kind: args.kind
              });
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
  // The before/after page renders its scenes from this same bundle.
  if (process.env.RUN_MESSAGES_BUNDLE)
    writeFileSync(
      process.env.RUN_MESSAGES_BUNDLE,
      JSON.stringify({ script: compiled, styles: siteStyles() })
    );
  return compiled;
}

const CHAT = [
  { id: 1, role: 'user', content: 'make a space racing game', createdAt: 1000, clientMessageId: 'c1', persisted: true },
  { id: 2, role: 'assistant', content: '', createdAt: 1001, clientMessageId: 'a1', persisted: true }
];
const view = (fields) => ({
  messageId: 3, clientMessageId: 'x', content: 'build it fast', createdAt: 1010,
  status: 'waiting', requestId: 'run-1', nextRequestId: null, ...fields
});

async function withPage(scene, work) {
  const browser = await chromium.launch({ timeout: 20000 });
  try {
    const page = await browser.newPage({ viewport: { width: 420, height: 720 } });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', (route) =>
      route.request().url() === 'http://localhost:3000/'
        ? route.fulfill({
            contentType: 'text/html',
            body: '<!doctype html><div id="root" style="height:700px"></div><div id="outer-layer"></div>'
          })
        : route.abort()
    );
    await page.goto('http://localhost:3000/');
    await page.addStyleTag({ content: siteStyles() });
    await page.evaluate(({ messages, openRequestId, stored, answers }) => {
      window.scene = { messages };
      window.answers = answers || {};
      window.answer = (event, input) => {
        if (event === 'build_run_messages_load')
          return { openRequestId, messages: stored || [] };
        const next = window.answers[event];
        return Array.isArray(next) ? next.shift() : next && next.message
          ? { ...next, message: { ...next.message, content: input.message, clientMessageId: input.clientMessageId } }
          : next;
      };
    }, { messages: CHAT, ...scene });
    await page.addScriptTag({ content: await bundle() });
    await page.getByRole('textbox', { name: 'Message Lumine' }).waitFor();
    await page.waitForFunction(() => window.sent.some((entry) => entry.event === 'build_run_messages_load'));
    await work(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
async function type(page, text) {
  await page.getByRole('textbox', { name: 'Message Lumine' }).fill(text);
  await page.getByRole('button', { name: /^(Queue|Send) message$/ }).click();
}
const sends = (page) =>
  page.evaluate(() => window.sent.filter((entry) => entry.event === 'build_run_message_send').map((entry) => entry.input));
const ordinary = (page) => page.evaluate(() => window.ordinary);

test('switch off or an older server: the message goes the ordinary way', { timeout: 90000 }, async () => {
  await withPage({ openRequestId: null }, async (page) => {
    await type(page, 'build it fast');
    await page.waitForFunction(() => window.ordinary.length === 1);
    assert.deepEqual(await ordinary(page), ['build it fast']);
    assert.deepEqual(await sends(page), []);
    assert.equal(await page.getByText(/Lumine (will )?read this/).count(), 0);
  });
});

test('sent, waiting, then read, with the message shown once', { timeout: 60000 }, async () => {
  await withPage(
    { openRequestId: 'run-1', answers: { build_run_message_send: { status: 'accepted', message: view() } } },
    async (page) => {
      await type(page, 'build it fast');
      await page.getByText('Lumine will read this next').waitFor();
      assert.deepEqual(await ordinary(page), [], 'nothing is stopped or restarted');
      assert.equal(await page.getByRole('textbox', { name: 'Message Lumine' }).inputValue(), '');
      const [{ clientMessageId }] = await sends(page);
      await page.evaluate(
        (message) => window.push('build_run_messages', { buildId: 42, requestId: 'run-1', openRequestId: 'run-1', messages: [message] }),
        view({ clientMessageId, status: 'read' })
      );
      await page.getByText('Lumine read this', { exact: true }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Switch to this now' }).count(), 0);
      assert.deepEqual(await page.evaluate(() => window.ui.messages().map((message) => message.content)), ['make a space racing game', '', 'build it fast']);
    }
  );
});

test('no answer keeps the draft, and sending again uses the same ID', { timeout: 60000 }, async () => {
  await withPage(
    { openRequestId: 'run-1', answers: { build_run_message_send: ['NO_ANSWER', { status: 'accepted', message: view({ content: 'again' }) }] } },
    async (page) => {
      await type(page, 'again');
      await page.getByText(/Your message was not sent/).waitFor();
      assert.equal(await page.getByRole('textbox', { name: 'Message Lumine' }).inputValue(), 'again');
      assert.deepEqual(await ordinary(page), [], 'never sent a second way');
      await page.getByRole('button', { name: /^(Queue|Send) message$/ }).click();
      await page.getByText('Lumine will read this next').waitFor();
      const [first, second] = await sends(page);
      assert.equal(first.clientMessageId, second.clientMessageId);
    }
  );
});

test('the run just closed: the same press sends it the ordinary way, once', { timeout: 60000 }, async () => {
  await withPage(
    { openRequestId: 'run-1', answers: { build_run_message_send: { status: 'closed' } } },
    async (page) => {
      await type(page, 'one more thing');
      await page.waitForFunction(() => window.ordinary.length === 1);
      await type(page, 'and this');
      await page.waitForFunction(() => window.ordinary.length === 2);
      assert.equal((await sends(page)).length, 1, 'a closed run is not asked again');
    }
  );
});

test('Switch to this now, then the run the server started is followed once', { timeout: 60000 }, async () => {
  await withPage(
    { openRequestId: 'run-1', stored: [view()], answers: { build_run_message_switch: { marked: true } } },
    async (page) => {
      // A page opened later shows what is stored.
      await page.getByText('build it fast', { exact: true }).last().waitFor();
      await page.getByRole('button', { name: 'Switch to this now' }).click();
      await page.getByText('Switching to this').waitFor();
      const started = { buildId: 42, requestId: 'run-1', messages: [view({ status: 'next', nextRequestId: 'run-2' })] };
      await page.evaluate((event) => { window.push('build_run_messages', event); window.push('build_run_messages', event); }, started);
      await page.waitForFunction(() => !document.body.innerText.includes('Switching to this'));
      assert.deepEqual(
        await page.evaluate(() => window.sent.filter((entry) => entry.event === 'build_resume_run').map((entry) => entry.input)),
        [{ buildId: 42, requestId: 'run-2' }]
      );
    }
  );
});

test('what was not reached says so, and another project\'s news is ignored', { timeout: 60000 }, async () => {
  await withPage({ openRequestId: 'run-1', stored: [view()] }, async (page) => {
    await page.getByText('Lumine will read this next').waitFor();
    await page.evaluate((message) => {
      window.push('build_run_messages', { buildId: 43, requestId: 'run-1', messages: [{ ...message, status: 'read' }] });
    }, view());
    assert.equal(await page.getByText('Lumine read this', { exact: true }).count(), 0);
    await page.evaluate((message) => window.push('build_run_messages', { buildId: 42, requestId: 'run-1', messages: [message] }), view({ status: 'not_read' }));
    await page.getByText(/Lumine didn't get to this/).waitFor();
  });
});

test('a key pasted while Lumine works is never sent', { timeout: 60000 }, async () => {
  await withPage({ openRequestId: 'run-1' }, async (page) => {
    await page.evaluate((key) => window.ui.send(key), `use sk-ant-api03-${'A1b2C3d4'.repeat(12)}`);
    assert.deepEqual(await sends(page), []);
    assert.deepEqual(await ordinary(page), ['SECRET']);
  });
});

test('ten are waiting already: the real reason, and the draft stays', { timeout: 60000 }, async () => {
  await withPage({ openRequestId: 'run-1', answers: { build_run_message_send: { status: 'full' } } }, async (page) => {
    await type(page, 'eleven');
    await page.getByText(/already has 10 messages from you/).waitFor();
    assert.equal(await page.getByText(/when Lumine is ready/).count(), 0);
    assert.equal(await page.getByRole('textbox', { name: 'Message Lumine' }).inputValue(), 'eleven');
    assert.deepEqual(await ordinary(page), []);
  });
});

test('Stop pressed while a message is on its way: it starts no run', { timeout: 60000 }, async () => {
  await withPage({ openRequestId: 'run-1' }, async (page) => {
    await page.evaluate(() => {
      const answer = window.answer;
      window.answer = (event, input) => event === 'build_run_message_send'
        ? new Promise((resolve) => { window.finishSend = () => resolve({ status: 'closed' }); })
        : answer(event, input);
    });
    await type(page, 'one more');
    await page.waitForFunction(() => window.finishSend);
    await page.getByRole('button', { name: 'Stop generation' }).click();
    await page.evaluate(() => window.finishSend());
    await page.getByText(/You pressed Stop, so this was not sent/).waitFor();
    assert.deepEqual(await ordinary(page), []);
    assert.equal(await page.getByRole('textbox', { name: 'Message Lumine' }).inputValue(), 'one more');
  });
});

for (const [status, line] of [['next', 'Lumine will do this next'], ['held', 'Lumine will read this after you answer']]) {
  test(`nothing is running yet (${status}): Stop is there and calls it off`, { timeout: 60000 }, async () => {
    await withPage({ openRequestId: null, stored: [view({ status })] }, async (page) => {
      await page.evaluate(() => window.ui.setGenerating(false));
      await page.getByText(line, { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Stop', exact: true }).click();
      assert.deepEqual(
        await page.evaluate(() => window.sent.filter((entry) => entry.event === 'build_stop').map((entry) => entry.input)),
        [{ buildId: 42, requestId: 'run-1', stopReason: 'user' }]
      );
      await page.evaluate((message) => window.push('build_run_messages', { buildId: 42, requestId: 'run-1', messages: [message] }), view({ status: 'not_read' }));
      await page.getByText(/Lumine didn't get to this/).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Stop', exact: true }).count(), 0);
    });
  });
}

test('the run was refused: it says why this was not read', { timeout: 60000 }, async () => {
  await withPage({ openRequestId: 'run-1', stored: [view({ status: 'refused' })] }, async (page) => {
    await page.getByText(/Lumine couldn't start, so this wasn't read. You can send it again/).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Switch to this now' }).count(), 0);
  });
});
