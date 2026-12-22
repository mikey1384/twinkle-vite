import React from 'react';
import { css } from '@emotion/css';
import type { IconProp } from '@fortawesome/fontawesome-svg-core';
import Button from '~/components/Button';
import Icon from '~/components/Icon';

// One choice in the sign-in window: icon tile, what it is, a short
// explanation, and an arrow. Built on the shared Button.
export default function ChoiceRow({
  icon,
  title,
  description,
  disabled,
  loading,
  onClick
}: {
  icon: IconProp;
  title: string;
  description?: string;
  disabled?: boolean;
  loading?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant="outline"
      color="neutral"
      tone="raised"
      stretch
      disabled={disabled}
      loading={loading}
      style={{ height: 'auto', padding: 'calc(12 * var(--px))' }}
      onClick={onClick}
    >
      <span className={rowClass}>
        <span className={tileClass} aria-hidden="true">
          <Icon icon={icon} />
        </span>
        <span className={textClass}>
          <b>{title}</b>
          {description ? <small>{description}</small> : null}
        </span>
        <Icon icon="chevron-right" className={arrowClass} />
      </span>
    </Button>
  );
}

const rowClass = css`
  display: flex;
  align-items: center;
  gap: calc(12 * var(--px));
  width: 100%;
  min-width: 0;
  text-align: left;
  white-space: normal;
`;
const tileClass = css`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: calc(40 * var(--px));
  height: calc(40 * var(--px));
  border-radius: var(--tw-radius-sm, 10px);
  font-size: calc(17 * var(--px));
  background: var(--tw-accent-tint, #eaf3fe);
  color: var(--tw-accent-ink, #2563eb);
`;
const textClass = css`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: calc(2 * var(--px));
  line-height: 1.35;
  b {
    font-size: calc(15.5 * var(--px));
    font-weight: 700;
    color: var(--tw-ink, #0f172a);
  }
  small {
    font-size: calc(13.5 * var(--px));
    font-weight: 400;
    color: var(--tw-muted, #64748b);
  }
`;
const arrowClass = css`
  flex-shrink: 0;
  font-size: calc(13 * var(--px));
  color: var(--tw-faint, #94a3b8);
`;
