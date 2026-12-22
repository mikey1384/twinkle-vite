import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  canReactToChatMessage,
  canReplyToChatMessage,
  canUseGenericChatMessageActions,
  getChatMessageKind,
  isReplyableBuildCardRootType,
  isSenderDeleteOnlyBuildSuggestionMessage
} from '../src/helpers/chatMessageCapabilities';
import {
  isAlreadyActivatedTeamChatError,
  isAlreadyActiveTeamChatError,
  pickFresherTeamChatRequestPayload,
  reconcileAlreadyActivatedPayload,
  resolveBuildTeamChatRequestView,
  resolveEmptyTeamChannelCardMode
} from '../src/helpers/buildTeamChatRequestHelpers';
import { getBuildCardTargetSummary } from '../src/containers/Chat/Message/MessageBody/BuildCardTargetSummary';

const viteRoot = fileURLToPath(new URL('..', import.meta.url));

test('buildTeamChatRequest is registered in chatMessageCapabilities sets', () => {
  const cardMsg = { rootType: 'buildTeamChatRequest', userId: 20 };
  assert.equal(canUseGenericChatMessageActions(cardMsg), false);
  assert.equal(isReplyableBuildCardRootType('buildTeamChatRequest'), true);
  assert.equal(getChatMessageKind(cardMsg), 'buildCard');
  assert.equal(canReplyToChatMessage(cardMsg), true);
  assert.equal(canReactToChatMessage(cardMsg), true);
  assert.equal(
    isSenderDeleteOnlyBuildSuggestionMessage({ message: cardMsg, actorUserId: 20 }),
    true
  );
  assert.equal(
    isSenderDeleteOnlyBuildSuggestionMessage({ message: cardMsg, actorUserId: 10 }),
    false
  );
});

test('BuildTeamChatRequest view helper handles open, activated, declined, and gone states', () => {
  const basePayload = {
    rootBuildId: 500,
    ownerUserId: 10,
    requesterUserId: 20,
    title: 'Star Hopper',
    status: 'open' as const,
    createdAt: 1000,
    eventTimeMs: 2000
  };

  // Owner viewing open card sees Turn on Team Chat + Decline + Open project.
  const ownerOpen = resolveBuildTeamChatRequestView({
    payload: basePayload,
    myId: 10
  });
  assert.equal(ownerOpen.isOwner, true);
  assert.equal(ownerOpen.bannerText, 'Asked to turn on Team Chat for your project');
  assert.equal(ownerOpen.canOwnerRespond, true);
  assert.equal(ownerOpen.canOpenTeamChat, false);
  assert.equal(ownerOpen.canOpenProject, true);
  assert.equal(ownerOpen.settledChipLabel, null);

  // Requester viewing open card sees non-owner banner and no response buttons.
  const requesterOpen = resolveBuildTeamChatRequestView({
    payload: basePayload,
    myId: 20
  });
  assert.equal(requesterOpen.isOwner, false);
  assert.equal(requesterOpen.isRequester, true);
  assert.equal(requesterOpen.bannerText, 'Asked to turn on Team Chat');
  assert.equal(requesterOpen.canOwnerRespond, false);
  assert.equal(requesterOpen.canOpenProject, true);

  // Activated card offers Open Team Chat for both owner and requester.
  const activated = resolveBuildTeamChatRequestView({
    payload: {
      ...basePayload,
      status: 'activated',
      teamChannelId: 777,
      teamChannelPathId: 100777
    },
    myId: 20
  });
  assert.equal(activated.status, 'activated');
  assert.equal(activated.settledChipLabel, 'Active');
  assert.equal(activated.canOwnerRespond, false);
  assert.equal(activated.canOpenTeamChat, true);
  assert.equal(activated.teamChannelPathId, 100777);

  // Declined card shows Declined chip and no response buttons.
  const declined = resolveBuildTeamChatRequestView({
    payload: { ...basePayload, status: 'declined', declinedAt: 1500 },
    myId: 10
  });
  assert.equal(declined.status, 'declined');
  assert.equal(declined.settledChipLabel, 'Declined');
  assert.equal(declined.canOwnerRespond, false);
  assert.equal(declined.canOpenTeamChat, false);

  // Gone card disables all action buttons.
  const gone = resolveBuildTeamChatRequestView({
    payload: { ...basePayload, status: 'gone' },
    myId: 10
  });
  assert.equal(gone.status, 'gone');
  assert.equal(gone.canOwnerRespond, false);
  assert.equal(gone.canOpenTeamChat, false);
  assert.equal(gone.canOpenProject, false);

  // Fresher payload helper picks higher eventTimeMs.
  const older = { ...basePayload, status: 'open' as const, eventTimeMs: 1000 };
  const newer = { ...basePayload, status: 'activated' as const, eventTimeMs: 2000 };
  assert.equal(pickFresherTeamChatRequestPayload(older, newer)?.status, 'activated');
  assert.equal(pickFresherTeamChatRequestPayload(newer, older)?.status, 'activated');
});

