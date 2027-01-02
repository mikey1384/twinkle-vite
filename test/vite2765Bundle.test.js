/* eslint-disable react/prop-types */
// 2.7.65 bundle: private recommendation notes, 2 free picks, the Home
// Refresh bar and new public chat groups on Home and in Spotlight.
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import harness from './helpers/chatDialogHarness.cjs';
import statusHarness from './helpers/recommendationStatus.cjs';
import { createHomeFeedImpressions } from '../src/helpers/homeFeedImpressions.ts';
import {
  compareRefreshedHomeTop,
  formatFeedUpdatedAgo,
  formatHomeRefreshOutcome,
  getTopHomeFeedIds
} from '../src/helpers/homeFeedFreshness.ts';
import {
  formatPublicGroupMembers,
  getPublicGroupPath,
  getPublicGroupThumbUrl,
  isPublicGroupFeed
} from '../src/helpers/publicGroupFeed.ts';
import {
  isPublicGroupSpotlight,
  publicGroupBadgeLabel
} from '../src/containers/Home/Stories/Featured/spotlightHighlights.ts';
import usernameText from './helpers/usernameText.cjs';

const { UsernameText } = usernameText;

const { assert, compile, css, deferred, driver, find, nodes, React, settle } = harness;
const test = globalThis.test ?? harness.test;
const { bundle, loadStatus, recommendationNotes } = statusHarness;
const recommendationResponses = bundle('helpers/recommendationResponses.ts');
const noop = () => {};
const text = (tree) => renderToStaticMarkup(tree);
const byType = (tree, type) => find(tree, (n) => n.type === type);
const byText = (tree, label) => find(tree, (n) => n.props?.children === label);

const PRIVATE_ROW = {
  userId: 1,
  username: 'Me',
  weight: 1,
  reason: 'I thought this was worth sharing!',
  isNotePrivate: true,
  privateReason: 'Honestly the third step finally made sense to me.'
};

function mountStatus({
  account = { userId: 1 },
  recommendations = [PRIVATE_ROW],
  props = {},
  recommendContent = async () => ({ noteReward: {} }),
  editRecommendationNote = async () => ({ noteReward: {} }),
  loadRecommendationNoteStatus = async () => ({})
} = {}) {
  const view = driver();
  const Status = loadStatus(
    view,
    recommendContent,
    loadRecommendationNoteStatus,
    account,
    noop,
    { editRecommendationNote }
  );
  const render = (extra = {}) =>
    view.render(() =>
      Status({
        contentType: 'subject',
        contentId: 5,
        uploaderId: 2,
        recommendations,
        ...props,
        ...extra
      })
    );
  return { view, render };
}

const destinationRadios = (tree) => nodes(tree, (n) => n.props?.role === 'radio');
const privateRadio = (tree) => destinationRadios(tree).at(-1);
const noteRadio = (tree) => destinationRadios(tree)[0];

// Pillar 1: private notes -------------------------------------------------

test('a public note keeps the single box and saves with the edit-only PUT (never a re-recommend)', async () => {
  const posts = [];
  const edits = [];
  const { view, render } = mountStatus({
    recommendations: [{ userId: 1, username: 'Me', weight: 1, reason: '' }],
    props: { justRecommended: true },
    recommendContent: async (body) => { posts.push(body); return { noteReward: {} }; },
    editRecommendationNote: async (body) => { edits.push(body); return {}; }
  });
  const tree = render();
  assert.equal(nodes(tree, (n) => n.type === 'textarea').length, 1, 'one note box');
  assert.equal(privateRadio(tree).props['aria-checked'], false, 'private mode starts off');
  assert.match(text(render()), /Stays on this recommendation/);
  assert.doesNotMatch(text(render()), /Only you see this; others see a short summary/);
  byType(render(), 'textarea').props.onChange({ target: { value: 'The worked example on step two helped.' } });
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.deepEqual(posts, [], 'Save never POSTs (a withdrawn pick must not be re-created)');
  assert.equal(edits.length, 1);
  assert.equal(edits[0].contentId, 5);
  assert.equal(edits[0].contentType, 'subject');
  assert.equal(edits[0].expectedUserId, 1);
  assert.equal(edits[0].reason, 'The worked example on step two helped.');
  assert.equal(edits[0].requestedAudience, 'karma_justification');
  assert.equal(edits[0].audienceSource, 'auto');
  assert.equal('isPrivateNote' in edits[0], false);
  view.dispose();
});

test('private mode sends the same box as the full note with no public line', async () => {
  const edits = [];
  const posts = [];
  const { view, render } = mountStatus({
    recommendations: [{ userId: 1, username: 'Me', weight: 1, reason: '' }],
    props: { justRecommended: true },
    recommendContent: async (body) => { posts.push(body); return {}; },
    editRecommendationNote: async (body) => {
      edits.push(body);
      return {
        noteReward: { status: 'pending' },
        recommendations: [{ userId: 1, reason: PRIVATE_ROW.reason, isNotePrivate: true, privateReason: body.privateReason }]
      };
    }
  });
  render();
  privateRadio(render()).props.onClick();
  assert.match(text(render()), /Only you see this; others see a short summary/);
  assert.equal(byType(render(), 'textarea').props.placeholder, 'Write your honest take…');
  assert.equal(nodes(render(), (n) => n.type === 'textarea').length, 1, 'no second input');
  byType(render(), 'textarea').props.onChange({ target: { value: '  My teacher would never explain it this clearly.  ' } });
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.deepEqual(posts, []);
  assert.deepEqual(edits, [{
    contentId: 5, contentType: 'subject', rootType: undefined, expectedUserId: 1,
    isPrivateNote: true, privateReason: 'My teacher would never explain it this clearly.'
  }]);
  assert.equal('reason' in edits[0], false, 'private text never travels in reason');
  assert.equal('publicReason' in edits[0], false);
  assert.equal('writingProvenance' in edits[0], false, 'private draft never travels in public provenance');
  assert.equal(nodes(render(), (n) => n.type === 'textarea').length, 0, 'a confirmed save closes the editor');
  view.dispose();
});

test('the owner sees What others see and their private note; others see only the public line', () => {
  const owner = mountStatus();
  const ownerMarkup = text(owner.render());
  assert.match(ownerMarkup, /What others see/);
  assert.match(ownerMarkup, /I thought this was worth sharing!/);
  assert.match(ownerMarkup, /Your private note/);
  assert.match(ownerMarkup, /Hidden from other members/);
  assert.doesNotMatch(ownerMarkup, /Only visible to you/, 'admins may review judged notes');
  assert.match(ownerMarkup, /third step finally made sense/);
  assert.match(ownerMarkup, /Edit public line/);
  owner.view.dispose();

  // Even a row that wrongly carried owner fields renders publicly for others.
  const other = mountStatus({ account: { userId: 9 } });
  const otherMarkup = text(other.render());
  assert.match(otherMarkup, /I thought this was worth sharing!/);
  assert.doesNotMatch(otherMarkup, /third step finally made sense/);
  assert.doesNotMatch(otherMarkup, /Your private note|What others see|Edit public line/);
  other.view.dispose();
});

test('the editor seeds the private note and never carries a draft across accounts', async () => {
  const account = { userId: 1 };
  const { view, render } = mountStatus({ account });
  byText(render(), 'Edit note').props.onClick();
  await settle();
  assert.equal(byType(render(), 'textarea').props.value, PRIVATE_ROW.privateReason);
  assert.equal(privateRadio(render()).props['aria-checked'], true);
  byType(render(), 'textarea').props.onChange({ target: { value: 'Draft with a secret name: Jina' } });
  assert.equal(byType(render(), 'textarea').props.value, 'Draft with a secret name: Jina');

  account.userId = 9; // another member signs in on this device
  const markup = text(render());
  assert.doesNotMatch(markup, /Jina|third step finally made sense/);
  assert.equal(nodes(render(), (n) => n.type === 'textarea').length, 0);
  account.userId = 1;
  render();
  assert.equal(nodes(render(), (n) => n.type === 'textarea').length, 0, 'the editor closed');
  assert.doesNotMatch(text(render()), /Jina/, 'the old draft is gone');
  view.dispose();
});

