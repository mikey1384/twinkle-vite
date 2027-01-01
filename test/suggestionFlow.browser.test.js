import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { build } from 'esbuild';

const { chromium } = createRequire(import.meta.url)('/Users/mikey/.npm-packages/lib/node_modules/playwright');

const REGISTRY = readFileSync(path.resolve(import.meta.dirname, '../src/contexts/requestHelpers/index.ts'), 'utf8');

// Suggesting a branch, and the creator's card, with the real screens in a real
// browser. Only the server's answers are made up. SHOTS=<folder> keeps pictures.
const ROOT = path.resolve(import.meta.dirname, '..');
const PLAY = `import React from 'react'; export default ({ messageId, onClose }) => <div role="dialog" data-play={messageId || 'own'}><button onClick={onClose}>Close</button></div>;`;
const STUBS = {
  '~/contexts': `
    const known = {};
    const helpers = new Proxy({}, { get: (_, name) => (known[name] ||= async (input) => {
      const result = await window.server(name, input);
      if (result?.refuse) throw Object.assign(new Error(result.refuse.message), result.refuse);
      return result;
    }) });
    const actions = new Proxy({}, { get: (_, name) => (known['on' + name] ||= (input) => window.server('on:' + name, input)) });
    const state = { requestHelpers: helpers, state: { chatStatus: {} }, actions };
    export const useAppContext = (pick) => pick(state);
    export const useChatContext = (pick) => pick(state);
    export const useViewContext = (pick) => pick({ state: {}, actions });
    export const useHomeContext = useViewContext, useNotiContext = useViewContext, useContentContext = useViewContext;
    export const useKeyContext = (pick) => pick({ myState: { userId: 4 }, theme: {} });`,
  '~/constants/sockets/api': `export const socket = { on() {}, off() {} };`,
  '~/components/ProfilePic': `export default () => <span style={{ display: 'block', width: '100%', height: '100%', borderRadius: '50%', background: '#f59e0b' }} />;`,
  '~/components/Texts/Textarea': `export default ({ minRows, ...props }) => <textarea rows={minRows} {...props} />;`,
  '~/containers/Build/SuggestionPlayModal': PLAY,
  // Pop-ups the private card can open, not part of this flow.
  '~/components/Build/Rewards/RewardSettingsModal': 'export default () => null;',
  '~/components/Build/UpdateNoteDialog': 'export default () => null;',
  '~/components/Build/ContributionLumineFix': 'export default () => null;'
};
const ENTRY = `
  import React, { useState } from 'react';
  import { createRoot } from 'react-dom/client';
  import { MemoryRouter } from 'react-router-dom';
  import '~/styles/twinkleUiTokens.css';
  import Panel from '~/containers/Build/Editor/BranchSubmitToOwnerPanel';
  import Card from '~/components/Build/ProjectChannel/TeamBranchSuggestion';
  import PrivateCard from '~/containers/Chat/Message/MessageBody/BuildContributionSubmission';
  const root = createRoot(document.getElementById('root'));
  function Editor() {
    const [running, setRunning] = useState(false);
    const [marked, setMarked] = useState(false);
    window.setRunning = setRunning;
    window.setMarked = setMarked;
    return <Panel rootBuildId={2} branchBuildId={33} hasWorkToSend revisionHash="r" ownerUserId={3} ownerUsername="mikey"
      prepare={{ lumineRunActive: running, onUpdate: () => window.server('update'), onReload: () => window.server('reload'),
        branchLumineFixControl: marked ? { loading: running, onFix: () => window.server('fix') } : null }} />;
  }
  window.showPanel = () => root.render(<MemoryRouter><Editor /></MemoryRouter>);
  window.showPrivate = (suggestion, viewer, submission) => root.render(<MemoryRouter><PrivateCard key={JSON.stringify([suggestion, submission, viewer])} channelId={9} messageId={11}
    content="Profile page" myId={viewer} sender={{ id: 4, username: 'snowball3' }} suggestionCard={suggestion || undefined}
    submission={{ rootBuildId: 2, branchBuildId: 33, ownerUserId: 3, contributorUserId: 4, title: 'Red Square', branchLabel: 'Branch 5', changedFiles: [{ path: '/a.js', status: 'updated' }], status: 'open', eventTimeMs: 1, ...submission }} /></MemoryRouter>);
  window.showCard = (suggestion, viewer, project) => root.render(<MemoryRouter><Card key={JSON.stringify([{ ...suggestion, pictureUrl: '' }, project, viewer])} suggestion={suggestion} project={project} messageId={11}
    viewerUserId={viewer} isFounder={viewer === 3} onAskLumine={() => {}} /></MemoryRouter>);`;
