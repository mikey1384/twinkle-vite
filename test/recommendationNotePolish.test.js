import { renderToStaticMarkup } from 'react-dom/server';
import statusHarness from './helpers/recommendationStatus.cjs';
import harness from './helpers/chatDialogHarness.cjs';

const { assert, deferred, driver, find, nodes } = harness;
// This suite also runs with the repository's native Node test runner.
const test = globalThis.test ?? harness.test;
const { loadStatus } = statusHarness;
const noop = () => {};

function mount(polishWriting, recommendContent = async () => ({ noteReward: {} })) {
  const view = driver();
  const Status = loadStatus(view, recommendContent, noop, { userId: 1 }, noop, { polishWriting });
  const render = () => view.render(() => Status({
    contentType: 'subject', contentId: 5, uploaderId: 2, justRecommended: true,
    recommendations: [{ userId: 1, username: 'Me', reason: '' }]
  }));
  const input = () => find(render(), n => n.type === 'textarea');
  const polishButton = () => nodes(render(), n => n.props?.['aria-label'] === 'Polish note with AI')[0];
  const undoButton = () => nodes(render(), n => n.type === 'button' && n.props.children === 'Undo')[0];
  return { view, render, input, polishButton, undoButton };
}

test('✨ Polish waits for a real note, then replaces it (≤1,000 chars) with an inline Undo', async () => {
  const calls = [];
  const reply = deferred();
  const { view, render, input, polishButton, undoButton } = mount((text, options) => {
    calls.push([text, options]);
    return reply.promise;
  });
  assert.equal(polishButton().props.disabled, true, 'empty note cannot be polished');
  input().props.onChange({ target: { value: 'short one' } });
  assert.equal(polishButton().props.disabled, true, 'under 10 characters stays disabled');
  assert.equal(polishButton().props['data-polish-idle'], '', 'and out of sight');
  const original = 'the ending was so good i cried a bit';
  input().props.onChange({ target: { value: original } });
  assert.equal(polishButton().props.disabled, false);
  assert.equal(polishButton().props['data-polish-idle'], undefined);

  const pending = polishButton().props.onClick();
  assert.deepEqual(calls, [[original, { context: 'recommendation_note' }]]);
  assert.equal(polishButton().props.loading, true);
  assert.equal(input().props.disabled, true, 'the note is locked while polishing');
  reply.resolve({ polishedText: `The ending landed hard. ${'x'.repeat(1200)}`, unchanged: false });
  await pending;

  assert.equal(Array.from(input().props.value).length <= 1000, true, 'never longer than the note limit');
  assert.match(input().props.value, /^The ending landed hard\./);
  assert.ok(undoButton(), 'Undo sits right beside the note');
  assert.equal(polishButton(), undefined, 'Undo takes the Polish slot');
  const markup = renderToStaticMarkup(render());
  assert.doesNotMatch(markup, /AI-polished|polished with AI/i, 'no provenance badge for notes');

  undoButton().props.onClick();
  assert.equal(input().props.value, original);
  assert.equal(undoButton(), undefined);
  view.dispose();
});

test('submitting during polish and a late reply after removing the recommendation are ignored', async () => {
  const reply = deferred();
  let saves = 0;
  const view = driver();
  const Status = loadStatus(view, () => { saves++; }, noop, {userId: 1}, noop, {
    polishWriting: () => reply.promise
  });
  let recommended = true;
  const render = () => view.render(() => Status({
    contentType: 'subject', contentId: 5, justRecommended: true,
    recommendations: recommended ? [{userId: 1, reason: ''}] : []
  }));
  find(render(), n => n.type === 'textarea').props.onChange({target: {value: 'My original reason'}});
  const pending = find(render(), n => n.props?.['aria-label'] === 'Polish note with AI').props.onClick();
  await find(render(), n => n.type === 'form').props.onSubmit({preventDefault: noop});
  assert.equal(saves, 0);
  recommended = false;
  render();
  recommended = true;
  render();
  reply.resolve({polishedText: 'Stale polished reason'});
  await pending;
  assert.equal(find(render(), n => n.type === 'textarea').props.value, '');
  view.dispose();
});

test('a saved polished note carries no AI-polished mark and an unchanged polish keeps the note', async () => {
  const saves = [];
  const { view, render, input, polishButton } = mount(
    async text => (text.startsWith('Keep') ? { polishedText: text, unchanged: true } : { polishedText: 'A crisp, specific reason.', unchanged: false }),
    async payload => { saves.push(payload); return { noteReward: {} }; }
  );
  input().props.onChange({ target: { value: 'Keep this exact wording please' } });
  await polishButton().props.onClick();
  assert.equal(input().props.value, 'Keep this exact wording please');
  assert.match(renderToStaticMarkup(render()), /reads well as it is/);

  input().props.onChange({ target: { value: 'it was really good and helpful' } });
  await polishButton().props.onClick();
  assert.equal(input().props.value, 'A crisp, specific reason.');
  await find(render(), n => n.type === 'form').props.onSubmit({ preventDefault: noop });
  assert.equal(saves.length, 1);
  assert.equal(saves[0].reason, 'A crisp, specific reason.');
  assert.equal(saves[0].writingProvenance?.isAiPolished, true);
  assert.equal(saves[0].writingProvenance?.originalContent, 'it was really good and helpful');
  assert.doesNotMatch(renderToStaticMarkup(render()), /AI-polished/i);
  view.dispose();
});

test('Polish on a private note’s public line never sends or replaces the private draft', async () => {
  const view = driver();
  const calls = [];
  const saves = [];
  const row = {
    userId: 1, username: 'Me', isNotePrivate: true,
    reason: 'worth reading again', privateReason: 'Sensitive private text', privateNoteEditedAt: 42
  };
  const Status = loadStatus(view, async payload => {
    saves.push(payload);
    return { recommendations: [{ ...row, reason: payload.publicReason, noteEditedAt: 50 }] };
  }, noop, { userId: 1 }, noop, {
    polishWriting: async (text, options) => {
      calls.push([text, options]);
      return { polishedText: 'Worth reading again.', unchanged: false };
    }
  });
  const render = () => view.render(() => Status({
    contentType: 'subject', contentId: 5, uploaderId: 2, recommendations: [row]
  }));
  assert.doesNotMatch(renderToStaticMarkup(render()), /Edited/, 'recommendation notes carry no Edited label');
  find(render(), n => n.props?.children === 'Edit public line').props.onClick();
  const polish = () => find(render(), n => n.props?.['aria-label'] === 'Polish public line with AI');
  const input = () => find(render(), n => n.props?.['aria-label'] === 'What others see');
  await polish().props.onClick();
  assert.deepEqual(calls, [[row.reason, { context: 'recommendation_note' }]]);
  assert.equal(input().props.value, 'Worth reading again.');
  find(render(), n => n.props?.children === 'Undo').props.onClick();
  assert.equal(input().props.value, row.reason);
  await polish().props.onClick();
  await find(render(), n => n.type === 'form').props.onSubmit({ preventDefault: noop });
  assert.deepEqual(saves, [{
    contentId: 5, contentType: 'subject', rootType: undefined, expectedUserId: 1,
    publicReason: 'Worth reading again.', editAiPolished: true
  }]);
  view.dispose();
});
