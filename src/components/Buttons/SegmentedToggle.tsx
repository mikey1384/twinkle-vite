import React from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';

interface SegmentedToggleOption<Value extends string> {
  value: Value;
  label: string;
  icon?: string;
  disabled?: boolean;
  // A small dot on the tab: something is waiting for the viewer there.
  attention?: { icon: string; label: string } | null;
}

interface SegmentedToggleProps<Value extends string> {
  value: Value;
  options: ReadonlyArray<SegmentedToggleOption<Value>>;
  onChange: (value: Value) => void;
  ariaLabel?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  style?: React.CSSProperties;
  className?: string;
}

export default function SegmentedToggle<Value extends string>({
  value,
  options,
  onChange,
  ariaLabel = 'Segmented toggle',
  disabled = false,
  size = 'md',
  style,
  className
}: SegmentedToggleProps<Value>) {
  const rootClass = getRootClass({ optionCount: options.length, size, disabled });

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={(event) => {
        const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
        if (!keys.includes(event.key)) return;
        const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
        const index = buttons.indexOf(event.target as HTMLButtonElement);
        if (index < 0) return;
        event.preventDefault();
        const last = buttons.length - 1;
        const target = event.key === 'Home' ? 0 : event.key === 'End' ? last :
          (index + (event.key === 'ArrowRight' ? 1 : last)) % buttons.length;
        buttons[target].focus();
        buttons[target].click();
      }}
      className={className ? `${rootClass} ${className}` : rootClass}
      style={style}
    >
      {options.map((option) => {
        const selected = value === option.value;
        const optionDisabled = disabled || Boolean(option.disabled);
        return (
          <button
            key={option.value}
            role="tab"
            type="button"
            aria-selected={selected}
            aria-label={
              option.attention
                ? `${option.label} (${option.attention.label})`
                : option.label
            }
            tabIndex={selected ? 0 : -1}
            disabled={optionDisabled}
            className={getOptionClass({ selected, size })}
            onClick={() => handleOptionClick(optionDisabled, option.value, onChange)}
          >
            {option.icon ? <Icon icon={option.icon} /> : null}
            <span>{option.label}</span>
            {option.attention ? (
              <span className={attentionDotClass} aria-hidden="true">
                <Icon icon={option.attention.icon} />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function getRootClass({
  optionCount,
  size,
  disabled
}: {
  optionCount: number;
  size: 'sm' | 'md';
  disabled: boolean;
}) {
  const safeCount = Math.max(1, optionCount);
  const minColumnWidth = size === 'sm' ? 'calc(64 * var(--px))' : 'calc(76 * var(--px))';
  return css`
    display: inline-grid;
    grid-template-columns: repeat(${safeCount}, minmax(${minColumnWidth}, 1fr));
    align-items: stretch;
    gap: calc(2 * var(--px));
    padding: calc(3 * var(--px));
    border-radius: var(--tw-radius-md, calc(12 * var(--px)));
    border: 1px solid var(--tw-line, #e2e8f0);
    background: var(--tw-well-hover, #f1f5f9);
    max-width: 100%;
    ${disabled ? 'opacity: 0.65;' : ''}
  `;
}

function getOptionClass({
  selected,
  size
}: {
  selected: boolean;
  size: 'sm' | 'md';
}) {
  const height = size === 'sm' ? 'calc(28 * var(--px))' : 'calc(32 * var(--px))';
  const fontSize = size === 'sm' ? 'calc(12.5 * var(--px))' : 'calc(13 * var(--px))';
  const padX = size === 'sm' ? 'calc(10 * var(--px))' : 'calc(12 * var(--px))';

  return css`
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: calc(6 * var(--px));
    width: 100%;
    min-height: ${height};
    padding: 0 ${padX};
    border-radius: calc(9 * var(--px));
    border: 0;
    background: ${selected ? 'var(--tw-accent, #418ceb)' : 'transparent'};
    color: ${selected
      ? 'var(--tw-accent-fg, #ffffff)'
      : 'var(--tw-muted, #64748b)'};
    box-shadow: ${selected
      ? '0 1px 0 var(--tw-accent-lip, #2563b8)'
      : 'none'};
    font-family: var(--tw-font-ui);
    font-size: ${fontSize};
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition:
      background-color 0.15s var(--tw-ease),
      color 0.15s var(--tw-ease),
      box-shadow 0.15s var(--tw-ease);

    @media (hover: hover) and (pointer: fine) {
      &:hover:not(:disabled) {
        ${selected
          ? 'background: var(--tw-accent-hover, #327ad9);'
          : 'color: var(--tw-ink, #0f172a);'}
      }
    }

    &:focus-visible {
      outline: none;
      box-shadow: 0 0 0 3px var(--tw-accent-ring);
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.65;
    }
  `;
}

const attentionDotClass = css`
  position: absolute;
  top: -0.45rem;
  right: -0.25rem;
  width: 1.6rem;
  height: 1.6rem;
  border-radius: 50%;
  border: 2px solid #fff;
  background: var(--tw-accent, #418ceb);
  color: var(--tw-accent-fg, #ffffff);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.8rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.2);
  pointer-events: none;
`;

function handleOptionClick<Value extends string>(
  disabled: boolean,
  optionValue: Value,
  onChange: (value: Value) => void
) {
  if (disabled) return;
  onChange(optionValue);
}
