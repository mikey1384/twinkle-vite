import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { missionTitleFamily } from '~/helpers/hooks/useMissionTitleFont';

export const INK = '#0b0a1f';
export const SUN = '#ffe12a';
export const SOFT = '#5b6475';
export const LINE = '#d8dee9';

export const title = css`
  display: block;
  margin: 0;
  font-family: ${missionTitleFamily};
  font-weight: 400;
  letter-spacing: 0.03em;
  line-height: 1.05;
`;

export const pressable = css`
  padding: 0;
  font-family: inherit;
  color: ${INK};
  text-align: left;
  cursor: pointer;
  &:focus-visible {
    outline: 3px solid #1f6fd1;
    outline-offset: 3px;
  }
`;

export const heading = css`
  margin: 4rem 0 1.4rem;
  font-size: 2.2rem;
  font-weight: bold;
  @media (max-width: ${mobileMaxWidth}) {
    margin: 3rem 0 1.1rem;
    font-size: 2rem;
  }
`;
