import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  canViewerRequestShareholderAsk,
  canViewerVoteShareholderAsk,
  findShareholderRequestForMessage,
  formatShareholderCountdown,
  getAuctionHouseShareholderNotice,
  getShareholderOutcomeMeta
} from '../src/components/Build/ProjectChannel/shareholderAskHelpers';
import type {
  ShareholderAskChannelState,
  ShareholderAskRequest
} from '../src/components/Build/ProjectChannel/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const viteRoot = path.resolve(__dirname, '..');

function makeRequest(
  overrides: Partial<ShareholderAskRequest> = {}
): ShareholderAskRequest {
  return {
    id: 101,
    bindingId: 7,
    rootBuildId: 42,
    channelId: 99,
    subchannelId: 0,
    sourceMessageId: 801,
    sourceMessageHash: 'abc123',
    requesterUserId: 21,
    requesterUsername: 'Mina',
    founderUserId: 10,
    founderUsername: 'Nova',
    status: 'open',
    outcomeReason: null,
    deadlineAt: 1_766_172_800,
    resolvedAt: null,
    resolvedByUserId: null,
    runRequestId: null,
    responseMessageId: null,
    yesCount: 1,
    noCount: 0,
    viewerVote: null,
    createdAt: 1_766_000_000,
    updatedAt: 1_766_000_000,
    ...overrides
  };
}

test('default-off switch, shareholder request gating, and vote eligibility', () => {
  const offState: ShareholderAskChannelState = {
    allowShareholderAsk: false,
    sharesEnabled: true,
    windowSeconds: 172_800,
    viewerShares: 150,
    viewerIsShareholderTeammate: true,
    viewerCanRequest: false,
    requests: []
  };

  // Default OFF blocks request button for shareholder teammate
  assert.equal(
    canViewerRequestShareholderAsk({
      shareholderAsk: offState,
      existingRequest: null,
      isFounder: false,
      activeSubchannelId: 0
    }),
    false
  );

  // Enabled ON unlocks request button for shareholder teammate on Main only
  const onState: ShareholderAskChannelState = {
    ...offState,
    allowShareholderAsk: true,
    viewerCanRequest: true
  };
  assert.equal(
    canViewerRequestShareholderAsk({
      shareholderAsk: onState,
      existingRequest: null,
      isFounder: false,
      activeSubchannelId: 0
    }),
    true
  );
  // Blocked for founder and blocked in branch subchannels
  assert.equal(
    canViewerRequestShareholderAsk({
      shareholderAsk: onState,
      existingRequest: null,
      isFounder: true,
      activeSubchannelId: 0
    }),
    false
  );
  assert.equal(
    canViewerRequestShareholderAsk({
      shareholderAsk: onState,
      existingRequest: null,
      isFounder: false,
      activeSubchannelId: 55
    }),
    false
  );

  // Voting eligibility: other shareholder teammate can vote before deadline; founder & requester cannot
  const openReq = makeRequest();
  const beforeDeadline = openReq.deadlineAt - 3600;
  assert.equal(
    canViewerVoteShareholderAsk({
      request: openReq,
      shareholderAsk: onState,
      viewerUserId: 22, // Leo
      isFounder: false,
      nowSeconds: beforeDeadline
    }),
    true
  );
  assert.equal(
    canViewerVoteShareholderAsk({
      request: openReq,
      shareholderAsk: onState,
      viewerUserId: 21, // Mina (requester)
      isFounder: false,
      nowSeconds: beforeDeadline
    }),
    false
  );
  assert.equal(
    canViewerVoteShareholderAsk({
      request: openReq,
      shareholderAsk: onState,
      viewerUserId: 10, // Nova (founder)
      isFounder: true,
      nowSeconds: beforeDeadline
    }),
    false
  );
  assert.equal(
    canViewerVoteShareholderAsk({
      request: openReq,
      shareholderAsk: onState,
      viewerUserId: 22,
      isFounder: false,
      nowSeconds: openReq.deadlineAt // expired
    }),
    false
  );

  assert.equal(formatShareholderCountdown(openReq.deadlineAt, openReq.deadlineAt - 24 * 3600), '24h left');
  assert.equal(formatShareholderCountdown(openReq.deadlineAt, openReq.deadlineAt), '48h ended');
  assert.equal(
    findShareholderRequestForMessage({ ...onState, requests: [openReq] }, 801)?.id,
    101
  );
});

