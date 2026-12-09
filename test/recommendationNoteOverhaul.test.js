import { renderToStaticMarkup } from 'react-dom/server';
import statusHarness from './helpers/recommendationStatus.cjs';
import harness from './helpers/chatDialogHarness.cjs';

const { assert, driver, find, nodes, React, settle } = harness;
// This suite also runs with the repository's native Node test runner.
const test = globalThis.test ?? harness.test;
const { loadStatus, recommendationNotes } = statusHarness;
const RecommendationNoteText = statusHarness.RecommendationNoteText.default;
const ClampedText = statusHarness.ClampedText.default;
const noop = () => {};
const {
  NOTE_MAX_LENGTH,
  clampNote,
  shouldCollapseNote,
  truncateNote,
  isBotPostRecommendation,
  readRecommendationNoteEligibility
} = recommendationNotes;

function mount({ props = {}, recommendContent = async () => ({ noteReward: {} }), reason = '' } = {}) {
  const view = driver();
  const Status = loadStatus(view, recommendContent, async () => ({}), { userId: 1 });
  const render = () => view.render(() => Status({
    contentType: 'subject', contentId: 5, uploaderId: 2, justRecommended: true,
    recommendations: [{ userId: 1, username: 'Me', reason, weight: 5 }],
    ...props
  }));
  const editor = () => find(render(), n => n.type === 'textarea');
  const markup = () => renderToStaticMarkup(render());
  return { view, render, editor, markup };
}

test('notes allow 1,000 characters in an auto-growing multi-line editor', () => {
  assert.equal(NOTE_MAX_LENGTH, 1000);
  const { view, editor, markup } = mount();
  // no native maxLength: browsers count UTF-16 units, the API code points
  assert.equal(editor().props.maxLength, undefined);
  assert.doesNotMatch(markup(), /maxlength/i, 'the rendered textarea has no native cap');
  assert.equal(editor().props.rows, 2);
  const long = 'a'.repeat(1200);
  editor().props.onChange({ target: { value: long } });
  assert.equal(editor().props.value.length, 1000, 'never longer than the limit');
  assert.match(markup(), /1,000 \/ 1,000/, 'counter shows past 750 characters');
  const multi = 'Line one\nLine two\n\nLine four';
  editor().props.onChange({ target: { value: multi } });
  assert.equal(editor().props.value, multi, 'newlines are kept');
  assert.doesNotMatch(markup(), /\/ 1,000/, 'counter hides for short notes');
  assert.equal(Array.from(clampNote('🙂'.repeat(1001))).length, 1000);
  view.dispose();
});

test('a mixed emoji and multi-line note gets the full 1,000 code points', async () => {
  const saves = [];
  const { view, editor, markup } = mount({
    recommendContent: async (body) => { saves.push(body.reason); return { noteReward: {} }; }
  });
  // 760 emoji are 1,520 UTF-16 units: a native maxLength of 1,000 would
  // have stopped at 500 of them
  const mixed = `${'🙂'.repeat(380)}\nLine two 👍🏽 ok\n${'🌟'.repeat(380)}`;
  assert.ok(mixed.length > 1000 && Array.from(mixed).length < 1000);
  editor().props.onChange({ target: { value: mixed } });
  assert.equal(editor().props.value, mixed, 'nothing is cut below the limit');
  assert.match(markup(), /\/ 1,000/, 'the counter counts code points');
  const tooLong = `${'🙂'.repeat(999)}\n${'🎉'.repeat(5)}`;
  editor().props.onChange({ target: { value: tooLong } });
  assert.equal(Array.from(editor().props.value).length, 1000);
  assert.equal(editor().props.value, `${'🙂'.repeat(999)}\n`, 'a paste is clamped by code points');
  editor().props.onKeyDown({ key: 'Enter', metaKey: true, preventDefault: noop });
  await settle();
  assert.equal(Array.from(saves[0]).length, 999, 'the saved note is within the limit (trimmed)');
  view.dispose();
});

