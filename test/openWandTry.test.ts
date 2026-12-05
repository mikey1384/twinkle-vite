import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openWandTryState } from '../src/helpers/sponsoredHelp';

// The author's "Try it myself" on their own open wand card: what the card
// shows comes only from the server's `mine` (the author's latest try).
const mine = (status: string, assistantPathId = 123) => ({ requestId: 9, status, paidBy: 'self' as const, assistantPathId });

test('try: no try yet shows nothing (Try it myself is decided by canTry)', () => {
  assert.equal(openWandTryState(null), null);
  assert.equal(openWandTryState(undefined), null);
});

test('try: a try that is going opens the author’s chat', () => {
  for (const status of ['sent', 'planning', 'asking', 'awaiting_confirm', 'running']) {
    assert.deepEqual(openWandTryState(mine(status)), { active: true, status, assistantPathId: 123 });
  }
});

test('try: one whose start never got going (no chat yet) lets Try it myself resume it', () => {
  assert.equal(openWandTryState(mine('sent', 0)), null);
});

test('try: a finished try says so; one that ended without help shows nothing', () => {
  assert.deepEqual(openWandTryState(mine('completed')), { active: false, status: 'completed', assistantPathId: 123 });
  for (const status of ['declined', 'expired', 'failed', 'cancelled']) assert.equal(openWandTryState(mine(status)), null);
});

test('try: the author’s own try reads as theirs on the chat card, never as a sponsor’s', async () => {
  const { sponsoredHelpStatusLine } = await import('../src/helpers/sponsoredHelp');
  const own = {
    id: 9, persona: 'zero' as const, task: 'Quiz me', energyPercent: 5, status: 'awaiting_confirm' as const,
    senderId: 5, senderUsername: 'mikey', recipientId: 5, recipientUsername: 'mikey', createdAt: 0, expiresAt: 0,
    openCardId: 3, paidBy: 'self' as const, ownOpenCard: true
  };
  const me = { isSender: true, isRecipient: true, variant: 'assistant' as const };
  assert.equal(sponsoredHelpStatusLine(own, me), 'Waiting for your OK');
  assert.equal(sponsoredHelpStatusLine({ ...own, status: 'sent' }, me), 'Ready when you are');
  assert.equal(sponsoredHelpStatusLine({ ...own, status: 'declined' }, me), 'You said no thanks');
  // a real sponsor still sees the sponsor's lines
  assert.equal(sponsoredHelpStatusLine({ ...own, recipientId: 6, recipientUsername: 'lily' }, { isSender: true, isRecipient: false, variant: 'dm' }), 'lily is deciding');
});