test('turning private off publishes the edited text with isPrivateNote false', async () => {
  const edits = [];
  const { view, render } = mountStatus({
    editRecommendationNote: async (body) => { edits.push(body); return { noteReward: {} }; }
  });
  byText(render(), 'Edit note').props.onClick();
  await settle();
  noteRadio(render()).props.onClick();
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.equal(edits.length, 1);
  assert.equal(edits[0].isPrivateNote, false);
  assert.equal(edits[0].reason, PRIVATE_ROW.privateReason);
  view.dispose();
});

test('Edit public line allows saving blank, offers 1-click Leave blank, and surfaces server errors', async () => {
  const edits = [];
  const saved = [];
  let fail = false;
  const { view, render } = mountStatus({
    props: { onNoteSaved: (res) => saved.push(res) },
    editRecommendationNote: async (body) => {
      edits.push(body);
      if (fail) {
        throw { status: 400, code: 'invalid_recommendation_note', message: 'Public takeaway contains no visible text' };
      }
      return { recommendations: [{ ...PRIVATE_ROW, reason: body.publicReason || null }] };
    }
  });
  byText(render(), 'Edit public line').props.onClick();
  const input = () => find(render(), (n) => n.type === 'input' && n.props['aria-label'] === 'What others see');
  const form = () => find(render(), (n) => n.type === 'form' && n.props.onSubmit && nodes(n, (c) => c.props?.['aria-label'] === 'What others see').length);
  assert.equal(input().props.value, PRIVATE_ROW.reason);
  assert.equal(input().props.placeholder, 'Optional — leave blank to show no public note');

  // Clearing to blank and clicking Save succeeds and sends publicReason: ''.
  input().props.onChange({ target: { value: '   ' } });
  const saveBtn = byText(form(), 'Save');
  assert.equal(Boolean(saveBtn.props.disabled), false, 'Save stays enabled when blank');
  await form().props.onSubmit({ preventDefault: noop });
  await settle();
  assert.deepEqual(edits.at(-1), { contentId: 5, contentType: 'subject', rootType: undefined, publicReason: '', expectedUserId: 1 });
  assert.equal(saved.at(-1).recommendations[0].reason, null);
  assert.equal(nodes(render(), (n) => n.props?.['aria-label'] === 'What others see').length, 0, 'editor closed after blank save');

  // Reopen, test server error handling, then 1-click Leave blank and custom text save.
  byText(render(), 'Edit public line').props.onClick();
  fail = true;
  input().props.onChange({ target: { value: 'Something new' } });
  await form().props.onSubmit({ preventDefault: noop });
  await settle();
  assert.match(text(render()), /Public takeaway contains no visible text/);

  fail = false;
  await byText(form(), 'Leave blank').props.onClick();
  await settle();
  assert.deepEqual(edits.at(-1), { contentId: 5, contentType: 'subject', rootType: undefined, publicReason: '', expectedUserId: 1 });
  assert.equal(saved.at(-1).recommendations[0].reason, null);
  assert.equal(nodes(render(), (n) => n.props?.['aria-label'] === 'What others see').length, 0, 'editor closed after Leave blank');

  byText(render(), 'Edit public line').props.onClick();
  input().props.onChange({ target: { value: 'Loved the example!' } });
  await form().props.onSubmit({ preventDefault: noop });
  await settle();
  assert.deepEqual(edits.at(-1), { contentId: 5, contentType: 'subject', rootType: undefined, publicReason: 'Loved the example!', expectedUserId: 1 });
  assert.equal(saved.at(-1).recommendations[0].reason, 'Loved the example!');
  assert.equal(nodes(render(), (n) => n.props?.['aria-label'] === 'What others see').length, 0, 'editor closed');
  view.dispose();
});

test('a private note with blank public line shows Nothing shown publicly to the owner and no quote box to others', async () => {
  const hiddenPublicRow = { ...PRIVATE_ROW, reason: null };
  const edits = [];
  const saved = [];
  const owner = mountStatus({
    props: {
      recommendations: [hiddenPublicRow],
      onNoteSaved: (res) => saved.push(res)
    },
    editRecommendationNote: async (body) => {
      edits.push(body);
      return { recommendations: [{ ...hiddenPublicRow, reason: body.publicReason || null }] };
    }
  });
  const ownerMarkup = text(owner.render());
  assert.match(ownerMarkup, /What others see/);
  assert.match(ownerMarkup, /Nothing shown publicly/);
  assert.match(ownerMarkup, /Add public line/);
  assert.doesNotMatch(ownerMarkup, /Edit public line/);
  assert.match(ownerMarkup, /Your private note/);
  assert.match(ownerMarkup, /Hidden from other members/);
  assert.match(ownerMarkup, /third step finally made sense/);
  assert.match(ownerMarkup, /Edit note/);

  // Clicking Add public line opens the editor so the owner can add one later.
  byText(owner.render(), 'Add public line').props.onClick();
  const input = () => find(owner.render(), (n) => n.type === 'input' && n.props['aria-label'] === 'What others see');
  const form = () => find(owner.render(), (n) => n.type === 'form' && n.props.onSubmit && nodes(n, (c) => c.props?.['aria-label'] === 'What others see').length);
  assert.equal(input().props.value, '');
  input().props.onChange({ target: { value: 'Really appreciated this!' } });
  await form().props.onSubmit({ preventDefault: noop });
  await settle();
  assert.deepEqual(edits, [{ contentId: 5, contentType: 'subject', rootType: undefined, publicReason: 'Really appreciated this!', expectedUserId: 1 }]);
  assert.equal(saved.at(-1).recommendations[0].reason, 'Really appreciated this!');
  owner.view.dispose();

  // Other members see only Recommended by <user> with zero quote box and zero private copy.
  const other = mountStatus({
    account: { userId: 9 },
    props: { recommendations: [hiddenPublicRow] }
  });
  const otherMarkup = text(other.render());
  assert.match(otherMarkup, /Recommended by/);
  assert.match(otherMarkup, /Me/);
  assert.doesNotMatch(otherMarkup, /Nothing shown publicly|What others see|Add public line|Your private note|third step finally made sense|I thought this was worth sharing/);
  other.view.dispose();
});

test('the owner note status replaces the displayed row with canonical values', async () => {
  const saved = [];
  const status = deferred();
  const { view, render } = mountStatus({
    props: { onNoteSaved: (res) => saved.push(res) },
    loadRecommendationNoteStatus: () => status.promise
  });
  byText(render(), 'Edit note').props.onClick();
  render(); // the harness runs effects on render: the owner status read starts
  status.resolve(recommendationResponses.adaptRecommendationNoteStatus({
    noteReward: { status: 'awarded', points: 100 },
    recommendationNote: {
      reason: 'The example made this so much easier to follow.',
      isNotePrivate: true,
      privateReason: PRIVATE_ROW.privateReason
    }
  }));
  await settle();
  assert.equal(saved.length, 1);
  assert.equal(saved[0].recommendations[0].reason, 'The example made this so much easier to follow.');
  assert.equal(saved[0].recommendations[0].privateReason, PRIVATE_ROW.privateReason);
  view.dispose();
});

