import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { resolveLumineSidebarBadgeState } from '../src/components/Build/ProjectChannel/lumineSidebarBadgeHelpers';
import { buildAgentSetup } from '../src/components/Build/ProjectChannel/agentSetup';
import { buildAskLumineRequest } from '../src/components/Build/ProjectChannel/channelMessages';
import {
  buildBuiltInAskPayerChoices,
  computeBatteryOfferUnitsFromPercent,
  filterVisibleBatteryOffersForViewer,
  filterVisibleBatteryReceiptsForViewer,
  formatOfferEnergySummary
} from '../src/components/Build/ProjectChannel/studioAiOfferHelpers';
import type { TeamBatteryOffersViewerPayload } from '../src/components/Build/ProjectChannel/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const viteRoot = path.resolve(__dirname, '..');

test('Studio AI badge reflects real viewer role, never leaks project roster to teammates, and excludes movies', () => {
  const baseState: any = {
    build: { id: 42, title: 'Lantern Woods', ownerId: 10, ownerUsername: 'Remy' },
    link: { buildId: 42, channelId: 99, channelKind: 'linked_group', lumineDutyMode: 'owner_only' },
    permissions: {
      role: 'collaborator',
      isFounder: false,
      isCollaborator: true,
      isChannelMember: true,
      canWrite: true
    },
    cliDuty: {
      defaultCliAgentId: 77,
      agents: [{ id: 77, ownerUserId: 10, agentName: 'Codex', isEnabled: true, isOnline: true }]
    }
  };

  // Accepted writable teammate gets runner_selector (can offer CLI/Battery) with cliDuty === null
  const teammateBadge = resolveLumineSidebarBadgeState({
    projectChannelState: baseState,
    viewerUserId: 22
  });
  assert.equal(teammateBadge.isFounder, false);
  assert.equal(teammateBadge.interaction, 'runner_selector');
  assert.equal(teammateBadge.showChevron, true);
  assert.equal(teammateBadge.cliDuty, null);

  // Founder gets isFounder: true + full cliDuty
  const founderBadge = resolveLumineSidebarBadgeState({
    projectChannelState: {
      ...baseState,
      permissions: { ...baseState.permissions, role: 'founder', isFounder: true }
    },
    viewerUserId: 10
  });
  assert.equal(founderBadge.isFounder, true);
  assert.equal(founderBadge.interaction, 'runner_selector');
  assert.equal(founderBadge.cliDuty?.defaultCliAgentId, 77);

  // Non-collaborator, non-member, read-only, or movie project -> static
  for (const key of ['isCollaborator', 'isChannelMember', 'canWrite']) {
    const blocked = resolveLumineSidebarBadgeState({
      projectChannelState: {
        ...baseState,
        permissions: { ...baseState.permissions, [key]: false }
      },
      viewerUserId: 22
    });
    assert.equal(blocked.interaction, 'static');
  }
  const movieBadge = resolveLumineSidebarBadgeState({
    projectChannelState: {
      ...baseState,
      build: { ...baseState.build, projectKind: 'movie' }
    },
    viewerUserId: 22
  });
  assert.equal(movieBadge.interaction, 'static');

  // Teammate Codex setup uses --offered-helper draft-only mode (never owner --notify-codex publish mode)
  const teammateCodex = buildAgentSetup(42, 8, 'Codex', 'offered')!;
  assert.equal(teammateCodex.automaticName, 'Codex');
  assert.equal(teammateCodex.draftOnly, true);
  assert.match(teammateCodex.watch, /--codex --offered-helper/);
  assert.doesNotMatch(teammateCodex.watch, /--notify-codex/);
  assert.match(teammateCodex.prompt, /Draft-only: never publish/);
});

