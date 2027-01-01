const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const React = require('react');
const { transformSync } = require('esbuild');

const viteRoot = path.resolve(__dirname, '..');

// What a test doesn't name itself: packages and plain .ts helpers are the real
// ones, and other components and app contexts draw nothing. So a new import in
// the code under test needs no change here.
const Blank = () => null;
const blankModule = Object.create(
  new Proxy({}, { get: (_t, prop) => (prop === '__esModule' ? true : Blank) })
);

function loadOther(name, fromPath) {
  if (!/^(~\/|\.)/.test(name)) return require(name);
  const base = name.startsWith('~/')
    ? path.join(viteRoot, 'src', name.slice(2))
    : path.resolve(path.dirname(fromPath), name);
  const file = ['.ts', '.tsx', '/index.ts', '/index.tsx']
    .map((end) => base + end)
    .find((candidate) => existsSync(candidate));
  if (!file) throw new Error(`Can't find "${name}" from ${fromPath}`);
  const relPath = path.relative(viteRoot, file);
  // Contexts and the socket start the whole app.
  return file.endsWith('.tsx') || /^src\/(contexts|constants\/sockets)\//.test(relPath)
    ? blankModule
    : loadModule(relPath, {});
}

function loadModule(relPath, deps) {
  const fullPath = path.resolve(viteRoot, relPath);
  const loader = relPath.endsWith('.tsx') ? 'tsx' : 'ts';
  const code = transformSync(readFileSync(fullPath, 'utf8'), {
    loader,
    format: 'cjs',
    jsx: 'transform'
  }).code;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', 'navigator', 'document', code)(
    (name) => {
      return Object.hasOwn(deps, name) ? deps[name] : loadOther(name, fullPath);
    },
    mod,
    mod.exports,
    {},
    {}
  );
  return mod.exports;
}

const walk = (node) => {
  if (!React.isValidElement(node)) return [];
  return [node, ...React.Children.toArray(node.props?.children).flatMap(walk)];
};

const lumineReplyHelpers = loadModule(
  'src/components/Build/ProjectChannel/lumineReplyHelpers.ts',
  {}
);
const chatMessageCapabilities = loadModule(
  'src/helpers/chatMessageCapabilities.ts',
  {}
);
const chatPinsHelper = loadModule('src/helpers/chatPins.ts', {});

function makeProjectLumineMessage(overrides = {}) {
  return {
    id: 501,
    channelId: 88,
    userId: 7,
    username: 'mikey', // underlying msg_chats row stores founder userId
    profilePicUrl: '/founder.png',
    content:
      'Done! Here is what changed:\n\n1. **Responsive canvas** for mobile phones.\n2. Updated `hud.ts`.',
    timeStamp: 1700000500,
    isNotification: false,
    meta: {
      kind: 'lumine_reply',
      origin: 'lumine_cli',
      proposalStatus: 'preview_ready',
      approvedByUserId: 7,
      approvedAt: 1700000500,
      sourceMessageId: 500,
      artifactVersionId: 14,
      branchBuildId: null,
      runRequestId: 'pc-ask-1-500',
      diffSummary: {
        filesChanged: 2,
        addedLines: 45,
        removedLines: 12,
        paths: ['src/App.tsx', 'src/hud.ts']
      },
      cliMeta: { agentLabel: 'Antigravity' }
    },
    votes: {
      upvote_idea: 0,
      playtest_fixed: 2,
      playtest_bug: 0,
      viewerVotes: []
    },
    ...overrides
  };
}

