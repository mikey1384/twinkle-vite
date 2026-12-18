import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { LUMINE_DUTY_MODE_OPTIONS } from '../src/components/Build/ProjectChannel/types';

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

  // /chat: Native DisplayedMessages + PinAwareMessageInput preserved, single consolidated header row (no stacked ProjectStrip in ChatContext!)
  assert.match(chatContentSrc, /ProjectChannelChatProvider/);
  assert.match(chatContentSrc, /<DisplayedMessages/);
  assert.match(chatContentSrc, /<PinAwareMessageInput/);
  assert.match(
    chatContentSrc,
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
  assert.match(chatMsgSrc, /<ProjectMessageRow/);

  // /build Studio: ArtifactWorkspaceShell (mode="page") + unified ProjectChannel as MAIN left pane
  assert.match(workspaceSrc, /ArtifactWorkspaceShell/);
  assert.match(workspaceSrc, /mode="page"/);
  assert.match(workspaceSrc, /id: 'changes'/);
  assert.match(chatPanelSrc, /unifiedProjectChannelActive/);
  assert.match(editorSrc, /unifiedProjectChannelActive:/);
  assert.match(editorSrc, /handleLaunchApprovedProjectChannelBuild/);
  assert.match(editorSrc, /completeProjectChannelProposal/);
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

  // Official Lumine portrait (Star Lantern Golem) used in both message rows and CLI guide modal
  assert.match(rowSrc, /ZeroPic\/lumine-full\.png/);
  assert.match(modalSrc, /ZeroPic\/lumine-full\.png/);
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
  assert.match(rowSrc, /Approve & Build Preview/);
  assert.match(rowSrc, /Waiting for \{ownerUsername\} to approve/);
  assert.match(rowSrc, /files'\} changed/);
  assert.match(rowSrc, /Works great/);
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
  const contentSrc = fs.readFileSync(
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

  // P0 #1: ChatContext checks runRequestId + buildPrompt and passes buildPrompt to Editor
  assert.match(chatContextSrc, /res\?\.runRequestId && res\?\.buildPrompt/);
  assert.match(chatContextSrc, /buildPrompt:\s*res\.buildPrompt/);
  assert.doesNotMatch(chatContextSrc, /approvedPrompt/);
  // P2: Live ordinary messages inside InPlacePreviewModal side rail
  assert.match(chatContextSrc, /new_message_received/);

  // P0 #2: CliGuideModal renders into ArtifactWorkspaceShell top-layer portal
  assert.match(cliGuideSrc, /useArtifactWorkspacePortalContainer/);
  assert.match(cliGuideSrc, /portalTarget=\{resolvedPortalTarget\}/);
  assert.match(chatContextSrc, /onPortalContainerChange=\{setInPlacePortalContainer\}/);
  assert.match(chatContextSrc, /portalTarget=\{\s*inPlacePreview\.open \? inPlacePortalContainer : undefined/);

  // P1 #6 & P1 #5: InPlacePreviewModal uses real PreviewPanel runtimeOnly + lazy saved version diffs + non-owner loadRuntimeBuild fallback
  assert.match(inPlaceSrc, /<PreviewPanel[\s\S]*runtimeOnly/);
  assert.doesNotMatch(inPlaceSrc, /srcDoc=/);
  assert.match(inPlaceSrc, /loadBuildArtifactVersionFiles/);
  assert.match(inPlaceSrc, /loadRuntimeBuild/);
  assert.match(inPlaceSrc, /hasCodeAccess/);

  // P1 #8: ProjectChannelChatProvider stays mounted around headerAndMessages without remounting
  assert.match(contentSrc, /matchingLinkedProjectChannel/);
  assert.match(contentSrc, /<ProjectChannelChatProvider[\s\S]*initialState=\{matchingLinkedProjectChannel\}/);
  assert.match(channelHeaderSrc, /if \(!banned\?\.chat\)/);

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
