import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import Loading from '~/components/Loading';
import Button from '~/components/Button';
import SearchInput from '~/components/Texts/SearchInput';
import AiFrame from '~/components/Avatar/AiFrame';
import { noBorderInAiFrame } from '~/components/Avatar/AvatarFrame';
import MemberListItem from './MemberListItem';
import useMemberSearch from './useMemberSearch';
import {
  useAppContext,
  useChatContext,
  useKeyContext
} from '~/contexts';
import { Color, mobileMaxWidth } from '~/constants/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Icon from '~/components/Icon';
import {
  handleLumineAvatarError,
  LUMINE_AVATAR_URL
} from '~/components/ZeroPic/lumineAvatar';
import LumineLink from '~/components/ZeroPic/LumineLink';
import { useProjectChannelChat } from '~/components/Build/ProjectChannel/ChatContext';
import CliGuideModal from '~/components/Build/ProjectChannel/CliGuideModal';
import RunnerSelectorPill from '~/components/Build/ProjectChannel/RunnerSelectorPill';
import { resolveLumineSidebarBadgeState } from '~/components/Build/ProjectChannel/lumineSidebarBadgeHelpers';
import type {
  ProjectChannelCliAgent,
  ProjectChannelSidebarSummary
} from '~/components/Build/ProjectChannel/types';
import { css } from '@emotion/css';
import { GENERAL_CHAT_ID } from '~/constants/defaultValues';
import { shouldShowPinnedLumineMember } from '~/helpers/projectChannelMemberCount';

const lumineMemberRowClass = css`
  display: flex;
  width: 100%;
  padding: 1rem;
  align-items: center;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.85rem 0.75rem;
    flex-wrap: wrap;
    row-gap: 0.45rem;
    column-gap: 0.8rem;
  }
`;

const lumineMemberAvatarWrapClass = css`
  position: relative;
  width: 4rem;
  height: 4rem;
  flex-shrink: 0;
  @media (max-width: ${mobileMaxWidth}) {
    width: 3rem;
    height: 3rem;
  }
`;

const lumineMemberFrameClass = css`
  width: 100%;
  height: 100%;
`;

const lumineMemberAvatarCircleClass = css`
  width: 100%;
  height: 100%;
  border-radius: 50%;
  overflow: hidden;
  background-color: #1c2541;
  border: 1px solid rgba(28, 37, 65, 0.22);
  ${noBorderInAiFrame}
`;

const lumineMemberAvatarImgClass = css`
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 18%;
  transform: scale(1.16);
  display: block;
`;

const lumineOnlineDotClass = css`
  position: absolute;
  right: 0;
  bottom: 0;
  width: 1.15rem;
  height: 1.15rem;
  border-radius: 50%;
  background-color: #cbd5e1;
  &[data-online='true'] {
    background-color: #22c55e;
  }
  border: 2px solid #ffffff;
`;

const lumineMemberLabelWrapClass = css`
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  row-gap: 0.35rem;
  column-gap: 0.65rem;
  margin-left: 2rem;
  flex: 1 1 auto;
  min-width: 0;
  @media (max-width: ${mobileMaxWidth}) {
    margin-left: 0;
    column-gap: 0.45rem;
    flex: 1 1 8.5rem;
  }
`;

const lumineMemberNameClass = css`
  font-size: 1.5rem;
  font-weight: 700;
  color: ${Color.darkerGray()};
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.3rem;
  }
`;

const studioAiPillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  padding: 0.16rem 0.68rem;
  border-radius: 999px;
  background-color: #eef2ff;
  border: 1px solid #c7d2fe;
  color: #4338ca;
  font-size: 1.1rem;
  font-weight: 800;
  line-height: 1.35;
  white-space: nowrap;
  flex-shrink: 0;
  max-width: 100%;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1rem;
    padding: 0.14rem 0.52rem;
    gap: 0.28rem;
  }
`;

const studioAiBtnClass = css`
  ${studioAiPillClass};
  position: relative;
  cursor: pointer;
  transition:
    background-color 0.12s ease,
    border-color 0.12s ease,
    box-shadow 0.12s ease;
  @media (pointer: coarse), (max-width: ${mobileMaxWidth}) {
    &::after {
      content: '';
      position: absolute;
      inset: -14px -3px;
    }
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background-color: #e0e7ff;
      border-color: #818cf8;
    }
  }
  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--tw-accent-ring, rgba(65, 140, 235, 0.22));
  }
  &:disabled {
    opacity: 0.65;
    cursor: default;
  }
