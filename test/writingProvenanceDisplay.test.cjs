const { UsernameText } = require('./helpers/usernameText.cjs');
const { assert, test, compile, driver, find, nodes, css, source } = require('./helpers/chatDialogHarness.cjs');
const { renderToStaticMarkup } = require('react-dom/server');

const emotion = { css: () => 'metadata', keyframes: () => 'fade', cx: (...names) => names.filter(Boolean).join(' ') };
const colors = { Color: { darkerGray: () => '#333', logoBlue: () => '#418ceb' } };
const AiPolishedBadge = compile('src/components/AiPolishedBadge.tsx', {
  react: require('react'),
  '@emotion/css': emotion,
  '~/constants/css': colors
}).default;
const isPolishToggle = node => node.type === AiPolishedBadge && !!node.props.onToggle;
const isOriginalDraft = node => node.type === 'p';

function fixture(state = {}) {
  const ui = driver();
  const Badge = compile('src/components/WritingProvenanceBadge.tsx', {
    react: ui.hooks,
    '~/components/EditedBadge': compile('src/components/EditedBadge.tsx', {
      react: require('react'), '@emotion/css': emotion
    }),
    '~/contexts': { useContentContext: select => select({state}) },
    '~/components/AiPolishedBadge': { __esModule: true, default: AiPolishedBadge },
    '@emotion/css': emotion
  }).default;
  return (fields) => ui.render(() => Badge(fields));
}

test('the shared AI-polished badge renders the quiet Daily Reflection mark in both modes', () => {
  const still = renderToStaticMarkup(AiPolishedBadge({ className: 'extra' }));
  assert.match(still, /^<span data-polished="true" class="metadata extra">/);
  assert.match(still, /<span aria-hidden="true" class="metadata">✨<\/span>/);
  assert.match(still, /<span data-ai-polished-label="true" style="font-style:italic">AI-polished<\/span>/);
  assert.doesNotMatch(still, /button/);

  let toggles = 0, stopped = 0;
  const element = AiPolishedBadge({ expanded: true, controlsId: 'draft-1', onToggle: () => toggles++ });
  assert.equal(element.type, 'button');
  assert.equal(element.props.type, 'button');
  assert.equal(element.props['data-polished'], true);
  assert.equal(element.props['data-feed-card-interactive'], 'true');
  assert.equal(element.props['aria-expanded'], true);
  assert.equal(element.props['aria-controls'], 'draft-1');
  element.props.onClick({ stopPropagation() { stopped++; } });
  assert.deepEqual([toggles, stopped], [1, 1]);
  assert.match(renderToStaticMarkup(element), /✨<\/span><span data-ai-polished-label="true" style="font-style:italic">AI-polished/);
});

test('the shared badge keeps Daily Reflection styling and both surfaces reuse it', () => {
  const badgeSource = source('src/components/AiPolishedBadge.tsx');
  for (const rule of [
    'display: inline-flex;', 'align-items: center;', 'gap: 0.3rem;',
    'color: ${Color.darkerGray()};', 'font-size: 1.2rem;', 'line-height: 1.15;',
    'white-space: nowrap;', 'color: ${Color.logoBlue()};', 'background: transparent;',
    'border: 0;', 'padding: 0;', 'cursor: pointer;', '&:focus-visible {', 'text-decoration: underline;'
  ]) assert.ok(badgeSource.includes(rule), rule);
  const reflection = source('src/components/DailyReflectionMetaBadges/index.tsx');
  assert.match(reflection, /<AiPolishedBadge className="daily-reflection-meta-badges__refined" \/>/);
  assert.doesNotMatch(reflection, />AI-polished</);
  const provenance = source('src/components/WritingProvenanceBadge.tsx');
  assert.match(provenance, /import AiPolishedBadge from '~\/components\/AiPolishedBadge'/);
  assert.doesNotMatch(provenance, /✨ AI-polished/);
  // Metadata pills never restyle the quiet badge into a pill.
  assert.match(provenance, /> span:not\(\[data-polished\]\)/);
  assert.doesNotMatch(provenance, /> button/);
});

