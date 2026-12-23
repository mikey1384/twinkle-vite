import { useChatContext } from '~/contexts';
import { useWorldJoin } from '~/components/useWorldJoin';
import React, { useState } from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import { getWorldFrame, type PlayerWorld } from '~/contexts/Chat/worldFrame';
import { playerRegionLabel } from '~/contexts/Chat/playerRooms';
import ImagePreview from './FileAttachment/ImagePreview';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import {
  GENERAL_CHAT_ID,
  getMessageWorldOrigin,
  worldMessageDestination,
  WORLD_ORIGIN_BUILD_ID,
  type WorldOriginMeta
} from '~/helpers/generalChatFeed';

const lineClass = css`
  display: flex;
  align-items: center;
  gap: calc(6 * var(--px));
  max-width: 100%;
  min-width: 0;
  min-height: calc(24 * var(--px));
  color: var(--tw-muted, #64748b);
  font-size: calc(12.5 * var(--px));
  font-weight: 600;
  line-height: 1.4;

  a,
  button.place {
    position: relative;
    display: inline-flex;
    align-items: center;
    align-self: stretch;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: transparent;
    font: inherit;
    cursor: pointer;
    text-decoration: none;
    /* A quiet line with a full-size touch target. It reaches down from the
       line, behind the message, and never up over the sender's name. */
    &::after {
      content: '';
      position: absolute;
      inset: 0 -3px auto;
      min-width: 44px;
      height: 44px;
    }
    &:focus-visible {
      outline: 2px solid var(--tw-focus-border, #64748b);
      outline-offset: 2px;
    }
  }
  a {
    flex: none;
    color: var(--tw-accent-ink, #2563eb);
    font-weight: 700;
  }
  .place {
    flex: 0 1 auto;
    min-width: 0;
    display: inline-flex;
    color: var(--tw-body, #334155);
    > span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
  .world {
    /* Gives way before the place does. */
    flex: 0 99 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  @media (hover: hover) and (pointer: fine) {
    a:hover,
    button.place:hover {
      text-decoration: underline;
    }
  }
  [data-caption] & {
    min-height: calc(36 * var(--px));
    padding: 0 calc(11 * var(--px));
    a,
    button:not(.place) {
      margin-left: auto;
    }
    /* Here the room above is the picture. */
    a::after,
    button.place::after {
      top: -8px;
    }
    button:not(.place)::after {
      top: -14px;
    }
  }
`;

const pictureClass = css`
  position: relative;
  max-width: 100%;
  margin-top: calc(3 * var(--px));
  overflow: hidden;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 4px 14px 14px 14px;
  background: var(--tw-surface, #fff);
  img {
    display: block;
    width: 100%;
    height: 100% !important;
    object-fit: cover !important;
  }
  /* With no place to name there is no caption, only the button. */
  && > button {
    position: absolute;
    right: calc(8 * var(--px));
    bottom: calc(8 * var(--px));
    &::after {
      top: -12px;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 4px 12px 12px 12px;
  }
`;

interface Props {
  settings: unknown;
  messageId?: number;
  channelId: number;
  atlasChannelId?: number;
  playerWorld?: PlayerWorld;
  subchannelId?: number;
  senderUserId?: number;
  myId?: number;
  // The line above already named this place for the same back-to-back sender.
  samePlace?: boolean;
  // Only the sender's newest message offers to join them.
  canJoin?: boolean;
}

export default function WorldOriginBanner({ settings, ...props }: Props) {
  const origin = getMessageWorldOrigin(settings);
  if (origin?.buildId !== WORLD_ORIGIN_BUILD_ID) return null;
  return <WorldOrigin origin={origin} settings={settings} {...props} />;
}

function WorldOrigin({
  origin,
  settings,
  messageId = 0,
  channelId,
  atlasChannelId,
  playerWorld,
  subchannelId = 0,
  senderUserId = 0,
  myId = 0,
  samePlace,
  canJoin
}: Props & { origin: WorldOriginMeta }) {
  const join = useWorldJoin(myId, canJoin ? senderUserId : 0, undefined, true);
  const update = useChatContext((v) => v.state.worldFrames?.[messageId]);
  const [broken, setBroken] = useState('');
  const saved = messageId
    ? getWorldFrame(
        settings,
        messageId,
        subchannelId,
        update,
        channelId,
        channelId === GENERAL_CHAT_ID ? undefined : playerWorld
      )
    : null;
  const frame = saved && saved.url !== broken ? saved : null;
  const { href, title, world, region } =
    worldMessageDestination(origin);
  const wholeWorld = region ? region === 'main' : !origin.landmarkId;
  const place = wholeWorld
    ? world
    : origin.landmarkLabel ||
      playerRegionLabel(region ? 'firestar' : 'atlas', origin.landmarkId);
  // A game's own room is already named at the top. Only another place is news
  // there. Every other chat always says which world the message came from.
  const placeShown = !(playerWorld && wholeWorld) && (!samePlace || !!frame);
  if (!placeShown && !join && !frame) return null;

  const line = (placeShown || join) && (
    <div className={lineClass} data-testid="world-origin-banner">
      {placeShown && (
        <>
          <Icon icon="map-marker-alt" />
          {playerWorld === 'firestar' && region ? (
            <button
              type="button"
              className="place"
              title={`Open ${place} in Firestar Map`}
              aria-label={`Open ${place} in Firestar Map`}
              onClick={(event) => {
                event.stopPropagation();
                window.dispatchEvent(
                  new CustomEvent('twinkle:firestar-atlas-open', {
                    detail: { channelId: atlasChannelId ?? channelId, region }
                  })
                );
              }}
            >
              <span>{place}</span>
            </button>
          ) : (
            <span className="place">
              <span>{place}</span>
            </span>
          )}
          {!playerWorld && !wholeWorld && (
            <span className="world">· {world}</span>
          )}
          {!join && (
            <Link
              to={href}
              title={title}
              aria-label={title}
              onClick={(event) => event.stopPropagation()}
            >
              Visit
            </Link>
          )}
        </>
      )}
      {join}
    </div>
  );
  if (!frame) return line || null;
  return (
    <div
      className={pictureClass}
      data-testid="game-picture"
      style={{
        width: `calc(${Math.max(
          200,
          Math.min(272, frame.width, (184 * frame.width) / frame.height)
        )} * var(--px))`
      }}
    >
      <div style={{ aspectRatio: `${frame.width}/${frame.height}` }}>
        <ImagePreview
          fileName={`${place}.jpg`}
          src={frame.url}
          alt={`${place} when this message was sent`}
          onSetImageWorks={(works) => {
            if (!works) setBroken(frame.url);
          }}
        />
      </div>
      {placeShown ? <div data-caption>{line}</div> : join}
    </div>
  );
}
