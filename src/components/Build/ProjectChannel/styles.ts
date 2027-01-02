import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import { noBorderInAiFrame } from '~/components/Avatar/AvatarFrame';

// Note: Twinkle's root font-size in src/styles.css is 10px (1rem = 10px).
const RADIUS_BUTTON = '12px';
const RADIUS_CARD = '16px';

export const projectChannelRootClass = css`
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  background: var(--chat-panel-bg, #ffffff);
  color: var(--chat-text, #0f172a);
  font-family: inherit;
`;

export const projectStripContainerClass = css`
  container-type: inline-size;
  flex-shrink: 0;
  width: 100%;
`;

export const projectStripClass = css`
  flex-shrink: 0;
  min-height: 52px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.9rem;
  padding: 0.85rem 1.2rem;
  background-color: var(--chat-side-bg, #f8fafc);
  border-bottom: 1px solid var(--chat-panel-border, var(--ui-border, #e2e8f0));
  flex-wrap: nowrap;
  @container (max-width: 520px) {
    min-height: 48px;
    padding: 0.7rem 1rem;
    gap: 0.65rem;
  }
`;

export const consolidatedChatHeaderStripClass = css`
  border-bottom: 0;
  padding: 0.75rem 1.2rem;
  background: transparent;
  @container (max-width: 520px) {
    padding: 0.6rem 0.9rem;
    gap: 0.55rem;
  }
`;

export const projectStripIdentityClass = css`
  display: flex;
  align-items: center;
  gap: 0.9rem;
  min-width: 0;
  flex: 1 1 auto;
`;

export const projectStripThumbClass = css`
  width: 36px;
  height: 36px;
  border-radius: 10px;
  object-fit: cover;
  flex-shrink: 0;
  background-color: #4f46e5;
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 1.5rem;
  border: 1px solid rgba(15, 23, 42, 0.08);
  @container (max-width: 520px) {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    font-size: 1.35rem;
  }
`;

export const projectStripMetaClass = css`
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
  gap: 0.15rem;
`;

export const projectStripTitleRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-width: 0;
  max-width: 100%;
`;

export const projectStripTitleClass = css`
  font-weight: 800;
  font-size: 1.5rem;
  color: var(--chat-text, #0f172a);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  @container (max-width: 520px) {
    font-size: 1.32rem;
  }
`;

export const versionPillClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.7rem;
  border-radius: 999px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
  font-size: 1.15rem;
  font-weight: 700;
  flex-shrink: 0;
  @container (max-width: 520px) {
    display: none;
  }
`;

export const projectStripSubRowClass = css`
  display: block;
  font-size: 1.2rem;
  color: var(--chat-muted-text, #475569);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  @container (max-width: 520px) {
    display: none;
  }
`;

export const projectStripStudioSubRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  min-width: 0;
  flex: 1 1 auto;
  font-size: 1.35rem;
  font-weight: 800;
  color: #1e293b;
`;

export const projectStripStudioTitleClass = css`
  min-width: 0;
  flex: 0 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const projectStripStudioMemberCountClass = css`
  flex-shrink: 0;
  white-space: nowrap;
  font-size: 1.25rem;
  font-weight: 700;
  color: #64748b;
`;

export const projectStripActionsClass = css`
  display: flex;
  align-items: center;
  gap: 0.7rem;
  flex-shrink: 0;
  flex-wrap: nowrap;
  max-width: 100%;
  @container (max-width: 520px) {
    gap: 0.42rem;
  }
`;

export const desktopOnlyActionClass = css`
  display: inline-flex;
  align-items: center;
  @container (max-width: 520px) {
    display: none !important;
  }
`;

export const settingsLabelClass = css`
  display: inline-flex;
  align-items: center;
  @container (max-width: 760px) {
    display: none !important;
  }
  @media (max-width: 1100px) {
    display: none !important;
  }
`;

export const mobileOverflowWrapClass = css`
  display: none;
  position: relative;
  @container (max-width: 520px) {
    display: inline-flex;
  }
`;

export const unifiedMenuWrapClass = css`
  display: inline-flex;
  position: relative;
`;

export const mobileOnlyActionClass = css`
  display: none;
  @container (max-width: 520px) {
    display: inline-flex;
    align-items: center;
  }
`;

