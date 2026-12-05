import React from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import { homePanelClass } from '~/theme/homePanels';
import { useHomePanelVars } from '~/theme/hooks/useHomePanelVars';
import { Color } from '~/constants/css';

// Settings > Connected AI apps: the always-there way to the Connected AI
// Apps page (/mcp/connections), where a member sees every AI app (Claude,
// ChatGPT, Cursor...) they allowed into their Twinkle account, what each may
// do, and disconnects any of them. Shown even with none connected, so the
// page is easy to find before and after connecting one.
export default function ConnectedAiAppsItem() {
  const navigate = useNavigate();
  const { panelVars } = useHomePanelVars(0.08, { neutralSurface: true });

  return (
    <div
      className={homePanelClass}
      data-scroll-anchor-id="home-settings:connected-ai-apps"
      style={
        {
          ...panelVars,
          ['--home-panel-border' as const]: 'var(--ui-border)',
          ['--home-panel-color' as const]: Color.darkerGray(),
          ['--home-panel-gap' as const]: '1.4rem',
          ['--home-panel-padding' as const]: '2.2rem 2.4rem',
          ['--home-panel-mobile-padding' as const]: '1.8rem 1.6rem',
          ['--home-panel-card-border' as const]: 'var(--ui-border)'
        } as React.CSSProperties
      }
    >
      <h2 className={titleClass}>Connected AI apps</h2>
      <p className={descriptionClass}>
        See which AI apps (like Claude or ChatGPT) you let into your Twinkle
        account, what each one can do, and disconnect any of them.
      </p>
      <button
        type="button"
        className={manageButtonClass}
        onClick={() => navigate('/mcp/connections')}
      >
        <Icon icon="link" />
        <span>Manage connected AI apps</span>
      </button>
    </div>
  );
}

const titleClass = css`
  margin: 0;
  font-size: 2.1rem;
  font-weight: 700;
  color: ${Color.darkerGray()};
`;

const descriptionClass = css`
  margin: 0;
  color: ${Color.darkGray()};
  font-size: 1.5rem;
  line-height: 1.5;
`;

const manageButtonClass = css`
  appearance: none;
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  min-height: 44px;
  max-width: 100%;
  padding: 0.6rem 1.6rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: #fff;
  color: #1e293b;
  font: inherit;
  font-size: 1.4rem;
  font-weight: 700;
  cursor: pointer;
  touch-action: manipulation;
  &:hover {
    background: #f1f5f9;
  }
  &:focus-visible {
    outline: 2px solid #334155;
    outline-offset: 1px;
  }
`;
