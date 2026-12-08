import React, { createContext, useContext } from 'react';
import { createPortal } from 'react-dom';
import { css, cx } from '@emotion/css';

export const modalFooterStyles = `
  width: 100%;
  padding: calc(12 * var(--px)) calc(16 * var(--px));
  border-top: 1px solid var(--tw-line, #e2e8f0);
  background-color: var(--tw-surface, #ffffff);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: calc(8 * var(--px));
  flex-shrink: 0;
  @media (max-width: 640px) {
    padding: calc(12 * var(--px)) calc(14 * var(--px));
    gap: calc(8 * var(--px));
  }
`;

export const modalFooterClass = css(modalFooterStyles);

const slottedFooterClass = css`
  width: 100%;
  padding: calc(12 * var(--px)) calc(16 * var(--px));
  border-top: 1px solid var(--tw-line, #e2e8f0);
  background-color: var(--tw-surface, #ffffff);
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: calc(8 * var(--px));
  flex-shrink: 0;

  > .tw-mf-start {
    display: flex;
    align-items: center;
    gap: calc(6 * var(--px));
    min-width: 0;
    flex-wrap: wrap;
  }

  > .tw-mf-center {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: calc(6 * var(--px));
    min-width: 0;
  }

  > .tw-mf-end {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: calc(8 * var(--px));
    min-width: 0;
    flex-wrap: wrap;
  }

  @media (max-width: 640px) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    row-gap: calc(10 * var(--px));
    column-gap: calc(6 * var(--px));
    padding: calc(12 * var(--px)) calc(14 * var(--px));

    > .tw-mf-start {
      flex: 0 1 auto;
      gap: calc(4 * var(--px));
      flex-wrap: nowrap;
    }

    > .tw-mf-center {
      flex: 0 0 auto;
    }

    > .tw-mf-end {
      flex: 1 0 100%;
      justify-content: stretch;

      > button {
        flex: 1 1 auto;
        min-height: calc(40 * var(--px));
      }
    }
  }
`;

export const ModalFooterContext = createContext<{
  container: HTMLDivElement | null;
  fullscreen: boolean;
} | null>(null);

export interface ModalFooterProps {
  children?: React.ReactNode;
  start?: React.ReactNode;
  center?: React.ReactNode;
  end?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  fullscreen?: boolean;
}

// Forms can keep their action state beside their fields while the parent Modal
// owns the footer's position, outside its scrolling body.
export default function ModalFooter({
  children,
  start,
  center,
  end,
  className,
  style,
  fullscreen = false
}: ModalFooterProps) {
  const host = useContext(ModalFooterContext);
  const isSlotted =
    start !== undefined || center !== undefined || end !== undefined;
  const isFullscreen = host?.fullscreen ?? fullscreen;

  const content = (
    <footer
      className={cx(
        isSlotted ? slottedFooterClass : modalFooterClass,
        className
      )}
      style={{
        borderRadius: isFullscreen
          ? undefined
          : '0 0 var(--tw-radius-lg, 16px) var(--tw-radius-lg, 16px)',
        ...style
      }}
    >
      {isSlotted ? (
        <>
          <div className="tw-mf-start">{start}</div>
          {center !== undefined ? (
            <div className="tw-mf-center">{center}</div>
          ) : (
            <div className="tw-mf-center" />
          )}
          <div className="tw-mf-end">{end}</div>
        </>
      ) : (
        children
      )}
    </footer>
  );
  if (!host) return content;
  return host.container ? createPortal(content, host.container) : null;
}
