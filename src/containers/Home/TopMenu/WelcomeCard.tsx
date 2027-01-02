import React, { useEffect } from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import AssistantFace from '~/components/AssistantFace';
import Button from '~/components/Button';
import { borderRadius, Color, mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';
import { countGuest } from '~/helpers/koreanCounts';

// What Twinkle is, for someone who isn't logged in. It takes the post box's
// place, which they can't use yet, so the page is no longer (Mikey, 2027-01-02:
// staff said a first-time visitor can't tell what this is or who it's for).
export default function WelcomeCard() {
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  useEffect(() => {
    // not a member whose page is still finding out who they are
    const timer = setTimeout(() => countGuest('card_seen'), 3000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <section aria-label="Welcome to Twinkle" className={cardClass}>
      <h2>Kids use English here to make things, play and talk.</h2>
      <div className="guides">
        <span className="faces">
          <AssistantFace assistant="Zero" size="4.4rem" />
          <AssistantFace assistant="Ciel" size="4.4rem" />
        </span>
        <p>
          New here? <b>Zero</b> and <b>Ciel</b> can show you how anything
          works.
        </p>
      </div>
      <Button
        size="lg"
        color="logoBlue"
        variant="solid"
        tone="raised"
        stretch
        onClick={() => {
          countGuest('card_join');
          onOpenSigninModal();
        }}
      >
        Log in or join
      </Button>
      <Link to="/guide" lang="ko" onClick={() => countGuest('card_guide')}>
        학부모님, 선생님을 위한 한국어 안내
      </Link>
    </section>
  );
}

// Its own ink: the menu around it takes the member's theme colour.
const cardClass = css`
  display: grid;
  gap: 1.6rem;
  margin-top: 1rem;
  padding: 2.4rem;
  border: 1px solid var(--ui-border);
  border-radius: ${borderRadius};
  background: #fff;
  h2 {
    margin: 0;
    max-width: 24em;
    color: ${Color.black()};
    font-size: 2.6rem;
    font-weight: 800;
    line-height: 1.25;
    letter-spacing: -0.01em;
    text-wrap: balance;
  }
  .guides {
    display: flex;
    align-items: center;
    gap: 1.2rem;
  }
  .faces {
    display: flex;
    flex-shrink: 0;
    gap: 0.4rem;
  }
  && p {
    margin: 0;
    color: ${Color.darkerGray()};
    font-size: 1.6rem;
    font-weight: 400;
    line-height: 1.45;
    text-shadow: none;
  }
  b {
    color: ${Color.black()};
  }
  a {
    justify-self: center;
    padding: 0.4rem 0;
    color: ${Color.darkerGray()};
    font-size: 1.5rem;
    font-weight: 400;
    line-height: 1.4;
    text-decoration: underline;
    text-underline-offset: 0.3em;
    word-break: keep-all;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 2rem;
  }
`;
