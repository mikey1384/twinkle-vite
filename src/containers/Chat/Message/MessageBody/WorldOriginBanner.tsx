import { useChatContext } from '~/contexts';
import { useWorldJoin } from '~/components/useWorldJoin';
import React, { useState } from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import { getWorldFrame } from '~/contexts/Chat/worldFrame';
import ImagePreview from './FileAttachment/ImagePreview';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import {
  getMessageWorldOrigin,
  worldMessageDestination,
  WORLD_ORIGIN_BUILD_ID
} from '~/helpers/generalChatFeed';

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
  const destination = worldMessageDestination(origin);
  return (
    <>
      <WorldOriginActions destination={destination} {...props} />
      {!!props.messageId && (
        <WorldPreview
          world={destination.world}
          settings={settings}
          messageId={props.messageId}
          subchannelId={props.subchannelId || 0}
        />
      )}
    </>
  );
}

function WorldPreview({
  world,
  settings,
  messageId,
  subchannelId
}: {
  world: string;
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
        fileName={`${world}.jpg`}
        src={frame.url}
        alt={`${world} when this message was sent`}
        onSetImageWorks={(works) => {
          if (!works) setBroken(frame.url);
        }}
      />
    </div>
  );
}

function WorldOriginActions({
  destination,
  senderUserId = 0,
  myId = 0
}: Omit<Props, 'settings'> & {
  destination: ReturnType<typeof worldMessageDestination>;
}) {
  const join = useWorldJoin(myId, senderUserId);
  const { href, title: visitTitle, badge, place, world } = destination;
  return (
    <div className={bannerClass} data-testid="world-origin-banner">
      <Link
        to={href}
        title={visitTitle}
        aria-label={visitTitle}
        onClick={(event) => event.stopPropagation()}
      >
        <Icon icon="globe" />
        {place === world ? world : badge}
        {place !== world && <span className="place">· {place}</span>}
        {!join && (
          <span className="action">
            Visit <Icon icon="arrow-right" />
          </span>
        )}
      </Link>
      {join}
    </div>
  );
}
