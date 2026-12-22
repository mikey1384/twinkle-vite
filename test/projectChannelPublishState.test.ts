import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  applyProjectChannelUpdatedEvent,
  resolvePublishedMessageState
} from '../src/components/Build/ProjectChannel/publishStateHelpers';
import type { ProjectChannelState } from '../src/components/Build/ProjectChannel/types';

const viteRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);

function makeChannelState(
  overrides: Partial<ProjectChannelState['build']> = {}
): ProjectChannelState {
  return {
    build: {
      id: 2,
      title: 'Red Square',
      slug: 'red-square',
      isPublic: false,
      thumbnailUrl: null,
      publishedArtifactVersionId: 0,
      latestVersionNumber: 10,
      ownerId: 1,
      ownerUsername: 'mikey',
      archivedForumThreadCount: 0,
      ...overrides
    },
    link: {
      id: 1,
      buildId: 2,
      channelId: 900,
      channelKind: 'linked_group',
      lumineDutyMode: 'owner_only',
      defaultCliAgentId: null,
      legacyChatCutoffId: null,
      createdAt: 1_800_000_000
    },
    lumineCliActive: false,
    channel: {
      id: 900,
      pathId: 900,
      channelName: 'Red Square Team',
      memberCount: 3,
      isPrivateGroup: false,
      ownerId: 1
    },
    permissions: {
      role: 'founder',
      isFounder: true,
      isCollaborator: false,
      isChannelMember: true,
      canWrite: true,
      canManageLink: true,
      canApproveBuild: true,
      canInvokeLumine: true,
      canUseCliMirror: true
    },
    messages: [],
    credits: [],
    eligibleGroups: []
  };
}

test('resolvePublishedMessageState verifies published state from live build state and server hydration without trusting spoofed URLs', () => {
  const baseMeta = {
    buildId: 2,
    kind: 'lumine_reply' as const,
    origin: 'lumine_agent' as const,
    proposalStatus: 'preview_ready' as const,
    approvedByUserId: 1,
    approvedAt: 1_800_000_000,
    sourceMessageId: 100,
    artifactVersionId: 391,
    branchBuildId: null,
    runRequestId: 'req-1',
    diffSummary: null,
    cliMeta: null
  };

  // Live build state matches v391 -> published!
  const published = resolvePublishedMessageState({
    meta: baseMeta,
    buildId: 2,
    buildIsPublic: true,
    publishedArtifactVersionId: 391
  });
  assert.deepEqual(published, {
    isPublishedVersion: true,
    publishedVersionId: 391,
    liveUrl: '/app/2'
  });

  // Draft v390 while v391 is live -> NOT published
  const olderDraft = resolvePublishedMessageState({
    meta: { ...baseMeta, artifactVersionId: 390, isPublishedVersion: true },
    buildId: 2,
    buildIsPublic: true,
    publishedArtifactVersionId: 391
  });
  assert.equal(olderDraft.isPublishedVersion, false);
  assert.equal(olderDraft.liveUrl, null);

  // Private build -> NOT published even if meta claimed true
  const privateBuild = resolvePublishedMessageState({
    meta: { ...baseMeta, isPublishedVersion: true },
    buildId: 2,
    buildIsPublic: false,
    publishedArtifactVersionId: 391
  });
  assert.equal(privateBuild.isPublishedVersion, false);
  assert.equal(privateBuild.liveUrl, null);

  // Fallback to server-hydrated meta when live build props are omitted, rejecting unsafe non-/app/ URL
  const hydratedSafe = resolvePublishedMessageState({
    meta: {
      ...baseMeta,
      isPublishedVersion: true,
      liveUrl: 'javascript:alert(1)'
    },
    buildId: 2
  });
  assert.deepEqual(hydratedSafe, {
    isPublishedVersion: true,
    publishedVersionId: 391,
    liveUrl: '/app/2'
  });
});

