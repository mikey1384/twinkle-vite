import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { bundleSource } = require('./helpers/bundleSource.cjs');
const { loadStatus } = require('./helpers/recommendationStatus.cjs');
const { driver, find, nodes } = require('./helpers/chatDialogHarness.cjs');

const recommendationNotes = bundleSource('helpers/recommendationNotes.ts');
const recommendationResponses = bundleSource('helpers/recommendationResponses.ts');

const root = path.resolve(import.meta.dirname, '..');

test('hasEnoughSignalForAudienceDetect requires >= 18 chars and >= 3 words', () => {
  const { hasEnoughSignalForAudienceDetect } = recommendationNotes;
  assert.equal(hasEnoughSignalForAudienceDetect(''), false);
  assert.equal(hasEnoughSignalForAudienceDetect('Nice post!'), false);
  assert.equal(hasEnoughSignalForAudienceDetect('Supercalifragilisticexpialidocious'), false);
  assert.equal(hasEnoughSignalForAudienceDetect('Really loved how you drew the dragon!'), true);
});

test('PROMOTABLE_RECOMMENDATION_TYPES includes commentable posts and excludes playlist/mission/user', () => {
  const { PROMOTABLE_RECOMMENDATION_TYPES } = recommendationNotes;
  for (const ok of ['comment', 'subject', 'video', 'url', 'build', 'picture', 'dailyReflection', 'aiStory', 'sharedTopic']) {
    assert.equal(PROMOTABLE_RECOMMENDATION_TYPES.has(ok), true);
  }
  for (const excluded of ['playlist', 'mission', 'user', 'aiCard', 'domainLaunch']) {
    assert.equal(PROMOTABLE_RECOMMENDATION_TYPES.has(excluded), false);
  }
});

test('isPromotedRecommendation and own note adapters preserve promotedCommentId and promotedCommentDeleted', () => {
  const {
    isPromotedRecommendation,
    readOwnRecommendationNote,
    applyOwnRecommendationNote
  } = recommendationNotes;
  assert.equal(isPromotedRecommendation({ promotedCommentId: 900 }), true);
  assert.equal(isPromotedRecommendation({ promotedCommentId: null, promotedCommentDeleted: true }), true);
  assert.equal(isPromotedRecommendation({ promotedCommentId: null, reason: 'Karma note' }), false);

  const parsed = readOwnRecommendationNote({
    recommendationNote: {
      reason: 'Loved your chord progression!',
      isNotePrivate: false,
      promotedCommentId: 900,
      noteAudience: 'author_reply'
    }
  });
  assert.equal(parsed?.promotedCommentId, 900);
  assert.equal(parsed?.noteAudience, 'author_reply');

  const updated = applyOwnRecommendationNote(
    [{ userId: 7, reason: 'Loved your chord progression!', isNotePrivate: false }],
    7,
    parsed
  );
  assert.ok(updated);
  assert.equal(updated[0].promotedCommentId, 900);
});

test('adaptRecommendResponse and adaptRecommendationNoteStatus carry promoted comment payloads cleanly', () => {
  const { adaptRecommendResponse, adaptRecommendationNoteStatus } = recommendationResponses;
  const recRes = adaptRecommendResponse({
    recommendations: [],
    promotedComment: {
      comment: { id: 900, content: 'Awesome!' },
      target: { contentId: 12, contentType: 'subject' }
    },
    updatedPromotedComment: {
      id: 900,
      content: 'Updated!',
      editedAt: 1700001111,
      isAiPolished: 1
    },
    deletedPromotedCommentId: 901,
    detachedNotice: 'Kept live in thread.'
  });
  assert.equal(recRes.promotedComment?.comment?.id, 900);
  assert.equal(recRes.updatedPromotedComment?.id, 900);
  assert.equal(recRes.deletedPromotedCommentId, 901);
  assert.equal(recRes.detachedNotice, 'Kept live in thread.');

  const statusRes = adaptRecommendationNoteStatus({
    noteReward: { status: 'awarded', points: 100 },
    recommendationNote: {
      reason: 'Awesome!',
      isNotePrivate: false,
      promotedCommentId: 900,
      noteAudience: 'author_reply'
    },
    promotedComment: {
      comment: { id: 900, content: 'Awesome!' },
      target: { contentId: 12, contentType: 'subject' }
    }
  });
  assert.equal(statusRes.promotedComment?.comment?.id, 900);
  assert.equal(statusRes.recommendationNote?.promotedCommentId, 900);
});

