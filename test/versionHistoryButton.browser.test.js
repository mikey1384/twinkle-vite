import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');

const fixture = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { library } from '@fortawesome/fontawesome-svg-core';
import Shell from './src/components/ArtifactWorkspace/ArtifactWorkspaceShell';
import Icon from './src/components/Icon';
import MainProjectButton from './src/containers/Build/Editor/MainProjectButton';
import { AppHelperToolbarButton } from './src/containers/Build/PreviewPanel/AppHelperControl';
import { openStudioBtnClass, playBtnClass } from './src/components/Build/ProjectChannel/styles';
${['ClockRotateLeft', 'Redo', 'Expand', 'Times', 'Eye', 'Code', 'CodeBranch', 'BookOpen', 'Film', 'Images', 'Comment', 'Play', 'House', 'Robot', 'WandMagicSparkles'].map(name =>
  `import { fa${name} } from '@fortawesome/pro-solid-svg-icons/fa${name}';
   library.add(fa${name});`
).join('\n')}
const chat = window.surface === 'chat';
const branch = window.surface === 'branch';
const movie = window.surface === 'movie';
window.presses = 0;
const tabs = movie ? [['Shots','film'],['Takes','images']] :
  [['Preview','eye'],['Code','code'],['Changes','code-branch'],['Manual','book-open']].slice(0, chat ? 3 : 4);
createRoot(document.getElementById('root')).render(
  <Shell mode={chat ? 'inline-expandable' : 'page'} expanded enableFullscreen
    title="Sky Drift Arena and the Lost Islands"
    badge={movie ? null : chat ? 'Current draft' : 'v123'}
    tabs={tabs.map(([label,icon]) => ({id:label.toLowerCase(),label,icon}))}
    activeTabId={tabs[0][0].toLowerCase()} onTabChange={()=>{}}
    versionNav={{onHistory:()=>window.presses++}}
    onReload={movie ? undefined : ()=>{}}
    headerActions={!movie && <>
      {window.surface === 'helper' && <AppHelperToolbarButton pairing={window.pairing} />}
      {branch && <MainProjectButton />}
      <button type="button" className={playBtnClass}><Icon icon="play" />Play</button>
      {chat && <button type="button" className={openStudioBtnClass}>Open Full Studio →</button>}
    </>}
    conversationSlot={<div>Team Chat</div>} stageSlot={<div/>}/>
);
`;

test('History stays readable and clickable in the workspace bar', async () => {
  const repo = path.resolve(import.meta.dirname, '..');
  const bundle = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'jsx' },
    alias: { '~': path.join(repo, 'src') },
    plugins: [
      {
        // the buttons only read the theme, and the helper's popup stays closed
        name: 'signed-out-stubs',
        setup(b) {
          b.onResolve({ filter: /^~\/(contexts|components\/(Modal|Button|Buttons\/SwitchButton))$/ }, (args) => ({ path: args.path, namespace: 'stub' }));
          b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
            contents: `export const useKeyContext = (pick) => pick({ myState: {} });
              export const useAppContext = () => undefined;
              export default () => null;`
          }));
        }
      }
    ],
    bundle: true,
    write: false,
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
    loader: Object.fromEntries(
      ['.webp', '.png', '.jpg', '.svg', '.gif', '.mp3', '.wav', '.woff2'].map((ext) => [ext, 'empty'])
    ),
    logLevel: 'error'
  });
  // the site's own base sizes and font
  const siteStyles = readFileSync(path.join(repo, 'src/styles.css'), 'utf8').replace(/^@import.*$/m, '');
  const shots = process.env.SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const width of [320, 390, 820, 1180, 1280, 1512]) {
      for (const surface of ['studio', 'branch', 'helper', 'chat', 'movie']) {
        const page = await browser.newPage({ viewport: { width, height: 800 } });
        await page.setContent('<style>#root{height:100vh}</style><div id="root"></div>');
        await page.addStyleTag({ content: siteStyles });
        await page.addScriptTag({
          content: `window.surface="${surface}";window.pairing={available:true,state:{phase:'idle'}};\n${bundle.outputFiles[0].text}`
        });
        const history = page.getByRole('button', { name: 'Version history' });
        await history.waitFor({ timeout: 3000 });
        const context = `${surface} at ${width}px`;
        assert.equal(await history.innerText(), 'History', context);
        assert.equal(await history.locator('svg').count(), 1, context);
        const problems = await page.evaluate(() => {
          const bar = document.querySelector('.bar');
          const issues = [];
          if (document.documentElement.scrollWidth > innerWidth ||
              bar.scrollWidth > bar.clientWidth) issues.push('overflow');
          for (const el of bar.children) {
            const rect = el.getBoundingClientRect();
            if (rect.left < 0 || rect.right > innerWidth) issues.push(el.className);
          }
          const heights = [...bar.querySelectorAll('.aw-header-actions button')].map((el) => el.offsetHeight);
          if (Math.max(...heights) - Math.min(...heights) > 6) issues.push('uneven buttons');
          for (const label of bar.querySelectorAll('.aw-tab-btn span')) {
            if (label.scrollWidth > label.clientWidth) issues.push(label.textContent);
          }
          if (bar.querySelector('strong').clientWidth < 60) issues.push('title');
          // the window buttons stay on the title's line
          const middle = (el) => {
            const { top, height } = el.getBoundingClientRect();
            return top + height / 2;
          };
          for (const name of ['Fullscreen', 'Close workspace']) {
            const el = bar.querySelector('[aria-label="' + name + '"]');
            if (el && Math.abs(middle(el) - middle(bar.querySelector('strong'))) > 6) issues.push(name);
          }
          const button = bar.querySelector('.aw-history-btn');
          const label = button.querySelector('span');
          if (button.offsetHeight < 44 || !label.offsetWidth ||
              label.scrollWidth > label.clientWidth) issues.push('History');
          return issues;
        });
        assert.deepEqual(problems, [], context);
        if (shots) {
          await page.screenshot({ path: path.join(shots, `${surface}-${width}.png`) });
        }
        await history.click({ timeout: 3000 });
        assert.equal(await page.evaluate(() => window.presses), 1, context);
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
});
