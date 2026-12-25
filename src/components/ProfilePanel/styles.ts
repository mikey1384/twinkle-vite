import { css } from '@emotion/css';
import { mobileMaxWidth, tabletMaxWidth } from '~/constants/css';

export const chatLabel = 'Chat';
export const changePicLabel = 'Change Pic';
export const editBioLabel = 'Edit Bio';
export const imageTooLarge10MBLabel = 'Image is too large (limit: 10mb)';
export const lastOnlineLabel = 'Last online';
export const pleaseSelectSmallerImageLabel =
  'Please select a smaller image';
export const profileLabel = 'Profile';
export const cardsLabel = 'Cards';

// Step 2 language: neutral chips, only the icon carries a little color.
export const quickLinkIconColors = {
  aiCards: '#7c3aed',
  website: '#16a34a',
  youtube: '#ef4444'
} as const;

/* ---------- Card shell ---------- */

export const panelContainerClass = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: calc(16 * var(--px));
  padding: calc(20 * var(--px)) calc(22 * var(--px));
  /* No content-visibility here: an unrendered card reported its 600px guess to
     the lazy-load measurement, and the placeholder then took that wrong size.
     The lazy placeholder (index.tsx) already keeps off-screen cards cheap. */
  font-size: calc(15 * var(--px));
  line-height: 1.55;
  position: relative;
  color: #0f172a;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: calc(14 * var(--px));
  box-shadow: none;
  @media (max-width: ${tabletMaxWidth}) {
    border-radius: 0;
    border-left: none;
    border-right: none;
    padding: calc(16 * var(--px)) calc(14 * var(--px));
    gap: calc(14 * var(--px));
  }
`;

export const heroSectionClass = css`
  position: relative;
  overflow: hidden;
  isolation: isolate;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(10 * var(--px)) calc(14 * var(--px));
  border-radius: calc(10 * var(--px));
  background: var(--profile-panel-hero-bg, #418ceb);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.24),
    inset 0 0 0 1px rgba(15, 23, 42, 0.08);
  /* a platinum cover photo needs room to be seen */
  &[data-platinum-photo='true'] {
    min-height: calc(90 * var(--px));
    align-items: flex-end;
  }
`;

export const heroBadgesClass = css`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: calc(9 * var(--px));
  width: 100%;
  min-height: calc(25 * var(--px));
  position: relative;
  z-index: 1;
`;

// RankBar is its own crisp strip 10px under the card, not tucked behind it.
export const rankBarWrapperClass = css`
  margin-top: calc(10 * var(--px));
  width: 100%;
  position: relative;
`;

// passed to RankBar as className; && outranks RankBar's own card class
export const rankBarClass = css`
  && {
    box-shadow: none;
    border: 1px solid #e2e8f0;
    border-radius: calc(14 * var(--px));
    padding: calc(14 * var(--px)) calc(22 * var(--px));
    @media (max-width: ${tabletMaxWidth}) {
      border-radius: 0;
      border-left: none;
      border-right: none;
      padding: calc(13 * var(--px)) calc(14 * var(--px));
    }
  }
`;

/* ---------- Layout ---------- */

export const profileContentClass = css`
  display: flex;
  gap: calc(24 * var(--px));
  flex-wrap: wrap;
  width: 100%;
  align-items: flex-start;
`;

export const leftColumnClass = css`
  flex: 0 0 calc(200 * var(--px));
  max-width: calc(220 * var(--px));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(14 * var(--px));
  @media (max-width: ${tabletMaxWidth}) {
    flex: 1 1 100%;
    max-width: unset;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: calc(10 * var(--px));
  }
`;

export const detailsColumnClass = css`
  flex: 1 1 calc(240 * var(--px));
  min-width: min(calc(200 * var(--px)), 100%);
  display: flex;
  flex-direction: column;
  gap: calc(12 * var(--px));
  position: relative;
`;

// Chess + tenure badges under the name: centered with the name on
// mobile/tablet (UserDetails centers it up to tabletMaxWidth), left on desktop.
export const identityBadgesClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-top: 0.75rem;
  @media (max-width: ${tabletMaxWidth}) {
    justify-content: center;
  }
`;

export const profilePicWrapperClass = css`
  width: 100%;
  @media (max-width: ${tabletMaxWidth}) {
    width: auto;
    grid-column: 2;
    justify-self: center;
  }
`;

export const profilePicClass = css`
  margin: 0 auto;
  display: block;
  --profile-pic-size: min(16rem, 58vw);
  @media (max-width: ${tabletMaxWidth}) {
    --profile-pic-size: min(13rem, 72vw);
  }
`;

// A drawn XP frame reaches past the picture: smaller, with room around it.
export const framedProfilePicClass = css`
  margin: 4rem auto 1.4rem;
  display: block;
  --profile-pic-size: min(13rem, 48vw);
  @media (max-width: ${tabletMaxWidth}) {
    margin: 3.4rem 3.4rem 1.4rem;
    --profile-pic-size: min(11rem, 52vw);
  }
`;

/* ---------- Quick links ---------- */

export const quickLinksClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(6 * var(--px));
  width: 100%;
  align-items: center;
  @media (max-width: ${tabletMaxWidth}) {
    width: auto;
    align-items: flex-end;
    grid-column: 3;
    justify-self: end;
  }
`;

export const quickLinkClass = css`
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: calc(6 * var(--px));
  height: calc(30 * var(--px));
  padding: 0 calc(10 * var(--px));
  margin: 0;
  min-width: 0;
  width: fit-content;
  border-radius: calc(8 * var(--px));
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  font-family: var(
    --tw-font-ui,
    'Inter',
    -apple-system,
    BlinkMacSystemFont,
    Helvetica,
    Arial,
    sans-serif
  );
  font-size: calc(12.5 * var(--px));
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.005em;
  white-space: nowrap;
  text-decoration: none;
  cursor: pointer;
  box-shadow: 0 1px 0 #e2e8f0;
  transition:
    background-color 0.15s var(--tw-ease, ease),
    border-color 0.15s var(--tw-ease, ease),
    color 0.15s var(--tw-ease, ease),
    transform 0.08s var(--tw-ease, ease),
    box-shadow 0.08s var(--tw-ease, ease);
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  svg {
    flex-shrink: 0;
    font-size: calc(13 * var(--px));
    color: var(--quick-link-icon-color, currentColor);
  }
  &:focus-visible {
    outline: none;
    box-shadow:
      0 1px 0 #e2e8f0,
      0 0 0 calc(3 * var(--px)) var(--tw-accent-ring, rgba(65, 140, 235, 0.22));
  }
  @media (hover: hover) and (pointer: fine) {
    &:not(:disabled):hover {
      background: #f8fafc;
      border-color: #cbd5e1;
      color: #0f172a;
    }
  }
  &:not(:disabled):active {
    transform: translateY(1px);
    box-shadow: none;
  }
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
    box-shadow: none;
  }
