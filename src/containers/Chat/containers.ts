import { css } from '@emotion/css';
import { enlargedWindowShorterThan, mobileMaxWidth } from '~/constants/css';

// Shared by the live chat and the isolated design preview. Keep these surfaces
// independent of message state, scrolling, and each panel's width allocation.
export const chatWorkspaceClass = css`
  --chat-panel-bg: var(--tw-surface, #ffffff);
  --chat-side-bg: var(--tw-well, #f8fafc);
  --chat-panel-border: var(--tw-line, #e2e8f0);
  --chat-panel-radius: var(--tw-radius-lg, 16px);
  --chat-muted-text: var(--tw-muted, #64748b);
  --chat-secondary-text: var(--tw-body, #334155);
  --chat-focus-ring: var(--tw-accent, #418ceb);
  width: 100%;
  height: 100%;
  min-height: 0;
  display: flex;
  gap: 0.8rem;
  padding: 0.8rem;
  position: relative;
  font-family: var(--tw-font-ui);
  font-size: 1.6rem;
  background: var(--tw-canvas, #f5f7fa);

  @media (max-height: 560px) {
    padding-block: 0.4rem;
  }
  /* past 2268px the page sits in a centered frame (styles.css) */
  @media (width > 2268px) {
    max-width: var(--ui-frame);
    margin-inline: auto;
  }
  @media (max-width: ${mobileMaxWidth}) {
    --chat-panel-radius: 0px;
    width: 170vw;
    height: calc(100% - var(--mobile-nav-total-height));
    gap: 0;
    padding: 0;
    touch-action: pan-x pan-y;
    &[data-trade-full-pane='true'] {
      width: 135vw;
    }
  }
`;

export const chatPanelClass = css`
  background: var(--chat-panel-bg, #fff);
  border: 1px solid var(--chat-panel-border, #e2e8f0);
  border-radius: var(--chat-panel-radius, 14px);
  min-height: 0;

  &[data-chat-panel='navigation'],
  &[data-chat-panel='details'] {
    background: var(--chat-side-bg, #f8fafc);
  }
  &[data-chat-panel='conversation'] {
    box-shadow: 0 2px 10px rgba(30, 41, 59, 0.04);
  }
  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 0;
    border-width: 0 0 0 1px;
    &[data-chat-panel='navigation'] {
      border-left: 0;
    }
    &[data-chat-panel='conversation'] {
      box-shadow: none;
    }
  }
`;

export const chatHeaderClass = css`
  background: var(--chat-panel-bg, #fff);
  border-bottom: 1px solid var(--chat-panel-border, #e2e8f0);
  border-radius: var(--chat-panel-radius, 14px)
    var(--chat-panel-radius, 14px) 0 0;
`;

export const chatComposerClass = css`
  flex: 0 0 auto;
  padding: 1rem;
  background: var(--chat-side-bg, #f8fafc);
  border-top: 1px solid var(--chat-panel-border, #e2e8f0);
  border-radius: 0 0 var(--chat-panel-radius, 14px)
    var(--chat-panel-radius, 14px);
  @media (max-width: 900px) {
    padding: 0.8rem 1rem;
  }
  @media (max-width: ${mobileMaxWidth}) and (max-height: 500px) {
    max-height: calc(100% - 7rem);
    overflow-y: auto;
  }
`;

export const chatComposerInputClass = css`
  && {
    border: 1px solid var(--tw-line-strong, #cbd5e1);
    border-radius: var(--tw-radius-md, calc(12 * var(--px)));
    background: var(--tw-surface, #ffffff);
    color: var(--tw-ink, #0f172a);
    transition:
      border-color 0.16s var(--tw-ease, ease),
      box-shadow 0.16s var(--tw-ease, ease);
    &:focus {
      border-color: var(--tw-focus-border, #64748b);
      box-shadow: 0 0 0 calc(3 * var(--px))
        var(--tw-focus-ring, rgba(15, 23, 42, 0.08));
    }
    &::placeholder,
    &:focus::placeholder {
      color: var(--tw-faint, #94a3b8);
    }
    /* In a short window a long draft scrolls inside its box, leaving room for
       the header, a reply and some messages. Phones stop at four rows. */
    @media (min-width: 767.02px) and (max-height: 800px),
      ${enlargedWindowShorterThan(800)} {
      max-height: max(6.5rem, calc(100vh - 38rem));
    }
    /* A message or chess reply (up to 30rem, a topic is 8) and a call screen
       (30% of the panel) sit above the draft too. The draft keeps three lines,
       or in a very short window what the rule above gives it. */
    @media (min-width: 767.02px) {
      [data-tall-reply] &,
      [data-on-call] & {
        max-height: max(
          6.5rem,
          min(8.4rem, calc(100vh - 38rem)),
          var(--draft-room)
        );
      }
      [data-tall-reply] & {
        --draft-room: calc(100vh - 54rem);
      }
      [data-on-call] & {
        --draft-room: calc(70vh - 36rem);
      }
      [data-on-call] [data-tall-reply] & {
        --draft-room: calc(70vh - 52rem);
      }
    }
  }
`;

export const chatChannelRowClass = css`
  display: block;
  color: inherit;
  text-decoration: none;
  &:hover, &:focus-visible {
    color: inherit;
    text-decoration: none;
  }
  position: relative;
  width: 100%;
  height: 6.5rem;
  padding: 1rem;
  border: 0;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 120ms ease;

  &[aria-current='page'] {
    background: var(--tw-accent-tint, #eaf3fe);
  }
  &:focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 2px var(--tw-accent, #418ceb);
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--tw-well-hover, #f1f5f9);
    }
    &[aria-current='page']:hover {
      background: var(--tw-accent-tint-hover, #dbeafe);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const chatSubnavRowClass = css`
  color: var(--tw-body, #334155);
  background: transparent;
  border: 0;
  cursor: pointer;
  width: 100%;
  min-height: 36px;
  padding: 0.7rem 1rem;
  text-align: left;
  font-size: max(14px, 1.4rem);
  font-family: var(--tw-font-ui);
  line-height: 1.45;
  border-radius: var(--tw-radius-sm, 10px);
  touch-action: manipulation;
  transition:
    background-color 0.15s var(--tw-ease),
    color 0.15s var(--tw-ease);
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 44px;
  }
  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--tw-accent-ring);
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--tw-well-hover, #f1f5f9);
      color: var(--tw-ink, #0f172a);
    }
  }
  &.active {
    color: var(--tw-accent-ink, #2563eb);
    font-weight: 700;
    background: var(--tw-accent-tint, #eaf3fe);
  }
`;
