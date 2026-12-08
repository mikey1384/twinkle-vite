import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

export const pictureGrid = css`
  display: grid;
  width: 100%;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;
