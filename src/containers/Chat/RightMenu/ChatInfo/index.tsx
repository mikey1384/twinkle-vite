import CrewTrackerPanel from '../../CrewChat/CrewTrackerPanel';
import React, { memo, useCallback, useContext, useMemo, useState } from 'react';
import Members, { usePinnedLumineRowProps } from './Members';
import ChannelDetails from './ChannelDetails';
import AIChatMenu from './AIChatMenu';
import { css } from '@emotion/css';
import { borderRadius, Color, mobileMaxWidth } from '~/constants/css';
import {
  useChatContext,
  useNotiContext,
  useKeyContext,
  useViewContext
} from '~/contexts';
import { socket } from '~/constants/sockets/api';
import { v1 as uuidv1 } from 'uuid';
import { GENERAL_CHAT_ID } from '~/constants/defaultValues';
import { checkMicrophoneAccess, objectify } from '~/helpers';
import ErrorBoundary from '~/components/ErrorBoundary';
import CallButton from './CallButton';
import { startAiVoiceCall, endAiVoiceCall } from '~/helpers/aiVoiceCall';
import { openAssistantDock } from '~/containers/App/AssistantDock/dockState';
import LocalContext from '../../Context';
import MicrophoneAccessModal from '~/components/Modals/MicrophoneAccessModal';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import RichText from '~/components/Texts/RichText';
import { isPresenceHidden } from '~/helpers/hiddenPresence';
import { getChatInfoMemberSummary } from '~/helpers/projectChannelMemberCount';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import SharedMedia from '../../SharedMedia';
import {
  formatPlayerRoomName,
  getPlayerChannelInfo
} from '~/contexts/Chat/playerRooms';

const madeCallLabel = 'made a call';
const onlineLabel = 'Online';

