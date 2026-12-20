import React, { useState } from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import { getWorldFrame } from '~/contexts/Chat/worldFrame';
import ImagePreview from './FileAttachment/ImagePreview';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import { useChatContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import {
  getMessageWorldOrigin,
  WORLD_ORIGIN_BUILD_ID,
  type WorldOriginMeta
} from '~/helpers/generalChatFeed';
import { PRESENCE_HIDDEN_USER_IDS } from '~/helpers/hiddenPresence';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import { useWalkUp } from '~/helpers/hooks/useSocialWalkups';
import { readLiveNowEntry } from '~/helpers/liveNow';
import { primaryJoinAction } from '~/helpers/socialWalkups';

const bannerClass = css`
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  width: fit-content;
  max-width: 100%;
  min-width: 0;
  margin-bottom: 0.45rem;
  padding: 0.2rem;
  border-radius: 999px;
  background: ${Color.logoBlue(0.07)};
  border: 1px solid ${Color.logoBlue(0.2)};
  font-size: 1.2rem;
  line-height: 1.35;

  a {
    display: inline-flex;
    align-items: center;
    min-height: 2.6rem;
    gap: 0.45rem;
    border-radius: inherit;
    white-space: nowrap;
    text-decoration: none;
    font: inherit;
    font-weight: 700;
    min-width: 0;
    padding-left: 0.75rem;
    color: ${Color.logoBlue()};
  }
  a:hover {
    background: ${Color.logoBlue(0.08)};
  }
  .place {
    overflow: hidden;
    text-overflow: ellipsis;
    color: ${Color.darkerGray()};
    margin-right: 0.5rem;
  }
  .action {
    display: inline-flex;
    align-items: center;
    flex: none;
    gap: 0.45rem;
    padding: 0.5rem 0.95rem;
    border-radius: inherit;
    background: ${Color.logoBlue()};
    color: #fff;
  }
  .room {
    display: inline-block;
    max-width: 15rem;
    overflow: hidden;
    text-overflow: ellipsis;
    vertical-align: bottom;
    white-space: nowrap;
  }
  @media (max-width: 760px) {
    .room {
      display: none;
    }
  }
  @media (pointer: coarse) {
    a,
    button {
      min-height: 3.4rem;
    }
  }
`;

interface Props {
  settings: unknown;
  messageId?: number;
  subchannelId?: number;
  senderUserId?: number;
  myId?: number;
}

export default function WorldOriginBanner({ settings, ...props }: Props) {
  const origin = getMessageWorldOrigin(settings);
  if (origin?.buildId !== WORLD_ORIGIN_BUILD_ID) return null;
  return (
    <>
      <WorldOriginActions origin={origin} {...props} />
      {!!props.messageId && (
        <WorldPreview
          settings={settings}
          messageId={props.messageId}
          subchannelId={props.subchannelId || 0}
        />
      )}
    </>
  );
}

function WorldPreview({
  settings,
  messageId,
  subchannelId
}: {
  settings: unknown;
  messageId: number;
  subchannelId: number;
}) {
  const update = useChatContext((v) => v.state.worldFrames?.[messageId]);
  const frame = getWorldFrame(settings, messageId, subchannelId, update);
  const [broken, setBroken] = useState('');
  if (!frame || broken === frame.url) return null;
  return (
    <div
      style={{
        width: Math.min(272, frame.width, (184 * frame.width) / frame.height),
        maxWidth: '100%',
        aspectRatio: frame.width + '/' + frame.height,
        marginBottom: '0.45rem',
        borderRadius: '1rem',
        overflow: 'hidden'
      }}
    >
      <ImagePreview
        fileName="Twinkle World.jpg"
        src={frame.url}
        alt="Twinkle World when this message was sent"
        onSetImageWorks={(works) => {
          if (!works) setBroken(frame.url);
        }}
      />
    </div>
  );
}

function WorldOriginActions({
  origin,
  senderUserId = 0,
  myId = 0
}: Omit<Props, 'settings'> & { origin: WorldOriginMeta }) {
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
    live.activity.id === origin.buildId &&
    live.member.id === Number(senderUserId) &&
    primaryJoinAction(live.member.joinable)?.verb === 'join'
      ? live.member
      : null;
  // The message records a place, not ongoing presence. joinUser would force
  // Twinkle World even when the sender is now in a Firestar room.
  // Atlas deep links require a landmark. Use the app's default plaza for
  // older messages without a recorded landmark.
  const params = new URLSearchParams({
    world: 'twinkle',
    joinLandmark: origin.landmarkId || 'commons.star-arch-plaza'
  });
  const place = origin.landmarkLabel || 'Twinkle World';
  const visitTitle =
    origin.landmarkId && origin.landmarkLabel
      ? `Visit ${place} in 3D Twinkle World`
      : 'Visit 3D Twinkle World';
  const joinTitle = host
    ? `Join @${host.username} now in Twinkle Explorers${host.joinable?.label ? ' · ' + host.joinable.label : ''}`
    : undefined;

  return (
    <div className={bannerClass} data-testid="world-origin-banner">
      <Link
        to={`/app/${origin.buildId}?${params}`}
        title={visitTitle}
        aria-label={visitTitle}
        onClick={(event) => event.stopPropagation()}
      >
        <Icon icon="globe" />
        3D
        <span className="place">· {place}</span>
        {!host && (
          <span className="action">
            Visit <Icon icon="arrow-right" />
          </span>
        )}
      </Link>
      {host && (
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
                buildId: origin.buildId,
                host,
                intent: 'play',
                verb: 'join',
                source: 'card',
                appTitle: live?.activity.title || 'Twinkle Explorers'
              });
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
          {!joining && host.joinable?.label && (
            <span className="room"> · {host.joinable.label}</span>
          )}
        </Button>
      )}
    </div>
  );
}
