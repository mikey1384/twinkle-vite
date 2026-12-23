import React, { useEffect, useMemo, useRef, useState } from 'react';
import SectionPanel from '~/components/SectionPanel';
import StatusMsg from '~/components/UserDetails/StatusMsg';
import StatusInput from '~/components/UserDetails/StatusInput';
import RankBar from '~/components/RankBar';
import ScopedTheme from '~/theme/ScopedTheme';
import MemberActions from '~/components/MemberActions';
import ProfileSafetyMenu from '~/components/ChatSafety/ProfileSafetyMenu';
import { TactileActionButton } from '~/components/ContentActions';
import Icon from '~/components/Icon';
import DropDownButton from '~/components/Buttons/DropdownButton';
import LoginToViewContent from '~/components/LoginToViewContent';
import BasicInfos from './BasicInfos';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import BioEditModal from '~/components/Modals/BioEditModal';
import Bio from '~/components/Texts/Bio';
import ErrorBoundary from '~/components/ErrorBoundary';
import request from 'axios';
import URL from '~/constants/URL';
import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import {
  useAppContext,
  useChatContext,
  useInputContext,
  useKeyContext
} from '~/contexts';
import {
  addEmoji,
  renderText,
  stringIsEmpty,
  finalizeEmoji,
  replaceFakeAtSymbol
} from '~/helpers/stringHelpers';
import {
  getCanonicalProfileGreeting,
  getCanonicalProfileStatus
} from '~/helpers/profileCanonicalState';
import { isPresenceHidden } from '~/helpers/hiddenPresence';
const editLabel = 'Edit';
const enterMessageForVisitorsLabel = 'Enter a message for your visitors';
const removeLabel = 'Remove';

// Status on the left, facts and buttons on the right, at every width.
const layoutClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(16 * var(--px));
`;
const columnsClass = css`
  display: flex;
  min-height: 10rem;
  width: 100%;
  margin-top: 1rem;
