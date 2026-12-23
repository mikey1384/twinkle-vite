import React from 'react';
import { css, cx } from '@emotion/css';
import { Link } from 'react-router-dom';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import { saveScrollAnchorForElement } from '~/helpers/hooks/useScrollAnchorRestoration';
import { isPlainClick } from '~/helpers/plainClick';
import { newsprintClass } from '~/containers/Newspaper/Newsprint';
import { formatShortUtcDateKey } from '~/containers/Newspaper/helpers';

const featureClass = css`
  display: flex;
  align-items: center;
  gap: 1rem;
  margin: 0.65rem 0;
  padding: 0.65rem 1.1rem;
  box-shadow: none;
  line-height: 1.1;
  text-decoration: none;

  &.compact {
    margin-bottom: 0;
    @media (max-width: ${mobileMaxWidth}) {
      margin-inline: 1rem;
    }
  }

  &:hover,
  &:focus-visible {
    border-color: var(--paper-red);
    text-decoration: none;
  }

  & > svg {
    color: var(--paper-red);
    flex: none;
    font-size: 1.3rem;
  }

  & > svg:first-child {
    font-size: 2.3rem;
  }

  & > span {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    gap: 0.35rem 1rem;
    align-items: center;
    justify-content: space-between;
    min-width: 0;
  }

  & strong {
    color: var(--paper-ink);
    font: bold max(16px, 1.85rem) / 1.05 var(--paper-serif);
    letter-spacing: -0.025em;
  }

  & small {
    display: block;
    margin-bottom: 0.2rem;
    color: var(--paper-red);
    font: 800 max(10px, 1rem) / 1.1 var(--tw-font-body, 'Inter', sans-serif);
    text-transform: uppercase;
    letter-spacing: 0.1em;
  }

  & time {
    color: var(--paper-muted);
    font: bold max(12px, 1.35rem) / 1.2 var(--paper-serif);
    white-space: nowrap;
  }
`;

export default function NewspaperFeature({
  compact,
  feature: { dateKey, dayIndex, eventKey, revisionNumber }
}: {
  compact?: boolean;
  feature: {
    dateKey: string;
    dayIndex: number;
    eventKey: string;
    revisionNumber: number;
  };
}) {
  const params = new URLSearchParams({
    revision: String(revisionNumber),
    page: 'front',
    story: eventKey
  });
  return (
    <Link
      className={cx(newsprintClass, featureClass, compact && 'compact')}
      to={`/newspaper/${dayIndex}?${params}`}
      onClick={(event) => {
        event.stopPropagation();
        if (isPlainClick(event)) {
          saveScrollAnchorForElement(event.currentTarget);
        }
      }}
    >
      <Icon icon="newspaper" />
      <span>
        <strong>
          <small>Featured in</small>
          Twinkle Newspaper
        </strong>
        <time dateTime={dateKey}>{formatShortUtcDateKey(dateKey)}</time>
      </span>
      <Icon icon="arrow-right" />
    </Link>
  );
}