test('Daily Reflection cards render the shared badge with their stable class', () => {
  const leaf = () => null;
  const Meta = compile('src/components/DailyReflectionMetaBadges/index.tsx', {
    react: require('react'),
    '@emotion/css': emotion,
    '~/constants/css': { Color: { ...colors.Color, gold: () => '', orange: () => '' } },
    '~/components/EditedBadge': compile('src/components/EditedBadge.tsx', {
      react: require('react'), '@emotion/css': emotion
    }),
    '~/components/XPAndStreakDisplay': leaf,
    '~/components/AiPolishedBadge': { __esModule: true, default: AiPolishedBadge, aiPolishedBadgeClass: 'badge', aiPolishedIconClass: 'icon' }
  }).default;
  const refined = renderToStaticMarkup(Meta({ isRefined: true }));
  assert.match(refined, /daily-reflection-meta-badges--has-refined/);
  assert.match(refined, /<span data-polished="true" class="metadata daily-reflection-meta-badges__refined"><span aria-hidden="true" class="metadata">✨<\/span><span data-ai-polished-label="true" style="font-style:italic">AI-polished<\/span><\/span>/);
  const edited = renderToStaticMarkup(Meta({ isRefined: true, isEdited: true }));
  assert.match(edited, /class="metadata daily-reflection-meta-badges__edited">Edited/);
  assert.match(edited, /AI-polished/);
  const manual = renderToStaticMarkup(Meta({ isEdited: true }));
  assert.match(manual, /Edited/);
  assert.doesNotMatch(manual, /AI-polished/);
});

test('polish button separates the status prefix from the action label', () => {
  const ui = driver();
  const Tactile = ({ children }) => require('react').createElement('button', null, children);
  const { WritingPolishButton } = compile('src/components/WritingPolish.tsx', {
    react: ui.hooks,
    '@emotion/css': emotion,
    '~/contexts': { useAppContext: select => select({ requestHelpers: { polishWriting() {} } }) },
    '~/components/ContentActions': { TactileActionButton: Tactile }
  });
  const markup = writing => renderToStaticMarkup(WritingPolishButton({ writing }).props.children);
  const polished = markup({ polished: true, revert() {} });
  assert.match(polished, /<span data-polish-status="true">AI-polished · <\/span><span data-polish-action="true">Revert<\/span>/);
  assert.doesNotMatch(polished, /data-polish-label/);
  const idle = markup({ polished: false, canPolish: true, polish() {} });
  assert.match(idle, /<span data-polish-label="true">Polish<\/span>/);
  assert.doesNotMatch(idle, /data-polish-status/);

  // a sentence added after the polish: Polish is back, with Undo beside it
  const again = renderToStaticMarkup(WritingPolishButton({
    writing: { polished: true, changedSincePolish: true, canPolish: true, polish() {}, revert() {} }
  }));
  assert.match(again, /data-polish-label="true">Polish<.*<span>Undo<\/span>/);
  assert.doesNotMatch(again, /data-polish-status/);
});

