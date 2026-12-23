import React from 'react';
import { cx } from '@emotion/css';
import Icon from '~/components/Icon';
import MemberActions from '~/components/MemberActions';
import TactileActionButton from '~/components/ContentActions/TactileActionButton';
import { timeSince } from '~/helpers/timeStampHelpers';
import MessagesButton from './MessagesButton';
import {
  actionButtonsLayoutClass,
  actionsContainerClass,
  cardsButtonClass,
  cardsLabel,
  changePicLabel,
  chatButtonClass,
  chatLabel,
  editBioLabel,
  friendButtonClass,
  lastActiveClass,
  lastOnlineLabel,
  messageButtonClass,
  ownActionsLayoutClass,
  panelActionClass,
  panelActionFullWidthClass,
  panelActionLongLabelClass,
  profileButtonClass,
  profileLabel
} from './styles';

export default function ActionButtons({
  banned,
  canEdit,
  commentsShown,
  expandable,
  isOnline,
  lastActive,
  loadingComments,
  noBio,
  numMessages,
  onMessagesButtonClick,
  onOpenBioEditModal,
  onOpenCards,
  onOpenProfile,
  onOpenProfilePicModal,
  profileId,
  profilePicUrl,
  profileUsername,
  userId
}: {
  banned?: any;
  canEdit: boolean;
  commentsShown: boolean;
  expandable?: boolean;
  isOnline: boolean;
  lastActive?: any;
  loadingComments: boolean;
  noBio: boolean;
  numMessages: number;
  onMessagesButtonClick: () => void;
  onOpenBioEditModal: () => void;
  onOpenCards: () => void;
  onOpenProfile: () => void;
  onOpenProfilePicModal: () => void;
  profileId: number;
  profilePicUrl?: string;
  profileUsername: string;
  userId: number;
}) {
  return (
    <>
      {canEdit ? (
        <div className={actionsContainerClass}>
          <div className={ownActionsLayoutClass}>
            <TactileActionButton
              onClick={onOpenProfilePicModal}
              className={panelActionClass}
            >
              <Icon icon="camera" />
              <span>{changePicLabel}</span>
            </TactileActionButton>
            <TactileActionButton
              onClick={handleEditBioClick}
              className={panelActionClass}
            >
              <Icon icon="pencil-alt" />
              <span>{editBioLabel}</span>
            </TactileActionButton>
            <MessagesButton
              commentsShown={commentsShown}
              loading={loadingComments}
              profileId={profileId}
              myId={userId}
              onMessagesButtonClick={onMessagesButtonClick}
              numMessages={numMessages}
              className={cx(panelActionClass, panelActionFullWidthClass)}
            />
          </div>
        </div>
      ) : null}
      {expandable && userId !== profileId ? (
        <div
          className={actionButtonsLayoutClass}
          style={{ marginTop: noBio ? '1rem' : 0 }}
        >
          <TactileActionButton
            className={cx(panelActionClass, profileButtonClass)}
            disabled={!profileUsername}
            onClick={onOpenProfile}
          >
            <Icon icon="user" />
            <span>{profileLabel}</span>
          </TactileActionButton>
          <TactileActionButton
            className={cx(panelActionClass, cardsButtonClass)}
            disabled={!profileUsername}
            onClick={onOpenCards}
          >
            <Icon icon="cards-blank" />
            <span>{cardsLabel}</span>
          </TactileActionButton>
          <MemberActions
            buttonClassName={panelActionClass}
            componentPath="ProfilePanel/index"
            friendClassName={(state) =>
              cx(
                friendButtonClass,
                state === 'incoming' && panelActionLongLabelClass
              )
            }
            member={{
              id: profileId,
              username: profileUsername,
              profilePicUrl
            }}
            messageClassName={chatButtonClass}
            messageLabel={chatLabel}
            preselectChannel
          />
          <MessagesButton
            className={cx(
              panelActionClass,
              panelActionFullWidthClass,
              messageButtonClass
            )}
            commentsShown={commentsShown}
            loading={loadingComments}
            profileId={profileId}
            myId={userId}
            onMessagesButtonClick={onMessagesButtonClick}
            numMessages={numMessages}
          />
        </div>
      ) : null}
      {lastActive && !isOnline && profileId !== userId ? (
        <div className={lastActiveClass}>
          <p>
            {lastOnlineLabel} {timeSince(lastActive)}
          </p>
        </div>
      ) : null}
    </>
  );

  function handleEditBioClick() {
    if (banned?.posting) {
      return;
    }
    onOpenBioEditModal();
  }
}
