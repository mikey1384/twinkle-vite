import React from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { tabletMaxWidth } from '~/constants/css';
import TactileActionButton from './TactileActionButton';

const responsiveClass = css`
  @media (max-width: ${tabletMaxWidth}) {
    && .tw-action-label--responsive {
      display: none;
    }
    &&[data-icon-only] {
      width: var(--tw-action-h);
      padding: 0;
    }
  }
`;

export default function ReplyActionButton({
  count = 0,
  label = count > 1 ? 'Replies' : 'Reply',
  loading = false,
  disabled,
  onClick,
  dataFeedCardInteractive
}: {
  count?: number;
  label?: string;
  loading?: boolean;
  disabled?: boolean;
  onClick: React.MouseEventHandler<HTMLButtonElement>;
  dataFeedCardInteractive?: boolean;
}) {
  return (
    <TactileActionButton
      className={responsiveClass}
      data-icon-only={count > 0 ? undefined : true}
      data-feed-card-interactive={dataFeedCardInteractive || undefined}
      aria-label={count > 0 ? `${label}, ${count}` : label}
      title={label}
      loading={loading}
      disabled={disabled}
      onClick={onClick}
    >
      {!loading && <Icon icon="comment-alt" />}
      <span className="tw-action-label--responsive">{label}</span>
      {count > 0 && <span className="tw-action-count">{count}</span>}
    </TactileActionButton>
  );
}