test('RecommendationStatus renders unified 3-way control on promotable targets, omits Reply/Comment on self/playlist, and sends manual destination & provenance on public submit', async () => {
  const view = driver();
  let savedPayload: any = null;
  const Status = loadStatus(
    view,
    async (payload: any) => {
      savedPayload = payload;
      return {
        recommendations: [
          {
            id: 10,
            userId: 1,
            username: 'alice',
            reason: payload.reason,
            promotedCommentId: 900,
            noteAudience: 'author_reply'
          }
        ],
        noteReward: { status: 'awarded', points: 100, dailyUsed: 1, dailyCap: 30 }
      };
    },
    async () => ({ status: 'skipped' }),
    { userId: 1, banned: {} }
  );

  const renderSubject = () =>
    view.render(() =>
      Status({
        contentId: 42,
        contentType: 'subject',
        uploaderId: 99,
        recommendations: [{ id: 10, userId: 1, username: 'alice' }],
        justRecommended: true
      })
    );

  // Promotable subject shows 3 segments: Note | Comment | Private
  const tree1 = renderSubject();
  const radios = nodes(tree1, (n: any) => n?.props?.role === 'radio');
  assert.equal(radios.length, 3);
  assert.equal(radios[0].props['aria-checked'], true); // Default Note
  assert.equal(radios[1].props['aria-checked'], false); // Comment
  assert.equal(radios[2].props['aria-checked'], false); // Private

  // Type a public message and manually pick Comment
  const textarea = find(tree1, (n: any) => n?.type === 'textarea');
  textarea.props.onChange({ target: { value: 'Loved your violin vibrato in the second half!' } });
  radios[1].props.onClick();

  const tree2 = renderSubject();
  const updatedRadios = nodes(tree2, (n: any) => n?.props?.role === 'radio');
  assert.equal(updatedRadios[1].props['aria-checked'], true);

  // Submit form -> sends manual audienceSource + author_reply + writingProvenance
  const form = find(tree2, (n: any) => n?.type === 'form');
  await form.props.onSubmit({ preventDefault() {} });
  assert.equal(savedPayload.requestedAudience, 'author_reply');
  assert.equal(savedPayload.audienceSource, 'manual');
  assert.ok(savedPayload.writingProvenance);

  // Non-promotable playlist omits Comment segment -> only 2 segments (Note | Private)
  const playlistTree = view.render(() =>
    Status({
      contentId: 77,
      contentType: 'playlist',
      uploaderId: 99,
      recommendations: [{ id: 11, userId: 1, username: 'alice' }],
      justRecommended: true
    })
  );
  const playlistRadios = nodes(playlistTree, (n: any) => n?.props?.role === 'radio');
  assert.equal(playlistRadios.length, 2);
  view.dispose();
});

test('RecommendationStatus hides duplicate quote for promoted notes and shows Posted as your comment jump link', () => {
  const view = driver();
  const Status = loadStatus(view, async () => ({}), async () => ({}), { userId: 1 });
  const tree = view.render(() =>
    Status({
      contentId: 42,
      contentType: 'subject',
      uploaderId: 99,
      recommendations: [
        {
          id: 10,
          userId: 1,
          username: 'alice',
          reason: 'Your violin tone sounded so warm!',
          promotedCommentId: 900,
          noteAudience: 'author_reply'
        },
        {
          id: 11,
          userId: 2,
          username: 'bob',
          reason: 'This student practiced hard and deserves recognition.',
          promotedCommentId: null,
          noteAudience: 'karma_justification'
        }
      ]
    })
  );

  // Promoted link pill renders for alice (comment #900)
  const promoLinks = nodes(tree, (n: any) => n?.props?.['data-promoted-comment-link'] === 900);
  assert.equal(promoLinks.length, 1);
  assert.equal(promoLinks[0].props.to, '/comments/900');

  // Only bob's karma_justification note appears in ClampedText quote; alice's promoted note is NOT duplicated
  const quotedTexts = nodes(tree, (n: any) => n?.props?.quoted === true).map(
    (n: any) => n.props.text
  );
  assert.deepEqual(quotedTexts, ['This student practiced hard and deserves recognition.']);
  view.dispose();
});