export const mobileOnlyMenuSectionClass = css`
  display: none;
  @container (max-width: 520px) {
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
  }
`;

export const menuDividerClass = css`
  height: 1px;
  background: var(--chat-panel-border, var(--ui-border, #e2e8f0));
  margin: 0.2rem 0;
`;

export const menuNativeItemBtnClass = css`
  display: flex;
  align-items: center;
  gap: 0.85rem;
  width: 100%;
  padding: 0.65rem 0.95rem;
  border-radius: 8px;
  border: 0;
  background: transparent;
  color: var(--chat-text, #1e293b);
  font-size: 1.3rem;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  white-space: nowrap;
  > svg {
    width: 1.5rem;
    flex-shrink: 0;
    text-align: center;
  }
  > span {
    margin-left: 0 !important;
  }
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: var(--chat-side-bg, #f1f5f9);
    }
  }
  @container (max-width: 520px) {
    min-height: 34px;
    padding: 0.45rem 0.78rem;
  }
`;

export const dutyChipClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 999px;
  border: 1px solid #c4b5fd;
  background: #f5f3ff;
  color: #6d28d9;
  font-size: 1.25rem;
  font-weight: 700;
  white-space: nowrap;
`;

// Opus P2-3: Wrap Founder <select> with sparkles icon + custom chevron so it
// matches Member dutyChipClass across Chrome & Safari.
export const dutySelectWrapClass = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  border: 1px solid #c4b5fd;
  background: #f5f3ff;
  color: #6d28d9;
  max-width: 100%;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #ede9fe;
    }
  }
  @container (max-width: 520px) {
    min-height: 34px;
    padding: 0.45rem 0.78rem;
  }
`;

export const dutySelectLeadingIconClass = css`
  position: absolute;
  left: 0.95rem;
  pointer-events: none;
  display: inline-flex;
  align-items: center;
  font-size: 1.2rem;
  color: #6d28d9;
`;

export const dutySelectClass = css`
  appearance: none;
  -webkit-appearance: none;
  border: none;
  background-color: transparent;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 20 20' fill='none'%3E%3Cpath d='M5 7.5L10 12.5L15 7.5' stroke='%236d28d9' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.9rem center;
  color: #6d28d9;
  border-radius: 999px;
  padding: 0.5rem 2.7rem 0.5rem 2.6rem;
  font-size: 1.25rem;
  font-weight: 700;
  cursor: pointer;
  width: auto;
  max-width: 100%;
  outline: none;
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  @container (max-width: 520px) {
    min-height: 34px;
    padding: 0.45rem 0.78rem;
  }
`;

// Opus P1-3 (WCAG AA >= 4.5:1) & P1-4 (Twinkle tactile raised lip)
export const playBtnClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 1.2rem;
  border-radius: ${RADIUS_BUTTON};
  border: 1px solid #166534;
  background: #15803d;
  color: #ffffff;
  font-weight: 700;
  font-size: 1.3rem;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 2px 0 #166534;
  transition: transform 0.08s ease, box-shadow 0.08s ease, background-color 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: #166534;
    }
  }
  &:active:not(:disabled) {
    transform: translateY(1px);
    box-shadow: 0 1px 0 #166534;
  }
  @container (max-width: 520px) {
    padding: 0.45rem 0.78rem;
    font-size: 1.18rem;
  }
`;

export const openStudioBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.55rem 1.15rem;
  border-radius: ${RADIUS_BUTTON};
  border: 1px solid #2563eb;
  background: #eff6ff;
  color: #1d4ed8;
  font-weight: 700;
  font-size: 1.3rem;
  cursor: pointer;
  white-space: nowrap;
  text-decoration: none;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #dbeafe;
    }
  }
  @container (max-width: 520px) {
    min-height: 40px;
    padding: 0.5rem 0.85rem;
    font-size: 1.22rem;
  }
`;

