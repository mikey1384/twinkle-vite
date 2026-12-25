import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  getComposerActionCount,
  getComposerLayout
} from '../src/containers/Chat/Body/MessagesContainer/MessageInput/composerLayout';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

function readSource(relPath: string) {
  return readFileSync(path.join(repoRoot, relPath), 'utf8');
}

const baseInput = {
  aiInputDisabled: false,
  hasWordleButton: false,
  isAIChannel: false,
  isRightButtonsShown: true,
  isTradeButtonShown: false,
  isTwoPeopleChannel: false,
  legacyTopicButtonShown: false,
  showStopButton: false,
  topicId: 0
};

test('mobile composer stacks for DM and General channels with 3+ actions', () => {
  const dmAll = getComposerActionCount({
    ...baseInput,
    isTwoPeopleChannel: true,
    isTradeButtonShown: true
  });
  assert.equal(dmAll, 5);
  assert.equal(getComposerLayout(dmAll), 'stacked');

  const dmTopicTab = getComposerActionCount({
    ...baseInput,
    isTwoPeopleChannel: true,
    isTradeButtonShown: false
  });
  assert.equal(dmTopicTab, 4);
  assert.equal(getComposerLayout(dmTopicTab), 'stacked');

  const generalWithTopic = getComposerActionCount({
    ...baseInput,
    hasWordleButton: true,
    legacyTopicButtonShown: true,
    topicId: 42
  });
  assert.equal(generalWithTopic, 4);
  assert.equal(getComposerLayout(generalWithTopic), 'stacked');

  const generalNoTopic = getComposerActionCount({
    ...baseInput,
    hasWordleButton: true
  });
  assert.equal(generalNoTopic, 3);
  assert.equal(getComposerLayout(generalNoTopic), 'stacked');

  const generalSubchannelWithTopic = getComposerActionCount({
    ...baseInput,
    legacyTopicButtonShown: true,
    topicId: 99
  });
  assert.equal(generalSubchannelWithTopic, 3);
  assert.equal(getComposerLayout(generalSubchannelWithTopic), 'stacked');

  const groupChatWithWand = getComposerActionCount({
    ...baseInput,
    hasWandButton: true
  });
  assert.equal(groupChatWithWand, 3);
  assert.equal(getComposerLayout(groupChatWithWand), 'stacked');

  const dmAllWithWand = getComposerActionCount({
    ...baseInput,
    isTwoPeopleChannel: true,
    isTradeButtonShown: true,
    hasWandButton: true
  });
  assert.equal(dmAllWithWand, 6);
  assert.equal(getComposerLayout(dmAllWithWand), 'stacked');
});

test('Lumine team chats leave out the video and Wand buttons', () => {
  const member = getComposerActionCount({ ...baseInput, hasVideoButton: false });
  assert.equal(member, 1); // Upload only
  assert.equal(getComposerLayout(member), 'inline');

  // The wide Ask Lumine switch still gets its own row on mobile.
  const owner = getComposerActionCount({
    ...baseInput,
    hasVideoButton: false,
    hasAskLumineToggle: true
  });
  assert.equal(owner, 2);
  assert.equal(getComposerLayout(owner, true), 'stacked');

  const root = 'src/containers/Chat/Body/MessagesContainer/';
  assert.match(
    readSource(`${root}index.tsx`),
    /videoAndWandHidden:\s*getLumineChatKind\(currentChannel\) === 'team' \|\|\s*\(Number\(selectedChannelId\) > 0 && !currentChannel\.id\)/
  );
  const input = readSource(`${root}MessageInput/index.tsx`);
  assert.match(input, /disabled: isAIChannel \|\| videoAndWandHidden/);
  assert.match(input, /videoButtonShown=\{!videoAndWandHidden\}/);
  assert.match(input, /hasVideoButton: !videoAndWandHidden/);
  assert.match(input, /askLumineToggleShown && isRightButtonsShown\s*\),/);
  assert.match(input, /isAIChannel,\s*videoAndWandHidden,\s*isRightButtonsShown,/);
  for (const file of ['index.tsx', 'DefaultButtons.tsx']) {
    assert.match(
      readSource(`${root}MessageInput/RightButtons/${file}`),
      /videoButtonShown=\{videoButtonShown\}/
    );
  }
  assert.match(
    readSource(`${root}MessageInput/RightButtons/AddButtons.tsx`),
    /!isAIChannel && videoButtonShown && \(/
  );
});

