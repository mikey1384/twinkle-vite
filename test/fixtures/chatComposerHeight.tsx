import React, { useMemo, useReducer, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { library } from '@fortawesome/fontawesome-svg-core';
import { fas } from '@fortawesome/pro-solid-svg-icons';
import '~/styles.css';
import { AppContextProvider, KeyContext, useChatContext } from '~/contexts';
import { ChatContext, initialChatState } from '~/contexts/Chat';
import ChatReducer from '~/contexts/Chat/reducer';
import ChatActions from '~/contexts/Chat/actions';
import { RootThemeProvider } from '~/theme/RootThemeProvider';
import { getThemeRoles } from '~/theme';
import { ToastProvider } from '~/contexts/Toast';
import LocalContext from '~/containers/Chat/Context';
import Body from '~/containers/Chat/Body';
import LeftMenuLayout from '~/containers/Chat/LeftMenu/Layout';
import { chatPanelClass, chatWorkspaceClass } from '~/containers/Chat/containers';
import { ProjectChannelChatProvider } from '~/components/Build/ProjectChannel/ChatContext';
import { publishTerminalChatRecovery } from '~/helpers/chatSelectedChannelRecovery';
// handleScrollToBottom as it stands in Chat/Main.tsx.
import mainScrollToBottom from 'main-scroll';

// The whole chat body as the site builds it: header, message list, composer,
// call screen. Only the server, the sockets and the two side menus' contents
// are not real; the menus take their real widths.
library.add(fas as any);
const ME = 5;
const FRIEND = 61;
const ZERO = 13;
const CHANNEL = 900;
const win = window as any;
const chatCase = win.chatCase || 'channel';
const has = (word: string) => chatCase.split(' ').includes(word);
const team = has('team');
const zero = has('energy') || has('aiCall');
const twoPeople = zero || has('dm') || has('blocked');
const partner = zero
  ? { id: ZERO, username: 'Zero' }
  : twoPeople
    ? { id: FRIEND, username: 'jun' }
    : undefined;
const topic = { id: 3, content: 'What should we build next?', userId: ME };
const lines = [
  'The canyon mission feels a lot better now.',
  'Can we make the tanks a little slower on hills?',
  'Yes, I will look at it after school.',
  'The bridge part is hard but fair.',
  'What if the last wave came from behind?'
];
const rows = Array.from({ length: 24 }, (_, i) => ({
  id: 124 - i,
  channelId: CHANNEL,
  userId: i % 2 ? partner?.id || FRIEND : ME,
  username: i % 2 ? partner?.username || 'jun' : 'me',
  content: lines[(24 - i) % lines.length],
  timeStamp: 1766700000 - i * 900,
  isLoaded: true
}));

const board = Array.from({ length: 64 }, () => ({}));
const chessState = {
  board: Object.assign([...board], {
    3: { type: 'king', color: 'white' },
    59: { type: 'king', color: 'black' }
  }),
  playerColors: { [ME]: 'white', [FRIEND]: 'black' },
  move: { by: ME, number: 1, from: 'e1', to: 'e2' },
  fallenPieces: { white: [], black: [] }
};
const channel: any = {
  id: CHANNEL,
  pathId: CHANNEL,
  channelName: 'Game Friends',
  creatorId: ME,
  twoPeople,
  allMemberIds: twoPeople ? [ME, partner!.id] : [ME, FRIEND, 62],
  members: [{ id: ME, username: 'me' }, partner || { id: FRIEND, username: 'jun' }],
  messageIds: rows.map((row) => row.id),
  messagesObj: Object.fromEntries(rows.map((row) => [row.id, row])),
  numUnreads: 0,
  loaded: true,
  ...(team ? { projectChannel: { buildId: 1 } } : {}),
  legacyTopicObj: topic,
  ...(has('catchingUp') ? { isReloadRequired: true } : {})
};
const project: any = team
  ? {
      build: {
        id: 1,
        title: 'Canyon Game',
        slug: 'canyon',
        isPublic: true,
        thumbnailUrl: null,
        publishedArtifactVersionId: 1,
        latestVersionNumber: 1,
        ownerId: ME,
        ownerUsername: 'me',
        archivedForumThreadCount: 0
      },
      link: {
        id: 1,
        buildId: 1,
        channelId: CHANNEL,
        channelKind: 'studio_private',
        lumineDutyMode: 'ask',
        legacyChatCutoffId: null,
        createdAt: 1
      },
      channel: {
        id: CHANNEL,
        pathId: CHANNEL,
        channelName: 'Canyon Game',
        memberCount: 3,
        isPrivateGroup: true,
        ownerId: ME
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
    }
  : null;

const never = () => new Promise(() => {});
const energy = {
  energyPercent: 3,
  energySegments: 5,
  energySegmentsRemaining: 1,
  energyRemaining: 3,
  canRecharge: true,
  resetCost: 100,
  currentMode: 'full_quality'
};
win.requests = {
  getAiEnergyPolicy: async () => ({ aiUsagePolicy: energy }),
  loadBlockedUsers: async () => ({
    blockedUsers: has('blocked') ? [{ id: FRIEND, username: 'jun' }] : []
  })
};
if (has('alert')) {
  publishTerminalChatRecovery({
    channelId: CHANNEL,
    failedAttempts: 3,
    occurredAt: Date.now(),
    recoveryId: 'test',
    reason: 'request_failure',
    userId: ME
  } as any);
}

function Chat() {
  const state = useChatContext((v: any) => v.state);
  const actions = useChatContext((v: any) => v.actions);
  const MessagesRef = useRef<any>(null);
  const toBottom = useMemo(() => mainScrollToBottom(MessagesRef), []);
  const [call, setCall] = useState(has('call'));
  const local = useMemo(
    () => ({
      actions: new Proxy(actions, {
        get: (target, name) => target[name] || (() => {})
      }),
      requests: new Proxy({}, { get: () => never }),
      state: {
        ...state,
        aiCallChannelId: has('aiCall') ? CHANNEL : null,
        allFavoriteChannelIds: {},
        allRanks: [],
        channelOnCall: call
          ? {
              id: CHANNEL,
              imCalling: true,
              callReceived: true,
              members: { [ME]: true, [FRIEND]: true }
            }
          : {},
        channelPathIdHash: { [CHANNEL]: CHANNEL },
        chatStatus: {},
        filesBeingUploaded: {},
        reconnecting: has('catchingUp'),
        selectedChannelId: CHANNEL,
        socketConnected: !has('offline'),
        userObj: {}
      },
      onFileUpload: () => {}
    }),
    [actions, state, call]
  );
  win.chat = {
    list: () => MessagesRef.current,
    call: setCall,
    target: (kind: string) => {
      const channelId = CHANNEL;
      // The composer shows one target at a time, so clear the others first.
      actions.onSetReplyTarget({ channelId, target: null });
      actions.onSetChessTarget({ channelId, target: null });
      actions.onSetIsRespondingToSubject({
        channelId,
        isResponding: kind === 'topic'
      });
      if (kind === 'chess')
        actions.onSetChessTarget({ channelId, messageId: 1, target: chessState });
      if (kind === 'reply')
        actions.onSetReplyTarget({ channelId, target: rows[1] });
      if (kind === 'longReply')
        actions.onSetReplyTarget({
          channelId,
          target: { ...rows[1], content: lines.join(' ').repeat(20) }
        });
    },
    receive: (content: string) => {
      const id = 1000 + state.channelsObj[CHANNEL].messageIds.length;
      actions.onReceiveMessage({
        message: {
          id,
          channelId: CHANNEL,
          userId: FRIEND,
          username: 'jun',
          content,
          timeStamp: 1766700000 + id
        },
        pageVisible: true,
        usingChat: true,
        currentSubchannelId: 0,
        newMembers: []
      });
    }
  };
  return (
    <LocalContext.Provider value={local as any}>
      <div data-chat-workspace className={chatWorkspaceClass}>
        <LeftMenuLayout
          controls={null}
          filters={null}
          channels={null}
          channelNavigation={team ? <div /> : undefined}
        />
        <Body
          key={CHANNEL}
          displayedThemeColor="logoBlue"
          channelName={team ? 'Canyon Game' : 'Game Friends'}
          partner={partner as any}
          currentChannel={state.channelsObj[CHANNEL]}
          currentPathId={CHANNEL}
          topicSelectorModalShown={false}
          onScrollToBottom={toBottom}
          onSetTopicSelectorModalShown={() => {}}
          isAICardModalShown={false}
          MessagesRef={MessagesRef}
          onSetAICardModalCardId={() => {}}
        />
        <div
          data-chat-panel="details"
          className={chatPanelClass}
          style={{ flex: '0 0 calc(var(--ui-frame) * 0.18)', height: '100%' }}
        />
      </div>
    </LocalContext.Provider>
  );
}

const nothing = new Proxy({}, { get: () => () => {} });
function App() {
  const [state, dispatch] = useReducer(ChatReducer as any, {
    ...initialChatState,
    loaded: true,
    selectedChannelId: CHANNEL,
    prevUserId: ME,
    homeChannelIds: [CHANNEL],
    channelsObj: { [CHANNEL]: channel }
  } as any);
  const actions = useMemo(() => ChatActions(dispatch as any), []);
  const chat = useMemo(() => ({ state, actions }), [state, actions]);
  const key = useMemo(
    () => ({
      myState: {
        userId: ME,
        username: 'me',
        profileTheme: 'logoBlue',
        level: 1,
        twinkleCoins: 500
      },
      theme: getThemeRoles('logoBlue' as any),
      helpers: nothing
    }),
    []
  );
  return (
    <KeyContext.Provider value={key as any}>
      <ChatContext.Provider value={chat as any}>
        <ProjectChannelChatProvider initialState={project} onUnlinked={() => {}}>
          <Chat />
        </ProjectChannelChatProvider>
      </ChatContext.Provider>
    </KeyContext.Provider>
  );
}

createRoot(document.getElementById('App')!).render(
  <MemoryRouter initialEntries={['/chat/900']}>
    <AppContextProvider>
      <RootThemeProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </RootThemeProvider>
    </AppContextProvider>
  </MemoryRouter>
);
