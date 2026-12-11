import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';

export const commentContainer = css`
  display: flex;
  width: 100%;
  flex-direction: column;
  position: relative;
  padding-top: calc(12 * var(--px));
  margin-bottom: calc(10 * var(--px));
  font-size: 1.5rem;
  .dropdown-wrapper {
    right: 0;
    top: calc(12 * var(--px));
    position: absolute;
    z-index: 2;
  }
  &:has(> .dropdown-wrapper) > .content-wrapper > section > div:first-of-type,
  &:has(> .dropdown-wrapper)
    > div
    > .content-wrapper
    > section
    > div:first-of-type,
  &:has(> div > .dropdown-wrapper)
    > div
    > .content-wrapper
    > section
    > div:first-of-type {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    column-gap: calc(6 * var(--px));
    min-height: calc(34 * var(--px));
    padding-right: calc(44 * var(--px));
  }
  .comment__avatar-col {
    display: flex;
    width: 5.2rem;
    flex-shrink: 0;
    margin-top: 0.4rem;
    justify-content: center;
  }
  .comment__avatar-inner {
    width: 3.8rem;
  }
  .content-wrapper {
    display: flex;
    width: 100%;
    position: relative;
    > aside {
      margin-top: 0.4rem;
      width: 5.2rem;
      justify-content: center;
      display: flex;
    }
    > section {
      flex: 1 1 0%;
      min-width: 0;
      margin-left: 0.85rem;
    }
  }
  .timestamp {
    color: var(--tw-muted, #64748b);
    font-size: 1.25rem;
    > a {
      color: var(--tw-muted, #64748b);
    }
  }
  .to {
    font-size: 1.25rem;
    line-height: 2rem;
    font-weight: 600;
  }
  .username {
    font-size: 1.5rem;
    font-weight: 700;
  }
  .comment__content {
    padding-top: 0.4rem;
    color: var(--tw-ink-2, #1e293b);
    line-height: 1.55;
  }
  .reply-button {
    margin-left: 0.5rem;
  }
  .comment__likes {
    margin-top: 0.5rem;
    font-size: 1.2rem;
    line-height: 1.45;
    font-weight: 600;
    color: var(--tw-muted, #64748b);
  }
  .comment__action-row {
    gap: calc(8 * var(--px));
  }
  .comment__action-group {
    display: flex;
    align-items: center;
    gap: calc(8 * var(--px));
    flex: 0 0 auto;
    flex-wrap: nowrap;
  }
  .comment__buttons {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: calc(8 * var(--px));
    flex: 0 0 auto;
  }
  @media (max-width: ${mobileMaxWidth}) {
    &:has(> .dropdown-wrapper) > .content-wrapper > section > div:first-of-type,
    &:has(> .dropdown-wrapper)
      > div
      > .content-wrapper
      > section
      > div:first-of-type,
    &:has(> div > .dropdown-wrapper)
      > div
      > .content-wrapper
      > section
      > div:first-of-type {
      min-height: calc(32 * var(--px));
      padding-right: calc(40 * var(--px));
    }
    &:not(.comment__container--compact) .comment__avatar-col {
      width: 3.8rem;
      margin-top: 0.25rem;
    }
    &:not(.comment__container--compact) .comment__avatar-inner {
      width: 3.4rem;
    }
    &:not(.comment__container--compact) > .content-wrapper > section,
    &:not(.comment__container--compact) > div > .content-wrapper > section {
      margin-left: 0.7rem;
    }
    &:not(.comment__container--compact) .comment__container:not(.comment__container--compact) {
      .comment__avatar-col {
        width: 3rem;
        margin-top: 0.2rem;
      }
      .comment__avatar-inner {
        width: 2.8rem;
      }
      > .content-wrapper > section {
        margin-left: 0.6rem;
      }
    }
    .comment__action-row {
      gap: calc(6 * var(--px));
    }
    .comment__buttons,
    .comment__action-group {
      gap: calc(6 * var(--px));
    }
    .comment__btn-label {
      display: none;
    }
    .likes {
      font-size: 1.5rem;
      margin-top: 0.45rem;
      font-weight: 600;
      color: ${Color.darkerGray()};
    }
    /* [data-polished]: the clickable "✨ AI-polished" disclosure must match
       its static <span> twin, so it keeps aiPolishedBadgeClass's font-size. */
    button:where(
        :not([data-input-main-row] button):not(.tw-tactile-btn):not(
            .tw-load-more-btn
          ):not([data-polished])
      ) {
      font-size: 1.1rem;
    }
  }
`;
