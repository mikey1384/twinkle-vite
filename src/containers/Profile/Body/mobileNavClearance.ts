import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

// For tab states that render without the spacer the full tabs end with, so
// their card still clears the fixed bottom nav on short (landscape) phones.
export const mobileNavClearanceClass = css`
  @media (max-width: ${mobileMaxWidth}) {
    padding-bottom: calc(var(--mobile-nav-total-height) + 2.5rem);
  }
`;
