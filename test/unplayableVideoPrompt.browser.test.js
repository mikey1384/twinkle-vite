import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Picking an AVI or WMV says it won't play, at every door a file comes in by.
// Real upload modal, file picker, secret message input, embed upload and
// dialog; stubbed contexts and network.
// SCREENSHOT_DIR=<dir> also saves desktop and phone pictures.
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));

const fixture = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import UploadModal from './src/components/Modals/UploadModal';
import SecretMessageInput from './src/components/Forms/SecretMessageInput';
import Textarea from './src/components/Texts/Textarea';
import ForumComposerInput from './src/containers/Build/Editor/CollaborationPanel/ForumComposerInput';
import InputArea from './src/containers/Chat/Body/MessagesContainer/MessageInput/InputArea';
import UnplayableVideoPrompt from './src/containers/App/UnplayableVideoPrompt';
window.selected = []; window.uploaded = [];
function Forum() {
  const [value, setValue] = useState('');
  return <ForumComposerInput value={value} onChange={(next) => { setValue(next); window.forum = next; }} />;
}
function Chat() {
  const [text, setText] = useState('hello');
  window.chat = text;
  return <InputArea isMain innerRef={{ current: null }} topicPostingNotice="" inputText={text} onSetText={setText} onSendMsg={() => {}} />;
}
function Fixture() {
  const [door, setDoor] = useState('');
  const [secret, setSecret] = useState(null);
  window.setDoor = setDoor;
  window.navigate = useNavigate();
  const pick = (file) => window.selected.push(file.name);
  return <>
    <UnplayableVideoPrompt />
    <UploadModal isOpen={door === 'modal'} onHide={() => setDoor('')} onFileSelect={pick} filesToShare={(files) => files} />
    <UploadModal isOpen={door === 'picture'} onHide={() => setDoor('')} onFileSelect={pick} />
    {door === 'secret' && <SecretMessageInput secretAnswer="" onSetSecretAnswer={() => {}} secretAttachment={secret}
      onThumbnailLoad={() => {}} onSetSecretAttachment={(value) => { setSecret(value); window.selected.push(value?.file.name ?? null); }} />}
    {door === 'text' && <Textarea value="" onChange={() => {}} onDrop={() => window.selected.push('embedded')} />}
    {door === 'forum' && <Forum />}
    {door === 'chat' && <Chat />}
  </>;
}
createRoot(document.getElementById('react-view')).render(<MemoryRouter><Fixture /></MemoryRouter>);
`;
const stubs = {
  '~/components/Texts/FullTextReveal': 'export default function Reveal(){return null}',
  '~/components/ErrorBoundary': 'import React from "react";export default function Boundary({children}){return <>{children}</>}',
  './ImageGenerator': 'export default function Images(){return null}',
  '~/components/Attachment': 'import React from "react";export default function Attachment({attachment}){return <div>{attachment.file.name}</div>}',
  '~/theme/hooks/useRoleColor': 'export const useRoleColor=()=>({colorKey:"logoBlue",getColor:()=>"#418CEB"})',
  '~/contexts': `
import { useSyncExternalStore } from 'react';
const listeners=new Set();const subscribe=(next)=>{listeners.add(next);return()=>listeners.delete(next)};
window.setUser=(userId)=>{state={...state,myState:{...state.myState,userId}};listeners.forEach((next)=>next())};
let state={theme:{},myState:{fileUploadLvl:1,level:5,twinkleXP:1e9,userId:1},requestHelpers:{
  uploadFile:async({file,onUploadCompletedMeta})=>{window.uploaded.push(file.name);await window.hold;onUploadCompletedMeta({uploadId:'u',uploadToken:'t'})},
  saveFileData:async()=>{}}};
