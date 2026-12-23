import React, { useMemo } from 'react';
import Link from '~/components/Link';
import StatusInput from './StatusInput';
import StatusEditButtons from './StatusEditButtons';
import useStatusEdit from './useStatusEdit';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import UserTitle from '~/components/Texts/UserTitle';
import ErrorBoundary from '~/components/ErrorBoundary';
import StatusMsg from './StatusMsg';
import Bio from '~/components/Texts/Bio';
import { css } from '@emotion/css';
import { Color, tabletMaxWidth } from '~/constants/css';
import { useContentContext, useProfileContext } from '~/contexts';
import { resolvePaletteColorKey } from '~/theme/resolveColor';
const doesNotHaveBioLabel = ' does not have a bio, yet';

export default function UserDetails({
  noLink,
  isChatEmbed = false,
  identityBadge,
  profile,
  removeStatusMsg,
  small,
  style = {},
  onSetBioEditModalShown,
  unEditable,
  updateStatusMsg,
  userId
}: {
  identityBadge?: React.ReactNode;
  isChatEmbed?: boolean;
  noLink?: boolean;
  onSetBioEditModalShown?: (v: any) => any;
  profile: any;
  removeStatusMsg?: any;
  style?: any;
  unEditable?: boolean;
  updateStatusMsg?: any;
  userId?: number;
  small?: boolean;
}) {
  const onReloadContent = useContentContext((v) => v.actions.onReloadContent);
  const onResetProfile = useProfileContext((v) => v.actions.onResetProfile);
  const statusEdit = useStatusEdit({
    profile,
    readOnly: unEditable,
    userId,
    onSaved: updateStatusMsg,
    onRemoved: removeStatusMsg
  });
  const { editedStatusColor, editedStatusMsg } = statusEdit;
  const { profileFirstRow, profileSecondRow, profileThirdRow } = profile;
  const profileThemeColorKey = resolvePaletteColorKey(profile.profileTheme);
  const statusColor = useMemo(() => {
    return (
      (!unEditable && userId === profile.id
        ? editedStatusColor || profile.statusColor
        : profile.statusColor) || 'logoBlue'
    );
  }, [editedStatusColor, profile.id, profile.statusColor, userId, unEditable]);
  const noProfile = useMemo(
    () => !profileFirstRow && !profileSecondRow && !profileThirdRow,
    [profileFirstRow, profileSecondRow, profileThirdRow]
  );
  const displayedStatusMsg = useMemo(
    () =>
      !unEditable && userId === profile.id && editedStatusMsg
        ? editedStatusMsg
        : profile.statusMsg,
    [editedStatusMsg, profile.id, profile.statusMsg, userId, unEditable]
  );
  return (
    <ErrorBoundary
      componentPath="UserDetails/index"
      style={{
        display: 'flex',
        flexDirection: 'column',
        ...style
      }}
    >
      <div
        className={css`
          width: 100%;
          @media (max-width: ${tabletMaxWidth}) {
            text-align: center;
          }
        `}
      >
        <Link
          to={noLink ? '' : `/users/${profile.username}`}
          onClick={handleReloadProfile}
          style={{
            width: 'auto',
            fontSize: isChatEmbed ? '20px' : small ? '3rem' : '3.5rem',
            fontWeight: 'bold',
            color: Color.darkerGray(),
            whiteSpace: isChatEmbed ? 'normal' : 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            lineHeight: 1.3,
            textDecoration: 'none'
          }}
          className={
            noLink
              ? ''
              : css`
                  @media (hover: hover) and (pointer: fine) {
                    transition: color 0.2s;
                    &:hover {
                      color: ${Color[profileThemeColorKey]()}!important;
                    }
                  }
                `
          }
        >
          {profile.username}
        </Link>
        <div
          style={{
            fontSize: isChatEmbed ? '13px' : small ? '1.3rem' : '1.5rem'
          }}
        >
          <UserTitle
            readOnly={unEditable}
            user={profile}
            className={`unselectable ${css`
              font-size: ${small ? '1.3rem' : '1.5rem'};
              font-weight: bold;
              display: inline;
              margin-right: 0.7rem;
              color: ${Color.darkGray()};
              font-size: ${isChatEmbed ? '13px' : '1.5rem'};
            `}`}
          />
          <span
            className={css`
              color: ${isChatEmbed ? '#64748b' : Color.gray()};
            `}
          >
            {profile.realName}
          </span>
        </div>
        {identityBadge}
      </div>
      {userId === profile.id && !unEditable && (
        <StatusInput {...statusEdit.inputProps} statusColor={statusColor} />
      )}
      {(profile.statusMsg || displayedStatusMsg) && (
        <StatusMsg
          contrastSafe={isChatEmbed}
          style={isChatEmbed ? { fontSize: 'calc(14 * var(--px))', lineHeight: 1.5, padding: '10px', borderRadius: 8, boxShadow: 'none' } : undefined}
          statusColor={statusColor}
          showApps={!isChatEmbed && !small}
          statusMsg={displayedStatusMsg}
          // the status belongs to the profile being shown (userId is the viewer)
          userId={profile.id || 0}
        />
      )}
      {profile.statusMsg &&
        !editedStatusMsg &&
        userId === profile.id &&
        !unEditable && (
          <StatusEditButtons
            editLabel="Change"
            onEdit={statusEdit.onEdit}
            onRemove={statusEdit.onRemove}
            style={{ marginTop: '0.8rem' }}
          />
        )}
      {!noProfile && (
        <Bio
          style={isChatEmbed ? { fontSize: 'calc(14 * var(--px))', paddingLeft: 0, marginTop: '12px' } : undefined}
          small={small}
          userId={profile.id}
          firstRow={profileFirstRow}
          secondRow={profileSecondRow}
          thirdRow={profileThirdRow}
        />
      )}
      {noProfile &&
        (userId === profile.id && !unEditable ? (
          <div
            style={{
              padding: '2rem 1rem 1.5rem 1rem',
              display: 'flex',
              justifyContent: 'center'
            }}
          >
            <Button
              variant="soft"
              size="lg"
              tone="raised"
              color={profileThemeColorKey}
              onClick={() => onSetBioEditModalShown?.(true)}
              style={{ fontWeight: 700 }}
            >
              <Icon icon="user-edit" />
              <span style={{ marginLeft: '0.6rem' }}>Introduce yourself!</span>
            </Button>
          </div>
        ) : (
          <div
            className={css`
              height: 6rem;
              display: flex;
              align-items: center;
              justify-content: flex-start;
              @media (max-width: ${tabletMaxWidth}) {
                justify-content: center;
              }
            `}
          >
            <span>
              {profile.username}
              {doesNotHaveBioLabel}
            </span>
          </div>
        ))}
    </ErrorBoundary>
  );

  function handleReloadProfile() {
    onReloadContent({
      contentId: profile.id,
      contentType: 'user'
    });
    onResetProfile(profile.username);
  }
}