test('comment composer toolbar wraps instead of clipping Submit and narrows polish copy', () => {
  const form = source('src/components/Forms/InputForm.tsx');
  const block = name => {
    const match = form.match(new RegExp(`const ${name} = css\`([\\s\\S]*?)\`;`));
    assert.ok(match, name);
    return match[1];
  };
  assert.match(block('toolbarInnerClass'), /overflow: hidden;/);
  const row = block('toolbarRowClass');
  assert.match(row, /flex-wrap: wrap;/);
  assert.doesNotMatch(row, /flex-wrap: nowrap;/);
  const tools = block('sideToolsClass');
  for (const rule of [/flex: 0 1 auto;/, /flex-wrap: wrap;/, /min-width: 0;/]) assert.match(tools, rule);
  assert.doesNotMatch(tools, /flex-shrink: 0;/);
  const submit = block('submitGroupClass');
  assert.match(submit, /flex-shrink: 0;/);
  assert.match(submit, /margin-left: auto;/);
  assert.match(form, /@container composer \(max-width: 440px\) \{\s*\[data-polish-status\] \{ display: none; \}\s*\}/);
  assert.match(form, /@container composer \(max-width: 320px\) \{\s*&\[data-has-attachment='false'\] \[data-input-toolbar-tools\] ~ button \[data-polish-label\] \{ display: none; \}/);
  assert.match(form, /@media \(width > 1512px\) \{\s*@container composer \(max-width: 44rem\) \{\s*\[data-polish-status\] \{ display: none; \}\s*\}/);
  assert.match(form, /@container composer \(max-width: 32rem\) \{\s*&\[data-has-attachment='false'\] \[data-input-toolbar-tools\] ~ button \[data-polish-label\] \{ display: none; \}/);
  const prompt = source('src/containers/MissionPage/SystemPromptShared/SharedPromptCard.tsx');
  // Polish sits inside the comment field, whose own width decides what it shows.
  assert.match(prompt, /container-type: inline-size;/);
  assert.match(prompt, /@container \(max-width: 44rem\) \{/);
  assert.match(prompt, /\[data-polish-status\] \{\s*display: none;/);
});

test('only substantial active typing displays a duration on original writing', () => {
  const render = fixture();
  assert.equal(render({}), null);
  assert.equal(render({ typingDurationSec: 4, isAiPolished: 0, isCopyPasted: 0 }), null);
  assert.match(renderToStaticMarkup(render({ typingDurationSec: 28 })), /Typed in 28s/);
  assert.match(renderToStaticMarkup(render({ typingDurationSec: 102 })), /Typed in 1m 42s/);
  const pasted = renderToStaticMarkup(render({ typingDurationSec: 102, isCopyPasted: 1 }));
  assert.match(pasted, /Pasted/);
  assert.doesNotMatch(pasted, /Typed in/);
});

test('polish disclosure toggles the original draft as plain text', () => {
  const render = fixture();
  const fields = { isAiPolished: true, isCopyPasted: true, originalContent: '<b>첫 번째 초안</b>' };
  for (const expanded of [false, true, false]) {
    const tree = render(fields);
    const toggle = find(tree, isPolishToggle);
    const draft = find(tree, isOriginalDraft);
    assert.equal(toggle.props.expanded, expanded);
    assert.equal(toggle.props.controlsId, draft.props.id);
    assert.equal(draft.props.hidden, !expanded);
    const markup = renderToStaticMarkup(tree);
    assert.match(markup, /&lt;b&gt;첫 번째 초안&lt;\/b&gt;/);
    assert.match(markup, new RegExp(`<button type="button" data-polished="true" data-feed-card-interactive="true" aria-expanded="${expanded}" aria-controls="${draft.props.id}"`));
    toggle.props.onToggle();
  }
  const still = render({ isAiPolished: true });
  assert.equal(nodes(still, isPolishToggle).length, 0);
  assert.equal(nodes(still, node => node.type === AiPolishedBadge).length, 1);
  assert.doesNotMatch(renderToStaticMarkup(still), /<button/);
});

test('a draft removal closes an expanded badge even on an older subject card', () => {
  const state = {};
  const render = fixture(state);
  const fields = { contentType: 'subject', contentId: 11, isAiPolished: true, originalContent: 'remove this' };
  find(render(fields), isPolishToggle).props.onToggle();
  assert.equal(find(render(fields), isOriginalDraft).props.hidden, false);
  state.subject11 = {originalContent: null};
  const updated = renderToStaticMarkup(render(fields));
  assert.match(updated, /AI-polished/);
  assert.doesNotMatch(updated, /Original draft|remove this|button/);
});

test('editing a comment patches its canonical entry and each embedded copy', () => {
  const original = {id: 7, content: 'old', originalContent: 'removed draft'};
  let state = {
    video7: {contentType:'video',contentId:7,content:'video',comments:[original],
      targetObj:{comment:original},subjects:[{id:9,comments:[{id:8,replies:[original]}]}]}
  };
  const live = {getLiveObservedAt: () => 9};
  const reduce = compile('src/contexts/Content/reducer.ts', {
    '~/helpers/recommendationAuthorResponses': {},
    '~/constants/defaultValues': {defaultContentState:{comments:[],subjects:[]}},
    uuid:{}, './idListHelpers':{}, './commentCounts':{}, '~/helpers/liveComments':live,
    '~/helpers/contentPageSeed':{}, './spoilerState':{}
  }).default;
  const actions = compile('src/contexts/Content/actions.ts', {
    '~/helpers/liveComments':live,'~/helpers/rewardLevelRevision':{},
    '~/helpers/contentPermissions':{}
  }).default(action => { state=reduce(state,action); });
  actions.onEditComment({commentId:7,data:{content:'new',originalContent:null,editedAt:123,isAiPolished:1}});
  assert.equal(state.comment7.editedAt, 123);
  assert.equal(state.comment7.isAiPolished, 1);
  const video = state.video7;
  for (const copy of [state.comment7,video.comments[0],video.targetObj.comment,video.subjects[0].comments[0].replies[0]]) {
    assert.equal(copy.originalContent,null);
    assert.equal(copy.content,'new');
  }
  assert.equal(state.comment7.liveObservedAt,9);
  assert.equal(video.content,'video');
});

test('recommendation notifications show the stored award above the target and note', () => {
  const ui = driver();
  const leaf = () => null;
  const RewardItem = compile('src/components/Notification/MainFeeds/RewardItem/index.tsx', {
    react: ui.hooks,
    '~/helpers/timeStampHelpers': { timeSince: () => 'just now' },
    '../../Styles': { notiFeedListItem: '' },
    './RewardText': leaf,
    '~/components/Texts/UsernameText': UsernameText,
    './RewardRecommendationResponse': leaf,
    '~/components/Icon': leaf,
    '~/components/SubjectPrestigeBadge': leaf,
    '~/helpers/profileGalleryPicture': {},
    '~/components/ContentLink': leaf,
    '@emotion/css': { css },
    '~/constants/css': { Color: { darkerGray: () => '#333' } },
    '~/helpers/stringHelpers': { addCommasToNumber: n => n.toLocaleString('en-US') },
    '../../notificationLabels': { getNotificationContentTypeLabel: () => 'subject' },
    'react-router-dom': { Link: leaf },
    '~/helpers/rewardRoyalties': compile('src/helpers/rewardRoyalties.ts', {})
  }).default;
  const render = xpAwarded => renderToStaticMarkup(RewardItem({
    reward: { source: 'recommendation', contentType: 'subject', contentId: 4, reason: 'Thoughtful note', xpAwarded }
  }));
  assert.match(render(50000), /\+50,000 XP[\s\S]*recommended your[\s\S]*Thoughtful note/);
  assert.doesNotMatch(render(0), /\+[^<]+ XP/);
});

test('subject edits survive older hydration and a later request can refresh the subject', () => {
  let state = {};
  let now = 20;
  const live = { getLiveObservedAt: () => now };
  const reduce = compile('src/contexts/Content/reducer.ts', {
    '~/helpers/recommendationAuthorResponses': {},
    '~/constants/defaultValues': { defaultContentState: {} },
    uuid: {}, './idListHelpers': {}, './commentCounts': {}, '~/helpers/liveComments': live,
    '~/helpers/contentPageSeed': {}, './spoilerState': {}
  }).default;
  const actions = compile('src/contexts/Content/actions.ts', {
    '~/helpers/liveComments': live,
    '~/helpers/rewardLevelRevision': { reconcileHydratedRewardLevels: ({ data }) => data },
    '~/helpers/contentPermissions': {}
  }).default(action => { state = reduce(state, action); });
  const target = { contentType: 'subject', contentId: 7 };
  const old = { title: 'old', description: 'old', content: 'old', isAiPolished: true, originalContent: 'removed' };
  const edited = { title: 'new', description: '', content: 'new', isAiPolished: false, originalContent: null };

  actions.onEditContent({ ...target, data: { originalContent: null } });
  actions.onInitContent({ ...target, ...old, requestStartedAt: 10 });
  assert.equal(state.subject7.originalContent, null);
  assert.equal(state.subject7.title, 'old');

  now = 30;
  actions.onEditSubject({ subjectId: 7, editedSubject: edited });
  for (const requestStartedAt of [25, undefined]) {
    actions.onInitContent({ ...target, ...old, viewCount: 9, requestStartedAt });
    for (const [field, value] of Object.entries(edited)) assert.equal(state.subject7[field], value);
    assert.equal(state.subject7.liveObservedAt, 30);
    assert.equal(state.subject7.viewCount, 9);
  }
  actions.onInitContent({ ...target, title: 'later', requestStartedAt: 40 });
  assert.equal(state.subject7.title, 'later');
  assert.equal(state.subject7.liveObservedAt, 40);
});

test('only confirmed edits display Edited, alone or beside the original writing history', () => {
  const render = fixture();
  assert.equal(render({ editedAt: 0 }), null);
  assert.equal(render({ editedAt: null }), null);
  assert.match(renderToStaticMarkup(render({ editedAt: 1700 })), />Edited</);
  const html = renderToStaticMarkup(render({ editedAt: 1700, typingDurationSec: 82, isAiPolished: 1 }));
  assert.match(html, /Typed in 1m 22s.*AI-polished.*Edited/);
});
