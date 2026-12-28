import assert from 'node:assert/strict';
import test from 'node:test';
import {
  changeChatMembership,
  type TeamAction
} from '../src/helpers/teamMembership';
import {
  bindRequestToAccount,
  isAccountChangedError
} from '../src/helpers/authTokenIdentity';

const ids = { channelId: 178, viewerId: 48 };
const team = { ...ids, buildId: 219, ownerId: 9, title: 'Team Studio' };
const base = { ...ids, assertStillBound() {} };
function challenge(action: TeamAction, patch = {}) {
  return {
    response: {
      status: 409,
      data: {
        code: 'team_confirmation_required',
        team: { ...team, action, ...patch }
      }
    }
  };
}

for (const action of ['join', 'leave'] as const) {
  test(
    'a team ' + action + ' sends the exact challenge only after confirmation',
    async () => {
      const events: unknown[] = [];
      const canonical = {
        success: true,
        membershipChanged: true,
        channel: { id: ids.channelId }
      };
      const result = await changeChatMembership({
        ...base,
        action,
        async send(fields) {
          events.push(fields);
          if (!fields) throw challenge(action);
          return canonical;
        },
        async confirm(prompt) {
          events.push(prompt);
          return true;
        }
      });
      assert.equal(result, canonical);
      assert.deepEqual(events, [
        undefined,
        { ...team, action },
        {
          teamAction: action,
          teamViewerId: ids.viewerId,
          teamOwnerId: team.ownerId,
          teamBuildId: team.buildId
        }
      ]);
    }
  );

  test(
    'ordinary ' +
      action +
      ' stays single-step and background or declined prompts never commit',
    async () => {
      let requests = 0;
      const ordinary = { success: true, channel: { id: ids.channelId } };
      const result = await changeChatMembership({
        ...base,
        action,
        async send(fields) {
          assert.equal(fields, undefined);
          requests++;
          return ordinary;
        },
        async confirm() {
          assert.fail('unexpected prompt');
        }
      });
      assert.equal(result, ordinary);
      for (const confirm of [undefined, async () => false]) {
        assert.equal(
          await changeChatMembership({
            ...base,
            action,
            confirm,
            async send(fields) {
              requests++;
              assert.equal(fields, undefined);
              throw challenge(action);
            }
          }),
          null
        );
      }
      assert.equal(requests, 3);
    }
  );
}

test('a mismatched request cannot prompt the user or be confirmed', async () => {
  for (const patch of [
    { viewerId: 19 },
    { ownerId: ids.viewerId },
    { channelId: 403 },
    { action: 'join' },
    { buildId: 77 },
    { ownerId: null },
    { title: '' }
  ]) {
    await assert.rejects(
      changeChatMembership({
        ...base,
        action: 'leave',
        teamBuildId: team.buildId,
        async send() {
          throw challenge('leave', patch);
        },
        async confirm() {
          assert.fail('unexpected prompt');
        }
      }),
      /settings changed/
    );
  }
});

test('switching accounts during confirmation drops the request before retry', async () => {
  let token =
    'fixture.' + btoa(JSON.stringify({ sub: ids.viewerId })) + '.test';
  const binding = bindRequestToAccount(
    () => ({ headers: { authorization: token } }),
    ids.viewerId
  );
  let requests = 0;
  await assert.rejects(
    changeChatMembership({
      ...ids,
      action: 'join',
      assertStillBound: binding.assertStillBound,
      async send() {
        requests++;
        throw challenge('join');
      },
      async confirm() {
        token = '';
        return true;
      }
    }),
    isAccountChangedError
  );
  assert.equal(requests, 1);
});

test('rejected confirmations do not prompt twice or turn into an ordinary write', async () => {
  for (const error of [
    challenge('join'),
    { response: { status: 409, data: { code: 'team_chat_unavailable' } } }
  ]) {
    let requests = 0;
    let prompts = 0;
    await assert.rejects(
      changeChatMembership({
        ...base,
        action: 'join',
        async send(fields) {
          requests++;
          throw fields ? error : challenge('join');
        },
        async confirm() {
          prompts++;
          return true;
        }
      }),
      (failure) => failure === error
    );
    assert.equal(prompts, 1);
    assert.equal(requests, 2);
  }
});

test('a teammate’s card asks the owner once, and only after confirmation', async () => {
  const needsOwner = {
    response: {
      status: 409,
      data: { code: 'team_approval_required', team: { ...team, action: 'join' } }
    }
  };
  for (const agreed of [true, false]) {
    const events: unknown[] = [];
    const result = await changeChatMembership({
      ...base,
      action: 'join',
      async send(fields) {
        events.push(['send', fields]);
        throw needsOwner;
      },
      async confirm(prompt) {
        events.push(['confirm', prompt.action]);
        return agreed;
      },
      async ask(target) {
        events.push(['ask', target.buildId, target.ownerId]);
      }
    });
    assert.deepEqual(result, agreed ? { teamRequested: true } : null);
    assert.deepEqual(events, [
      ['send', undefined],
      ['confirm', 'ask'],
      ...(agreed ? [['ask', team.buildId, team.ownerId]] : [])
    ]);
  }
  // Opening a link in the background never asks for anything.
  assert.equal(
    await changeChatMembership({
      ...base,
      action: 'join',
      async send() {
        throw needsOwner;
      },
      async ask() {
        assert.fail('asked without confirmation');
      }
    }),
    null
  );
});
