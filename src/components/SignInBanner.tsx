import React, { ReactNode } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';

// A compact invitation that sits above a read-only preview of a members-only
// page (Settings, Achievements), so a visitor sees what they would get.
const bannerClass = css`
  display: flex;
  align-items: center;
  gap: 1.4rem;
  padding: 1.6rem 1.8rem;
  border-radius: 14px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.04),
    0 6px 18px rgba(15, 23, 42, 0.05);
  box-sizing: border-box;
  @media (max-width: ${mobileMaxWidth}) {
    flex-wrap: wrap;
    gap: 1rem 1.2rem;
    padding: 1.4rem 1.4rem;
    border-radius: 12px;
  }
`;

const iconClass = css`
  flex: 0 0 auto;
  width: 4.2rem;
  height: 4.2rem;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.8rem;
  color: #ca8a04;
  background: #fef9c3;
  @media (max-width: ${mobileMaxWidth}) {
    width: 3.6rem;
    height: 3.6rem;
    font-size: 1.55rem;
  }
`;

const textClass = css`
  flex: 1 1 22rem;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  h2 {
    margin: 0;
    font-family: var(--tw-font-ui);
    font-size: 1.6rem;
    font-weight: 800;
    line-height: 1.3;
    color: var(--tw-ink, #0f172a);
  }
  p {
    margin: 0;
    font-family: var(--tw-font-ui);
    font-size: 1.3rem;
    line-height: 1.45;
    color: #64748b;
  }
  @media (max-width: ${mobileMaxWidth}) {
    flex-basis: calc(100% - 5rem);
    h2 {
      font-size: 1.45rem;
    }
    p {
      font-size: 1.2rem;
    }
  }
`;

const actionClass = css`
  flex: 0 0 auto;
  @media (max-width: ${mobileMaxWidth}) {
    flex-basis: 100%;
    display: flex;
    > button {
      flex: 1;
    }
  }
`;

export default function SignInBanner({
  icon = 'star',
  title,
  body,
  buttonLabel = 'Log In',
  style
}: {
  icon?: string;
  title: ReactNode;
  body?: ReactNode;
  buttonLabel?: ReactNode;
  style?: React.CSSProperties;
}) {
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  return (
    <section className={bannerClass} style={style} aria-label="Log in">
      <span className={iconClass} aria-hidden="true">
        <Icon icon={icon} />
      </span>
      <div className={textClass}>
        <h2>{title}</h2>
        {body ? <p>{body}</p> : null}
      </div>
      <div className={actionClass}>
        <Button
          variant="soft"
          tone="raised"
          color="success"
          uppercase={false}
          onClick={onOpenSigninModal}
        >
          {buttonLabel}
        </Button>
      </div>
    </section>
  );
}