test('/chat ActionButtons on a Lumine message exposes Reply, Emoji Reactions, Pin, Remove, Report — with Edit & Reward off', () => {
  const ActionMenuStub = () => null;
  const ReactionButtonStub = () => null;
  const pinnedCalls = [];
  const pinsCtx = {
    snapshot: { canManage: true, pinnedMessageIds: [] },
    savingId: null,
    setPin(messageId, pinned) {
      pinnedCalls.push({ messageId, pinned });
    }
  };
  const ActionButtons = loadModule(
    'src/containers/Chat/Message/MessageBody/ActionButtons.tsx',
    {
      react: {
        ...React,
        useMemo: (fn) => fn(),
        useCallback: (fn) => fn
      },
      '@emotion/css': require('@emotion/css'),
      './ActionMenu': ActionMenuStub,
      '~/components/Icon': () => null,
      '~/constants/css': { Color: { orange: () => '#f97316', logoBlue: () => '#2563eb', magenta: () => '#ec4899' } },
      '~/constants/defaultValues': { BOOKMARK_VIEWS: { AI: 'ai', ME: 'me' } },
      './ReactionButton': ReactionButtonStub,
      '../../Pins/context': { useChatPins: () => pinsCtx },
      '~/helpers/chatMessageCapabilities': chatMessageCapabilities
    }
  ).default;

  const replyTargetsSet = [];
  const replyClicks = [];
  const deleted = [];
  let reportOpened = 0;

  const projectMessage = makeProjectLumineMessage();
  const chatMessage = {
    id: 501,
    channelId: 88,
    userId: 7,
    username: 'mikey',
    content: projectMessage.content,
    timeStamp: projectMessage.timeStamp,
    isLumineSender: true
  };

  const replyTargetOverride =
    lumineReplyHelpers.buildChatReplyTargetFromProjectMessage(
      projectMessage,
      chatMessage
    );

  // Founder view: ReactionButton + Reply, Pin, Remove, Report (NO Edit, NO Reward)
  const founderTree = ActionButtons({
    currentChannelId: 88,
    dropdownShown: false,
    fileName: '',
    filePath: '',
    isAIChat: false,
    isAIMessage: false,
    isProjectChannelLumine: true,
    replyTargetOverride,
    isBanned: false,
    isCurrentlyStreaming: false,
    isDeleteOnlyBuildSuggestion: false,
    isInteractiveCard: false,
    canReply: true,
    canReact: true,
    canReport: true,
    isMenuButtonsAllowed: true,
    isRestricted: false,
    message: chatMessage,
    messageId: 501,
    myId: 7,
    onAddReaction: () => {},
    onBookmark: () => {},
    onDelete: (payload) => deleted.push(payload),
    onDropdownShown: () => {},
    onOpenRewardModal: () => {},
    onOpenReportModal: () => {
      reportOpened += 1;
    },
    onReplyClick: (target) => replyClicks.push(target),
    onSetIsEditing: () => {},
    onSetReactionsMenuShown: () => {},
    onSetReplyTarget: (payload) => replyTargetsSet.push(payload),
    reactionsMenuShown: false,
    recentThumbUrl: '',
    rewardAmount: 0,
    rewardColor: 'orange',
    targetMessage: null,
    thumbUrl: '',
    timeStamp: projectMessage.timeStamp,
    userCanDeleteThis: true,
    userCanEditThis: false,
    userCanRewardThis: false,
    userId: 7
  });

  const nodes = walk(founderTree);
  assert.ok(
    nodes.some((n) => n.type === ReactionButtonStub),
    'Emoji ReactionButton must render on Lumine messages'
  );
  const menuNode = nodes.find((n) => n.type === ActionMenuStub);
  assert.ok(menuNode, 'Top-right ActionMenu must render on Lumine messages');

  const itemIds = menuNode.props.items.map((i) => i.id);
  assert.deepEqual(itemIds, ['reply', 'pin', 'remove', 'report']);
  assert.ok(!itemIds.includes('edit'), 'Edit must stay off on Lumine AI messages');
  assert.ok(!itemIds.includes('reward'), 'Reward must stay off on Lumine AI messages');

  // Clicking top-right Reply sets replyTarget with isLumineSender: true and username: 'Lumine'
  const replyItem = menuNode.props.items.find((i) => i.id === 'reply');
  replyItem.onClick();
  assert.equal(replyTargetsSet.length, 1);
  assert.equal(replyTargetsSet[0].target.isLumineSender, true);
  assert.equal(replyTargetsSet[0].target.username, 'Lumine');
  assert.equal(replyTargetsSet[0].target.profilePicUrl, null);
  assert.equal(replyClicks[0].isLumineSender, true);

  // Clicking Pin, Remove, Report invoke their standard handlers
  menuNode.props.items.find((i) => i.id === 'pin').onClick();
  assert.deepEqual(pinnedCalls, [{ messageId: 501, pinned: true }]);

  menuNode.props.items.find((i) => i.id === 'remove').onClick();
  assert.equal(deleted[0].messageId, 501);

  menuNode.props.items.find((i) => i.id === 'report').onClick();
  assert.equal(reportOpened, 1);
});

