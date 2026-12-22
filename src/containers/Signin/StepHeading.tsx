import React from 'react';
import { css } from '@emotion/css';
import type { IconProp } from '@fortawesome/fontawesome-svg-core';
import Icon from '~/components/Icon';
import { bodyClass, titleClass } from './SignUpForm/stepStyles';

// The top of a page in the sign-in window: an optional icon tile, a bold
// title and one line of explanation.
export default function StepHeading({
  icon,
  tone = 'accent',
  title,
  children
}: {
  icon?: IconProp;
  tone?: 'accent' | 'success';
  title: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={css`
        display: flex;
        flex-direction: column;
        gap: calc(8 * var(--px));
      `}
    >
      {icon ? (
        <span
          aria-hidden="true"
          className={css`
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: calc(46 * var(--px));
            height: calc(46 * var(--px));
            margin-bottom: calc(4 * var(--px));
            border-radius: var(--tw-radius-md, 12px);
            font-size: calc(20 * var(--px));
            background: var(--tw-${tone}-tint, #eaf3fe);
            color: var(--tw-${tone}-ink, #2563eb);
          `}
        >
          <Icon icon={icon} />
        </span>
      ) : null}
      <h2 className={titleClass}>{title}</h2>
      {children ? <p className={bodyClass}>{children}</p> : null}
    </div>
  );
}
