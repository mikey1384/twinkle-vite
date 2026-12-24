import React from 'react';
import Button from '~/components/Button';
import TwinkleLogo from '~/containers/App/Header/TwinkleLogo';
import { useKeyContext } from '~/contexts';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

// A grown-up who isn't a parent or a teacher, before Mikey has answered.
export default function Waiting({ onLogout }: { onLogout: () => void }) {
  const username = useKeyContext((v) => v.myState.username);
  const declined = useKeyContext(
    (v) => v.myState.limitedAccountKind === 'declined'
  );
  return (
    <main className={page}>
      <section>
        <TwinkleLogo
          alwaysVisible
          linkHome={false}
          style={{ width: 'auto', height: 'auto' }}
        />
        {declined ? (
          <>
            <h1>We couldn’t open this account</h1>
            <p>
              Twinkle is a community for children, so we decide one by one which
              grown-ups can join. If you think we got this wrong, write to{' '}
              <a href="mailto:mikey@twin-kle.com">mikey@twin-kle.com</a>.
            </p>
          </>
        ) : (
          <>
            <h1>Thanks for joining, {username}</h1>
            <p>
              Twinkle is a community for children, so a real person reads every
              request from a grown-up before opening the site to them. This
              usually takes a day or two.
            </p>
            <p>
              Are you a parent, or do you want to tell us more? Write to{' '}
              <a href="mailto:mikey@twin-kle.com">mikey@twin-kle.com</a>.
            </p>
          </>
        )}
        <div>
          {!declined && (
            <Button
              color="logoBlue"
              variant="solid"
              onClick={() => window.location.reload()}
            >
              Check again
            </Button>
          )}
          <Button variant="ghost" onClick={onLogout}>
            Log out
          </Button>
        </div>
      </section>
    </main>
  );
}

const page = css`
  min-height: 100%;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 12vh 2rem 4rem;
  > section {
    width: 100%;
    max-width: 56rem;
    background: #fff;
    border: 1px solid var(--ui-border);
    border-radius: 1.6rem;
    padding: 3.2rem;
    font-size: 1.7rem;
    line-height: 1.6;
  }
  h1 {
    font-size: 2.6rem;
    line-height: 1.3;
    margin: 2.4rem 0 1.2rem;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0 0 1.2rem;
  }
  section > div:last-child {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    margin-top: 2.4rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 2rem 1.2rem;
    > section {
      padding: 2.2rem 1.8rem;
    }
  }
`;