`;
const statusColumnClass = css`
  width: calc(50% - 1rem);
  min-width: 0;
  margin-right: 1rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  > div {
    width: 90%;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
`;
const factsColumnClass = css`
  width: calc(50% - 1rem);
  min-width: 0;
  margin-left: 1rem;
  margin-bottom: 1rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: calc(14 * var(--px));
  container-type: inline-size;
`;
const defaultMessageClass = css`
  width: 100%;
  font-size: 2rem;
  text-align: center;
  overflow-wrap: anywhere;
`;
const ownerButtonsClass = css`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: calc(8 * var(--px));
  && > button {
    min-width: calc(92 * var(--px));
  }
`;
const bioClass = css`
  display: flex;
  align-items: flex-start;
  gap: calc(8 * var(--px));
`;

// Buttons fill the column one under the other, or share one row where the
// column has room for it, the friend button's spinner included.
const oneRow = '@container (min-width: 350px)';
const actionRowClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(8 * var(--px));
  /* the "..." menu wraps its button twice */
  > div {
    flex: 1 1 100%;
    > div {
      width: 100%;
    }
  }
  /* the friend button's undo link or note, and the "Blocked" mark */
  > span {
    flex-basis: 100%;
    text-align: center;
  }
  ${oneRow} {
    > div {
      flex: none;
    }
    > span {
      order: 2;
    }
  }
`;
const actionButtonClass = css`
  && {
    --tw-action-h: calc(40 * var(--px));
    flex: 1 1 100%;
    min-width: 0;
    ${oneRow} {
      flex-basis: 0;
    }
  }
`;
const moreButtonClass = css`
  && {
    --tw-action-h: calc(40 * var(--px));
    width: 100%;
    /* a wide button needs a word; its accessible name is already set */
    &::after {
      content: 'More';
    }
    ${oneRow} {
      width: var(--tw-action-h);
      &::after {
        content: none;
      }
    }
  }
`;
// "Accept friend request" is too long to share a row, or a line on phones
const longButtonClass = css`
  && {
    height: auto;
    padding-block: calc(6 * var(--px));
    line-height: 1.25;
    white-space: normal;
    ${oneRow} {
      order: 1;
      flex-basis: 100%;
    }
  }
`;

export default function Intro({
  profile,
  selectedTheme
}: {
  profile: any;
  selectedTheme: string;
}) {
  const chatStatus = useChatContext((v) => v.state.chatStatus);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const auth = useAppContext((v) => v.requestHelpers.auth);
  const uploadGreeting = useAppContext((v) => v.requestHelpers.uploadGreeting);
  const uploadBio = useAppContext((v) => v.requestHelpers.uploadBio);
  const editedStatusMsg = useInputContext((v) => v.state.editedStatusMsg);
  const editedStatusColor = useInputContext((v) => v.state.editedStatusColor);
  const onSetEditedStatusColor = useInputContext(
    (v) => v.actions.onSetEditedStatusColor
  );
  const onSetEditedStatusMsg = useInputContext(
    (v) => v.actions.onSetEditedStatusMsg
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const banned = useKeyContext((v) => v.myState.banned);
  const [bioEditModalShown, setBioEditModalShown] = useState(false);
  const [confirmModalShown, setConfirmModalShown] = useState(false);
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  useEffect(() => {
    onSetEditedStatusColor('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const {
    email,
    id,
    verifiedEmail,
    greeting,
    joinDate,
    lastActive,
    profilePicUrl,
    profileTheme,
    profileFirstRow,
    profileSecondRow,
    profileThirdRow,
    statusColor,
    statusMsg,
    username,
    website,
    youtubeName,
    youtubeUrl
  } = profile;

  const StatusInputRef: React.RefObject<any> = useRef(null);
  const bioExists = useMemo(
    () => profileFirstRow || profileSecondRow || profileThirdRow,
    [profileFirstRow, profileSecondRow, profileThirdRow]
  );
  const isOwner = userId === profile.id;
  const online =
    !isPresenceHidden(profile.id) && chatStatus[profile.id]?.isOnline;
  const displayedStatusColor =
    userId === profile.id ? editedStatusColor : statusColor;
  const displayedStatusMsg =
    userId === profile.id ? editedStatusMsg : statusMsg;
  const statusShown = !stringIsEmpty(statusMsg) || !!displayedStatusMsg;
  const rankShown = profile.twinkleXP > 0 && Number(profile.rank) > 0;
  const hasMore = rankShown || !!bioExists;

  return (
    <ErrorBoundary componentPath="Profile/Body/Home/Intro">
      <SectionPanel
        elevated
        loaded
        customColorTheme={selectedTheme}
        title={greeting || 'Welcome!'}
        innerStyle={{ minHeight: 0 }}
        canEdit={id === userId}
        placeholder={enterMessageForVisitorsLabel}
        onEditTitle={handleEditGreeting}
      >
        <div className={layoutClass}>
          <div className={columnsClass}>
            <div className={statusColumnClass}>
              <div>
                {isOwner && (
                  <StatusInput
                    innerRef={StatusInputRef}
                    profile={profile}
                    statusColor={editedStatusColor || statusColor}
                    editedStatusMsg={editedStatusMsg}
                    setColor={(color) => onSetEditedStatusColor(color)}
                    onTextChange={(text: string) => {
                      onSetEditedStatusMsg(addEmoji(renderText(text)));
                      if (!text) {
                        onSetEditedStatusColor('');
                      }
                    }}
                    onCancel={() => {
                      onSetEditedStatusMsg('');
                      onSetEditedStatusColor('');
                    }}
                    onStatusSubmit={handleStatusMsgSubmit}
                    submitting={statusSubmitting}
                  />
                )}
                {statusShown && (
                  <StatusMsg
                    style={{
                      fontSize: '1.6rem',
                      width: '100%',
                      marginTop: hasMore ? '1rem' : 0,
                      marginBottom: hasMore ? '2rem' : 0
                    }}
                    statusColor={
                      displayedStatusColor || statusColor || 'logoBlue'
                    }
                    showApps
                    statusMsg={displayedStatusMsg || statusMsg}
                    // the status belongs to the profile being shown (userId is the viewer)
                    userId={profile.id || 0}
                  />
                )}
                {isOwner && !editedStatusMsg && !stringIsEmpty(statusMsg) && (
                  <div
                    className={ownerButtonsClass}
                    style={{ marginTop: hasMore ? '-0.5rem' : '1rem' }}
                  >
                    <TactileActionButton
                      onClick={() => {
                        onSetEditedStatusMsg(
                          replaceFakeAtSymbol(statusMsg || '')
                        );
                        StatusInputRef.current?.focus();
                      }}
                    >
                      <Icon icon="pencil-alt" />
                      <span>{editLabel}</span>
                    </TactileActionButton>
                    <TactileActionButton
                      onClick={() => setConfirmModalShown(true)}
                    >
                      <Icon icon="trash-alt" />
                      <span>{removeLabel}</span>
                    </TactileActionButton>
                  </div>
                )}
                {!isOwner && !statusShown && (
                  <p className={defaultMessageClass}>
                    Welcome to{' '}
                    <b style={{ color: Color[selectedTheme]() }}>{username}</b>
                    {`'s`} Profile Page
                  </p>
                )}
              </div>
            </div>
            <div className={factsColumnClass}>
              {userId ? (
                <>
                  <BasicInfos
                    profileTheme={profileTheme}
                    email={email}
                    verifiedEmail={verifiedEmail}
                    joinDate={joinDate}
                    online={online}
                    lastActive={isPresenceHidden(profile.id) ? '' : lastActive}
                    userId={id}
                    username={username}
                    selectedTheme={selectedTheme}
                    website={website}
                    youtubeName={youtubeName}
                    youtubeUrl={youtubeUrl}
                  />
                  {!isOwner && (
                    <div className={actionRowClass}>
                      <MemberActions
                        buttonClassName={actionButtonClass}
                        componentPath="Profile/Body/Home/Intro/index"
                        friendClassName={(state) =>
                          state === 'incoming' ? longButtonClass : undefined
                        }
                        member={{ id, username, profilePicUrl }}
                        messageLabel={online ? 'Chat' : 'Message'}
                      />
                      <ProfileSafetyMenu
                        buttonClassName={moreButtonClass}
                        userId={id}
                        username={username}
                      />
                    </div>
                  )}
                </>
              ) : (
                <LoginToViewContent />
              )}
            </div>
          </div>
          {rankShown && (
            <ScopedTheme theme={(selectedTheme as any) || 'logoBlue'}>
              <RankBar profile={profile} />
            </ScopedTheme>
          )}
          {bioExists && (
            <div className={bioClass}>
              <Bio
                style={{
                  flex: 1,
                  minWidth: 0,
                  width: 'auto',
                  fontSize: 'calc(15 * var(--px))',
                  marginTop: 0,
                  paddingLeft: 0
                }}
                userId={profile.id}
                firstRow={profileFirstRow}
                secondRow={profileSecondRow}
                thirdRow={profileThirdRow}
              />
              {isOwner && (
                <DropDownButton
                  menuProps={[
                    {
                      label: (
                        <>
                          <Icon icon="pencil-alt" />
                          <span style={{ marginLeft: '1rem' }}>
                            {editLabel}
                          </span>
                        </>
                      ),
                      onClick: () => setBioEditModalShown(true)
                    },
                    {
                      label: (
                        <>
                          <Icon icon="trash-alt" />
                          <span style={{ marginLeft: '1rem' }}>
                            {removeLabel}
                          </span>
                        </>
                      ),
                      onClick: async () => {
                        const data = await uploadBio({
                          firstLine: '',
                          secondLine: '',
                          thirdLine: ''
                        });
                        onSetUserState({
                          userId: data.userId,
                          newState: data.bio
                        });
                      }
                    }
                  ]}
                />
              )}
            </div>
          )}
          {!bioExists && isOwner && (
            <div className={bioClass}>
              <TactileActionButton onClick={() => setBioEditModalShown(true)}>
                <Icon icon="pencil-alt" />
                <span>Add a Bio</span>
              </TactileActionButton>
            </div>
          )}
        </div>
      </SectionPanel>
      {bioEditModalShown && (
        <BioEditModal
          firstLine={replaceFakeAtSymbol(profileFirstRow || '')}
          secondLine={replaceFakeAtSymbol(profileSecondRow || '')}
          thirdLine={replaceFakeAtSymbol(profileThirdRow || '')}
          onSubmit={handleUploadBio}
          onHide={() => setBioEditModalShown(false)}
        />
      )}
      {confirmModalShown && (
        <ConfirmModal
          onConfirm={handleRemoveStatus}
          onHide={() => setConfirmModalShown(false)}
          title={`Remove Status Message`}
        />
      )}
    </ErrorBoundary>
  );

  async function handleUploadBio(params: any) {
    if (banned?.posting) {
      return;
    }
    const data = await uploadBio(params);
    onSetUserState({ userId: data.userId, newState: data.bio });
    setBioEditModalShown(false);
  }

  async function handleEditGreeting(greeting: string, isAiPolished: boolean) {
    if (banned?.posting) {
      return;
    }
    const data = await uploadGreeting({ greeting, isAiPolished });
    const canonicalGreeting = getCanonicalProfileGreeting(data);
    onSetUserState({
      userId: canonicalGreeting.userId,
      newState: { greeting: canonicalGreeting.greeting }
    });
  }

  async function handleRemoveStatus() {
    const { data } = await request.delete(`${URL}/user/statusMsg`, auth());
    const canonicalStatus = getCanonicalProfileStatus(data);
    onSetUserState({
      userId: canonicalStatus.userId,
      newState: {
        statusMsg: canonicalStatus.statusMsg,
        statusColor: canonicalStatus.statusColor
      }
    });
    setConfirmModalShown(false);
  }

  async function handleStatusMsgSubmit(isAiPolished: boolean) {
    if (banned?.posting || statusSubmitting) {
      return;
    }
    const statusMsg = finalizeEmoji(editedStatusMsg);
    const statusColor = editedStatusColor || profile.statusColor;
    setStatusSubmitting(true);
    try {
      const { data } = await request.post(
        `${URL}/user/statusMsg`,
        {
          statusMsg,
          statusColor,
          isAiPolished
        },
        auth()
      );
      const canonicalStatus = getCanonicalProfileStatus(data);
      onSetUserState({
        userId: canonicalStatus.userId,
        newState: {
          statusMsg: canonicalStatus.statusMsg,
          statusColor: canonicalStatus.statusColor
        }
      });
      onSetEditedStatusColor('');
      onSetEditedStatusMsg('');
    } catch (error) {
      console.error(error);
    } finally {
      setStatusSubmitting(false);
    }
  }
}
