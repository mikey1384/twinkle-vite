import React, { memo, useMemo } from 'react';
import { timeSince } from '~/helpers/timeStampHelpers';
import { notiFeedListItem } from '../../Styles';
import RewardText from './RewardText';
import { galleryPictureUrl } from '~/helpers/profileGalleryPicture';
import ContentLink from '~/components/ContentLink';
import Icon from '~/components/Icon';
import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import { addCommasToNumber, truncateText } from '~/helpers/stringHelpers';
import {
  getNotificationContentTypeLabel,
  shouldShowNotificationContentDetail
} from '../../notificationLabels';

// A note is the first-class part of a Twinkle: shown first, in the giver's
// own words.
const rewardNoteClass = css`
  display: block;
  margin-bottom: 0.4rem;
  font-size: 1.4rem;
  font-weight: 600;
  line-height: 1.45;
  color: ${Color.darkerGray()};
  overflow-wrap: anywhere;
`;

const autoRewardCardClass = css`
  ${notiFeedListItem};
  border: 1px solid #e2e8f0;
  gap: 0.55rem;
`;

const autoRewardTopRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 0.6rem;
  flex-wrap: wrap;
`;

// Canonical vibrant XP green (strictly invariant; NEVER overridden by profileTheme).
const autoXpPillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  background: #eaf8eb;
  border: 1px solid #bbf7d0;
  color: #16a34a;
  font-weight: 800;
  font-size: 1.3rem;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
`;

const autoEffortStarsClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.15rem;
  color: #f59e0b;
  font-size: 1.1rem;
`;

const autoReasonClass = css`
  font-size: 1.35rem;
  line-height: 1.45;
  color: #334155;
  overflow-wrap: anywhere;
`;

const autoTargetLineClass = css`
  font-size: 1.35rem;
  line-height: 1.4;
  color: #475569;
  overflow-wrap: anywhere;
`;

function RewardItem({
  actionColor,
  infoColor,
  linkColor,
  rewardColor,
  missionColor,
  reward: {
    id,
    source,
    unread,
    targetTitle,
    pictureSrc,
    missionType,
    isTask,
    contentId,
    contentType,
    rootId,
    rootType,
    rootTargetType,
    rootMissionType,
    rewardAmount,
    xpAwarded,
    effortLevel,
    reason,
    rewardType,
    rewarderId,
    rewarderUsername,
    rewardComment,
    targetObj,
    timeStamp
  }
}: {
  actionColor: string;
  contentId?: number;
  contentType?: string;
  infoColor: string;
  isTask?: boolean;
  linkColor: string;
  reward: any;
  rewardColor: string;
  missionColor: string;
}) {
  const isToday = useMemo(() => {
    const d = new Date(Number(timeStamp) * 1000);
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }, [timeStamp]);

  if (source === 'recommendation') {
    const typeLabel =
      contentType === 'build'
        ? 'app'
        : getNotificationContentTypeLabel({
            contentType,
            passType: rootTargetType
          });
    return (
      <nav className={autoRewardCardClass}>
        <div className={autoTargetLineClass}>
          <ContentLink
            contentType="user"
            content={{ username: rewarderUsername, byUser: true }}
          />
          {' recommended your '}
          {contentType === 'picture' && pictureSrc && (
            <img alt="" src={galleryPictureUrl(pictureSrc)} width={32} height={32}
              style={{ objectFit: 'cover', borderRadius: 6, verticalAlign: 'middle', marginRight: 4 }} />
          )}
          <ContentLink
            contentType={contentType}
            rootType={rootTargetType}
            content={{ id: contentId, username: targetTitle, missionType }}
            label={
              targetTitle
                ? `${typeLabel} “${truncateText({ text: targetTitle, limit: 80 })}”`
                : typeLabel
            }
          />
        </div>
        {reason && <q className={rewardNoteClass}>{reason}</q>}
        <small>
          {unread ? 'New · ' : ''}
          {timeSince(timeStamp)}
        </small>
      </nav>
    );
  }

  if (rewardType === 'AutoXP') {
    const earnedXp = Number(xpAwarded || rewardAmount || 0);
    const stars = Math.max(1, Math.min(5, Math.floor(Number(effortLevel || 1))));
    const baseLabel = getNotificationContentTypeLabel({
      contentType,
      isTask: Boolean(isTask)
    });
    let targetLabel = baseLabel;
    if (
      targetObj &&
      !targetObj.notFound &&
      shouldShowNotificationContentDetail(contentType)
    ) {
      const snippet =
        contentType === 'comment' ? targetObj.content : targetObj.title;
      if (snippet) {
        targetLabel = `${baseLabel} (“${truncateText({
          text: snippet,
          limit: 80
        })}”)`;
      }
    }
    const cleanReason = String(reason || rewardComment || '').trim();
    const isDeletedTarget =
      Boolean(targetObj?.notFound) || !contentId || !contentType;
    return (
      <nav className={autoRewardCardClass} key={id} data-testid="auto-reward-ledger-item">
        <div className={autoRewardTopRowClass}>
          <span className={autoXpPillClass}>
            +{addCommasToNumber(earnedXp)} XP
          </span>
          <span
            className={autoEffortStarsClass}
            title={`Effort Level ${stars}`}
            aria-label={`Effort Level ${stars}`}
          >
            {Array.from({ length: stars }, (_, idx) => (
              <Icon key={idx} icon="star" />
            ))}
          </span>
        </div>
        <div className={autoTargetLineClass}>
          Auto-rewarded for your{' '}
          {isDeletedTarget ? (
            <span style={{ color: '#64748b', fontWeight: 500 }}>
              deleted {baseLabel}
            </span>
          ) : (
            <ContentLink
              style={{ color: 'var(--tw-accent-ink, #2563eb)', fontWeight: 600 }}
              content={{ id: contentId }}
              contentType={contentType}
              label={targetLabel}
            />
          )}
        </div>
        {cleanReason ? (
          <div className={autoReasonClass}>{cleanReason}</div>
        ) : null}
        <small>{timeSince(timeStamp)}</small>
      </nav>
    );
  }

  return (
    <nav className={notiFeedListItem} key={id}>
      {rewardType === 'Twinkle' && String(rewardComment || '').trim() ? (
        <span className={rewardNoteClass}>“{String(rewardComment).trim()}”</span>
      ) : null}
      <RewardText
        actionColor={actionColor}
        contentId={contentId}
        contentType={contentType}
        infoColor={infoColor}
        isTask={isTask}
        linkColor={linkColor}
        missionColor={missionColor}
        rewardColor={rewardColor}
        rewardType={rewardType}
        rewardAmount={rewardAmount}
        rewarderId={rewarderId}
        rewarderUsername={rewarderUsername}
        rootId={rootId}
        rootType={rootType}
        rootTargetType={rootTargetType}
        rootMissionType={rootMissionType}
        targetObj={targetObj}
      />
      {isToday && <small>{timeSince(timeStamp)}</small>}
    </nav>
  );
}

export default memo(RewardItem);
