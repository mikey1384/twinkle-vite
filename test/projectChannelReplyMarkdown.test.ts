import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { unified } from 'unified';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import {
  buildChatReplyTargetFromProjectMessage,
  formatCompactReplyPreviewText,
  getLumineReplyBarCue,
  isLumineProjectChannelMeta,
  isLumineReplyTarget,
  resolveActiveProjectChannelRunnerLabel
} from '../src/components/Build/ProjectChannel/lumineReplyHelpers';
import type {
  ProjectChannelCliDutySummary,
  ProjectChannelMessage
} from '../src/components/Build/ProjectChannel/types';

const viteRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);

function makeLumineMessage(
  overrides: Partial<ProjectChannelMessage> = {}
): ProjectChannelMessage {
  return {
    id: 401,
    channelId: 88,
    userId: 7,
    username: 'Mikey', // msg_chats stores founder userId on Lumine rows!
    profilePicUrl: '/founder.png',
    content:
      'Here are 2 quick wins:\n\n1. **Give the game more room on phones.**\n2. Use `clamp()` for the HUD bar.',
    timeStamp: 1700000500,
    isNotification: false,
    meta: {
      kind: 'lumine_reply',
      origin: 'lumine_agent',
      proposalStatus: 'preview_ready',
      approvedByUserId: 7,
      approvedAt: 1700000500,
      sourceMessageId: 400,
      artifactVersionId: 12,
      branchBuildId: null,
      runRequestId: 'pc-ask-1-400',
      diffSummary: null,
      cliMeta: null
    },
    votes: {
      upvote_idea: 0,
      playtest_fixed: 0,
      playtest_bug: 0,
      viewerVotes: []
    },
    ...overrides
  };
}

test('isLumineReplyTarget and buildChatReplyTargetFromProjectMessage always expose Lumine identity instead of founder username', () => {
  const lumineMsg = makeLumineMessage();

  assert.equal(isLumineProjectChannelMeta(lumineMsg.meta), true);
  assert.equal(
    isLumineProjectChannelMeta({ kind: 'cli_prompt', origin: 'lumine_cli' }),
    false
  );
  assert.equal(
    isLumineProjectChannelMeta({ kind: 'preview_release', origin: 'lumine_cli' }),
    false
  );
  assert.equal(
    isLumineProjectChannelMeta({ kind: 'share_grant_notice', origin: 'lumine_agent' }),
    false
  );
  assert.equal(
    isLumineProjectChannelMeta({ kind: null, origin: 'lumine_cli' }),
    true
  );
  assert.equal(isLumineReplyTarget(lumineMsg, lumineMsg), true);

  // Even when underlying msg_chats row has founder username "Mikey" and userId 7,
  // replying to a Lumine bubble MUST carry username: "Lumine" and isLumineSender: true
  const replyTarget = buildChatReplyTargetFromProjectMessage(lumineMsg, {
    id: 401,
    userId: 7,
    username: 'Mikey',
    content: lumineMsg.content
  });
  assert.equal(replyTarget.username, 'Lumine');
  assert.equal(replyTarget.isLumineSender, true);
  assert.equal(replyTarget.profilePicUrl, null);
  assert.equal(isLumineReplyTarget(replyTarget), true);

  // Plain human message keeps member identity
  const humanMsg = makeLumineMessage({
    id: 402,
    userId: 99,
    username: 'Blackstar',
    meta: null
  });
  assert.equal(isLumineReplyTarget(humanMsg, humanMsg), false);
  const humanTarget = buildChatReplyTargetFromProjectMessage(humanMsg);
  assert.equal(humanTarget.username, 'Blackstar');
  assert.equal(humanTarget.isLumineSender, false);
});

