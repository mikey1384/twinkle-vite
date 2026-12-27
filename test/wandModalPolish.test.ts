import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { transformSync } from 'esbuild';
import ts from 'typescript';
import harness from './helpers/chatDialogHarness.cjs';
import bundleHelpers from './helpers/bundleSource.cjs';

// "Add a wand card" / addressed wand composer: multi-line instructions with
// inline ✨ Polish and one-tap Undo (no AI-polished mark, Mikey 12-09).
const { compile, driver, nodes, deferred, css, root } = harness;
const { bundleSource } = bundleHelpers;
const sponsoredHelp = bundleSource('helpers/sponsoredHelp.ts');
const MODAL = 'src/containers/Chat/Modals/SponsoredHelpModal.tsx';
const noop = () => {};
const Color = new Proxy({}, { get: () => () => '#000' });
const cx = (...names: unknown[]) => names.filter(Boolean).join(' ');
function Modal() {
  return null;
}

type PolishFn = (text: string, options?: { context?: string }) => Promise<any>;

function mount(polishWriting: PolishFn, props: Record<string, unknown> = {}) {
  const view = driver();
  const extraHelpers = (props.requestHelpers || {}) as Record<string, unknown>;
  const mod = compile(MODAL, {
    react: view.hooks,
    '@emotion/css': { css, cx },
    '~/helpers/featureHealthBeacon': { reportFeatureHealth: noop, featureHealthErrorCode: noop },
    '~/components/Modal': Modal,
    '~/components/Button': 'button',
    '~/components/Icon': noop,
    '~/components/WritingPolish': { polishVisibilityCls: '' },
    '~/helpers/writingPolish': bundleSource('helpers/writingPolish.ts'),
    '~/contexts': {
      useAppContext: (select: any) =>
        select({ requestHelpers: { polishWriting, ...extraHelpers } })
    },
    '~/constants/css': { Color, mobileMaxWidth: '767px' },
    '~/helpers/sponsoredHelp': sponsoredHelp
  });
  const Component = mod.default;
  const render = () =>
    view.render(() =>
      Component({ recipientUsername: 'Ann', onHide: noop, ...props })
    );
  const all = (predicate: (n: any) => boolean) => nodes(render(), predicate);
  const textareas = () => all((n) => n.type === 'textarea');
  const byLabel = (label: string) =>
    all((n) => n.props?.['aria-label'] === label)[0];
  const undo = () =>
    all((n) => n.type === 'button' && n.props?.children === 'Undo');
  const type = (label: string, value: string) =>
    byLabel(label).props.onChange({
      target: { value },
      currentTarget: null
    });
  return { view, mod, render, all, textareas, byLabel, undo, type };
}

function textOf(tree: any): string {
  if (tree == null || typeof tree === 'boolean') return '';
  if (typeof tree === 'string' || typeof tree === 'number') return String(tree);
  if (Array.isArray(tree)) return tree.map(textOf).join('');
  return textOf(tree.props?.children);
}

test('polishWriting sends context wand_objective to /content/polish-writing', async () => {
  const file = path.join(root, 'src/contexts/requestHelpers/content.ts');
  const text = readFileSync(file, 'utf8');
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let method = '';
  const visit = (node: ts.Node) => {
    if (ts.isMethodDeclaration(node) && node.name.getText(ast) === 'polishWriting') {
      method = node.getText(ast);
    }
    ts.forEachChild(node, visit);
  };
  visit(ast);
  assert.ok(method, 'polishWriting is defined');
  assert.match(method, /'post' \| 'recommendation_note' \| 'wand_objective'/);
  const code = transformSync(`module.exports = { ${method} };`, { loader: 'ts', format: 'cjs' }).code;
  const posts: any[] = [];
  const module: any = { exports: {} };
  new Function('module', 'request', 'URL', 'auth', code)(
    module,
    { post: async (...args: any[]) => (posts.push(args), { data: { polishedText: 'x', unchanged: false } }) },
    'https://api',
    () => ({ headers: {} })
  );
  await module.exports.polishWriting('make a quiz on fractions', { context: 'wand_objective' });
  assert.deepEqual(posts[0].slice(0, 2), [
    'https://api/content/polish-writing',
    { text: 'make a quiz on fractions', context: 'wand_objective' }
  ]);
});