test('UI source contracts: no standalone private checkbox, no provenance on private saves, and Reply in thread link', () => {
  const statusSrc = fs.readFileSync(
    path.join(root, 'src/components/RecommendationStatus.tsx'),
    'utf8'
  );
  assert.match(statusSrc, /role="radiogroup"/);
  assert.match(statusSrc, /data-destination-control/);
  assert.match(statusSrc, /Stays on this recommendation/);
  assert.match(statusSrc, /Also posts as your reply/);
  assert.match(statusSrc, /Also posts as your comment/);
  assert.match(statusSrc, /Only you see this; others see a short summary/);
  assert.equal(statusSrc.includes('Keep my full note private'), false);

  const reqSrc = fs.readFileSync(
    path.join(root, 'src/contexts/requestHelpers/content.ts'),
    'utf8'
  );
  assert.match(reqSrc, /classifyRecommendationNoteAudience/);
  assert.match(reqSrc, /!isPrivateWrite && writingProvenance/);
  assert.match(reqSrc, /!isPrivateWrite && requestedAudience/);

  const authorControlsSrc = fs.readFileSync(
    path.join(root, 'src/components/RecommendationResponse/AuthorResponseControls.tsx'),
    'utf8'
  );
  assert.match(authorControlsSrc, /Reply in thread →/);
  assert.match(authorControlsSrc, /\/comments\/\$\{livePromotedCommentId\}/);
  assert.match(authorControlsSrc, /@media \(hover: hover\) and \(pointer: fine\)[\s\S]*&:hover/);
  assert.match(statusSrc, /@media \(hover: hover\) and \(pointer: fine\)[\s\S]*background: #fef3c7/);
});

test('P1-4: friendPick promoted note is preserved on Home FeedCard when previewCommentId is null, suppressed on exact match or detail page', () => {
  const friendPick = {
    userId: 2,
    username: 'bob',
    reason: 'Bob wrote a thoughtful note that got promoted!',
    promotedCommentId: 900,
    noteAudience: 'author_reply'
  };

  // Home FeedCard with no comment preview (previewCommentId === null) -> friend note stays visible
  const homeNoPreview = driver();
  const StatusHomeNoPreview = loadStatus(homeNoPreview, async () => ({}), async () => ({}), { userId: 1 });
  const treeHomeNoPreview = homeNoPreview.render(() =>
    StatusHomeNoPreview({
      contentId: 42,
      contentType: 'subject',
      uploaderId: 99,
      recommendations: [],
      friendPick,
      previewCommentId: null
    })
  );
  const friendNotesNoPreview = nodes(
    treeHomeNoPreview,
    (n: any) => typeof n?.props?.text === 'string' && n.props.text.includes('Bob wrote')
  ).map((n: any) => n.props.text);
  assert.deepEqual(friendNotesNoPreview, ['Bob wrote a thoughtful note that got promoted!']);
  homeNoPreview.dispose();

  // Home FeedCard with exact previewCommentId match -> suppressed (no duplicate)
  const homeMatch = driver();
  const StatusHomeMatch = loadStatus(homeMatch, async () => ({}), async () => ({}), { userId: 1 });
  const treeHomeMatch = homeMatch.render(() =>
    StatusHomeMatch({
      contentId: 42,
      contentType: 'subject',
      uploaderId: 99,
      recommendations: [],
      friendPick,
      previewCommentId: 900
    })
  );
  assert.deepEqual(
    nodes(treeHomeMatch, (n: any) => typeof n?.props?.text === 'string' && n.props.text.includes('Bob wrote')),
    []
  );
  homeMatch.dispose();

  // Detail page (previewCommentId === undefined) -> suppressed because full thread is below
  const detailView = driver();
  const StatusDetail = loadStatus(detailView, async () => ({}), async () => ({}), { userId: 1 });
  const treeDetail = detailView.render(() =>
    StatusDetail({
      contentId: 42,
      contentType: 'subject',
      uploaderId: 99,
      recommendations: [],
      friendPick
    })
  );
  assert.deepEqual(
    nodes(treeDetail, (n: any) => typeof n?.props?.text === 'string' && n.props.text.includes('Bob wrote')),
    []
  );
  detailView.dispose();
});

test('P2-2 & P2-3: unchanged Note->Comment toggle omits writingProvenance; clearing textarea resets pastedChars', async () => {
  const savedPayloads: any[] = [];
  const view = driver();
  const Status = loadStatus(
    view,
    async (payload: any) => {
      savedPayloads.push(payload);
      return {
        recommendations: [
          {
            id: 10,
            userId: 1,
            username: 'alice',
            reason: payload.reason,
            promotedCommentId: 905,
            noteAudience: 'author_reply'
          }
        ]
      };
    },
    async () => ({}),
    { userId: 1 }
  );

  const props = {
    contentId: 50,
    contentType: 'subject',
    uploaderId: 99,
    recommendations: [
      {
        id: 10,
        userId: 1,
        username: 'alice',
        reason: 'Saved polished note that should keep DB provenance on toggle.',
        promotedCommentId: null,
        noteAudience: 'karma_justification'
      }
    ]
  };
  let tree = view.render(() => Status(props));
  const editBtn = find(
    tree,
    (n: any) => n?.type === 'button' && String(n?.props?.children || '').includes('Edit')
  );
  editBtn.props.onClick();
  tree = view.render(() => Status(props));
  const commentRadio = find(
    tree,
    (n: any) => n?.props?.role === 'radio' && String(n?.props?.children || '').includes('Comment')
  );
  commentRadio.props.onClick();
  tree = view.render(() => Status(props));
  const form = find(tree, (n: any) => n?.type === 'form');
  await form.props.onSubmit({ preventDefault() {} });

  assert.equal(savedPayloads.length, 1);
  assert.equal(savedPayloads[0].requestedAudience, 'author_reply');
  assert.equal('writingProvenance' in savedPayloads[0], false);
  view.dispose();

  // 2) Paste into textarea, clear to "", then type fresh text -> isCopyPasted must be false
  const pastePayloads: any[] = [];
  const pasteView = driver();
  const PasteStatus = loadStatus(
    pasteView,
    async (payload: any) => {
      pastePayloads.push(payload);
      return { recommendations: [{ id: 11, userId: 1, username: 'alice', reason: payload.reason }] };
    },
    async () => ({}),
    { userId: 1 }
  );
  const pasteProps = {
    contentId: 51,
    contentType: 'subject',
    uploaderId: 99,
    recommendations: [{ id: 11, userId: 1, username: 'alice' }],
    justRecommended: true
  };
  let pasteTree = pasteView.render(() => PasteStatus(pasteProps));
  let ta = find(pasteTree, (n: any) => n?.type === 'textarea');
  ta.props.onPaste({ clipboardData: { getData: () => 'Pasted huge block of text here!' } });
  ta.props.onChange({ target: { value: 'Pasted huge block of text here!' } });
  pasteTree = pasteView.render(() => PasteStatus(pasteProps));
  ta = find(pasteTree, (n: any) => n?.type === 'textarea');
  ta.props.onChange({ target: { value: '' } });
  pasteTree = pasteView.render(() => PasteStatus(pasteProps));
  ta = find(pasteTree, (n: any) => n?.type === 'textarea');
  ta.props.onChange({ target: { value: 'Freshly typed note after clearing!' } });
  pasteTree = pasteView.render(() => PasteStatus(pasteProps));
  const pasteForm = find(pasteTree, (n: any) => n?.type === 'form');
  await pasteForm.props.onSubmit({ preventDefault() {} });

  assert.equal(pastePayloads.length, 1);
  assert.equal(pastePayloads[0].writingProvenance?.isCopyPasted, false);
  pasteView.dispose();
});
