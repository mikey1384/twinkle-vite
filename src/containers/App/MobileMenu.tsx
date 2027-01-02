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
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { teardownChatPushOnLogout } from '~/helpers/desktopNotifications';
import canSwitchUiLang from '~/ko/canSwitchUiLang';
import { switchUiLang, switchUiLangLabel } from '~/ko/useUiLang';
import { trackEvent } from '~/helpers/analytics';
import { QuickAskMenuRow } from './QuickAsk/QuickAskButton';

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
            <ProfileWidget />
            <QuickAskMenuRow onOpen={onClose} />
            <HomeMenuItems style={{ marginTop: '1rem' }} onClose={onClose} />
            <Notification location="home" />
            {isMikeyOperator(userId) && (
              <div
                className={css`
                  font-weight: bold;
                  border-top: 1px solid var(--ui-border);
                  background: #fff;
                  width: 100%;
                  text-align: center;
                  color: ${Color.darkerGray()};
                  font-size: 2rem;
                  padding: 1rem;
                  margin-top: 1rem;
                `}
                onClick={() => navigate('/parent')}
              >
                <Icon icon="child" />
                <span style={{ marginLeft: '0.7rem' }}>Parent page</span>
              </div>
            )}
            {canConnectParent && (
              <div
                className={css`
                  font-weight: bold;
                  border-top: 1px solid var(--ui-border);
                  background: #fff;
                  width: 100%;
                  text-align: center;
                  color: ${Color.darkerGray()};
                  font-size: 2rem;
                  padding: 1rem;
                  margin-top: 1rem;
                `}
                onClick={() => setConnectParentShown(true)}
              >
                <Icon icon="child" />
                <span style={{ marginLeft: '0.7rem' }}>Connect a parent</span>
              </div>
            )}
            {(canSwitchUiLang(userId, userType)) && (
              <>
                <div
                  className={css`
                    font-weight: bold;
                    border-top: 1px solid var(--ui-border);
                    background: #fff;
                    width: 100%;
                    text-align: center;
                    color: ${Color.darkerGray()};
                    font-size: 2rem;
                    padding: 1rem;
                    margin-top: 1rem;
                  `}
                  onClick={() => switchUiLang(userId)}
                >
                  <Icon icon="language" />
                  <span style={{ marginLeft: '0.7rem' }}>
                    {switchUiLangLabel}
                  </span>
                </div>
                <div
                  className={css`
                    font-weight: bold;
                    border-top: 1px solid var(--ui-border);
                    background: #fff;
                    width: 100%;
                    text-align: center;
                    color: ${Color.darkerGray()};
                    font-size: 2rem;
                    padding: 1rem;
                    margin-top: 1rem;
                  `}
                  onClick={() => {
                    onClose();
                    navigate('/guide');
                  }}
                >
                  <Icon icon="book" />
                  <span style={{ marginLeft: '0.7rem' }}>사용 설명서</span>
                </div>
              </>
            )}
            {username && (
              <div
                className={css`
                  font-weight: bold;
                  border-top: 1px solid var(--ui-border);
                  background: #fff;
                  width: 100%;
                  text-align: center;
                  color: ${Color.cranberry()};
                  font-size: 2rem;
                  padding: 1rem;
                  margin-top: 1rem;
                `}
                onClick={handleLogout}
              >
                <Icon icon="right-from-bracket" />
                <span style={{ marginLeft: '0.7rem' }}>Log out</span>
              </div>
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
