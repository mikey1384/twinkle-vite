import React, { memo } from 'react';
import moment from 'moment';
import { css, cx } from '@emotion/css';
import ProfilePic from '~/components/ProfilePic';
import UsernameText from '~/components/Texts/UsernameText';
import RichText from '~/components/Texts/RichText';
import Spoiler from '../../Message/MessageBody/Spoiler';
import { isValidSpoiler } from '~/helpers/stringHelpers';
import type { EarlierMessage } from '~/contexts/Chat/playerHistory';
import type { PlayerWorld } from '~/contexts/Chat/worldFrame';
import { GENERAL_CHAT_ID } from '~/helpers/generalChatFeed';
import WorldOriginBanner from '../../Message/MessageBody/WorldOriginBanner';
import { MessageStyle } from '../../Styles';
import {
  CHAT_TEXT_LINE_HEIGHT,
  chatAuthorClass,
  chatCompactTimestampClass,
  chatTextClass
} from '../../typography';

// A message typed inside the game. The original lives in another table, so
// it can be read here but not answered, edited or pinned.
function PlayerHistoryRow({
  row,
  settings,
  userId,
  world,
  channelId,
  displayedThemeColor,
  isGrouped,
  samePlace,
  canJoin
}: {
  row: EarlierMessage;
  settings: unknown;
  userId: number;
  world: PlayerWorld;
  channelId: number;
  displayedThemeColor: string;
  isGrouped: boolean;
  samePlace: boolean;
  canJoin: boolean;
}) {
  const time = moment.unix(row.timeStamp);
  return (
    <div
      className={MessageStyle.container}
      style={
        isGrouped
          ? { paddingTop: '0.3rem', paddingBottom: '0.3rem' }
          : undefined
      }
    >
      <div className={MessageStyle.profilePic}>
        {isGrouped ? (
          <span
            title={time.format('lll')}
            aria-label={time.format('lll')}
            className={chatCompactTimestampClass}
          >
            {time.format('HH:mm')}
          </span>
        ) : (
          <ProfilePic
            style={{ width: '100%' }}
            userId={row.userId}
            profilePicUrl={row.profilePicUrl || ''}
          />
        )}
      </div>
      <div className={MessageStyle.content}>
        {!isGrouped && (
          <div className={MessageStyle.authorRow}>
            <UsernameText
              className={chatAuthorClass}
              color="#334155"
              textStyle={{ fontWeight: 600 }}
              user={{ id: row.userId, username: row.username }}
            />
            <span className={MessageStyle.timeStamp}>{time.format('lll')}</span>
          </div>
        )}
        <WorldOriginBanner
          settings={settings}
          messageId={row.frame ? Number(row.sourceId) : undefined}
          channelId={row.kind === 'general' ? GENERAL_CHAT_ID : channelId}
          atlasChannelId={channelId}
          playerWorld={world}
          senderUserId={row.userId}
          myId={userId}
          samePlace={isGrouped && samePlace}
          canJoin={canJoin}
        />
        {isValidSpoiler(row.content) ? (
          <div className={MessageStyle.messageWrapper}>
            <Spoiler content={row.content} />
          </div>
        ) : (
          <div
            className={cx(
              MessageStyle.messageWrapper,
              MessageStyle.messageSurface
            )}
            data-message-surface={row.userId === userId ? 'own' : 'peer'}
          >
            <RichText
              className={chatTextClass}
              lineHeight={CHAT_TEXT_LINE_HEIGHT}
              readMoreHeightFixed
              contentId={row.key}
              contentType="chat"
              section="player-history"
              theme={displayedThemeColor}
            >
              {row.content.trimEnd()}
            </RichText>
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(PlayerHistoryRow);

export const historyRowClass = css`
  width: 100%;
  display: block;
  outline: none;
  transition: background 0.35s ease;
`;
