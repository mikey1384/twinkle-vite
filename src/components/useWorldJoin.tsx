import React, { useState } from 'react';
import { WORLD_ORIGIN_BUILD_ID } from '~/helpers/generalChatFeed';
import Button from '~/components/Button';
import { useChatContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import { PRESENCE_HIDDEN_USER_IDS } from '~/helpers/hiddenPresence';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import { useWalkUp } from '~/helpers/hooks/useSocialWalkups';
import { readLiveNowEntry } from '~/helpers/liveNow';
import { primaryJoinAction } from '~/helpers/socialWalkups';

export function useWorldJoin(
  myId: number,
  senderUserId: number,
  onJoined?: () => void
) {
  const [joining, setJoining] = useState(false);
  const walkUp = useWalkUp();
  const showToast = useToast();
  const { blockedIds } = useBlockedUsers();
  const entry = useChatContext((v) => v.state.chatStatus?.[senderUserId]);
  const live =
    myId && senderUserId
      ? readLiveNowEntry(String(senderUserId), entry, {
          myId,
          hiddenUserIds: PRESENCE_HIDDEN_USER_IDS,
          blockedUserIds: blockedIds
        })
      : null;
  const host =
    live &&
    live.activity.id === WORLD_ORIGIN_BUILD_ID &&
    live.member.id === Number(senderUserId) &&
    primaryJoinAction(live.member.joinable)?.verb === 'join'
      ? live.member
      : null;
  const joinTitle = host
    ? `Join @${host.username} now in Twinkle Explorers${host.joinable?.label ? ' · ' + host.joinable.label : ''}`
    : undefined;

  return host ? (
    <Button
      color="success"
      size="sm"
      shape="pill"
      tone="flat"
      style={{ flexShrink: 0 }}
      title={joinTitle}
      aria-label={joinTitle}
      disabled={joining}
      onClick={async (event) => {
        event.stopPropagation();
        setJoining(true);
        try {
          await walkUp({
            buildId: WORLD_ORIGIN_BUILD_ID,
            host,
            intent: 'play',
            verb: 'join',
            source: 'card',
            stayInPlace: onJoined ? true : undefined,
            appTitle: live?.activity.title || 'Twinkle Explorers'
          });
          onJoined?.();
        } catch {
          showToast({
            message: "Couldn't join. Try again.",
            duration: 4000
          });
        } finally {
          setJoining(false);
        }
      }}
    >
      {joining ? 'Joining…' : 'Join now'}
      {!onJoined && !joining && host.joinable?.label && (
        <span className="room"> · {host.joinable.label}</span>
      )}
    </Button>
  ) : null;
}