const BOARD = { what: 'Speedrun leaderboard', yours: 'counts records', theirs: 'counts crowns', isPoint: false };
const CARD = {
  rootBuildId: 2, branchBuildId: 33, ownerUserId: 3, contributorUserId: 4, status: 'open', ownerUsername: 'mikey', contributorUsername: 'snowball3',
  canAccept: true, creatorChanges: { items: [BOARD], isComplete: true }, pictureUrl: '/shot.png'
};
let browser, script, styles;

before(async () => {
  const result = await build({
    stdin: { contents: ENTRY, resolveDir: ROOT, loader: 'tsx' }, bundle: true, write: false, outdir: 'out', format: 'iife', platform: 'browser',
    jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' }, loader: { '.png': 'dataurl', '.svg': 'dataurl', '.webp': 'dataurl', '.gif': 'dataurl', '.ttf': 'dataurl' },
    plugins: [{
      name: 'site', setup(b) {
        b.onResolve({ filter: /^~\/|\/SuggestionPlayModal$/ }, ({ path: given }) => {
          const id = given.endsWith('/SuggestionPlayModal') ? '~/containers/Build/SuggestionPlayModal' : given;
          if (STUBS[id]) return { path: id, namespace: 'stub' };
          const base = path.join(ROOT, 'src', id.slice(2));
          return { path: ['.ts', '.tsx', '/index.ts', '/index.tsx', ''].map((end) => base + end).find((name) => existsSync(name) && path.extname(name)) };
        });
        b.onResolve({ filter: /^react-sanitized-html$/ }, () => ({ path: path.join(ROOT, 'src/shims/react-sanitized-html.tsx') }));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, ({ path: id }) => ({ contents: STUBS[id], loader: 'tsx', resolveDir: ROOT }));
      }
    }]
  });
  script = result.outputFiles.find((file) => file.path.endsWith('.js')).text;
  styles = result.outputFiles.find((file) => file.path.endsWith('.css'))?.text || '';
  browser = await chromium.launch();
});
after(() => browser?.close());

