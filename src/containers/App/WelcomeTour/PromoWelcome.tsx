import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useLocation, useNavigate } from 'react-router-dom';
import LoggedOutPrompt from '~/components/LoggedOutPrompt';
import { useAppContext } from '~/contexts';
import { APP_SHELL_HEADER_OFFSET_STYLE } from '~/constants/appShell';
import { countPromoStep } from '~/helpers/promoFunnel';
import Greeter from './Greeter';
import type { WelcomeTourGuide } from './rules';

// A promoted feature, signed out. Someone who followed its promo link
// (?tour=<topic>) is met by Zero and Ciel; the guide they pick waits in the
// address through sign-up, and the tour host then starts with that guide.
// Anyone else, or after "No thanks", sees the plain invitation.
export default function PromoWelcome({
  topic,
  line,
  scene,
  star,
  badge,
  title,
  body
}: {
  topic: string;
  line: string;
  // the story's own art, behind the guides
  scene: string;
  star: ReactNode;
  badge: ReactNode;
  title: string;
  body: string;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const [declined, setDeclined] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const params = new URLSearchParams(location.search);
  const greeting = params.get('tour') === topic;

  // the button pressed to decline is gone: the keyboard goes on to the card
  // (the address, and so the card, changes a moment after the press)
  useEffect(() => {
    if (declined && !greeting) cardRef.current?.querySelector('button')?.focus();
  }, [declined, greeting]);

  useEffect(() => {
    if (greeting) countPromoStep('greeted', topic);
  }, [greeting, topic]);

  if (!greeting) {
    return (
      <div ref={cardRef} style={{ display: 'contents' }}>
        <LoggedOutPrompt
          badge={badge}
          title={title}
          body={body}
          buttonLabel="Sign up or log in"
        />
      </div>
    );
  }
  return (
    <>
      <div className={stageClass} style={{ backgroundImage: `linear-gradient(rgba(6, 12, 38, 0.15), rgba(6, 12, 38, 0.55)), url(${scene})` }}>
        <h1>{title}</h1>
        {star}
      </div>
      <Greeter line={line} pickLabel="Show me" focusOnOpen onPick={handlePick} onDecline={handleDecline} />
    </>
  );

  function handlePick(guide: WelcomeTourGuide) {
    countPromoStep(`pick_${guide}`, topic);
    params.set('guide', guide);
    navigate(`${location.pathname}?${params}${location.hash}`, { replace: true });
    onOpenSigninModal();
  }

  // no tour after sign-up either, whoever was picked before
  function handleDecline() {
    countPromoStep('no_thanks', topic);
    params.delete('tour');
    params.delete('guide');
    const search = params.toString();
    navigate(`${location.pathname}${search ? `?${search}` : ''}${location.hash}`, { replace: true });
    setDeclined(true);
  }
}

const stageClass = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.6rem;
  box-sizing: border-box;
  width: 100%;
  min-height: calc(100dvh - ${APP_SHELL_HEADER_OFFSET_STYLE});
  padding: 4rem 1.5rem 0;
  background-position: 50% 50%;
  background-size: cover;
  text-align: center;
  h1 {
    margin: 0;
    color: #fff;
    font-size: clamp(2.8rem, 5vw, 4.8rem);
    font-weight: 800;
    line-height: 1.18;
    text-shadow: 0 2px 4px rgba(4, 8, 28, 0.9), 0 0 24px rgba(4, 8, 28, 0.8);
  }
  img,
  canvas {
    max-height: 24vh;
    width: auto;
    /* a monster's canvas sets its own width: shrink it whole */
    object-fit: contain;
    image-rendering: pixelated;
  }
  /* a phone on its side has room for the guides only */
  @media (max-height: 520px) {
    > * {
      display: none;
    }
  }
`;
