import React, { useMemo } from 'react';
import Icon from '~/components/Icon';
import ErrorBoundary from '~/components/ErrorBoundary';
import { Link } from 'react-router-dom';
import { canonicalUnreadBadgeIsShown } from '~/helpers/chatUnreadProjection';
import { css, cx } from '@emotion/css';
import { Color } from '~/constants/css';
import { chatSubnavRowClass } from '../../containers';
import { contextRowClass } from '../styles';
import { formatBranchSubchannelSubtitle } from './subchannelDisplayHelpers';

const branchLabelStackClass = css`
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 0.1rem;
  &&.chat-context-label {
    display: flex;
    flex-direction: column;
  }
`;

const branchPrimaryLabelClass = css`
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const branchSubtitleClass = css`
  display: block;
  min-width: 0;
  font-size: 1.05rem;
  font-weight: 500;
  color: ${Color.darkerGray()};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const archivedBranchRowClass = css`
  color: var(--tw-body, #334155);
  font-weight: 500;
  > svg {
    color: ${Color.darkerGray()};
  }
`;

export default function Subchannel({
  chatUnreadColor,
  currentPathId,
  selectedChannelId,
  subchannel,
  subchannelPath = '',
  viewerUserId = 0,
  onUpdateLastSubchannelPath
}: {
  chatUnreadColor: string;
  currentPathId: string | number;
  selectedChannelId: number;
  subchannel: any;
  subchannelPath?: string;
  viewerUserId?: number;
  onUpdateLastSubchannelPath: ({
    channelId,
    path
  }: {
    channelId: number;
    path: string;
  }) => void;
}) {
  const subchannelSelected = useMemo(
    () => subchannelPath === subchannel.path,
    [subchannel.path, subchannelPath]
  );

  const numUnreads = useMemo(() => subchannel?.numUnreads || 0, [subchannel]);
  // An active subchannel is the scope being read, so its badge is not useful as
  // a navigation cue. The canonical count remains untouched until the writer
  // confirms the read acknowledgement.
  const badgeShown =
    !subchannelSelected && canonicalUnreadBadgeIsShown(numUnreads);

  const branchSubtitle = useMemo(
    () =>
      formatBranchSubchannelSubtitle({
        branchMeta: subchannel?.branchSubchannel,
        viewerUserId
      }),
    [subchannel?.branchSubchannel, viewerUserId]
  );

  const isArchivedBranch = subchannel?.branchSubchannel?.status === 'archived';
  const resolvedIcon =
    subchannel?.icon || (subchannel?.branchSubchannel ? 'code-branch' : 'comments');

  return (
    <ErrorBoundary componentPath="Chat/LeftMenu/Subchannels/Subchannel">
      <Link
        key={subchannel.id}
        title={
          branchSubtitle
            ? `${subchannel.label} · ${branchSubtitle}`
            : subchannel.label
        }
        className={cx(
          chatSubnavRowClass,
          contextRowClass,
          isArchivedBranch && archivedBranchRowClass,
          subchannelSelected && 'active'
        )}
        aria-current={subchannelSelected ? 'page' : undefined}
        to={`/chat/${currentPathId}/${subchannel.path}`}
        onClick={() =>
          onUpdateLastSubchannelPath({
            channelId: selectedChannelId,
            path: subchannel.path
          })
        }
      >
          <Icon icon={resolvedIcon} />
            <span
              className={cx('chat-context-label', branchSubtitle && branchLabelStackClass)}
              data-stack={branchSubtitle ? 'true' : undefined}
            >
              <span className={branchSubtitle ? branchPrimaryLabelClass : undefined}>
                {subchannel.label}
              </span>
              {branchSubtitle ? (
                <span className={branchSubtitleClass}>{branchSubtitle}</span>
              ) : null}
            </span>
            {badgeShown && (
              <div
                role="img"
                aria-label="Unread messages"
                style={{
                  background: chatUnreadColor,
                  display: 'flex',
                  color: '#fff',
                  fontWeight: 'bold',
                  minWidth: '1.1rem',
                  flexShrink: 0,
                  height: '1.1rem',
                  borderRadius: '50%',
                  lineHeight: 1,
                  justifyContent: 'center',
                  alignItems: 'center'
                }}
              />
            )}
      </Link>
    </ErrorBoundary>
  );
}
