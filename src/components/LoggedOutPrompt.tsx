import React, { CSSProperties, ReactNode } from 'react';
import { css, cx } from '@emotion/css';
import Button from '~/components/Button';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';

const rootClass = css`
  width: 100%;
  height: 100%;
  min-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2.5rem 1.5rem 3rem;
  text-align: center;
  box-sizing: border-box;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.6rem 1rem 2.4rem;
  }
`;

// A crisp card rather than a flat white sheet: it reads as one friendly
// invitation on every gated page.
const contentClass = css`
  width: 100%;
  max-width: 60rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.2rem;
  padding: 3.2rem 2.8rem 3rem;
  border-radius: 16px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.04),
    0 8px 24px rgba(15, 23, 42, 0.06);
  box-sizing: border-box;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 2.4rem 1.6rem 2.2rem;
    border-radius: 14px;
  }
`;

const badgeWrapClass = css`
  display: flex;
  justify-content: center;
`;

const titleClass = css`
  margin: 0;
  width: 100%;
  max-width: 72rem;
  color: var(--chat-text, ${Color.black()});
  font-size: clamp(2.1rem, 4.2vw, 2.8rem);
  font-weight: 800;
  line-height: 1.18;
  letter-spacing: -0.01em;
`;

const bodyClass = css`
  margin: 0;
  max-width: 42rem;
  color: var(--chat-text, ${Color.black()});
  opacity: 0.82;
  font-size: 1.45rem;
  line-height: 1.55;

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.2rem;
  }
`;

const actionWrapClass = css`
  margin-top: 0.5rem;
`;

interface LoggedOutPromptProps {
  badge?: ReactNode;
  title?: ReactNode;
  body?: ReactNode;
  buttonLabel?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export default function LoggedOutPrompt({
  badge,
  title = 'Please log in to view this page',
  body,
  buttonLabel = 'Log In',
  className,
  style
}: LoggedOutPromptProps) {
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );

  return (
    <div className={cx(rootClass, className)} style={style}>
      <div className={contentClass}>
        {badge ? <div className={badgeWrapClass}>{badge}</div> : null}
        <div className={titleClass}>{title}</div>
        {body ? <div className={bodyClass}>{body}</div> : null}
        <div className={actionWrapClass}>
          <Button
            variant="soft"
            tone="raised"
            color="success"
            size="lg"
            uppercase={false}
            onClick={onOpenSigninModal}
          >
            {buttonLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
