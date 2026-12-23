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
import { css, cx } from '@emotion/css';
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

// One column in reading order (actions, status, facts, rank, bio) until there
// is room for two: status, rank and bio, with actions and facts beside them.
const wide = '@media (min-width: 1000px)';
const layoutClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(16 * var(--px));
  ${wide} {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 32rem;
    align-items: start;
    gap: calc(24 * var(--px));
  }
`;
const singleColumnClass = css`
  ${wide} {
    grid-template-columns: 32rem;
  }
`;
const columnClass = css`
  display: contents;
  ${wide} {
    display: flex;
    flex-direction: column;
    gap: calc(16 * var(--px));
    min-width: 0;
  }
`;
const statusClass = css`
  order: 1;
  display: flex;
  flex-direction: column;
  gap: calc(10 * var(--px));
  min-width: 0;
`;
const factsClass = css`
  order: 2;
  min-width: 0;
`;
const rankClass = css`
  order: 3;
`;
const bioClass = css`
  order: 4;
  display: flex;
  align-items: flex-start;
  gap: calc(8 * var(--px));
`;
const ownerButtonsClass = css`
  display: flex;
  justify-content: flex-end;
  gap: calc(8 * var(--px));
`;

const actionRowClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(8 * var(--px));
  /* the friend button's undo link or note, and the "Blocked" mark */
  > span {
    order: 2;
  }
`;
const actionSizeClass = css`
  && {
    --tw-action-h: calc(40 * var(--px));
  }
`;
const actionButtonClass = css`
  && {
    --tw-action-h: calc(40 * var(--px));
    flex: 1 1 0;
    min-width: 0;
  }
`;
// "Accept friend request" is too long to share the row with Message
const ownRowClass = css`
  && {
    order: 1;
    flex-basis: 100%;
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
  const hasMainColumn = isOwner || statusShown || rankShown || !!bioExists;

  return (
    <ErrorBoundary componentPath="Profile/Body/Home/Intro">
      <SectionPanel
        elevated
        loaded
        customColorTheme={selectedTheme}
        title={
          greeting ||
          (isOwner ? 'Welcome!' : `Welcome to ${username}'s Profile Page`)
        }
        innerStyle={{ minHeight: 0 }}
        canEdit={id === userId}
        placeholder={enterMessageForVisitorsLabel}
        onEditTitle={handleEditGreeting}
      >
        <div className={cx(layoutClass, !hasMainColumn && singleColumnClass)}>
          {hasMainColumn && (
            <div className={columnClass}>
              {(isOwner || statusShown) && (
                <div className={statusClass}>
                  {isOwner && (
                    <div>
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
                    </div>
                  )}
                  {statusShown && (
                    <StatusMsg
                      contrastSafe
                      style={{
                        fontSize: 'calc(15 * var(--px))',
                        marginTop: 0,
                        padding: 'calc(12 * var(--px)) calc(14 * var(--px))'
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
                    <div className={ownerButtonsClass}>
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
                </div>
              )}
              {rankShown && (
                <div className={rankClass}>
                  <ScopedTheme theme={(selectedTheme as any) || 'logoBlue'}>
                    <RankBar profile={profile} />
                  </ScopedTheme>
                </div>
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
                  <TactileActionButton
                    onClick={() => setBioEditModalShown(true)}
                  >
                    <Icon icon="pencil-alt" />
                    <span>Add a Bio</span>
                  </TactileActionButton>
                </div>
              )}
            </div>
          )}
          <div className={columnClass}>
            {userId ? (
              <>
                {!isOwner && (
                  <div className={actionRowClass}>
                    <MemberActions
                      buttonClassName={actionButtonClass}
                      componentPath="Profile/Body/Home/Intro/index"
                      friendClassName={(state) =>
                        state === 'incoming' ? ownRowClass : undefined
                      }
                      member={{ id, username, profilePicUrl }}
                      messageLabel={online ? 'Chat' : 'Message'}
                    />
                    <ProfileSafetyMenu
                      buttonClassName={actionSizeClass}
                      userId={id}
                      username={username}
                    />
                  </div>
                )}
                <div className={factsClass}>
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
                </div>
              </>
            ) : (
              <LoginToViewContent />
            )}
          </div>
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