test('mobile composer stays inline for Group, AI, and restricted/read-only channels', () => {
  const groupChat = getComposerActionCount({ ...baseInput });
  assert.equal(groupChat, 2);
  assert.equal(getComposerLayout(groupChat), 'inline');

  const aiIdle = getComposerActionCount({
    ...baseInput,
    isAIChannel: true,
    isTwoPeopleChannel: true,
    hasWandButton: true
  });
  assert.equal(aiIdle, 1);
  assert.equal(getComposerLayout(aiIdle), 'inline');

  const aiStreaming = getComposerActionCount({
    ...baseInput,
    isAIChannel: true,
    isTwoPeopleChannel: true,
    showStopButton: true
  });
  assert.equal(aiStreaming, 0);
  assert.equal(getComposerLayout(aiStreaming), 'inline');

  const aiDisabled = getComposerActionCount({
    ...baseInput,
    isAIChannel: true,
    aiInputDisabled: true
  });
  assert.equal(aiDisabled, 0);
  assert.equal(getComposerLayout(aiDisabled), 'inline');

  const dmTopicReadOnly = getComposerActionCount({
    ...baseInput,
    isTwoPeopleChannel: true,
    isRightButtonsShown: false
  });
  assert.equal(dmTopicReadOnly, 2);
  assert.equal(getComposerLayout(dmTopicReadOnly), 'inline');

  const ownerOnlyNonOwner = getComposerActionCount({
    ...baseInput,
    isRightButtonsShown: false
  });
  assert.equal(ownerOnlyNonOwner, 0);
  assert.equal(getComposerLayout(ownerOnlyNonOwner), 'inline');
});

test('stacked composer CSS is mobile-only, gradient-free, preserves reduced-motion glow & desktop hover', () => {
  const styles = readSource(
    'src/containers/Chat/Body/MessagesContainer/MessageInput/composerStyles.ts'
  );
  assert.match(styles, /@media \(max-width: \$\{mobileMaxWidth\}\)/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.match(styles, /&&&:hover/);
  assert.match(styles, /:not\(\.\$\{composerGlowButtonClass\}\)/);
  assert.match(styles, /@media \(max-width: 340px\)/);
  assert.doesNotMatch(styles, /gradient\(/i);
  assert.doesNotMatch(styles, /overflow-y:\s*auto\s*!important/);

  const rowBlock = styles.slice(
    styles.indexOf('export const composerRowClass'),
    styles.indexOf('export const composerGlowDotClass')
  );
  const mediaIndex = rowBlock.indexOf('@media (max-width:');
  const stackedIndex = rowBlock.indexOf("data-composer-layout='stacked'");
  assert.ok(mediaIndex > 0 && stackedIndex > mediaIndex);

  const inputArea = readSource(
    'src/containers/Chat/Body/MessagesContainer/MessageInput/InputArea.tsx'
  );
  assert.match(inputArea, /maxRows=\{maxRows\}/);

  const messageInput = readSource(
    'src/containers/Chat/Body/MessagesContainer/MessageInput/index.tsx'
  );
  assert.match(messageInput, /window\.matchMedia\(`\(max-width: \$\{mobileMaxWidth\}\)`\)/);
  assert.match(messageInput, /maxRows=\{isNarrowViewport \? 4 : 20\}/);
});

test('mobile conversation panel coordinates composer height via flex column', () => {
  const body = readSource('src/containers/Chat/Body/index.tsx');
  const content = readSource(
    'src/containers/Chat/Body/MessagesContainer/Content.tsx'
  );
  const containers = readSource('src/containers/Chat/containers.ts');

  assert.match(body, /display: flex; flex-direction: column;/);
  assert.match(content, /flex: 1 1 0;\s*min-height: 0;\s*height: auto !important;/);
  assert.match(containers, /flex: 0 0 auto;/);
});
