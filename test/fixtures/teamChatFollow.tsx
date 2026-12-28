import React, { useMemo, useReducer, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { AppContextProvider, KeyContext, useChatContext } from '~/contexts';
import { ChatContext, initialChatState } from '~/contexts/Chat';
import ChatReducer from '~/contexts/Chat/reducer';
import ChatActions from '~/contexts/Chat/actions';
import { RootThemeProvider } from '~/theme/RootThemeProvider';
import { getThemeRoles } from '~/theme';
import { ToastProvider } from '~/contexts/Toast';
import LocalContext from '~/containers/Chat/Context';
import DisplayedMessages from '~/containers/Chat/Body/MessagesContainer/DisplayedMessages';
import useChatSocket from '~/containers/App/Header/hooks/useAPISocket/useChatSocket';
// handleScrollToBottom as it stands in Chat/Main.tsx.
import mainScrollToBottom from 'main-scroll';

// The project owner's own team chat: real list, message rows, reducer, socket
// handler and scroll function. Only the server and the page around it are not.
const OWNER = 5;
const CHANNEL = 900;
const win = window as any;
const never = () => new Promise(() => {});
const requests = new Proxy({}, { get: () => never });
const nothing = new Proxy({}, { get: () => () => {} });
const rows = Array.from({ length: 24 }, (_, i) => ({
  id: 124 - i,
  channelId: CHANNEL,
  userId: i % 2 ? 61 : OWNER,
  username: i % 2 ? 'jun' : 'mikey',
  content: `Message ${124 - i}`,
  timeStamp: 1700000000 - i * 900,
  isLoaded: true
}));

function TeamChat() {
  const state = useChatContext((v: any) => v.state);
  const actions = useChatContext((v: any) => v.actions);
  const MessagesRef = useRef<any>(null);
  const none = useRef(null);
  const [barHeight, setBarHeight] = useState(50);
  useChatSocket({
    activeChatChannelIdRef: useRef<number | null>(CHANNEL),
    channelsObj: state.channelsObj,
    onUpdateMyXp: () => {},
    selectedChannelId: CHANNEL,
    subchannelId: 0,
    usingChatRef: useRef(true)
  });
  const toBottom = useMemo(() => mainScrollToBottom(MessagesRef), []);
  const local = useMemo(
    () => ({
      actions,
      requests,
      state: {
        channelPathIdHash: {},
        selectedChannelId: CHANNEL,
        filesBeingUploaded: {},
        socketConnected: true
      }
    }),
    [actions]
  );
  win.chat = {
    list: () => MessagesRef.current,
    bar: setBarHeight,
    remove: (messageId: number) =>
      actions.onDeleteMessage({ channelId: CHANNEL, messageId, subchannelId: 0 }),
    edit: (messageId: number, content: string) =>
      actions.onSetMessageState({
        channelId: CHANNEL,
        messageId,
        newState: { content }
      }),
    send(content: string) {
      actions.onSubmitMessage({
        messageId: 'temp',
        message: { userId: OWNER, username: 'mikey', content, channelId: CHANNEL },
        selectedTab: 'all'
      });
      toBottom();
    }
  };
  const props: any = {
    ...Object.fromEntries(
      [
        'onAcceptRewind',
        'onCancelRewindRequest',
        'onReplyTargetSelected',
        'onSetGroupObjs',
        'onSetVisibleMessageId'
      ].map((name) => [name, () => {}])
    ),
    boardCountdownObj: {},
    ChatInputRef: none,
    currentChannel: state.channelsObj[CHANNEL],
    displayedThemeColor: 'logoBlue',
    groupObjs: {},
    MessagesRef,
    MessageToScrollToFromAll: none,
    MessageToScrollToFromTopic: none,
    onScrollToBottom: toBottom,
    searchText: '',
    selectedTab: 'all'
  };
  return (
    <LocalContext.Provider value={local as any}>
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <div
          style={{
            position: 'relative',
            flex: '1 1 auto',
            minHeight: 0,
            display: 'flex'
          }}
        >
          <DisplayedMessages {...props} />
        </div>
        <div style={{ height: barHeight, flex: 'none' }} />
      </div>
    </LocalContext.Provider>
  );
}

function App() {
  const [state, dispatch] = useReducer(ChatReducer as any, {
    ...initialChatState,
    loaded: true,
    selectedChannelId: CHANNEL,
    prevUserId: OWNER,
    homeChannelIds: [CHANNEL],
    channelsObj: {
      [CHANNEL]: {
        id: CHANNEL,
        pathId: CHANNEL,
        channelName: 'Team',
        creatorId: OWNER,
        allMemberIds: [OWNER, 61],
        members: [],
        messageIds: rows.map((row) => row.id),
        messagesObj: Object.fromEntries(rows.map((row) => [row.id, row])),
        numUnreads: 0,
        loaded: true
      }
    }
  } as any);
  const chat = useMemo(
    () => ({ state, actions: ChatActions(dispatch as any) }),
    [state]
  );
  const key = useMemo(
    () => ({
      myState: {
        userId: OWNER,
        username: 'mikey',
        profileTheme: 'logoBlue',
        level: 1
      },
      theme: getThemeRoles('logoBlue' as any),
      helpers: nothing
    }),
    []
  );
  return (
    <KeyContext.Provider value={key as any}>
      <ChatContext.Provider value={chat as any}>
        <TeamChat />
      </ChatContext.Provider>
    </KeyContext.Provider>
  );
}

let nextId = 200;
win.receive = (message: object) => {
  const id = ++nextId;
  win.socket.fire('new_message_received', {
    message: {
      id,
      channelId: CHANNEL,
      userId: 61,
      username: 'jun',
      timeStamp: 1700000000 + id,
      isNotification: false,
      ...message
    },
    channel: { id: CHANNEL },
    newMembers: []
  });
  return id;
};
// As the API sends it: under the owner's account, marked as Lumine's.
win.lumine = (content: string) =>
  win.receive({ userId: OWNER, username: 'mikey', isLumineSender: true, content });

createRoot(document.getElementById('App')!).render(
  <MemoryRouter>
    <AppContextProvider>
      <RootThemeProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </RootThemeProvider>
    </AppContextProvider>
  </MemoryRouter>
);
