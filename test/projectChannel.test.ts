import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { LUMINE_DUTY_MODE_OPTIONS } from '../src/components/Build/ProjectChannel/types';
import {
  finalizeProjectChannelRunWithFallback,
  isProjectChannelRunFailed,
  MAX_PROJECT_CHANNEL_REPLY_CHARS,
  selectCompletedAssistantReply
} from '../src/components/Build/ProjectChannel/runCompletionHelper';

import {
  normalizeInitialStageTab,
  stripInitialStageTabFromRouteState
} from '../src/containers/Build/Editor/helpers/initialStageTab';

const viteRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);

test('ProjectChannel defines all 4 Lumine On Duty modes cleanly', () => {
  const values = LUMINE_DUTY_MODE_OPTIONS.map((o) => o.value);
  assert.deepEqual(values, ['owner_only', 'team_mention', 'manual_cli', 'off']);
});

test('Unified ProjectChannel integrates into BOTH /chat (consolidated single-row header, no Topics, in-place ArtifactWorkspaceShell preview) and /build (ArtifactWorkspaceShell page mode with ProjectChannel as MAIN left pane)', () => {
  const chatContentSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Chat/Body/MessagesContainer/Content.tsx'
    ),
    'utf8'
  );
  const channelHeaderSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Chat/Body/MessagesContainer/ChannelHeader/index.tsx'
    ),
    'utf8'
  );
  const chatContextSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ChatContext.tsx'),
    'utf8'
  );
  const chatMsgSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Message/index.tsx'),
    'utf8'
  );
  const workspaceSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Build/Editor/Workspace.tsx'),
    'utf8'
  );
  const chatPanelSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Build/Editor/ChatPanel/index.tsx'),
    'utf8'
  );
  const editorSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Build/Editor/index.tsx'),
    'utf8'
  );
  const collabPanelSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Build/Editor/CollaborationPanel/index.tsx'
    ),
    'utf8'
  );
  const buildRoutesSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Build/index.tsx'),
    'utf8'
  );

  const chatMainSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Main.tsx'),
    'utf8'
  );
  // /chat: Native DisplayedMessages + PinAwareMessageInput preserved, single consolidated header row (no stacked ProjectStrip in ChatContext!), ProjectChannelChatProvider hoisted to Main so Body + RightMenu share live state
  assert.match(chatMainSrc, /ProjectChannelChatProvider/);
  assert.match(chatContentSrc, /<DisplayedMessages/);
  assert.match(chatContentSrc, /<PinAwareMessageInput/);
  assert.match(
    chatMainSrc,
    /onUnlinked=\{\(\) => setLinkedProjectChannel\(null\)\}/
  );
  assert.match(channelHeaderSrc, /useProjectChannelChat/);
  assert.match(channelHeaderSrc, /<ProjectStrip/);
  assert.ok(
    !chatContextSrc.includes('<ProjectStrip'),
    'ChatContext must NOT stack a second ProjectStrip below ChannelHeader'
  );
  assert.match(chatContextSrc, /<InPlacePreviewModal/);
  assert.match(chatMsgSrc, /useProjectChannelChat/);
  assert.match(
    fs.readFileSync(
      path.join(viteRoot, 'src/containers/Chat/Message/MessageBody/index.tsx'),
      'utf8'
    ),
    /<ProjectChannelLumineBody/
  );

  // /build Studio: ArtifactWorkspaceShell (mode="page") + unified ProjectChannel as MAIN left pane
  assert.match(workspaceSrc, /ArtifactWorkspaceShell/);
  assert.match(workspaceSrc, /mode="page"/);
  assert.match(workspaceSrc, /id: 'changes'/);
  assert.match(chatPanelSrc, /unifiedProjectChannelActive/);
  assert.match(editorSrc, /unifiedProjectChannelActive:/);
  assert.match(editorSrc, /handleProjectChannelArtifactVersionUpdated/);
  assert.match(editorSrc, /showChanges\(/);
  assert.ok(
    !collabPanelSrc.includes('markBuildContributionForumViewed('),
    'Retired 410 PUT contribution-forum-viewed call must be removed'
  );
  assert.match(buildRoutesSrc, /path="\/cli-guide"/);
});

