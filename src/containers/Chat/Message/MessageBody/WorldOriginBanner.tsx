import React from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import {
  getMessageWorldOrigin,
  WORLD_ORIGIN_BUILD_ID
} from '~/helpers/generalChatFeed';

const bannerClass = css`
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem;
  max-width: 100%;
  margin-bottom: 0.45rem;
  padding: 0.25rem 0.9rem;
  border-radius: 999px;
  background: ${Color.logoBlue(0.08)};
  border: 1px solid ${Color.logoBlue(0.18)};
  color: ${Color.darkerGray()};
  font-size: 1.2rem;
  line-height: 1.35;
`;

const labelClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const joinLinkClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.15rem 0.7rem;
  border-radius: 999px;
  background: ${Color.logoBlue()};
  color: #fff !important;
  font-weight: 700;
  font-size: 1.15rem;
  text-decoration: none;
  white-space: nowrap;
  transition: opacity 0.15s ease;
  &:hover {
    opacity: 0.9;
    text-decoration: none;
  }
`;

export function buildWorldJoinPath({
  landmarkId,
  senderUserId
}: {
  landmarkId?: string;
  senderUserId?: number;
}): string {
  const params = new URLSearchParams();
  if (landmarkId) {
    params.set('joinLandmark', landmarkId);
  }
  const normalizedUserId = Number(senderUserId || 0);
  if (Number.isSafeInteger(normalizedUserId) && normalizedUserId > 0) {
    params.set('joinUser', String(normalizedUserId));
  }
  const query = params.toString();
  return query ? `/app/${WORLD_ORIGIN_BUILD_ID}?${query}` : `/app/${WORLD_ORIGIN_BUILD_ID}`;
}

export default function WorldOriginBanner({
  settings,
  senderUserId,
  senderUsername,
  myId
}: {
  settings: unknown;
  senderUserId?: number;
  senderUsername?: string;
  myId?: number;
}) {
  const origin = getMessageWorldOrigin(settings);
  if (!origin || origin.buildId !== WORLD_ORIGIN_BUILD_ID) return null;

  const isOwnMessage =
    Number(myId || 0) > 0 && Number(senderUserId || 0) === Number(myId || 0);
  const joinPath = buildWorldJoinPath({
    landmarkId: origin.landmarkId,
    senderUserId
  });
  const joinTitle = senderUsername
    ? `Teleport near @${senderUsername} in 3D World`
    : 'Join in 3D Twinkle World';

  return (
    <div className={bannerClass} data-testid="world-origin-banner">
      <span className={labelClass}>
        <Icon icon="sparkles" style={{ color: Color.logoBlue() }} />
        <span>
          Sent via 3D Twinkle World
          {origin.landmarkLabel ? ` · ${origin.landmarkLabel}` : ''}
        </span>
      </span>
      {!isOwnMessage && (
        <Link to={joinPath} className={joinLinkClass} title={joinTitle}>
          <span>Join in 3D</span>
          <Icon icon="arrow-right" />
        </Link>
      )}
    </div>
  );
}
