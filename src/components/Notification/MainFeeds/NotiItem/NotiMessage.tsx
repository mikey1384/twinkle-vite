import React, { useMemo, memo, useState } from 'react';
import { getBuildWorkspacePath } from '~/helpers/buildNavigationHelpers';
import {
  getPlainPreviewText,
  stringIsEmpty,
  truncateText
} from '~/helpers/stringHelpers';
import { Color } from '~/constants/css';
import { Link, useNavigate } from 'react-router-dom';
import { User } from '~/types';
import Button from '~/components/Button';
import FriendButton from '~/components/FriendButton';
import ContentLink from '~/components/ContentLink';
import { useAppContext } from '~/contexts';
import { ko, koMix, nim, uiLang } from '~/ko';
import { NoticeInKorean } from '~/ko/InKorean';
import { useContributionInviteStatusUpdater } from '~/helpers/hooks/useContributionInviteStatusUpdater';
import { resolveColorValue } from '~/theme/resolveColor';
import {
  DAILY_TASKS_BONUS_LABEL,
  getNotificationContentTypeLabel,
  getRecommendationTargetLabel,
  shouldShowNotificationContentDetail
} from '../../notificationLabels';
import { SITE_NAME } from '~/constants/siteBrand';
import {
  stripLeadingActorName,
  summaryNamesApp
} from '~/helpers/buildAppNotificationSummary';
import { getRecommendationResponseNoticeText } from '~/helpers/recommendationAuthorResponses';
import RecommendationResponseTargetLink from './RecommendationResponseTargetLink';

// "liked your comment" is "내 댓글에 좋아요를 눌렀어요": what it was done to comes
// first in Korean. {0} is what they did, {1} what they did it to.
function InOrder({
  korean,
  before = '',
  did,
  between = '',
  children
}: {
  korean: string;
  before?: string;
  did: React.ReactNode;
  between?: string;
  children: React.ReactNode;
}) {
  if (uiLang === 'ko') return <>{koMix(korean, did, children)}</>;
  return (
    <>
      {before ? `${before} ` : ''}
      {did} {between}
      {between && children ? ' ' : ''}
      {children}
    </>
  );
}