test('Official Lumine portrait + warm Twinkle Creative Club visual polish + container queries', () => {
  const stylesSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/styles.ts'),
    'utf8'
  );
  const rowSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/components/Build/ProjectChannel/ProjectMessageRow.tsx'
    ),
    'utf8'
  );
  const modalSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/components/Build/ProjectChannel/CliGuideModal.tsx'
    ),
    'utf8'
  );
  const stripSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ProjectStrip.tsx'),
    'utf8'
  );

  assert.match(stylesSrc, /container-type: inline-size;/);
  assert.match(stylesSrc, /@container \(max-width: 520px\)/);
  assert.match(stylesSrc, /background: #15803d;/);
  assert.match(stylesSrc, /box-shadow: 0 2px 0 #2563b8;/);
  assert.match(stylesSrc, /box-shadow: 0 2px 0 #166534;/);
  assert.match(stylesSrc, /text-overflow: ellipsis;/);

  // Official Lumine portrait (Star Lantern Golem) served same-origin via canonical lumineAvatar helper
  assert.match(rowSrc, /ZeroPic\/lumineAvatar/);
  assert.match(modalSrc, /ZeroPic\/lumineAvatar/);
  // Kid-first AI prompt hero + collapsed developer terminal disclosure
  assert.match(modalSrc, /Copy prompt for your AI/);
  assert.match(modalSrc, /Copied! Paste into your AI/);
  assert.match(modalSrc, /Your AI handles the setup and tells you if you need to click/);
  assert.match(modalSrc, /Show terminal commands \(for developers\)/);
  assert.match(modalSrc, /npx @stage5\/lumine login/);
  assert.match(modalSrc, /npx @stage5\/lumine pull/);
  assert.match(modalSrc, /npx @stage5\/lumine save --mirror-prompt/);
  assert.match(rowSrc, /ProfilePic/);
  assert.match(rowSrc, /meta\?\.origin === 'lumine_cli'/);
  const lumineBodySrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/components/Build/ProjectChannel/ProjectChannelLumineBody.tsx'
    ),
    'utf8'
  );
  assert.match(lumineBodySrc, /Approve & Build Preview/);
  assert.match(lumineBodySrc, /Waiting for \{ownerUsername \|\| 'founder'\} to approve/);
  assert.match(lumineBodySrc, /files'\} changed/);
  assert.match(lumineBodySrc, /Works great/);
  assert.ok(
    !rowSrc.includes('>Preview ready<'),
    'Redundant Preview ready chip should be dropped when Try Preview button is shown'
  );

  assert.match(stripSrc, /surface === 'studio'/);
  assert.match(stripSrc, /aria-label="Use via Lumine CLI"/);
});

test('P1 #9: Studio ProjectChannel joins chat socket room without evicting tab on unmount and preserves local viewerVotes', () => {
  const indexSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/index.tsx'),
    'utf8'
  );
  assert.match(indexSrc, /socket\.emit\('join_chat_group', activeChannelId\)/);
  assert.ok(
    !indexSrc.includes('confirm_leave_channel'),
    'Unmounting ProjectChannel must NOT emit confirm_leave_channel and evict the tab from the chat room'
  );
  assert.match(indexSrc, /preserveLocalViewerVotes/);
  assert.match(indexSrc, /new_message_received/);
});

test('Build Forum defaults to read-only archive mode with composers hidden', () => {
  const forumSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Build/Editor/CollaborationPanel/Forum.tsx'
    ),
    'utf8'
  );
  assert.match(forumSrc, /readOnly = true/);
  assert.match(forumSrc, /Archived Build Forum \(Read-Only\)/);
  assert.match(forumSrc, /\{!readOnly \?/);
});