export const useKeyContext=select=>select(useSyncExternalStore(subscribe,()=>state));export const useAppContext=useKeyContext;`
};
let bundled;

// Each page starts with nothing picked, uploaded or asked.
async function inBrowser(viewport, run) {
  bundled ||= build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'transform',
    define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{}' },
    loader: { '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.mp3': 'dataurl' },
    plugins: [{
      name: 'fixture',
      setup(builder) {
        builder.onResolve({ filter: /.*/ }, (args) => {
          if (Object.hasOwn(stubs, args.path)) return { path: args.path, namespace: 'stub' };
          if (args.path.startsWith('~/')) {
            return builder.resolve(path.join(repo, 'src', args.path.slice(2)), { resolveDir: repo, kind: args.kind });
          }
        });
        builder.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => ({ contents: stubs[args.path], loader: 'jsx', resolveDir: repo }));
      }
    }]
  });
  const bundle = await bundled;
  const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
  try {
    const phone = viewport.width < 500;
    const page = await browser.newPage({ viewport, isMobile: phone, hasTouch: phone });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', (route) => route.abort());
    await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="react-view"></div><div id="modal"></div>');
    await page.addStyleTag({ content: ['styles.css', 'styles/twinkleUiTokens.css', 'styles/v6FusionTokens.css']
      .map((name) => readFileSync(path.join(repo, 'src', name), 'utf8').replace(/@import[^;]+;/g, '')).join('\n') });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const dialog = page.getByRole('dialog', { name: "This video won't play on Twinkle" });
    await run({
      page,
      dialog,
      state: () => page.evaluate(() => ({ selected: window.selected, uploaded: window.uploaded })),
      settle: () => page.waitForTimeout(250),
      answer: async (name) => dialog.getByRole('button', { name }).click(),
      open: async (door) => {
        await page.evaluate((next) => { window.selected = []; window.uploaded = []; window.setDoor(next); }, door);
        if (door === 'modal' || door === 'picture') {
          // Closed by its owner, the picker reopens where it was.
          const pick = page.getByText('Upload from Device');
          await pick.or(page.locator('input[type=file]')).first().waitFor({ state: 'attached' });
          if (await pick.count()) await pick.click();
        }
      },
      give: async (door, ...names) => {
        if (door !== 'text' && door !== 'chat') {
          await page.locator('input[type=file]').first().setInputFiles(
            names.map((name) => ({ name, mimeType: '', buffer: Buffer.from('x') })));
          return;
        }
        await page.locator('textarea').evaluate((field, files) => {
          const clipboardData = new DataTransfer();
          for (const name of files) clipboardData.items.add(new File(['x'], name, { type: name.endsWith('.png') ? 'image/png' : '' }));
          field.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
        }, names);
      }
    });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

const desktop = { width: 1280, height: 800 };
const doors = ['modal', 'secret', 'text'];

test('every upload door says an AVI will not play, and still lets it be shared', { timeout: 60_000 }, async () => {
  const shots = process.env.SCREENSHOT_DIR;
  if (shots) mkdirSync(shots, { recursive: true });
  for (const [size, viewport] of [['desktop', desktop], ['phone', { width: 390, height: 844 }]]) {
    await inBrowser(viewport, async ({ page, dialog, state, answer, open, give, settle }) => {
      for (const door of doors) {
        await open(door);
        await give(door, 'trip.avi');
        await dialog.waitFor();
        assert.match(
          await dialog.evaluate((node) => document.getElementById(node.getAttribute('aria-describedby')).textContent),
          /^trip\.avi is a kind of video browsers can't play\./
        );
        if (shots && door === 'modal') {
          await page.waitForTimeout(500);
          await page.screenshot({ path: path.join(shots, `upload-message-${size}.png`) });
        }
        const box = await dialog.getByRole('button', { name: 'Share as a download' }).boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= viewport.width && box.y + box.height <= viewport.height);
        await answer('Cancel');
        await dialog.waitFor({ state: 'detached' });
        await settle();
        assert.deepEqual(await state(), { selected: [], uploaded: [] }, `${size} ${door} cancelled`);
        await give(door, 'trip.avi');
        await answer('Share as a download');
        await dialog.waitFor({ state: 'detached' });
        await settle();
        assert.deepEqual(await state(), door === 'text'
          ? { selected: ['embedded'], uploaded: ['trip.avi'] }
          : { selected: ['trip.avi'], uploaded: [] }, `${size} ${door} shared`);
        await open(door);
        await give(door, 'trip.mp4');
        await settle();
        assert.equal(await dialog.count(), 0);
        assert.equal((await state()).selected.length, 1, `${size} ${door} plays`);
        await open('');
      }
    });
  }
});

test('two videos pasted together are asked about one after the other', { timeout: 60_000 }, async () => {
  await inBrowser(desktop, async ({ page, dialog, state, answer, open, give, settle }) => {
    for (const [first, second, uploaded] of [
      ['Share as a download', 'Share as a download', ['one.avi', 'two.wmv']],
      ['Cancel', 'Share as a download', ['two.wmv']],
      ['Share as a download', 'Cancel', ['one.avi']]
    ]) {
      await open('text');
      await give('text', 'one.avi', 'two.wmv');
      await dialog.getByText(/^one\.avi is/).waitFor();
      await answer(first);
      await dialog.getByText(/^two\.wmv is/).waitFor();
      await answer(second);
      await dialog.waitFor({ state: 'detached' });
      await settle();
      assert.deepEqual((await state()).uploaded, uploaded);
    }
    // The team forum takes files in turn; one kept back does not lose the rest.
    await open('forum');
    await give('forum', 'one.avi', 'notes.pdf');
    await answer('Cancel');
    await settle();
    assert.deepEqual((await state()).uploaded, ['notes.pdf']);
    assert.match(await page.evaluate(() => window.forum), /notes\.pdf/);
  });
});

test('leaving the page or closing what asked answers Cancel, and nothing uploads', { timeout: 60_000 }, async () => {
  await inBrowser(desktop, async ({ page, dialog, state, open, give, settle }) => {
    for (const door of [...doors, 'forum']) {
      for (const leave of [
        () => window.navigate('/elsewhere/' + Math.random()),
        () => window.setUser(Math.random()),
        () => window.setDoor('')
      ]) {
        await open(door);
        await give(door, ...({ text: ['one.avi', 'two.wmv'], forum: ['one.avi', 'notes.pdf'] }[door] || ['one.avi']));
        await dialog.waitFor();
        await page.evaluate(leave);
        await dialog.waitFor({ state: 'detached' });
        await settle();
        assert.equal(await dialog.count(), 0);
        assert.deepEqual(await state(), { selected: [], uploaded: [] }, door);
        await open('');
      }
    }
    // Left while the first of two is uploading: the second stays behind.
    await open('forum');
    await page.evaluate(() => { window.hold = new Promise((done) => { window.release = done; }); });
    await give('forum', 'one.pdf', 'two.pdf');
    await page.waitForFunction(() => window.uploaded.length === 1);
    await page.evaluate(() => window.navigate('/another-build'));
    await settle();
    await page.evaluate(() => window.release());
    await settle();
    assert.deepEqual((await state()).uploaded, ['one.pdf']);
  });
});

test('two files pasted into the chat box both stay in the message', { timeout: 60_000 }, async () => {
  await inBrowser(desktop, async ({ page, dialog, state, answer, open, give, settle }) => {
    for (const names of [['one.png', 'two.png'], ['one.avi', 'two.wmv']]) {
      await open('chat');
      await give('chat', ...names);
      if (names[0] === 'one.avi') {
        await answer('Share as a download');
        await dialog.getByText(/^two\.wmv is/).waitFor();
        await answer('Share as a download');
      }
      await settle();
      assert.deepEqual((await state()).uploaded, names);
      const lines = (await page.evaluate(() => window.chat)).split('\n');
      assert.equal(lines[0], 'hello');
      assert.equal(lines.filter((line) => /^!\[\]\(.+\)$/.test(line)).length, 2, names[0]);
      await open('');
    }
  });
});

test('a picker that does not share files as downloads asks nothing', { timeout: 60_000 }, async () => {
  await inBrowser(desktop, async ({ dialog, state, open, give, settle }) => {
    await open('picture');
    await give('picture', 'trip.avi');
    await settle();
    assert.equal(await dialog.count(), 0);
    assert.deepEqual((await state()).selected, ['trip.avi']);
  });
});

test('kinds the server converts go through; Back while finding out drops the file', { timeout: 60_000 }, async () => {
  await inBrowser(desktop, async ({ page, dialog, state, open, give, settle }) => {
    let hold;
    await page.route('**/content/video/converted/extensions', async (route) => {
      await hold;
      await route.fulfill({ json: { extensions: ['avi'] }, headers: { 'access-control-allow-origin': '*' } });
    });
    for (const door of ['modal', 'secret']) {
      await open(door);
      await give(door, 'trip.avi');
      await settle();
      assert.equal(await dialog.count(), 0);
      assert.deepEqual((await state()).selected, ['trip.avi'], door);
      await open('');
    }
    // A file inside text stays as it was uploaded.
    await open('text');
    await give('text', 'trip.avi');
    await dialog.waitFor();
    await open('');
    await dialog.waitFor({ state: 'detached' });

    let answer;
    hold = new Promise((resolve) => { answer = resolve; });
    await open('modal');
    await give('modal', 'trip.avi');
    await page.getByRole('button', { name: 'Back' }).click();
    answer();
    await settle();
    assert.deepEqual((await state()).selected, []);
  });
});