test('applyProjectChannelUpdatedEvent syncs isPublic, publishedArtifactVersionId, and latestVersionNumber live', () => {
  const initial = makeChannelState({
    isPublic: false,
    publishedArtifactVersionId: 0,
    latestVersionNumber: 10
  });

  const afterFirstPublish = applyProjectChannelUpdatedEvent(initial, {
    channelId: 900,
    buildId: 2,
    isPublic: true,
    publishedArtifactVersionId: 391,
    latestVersionNumber: 11
  });
  assert.ok(afterFirstPublish);
  assert.equal(afterFirstPublish.build.isPublic, true);
  assert.equal(afterFirstPublish.build.publishedArtifactVersionId, 391);
  assert.equal(afterFirstPublish.build.latestVersionNumber, 11);

  const v391Meta = {
    buildId: 2,
    kind: 'lumine_reply' as const,
    origin: 'lumine_agent' as const,
    proposalStatus: 'preview_ready' as const,
    approvedByUserId: 1,
    approvedAt: 1_800_000_000,
    sourceMessageId: 100,
    artifactVersionId: 391,
    branchBuildId: null,
    runRequestId: 'req-1',
    diffSummary: null,
    cliMeta: null
  };
  assert.equal(
    resolvePublishedMessageState({
      meta: v391Meta,
      buildId: afterFirstPublish.build.id,
      buildIsPublic: afterFirstPublish.build.isPublic,
      publishedArtifactVersionId:
        afterFirstPublish.build.publishedArtifactVersionId
    }).isPublishedVersion,
    true
  );

  // Next publish flips live version to v392 -> v391 card automatically becomes non-live!
  const afterSecondPublish = applyProjectChannelUpdatedEvent(
    afterFirstPublish,
    {
      channelId: 900,
      buildId: 2,
      isPublic: true,
      publishedArtifactVersionId: 392,
      latestVersionNumber: 12
    }
  );
  assert.ok(afterSecondPublish);
  assert.equal(
    resolvePublishedMessageState({
      meta: v391Meta,
      buildId: afterSecondPublish.build.id,
      buildIsPublic: afterSecondPublish.build.isPublic,
      publishedArtifactVersionId:
        afterSecondPublish.build.publishedArtifactVersionId
    }).isPublishedVersion,
    false
  );
  assert.equal(
    resolvePublishedMessageState({
      meta: { ...v391Meta, artifactVersionId: 392 },
      buildId: afterSecondPublish.build.id,
      buildIsPublic: afterSecondPublish.build.isPublic,
      publishedArtifactVersionId:
        afterSecondPublish.build.publishedArtifactVersionId
    }).isPublishedVersion,
    true
  );
});

test('ProjectChannelLumineBody, ChatContext, ProjectChannel, and Chat MessageBody wire published badge & live sync', () => {
  const bodySrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/components/Build/ProjectChannel/ProjectChannelLumineBody.tsx'
    ),
    'utf8'
  );
  assert.match(bodySrc, /published-badge-/);
  assert.match(bodySrc, /open-live-btn-/);
  assert.match(bodySrc, /published-badge-[\s\S]{0,120}Published/);
  assert.match(bodySrc, /Open Live/);

  const chatCtxSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ChatContext.tsx'),
    'utf8'
  );
  assert.match(chatCtxSrc, /applyProjectChannelUpdatedEvent/);

  const pcIndexSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/index.tsx'),
    'utf8'
  );
  assert.match(pcIndexSrc, /applyProjectChannelUpdatedEvent/);
  assert.match(pcIndexSrc, /publishedArtifactVersionId=\{state\.build\.publishedArtifactVersionId\}/);

  const msgBodySrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Chat/Message/MessageBody/index.tsx'
    ),
    'utf8'
  );
  assert.match(msgBodySrc, /publishedArtifactVersionId=\{/);
  assert.match(msgBodySrc, /buildIsPublic=\{projectChannelChat\?\.state\?\.build\?\.isPublic\}/);
});
