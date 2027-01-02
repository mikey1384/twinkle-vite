import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getChatTriggerLine,
  getNextRunWatch
} from '../src/containers/Build/Editor/helpers/chatTriggerLine';

const quiet = {
  isOwner: true,
  hasApp: true,
  generating: false,
  waitingForAnswer: false,
  planToApprove: false,
  runFailed: false,
  unseenReply: false,
  branchWaitingToSend: false,
  hasDraft: false
};
const line = (changes = {}) => getChatTriggerLine({ ...quiet, ...changes });

test('The phone chat bar says the most pressing thing', () => {
  assert.deepEqual(line(), { line: 'What should we change?' });
  assert.deepEqual(line({ hasApp: false }), { line: 'What should we make?' });
  assert.equal(line({ hasDraft: true }).line, 'Finish your message');
  assert.equal(line({ generating: true, unseenReply: true }).working, true);
  assert.equal(
    line({ generating: true, waitingForAnswer: true }).line,
    'I have a question'
  );
  assert.equal(line({ generating: true, planToApprove: true }).working, true);
  assert.equal(line({ unseenReply: true, hasDraft: true }).attention, true);
  // A visitor can read the chat but is never asked to write or answer.
  assert.deepEqual(
    line({
      isOwner: false,
      waitingForAnswer: true,
      runFailed: true,
      unseenReply: true,
      planToApprove: true,
      branchWaitingToSend: true
    }),
    { line: 'See our chat' }
  );
});

test('Lumine wrote back when a run ends while the chat is closed', () => {
  const quietRun = { buildId: 7, generating: false, unseenReply: false };
  const closed = { buildId: 7, generating: false, chatOpen: false };
  // Nothing ran, so nothing is news. The same object back means no re-render.
  assert.equal(getNextRunWatch({ ...closed, watch: quietRun }), quietRun);

  // Started with the chat open, closed, then finished.
  const started = getNextRunWatch({
    ...closed,
    watch: quietRun,
    generating: true,
    chatOpen: true
  });
  const finished = getNextRunWatch({ ...closed, watch: started });
  assert.equal(finished.unseenReply, true);
  assert.equal(getNextRunWatch({ ...closed, watch: finished }), finished);

  // Opening the chat clears it, as does finishing with the chat open.
  const opened = getNextRunWatch({
    ...closed,
    watch: finished,
    chatOpen: true
  });
  assert.equal(opened.unseenReply, false);
  assert.equal(getNextRunWatch({ ...closed, watch: opened }), opened);
  assert.equal(
    getNextRunWatch({ ...closed, watch: started, chatOpen: true }).unseenReply,
    false
  );
  // Another project starts fresh.
  assert.equal(
    getNextRunWatch({ ...closed, watch: finished, buildId: 8 }).unseenReply,
    false
  );
});
