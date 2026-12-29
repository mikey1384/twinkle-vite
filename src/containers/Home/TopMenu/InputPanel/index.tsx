import React from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import { css } from '@emotion/css';
import { borderRadius, Color } from '~/constants/css';
import { useAppContext, useHomeContext, useKeyContext } from '~/contexts';
import InputModal from './InputModal';
import CielButton from './CielButton';
import ZeroButton from './ZeroButton';

export default function InputPanel({
  onInputModalButtonClick
}: {
  onInputModalButtonClick: (v?: string) => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const inputModalShown = useHomeContext((v) => v.state.inputModalShown);
  const onSetInputModalShown = useHomeContext(
    (v) => v.actions.onSetInputModalShown
  );

  return (
    <ErrorBoundary componentPath="Home/Stories/TopMenu/InputPanel">
      <div
        style={{
          width: '100%',
          marginTop: '1rem',
          display: 'flex',
          alignItems: 'center'
        }}
      >
        <div
          data-welcome-tour="post-box"
          data-twinkle-guide="home-post-box"
          className={css`
            flex: 1;
            min-width: 0;
            display: flex;
            border: 1px solid var(--ui-border);
            border-radius: ${borderRadius};
            background: #fff;
            &:focus-within {
              border-color: ${Color.logoBlue(0.6)};
              box-shadow: 0 0 0 3px ${Color.logoBlue(0.12)};
            }
            button {
              border: none;
              background: transparent;
              padding: 1rem;
              line-height: 2rem;
              font-size: 1.7rem;
              color: ${Color.gray()};
              cursor: pointer;
              &:hover,
              &:focus-visible {
                color: ${Color.logoBlue()};
              }
            }
          `}
        >
          <button
            type="button"
            aria-haspopup="dialog"
            style={{ flex: 1, textAlign: 'left' }}
            onClick={() => openComposer('subject')}
          >
            Post Something
          </button>
          <button
            type="button"
            aria-label="All posting options"
            aria-haspopup="dialog"
            title="All posting options"
            onClick={() => openComposer()}
          >
            <Icon icon="plus" />
          </button>
        </div>
        <div style={{ marginLeft: '1rem', display: 'flex' }}>
          <CielButton />
          <ZeroButton />
        </div>
        <InputModal
          isOpen={inputModalShown}
          onHide={() => onSetInputModalShown({ shown: false })}
        />
      </div>
    </ErrorBoundary>
  );

  function openComposer(modalType?: string) {
    if (!userId) return onOpenSigninModal();
    onInputModalButtonClick(modalType);
  }
}
