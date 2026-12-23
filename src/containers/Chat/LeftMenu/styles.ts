import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { COMPACT_NAVIGATION_WIDTH } from './helpers/navigationSizing';

// The narrow chat list panel. Past 1512px the page scales with rem, so the same
// width is also asked in rem there.
export function narrowChannelsPanel(rules: string) {
  return `
    @container chat-channels (max-width: ${COMPACT_NAVIGATION_WIDTH}px) { ${rules} }
    @media (width > 1512px) {
      @container chat-channels (max-width: ${COMPACT_NAVIGATION_WIDTH / 10}rem) { ${rules} }
    }
  `;
}

// Side space of the New Group block in a narrow panel; QuickAccess sizes its
// circles from what is left.
export const NARROW_CONTROLS_INSET = 'calc(5 * var(--px))';

export const contextGroupClass = css`
  @media (max-width: 1023px) {
    &,
    &:not(:last-child) {
      flex: 0 0 auto;
      min-height: 0;
      max-height: none;
      overflow: visible;
    }
  }
  @container chat-context (max-width: ${COMPACT_NAVIGATION_WIDTH}px) {
    margin-inline: 0.4rem;
    width: calc(100% - 0.8rem);
    border: 0;
    padding: 0;
  }
  @media (width > 1512px) { @container chat-context (max-width: ${COMPACT_NAVIGATION_WIDTH / 10}rem) {
    margin-inline: 0.4rem;
    width: calc(100% - 0.8rem);
    border: 0;
    padding: 0;
  } }
  @media (max-width: ${mobileMaxWidth}) {
    margin-top: 0.4rem;
    padding-block: 0;
  }
`;

export const contextRowClass = css`
  display: flex;
  align-items: center;
  gap: 1rem;
  > svg {
    flex-shrink: 0;
  }
  .chat-context-label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  @container chat-context (max-width: ${COMPACT_NAVIGATION_WIDTH}px) {
    gap: 0.5rem;
    padding: 0.8rem 0.4rem;
    .chat-context-label {
      font-size: max(13px, 1.3rem);
      line-height: 1.35;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
  @media (width > 1512px) { @container chat-context (max-width: ${COMPACT_NAVIGATION_WIDTH / 10}rem) {
    gap: 0.5rem;
    padding: 0.8rem 0.4rem;
    .chat-context-label {
      font-size: max(13px, 1.3rem);
      line-height: 1.35;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  } }
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 36px;
    gap: 0.5rem;
    padding: 0.5rem 0.4rem;
    font-size: max(12px, 1.2rem);
    line-height: 1.35;
    .chat-context-label:not([data-stack='true']) {
      font-size: inherit;
      line-height: inherit;
      display: block;
      white-space: nowrap;
      overflow-wrap: normal;
      -webkit-line-clamp: unset;
    }
  }
  @media (pointer: coarse) {
    min-height: 44px;
  }
`;