test('Cmd/Ctrl+Enter saves, Escape dismisses, plain Enter types a newline', async () => {
  const saves = [];
  let dismissed = 0;
  const { view, editor } = mount({
    props: { onDismissNote: () => dismissed++ },
    recommendContent: async (body) => { saves.push(body.reason); return { noteReward: {} }; }
  });
  editor().props.onChange({ target: { value: 'First line\nsecond line explains it.' } });
  let prevented = 0;
  editor().props.onKeyDown({ key: 'Enter', metaKey: false, ctrlKey: false, preventDefault: () => prevented++ });
  assert.equal(prevented, 0);
  assert.deepEqual(saves, []);
  editor().props.onKeyDown({ key: 'Enter', metaKey: true, preventDefault: () => prevented++ });
  await settle();
  assert.deepEqual(saves, ['First line\nsecond line explains it.']);
  assert.equal(dismissed, 1, 'a saved note closes the editor');
  view.dispose();
  dismissed = 0;

  const second = mount({ props: { onDismissNote: () => dismissed++ } });
  second.editor().props.onKeyDown({ key: 'Escape', preventDefault: noop, stopPropagation: noop });
  assert.equal(dismissed, 1);
  second.view.dispose();
});

test('long saved notes collapse with Show more / Show less; short ones do not', () => {
  const short = 'Short and sweet.';
  assert.equal(shouldCollapseNote(short), false);
  assert.equal(truncateNote(short), short);
  const threeLines = 'One\nTwo\nThree';
  assert.equal(shouldCollapseNote(threeLines), true);
  assert.equal(truncateNote(threeLines), 'One\nTwo…');
  const long = 'word '.repeat(60).trim();
  assert.equal(shouldCollapseNote(long), true);
  const preview = truncateNote(long);
  assert.ok(preview.endsWith('…'));
  assert.ok(Array.from(preview).length <= 161);

  const collapsed = renderToStaticMarkup(React.createElement(RecommendationNoteText, { text: long }));
  assert.match(collapsed, /Show more/);
  assert.match(collapsed, /…<\/q>/);
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(RecommendationNoteText, { text: short })), /Show more/);
});

test('the strip clamps each note inline and the Recommenders list uses the shared note display', () => {
  const view = driver();
  const Status = loadStatus(view);
  const note = 'Line one\nLine two\nLine three';
  const render = () => view.render(() => Status({
    contentType: 'subject', uploaderId: 3,
    recommendations: [{ userId: 2, username: 'Hina', reason: note }]
  }));
  const strip = nodes(render(), n => n.type === ClampedText);
  assert.equal(strip.length, 1);
  assert.equal(strip[0].props.text, note);
  assert.equal(strip[0].props.lines, 2);
  find(render(), n => n.props?.['aria-haspopup'] === 'dialog').props.onClick();
  const modal = find(render(), n => n.type === statusHarness.Modal).props;
  const detail = renderToStaticMarkup(modal.users[0].usernameDetail);
  assert.match(detail, /Show more/);
  view.dispose();
});

test('bot posts keep the weight badge, show 0 KP · bot post and never promise +100 KP', async () => {
  for (const props of [
    { isBotAuthor: true },
    { noteRewardSkipReason: 'bot_author' },
    { uploaderId: 7587 },
    { uploaderId: 18619 }
  ]) {
    const { view, markup, render, editor } = mount({ props });
    const html = markup();
    assert.match(html, /0 KP · bot post/);
    assert.match(html, />5×</, 'boost badge stays beside Recommended by you');
    assert.match(html, /Add a note \(optional\)/);
    assert.doesNotMatch(html, /\+100 KP/);
    const save = find(render(), n => n.props?.type === 'submit');
    assert.equal(save.props.children, 'Save');
    view.dispose();
    void editor;
  }
});

