import React from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';

const rowClass = css`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 44px;
  padding: 0 1rem 0.5rem;
  border-bottom: 1px solid var(--ui-border);
`;

const tabsClass = css`
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
`;

const toolbarClass = css`
  flex: 1;
  min-width: 0;
  && > div > div > div > div {
    max-height: none;
    min-height: 0;
    padding: 0;
    border: 0;
  }
`;

const seeAppClass = css`
  flex-shrink: 0;
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 36px;
  padding: 0 1rem;
  border: 1px solid var(--ui-border);
  border-radius: 999px;
  background: #fff;
  color: #1d4ed8;
  font: inherit;
  font-size: max(1.2rem, 12px);
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  &:focus-visible {
    outline: 2px solid #75a3f6;
    outline-offset: 2px;
  }
`;

// The top of the phone sheet: where you are, and the way back to the app.
export default function SheetTabs({
  children,
  toolbar,
  onSeeApp
}: {
  children?: React.ReactNode;
  /** Settings, when a sideways phone has room beside the tabs, not below. */
  toolbar?: React.ReactNode;
  onSeeApp: () => void;
}) {
  return (
    <div className={rowClass}>
      {children ? <div className={tabsClass}>{children}</div> : null}
      {toolbar ? <div className={toolbarClass}>{toolbar}</div> : null}
      <button type="button" className={seeAppClass} onClick={onSeeApp}>
        <Icon icon="eye" /> See app
      </button>
    </div>
  );
}