test('Gate 2 P0/P1/P2 invariants: /chat Approve navigation keys, top-layer CliGuideModal portal, real Build preview host & version diffs, non-remounting provider, solo return path & AppHelper slot', () => {
  const chatContextSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ChatContext.tsx'),
    'utf8'
  );
  const cliGuideSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/components/Build/ProjectChannel/CliGuideModal.tsx'
    ),
    'utf8'
  );
  const inPlaceSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/components/Build/ProjectChannel/InPlacePreviewModal.tsx'
    ),
    'utf8'
  );
  const channelHeaderSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Chat/Body/MessagesContainer/ChannelHeader/index.tsx'
    ),
    'utf8'
  );
  const previewPanelSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Build/PreviewPanel/index.tsx'),
    'utf8'
  );
  const workspaceSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Build/Editor/Workspace.tsx'),
    'utf8'
  );
  const chatPanelSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Build/Editor/ChatPanel/index.tsx'),
    'utf8'
  );
  const editorSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Build/Editor/index.tsx'),
    'utf8'
  );

  // Server-owned execution: ChatContext stays right in /chat and streams live progress
  assert.match(chatContextSrc, /useProjectChannelLumineStream/);
  assert.doesNotMatch(chatContextSrc, /approvedProjectChannelBuild/);
  assert.doesNotMatch(chatContextSrc, /approvedPrompt/);
  // P2: Live ordinary messages inside InPlacePreviewModal side rail
  assert.match(chatContextSrc, /new_message_received/);

  // P0 #2: CliGuideModal renders into ArtifactWorkspaceShell top-layer portal
  assert.match(cliGuideSrc, /useArtifactWorkspacePortalContainer/);
  assert.match(cliGuideSrc, /portalTarget=\{resolvedPortalTarget\}/);
  assert.match(chatContextSrc, /onPortalContainerChange=\{setInPlacePortalContainer\}/);
  assert.match(chatContextSrc, /portalTarget=\{\s*inPlacePreview\.open \? inPlacePortalContainer : undefined/);

  // History leaves the runtime-only preview and is consumed in editable Studio.
  assert.match(
    inPlaceSrc,
    /versionNav=\{\s*state.permissions.isFounder \|\| state.permissions.isCeo\s*\? \{ onHistory: \(\) => onOpenFullStudio\('history'\) \}\s*: undefined/
  );
  assert.doesNotMatch(inPlaceSrc, /\.openHistory\(/);
  assert.match(
    chatContextSrc,
    /onOpenFullStudio=\{[\s\S]*?open: false[\s\S]*?navigate\(`\/build\/\$\{state.build.id\}`[\s\S]*?initialStageTab: intent/
  );
  assert.equal(normalizeInitialStageTab('history'), 'preview');
  assert.deepEqual(
    stripInitialStageTabFromRouteState({ initialStageTab: 'history', extra: 1 }),
    { extra: 1 }
  );
  assert.match(
    editorSrc,
    /studioTeamMenuItems:[\s\S]*?canEditCurrentBuildProject\s*\? \[\s*\{\s*key: 'version-history'[\s\S]*?setMobilePanelTab\('preview'\);\s*previewPanelRef.current\?\.openHistory\(\)/
  );
  assert.match(
    editorSrc,
    /routeState.initialStageTab === 'history' &&\s*canEditCurrentBuildProject\s*\) \{\s*previewPanelRef.current\?\.openHistory\(\)/
  );

  // P1 #6 & P1 #5: InPlacePreviewModal uses real PreviewPanel runtimeOnly + lazy saved version diffs + non-owner loadRuntimeBuild fallback
  assert.match(inPlaceSrc, /<PreviewPanel[\s\S]*runtimeOnly/);
  assert.doesNotMatch(inPlaceSrc, /srcDoc=/);
  assert.match(inPlaceSrc, /loadBuildArtifactVersionFiles/);
  assert.match(inPlaceSrc, /loadRuntimeBuild/);
  assert.match(inPlaceSrc, /hasCodeAccess/);

  const chatMainSrc2 = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Main.tsx'),
    'utf8'
  );
  // P1 #8: ProjectChannelChatProvider stays mounted around Body + RightMenu without remounting
  assert.match(chatMainSrc2, /matchingLinkedProjectChannel/);
  assert.match(chatMainSrc2, /<ProjectChannelChatProvider[\s\S]*initialState=\{matchingLinkedProjectChannel\}/);
  assert.match(channelHeaderSrc, /if \(!bannedChat\)/);

  // P1 #3, #4, #5, #7: Build Studio AppHelper slot, real version diffs, codeWorkspaceAvailable gate, mobile tabs & solo return path
  assert.match(previewPanelSrc, /\(runtimeOnly \|\| hideToolbar\) && appHelperToolbarSlot/);
  assert.match(previewPanelSrc, /loadBuildArtifactVersionFiles/);
  assert.match(previewPanelSrc, /option\.value === 'code' \|\| option\.value === 'changes'/);
  assert.match(workspaceSrc, /appHelperToolbarSlot=\{appHelperSlotEl\}/);
  assert.match(workspaceSrc, /useBranchSendToOwner/);
  assert.match(chatPanelSrc, /Back to Team Channel/);
  assert.match(editorSrc, /onReturnToTeamChannel:/);
  assert.match(editorSrc, /onProjectChannelLinked=/);
  assert.match(editorSrc, /hideProjectChannel/);
  assert.match(editorSrc, /archivedForumModalOnly/);
});

test('Studio Channel Overhaul: distinct Chat Left Sidebar rows, pinned Lumine in Right Members, retired Lumine: Owner only dropdown, real Ask Lumine on any message, Branches & Model/Energy preserved, and warm flat Opt-In Card', () => {
  const leftChannelSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/LeftMenu/Channels/Channel.tsx'),
    'utf8'
  );
  const rightMembersSrc = fs.readFileSync(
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
  const stylesSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/styles.ts'),
    'utf8'
  );
  const rowSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/components/Build/ProjectChannel/ProjectMessageRow.tsx'
    ),
    'utf8'
  );
  const indexSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/index.tsx'),
    'utf8'
  );
  const chatContextSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ChatContext.tsx'),
    'utf8'
  );
  const msgBodySrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Chat/Message/MessageBody/index.tsx'
    ),
    'utf8'
  );
  const chatPanelSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Build/Editor/ChatPanel/index.tsx'),
    'utf8'
  );
  const editorSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Build/Editor/index.tsx'),
    'utf8'
  );
  const collabSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Build/Editor/CollaborationPanel/index.tsx'
    ),
    'utf8'
  );
  const toolbarSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Build/Editor/CollaborationPanel/Toolbar.tsx'
    ),
    'utf8'
  );
  const chatReducerSrc = fs.readFileSync(
    path.join(viteRoot, 'src/contexts/Chat/reducer.ts'),
    'utf8'
  );
  const chatSocketSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/App/Header/hooks/useAPISocket/useChatSocket.ts'
    ),
    'utf8'
  );

  // 1. Distinct Chat Left Sidebar row + Lumine sender preview + zero gradients
  assert.match(leftChannelSrc, /inset 3px 0 0 #4f46e5/);
  assert.match(leftChannelSrc, /background-color: #4f46e5;/);
  assert.match(
    leftChannelSrc,
    /\{isMovieChannel \? 'Movie' : 'Studio'\}\s*<\/span>/
  );
  assert.match(leftChannelSrc, /isLuminePreviewMessage/);
  assert.match(leftChannelSrc, /lumineSender\s*\?\s*'Lumine'/);
  assert.doesNotMatch(leftChannelSrc, /linear-gradient/);

  // 2. Pinned Lumine in Right Members sidebar beneath owner (single Lumine persona, same-origin avatar)
  assert.match(rightMembersSrc, /ZeroPic\/lumineAvatar/);
  assert.match(rightMembersSrc, /resolveLumineSidebarBadgeState/);
  assert.match(rightMembersSrc, /LuminePinnedMemberRow/);
  assert.match(rightMembersSrc, /Number\(member\.id\) === Number\(creatorId\)/);

  // 3. Retired Lumine: Owner only header dropdown + non-clipping 380px Studio header + zero gradients
  assert.ok(
    !stripSrc.includes('dutyControl') && !stripSrc.includes('Lumine On Duty'),
    'Loud purple Lumine: Owner only dropdown must be retired from ProjectStrip'
  );
  assert.match(stripSrc, /projectStripStudioTitleClass/);
  assert.match(stripSrc, /projectStripStudioMemberCountClass/);
  assert.doesNotMatch(stylesSrc, /linear-gradient/);

  // 4. Real owner-triggered Ask Lumine on EVERY human message (/build & /chat) + real reply persistence
  assert.match(rowSrc, /testIdPrefix="ask-lumine-btn"/);
  assert.match(rowSrc, /<AskLumineSplitButton/);
  assert.match(msgBodySrc, /testIdPrefix="chat-ask-lumine-btn"/);
  assert.match(chatContextSrc, /askLumineOnProjectChannelMessage/);
  assert.match(indexSrc, /askLumineOnProjectChannelMessage/);
  assert.match(indexSrc, /'Message your team\.\.\.'/);
  assert.match(
    fs.readFileSync(
      path.join(
        viteRoot,
        'src/components/Build/ProjectChannel/ProjectChannelLumineBody.tsx'
      ),
      'utf8'
    ),
    /LumineLiveActivityCard/
  );
  assert.match(editorSrc, /onArtifactVersionUpdated:/);

  // 5. Build Studio keeps Branches & Lumine Model/AI Energy accessible when Studio Channel is active
  assert.match(chatPanelSrc, /studio-channel-nav-toggle/);
  assert.match(chatPanelSrc, /label: 'Studio Channel'/);
  assert.match(chatPanelSrc, /label: 'Branches'/);
  assert.doesNotMatch(chatPanelSrc, /linear-gradient/);

  // 6. Warm flat Opt-In Card + non-overflowing select + single canonical Archive count
  assert.match(indexSrc, /ZeroPic\/lumineAvatar/);
  assert.match(indexSrc, /Start Team Channel/);
  assert.match(indexSrc, /Link Existing Group/);
  assert.ok(
    !indexSrc.includes('<code>lumine-cli</code>'),
    'Opt-in card hero must use kid-friendly plain copy without raw lumine-cli jargon'
  );
  assert.ok(
    !indexSrc.includes('Archived Forum ({archivedCount})'),
    'Duplicate Archived Forum button inside opt-in card must be removed'
  );
  assert.match(collabSrc, /canonicalArchivedForumCount/);
  assert.match(toolbarSrc, /toolbar-archive-btn/);

  // 7. Immediate Chat sidebar sync on activation / link / unlink
  assert.match(chatReducerSrc, /case 'UPSERT_PROJECT_CHANNEL_SUMMARY':/);
  assert.match(chatReducerSrc, /case 'UPDATE_CHANNEL_PROJECT_METADATA':/);
  assert.match(chatSocketSrc, /project_channel_created/);
  assert.match(chatSocketSrc, /project_channel_unlinked/);
  assert.match(indexSrc, /onUpsertProjectChannelSummary/);
});

