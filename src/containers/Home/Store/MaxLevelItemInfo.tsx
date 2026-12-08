import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '~/components/Icon';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { KARMA_ITEM_EMBLEMS } from './karmaItemEmblems';
import { celebrationBadgeClass } from './celebrationBadge';

const wrapperClass = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
`;

const topRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.8rem 1rem;
`;

const titleGroupClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.9rem;
  min-width: 0;
  flex: 1 1 18rem;
`;

const iconBadgeClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3.6rem;
  height: 3.6rem;
  flex-shrink: 0;
  border-radius: 10px;
  background: #eaf8eb;
  border: 1px solid #bbf7d0;
  color: #16a34a;
  font-size: 1.55rem;
`;

const emblemTileClass = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  flex-shrink: 0;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #cbd5e1;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
  background: #ffffff;
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  @media (max-width: ${mobileMaxWidth}) {
    width: 52px;
    height: 52px;
    border-radius: 10px;
  }
`;

const emblemLevelBadgeClass = css`
  position: absolute;
  right: 3px;
  bottom: 3px;
  padding: 1px 5px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.86);
  color: #ffffff;
  font-size: 10px;
  font-weight: 800;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
`;

const titleClass = css`
  font-size: 1.75rem;
  font-weight: 700;
  line-height: 1.3;
  color: var(--tw-ink, #0f172a);
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.6rem;
  }
`;

const statusPillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.3rem 0.9rem;
  border-radius: 9999px;
  font-size: 1.25rem;
  font-weight: 700;
  white-space: nowrap;
  background: #eaf8eb;
  border: 1px solid #bbf7d0;
  color: #16a34a;
`;

const descriptionClass = css`
  margin: 0;
  font-size: 1.4rem;
  line-height: 1.55;
  color: #475569;
`;

const actionLinkClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  width: fit-content;
  margin-top: 0.25rem;
  padding: 0.65rem 1.25rem;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #0f172a;
  font-size: 1.35rem;
  font-weight: 700;
  text-decoration: none;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
  &:hover {
    background: #f1f5f9;
    border-color: #94a3b8;
    text-decoration: none;
  }
`;

export default function MaxLevelItemInfo({
  icon,
  itemKey,
  levelBadge,
  title,
  description,
  statusLabel,
  actionTo,
  actionLabel,
  celebrationLabel,
  celebrationKey
}: {
  icon: string;
  itemKey?: string;
  levelBadge?: string;
  title: string;
  description: React.ReactNode;
  statusLabel?: string;
  actionTo?: string;
  actionLabel?: string;
  // ItemPanel's upgrade badge, shown in the status slot for a moment
  celebrationLabel?: string;
  celebrationKey?: number;
}) {
  const resolvedStatus =
    statusLabel || (/level\s*\d+/i.test(title) ? 'Max Level' : 'Unlocked');
  const emblemSrc = itemKey ? KARMA_ITEM_EMBLEMS[itemKey] : null;
  return (
    <div className={wrapperClass}>
      <div className={topRowClass}>
        <div className={titleGroupClass}>
          {emblemSrc ? (
            <span data-karma-emblem className={emblemTileClass}>
              <img src={emblemSrc} alt={title} />
              {levelBadge ? (
                <span className={emblemLevelBadgeClass}>{levelBadge}</span>
              ) : null}
            </span>
          ) : (
            <span data-karma-emblem className={iconBadgeClass}>
              <Icon icon={icon} />
            </span>
          )}
          <span className={titleClass}>{title}</span>
        </div>
        {celebrationLabel ? (
          <span
            key={`badge-${celebrationKey}`}
            className={celebrationBadgeClass}
            role="status"
          >
            {celebrationLabel}
          </span>
        ) : (
          <span data-karma-status-pill className={statusPillClass}>
            <Icon icon="check" />
            <span>{resolvedStatus}</span>
          </span>
        )}
      </div>
      {description ? <div className={descriptionClass}>{description}</div> : null}
      {actionTo && actionLabel ? (
        <Link className={actionLinkClass} to={actionTo}>
          <span>{actionLabel}</span>
          <Icon icon="arrow-right" />
        </Link>
      ) : null}
    </div>
  );
}
