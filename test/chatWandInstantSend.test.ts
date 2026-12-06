import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  isChatOpenWandContext,
  openWandEmbedMarkdown,
  openWandModalCopy
} from '../src/helpers/sponsoredHelp';
import {
  buildChatWandFallbackAlert,
  sendChatOpenWandCard,
  type ChatSendFailureReason,
  type ChatSendResult
} from '../src/containers/Chat/Body/MessagesContainer/MessageInput/chatWandSend';

function readSource(relPath: string) {
  return readFileSync(new URL(`../${relPath}`, import.meta.url), 'utf8');
}

test('openWandModalCopy uses Send wand card for chat/dm and keeps Insert card for subject/comment', () => {
  for (const ctx of ['chat', 'dm'] as const) {
    assert.equal(isChatOpenWandContext(ctx), true);
    assert.deepEqual(openWandModalCopy(ctx), {
      title: 'Send a wand card',
      submitLabel: 'Send wand card',
      instantSend: true
    });
  }
  for (const ctx of ['subject', 'comment'] as const) {
    assert.equal(isChatOpenWandContext(ctx), false);
    assert.deepEqual(openWandModalCopy(ctx), {
      title: 'Add a wand card',
      submitLabel: 'Insert card',
      instantSend: false
    });
  }
  assert.equal(openWandModalCopy().submitLabel, 'Insert card');
});

test('sendChatOpenWandCard sends immediately with empty or pre-typed text and never falls back on success', async () => {
  const sentMessages: string[] = [];
  const fallbackDrafts: string[] = [];
  const fallbackAlerts: any[] = [];
  const originDrafts: string[] = [];

  const emptyResult = await sendChatOpenWandCard({
    existingText: '',
    openCardId: 13,
    isSameTarget: () => true,
    sendMessage: async (messageText) => {
      sentMessages.push(messageText);
      return { sent: true };
    },
    onFallbackDraft: (draft) => fallbackDrafts.push(draft),
    onFallbackAlert: (alert) => fallbackAlerts.push(alert),
    onSaveOriginDraft: (draft) => originDrafts.push(draft)
  });

  assert.equal(emptyResult.sent, true);
  assert.equal(emptyResult.messageText, openWandEmbedMarkdown(13));
  assert.deepEqual(sentMessages, [openWandEmbedMarkdown(13)]);

  const combinedResult = await sendChatOpenWandCard({
    existingText: 'Try this quiz!   ',
    openCardId: 42,
    isSameTarget: () => true,
    sendMessage: async (messageText) => {
      sentMessages.push(messageText);
      return { sent: true };
    },
    onFallbackDraft: (draft) => fallbackDrafts.push(draft),
    onFallbackAlert: (alert) => fallbackAlerts.push(alert),
    onSaveOriginDraft: (draft) => originDrafts.push(draft)
  });

  assert.equal(combinedResult.sent, true);
  assert.equal(
    combinedResult.messageText,
    `Try this quiz!\n\n${openWandEmbedMarkdown(42)}`
  );
  assert.equal(sentMessages.length, 2);
  assert.deepEqual(fallbackDrafts, []);
  assert.deepEqual(fallbackAlerts, []);
  assert.deepEqual(originDrafts, []);
});

