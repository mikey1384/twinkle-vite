import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const repo = fileURLToPath(new URL('..', import.meta.url));

// The real ClassCard with its server calls stubbed, plus the avatar,
// dialog, input and note components that pull in the rest of the app.
const fixture = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import ClassCard from './src/containers/Classrooms/ClassCard';

const card = {
  id: 1, version: 1, firstName: 'Mina', username: 'mina1',
  expiresAt: Date.now() / 1000 + 3600
};
const classroom = {
  id: 7,
  branchName: 'Main',
  className: 'Room 5',
  members: 1,
  code: {
    state: 'live', shortCode: 'ABC123', url: 'https://example.test/join/abc',
    seatsUsed: 1, seatCap: 30, expiresAt: Date.now() / 1000 + 86400
  },
  roster: [{ userId: 9, username: 'sam', joinedAt: Date.now() / 1000 - 60, canReset: true }],
  studentCards: location.search === '?pending' ? [card] : []
};
window.calls = [];
window.api = {
  loadClassroom: async () => ({ classroom }),
  changeClassroomCode: async (change) => {
    window.calls.push(change);
    return {
      classroom: { ...classroom, studentCards: [], code: { ...classroom.code, state: 'off' } }
    };
  },
  removeClassroom: async (id) => {
    window.calls.push({ removed: id });
    return { success: true };
  },
  issueClassroomReset: async () => ({
    reset: { username: 'sam', code: 'R3S3T', expiresAt: Date.now() / 1000 + 900 }
  }),
  recordClassroomEvent: async () => {}
};
createRoot(document.getElementById('root')).render(
  <ClassCard classroom={classroom} canCreateStudentAccounts open
    onToggle={() => {}} onRemoved={() => {}} />
);
`;

let script;
let browser;

test.before(async () => {
  const bundle = await build({
    absWorkingDir: repo,
    bundle: true,
    write: false,
    define: {
      'process.env.NODE_ENV': '"production"',
      'import.meta.env': '{}'
    },
    stdin: { resolveDir: repo, loader: 'tsx', contents: fixture },
    plugins: [
      {
        name: 'class-card-fixture',
        setup(builder) {
          const stubs = {
            '~/contexts':
              'export const useAppContext=f=>f({requestHelpers:window.api}),useKeyContext=f=>f({myState:{userId:2,username:"teacher"}})',
            '~/containers/BridgeBuilderQuest/StepCard':
              'export const QuestNote=({children})=>children',
            '~/components/ProfilePic': 'export default () => null',
            '~/components/Modal': 'export default () => null',
            '~/components/Texts/Input': 'export default () => null'
          };
          builder.onResolve({ filter: /^~\// }, ({ path }) =>
            stubs[path] ? { path, namespace: 'fixture' } : undefined
          );
          builder.onLoad(
            { filter: /.*/, namespace: 'fixture' },
            ({ path }) => ({
              contents: stubs[path]
            })
          );
        }
      }
    ]
  });
  script = bundle.outputFiles[0].text;
  const { chromium } = require(
    require.resolve('playwright', {
      paths: [repo, homedir() + '/.npm-packages/lib']
    })
  );
  browser = await chromium.launch({ channel: 'chrome' });
});
test.after(() => browser?.close());

async function openCard(t, { pending = false, touch = false } = {}) {
  const context = await browser.newContext({
    viewport: touch
      ? { width: 375, height: 900 }
      : { width: 1280, height: 900 },
    hasTouch: touch,
    isMobile: touch
  });
  t.after(() => context.close());
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<meta name="viewport" content="width=device-width"><style>html{font-size:10px}</style><div id="root"></div>'
    })
  );
  await page.goto('http://localhost/' + (pending ? '?pending' : ''));
  await page.addScriptTag({ content: script });
  const button = (name) => page.getByRole('button', { name, exact: true });
  await button('Turn off').waitFor();
  return { page, button, calls: () => page.evaluate('window.calls') };
}

for (const { pending, copy } of [
  {
    pending: false,
    copy: 'Turn off the class code? Students won’t be able to join until you make a new code.'
  },
  {
    pending: true,
    copy: 'Turn off the class code? All pending student cards will stop working.'
  }
]) {
  test(`Turn off asks first with ${pending ? 'waiting' : 'no waiting'} students`, async (t) => {
    const { page, button, calls } = await openCard(t, { pending });
    await button('Turn off').click();
    await page.getByText(copy, { exact: true }).waitFor();
    assert.deepEqual(await calls(), []);

    await button('Cancel').click();
    await page.getByText(copy, { exact: true }).waitFor({ state: 'detached' });
    assert.deepEqual(await calls(), []);

    await button('Turn off').click();
    // the confirmation's own Turn off follows the one in the code row
    await button('Turn off').nth(1).click();
    await page.getByText(/This class code is off/).waitFor();
    assert.deepEqual(await calls(), [{ classroomId: 7, action: 'off' }]);
  });
}

test('Remove this class explains how it differs from Turn off', async (t) => {
  const { page, button, calls } = await openCard(t);
  await button('Remove this class').click();
  await page
    .getByText(/Remove Room 5 from My classes\?.*use Turn off instead/)
    .waitFor();
  assert.deepEqual(await calls(), []);
  await button('Cancel').click();
  // with the code already off there is no Turn off button to point at
  await button('Turn off').click();
  await button('Turn off').nth(1).click();
  await page.getByText(/This class code is off/).waitFor();
  await button('Remove this class').click();
  await page.getByText(/Remove Room 5 from My classes\?/).waitFor();
  assert.equal(await page.getByText(/use Turn off instead/).count(), 0);
});

test('touch devices get 44px targets and no hover styling', async (t) => {
  const { page, button } = await openCard(t, { touch: true });
  const shortButtons = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('button')]
        .filter((el) => el.getBoundingClientRect().height < 44)
        .map((el) => el.textContent)
    );
  await button('Reset password').click();
  await button('Done').waitFor();
  assert.deepEqual(await shortButtons(), []);
  await button('Turn off').click();
  await button('Cancel').waitFor();
  assert.deepEqual(await shortButtons(), []);
  await button('Remove this class').click();
  await button('Remove class').waitFor();
  assert.deepEqual(await shortButtons(), []);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    375
  );

  const hover = await page.evaluate(() => {
    const found = { scoped: 0, leaking: [] };
    const walk = (rules, media) => {
      for (const rule of rules) {
        if (rule.selectorText?.includes(':hover')) {
          if (/hover: hover/.test(media) && /pointer: fine/.test(media))
            found.scoped++;
          else found.leaking.push(rule.cssText);
        }
        if (rule.cssRules)
          walk(rule.cssRules, media + (rule.media?.mediaText || ''));
      }
    };
    for (const sheet of document.styleSheets) walk(sheet.cssRules, '');
    return found;
  });
  assert.deepEqual(hover.leaking, []);
  assert.ok(hover.scoped > 0);
});

test('desktop keeps its compact controls and link hover', async (t) => {
  const { page, button } = await openCard(t);
  await button('Reset password').click();
  const done = button('Done');
  await done.hover();
  assert.match(
    await done.evaluate((el) => getComputedStyle(el).textDecorationLine),
    /underline/
  );
  const box = await page
    .getByRole('button', { name: 'Remove this class' })
    .boundingBox();
  assert.ok(box.height < 44);
});
