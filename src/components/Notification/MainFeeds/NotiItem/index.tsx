import { nim, uiLang } from '~/ko';
import React, { useMemo, memo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import { timeSince } from '~/helpers/timeStampHelpers';
import { notiFeedListItem } from '../../Styles';
import NotiMessage from './NotiMessage';
import UsernameText from '~/components/Texts/UsernameText';
import { resolveColorValue } from '~/theme/resolveColor';
import Icon from '~/components/Icon';
import BuildAppNotificationSettingsModal from './BuildAppNotificationSettingsModal';
import { trackEvent } from '~/helpers/analytics';
import {
  buildPromoterAnalyticsUrl,
  isLumineAppPromotionStartedNotification
} from '~/helpers/promoterAnalyticsLink';
import {
  resolveNewspaperNotificationTarget,
  TWINKLE_NEWSPAPER_BUILD_ID
} from '~/helpers/newspaperLinks';

// Clicks the row must leave alone: buttons (settings gear), links, the
// username (its own profile card), and anything rendered through a portal
// (e.g. that card) whose events still bubble through React.
function isNestedInteractiveClick(event: React.SyntheticEvent<HTMLElement>) {
  const target = event.target as Node | null;
  if (!target || !event.currentTarget.contains(target)) return true;
  const el = (target as HTMLElement).closest
    ? (target as HTMLElement)
    : target.parentElement;
  return !!el?.closest?.('button, a, [data-feed-card-interactive="true"]');
}

// Korean: a notice says what the person did, so the name takes 이/가 ("Ann님이 친구
// 요청을 보냈어요"). In these the person isn't the one doing it ("Ann님 요청이 있어요").
const NAME_ALONE = new Set([
  'classAsk',
  'domainGuardianDeclined',
  'domainVerify',
  'karmaReversal'
]);

// news about themselves: nobody did it to them
const NO_SENDER = new Set(['pass', 'fail', 'memberShowing', 'memberShowingSeen']);

const buildAppItemClass = css`
  position: relative;
  cursor: pointer;
  transition:
    border-color 0.18s ease,
    background-color 0.18s ease;
  &:hover {
    background: rgba(65, 140, 235, 0.06);
  }
`;

const buildAppContentRowClass = css`
  width: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 0.7rem;
`;

const notiBodyClass = css`
  /* Korean words stay whole at the end of a line */
  word-break: ${uiLang === 'ko' ? 'keep-all' : 'normal'};
  font-size: 1.35rem;
  line-height: 1.45;
  color: #475569;
  overflow-wrap: anywhere;
`;

const settingsButtonClass = css`
  width: 2.25rem;
  height: 2.25rem;
  border: 1px solid var(--ui-border);
  border-radius: 999px;
  background: #fff;
  color: var(--chat-text);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 1rem;
  line-height: 1;
  flex: 0 0 auto;
  &:hover {
    background: rgba(65, 140, 235, 0.08);
  }
`;

function NotiItem({
  actionColor,
  infoColor,
  linkColor,
  mentionColor,
  missionColor,
  recommendationColor,
  rewardColor,
  userId,
  notification: {
    id,
    actionObj = {},
    targetComment = {},
    targetObj = {},
    targetSubject = {},
    timeStamp,
    user = {},
    rewardType,
    rewardRootId,
    rewardRootType,
    rewardRootTargetType,
    rewardRootMissionType,
    isNotification,
    isTask,
    rootMissionType
  }
}: {
  actionColor?: string;
  infoColor?: string;
  linkColor: string;
  mentionColor?: string;
  missionColor?: string;
  recommendationColor?: string;
  rewardColor?: string;
  userId?: number;
  notification: {
    id: number;
    actionObj?: any;
    targetComment?: any;
    targetObj?: any;
    targetSubject?: any;
    timeStamp: string;
    user?: any;
    rewardType?: string;
    rewardRootId?: number;
    rewardRootType?: string;
    rewardRootTargetType?: string;
    rewardRootMissionType?: string;
    isNotification?: boolean;
    isTask?: boolean;
    rootMissionType?: string;
  };
}) {
  const navigate = useNavigate();
  const [settingsModalShown, setSettingsModalShown] = useState(false);
  const isBuildAppNotification = actionObj.contentType === 'buildApp';
  const buildId = Number(actionObj.buildId || targetObj.id || 0);
  const isPromotionStarted = isLumineAppPromotionStartedNotification(actionObj);
  const promoterUserId = Number(user?.id) > 0 ? Number(user.id) : null;
  const notificationDestination = isPromotionStarted ? 'settings' : 'app';
  const buildLaunchTarget = useMemo(
    () =>
      isBuildAppNotification
        ? {
            notificationId: id,
            buildId,
            eventKey: actionObj.eventKey || '',
            eventLabel: actionObj.eventLabel || '',
            target: actionObj.target || null,
            payload: actionObj.payload || null
          }
        : null,
    [
      actionObj.eventKey,
      actionObj.eventLabel,
      actionObj.payload,
      actionObj.target,
      buildId,
      id,
      isBuildAppNotification
    ]
  );
  const needsReview =
    actionObj.contentType === 'ownerReview' &&
    targetObj.reviewStatus === 'pending';
  const userLabel = useMemo(() => {
    if (!NO_SENDER.has(actionObj.contentType)) {
      return (
        <div style={{ display: 'inline' }}>
          <UsernameText
            user={user}
            color={resolveColorValue(linkColor) || linkColor}
          />
          {uiLang === 'ko'
            ? nim(
                user?.username,
                NAME_ALONE.has(actionObj.contentType) || needsReview ? '' : '이'
              )
            : ''}{' '}
        </div>
      );
    }
    return '';
  }, [actionObj.contentType, linkColor, needsReview, user]);
  const isToday = useMemo(() => {
    const d = new Date(Number(timeStamp) * 1000);
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }, [timeStamp]);

  function openBuildAppNotification() {
    if (!isBuildAppNotification || !buildId) return;
    if (isPromotionStarted) {
      // "<user> started promoting your Lumine app": open Promoter Analytics
      // on that promoter. The URL is the durable source; state is a hint.
      navigate(buildPromoterAnalyticsUrl({ promoterUserId, buildId }), {
        state: {
          openPromoterAnalytics: {
            promoterUserId,
            buildId,
            notificationId: id
          }
        }
      });
      return;
    }
    if (Number(buildId) === TWINKLE_NEWSPAPER_BUILD_ID) {
      const targetPath = resolveNewspaperNotificationTarget({
        notificationId: id,
        launchTarget: buildLaunchTarget
      });
      navigate(targetPath, {
        state: {
          buildLaunchTarget,
          notificationId: id,
          newspaperEntrySurface: 'notification'
        }
      });
      return;
    }
    navigate(`/app/${buildId}?notificationId=${id}`, {
      state: {
        buildLaunchTarget,
        notificationId: id
      }
    });
  }

  function handleBuildAppItemKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    if (buildId) trackNotificationOpen(notificationDestination);
    openBuildAppNotification();
  }

  function handleBuildAppItemClick(event: React.MouseEvent<HTMLElement>) {
    if (isNestedInteractiveClick(event)) return;
    openBuildAppNotification();
  }

  // Counts a click that leaves the list: any link inside the message, or the
  // whole row of a Build app notification. The settings gear doesn't count.
  function handleItemClickCapture(event: React.MouseEvent<HTMLElement>) {
    const target = event.target as HTMLElement | null;
    const link = target?.closest?.('a');
    if (link) {
      const path = link.getAttribute('href') || '';
      trackNotificationOpen(path.split('?')[0].split('/')[1] || 'home');
      return;
    }
    if (isBuildAppNotification && buildId && !isNestedInteractiveClick(event)) {
      trackNotificationOpen(notificationDestination);
    }
  }

  function trackNotificationOpen(destination: string) {
    trackEvent('notification_open', {
      notification_type: rewardType
        ? `reward_${rewardType}`
        : actionObj.contentType || (isTask ? 'task' : 'other'),
      destination,
      is_today: isToday
    });
  }

  function openSettingsModal(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    setSettingsModalShown(true);
  }

  function handleSettingsButtonKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>
  ) {
    event.stopPropagation();
  }

  return (
    <ErrorBoundary componentPath="Notification/MainFeeds/NotiItem/index">
      <nav
        className={`${notiFeedListItem} ${
          isBuildAppNotification ? buildAppItemClass : ''
        }`}
        key={id}
        onClickCapture={handleItemClickCapture}
        onClick={isBuildAppNotification ? handleBuildAppItemClick : undefined}
        onKeyDown={
          isBuildAppNotification ? handleBuildAppItemKeyDown : undefined
        }
        role={isBuildAppNotification ? 'button' : undefined}
        tabIndex={isBuildAppNotification ? 0 : undefined}
      >
        <div className={isBuildAppNotification ? buildAppContentRowClass : ''}>
          <div className={notiBodyClass}>
            {userLabel}
            <NotiMessage
              actionColor={actionColor || ''}
              actionObj={actionObj}
              actorUsername={user?.username}
              infoColor={infoColor || ''}
              isNotification={isNotification || false}
              isTask={isTask || false}
              linkColor={linkColor}
              mentionColor={mentionColor || ''}
              missionColor={missionColor || ''}
              recommendationColor={recommendationColor || ''}
              rewardColor={rewardColor || ''}
              rewardRootId={rewardRootId || 0}
              rewardType={rewardType || ''}
              rewardRootMissionType={rewardRootMissionType || ''}
              rewardRootType={rewardRootType || ''}
              rewardRootTargetType={rewardRootTargetType || ''}
              rootMissionType={rootMissionType || ''}
              targetObj={targetObj}
              targetComment={targetComment}
              targetSubject={targetSubject}
              myId={userId || 0}
            />
          </div>
          {isBuildAppNotification && buildId ? (
            <button
              aria-label="Notification settings"
              className={settingsButtonClass}
              onKeyDown={handleSettingsButtonKeyDown}
              onClick={openSettingsModal}
              title="Notification settings"
              type="button"
            >
              <Icon icon="gear" />
            </button>
          ) : null}
        </div>
        {timeStamp ? <small>{timeSince(timeStamp)}</small> : null}
      </nav>
      {isBuildAppNotification && buildId ? (
        <BuildAppNotificationSettingsModal
          buildId={buildId}
          buildTitle={targetObj.content || 'this Build'}
          eventKey={actionObj.eventKey || ''}
          eventLabel={actionObj.eventLabel || ''}
          isOpen={settingsModalShown}
          onClose={() => setSettingsModalShown(false)}
        />
      ) : null}
    </ErrorBoundary>
  );
}

export default memo(NotiItem);
