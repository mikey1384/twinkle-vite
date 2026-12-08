import { css } from '@emotion/css';

export const chatFormClass = css`
  width: 100%;
  min-width: 0;
  height: max-content;
  color: var(--tw-ink-2, #1e293b);
  font-family: var(--tw-font-ui);
  font-size: calc(14 * var(--px));
  line-height: 1.5;
  > header { position: sticky; top: 0; z-index: 1; padding: 20px 68px 12px 20px; background: var(--tw-surface, #ffffff); }
  h2 { margin: 0; font-size: calc(20 * var(--px)); line-height: 1.3; font-weight: 700; color: var(--tw-ink, #0f172a); }
  .description { margin: 6px 0 0; color: var(--tw-muted, #64748b); font-size: calc(14 * var(--px)); }
  > main { display: flex; flex-direction: column; gap: 20px; padding: 8px 20px 24px; }
  label, .field-title { display: block; margin: 0 0 6px; font-size: calc(14 * var(--px)); font-weight: 600; color: var(--tw-ink-2, #1e293b); }
  input[type='text'], input[type='search'] { width: 100%; min-width: 0; min-height: 44px; padding: 10px 12px; border: 1px solid var(--tw-line-strong, #cbd5e1); border-radius: var(--tw-radius-md, 12px); background: var(--tw-surface, #ffffff); color: var(--tw-ink, #0f172a); font: inherit; font-size: calc(15 * var(--px)); line-height: 1.5; transition: border-color 0.15s var(--tw-ease), box-shadow 0.15s var(--tw-ease); }
  input::placeholder { color: var(--tw-faint, #94a3b8); opacity: 1; }
  input:focus-visible, button:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--tw-accent-ring); }
  input[type='text']:focus-visible, input[type='search']:focus-visible {
    border-color: var(--tw-accent, #418ceb);
    box-shadow: 0 0 0 3px var(--tw-accent-ring);
    outline: none;
  }
  @media (forced-colors: active) {
    input[type='text']:focus-visible, input[type='search']:focus-visible {
      outline: 2px solid Highlight;
      outline-offset: 2px;
    }
  }
  .field-hint { margin: 6px 0 0; color: var(--tw-muted, #64748b); font-size: calc(13 * var(--px)); }
  .error { margin: 0; padding: 12px; color: var(--tw-danger-ink, #b91c1c); background: var(--tw-danger-tint, #fef2f2); border: 1px solid var(--tw-danger-border, #fecaca); border-radius: var(--tw-radius-sm, 10px); overflow-wrap: anywhere; scroll-margin-block: 120px 84px; }
  input, main button { scroll-margin-block: 120px 84px; }
  .setting { padding: 14px 0 0; border-top: 1px solid var(--tw-line, #e2e8f0); }
  .setting label { display: flex; align-items: center; gap: 12px; min-height: 44px; margin: 0; cursor: pointer; }
  .setting input { appearance: none; position: relative; width: 48px; height: 28px; margin: 0; border: 1px solid var(--tw-line-strong, #cbd5e1); border-radius: 20px; flex-shrink: 0; background: var(--tw-well-hover, #f1f5f9); cursor: pointer; transition: background-color 0.15s var(--tw-ease), border-color 0.15s var(--tw-ease); }
  .setting input::before { content: ''; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: white; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25); transition: transform 0.15s var(--tw-ease); }
  .setting input:checked { background: var(--tw-accent, #418ceb); border-color: var(--tw-accent, #418ceb); }
  .setting input:checked::before { transform: translateX(20px); }
  .choice-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .choice { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; min-height: 150px; padding: 18px; border: 1px solid var(--tw-line, #e2e8f0); border-radius: var(--tw-radius-md, 12px); background: var(--tw-well, #f8fafc); color: var(--tw-ink-2, #1e293b); text-align: left; font: inherit; cursor: pointer; transition: background-color 0.15s var(--tw-ease), border-color 0.15s var(--tw-ease); }
  .choice > svg { font-size: calc(26 * var(--px)); color: var(--tw-accent, #418ceb); }
  .choice strong { font-size: calc(16 * var(--px)); color: var(--tw-ink, #0f172a); }
  .choice span { color: var(--tw-muted, #64748b); font-size: calc(14 * var(--px)); }
  .choice:hover { background: var(--tw-accent-tint, #eaf3fe); border-color: var(--tw-accent-border, #bfdbfe); }
  @media (max-width: 480px) {
    > header { padding: 16px 64px 10px 16px; }
    > main { padding: 8px 16px 20px; }
    .choice-grid { grid-template-columns: minmax(0, 1fr); }
    .choice { min-height: 120px; }
  }
`;

export const chatFormModalClass = css`
  button[aria-label='Close modal'] {
    top: 8px;
    right: 8px;
    width: 44px;
    height: 44px;
    border: 0;
    background: transparent;
    color: #334155;
    border-radius: 6px;
    font-size: calc(16 * var(--px));
    z-index: 3;
  }
`;

export const chatFormActionStyle = {
  minHeight: 44,
  minWidth: 44,
  padding: '10px 16px',
  borderRadius: 10,
  fontSize: 14,
  color: '#253247'
};
