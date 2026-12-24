import assert from 'node:assert/strict';
import test from 'node:test';
import { determineSelectedChatTab } from '../src/contexts/Chat/helpers';
import {
  getLumineChatKind,
  getLumineListCursor,
  groupLumineChannels,
  lumineTabHasUnread
} from '../src/contexts/Chat/lumineChats';

const team = (id: number, lastUpdated: number, extra = {}) => ({
  id,
  lastUpdated,
  projectChannel: { buildId: id * 10 },
  ...extra
});
const movie = (id: number, lastUpdated: number, extra = {}) => ({
  id,
  lastUpdated,
  projectChannel: { buildId: id * 10, projectKind: 'movie' },
  ...extra
});
const player = (id: number, lastUpdated: number, extra = {}) => ({
  id,
  lastUpdated,
  playerWorld: 'firestar',
  ...extra
});
const byId = (channels: any[]) =>
  Object.fromEntries(channels.map((channel) => [channel.id, channel]));

test('a chat is sorted by what it is, and ordinary chats are not Lumine chats', () => {
  assert.equal(getLumineChatKind(team(1, 1)), 'team');
  assert.equal(getLumineChatKind(movie(1, 1)), 'movie');
  assert.equal(getLumineChatKind(player(1, 1)), 'player');
  // retired classrooms and Bridge Builder crew chats are ordinary groups
  assert.equal(getLumineChatKind({ id: 1, isClass: true }), null);
  assert.equal(getLumineChatKind({ id: 1, settings: { meetupCrewId: 4 } }), null);
  assert.equal(getLumineChatKind(undefined), null);
});

test('each heading lists its chats once, newest first, from every list that has them', () => {
  const groups = groupLumineChannels({
    channelsObj: byId([
      team(1, 10),
      team(2, 30),
      movie(3, 5),
      player(4, 7),
      team(5, 99, { isHidden: true }),
      { id: 6, lastUpdated: 50 }
    ]),
    homeChannelIds: [6, 2, 5],
    favoriteChannelIds: [2],
    lumineChannelIds: { player: [4], team: [1, 2, 77], movie: [3] }
  });
  assert.deepEqual(groups.team.map(({ id }) => id), [2, 1]);
  assert.deepEqual(groups.movie.map(({ id }) => id), [3]);
  assert.deepEqual(groups.player.map(({ id }) => id), [4]);
});

test('team and movie unread light the tab; a player room does not', () => {
  const groups = (channel: any) =>
    groupLumineChannels({
      channelsObj: byId([channel]),
      homeChannelIds: [channel.id],
      favoriteChannelIds: [],
      lumineChannelIds: {}
    });
  assert.equal(lumineTabHasUnread(groups(player(1, 1, { numUnreads: 9 }))), false);
  assert.equal(lumineTabHasUnread(groups(team(1, 1, { numUnreads: 1 }))), true);
  assert.equal(lumineTabHasUnread(groups(movie(1, 1, { numUnreads: 1 }))), true);
  assert.equal(lumineTabHasUnread(groups(team(1, 1))), false);
});

test('opening an ordinary chat leaves the Lumine tab; a Lumine chat keeps it', () => {
  const after = (selectedChannel: any) =>
    determineSelectedChatTab({ currentSelectedChatTab: 'lumine', selectedChannel });
  assert.equal(after(team(1, 1)), 'lumine');
  assert.equal(after(player(1, 1)), 'lumine');
  assert.equal(after({ id: 2 }), 'home');
  assert.equal(
    determineSelectedChatTab({
      currentSelectedChatTab: 'favorite',
      selectedChannel: { id: 2 }
    }),
    'favorite'
  );
});

test('a chat that moved up does not drag the next page with it', () => {
  // 1 was the oldest the server sent, then got a new message
  const channelsObj = byId([team(3, 30), team(2, 20), team(1, 500)]);
  assert.deepEqual(getLumineListCursor({ channelIds: [3, 2, 1], channelsObj }), {
    lastId: 2,
    lastUpdated: 20
  });
  assert.equal(getLumineListCursor({ channelIds: [], channelsObj }), null);
});
