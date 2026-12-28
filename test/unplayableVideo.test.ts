import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Bundled because stringHelpers reads import.meta.env as it loads.
const repo = fileURLToPath(new URL('..', import.meta.url));
const bundle = await build({
  stdin: {
    contents:
      "export * from './src/helpers/unplayableVideo';export { getFileInfoFromFileName } from './src/helpers/stringHelpers';",
    resolveDir: repo
  },
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'node',
  define: { 'import.meta.env': '{}' },
  tsconfig: `${repo}/tsconfig.json`,
  logLevel: 'silent'
});
const loaded: { exports: any } = { exports: {} };
new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(
  loaded,
  loaded.exports,
  createRequire(import.meta.url)
);
const {
  confirmUnplayableVideo,
  getFileInfoFromFileName,
  setUnplayableVideoPrompt,
  UNPLAYABLE_VIDEO_EXTENSIONS
} = loaded.exports as typeof import('../src/helpers/unplayableVideo') &
  Pick<typeof import('../src/helpers/stringHelpers'), 'getFileInfoFromFileName'>;

const file = (name: string) => new File(['x'], name);
const { signal } = new AbortController();
const source = (path: string) =>
  readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('video files no browser plays are asked about, and nothing else is', async () => {
  const asked: string[] = [];
  setUnplayableVideoPrompt(async (video) => {
    asked.push(video.name);
    return false;
  });
  const kinds = [
    'avi', 'wmv', 'asf', 'divx', 'flv', 'mpg', 'mpeg', 'vob', 'rm', 'rmvb', 'mts', 'm2ts'
  ];
  assert.deepEqual(UNPLAYABLE_VIDEO_EXTENSIONS, kinds);
  const names = [...kinds.map((kind) => `clip.${kind}`), '제목 없음 2.WMV'];
  for (const name of names) {
    assert.equal(await confirmUnplayableVideo(file(name), signal), false, name);
  }
  assert.deepEqual(asked, names);
  // Answered at once, so an ordinary upload is not delayed.
  for (const name of [
    'clip.mp4', 'clip.mov', 'clip.mkv', 'clip.webm', 'index.ts', 'avi', '.avi',
    'avi.png', 'notes.avi.txt', ''
  ]) {
    assert.equal(confirmUnplayableVideo(file(name), signal), true, name);
  }
  assert.deepEqual(asked, names);
});

test('a file shared once is not asked about again', async () => {
  let asked = 0;
  let share = false;
  setUnplayableVideoPrompt(async () => {
    asked++;
    return share;
  });
  const video = file('clip.avi');
  assert.equal(await confirmUnplayableVideo(video, signal), false);
  share = true;
  assert.equal(await confirmUnplayableVideo(video, signal), true);
  assert.equal(confirmUnplayableVideo(video, signal), true);
  assert.equal(asked, 2);
  setUnplayableVideoPrompt(null);
});

test('a post attachment the server converts is not asked about', async () => {
  const realFetch = globalThis.fetch;
  const asked: string[] = [];
  setUnplayableVideoPrompt(async (video) => {
    asked.push(video.name);
    return false;
  });
  const attachment = { isAttachment: true };
  try {
    globalThis.fetch = async () => Response.json({ extensions: ['avi', 'wmv'] });
    assert.equal(await confirmUnplayableVideo(file('a.avi'), signal, attachment), true);
    assert.equal(await confirmUnplayableVideo(file('b.rmvb'), signal, attachment), false);
    assert.equal(await confirmUnplayableVideo(file('text.avi'), signal), false);
    // Switched off, out of reach, or closed meanwhile.
    globalThis.fetch = async () => Response.json({ extensions: [] });
    assert.equal(await confirmUnplayableVideo(file('c.avi'), signal, attachment), false);
    globalThis.fetch = async () => { throw new TypeError('offline'); };
    assert.equal(await confirmUnplayableVideo(file('d.avi'), signal, attachment), false);
    globalThis.fetch = async () => Response.json({ extensions: ['avi'] });
    assert.equal(await confirmUnplayableVideo(file('e.avi'), AbortSignal.abort(), attachment), false);
    assert.deepEqual(asked, ['b.rmvb', 'text.avi', 'c.avi', 'd.avi']);
    // Older phones have no AbortSignal.timeout.
    const { timeout } = AbortSignal;
    (AbortSignal as any).timeout = undefined;
    try {
      assert.equal(await confirmUnplayableVideo(file('f.avi'), signal, attachment), true);
    } finally {
      AbortSignal.timeout = timeout;
    }
    // Not called a video without being either playable or asked about.
    assert.notEqual(getFileInfoFromFileName('a.f4v').fileType, 'video');
  } finally {
    globalThis.fetch = realFetch;
    setUnplayableVideoPrompt(null);
  }
});

test('App shows the dialog, and only pickers that share files ask', () => {
  assert.match(source('containers/App/index.tsx'), /<UnplayableVideoPrompt \/>/);
  for (const path of [
    'components/Forms/InputForm.tsx',
    'containers/Home/TopMenu/InputPanel/InputModal/SubjectInput/AttachContentModal/StartScreen.tsx',
    'containers/Chat/Body/MessagesContainer/MessageInput/RightButtons/DefaultButtons.tsx'
  ]) {
    assert.match(source(path), /filesToShare=/, path);
  }
  for (const path of [
    'containers/Build/Editor/Modals.tsx',
    'containers/Build/Editor/ThumbnailModal.tsx',
    'containers/Profile/Body/Home/Pictures/AddPictureModal/StartScreen.tsx'
  ]) {
    assert.doesNotMatch(source(path), /filesToShare/, path);
  }
});
