import { css } from '@emotion/css';
import { Color, mobileMaxWidth, borderRadius } from '~/constants/css';

export const container = css`
  padding-top: 1rem;
  padding-bottom: 1rem;
  font-size: 1.5rem;
  background: var(--noti-bg, transparent);
  border: none;
  box-shadow: none;
  border-radius: ${borderRadius};
  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 0;
    border-left: 0;
    border-right: 0;
    > section {
      min-height: 0;
    }
  }
`;

export const notiFilterBar = css`
  box-shadow: none !important;
  backdrop-filter: none;

  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 0;
    border-left: 0;
    border-right: 0;
    box-shadow: none !important;
  }
`;

export const notiFeedListItem = css`
  /* Keep longer rows from inflating independently. WebKit's idempotent
     autosizing can still boost 100%; none explicitly opts out of that path. */
  -webkit-text-size-adjust: none;
  text-size-adjust: none;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  word-break: break-word;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: ${borderRadius};
  padding: 1rem 1.2rem;
  margin-bottom: 1.2rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;
  gap: 0.55rem;
  > small {
    align-self: flex-end;
    color: ${Color.gray()};
    white-space: nowrap;
    margin-top: 0.2rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 0;
    border-left: 0;
    border-right: 0;
    margin-bottom: 0.75rem;
  }
`;