test('ProjectChannelLumineBody renders Markdown + preview/feedback pills and NEVER renders a bottom-left Reply pill', () => {
  const RichTextStub = ({ children }) => React.createElement('div', { 'data-richtext': '1' }, children);
  const stylesStub = new Proxy({}, { get: (_t, prop) => `cls-${String(prop)}` });
  const ProjectChannelLumineBody = loadModule(
    'src/components/Build/ProjectChannel/ProjectChannelLumineBody.tsx',
    {
      react: React,
      '~/components/Icon': ({ icon }) => React.createElement('i', { 'data-icon': icon }),
      '~/components/Texts/RichText': RichTextStub,
      './styles': stylesStub
    }
  ).default;

  const projectMsg = makeProjectLumineMessage();
  const tree = ProjectChannelLumineBody({
    surface: 'chat',
    messageId: projectMsg.id,
    content: projectMsg.content,
    projectMessage: projectMsg,
    ownerUsername: 'mikey',
    isFounder: true,
    onInspectPreview: () => {},
    onInspectDiff: () => {},
    onToggleVote: () => {}
  });

  const nodes = walk(tree);
  assert.ok(
    nodes.some((n) => n.type === RichTextStub && n.props.isAIMessage === true),
    'Lumine body must render canonical RichText with isAIMessage'
  );
  assert.ok(
    nodes.some((n) => n.props?.['data-testid'] === 'try-preview-btn-501'),
    'Try Preview button must remain intact'
  );
  assert.ok(
    nodes.some((n) => n.props?.['data-testid'] === 'files-changed-btn-501'),
    'files changed button must remain intact'
  );
  const buttons = nodes.filter((n) => n.type === 'button');
  assert.ok(
    !buttons.some((b) => String(b.props?.['data-testid'] || '').startsWith('reply-')),
    '/chat Lumine body must NOT render a bottom-left Reply pill'
  );
});

