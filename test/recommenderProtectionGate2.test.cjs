// Gate 2 fixes (12-09): protection level sync, protected mutation entry
// points, prestige in subject lists, the grouped Spotlight card and the
// supermod's displayed level.
const { assert, test, compile, driver, nodes, source, React } = require('./helpers/chatDialogHarness.cjs');
const { bundleSource } = require('./helpers/bundleSource.cjs');
const { renderToStaticMarkup } = require('react-dom/server');

const noop = () => {};
const permissions = compile('src/helpers/contentPermissions.ts', {});
const recommendationResponses = bundleSource('helpers/recommendationResponses.ts');
const commentPermissions = compile('src/components/Comments/permissions.ts', {
  '~/helpers/contentPermissions': permissions
});

function contentStore(initial) {
  let state = initial;
  const reduce = compile('src/contexts/Content/reducer.ts', {
    '~/constants/defaultValues': { defaultContentState: { comments: [], subjects: [] } },
    uuid: {}, './idListHelpers': {}, './commentCounts': {}, '~/helpers/liveComments': { getLiveObservedAt: () => 1 },
    '~/helpers/contentPageSeed': {}, './spoilerState': {},
    '~/helpers/recommendationAuthorResponses': compile('src/helpers/recommendationAuthorResponses.ts', {})
  }).default;
  const actions = compile('src/contexts/Content/actions.ts', {
    '~/helpers/liveComments': { getLiveObservedAt: () => 1 },
    '~/helpers/rewardLevelRevision': {},
    '~/helpers/contentPermissions': permissions
  }).default((action) => { state = reduce(state, action); });
  return { actions, get state() { return state; } };
}

// viewer: a level-3 member who did not write the post (an author is never
// locked, 12-09); the post's only pick is a headmaster's (level 9)
const headmasterPick = { userId: 42, username: 'Head', actualUserHierarchyLevel: 9 };
const protectedFor = (entry, viewerHierarchyLevel = 3) =>
  permissions.isProtectedByHigherRecommender({
    maxRecommenderLevel: permissions.resolveMaxRecommenderLevel(entry),
    viewerHierarchyLevel
  });
const seeded = () => contentStore({
  subject5: { contentType: 'subject', contentId: 5, recommendations: [headmasterPick], maxRecommenderLevel: 9 },
  video8: {
    contentType: 'video', contentId: 8,
    comments: [{ id: 77, recommendations: [headmasterPick], maxRecommenderLevel: 9, replies: [] }]
  }
});

test('withdrawing the last headmaster pick through the real adapter unlocks the post', async () => {
  const store = seeded();
  assert.equal(protectedFor(store.state.subject5), true, 'starts protected');
  // POST /content/recommend after the withdrawal, through the client adapter
  const response = recommendationResponses.adaptRecommendResponse({
    recommendations: [], maxRecommenderLevel: 0, coins: 3
  });
  store.actions.onRecommendContent({
    contentId: 5, contentType: 'subject',
    recommendations: response.recommendations,
    maxRecommenderLevel: response.maxRecommenderLevel
  });
  assert.equal(store.state.subject5.maxRecommenderLevel, 0);
  assert.deepEqual(store.state.subject5.recommendations, []);
  assert.equal(protectedFor(store.state.subject5), false, 'Edit/Delete return without a reload');
});