test('sendChatOpenWandCard preserves the card in the input box and alerts on every failure reason', async () => {
  const reasons: ChatSendFailureReason[] = [
    'too_long',
    'disconnected',
    'loading',
    'cooling_down',
    'banned',
    'restricted',
    'error'
  ];

  for (const reason of reasons) {
    const fallbackDrafts: string[] = [];
    const fallbackAlerts: Array<{ title: string; content: string }> = [];
    const originDrafts: string[] = [];

    const outcome = await sendChatOpenWandCard({
      existingText: 'Look here',
      openCardId: 99,
      isSameTarget: () => true,
      sendMessage: async () =>
        ({
          sent: false,
          reason,
          errorMessage: reason === 'error' ? 'Network timeout.' : undefined
        }) as ChatSendResult,
      onFallbackDraft: (draft) => fallbackDrafts.push(draft),
      onFallbackAlert: (alert) => fallbackAlerts.push(alert),
      onSaveOriginDraft: (draft) => originDrafts.push(draft)
    });

    assert.equal(outcome.sent, false, reason);
    assert.deepEqual(
      fallbackDrafts,
      [`Look here\n\n${openWandEmbedMarkdown(99)}`],
      reason
    );
    assert.equal(fallbackAlerts.length, 1, reason);
    assert.ok(fallbackAlerts[0].title.length > 0, reason);
    assert.ok(fallbackAlerts[0].content.length > 0, reason);
    if (reason === 'banned' || reason === 'restricted') {
      assert.match(
        fallbackAlerts[0].content,
        /https:\/\/www\.twin-kle\.com\/wand\/99/,
        `${reason} alert must include direct card link when textarea may be hidden/disabled`
      );
    }
    assert.deepEqual(originDrafts, [], reason);
  }

  // Unexpected thrown error also falls back gracefully without losing the card.
  const thrownDrafts: string[] = [];
  const thrownAlerts: Array<{ title: string; content: string }> = [];
  const thrownOutcome = await sendChatOpenWandCard({
    existingText: '',
    openCardId: 77,
    isSameTarget: () => true,
    sendMessage: async () => {
      throw new Error('Socket dropped');
    },
    onFallbackDraft: (draft) => thrownDrafts.push(draft),
    onFallbackAlert: (alert) => thrownAlerts.push(alert),
    onSaveOriginDraft: () => assert.fail('should not save to origin draft')
  });

  assert.equal(thrownOutcome.sent, false);
  assert.deepEqual(thrownDrafts, [openWandEmbedMarkdown(77)]);
  assert.match(thrownAlerts[0].content, /Socket dropped/);
  assert.ok(
    buildChatWandFallbackAlert({ sent: false, reason: 'too_long' }, 77).title
      .length > 0
  );
  assert.match(
    buildChatWandFallbackAlert({ sent: false, reason: 'restricted' }, 77)
      .content,
    /https:\/\/www\.twin-kle\.com\/wand\/77/
  );
});

test('sendChatOpenWandCard never cross-posts or clobbers another channel if navigation happens mid-flight', async () => {
  // Switched before send starts: does not send, saves to origin draft.
  let sendCalled = false;
  const originDraftsBefore: string[] = [];
  const beforeResult = await sendChatOpenWandCard({
    existingText: 'Hello',
    openCardId: 5,
    isSameTarget: () => false,
    sendMessage: async () => {
      sendCalled = true;
      return { sent: true };
    },
    onFallbackDraft: () => assert.fail('must not clobber new channel input'),
    onFallbackAlert: () => assert.fail('must not alert on new channel'),
    onSaveOriginDraft: (draft) => originDraftsBefore.push(draft)
  });
  assert.equal(sendCalled, false);
  assert.equal(beforeResult.sent, false);
  assert.deepEqual(originDraftsBefore, [
    `Hello\n\n${openWandEmbedMarkdown(5)}`
  ]);

  // Switched while send was awaiting and failed: saves to origin draft only.
  let sameTarget = true;
  const originDraftsDuring: string[] = [];
  const duringResult = await sendChatOpenWandCard({
    existingText: '',
    openCardId: 6,
    isSameTarget: () => sameTarget,
    sendMessage: async () => {
      sameTarget = false;
      return { sent: false, reason: 'error', errorMessage: 'Failed' };
    },
    onFallbackDraft: () => assert.fail('must not clobber new channel input'),
    onFallbackAlert: () => assert.fail('must not alert on new channel'),
    onSaveOriginDraft: (draft) => originDraftsDuring.push(draft)
  });
  assert.equal(duringResult.sent, false);
  assert.deepEqual(originDraftsDuring, [openWandEmbedMarkdown(6)]);

  // Same composer (same channel/subchannel) but topic/tab shifted mid-flight:
  // refuse to auto-send to the wrong tab/topic, sync draft into composer, and
  // alert with direct link so the card isn't hidden or wiped on next keystroke.
  let topicSendCalled = false;
  const topicFallbackDrafts: string[] = [];
  const topicFallbackAlerts: Array<{ title: string; content: string }> = [];
  const topicShiftResult = await sendChatOpenWandCard({
    existingText: 'Topic draft',
    openCardId: 88,
    isSameTarget: () => false,
    isSameComposer: () => true,
    sendMessage: async () => {
      topicSendCalled = true;
      return { sent: true };
    },
    onFallbackDraft: (draft) => topicFallbackDrafts.push(draft),
    onFallbackAlert: (alert) => topicFallbackAlerts.push(alert),
    onSaveOriginDraft: () =>
      assert.fail('same-composer shift must update live composer draft')
  });
  assert.equal(topicSendCalled, false);
  assert.equal(topicShiftResult.sent, false);
  assert.deepEqual(topicFallbackDrafts, [
    `Topic draft\n\n${openWandEmbedMarkdown(88)}`
  ]);
  assert.equal(topicFallbackAlerts.length, 1);
  assert.match(
    topicFallbackAlerts[0].content,
    /https:\/\/www\.twin-kle\.com\/wand\/88/
  );
});