test('outcome & reason metadata covers founder override, timeout, low-energy, ineligible, and source-changed', () => {
  const approved = getShareholderOutcomeMeta(
    makeRequest({ status: 'founder_approved' }),
    21,
    'Nova'
  );
  assert.equal(approved.title, 'Nova asked Lumine');
  assert.match(approved.description, /your Energy/);
  assert.equal(approved.ranLumine, true);

  const dismissed = getShareholderOutcomeMeta(
    makeRequest({ status: 'founder_dismissed' }),
    22,
    'Nova'
  );
  assert.equal(dismissed.title, 'Nova dismissed this request');
  assert.match(dismissed.description, /No Energy was used/);
  assert.equal(dismissed.ranLumine, false);

  const passed = getShareholderOutcomeMeta(
    makeRequest({ status: 'vote_passed' }),
    22,
    'Nova'
  );
  assert.equal(passed.title, 'Vote passed · Lumine asked');
  assert.match(passed.description, /Mina’s Energy/);

  const tied = getShareholderOutcomeMeta(
    makeRequest({ status: 'vote_tied' }),
    22,
    'Nova'
  );
  assert.equal(tied.badgeLabel, 'Tied · Dismissed');
  assert.match(tied.description, /tie dismisses/i);

  const lowEnergy = getShareholderOutcomeMeta(
    makeRequest({ status: 'failed_energy', outcomeReason: 'requester_insufficient_energy' }),
    21,
    'Nova'
  );
  assert.equal(lowEnergy.badgeLabel, 'Low Energy');
  assert.match(lowEnergy.description, /No founder or teammate Energy was charged/);

  const edited = getShareholderOutcomeMeta(
    makeRequest({ status: 'cancelled_source_changed', outcomeReason: 'source_message_edited' }),
    22,
    'Nova'
  );
  assert.equal(edited.badgeLabel, 'Message edited');

  const deleted = getShareholderOutcomeMeta(
    makeRequest({ status: 'cancelled_source_deleted', outcomeReason: 'source_message_deleted' }),
    22,
    'Nova'
  );
  assert.equal(deleted.badgeLabel, 'Message deleted');

  const ineligible = getShareholderOutcomeMeta(
    makeRequest({ status: 'cancelled_ineligible', outcomeReason: 'founder_changed' }),
    22,
    'Nova'
  );
  assert.equal(ineligible.badgeLabel, 'Ineligible');
  assert.match(ineligible.description, /ownership changed/i);
});

test('Auction House share listing badge & UI source adhere to Twinkle design system rules', () => {
  const offNotice = getAuctionHouseShareholderNotice(false);
  assert.equal(offNotice.enabled, false);
  assert.equal(offNotice.label, 'Shareholder requests · Off');
  assert.match(offNotice.detail, /Buying shares doesn’t unlock requests/);

  const onNotice = getAuctionHouseShareholderNotice(true);
  assert.equal(onNotice.enabled, true);
  assert.equal(onNotice.label, 'Shareholder requests · On');
  assert.match(onNotice.detail, /48 hours/);

  // Verify components use Color.* tokens, 8px controls, touch-safe hover, and reply-only lock note
  const cardSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ShareholderAskCard.tsx'),
    'utf8'
  );
  assert.match(cardSrc, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.match(cardSrc, /border-radius: 8px/);
  assert.match(cardSrc, /Color\.logoBlue\(/);
  assert.match(cardSrc, /shareholder-founder-approve-/);
  assert.match(cardSrc, /shareholder-founder-dismiss-/);
  assert.match(cardSrc, /shareholder-vote-/);

  const settingsSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ShareholderAskSettings.tsx'),
    'utf8'
  );
  assert.match(settingsSrc, /role="switch"/);
  assert.match(settingsSrc, /Allow shareholder requests/);
  assert.match(settingsSrc, /48 hours/);

  const auctionSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Satchel/ProjectSharesAuctionTab.tsx'),
    'utf8'
  );
  assert.match(auctionSrc, /getAuctionHouseShareholderNotice/);
  assert.match(auctionSrc, /project-share-ask-notice-/);

  const lumineBodySrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ProjectChannelLumineBody.tsx'),
    'utf8'
  );
  assert.match(lumineBodySrc, /shareholder-reply-only-note-/);
  assert.match(lumineBodySrc, /Only .* can apply changes to the main/);
});