test('saving a note on a bot post never shows the vague no-reward message', async () => {
  const { view, editor, render, markup } = mount({
    props: { isBotAuthor: true },
    recommendContent: async () => ({
      isBotAuthor: true, noteRewardEligible: false, noteRewardSkipReason: 'bot_author',
      noteReward: { status: 'skipped', points: 0, reason: 'This recommendation earned no note reward.' }
    })
  });
  editor().props.onChange({ target: { value: 'Zero explained recursion really clearly.' } });
  await find(render(), n => n.type === 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  const html = markup();
  assert.doesNotMatch(html, /earned no note reward/);
  assert.doesNotMatch(html, /\+100 KP/);
  assert.match(html, /Note saved\./);
  assert.ok(nodes(render(), n => n.props?.children === 'Edit').length === 1);
  view.dispose();
});

test('member posts still offer +100 KP', () => {
  const { view, markup, render } = mount();
  assert.match(markup(), /Say why you recommend this to earn \+100 KP/);
  assert.equal(find(render(), n => n.props?.type === 'submit').props.children, 'Save (+100 KP)');
  assert.doesNotMatch(markup(), /bot post/);
  view.dispose();
});

test('an explicit server ruling of no note reward never promises +100 KP', async () => {
  for (const props of [
    { noteRewardEligible: false, noteRewardSkipReason: 'unavailable' }, // Picks V2 off
    { noteRewardEligible: false, noteRewardSkipReason: 'bot_account' } // Zero/Ciel picking
  ]) {
    const { view, markup, render } = mount({ props });
    const html = markup();
    assert.doesNotMatch(html, /\+100 KP/);
    assert.match(html, /Add a note \(optional\)/);
    assert.doesNotMatch(html, /bot post/, 'the bot-post pill is only for bot authors');
    assert.match(html, />5×</, 'the pick keeps its weight');
    assert.equal(find(render(), n => n.props?.type === 'submit').props.children, 'Save');
    view.dispose();
  }
});

test('a real adapted /recommend response rules the reward out after the note opens', async () => {
  const adapt = statusHarness.bundle('helpers/recommendationResponses.ts');
  // the content said nothing; the save response carries the server's ruling
  const { view, editor, render, markup } = mount({
    recommendContent: async () => adapt.adaptRecommendResponse({
      recommendations: [{ userId: 1, reason: 'Clear proof.' }],
      maxRecommenderLevel: 0,
      noteRewardEligible: false,
      noteRewardSkipReason: 'unavailable',
      noteReward: { status: 'skipped', reason: 'This recommendation earned no note reward.' }
    })
  });
  assert.match(markup(), /\+100 KP/, 'eligible until the server says otherwise');
  editor().props.onChange({ target: { value: 'Clear proof with a neat diagram.' } });
  await find(render(), n => n.type === 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  const html = markup();
  assert.doesNotMatch(html, /\+100 KP|earned no note reward/);
  assert.match(html, /Note saved\./);
  view.dispose();

  // Zero/Ciel id fallback still applies with no eligibility fields at all
  const fallback = mount({ props: { uploaderId: 7587 } });
  assert.match(fallback.markup(), /0 KP · bot post/);
  fallback.view.dispose();
});

test('eligibility helpers read only the fields a response carries', () => {
  assert.deepEqual(readRecommendationNoteEligibility({ recommendations: [] }), {});
  assert.deepEqual(
    readRecommendationNoteEligibility({ isBotAuthor: true, noteRewardEligible: false, noteRewardSkipReason: 'bot_author' }),
    { isBotAuthor: true, noteRewardEligible: false, noteRewardSkipReason: 'bot_author' }
  );
  assert.equal(isBotPostRecommendation({ uploaderId: 12 }), false);
  assert.equal(isBotPostRecommendation({ noteRewardSkipReason: 'self', uploaderId: 12 }), false);
  assert.equal(isBotPostRecommendation({ noteRewardSkipReason: 'bot_author' }), true);
});

test('notes sort friend, boost, own, newest; two show inline and the rest open behind a quiet toggle', () => {
  const view = driver();
  const Status = loadStatus(view);
  const recommendations = [
    { userId: 2, username: 'Old', reason: 'Old plain', timeStamp: 10 },
    { userId: 3, username: 'Boost', reason: 'Boosted', weight: 3, timeStamp: 5 },
    { userId: 1, username: 'Me', reason: 'Mine', timeStamp: 50 },
    { userId: 4, username: 'New', reason: 'Newest plain', timeStamp: 90 },
    { userId: 5, username: 'Friend', reason: 'Friend note', timeStamp: 1 },
    { userId: 6, username: 'Quiet', timeStamp: 95 }
  ];
  const render = () => view.render(() => Status({
    contentType: 'subject', uploaderId: 9, recommendations,
    friendPick: { userId: 5, username: 'Friend' }
  }));
  const texts = tree => nodes(tree, n => n.type === ClampedText).map(n => n.props.text);
  const toggle = tree => find(tree, n => n.type === 'button' && /more note|Show fewer/.test(String(n.props.children)));
  assert.deepEqual(texts(render()), ['Friend note', 'Boosted']);
  assert.equal(toggle(render()).props.children, '+3 more notes ▾');
  assert.equal(toggle(render()).props['aria-expanded'], false);
  toggle(render()).props.onClick();
  assert.deepEqual(texts(render()), ['Friend note', 'Boosted', 'Mine', 'Newest plain', 'Old plain']);
  assert.equal(toggle(render()).props.children, 'Show fewer ▴');
  toggle(render()).props.onClick();
  assert.equal(texts(render()).length, 2);
  view.dispose();
});
