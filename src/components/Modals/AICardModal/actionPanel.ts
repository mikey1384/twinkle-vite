import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

export const actionPanel = css`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  min-height: 280px;
  margin-top: 12px;
  padding: 12px;
  background: var(--tw-well, #f8fafc);
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 12px;

  & button {
    border-radius: 9px;
  }
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 190px;
    margin-top: 10px;
  }
`;