test('getLumineReplyBarCue shows runner cue for owner and plain "Replying to Lumine" for teammates', () => {
  const cliDutyWithAntigravity: ProjectChannelCliDutySummary = {
    defaultCliAgentId: 42,
    agents: [
      {
        id: 42,
        buildId: 12,
        ownerUserId: 7,
        ownerUsername: 'Mikey',
        agentName: 'Antigravity',
        providerLabel: 'Gemini CLI',
        isEnabled: true,
        isOnline: true,
        activeWatcherCount: 1
      }
    ]
  };

  // Owner + Built-in default
  assert.deepEqual(
    getLumineReplyBarCue({
      isLumineTarget: true,
      isFounder: true,
      cliDuty: { defaultCliAgentId: null, agents: [] }
    }),
    {
      senderLabel: 'Lumine',
      cueText: 'Replying to Lumine · will prompt Built-in Lumine',
      willPrompt: true,
      runnerLabel: 'Built-in Lumine'
    }
  );

  // Owner + Duty CLI default (Antigravity)
  assert.deepEqual(
    getLumineReplyBarCue({
      isLumineTarget: true,
      isFounder: true,
      cliDuty: cliDutyWithAntigravity
    }),
    {
      senderLabel: 'Lumine',
      cueText: 'Replying to Lumine · will prompt Antigravity',
      willPrompt: true,
      runnerLabel: 'Antigravity'
    }
  );

  // Disabled default CLI agent falls back to Built-in Lumine
  assert.equal(
    resolveActiveProjectChannelRunnerLabel({
      defaultCliAgentId: 42,
      agents: [{ ...cliDutyWithAntigravity.agents[0], isEnabled: false }]
    }),
    'Built-in Lumine'
  );

  // Teammate replying to Lumine -> plain cue without "will prompt"
  const teammateCue = getLumineReplyBarCue({
    isLumineTarget: true,
    isFounder: false,
    cliDuty: cliDutyWithAntigravity
  });
  assert.deepEqual(teammateCue, {
    senderLabel: 'Lumine',
    cueText: 'Replying to Lumine',
    willPrompt: false,
    runnerLabel: null
  });
  assert.ok(!teammateCue.cueText.includes('will prompt'));

  // Non-Lumine target -> null
  assert.equal(
    getLumineReplyBarCue({
      isLumineTarget: false,
      isFounder: true,
      cliDuty: cliDutyWithAntigravity
    }),
    null
  );
});

test('Lumine Project Channel Markdown pipeline renders bold, numbered lists, inline code without raw ** tokens and stays XSS-safe', async () => {
  const sampleMarkdown = [
    'Here is my plan:',
    '',
    '1. **Give the game more room on phones.**',
    '2. Update `App.tsx` with a responsive canvas.',
    '',
    '<script>window.__xss=1</script><img src=x onerror=alert(1)>'
  ].join('\n');

  // Same unified + remarkParse + remarkGfm + remarkRehype (allowDangerousHtml: false default)
  // pipeline used by RichText/Markdown
  const html = String(
    await unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkRehype)
      .use(rehypeStringify)
      .process(sampleMarkdown)
  );

  assert.match(html, /<ol>/);
  assert.match(html, /<strong>Give the game more room on phones\.<\/strong>/);
  assert.match(html, /<code>App\.tsx<\/code>/);
  assert.ok(!html.includes('**Give the game'));
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('onerror=alert(1)'));

  // Compact reply preview strips raw markdown markers cleanly
  const compact = formatCompactReplyPreviewText(
    '1. **Give the game more room on phones.** Use `clamp()`.'
  );
  assert.equal(compact, '1. Give the game more room on phones. Use clamp().');
  assert.ok(!compact.includes('**'));
});

