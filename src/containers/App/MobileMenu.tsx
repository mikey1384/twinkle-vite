import React, { useEffect, useRef, useState } from 'react';
import HomeMenuItems from '~/components/HomeMenuItems';
import ProfileWidget from '~/components/ProfileWidget';
import Notification from '~/components/Notification';
import AlertModal from '~/components/Modals/AlertModal';
import ConnectParentModal from '~/components/Modals/ConnectParentModal';
import Icon from '~/components/Icon';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSpring, animated } from '@react-spring/web';
import { Color } from '~/constants/css';
import { isMikeyOperator } from '~/constants/defaultValues';
import { css } from '@emotion/css';
import type { IconProp } from '@fortawesome/fontawesome-svg-core';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { teardownChatPushOnLogout } from '~/helpers/desktopNotifications';
import canSwitchUiLang from '~/ko/canSwitchUiLang';
import LangSwitch from '~/ko/LangSwitch';
import { trackEvent } from '~/helpers/analytics';
import { QuickAskMenuRow } from './QuickAsk/QuickAskButton';

// Last, under the notices, in line with the rows above, and clear of the phone's
// own bar.
const logoutClass = css`
  display: flex;
  align-items: center;
  gap: 2.7rem;
  width: 100%;
  margin: 1rem 0 calc(1rem + env(safe-area-inset-bottom, 0px));
  padding: 1.6rem 2.4rem;
  border: 1px solid var(--ui-border);
  border-width: 1px 0;
  background: #fff;
  color: ${Color.cranberry()};
  font-size: 2rem;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  > svg {
    width: 1.3em;
  }
`;

// A row of HomeMenuItems, which styles it.
function MenuRow({
  icon,
  label,
  to,
  onPick
}: {
  icon: IconProp;
  label: string;
  to?: string;
  onPick: () => void;
}) {
  const { pathname } = useLocation();
  return (
    <nav className={to && pathname === to ? 'active' : ''} onClick={onPick}>
      <a href={to || '#'} onClick={(event) => event.preventDefault()}>
        <div className="homemenu__item">
          <div className="selection" />
          <div className="icon">
            <Icon icon={icon} size="1x" />
          </div>
          <div className="label">{label}</div>
        </div>
      </a>
    </nav>
  );
}

export default function MobileMenu({ onClose }: { onClose: () => void }) {
  const location = useLocation();
  const styles = useSpring({
    to: { marginLeft: '0' },
    from: { marginLeft: '-100%' }
  });
  const displayedRef = useRef(false);
  const onLogout = useAppContext((v) => v.user.actions.onLogout);
  const recordLogout = useAppContext((v) => v.requestHelpers.recordLogout);
  const deletePushSubscription = useAppContext(
    (v) => v.requestHelpers.deletePushSubscription
  );
  const auth = useAppContext((v) => v.requestHelpers.auth);
  const navigate = useNavigate();
  const onResetChat = useChatContext((v) => v.actions.onResetChat);
  const username = useKeyContext((v) => v.myState.username);
  const userId = useKeyContext((v) => v.myState.userId);
  const userType = useKeyContext((v) => v.myState.userType);
  const canConnectParent = useKeyContext((v) => !!v.myState.canConnectParent);
  const [connectParentShown, setConnectParentShown] = useState(false);
  const [alertModalShown, setAlertModalShown] = useState(false);

  useEffect(() => {
    if (displayedRef.current) {
      onClose();
    }
    displayedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  return (
    <ErrorBoundary
      componentPath="App/MobileMenu"
      className={`mobile ${css`
        top: 0;
        bottom: 0;
        left: 0;
        right: 0;
        position: fixed;
        z-index: 999999;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
      `}`}
    >
      {(() => {
        const AnimatedDiv = animated('div');
        return (
          <AnimatedDiv
            style={styles}
            className={`momentum-scroll-enabled ${css`
              height: 100%;
              width: 70%;
              position: relative;
              background: ${Color.whiteGray()};
              overflow-y: scroll;
            `}`}
          >
            {!userId || canSwitchUiLang(userId, userType) ? (
              <LangSwitch wide userId={userId || 0} />
            ) : null}
            <ProfileWidget />
            <QuickAskMenuRow onOpen={onClose} />
            <HomeMenuItems style={{ marginTop: '1rem' }} onClose={onClose}>
              {isMikeyOperator(userId) ? (
                <MenuRow
                  icon="child"
                  label="Parent page"
                  to="/parent"
                  onPick={() => navigate('/parent')}
                />
              ) : null}
              {canConnectParent ? (
                <MenuRow
                  icon="child"
                  label="Connect a parent"
                  onPick={() => setConnectParentShown(true)}
                />
              ) : null}
              {canSwitchUiLang(userId, userType) ? (
                <MenuRow
                  icon="question-circle"
                  label="Guide in Korean"
                  to="/guide"
                  onPick={() => {
                    onClose();
                    navigate('/guide');
                  }}
                />
              ) : null}
            </HomeMenuItems>
            <Notification location="home" />
            {username && (
              <button type="button" className={logoutClass} onClick={handleLogout}>
                <Icon icon="right-from-bracket" />
                <span>Log out</span>
              </button>
            )}
          </AnimatedDiv>
        );
      })()}
      <div style={{ width: '30%', position: 'relative' }} onClick={onClose}>
        <Icon
          icon="times"
          style={{
            color: '#fff',
            position: 'absolute',
            top: '2rem',
            right: '2rem',
            fontSize: '4rem',
            opacity: '0.8'
          }}
        />
      </div>
      {connectParentShown && (
        <ConnectParentModal onHide={() => setConnectParentShown(false)} />
      )}
      {alertModalShown && (
        <AlertModal
          title="Image is too large (limit: 10mb)"
          content="Please select a smaller image"
          onHide={() => setAlertModalShown(false)}
        />
      )}
    </ErrorBoundary>
  );

  function handleLogout() {
    trackEvent('logout');
    const logoutAuthorization = auth();
    const logoutRecord = recordLogout(logoutAuthorization);
    void teardownChatPushOnLogout((endpoint) =>
      deletePushSubscription(endpoint, logoutAuthorization)
    );
    onLogout();
    onResetChat(userId);
    void logoutRecord;
  }
}
