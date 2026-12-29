import { css } from '@emotion/css';
import { borderRadius, mobileMaxWidth } from '~/constants/css';

export const panel = css`
  width: 60%;
  background: #fff;
  padding: 1rem;
  border: 1px solid var(--ui-border);
  border-radius: ${borderRadius};
  @media (max-width: ${mobileMaxWidth}) {
    width: 100%;
    border-radius: 0;
    border-left: 0;
    border-right: 0;
  }
`;

// everything on a mission's own page, straight on the page's background
export const missionBody = css`
  width: 100%;
  padding-bottom: 2.5rem;
`;
