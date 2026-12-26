import React from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { HeaderMenu } from './HeaderChip';

export interface Choice {
  value: number;
  label: string;
  // a short note after the name, e.g. "12 members"
  detail?: string;
}

// Picks one thing from a list: Build's shared dropdown menu behind a
// field-shaped button, in place of a browser <select>.
export default function ChoiceMenu({
  id,
  label,
  placeholder,
  choices,
  value,
  disabled = false,
  onChange
}: {
  id?: string;
  // what is being chosen; read before the current choice
  label: string;
  placeholder: string;
  choices: Choice[];
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const chosen = choices.find((choice) => choice.value === value);
  const shown = chosen ? describe(chosen) : placeholder;
  return (
    <HeaderMenu
      stretch
      label={label}
      // part of the next row shows, so a long list looks scrollable
      menuStyle={{ maxHeight: 316 }}
      items={choices.map((choice) => ({
        current: choice.value === value,
        onClick: () => onChange(choice.value),
        label: (
          <>
            <span title={describe(choice)} className={rowNameClass}>
              {choice.label}
            </span>
            {choice.detail ? (
              <small className={detailClass}>{choice.detail}</small>
            ) : null}
            {choice.value === value ? <Icon icon="check" /> : null}
          </>
        )
      }))}
      renderTrigger={({ onToggle, triggerProps }) => (
        <button
          type="button"
          id={id}
          className={triggerClass}
          disabled={disabled}
          aria-label={`${label}: ${shown}`}
          title={chosen ? shown : undefined}
          {...triggerProps}
          onClick={(event) => {
            // Safari doesn't focus a clicked button; the menu's keys need it.
            event.currentTarget.focus({ preventScroll: true });
            onToggle();
          }}
        >
          <span data-empty={!chosen || undefined}>
            {chosen?.label || placeholder}
          </span>
          {chosen?.detail ? <small>{chosen.detail}</small> : null}
          <Icon icon="chevron-down" />
        </button>
      )}
    />
  );
}

function describe({ label, detail }: Choice) {
  return detail ? `${label} (${detail})` : label;
}

const rowNameClass = css`
  flex: 1 1 auto;
`;

const detailClass = css`
  flex: 0 0 auto;
  color: #536178;
`;

// Sized and drawn like the Team Channel card's own fields.
const triggerClass = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  width: 100%;
  min-width: 0;
  min-height: 38px;
  box-sizing: border-box;
  padding: 0.65rem 1rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #fff;
  color: #0f172a;
  font-family: inherit;
  font-size: 1.35rem;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  @media (pointer: coarse) {
    min-height: 44px;
  }
  > span {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  > span[data-empty] {
    color: #536178;
  }
  > small {
    flex: 0 0 auto;
    font-size: 0.9em;
    color: #536178;
  }
  > svg {
    flex: 0 0 auto;
    font-size: 0.85em;
    color: #536178;
  }
  &:hover:not(:disabled) {
    border-color: #94a3b8;
  }
  &:focus-visible {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.25);
  }
  &:disabled {
    cursor: default;
    opacity: 0.55;
  }
`;