test('empty Team tab card mode helper covers founder, collaborator pending, collaborator request, and viewer states', () => {
  assert.equal(
    resolveEmptyTeamChannelCardMode({
      isFounder: true,
      isCollaborator: false,
      pendingTeamChatRequest: null
    }),
    'founder'
  );
  assert.equal(
    resolveEmptyTeamChannelCardMode({
      isFounder: false,
      isCollaborator: true,
      pendingTeamChatRequest: {
        messageId: 7001,
        channelId: 901,
        pathId: 100901,
        requesterUserId: 20,
        createdAt: 1000
      }
    }),
    'collaborator_pending'
  );
  assert.equal(
    resolveEmptyTeamChannelCardMode({
      isFounder: false,
      isCollaborator: true,
      pendingTeamChatRequest: null
    }),
    'collaborator_can_request'
  );
  assert.equal(
    resolveEmptyTeamChannelCardMode({
      isFounder: false,
      isCollaborator: false,
      pendingTeamChatRequest: null
    }),
    'viewer_waiting'
  );
  // Gate 2 P1-1: hidden private linked group sets canRequestTeamChat = false -> viewer_waiting.
  assert.equal(
    resolveEmptyTeamChannelCardMode({
      isFounder: false,
      isCollaborator: true,
      canRequestTeamChat: false,
      pendingTeamChatRequest: null
    }),
    'viewer_waiting'
  );
  // Gate 2 P1-3: movie projects stay in viewer_waiting.
  assert.equal(
    resolveEmptyTeamChannelCardMode({
      isFounder: false,
      isCollaborator: true,
      canRequestTeamChat: true,
      projectKind: 'movie',
      pendingTeamChatRequest: null
    }),
    'viewer_waiting'
  );
});

test('Gate 2 P1-4 & P2-1: handles flattened handleError 409 already_active and reconciles already_activated', () => {
  // Flattened shape produced by AppContext handleError (err.response stripped).
  assert.equal(
    isAlreadyActiveTeamChatError({ status: 409, code: 'already_active', message: 'Active' }),
    true
  );
  // Raw axios shape also supported.
  assert.equal(
    isAlreadyActiveTeamChatError({
      response: { status: 409, data: { code: 'already_active' } }
    }),
    true
  );
  assert.equal(
    isAlreadyActiveTeamChatError({ status: 429, code: 'request_cooldown' }),
    false
  );

  // P2-1: already_activated reconciles to canonical activated payload (with or without server request object).
  assert.equal(
    isAlreadyActivatedTeamChatError({ status: 409, code: 'already_activated' }),
    true
  );
  const withServerRequest = reconcileAlreadyActivatedPayload({
    error: {
      status: 409,
      code: 'already_activated',
      request: {
        rootBuildId: 500,
        ownerUserId: 10,
        requesterUserId: 20,
        title: 'Star Hopper',
        status: 'activated',
        teamChannelId: 777,
        teamChannelPathId: 100777,
        eventTimeMs: 9999
      }
    },
    currentPayload: { rootBuildId: 500, status: 'open' },
    rootBuildId: 500
  });
  assert.equal(withServerRequest?.status, 'activated');
  assert.equal(withServerRequest?.teamChannelPathId, 100777);

  const fallbackSynthesized = reconcileAlreadyActivatedPayload({
    error: {
      status: 409,
      code: 'already_activated',
      channelId: 888,
      pathId: 100888
    },
    currentPayload: { rootBuildId: 500, ownerUserId: 10, status: 'open' },
    rootBuildId: 500
  });
  assert.equal(fallbackSynthesized?.status, 'activated');
  assert.equal(fallbackSynthesized?.teamChannelId, 888);
  assert.equal(fallbackSynthesized?.teamChannelPathId, 100888);
});