test('note helpers only trust privacy fields on the viewer row', () => {
  const { readOwnPrivateNote, applyOwnRecommendationNote, readOwnRecommendationNote, buildRecommendationNoteSave } = recommendationNotes;
  assert.deepEqual(readOwnPrivateNote(PRIVATE_ROW, 1), { known: true, isPrivate: true, privateReason: PRIVATE_ROW.privateReason });
  assert.equal(readOwnPrivateNote(PRIVATE_ROW, 2).known, false);
  assert.equal(readOwnPrivateNote({ userId: 1, reason: 'x' }, 1).known, false);
  assert.equal(readOwnRecommendationNote({}), undefined);
  assert.equal(readOwnRecommendationNote({ recommendationNote: null }), null);
  const rows = [{ userId: 3, reason: 'theirs' }, { userId: 1, reason: 'old', isNotePrivate: true, privateReason: 'p' }];
  const made = applyOwnRecommendationNote(rows, 1, { reason: 'public now', isNotePrivate: false });
  assert.equal(made[0], rows[0], 'other rows are untouched');
  assert.deepEqual(made[1], { userId: 1, reason: 'public now', isNotePrivate: false });
  assert.equal(applyOwnRecommendationNote(made, 1, { reason: 'public now', isNotePrivate: false }), null);
  assert.equal(applyOwnRecommendationNote(rows, 0, { reason: 'x', isNotePrivate: false }), null);
  assert.deepEqual(buildRecommendationNoteSave({ text: 'a', keepPrivate: false, wasPrivate: false }), { kind: 'public', reason: 'a' });
  assert.deepEqual(buildRecommendationNoteSave({ text: 'a', keepPrivate: true, wasPrivate: false }), { kind: 'private', body: { isPrivateNote: true, privateReason: 'a' } });
  assert.deepEqual(
    buildRecommendationNoteSave({ text: 'Line one.\n\nLine two.', keepPrivate: false, wasPrivate: true, savedPrivateReason: 'Line one.\n\nLine two.' }),
    { kind: 'publish', body: { isPrivateNote: false, reason: 'Line one.\n\nLine two.' } }
  );
  assert.deepEqual(
    buildRecommendationNoteSave({ text: 'Edited', keepPrivate: false, wasPrivate: true, savedPrivateReason: 'Original' }),
    { kind: 'publishEdited', privateBody: { isPrivateNote: true, privateReason: 'Edited' } }
  );
  const { readConfirmedPrivateReason, isPrivateNoteConsentConflict } = recommendationNotes;
  assert.equal(readConfirmedPrivateReason({ recommendations: [{ userId: 1, reason: 'x' }] }, 1, 'x'), null, 'legacy row');
  assert.equal(readConfirmedPrivateReason({ recommendations: [{ userId: 1, isNotePrivate: true, privateReason: 'p' }] }, 2, 'p'), null);
  assert.equal(readConfirmedPrivateReason({ recommendations: [{ userId: 1, isNotePrivate: true, privateReason: 'p' }] }, 1, 'p'), 'p');
  assert.equal(readConfirmedPrivateReason({ recommendations: [{ userId: 1, isNotePrivate: true, privateReason: 'a  b\r\nc' }] }, 1, ' a b\nc '), 'a  b\r\nc', 'server normalization');
  assert.equal(readConfirmedPrivateReason({ recommendations: [{ userId: 1, isNotePrivate: true, privateReason: 'another tab' }] }, 1, 'mine'), null, 'another revision is never confirmed');
  assert.equal(isPrivateNoteConsentConflict({ status: 409, code: 'private_note_confirmation_required' }), true);
  assert.equal(isPrivateNoteConsentConflict({ status: 409, code: 'paid_recommend_confirmation_required' }), false);
});

test('a legacy response without isNotePrivate: true keeps the private draft open', async () => {
  const saved = [];
  const { view, render } = mountStatus({
    recommendations: [{ userId: 1, username: 'Me', weight: 1, reason: '' }],
    props: { justRecommended: true, onNoteSaved: (res) => saved.push(res) },
    // an older worker: no PUT privacy support, public-shaped rows back
    editRecommendationNote: async () => ({ noteReward: {}, recommendations: [{ userId: 1, reason: null }] })
  });
  render();
  privateRadio(render()).props.onClick();
  byType(render(), 'textarea').props.onChange({ target: { value: 'Secret: my tutor Jina explained it better.' } });
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.equal(byType(render(), 'textarea').props.value, 'Secret: my tutor Jina explained it better.');
  assert.equal(privateRadio(render()).props['aria-checked'], true);
  assert.match(text(render()), /private note wasn’t saved yet/);
  assert.deepEqual(saved, [], 'an unconfirmed response is not applied as saved');
  view.dispose();
});

test('publishing sends the exact saved private text (line breaks kept) as consent', async () => {
  const edits = [];
  const multi = { ...PRIVATE_ROW, privateReason: 'Step two clicked.\n\nStep three too.' };
  const { view, render } = mountStatus({
    recommendations: [multi],
    editRecommendationNote: async (body) => { edits.push(body); return { noteReward: {} }; }
  });
  byText(render(), 'Edit note').props.onClick();
  await settle();
  noteRadio(render()).props.onClick();
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.equal(edits.length, 1);
  assert.equal(edits[0].isPrivateNote, false);
  assert.equal(edits[0].reason, multi.privateReason);
  view.dispose();
});

test('an edited private note is saved privately first, then published with the server copy', async () => {
  const edits = [];
  const { view, render } = mountStatus({
    editRecommendationNote: async (body) => {
      edits.push(body);
      if (body.isPrivateNote) {
        return { recommendations: [{ ...PRIVATE_ROW, privateReason: 'New wording, server copy.' }] };
      }
      return { noteReward: {}, recommendations: [{ userId: 1, reason: body.reason, isNotePrivate: false }] };
    }
  });
  byText(render(), 'Edit note').props.onClick();
  await settle();
  noteRadio(render()).props.onClick();
  byType(render(), 'textarea').props.onChange({ target: { value: 'New wording,   server copy.' } });
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.equal(edits.length, 2);
  assert.deepEqual(edits[0], { contentId: 5, contentType: 'subject', rootType: undefined, expectedUserId: 1, isPrivateNote: true, privateReason: 'New wording,   server copy.' });
  // the server's copy of exactly what the owner wrote (whitespace normalized)
  assert.equal(edits[1].isPrivateNote, false);
  assert.equal(edits[1].reason, 'New wording, server copy.');
  assert.notEqual(edits[1].reason, PRIVATE_ROW.privateReason, 'the older private draft is never published');
  view.dispose();
});

test('409 private_note_confirmation_required refetches and shows the current revision before retrying', async () => {
  const edits = [];
  const statusReads = [];
  let conflict = true;
  const latest = 'Updated in another tab.\nStill private.';
  const { view, render } = mountStatus({
    editRecommendationNote: async (body) => {
      edits.push(body);
      if (conflict) {
        conflict = false;
        throw { status: 409, code: 'private_note_confirmation_required', message: 'Confirm the current private note' };
      }
      return { noteReward: {} };
    },
    loadRecommendationNoteStatus: async (target) => {
      statusReads.push(target);
      return recommendationResponses.adaptRecommendationNoteStatus({
        noteReward: { status: 'own' },
        recommendationNote: { reason: PRIVATE_ROW.reason, isNotePrivate: true, privateReason: latest }
      });
    }
  });
  byText(render(), 'Edit note').props.onClick();
  render(); // the harness runs effects on render: the editor's status read starts
  await settle();
  const readsBefore = statusReads.length;
  assert.equal(readsBefore, 1, 'the editor read the owner status once on open');
  noteRadio(render()).props.onClick();
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.equal(edits[0].reason, PRIVATE_ROW.privateReason);
  assert.equal(statusReads.length, readsBefore + 1, 'owner note-status was read again');
  assert.equal(byType(render(), 'textarea').props.value, latest, 'the current revision is shown');
  assert.equal(privateRadio(render()).props['aria-checked'], false);
  assert.match(text(render()), /changed since you opened it/);
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.equal(edits.at(-1).isPrivateNote, false);
  assert.equal(edits.at(-1).reason, latest);
  view.dispose();
});

