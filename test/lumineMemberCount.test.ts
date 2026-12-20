import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  getChatInfoMemberSummary,
  getProjectChannelDisplayedMemberCount,
  hasPinnedLumineMember,
  shouldShowPinnedLumineMember
} from '../src/helpers/projectChannelMemberCount';

const GENERAL_CHAT_ID = 2;
const viteRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

test('unavailable helper remains on the roster without inflating Online', () => {
  const summary = getChatInfoMemberSummary({
    channelId: 901,
    generalChatId: GENERAL_CHAT_ID,
    isTwoPeople: false,
    humanOnlineCount: 3,
    humanTotalCount: 29,
    projectChannel: { buildId: 42 },
    lumineOnline: false
  });
  assert.equal(summary.includesPinnedLumine, true);
  assert.equal(summary.membersText, '3/30 Online');
});

test('project channel small group counts pinned Lumine in both online and total counts', () => {
  // Alzebra Studio screenshot case: mikey (online) + OverClassified (online/busy) + Lumine (Studio AI)
  const allOnline = getChatInfoMemberSummary({
    channelId: 901,
    generalChatId: GENERAL_CHAT_ID,
    isTwoPeople: false,
    humanOnlineCount: 2,
    humanTotalCount: 2,
    projectChannel: { buildId: 42 }
  });
  assert.equal(allOnline.includesPinnedLumine, true);
  assert.equal(allOnline.onlineCount, 3);
  assert.equal(allOnline.totalCount, 3);
  assert.equal(allOnline.showMembersLabel, true);
  assert.equal(allOnline.isMutedOnlineState, false);
  assert.equal(allOnline.membersText, '3/3 Online');

  // OverClassified offline: mikey (online) + Lumine (online) out of 3 total
  const oneHumanOffline = getChatInfoMemberSummary({
    channelId: 901,
    generalChatId: GENERAL_CHAT_ID,
    isTwoPeople: false,
    humanOnlineCount: 1,
    humanTotalCount: 2,
    projectChannel: { buildId: 42 }
  });
  assert.equal(oneHumanOffline.onlineCount, 2);
  assert.equal(oneHumanOffline.totalCount, 3);
  assert.equal(oneHumanOffline.showMembersLabel, true);
  assert.equal(oneHumanOffline.isMutedOnlineState, false);
  assert.equal(oneHumanOffline.membersText, '2/3 Online');

  // Solo founder + Lumine: 2/2 Online
  const soloFounder = getChatInfoMemberSummary({
    channelId: 901,
    generalChatId: GENERAL_CHAT_ID,
    isTwoPeople: false,
    humanOnlineCount: 1,
    humanTotalCount: 1,
    projectChannel: { buildId: 42 }
  });
  assert.equal(soloFounder.onlineCount, 2);
  assert.equal(soloFounder.totalCount, 2);
  assert.equal(soloFounder.showMembersLabel, true);
  assert.equal(soloFounder.isMutedOnlineState, false);
  assert.equal(soloFounder.membersText, '2/2 Online');
});

test('project channel large group counts Lumine in N members and X/Y Online, and avoids /1 while loading', () => {
  // Large group (29 humans + Lumine = 30), viewer + Lumine online -> 2/30 Online
  const largeOnline = getChatInfoMemberSummary({
    channelId: 902,
    generalChatId: GENERAL_CHAT_ID,
    isTwoPeople: false,
    humanOnlineCount: 1,
    humanTotalCount: 29,
    projectChannel: { buildId: 77 }
  });
  assert.equal(largeOnline.onlineCount, 2);
  assert.equal(largeOnline.totalCount, 30);
  assert.equal(largeOnline.showMembersLabel, true);
  assert.equal(largeOnline.membersText, '2/30 Online');

  // Fallback "N members" branch (when onlineCount === 1) still includes Lumine
  const largeMembersFallback = getChatInfoMemberSummary({
    channelId: 902,
    generalChatId: GENERAL_CHAT_ID,
    isTwoPeople: false,
    humanOnlineCount: 0,
    humanTotalCount: 29,
    projectChannel: { buildId: 77 }
  });
  assert.equal(largeMembersFallback.onlineCount, 1);
  assert.equal(largeMembersFallback.totalCount, 30);
  assert.equal(largeMembersFallback.showMembersLabel, true);
  assert.equal(largeMembersFallback.isMutedOnlineState, true);
  assert.equal(largeMembersFallback.membersText, '30 members');

  // ProjectStrip header total count for large and small linked channels
  assert.equal(getProjectChannelDisplayedMemberCount(29, { buildId: 77 }), 30);
  assert.equal(getProjectChannelDisplayedMemberCount(2, { buildId: 42 }), 3);
  assert.equal(getProjectChannelDisplayedMemberCount(1, { buildId: 42 }), 2);

  // Roster not yet hydrated (allMemberIds empty): omit /total rather than showing 2/1 Online
  const loadingRoster = getChatInfoMemberSummary({
    channelId: 902,
    generalChatId: GENERAL_CHAT_ID,
    isTwoPeople: false,
    humanOnlineCount: 1,
    humanTotalCount: 0,
    projectChannel: { buildId: 77 }
  });
  assert.equal(loadingRoster.onlineCount, 2);
  assert.equal(loadingRoster.totalCount, 0);
  assert.equal(loadingRoster.membersText, '2 Online');
});

