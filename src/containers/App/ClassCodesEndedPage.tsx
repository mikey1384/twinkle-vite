import React from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useAppContext, useKeyContext } from '~/contexts';
import { Color } from '~/constants/css';
import { css } from '@emotion/css';

// Class codes ended on 12-24. A printed QR code or a saved link still opens
// here, so it says what to do now instead of a missing page.
export default function ClassCodesEndedPage() {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );

  return (
    <ErrorBoundary componentPath="App/ClassCodesEndedPage">
      <main className={pageClass}>
        <h1>Class codes have ended</h1>
        <p>
          {userId
            ? 'Your account works the same as before.'
            : 'You can still join Twinkle. Just sign up the usual way.'}
        </p>
        <Button
          variant="solid"
          color="logoBlue"
          size="lg"
          onClick={() => (userId ? navigate('/') : onOpenSigninModal())}
        >
          {userId ? 'Go to Twinkle' : 'Sign up or log in'}
        </Button>
      </main>
    </ErrorBoundary>
  );
}

const pageClass = css`
  max-width: 46rem;
  margin: 3rem auto;
  padding: 0 1.6rem 12rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.6rem;
  text-align: center;
  color: ${Color.darkerGray()};
  > h1 {
    margin: 0;
    font-size: 2.4rem;
  }
  > p {
    margin: 0;
    font-size: 1.7rem;
    line-height: 1.5;
  }
  > button {
    min-height: 44px;
  }
`;