export const subtleBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.52rem 1rem;
  border-radius: ${RADIUS_BUTTON};
  border: 1px solid var(--ui-border, #cbd5e1);
  background: var(--chat-panel-bg, #ffffff);
  color: var(--chat-text, #334155);
  font-weight: 700;
  font-size: 1.25rem;
  cursor: pointer;
  white-space: nowrap;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--chat-side-bg, #f8fafc);
    }
  }
  &[aria-expanded='true'] {
    background: var(--tw-accent-tint, #eaf3fe);
    border-color: var(--tw-accent-border, #bfdbfe);
    color: ${Color.darkerOceanBlue()};
  }
  @container (max-width: 520px) {
    min-height: 34px;
    padding: 0.45rem 0.78rem;
  }
  @media (max-width: 767px), (pointer: coarse) {
    min-height: 44px;
    min-width: 44px;
  }
`;

export const mobileOverflowMenuClass = css`
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 60;
  min-width: 220px;
  background: var(--chat-panel-bg, #ffffff);
  border: 1px solid var(--ui-border, #cbd5e1);
  border-radius: ${RADIUS_CARD};
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.16);
  padding: 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
`;

export const messageListClass = css`
  flex: 1 1 0;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 1.4rem 1.5rem;
  overflow-anchor: none;
  background: var(--chat-panel-bg, #ffffff);
  & > div {
    display: flex;
    flex-direction: column;
    gap: 1.3rem;
  }
  @container (max-width: 520px) {
    padding: 1rem;
    & > div {
      gap: 1.05rem;
    }
  }
`;

export const messageRowClass = css`
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  min-width: 0;
  position: relative;
  &:focus-within .pc-studio-reply-btn {
    opacity: 1;
    pointer-events: auto;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover .pc-studio-reply-btn {
      opacity: 1;
      pointer-events: auto;
    }
  }
`;

export const lumineIndentedRowClass = css`
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  min-width: 0;
  position: relative;
  padding-left: 1.2rem;
  @container (max-width: 520px) {
    padding-left: 0.5rem;
  }
  &:focus-within .pc-studio-reply-btn {
    opacity: 1;
    pointer-events: auto;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover .pc-studio-reply-btn {
      opacity: 1;
      pointer-events: auto;
    }
  }
`;

export const lumineChatAlignedRowClass = css`
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  min-width: 0;
  padding-left: 0;
`;

export const avatarCircleClass = css`
  width: 32px;
  height: 32px;
  border-radius: 999px;
  object-fit: cover;
  flex-shrink: 0;
  background: #e2e8f0;
  color: #334155;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 1.25rem;
`;

export const lumineAvatarClass = css`
  width: 32px;
  height: 32px;
  border-radius: 999px;
  flex-shrink: 0;
  overflow: hidden;
  background: #1c2541;
  border: 1px solid rgba(28, 37, 65, 0.22);
  ${noBorderInAiFrame}
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 6px rgba(28, 37, 65, 0.18);
`;

export const lumineChatAvatarClass = css`
  width: 100%;
  aspect-ratio: 1;
  border-radius: 999px;
  flex-shrink: 0;
  overflow: hidden;
  background: #1c2541;
  border: 1px solid rgba(28, 37, 65, 0.22);
  ${noBorderInAiFrame}
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 6px rgba(28, 37, 65, 0.18);
`;

export const lumineAvatarImgClass = css`
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 18%;
  transform: scale(1.16);
  display: block;
`;

export const messageContentColClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  min-width: 0;
  flex: 1 1 auto;
  position: relative;
`;

export const messageHeaderClass = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  min-width: 0;
  @container (max-width: 520px) {
    row-gap: 0.3rem;
  }
`;

export const messageHeaderWithReplyClass = css`
  padding-right: 3.4rem;
`;

export const authorNameClass = css`
  font-weight: 800;
  font-size: 1.4rem;
  color: var(--chat-text, #0f172a);
`;

export const builderAiTagClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.18rem 0.78rem;
  border-radius: 999px;
  background: #ede9fe;
  border: 1px solid #d8b4fe;
  color: #6d28d9;
  font-size: 1.15rem;
  font-weight: 800;
  flex-shrink: 0;
`;

export const viaCliBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  padding: 0.2rem 0.85rem;
  border-radius: 999px;
  background: #eef2ff;
  border: 1px solid #c7d2fe;
  color: #4338ca;
  font-size: 1.18rem;
  font-weight: 800;
  cursor: pointer;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: background-color 0.12s ease, border-color 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #e0e7ff;
      border-color: #a5b4fc;
    }
  }
`;

export const timestampClass = css`
  font-size: 1.15rem;
  color: var(--chat-muted-text, #64748b);
  flex-shrink: 0;
`;

export const memberBubbleClass = css`
  display: inline-block;
  max-width: 100%;
  padding: 0.92rem 1.35rem;
  border-radius: ${RADIUS_CARD};
  background: var(--chat-side-bg, #f1f5f9);
  color: var(--chat-text, #0f172a);
  font-size: 1.5rem;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
`;

export const lumineCardClass = css`
  padding: 1.15rem 1.45rem;
  border-radius: ${RADIUS_CARD};
  background-color: #f5f8ff;
  border: 1px solid #dbeafe;
  box-shadow: 0 2px 8px rgba(59, 130, 246, 0.07);
  color: var(--chat-text, #0f172a);
  font-size: 1.5rem;
  line-height: 1.54;
  word-break: break-word;
  overflow-wrap: anywhere;
  min-width: 0;
  max-width: 100%;

  @container (max-width: 520px) {
    padding: 0.95rem 1.15rem;
  }

  p + p {
    margin-top: 0.75rem;
  }
  ol,
  ul {
    margin: 0.6rem 0;
    padding-left: 1.9rem;
  }
  li {
    margin: 0.3rem 0;
  }
  li > p {
    margin: 0;
  }
  strong {
    font-weight: 700;
  }
  code {
    font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
    font-size: 0.9em;
    padding: 0.12rem 0.42rem;
    border-radius: 6px;
    background: rgba(37, 99, 235, 0.09);
    color: #1e3a8a;
  }
  pre {
    margin: 0.75rem 0;
    max-width: 100%;
    overflow-x: auto;
    border-radius: 10px;
  }
  pre code {
    padding: 0;
    background: transparent;
    color: inherit;
  }
`;

export const studioTopRightReplyBtnClass = css`
  position: absolute;
  top: 0;
  right: 0;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 8px;
  border: 1px solid var(--tw-line, var(--ui-border, #cbd5e1));
  background: var(--tw-surface, var(--chat-panel-bg, #ffffff));
  color: var(--chat-muted-text, #64748b);
  font-size: 1.25rem;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transition:
    opacity 0.12s ease,
    background-color 0.12s ease,
    border-color 0.12s ease,
    color 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--chat-side-bg, #f1f5f9);
      border-color: var(--tw-accent, #2563eb);
      color: var(--tw-accent, #1d4ed8);
    }
  }
  &:focus-visible {
    opacity: 1;
    pointer-events: auto;
    outline: 2px solid var(--tw-accent, #2563eb);
    outline-offset: 1px;
  }
  @media (max-width: 1024px), (pointer: coarse), (hover: none), (pointer: none) {
    opacity: 1;
    pointer-events: auto;
  }
`;

export const quotedReplyBoxClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.55rem 0.85rem;
  border-radius: 10px;
  border-left: 3px solid var(--tw-accent, #3b82f6);
  background: var(--chat-side-bg, #f8fafc);
  border-top: 1px solid var(--tw-line, var(--ui-border, #e2e8f0));
  border-right: 1px solid var(--tw-line, var(--ui-border, #e2e8f0));
  border-bottom: 1px solid var(--tw-line, var(--ui-border, #e2e8f0));
  max-width: 100%;
  min-width: 0;
`;

export const quotedReplyHeaderClass = css`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1.18rem;
  font-weight: 700;
  color: var(--chat-text, #1e293b);
  min-width: 0;
`;

// Lumine's thin ring reaches 3px past her picture: this keeps it off her name.
export const quotedReplyFrameClass = css`
  margin: 0 3px;
`;

export const quotedReplyAvatarClass = css`
  width: 16px;
  height: 16px;
  border-radius: 999px;
  overflow: hidden;
  flex-shrink: 0;
  background: #1c2541;
  display: inline-flex;
  align-items: center;
  justify-content: center;
`;

export const quotedReplyBodyClass = css`
  font-size: 1.24rem;
  line-height: 1.38;
  color: var(--chat-muted-text, #475569);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
`;

export const studioComposerOuterClass = css`
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--chat-panel-bg, #ffffff);
`;

export const studioReplyBarClass = css`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.7rem 1.2rem;
  background: var(--chat-side-bg, #f8fafc);
  border-top: 1px solid var(--chat-panel-border, var(--ui-border, #e2e8f0));
  min-width: 0;
  @container (max-width: 520px) {
    padding: 0.6rem 0.95rem;
    gap: 0.55rem;
  }
`;

export const studioReplyBarBodyClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
  flex: 1 1 auto;
`;

export const studioReplyBarHeaderClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem;
  min-width: 0;
`;

export const studioReplyBarCueClass = css`
  font-size: 1.22rem;
  font-weight: 700;
  color: var(--tw-accent, #1d4ed8);
  line-height: 1.3;
  min-width: 0;
  word-break: break-word;
`;

export const studioReplyBarPlainCueClass = css`
  font-size: 1.22rem;
  font-weight: 700;
  color: var(--chat-text, #1e293b);
  line-height: 1.3;
  min-width: 0;
  word-break: break-word;
`;

export const studioReplyBarSnippetClass = css`
  font-size: 1.2rem;
  color: var(--chat-muted-text, #64748b);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
`;

export const studioReplyBarCloseBtnClass = css`
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  border: 0;
  background: transparent;
  color: var(--chat-muted-text, #64748b);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: rgba(15, 23, 42, 0.08);
      color: var(--chat-text, #0f172a);
    }
  }
`;

export const projectActionTouchTarget = css`
  @media (max-width: 520px), (pointer: coarse) {
    min-height: 44px;
    min-width: 44px;
  }
`;

export const askLumineBtnClass = css`
  ${projectActionTouchTarget};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 30px;
  padding: 0.35rem 0.9rem;
  border-radius: 10px;
  border: 1px solid var(--tw-accent-border, #bfdbfe);
  background-color: var(--tw-accent-tint, #eaf3fe);
  color: var(--tw-accent-ink, #418ceb);
  font-size: 1.22rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.12s ease, border-color 0.12s ease;
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background-color: var(--tw-accent-tint-hover, #dbeafe);
    }
  }
`;

// Opus P1-2: Container query so both narrow Studio pane (~460px) and mobile
// use full-width primary above a 2-column equal secondary grid.
export const lumineActionRowClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.7rem;
  margin-top: 0.2rem;
  @container (max-width: 520px) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.65rem;
  }
`;

// Opus P1-4: Raised tactile lip matching Twinkle buttons
export const approvePrimaryBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  padding: 0.72rem 1.35rem;
  border-radius: ${RADIUS_BUTTON};
  border: 1px solid #2563b8;
  background: #2563eb;
  color: #ffffff;
  font-weight: 700;
  font-size: 1.32rem;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 2px 0 #2563b8;
  transition: transform 0.08s ease, box-shadow 0.08s ease, background-color 0.12s ease;
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: #1d4ed8;
    }
  }
  &:active:not(:disabled) {
    transform: translateY(1px);
    box-shadow: 0 1px 0 #2563b8;
  }
  @container (max-width: 520px) {
    grid-column: 1 / -1;
    width: 100%;
  }
`;

export const secondaryActionBtnClass = css`
  ${projectActionTouchTarget};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.68rem 1.15rem;
  border-radius: ${RADIUS_BUTTON};
  border: 1px solid var(--ui-border, #cbd5e1);
  background: var(--chat-panel-bg, #ffffff);
  color: var(--chat-text, #1e293b);
  font-weight: 700;
  font-size: 1.28rem;
  cursor: pointer;
  white-space: nowrap;
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: var(--chat-side-bg, #f8fafc);
    }
  }
`;

export const previewActionBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  padding: 0.68rem 1.25rem;
  border-radius: ${RADIUS_BUTTON};
  border: 1px solid #86efac;
  background: #dcfce7;
  color: #166534;
  font-weight: 800;
  font-size: 1.3rem;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 2px 0 #86efac;
  transition: transform 0.08s ease, box-shadow 0.08s ease, background-color 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #bbf7d0;
    }
  }
  &:active {
    transform: translateY(1px);
    box-shadow: 0 1px 0 #86efac;
  }
`;

export const publishedBadgeClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.56rem 1.05rem;
  border-radius: 999px;
  border: 1px solid #6ee7b7;
  background: #ecfdf5;
  color: #047857;
  font-weight: 800;
  font-size: 1.25rem;
  white-space: nowrap;
  line-height: 1.2;
`;

export const openLiveBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.68rem 1.25rem;
  border-radius: ${RADIUS_BUTTON};
  border: 1px solid #047857;
  background: #059669;
  color: #ffffff;
  font-weight: 800;
  font-size: 1.3rem;
  text-decoration: none;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 2px 0 #047857;
  transition: transform 0.08s ease, box-shadow 0.08s ease, background-color 0.12s ease;
  &:visited,
  &:focus {
    color: #ffffff;
    text-decoration: none;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #047857;
      color: #ffffff;
      text-decoration: none;
    }
  }
  &:active {
    transform: translateY(1px);
    box-shadow: 0 1px 0 #047857;
  }
`;

export const diffChipBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.68rem 1.15rem;
  border-radius: ${RADIUS_BUTTON};
  border: 1px solid #c7d2fe;
  background: #eef2ff;
  color: #3730a3;
  font-size: 1.28rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.12s ease, border-color 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #e0e7ff;
      border-color: #a5b4fc;
    }
  }
`;

// Warm, friendly waiting status chip (never harsh solid warning fills)
export const statusChipClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.42rem 1rem;
  border-radius: 999px;
  border: 1px dashed #fcd34d;
  background: #fffbeb;
  color: #92400e;
  font-size: 1.25rem;
  font-weight: 700;
`;

export const voteRowClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.65rem;
`;

export const votePillClass = css`
  ${projectActionTouchTarget};
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.42rem 1rem;
  border-radius: 999px;
  border: 1px solid var(--ui-border, #cbd5e1);
  background: var(--chat-panel-bg, #ffffff);
  color: var(--chat-text, #334155);
  font-size: 1.25rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.12s ease, border-color 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--chat-side-bg, #f8fafc);
    }
  }
  &[data-active='true'] {
    border-color: #60a5fa;
    background: #eff6ff;
    color: #1d4ed8;
  }
`;

export const composerWrapClass = css`
  flex-shrink: 0;
  padding: 1rem 1.4rem;
  border-top: 1px solid var(--chat-panel-border, var(--ui-border, #e2e8f0));
  background: var(--chat-panel-bg, #ffffff);
  display: flex;
  align-items: center;
  gap: 0.8rem;
`;

// Opus P2-2: Ellipsis on narrow screens instead of mid-word clip
export const composerInputClass = css`
  flex: 1 1 auto;
  min-width: 0;
  padding: 0.85rem 1.25rem;
  border-radius: ${RADIUS_BUTTON};
  border: 1px solid var(--ui-border, #cbd5e1);
  background: var(--chat-side-bg, #f8fafc);
  color: var(--chat-text, #0f172a);
  font-size: 1.4rem;
  outline: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  &:focus {
    border-color: #2563eb;
    background: var(--chat-panel-bg, #ffffff);
  }
`;

// Opus P1-4: Raised tactile lip matching Twinkle buttons
export const sendBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.85rem 1.4rem;
  border-radius: ${RADIUS_BUTTON};
  border: 1px solid #2563b8;
  background: #2563eb;
  color: #ffffff;
  font-weight: 700;
  font-size: 1.35rem;
  cursor: pointer;
  flex-shrink: 0;
  box-shadow: 0 2px 0 #2563b8;
  transition: transform 0.08s ease, box-shadow 0.08s ease, background-color 0.12s ease;
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
    box-shadow: none;
  }
  &:active:not(:disabled) {
    transform: translateY(1px);
    box-shadow: 0 1px 0 #2563b8;
  }
`;

export const activationCardClass = css`
  width: 100%;
  box-sizing: border-box;
  padding: 1.5rem;
  border-radius: 10px;
  border: 1px solid var(--ui-border, #e2e8f0);
  background-color: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  min-width: 0;
`;

export const activationHeaderClass = css`
  display: flex;
  align-items: center;
  gap: 1rem;
  min-width: 0;
`;

export const activationAvatarClass = css`
  width: 44px;
  height: 44px;
  border-radius: 50%;
  flex-shrink: 0;
  overflow: hidden;
  background-color: #1c2541;
  border: 1px solid rgba(28, 37, 65, 0.22);
  ${noBorderInAiFrame}
`;

export const activationTitleClass = css`
  font-weight: 800;
  font-size: 1.55rem;
  line-height: 1.25;
  color: #0f172a;
`;

export const activationSubLabelClass = css`
  font-size: 1.25rem;
  font-weight: 700;
  color: #4f46e5;
`;

export const activationBodyClass = css`
  margin: 0;
  color: #334155;
  font-size: 1.4rem;
  line-height: 1.5;
`;

export const activationPrimaryBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  width: 100%;
  box-sizing: border-box;
  min-height: 40px;
  padding: 0.8rem 1.3rem;
  border-radius: 10px;
  border: 1px solid #1d4ed8;
  background-color: #2563eb;
  color: #ffffff;
  font-weight: 800;
  font-size: 1.4rem;
  cursor: pointer;
  box-shadow: 0 2px 0 #1d4ed8;
  transition: transform 0.08s ease, box-shadow 0.08s ease, background-color 0.12s ease;
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background-color: #1d4ed8;
    }
  }
  &:active:not(:disabled) {
    transform: translateY(1px);
    box-shadow: 0 1px 0 #1d4ed8;
  }
  @media (pointer: coarse) {
    min-height: 44px;
  }
`;

export const activationLinkSectionClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding-top: 0.9rem;
  border-top: 1px solid var(--ui-border, #e2e8f0);
  min-width: 0;
`;

export const activationLinkLabelClass = css`
  font-size: 1.3rem;
  font-weight: 700;
  color: #475569;
`;

export const activationSecondaryBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  width: 100%;
  box-sizing: border-box;
  min-height: 38px;
  padding: 0.7rem 1.2rem;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background-color: #f8fafc;
  color: #1e293b;
  font-weight: 700;
  font-size: 1.35rem;
  cursor: pointer;
  box-shadow: 0 2px 0 #cbd5e1;
  transition: transform 0.08s ease, box-shadow 0.08s ease, background-color 0.12s ease;
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background-color: #f1f5f9;
    }
  }
  &:active:not(:disabled) {
    transform: translateY(1px);
    box-shadow: 0 1px 0 #cbd5e1;
  }
  @media (pointer: coarse) {
    min-height: 44px;
  }
`;

export const activationRequestWrapClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
`;

export const activationRequestNoteInputClass = css`
  width: 100%;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  min-height: 38px;
  padding: 0.65rem 1rem;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background-color: #ffffff;
  color: #0f172a;
  font-size: 1.35rem;
  font-weight: 500;
  outline: none;
  &:focus {
    border-color: #2563eb;
  }
  &:focus-visible {
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.25);
  }
  &:disabled {
    opacity: 0.6;
  }
  @media (pointer: coarse) {
    min-height: 44px;
  }
`;

export const activationPendingStatusClass = css`
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  min-width: 0;
  padding: 0.7rem 1rem;
  border-radius: 10px;
  border: 1px solid #bfdbfe;
  background-color: #eff6ff;
  color: #1e40af;
  font-size: 1.35rem;
  font-weight: 700;
  line-height: 1.35;
  > svg {
    flex-shrink: 0;
    margin-top: 0.2em;
  }
  > span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;

export const errorBannerClass = css`
  margin: 0.6rem 1.4rem 0;
  padding: 0.75rem 1.1rem;
  border-radius: ${RADIUS_BUTTON};
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  font-size: 1.28rem;
  font-weight: 700;
`;

export const chatBodyTextOverrideClass = css`
  font-size: 1.6rem;
`;

export const chatMessageWrapperClass = css`
  container-type: inline-size;
  padding: 0.7rem 1.6rem;
  width: 100%;
`;

// The Team Chat of a project nobody else has joined: no frame of its own.
export const emptyTeamChatClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
  padding: 1.4rem;
  font-size: 1.6rem;
  line-height: 1.5;
  h3 {
    margin: 0;
    font-size: 1.8rem;
    font-weight: 700;
  }
  p {
    margin: 0;
    color: var(--chat-muted-text, #64748b);
  }
  summary {
    padding: 12px 0;
    color: #2563eb;
    cursor: pointer;
  }
  ~ div input,
  ~ div button[type='submit'] {
    min-height: 44px;
    font-size: 1.6rem;
  }
`;

export const teamChatNoteClass = css`
  flex-shrink: 0;
  margin: 0;
  padding: 1rem 1.4rem;
  color: var(--chat-muted-text, #64748b);
  font-size: 1.5rem;
  line-height: 1.45;
`;
