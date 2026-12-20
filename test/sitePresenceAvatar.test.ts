import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSitePresenceList,
  sitePresenceSignature
} from '../src/helpers/sitePresenceFeed';

const member = (id: number, worldAvatar?: string) => ({
  id,
  username: 'Player' + id,
  worldAvatar,
  isOnline: true,
  ageTier: 'adult',
  unlockedAchievementIds: [8],
  place: { kind: 'chat-general' }
});

function snapshot(...players: ReturnType<typeof member>[]) {
  return buildSitePresenceList({
    chatStatus: Object.fromEntries(players.map((p) => [p.id, p])),
    assetOrigin: 'https://assets.test',
    blockedUserIds: new Set([7]),
    hiddenUserIds: [8]
  });
}

test('General Chat sends the assigned body to Atlas with existing visibility filters', () => {
  const list = snapshot(
    member(1, 'Atlas'),
    member(2, 'Nova'),
    member(3, 'Pip'),
    member(4, 'constructor'),
    member(5),
    { ...member(6, 'Atlas'), isOnline: false },
    member(7, 'Atlas'),
    member(8, 'Pip')
  );
  assert.deepEqual(
    list.map(({ memberId, modelId }) => [memberId, modelId]),
    [
      [1, 'twinkle-bot-adult'],
      [2, 'twinkle-bot-teen'],
      [3, 'twinkle-bot-kid'],
      [4, undefined],
      [5, undefined]
    ]
  );
  for (const item of list) {
    assert.equal(item.place?.kind, 'chat-general');
    assert.ok(!('ageTier' in item || 'unlockedAchievementIds' in item));
  }
  assert.notEqual(
    sitePresenceSignature(snapshot(member(1))),
    sitePresenceSignature(snapshot(member(1, 'Atlas')))
  );
});
