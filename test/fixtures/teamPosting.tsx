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
import SettingsModal from '~/containers/Chat/Modals/SettingsModal';
import { chatPanelClass, chatWorkspaceClass } from '~/containers/Chat/containers';
import ProjectChannel from '~/components/Build/ProjectChannel';
import TeamPostingModal from '~/components/TeamPosting/TeamPostingModal';
import { ProjectChannelChatProvider } from '~/components/Build/ProjectChannel/ChatContext';
import mainScrollToBottom from 'main-scroll';

// A project's Team Chat with its real chat body, project panel, settings and
// message box. People and messages are made up; the server answers from `team`
// below and keeps what is saved, so the controls can be used.
library.add(fas as any);
const win = window as any;
// words such as 'chat muted' or 'settings chosen long'
const words = String(win.chatCase || '').split(' ');
const has = (word: string) => words.includes(word);
const OWNER = 5;
const ADA = 61;
const CHANNEL = 900;
const ME = has('chat') && !has('owner') && !has('alone') ? ADA : OWNER;
const long = has('long');
const people = [
  { id: OWNER, username: long ? 'captain_marshmallow_the_third' : 'mina' },
  { id: ADA, username: long ? 'supercalifragilistic_rocket_22' : 'jun' },
  { id: 62, username: long ? 'the_very_best_pixel_artist_ever' : 'sora' },
  { id: 63, username: 'leo' }
];
const inChat = has('alone') ? people.slice(0, 1) : has('joined') ? people.slice(0, 2) : people;
const title = long
  ? 'The Great Underwater Canyon Racing Adventure With Friends'
  : 'Canyon Game';
const now = Math.floor(Date.now() / 1000);

const posting: any = {
  enabled: true,
  channelId: CHANNEL,
  subchannelId: has('branch') ? 7 : 0,
  mode: has('onlyMe') ? 'owner' : has('chosen') ? 'chosen' : 'everyone',
  slowMode: has('slow'),
  posters: has('chosen') ? people.slice(1, 3) : [],
  mutes: has('mutes')
    ? [
        { ...people[3], mutedUntil: now + 3600 },
        { ...people[2], mutedUntil: 0 }
      ]
    : [],
  canManage: ME === OWNER,
  exemptIds: has('branch') ? [OWNER, 99] : [OWNER],
  viewer: {
    canPost: !(has('muted') || has('mutedForever') || has('onlyMe') || has('notChosen')) || ME === OWNER,
    reason:
      ME === OWNER
        ? null
        : has('muted') || has('mutedForever')
          ? 'muted'
          : has('onlyMe')
            ? 'owner'
            : has('notChosen')
              ? 'chosen'
              : null,
    mutedUntil: has('muted') ? now + 3600 : 0,
    slowSeconds: has('slow') && ME !== OWNER ? 30 : 0,
    nextPostAt: has('waiting') ? now + 22 : 0
  },
  serverTime: now
};
win.calls = [];
win.posting = posting;
const answer = () => {
  if (has('controlsOff')) return { enabled: false };
  return structuredClone({ ...posting, serverTime: Math.floor(Date.now() / 1000) });
};

const said = has('alone')
  ? [[OWNER, 'Idea: the river could be faster at night.']]
  : has('joined')
    ? [[OWNER, 'Idea: the river could be faster at night.'], [ADA, 'Hi! I read your idea. I can draw the river.']]
    : [
        [62, 'The new boat sprite is ready.'],
        [OWNER, 'It looks great, thank you!'],
        [ADA, 'Can we make the last jump easier?'],
        [63, 'I got stuck there too.'],
        [OWNER, 'I will ask Lumine to fix it.']
      ];
const rows = said
  .map(([userId, content], i) => ({
    id: 100 + i,
    channelId: CHANNEL,
    userId,
    username: people.find(({ id }) => id === userId)!.username,
    content,
    timeStamp: now - (said.length - i) * 600,
    isLoaded: true
  }))
  .reverse();
const channel: any = {
  id: CHANNEL,
  pathId: CHANNEL,
  channelName: title,
  creatorId: OWNER,
  allMemberIds: inChat.map(({ id }) => id),
  members: inChat,
  isOwnerPostingOnly: has('onlyMe'),
  messageIds: rows.map((row) => row.id),
  messagesObj: Object.fromEntries(rows.map((row) => [row.id, row])),
  numUnreads: 0,
  loaded: true,
  projectChannel: { buildId: 1, channelKind: 'studio_private' }
};
const project: any = {
  build: {
    id: 1,
    title,
    slug: 'canyon',
    isPublic: false,
    thumbnailUrl: null,
    publishedArtifactVersionId: 0,
    latestVersionNumber: 1,
    ownerId: OWNER,
    ownerUsername: people[0].username,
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
    channelName: title,
    memberCount: inChat.length,
    isPrivateGroup: true,
    ownerId: OWNER
  },
  permissions: {
    role: ME === OWNER ? 'founder' : 'collaborator',
    isFounder: ME === OWNER,
    isCollaborator: ME !== OWNER,
    isChannelMember: true,
    canWrite: true,
    canManageLink: ME === OWNER,
    canApproveBuild: ME === OWNER,
    canInvokeLumine: ME === OWNER,
    canUseCliMirror: true
  },
  messages: [],
  credits: [],
  eligibleGroups: has('groups')
    ? [{ channelId: 901, channelName: 'Boat friends', memberCount: 3, isPrivateGroup: true }]
    : []
};
const solo = {
  ...project,
  link: null,
  channel: null,
  ...(has('before') ? {} : { teamChatDefault: 'empty' })
};

