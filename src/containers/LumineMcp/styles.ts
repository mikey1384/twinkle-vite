import { css } from '@emotion/css';
import { Color, borderRadius, mobileMaxWidth } from '~/constants/css';
import { APP_SHELL_HEADER_OFFSET_STYLE } from '~/constants/appShell';

// Shared look of the hosted Lumine MCP pages (/mcp/authorize and
// /mcp/connections): Twinkle's plain canvas, one bordered white card, sans
// type and tactile GameCTAButtons, like the Lumine CLI sign-in page (/cli).
export const displayFontFamily =
  "'Trebuchet MS', 'Comic Sans MS', 'Segoe UI', 'Arial Rounded MT Bold', -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif";

export const pageClass = css`
  box-sizing: border-box;
  min-height: calc(100vh - ${APP_SHELL_HEADER_OFFSET_STYLE});
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 4rem 1.25rem 6rem;
  background: #f5f7fa;

  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.5rem 1rem 7rem;
  }
`;

export const cardClass = css`
  width: min(100%, 38rem);
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
  padding: 2rem;
  border: 1px solid ${Color.borderGray()};
  border-radius: ${borderRadius};
  background: #fff;
  box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06);

  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.4rem 1.2rem;
    gap: 1.2rem;
  }
`;

export const logoRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-width: 0;
`;

export const eyebrowClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.8rem;
  border: 1px solid ${Color.logoBlue(0.3)};
  border-radius: 999px;
  background: ${Color.logoBlue(0.1)};
  color: #1d4ed8;
  font-family: ${displayFontFamily};
  font-size: 1rem;
  font-weight: 900;
  text-transform: uppercase;
  white-space: nowrap;
`;

export const titleClass = css`
  margin: 0;
  color: #172033;
  font-family: ${displayFontFamily};
  font-size: 2.4rem;
  font-weight: 900;
  line-height: 1.12;
  overflow-wrap: anywhere;

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 2rem;
  }
`;

export const bodyClass = css`
  margin: 0;
  color: #344055;
  font-size: 1.2rem;
  line-height: 1.55;
`;

export const sectionLabelClass = css`
  margin: 0 0 0.6rem;
  color: #172033;
  font-size: 1.15rem;
  font-weight: 900;
`;

export const listClass = css`
  display: grid;
  gap: 0.6rem;
  margin: 0;
  padding: 0;
  list-style: none;
  color: #172033;
  font-size: 1.15rem;
  line-height: 1.45;

  li {
    display: grid;
    grid-template-columns: 1.6rem minmax(0, 1fr);
    gap: 0.5rem;
    align-items: start;
  }
`;

export const canIconClass = css`
  margin-top: 0.2rem;
  color: ${Color.green()};
`;

export const cannotIconClass = css`
  margin-top: 0.2rem;
  color: ${Color.redOrange()};
`;

export const dividerClass = css`
  height: 1px;
  background: ${Color.borderGray(0.7)};
  border: 0;
  margin: 0;
`;

export const noteClass = css`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin: 0;
  color: #4b5563;
  font-size: 1.05rem;
  line-height: 1.4;

  svg {
    flex-shrink: 0;
    color: ${Color.logoBlue()};
  }
`;

export const buttonRowClass = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr);
  gap: 0.8rem;
`;

export const errorBoxClass = css`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.8rem;
  align-items: start;
  padding: 1rem 1.1rem;
  border: 1px solid ${Color.redOrange(0.45)};
  border-radius: ${borderRadius};
  background: ${Color.redOrange(0.08)};
  color: #7f1d1d;
  font-size: 1.15rem;
  line-height: 1.45;

  svg {
    margin-top: 0.2rem;
    color: ${Color.redOrange()};
  }

  h2 {
    margin: 0 0 0.25rem;
    font-size: 1.25rem;
    font-weight: 900;
  }

  p {
    margin: 0;
  }
`;

export const successBoxClass = css`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.9rem;
  align-items: center;
  padding: 1.1rem 1.15rem;
  border-radius: ${borderRadius};
  background: rgba(34, 197, 94, 0.1);
  border: 1px solid rgba(34, 197, 94, 0.42);

  h2 {
    margin: 0;
    color: #14532d;
    font-size: 1.35rem;
    font-weight: 900;
    line-height: 1.2;
  }

  p {
    margin: 0.35rem 0 0;
    color: #166534;
    font-size: 1.1rem;
    line-height: 1.45;
  }
`;

export const successIconClass = css`
  width: 2.8rem;
  height: 2.8rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #22c55e;
  color: #fff;
  font-size: 1.35rem;
`;

export const linkButtonClass = css`
  align-self: flex-start;
  padding: 0;
  border: 0;
  background: none;
  color: ${Color.logoBlue()};
  font-size: 1.1rem;
  font-weight: 700;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
`;
