import assert from 'node:assert/strict';
import test from 'node:test';
import { finishedLumineRepliesKey } from '../src/components/Build/ProjectChannel/lumineReplyHelpers';
import {
  teamChatPanelIsShown,
  trackTeamChatPanel
} from '../src/helpers/watchedTeamChats';

const panel = (shown: boolean) =>
  ({ getClientRects: () => (shown ? [{}] : []) }) as unknown as HTMLElement;

test('a team chat counts as watched only while one of its panels is on screen', () => {
  assert.equal(teamChatPanelIsShown(7), false);
  const closeFolded = trackTeamChatPanel(7, panel(false));
  assert.equal(teamChatPanelIsShown(7), false);
  const closeShown = trackTeamChatPanel(7, panel(true));
  assert.equal(teamChatPanelIsShown(7), true);
  assert.equal(teamChatPanelIsShown(8), false);
  closeShown();
  assert.equal(teamChatPanelIsShown(7), false);
  closeFolded();
  assert.equal(teamChatPanelIsShown(7), false);
});

test('only a finished Lumine reply changes what the owner has yet to see', () => {
  const row = (id: number, kind: string, proposalStatus: string) =>
    ({ id, meta: { kind, proposalStatus } }) as any;
  const mate = { id: 3, meta: null } as any;
  const done = row(1, 'lumine_reply', 'none');
  const seen = finishedLumineRepliesKey([done]);
  assert.equal(
    finishedLumineRepliesKey([done, row(2, 'cli_reply', 'building'), mate]),
    seen
  );
  assert.notEqual(
    finishedLumineRepliesKey([done, row(2, 'cli_reply', 'failed'), mate]),
    seen
  );
  assert.notEqual(
    finishedLumineRepliesKey([row(1, 'lumine_proposal', 'proposed')]),
    finishedLumineRepliesKey([row(1, 'lumine_proposal', 'preview_ready')]),
    'a proposal built in place'
  );
  assert.equal(finishedLumineRepliesKey([mate]), '');
});