win.requests = {
  loadProjectChannel: async () => (win.made ? { ...project, teamChatDefault: 'alone' } : has('solo') ? solo : project),
  postProjectChannelMessage: async (args: any) => {
    win.calls.push(['postProjectChannelMessage', args]);
    win.made = true;
    return { message: { id: 1, content: args.content } };
  },
  loadTeamPosting: async (args: any) => {
    win.calls.push(['loadTeamPosting', args]);
    return answer();
  },
  saveTeamPosting: async (args: any) => {
    win.calls.push(['saveTeamPosting', args]);
    Object.assign(posting, {
      mode: args.mode,
      slowMode: args.slowMode,
      posters: people.filter(({ id }) => args.posterIds.includes(id))
    });
    return answer();
  },
  muteTeamChatMember: async (args: any) => {
    win.calls.push(['muteTeamChatMember', args]);
    posting.mutes = posting.mutes.filter(({ id }: any) => id !== args.mutedUserId);
    if (args.length) {
      posting.mutes.push({
        ...people.find(({ id }) => id === args.mutedUserId),
        mutedUntil: args.length === 'undone' ? 0 : now + (args.length === 'hour' ? 3600 : 86400)
      });
    }
    return answer();
  },
  saveChatMessage: (args: any) => {
    win.calls.push(['saveChatMessage', args]);
    return win.refuse
      ? Promise.reject({
          status: 403,
          code: 'team_chat_posting_restricted',
          teamPosting: { reason: win.refuse }
        })
      : Promise.resolve({ messageId: 500 + win.calls.length, timeStamp: Math.floor(Date.now() / 1000) });
  }
};

const never = () => new Promise(() => {});
function Chat() {
  const state = useChatContext((v: any) => v.state);
  const actions = useChatContext((v: any) => v.actions);
  const MessagesRef = useRef<any>(null);
  const toBottom = useMemo(() => mainScrollToBottom(MessagesRef), []);
  const local = useMemo(
    () => ({
      actions: new Proxy(actions, {
        get: (target, name) => target[name] || (() => {})
      }),
      requests: new Proxy({}, { get: (_, name: string) => win.requests[name] || never }),
      state: {
        ...state,
        allFavoriteChannelIds: {},
        allRanks: [],
        channelOnCall: {},
        channelPathIdHash: { [CHANNEL]: CHANNEL },
        chatStatus: {},
        filesBeingUploaded: {},
        selectedChannelId: CHANNEL,
        socketConnected: true,
        userObj: {}
      },
      onFileUpload: () => {}
    }),
    [actions, state]
  );
  return (
    <LocalContext.Provider value={local as any}>
      <div data-chat-workspace className={chatWorkspaceClass}>
        <Body
          key={CHANNEL}
          displayedThemeColor="logoBlue"
          channelName={title}
          currentChannel={state.channelsObj[CHANNEL]}
          currentPathId={CHANNEL}
          topicSelectorModalShown={false}
          onScrollToBottom={toBottom}
          onSetTopicSelectorModalShown={() => {}}
          isAICardModalShown={false}
          MessagesRef={MessagesRef}
          onSetAICardModalCardId={() => {}}
        />
        <div data-chat-panel="details" className={chatPanelClass} style={{ display: 'none' }} />
      </div>
    </LocalContext.Provider>
  );
}

function Scene() {
  const [shown, setShown] = useState(true);
  if (has('solo') || has('project')) {
    return (
      <div style={{ padding: 12 }}>
        <ProjectChannel surface="studio" buildId={1} />
      </div>
    );
  }
  if (has('branch') && shown) {
    return (
      <TeamPostingModal
        posting={answer() as any}
        members={inChat}
        onPosting={() => {}}
        onHide={() => setShown(false)}
      />
    );
  }
  if (has('settings') && shown) {
    return (
      <SettingsModal
        canChangeSubject=""
        channelId={CHANNEL}
        channelName={title}
        description=""
        isPublic={false}
        isClosed={false}
        isTeamChat
        thumbPath=""
        members={inChat}
        onDone={(args: any) => {
          win.calls.push(['onDone', args]);
          setShown(false);
        }}
        onHide={() => setShown(false)}
        onlyOwnerCanPost={has('onlyMe')}
        onSelectNewOwner={() => {}}
        onScrollToBottom={() => {}}
        onPurchaseSubject={() => {}}
        selectingNewOwner={false}
        theme="logoBlue"
        unlockedThemes={[]}
        userIsChannelOwner
        {...({} as any)}
      />
    );
  }
  return (
    <ProjectChannelChatProvider initialState={project} onUnlinked={() => {}}>
      <Chat />
    </ProjectChannelChatProvider>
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
        username: people.find(({ id }) => id === ME)!.username,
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
        <Scene />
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