`;

/* ---------- Action buttons ---------- */

// Layered on top of getTactileActionClass (passed last, so it wins): the
// panel's buttons are 36px (34px on phones) and stretch to fill their row.
export const panelActionClass = css`
  && {
    --tw-action-h: calc(36 * var(--px));
    flex: 1 1 auto;
    min-width: 0;
    @media (max-width: ${tabletMaxWidth}) {
      --tw-action-h: calc(34 * var(--px));
      width: 100%;
      padding: 0 calc(10 * var(--px));
    }
  }
`;

export const panelActionFullWidthClass = css`
  && {
    flex: 1 0 100%;
  }
`;

// "Accept friend request" must fit a half column on a 390px phone: shrink the
// text only, the icon stays the same size as its neighbours'.
export const panelActionLongLabelClass = css`
  && {
    @media (max-width: ${mobileMaxWidth}) {
      font-size: calc(11.5 * var(--px));
      gap: calc(4 * var(--px));
      padding: 0 calc(8 * var(--px));
    }
  }
`;

export const actionCountClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: calc(20 * var(--px));
  height: calc(20 * var(--px));
  padding: 0 calc(6 * var(--px));
  border-radius: 999px;
  background: #f1f5f9;
  color: #475569;
  font-size: calc(11.5 * var(--px));
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
`;

export const ownActionsLayoutClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: calc(8 * var(--px));
  @media (max-width: ${tabletMaxWidth}) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    > :nth-child(3) {
      grid-column: 1 / -1;
    }
  }
`;

export const actionButtonsLayoutClass = css`
  display: flex;
  gap: calc(8 * var(--px));
  flex-wrap: wrap;
  justify-content: center;
  width: 100%;
  max-width: calc(440 * var(--px));
  margin-left: auto;
  margin-right: auto;

  @media (max-width: ${tabletMaxWidth}) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-areas:
      'profile cards'
      'chat friend'
      'message message';
    max-width: 100%;
    /* FriendButton's undo link / note line spans the whole row */
    > span {
      grid-column: 1 / -1;
    }
  }
`;

export const profileButtonClass = css`
  @media (max-width: ${tabletMaxWidth}) {
    grid-area: profile;
  }
`;

export const cardsButtonClass = css`
  @media (max-width: ${tabletMaxWidth}) {
    grid-area: cards;
  }
`;

export const chatButtonClass = css`
  @media (max-width: ${tabletMaxWidth}) {
    grid-area: chat;
  }
`;

export const friendButtonClass = css`
  @media (max-width: ${tabletMaxWidth}) {
    grid-area: friend;
  }
`;

export const messageButtonClass = css`
  @media (max-width: ${tabletMaxWidth}) {
    grid-area: message;
  }
`;

export const actionsContainerClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(12 * var(--px));
`;

export const lastActiveClass = css`
  margin-top: calc(4 * var(--px));
  font-size: calc(13 * var(--px));
  color: #64748b;
  @media (max-width: ${tabletMaxWidth}) {
    text-align: center;
  }
`;
