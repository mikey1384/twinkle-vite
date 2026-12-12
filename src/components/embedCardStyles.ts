import { Color } from '~/constants/css';

// The frame can live on a link, button, grid or figure. Keep layout and
// interaction semantics with the renderer, and apply the frame only once.
export const embedInset = 'max(1.2rem, 12px)';
export const embedRadius = '10px';
export const embedMediaRadius = '7px';

export const embedFrame = `
  box-sizing: border-box;
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: ${embedRadius};
  background: var(--tw-well, #f8fafc);
  color: var(--tw-ink, #0f172a);
  transition: border-color 160ms ease, box-shadow 160ms ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: var(--tw-accent-border, ${Color.logoBlue(0.34)});
      box-shadow: 0 2px 6px ${Color.black(0.06)};
    }
  }
  &:focus-visible {
    outline: 2px solid var(--tw-focus, ${Color.logoBlue()});
    outline-offset: 2px;
  }
`;

export const embedCard = `
  ${embedFrame}
  padding: ${embedInset};
`;

export const embedMedia = `
  --embed-thumb-fit: contain;
  min-width: 0;
  max-width: 100%;
  border-radius: ${embedMediaRadius};
  background: var(--tw-line, #e2e8f0);
  object-fit: contain;
`;

export const embedTitle = `
  color: var(--tw-ink, #0f172a);
  font-size: max(1.7rem, 17px);
  font-weight: 750;
  line-height: 1.25;
  overflow-wrap: anywhere;
`;

export const embedMeta = `
  color: var(--tw-muted, #64748b);
  font-size: max(1.2rem, 12px);
  font-weight: 600;
  line-height: 1.35;
`;

// ContentPanel stacks roots behind the preceding card's bottom corners.
// Reserve that overlap above the normal inset, including on small screens.
export const embedOverlap = 'calc(-1rem - 1px)';
export const joinedEmbedCard = `
  ${embedCard}
  border-top-left-radius: 0;
  border-top-right-radius: 0;
  padding-top: calc(${embedInset} - (${embedOverlap}));
  background: var(--tw-surface, #fff);
`;

export const embedBuildCopy = `
  .build-mini-card__copy {
    justify-content: center;
  }
  .build-mini-card__title {
    ${embedTitle}
    margin: 0;
  }
  .build-mini-card__owner {
    ${embedMeta}
  }
  .build-mini-card__description {
    margin: 0;
    font-size: max(1.3rem, 13px);
    line-height: 1.3;
  }
`;
