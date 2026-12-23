import React from 'react';
import { css } from '@emotion/css';
import type { IconProp } from '@fortawesome/fontawesome-svg-core';
import Button from '~/components/Button';
import Icon from '~/components/Icon';

// One choice in the sign-in window: icon tile, what it is, a short
// explanation, and an arrow (or a check mark, where one of several is picked and
// stays on the page). Built on the shared Button.
export default function ChoiceRow({
  icon,
  title,
  description,
  disabled,
  loading,
  selected,
  buttonRef,
  onClick
}: {
  icon: IconProp;
  title: string;
  description?: string;
  disabled?: boolean;
  loading?: boolean;
  selected?: boolean;
  buttonRef?: React.Ref<HTMLButtonElement>;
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
      aria-pressed={selected}
      buttonRef={buttonRef}
      style={{
        height: 'auto',
        padding: 'calc(12 * var(--px))',
        ...(selected
          ? {
              borderColor: 'var(--tw-accent, #418ceb)',
              background: 'var(--tw-accent-tint, #eaf3fe)'
            }
          : {})
      }}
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
        {selected === undefined ? (
          <Icon icon="chevron-right" className={arrowClass} />
        ) : selected ? (
          <Icon icon="check-circle" className={checkClass} />
        ) : (
          <span className={ringClass} aria-hidden="true" />
        )}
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
const checkClass = css`
  flex-shrink: 0;
  font-size: calc(20 * var(--px));
  color: var(--tw-accent-ink, #2563eb);
`;
const ringClass = css`
  flex-shrink: 0;
  width: calc(20 * var(--px));
  height: calc(20 * var(--px));
  border: 1.5px solid var(--tw-line-strong, #cbd5e1);
  border-radius: 50%;
`;
