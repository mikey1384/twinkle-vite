import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import { useLocation, useNavigate } from 'react-router-dom';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import Modal from '~/components/Modal';
import { borderRadius, Color, mobileMaxWidth } from '~/constants/css';
import { FEATURE_LOCKED_EVENT, lockedFeatureAt } from '~/helpers/featureGates';
import { clearPromoArrival, readPromoArrival } from '~/helpers/promoArrival';
import { useAppContext, useKeyContext } from '~/contexts';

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
  const aiCardsOpen = useKeyContext((v) => v.myState.aiCardsOpen);
  const openPromo = useAppContext((v) => v.requestHelpers.openPromo);
  const loadLockedFeatures = useAppContext((v) => v.requestHelpers.loadLockedFeatures);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const lockedChapters = useKeyContext((v) => v.myState.lockedChapters);
  const [refused, setRefused] = useState<{ title: string; feature: string } | null>(null);

  useEffect(() => {
    const onLocked = (event: Event) => {
      const { title, feature } = (event as CustomEvent).detail || {};
      setRefused({ title: String(title || ''), feature: String(feature || '') });
    };
    window.addEventListener(FEATURE_LOCKED_EVENT, onLocked);
    return () => window.removeEventListener(FEATURE_LOCKED_EVENT, onLocked);
  }, []);

  // Mikey can always be written to. The session names his chat (it starts with
  // his welcome); without one, a first message starts at /chat/new.
  const chatId = /^\/chat\/(new|\d+)(?:\/|$)/.exec(pathname)?.[1] || '';
  const withOwner = !!chatId && (chatId === String(ownerChatPathId || '') || !!state?.ownerChat);
  const locked = withOwner ? '' : lockedFeatureAt(pathname, lockedFeatures, aiCardsOpen);
  // They came through a promo after making their account: what it shows opens
  const [promoFailed, setPromoFailed] = useState('');
  const promo = (userId && lockedFeatures?.length && readPromoArrival()) || '';
  // one try per page, so a lost connection is tried again on the next
  const attempt = `${userId} ${pathname} ${promo}`;
  const opening = !!promo && attempt !== promoFailed;
  useEffect(() => {
    if (!opening) return;
    let gone = false;
    openPromo(promo)
      .then((now: any) => {
        clearPromoArrival();
        if (!gone) showAccess(now);
      })
      .catch(() => !gone && setPromoFailed(attempt));
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opening, attempt]);

  // It may have opened since: another tab, another device, or joining a class
  useEffect(() => {
    if (!locked || !userId || opening) return;
    let gone = false;
    loadLockedFeatures()
      .then((now: any) => {
        if (!gone) showAccess(now);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked, userId, opening, pathname]);

  function showAccess(now: any) {
    const left = now.lockedFeatures?.length > 0;
    onSetUserState({
      userId,
      newState: {
        lockedFeatures: left ? now.lockedFeatures : undefined,
        lockedChapters: left ? now.lockedChapters : undefined,
        aiCardsOpen: left ? now.aiCardsOpen : undefined,
        ownerChatPathId: left ? now.ownerChatPathId : undefined,
        nextMission: left ? 'explore' : null
      }
    });
  }

  const go = () => {
    setRefused(null);
    navigate('/missions/explore');
  };
  const why = (title?: string, feature?: string) => {
    const what = feature === 'people' ? 'Chatting and teaming up with other members' : 'This';
    return title ? `${what} opens in Explore Twinkle, in the chapter “${title}”.` : `${what} opens in Explore Twinkle.`;
  };

  return (
    <>
      {!!nextMission && pathname === '/' && (
        <div className={strip}>
          <span style={{ flex: 1, minWidth: '20rem' }}>
            <b>Explore Twinkle.</b> Each chapter opens a new part of the site.
          </span>
          <Button color="neutral" variant="outline" tone="raised" onClick={() => navigate('/missions/basics')}>
            New to computers?
          </Button>
          <Button color="theme" variant="solid" onClick={go}>
            Play
          </Button>
        </div>
      )}
      {locked && opening ? (
        <Loading />
      ) : locked ? (
        <div className={panel}>
          <Icon icon="lock" style={{ fontSize: '3.4rem', color: '#e2502d' }} />
          <h1 style={{ margin: '1rem 0', fontSize: '2.4rem', color: Color.black() }}>Not open yet</h1>
          <p style={{ margin: '0 0 2rem' }}>{why(lockedChapters?.[locked])}</p>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Button color="theme" variant="solid" onClick={go}>
              Go to Explore Twinkle
            </Button>
          </div>
        </div>
      ) : (
        children
      )}
      {!!refused && (
        <Modal
          modalKey="FeatureLocked"
          isOpen
          onClose={() => setRefused(null)}
          title="Not open yet"
          size="sm"
          footer={
            <Button color="theme" variant="solid" onClick={go}>
              Go to Explore Twinkle
            </Button>
          }
        >
          <p style={{ margin: 0, padding: '1rem 0', fontSize: '1.6rem', lineHeight: 1.6 }}>{why(refused.title || lockedChapters?.[refused.feature], refused.feature)}</p>
        </Modal>
      )}
    </>
  );
}