test('BuildCardTargetSummary formats buildTeamChatRequest and rejects malformed payloads', () => {
  assert.deepEqual(
    getBuildCardTargetSummary({
      rootId: 500,
      rootType: 'buildTeamChatRequest',
      settings: JSON.stringify({
        buildTeamChatRequest: {
          rootBuildId: 500,
          title: 'Star Hopper',
          status: 'open'
        }
      })
    }),
    {
      icon: 'comments',
      label: 'Asked to turn on Team Chat for Star Hopper',
      detail: 'Team Channel'
    }
  );
  assert.equal(
    getBuildCardTargetSummary({
      rootId: 500,
      rootType: 'buildTeamChatRequest',
      settings: '{}'
    }),
    null
  );
});

test('all Color.* tokens referenced by BuildTeamChatRequest exist in src/constants/css.ts', () => {
  const cssSrc = readFileSync(path.join(viteRoot, 'src/constants/css.ts'), 'utf8');
  const definedTokens = new Set<string>();
  const defRegex = /^\s+([A-Za-z0-9_]+):\s*\(/gm;
  let match: RegExpExecArray | null;
  while ((match = defRegex.exec(cssSrc)) !== null) {
    definedTokens.add(match[1]);
  }
  assert.ok(definedTokens.size > 30, 'Expected Color token definitions in src/constants/css.ts');

  const filesToCheck = [
    'src/containers/Chat/Message/MessageBody/BuildTeamChatRequest.tsx',
    'src/containers/Chat/Message/MessageBody/BuildMessageCard.tsx',
    'src/components/Build/ProjectChannel/styles.ts',
    'src/components/Build/ProjectChannel/index.tsx'
  ];
  for (const relPath of filesToCheck) {
    const src = readFileSync(path.join(viteRoot, relPath), 'utf8');
    const useRegex = /\bColor\.([A-Za-z0-9_]+)\s*\(/g;
    let useMatch: RegExpExecArray | null;
    while ((useMatch = useRegex.exec(src)) !== null) {
      assert.ok(
        definedTokens.has(useMatch[1]),
        `Unknown Color.${useMatch[1]}() in ${relPath}`
      );
    }
  }
});

test('chat card, sidebar preview, socket handler, and request helpers are wired', () => {
  const contentSrc = readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Message/MessageBody/Content.tsx'),
    'utf8'
  );
  assert.match(contentSrc, /rootType === 'buildTeamChatRequest'/);
  assert.match(contentSrc, /<BuildTeamChatRequest/);

  const targetSrc = readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Message/MessageBody/BuildCardTarget.tsx'),
    'utf8'
  );
  assert.match(targetSrc, /'buildTeamChatRequest'/);
  assert.match(targetSrc, /<BuildTeamChatRequest/);

  const channelSrc = readFileSync(
    path.join(viteRoot, 'src/containers/Chat/LeftMenu/Channels/Channel.tsx'),
    'utf8'
  );
  assert.match(channelSrc, /rootType === 'buildTeamChatRequest'/);

  const socketSrc = readFileSync(
    path.join(viteRoot, 'src/containers/App/Header/hooks/useAPISocket/useChatSocket.ts'),
    'utf8'
  );
  assert.match(socketSrc, /socket\.on\(\s*'build_team_chat_request_updated'/);
  assert.match(socketSrc, /socket\.off\(\s*'build_team_chat_request_updated'/);

  // Gate 1 layout & accessibility polish assertions.
  const cardSrc = readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Message/MessageBody/BuildTeamChatRequest.tsx'),
    'utf8'
  );
  assert.match(cardSrc, /var\(--tw-success-hover,\s*#15803d\)/);
  assert.match(cardSrc, /@media \(pointer: coarse\)\s*\{\s*gap:\s*0\.8rem;/);

  const stylesSrc = readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/styles.ts'),
    'utf8'
  );
  assert.match(stylesSrc, /&:focus-visible\s*\{[\s\S]*?box-shadow:\s*0 0 0 3px rgba\(37,\s*99,\s*235,\s*0\.25\)/);
  assert.match(stylesSrc, /overflow-wrap:\s*anywhere/);
});