function ChatInfo({
  topicId,
  selectedChannelId,
  channelOnCall,
  currentChannel,
  currentOnlineUsers,
  displayedThemeColor,
  channelName,
  isZeroChat,
  isCielChat,
  isClass,
  onScrollToBottom
}: {
  topicId: number;
  selectedChannelId: number;
  channelOnCall: any;
  currentChannel: any;
  currentOnlineUsers: any[];
  displayedThemeColor: string;
  channelName: string;
  isZeroChat: boolean;
  isCielChat: boolean;
  isClass: boolean;
  onScrollToBottom: () => void;
}) {
  const AI_FEATURES_DISABLED = useViewContext(
    (v) => v.state.aiFeaturesDisabled
  );
  const myId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const profilePicUrl = useKeyContext((v) => v.myState.profilePicUrl);
  const banned = useKeyContext((v) => v.myState.banned);
  const isAdmin = useKeyContext((v) => v.myState.isAdmin);
  const [callDisabled, setCallDisabled] = useState(false);
  const [callConnecting, setCallConnecting] = useState(false);
  const [callError, setCallError] = useState('');
  const onSetCall = useChatContext((v) => v.actions.onSetCall);
  const onHangUp = useChatContext((v) => v.actions.onHangUp);
  const onSubmitMessage = useChatContext((v) => v.actions.onSubmitMessage);
  const aiUsagePolicy = useNotiContext(
    (v) => v.state.todayStats?.aiUsagePolicy
  );
  const aiCallEnding = useChatContext((v) => v.state.aiCallEnding);

  const {
    state: { aiCallChannelId }
  } = useContext(LocalContext);

  const files = useMemo(() => {
    if (!currentChannel?.files?.main?.ids) return [];
    if (currentChannel.selectedTab === 'topic') {
      if (!currentChannel?.files?.[topicId]?.ids) return [];
      return currentChannel.files[topicId].ids.map(
        (id: number) => currentChannel.fileDataObj[id]
      );
    }
    return (currentChannel.files?.main?.ids || []).map(
      (id: number) => currentChannel.fileDataObj?.[id]
    );
  }, [
    currentChannel.fileDataObj,
    currentChannel.selectedTab,
    currentChannel.files,
    topicId
  ]);

  const hasMoreFiles = useMemo(() => {
    if (currentChannel.selectedTab === 'topic') {
      return currentChannel.files?.[topicId]?.hasMore || false;
    }
    return currentChannel.files?.main?.hasMore || false;
  }, [currentChannel.selectedTab, currentChannel.files, topicId]);

  const aiEnergyUnavailableAndIsAIChat = useMemo(() => {
    if (isAdmin) return false;
    if (!(isZeroChat || isCielChat)) return false;
    if (!aiUsagePolicy) return false;
    return (
      typeof aiUsagePolicy.energyRemaining === 'number' &&
      aiUsagePolicy.energyRemaining <= 0
    );
  }, [aiUsagePolicy, isAdmin, isZeroChat, isCielChat]);

  const blockList = useBlockedUsers();
  const allMemberIds = useMemo(() => {
    if (currentChannel?.twoPeople) {
      return (currentChannel?.members || []).map(
        (member: { id: number }) => member.id
      );
    }
    return currentChannel?.allMemberIds || [];
  }, [
    currentChannel?.allMemberIds,
    currentChannel?.members,
    currentChannel?.twoPeople
  ]);

  const callOngoing = useMemo(
    () =>
      selectedChannelId === channelOnCall.id && !!channelOnCall.members[myId],
    [channelOnCall.id, channelOnCall.members, myId, selectedChannelId]
  );
  const aiCallOngoing = useMemo(
    () => !!selectedChannelId && selectedChannelId === aiCallChannelId,
    [aiCallChannelId, selectedChannelId]
  );
  const aiCallEndingOnThisChannel = useMemo(
    () => (isZeroChat || isCielChat) && aiCallEnding,
    [aiCallEnding, isZeroChat, isCielChat]
  );

  const calling = useMemo(() => {
    return !channelOnCall.callReceived && channelOnCall.imCalling;
  }, [channelOnCall.callReceived, channelOnCall.imCalling]);

  const isTwoPeopleConnected = useMemo(() => {
    if (currentChannel?.twoPeople) {
      if (currentChannel?.members?.length !== 2) return false;
      return !!currentChannel?.id;
    }
    return false;
  }, [
    currentChannel?.twoPeople,
    currentChannel?.members?.length,
    currentChannel?.id
  ]);

  // A block stops calls both ways (the server refuses them), so a direct
  // chat with someone you blocked shows no Call button.
  const partnerBlocked = useMemo(() => {
    if (!currentChannel?.twoPeople) return false;
    return (currentChannel?.members || []).some(
      (member: { id: number }) =>
        Number(member?.id) !== Number(myId) &&
        blockList.blockedIds.has(Number(member?.id))
    );
  }, [blockList.blockedIds, currentChannel?.members, currentChannel?.twoPeople, myId]);

  const isCallButtonShown = useMemo(() => {
    if (banned?.chat) return false;
    if (partnerBlocked) return false;
    if (AI_FEATURES_DISABLED && (isZeroChat || isCielChat)) return false;
    return isTwoPeopleConnected;
  }, [
    banned?.chat,
    partnerBlocked,
    AI_FEATURES_DISABLED,
    isZeroChat,
    isCielChat,
    isTwoPeopleConnected
  ]);

  const onlineChannelMembers = useMemo(() => {
    const me = { id: myId, username, profilePicUrl };
    const onlineOthers = Object.values(currentOnlineUsers).filter(
      (member) =>
        !!member?.id &&
        member.id !== myId &&
        // Zero and Ciel are listed with everyone else, never as online
        !isPresenceHidden(member.id) &&
        (currentChannel?.id === GENERAL_CHAT_ID ||
          allMemberIds?.includes(member.id))
    );
    return [me, ...onlineOthers];
  }, [
    myId,
    username,
    profilePicUrl,
    currentOnlineUsers,
    allMemberIds,
    currentChannel?.id
  ]);

  const isAIChat = useMemo(
    () => isZeroChat || isCielChat,
    [isZeroChat, isCielChat]
  );

  const playerChannelInfo = useMemo(
    () => getPlayerChannelInfo(currentChannel, selectedChannelId),
    [currentChannel, selectedChannelId]
  );
  const playerWorld = playerChannelInfo?.worldKey || null;
  const hasChannelCover = Boolean(
    currentChannel.thumbPath || playerChannelInfo?.buildThumbnailUrl
  );

  const displayedChannelName = useMemo(
    () =>
      playerWorld
        ? formatPlayerRoomName(playerWorld, channelName)
        : channelName,
    [channelName, playerWorld]
  );

  const pinnedLumineRowProps = usePinnedLumineRowProps(
    selectedChannelId,
    currentChannel?.projectChannel || null,
    myId
  );
  const lumineOnline = pinnedLumineRowProps.badgeState.isOnline;
  const memberSummary = useMemo(
    () =>
      getChatInfoMemberSummary({
        channelId: currentChannel?.id,
        generalChatId: GENERAL_CHAT_ID,
        isTwoPeople: Boolean(currentChannel?.twoPeople),
        isAIChat,
        humanOnlineCount: onlineChannelMembers.length,
        humanTotalCount: allMemberIds?.length || 0,
        projectChannel: currentChannel?.projectChannel || null,
        lumineOnline,
        onlineLabel
      }),
    [
      currentChannel?.id,
      currentChannel?.twoPeople,
      currentChannel?.projectChannel,
      isAIChat,
      lumineOnline,
      onlineChannelMembers.length,
      allMemberIds?.length
    ]
  );

  const { showMembersLabel, membersText } = memberSummary;

  const recentOfflineUsers = useChatContext((v) => v.state.recentOfflineUsers);
  const generalRecentOffline = useMemo(() => {
    if (currentChannel?.id !== GENERAL_CHAT_ID) return [];
    // Exclude anyone currently online; assume backend already sorted by lastActive desc
    const onlineIds = new Set(onlineChannelMembers.map((m) => m.id));
    const oneDayAgoSec = Math.floor(Date.now() / 1000) - 24 * 60 * 60;
    const seenIds = new Set<number>();
    return (recentOfflineUsers || [])
      .filter((u: any) => !onlineIds.has(u.id) && !isPresenceHidden(u.id))
      .filter((u: any) => Number(u.lastActive) >= oneDayAgoSec)
      .filter((u: any) => {
        if (seenIds.has(u.id)) return false;
        seenIds.add(u.id);
        return true;
      });
  }, [currentChannel?.id, onlineChannelMembers, recentOfflineUsers]);

  const displayedChannelMembers = useMemo(() => {
    if (currentChannel?.twoPeople) {
      const offlineMembers = (currentChannel?.members || []).filter(
        (m: { id: number }) =>
          !onlineChannelMembers.some((onlineM) => onlineM.id === m.id)
      );
      return [...onlineChannelMembers, ...offlineMembers];
    }
    if (currentChannel?.id === GENERAL_CHAT_ID) {
      return [...onlineChannelMembers, ...generalRecentOffline];
    }
    const offlineMembers = (currentChannel?.members || []).filter(
      (m: { id: number }) =>
        allMemberIds?.includes(m.id) &&
        !onlineChannelMembers.some((onlineM) => onlineM.id === m.id)
    );
    return [...onlineChannelMembers, ...offlineMembers];
  }, [
    currentChannel?.members,
    currentChannel?.twoPeople,
    onlineChannelMembers,
    allMemberIds,
    currentChannel?.id,
    generalRecentOffline
  ]);

  const [microphoneModalShown, setMicrophoneModalShown] = useState(false);

  const initiateCall = useCallback(async () => {
    if (isZeroChat || isCielChat) {
      if (callConnecting) return;
      setCallConnecting(true);
      setCallError('');
      try {
        openAssistantDock(isCielChat ? 'Ciel' : 'Zero', undefined, currentChannel.selectedTab === 'topic' ? topicId : 0);
        await startAiVoiceCall(
          selectedChannelId,
          currentChannel.selectedTab === 'topic' ? topicId : undefined,
          { assistant: isCielChat ? 'Ciel' : 'Zero', continuation: true }
        );
      } catch (error) {
        setCallError(
          error instanceof Error
            ? error.message
            : 'Unable to start the call. Please try again.'
        );
      } finally {
        setCallConnecting(false);
      }
    } else {
      if (onlineChannelMembers?.length === 1) {
        const messageId = uuidv1();
        const partnerName =
          currentChannel?.members
            ?.map((m: { username: string }) => m.username)
            ?.filter((name: string) => name !== username)?.[0] || '';

        return onSubmitMessage({
          messageId,
          message: {
            content: `${partnerName} is not currently online. Try calling ${partnerName} again when there's a green circle at the bottom right corner of ${partnerName}'s profile picture.`,
            channelId: selectedChannelId,
            profilePicUrl,
            userId: myId,
            username,
            isNotification: true
          }
        });
      }
      const messageId = uuidv1();
      onSubmitMessage({
        messageId,
        message: {
          content: madeCallLabel,
          channelId: selectedChannelId,
          profilePicUrl,
          userId: myId,
          username,
          isCallMsg: true
        }
      });
      onScrollToBottom();
      onSetCall({
        imCalling: true,
        channelId: selectedChannelId
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    callConnecting,
    isZeroChat,
    isCielChat,
    selectedChannelId,
    currentChannel?.selectedTab,
    currentChannel?.members,
    topicId,
    onlineChannelMembers?.length,
    profilePicUrl,
    myId,
    username
  ]);

  const handleCallButtonClick = useCallback(async () => {
    if (AI_FEATURES_DISABLED && (isZeroChat || isCielChat)) {
      return;
    }
    if (callConnecting || aiCallEndingOnThisChannel) {
      return;
    }

    if (callOngoing || aiCallOngoing) {
      if (isZeroChat || isCielChat) {
        await endAiVoiceCall().catch(error => setCallError(error.message));
      } else {
        if (calling) {
          onSetCall({});
        } else {
          onHangUp({ memberId: myId, iHungUp: true });
        }
        setCallDisabled(true);
        setTimeout(() => {
          setCallDisabled(false);
        }, 3000);
        socket.emit('hang_up_call', channelOnCall.id);
      }
      return;
    }

    const hasAccess = await checkMicrophoneAccess();
    if (hasAccess) {
      initiateCall();
    } else {
      setMicrophoneModalShown(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    AI_FEATURES_DISABLED,
    callConnecting,
    callOngoing,
    aiCallOngoing,
    aiCallEndingOnThisChannel,
    isZeroChat,
    isCielChat,
    calling,
    myId,
    channelOnCall.id,
    initiateCall
  ]);

  return (
    <ErrorBoundary componentPath="Chat/RightMenu/ChatInfo">
      <div
        className={css`
          width: 100%;
          display: flex;
          padding-bottom: 1rem;
          justify-content: center;
          color: ${Color.darkerGray()};
        `}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            textAlign: 'center',
            width: '100%'
          }}
          className="unselectable"
        >
          <ErrorBoundary componentPath="Chat/RightMenu/ChatInfo/CallButton">
            {isCallButtonShown && (
              <CallButton
                callOngoing={callOngoing || aiCallOngoing}
                ending={aiCallEndingOnThisChannel}
                connecting={callConnecting}
                disabled={
                  callDisabled ||
                  callConnecting ||
                  aiCallEndingOnThisChannel ||
                  (!aiCallOngoing && aiEnergyUnavailableAndIsAIChat)
                }
                onCall={handleCallButtonClick}
              />
            )}
          </ErrorBoundary>
          {callError && (
            <p
              role="alert"
              style={{
                fontSize: '1.1rem',
                padding: '0 1rem',
                color: Color.rose()
              }}
            >
              {callError}
            </p>
          )}
          <ErrorBoundary componentPath="Chat/RightMenu/ChatInfo/ChannelDetails">
            <ChannelDetails
              channelId={currentChannel.id}
              channelName={displayedChannelName}
              thumbPath={currentChannel.thumbPath}
              coverImageUrl={playerChannelInfo?.buildThumbnailUrl}
              badge={playerWorld ? 'Player Chat' : undefined}
              subLabel={
                hasChannelCover && showMembersLabel ? (
                  <span>{membersText}</span>
                ) : undefined
              }
            />
          </ErrorBoundary>

          <ErrorBoundary componentPath="Chat/RightMenu/ChatInfo/OnlineMembers">
            {showMembersLabel && !hasChannelCover && (
              <div
                className={css`
                  color: ${
                    memberSummary.isMutedOnlineState
                      ? Color.darkGray()
                      : displayedThemeColor === 'gold'
                        ? Color.green()
                        : Color[displayedThemeColor]()
                  };
                  font-size: 1.5rem;
                  font-weight: bold;
                  @media (max-width: ${mobileMaxWidth}) {
                    font-size: 1.3rem;
                  }
                `}
              >
                <span>{membersText}</span>
              </div>
            )}
          </ErrorBoundary>

          {!currentChannel.twoPeople &&
            !stringIsEmpty(currentChannel.description) && (
              <div
                className={css`
                  padding: 1rem;
                  margin-top: 0.5rem;
                  font-size: 1.5rem;
                  @media (max-width: ${mobileMaxWidth}) {
                    font-size: 1.3rem;
                  }
                `}
              >
                {!stringIsEmpty(currentChannel.description) && (
                  <div
                    className={css`
                      padding: 1rem;
                      background: ${Color.wellGray()};
                      border-radius: ${borderRadius};
                      max-height: 20rem;
                      overflow-y: auto;
                    `}
                  >
                    <RichText
                      className={css`
                        font-size: 1.3rem;
                        @media (max-width: ${mobileMaxWidth}) {
                          font-size: 1.2rem;
                        }
                      `}
                      maxLines={5}
                      showMoreButtonVariant="text"
                      readMoreColor={Color.darkerGray()}
                      showMoreButtonStyle={{ fontSize: '1.2rem' }}
                      isShowMoreButtonCentered
                      theme={displayedThemeColor}
                    >
                      {currentChannel.description}
                    </RichText>
                  </div>
                )}
              </div>
            )}
        </div>
      </div>

      {playerWorld && myId && currentChannel?.pathId && (
        <SharedMedia
          key={`${myId}:${selectedChannelId}`}
          compact
          gameRoom
          channelId={selectedChannelId}
          channelPath={String(currentChannel.pathId)}
          channelName={displayedChannelName}
        />
      )}

      {!isAIChat && (
        <Members
          key={selectedChannelId}
          channelId={selectedChannelId}
          creatorId={currentChannel.creatorId}
          isAIChat={isZeroChat || isCielChat}
          isTwoPeople={Boolean(currentChannel?.twoPeople)}
          isClass={isClass && !currentChannel?.settings?.meetupCrewId}
          footer={
            Number(currentChannel?.settings?.meetupCrewId) > 0 ? (
              <CrewTrackerPanel crewId={Number(currentChannel.settings.meetupCrewId)} />
            ) : null
          }
          members={displayedChannelMembers}
          pinnedLumineRowProps={pinnedLumineRowProps}
          projectChannel={currentChannel?.projectChannel || null}
          theme={displayedThemeColor}
          loadMoreMembersShown={currentChannel?.loadMoreMembersShown}
          onlineMemberObj={objectify(onlineChannelMembers)}
        />
      )}
      {isAIChat && (
        <AIChatMenu
          channelId={selectedChannelId}
          displayedThemeColor={displayedThemeColor}
          files={files}
          hasMoreFiles={hasMoreFiles}
          topicId={topicId}
          isCielChat={isCielChat}
          isCallButtonShown={isCallButtonShown}
          isTwoPeopleConnected={isTwoPeopleConnected}
          bookmarkedMessages={currentChannel.bookmarkedMessages}
          loadMoreBookmarksShown={currentChannel.loadMoreBookmarksShown}
          topicObj={currentChannel.topicObj}
        />
      )}
      <MicrophoneAccessModal
        isShown={microphoneModalShown}
        onHide={() => setMicrophoneModalShown(false)}
        onSuccess={() => {
          setMicrophoneModalShown(false);
          initiateCall();
        }}
      />
    </ErrorBoundary>
  );
}

export default memo(ChatInfo);
