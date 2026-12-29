import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { css, keyframes } from '@emotion/css';
import Button from '~/components/Button';
import Spotlight from '~/containers/App/WelcomeTour/Spotlight';
import { useWelcomeFocusSurface } from '~/containers/App/WelcomeTour/useWelcomeFocusSurface';
import { missionGuide } from '~/helpers/featureGates';
import { mobileMaxWidth } from '~/constants/css';
import GuideLine from './GuideLine';
import { glide } from './glide';

const popIn = keyframes`
  from { opacity: 0; transform: translateY(1.2rem); }
`;
const says = css`
  scroll-margin: 9rem 0;
  margin-top: 1.6rem;
  animation: ${popIn} 0.3s ease-out;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
const words = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem 1.6rem;
  p {
    flex: 1;
    margin: 0;
    font-size: 1.6rem;
    font-weight: 600;
    outline: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
    align-items: stretch;
    p {
      font-size: 1.5rem;
    }
    > button {
      align-self: flex-end;
    }
  }
`;

// Something needs another look or is still to do: that part lights up, and the
// guide stands inside it and says why (Mikey, 12-27: in the corner of the
// screen it looked like it was about something else).
export default function StepGuide({
  target,
  line,
  button,
  disabled,
  busy,
  onPress,
  onAway
}: {
  // the data-welcome-tour name of what it points at
  target: string;
  line: string;
  button: string;
  disabled?: boolean;
  busy?: boolean;
  onPress: () => void;
  // they pressed something outside the lit part
  onAway?: () => void;
}) {
  // a long part keeps a place for the guide near its top
  const [place, setPlace] = useState<Element | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const lineRef = useRef<HTMLParagraphElement | null>(null);
  // one guide at a time: another tour's panel waits
  useWelcomeFocusSurface();
  useLayoutEffect(() => {
    const part = document.querySelector(`[data-welcome-tour="${target}"]`);
    setPlace(part?.querySelector('[data-guide-place]') || part);
  }, [target]);
  useEffect(() => {
    if (!place) return;
    lineRef.current?.focus({ preventScroll: true });
    // the part itself comes into sight first
    const timer = setTimeout(() => {
      const box = boxRef.current?.getBoundingClientRect();
      if (box && box.bottom > window.innerHeight - 80) glide(boxRef.current!, 'nearest');
    }, 900);
    return () => clearTimeout(timer);
  }, [place]);
  useEffect(() => {
    if (!onAway) return;
    const away = (event: PointerEvent) => {
      if (!(event.target as Element).closest?.(`[data-welcome-tour="${target}"]`)) onAway();
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [target, onAway]);
  return (
    <>
      <Spotlight target={target} guide={missionGuide()} active follow toTop pathname="" />
      {place &&
        createPortal(
          <div ref={boxRef} className={says} data-step-guide="">
            <GuideLine hint>
              <div className={words}>
                <p ref={lineRef} tabIndex={-1} role="status">
                  {line}
                </p>
                <Button color="logoBlue" variant="solid" size="lg" loading={busy} disabled={disabled} onClick={onPress}>
                  {button}
                </Button>
              </div>
            </GuideLine>
          </div>,
          place
        )}
    </>
  );
}
