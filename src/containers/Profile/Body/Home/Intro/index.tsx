import React, { useEffect, useMemo, useRef, useState } from 'react';
import SectionPanel from '~/components/SectionPanel';
import StatusMsg from '~/components/UserDetails/StatusMsg';
import StatusInput from '~/components/UserDetails/StatusInput';
import RankBar from '~/components/RankBar';
import ScopedTheme from '~/theme/ScopedTheme';
import Button from '~/components/Button';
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
import { Color, mobileMaxWidth } from '~/constants/css';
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
  const usernameColor = useMemo(() => Color[selectedTheme](), [selectedTheme]);
  const defaultMessage = useMemo(() => {
    return (
      <p>
        Welcome to <b style={{ color: usernameColor }}>{username}</b>
        {`'s`} Profile Page
      </p>
    );
  }, [username, usernameColor]);
  const displayedStatusColor =
    userId === profile.id ? editedStatusColor : statusColor;
  const displayedStatusMsg =
    userId === profile.id ? editedStatusMsg : statusMsg;

  return (
    <ErrorBoundary componentPath="Profile/Body/Home/Intro">
      <SectionPanel
        elevated
        loaded
        customColorTheme={selectedTheme}
        title={greeting || 'Welcome!'}
        canEdit={id === userId}
        placeholder={enterMessageForVisitorsLabel}
        onEditTitle={handleEditGreeting}
      >
        <div
          style={{
            display: 'flex',
            minHeight: '10rem',
            width: '100%',
            marginTop: '1rem',
            paddingBottom: '4rem'
          }}
        >
          <div
            style={{
              width: 'CALC(50% - 1rem)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              marginRight: '1rem'
            }}
          >
            <div
              style={{
                width: '90%',
                height: '100%',
                display: 'flex',
                justifyContent: 'center',
                flexDirection: 'column'
              }}
            >
              {userId === profile.id && (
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
              {(!stringIsEmpty(statusMsg) || displayedStatusMsg) && (
                <StatusMsg
                  style={{
                    fontSize: '1.6rem',
                    width: '100%',
                    marginTop: profile.twinkleXP > 0 || bioExists ? '1rem' : 0,
                    marginBottom:
                      profile.twinkleXP > 0 || bioExists ? '2rem' : 0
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
              {userId === profile.id &&
                !editedStatusMsg &&
                !stringIsEmpty(statusMsg) && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'center',
                      marginTop: '-1rem',
                      marginBottom:
                        profile.twinkleXP > 0 || bioExists ? '1rem' : 0
                    }}
                  >
                    <Button
                      variant="ghost"
                      onClick={() => {
                        onSetEditedStatusMsg(
                          replaceFakeAtSymbol(statusMsg || '')
                        );
                        StatusInputRef.current?.focus();
                      }}
                    >
                      <Icon icon="pencil-alt" />
                      <span style={{ marginLeft: '0.7rem' }}>{editLabel}</span>
                    </Button>
                    <Button
                      variant="ghost"
                      style={{ marginLeft: '0.5rem' }}
                      onClick={() => setConfirmModalShown(true)}
                    >
                      <Icon icon="trash-alt" />
                      <span style={{ marginLeft: '0.7rem' }}>
                        {removeLabel}
                      </span>
                    </Button>
                  </div>
                )}
              {userId !== profile.id && stringIsEmpty(statusMsg) && (
                <div
                  style={{
                    width: '100%',
                    fontSize: '2rem',
                    display: 'flex',
                    textAlign: 'center',
                    alignItems: 'center'
                  }}
                >
                  {defaultMessage}
                </div>
              )}
            </div>
          </div>
          {userId ? (
            <BasicInfos
              profileTheme={profileTheme}
              className={css`
                font-size: 1.7rem;
                @media (max-width: ${mobileMaxWidth}) {
                  font-size: 1.5rem;
                }
              `}
              style={{
                display: 'flex',
                alignItems: 'center',
                flexDirection: 'column',
                justifyContent: 'center',
                width: 'CALC(50% - 1rem)',
                marginLeft: '1rem',
                marginBottom: '1rem'
              }}
              email={email}
              verifiedEmail={verifiedEmail}
              joinDate={joinDate}
              online={
                !isPresenceHidden(profile.id) && chatStatus[profile.id]?.isOnline
              }
              lastActive={isPresenceHidden(profile.id) ? '' : lastActive}
              profilePicUrl={profilePicUrl}
              userId={id}
              username={username}
              selectedTheme={selectedTheme}
              website={website}
              youtubeName={youtubeName}
              youtubeUrl={youtubeUrl}
            />
          ) : (
            <LoginToViewContent />
          )}
        </div>
        {profile.twinkleXP > 0 && (
          <ScopedTheme theme={(selectedTheme as any) || 'logoBlue'}>
            <RankBar profile={profile} variant="page" />
          </ScopedTheme>
        )}
        {!profile.twinkleXP && bioExists && (
          <hr
            style={{
              padding: '1px',
              background: '#fff',
              borderTop: `2px solid ${Color[selectedTheme || 'logoBlue'](0.6)}`,
              borderBottom: `2px solid ${Color[selectedTheme || 'logoBlue'](
                0.6
              )}`
            }}
          />
        )}
        {bioExists && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              position: 'relative'
            }}
          >
            <Bio
              style={{
                fontSize: '1.6rem',
                marginBottom: '1rem',
                width: '100%'
              }}
              userId={profile.id}
              firstRow={profileFirstRow}
              secondRow={profileSecondRow}
              thirdRow={profileThirdRow}
            />
            {userId === profile.id && (
              <DropDownButton
                style={{
                  right: 0,
                  top: '1rem',
                  position: 'absolute'
                }}
                variant="solid"
                tone="raised"
                color="darkerGray"
                menuProps={[
                  {
                    label: (
                      <>
                        <Icon icon="pencil-alt" />
                        <span style={{ marginLeft: '1rem' }}>{editLabel}</span>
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
        {!bioExists && profile.id === userId && (
          <div
            style={{
              width: '100%',
              justifyContent: 'center',
              display: 'flex',
              marginTop: '1rem'
            }}
          >
            <Button
              style={{ fontSize: '2rem' }}
              variant="ghost"
              onClick={() => setBioEditModalShown(true)}
            >
              Add a Bio
            </Button>
          </div>
        )}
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