async function open({ width = 720, answer = () => ({ success: true }) } = {}) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.setDefaultTimeout(5000);
  const problems = [], asked = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  await page.route('**/*', (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: `<!doctype html><meta name="viewport" content="width=device-width"><style>html{font-size:10px}body{margin:0;padding:16px;font:1.5rem -apple-system,sans-serif;background:#fff}#root{max-width:560px}*{box-sizing:border-box}${styles}</style><div id="root"></div>` });
    const picture = process.env.SHOT_PICTURE;
    if (pathname === '/shot.png' && picture) return route.fulfill({ body: readFileSync(picture), contentType: 'image/png' });
    return route.fulfill({ status: 404 });
  });
  await page.exposeFunction('server', async (name, input) => { asked.push([name, input]); if (/^(load|check|use|accept|open|notify|decline)/.test(name) && !REGISTRY.includes(`'${name}'`)) problems.push(`${name} is not registered`); return answer(name, input, asked); });
  await page.goto('https://site.test/');
  await page.addScriptTag({ content: script });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${name}-${width}.png`), fullPage: true }); };
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const names = () => asked.map(([name]) => name);
  return { page, problems, asked, names, button, shot, fits };
}
const team = { team: { channelName: 'Red Square', channelId: 5, bindingId: 6 } };
const sent = { message: { id: 70, timeStamp: 1000 }, delivery: 'team', channel: { channelName: 'Red Square' } };
const ready = (changes, more = {}) => ({ check: { status: 'ready', checkKey: 'k1', changes, isComplete: true, ...more } });

for (const width of [720, 375])
  test(`one press brings in Main, has Lumine combine, asks once and sends (${width}px)`, async () => {
    const checks = [{ check: { status: 'behind_main' } }, { check: { status: 'conflicts', paths: ['/a.js'] } }, ready([BOARD])];
    const s = await open({
      width, answer: (name) =>
        name === 'loadContributionSubmissionTarget' ? team : name === 'checkBuildSuggestion' ? checks.shift() : name === 'notifyBuildOwnerOfContribution' ? sent : { success: true }
    });
    await s.page.evaluate(() => window.showPanel());
    await s.page.getByRole('textbox').fill('Profile page');
    await s.shot('suggest-1-form');
    await s.page.evaluate(() => window.setMarked(true));
    await s.button('Share in Team Chat').click();
    await s.page.getByText('Lumine is combining them').waitFor();
    await s.shot('suggest-2-combining');
    await s.page.evaluate(() => window.setRunning(true));
    await s.page.waitForTimeout(50);
    await s.page.evaluate(() => { window.setMarked(false); window.setRunning(false); });
    await s.page.getByRole('heading', { name: 'Your version changes something mikey made' }).waitFor();
    await s.shot('suggest-3-agree');
    assert.ok(await s.fits());
    assert.ok(!s.names().includes('notifyBuildOwnerOfContribution'), 'nothing is sent before they agree');
    await s.button('Play it').click();
    await s.page.locator('[data-play="own"]').getByRole('button').click();
    await s.button('Send suggestion').click();
    await s.page.getByText('Shared in Red Square.').waitFor();
    assert.deepEqual(s.names(), ['loadContributionSubmissionTarget', 'checkBuildSuggestion', 'update', 'checkBuildSuggestion', 'fix', 'checkBuildSuggestion', 'notifyBuildOwnerOfContribution']);
    const [, given] = s.asked.at(-1);
    assert.deepEqual([given.note, given.agreedCheckKey], ['Profile page', 'k1']);
    assert.deepEqual(s.problems, []);
    await s.page.close();
  });

test('nothing of the creator\'s changed: it goes straight out', async () => {
  const s = await open({ answer: (name) => name === 'loadContributionSubmissionTarget' ? team : name === 'checkBuildSuggestion' ? ready([{ ...BOARD, isPoint: true }]) : sent });
  await s.page.evaluate(() => window.showPanel());
  await s.button('Share in Team Chat').click();
  await s.page.getByText('Shared in Red Square.').waitFor();
  assert.deepEqual(s.names().slice(1), ['checkBuildSuggestion', 'notifyBuildOwnerOfContribution']);
  await s.page.close();
});

test('it never goes round in circles, and an update that does not help says so', async () => {
  const s = await open({ answer: (name) => name === 'loadContributionSubmissionTarget' ? team : name === 'checkBuildSuggestion' ? { check: { status: 'behind_main' } } : {} });
  await s.page.evaluate(() => window.showPanel());
  await s.button('Share in Team Chat').click();
  await s.page.getByRole('alert').getByText('Update your branch from Main first').waitFor();
  assert.deepEqual(s.names().slice(1), ['checkBuildSuggestion', 'update', 'checkBuildSuggestion']);
  await s.page.close();
});

test('use mikey\'s now switches first and waits for the member to send', async () => {
  const s = await open({
    answer: (name) => name === 'loadContributionSubmissionTarget' ? team
      : name === 'checkBuildSuggestion' ? ready([BOARD])
      : name === 'loadCreatorVersionSwitch' ? { switching: 'done' } : { success: true, started: true }
  });
  await s.page.evaluate(() => window.showPanel());
  await s.button('Share in Team Chat').click();
  await s.button('Use mikey’s now').click();
  await s.page.getByText('Lumine is switching your branch').waitFor();
  await s.shot('suggest-4-switching');
  await s.page.getByText('Done! Your branch has mikey’s version now.').waitFor({ timeout: 8000 });
  await s.shot('suggest-5-switched');
  assert.deepEqual(s.names().slice(1), ['checkBuildSuggestion', 'useCreatorVersionOnBranch', 'loadCreatorVersionSwitch', 'reload']);
  assert.equal(s.asked.find(([name]) => name === 'useCreatorVersionOnBranch')[1].checkKey, 'k1');
  await s.page.close();
});

test('a switch that failed says so, and going back while it works stops waiting', async () => {
  let state = 'failed';
  const s = await open({
    answer: (name) => name === 'loadContributionSubmissionTarget' ? team
      : name === 'checkBuildSuggestion' ? ready([BOARD])
      : name === 'loadCreatorVersionSwitch' ? { switching: state } : { success: true, started: true }
  });
  await s.page.evaluate(() => window.showPanel());
  await s.button('Share in Team Chat').click();
  await s.button('Use mikey’s now').click();
  await s.page.getByRole('alert').getByText('Lumine couldn’t switch it this time').waitFor({ timeout: 8000 });
  state = 'done';
  await s.button('Use mikey’s now').click();
  await s.button('Back').click();
  await s.button('Share in Team Chat').waitFor();
  const before = s.names().filter((name) => name === 'loadCreatorVersionSwitch').length;
  await s.page.waitForTimeout(4500);
  assert.equal(s.names().filter((name) => name === 'loadCreatorVersionSwitch').length, before);
  assert.equal(await s.page.getByText('Done! Your branch').count(), 0);
  await s.page.close();
});

test('turned down because something moved: it looks again once, then says why', async () => {
  const refused = { refuse: { status: 409, code: 'build_contribution_creator_changes', message: 'Look again.' } };
  const s = await open({ answer: (name) => name === 'loadContributionSubmissionTarget' ? team : name === 'checkBuildSuggestion' ? ready([BOARD]) : refused });
  await s.page.evaluate(() => window.showPanel());
  await s.page.getByRole('textbox').fill('Profile page');
  await s.button('Share in Team Chat').click();
  await s.button('Send suggestion').click();
  await s.page.waitForTimeout(200);
  assert.deepEqual(s.names().filter((name) => !name.startsWith('load')), ['checkBuildSuggestion', 'notifyBuildOwnerOfContribution', 'checkBuildSuggestion']);
  await s.button('Send suggestion').waitFor();
  await s.page.close();
  const other = await open({ answer: (name) => name === 'loadContributionSubmissionTarget' ? team : name === 'checkBuildSuggestion' ? ready([]) : refused });
  await other.page.evaluate(() => window.showPanel());
  await other.page.getByRole('textbox').fill('Profile page');
  await other.button('Share in Team Chat').click();
  await other.page.getByRole('alert').getByText('Look again.').waitFor();
  assert.equal(await other.page.getByRole('textbox').inputValue(), 'Profile page');
  assert.equal(other.names().filter((name) => name === 'notifyBuildOwnerOfContribution').length, 2);
  await other.page.close();
});

for (const width of [720, 375])
  test(`the card asks once, sends the choice, and shows how it went (${width}px)`, async () => {
    const s = await open({ width });
    const show = async (name, more, viewer = 3) => {
      await s.page.evaluate(([card, who]) => window.showCard(card, who), [{ ...CARD, ...more }, viewer]);
      await s.page.waitForTimeout(150);
      assert.ok(await s.fits(), name);
      await s.shot(`card-${name}`);
    };
    const accept = (state, more = {}) => ({ accept: { state, kept: ['Speedrun leaderboard'], left: [], paidBy: 'branch_owner', ...more } });
    await show('1-ask', {});
    await s.button('Play it').last().click();
    await s.page.locator('[data-play="11"]').getByRole('button').click();
    await s.page.getByRole('checkbox').check();
    // A double press is one press, and the card then looks at how it went.
    await s.button('Accept, keep mine').dblclick();
    await s.page.waitForTimeout(100);
    assert.deepEqual(s.names().slice(-2), ['acceptBuildSuggestion', 'loadBuildSuggestionCard']);
    assert.deepEqual(s.asked.at(-2), ['acceptBuildSuggestion', { buildId: 2, contributionBuildId: 33, suggestionMessageId: 11, choices: ['mine'], payer: 'creator' }]);
    await show('2-several', { creatorChanges: { items: [BOARD, { ...BOARD, what: 'Start button', yours: 'says Play', theirs: 'says Go' }], isComplete: true } });
    await s.button('Keep mine').first().click();
    await s.button('Use theirs').last().click();
    await s.button('Accept').click();
    await s.page.waitForTimeout(50);
    assert.deepEqual(s.asked.findLast(([name]) => name === 'acceptBuildSuggestion')[1].choices, ['mine', 'theirs']);
    await show('3-nothing-changed', { creatorChanges: { items: [], isComplete: true } });
    await show('4-working', accept('working'));
    assert.equal(await s.button('Ask Lumine').count(), 0);
    assert.equal(await s.button('View changes').count(), 0);
    await show('5-waiting-creator', accept('waiting_energy'));
    await show('6-waiting-maker', accept('waiting_energy'), 4);
    assert.equal(await s.button('Try again').count(), 1);
    await show('5b-part-done', accept('waiting_energy', { hasProgress: true }));
    await s.page.getByText('carries on from there').waitFor();
    assert.equal(await s.button('Cover it with my battery').count(), 1);
    // On the creator's battery there is nothing for its maker to pay.
    await show('6b-creator-pays', accept('waiting_energy', { paidBy: 'creator' }), 4);
    assert.equal(await s.button('Try again').count(), 0);
    for (const state of ['needs_branch_owner', 'nothing_left']) {
      await show(`6c-${state}`, accept(state));
      assert.equal(await s.button('Try again').count(), 0, state);
      assert.equal(await s.button('Decline').count(), 1, state);
    }
    await show('7-accepted', { status: 'closed', ...accept('accepted') });
    assert.equal(await s.button('Play it').count(), 0, 'nor by its picture');
    await show('7b-accepted-branch-kept', { status: 'closed', ...accept('accepted', { branchUpdated: false }) }, 4);
    await s.page.getByText('your branch stayed as it was').waitFor();
    await show('8-teammate', {}, 9);
    assert.deepEqual(s.problems, []);
    await s.page.close();
  });

test('on a phone every answer is a full touch target inside the card, and a long name stays clear of Play', async () => {
  const s = await open({ width: 320 });
  await s.page.addStyleTag({ content: 'html{font-size:8px!important}#root{container-type:inline-size}' });
  const card = (more, viewer = 3) => s.page.evaluate(([given, who]) => window.showCard(given, who, { title: 'The very long adventure of a small red square in a big blue world' }), [{ ...CARD, pictureUrl: undefined, ...more }, viewer]);
  const accept = (state) => ({ accept: { state, kept: ['Speedrun leaderboard'], left: [], paidBy: 'branch_owner' } });
  for (const [more, names] of [[{}, ['Accept, keep mine', 'Accept, use theirs', 'Decline']], [accept('waiting_energy'), ['Cover it with my battery']], [{ status: 'closed', ...accept('accepted') }, ['Play the draft']]]) {
    await card(more);
    for (const name of names) assert.ok((await s.button(name).boundingBox()).height >= 44, name);
    assert.ok(await s.fits());
  }
  await card({});
  const title = await s.page.locator('button [aria-hidden] > span').boundingBox();
  const play = await s.page.locator('button').getByText('Play it', { exact: true }).boundingBox();
  assert.ok(title.y + title.height <= play.y, `${title.y + title.height} ${play.y}`);
  await s.page.close();
});

test('a picture that arrives after the card never moves the chat', async () => {
  const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const s = await open();
  await s.page.route('**/ok-*.png', (route) => route.fulfill({ body: PIXEL, contentType: 'image/png' }));
  const show = async (pictureUrl, project, more) => {
    await s.page.evaluate(([card, app]) => window.showCard(card, 9, app), [{ ...CARD, creatorChanges: { items: [], isComplete: true }, pictureUrl, ...more }, project]);
    await s.page.waitForTimeout(100);
    return s.page.evaluate(() => document.getElementById('root').offsetHeight);
  };
  const accepted = { status: 'closed', accept: { state: 'accepted', kept: [], left: [], paidBy: 'branch_owner' } };
  for (const more of [{}, accepted, { status: 'closed' }])
    for (const project of [{ title: 'Red Square', thumbnailUrl: '/ok-cover.png' }, { title: 'Red Square', thumbnailUrl: '/gone.png' }, undefined]) {
      const empty = await show(undefined, project, more);
      assert.equal(await s.page.locator('button').getByText('Play it', { exact: true }).count(), more.status ? 0 : 1);
      assert.equal(await show('/gone-picture.png', project, more), empty, 'a picture that fails');
      assert.equal(await show('/ok-picture.png', project, more), empty, 'a picture that arrives');
      await s.page.locator('img[data-shown="true"]').waitFor();
    }
  assert.deepEqual(s.problems, []);
  await s.page.close();
});

for (const width of [720, 375])
  test(`a private message has the same choice in place of Merge (${width}px)`, async () => {
    const working = { ...CARD, accept: { state: 'working', kept: ['Speedrun leaderboard'], left: [], paidBy: 'branch_owner' } };
    let current = CARD;
    const s = await open({ width, answer: (name) => name === 'loadBuildSuggestionCard' ? { card: current } : { success: true } });
    const show = async (name, card, viewer = 3, submission = {}) => {
      await s.page.evaluate((args) => window.showPrivate(...args), [card, viewer, submission]);
      await s.page.waitForTimeout(200);
      assert.ok(await s.fits(), name);
      await s.shot(`private-${name}`);
      return (await s.page.getByRole('button').evaluateAll((all) => all.map((one) => one.getAttribute('aria-label') || one.innerText.trim()))).filter(Boolean);
    };
    const ask = await show('1-ask', CARD);
    for (const name of ['Accept, keep mine', 'Accept, use theirs', 'Play it', 'Decline', 'Replace Main']) assert.ok(ask.includes(name), `${name}: ${ask}`);
    assert.ok(!ask.includes('Merge'));
    current = working;
    await s.button('Accept, keep mine').click();
    await s.page.waitForTimeout(50);
    assert.deepEqual(s.asked.findLast(([name]) => name === 'acceptBuildSuggestion')[1].choices, ['mine']);
    // The press shows at once, and a missed live update can't leave it there.
    await s.page.getByText('Lumine is finishing it').waitFor();
    current = { ...CARD, status: 'closed', accept: { ...working.accept, state: 'accepted' } };
    await s.page.getByText('Accepted. Thank you, snowball3!').waitFor({ timeout: 9000 });
    current = working;
    const busy = await show('2-working', working);
    assert.ok(!busy.includes('Replace Main') && !busy.includes('Decline'), String(busy));
    const done = await show('3-accepted', { ...CARD, status: 'closed', accept: { ...working.accept, state: 'accepted' } }, 3, { status: 'merged' });
    assert.ok(done.includes('Play the draft'));
    assert.ok((await show('4-declined', { ...CARD, status: 'declined' })).every((name) => !/Accept|Merge|Decline/.test(name)));
    // A newer one was sent since: this one no longer offers anything to take.
    const replaced = await show('6-replaced', { ...CARD, status: 'closed' });
    assert.ok(replaced.every((name) => !/Accept|Merge|Decline|Replace|Play/.test(name)), String(replaced));
    // Cards sent before this keep working as they did.
    const old = await show('5-old', null);
    assert.ok(old.includes('Merge') && old.includes('Decline'));
    assert.deepEqual(s.problems, []);
    await s.page.close();
  });