`;

const lumineCliBtnClass = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.16rem 0.68rem;
  border-radius: 999px;
  background-color: var(--tw-accent-tint, #eaf3fe);
  border: 1px solid var(--tw-accent-border, #bfdbfe);
  color: var(--tw-accent-ink, #2563eb);
  font-size: 1.1rem;
  font-weight: 800;
  line-height: 1.35;
  white-space: nowrap;
  flex-shrink: 0;
  max-width: 100%;
  cursor: pointer;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1rem;
    padding: 0.14rem 0.52rem;
    gap: 0.28rem;
  }
  @media (pointer: coarse), (max-width: ${mobileMaxWidth}) {
    &::after {
      content: '';
      position: absolute;
      inset: -14px -3px;
    }
  }
  transition:
    background-color 0.12s ease,
    border-color 0.12s ease,
    box-shadow 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background-color: var(--tw-accent-tint-hover, #dbeafe);
      border-color: var(--tw-accent, #418ceb);
    }
  }
  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--tw-accent-ring, rgba(65, 140, 235, 0.22));
  }
  &:disabled {
    opacity: 0.65;
    cursor: default;
  }
`;

// Smaller groups fit on the screen, so they need no search.
const SEARCH_FROM_MEMBERS = 10;

const searchBarClass = css`
  position: sticky;
  top: 0;
  z-index: 3;
  padding: 0.8rem 1rem;
  background: var(--chat-side-bg, #f8fafc);
  container: member-search / inline-size;
  && button::after {
    content: '';
    position: absolute;
    inset: min(0px, calc((100% - 44px) / 2));
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.6rem;
  }
`;

// The panel is about 112-140px wide on phones and small tablets. The icon makes
// room for the name being typed.
const searchInputClass = css`
  @container member-search (max-width: 180px) {
    && .search-input__icon {
      font-size: 1.5rem;
      left: 0.9rem;
    }
    && input {
      padding-left: 3rem !important;
    }
    &&:has(input:not(:placeholder-shown)) .search-input__icon {
      display: none;
    }
    && input:not(:placeholder-shown) {
      padding-left: 1rem !important;
    }
  }
`;

const searchNoteClass = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.8rem;
  padding: 1.6rem 1rem;
  text-align: center;
  font-size: 1.4rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
  color: var(--chat-secondary-text, #334155);
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.3rem;
  }