test('Chat & Studio components wire canonical RichText Markdown, Reply actions, Lumine reply identity, and non-blocking auto-prompt updates', () => {
  const projectMessageRowSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ProjectMessageRow.tsx'),
    'utf8'
  );
  const lumineBodySrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/components/Build/ProjectChannel/ProjectChannelLumineBody.tsx'
    ),
    'utf8'
  );
  const targetPreviewSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Chat/Body/MessagesContainer/TargetMessagePreview/TargetMessage.tsx'
    ),
    'utf8'
  );
  const quotedBubbleSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Chat/Message/MessageBody/TargetMessage/TextMessage/index.tsx'
    ),
    'utf8'
  );
  const chatMessageBodySrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Message/MessageBody/index.tsx'),
    'utf8'
  );
  const chatActionButtonsSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Chat/Message/MessageBody/ActionButtons.tsx'
    ),
    'utf8'
  );
  const messagesContentSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Body/MessagesContainer/Content.tsx'),
    'utf8'
  );
  const studioChannelSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/index.tsx'),
    'utf8'
  );
  const optimisticSaveSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/Chat/Message/MessageBody/hooks/useOptimisticSave.ts'
    ),
    'utf8'
  );

  // ProjectChannelLumineBody uses canonical RichText with isAIMessage; Studio ProjectMessageRow has top-right Reply icon
  assert.match(lumineBodySrc, /import RichText from '~\/components\/Texts\/RichText'/);
  assert.match(lumineBodySrc, /<RichText[\s\S]*isAIMessage/);
  assert.match(projectMessageRowSrc, /reply-lumine-btn-/);
  assert.match(projectMessageRowSrc, /pc-studio-reply-btn/);

  // /chat TargetMessagePreview and quoted bubble check isLumineReplyTarget and show Lumine cue
  assert.match(targetPreviewSrc, /isLumineReplyTarget/);
  assert.match(targetPreviewSrc, /getLumineReplyBarCue/);
  assert.match(targetPreviewSrc, /chat-lumine-reply-cue/);
  assert.match(quotedBubbleSrc, /isLumineReplyTarget/);
  assert.match(quotedBubbleSrc, /quoted-lumine-sender-/);

  // /chat MessageBody + ActionButtons wire standard top-right Reply with Lumine identity
  assert.match(chatMessageBodySrc, /<ProjectChannelLumineBody/);
  assert.match(chatMessageBodySrc, /buildChatReplyTargetFromProjectMessage/);
  assert.match(chatActionButtonsSrc, /replyTargetOverride/);
  assert.match(chatActionButtonsSrc, /isProjectChannelLumine/);

  // /chat Main wraps Body (message list + composer) and RightMenu inside ProjectChannelChatProvider
  const chatMainSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Main.tsx'),
    'utf8'
  );
  const providerOpenIdx = chatMainSrc.indexOf('<ProjectChannelChatProvider');
  const bodyIdx = chatMainSrc.indexOf('<Body');
  const rightMenuIdx = chatMainSrc.indexOf('<RightMenu');
  const providerCloseIdx = chatMainSrc.indexOf('</ProjectChannelChatProvider>');
  assert.ok(
    providerOpenIdx > 0 &&
      providerOpenIdx < bodyIdx &&
      bodyIdx < rightMenuIdx &&
      rightMenuIdx < providerCloseIdx,
    'ProjectChannelChatProvider must wrap Body (message list + composer) and RightMenu'
  );
  assert.match(messagesContentSrc, /data-chat-composer/);

  // Studio ProjectChannel renders StudioReplyBar, sends targetMessageId, and clears stale replyTarget on build/channel switch
  assert.match(studioChannelSrc, /<StudioReplyBar/);
  assert.match(studioChannelSrc, /targetMessageId/);
  assert.match(
    studioChannelSrc,
    /useEffect\(\(\) => \{\s*setReplyTarget\(null\);[^}]*\}, \[activeBuildIdForReset, activeChannelIdForReset\]\)/
  );
  const inPlaceModalSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/InPlacePreviewModal.tsx'),
    'utf8'
  );
  assert.match(
    inPlaceModalSrc,
    /useEffect\(\(\) => \{\s*setReplyTarget\(null\);\s*\}, \[activeModalBuildId, activeModalChannelId\]\)/
  );
  assert.match(inPlaceModalSrc, /else \{\s*setReplyTarget\(null\);/);

  // useOptimisticSave handles lumineAutoPrompt live message & non-blocking status
  assert.match(optimisticSaveSrc, /lumineAutoPrompt/);
});
