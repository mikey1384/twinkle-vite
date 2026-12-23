import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

// The sign-in window's look (log in, sign up, account recovery), drawn from
// the shared --tw-* tokens (styles/twinkleUiTokens.css) like the newer screens:
// one left-aligned column, a bold heading, plain rows and fields.

// Wraps every page of the window. Fields read their borders from --ui-border,
// so an error border set by Input still wins.
export const pageClass = css`
  --ui-border: var(--tw-line-strong, #cbd5e1);
  --ui-border-strong: var(--tw-accent, #418ceb);
  width: 100%;
  max-width: calc(440 * var(--px));
  margin: 0 auto;
  padding: calc(8 * var(--px)) 0;
  font-family: var(--tw-font-ui);
  color: var(--tw-body, #334155);
  @media (max-width: ${mobileMaxWidth}) {
    padding: calc(8 * var(--px)); /* lines up with the title bar */
  }
  /* :where keeps this below any field's own label styles */
  :where(&) label {
    display: block;
    margin-bottom: calc(6 * var(--px));
    font-size: calc(14 * var(--px));
    font-weight: 700;
    color: var(--tw-ink-2, #1e293b);
  }
  input:not([type='checkbox']):not([type='radio']) {
    min-height: calc(46 * var(--px));
    padding: calc(8 * var(--px)) calc(14 * var(--px));
    font-size: calc(16 * var(--px));
    border-radius: var(--tw-radius-md, 12px);
    background: var(--tw-surface, #ffffff);
    &::placeholder {
      color: var(--tw-muted, #64748b);
    }
    &:focus {
      box-shadow: 0 0 0 3px var(--tw-accent-ring, rgba(65, 140, 235, 0.22));
    }
  }
  textarea:focus {
    /* seen only where the system replaces the page's colors */
    outline: 2px solid transparent;
    box-shadow: 0 0 0 3px var(--tw-accent-ring, rgba(65, 140, 235, 0.22));
  }
`;

export const stepClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(16 * var(--px));
  width: 100%;
`;

export const titleClass = css`
  margin: 0;
  font-family: var(--tw-font-ui);
  font-size: calc(24 * var(--px));
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.015em;
  color: var(--tw-ink, #0f172a);
  overflow-wrap: anywhere;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: calc(21 * var(--px));
  }
`;

export const bodyClass = css`
  margin: 0;
  font-size: calc(15 * var(--px));
  line-height: 1.55;
  color: var(--tw-body, #334155);
  overflow-wrap: anywhere;
`;

export const noteClass = css`
  margin: 0;
  font-size: calc(13.5 * var(--px));
  line-height: 1.5;
  color: var(--tw-muted, #64748b);
`;

export const errorClass = css`
  margin: 0;
  font-size: calc(14 * var(--px));
  line-height: 1.5;
  color: var(--tw-danger-ink, #b91c1c);
`;

export const successClass = css`
  margin: 0;
  font-size: calc(14 * var(--px));
  font-weight: 700;
  color: var(--tw-success-ink, #15803d);
`;

export const linkButtonClass = css`
  align-self: flex-start;
  padding: 0;
  background: none;
  border: none;
  color: var(--tw-accent-ink, #2563eb);
  font-size: calc(14 * var(--px));
  font-weight: 600;
  cursor: pointer;
  &:hover {
    text-decoration: underline;
  }
  &:focus-visible {
    outline: none;
    border-radius: 4px;
    box-shadow: 0 0 0 3px var(--tw-accent-ring, rgba(65, 140, 235, 0.22));
  }
`;

export const fieldClass = css`
  width: 100%;
  min-width: 0;
`;

// two fields side by side
export const fieldRowClass = css`
  display: flex;
  gap: calc(12 * var(--px));
  > div {
    flex: 1;
    min-width: 0;
  }
`;

export const selectClass = css`
  width: 100%;
  min-height: calc(46 * var(--px));
  padding: calc(8 * var(--px)) calc(10 * var(--px));
  font-size: calc(16 * var(--px));
  border: 1px solid var(--tw-line-strong, #cbd5e1);
  border-radius: var(--tw-radius-md, 12px);
  background: var(--tw-surface, #ffffff);
  color: var(--tw-ink-2, #1e293b);
  cursor: pointer;
  &:focus-visible {
    outline: none;
    border-color: var(--tw-accent, #418ceb);
    box-shadow: 0 0 0 3px var(--tw-accent-ring, rgba(65, 140, 235, 0.22));
  }
`;

// a quiet divider with a word in it ("or", "Other ways to join")
export const dividerClass = css`
  display: flex;
  align-items: center;
  gap: calc(12 * var(--px));
  font-size: calc(13 * var(--px));
  font-weight: 600;
  color: var(--tw-muted, #64748b);
  &::before,
  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--tw-line, #e2e8f0);
  }
`;

export const choiceListClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(10 * var(--px));
`;