test('founder-only payer picker, private donor/founder receipts, and strict branch exclusion', () => {
  const payload: TeamBatteryOffersViewerPayload = {
    role: 'founder',
    siteDayIndex: 20500,
    resetAt: 1_765_065_600,
    canOffer: false,
    myOffer: null,
    offers: [
      {
        id: 101,
        rootBuildId: 42,
        channelId: 99,
        ownerUserId: 10,
        donorUserId: 22,
        donorUsername: 'Nia',
        siteDayIndex: 20500,
        resetAt: 1_765_065_600,
        capEnergyUnits: 100_000,
        donorBaseBatteryUnits: 500_000,
        heldEnergyUnits: 0,
        settledEnergyUnits: 25_000,
        remainingCapUnits: 75_000,
        availableEnergyUnits: 75_000,
        capPercent: 20,
        usedPercent: 5,
        availablePercent: 15,
        status: 'active',
        hasInFlightHold: false,
        createdAt: 1_765_000_000,
        updatedAt: 1_765_000_100,
        endedAt: 0
      }
    ],
    recentReceipts: [
      {
        id: 501,
        offerId: 101,
        rootBuildId: 42,
        channelId: 99,
        ownerUserId: 10,
        donorUserId: 22,
        donorUsername: 'Nia',
        siteDayIndex: 20500,
        sourceMessageId: 901,
        replyMessageId: 902,
        runRequestId: 'pc-ask-42-901-a',
        heldEnergyUnits: 100_000,
        settledEnergyUnits: 25_000,
        releasedEnergyUnits: 75_000,
        settledPercent: 5,
        donorBaseBatteryUnits: 500_000,
        status: 'settled',
        createdAt: 1_765_000_050,
        settledAt: 1_765_000_090
      }
    ]
  };

  // Founder on Main gets explicit payer choices (My battery + Nia's offer)
  const founderChoices = buildBuiltInAskPayerChoices({
    batteryOffers: payload,
    isFounder: true,
    activeSubchannelId: 0,
    viewerUserId: 10,
    ownerUserId: 10
  });
  assert.equal(founderChoices.length, 2);
  assert.equal(founderChoices[0].batteryOfferId, null);
  assert.equal(founderChoices[1].batteryOfferId, 101);
  assert.match(founderChoices[1].label, /@Nia/);

  // Branch subchannel (activeSubchannelId > 0) completely hides/disables payer choices!
  const branchChoices = buildBuiltInAskPayerChoices({
    batteryOffers: payload,
    isFounder: true,
    activeSubchannelId: 501,
    viewerUserId: 10,
    ownerUserId: 10
  });
  assert.deepEqual(branchChoices, []);

  // Non-founder never gets founder payer choices
  const teammateChoices = buildBuiltInAskPayerChoices({
    batteryOffers: payload,
    isFounder: false,
    activeSubchannelId: 0,
    viewerUserId: 22,
    ownerUserId: 10
  });
  assert.deepEqual(teammateChoices, []);

  // Privacy: Founder (10) & Donor Nia (22) see Nia's offer & receipt; Teammate Sol (33) sees ZERO!
  assert.equal(
    filterVisibleBatteryOffersForViewer({ payload, viewerUserId: 10, ownerUserId: 10 }).length,
    1
  );
  assert.equal(
    filterVisibleBatteryOffersForViewer({ payload, viewerUserId: 22, ownerUserId: 10 }).length,
    1
  );
  assert.equal(
    filterVisibleBatteryOffersForViewer({ payload, viewerUserId: 33, ownerUserId: 10 }).length,
    0
  );
  assert.equal(
    filterVisibleBatteryReceiptsForViewer({ payload, viewerUserId: 10, ownerUserId: 10 }).length,
    1
  );
  assert.equal(
    filterVisibleBatteryReceiptsForViewer({ payload, viewerUserId: 22, ownerUserId: 10 }).length,
    1
  );
  assert.equal(
    filterVisibleBatteryReceiptsForViewer({ payload, viewerUserId: 33, ownerUserId: 10 }).length,
    0
  );
  // Branch subchannel also hides offers & receipts
  assert.equal(
    filterVisibleBatteryOffersForViewer({ payload, viewerUserId: 10, ownerUserId: 10, activeSubchannelId: 501 }).length,
    0
  );

  // buildAskLumineRequest includes batteryOfferId on Main and strips it on branches
  assert.equal(
    buildAskLumineRequest(42, 901, { targetRunner: 'builtin', batteryOfferId: 101 }).batteryOfferId,
    101
  );
  assert.equal(
    buildAskLumineRequest(42, 901, { subchannelId: 501, targetRunner: 'builtin', batteryOfferId: 101 }).batteryOfferId,
    undefined
  );

  // Exact Energy unit math & summary formatting
  assert.equal(
    computeBatteryOfferUnitsFromPercent({ percent: 20, baseBatteryUnits: 500_000, giveableUnits: 300_000 }),
    100_000
  );
  assert.equal(
    computeBatteryOfferUnitsFromPercent({ percent: 80, baseBatteryUnits: 500_000, giveableUnits: 120_000 }),
    120_000
  );
  assert.equal(
    formatOfferEnergySummary({ units: 100_000, baseBatteryUnits: 500_000 }),
    '20% (100,000 units)'
  );
});