test('Studio ProjectMessageRow uses subtle top-right hover Reply icon button (no bottom-left Reply pill)', () => {
  const stylesStub = new Proxy({}, { get: (_t, prop) => `cls-${String(prop)}` });
  const LumineBodyStub = () => React.createElement('div', { 'data-stub': 'lumine-body' });
  const ProjectMessageRow = loadModule(
    'src/components/Build/ProjectChannel/ProjectMessageRow.tsx',
    {
      react: React,
      '~/components/Icon': ({ icon }) => React.createElement('i', { 'data-icon': icon }),
      '~/components/ZeroPic/lumineAvatar': {
        LUMINE_AVATAR_URL: '/img/lumine-avatar.jpg',
        handleLumineAvatarError: () => {}
      },
      './ProjectChannelLumineBody': LumineBodyStub,
      './lumineReplyHelpers': lumineReplyHelpers,
      './styles': stylesStub
    }
  ).default;

  const replied = [];
  const lumineMsg = makeProjectLumineMessage();
  const tree = ProjectMessageRow({
    surface: 'studio',
    message: lumineMsg,
    ownerUsername: 'mikey',
    isFounder: true,
    actionBusyId: '',
    onApproveProposal: () => {},
    onTryOptionB: () => {},
    onHandToCli: () => {},
    onOpenCliGuide: () => {},
    onInspectPreview: () => {},
    onInspectDiff: () => {},
    onToggleVote: () => {},
    onReply: (m) => replied.push(m)
  });

  const nodes = walk(tree);
  const replyBtn = nodes.find(
    (n) => n.type === 'button' && n.props?.['data-testid'] === 'reply-lumine-btn-501'
  );
  assert.ok(replyBtn, 'Studio Lumine row must render top-right hover Reply icon button');
  assert.match(replyBtn.props.className, /pc-studio-reply-btn/);
  assert.match(replyBtn.props.className, /cls-studioTopRightReplyBtnClass/);
  assert.equal(replyBtn.props['aria-label'], 'Reply to Lumine');

  // Icon-only subtle button (no text "Reply" pill crowding bottom actions)
  const childArray = React.Children.toArray(replyBtn.props.children);
  assert.equal(childArray.length, 1);
  assert.equal(childArray[0].props.icon, 'reply');

  replyBtn.props.onClick();
  assert.equal(replied.length, 1);
  assert.equal(replied[0].id, 501);

  // While building, Studio reply button stays hidden
  const buildingTree = ProjectMessageRow({
    surface: 'studio',
    message: {
      ...lumineMsg,
      meta: { ...lumineMsg.meta, proposalStatus: 'building' }
    },
    ownerUsername: 'mikey',
    isFounder: true,
    actionBusyId: '',
    onApproveProposal: () => {},
    onTryOptionB: () => {},
    onHandToCli: () => {},
    onOpenCliGuide: () => {},
    onInspectPreview: () => {},
    onInspectDiff: () => {},
    onToggleVote: () => {},
    onReply: (m) => replied.push(m)
  });
  assert.ok(
    !walk(buildingTree).some((n) => n.props?.['data-testid'] === 'reply-lumine-btn-501'),
    'Reply button should not show on an in-flight building card'
  );
});

test('Pinned Lumine messages label author as Lumine (never founder username)', () => {
  assert.equal(
    chatPinsHelper.chatPinAuthorLabel({ username: 'mikey', isLumineSender: true }),
    'Lumine'
  );
  assert.equal(
    chatPinsHelper.chatPinAuthorLabel({ username: 'mikey', isLumineSender: false }),
    'mikey'
  );

  const pinsDialogSrc = readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Pins/PinsDialog.tsx'),
    'utf8'
  );
  assert.match(pinsDialogSrc, /chatPinAuthorLabel\(pin\)/);
  assert.match(pinsDialogSrc, /pin\.isLumineSender/);
});

test('/chat Message/index.tsx routes Project Channel messages through standard MessageBody with full chrome & reactions', () => {
  const messageIdxSrc = readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Message/index.tsx'),
    'utf8'
  );
  const messageBodySrc = readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Message/MessageBody/index.tsx'),
    'utf8'
  );

  assert.ok(
    !messageIdxSrc.includes('<ProjectMessageRow'),
    'Chat/Message/index.tsx must NOT bypass MessageBody to ProjectMessageRow'
  );
  assert.match(messageBodySrc, /isProjectChannelLumine/);
  assert.match(messageBodySrc, /<ProjectChannelLumineBody[\s\S]*\{cardReactions\}/);
  assert.match(
    messageBodySrc,
    /\(Number\(userId\) !== Number\(myId\) \|\| isProjectChannelLumine\)/
  );
  assert.match(
    messageBodySrc,
    /if \(isProjectChannelLumine\) \{\s*return false;\s*\}/
  );
  assert.match(
    messageBodySrc,
    /reportedUser=\{\s*isProjectChannelLumine\s*\?\s*\{\s*id:\s*0,\s*username:\s*'Lumine'\s*\}/
  );
});