test('Chat MessageInput removes WandDraftPreview while Subjects/Comments keep it untouched', () => {
  const messageInput = readSource(
    'src/containers/Chat/Body/MessagesContainer/MessageInput/index.tsx'
  );
  assert.doesNotMatch(messageInput, /WandDraftPreview/);
  assert.match(messageInput, /sendChatOpenWandCard/);
  assert.match(
    messageInput,
    /onInserted=\{\(openCardId\) =>\s*handleWandCardInserted\(openCardId, wandModalOrigin\)\s*\}/
  );
  assert.match(messageInput, /onWandButtonClick=\{handleOpenWandModal\}/);
  // Canonical send handler keeps fresh reply/topic/tab closures even when inputText is unchanged.
  assert.match(messageInput, /onMessageSubmit,\s*onSetTextAreaHeight/);
  assert.match(messageInput, /selectedTab,\s*subchannelId,\s*topicId/);
  // Unmount, tab/topic, immutable origin snapshot, subchannel switch, and debounce-timer safety.
  assert.match(messageInput, /if \(!isMountedRef\.current \|\| isAIChannelRef\.current\) return false;/);
  assert.match(messageInput, /current\.selectedTab === originSelectedTab/);
  assert.match(messageInput, /currentTopicId === originTopicId/);
  assert.match(messageInput, /existingText: isSameComposer\(\) \? textRef\.current \|\| '' : originText/);
  assert.match(messageInput, /isMountedRef\.current = false;\s*clearTimeout\(timerRef2\.current\);/);
  assert.match(
    messageInput,
    /openWand\.closeModal\(\);\s*clearTimeout\(timerRef2\.current\);\s*onEnterComment\(\{\s*contentType: 'chat',\s*contentId: prevChannelId\.current,\s*targetKey: prevSubchannelId\.current,/
  );

  const inputForm = readSource('src/components/Forms/InputForm.tsx');
  assert.match(inputForm, /<WandDraftPreview\b/);

  const subjectInput = readSource(
    'src/containers/Home/TopMenu/InputPanel/InputModal/SubjectInput/index.tsx'
  );
  assert.match(subjectInput, /<WandDraftPreview\b/);

  const modal = readSource(
    'src/containers/Chat/Modals/SponsoredHelpModal.tsx'
  );
  assert.match(modal, /openWandModalCopy\(openContext\)/);
  assert.match(modal, /submitLockRef\.current/);
  assert.match(modal, /let handedOff = false;/);
  assert.match(modal, /if \(!handedOff\) \{\s*submitLockRef\.current = false;/);
  assert.match(modal, /showCloseButton=\{!dismissBlocked\}/);
  assert.match(modal, /closeOnBackdropClick=\{!dismissBlocked\}/);
  assert.match(modal, /closeOnEscape=\{!dismissBlocked\}/);
  // Hand off created openCardId even if modal unmounted mid-flight so MessageInput can save origin draft.
  assert.match(
    modal,
    /if \(result\?\.openCardId\) \{\s*handedOff = true;\s*await onInsertedRef\.current\?\.\(Number\(result\.openCardId\)\);/
  );
});
