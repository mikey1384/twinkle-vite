import React, { useMemo, useState } from 'react';
import TitleSelectionModal from './TitleSelectionModal';
import { useKeyContext } from '~/contexts';
import { useUserLevel } from '~/helpers/hooks';
import { holdsStaffRole } from '~/helpers/contentPermissions';
import { css } from '@emotion/css';
import { User } from '~/types';

export default function UserTitle({
  user = {
    id: 0,
    userType: '',
    title: '',
    authLevel: 0,
    username: ''
  },
  onTitleModalShown,
  className,
  style,
  readOnly = false
}: {
  user: User;
  onTitleModalShown?: (shown: boolean) => void;
  style?: React.CSSProperties;
  className?: string;
  readOnly?: boolean;
}) {
  const myId = useKeyContext((v) => v.myState.userId);
  const { level } = useUserLevel(user);
  const [titleSelectionModalShown, setTitleSelectionModalShown] =
    useState(false);
  const appliedUserLevel = level > 1 ? level : 1;
  const isStaff = holdsStaffRole(user);
  const roleTitle = isStaff ? user.userType || '' : '';
  const userTitle = user.title || '';

  const appliedUserTitle = useMemo(() => {
    if (isStaff) return userTitle || roleTitle;
    if (userTitle) {
      return appliedUserLevel > 1
        ? `${userTitle} (lv ${appliedUserLevel})`
        : userTitle;
    }
    return appliedUserLevel > 1 ? `lv ${appliedUserLevel} user` : '';
  }, [appliedUserLevel, isStaff, roleTitle, userTitle]);

  return appliedUserTitle ? (
    <div className={className} style={style}>
      <span
        onClick={readOnly ? undefined : handleTitleSelectionModalShown}
        className={css`
          cursor: ${!readOnly && user.id === myId ? 'pointer' : 'default'};
          &:hover {
            text-decoration: ${!readOnly && user.id === myId ? 'underline' : 'none'};
          }
        `}
      >
        {appliedUserTitle}
      </span>
      {titleSelectionModalShown && (
        <TitleSelectionModal
          currentTitle={userTitle}
          noTitleLabel={roleTitle || `level ${appliedUserLevel}`}
          onHide={() => {
            onTitleModalShown?.(false);
            setTitleSelectionModalShown(false);
          }}
        />
      )}
    </div>
  ) : null;

  function handleTitleSelectionModalShown() {
    if (user.id === myId) {
      setTitleSelectionModalShown(true);
      onTitleModalShown?.(true);
    }
  }
}