test('useProjectChannelLumineStream prunes deleted messages and ignores late stream deltas after chat_message_deleted', () => {
  const canonicalTextStream = loadModule(
    'src/helpers/canonicalTextStream.ts',
    {}
  );
  const lumineStreamState = loadModule(
    'src/components/Build/ProjectChannel/lumineStreamState.ts',
    {
      '~/helpers/canonicalTextStream': canonicalTextStream
    }
  );

  // Lightweight deterministic React hook harness
  let stateValue;
  let stateInitialized = false;
  const refs = [];
  const effects = [];
  let refCursor = 0;
  let effectCursor = 0;

  const reactMock = {
    ...React,
    useState(init) {
      if (!stateInitialized) {
        stateValue = typeof init === 'function' ? init() : init;
        stateInitialized = true;
      }
      const setState = (updater) => {
        stateValue =
          typeof updater === 'function' ? updater(stateValue) : updater;
      };
      return [stateValue, setState];
    },
    useRef(init) {
      const idx = refCursor++;
      if (!refs[idx]) refs[idx] = { current: init };
      return refs[idx];
    },
    useMemo: (fn) => fn(),
    useEffect(fn, deps) {
      const idx = effectCursor++;
      const prev = effects[idx];
      const changed =
        !prev ||
        !deps ||
        deps.length !== prev.deps?.length ||
        deps.some((d, i) => !Object.is(d, prev.deps[i]));
      if (changed) {
        prev?.cleanup?.();
        const cleanup = fn();
        effects[idx] = { deps, cleanup };
      }
    }
  };

  const { useProjectChannelLumineStream } = loadModule(
    'src/components/Build/ProjectChannel/useProjectChannelLumineStream.ts',
    {
      react: reactMock,
      '~/constants/sockets/api': { socket: null },
      './lumineStreamState': lumineStreamState
    }
  );

  const listeners = new Map();
  const mockSocket = {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
    },
    off(event, fn) {
      listeners.get(event)?.delete(fn);
    },
    emit(event, payload) {
      for (const fn of listeners.get(event) || []) fn(payload);
    }
  };

  const render = (channelId, messages) => {
    refCursor = 0;
    effectCursor = 0;
    return useProjectChannelLumineStream({
      channelId,
      messages,
      socketClient: mockSocket
    });
  };

  render(88, []);
  // 1. Live stream starts for building Lumine message 501
  mockSocket.emit('project_channel_lumine_stream', {
    channelId: 88,
    buildId: 42,
    messageId: 501,
    runRequestId: 'req-501',
    kind: 'status',
    status: 'Working...',
    updatedAt: 1000
  });
  assert.equal(stateValue.has(501), true);

  // 2. Message 501 is deleted -> immediately pruned from liveRunsByMessageId
  mockSocket.emit('chat_message_deleted', {
    channelId: 88,
    messageId: 501
  });
  assert.equal(stateValue.has(501), false);

  // 3. Late stream delta arrives for deleted message 501 -> ignored (must not re-insert!)
  mockSocket.emit('project_channel_lumine_stream', {
    channelId: 88,
    buildId: 42,
    messageId: 501,
    runRequestId: 'req-501',
    kind: 'reply_delta',
    replyDelta: 'late chunk',
    updatedAt: 1005
  });
  assert.equal(stateValue.has(501), false);
  assert.equal(stateValue.size, 0);

  // 4. Switching channels resets deletedMessageIdsRef cleanly
  render(99, []);
  mockSocket.emit('project_channel_lumine_stream', {
    channelId: 99,
    buildId: 43,
    messageId: 501,
    runRequestId: 'req-99',
    kind: 'status',
    status: 'Planning...',
    updatedAt: 2000
  });
  assert.equal(stateValue.has(501), true);
});