test('regular groups, DMs, AI chats, General chat, and unlinked channels remain untouched (+0)', () => {
  // Regular group: 2/2 online
  const regularOnline = getChatInfoMemberSummary({
    channelId: 500,
    generalChatId: GENERAL_CHAT_ID,
    isTwoPeople: false,
    humanOnlineCount: 2,
    humanTotalCount: 2,
    projectChannel: null
  });
  assert.equal(regularOnline.includesPinnedLumine, false);
  assert.equal(regularOnline.onlineCount, 2);
  assert.equal(regularOnline.totalCount, 2);
  assert.equal(regularOnline.membersText, '2/2 Online');

  // Regular group: 1 online out of 2 -> "2 members" (muted color)
  const regularMuted = getChatInfoMemberSummary({
    channelId: 500,
    generalChatId: GENERAL_CHAT_ID,
    isTwoPeople: false,
    humanOnlineCount: 1,
    humanTotalCount: 2,
    projectChannel: null
  });
  assert.equal(regularMuted.showMembersLabel, true);
  assert.equal(regularMuted.isMutedOnlineState, true);
  assert.equal(regularMuted.membersText, '2 members');

  // Regular solo group: hidden label
  const regularSolo = getChatInfoMemberSummary({
    channelId: 500,
    generalChatId: GENERAL_CHAT_ID,
    isTwoPeople: false,
    humanOnlineCount: 1,
    humanTotalCount: 1,
    projectChannel: null
  });
  assert.equal(regularSolo.showMembersLabel, false);
  assert.equal(regularSolo.membersText, '');

  // Regular large group: 29 members, 1 online -> "29 members"
  const regularLarge = getChatInfoMemberSummary({
    channelId: 501,
    generalChatId: GENERAL_CHAT_ID,
    isTwoPeople: false,
    humanOnlineCount: 1,
    humanTotalCount: 29,
    projectChannel: { buildId: 0 }
  });
  assert.equal(regularLarge.includesPinnedLumine, false);
  assert.equal(regularLarge.membersText, '29 members');

  // DM (twoPeople): never shows member label or pinned Lumine
  const dm = getChatInfoMemberSummary({
    channelId: 600,
    generalChatId: GENERAL_CHAT_ID,
    isTwoPeople: true,
    humanOnlineCount: 2,
    humanTotalCount: 2,
    projectChannel: { buildId: 42 }
  });
  assert.equal(dm.includesPinnedLumine, false);
  assert.equal(dm.showMembersLabel, false);
  assert.equal(dm.membersText, '');

  // Zero / Ciel AI chat: never pins Lumine
  assert.equal(
    shouldShowPinnedLumineMember({
      projectChannel: { buildId: 42 },
      isTwoPeople: false,
      isAIChat: true,
      channelId: 700,
      generalChatId: GENERAL_CHAT_ID
    }),
    false
  );

  // General chat: never pins Lumine, no /total
  const general = getChatInfoMemberSummary({
    channelId: GENERAL_CHAT_ID,
    generalChatId: GENERAL_CHAT_ID,
    isTwoPeople: false,
    humanOnlineCount: 5,
    humanTotalCount: 0,
    projectChannel: { buildId: 42 }
  });
  assert.equal(general.includesPinnedLumine, false);
  assert.equal(general.membersText, '5 Online');

  // Unlinked ProjectStrip / eligible group count stays +0
  assert.equal(hasPinnedLumineMember(null), false);
  assert.equal(hasPinnedLumineMember({ buildId: 0 }), false);
  assert.equal(getProjectChannelDisplayedMemberCount(29, null), 29);
  assert.equal(getProjectChannelDisplayedMemberCount(2, { buildId: 0 }), 2);
});

test('ChatInfo, Members, and ProjectStrip share the same pinned-Lumine helper', () => {
  const chatInfoSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/RightMenu/ChatInfo/index.tsx'),
    'utf8'
  );
  const membersSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Chat/RightMenu/ChatInfo/Members/index.tsx'
    ),
    'utf8'
  );
  const stripSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ProjectStrip.tsx'),
    'utf8'
  );

  assert.match(chatInfoSrc, /helpers\/projectChannelMemberCount/);
  assert.match(chatInfoSrc, /getChatInfoMemberSummary\(/);
  assert.match(chatInfoSrc, /memberSummary\.isMutedOnlineState/);

  assert.match(membersSrc, /helpers\/projectChannelMemberCount/);
  assert.match(membersSrc, /shouldShowPinnedLumineMember\(/);

  assert.match(stripSrc, /helpers\/projectChannelMemberCount/);
  assert.match(stripSrc, /getProjectChannelDisplayedMemberCount\(/);
});