test('Gate 2 regression (P0-2, P0-3, P1-2, P1-3, P2-3): terminalState failure detection, baseline Set vs Date.now() IDs, reply clamp, completion fallback, Try Option B launch, dismiss stops active run, isLumineSender guard, and strict reducer user guard', async () => {
  // P0-2: terminalState & error detection
  assert.equal(isProjectChannelRunFailed({ terminalState: 'error', error: null }), true);
  assert.equal(isProjectChannelRunFailed({ terminalState: 'stopped', error: null }), true);
  assert.equal(isProjectChannelRunFailed({ terminalState: null, error: 'Out of AI Energy' }), true);
  assert.equal(isProjectChannelRunFailed({ terminalState: 'complete', error: null }), false);

  // P0-3: baseline Set avoids Date.now() poisoning smaller DB message IDs
  const transientLocalId = Date.now();
  const baseline = new Set<number>([101, transientLocalId]);
  const selected = selectCompletedAssistantReply({
    messages: [
      { id: 101, role: 'assistant', content: 'Old persisted message' },
      { id: transientLocalId, role: 'assistant', content: 'Old transient local message' },
      { id: 45123, role: 'assistant', content: 'Added the cyan boost pad!' }
    ],
    baselineAssistantMessageIds: baseline,
    activeRunRequestId: null
  });
  assert.equal(selected, 'Added the cyan boost pad!');

  // P0-3: activeRunRequestId prevents misattributing an earlier queued run's reply
  assert.equal(
    selectCompletedAssistantReply({
      messages: [
        { id: 45120, role: 'assistant', requestId: 'req-earlier', content: 'Earlier run reply' }
      ],
      baselineAssistantMessageIds: new Set<number>(),
      activeRunRequestId: 'req-ours'
    }),
    undefined
  );
  assert.equal(
    selectCompletedAssistantReply({
      messages: [
        { id: 45120, role: 'assistant', requestId: 'req-earlier', content: 'Earlier run reply' },
        { id: 45121, role: 'assistant', requestId: 'req-ours', content: 'Our real run reply' }
      ],
      baselineAssistantMessageIds: new Set<number>(),
      activeRunRequestId: 'req-ours'
    }),
    'Our real run reply'
  );

  // P0-3: replyContent clamped to <= MAX_PROJECT_CHANNEL_REPLY_CHARS (3200)
  const clamped = selectCompletedAssistantReply({
    messages: [{ id: 500, role: 'assistant', content: 'x'.repeat(5000) }],
    baselineAssistantMessageIds: new Set<number>()
  });
  assert.equal(clamped?.length, MAX_PROJECT_CHANNEL_REPLY_CHARS);

  // P0-3: completion failure falls back to status: 'failed' without replyContent
  const calls: any[] = [];
  await finalizeProjectChannelRunWithFallback(
    async (payload) => {
      calls.push(payload);
      if (calls.length === 1) throw new Error('secret_detected');
    },
    {
      buildId: 363,
      messageId: 900,
      replyContent: 'some reply',
      status: 'preview_ready'
    }
  );
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1], {
    buildId: 363,
    messageId: 900,
    status: 'failed'
  });

  // Structural checks for P1-2, P1-3, P2-3
  const indexSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/index.tsx'),
    'utf8'
  );
  const chatContextSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ChatContext.tsx'),
    'utf8'
  );
  const editorSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Build/Editor/index.tsx'),
    'utf8'
  );
  const msgBodySrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Message/MessageBody/index.tsx'),
    'utf8'
  );
  const chatReducerSrc = fs.readFileSync(
    path.join(viteRoot, 'src/contexts/Chat/reducer.ts'),
    'utf8'
  );

  assert.match(indexSrc, /useProjectChannelLumineStream/);
  assert.match(editorSrc, /handleProjectChannelArtifactVersionUpdated/);
  assert.doesNotMatch(chatContextSrc, /approvedProjectChannelBuild/);
  assert.match(
    msgBodySrc,
    /message\?\.isLumineSender \|\| isLumineProjectChannelMeta\(projectChannelMeta\)/
  );
  assert.match(msgBodySrc, /canReplyToChatMessage\(capabilityMessage\) && !isLumineBuilding/);
  assert.match(
    chatReducerSrc,
    /case 'UPSERT_PROJECT_CHANNEL_SUMMARY':\s*\{\s*if \(!canonicalApplyOwnerMatchesBoundUser\(state, action\.userId\)\)/
  );
});