test('open wand: multi-line textarea, 10-char minimum, inline polish and Undo', async () => {
  const calls: any[] = [];
  const reply = deferred();
  const m = mount((text, options) => {
    calls.push([text, options]);
    return reply.promise;
  }, { open: true, openContext: 'subject' });
  const box = () => m.byLabel('Or write your own');
  const polish = () => m.byLabel('Polish your words with AI');

  assert.equal(box().type, 'textarea');
  assert.equal(box().props.rows >= 2, true);
  assert.equal(box().props.maxLength, 300);
  assert.equal(polish().props.disabled, true, 'empty: no polish');

  m.type('Or write your own', 'help me ');
  assert.equal(polish().props.disabled, true, 'under 10 trimmed characters stays off');
  assert.equal(polish().props['data-polish-idle'], '', 'and out of sight');
  m.type('Or write your own', 'line one\nline two');
  assert.equal(box().props.value, 'line one line two', 'line breaks become spaces (one line on the server)');

  const original = 'teach them how   to make a pixel game';
  m.type('Or write your own', original);
  assert.equal(polish().props.disabled, false);
  assert.equal(polish().props['data-polish-idle'], undefined);

  const pending = polish().props.onClick();
  assert.deepEqual(calls, [[original.trim(), { context: 'wand_objective' }]]);
  assert.equal(polish().props['data-loading'], true, 'spinner while polishing');
  reply.resolve({
    polishedText: `Teach them to build a pixel-art game, step by step. ${'more words '.repeat(40)}`,
    unchanged: false
  });
  await pending;

  assert.match(box().props.value, /^Teach them to build a pixel-art game/);
  assert.equal(box().props.value.length <= 300, true, 'fits the 300-character limit');
  assert.equal(m.undo().length, 1, 'Undo takes the Polish slot');
  assert.equal(m.undo()[0].props['aria-label'], 'Undo polish');
  assert.equal(polish(), undefined);
  assert.doesNotMatch(textOf(m.render()), /AI-polished|polished with AI/i);

  m.undo()[0].props.onClick();
  assert.equal(box().props.value, original, 'Undo restores the exact pre-polish words');
  assert.equal(m.undo().length, 0);
  m.view.dispose();
});

test('open wand: an edit or preset pick drops a slow polish; picks clear Undo', async () => {
  const replies: ReturnType<typeof deferred>[] = [];
  const m = mount(() => {
    const reply = deferred();
    replies.push(reply);
    return reply.promise;
  }, { open: true, openContext: 'subject' });
  const box = () => m.byLabel('Or write your own');
  const polish = () => m.byLabel('Polish your words with AI');
  const nextPreset = () =>
    m.all((n) => n.props?.role === 'radio' && n.props['aria-checked'] === false && !['Zero', 'Ciel'].includes(textOf(n)))[0];

  m.type('Or write your own', 'explain what the wand button does');
  const first = polish().props.onClick();
  m.type('Or write your own', 'explain what the wand button does, briefly');
  assert.equal(polish().props['data-loading'], undefined, 'editing cancels the polish');
  replies[0].resolve({ polishedText: 'Stale polished words here', unchanged: false });
  await first;
  assert.equal(box().props.value, 'explain what the wand button does, briefly');
  assert.equal(m.undo().length, 0);

  const second = polish().props.onClick();
  const preset = nextPreset();
  assert.ok(preset, 'a preset pill');
  preset.props.onClick();
  replies[1].resolve({ polishedText: 'Another stale polish result', unchanged: false });
  await second;
  assert.equal(box().props.value, '', 'the pick stays; the textarea is empty');
  assert.equal(m.undo().length, 0);

  // polish succeeds, then a preset pick clears Undo
  m.type('Or write your own', 'quiz them on the times tables');
  const third = polish().props.onClick();
  replies[2].resolve({ polishedText: 'Quiz them on the times tables.', unchanged: false });
  await third;
  assert.equal(m.undo().length, 1);
  nextPreset().props.onClick();
  assert.equal(m.undo().length, 0, 'picking a preset clears Undo');
  m.view.dispose();
});

test('open wand: unchanged reply and errors show a quiet hint; closing drops the reply', async () => {
  const replies: ReturnType<typeof deferred>[] = [];
  const m = mount(() => {
    const reply = deferred();
    replies.push(reply);
    return reply.promise;
  }, { open: true, openContext: 'chat' });
  const polish = () => m.byLabel('Polish your words with AI');
  m.type('Or write your own', 'Make a fractions quiz for them');
  let pending = polish().props.onClick();
  replies[0].resolve({ polishedText: 'Make a fractions quiz for them', unchanged: true });
  await pending;
  assert.match(textOf(m.render()), /Reads well as it is\./);
  assert.equal(m.undo().length, 0);

  pending = polish().props.onClick();
  replies[1].reject(Object.assign(new Error('limit'), { response: { status: 429 } }));
  await pending;
  assert.match(textOf(m.render()), /Daily polish limit reached\./);

  pending = polish().props.onClick();
  m.view.dispose();
  replies[2].resolve({ polishedText: 'Late words after close', unchanged: false });
  await pending;
  assert.equal(m.view.lateUpdates, 0, 'no state updates after the modal closed');
});

test('open wand: count shows only near the limit; Insert waits for a polish', async () => {
  const reply = deferred();
  const m = mount(() => reply.promise, { open: true, openContext: 'subject' });
  m.type('Or write your own', 'short words for the wand');
  assert.doesNotMatch(textOf(m.render()), /\/300/);
  m.type('Or write your own', 'a'.repeat(250));
  assert.match(textOf(m.render()), /250\/300/);
  const pending = m.byLabel('Polish your words with AI').props.onClick();
  const source = readFileSync(path.join(root, MODAL), 'utf8');
  assert.match(source, /const canInsert = [^;]*!polishing;/);
  assert.match(source, /const canSave = [^;]*!polishing;/);
  reply.resolve({ polishedText: 'b'.repeat(10), unchanged: false });
  await pending;
  m.view.dispose();
});