test('the socket event (complete list, no level) stores the list and its level together', () => {
  const store = seeded();
  // a refreshed recommendation list may arrive without a level
  store.actions.onRecommendContent({ contentId: 5, contentType: 'subject', recommendations: [] });
  assert.equal(store.state.subject5.maxRecommenderLevel, 0);
  assert.equal(protectedFor(store.state.subject5), false);
  // a nested comment copy follows the same rule
  store.actions.onRecommendContent({ contentId: 77, contentType: 'comment', recommendations: [] });
  const comment = store.state.video8.comments[0];
  assert.equal(comment.maxRecommenderLevel, 0);
  assert.equal(protectedFor(comment), false);
  // and a new higher pick protects again at once
  store.actions.onRecommendContent({
    contentId: 5, contentType: 'subject', recommendations: [{ userId: 1, actualUserHierarchyLevel: 11 }]
  });
  assert.equal(store.state.subject5.maxRecommenderLevel, 11);
  assert.equal(protectedFor(store.state.subject5, 9), true);
  // a pick without its level keeps the stored level rather than guessing 0
  store.actions.onRecommendContent({ contentId: 5, contentType: 'subject', recommendations: [{ userId: 2 }] });
  assert.equal(store.state.subject5.maxRecommenderLevel, 11);

  const socket = source('src/containers/App/Header/hooks/useAPISocket/useNotiSocket.ts');
  // 2.7.65: the event is an invalidation; the refetched viewer-aware detail
  // supplies the complete list (and its level when the detail names one)
  assert.match(socket, /onRecommendContent\(\{\s*recommendations: data\.recommendations,\s*\.\.\.\(maxRecommenderLevel !== undefined \? \{ maxRecommenderLevel \} : \{\}\),\s*contentId: target\.contentId/);
  assert.equal(permissions.maxRecommenderLevelOfList([]), 0);
  assert.equal(permissions.maxRecommenderLevelOfList([{ actualUserHierarchyLevel: 7 }, { actualUserHierarchyLevel: 9 }]), 9);
  assert.equal(permissions.maxRecommenderLevelOfList([{ actualUserHierarchyLevel: 7 }, {}]), undefined);
  assert.equal(permissions.readMaxRecommenderLevel({ maxRecommenderLevel: 0 }), 0);
  assert.equal(permissions.readMaxRecommenderLevel({}), undefined);
});

test('video, link and gallery entry points apply the shared protection check', () => {
  const details = source('src/containers/VideoPage/Details/index.tsx');
  assert.match(details, /useRecommenderProtection\(\{\s*contentType: 'video',\s*maxRecommenderLevel,\s*recommendations,\s*ownerId: uploader\?\.id\s*\}\)/);
  assert.match(details, /const editButtonShown = useMemo\(\(\) => \{\s*if \(protectedByRecommender\) return false;/);
  assert.match(details, /if \(protectedByRecommender\) return \[\];\s*const items = \[\];/);
  const questions = source('src/containers/VideoPage/Content.tsx');
  assert.match(questions, /const userCanEditThis = useMemo\(\(\) => \{\s*if \(protectedByRecommender\) return false;/);
  const description = source('src/containers/LinkPage/Description.tsx');
  assert.match(description, /const editButtonShown =\s*!protectedByRecommender && \(userIsUploader \|\| userCanEditThis\)/);
  assert.match(description, /if \(protectedByRecommender\) return \[\];/);
  const linkItem = source('src/containers/Explore/Links/LinkItem.tsx');
  // the row's level on first paint, live state afterwards
  assert.match(linkItem, /maxRecommenderLevel:\s*liveMaxRecommenderLevel \?\? embedProps\.maxRecommenderLevel/);
  assert.match(linkItem, /if \(protectedByRecommender\) return \[\];/);
  const frame = source('src/containers/Profile/Body/Home/Pictures/Frame.tsx');
  assert.match(frame, /liveMaxRecommenderLevel \?\? picture\?\.maxRecommenderLevel/);
  assert.match(frame, /const canEditCaption = userIsUploader && !protectedByRecommender;/);
  assert.match(frame, /\{canEditCaption && \(\s*<button/);
  assert.match(frame, /userIsUploader=\{canEditCaption\}/);
  assert.match(frame, /async function handleEditCaption\(text: string, polishOriginal\?: string\) \{\s*if \(!canEditCaption\) return;/);
  const archived = source('src/containers/Profile/Body/Home/Pictures/AddPictureModal/ArchivedPicture.tsx');
  assert.match(archived, /\{!isSelected && !protectedByRecommender && \(/);
  assert.match(archived, /confirmModalShown && !protectedByRecommender/);
  // selecting an archived picture for the gallery is unchanged
  assert.match(archived, /onClick=\{\(\) => onSelect\(picture\.id\)\}/);
});

test('close, attribution and star level are not offered on a protected post', () => {
  const bottom = source('src/components/ContentPanel/Body/BottomInterface.tsx');
  assert.match(bottom, /const userCanCloseThis = useMemo\(\(\) => \{\s*if \(contentType !== 'subject'\) return false;[\s\S]{0,120}if \(protectedByRecommender\) return false;/);
  assert.match(bottom, /username: uploader\.username,\s*locked: protectedByRecommender/);
  assert.match(bottom, /uploader=\{uploader\}\s*locked=\{protectedByRecommender\}/);
  assert.match(source('src/components/Subjects/SubjectPanel.tsx'), /username,\s*locked: protectedByRecommender/);
  assert.match(source('src/containers/VideoPage/Details/index.tsx'), /locked=\{protectedByRecommender\}/);
  assert.match(source('src/containers/LinkPage/index.tsx'), /locked=\{protectedByRecommender\}/);
  assert.match(source('src/components/Buttons/StarButton.tsx'), /const buttonShown = useMemo\(\(\) => \{\s*if \(locked\) return false;/);

  const useAttribution = compile('src/components/Subjects/useSubjectAttributionMenuItem.ts', {
    '~/contexts': {
      useKeyContext: (select) => select({ myState: { userId: 2, canReward: false, canEditRewardLevel: false } }),
      useAppContext: (select) => select({ requestHelpers: { setByUser: noop } }),
      useContentContext: (select) => select({ actions: { onSetByUserStatus: noop } })
    },
    '~/contexts/Toast': { useToast: () => noop },
    '~/constants/defaultValues': { DESCRIPTION_LENGTH_FOR_EXTRA_REWARD_LEVEL: 100 }
  }).default;
  const subject = { subjectId: 5, filePath: 'a/b.png', uploaderId: 2, username: 'Me' };
  assert.ok(useAttribution(subject), 'the uploader can change attribution');
  assert.equal(useAttribution({ ...subject, locked: true }), null, 'not on a protected post');
});

function imageModalFixture() {
  const view = driver();
  const uploads = [];
  const replaced = [];
  const Button = 'button';
  const ImageModal = compile('src/components/Modals/ImageModal/index.tsx', {
    react: view.hooks,
    '~/components/Button': Button,
    '~/components/Modal': 'dialog',
    './Caption': noop,
    '~/helpers/hooks/useEditPolish': () => ({ pending: false, preview: null, restore: noop }),
    './ImageEditModal': noop,
    '~/components/Icon': noop,
    '~/contexts': {
      useAppContext: (select) => select({ requestHelpers: {
        uploadFile: async (args) => { uploads.push(args); args.onUploadCompletedMeta({ uploadId: 'u', uploadToken: 't' }); },
        saveFileData: async () => {},
        replaceSubjectAttachment: async (args) => { replaced.push(args); return {}; },
        replaceCommentAttachment: async (args) => { replaced.push(args); return {}; }
      } }),
      useContentContext: (select) => select({ actions: { onEditContent: noop } })
    },
    '~/helpers/stringHelpers': { exceedsCharLimit: () => false, stringIsEmpty: (s) => !s, getPlainPreviewText: (s) => s || '', finalizeEmoji: (s) => s, generateFileName: (s) => s },
    uuid: { v1: () => 'uuid' },
    '~/helpers/imageHelpers': { downloadImage: noop },
    '~/constants/css': { Color: { rose: () => 'red' } },
    '~/helpers/contentPermissions': permissions
  }).default;
  let attachmentLocked = false;
  const render = () => view.render(() => ImageModal({
    src: 'x.png', onHide: noop, userIsUploader: true, contentType: 'comment', contentId: 9,
    isReplaceable: true, attachmentLocked
  }));
  const footerNodes = (predicate) => nodes(render().props.footer, predicate);
  const text = () => renderToStaticMarkup(React.createElement(React.Fragment, null, render().props.footer));
  return {
    view, uploads, replaced, render, footerNodes, text,
    lock(value) { attachmentLocked = value; }
  };
}

test('Change Image is hidden on a protected attachment and checked before any upload', async () => {
  const modal = imageModalFixture();
  assert.match(modal.text(), /Change Image/);
  assert.match(modal.text(), /Edit Image/);
  // the picker is open when a higher-level pick arrives
  const [input] = modal.footerNodes((n) => n.type === 'input' && n.props.type === 'file');
  modal.lock(true);
  assert.doesNotMatch(modal.text(), /Change Image/);
  assert.match(modal.text(), /Edit Image/, 'a separate edited copy stays available');
  assert.match(modal.text(), /Download/, 'downloading stays available');
  await input.props.onChange({ target: { files: [{ name: 'new.png', size: 10 }], value: 'new.png' } });
  assert.equal(modal.uploads.length, 0, 'nothing is uploaded');
  assert.equal(modal.replaced.length, 0);
  assert.match(modal.text(), /higher-level member recommended this post/);
  modal.view.dispose();

  // unlocked, the replacement goes through
  const open = imageModalFixture();
  const [picker] = open.footerNodes((n) => n.type === 'input' && n.props.type === 'file');
  await picker.props.onChange({ target: { files: [{ name: 'new.png', size: 10 }], value: 'new.png' } });
  assert.equal(open.uploads.length, 1);
  assert.equal(open.replaced.length, 1);
  open.view.dispose();

  for (const file of [
    'src/components/Comments/Container/Comment.tsx',
    'src/components/Comments/Container/Replies/Reply.tsx',
    'src/components/ContentPanel/Body/MainContent/FileViewer.tsx',
    'src/components/SecretAnswer.tsx',
    'src/components/Subjects/SubjectMediaPreview.tsx',
    'src/components/Comments/CompactCommentEmbedPreview.tsx'
  ]) {
    assert.match(source(file), /attachmentLocked=\{(attachmentLocked|isProtectedByRecommender)\}/, file);
  }
  assert.match(source('src/components/ContentFileViewer/index.tsx'), /attachmentLocked=\{attachmentLocked\}/);
  assert.match(source('src/components/ContentFileViewer/ImagePreview.tsx'), /attachmentLocked=\{attachmentLocked\}/);
});

test('comment surfaces read protection from the shared hook; protection errors read clearly', () => {
  // the author is never locked (12-09); a lower moderator still is
  assert.deepEqual(commentPermissions.getCommentActionPermissions({
    canDelete: true, canEdit: true, uploaderId: 3, userId: 3,
    maxRecommenderLevel: 9, viewerHierarchyLevel: 3
  }), { userCanDeleteThis: true, userCanEditThis: true, userIsUploader: true });
  assert.deepEqual(commentPermissions.getCommentActionPermissions({
    canDelete: true, canEdit: true, uploaderId: 3, uploaderLevel: 1, userId: 40, userLevel: 7,
    maxRecommenderLevel: 9, viewerHierarchyLevel: 7
  }), { userCanDeleteThis: false, userCanEditThis: false, userIsUploader: false });
  for (const file of [
    'src/components/Comments/Container/Comment.tsx',
    'src/components/Comments/Container/Replies/Reply.tsx',
    'src/components/ContentPanel/TargetContent/Comment.tsx'
  ]) {
    assert.match(source(file), /const isProtectedByRecommender = useRecommenderProtection\(\{\s*contentType: 'comment',/, file);
  }

  const fallback = 'Could not save your changes. Please try again.';
  assert.equal(permissions.isRecommenderProtectionError({ status: 403, code: 'HIGHER_LEVEL_RECOMMENDER' }), true);
  // routes that send only the message
  assert.equal(permissions.isRecommenderProtectionError({
    status: 403, message: 'This post was recommended by a higher-level member and cannot be edited or deleted.'
  }), true);
  assert.equal(permissions.isRecommenderProtectionError({ status: 403, message: 'Forbidden' }), false);
  assert.equal(permissions.isRecommenderProtectionError({ status: 500, code: 'HIGHER_LEVEL_RECOMMENDER' }), false);
  assert.equal(
    permissions.describeContentMutationError({ status: 403, code: 'HIGHER_LEVEL_RECOMMENDER' }, fallback),
    permissions.RECOMMENDER_PROTECTION_NOTICE
  );
  assert.equal(permissions.describeContentMutationError(new Error('x'), fallback), fallback);
});

test('an endorsement that arrives mid-edit disables Save and closes the delete confirmation', () => {
  const panel = source('src/components/Subjects/SubjectPanel.tsx');
  assert.match(panel, /useEffect\(\(\) => \{\s*if \(protectedByRecommender\) setConfirmModalShown\(false\);\s*\}, \[protectedByRecommender\]\);/);
  assert.match(panel, /\{confirmModalShown && !protectedByRecommender && \(/);
  for (const owner of [panel, source('src/containers/VideoPage/Details/index.tsx'), source('src/containers/LinkPage/Description.tsx')]) {
    assert.match(owner, /<ContentEditor[\s\S]*?disabled=\{protectedByRecommender\}/);
    assert.match(owner, /\{protectedByRecommender && <RecommenderProtectionNotice \/>/);
  }
  const editor = source('src/components/ContentPanel/Body/ContentEditor/index.tsx');
  assert.match(editor, /const blocked = disabled \|\|/);
  assert.match(editor, /<EditActions[\s\S]*?blocked=\{blocked\}/);
  assert.match(editor, /async function handleSubmit\(\) \{\s*if \(blocked \|\|/);
  // The shared submit path must leave the draft open when the server rejects it.
  assert.match(editor, /await onEditContent\([\s\S]*?handleDismiss\(\);\s*\} catch [^{]+\{\s*setSubmitError\(\s*describeContentMutationError\(/);
  assert.match(source('src/components/Texts/EditActions.tsx'), /onClick=\{onSave\}\s*disabled=\{disabled \|\| blocked/);
  assert.match(panel, /async function deleteThis\(\) \{\s*if \(protectedByRecommender\) \{/);

  const target = source('src/components/ContentPanel/TargetContent/Comment.tsx');
  assert.match(target, /useEffect\(\(\) => \{\s*if \(isProtectedByRecommender\) setConfirmModalShown\(false\);\s*\}, \[isProtectedByRecommender\]\);/);
  assert.match(target, /<EditTextArea[\s\S]{0,160}disabled=\{isProtectedByRecommender\}/);
  assert.match(target, /\{confirmModalShown && !isProtectedByRecommender && \(/);
  assert.match(target, /async function handleEditComment\(editedComment: string, polishOriginal\?: string\) \{\s*\/\/[^\n]*\n\s*if \(isProtectedByRecommender\) \{/);
  assert.match(target, /async function deleteComment\(\) \{\s*if \(isProtectedByRecommender\) \{/);
});

function renderSubjectDetails(props) {
  const Badge = bundleSource('components/SubjectPrestigeBadge.tsx').default;
  const SubjectDetails = compile('src/components/ContentListItem/ContentDetails/SubjectDetails.tsx', {
    react: React,
    '~/helpers/markdownPreviewText': { getMarkdownPreviewPlainText: (text) => text },
    '~/constants/css': { Color: { gray: () => '#999' } },
    '~/components/SubjectPrestigeBadge': Badge
  }).default;
  return renderToStaticMarkup(React.createElement(SubjectDetails, {
    description: 'Why the moon looks bigger', title: 'Moon illusion', uploader: { username: 'Hina' }, ...props
  }));
}

test('Profile Featured and Discover Hot Subjects show earned prestige', () => {
  const positive = renderSubjectDetails({ prestigeLevel: 2, prestigeQualifiedCommenters: 4 });
  assert.match(positive, /Spark Lv\.2/);
  assert.match(positive, /Moon illusion/);
  for (const missing of [{}, { prestigeLevel: 0 }]) {
    assert.doesNotMatch(renderSubjectDetails(missing), /Prestige/);
  }
  // ContentListItem → RootContent → ContentDetails → SubjectDetails
  const listItem = source('src/components/ContentListItem/index.tsx');
  assert.match(listItem, /prestigeLevel,\s*prestigeQualifiedCommenters,\s*sparkPoints,\s*sparkLevelMin,\s*sparkNextLevelAt,\s*userId: buildUserId/);
  assert.match(listItem, /prestigeLevel=\{prestigeLevel\}\s*prestigeQualifiedCommenters=\{prestigeQualifiedCommenters\}/);
  assert.match(source('src/components/ContentListItem/RootContent.tsx'), /prestigeLevel=\{prestigeLevel\}\s*prestigeQualifiedCommenters=\{prestigeQualifiedCommenters\}/);
  assert.match(source('src/components/ContentListItem/ContentDetails/index.tsx'), /<SubjectDetails[\s\S]{0,80}prestigeLevel=\{prestigeLevel\}/);
  // Profile Featured → FeaturedItemCard → SubjectPrestigeBadge
  assert.match(source('src/containers/Profile/Body/Home/Activities/FeaturedSubjects/index.tsx'), /<FeaturedItemCard\s+item=\{item\}\s*\/>/);
  assert.match(
    source('src/containers/Profile/Body/Home/Activities/FeaturedSubjects/FeaturedItemCard.tsx'),
    /Number\(mergedSubject\.prestigeLevel\) >= 1 \? \([\s\S]{0,140}<SubjectPrestigeBadge[\s\S]{0,160}level=\{mergedSubject\.prestigeLevel\}/
  );
  const discover = source('src/containers/Explore/Discover/index.tsx');
  assert.match(discover, /Number\(subject\.prestigeLevel\) >= 1 \? \([\s\S]{0,120}<SubjectPrestigeBadge\s*level=\{subject\.prestigeLevel\}/);
  const shelf = discover.slice(discover.indexOf('Hot Subjects</h2>'));
  assert.ok(shelf.indexOf('<SubjectPrestigeBadge') < shelf.indexOf('className={subjectTitleClass}'), 'badge sits in the subject header');
});

test('a grouped Spotlight card keeps the lead story inside the fixed panel', () => {
  const spotlight = source('src/containers/Home/Stories/Featured/Spotlight.tsx');
  const rowStart = spotlight.indexOf('<div className={leadRowClass}>');
  const storyLink = spotlight.indexOf('className={bodyLinkClass}', rowStart);
  const highlights = spotlight.indexOf('className={moreFromAppClass}');
  const meta = spotlight.indexOf('<div className={metaRowClass}>');
  const rowEnd = spotlight.lastIndexOf('</div>', meta);
  // lead and highlights share one row (beside each other on desktop,
  // stacked on phones); the meta row and rails stay outside it
  assert.ok(rowStart > 0 && rowStart < storyLink && storyLink < highlights && highlights < rowEnd && rowEnd < meta);
  const css = (name) => spotlight.match(new RegExp(`const ${name} = css\`([\\s\\S]*?)\`;`))[1];
  assert.match(css('leadRowClass'), /min-height: 0;[\s\S]*@media \(max-width: \$\{mobileMaxWidth\}\) \{\s*flex-direction: column;/);
  assert.match(css('moreFromAppClass'), /flex: 0 0 clamp\(15rem, 40%, 24rem\);/);
  // the artwork can never paint past the space the link gets
  assert.match(css('thumbWrapClass'), /\[data-has-app-highlights='true'\] & \{\s*--spotlight-thumb-h: 6\.4rem;\s*max-height: 100%;/);
  assert.match(css('bodyLinkClass'), /\[data-has-app-highlights='true'\] & \{\s*overflow: hidden;/);
  // desktop budget inside the 17rem panel: padding 2.3 + top bar 2.6 + two
  // gaps 1.7 + meta row (Helpful button) 2.4 leaves 8rem for the lead row,
  // which holds the 6.4rem thumbnail and a badge + two-line title (~6.2rem)
  const leadRowRem = 17 - (1.15 * 2) - 2.6 - 0.85 * 2 - 2.4;
  assert.ok(leadRowRem >= 6.4 && leadRowRem >= 1.9 + 0.35 + 1.55 * 1.28 * 2);
  assert.ok(leadRowRem >= 2 * 2.3 + 0.3, 'both highlight rows fit beside the lead');
  // the rails stay siblings of the content column
  assert.match(spotlight, /data-side="previous"[\s\S]*?<div\s+className=\{contentClass\}/);
});

test('a supermod reads level 7 whatever their AP tier; AP progress stays AP-based', () => {
  const level = permissions.getEffectiveUserLevel;
  assert.equal(level({ userType: 'supermod', sessionLevel: 3, apLevel: 3 }), 7);
  assert.equal(level({ userType: 'supermod', sessionLevel: 7, apLevel: 8 }), 7, 'exactly 7, like the API');
  assert.equal(level({ userType: 'headteacher', sessionLevel: 7, apLevel: 2 }), 7);
  assert.equal(level({ sessionLevel: 0, apLevel: 4 }), 4);
  assert.equal(level({}), 0);
  const hooks = source('src/helpers/hooks/index.tsx');
  assert.match(hooks, /apLevel: levelObj\.level,\s*level: getEffectiveUserLevel\(\{/);
  // ap and nextLevelAp still come from the AP tier table
  assert.match(hooks, /nextLevelAp: i === levels\.length - 1 \? null : levels\[i \+ 1\]\.ap/);
  const status = source('src/containers/Home/Achievements/UserLevelStatus.tsx');
  assert.match(status, /const \{ ap, level, nextLevelAp \} = useMyLevel\(\);/);
});
