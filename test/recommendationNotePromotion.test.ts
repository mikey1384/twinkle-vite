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
  assert.match(statusSrc, /data-keep-as-note-control/);
  assert.match(statusSrc, /Keep as a note/);
  assert.match(statusSrc, /Stays on this recommendation/);
  assert.match(statusSrc, /Posts as your reply/);
  assert.match(statusSrc, /Posts as your comment/);
  assert.match(statusSrc, /Stays as a note \(won't post as a reply\)/);
  assert.match(statusSrc, /Stays as a note \(won't post as a comment\)/);
  assert.equal(statusSrc.includes('Also posts as your'), false);
  assert.match(statusSrc, /Only you see this; others see a short summary/);
  assert.equal(statusSrc.includes('Keep my full note private'), false);

  const reqSrc = fs.readFileSync(
    path.join(root, 'src/contexts/requestHelpers/content.ts'),
    'utf8'
  );
  assert.match(reqSrc, /classifyRecommendationNoteAudience/);
  assert.match(reqSrc, /!isPrivateWrite && writingProvenance/);
  assert.match(reqSrc, /!isPrivateWrite && requestedAudience/);
  assert.match(reqSrc, /!isPrivateWrite && keepAsNote === true/);
  assert.match(reqSrc, /keepAsNote === true \? \{ keepAsNote: true \} : \{\}/);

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

test('Keep as a note checkbox renders only in Comment/Reply tab, updates hint, routes checked submits with author_reply+manual+keepAsNote:true, and resets on tab switch / reopen', async () => {
  const savedPayloads: any[] = [];
  const view = driver();
  const Status = loadStatus(
    view,
    async (payload: any) => {
      savedPayloads.push(payload);
      return {
        recommendations: [
          {
            id: 20,
            userId: 1,
            username: 'alice',
            reason: payload.reason,
            promotedCommentId:
              payload.requestedAudience === 'author_reply' && !payload.keepAsNote
                ? 910
                : null,
            noteAudience: payload.keepAsNote
              ? 'karma_justification'
              : payload.requestedAudience
          }
        ],
        noteReward: { status: 'skipped' }
      };
    },
    async () => ({ status: 'skipped' }),
    { userId: 1, banned: {} }
  );

  const findKeepCheckbox = (tree: any) => {
    const matches = nodes(
      tree,
      (n: any) => n?.type === 'input' && n?.props?.type === 'checkbox'
    );
    assert.ok(matches.length <= 1);
    return matches[0];
  };
  const hintTexts = (tree: any) =>
    nodes(
      tree,
      (n: any) =>
        n?.type === 'span' &&
        typeof n?.props?.children === 'string' &&
        (n.props.children.includes('Posts as your') ||
          n.props.children.includes('Stays as a note') ||
          n.props.children.includes('Also posts as your') ||
          n.props.children.includes('Stays on this recommendation') ||
          n.props.children.includes('Only you see this'))
    ).map((n: any) => n.props.children);

  // 1) Subject target (Comment tab)
  const subjectProps = {
    contentId: 60,
    contentType: 'subject',
    uploaderId: 99,
    recommendations: [{ id: 20, userId: 1, username: 'alice' }],
    justRecommended: true
  };
  let tree = view.render(() => Status(subjectProps));

  // Default Note tab -> no checkbox
  assert.equal(findKeepCheckbox(tree), undefined);
  assert.deepEqual(hintTexts(tree), ['Stays on this recommendation']);

  // Switch to Comment tab -> checkbox renders unchecked + exact hint (never "Also posts...")
  const getRadios = (t: any) => nodes(t, (n: any) => n?.props?.role === 'radio');
  getRadios(tree)[1].props.onClick();
  tree = view.render(() => Status(subjectProps));
  let checkbox = findKeepCheckbox(tree);
  assert.ok(checkbox);
  assert.equal(checkbox.props.checked, false);
  assert.deepEqual(hintTexts(tree), ['Posts as your comment']);
  assert.equal(
    hintTexts(tree).some((text: string) => text.includes('Also posts as your')),
    false
  );

  // Type text and submit unchecked -> author_reply + manual
  find(tree, (n: any) => n?.type === 'textarea').props.onChange({
    target: { value: 'Loved how clear your explanation was!' }
  });
  tree = view.render(() => Status(subjectProps));
  await find(tree, (n: any) => n?.type === 'form').props.onSubmit({
    preventDefault() {}
  });
  assert.equal(savedPayloads.length, 1);
  assert.equal(savedPayloads[0].requestedAudience, 'author_reply');
  assert.equal(savedPayloads[0].audienceSource, 'manual');
  assert.equal(savedPayloads[0].keepAsNote, undefined);

  // Reopen composer fresh on an existing promoted comment -> opens on Comment tab with checkbox unchecked
  const promotedProps = {
    contentId: 60,
    contentType: 'subject',
    uploaderId: 99,
    recommendations: [
      {
        id: 20,
        userId: 1,
        username: 'alice',
        reason: 'Loved how clear your explanation was!',
        promotedCommentId: 910,
        noteAudience: 'author_reply'
      }
    ]
  };
  tree = view.render(() => Status(promotedProps));
  find(
    tree,
    (n: any) => n?.type === 'button' && String(n?.props?.children || '').includes('Edit')
  ).props.onClick();
  tree = view.render(() => Status(promotedProps));
  checkbox = findKeepCheckbox(tree);
  assert.ok(checkbox);
  assert.equal(checkbox.props.checked, false);
  assert.deepEqual(hintTexts(tree), ['Posts as your comment']);

  // Check "Keep as a note" -> hint updates cleanly
  checkbox.props.onChange({ target: { checked: true } });
  tree = view.render(() => Status(promotedProps));
  checkbox = findKeepCheckbox(tree);
  assert.equal(checkbox.props.checked, true);
  assert.deepEqual(hintTexts(tree), ["Stays as a note (won't post as a comment)"]);

  // Switch to Note tab and back to Comment tab -> checkbox resets to unchecked
  getRadios(tree)[0].props.onClick();
  tree = view.render(() => Status(promotedProps));
  assert.equal(findKeepCheckbox(tree), undefined);
  getRadios(tree)[1].props.onClick();
  tree = view.render(() => Status(promotedProps));
  checkbox = findKeepCheckbox(tree);
  assert.ok(checkbox);
  assert.equal(checkbox.props.checked, false);
  assert.deepEqual(hintTexts(tree), ['Posts as your comment']);

  // Switch to Private tab -> no checkbox; back to Comment -> unchecked
  checkbox.props.onChange({ target: { checked: true } });
  tree = view.render(() => Status(promotedProps));
  assert.equal(findKeepCheckbox(tree).props.checked, true);
  getRadios(tree)[2].props.onClick();
  tree = view.render(() => Status(promotedProps));
  assert.equal(findKeepCheckbox(tree), undefined);
  getRadios(tree)[1].props.onClick();
  tree = view.render(() => Status(promotedProps));
  assert.equal(findKeepCheckbox(tree).props.checked, false);

  // Check "Keep as a note", dismiss composer, reopen fresh -> resets to unchecked
  findKeepCheckbox(tree).props.onChange({ target: { checked: true } });
  tree = view.render(() => Status(promotedProps));
  assert.equal(findKeepCheckbox(tree).props.checked, true);
  find(
    tree,
    (n: any) => n?.type === 'button' && String(n?.props?.children || '') === 'Dismiss'
  ).props.onClick();
  tree = view.render(() => Status(promotedProps));
  find(
    tree,
    (n: any) => n?.type === 'button' && String(n?.props?.children || '').includes('Edit')
  ).props.onClick();
  tree = view.render(() => Status(promotedProps));
  assert.equal(findKeepCheckbox(tree).props.checked, false);

  // Check "Keep as a note" and submit -> sends author_reply + manual + keepAsNote: true
  findKeepCheckbox(tree).props.onChange({ target: { checked: true } });
  tree = view.render(() => Status(promotedProps));
  await find(tree, (n: any) => n?.type === 'form').props.onSubmit({
    preventDefault() {}
  });
  assert.equal(savedPayloads.length, 2);
  assert.equal(savedPayloads[1].requestedAudience, 'author_reply');
  assert.equal(savedPayloads[1].audienceSource, 'manual');
  assert.equal(savedPayloads[1].keepAsNote, true);
  view.dispose();

  // 2) Comment target (Reply tab) uses "reply" wording
  const replyView = driver();
  const ReplyStatus = loadStatus(
    replyView,
    async () => ({ recommendations: [] }),
    async () => ({}),
    { userId: 1, banned: {} }
  );
  const replyProps = {
    contentId: 61,
    contentType: 'comment',
    uploaderId: 99,
    recommendations: [{ id: 21, userId: 1, username: 'alice' }],
    justRecommended: true
  };
  let replyTree = replyView.render(() => ReplyStatus(replyProps));
  nodes(replyTree, (n: any) => n?.props?.role === 'radio')[1].props.onClick();
  replyTree = replyView.render(() => ReplyStatus(replyProps));
  assert.deepEqual(hintTexts(replyTree), ['Posts as your reply']);
  findKeepCheckbox(replyTree).props.onChange({ target: { checked: true } });
  replyTree = replyView.render(() => ReplyStatus(replyProps));
  assert.deepEqual(hintTexts(replyTree), ["Stays as a note (won't post as a reply)"]);
  replyView.dispose();
});

test('Keep as a note prevents JEV auto-classification from flipping tab or unsetting checkbox', async () => {
  const savedPayloads: any[] = [];
  let classifyCalls = 0;
  let nextAudience: 'note' | 'reply' = 'reply';
  const scheduled: Array<() => void> = [];
  const origSetTimeout = globalThis.setTimeout;
  const origClearTimeout = globalThis.clearTimeout;

  // Capture JEV debounce timer deterministically without waiting 700ms
  const timers = new Map<number, () => void>();
  let nextId = 1;
  (globalThis as any).setTimeout = (fn: () => void, ms?: number) => {
    const id = nextId++;
    if (ms === 700) {
      timers.set(id, fn);
      scheduled.push(fn);
    }
    return id;
  };
  (globalThis as any).clearTimeout = (id: number) => {
    timers.delete(id);
  };

  const view = driver();
  try {
    const Status = loadStatus(
      view,
      async (payload: any) => {
        savedPayloads.push(payload);
        return {
          recommendations: [
            {
              id: 30,
              userId: 1,
              username: 'alice',
              reason: payload.reason,
              promotedCommentId: null,
              noteAudience: payload.requestedAudience
            }
          ]
        };
      },
      async () => ({}),
      { userId: 1, banned: {} },
      () => {},
      {
        classifyRecommendationNoteAudience: async () => {
          classifyCalls += 1;
          return { audience: nextAudience };
        }
      }
    );

    const props = {
      contentId: 70,
      contentType: 'subject',
      uploaderId: 99,
      recommendations: [{ id: 30, userId: 1, username: 'alice' }],
      justRecommended: true
    };
    let tree = view.render(() => Status(props));

    // Type a reply-like note; JEV auto-selects Comment tab (isManualAudience remains false)
    find(tree, (n: any) => n?.type === 'textarea').props.onChange({
      target: { value: 'Hey, your melody in bar 8 really surprised me!' }
    });
    tree = view.render(() => Status(props));
    assert.equal(timers.size, 1);
    const runFirstJev = [...timers.values()][0];
    timers.clear();
    await runFirstJev();
    tree = view.render(() => Status(props));

    assert.equal(classifyCalls, 1);
    const radiosAfterJev = nodes(tree, (n: any) => n?.props?.role === 'radio');
    assert.equal(radiosAfterJev[1].props['aria-checked'], true);

    // Check "Keep as a note" while in JEV-selected Comment tab
    const checkbox = find(
      tree,
      (n: any) => n?.type === 'input' && n?.props?.type === 'checkbox'
    );
    assert.ok(checkbox);
    assert.equal(checkbox.props.checked, false);
    checkbox.props.onChange({ target: { checked: true } });
    tree = view.render(() => Status(props));

    // Keep typing text that JEV would classify back to 'note': JEV must NOT schedule or flip
    nextAudience = 'note';
    find(tree, (n: any) => n?.type === 'textarea').props.onChange({
      target: {
        value: 'Hey, your melody in bar 8 really surprised me and deserves recognition.'
      }
    });
    tree = view.render(() => Status(props));
    assert.equal(timers.size, 0);
    assert.equal(classifyCalls, 1);
    const checkboxStillChecked = find(
      tree,
      (n: any) => n?.type === 'input' && n?.props?.type === 'checkbox'
    );
    assert.ok(checkboxStillChecked);
    assert.equal(checkboxStillChecked.props.checked, true);

    // Submit -> strictly sends author_reply + manual + keepAsNote: true
    await find(tree, (n: any) => n?.type === 'form').props.onSubmit({
      preventDefault() {}
    });
    assert.equal(savedPayloads.length, 1);
    assert.equal(savedPayloads[0].requestedAudience, 'author_reply');
    assert.equal(savedPayloads[0].audienceSource, 'manual');
    assert.equal(savedPayloads[0].keepAsNote, true);

    // Unchecked JEV-selected Reply still submits author_reply + auto (no keepAsNote)
    const autoProps = {
      contentId: 71,
      contentType: 'subject',
      uploaderId: 99,
      recommendations: [{ id: 31, userId: 1, username: 'alice' }],
      justRecommended: true
    };
    nextAudience = 'reply';
    let autoTree = view.render(() => Status(autoProps));
    find(autoTree, (n: any) => n?.type === 'textarea').props.onChange({
      target: { value: 'Loved the cello harmony you layered in!' }
    });
    autoTree = view.render(() => Status(autoProps));
    const runAutoJev = [...timers.values()][0];
    timers.clear();
    await runAutoJev();
    autoTree = view.render(() => Status(autoProps));
    const autoCheckbox = find(
      autoTree,
      (n: any) => n?.type === 'input' && n?.props?.type === 'checkbox'
    );
    assert.equal(autoCheckbox.props.checked, false);
    await find(autoTree, (n: any) => n?.type === 'form').props.onSubmit({
      preventDefault() {}
    });
    assert.equal(savedPayloads.length, 2);
    assert.equal(savedPayloads[1].requestedAudience, 'author_reply');
    assert.equal(savedPayloads[1].audienceSource, 'auto');
    assert.equal(savedPayloads[1].keepAsNote, undefined);
  } finally {
    view.dispose();
    (globalThis as any).setTimeout = origSetTimeout;
    (globalThis as any).clearTimeout = origClearTimeout;
  }
});
