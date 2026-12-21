import React from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { Color, mobileMaxWidth } from '~/constants/css';

const panelClass = css`
  padding: 1.05rem 1.4rem 1.25rem;
  background: ${Color.highlightGray()};
  border-bottom: 1px solid ${Color.borderGray()};
  color: ${Color.darkerGray()};
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1rem 1.15rem 1.15rem;
  }
`;

const headerRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
`;

const titleClass = css`
  font-size: 1.35rem;
  font-weight: 700;
  color: ${Color.darkerGray()};
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
`;

const switchBtnClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  min-height: 36px;
  padding: 0 0.25rem;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: ${Color.darkerGray()};
  font-size: 1.25rem;
  font-weight: 700;
  cursor: pointer;
  touch-action: manipulation;
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }
  @media (max-width: ${mobileMaxWidth}), (pointer: coarse) {
    min-height: 44px;
  }
`;

const trackClass = css`
  width: 40px;
  height: 23px;
  border-radius: 14px;
  background: ${Color.gray()};
  display: inline-flex;
  align-items: center;
  padding: 3px;
  transition: background-color 0.16s ease;
  &[data-checked='true'] {
    background: ${Color.logoBlue()};
  }
`;

const thumbClass = css`
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: ${Color.white()};
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.28);
  transition: transform 0.16s ease;
  &[data-checked='true'] {
    transform: translateX(17px);
  }
`;

const copyClass = css`
  margin: 0;
  font-size: 1.25rem;
  line-height: 1.5;
  color: ${Color.darkerGray()};
`;

export default function ShareholderAskSettings({
  allowShareholderAsk,
  hasOpenRequest = false,
  busy = false,
  onToggle
}: {
  allowShareholderAsk: boolean;
  hasOpenRequest?: boolean;
  busy?: boolean;
  onToggle: (nextEnabled: boolean) => Promise<void> | void;
}) {
  return (
    <div
      className={panelClass}
      data-testid="shareholder-ask-settings-panel"
    >
      <div className={headerRowClass}>
        <strong id="shareholder-ask-setting-label" className={titleClass}>
          <Icon icon="sparkles" style={{ color: Color.logoBlue() }} />
          Allow shareholder requests
        </strong>
        <button
          type="button"
          role="switch"
          aria-labelledby="shareholder-ask-setting-label"
          aria-checked={allowShareholderAsk}
          disabled={busy}
          className={switchBtnClass}
          data-testid="shareholder-ask-toggle"
          onClick={() => onToggle(!allowShareholderAsk)}
        >
          <span>{allowShareholderAsk ? 'On' : 'Off'}</span>
          <span
            className={trackClass}
            data-checked={allowShareholderAsk ? 'true' : 'false'}
            aria-hidden="true"
          >
            <span
              className={thumbClass}
              data-checked={allowShareholderAsk ? 'true' : 'false'}
            />
          </span>
        </button>
      </div>
      <p className={copyClass}>
        Teammates with shares can request a built-in Lumine reply using their
        own Energy (charged only if it runs). You have <strong>48 hours</strong>{' '}
        to ask or dismiss. If you don&rsquo;t decide, each non-founder
        shareholder teammate gets one vote and a simple majority wins (ties
        dismiss).
      </p>
      <p className={copyClass}>
        {hasOpenRequest
          ? 'Open requests keep their 48-hour deadlines even if you switch new requests off. Only you can change the main project or publish.'
          : 'Built-in reply only — only you can change the main project or publish.'}
      </p>
    </div>
  );
}