test('BatteryOfferSection & Members badge use touch-safe hover, Twinkle Color tokens, rounded-square 8px controls, and real viewer role', () => {
  const batterySrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/BatteryOfferSection.tsx'),
    'utf8'
  );
  assert.ok(batterySrc.includes('@media (hover: hover) and (pointer: fine)'));
  assert.ok(batterySrc.includes('Color.'));
  assert.ok(batterySrc.includes('border-radius: 8px'));

  const membersSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/RightMenu/ChatInfo/Members/index.tsx'),
    'utf8'
  );
  assert.ok(membersSrc.includes("data-badge-role={badgeState.isFounder ? 'owner' : 'member'}"));
  assert.ok(membersSrc.includes('projectChannelChat.viewerUserId === viewerUserId'));

  // ProjectMessageRow must forward batteryOffers, isFounder, viewerUserId, and ownerUserId
  // into AskLumineSplitButton so founder battery payer choices work in real message rows
  const rowSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ProjectMessageRow.tsx'),
    'utf8'
  );
  const splitIdx = rowSrc.indexOf('<AskLumineSplitButton');
  assert.ok(splitIdx > 0, 'ProjectMessageRow must render AskLumineSplitButton');
  const splitTag = rowSrc.slice(splitIdx, rowSrc.indexOf('/>', splitIdx) + 2);
  for (const prop of [
    'batteryOffers={batteryOffers}',
    'isFounder={isFounder}',
    'viewerUserId={viewerUserId}',
    'ownerUserId={ownerUserId}',
    'activeSubchannelId={Number(message.subchannelId || 0)}'
  ]) {
    assert.ok(splitTag.includes(prop), `ProjectMessageRow AskLumineSplitButton missing ${prop}`);
  }

  const projectChannelIdxSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/index.tsx'),
    'utf8'
  );
  assert.ok(
    projectChannelIdxSrc.includes('state.batteryOffers') &&
      projectChannelIdxSrc.includes('ownerUserId={state.build.ownerId}'),
    'ProjectChannel must pass batteryOffers and ownerUserId into ProjectMessageRow'
  );

  // Guard against undefined Color.<method>() calls (P0-1 regression guard)
  const cssSrc = fs.readFileSync(path.join(viteRoot, 'src/constants/css.ts'), 'utf8');
  const colorBlock = cssSrc.slice(
    cssSrc.indexOf('export const Color'),
    cssSrc.indexOf('export function getStreakColor')
  );
  const definedColors = new Set(
    [...colorBlock.matchAll(/^\s*([a-zA-Z0-9_]+)\s*:/gm)].map((m) => m[1])
  );
  for (const relPath of [
    'src/components/Build/ProjectChannel/BatteryOfferSection.tsx',
    'src/components/Build/ProjectChannel/ShareholderAskCard.tsx',
    'src/components/Build/ProjectChannel/ShareholderAskSettings.tsx',
    'src/components/Build/ProjectChannel/AskLumineSplitButton.tsx',
    'src/components/Build/ProjectChannel/RunnerSelectorPill.tsx',
    'src/components/Satchel/ProjectSharesAuctionTab.tsx',
    'src/containers/Chat/LeftMenu/Subchannels/Subchannel.tsx',
    'src/containers/Chat/LeftMenu/Subchannels/index.tsx',
    'src/containers/Chat/Body/MessagesContainer/MessageInput/composerStyles.ts'
  ]) {
    const src = fs.readFileSync(path.join(viteRoot, relPath), 'utf8');
    for (const match of src.matchAll(/Color\.([a-zA-Z0-9_]+)\s*\(/g)) {
      assert.ok(
        definedColors.has(match[1]),
        `${relPath} calls undefined Color.${match[1]}()`
      );
    }
  }
});