`;

export function usePinnedLumineRowProps(
  channelId: number,
  projectChannel: ProjectChannelSidebarSummary | null,
  viewerUserId: number
) {
  const projectChannelChat = useProjectChannelChat();
  const projectChannelState =
    projectChannelChat?.state?.link &&
    projectChannelChat.viewerUserId === viewerUserId &&
    Number(projectChannelChat.state.link.channelId) === Number(channelId)
      ? projectChannelChat.state
      : null;
  const activeSubchannelId = Number(projectChannelChat?.activeSubchannelId || 0);
  const branchAgentsFailed = projectChannelChat?.branchAgentsFailed;
  const badgeState = useMemo(
    () =>
      resolveLumineSidebarBadgeState({
        projectChannel,
        projectChannelState,
        activeSubchannelId,
        branchAgentsFailed,
        viewerUserId
      }),
    [activeSubchannelId, branchAgentsFailed, projectChannel, projectChannelState, viewerUserId]
  );

  return {
    badgeState,
    viewerUserId,
    activeSubchannelId,
    branchAgentsFailed,
    refreshBranchAgents: projectChannelChat?.refreshBranchAgents,
    activeRoomLabel:
      projectChannelState?.roomPermissions?.roomLabel ||
      projectChannelState?.activeBranch?.label ||
      'Main',
    ownerUserId: Number(
      projectChannelState?.build?.ownerId || projectChannel?.buildOwnerId || 0
    ),
    ownerUsername: String(
      projectChannelState?.build?.ownerUsername || 'owner'
    ),
    batteryOffers: projectChannelState?.batteryOffers || null,
    cliDutyBusy: Boolean(projectChannelChat?.cliDutyBusy),
    canAssignAgent: Boolean(badgeState.isPersonalBranch || projectChannelState?.permissions?.canWrite),
    onSetDefaultRunner: projectChannelChat?.onSetDefaultRunner,
    onAssignCliAgent: projectChannelChat?.onAssignCliAgent,
    onUpdateCliAgent: projectChannelChat?.onUpdateCliAgent,
    onRemoveCliAgent: projectChannelChat?.onRemoveCliAgent,
    onLoadBatteryOffers: projectChannelChat?.onLoadBatteryOffers,
    onCreateBatteryOffer: projectChannelChat?.onCreateBatteryOffer,
    onRevokeBatteryOffer: projectChannelChat?.onRevokeBatteryOffer,
    onOpenCliGuide: projectChannelChat?.onOpenCliGuide
  };
}

export function LuminePinnedMemberRow({
  badgeState,
  viewerUserId = 0,
  activeSubchannelId = 0,
  activeRoomLabel = 'Main',
  branchAgentsFailed,
  refreshBranchAgents,
  ownerUserId = 0,
  ownerUsername = 'owner',
  batteryOffers = null,
  cliDutyBusy = false,
  canAssignAgent = true,
  onSetDefaultRunner,
  onAssignCliAgent,
  onUpdateCliAgent,
  onRemoveCliAgent,
  onLoadBatteryOffers,
  onCreateBatteryOffer,
  onRevokeBatteryOffer,
  onOpenCliGuide
}: {
  badgeState: ReturnType<typeof resolveLumineSidebarBadgeState>;
  viewerUserId?: number;
  activeSubchannelId?: number;
  activeRoomLabel?: string;
  branchAgentsFailed?: boolean;
  refreshBranchAgents?: () => void;
  ownerUserId?: number;
  ownerUsername?: string;
  batteryOffers?: import('~/components/Build/ProjectChannel/types').TeamBatteryOffersViewerPayload | null;
  cliDutyBusy?: boolean;
  canAssignAgent?: boolean;
  onSetDefaultRunner?: (defaultCliAgentId: number | null) => Promise<void> | void;
  onAssignCliAgent?: (input: {
    agentName: string;
    providerLabel?: string;
    dailyTaskLimit?: number | null;
    setAsDefault?: boolean;
  }) => Promise<ProjectChannelCliAgent | null | void> | void;
  onUpdateCliAgent?: (input: {
    agentId: number;
    isEnabled?: boolean;
    dailyTaskLimit?: number | null;
  }) => Promise<void> | void;
  onRemoveCliAgent?: (agentId: number) => Promise<void> | void;
  onLoadBatteryOffers?: () => Promise<any> | void;
  onCreateBatteryOffer?: (input: {
    capEnergyUnits: number;
    percent: number;
  }) => Promise<void> | void;
  onRevokeBatteryOffer?: (offerId: number) => Promise<void> | void;
  onOpenCliGuide?: (agentLabel?: string | null) => void;
}) {
  const loadMyAgents = useAppContext(
    (v) => v.requestHelpers.loadBuildChannelCliAgents
  );
  const presence = badgeState.isOnline ? 'Online' : badgeState.label;
  const [fallbackCliGuideOpen, setFallbackCliGuideOpen] = useState(false);
  return (
    <div
      className={lumineMemberRowClass}
      data-testid="chat-members-lumine-row"
    >
      <div className={lumineMemberAvatarWrapClass}>
        <LumineLink picture><AiFrame ai="Lumine" className={lumineMemberFrameClass}>
          <div className={lumineMemberAvatarCircleClass}>
            <img
              src={LUMINE_AVATAR_URL}
              alt="Lumine"
              loading="eager"
              decoding="async"
              onError={handleLumineAvatarError}
              className={lumineMemberAvatarImgClass}
            />
          </div>
        </AiFrame></LumineLink>
        <span
          className={lumineOnlineDotClass}
          data-online={badgeState.isOnline}
          role="img"
          aria-label={presence}
          title={presence}
        />
      </div>
      <div className={lumineMemberLabelWrapClass}>
        <LumineLink className={lumineMemberNameClass}>Lumine</LumineLink>
        {badgeState.interaction === 'runner_selector' && badgeState.buildId > 0 ? (
          <RunnerSelectorPill
            key={`${badgeState.buildId}:${viewerUserId}:${badgeState.isFounder}`}
            buildId={badgeState.buildId}
            buildTitle={badgeState.buildTitle}
            ownerUserId={ownerUserId}
            ownerUsername={ownerUsername}
            activeSubchannelId={activeSubchannelId}
            activeRoomLabel={activeRoomLabel}
            isPersonalBranch={badgeState.isPersonalBranch}
            branchAgentsFailed={branchAgentsFailed}
            refreshBranchAgents={refreshBranchAgents}
            cliDuty={badgeState.cliDuty}
            batteryOffers={batteryOffers}
            isFounder={badgeState.isFounder}
            loadMyAgents={badgeState.isFounder ? undefined : loadMyAgents}
            onLoadBatteryOffers={onLoadBatteryOffers}
            onCreateBatteryOffer={onCreateBatteryOffer}
            onRevokeBatteryOffer={onRevokeBatteryOffer}
            onOpenCliGuide={onOpenCliGuide}
            canAssignAgent={canAssignAgent}
            viewerUserId={viewerUserId}
            busy={cliDutyBusy}
            onSetDefaultRunner={badgeState.isFounder ? onSetDefaultRunner : undefined}
            onAssignAgent={onAssignCliAgent}
            onUpdateAgent={onUpdateCliAgent}
            onRemoveAgent={onRemoveCliAgent}
            renderTrigger={({ open, toggle, busy }) => (
              <button
                type="button"
                className={
                  badgeState.lumineCliActive
                    ? lumineCliBtnClass
                    : studioAiBtnClass
                }
                aria-expanded={open}
                aria-haspopup="dialog"
                disabled={busy}
                title={badgeState.tooltip}
                onClick={toggle}
                data-testid="chat-members-lumine-badge"
                data-badge-mode={badgeState.lumineCliActive ? 'cli' : 'builtin'}
                data-badge-role={badgeState.isFounder ? 'owner' : 'member'}
              >
                {badgeState.showCodeIcon ? (
                  <Icon
                    icon="code"
                    style={{ fontSize: '1.05rem', flexShrink: 0 }}
                  />
                ) : null}
                <span>{badgeState.label}</span>
                <Icon
                  icon={open ? 'chevron-up' : 'chevron-down'}
                  style={{
                    fontSize: '0.88rem',
                    opacity: 0.78,
                    flexShrink: 0
                  }}
                />
              </button>
            )}
          />
        ) : badgeState.interaction === 'cli_guide' ? (
          <>
            <button
              type="button"
              className={lumineCliBtnClass}
              title={badgeState.tooltip}
              onClick={() => {
                if (onOpenCliGuide) {
                  onOpenCliGuide(null);
                } else if (badgeState.buildId > 0) {
                  setFallbackCliGuideOpen(true);
                }
              }}
              data-testid="chat-members-lumine-badge"
              data-badge-mode="cli"
              data-badge-role="member"
            >
              <Icon
                icon="code"
                style={{ fontSize: '1.05rem', flexShrink: 0 }}
              />
              <span>{badgeState.label}</span>
            </button>
            {fallbackCliGuideOpen && badgeState.buildId > 0 ? (
              <CliGuideModal
                isOpen={fallbackCliGuideOpen}
                buildId={badgeState.buildId}
                projectTitle={badgeState.buildTitle}
                onClose={() => setFallbackCliGuideOpen(false)}
              />
            ) : null}
          </>
        ) : (
          <span
            className={studioAiPillClass}
            data-testid="chat-members-lumine-badge"
            data-badge-mode="builtin"
            data-badge-role="member"
          >
            {badgeState.label}
          </span>
        )}
      </div>
    </div>
  );
}

export default function Members({
  channelId,
  creatorId,
  footer,
  isAIChat,
  isTwoPeople: isTwoPeopleProp,
  loadMoreMembersShown,
  members,
  onlineMemberObj,
  pinnedLumineRowProps,
  projectChannel: projectChannelProp,
  theme
}: {
  channelId: number;
  creatorId: number;
  // rendered under the member list (a crew chat's path checklist)
  footer?: React.ReactNode;
  isAIChat: boolean;
  isTwoPeople?: boolean;
  loadMoreMembersShown: boolean;
  members: any[];
  onlineMemberObj: any;
  pinnedLumineRowProps: ReturnType<typeof usePinnedLumineRowProps>;
  projectChannel?: ProjectChannelSidebarSummary | null;
  theme: string;
}) {
  const nextMemberCursor = useChatContext(
    (v) => v.state.channelsObj[channelId]?.nextMemberCursor
  );
  const rosterMembers = useChatContext(
    (v) => v.state.channelsObj[channelId]?.members
  );
  const allMemberIds = useChatContext(
    (v) => v.state.channelsObj[channelId]?.allMemberIds
  );
  const contextProjectChannel = useChatContext(
    (v) => v.state.channelsObj[channelId]?.projectChannel || null
  );
  const contextIsTwoPeople = useChatContext((v) =>
    Boolean(v.state.channelsObj[channelId]?.twoPeople)
  );
  const activeProjectChannel =
    projectChannelProp !== undefined ? projectChannelProp : contextProjectChannel;
  const isTwoPeople =
    isTwoPeopleProp !== undefined ? isTwoPeopleProp : contextIsTwoPeople;
  const userId = useKeyContext((v) => v.myState.userId);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMoreChannelMembers = useAppContext(
    (v) => v.requestHelpers.loadMoreChannelMembers
  );
  const channelOnCallId = useChatContext((v) => v.state.channelOnCall.id);
  const membersOnCallObj = useChatContext((v) => v.state.channelOnCall.members);
  const onLoadMoreChannelMembers = useChatContext(
    (v) => v.actions.onLoadMoreChannelMembers
  );
  const membersOnCall = useMemo(
    () =>
      channelOnCallId === channelId
        ? members.filter((member) => !!membersOnCallObj[member.id])
        : [],
    [channelId, channelOnCallId, members, membersOnCallObj]
  );

  const membersNotOnCall = useMemo(
    () =>
      channelOnCallId === channelId
        ? members.filter((member) => !membersOnCallObj[member.id])
        : members,
    [channelId, channelOnCallId, members, membersOnCallObj]
  );

  const callIsOnGoing = useMemo(
    () => membersOnCall.length > 0,
    [membersOnCall.length]
  );

  const ownerInNotOnCall = useMemo(
    () =>
      membersNotOnCall.some(
        (member) => Number(member?.id) === Number(creatorId)
      ),
    [creatorId, membersNotOnCall]
  );
  const ownerInOnCall = useMemo(
    () =>
      membersOnCall.some((member) => Number(member?.id) === Number(creatorId)),
    [creatorId, membersOnCall]
  );
  const showPinnedLumine = shouldShowPinnedLumineMember({
    projectChannel: activeProjectChannel,
    isTwoPeople,
    isAIChat,
    channelId,
    generalChatId: GENERAL_CHAT_ID
  });
  const searchable =
    !isTwoPeople &&
    !isAIChat &&
    channelId !== GENERAL_CHAT_ID &&
    (allMemberIds?.length || 0) >= SEARCH_FROM_MEMBERS;
  const search = useMemberSearch(channelId, members);
  const searchActive = searchable && Boolean(search.text);
  const listRef = useRef<HTMLDivElement | null>(null);
  const restoreRef = useRef<number | null>(null);
  const [panelHeight, setPanelHeight] = useState(0);

  // The box stays where it is while the list under it gets shorter. On phones
  // it moves to the top first, so the keyboard doesn't cover the names. Clearing
  // it puts the list back where it was.
  useLayoutEffect(() => {
    const panel = listRef.current?.closest<HTMLElement>('[data-chat-panel]');
    if (!panel || !listRef.current) return;
    if (searchActive) {
      const top =
        listRef.current.getBoundingClientRect().top -
        panel.getBoundingClientRect().top +
        panel.scrollTop;
      if ((restoreRef.current || 0) > top || window.innerWidth < 768) {
        panel.scrollTop = top;
      }
    } else if (restoreRef.current !== null) {
      panel.scrollTop = restoreRef.current;
      restoreRef.current = null;
    }
  }, [searchActive]);

  function handleSearchChange(text: string) {
    const panel = listRef.current?.closest<HTMLElement>('[data-chat-panel]');
    // remembered before the list gets shorter and the browser scrolls it up
    if (panel && text.trim() && !searchActive) {
      restoreRef.current = panel.scrollTop;
      setPanelHeight(panel.clientHeight);
    }
    search.setQuery(text);
  }

  return (
    <ErrorBoundary componentPath="Chat/RightMenu/ChatInfo/Members/index">
      <div
        ref={listRef}
        style={{
          // Not shrinking keeps the box in view past the first screen of names.
          ...(searchActive ? { minHeight: panelHeight, flexShrink: 0 } : {}),
          width: '100%',
          paddingBottom: loadMoreMembersShown ? 0 : '10rem',
          ...(isAIChat ? { height: '15rem' } : {})
        }}
      >
        {searchable && (
          <div
            className={searchBarClass}
            role="search"
            aria-label="Find a member"
          >
            <SearchInput
              className={searchInputClass}
              inputHeight="max(44px, 4.4rem)"
              placeholder={window.innerWidth < 1024 ? 'Search' : 'Find a member'}
              value={search.query}
              onChange={handleSearchChange}
            />
          </div>
        )}
        {searchActive ? renderResults() : (
          <>
        {callIsOnGoing && (
          <div
            style={{
              textAlign: 'center',
              width: '100%',
              fontWeight: 'bold',
              color: Color.darkerGray()
            }}
          >
            on call
          </div>
        )}
        {callIsOnGoing && (
          <div style={{ marginBottom: '2rem' }}>
            {membersOnCall.map((member) =>
              member.id ? (
                <React.Fragment key={`oncall-member-${member.id}`}>
                  <MemberListItem
                    creatorId={creatorId}
                    onlineMemberObj={onlineMemberObj}
                    member={member}
                  />
                  {showPinnedLumine &&
                  Number(member.id) === Number(creatorId) ? (
                    <LuminePinnedMemberRow {...pinnedLumineRowProps} />
                  ) : null}
                </React.Fragment>
              ) : null
            )}
          </div>
        )}
        {callIsOnGoing && membersNotOnCall.length > 0 && (
          <div
            style={{
              textAlign: 'center',
              width: '100%',
              fontWeight: 'bold',
              color: Color.darkerGray()
            }}
          >
            others
          </div>
        )}
        {showPinnedLumine && !ownerInNotOnCall && !ownerInOnCall ? (
          <LuminePinnedMemberRow {...pinnedLumineRowProps} />
        ) : null}
        {membersNotOnCall.map((member) =>
          member.id ? (
            <React.Fragment key={`member-${member.id}`}>
              <MemberListItem
                creatorId={creatorId}
                onlineMemberObj={onlineMemberObj}
                member={member}
              />
              {showPinnedLumine && Number(member.id) === Number(creatorId) ? (
                <LuminePinnedMemberRow {...pinnedLumineRowProps} />
              ) : null}
            </React.Fragment>
          ) : null
        )}
        {loadMoreMembersShown && (
          <LoadMoreButton
            theme={theme}
            loading={loadingMore}
            onClick={handleLoadMore}
            filled
            style={{
              marginTop: '2rem',
              width: '100%',
              borderRadius: 0,
              border: 0
            }}
          />
        )}
        {footer}
          </>
        )}
      </div>
    </ErrorBoundary>
  );

  function renderResults() {
    const lumineFound =
      showPinnedLumine && 'lumine'.includes(search.text.toLowerCase());
    return (
      <div aria-live="polite">
        {search.found.map((member) => (
          <MemberListItem
            key={`found-${member.id}`}
            creatorId={creatorId}
            onlineMemberObj={onlineMemberObj}
            member={member}
            stacked
            realName={
              member.username
                ?.toLowerCase()
                .includes(search.text.toLowerCase())
                ? undefined
                : member.realName
            }
          />
        ))}
        {lumineFound ? <LuminePinnedMemberRow {...pinnedLumineRowProps} /> : null}
        {search.searching ? (
          <Loading style={{ height: '6rem' }} />
        ) : search.failed ? (
          <div className={searchNoteClass} role="alert">
            Couldn’t search everyone.
            <Button variant="ghost" uppercase={false} onClick={search.retry}>
              Try again
            </Button>
          </div>
        ) : !search.found.length && !lumineFound ? (
          <div className={searchNoteClass}>
            No one in this group matches “{search.text}”.
          </div>
        ) : null}
        {search.loadMoreFailed ? (
          <div className={searchNoteClass} role="alert">
            Couldn’t load more.
          </div>
        ) : null}
        {search.loadMoreShown ? (
          <div style={{ padding: '1rem' }}>
            <LoadMoreButton
              stretch
              theme={theme}
              loading={search.loadingMore}
              onClick={search.loadMore}
            />
          </div>
        ) : null}
      </div>
    );
  }

  async function handleLoadMore() {
    if (loadingMore || nextMemberCursor === null) return;
    setLoadingMore(true);
    try {
      const page = await loadMoreChannelMembers({
        channelId,
        memberCursor: nextMemberCursor ?? 0
      });
      onLoadMoreChannelMembers({
        channelId,
        userId,
        page,
        requested: { nextMemberCursor, members: rosterMembers, allMemberIds }
      });
    } catch (error) {
      console.error('Error loading more channel members:', error);
    } finally {
      setLoadingMore(false);
    }
  }
}