function NotiMessage({
  actionObj,
  actionColor,
  actorUsername,
  infoColor,
  isNotification,
  isTask,
  linkColor,
  mentionColor,
  missionColor,
  myId,
  recommendationColor,
  rewardRootId,
  rewardType,
  rewardColor,
  rewardRootMissionType,
  rewardRootTargetType,
  rewardRootType,
  rootMissionType,
  targetComment,
  targetObj,
  targetSubject
}: {
  actionObj: {
    amount: number;
    content: string;
    contentType: string;
    acceptedAt?: number;
    buildId?: number;
    declinedAt?: number;
    eventKey?: string;
    eventLabel?: string;
    // buildContributionSubmissionReminder: the branch's root and number
    rootBuildId?: number;
    branchNumber?: number;
    eventSummary?: string;
    id: number;
    leftAt?: number;
    authorReply?: string;
    responseKind?: 'thank' | 'reply';
    revokedAt?: number;
    target?: Record<string, any> | null;
    userId: number;
  };
  actionColor: string;
  // the member shown before this message (Build app summaries may repeat it)
  actorUsername?: string;
  infoColor: string;
  isNotification: boolean;
  isTask: boolean;
  linkColor: string;
  mentionColor: string;
  missionColor: string;
  myId: number;
  recommendationColor: string;
  rewardRootId: number;
  rewardType: string;
  rewardColor: string;
  rewardRootMissionType: string;
  rewardRootType: string;
  rootMissionType: string;
  rewardRootTargetType: string;
  targetComment: {
    content: string;
    id: number;
    userId: number;
  };
  targetObj: {
    reviewStatus?: string;
    // domainVerify: the app the address belongs to
    buildId?: number;
    content: string;
    contentType: string;
    dayIndex?: number;
    path?: string;
    coins?: number;
    xp?: number;
    viewers?: number;
    honor?: { ko: string; en: string } | null;
    id: number;
    achievementTitle: string;
    missionTitle: string;
    missionType: string;
    rootMissionType?: string;
    passType: string;
    userId: number;
    user: User;
  };
  targetSubject: {
    content: string;
    id: number;
    userId: number;
  };
}) {
  const navigate = useNavigate();
  const isReply = useMemo(
    () => targetComment?.userId === myId,
    [myId, targetComment?.userId]
  );
  const acceptBuildContributorInvite = useAppContext(
    (v) => v.requestHelpers.acceptBuildContributorInvite
  );
  const declineBuildContributorInvite = useAppContext(
    (v) => v.requestHelpers.declineBuildContributorInvite
  );
  const updateBuildContributionInviteStatus =
    useContributionInviteStatusUpdater();
  const [buildInviteStatusOverride, setBuildInviteStatusOverride] =
    useState('');
  const [buildInviteActionLoading, setBuildInviteActionLoading] = useState('');
  const [buildInviteActionError, setBuildInviteActionError] = useState('');
  const isSubjectResponse = useMemo(
    () => targetSubject?.userId === myId,
    [myId, targetSubject?.userId]
  );
  const displayedContent = useMemo(() => {
    let result = '';
    if (
      targetObj.contentType === 'pass' ||
      targetObj.contentType === 'missionPass' ||
      targetObj.contentType === 'achievementPass'
    ) {
      if (
        targetObj.passType === 'mission' ||
        targetObj.contentType === 'missionPass'
      ) {
        result = targetObj.missionTitle;
      }
      if (
        targetObj.passType === 'achievement' ||
        targetObj.contentType === 'achievementPass'
      ) {
        result = targetObj.achievementTitle;
      }
    } else {
      result = targetObj.content;
    }
    return result;
  }, [
    targetObj.achievementTitle,
    targetObj.content,
    targetObj.contentType,
    targetObj.missionTitle,
    targetObj.passType
  ]);
  const contentPreview = useMemo(() => {
    const label = getNotificationContentTypeLabel({
      contentType: targetObj.contentType,
      isTask,
      passType: targetObj.passType
    });
    return `${label} ${
      shouldShowNotificationContentDetail(targetObj.contentType) &&
      !stringIsEmpty(displayedContent)
        ? `(${truncateText({
            text: displayedContent,
            limit: 100
          })})`
        : ''
    }`;
  }, [displayedContent, isTask, targetObj.contentType, targetObj.passType]);
  const contentString = useMemo(() => {
    return isReply
      ? targetComment.content
      : isSubjectResponse
        ? targetSubject.content
        : targetObj.content;
  }, [
    isReply,
    isSubjectResponse,
    targetComment.content,
    targetObj.content,
    targetSubject.content
  ]);

  const contentLinkColor = useMemo(
    () => resolveColorValue(actionColor) || Color.logoBlue(),
    [actionColor]
  );
  const targetLinkColor = useMemo(
    () => resolveColorValue(linkColor) || Color.logoBlue(),
    [linkColor]
  );
  const missionLinkColor = useMemo(
    () => resolveColorValue(missionColor) || Color.logoBlue(),
    [missionColor]
  );
  const infoColorValue = useMemo(
    () => resolveColorValue(infoColor) || Color.logoBlue(),
    [infoColor]
  );
  const mentionColorValue = useMemo(
    () => resolveColorValue(mentionColor) || Color.pink(),
    [mentionColor]
  );
  const recommendationColorValue = useMemo(
    () => resolveColorValue(recommendationColor) || Color.logoBlue(),
    [recommendationColor]
  );
  const rewardColorValue = useMemo(
    () => resolveColorValue(rewardColor) || Color.pink(),
    [rewardColor]
  );
  const twinkleColor = useMemo(
    () =>
      actionObj.amount >= 10
        ? Color.rose()
        : actionObj.amount >= 5
          ? Color.orange()
          : actionObj.amount >= 3
            ? Color.pink()
            : infoColorValue,
    [actionObj.amount, infoColorValue]
  );
  const contentIsEmpty = useMemo(
    () => stringIsEmpty(actionObj.content),
    [actionObj.content]
  );
  const truncatedActionText = useMemo(
    () =>
      truncateText({
        text: (actionObj.content || '').replace(/\*\*(.+?)\*\*/g, '$1'),
        limit: 100
      }),
    [actionObj.content]
  );
  const truncatedContentText = useMemo(
    () =>
      truncateText({
        text: contentString,
        limit: 100
      }),
    [contentString]
  );
  const truncatedTargetObjectText = useMemo(
    () => truncateText({ text: targetObj.content, limit: 100 }),
    [targetObj.content]
  );
  const truncatedTargetSubjectText = useMemo(
    () =>
      targetSubject?.content
        ? truncateText({ text: targetSubject.content, limit: 100 })
        : '',
    [targetSubject?.content]
  );
  const repliedInThread = useMemo(
    () => Boolean(targetComment?.id) && !isReply && !isSubjectResponse,
    [isReply, isSubjectResponse, targetComment?.id]
  );

  switch (actionObj.contentType) {
    case 'buildApp': {
      const summary =
        stripLeadingActorName(actionObj.eventSummary || '', actorUsername) ||
        'sent an update';
      const buildTitle = targetObj.content || actionObj.eventLabel || 'Build';
      return (
        <NoticeInKorean text={summary}>
          {(shown) => (
            <>
              <span style={{ color: infoColorValue, fontWeight: 'bold' }}>
                {shown}
              </span>
              {summaryNamesApp(summary, buildTitle) ? null : (
                <>
                  {' '}
                  in{' '}
                  <span style={{ color: targetLinkColor, fontWeight: 'bold' }}>
                    {buildTitle}
                  </span>
                </>
              )}
            </>
          )}
        </NoticeInKorean>
      );
    }
    case 'recommendationResponse': {
      const { id, contentType, passType } = targetObj;
      const hasTarget = Number(id) > 0 && !!contentType;
      const { action, context, label, quote } =
        getRecommendationResponseNoticeText({
          responseKind: actionObj.responseKind,
          targetType: contentType,
          authorReply: actionObj.authorReply,
          targetLabel: hasTarget
            ? getRecommendationTargetLabel({
                rootType: contentType,
                rootTargetType: passType,
                isTask
              })
            : '',
          targetText: shouldShowNotificationContentDetail(contentType)
            ? getPlainPreviewText(displayedContent || targetObj.content, {
                sourceLimit: 160 // LEFT(field, 160) in visibleResponseTargets
              })
            : ''
        });
      return (
        <>
          <InOrder
            korean={label ? '{1} 추천에 {0}' : '내 추천에 {0}'}
            did={
              <span
                style={{ color: infoColorValue, fontWeight: 'bold' }}
                data-recommendation-response-kind={
                  actionObj.responseKind || 'thank'
                }
              >
                {uiLang !== 'ko'
                  ? action
                  : actionObj.responseKind === 'reply'
                    ? '답했어요'
                    : '고맙다고 했어요'}
              </span>
            }
            between={context}
          >
            {label && (
              <RecommendationResponseTargetLink
                targetObj={targetObj}
                label={label}
              />
            )}
          </InOrder>
          {actionObj.responseKind !== 'reply' && (
            <span aria-hidden="true" style={{ color: '#e11d48' }}>
              {'\u00a0♥'}
            </span>
          )}
          {quote && (
            <span style={{ display: 'block', marginTop: '0.35rem' }}>
              “{quote}”
            </span>
          )}
        </>
      );
    }
    case 'like':
      return (
        <InOrder
          korean="내 {1}에 {0}"
          did={
            <span style={{ color: infoColorValue, fontWeight: 'bold' }}>
              liked
            </span>
          }
          between="your"
        >
          <ContentLink
            contentType={targetObj.contentType}
            rootType={targetObj.passType}
            content={{
              id: targetObj.id,
              dayIndex: targetObj.dayIndex,
              path: targetObj.path,
              title: contentPreview
            }}
            label=""
          />
        </InOrder>
      );
    case 'buildFavorite':
      return (
        <>
          <span style={{ color: infoColorValue, fontWeight: 'bold' }}>
            favorited
          </span>{' '}
          your{' '}
          <Link
            to={`/build/${targetObj.id}`}
            style={{ color: targetLinkColor, fontWeight: 'bold' }}
          >
            Build
            {targetObj.content ? ` (${truncatedTargetObjectText})` : ''}
          </Link>
        </>
      );
    case 'mention':
      return (
        <InOrder
          korean="{1}에서 {0}"
          did={
            <span style={{ color: mentionColorValue, fontWeight: 'bold' }}>
              mentioned you
            </span>
          }
          between="in"
        >
          {targetObj.contentType === 'user' ? (
            <>
              {uiLang === 'ko' ? '' : 'their '}
              <Link
                style={{ color: contentLinkColor, fontWeight: 'bold' }}
                to={`/users/${targetObj.content}`}
              >
                profile
              </Link>
            </>
          ) : (
            <>
              {uiLang === 'ko' ? '' : 'a '}
              <ContentLink
                contentType={targetObj.contentType}
                content={{
                  id: targetObj.id,
                  dayIndex: targetObj.dayIndex,
                  path: targetObj.path,
                  title: contentPreview
                }}
                style={{ color: contentLinkColor }}
                label=""
              />
            </>
          )}
        </InOrder>
      );
    case 'recommendation': {
      let contentPath;
      if (targetObj.contentType === 'pass') {
        if (targetObj.passType === 'mission') {
          contentPath = `${rootMissionType ? `${rootMissionType}/` : ''}${
            targetObj.missionType
          }`;
        } else {
          contentPath = '';
        }
      } else {
        contentPath = targetObj.id;
      }
      return (
        <InOrder
          korean="내 {1}에 {0}"
          did={
            <span
              style={{ color: recommendationColorValue, fontWeight: 'bold' }}
            >
              {uiLang === 'ko' ? '추천을 남겼어요' : 'recommended'}
            </span>
          }
          between="your"
        >
          {targetObj.contentType === 'xpChange' ? (
            <b
              style={{
                color: missionLinkColor
              }}
            >
              {DAILY_TASKS_BONUS_LABEL}
            </b>
          ) : (
            <ContentLink
              contentType={targetObj.contentType}
              rootType={targetObj.passType}
              content={{
                id: contentPath,
                dayIndex: targetObj.dayIndex,
                path: targetObj.path,
                title: contentPreview
              }}
              label=""
            />
          )}
        </InOrder>
      );
    }
    case 'reward': {
      if (rewardType === 'Twinkle') {
        return (
          <>
            <span
              style={{
                color: twinkleColor,
                fontWeight: 'bold'
              }}
            >
              rewarded you {actionObj.amount === 1 ? 'a' : actionObj.amount}{' '}
              Twinkle
              {actionObj.amount > 1 ? 's' : ''}
            </span>{' '}
            for your{' '}
            <ContentLink
              contentType={targetObj.contentType}
              content={{
                id: targetObj.id,
                dayIndex: targetObj.dayIndex,
                path: targetObj.path,
                title: contentPreview
              }}
              label=""
            />
          </>
        );
      } else {
        const rewardRootLabel = getRecommendationTargetLabel({
          rootTargetType: rewardRootTargetType,
          rootType: rewardRootType,
          isTask
        });

        return (
          <>
            <InOrder
              korean="{1}에 {0}"
              did={
                <b style={{ color: rewardColorValue }}>
                  {uiLang === 'ko'
                    ? '함께 추천을 남겼어요'
                    : 'also recommended'}
                </b>
              }
            >
              {rewardRootType === 'xpChange' ? (
                <b
                  style={{ color: missionLinkColor }}
                >{`${targetObj?.user?.username}'s Daily Tasks bonus`}</b>
              ) : (
                <ContentLink
                  style={{
                    color:
                      rewardRootType === 'pass'
                        ? missionLinkColor
                        : contentLinkColor
                  }}
                  content={{
                    id: rewardRootId,
                    title: `${
                      rewardRootType === 'pass'
                        ? uiLang === 'ko'
                          ? `${targetObj?.user?.username}${nim(targetObj?.user?.username)}의`
                          : `${targetObj?.user?.username}'s`
                        : uiLang === 'ko'
                          ? '이'
                          : 'this'
                    } ${rewardRootLabel}`,
                    missionType: rewardRootMissionType
                  }}
                  contentType={
                    rewardRootType === 'pass'
                      ? rewardRootTargetType
                      : rewardRootType
                  }
                  rootType={rewardRootTargetType}
                  label=""
                />
              )}
            </InOrder>{' '}
            <p style={{ fontWeight: 'bold', color: Color.brownOrange() }}>
              You earn {actionObj.amount} {SITE_NAME} Coin
              {actionObj.amount > 1 ? 's' : ''}!
            </p>
          </>
        );
      }
    }
    case 'comment':
      if (repliedInThread) {
        const threadContentType = targetSubject?.id
          ? 'subject'
          : targetObj.contentType;
        const threadLabelBase = getNotificationContentTypeLabel({
          contentType: threadContentType,
          isTask,
          passType: targetObj.passType
        });
        const threadLabelSuffix =
          threadContentType === 'subject'
            ? stringIsEmpty(targetSubject?.content)
              ? ''
              : ` (${truncatedTargetSubjectText})`
            : !shouldShowNotificationContentDetail(threadContentType) ||
                stringIsEmpty(targetObj.content)
              ? ''
              : ` (${truncatedTargetObjectText})`;
        const threadLabel = `${threadLabelBase}${threadLabelSuffix}`;
        const threadContent =
          threadContentType === 'subject'
            ? {
                id: targetSubject?.id,
                title: targetSubject?.content
              }
            : threadContentType === 'user'
              ? {
                  id: targetObj.id,
                  username: targetObj.content
                }
              : {
                  id: targetObj.id,
                  dayIndex: targetObj.dayIndex,
                  path: targetObj.path,
                  title: targetObj.content,
                  missionType: targetObj.missionType,
                  rootMissionType: targetObj.rootMissionType
                };
        return (
          <>
            replied to a comment in your thread on{' '}
            <ContentLink
              contentType={threadContentType}
              content={threadContent}
              style={{
                color: targetLinkColor,
                fontWeight: 'bold'
              }}
              label={threadLabel}
            />
            {!contentIsEmpty && (
              <>
                :{' '}
                <ContentLink
                  contentType="comment"
                  content={{
                    id: actionObj.id,
                    title: `"${truncatedActionText}"`
                  }}
                  style={{
                    color: contentLinkColor,
                    fontWeight: 'bold'
                  }}
                  label=""
                />
              </>
            )}
          </>
        );
      }
      return isNotification ? (
        <>
          viewed your{' '}
          <ContentLink
            contentType="subject"
            content={{
              id: targetSubject.id,
              title: `subject`
            }}
            label=""
          />
          {`'s secret message`}
        </>
      ) : (
        <>
          <ContentLink
            contentType="comment"
            content={{
              id: actionObj.id,
              title: isReply
                ? 'replied to'
                : targetObj.contentType === 'user'
                  ? 'left a message on'
                  : 'commented on'
            }}
            style={{ color: contentLinkColor }}
            label=""
          />{' '}
          your{' '}
          <ContentLink
            contentType={
              isReply
                ? 'comment'
                : isSubjectResponse
                  ? 'subject'
                  : targetObj.contentType
            }
            content={{
              id: isReply
                ? targetComment.id
                : isSubjectResponse
                  ? targetSubject.id
                  : targetObj.id,
              ...(isReply || isSubjectResponse
                ? {}
                : {
                    dayIndex: targetObj.dayIndex,
                    path: targetObj.path
                  }),
              username: targetObj.content
            }}
            label={`${
              isReply
                ? ko('comment')
                : isSubjectResponse
                  ? ko('subject')
                  : getNotificationContentTypeLabel({
                      contentType: targetObj.contentType,
                      isTask,
                      passType: targetObj.passType
                    })
            }${
              (!isReply && targetObj.contentType === 'user') ||
              (!isReply &&
                !isSubjectResponse &&
                !shouldShowNotificationContentDetail(targetObj.contentType)) ||
              stringIsEmpty(contentString)
                ? ''
                : ` (${truncatedContentText})`
            }`}
          />
          {!contentIsEmpty && (
            <>
              :{' '}
              <ContentLink
                contentType="comment"
                content={{
                  id: actionObj.id,
                  title: `"${truncatedActionText}"`
                }}
                style={{ color: contentLinkColor }}
                label=""
              />
            </>
          )}
        </>
      );
    case 'subject':
      return (
        <InOrder
          korean="내 {1}에 새 주제글을 올렸어요: {0}"
          before="added a"
          did={
            <ContentLink
              contentType="subject"
              content={{
                id: actionObj.id,
                title:
                  uiLang === 'ko'
                    ? truncatedActionText
                    : `subject (${truncatedActionText})`
              }}
              style={{ color: contentLinkColor }}
              label=""
            />
          }
          between="to your"
        >
          <ContentLink
            contentType={targetObj.contentType}
            content={{
              id: targetObj.id,
              dayIndex: targetObj.dayIndex,
              path: targetObj.path,
              title: `${getNotificationContentTypeLabel({
                contentType: targetObj.contentType,
                isTask,
                passType: targetObj.passType
              })}${
                shouldShowNotificationContentDetail(targetObj.contentType) &&
                !stringIsEmpty(targetObj.content)
                  ? ` (${truncatedTargetObjectText})`
                  : ''
              }`
            }}
            label=""
          />
        </InOrder>
      );
    // "Ask my teacher" ended 12-24; older notices keep their line
    case 'classAsk':
      return (
        <>
          <span style={{ color: mentionColorValue, fontWeight: 'bold' }}>
            has a request for you:
          </span>{' '}
          {targetObj.content ? <b>{targetObj.content}</b> : 'someone'} asked you
          for a Twinkle account.
        </>
      );
    case 'karmaReversal':
      return (
        <>
          <strong> · Karma correction</strong>
          <div>{actionObj.content}</div>
        </>
      );
    // A decision only the owner makes waits for him (Zero is the sender): a
    // birthdate check or Bridge Builder unlock opens on the management page,
    // a crew meetup on the Bridge Builder staff desk
    // (twinkle-api helpers/ownerReviewNotice.ts)
    case 'ownerReview': {
      const crewReview = targetObj.contentType === 'meetupCrew';
      const revocation = targetObj.contentType === 'meetupRevocation';
      const pending = targetObj.reviewStatus === 'pending';
      const reviewPath = crewReview
        ? `/achievements/bridge-builder/staff?crew=${targetObj.id}#review`
        : `/management?${revocation ? 'bridgeRevocation' : 'approval'}=${targetObj.id}`;
      return (
        <>
          <span style={{ color: mentionColorValue, fontWeight: 'bold' }}>
            {pending ? 'needs your review:' : 'had a request for you:'}
          </span>{' '}
          <b>{targetObj.content || 'a request'}</b>
          {targetObj.reviewStatus && !pending && ` (${targetObj.reviewStatus})`}
          .
          {pending && (
            <>
              {' '}
              <Link
                to={reviewPath}
                style={{ color: targetLinkColor, fontWeight: 'bold' }}
              >
                {crewReview
                  ? 'Review the meetup'
                  : 'Review on the management page'}
              </Link>
            </>
          )}
        </>
      );
    }
    // A kid's web address request: the parent was emailed, or the parent
    // email couldn't be confirmed (twinkle-api helpers/build/appHosting/
    // domainOrders.ts; content is the full sentence).
    case 'domainParentEmailed':
    case 'domainGuardianDeclined': {
      const orderId = Number(targetObj.id || 0);
      const appPath = targetObj.buildId
        ? orderId > 0
          ? `/build/${targetObj.buildId}/domain?domainOrder=${orderId}`
          : getBuildWorkspacePath({ id: targetObj.buildId })
        : '';
      const declined = actionObj.contentType === 'domainGuardianDeclined';
      return (
        <>
          <span style={{ color: mentionColorValue, fontWeight: 'bold' }}>
            {declined
              ? 'has an update on your web address:'
              : 'sent your web address request to your parent:'}
          </span>{' '}
          {targetObj.content || 'your web address'}
          {appPath && (
            <>
              {' '}
              <Link
                to={appPath}
                style={{ color: targetLinkColor, fontWeight: 'bold' }}
              >
                {declined ? 'Send it again' : 'See its progress'}
              </Link>
            </>
          )}
        </>
      );
    }
    // A bought web address still needs the domain company's email confirmed (days 1,
    // 3, 7, 11 and 14; twinkle-api helpers/build/appHosting/
    // domainVerification.ts). reviewStatus: days left, or 'verified'.
    case 'domainVerify': {
      const verified = targetObj.reviewStatus === 'verified';
      const daysLeft = Number(targetObj.reviewStatus || 0);
      const orderId = Number(targetObj.id || 0);
      const appPath = targetObj.buildId
        ? orderId > 0
          ? `/build/${targetObj.buildId}/domain?domainOrder=${orderId}`
          : getBuildWorkspacePath({ id: targetObj.buildId })
        : '';
      return (
        <>
          <span style={{ color: mentionColorValue, fontWeight: 'bold' }}>
            {verified
              ? 'says your web address is all set:'
              : 'says your web address has 1 step left:'}
          </span>{' '}
          <b>{targetObj.content || 'your address'}</b>
          {verified
            ? '. Your email is confirmed.'
            : `. Check the email from the domain company and click its confirm link. ${
                daysLeft > 0
                  ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} left before the address is paused.`
                  : 'Please do it today, or the address is paused.'
              }`}
          {appPath && !verified && (
            <>
              {' '}
              <Link
                to={appPath}
                style={{ color: targetLinkColor, fontWeight: 'bold' }}
              >
                Resend from your app
              </Link>
            </>
          )}
        </>
      );
    }
    // Bridge Builder's show-around tour: you and this friend reached a spot
    // together (twinkle-api controllers/user/services/bridgeTour.ts)
    // a member started a show-around tour with you (they are the sender)
    case 'bridgeTourInvite':
      return (
        <>
          <span style={{ color: mentionColorValue, fontWeight: 'bold' }}>
            wants to show you around Twinkle Minecraft World.
          </span>{' '}
          <Link
            to="/achievements/bridge-builder"
            style={{ color: targetLinkColor, fontWeight: 'bold' }}
          >
            Accept the tour
          </Link>
        </>
      );
    case 'bridgeTourSpot':
      return (
        <>
          <span style={{ color: mentionColorValue, fontWeight: 'bold' }}>
            reached a tour spot with you:
          </span>{' '}
          {targetObj.content ? <b>{targetObj.content}</b> : 'a landmark'}.{' '}
          <Link
            to="/achievements/bridge-builder"
            style={{ color: targetLinkColor, fontWeight: 'bold' }}
          >
            See your tour
          </Link>
        </>
      );
    case 'buildCollaborationRequest':
      return (
        <>
          <span style={{ color: mentionColorValue, fontWeight: 'bold' }}>
            asked to join
          </span>{' '}
          your{' '}
          <Link
            to={`/build/${targetObj.id}`}
            state={{ openPeoplePanel: true }}
            style={{ color: targetLinkColor, fontWeight: 'bold' }}
          >
            Build
            {targetObj.content ? ` (${truncatedTargetObjectText})` : ''}
          </Link>
          {!contentIsEmpty ? <>: "{truncatedActionText}"</> : null}
        </>
      );
    case 'friendRequest':
      return (
        <>
          <span style={{ color: mentionColorValue, fontWeight: 'bold' }}>
            sent you a friend request
          </span>
          <span
            style={{
              display: 'inline-flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '0.4rem',
              maxWidth: '100%',
              marginLeft: '0.8rem',
              verticalAlign: 'middle'
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <FriendButton
              userId={targetObj.id}
              variant="panel"
              buttonProps={{ size: 'sm', shape: 'pill', uppercase: false }}
            />
          </span>
        </>
      );
    // Arena (Mikey 10-24): a taker beat your score on your challenge
    case 'arenaChallengeBeaten':
      return (
        <>
          <span style={{ color: recommendationColorValue, fontWeight: 'bold' }}>
            beat your score
          </span>{' '}
          on your Arena challenge{' '}
          <Link
            to={`/arena?mode=arena&challenge=${targetObj.id}`}
            style={{ color: targetLinkColor, fontWeight: 'bold' }}
          >
            {targetObj.content || 'See the board'}
          </Link>
          . Rematch?
        </>
      );
    // Arena (SPEC §10-11): a reviewer verified or turned down your paper (or
    // an older real score report, which can no longer be sent); the line
    // carries the reward or the reason
    case 'arenaReviewApproved':
    case 'arenaReviewRejected': {
      const isPaper = targetObj.contentType === 'arenaPaper';
      return (
        <>
          <span
            style={{
              color:
                actionObj.contentType === 'arenaReviewApproved'
                  ? recommendationColorValue
                  : mentionColorValue,
              fontWeight: 'bold'
            }}
          >
            {actionObj.contentType === 'arenaReviewApproved'
              ? isPaper
                ? 'accepted'
                : 'verified'
              : 'could not accept'}
          </span>{' '}
          your Arena {isPaper ? 'paper' : 'score report'}{' '}
          <Link
            to={`/arena?mode=train${isPaper ? '&play=paper' : ''}`}
            style={{ color: targetLinkColor, fontWeight: 'bold' }}
          >
            {targetObj.content || 'See it'}
          </Link>
        </>
      );
    }
    case 'friendAccepted':
      return (
        <>
          <span style={{ color: recommendationColorValue, fontWeight: 'bold' }}>
            accepted your friend request
          </span>
          .
        </>
      );
    case 'buildCollaborationRequestAccepted':
      return (
        <InOrder
          korean="{1} {0}"
          did={
            <span
              style={{ color: recommendationColorValue, fontWeight: 'bold' }}
            >
              said yes to your join request
            </span>
          }
          between="for"
        >
          <Link
            to={`/build/${targetObj.id}`}
            state={{ openVersionsPanel: true }}
            style={{ color: targetLinkColor, fontWeight: 'bold' }}
          >
            Build
            {targetObj.content ? ` (${truncatedTargetObjectText})` : ''}
          </Link>
        </InOrder>
      );
    case 'buildCeoStarted':
    case 'buildCeoEnded':
      return (
        <InOrder
          korean={
            actionObj.contentType === 'buildCeoStarted'
              ? '나를 {1} {0}'
              : '{1} {0}'
          }
          did={
            <span
              style={{ color: recommendationColorValue, fontWeight: 'bold' }}
            >
              {actionObj.contentType === 'buildCeoStarted'
                ? 'made you CEO'
                : 'turned off the CEO role'}
            </span>
          }
          between="for"
        >
          <Link
            to={`/build/${targetObj.id}`}
            style={{ color: targetLinkColor, fontWeight: 'bold' }}
          >
            Build
            {targetObj.content ? ` (${truncatedTargetObjectText})` : ''}
          </Link>
        </InOrder>
      );
    case 'buildContributionSubmissionReminder':
      return (
        <InOrder
          korean="{1} {0}"
          did={
            <span style={{ color: mentionColorValue, fontWeight: 'bold' }}>
              is still waiting for you to look at their update
            </span>
          }
          between="to"
        >
          <Link
            to={
              // A since-deleted branch has no row (no branchNumber): open
              // the project itself instead of a dead branch page.
              Number(actionObj.branchNumber || 0) > 0
                ? getBuildWorkspacePath({
                    id: actionObj.id,
                    contributionRootBuildId:
                      actionObj.rootBuildId || targetObj.id,
                    contributionBranchNumber: actionObj.branchNumber
                  })
                : `/build/${targetObj.id}`
            }
            style={{ color: targetLinkColor, fontWeight: 'bold' }}
          >
            Build
            {targetObj.content ? ` (${truncatedTargetObjectText})` : ''}
          </Link>
        </InOrder>
      );
    case 'buildContributionInvite': {
      const inviteId = Number(actionObj.id || 0);
      const inviteBuildId = Number(actionObj.buildId || targetObj.id || 0);
      const inviteStatus =
        buildInviteStatusOverride ||
        (Number(actionObj.revokedAt || 0) > 0
          ? 'revoked'
          : Number(actionObj.declinedAt || 0) > 0
            ? 'declined'
            : Number(actionObj.leftAt || 0) > 0
              ? 'left'
              : Number(actionObj.acceptedAt || 0) > 0
                ? 'accepted'
                : 'pending');
      return (
        <>
          <InOrder
            korean="{1} {0}"
            did={
              <span
                style={{ color: recommendationColorValue, fontWeight: 'bold' }}
              >
                invited you to join the team
              </span>
            }
            between="for"
          >
            <Link
              to={`/build/${targetObj.id}`}
              state={{ openVersionsPanel: true }}
              style={{ color: targetLinkColor, fontWeight: 'bold' }}
            >
              Build
              {targetObj.content ? ` (${truncatedTargetObjectText})` : ''}
            </Link>
          </InOrder>
          {inviteStatus === 'pending' && inviteId && inviteBuildId ? (
            <span
              style={{
                display: 'inline-flex',
                gap: '0.35rem',
                marginLeft: '0.45rem',
                verticalAlign: 'middle'
              }}
            >
              <Button
                variant="soft"
                size="sm"
                loading={buildInviteActionLoading === 'accept'}
                disabled={Boolean(buildInviteActionLoading)}
                onClick={handleAcceptBuildContributionInvite}
              >
                Accept
              </Button>
              <Button
                variant="outline"
                size="sm"
                loading={buildInviteActionLoading === 'decline'}
                disabled={Boolean(buildInviteActionLoading)}
                onClick={handleDeclineBuildContributionInvite}
              >
                Decline
              </Button>
            </span>
          ) : inviteStatus === 'accepted' ? (
            <span style={{ color: recommendationColorValue, fontWeight: 800 }}>
              {' '}
              (accepted)
            </span>
          ) : inviteStatus === 'declined' ? (
            <span style={{ color: infoColor, fontWeight: 800 }}>
              {' '}
              (declined)
            </span>
          ) : inviteStatus === 'left' ? (
            <span style={{ color: infoColor, fontWeight: 800 }}> (left)</span>
          ) : null}
          {buildInviteActionError ? (
            <span style={{ color: Color.red(), fontWeight: 800 }}>
              {' '}
              {buildInviteActionError}
            </span>
          ) : null}
        </>
      );
    }
    // Their work was picked for other people to see, and how many parents saw
    // it yesterday (twinkle-api helpers/parentWeek/showing.ts).
    case 'memberShowing':
      return (
        <>
          <b style={{ color: Color.brownOrange() }}>
            {targetObj.honor ? `You’re this week’s ${targetObj.honor[uiLang]}!` : 'Your work was picked!'}
          </b>{' '}
          Show your work with your name and get {Number(targetObj.coins).toLocaleString()} Coins and{' '}
          {Number(targetObj.xp).toLocaleString()} XP for each parent who sees it.{' '}
          <Link to={targetObj.path || '/'} style={{ color: targetLinkColor, fontWeight: 'bold' }}>
            See it and choose
          </Link>
        </>
      );
    case 'memberShowingSeen':
      return (
        <>
          <b style={{ color: Color.brownOrange() }}>
            {Number(targetObj.viewers) === 1 ? '1 person saw your work' : `${targetObj.viewers} people saw your work`}
          </b>{' '}
          yesterday. You got {Number(targetObj.coins).toLocaleString()} Coins and{' '}
          {Number(targetObj.xp).toLocaleString()} XP.{' '}
          <Link to={targetObj.path || '/'} style={{ color: targetLinkColor, fontWeight: 'bold' }}>
            See more
          </Link>
        </>
      );
    case 'pass': {
      const message =
        targetObj.contentType === 'mission'
          ? 'Mission accomplished!'
          : 'Achievement unlocked!';
      return (
        <>
          <b style={{ color: Color.brownOrange() }}>{message}</b>{' '}
          <ContentLink
            contentType="pass"
            rootType={targetObj.contentType}
            content={{
              id: actionObj.id,
              title: `(${truncatedTargetObjectText})`
            }}
            style={{ color: targetLinkColor }}
            label=""
          />
        </>
      );
    }
    case 'fail':
      return (
        <>
          <b style={{ color: Color.darkerGray() }}>Mission failed...</b>{' '}
          <ContentLink
            contentType="mission"
            content={{
              id: targetObj.id,
              missionType: targetObj.missionType,
              title: `(${truncatedTargetObjectText})`
            }}
            style={{ color: targetLinkColor }}
            label=""
          />
        </>
      );
    default:
      return <span>There was an error - report to Mikey!</span>;
  }

  async function handleAcceptBuildContributionInvite() {
    const inviteId = Number(actionObj.id || 0);
    const buildId = Number(actionObj.buildId || targetObj.id || 0);
    if (!inviteId || !buildId || buildInviteActionLoading) return;
    setBuildInviteActionLoading('accept');
    setBuildInviteActionError('');
    try {
      const result = await acceptBuildContributorInvite({
        buildId,
        inviteId
      });
      if (result?.success) {
        updateBuildContributionInviteStatus({
          invite: result.invite,
          inviteId,
          eventTimeMs: result.eventTimeMs,
          status: 'accepted'
        });
        setBuildInviteStatusOverride('accepted');
        navigate(`/build/${buildId}`, {
          state: {
            openVersionsPanel: true
          }
        });
      }
    } catch (error: any) {
      setBuildInviteActionError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to accept invite'
      );
    } finally {
      setBuildInviteActionLoading('');
    }
  }

  async function handleDeclineBuildContributionInvite() {
    const inviteId = Number(actionObj.id || 0);
    const buildId = Number(actionObj.buildId || targetObj.id || 0);
    if (!inviteId || !buildId || buildInviteActionLoading) return;
    setBuildInviteActionLoading('decline');
    setBuildInviteActionError('');
    try {
      const result = await declineBuildContributorInvite({
        buildId,
        inviteId
      });
      if (result?.success) {
        updateBuildContributionInviteStatus({
          invite: result.invite,
          inviteId,
          eventTimeMs: result.eventTimeMs,
          status: 'declined'
        });
        setBuildInviteStatusOverride('declined');
      }
    } catch (error: any) {
      setBuildInviteActionError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to decline invite'
      );
    } finally {
      setBuildInviteActionLoading('');
    }
  }
}

export default memo(NotiMessage);
