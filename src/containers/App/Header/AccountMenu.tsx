import React, { useMemo, useState } from 'react';
import Button from '~/components/Button';
import DropdownButton from '~/components/Buttons/DropdownButton';
import Icon from '~/components/Icon';
import ConnectParentModal from '~/components/Modals/ConnectParentModal';
import {
  useAppContext,
  useChatContext,
  useKeyContext,
  useMissionContext,
  useNotiContext
} from '~/contexts';
import { socket } from '~/constants/sockets/api';
import { APP_SHELL_HEADER_OFFSET_STYLE } from '~/constants/appShell';
import {
  addCommasToNumber,
  abbreviateNumber
} from '~/helpers/stringHelpers';
import useTabletOrientation from '~/helpers/hooks/useTabletOrientation';
import { teardownChatPushOnLogout } from '~/helpers/desktopNotifications';
import { trackEvent } from '~/helpers/analytics';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import canSwitchUiLang from '~/ko/canSwitchUiLang';
import {
  switchUiLang,
  switchUiLangLabel
} from '~/ko/useUiLang';
import { QuickAskHeaderButton } from '../QuickAsk/QuickAskButton';

const logInLabel = 'Log In';
const profileLabel = 'Profile';
const managementLabel = 'Management';
const connectParentLabel = 'Connect a parent';
const logOutLabel = 'Log out';

export default function AccountMenu({
  className,
  onSetBalanceModalShown
}: {
  className?: string;
  onSetBalanceModalShown: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const username = useKeyContext((v) => v.myState.username);
  const userId = useKeyContext((v) => v.myState.userId);
  const managementLevel = useKeyContext((v) => v.myState.managementLevel);
  const userType = useKeyContext((v) => v.myState.userType);
  const karmaPoints = useKeyContext((v) => v.myState.karmaPoints);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const canConnectParent = useKeyContext((v) => !!v.myState.canConnectParent);
  const [connectParentShown, setConnectParentShown] = useState(false);
  // iPad portrait is tight, so abbreviate the balance (1.2M / 12.3K) like the
  // mobile nav does; landscape/desktop keep the full comma-grouped number
  const { isTabletPortrait } = useTabletOrientation();
  const isOnProfilePage = useMemo(
    () => location.pathname === `/users/${username}`,
    [location, username]
  );
  const loginRole = useRoleColor('login', { fallback: 'green' });
  const loginColorKey = loginRole.colorKey;
  const onLogout = useAppContext((v) => v.user.actions.onLogout);
  const recordLogout = useAppContext((v) => v.requestHelpers.recordLogout);
  const deletePushSubscription = useAppContext(
    (v) => v.requestHelpers.deletePushSubscription
  );
  const auth = useAppContext((v) => v.requestHelpers.auth);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const onResetChat = useChatContext((v) => v.actions.onResetChat);
  const onResetTodayStats = useNotiContext((v) => v.actions.onResetTodayStats);
  const onResetSharedPrompts = useMissionContext(
    (v) => v.actions.onResetSharedPrompts
  );

  const menuProps = useMemo(() => {
    const result = [
      {
        label: (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.8rem'
            }}
          >
            <Icon icon="user" />
            <span>{profileLabel}</span>
          </div>
        ),
        onClick: () => (isOnProfilePage ? null : navigate(`/users/${username}`))
      },
      {
        style: { padding: 0 },
        label: (
          <Link
            to="/settings"
            style={{ width: '100%', padding: '0.9rem 1.1rem', whiteSpace: 'nowrap' }}
          >
            ★ {typeof karmaPoints === 'number' && `${karmaPoints.toLocaleString('en-US')} KP · `}
            Karma Store
          </Link>
        )
      }
    ];
    if (canConnectParent) {
      result.push({
        label: (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.8rem',
              whiteSpace: 'nowrap'
            }}
          >
            <Icon icon="child" />
            <span>{connectParentLabel}</span>
          </div>
        ),
        onClick: () => setConnectParentShown(true)
      });
    }
    if (managementLevel > 0) {
      result.push({
        label: (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.8rem'
            }}
          >
            <Icon icon="user-group-crown" />
            <span>{managementLabel}</span>
          </div>
        ),
        onClick: () => navigate('/management')
      });
    }
    if (canSwitchUiLang(userId, userType)) {
      result.push({
        label: (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.8rem'
            }}
          >
            <Icon icon="language" />
            <span>{switchUiLangLabel}</span>
          </div>
        ),
        onClick: () => switchUiLang(userId)
      });
      result.push({
        label: (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.8rem'
            }}
          >
            <Icon icon="book" />
            <span>사용 설명서</span>
          </div>
        ),
        onClick: () => navigate('/guide')
      });
    }
    result.push({
      label: (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.8rem'
          }}
        >
          <Icon icon="sign-out-alt" />
          <span>{logOutLabel}</span>
        </div>
      ),
      onClick: handleLogout
    });
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canConnectParent, isOnProfilePage, karmaPoints, managementLevel, navigate, userId, userType, username]);

  return (
    <div
      className="desktop"
      style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}
    >
      <QuickAskHeaderButton />
      {connectParentShown && (
        <ConnectParentModal onHide={() => setConnectParentShown(false)} />
      )}
      {userId &&
        (typeof twinkleCoins === 'number' ? (
          <div
            style={{
              marginRight: '1rem',
              cursor: 'pointer',
              // keep the coin icon + count on one line so a large balance
              // never wraps and spills below the header (esp. iPad portrait)
              whiteSpace: 'nowrap',
              flexShrink: 0
            }}
            onClick={onSetBalanceModalShown}
          >
            <Icon icon="coins" style={{ marginRight: '0.5rem' }} />{' '}
            {isTabletPortrait
              ? abbreviateNumber(twinkleCoins)
              : addCommasToNumber(twinkleCoins)}
          </div>
        ) : (
          <Icon style={{ marginRight: '1rem' }} icon="spinner" pulse />
        ))}
      {userId ? (
        <DropdownButton
          className={className}
          variant="ghost"
          tone="flat"
          xAdjustment={-30}
          listStyle={{
            top: APP_SHELL_HEADER_OFFSET_STYLE
          }}
          text={
            <div
              style={{
                padding: 0,
                maxWidth: '12rem',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis'
              }}
            >
              {username}
            </div>
          }
          icon="caret-down"
          iconSize="lg"
          menuProps={menuProps}
        />
      ) : (
        <Button
          className={className}
          onClick={onOpenSigninModal}
          style={{ marginLeft: '1rem', height: '3.5rem' }}
          color={loginColorKey}
          variant="soft"
          tone="raised"
        >
          {logInLabel}
        </Button>
      )}
    </div>
  );

  function handleLogout() {
    trackEvent('logout');
    const logoutAuthorization = auth();
    const logoutRecord = recordLogout(logoutAuthorization);
    void teardownChatPushOnLogout((endpoint) =>
      deletePushSubscription(endpoint, logoutAuthorization)
    );
    socket.emit('leave_my_notification_channel', userId);
    socket.disconnect();
    onLogout();
    onResetChat(userId);
    onResetSharedPrompts();
    onResetTodayStats();
    void logoutRecord;
  }
}
