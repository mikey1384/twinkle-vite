import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const src = path.join(repo, 'src');

const stubs = {
  requests:
    'const never = () => new Promise(() => {}); export default () => new Proxy({}, { get: (_, name) => window.requests?.[name] || never });',
  socket: `
    const none = () => {};
    const socket = { connected: true, on: () => socket, off: () => socket, emit: none, connect: none, disconnect: none, io: { on: none, off: none } };
    module.exports = { socket, socketKeepalive: { connected: none, disconnected: none, ping: none, subscribe: () => none, visibilityChanged: none } };
  `,
  url: 'export default "";'
};

function mainScroll() {
  const body = readFileSync(
    path.join(src, 'containers/Chat/Main.tsx'),
    'utf8'
  ).match(/ {2}async function handleScrollToBottom\(\) \{[\s\S]*?\n {2}\}\n/)[0];
  return `
    import { followChatBottom } from '~/containers/Chat/Body/MessagesContainer/helpers/followChatBottom';
    const deviceIsMobile = false;
    const deviceIsTablet = false;
    export default function (MessagesRef) { ${body} return handleScrollToBottom; }`;
}

export async function compileChat({
  entry = 'chatComposerHeight.tsx',
  socket = stubs.socket
} = {}) {
  const { outputFiles } = await build({
    entryPoints: [path.join(repo, 'test/fixtures', entry)],
    bundle: true,
    write: false,
    outdir: path.join(repo, 'out'),
    jsx: 'automatic',
    logLevel: 'error',
    loader: Object.fromEntries(
      'png svg jpg jpeg webp avif gif woff woff2 ttf mp3 wav ogg mp4 webm wasm bin md txt'
        .split(' ')
        .map((type) => [`.${type}`, 'empty'])
    ),
    define: {
      'import.meta.env':
        '{"MODE":"test","VITE_ZERO_TWINKLE_ID":"13","VITE_CIEL_TWINKLE_ID":"14","VITE_CHAT_ID_BASE_NUMBER":"0"}',
      'process.env.NODE_ENV': '"production"',
      global: 'window'
    },
    plugins: [
      {
        name: 'chat',
        setup(b) {
          const stub = (filter, name) =>
            b.onResolve({ filter }, () => ({ path: name, namespace: 'stub' }));
          stub(/requestHelpers$/, 'requests');
          stub(/^~\/constants\/sockets\/api$/, 'socket');
          stub(/\?url$/, 'url');
          stub(/^main-scroll$/, 'main-scroll');
          b.onLoad({ filter: /.*/, namespace: 'stub' }, ({ path: name }) => ({
            contents:
              name === 'main-scroll'
                ? mainScroll()
                : name === 'socket'
                  ? socket
                  : stubs[name],
            loader: name === 'main-scroll' ? 'ts' : 'js',
            resolveDir: repo
          }));
          b.onResolve({ filter: /^react-sanitized-html$/ }, () => ({
            path: path.join(src, 'shims/react-sanitized-html.tsx')
          }));
          b.onResolve({ filter: /^(buffer|util)$/ }, (args) =>
            b.resolve(`${args.path}/`, { resolveDir: repo, kind: args.kind })
          );
          b.onResolve({ filter: /^~\// }, (args) =>
            b.resolve(`./${args.path.slice(2)}`, {
              resolveDir: src,
              kind: args.kind
            })
          );
        }
      }
    ]
  });
  const text = (type) =>
    outputFiles.find(({ path: name }) => name.endsWith(type)).text;
  return { js: text('.js'), css: text('.css') };
}

// `chatCase` is a list of words the fixture reads, such as 'team reply'.
export async function openChat(
  context,
  { js, css },
  { chatCase, width, height, errors = [] }
) {
  const page = await context.newPage();
  await page.setViewportSize({ width, height });
  page.on('pageerror', (error) => errors.push(`${chatCase}: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`${chatCase}: ${message.text()}`);
  });
  // Nothing leaves the page. The site's header takes 4.5rem on computers.
  await page.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta name="viewport" content="width=device-width"><style>#shell{height:100%}@media (width > 767px){#shell{padding-top:4.5rem}}</style><body><div id="shell"><div id="App"></div></div></body>'
    })
  );
  await page.goto('http://chat.test/');
  await page.addStyleTag({ content: css });
  await page.evaluate((name) => (window.chatCase = name), chatCase);
  await page.addScriptTag({ content: js });
  await page.waitForFunction(
    () => document.querySelectorAll('[data-chat-message-id]').length > 20
  );
  const words = chatCase.split(' ');
  for (const kind of ['topic', 'reply', 'longReply', 'chess']) {
    if (words.includes(kind)) {
      await page.evaluate((target) => window.chat.target(target), kind);
    }
  }
  if (words.includes('draft')) {
    await page.fill('textarea', Array(6).fill('A line of the draft').join('\n'));
  }
  if (words.includes('longDraft')) {
    await page.fill('textarea', Array(30).fill('A line').join('\n'));
  }
  if (words.includes('catchingUp')) {
    await page.waitForSelector('[data-chat-composer] > [role="status"]');
  }
  // The composer reports and settles over a few frames.
  await page.waitForTimeout(250);
  return page;
}

// Where the boxes of the conversation panel sit, in px.
export function measureChat() {
  const composer = document.querySelector('[data-chat-composer]');
  const panel = composer.closest('[data-chat-panel="conversation"]');
  const box = (element) => element.getBoundingClientRect();
  const inner = box(panel).bottom - parseFloat(getComputedStyle(panel).borderBottomWidth);
  const list = window.chat.list();
  const round = (value) => Math.round(value * 10) / 10;
  return {
    // Above 0: the composer hangs out of the panel. Below 0: a gap under it.
    past: round(box(composer).bottom - inner),
    composer: round(box(composer).height),
    area: round(box(composer.previousElementSibling).height),
    areaToComposer: round(
      box(composer).top - box(composer.previousElementSibling).bottom
    ),
    list: round(box(list).height),
    panel: round(box(panel).height),
    fromBottom: round(Math.abs(list.scrollTop))
  };
}
