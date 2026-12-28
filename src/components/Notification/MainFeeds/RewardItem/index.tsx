import React, { memo } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import { Link } from 'react-router-dom';
import { royaltyAppPath } from '~/helpers/rewardRoyalties';
import { timeSince } from '~/helpers/timeStampHelpers';
import { notiFeedListItem } from '../../Styles';
import RewardText from './RewardText';
import RewardRecommendationResponse from './RewardRecommendationResponse';
import { galleryPictureUrl } from '~/helpers/profileGalleryPicture';
import ContentLink from '~/components/ContentLink';
import Icon from '~/components/Icon';
import SubjectPrestigeBadge from '~/components/SubjectPrestigeBadge';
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

// Vault-backed XP waits in Rewards until the member collects it.
const pendingVaultPillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin-left: auto;
  padding: 0.2rem 0.7rem;
  border-radius: 9999px;
  background: #fffbeb;
  border: 1px solid #fcd34d;
  color: #b45309;
  font-size: 1.15rem;
  font-weight: 800;
  line-height: 1.3;
  white-space: nowrap;
`;

function PendingVaultPill() {
  return (
    <span className={pendingVaultPillClass} data-testid="reward-pending-vault">
      <Icon icon="sparkles" aria-hidden="true" />
      Ready to collect
    </span>
  );
}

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

// Creator royalty receipt (API 2.7.67): already credited, so no Collect.
const royaltyKpChipClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.2rem 0.7rem;
  border-radius: 8px;
  background: #fffbeb;
  border: 1px solid #fcd34d;
  color: #b45309;
  font-weight: 800;
  font-size: 1.3rem;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
`;

const royaltyTagClass = css`
  font-size: 1.15rem;
  font-weight: 700;
  color: #64748b;
`;

const royaltyLinkClass = css`
  color: inherit;
  text-decoration: none;
  &:hover {
    color: #0f172a;
    text-decoration: underline;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
    border-radius: 4px;
  }
`;

function RoyaltyReceipt({ reward }: { reward: any }) {
  const path = royaltyAppPath(reward);
  const message = String(reward?.message || '');
  const amount = Number(reward?.rewardAmount) || 0;
  return (
    <nav className={autoRewardCardClass} data-testid="royalty-reward-item">
      <div className={autoRewardTopRowClass}>
        {amount > 0 && (
          <span className={royaltyKpChipClass}>
            +{addCommasToNumber(amount)} KP
          </span>
        )}
        <span className={royaltyTagClass}>
          {reward?.noticeKind === 'signup_royalty'
            ? 'New member royalty'
            : 'Visit royalty'}
        </span>
      </div>
      <div className={autoReasonClass}>
        {path ? (
          <Link className={royaltyLinkClass} to={path}>
            {message}
          </Link>
        ) : (
          message
        )}
      </div>
      <small>
        {reward?.unread ? 'New · ' : ''}
        {timeSince(reward?.timeStamp)}
      </small>
    </nav>
  );
}

function RewardItem({
  actionColor,
  infoColor,
  linkColor,
  rewardColor,
  missionColor,
  reward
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
  const {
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
    reason,
    rewardType,
    rewarderId,
    rewarderUsername,
    rewardComment,
    targetObj,
    timeStamp,
    isPendingVault,
    sourceType,
    sparkLevel
  } = reward;
  if (source === 'royalty') {
    return <RoyaltyReceipt reward={reward} />;
  }
  if (source === 'recommendation') {
    const typeLabel =
      contentType === 'build'
        ? 'app'
        : getNotificationContentTypeLabel({
            contentType,
            passType: rootTargetType
          });
    const showTitle =
      Boolean(targetTitle) &&
      shouldShowNotificationContentDetail(contentType) &&
      contentType !== 'xpChange' &&
      contentType !== 'pass';
    return (
      <nav className={autoRewardCardClass}>
        {(Number(xpAwarded) > 0 || isPendingVault) && (
          <div className={autoRewardTopRowClass}>
            {Number(xpAwarded) > 0 && (
              <span className={autoXpPillClass}>+{addCommasToNumber(Number(xpAwarded))} XP</span>
            )}
            {isPendingVault && <PendingVaultPill />}
          </div>
        )}
        <div className={autoTargetLineClass}>
          <UsernameText user={{ id: rewarderId, username: rewarderUsername }}>
            <ContentLink
              contentType="user"
              content={{ username: rewarderUsername, byUser: true }}
            />
          </UsernameText>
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
              showTitle
                ? `${typeLabel} “${truncateText({ text: targetTitle, limit: 80 })}”`
                : typeLabel
            }
          />
        </div>
        {reason && <q className={rewardNoteClass}>{reason}</q>}
        {reason && <RewardRecommendationResponse reward={reward} />}
        <small>
          {unread ? 'New · ' : ''}
          {timeSince(timeStamp)}
        </small>
      </nav>
    );
  }

  if (rewardType === 'AutoXP') {
    const earnedXp = Number(xpAwarded || rewardAmount || 0);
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
          {Number(sparkLevel) > 0 && (
            <SubjectPrestigeBadge level={Number(sparkLevel)} />
          )}
          {isPendingVault && <PendingVaultPill />}
        </div>
        <div className={autoTargetLineClass}>
          {sparkLevel
            ? 'Spark milestone for your'
            : sourceType === 'peer_recommendation'
              ? 'A peer recommended your'
              : 'Auto-rewarded for your'}{' '}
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
    <nav className={autoRewardCardClass} key={id}>
      {isPendingVault && (
        <div className={autoRewardTopRowClass}>
          <PendingVaultPill />
        </div>
      )}
      <div className={autoTargetLineClass}>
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
      </div>
      {rewardType === 'Twinkle' && String(rewardComment || '').trim() ? (
        <q className={rewardNoteClass}>{String(rewardComment).trim()}</q>
      ) : null}
      <small>{timeSince(timeStamp)}</small>
    </nav>
  );
}

export default memo(RewardItem);
