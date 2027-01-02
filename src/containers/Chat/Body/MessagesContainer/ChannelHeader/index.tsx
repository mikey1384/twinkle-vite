import { Link, useNavigate } from 'react-router-dom';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import FullTextReveal from '~/components/Texts/FullTextReveal';
import ErrorBoundary from '~/components/ErrorBoundary';
import DropdownButton from '~/components/Buttons/DropdownButton';
import LegacyTopic from './LegacyTopic';
import ChatFilter from './ChatFilter';
import {
  FirestarMarketHost,
  type FirestarMarketOpenRequest
} from '../../../FirestarMarket/Entry';
import PlayerWorldStrip from '../../../PlayerChannel/PlayerWorldStrip';
import {
  firestarRegionKeyFromLandmark,
  getPlayerChannelInfo,
  type PlayerRegionOption
} from '~/contexts/Chat/playerRooms';
import SearchInput from './ChatFilter/SearchInput';
import ProjectStrip, {
  type ConsolidatedChatMenuItem
} from '~/components/Build/ProjectChannel/ProjectStrip';
import { useProjectChannelChat } from '~/components/Build/ProjectChannel/ChatContext';
import Icon from '~/components/Icon';
import { isMobile } from '~/helpers';
import { getDesktopNotificationStatus } from '~/helpers/desktopNotifications';
import { isPresenceHidden } from '~/helpers/hiddenPresence';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import { GENERAL_CHAT_ID, MIKEY_USER_ID, MOD_LEVEL } from '~/constants/defaultValues';
import { mobileMaxWidth } from '~/constants/css';
import { css, cx } from '@emotion/css';
import { chatHeaderClass } from '../../../containers';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import LocalContext from '../../../Context';
import {
  getHeaderTopicId,
  isLumineTeamChat
} from '../../../LeftMenu/helpers/topicNavigation';
import { useChatPins } from '../../../Pins/context';
import PinsButton from '../../../Pins/PinsButton';
import BlockUserModal from '~/components/ChatSafety/BlockUserModal';
import useBlockedUsers, { canBlockUser } from '~/helpers/hooks/useBlockedUsers';
import { resolveActiveWorldBoardGameLink } from '../helpers/activeBoardGameLink';
const WebsiteSuggestionDutyModal = lazyWithRetry(
  () => import('../../../Modals/WebsiteSuggestionDutyModal')
);
const deviceIsMobile = isMobile(navigator);
const addToFavoritesLabel = 'Add to favorites';
const changeTopicLabel = 'Change Topic';
const invitePeopleLabel = 'Invite People';
const leaveLabel = 'Leave';
const menuLabel = deviceIsMobile ? '' : 'Menu';
const settingsLabel = 'Settings';
const mutePushNotificationsLabel = 'Mute push notifications';
const unmutePushNotificationsLabel = 'Unmute push notifications';

function buildConsolidatedNativeMenuItems({
  includeSearch,
  onOpenSearch,
  pins,
  selectedChannelId,
  currentChannelId,
  favorited,
  onFavoriteClick,
  bannedChat,
  menuProps
}: {
  includeSearch: boolean;
  onOpenSearch: () => void;
  pins: ReturnType<typeof useChatPins>;
  selectedChannelId: number;
  currentChannelId: number;
  favorited: boolean;
  onFavoriteClick: (channelId: number) => void;
  bannedChat: boolean;
  menuProps: any[];
}): ConsolidatedChatMenuItem[] {
  const items: ConsolidatedChatMenuItem[] = [];
  if (includeSearch) {
    items.push({
      key: 'search',
      label: (
        <>
          <Icon icon="search" />
          <span>Search messages</span>
        </>
      ),
      onClick: onOpenSearch
    });
  }
  if (pins?.showDialog) {
    const totalPins = pins.snapshot?.total || 0;
    items.push({
      key: 'pins',
      label: (
        <>
          <Icon icon="thumbtack" />
          <span>Pinned messages{totalPins > 0 ? ` (${totalPins})` : ''}</span>
        </>
      ),
      onClick: () => pins.showDialog()
    });
  }
  if (selectedChannelId && currentChannelId) {
    items.push({
      key: 'favorite',
      label: (
        <>
          <Icon
            style={{ color: 'var(--tw-karma-star, #f59e0b)' }}
            icon={favorited ? 'star' : ['far', 'star']}
          />
          <span>
            {favorited ? 'Remove from favorites' : addToFavoritesLabel}
          </span>
        </>
      ),
      onClick: () => onFavoriteClick(selectedChannelId)
    });
  }
  if (!bannedChat) {
    let nextSeparator = items.length > 0;
    menuProps.forEach((entry, idx) => {
      if (entry?.separator) {
        nextSeparator = items.length > 0;
        return;
      }
      if (!entry?.onClick) return;
      items.push({
        key: `native-${idx}`,
        label: entry.label,
        disabled: Boolean(entry.disabled),
        separatorBefore: nextSeparator,
        onClick: entry.onClick
      });
      nextSeparator = false;
    });
  }
  return items;
}

