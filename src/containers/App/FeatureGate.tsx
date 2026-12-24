import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useLocation, useNavigate } from 'react-router-dom';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Modal from '~/components/Modal';
import { borderRadius, Color, mobileMaxWidth } from '~/constants/css';
import { FEATURE_LOCKED_EVENT, lockedFeatureAt } from '~/helpers/featureGates';
import { useAppContext, useKeyContext } from '~/contexts';

const TITLES: Record<string, string> = {
  companions: 'Meet Zero and Ciel',
  learning: 'Earn your first XP',
  posting: 'Say something',
  cards: 'Catch a monster',
  people: 'Find your people',
  challenges: 'Beat the boss',
  lumine: 'Make your own game'
};

const panel = css`
  max-width: 60rem;
  margin: 4rem auto;
  padding: 3rem 2.4rem;
  background: #fff;
  border: 1px solid var(--ui-border);
  border-radius: ${borderRadius};
  text-align: center;
  font-size: 1.7rem;
  line-height: 1.6;
  color: ${Color.darkerGray()};
  @media (max-width: ${mobileMaxWidth}) {
    margin: 2rem 1rem;
  }
`;
const strip = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem 1.6rem;
  max-width: 100rem;
  margin: 1.2rem auto;
  padding: 1.4rem 1.8rem;
  background: #fff;
  border: 1px solid var(--ui-border);
  border-left: 6px solid #e2502d;
  border-radius: ${borderRadius};
  font-size: 1.6rem;
  color: ${Color.black()};
  @media (max-width: ${mobileMaxWidth}) {
    margin: 1rem;
  }
`;

// New members open Twinkle chapter by chapter (server: helpers/missions). This
// shows a locked page's chapter, their next mission, and what a refused action
// is waiting for. Everyone else has no lockedFeatures and sees no change.
export default function FeatureGate({ children }: { children: React.ReactNode }) {
  const lockedFeatures = useKeyContext((v) => v.myState.lockedFeatures);
  const nextMission = useKeyContext((v) => v.myState.nextMission);
  const ownerChatPathId = useKeyContext((v) => v.myState.ownerChatPathId);
  const userId = useKeyContext((v) => v.myState.userId);
  const loadLockedFeatures = useAppContext((v) => v.requestHelpers.loadLockedFeatures);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const [refused, setRefused] = useState('');

  useEffect(() => {
    const onLocked = (event: Event) => setRefused(String((event as CustomEvent).detail?.feature || ''));
    window.addEventListener(FEATURE_LOCKED_EVENT, onLocked);
    return () => window.removeEventListener(FEATURE_LOCKED_EVENT, onLocked);
  }, []);

  // Mikey can always be written to. The session names his chat; a first
  // message starts at /chat/new (useOpenDirectMessage) and gets a number once sent.
  const chatId = /^\/chat\/(new|\d+)(?:\/|$)/.exec(pathname)?.[1] || '';
  const ownerChat = useRef('');
  if (state?.ownerChat || (ownerChat.current === 'new' && chatId)) ownerChat.current = chatId;
  else if (chatId !== ownerChat.current) ownerChat.current = '';
  const withOwner = !!chatId && (chatId === String(ownerChatPathId || '') || chatId === ownerChat.current);
  const locked = withOwner ? '' : lockedFeatureAt(pathname, lockedFeatures);
  // It may have opened since: another tab, another device, or joining a class
  useEffect(() => {
    if (!locked || !userId) return;
    let gone = false;
    loadLockedFeatures()
      .then((now: string[]) => {
        if (gone || now.includes(locked)) return;
        onSetUserState({
          userId,
          newState: { lockedFeatures: now.length ? now : undefined, nextMission: now.length ? 'explore' : null }
        });
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked, userId]);

  const go = () => {
    setRefused('');
    navigate('/missions/explore');
  };
  const why = (feature: string) =>
    `This opens in Explore Twinkle, in the chapter “${TITLES[feature]}”.`;

  return (
    <>
      {!!nextMission && ['/', '/missions'].includes(pathname) && (
        <div className={strip}>
          <span style={{ flex: 1, minWidth: '20rem' }}>
            <b>Explore Twinkle.</b> Each chapter opens a new part of the site.
          </span>
          <Button color="logoBlue" variant="soft" onClick={() => navigate('/missions/basics')}>
            New to computers?
          </Button>
          <Button color="green" variant="solid" onClick={go}>
            Play
          </Button>
        </div>
      )}
      {locked ? (
        <div className={panel}>
          <Icon icon="lock" style={{ fontSize: '3.4rem', color: '#e2502d' }} />
          <h1 style={{ margin: '1rem 0', fontSize: '2.4rem', color: Color.black() }}>Not open yet</h1>
          <p style={{ margin: '0 0 2rem' }}>{why(locked)}</p>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Button color="green" variant="solid" onClick={go}>
              Go to Explore Twinkle
            </Button>
          </div>
        </div>
      ) : (
        children
      )}
      {!!refused && !!TITLES[refused] && (
        <Modal
          modalKey="FeatureLocked"
          isOpen
          onClose={() => setRefused('')}
          title="Not open yet"
          size="sm"
          footer={
            <Button color="green" variant="solid" onClick={go}>
              Go to Explore Twinkle
            </Button>
          }
        >
          <p style={{ margin: 0, padding: '1rem 0', fontSize: '1.6rem', lineHeight: 1.6 }}>{why(refused)}</p>
        </Modal>
      )}
    </>
  );
}
