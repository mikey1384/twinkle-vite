import React, { useState } from 'react';
import { css, cx } from '@emotion/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import { SITE_NAME } from '~/constants/siteBrand';
import LumineCliSetupModal from './SetupModal';

// Shared BYO AI highlight card shown wherever members meet AI Energy limits:
// members with Claude, ChatGPT, Cursor, VS Code, or Gemini can connect in 1
// click (no terminal — works on iPad, Chromebook, and web) or build locally
// with lumine-cli using $0 Twinkle AI Energy.
export default function LumineCliHighlight({
  buildId,
  compact = false,
  onNavigateAway,
  className,
  style
}: {
  buildId?: number | null;
  compact?: boolean;
  onNavigateAway?: () => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [setupShown, setSetupShown] = useState(false);

  return (
    <>
      <section
        className={cx(containerClass, className)}
        style={style}
        aria-label="Build free with your own AI"
        data-testid="lumine-cli-highlight"
      >
        <div className={cx(cardClass, compact && compactCardClass)}>
          <div className={iconTileClass} aria-hidden="true">
            <Icon icon="link" />
          </div>
          <div className={textClass}>
            <div className={titleRowClass}>
              <h3 className={titleClass}>Build as long as you want, free</h3>
              <span className={freeTagClass}>$0 AI Energy</span>
            </div>
            {compact ? (
              <p className={bodyClass}>
                Use Claude, ChatGPT, Cursor, or VS Code in 1 click (no terminal)
                or build locally with{' '}
                <code className={inlineCodeClass}>lumine-cli</code>.
              </p>
            ) : (
              <p className={bodyClass}>
                Already pay for Claude, ChatGPT, Cursor, or Gemini? Connect in 1
                click (no terminal — works on iPad, Chromebook, and web) or
                build locally with{' '}
                <code className={inlineCodeClass}>lumine-cli</code> — using $0{' '}
                {SITE_NAME} AI Energy.
              </p>
            )}
          </div>
          <div className={cx(actionClass, compact && compactActionClass)}>
            <Button
              color="logoBlue"
              variant="soft"
              tone="flat"
              size="sm"
              uppercase={false}
              onClick={() => setSetupShown(true)}
            >
              <span>{compact ? 'Connect AI' : 'Connect your AI'}</span>
              <Icon icon="arrow-right" />
            </Button>
          </div>
        </div>
      </section>
      {setupShown ? (
        <LumineCliSetupModal
          buildId={buildId}
          onHide={() => setSetupShown(false)}
          onNavigateAway={onNavigateAway}
        />
      ) : null}
    </>
  );
}

const containerClass = css`
  width: 100%;
  container-type: inline-size;
`;

const cardClass = css`
  width: 100%;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.9rem 1rem;
  padding: 1.05rem 1.2rem;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #ffffff;
  color: #0f172a;
  text-align: left;

  @container (max-width: 560px) {
    grid-template-columns: auto minmax(0, 1fr);
    padding: 0.95rem 1rem;
  }
`;

const iconTileClass = css`
  width: 2.9rem;
  height: 2.9rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: start;
  border: 1px solid #d4e4fb;
  border-radius: 10px;
  background: #eaf3fe;
  color: ${Color.logoBlue()};
  font-size: 1.25rem;
`;

const textClass = css`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
`;

const titleRowClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.6rem;
`;

const titleClass = css`
  margin: 0;
  color: #0f172a;
  font-size: 1.35rem;
  font-weight: 800;
  line-height: 1.3;
`;

const freeTagClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.1rem 0.55rem;
  border: 1px solid #b7e6b9;
  border-radius: 6px;
  background: #eaf8eb;
  color: #1d7a20;
  font-size: 1.05rem;
  font-weight: 800;
  white-space: nowrap;
`;

const bodyClass = css`
  margin: 0;
  color: #475569;
  font-size: 1.2rem;
  line-height: 1.5;
`;

const inlineCodeClass = css`
  padding: 0.05rem 0.3rem;
  border: 1px solid #e2e8f0;
  border-radius: 4px;
  background: #f5f7fa;
  color: #0f172a;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.92em;
  white-space: nowrap;
`;

const actionClass = css`
  display: flex;
  justify-content: flex-end;

  @container (max-width: 560px) {
    grid-column: 1 / -1;
    justify-content: stretch;
    > button {
      width: 100%;
    }
  }
`;

// Compact: icon, short text and button side by side down to ~340px wide;
// only then does the button drop under the text.
const compactCardClass = css`
  padding: 0.7rem 0.85rem;
  gap: 0.6rem 0.75rem;

  @container (max-width: 560px) {
    grid-template-columns: auto minmax(0, 1fr) auto;
    padding: 0.7rem 0.85rem;
  }

  @container (max-width: 340px) {
    grid-template-columns: auto minmax(0, 1fr);
  }
`;

const compactActionClass = css`
  @container (max-width: 560px) {
    grid-column: auto;
    justify-content: flex-end;
    > button {
      width: auto;
    }
  }

  @container (max-width: 340px) {
    grid-column: 1 / -1;
    > button {
      width: 100%;
    }
  }
`;