export default function ChannelHeader({
  currentChannel,
  displayedThemeColor,
  isAIChannel,
  isSearchActive,
  onFavoriteClick,
  onInputFocus,
  onSaveScrollPositionForAll,
  onSearch,
  onSetHideModalShown,
  onSetInviteUsersModalShown,
  onSetLeaveConfirmModalShown,
  onSetSettingsModalShown,
  onManageBranchPosting,
  onSetBuyTopicModalShown,
  onSetTopicSelectorModalShown,
  partner,
  playerRegionOptions = [],
  onSelectPlayerRegion,
  selectedPlayerRegion = '',
  searchText,
  selectedChannelId,
  subchannel,
  topicSelectorModalShown
}: {
  currentChannel: any;
  displayedThemeColor: string;
  isAIChannel: boolean;
  isSearchActive: boolean;
  onFavoriteClick: (arg0: any) => void;
  onInputFocus: () => void;
  onSaveScrollPositionForAll?: () => void;
  onSearch: (arg0: string) => void;
  onSetHideModalShown: (arg0: boolean) => void;
  onSetInviteUsersModalShown: (arg0: boolean) => void;
  onSetLeaveConfirmModalShown: (arg0: boolean) => void;
  onSetSettingsModalShown: (arg0: boolean) => void;
  onManageBranchPosting?: () => void;
  onSetBuyTopicModalShown: (arg0: boolean) => void;
  onSetTopicSelectorModalShown: (arg0: boolean) => void;
  partner?: { id: number; username: string } | null;
  playerRegionOptions?: readonly PlayerRegionOption[];
  onSelectPlayerRegion?: (regionId: string) => void;
  selectedPlayerRegion?: string;
  searchText: string;
  selectedChannelId: number;
  subchannel: any;
  topicSelectorModalShown: boolean;
}) {
  const navigate = useNavigate();
  const trackMeetupQuestView = useAppContext(
    (v) => v.requestHelpers.trackMeetupQuestView
  );
  const pins = useChatPins();
  const projectChannel = useProjectChannelChat();
  // Moves when Lumine finishes or saves a version here, so the header can look
  // at the draft again.
  const draftActivityKey = useMemo(() => {
    let newest = 0;
    for (const { meta } of projectChannel?.messagesById?.values() || []) {
      newest = Math.max(newest, Number(meta?.artifactVersionId || 0));
    }
    return `${newest}:${projectChannel?.hasActiveLumineRun ? 1 : 0}`;
  }, [projectChannel?.messagesById, projectChannel?.hasActiveLumineRun]);
  const {
    actions: { onLoadChatSubject, onSetIsSearchActive },
    requests: { loadChatSubject },
    state: { allFavoriteChannelIds }
  } = useContext(LocalContext);
  const banned = useKeyContext((v) => v.myState.banned);
  const level = useKeyContext((v) => v.myState.level);
  const username = useKeyContext((v) => v.myState.username);
  const userId = useKeyContext((v) => v.myState.userId);
  const notificationSettings = useChatContext(
    (v) => v.state.chatNotificationSettings
  );
  const onSetChatNotificationSettings = useChatContext(
    (v) => v.actions.onSetChatNotificationSettings
  );
  const loadChatNotificationSettings = useAppContext(
    (v) => v.requestHelpers.loadChatNotificationSettings
  );
  const updateChatNotificationMute = useAppContext(
    (v) => v.requestHelpers.updateChatNotificationMute
  );
  const showToast = useToast();
  const chatStatus = useChatContext((v) => v.state.chatStatus);
  const [dutyOpen, setDutyOpen] = useState(false);
  const [firestarMarketRequest, setFirestarMarketRequest] =
    useState<FirestarMarketOpenRequest | null>(null);
  const playerChannelInfo = useMemo(
    () => getPlayerChannelInfo(currentChannel, selectedChannelId),
    [currentChannel, selectedChannelId]
  );
  const playerWorld =
    userId && !banned?.chat ? playerChannelInfo?.worldKey || null : null;
  useEffect(() => {
    setFirestarMarketRequest(null);
  }, [userId, selectedChannelId, playerWorld]);
  const playerOnlineCount = useMemo(() => {
    if (!playerChannelInfo || !userId) return 0;
    const memberIds: number[] = Array.isArray(currentChannel?.allMemberIds)
      ? currentChannel.allMemberIds
      : [];
    let count = 1;
    for (const user of Object.values(chatStatus || {}) as Array<{
      id?: number;
      isOnline?: boolean;
    }>) {
      const id = Number(user?.id || 0);
      if (
        id &&
        id !== userId &&
        user?.isOnline &&
        !isPresenceHidden(id) &&
        memberIds.includes(id)
      ) {
        count++;
      }
    }
    return count;
  }, [chatStatus, currentChannel?.allMemberIds, playerChannelInfo, userId]);
  const playerMemberCount = useMemo(
    () =>
      Number(currentChannel?.allMemberIds?.length || 0) ||
      Number(currentChannel?.members?.length || 0),
    [currentChannel?.allMemberIds?.length, currentChannel?.members?.length]
  );
  const showLumineTools =
    userId === MIKEY_USER_ID &&
    selectedChannelId === 106 &&
    currentChannel.id === selectedChannelId &&
    !!currentChannel.isPublic &&
    !currentChannel.twoPeople &&
    !banned?.chat;
  useEffect(() => {
    if (!showLumineTools) setDutyOpen(false);
  }, [showLumineTools]);
  const [isEditingTopic, setIsEditingTopic] = useState(false);
  const [addToFavoritesShown, setAddToFavoritesShown] = useState(false);
  const [subchannelLoading, setSubchannelLoading] = useState(false);
  const [notificationMuteSaving, setNotificationMuteSaving] = useState(false);
  const [blockModalMode, setBlockModalMode] = useState<
    'block' | 'unblock' | null
  >(null);
  const blockList = useBlockedUsers();
  const partnerId = Number(partner?.id || 0);
  const partnerBlockable =
    !!currentChannel.twoPeople &&
    !!partner?.username &&
    blockList.status === 'loaded' &&
    canBlockUser(blockList, partnerId, userId);
  const partnerBlocked = partnerBlockable && blockList.blockedIds.has(partnerId);
  const activeWorldTableLink = useMemo(
    () =>
      partnerBlocked
        ? null
        : resolveActiveWorldBoardGameLink({
            currentChannel,
            partner
          }),
    [currentChannel, partner, partnerBlocked]
  );
  // A mute also silences the in-page desktop notifications this browser raises
  // from the chat socket, which need no push subscription. That status lives
  // outside React (browser permission + localStorage), so it is re-read when
  // the menu opens rather than trusted from mount.
  const [deviceNotificationsEnabled, setDeviceNotificationsEnabled] = useState(
    () => getDesktopNotificationStatus() === 'enabled'
  );
  const favorited = useMemo(() => {
    return allFavoriteChannelIds[selectedChannelId];
  }, [allFavoriteChannelIds, selectedChannelId]);
  const effectiveChannelName = useMemo(() => {
    if (currentChannel.twoPeople) {
      return username;
    }
    return currentChannel.channelName;
  }, [currentChannel.channelName, currentChannel.twoPeople, username]);
  const canChangeTopic = useMemo(() => {
    if (banned?.chat) {
      return false;
    }
    if (currentChannel.twoPeople) {
      return true;
    }
    if (subchannel) {
      // Modern topics are channel-level only; subchannels use legacyTopicObj.
      if (subchannel?.legacyTopicObj) {
        return subchannel?.canChangeSubject;
      }
      return false;
    }
    return currentChannel.canChangeSubject;
  }, [
    banned?.chat,
    currentChannel.canChangeSubject,
    currentChannel.twoPeople,
    subchannel
  ]);

  const isLegacyTopicShown = useMemo(() => {
    return selectedChannelId === GENERAL_CHAT_ID;
  }, [selectedChannelId]);

  useEffect(() => {
    if (!currentChannel.legacyTopicObj?.loaded) {
      init();
    }
    async function init() {
      try {
        const data = await loadChatSubject({
          channelId: selectedChannelId,
          subchannelId: subchannel?.id
        });
        onLoadChatSubject(data);
        return;
      } catch (error) {
        console.error(error);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentChannel.legacyTopicObj?.loaded]);

  useEffect(() => {
    if (subchannel?.loaded && !subchannel?.legacyTopicObj?.loaded) {
      setSubchannelLoading(true);
      handleInitialLoad();
    }
    async function handleInitialLoad() {
      const data = await loadChatSubject({
        channelId: selectedChannelId,
        subchannelId: subchannel?.id
      });
      onLoadChatSubject(data);
      setSubchannelLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subchannel?.loaded, subchannel?.legacyTopicObj?.loaded]);

  const legacyTopicObj = useMemo(() => {
    if (subchannel) {
      if (subchannel?.legacyTopicObj) {
        return subchannel?.legacyTopicObj;
      }
      return {};
    }
    if (currentChannel.legacyTopicObj) {
      return currentChannel.legacyTopicObj;
    }
    return {};
  }, [currentChannel, subchannel]);

  const notificationsMuted =
    notificationSettings?.mutedChannelIds.includes(selectedChannelId) || false;

  useEffect(() => {
    if (!userId || notificationSettings) return;
    let cancelled = false;
    loadSettings();

    async function loadSettings() {
      try {
        const settings = await loadChatNotificationSettings();
        if (!cancelled && Number(settings?.userId) === Number(userId)) {
          onSetChatNotificationSettings(settings);
        }
      } catch (error) {
        if (!cancelled) {
          console.error(
            'Failed to load chat notification settings in ChannelHeader:',
            error
          );
        }
      }
    }

    return () => {
      cancelled = true;
    };
    // Stable context actions and request helpers are intentionally omitted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notificationSettings, selectedChannelId, userId]);

  const canManageBranchPosting = !!onManageBranchPosting;
  const menuProps = useMemo(() => {
    const result: any[] = [];

    function pushSection(...items: any[]) {
      if (items.length === 0) return;
      if (result.length > 0) {
        result.push({ separator: true });
      }
      result.push(...items);
    }

    // A mute silences two things: closed-app push to every device on the
    // account, and the in-page desktop notifications this browser raises while
    // Twinkle is open. So the control is inert only when neither can fire —
    // no device subscribed to push AND notifications off here. Hiding it on
    // local status alone would strand an account-level setting that another
    // device is still acting on. `!== false` because an API predating the
    // field omits it, and hiding a working control beats showing an inert one.
    // An existing mute always shows, so a mute is never unreachable.
    const muteCanAffectSomething =
      notificationSettings?.hasPushSubscription !== false ||
      deviceNotificationsEnabled;
    const notificationMenuShown =
      !!notificationSettings && (muteCanAffectSomething || notificationsMuted);
    if (notificationMenuShown) {
      pushSection({
        label: (
          <>
            <Icon icon={notificationsMuted ? 'bell' : 'bell-slash'} />
            <span style={{ marginLeft: '1rem' }}>
              {notificationsMuted
                ? unmutePushNotificationsLabel
                : mutePushNotificationsLabel}
            </span>
          </>
        ),
        disabled: notificationMuteSaving,
        onClick: handleNotificationMuteChange
      });
    }

    if (currentChannel.twoPeople) {
      pushSection({
        label: (
          <>
            <Icon icon="minus" />
            <span style={{ marginLeft: '1rem' }}>Hide</span>
          </>
        ),
        onClick: () => onSetHideModalShown(true)
      });
      // Kept in its own section at the bottom and always confirmed.
      if (partnerBlockable) {
        pushSection({
          label: (
            <span style={{ color: partnerBlocked ? undefined : '#b42318' }}>
              <Icon icon="ban" />
              <span style={{ marginLeft: '1rem' }}>
                {partnerBlocked ? 'Unblock' : 'Block'} {partner?.username}
              </span>
            </span>
          ),
          onClick: () => setBlockModalMode(partnerBlocked ? 'unblock' : 'block')
        });
      }
      return result;
    }
    if (selectedChannelId === GENERAL_CHAT_ID) {
      if (level >= MOD_LEVEL && !banned?.chat) {
        pushSection({
          label: (
            <>
              <Icon icon="exchange-alt" />
              <span style={{ marginLeft: '1rem' }}>{changeTopicLabel}</span>
            </>
          ),
          onClick: () => setIsEditingTopic(true)
        });
      }
      return result;
    }
    const channelItems: any[] = [];
    const crewId = Number(currentChannel.settings?.meetupCrewId || 0);
    if (crewId > 0) {
      // a crew's chat follows its crew: people are added, removed and renamed
      // on the crew page (the server refuses the group controls)
      pushSection({
        label: (
          <>
            <Icon icon="users" />
            <span style={{ marginLeft: '1rem' }}>Open crew page</span>
          </>
        ),
        onClick: () => {
          trackMeetupQuestView('crew_banner_open');
          navigate(`/achievements/bridge-builder/crew/${crewId}`);
        }
      });
      return result;
    }
    if (showLumineTools) {
      channelItems.push({
        label: (
          <>
            <Icon icon="wand-magic-sparkles" />
            <span style={{ marginLeft: '1rem' }}>Lumine replies</span>
          </>
        ),
        onClick: () => setDutyOpen(true)
      });
    }
    // Only a movie's owner invites to it, and by its own invitation.
    if (
      currentChannel.projectChannel?.projectKind === 'movie'
        ? Number(currentChannel.projectChannel.buildOwnerId) === Number(userId)
        : !currentChannel.isClosed ||
          Number(currentChannel.creatorId) === Number(userId) ||
          currentChannel.isPublic
    ) {
      channelItems.push({
        label: (
          <>
            <Icon icon="users" />
            <span style={{ marginLeft: '1rem' }}>{invitePeopleLabel}</span>
          </>
        ),
        onClick: () => onSetInviteUsersModalShown(true)
      });
    }
    channelItems.push({
      label: (
        <>
          <Icon icon="sliders-h" />
          <span style={{ marginLeft: '1rem' }}>{settingsLabel}</span>
        </>
      ),
      onClick: () => onSetSettingsModalShown(true)
    });
    if (canManageBranchPosting) {
      channelItems.push({
        label: (
          <>
            <Icon icon="comments" />
            <span style={{ marginLeft: '1rem' }}>Who can post in this branch</span>
          </>
        ),
        onClick: onManageBranchPosting
      });
    }
    pushSection(...channelItems);
    const team = currentChannel.projectChannel?.teamMembership;
    if (team && Number(currentChannel.creatorId) === Number(userId)) {
      return result;
    }
    pushSection({
      label: (
        <>
          <Icon icon="sign-out-alt" />
          <span style={{ marginLeft: '1rem' }}>
            {team ? 'Leave team' : leaveLabel}
          </span>
        </>
      ),
      onClick: () => onSetLeaveConfirmModalShown(true)
    });
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    banned?.chat,
    showLumineTools,
    currentChannel.creatorId,
    currentChannel.id,
    currentChannel.projectChannel?.buildId,
    currentChannel.projectChannel?.buildOwnerId,
    currentChannel.projectChannel?.projectKind,
    currentChannel.projectChannel?.teamMembership,
    currentChannel.settings?.meetupCrewId,
    currentChannel.isClosed,
    currentChannel.isPublic,
    currentChannel.twoPeople,
    deviceNotificationsEnabled,
    level,
    notificationMuteSaving,
    notificationSettings,
    notificationsMuted,
    canManageBranchPosting,
    partner?.username,
    partnerBlockable,
    partnerBlocked,
    selectedChannelId,
    userId
  ]);

  const menuButtonShown = useMemo(() => {
    return (
      !!selectedChannelId &&
      !!currentChannel.id &&
      menuProps.length > 0 &&
      !banned?.chat
    );
  }, [selectedChannelId, currentChannel.id, menuProps.length, banned?.chat]);

  // Consolidated single-row header for linked Lumine Project Chat Groups:
  // NO Topics UI, NO stacked dual bars, 100% of native group actions preserved!
  const consolidatedProjectNativeMenuItems = useMemo<
    ConsolidatedChatMenuItem[]
  >(() => {
    if (!projectChannel?.state?.link) return [];
    return buildConsolidatedNativeMenuItems({
      includeSearch: true,
      onOpenSearch: () => onSetIsSearchActive(true),
      pins,
      selectedChannelId,
      currentChannelId: Number(currentChannel.id || 0),
      favorited: Boolean(favorited),
      onFavoriteClick,
      bannedChat: Boolean(banned?.chat),
      menuProps
    });
  }, [
    banned?.chat,
    currentChannel.id,
    favorited,
    menuProps,
    onFavoriteClick,
    onSetIsSearchActive,
    pins,
    projectChannel?.state?.link,
    selectedChannelId
  ]);

  const consolidatedPlayerNativeMenuItems = useMemo<
    ConsolidatedChatMenuItem[]
  >(() => {
    if (!playerChannelInfo) return [];
    return buildConsolidatedNativeMenuItems({
      includeSearch: false,
      onOpenSearch: () =>
        onSetIsSearchActive({ channelId: selectedChannelId, isActive: true }),
      pins,
      selectedChannelId,
      currentChannelId: Number(currentChannel.id || 0),
      favorited: Boolean(favorited),
      onFavoriteClick,
      bannedChat: Boolean(banned?.chat),
      menuProps
    });
  }, [
    banned?.chat,
    currentChannel.id,
    favorited,
    menuProps,
    onFavoriteClick,
    onSetIsSearchActive,
    pins,
    playerChannelInfo,
    selectedChannelId
  ]);

  if (projectChannel?.state?.link && !isLegacyTopicShown) {
    return (
      <ErrorBoundary
        componentPath="MessagesContainer/ChannelHeader/index"
        className={cx(
          chatHeaderClass,
          css`
            z-index: 50000;
            position: relative;
            width: 100%;
            flex: 0 0 auto;
            max-width: 100%;
            min-width: 0;
            padding: 0;
            min-height: 0;
            height: auto;
            display: flex;
            align-items: center;
          `
        )}
      >
        <ProjectStrip
          surface="chat"
          state={projectChannel.state}
          viewerUserId={projectChannel.viewerUserId}
          cliDutyBusy={projectChannel.cliDutyBusy}
          dutySaving={projectChannel.dutySaving}
          onDutyModeChange={projectChannel.onDutyModeChange}
          onSetDefaultRunner={projectChannel.onSetDefaultRunner}
          onAssignCliAgent={projectChannel.onAssignCliAgent}
          onUpdateCliAgent={projectChannel.onUpdateCliAgent}
          onRemoveCliAgent={projectChannel.onRemoveCliAgent}
          onOpenPlay={projectChannel.onOpenPlay}
          onOpenStudio={projectChannel.onOpenStudio}
          onOpenCliGuide={() => projectChannel.onOpenCliGuide(null)}
          onUnlink={projectChannel.onUnlink}
          shareholderAskSettingBusy={projectChannel.actionBusyId === 'sh-setting'}
          onToggleShareholderAskSetting={
            projectChannel.state.permissions.isFounder
              ? projectChannel.onToggleShareholderAskSetting
              : undefined
          }
          chatHeaderExtras={{
            branchReview: projectChannel.branchReview,
            activeSubchannelId: projectChannel.activeSubchannelId,
            hasActiveLumineRun: projectChannel.hasActiveLumineRun,
            draftActivityKey,
            nativeMenuItems: consolidatedProjectNativeMenuItems,
            isSearchActive,
            searchInput: (
              <SearchInput
                searchText={searchText}
                onChange={(text) => {
                  pins?.leaveHistory();
                  onSearch(text);
                }}
              />
            ),
            onCloseSearch: () => {
              onSearch('');
              onSetIsSearchActive(false);
            },
            onOpenInPlacePreview: () =>
              projectChannel.onOpenInPlacePreview('preview')
          }}
        />
        {showLumineTools && dutyOpen && (
          <React.Suspense fallback={null}>
            <WebsiteSuggestionDutyModal
              key={userId}
              viewerId={userId}
              onClose={() => setDutyOpen(false)}
            />
          </React.Suspense>
        )}
        {blockModalMode && partner?.username && (
          <BlockUserModal
            user={{ id: partnerId, username: partner.username }}
            mode={blockModalMode}
            onHide={() => setBlockModalMode(null)}
          />
        )}
      </ErrorBoundary>
    );
  }

  if (playerChannelInfo && !isLegacyTopicShown) {
    const activeFirestarLocation = firestarRegionKeyFromLandmark(
      selectedPlayerRegion
    );
    return (
      <ErrorBoundary
        componentPath="MessagesContainer/ChannelHeader/index"
        className={cx(
          chatHeaderClass,
          css`
            z-index: 50000;
            position: relative;
            width: 100%;
            flex: 0 0 auto;
            max-width: 100%;
            min-width: 0;
            padding: 0;
            min-height: 0;
            height: auto;
            display: flex;
            align-items: center;
          `
        )}
      >
        <PlayerWorldStrip
          playerChannel={playerChannelInfo}
          onlineCount={playerOnlineCount}
          memberCount={playerMemberCount}
          selectedRegion={selectedPlayerRegion}
          regionOptions={playerRegionOptions}
          onSelectRegion={(regionId) => {
            pins?.leaveHistory();
            onSelectPlayerRegion?.(regionId);
          }}
          onOpenLand={
            playerWorld === 'firestar'
              ? () =>
                  setFirestarMarketRequest({
                    location: activeFirestarLocation,
                    tab: 'land'
                  })
              : undefined
          }
          onOpenTrade={
            playerWorld === 'firestar'
              ? () =>
                  setFirestarMarketRequest({
                    location: activeFirestarLocation,
                    tab: 'trade'
                  })
              : undefined
          }
          isSearchActive={Boolean(isSearchActive)}
          searchText={searchText}
          onSearch={(text) => {
            pins?.leaveHistory();
            onSearch(text);
          }}
          onToggleSearch={() =>
            onSetIsSearchActive({
              channelId: selectedChannelId,
              isToggle: true
            })
          }
          onCloseSearch={() => {
            onSearch('');
            onSetIsSearchActive({
              channelId: selectedChannelId,
              isActive: false
            });
          }}
          onOpenMenu={() => handleMenuButtonClick(true)}
          nativeMenuItems={consolidatedPlayerNativeMenuItems}
        />
        {playerWorld === 'firestar' && (
          <FirestarMarketHost
            key={`${userId}:${selectedChannelId}`}
            userId={userId}
            channelId={selectedChannelId}
            request={firestarMarketRequest}
            onClose={() => setFirestarMarketRequest(null)}
          />
        )}
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary
      componentPath="MessagesContainer/ChannelHeader/index"
      className={cx(
        chatHeaderClass,
        css`
          z-index: 50000;
          position: relative;
          width: 100%;
          flex: 0 0 auto;
          max-width: 100%;
          min-width: 0;
          padding: 1rem;
          min-height: 7rem;
          height: auto;
          display: flex;
          align-items: center;
          > section {
            position: relative;
            display: flex;
            align-items: center;
            flex-direction: column;
            width: CALC(100% - ${level >= MOD_LEVEL ? '22rem' : '12rem'});
            @media (max-width: ${mobileMaxWidth}) {
              width: CALC(100% - ${level >= MOD_LEVEL ? '13rem' : '3rem'});
            }
          }
        `
      )}
    >
      <div
        style={{
          display: 'flex',
          alignItems: isLegacyTopicShown ? 'center' : 'flex-start',
          justifyContent: 'space-between',
          width: '100%',
          minWidth: 0
        }}
      >
        <div
          className={css`
            flex: ${isLegacyTopicShown ? '1 1 0' : '1 1 auto'};
            min-width: 0;
            height: 100%;
            display: inline-block;
            justify-content: space-between;
            align-items: center;
            padding: 0;
          `}
        >
          {isLegacyTopicShown ? (
            <LegacyTopic
              displayedThemeColor={displayedThemeColor}
              isLoaded={
                currentChannel.legacyTopicObj?.loaded ||
                (subchannel?.loaded && !subchannelLoading)
              }
              isEditingTopic={isEditingTopic}
              currentChannel={currentChannel}
              onInputFocus={onInputFocus}
              selectedChannelId={selectedChannelId}
              subchannelId={subchannel?.id}
              legacyTopicObj={legacyTopicObj}
              onSetIsEditingTopic={setIsEditingTopic}
            />
          ) : selectedChannelId ? (
            <ChatFilter
              style={{ marginRight: '1rem' }}
              channelId={selectedChannelId}
              channelName={effectiveChannelName}
              creatorId={currentChannel.creatorId}
              canChangeSubject={currentChannel.canChangeSubject}
              isAIChannel={isAIChannel}
              isSearchActive={isSearchActive}
              isTwoPeopleChat={currentChannel.twoPeople}
              themeColor={displayedThemeColor}
              canChangeTopic={canChangeTopic}
              pathId={currentChannel.pathId}
              pinnedTopicIds={currentChannel.pinnedTopicIds}
              selectedTab={currentChannel.selectedTab}
              topicObj={currentChannel.topicObj}
              topicHistory={currentChannel.topicHistory}
              topicSelectorModalShown={topicSelectorModalShown}
              currentTopicIndex={currentChannel.currentTopicIndex}
              featuredTopicId={currentChannel.featuredTopicId}
              onSaveScrollPositionForAll={onSaveScrollPositionForAll}
              onSearch={(text) => {
                pins?.leaveHistory();
                onSearch(text);
              }}
              onSetBuyTopicModalShown={onSetBuyTopicModalShown}
              onSetIsSearchActive={onSetIsSearchActive}
              onSetTopicSelectorModalShown={onSetTopicSelectorModalShown}
              searchText={searchText}
              topicId={getHeaderTopicId(currentChannel)}
              isTeamChat={isLumineTeamChat(currentChannel)}
            />
          ) : null}
        </div>
        {!isEditingTopic && (
          <div
            className={css`
              height: 100%;
              font-size: 1.3rem;
              display: flex;
              flex: 0 0 auto;
              justify-content: flex-end;
              align-items: center;
              max-width: ${isLegacyTopicShown ? '15rem' : 'auto'};
              @media (max-width: ${mobileMaxWidth}) {
                font-size: 1.2rem;
              }
            `}
          >
            {activeWorldTableLink && (
              <Link
                to={activeWorldTableLink.to}
                title={
                  activeWorldTableLink.game === 'omok'
                    ? 'Sit together at the Cozy Hearth Inn Omok table in 3D World'
                    : 'Sit together at the Cozy Hearth Inn Chess table in 3D World'
                }
                className={css`
                  display: inline-flex;
                  align-items: center;
                  gap: 0.4rem;
                  margin-right: 0.8rem;
                  padding: 0.45rem 0.9rem;
                  border-radius: 9999px;
                  border: 1px solid rgba(217, 119, 6, 0.35);
                  background: rgba(254, 243, 199, 0.9);
                  color: #92400e;
                  font-size: 1.2rem;
                  font-weight: 700;
                  line-height: 1.2;
                  white-space: nowrap;
                  text-decoration: none;
                  transition: background 0.15s ease, border-color 0.15s ease,
                    transform 0.15s ease;
                  @media (hover: hover) and (pointer: fine) {
                    &:hover {
                      background: rgba(253, 230, 138, 0.98);
                      border-color: rgba(217, 119, 6, 0.6);
                      color: #78350f;
                      text-decoration: none;
                    }
                  }
                  @media (max-width: ${mobileMaxWidth}) {
                    margin-right: 0.5rem;
                    padding: 0.35rem 0.7rem;
                    font-size: 1.1rem;
                  }
                `}
              >
                <span aria-hidden="true">🪑</span>
                <span>Sit at 3D Table</span>
              </Link>
            )}
            {!!currentChannel.id && <PinsButton />}
            {menuButtonShown && (
              <DropdownButton
                variant="outline"
                tone="flat"
                size="sm"
                color="neutral"
                listStyle={{
                  width: '22rem'
                }}
                icon="bars"
                text={menuLabel}
                menuProps={menuProps}
                onButtonClick={handleMenuButtonClick}
              />
            )}
            {!!selectedChannelId && !!currentChannel.id && (
              <div style={{ marginLeft: '1.2rem' }}>
                <div
                  style={{
                    cursor: 'pointer',
                    fontSize: '2rem'
                  }}
                  onClick={onFavoriteClick}
                  onMouseEnter={() => {
                    if (!favorited) {
                      setAddToFavoritesShown(true);
                    }
                  }}
                  onMouseLeave={() => setAddToFavoritesShown(false)}
                >
                  <Icon
                    style={{ color: 'var(--tw-karma-star, #f59e0b)' }}
                    icon={favorited ? 'star' : ['far', 'star']}
                  />
                </div>
                <FullTextReveal
                  direction="left"
                  className="desktop"
                  show={addToFavoritesShown && !favorited}
                  text={addToFavoritesLabel}
                  style={{
                    marginTop: '0.7rem',
                    width: 'auto',
                    minWidth: '',
                    maxWidth: '',
                    padding: '1rem'
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>
      {showLumineTools && dutyOpen && (
        <React.Suspense fallback={null}>
          <WebsiteSuggestionDutyModal
            key={userId}
            viewerId={userId}
            onClose={() => setDutyOpen(false)}
          />
        </React.Suspense>
      )}
      {blockModalMode && partner?.username && (
        <BlockUserModal
          user={{ id: partnerId, username: partner.username }}
          mode={blockModalMode}
          onHide={() => setBlockModalMode(null)}
        />
      )}
    </ErrorBoundary>
  );

  function handleMenuButtonClick(willBeShown: boolean) {
    if (!willBeShown) return;
    setDeviceNotificationsEnabled(getDesktopNotificationStatus() === 'enabled');
  }

  async function handleNotificationMuteChange() {
    if (!notificationSettings || notificationMuteSaving) return;
    const muted = !notificationsMuted;
    setNotificationMuteSaving(true);
    try {
      const settings = await updateChatNotificationMute({
        channelId: selectedChannelId,
        muted
      });
      onSetChatNotificationSettings(settings);
      showToast({
        message: muted
          ? 'Push notifications muted for this chat.'
          : 'Push notifications unmuted for this chat.'
      });
    } catch (error) {
      console.error('Failed to update chat push notification mute:', error);
      showToast({
        message: 'Could not update push notifications for this chat.'
      });
    } finally {
      setNotificationMuteSaving(false);
    }
  }
}