test('addressed wand: each thing is a textarea with its own Polish and Undo', async () => {
  const replies: ReturnType<typeof deferred>[] = [];
  const calls: any[] = [];
  const m = mount((text, options) => {
    calls.push([text, options]);
    const reply = deferred();
    replies.push(reply);
    return reply.promise;
  }, { target: { channelId: 7 } });

  assert.equal(m.byLabel('Thing 1').type, 'textarea');
  assert.equal(m.byLabel('Polish thing 1 with AI'), undefined, 'an empty row stays clean');
  m.type('Thing 1', 'quiz');
  assert.equal(m.byLabel('Polish thing 1 with AI').props.disabled, true, '10-character minimum');
  m.type('Thing 1', 'quiz me on fractions please');

  const add = m.all((n) => n.type === 'button' && /Add another/.test(textOf(n)))[0];
  add.props.onClick();
  m.type('Thing 2', 'show me around the arena');

  const p1 = m.byLabel('Polish thing 1 with AI').props.onClick();
  assert.deepEqual(calls[0], ['quiz me on fractions please', { context: 'wand_objective' }]);
  assert.equal(m.byLabel('Polish thing 2 with AI').props.disabled, true, 'one polish at a time');
  replies[0].resolve({ polishedText: 'Quiz me on fractions.', unchanged: false });
  await p1;
  assert.equal(m.byLabel('Thing 1').props.value, 'Quiz me on fractions.');
  assert.equal(m.byLabel('Thing 2').props.value, 'show me around the arena');
  assert.equal(m.undo().length, 1);
  assert.equal(m.undo()[0].props['aria-label'], 'Undo polish for thing 1');

  // an edit to thing 2 during its polish drops the reply
  const p2 = m.byLabel('Polish thing 2 with AI').props.onClick();
  m.type('Thing 2', 'show me around the Arena');
  replies[1].resolve({ polishedText: 'Stale arena tour', unchanged: false });
  await p2;
  assert.equal(m.byLabel('Thing 2').props.value, 'show me around the Arena');

  // removing thing 1 drops its Undo; thing 2 moves up with no Undo
  m.byLabel('Remove thing 1').props.onClick();
  assert.equal(m.byLabel('Thing 1').props.value, 'show me around the Arena');
  assert.equal(m.undo().length, 0);

  // Undo on the remaining row restores its own words
  const p3 = m.byLabel('Polish thing 1 with AI').props.onClick();
  replies[2].resolve({ polishedText: 'Give me a tour of the Arena.', unchanged: false });
  await p3;
  m.undo()[0].props.onClick();
  assert.equal(m.byLabel('Thing 1').props.value, 'show me around the Arena');
  m.view.dispose();
});

test('helpers: fit to the limit at a word boundary; Enter adds no line', () => {
  const { mod } = mount(async () => ({}));
  assert.equal(mod.fitWandObjective('  a  b\n c ', 300), 'a b c');
  const long = mod.fitWandObjective(`${'word '.repeat(80)}`, 300);
  assert.equal(long.length <= 300, true);
  assert.match(long, /word$/);
  const m = mount(async () => ({}), { open: true });
  let prevented = false;
  m.byLabel('Or write your own').props.onKeyDown({
    key: 'Enter',
    nativeEvent: { isComposing: false },
    preventDefault: () => (prevented = true)
  });
  assert.equal(prevented, true, 'Enter neither submits nor adds a line');
});

test('addressed wand: removing thing 1 during thing 2\'s polish drops the reply', async () => {
  const replies: ReturnType<typeof deferred>[] = [];
  const m = mount(() => {
    const reply = deferred();
    replies.push(reply);
    return reply.promise;
  }, { target: { channelId: 7 } });

  m.type('Thing 1', 'quiz me on fractions please');
  m.all((n) => n.type === 'button' && /Add another/.test(textOf(n)))[0].props.onClick();
  const second = 'show me  around the Arena, ok?';
  m.type('Thing 2', second);

  const pending = m.byLabel('Polish thing 2 with AI').props.onClick();
  assert.equal(m.byLabel('Polish thing 2 with AI').props['data-loading'], true);
  m.byLabel('Remove thing 1').props.onClick();
  assert.equal(m.byLabel('Thing 2'), undefined, 'one row left');
  assert.equal(m.byLabel('Thing 1').props.value, second, 'thing 2 moved up');
  assert.equal(m.byLabel('Polish thing 1 with AI').props['data-loading'], undefined, 'the polish was dropped');

  replies[0].resolve({ polishedText: 'Give me a tour of the Arena.', unchanged: false });
  await pending;
  assert.equal(m.byLabel('Thing 1').props.value, second, 'the shifted row keeps its exact words');
  assert.equal(m.undo().length, 0, 'no Undo on the shifted row');
  assert.equal(m.byLabel('Undo polish for thing 1'), undefined);
  assert.doesNotMatch(textOf(m.render()), /Reads well as it is|Couldn’t polish/);
  assert.equal(m.byLabel('Polish thing 1 with AI').props.disabled, false, 'Polish is free again');
  m.view.dispose();
});