test('request helpers never send reason on a private write', () => {
  const helpers = readFileSync(new URL('../src/contexts/requestHelpers/content.ts', import.meta.url), 'utf8');
  const post = helpers.slice(helpers.indexOf('async recommendContent('), helpers.indexOf('async editRecommendationNote('));
  const put = helpers.slice(helpers.indexOf('async editRecommendationNote('), helpers.indexOf('async reorderPlaylistVideos('));
  assert.match(post, /isPrivateWrite\s*\?\s*\{\s*isPrivateNote: true,[\s\S]*?: reason\s*\?\s*\{[\s\S]*?reason/);
  assert.match(put, /\.\.\.\(!isPrivateWrite && reason !== undefined \? \{ reason \} : \{\}\)/);
});

// Socket invalidation ------------------------------------------------------

test('recommendation invalidations coalesce per viewer and target and discard stale responses', async () => {
  const { createRecommendationRefresher, readRecommendationTarget } = await import('../src/helpers/recommendationInvalidation.ts');
  const loads = [];
  const applied = [];
  let viewer = 1;
  const refresher = createRecommendationRefresher({
    load: (target) => { const d = deferred(); loads.push({ target, ...d }); return d.promise; },
    apply: (target, data) => applied.push({ target, data }),
    isViewerCurrent: (id) => id === viewer
  });
  const target = readRecommendationTarget({ contentType: 'subject', contentId: 5 });
  assert.equal(readRecommendationTarget({ contentType: 'subject', contentId: 0 }), null);
  assert.deepEqual(readRecommendationTarget({ contentType: 'pass', contentId: 3, rootType: 'mission' }), { contentType: 'pass', contentId: 3, rootType: 'mission' });
  const first = refresher.invalidate(1, target);
  refresher.invalidate(1, target); // arrives during the request
  assert.equal(loads.length, 1, 'coalesced into one request');
  loads[0].resolve({ recommendations: ['stale'] });
  await settle();
  assert.equal(applied.length, 0, 'the outstanding response is discarded');
  assert.equal(loads.length, 2, 'and the target is fetched again');
  loads[1].resolve({ recommendations: ['fresh'] });
  await first;
  assert.deepEqual(applied.map((a) => a.data.recommendations[0]), ['fresh']);

  // other targets refresh independently
  refresher.invalidate(1, target);
  refresher.invalidate(1, { contentType: 'comment', contentId: 9 });
  assert.equal(loads.length, 4);

  // an account change drops in-flight responses
  viewer = 2;
  loads[2].resolve({ recommendations: ['old account'] });
  loads[3].resolve({ recommendations: ['old account'] });
  await settle();
  assert.equal(applied.length, 1);
});

test('the socket treats both events as invalidations and ignores attached rows', () => {
  const socket = readFileSync(new URL('../src/containers/App/Header/hooks/useAPISocket/useNotiSocket.ts', import.meta.url), 'utf8');
  assert.match(socket, /socket\.on\('recommendations_invalidated_v1', handleRecommendationsInvalidated\)/);
  assert.match(socket, /socket\.on\('new_recommendation_posted', handleRecommendationsInvalidated\)/);
  assert.match(socket, /socket\.off\(\s*'recommendations_invalidated_v1',\s*handleRecommendationsInvalidated\s*\)/);
  assert.doesNotMatch(socket, /handleNewRecommendation/);
  const handler = socket.slice(socket.indexOf('function handleRecommendationsInvalidated'), socket.indexOf('function applyRefreshedRecommendations'));
  assert.doesNotMatch(handler, /recommendations\b(?!Invalidated)/, 'broadcast rows are never read');
  assert.match(socket, /load: \(target: RecommendationTarget\) =>\s*loadContent\(\{ \.\.\.target, uncoalesced: true \}\)/);
});

function loadContentReducer() {
  return compile('src/contexts/Content/reducer.ts', {
    '~/helpers/recommendationAuthorResponses': {},
    '~/constants/defaultValues': { defaultContentState: { comments: [], subjects: [] } },
    uuid: {}, './idListHelpers': {}, './commentCounts': {}, '~/helpers/liveComments': { getLiveObservedAt: () => 1 },
    '~/helpers/contentPageSeed': {}, './spoilerState': {}
  }).default;
}

test('recommendation rows replace the list whole: owner-only fields never outlive their response', () => {
  const reduce = loadContentReducer();
  const state = { subject5: { contentId: 5, contentType: 'subject', recommendations: [PRIVATE_ROW] } };
  // a public-only row with the same (default) takeaway: the old full text
  // must not be copied onto it
  const publicOnly = [{ userId: 1, username: 'Me', reason: PRIVATE_ROW.reason }, { userId: 4, reason: 'New pick' }];
  const next = reduce(state, { type: 'RECOMMEND_CONTENT', contentId: 5, contentType: 'subject', recommendations: publicOnly });
  assert.equal('privateReason' in next.subject5.recommendations[0], false);
  assert.equal('isNotePrivate' in next.subject5.recommendations[0], false);
  assert.equal(next.subject5.recommendations, publicOnly);
});

// Gate 2 (vite) regressions --------------------------------------------------

const jwtFor = (sub) => `h.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.s`;

test('P1 edited publish: a different revision from the private save is shown for approval, never published in the same click', async () => {
  const edits = [];
  const saved = [];
  const concurrent = 'Rewritten in another tab: my tutor Jina helped.';
  const { view, render } = mountStatus({
    props: { onNoteSaved: (res) => saved.push(res) },
    editRecommendationNote: async (body) => {
      edits.push(body);
      if (body.isPrivateNote) {
        // the API rereads the row after the write: another tab's revision
        return { recommendations: [{ ...PRIVATE_ROW, privateReason: concurrent }] };
      }
      return { noteReward: {}, recommendations: [{ userId: 1, reason: body.reason, isNotePrivate: false }] };
    }
  });
  byText(render(), 'Edit note').props.onClick();
  await settle();
  noteRadio(render()).props.onClick();
  byType(render(), 'textarea').props.onChange({ target: { value: 'My edited wording.' } });
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.equal(edits.length, 1, 'one click sends only the private save');
  assert.equal(edits[0].isPrivateNote, true);
  assert.equal(byType(render(), 'textarea').props.value, concurrent, 'the returned revision is shown');
  assert.equal(privateRadio(render()).props['aria-checked'], false);
  assert.match(text(render()), /changed since you opened it/);
  // a background refresh with the same revision does not disturb the review
  render({ recommendations: [{ ...PRIVATE_ROW, privateReason: concurrent }] });
  assert.equal(byType(render(), 'textarea').props.value, concurrent);
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.equal(edits.length, 2);
  assert.equal(edits[1].isPrivateNote, false);
  assert.equal(edits[1].reason, concurrent);
  view.dispose();
});

test('P1 private save: another revision in the response is not a confirmed save and the draft stays', async () => {
  const saved = [];
  const { view, render } = mountStatus({
    recommendations: [{ userId: 1, username: 'Me', weight: 1, reason: '' }],
    props: { justRecommended: true, onNoteSaved: (res) => saved.push(res) },
    editRecommendationNote: async () => ({
      noteReward: {},
      recommendations: [{ userId: 1, reason: PRIVATE_ROW.reason, isNotePrivate: true, privateReason: 'Something else entirely.' }]
    })
  });
  render();
  privateRadio(render()).props.onClick();
  byType(render(), 'textarea').props.onChange({ target: { value: 'My own private draft.' } });
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.equal(nodes(render(), (n) => n.type === 'textarea').length, 1, 'the editor stays open');
  assert.equal(byType(render(), 'textarea').props.value, 'My own private draft.');
  assert.equal(privateRadio(render()).props['aria-checked'], true);
  assert.match(text(render()), /changed in another tab while saving/);
  view.dispose();
});

test('P1 account binding: note writes and status reads never use another account token', async () => {
  const { bindRequestToAccount, isAccountChangedError } = statusHarness.authTokenIdentity;
  let token = jwtFor(8);
  const auth = () => ({ headers: { authorization: token } });
  assert.throws(() => bindRequestToAccount(auth, 7), isAccountChangedError, 'B token never carries A request');
  token = jwtFor(7);
  const binding = bindRequestToAccount(auth, 7);
  assert.equal(binding.config.headers.authorization, jwtFor(7));
  token = jwtFor(8); // another tab signs in while the request is in flight
  assert.throws(() => binding.assertStillBound(), isAccountChangedError);

  // the real request helpers: nothing is sent with B's token, and a response
  // whose credential changed in flight is rejected, not returned
  const sent = [];
  let release;
  const helpers = compile('src/contexts/requestHelpers/content.ts', {
    './axiosInstance': {
      put: (url, body, config) => { sent.push({ url, body, config }); return new Promise((r) => { release = () => r({ data: { recommendations: [] } }); }); },
      get: (url, config) => { sent.push({ url, config }); return new Promise((r) => { release = () => r({ data: { recommendationNote: { reason: 'x', isNotePrivate: true, privateReason: 'A secret' } } }); }); }
    },
    '~/constants/URL': '/api', axios: {}, '~/helpers/stringHelpers': {}, '~/helpers': {}, '~/helpers/analytics': {},
    '~/helpers/liveComments': { getLiveObservedAt: () => 1 }, '~/helpers/subjectSparkForum': {}, '~/helpers/featuredSubjects': {}, '~/helpers/aiImageHistory': {},
    '~/helpers/contentBatch': { createContentBatcher: noop }, '~/helpers/homeFeedImpressions': {},
    '~/helpers/aiImageModels': {}, '~/helpers/recommendationResponses': recommendationResponses,
    '~/helpers/authTokenIdentity': statusHarness.authTokenIdentity
  }).default({ auth, handleError: (error) => { throw error; } });
  const target = { contentId: 5, contentType: 'subject' };
  await assert.rejects(helpers.editRecommendationNote({ ...target, isPrivateNote: true, privateReason: 'draft', expectedUserId: 7 }), isAccountChangedError);
  await assert.rejects(helpers.loadRecommendationNoteStatus(target, new AbortController().signal, 7), isAccountChangedError);
  assert.deepEqual(sent, [], 'nothing left the client');
  token = jwtFor(7);
  const status = helpers.loadRecommendationNoteStatus(target, new AbortController().signal, 7);
  token = jwtFor(8);
  release();
  await assert.rejects(status, isAccountChangedError, 'B never receives A note');
  assert.equal(sent[0].config.headers.authorization, jwtFor(7));

  // the editor drops an account-changed rejection silently: nothing applied
  const saved = [];
  const { view, render } = mountStatus({
    props: { onNoteSaved: (res) => saved.push(res) },
    editRecommendationNote: async () => { throw statusHarness.authTokenIdentity.createAccountChangedError(); }
  });
  byText(render(), 'Edit note').props.onClick();
  await settle();
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.deepEqual(saved, []);
  assert.doesNotMatch(text(render()), /role="alert"/);
  view.dispose();
});

test('P1 a background refresh keeps a dirty draft and the private toggle', async () => {
  const edits = [];
  const publicRow = { userId: 1, username: 'Me', weight: 1, reason: 'Loved the worked example.', isNotePrivate: false };
  const { view, render } = mountStatus({
    recommendations: [publicRow],
    editRecommendationNote: async (body) => {
      edits.push(body);
      return { noteReward: {}, recommendations: [{ ...publicRow, isNotePrivate: true, privateReason: body.privateReason }] };
    }
  });
  byText(render(), 'Edit note').props.onClick();
  await settle();
  privateRadio(render()).props.onClick();
  byType(render(), 'textarea').props.onChange({ target: { value: 'Private: my sister helped me get it.' } });
  // a same-target refresh changes the stored public line
  const refreshed = { recommendations: [{ ...publicRow, reason: 'Edited in another tab.' }] };
  render(refreshed);
  const tree = render(refreshed);
  assert.equal(byType(tree, 'textarea').props.value, 'Private: my sister helped me get it.');
  assert.equal(privateRadio(tree).props['aria-checked'], true, 'private mode stays on');
  await byType(tree, 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.equal(edits.length, 1);
  assert.equal(edits[0].isPrivateNote, true);
  assert.equal('reason' in edits[0], false, 'the draft never goes into the public reason');
  view.dispose();
});

test('P1 an untouched editor still follows the canonical row', async () => {
  const publicRow = { userId: 1, username: 'Me', weight: 1, reason: 'First wording.', isNotePrivate: false };
  const { view, render } = mountStatus({ recommendations: [publicRow] });
  byText(render(), 'Edit note').props.onClick();
  await settle();
  const refreshed = { recommendations: [{ ...publicRow, reason: 'Canonical wording.' }] };
  render(refreshed);
  assert.equal(byType(render(refreshed), 'textarea').props.value, 'Canonical wording.');
  view.dispose();
});

test('P1 pass invalidations carry rootType: a mission pass never patches the achievement pass with the same id', () => {
  const reduce = loadContentReducer();
  const state = {
    pass17: { contentId: 17, contentType: 'pass', rootType: 'achievement', recommendations: [{ userId: 3, reason: 'achievement pick' }] },
    'feed/mission17': { contentId: 17, contentType: 'pass', rootType: 'mission', recommendations: [] }
  };
  const missionRows = [{ userId: 1, reason: 'x', isNotePrivate: true, privateReason: 'mission secret' }];
  const next = reduce(state, { type: 'RECOMMEND_CONTENT', contentId: 17, contentType: 'pass', rootType: 'mission', recommendations: missionRows, observedAt: 5 });
  assert.deepEqual(next.pass17.recommendations, [{ userId: 3, reason: 'achievement pick' }]);
  assert.equal(next['feed/mission17'].recommendations, missionRows);
  const socket = readFileSync(new URL('../src/containers/App/Header/hooks/useAPISocket/useNotiSocket.ts', import.meta.url), 'utf8');
  assert.match(socket, /\.\.\.\(target\.rootType \? \{ rootType: target\.rootType \} : \{\}\)/);
  assert.match(socket, /recommendationRootTypeMatches\(target, value\.rootType\)/);
  const action = readFileSync(new URL('../src/components/ContentActions/useRecommendAction.ts', import.meta.url), 'utf8');
  assert.equal(action.match(/contentType,\n\s*rootType,\n\s*recommendations: (response|res)\.recommendations/g)?.length, 2);
});

test('P1 Earn and mission starter cards render the refreshed store rows', () => {
  const view = driver();
  const state = { subject9: { contentId: 9, contentType: 'subject', recommendations: [{ userId: 2, reason: 'fresh public line' }] } };
  const { useStoredRecommendations } = compile('src/helpers/hooks/useStoredRecommendations.ts', {
    '~/contexts': { useContentContext: (select) => select({ state }) },
    '~/helpers/recommendationInvalidation': bundle('helpers/recommendationInvalidation.ts')
  });
  const stale = [{ userId: 2, reason: 'old full text that is now private' }];
  assert.deepEqual(useStoredRecommendations({ contentType: 'subject', contentId: 9, fallback: stale }), state.subject9.recommendations);
  assert.equal(useStoredRecommendations({ contentType: 'subject', contentId: 10, fallback: stale }), stale, 'until seeded');
  view.dispose();
  for (const file of ['src/containers/Home/Earn/ActivitySuggester/SecondLookGems.tsx', 'src/containers/MissionPage/Main/MissionModule/TwinkleStore/StarterPickStep.tsx']) {
    const card = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.match(card, /const recommendations = useStoredRecommendations\(\{[\s\S]{0,200}fallback: post\.recommendations/, file);
    assert.doesNotMatch(card, /const recommendations = Array\.isArray\(post\.recommendations\)/, file);
  }
});

test('P1 invalidation reads use their own transport request and older detail completions are discarded', async () => {
  let config = null;
  const helpers = compile('src/contexts/requestHelpers/content.ts', {
    './axiosInstance': { get: async (url, c) => { config = c; return { data: { recommendations: [] } }; } },
    '~/constants/URL': '/api', axios: {}, '~/helpers/stringHelpers': {}, '~/helpers': {}, '~/helpers/analytics': {},
    '~/helpers/liveComments': { getLiveObservedAt: () => 42 }, '~/helpers/subjectSparkForum': {}, '~/helpers/featuredSubjects': {}, '~/helpers/aiImageHistory': {},
    '~/helpers/contentBatch': { createContentBatcher: noop }, '~/helpers/homeFeedImpressions': {},
    '~/helpers/aiImageModels': {}, '~/helpers/recommendationResponses': {}, '~/helpers/authTokenIdentity': {}
  }).default({ auth: () => ({ headers: { authorization: 't' } }), handleError: (error) => { throw error; } });
  const data = await helpers.loadContent({ contentId: 5, contentType: 'video', uncoalesced: true });
  assert.equal(config.meta.collapseKey, null, 'never joins an in-flight identical GET');
  assert.equal(data.requestStartedAt, 42, 'every detail carries its issue time');
  await helpers.loadContent({ contentId: 5, contentType: 'video' });
  assert.equal(config.meta, undefined, 'ordinary detail reads still coalesce');

  const reduce = loadContentReducer();
  const fresh = [{ userId: 2, reason: 'public line' }];
  const stale = [{ userId: 2, reason: 'the old public full text' }];
  let state = { video5: { contentId: 5, contentType: 'video', loaded: true, recommendations: stale } };
  state = reduce(state, { type: 'RECOMMEND_CONTENT', contentId: 5, contentType: 'video', recommendations: fresh, observedAt: 200 });
  // a detail issued before the invalidation read completes afterwards
  state = reduce(state, { type: 'INIT_CONTENT', contentId: 5, contentType: 'video', requestStartedAt: 100, data: { title: 't', recommendations: stale } });
  assert.equal(state.video5.recommendations, fresh);
  assert.equal(state.video5.title, 't', 'the rest of the detail still lands');
  // an older refresh completing late is ignored too
  state = reduce(state, { type: 'RECOMMEND_CONTENT', contentId: 5, contentType: 'video', recommendations: stale, observedAt: 150 });
  assert.equal(state.video5.recommendations, fresh);
  // a newer detail applies
  state = reduce(state, { type: 'INIT_CONTENT', contentId: 5, contentType: 'video', requestStartedAt: 300, data: { recommendations: stale } });
  assert.equal(state.video5.recommendations, stale);
});

test('P2 the Recommenders dialog receives display fields only', () => {
  const { view, render } = mountStatus();
  const opener = find(render(), (n) => n.type === 'button' && n.props['aria-haspopup'] === 'dialog');
  opener.props.onClick();
  const modal = find(render(), (n) => n.type === statusHarness.Modal);
  const row = modal.props.users[0];
  assert.deepEqual(Object.keys(row).sort(), ['id', 'profilePicUrl', 'username', 'usernameDetail']);
  assert.doesNotMatch(text(row.usernameDetail), /third step finally made sense/);
  assert.match(text(row.usernameDetail), /I thought this was worth sharing!/);
  view.dispose();
});

test('P2 a finite burst keeps a trailing refresh and applies the last read', async () => {
  const { createRecommendationRefresher } = await import('../src/helpers/recommendationInvalidation.ts');
  const loads = [];
  const applied = [];
  const waits = [];
  const refresher = createRecommendationRefresher({
    load: () => { const d = deferred(); loads.push(d); return d.promise; },
    apply: (_, data) => applied.push(data),
    isViewerCurrent: () => true,
    wait: (ms) => { waits.push(ms); return Promise.resolve(); }
  });
  const target = { contentType: 'subject', contentId: 5 };
  const done = refresher.invalidate(1, target);
  // five more events, one during each of the five reads
  for (let round = 0; round < 5; round++) {
    await settle();
    refresher.invalidate(1, target);
    loads[round].resolve({ round });
  }
  await settle();
  assert.equal(applied.length, 0, 'the five overlapped reads were discarded');
  assert.equal(waits.length, 1, 'one paced trailing refresh');
  assert.equal(loads.length, 6);
  loads[5].resolve({ round: 5 });
  await done;
  assert.deepEqual(applied, [{ round: 5 }], 'the final invalidation is applied');
});

test('P2 public Save reconciles a 404 instead of re-recommending', async () => {
  const posts = [];
  const saved = [];
  let note = null;
  const publicRow = { userId: 1, username: 'Me', weight: 1, reason: 'Old public note.', isNotePrivate: false };
  const other = { userId: 4, username: 'Kim', weight: 1, reason: 'Nice' };
  const { view, render } = mountStatus({
    recommendations: [publicRow, other],
    props: { onNoteSaved: (res) => saved.push(res) },
    recommendContent: async (body) => { posts.push(body); return {}; },
    editRecommendationNote: async () => { throw { status: 404, message: 'Recommendation not found.' }; },
    loadRecommendationNoteStatus: async () => ({ status: 'own', ...(note !== undefined ? { recommendationNote: note } : {}) })
  });
  // the status read with no row: the pick was withdrawn in another tab
  byText(render(), 'Edit note').props.onClick();
  await settle();
  byType(render(), 'textarea').props.onChange({ target: { value: 'New public note.' } });
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.deepEqual(posts, [], 'no POST: a withdrawn pick is never re-created');
  assert.deepEqual(saved.at(-1).recommendations, [other], 'the viewer row is dropped');
  view.dispose();

  // a 404 the status cannot explain (e.g. a worker without the route): retry
  note = undefined;
  const again = mountStatus({
    recommendations: [publicRow],
    recommendContent: async (body) => { posts.push(body); return {}; },
    editRecommendationNote: async () => { throw { status: 404 }; },
    loadRecommendationNoteStatus: async () => ({ status: 'own' })
  });
  byText(again.render(), 'Edit note').props.onClick();
  await settle();
  byType(again.render(), 'textarea').props.onChange({ target: { value: 'Keep this draft.' } });
  await byType(again.render(), 'form').props.onSubmit({ preventDefault: noop });
  await settle();
  assert.deepEqual(posts, []);
  assert.equal(byType(again.render(), 'textarea').props.value, 'Keep this draft.');
  assert.match(text(again.render()), /Couldn’t save your note right now/);
  again.view.dispose();
});

test('P2 flushNow waits for batches the timer already sent and retries failed ids', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const requests = [];
  const tracker = createHomeFeedImpressions(new Map(), (ids) => {
    const pending = deferred();
    requests.push({ ids, pending });
    return pending.promise;
  });
  tracker.markFeedSeen(1);
  tracker.markFeedSeen(2);
  t.mock.timers.tick(4000); // the timer sends [1, 2] and keeps the promise
  assert.deepEqual(requests.map((r) => r.ids), [[1, 2]]);
  let done = false;
  const flushing = tracker.flushNow().then(() => { done = true; });
  await settle();
  assert.equal(done, false, 'a manual flush waits for the timer batch');
  requests[0].pending.resolve(false); // the server did not store it
  await settle();
  assert.deepEqual(requests.map((r) => r.ids), [[1, 2], [1, 2]], 'failed ids are sent again');
  requests[1].pending.resolve(true);
  await flushing;
  assert.equal(done, true);
  await tracker.flushNow();
  assert.equal(requests.length, 2, 'nothing left after a stored retry');

  // the visibility pause flush is tracked the same way
  tracker.markFeedSeen(3);
  tracker.pause();
  let paused = false;
  const afterPause = tracker.flushNow().then(() => { paused = true; });
  await settle();
  assert.equal(paused, false);
  requests[2].pending.resolve(true);
  await afterPause;
  const helpers = readFileSync(new URL('../src/contexts/requestHelpers/content.ts', import.meta.url), 'utf8');
  assert.match(helpers, /return response\.ok;/, 'a non-2xx answer is a failure, not success');
});

test('P2 Home: the Feed updated banner flushes too, an expired anchor replaces the visit, viewer change resets Refresh', () => {
  const stories = readFileSync(new URL('../src/containers/Home/Stories/index.tsx', import.meta.url), 'utf8');
  assert.match(stories, /onClick=\{handleManualFeedRefresh\}[\s\S]{0,200}Feed updated\. Tap to refresh\./);
  assert.doesNotMatch(stories, /onClick=\{handleRefreshOutdatedFeed\}/);
  assert.match(stories, /if \(gemPage\.anchor !== null && gemPage\.anchor !== gemCursor\.anchor\) \{[\s\S]{0,400}onLoadFeeds\(page\);[\s\S]{0,200}return;\s*\}\s*onLoadMoreFeeds\(page\);/);
  assert.match(stories, /setLoadingNewFeeds\(false\);[\s\S]{0,200}setRefreshingFeed\(false\);\s*setRefreshOutcome\(null\);\s*\}, \[userId\]\);/);
  assert.match(stories, /getTopHomeFeedIds\(feeds\)/);
  assert.match(stories, /getTopHomeFeedIds\(nextFeeds\)/);
});

test('P2 caught-up and outdated ids count only rendered cards', () => {
  const bounty = (feedId) => ({ feedId, contentId: feedId, contentType: 'bounty', uploaderId: 7 });
  const feeds = [
    { feedId: 1, contentId: 1 }, bounty(2), bounty(3), bounty(4),
    { feedId: 5, contentId: 0 }, { feedId: 6, contentType: 'rewardDigest', contentId: 6 },
    ...Array.from({ length: 12 }, (_, i) => ({ feedId: 10 + i, contentId: 10 + i }))
  ];
  // An explicit filter supplies ordinary rows without daily stack markers.
  assert.deepEqual(getTopHomeFeedIds(feeds), [1, 2, 3, 4, 10, 11, 12, 13, 14, 15]);
  feeds[1].dailyStack = { kind: 'bounty', dayIndex: 1, count: 5 };
  for (const row of feeds.slice(1, 4)) row.timeStamp = Date.UTC(2022,0,2)/1000;
  assert.deepEqual(getTopHomeFeedIds(feeds), [1, 2, 10, 11, 12, 13, 14, 15, 16, 17]);
  // a change to a hidden row is not "fresh"; a change in the visible window is
  const changedHidden = feeds.map((f) => (f.feedId === 4 ? { ...f, feedId: 99, contentId: 99 } : f));
  changedHidden[3].timeStamp = feeds[3].timeStamp;
  assert.equal(compareRefreshedHomeTop(getTopHomeFeedIds(feeds), getTopHomeFeedIds(changedHidden)).kind, 'caughtUp');
});

test('P2 a legacy worker create stores the group as private until its detail confirms', () => {
  const main = readFileSync(new URL('../src/containers/Chat/Main.tsx', import.meta.url), 'utf8');
  assert.match(main, /isPublic: typeof created\?\.isPublic === 'boolean' \? created\.isPublic : false,/);
  assert.match(main, /if \(!confirmed\) \{\s*void hydrateCreatedChannelVisibility\(message\.channelId, userId\);/);
  assert.match(main, /loadChatChannel\(\{\s*channelId,\s*skipUpdateChannelId: true\s*\}\)[\s\S]{0,600}onSetChannelState\(\{\s*channelId,\s*newState: \{\s*isPublic: Boolean\(channel\.isPublic\),\s*isClosed: Boolean\(channel\.isClosed\)/);
});

test('P2 the paid confirmation promises +100 KP only where a note can earn it', async () => {
  const notices = [];
  for (const [uploaderId, eligibility, promise] of [
    [22, {}, true],
    [19, {}, false], // own post
    [7587, {}, false], // a bot author
    [22, { noteRewardEligible: false, noteRewardSkipReason: 'unavailable' }, false]
  ]) {
    const view = driver();
    const hooks = { ...view.hooks, useCallback: (fn) => fn, useSyncExternalStore: (_, read) => read() };
    const helpers = {
      loadPicksStatus: async () => ({ picksV2: true, picks: { picksLeft: 0, dailyPicks: 2, resetAt: Math.floor(Date.now() / 1000) + 3600 } }),
      recommendContent: async () => {
        throw Object.assign(new Error(), { quote: { coinCost: 1000, newTwinkleCoins: 5000, picks: { picksLeft: 0, dailyPicks: 2, resetAt: Math.floor(Date.now() / 1000) + 3600 } } });
      }
    };
    const deps = {
      react: hooks,
      '~/contexts': statusHarness.context({ userId: 19 }, helpers, { onRecommendContent: noop, onSetUserState: noop }),
      '~/helpers/recommendationNotes': recommendationNotes,
      '~/helpers/legacyRewardRecommendations': bundle('helpers/legacyRewardRecommendations.ts')
    };
    const store = compile('src/helpers/picksStore.ts', deps);
    const { useRecommendAction } = compile('src/components/ContentActions/useRecommendAction.ts', {
      ...deps, '~/constants/sockets/api': { socket: { on: noop, off: noop } }, '~/helpers/analyticsEvents': { recommendationResult: () => undefined }, '~/helpers/analytics': { trackEvent: noop }, '~/helpers/picksStore': store
    }, { window: { localStorage: { getItem: () => null, setItem: noop } } });
    const render = () => view.render(() => useRecommendAction({
      contentId: 41, contentType: 'subject', uploaderId, recommendations: [], noteEligibility: eligibility
    }));
    render();
    await settle();
    await render().toggleRecommend();
    await settle();
    const notice = render().notice;
    notices.push(notice);
    assert.equal(/\+100 KP/.test(notice), promise, `${uploaderId} ${JSON.stringify(eligibility)}: ${notice}`);
    view.dispose();
  }
  assert.equal(notices[1], "Today's 2 free picks are used. Extra picks cost 1,000 Coins (not refundable).");
});

// Pillar 2: 2 free picks --------------------------------------------------

test('free pick copy follows picks.dailyPicks with 2 as the fallback', () => {
  const store = compile('src/helpers/picksStore.ts', {
    react: React,
    '~/contexts': { useKeyContext: () => 0 }
  });
  assert.equal(store.DEFAULT_DAILY_FREE_PICKS, 2);
  assert.equal(store.formatDailyPicksRule(null), '2 free picks/day, then 1,000 Coins each');
  assert.equal(store.formatDailyPicksRule({ dailyPicks: 3 }), '3 free picks/day, then 1,000 Coins each');
  assert.equal(store.formatDailyPicksRule({ dailyPicks: 1 }), '1 free pick/day, then 1,000 Coins each');
  assert.equal(store.formatFreePicksUsed({ dailyPicks: 2 }), "Today's 2 free picks are used.");
  assert.equal(store.formatFreePicksUsed({ dailyPicks: null }), "Today's 2 free picks are used.");
  const picks = { role: 'member', weight: 1, dailyPicks: 2, picksUsed: 1, picksLeft: 1, resetAt: 1 };
  assert.equal(store.formatPicksLeft(picks), '1 of 2 free picks left today');
  assert.equal(store.formatPicksLeft({ ...picks, picksLeft: 0 }), 'All 2 free picks used · Extra picks cost 1,000 Coins');
  assert.equal(store.formatPicksLeft({ ...picks, picksLeft: null, dailyPicks: null }), 'Unlimited recommendations');
  const finalStep = readFileSync(new URL('../src/containers/MissionPage/Main/MissionModule/TwinkleStore/FinalStep.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(finalStep, /one free pick each day/);
  assert.match(finalStep, /formatDailyPicksRule\(picks\)/);
});

// Pillar 3: Refresh bar ----------------------------------------------------

test('flushNow resolves only after every buffered impression request settles', async () => {
  const requests = [];
  const tracker = createHomeFeedImpressions(new Map(), (ids) => {
    const pending = deferred();
    requests.push({ ids, pending });
    return pending.promise;
  });
  const ids = Array.from({ length: 45 }, (_, i) => i + 1);
  ids.forEach(tracker.markFeedSeen);
  let done = false;
  const flushing = tracker.flushNow().then(() => { done = true; });
  assert.deepEqual(requests.map((r) => r.ids.length), [40, 5]);
  await settle();
  assert.equal(done, false, 'still waiting on the server');
  requests[0].pending.resolve();
  await settle();
  assert.equal(done, false);
  requests[1].pending.resolve();
  await flushing;
  assert.equal(done, true);
  await tracker.flushNow();
  assert.equal(requests.length, 2, 'nothing left to send');
});

test('refresh outcome compares the top ids in server order', () => {
  assert.deepEqual(compareRefreshedHomeTop([9, 8, 7], [12, 9, 8]), { kind: 'fresh', freshCount: 1 });
  assert.deepEqual(compareRefreshedHomeTop([9, 8, 7], [8, 7, 9]), { kind: 'refreshed' });
  assert.deepEqual(compareRefreshedHomeTop([9, 8, 7], [9, 8, 7]), { kind: 'caughtUp' });
  assert.equal(formatHomeRefreshOutcome({ kind: 'fresh', freshCount: 3 }), '+3 fresh');
  assert.equal(formatHomeRefreshOutcome({ kind: 'caughtUp' }), 'All caught up');
  assert.equal(formatFeedUpdatedAgo(0, 30_000), 'just now');
  assert.equal(formatFeedUpdatedAgo(0, 3 * 60_000 + 5_000), '3m ago');
  assert.equal(formatFeedUpdatedAgo(0, 2 * 3_600_000), '2h ago');
  // public group rows carry feedId too, so they count for /content/outdated
  assert.deepEqual(getTopHomeFeedIds([{ feedId: 91, contentType: 'publicGroup', contentId: 44 }, { feedId: 82, contentId: 3 }]), [91, 82]);
});

test('the Refresh bar shows the time, a spinning disabled button and the outcome', () => {
  const view = driver();
  const Icon = (props) => React.createElement('i', { 'data-icon': props.icon });
  const Bar = compile('src/containers/Home/Stories/HomeFeedRefreshBar.tsx', {
    react: view.hooks,
    '@emotion/css': { css },
    '~/components/Icon': Icon,
    '~/constants/css': { mobileMaxWidth: '767px' },
    '~/helpers/homeFeedFreshness': { formatFeedUpdatedAgo, formatHomeRefreshOutcome }
  }, { window: { setInterval, clearInterval } }).default;
  let refreshes = 0;
  const props = { updatedAt: Date.now(), refreshing: false, outcome: null, onRefresh: () => refreshes++ };
  let tree = view.render(() => Bar(props));
  assert.match(text(tree), /Updated just now/);
  const button = find(tree, (n) => n.type === 'button');
  assert.equal(button.props.disabled, false);
  button.props.onClick();
  assert.equal(refreshes, 1);
  tree = view.render(() => Bar({ ...props, refreshing: true }));
  assert.equal(find(tree, (n) => n.type === 'button').props.disabled, true);
  assert.equal(find(tree, (n) => n.type === Icon && n.props.icon === 'arrow-rotate-right').props.spin, true);
  tree = view.render(() => Bar({ ...props, outcome: { kind: 'caughtUp' } }));
  assert.match(text(tree), /All caught up/);
  view.dispose();
});

test('Refresh awaits the impression flush before fetching a fresh first page', () => {
  const stories = readFileSync(new URL('../src/containers/Home/Stories/index.tsx', import.meta.url), 'utf8');
  const handler = stories.slice(
    stories.indexOf('async function handleManualFeedRefresh()'),
    stories.indexOf('async function loadRecommendedFirstPage(')
  );
  assert.ok(handler.length > 200);
  const flushAt = handler.indexOf('await flushImpressions();');
  const fetchAt = handler.indexOf('await handleRefreshOutdatedFeed();');
  assert.ok(flushAt > 0 && fetchAt > flushAt, 'flush is awaited first');
  assert.match(stories, /<HomeFeedRefreshBar[\s\S]*onRefresh=\{handleManualFeedRefresh\}/);
  // the recommended first page asks for offset 0 without the old anchor
  assert.match(stories, /loadGemFeed\(\{ offset: 0 \}\)/);
  assert.doesNotMatch(handler, /\.sort\(/, 'server order is never re-sorted');
});

// Pillar 4: public groups -------------------------------------------------

const GROUP_FEED = {
  feedId: 91, id: 91, type: 'publicGroup', contentType: 'publicGroup', contentId: 44,
  pathId: 2500044, channelName: 'Robot Club', description: 'We build tiny robots every Friday.',
  thumbPath: '7/abc', memberCount: 3, uploaderId: 7, uploaderName: 'mina',
  uploaderProfilePicUrl: null, timeStamp: 1765000000
};

const ButtonStub = ({ children, className, onClick }) =>
  React.createElement('button', { className, onClick }, children);

function loadGroupCard(navigate) {
  const view = driver();
  const Card = compile('src/containers/Home/Stories/PublicGroupCard.tsx', {
    react: view.hooks,
    '@emotion/css': { css },
    'react-router-dom': { useNavigate: () => navigate },
    '~/components/Button': ButtonStub,
    '~/components/Icon': noop,
    '~/components/ProfilePic': noop,
    '~/components/Texts/UsernameText': UsernameText,
    '~/constants/css': { Color: new Proxy({}, { get: () => () => '#000' }), mobileMaxWidth: '767px' },
    '~/constants/defaultValues': { cloudFrontURL: 'https://cdn.test' },
    '~/helpers/timeStampHelpers': { timeSince: () => '3 minutes ago' },
    '~/helpers/analytics': { trackEvent: noop },
    '~/helpers/hooks/useScrollAnchorRestoration': { saveScrollAnchorForElement: noop },
    '~/helpers/publicGroupFeed': bundle('helpers/publicGroupFeed.ts'),
    '~/helpers/popupDismissNavigation': {
      popupDismissNavigationFeedCardTargetProps: {},
      shouldSuppressPopupDismissNavigation: () => false
    },
    './FeedCard/helpers/navigation': {
      shouldSkipFeedCardNavigation: () => false,
      shouldUseExplicitFeedCardNavigation: () => false
    }
  }).default;
  return { view, Card };
}

test('a publicGroup Home card shows the group and opens /chat/pathId', () => {
  const paths = [];
  const seen = [];
  const { view, Card } = loadGroupCard((path) => paths.push(path));
  const render = (feed = GROUP_FEED) =>
    view.render(() => Card({ feed, index: 0, markFeedSeen: (id) => seen.push(id) }));
  const markup = text(render());
  assert.match(markup, /Robot Club/);
  assert.match(markup, /We build tiny robots every Friday\./);
  assert.match(markup, /3 members/);
  assert.match(markup, /New Public Group/);
  assert.match(markup, /opened a public group(<!-- -->)? · 3 minutes ago/);
  assert.match(markup, /src="https:\/\/cdn\.test\/thumbs\/7\/abc\/thumb\.png"/);
  const open = find(render(), (n) => n.type === ButtonStub && n.props.className === 'public-group-card__open');
  open.props.onClick({ preventDefault: noop, stopPropagation: noop, nativeEvent: {}, currentTarget: null });
  assert.deepEqual(paths, ['/chat/2500044']);
  assert.deepEqual(seen, [91]);
  const fallback = text(render({ ...GROUP_FEED, thumbPath: null, description: '' }));
  assert.match(fallback, /data-fallback="true"[^>]*><span aria-hidden="true">R<\/span>/);
  assert.doesNotMatch(fallback, /<p class="public-group-card__description"/);
  assert.match(markup, /<p class="public-group-card__description"/);
  view.dispose();
});

test('public group helpers and Spotlight labels', () => {
  assert.equal(isPublicGroupFeed(GROUP_FEED), true);
  assert.equal(isPublicGroupFeed({ contentType: 'subject' }), false);
  assert.equal(getPublicGroupPath(GROUP_FEED), '/chat/2500044');
  assert.equal(getPublicGroupPath({ pathId: 0 }), null);
  assert.equal(formatPublicGroupMembers(1), '1 member');
  assert.equal(formatPublicGroupMembers(1200), '1,200 members');
  assert.equal(getPublicGroupThumbUrl(null, 'https://cdn.test'), null);
  assert.equal(isPublicGroupSpotlight({ contentType: 'moment', category: 'public_group' }), true);
  assert.equal(isPublicGroupSpotlight({ contentType: 'build', category: 'public_group' }), false);
  assert.equal(publicGroupBadgeLabel({ badgeLabel: 'New Group' }), 'New Group');
  assert.equal(publicGroupBadgeLabel({}), 'New Group');
  const stories = readFileSync(new URL('../src/containers/Home/Stories/index.tsx', import.meta.url), 'utf8');
  assert.match(stories, /if \(isPublicGroupFeed\(feed\)\) \{[\s\S]{0,400}ref=\{observeCard\}[\s\S]{0,900}<PublicGroupCard/);
  const spotlight = readFileSync(new URL('../src/containers/Home/Stories/Featured/Spotlight.tsx', import.meta.url), 'utf8');
  assert.match(spotlight, /public_group: \['New Group', 'users'\]/);
  assert.match(spotlight, /isPublicGroupSpotlight\(activeItem\) \? \([\s\S]{0,300}<Icon icon="users" \/>/);
});
