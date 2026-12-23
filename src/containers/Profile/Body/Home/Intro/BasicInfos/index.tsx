import React, { useCallback, useMemo, useState } from 'react';
import { TactileActionButton } from '~/components/ContentActions';
import Icon from '~/components/Icon';
import InfoEditForm from './InfoEditForm';
import PasswordInputModal from './PasswordInputModal';
import type { IconProp } from '@fortawesome/fontawesome-svg-core';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { processedURL, stringIsEmpty, trimUrl } from '~/helpers/stringHelpers';
import { timeSince } from '~/helpers/timeStampHelpers';
import moment from 'moment';
import {
  useAppContext,
  useInputContext,
  useKeyContext
} from '~/contexts';
import ScopedTheme from '~/theme/ScopedTheme';
import { useThemeTokens } from '~/theme/hooks/useThemeTokens';
import { resolveColorValue } from '~/theme/resolveColor';

const editLabel = 'Edit';
const emailHasBeenSentLabel = 'An email has been sent. Tap here to check your inbox';
const memberSinceLabel = 'Member since';
const pleaseVerifyEmailLabel = 'Please verify your email';
const userEmailNotVerifiedLabel = `This user's email has not been verified, yet`;
const wasLastActiveLabel = 'Was last active';
const websiteLabel = 'Website';
const youtubeLabel = 'YouTube';

const factsClass = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(8 * var(--px));
  min-width: 0;
  font-size: calc(14 * var(--px));
  line-height: 1.5;
  color: var(--tw-body);
  @media (max-width: ${mobileMaxWidth}) {
    font-size: calc(13 * var(--px));
  }
`;

// The list is centered as one block, so its icons still line up.
const factListClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(8 * var(--px));
  max-width: 100%;
`;

const factClass = css`
  display: grid;
  grid-template-columns: calc(16 * var(--px)) minmax(0, 1fr);
  column-gap: calc(10 * var(--px));
  > svg {
    width: calc(14 * var(--px));
    height: calc(14 * var(--px));
    margin-top: 0.25em;
    justify-self: center;
    color: var(--tw-faint);
  }
  /* the column is narrow on phones: a long address wraps, and the check mark
     follows its last word */
  .fact-line {
    min-width: 0;
    overflow-wrap: anywhere;
    /* the address holds the check mark's room, so they never part */
    > a:not(:last-child) {
      padding-right: 1.4em;
    }
    > svg {
      width: 1em;
      height: 1em;
      margin-left: -1em;
    }
  }
  .fact-note {
    grid-column: 2;
    font-size: calc(12.5 * var(--px));
    color: var(--tw-muted);
  }
`;

const hintClass = css`
  margin: 0;
  color: var(--tw-muted);
  text-align: center;
`;

export default function BasicInfos({
  email,
  verifiedEmail,
  online,
  joinDate,
  lastActive,
  profileTheme,
  selectedTheme,
  userId,
  username,
  website,
  youtubeName,
  youtubeUrl
}: {
  email: string;
  verifiedEmail: string;
  online: boolean;
  profileTheme: string;
  joinDate: number;
  lastActive: string;
  selectedTheme: string;
  userId: number;
  username: string;
  website: string;
  youtubeName: string;
  youtubeUrl: string;
}) {
  const myId = useKeyContext((v) => v.myState.userId);
  const banned = useKeyContext((v) => v.myState.banned);

  const { themeName, themeRoles } = useThemeTokens({
    themeName: selectedTheme || profileTheme
  });

  const buttonColorKey = useMemo(
    () => themeRoles.button?.color || themeName,
    [themeName, themeRoles]
  );

  const resolveRoleColor = useCallback(
    (
      role: { color?: string; opacity?: number } | undefined,
      fallbackKey: string,
      fallbackOpacity = 1
    ) =>
      resolveColorValue(role?.color, role?.opacity) ||
      resolveColorValue(fallbackKey, fallbackOpacity) ||
      fallbackKey,
    []
  );

  const linkColorVar = useMemo(
    () =>
      `var(--role-link-color, ${resolveRoleColor(themeRoles.link, 'blue')})`,
    [resolveRoleColor, themeRoles]
  );
  const verifyEmailColorVar = useMemo(
    () =>
      `var(--role-verifyEmail-color, ${resolveRoleColor(
        themeRoles.verifyEmail,
        buttonColorKey
      )})`,
    [buttonColorKey, resolveRoleColor, themeRoles]
  );
  const uploadProfileInfo = useAppContext(
    (v) => v.requestHelpers.uploadProfileInfo
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const sendVerificationEmail = useAppContext(
    (v) => v.requestHelpers.sendVerificationEmail
  );
  const userInfoOnEdit = useInputContext(
    (v) => v.state.userInfo.userInfoOnEdit
  );
  const onSetUserInfoOnEdit = useInputContext(
    (v) => v.actions.onSetUserInfoOnEdit
  );
  const [passwordInputModalShown, setPasswordInputModalShown] = useState(false);
  const [emailCheckHighlighted, setEmailCheckHighlighted] = useState(false);
  const [verificationEmailSent, setVerificationEmailSent] = useState(false);
  const emailVerified = useMemo(
    () =>
      !stringIsEmpty(email) &&
      !stringIsEmpty(verifiedEmail) &&
      email.trim() === verifiedEmail.trim(),
    [email, verifiedEmail]
  );

  const displayedTime = useMemo(() => {
    return moment.unix(joinDate).format('LL');
  }, [joinDate]);
  const isOwner = userId === myId;
  const editing = userInfoOnEdit && isOwner;

  return (
    <ScopedTheme
      theme={themeName}
      roles={['button', 'link', 'verifyEmail']}
      className={factsClass}
    >
      <div className={factListClass}>
        <Fact icon="calendar-day">
          <span>
            {memberSinceLabel} {displayedTime}
          </span>
        </Fact>
        {!editing && website && (
          <Fact icon="globe">
            <a
              aria-label={`${websiteLabel}: ${trimUrl(website)}`}
              style={{ color: linkColorVar }}
              href={processedURL(website)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {withBreaks(trimUrl(website) || '')}
            </a>
          </Fact>
        )}
        {!editing && youtubeUrl && (
          <Fact icon={['fab', 'youtube']}>
            <a
              aria-label={`${youtubeLabel}: ${youtubeName || trimUrl(youtubeUrl)}`}
              style={{ color: linkColorVar }}
              href={processedURL(youtubeUrl)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {youtubeName || trimUrl(youtubeUrl)}
            </a>
          </Fact>
        )}
        {!editing && email && (
          <Fact icon="envelope" note={renderEmailNote()}>
            <a
              href={`mailto:${email}`}
              style={{ color: linkColorVar }}
              target="_blank"
              rel="noopener noreferrer"
            >
              {withBreaks(email)}
            </a>
            <Icon
              onMouseEnter={() =>
                setEmailCheckHighlighted(!verificationEmailSent && isOwner)
              }
              onMouseLeave={() => setEmailCheckHighlighted(false)}
              style={{
                cursor:
                  verificationEmailSent || !isOwner || emailVerified
                    ? 'default'
                    : 'pointer',
                color:
                  emailVerified || emailCheckHighlighted
                    ? verifyEmailColorVar
                    : 'var(--tw-line-strong)'
              }}
              icon="check-circle"
              onClick={
                !isOwner || emailVerified ? () => null : onVerifyEmail
              }
            />
          </Fact>
        )}
        {!isOwner && lastActive && (
          <Fact icon="clock">
            {online ? (
              <span
                style={{ fontWeight: 'bold', color: 'var(--tw-success-ink)' }}
              >{`${username} is online`}</span>
            ) : (
              <span>
                {wasLastActiveLabel} {timeSince(lastActive)}
              </span>
            )}
          </Fact>
        )}
      </div>
      {editing && (
        <div style={{ width: '100%' }}>
          <InfoEditForm
            email={email}
            youtubeUrl={youtubeUrl}
            youtubeName={youtubeName}
            website={website}
            onCancel={() => onSetUserInfoOnEdit(false)}
            onSubmit={handleEditedInfoSubmit}
          />
        </div>
      )}
      {!editing && isOwner && (
        <>
          {(!email || !youtubeUrl || !website) && (
            <p className={hintClass}>
              {renderEditMessage({ email, youtubeUrl, website })}
            </p>
          )}
          <TactileActionButton
            onClick={() => setPasswordInputModalShown(true)}
          >
            <Icon icon="pencil-alt" />
            <span>{editLabel}</span>
          </TactileActionButton>
        </>
      )}
      {passwordInputModalShown && (
        <PasswordInputModal
          onHide={() => setPasswordInputModalShown(false)}
          onConfirm={() => {
            setVerificationEmailSent(false);
            onSetUserInfoOnEdit(true);
          }}
        />
      )}
    </ScopedTheme>
  );

  function renderEmailNote() {
    if (emailVerified) return null;
    if (!isOwner) return userEmailNotVerifiedLabel;
    return (
      <a
        onMouseEnter={() => setEmailCheckHighlighted(!verificationEmailSent)}
        onMouseLeave={() => setEmailCheckHighlighted(false)}
        style={{
          textDecoration: emailCheckHighlighted ? 'underline' : undefined,
          cursor: 'pointer',
          color: verifyEmailColorVar
        }}
        onClick={verificationEmailSent ? goToEmail : onVerifyEmail}
      >
        {verificationEmailSent ? emailHasBeenSentLabel : pleaseVerifyEmailLabel}
      </a>
    );
  }

  function goToEmail() {
    const emailProvider = 'https://www.' + email.split('@')[1];
    window.location.href = emailProvider;
  }

  async function handleEditedInfoSubmit({
    email,
    website,
    youtubeName,
    youtubeUrl
  }: {
    email: string;
    website: string;
    youtubeName: string;
    youtubeUrl: string;
  }) {
    if (banned?.posting) {
      return;
    }
    const data = await uploadProfileInfo({
      email,
      website,
      youtubeName,
      youtubeUrl
    });
    onSetUserState({ userId, newState: data });
    onSetUserInfoOnEdit(false);
  }

  function onVerifyEmail() {
    sendVerificationEmail({ email, userId });
    setEmailCheckHighlighted(false);
    setVerificationEmailSent(true);
  }

  function renderEditMessage({
    email,
    youtubeUrl,
    website
  }: {
    email: string;
    youtubeUrl: string;
    website: string;
  }) {
    const unfilledItems = [
      { label: 'email', value: email },
      { label: 'YouTube', value: youtubeUrl },
      { label: 'website', value: website }
    ].filter((item) => !item.value);
    const emptyItemsArray = unfilledItems.map((item) => item.label);
    const emptyItemsString =
      emptyItemsArray.length === 3
        ? `${emptyItemsArray[0]}, ${emptyItemsArray[1]}, and ${emptyItemsArray[2]}`
        : emptyItemsArray.join(' and ');
    return `Add your ${emptyItemsString} address${
      emptyItemsArray.length > 1 ? 'es' : ''
    } by tapping the "Edit" button below`;
  }
}

// Addresses wrap before "@", "." or "/" rather than in the middle of a word.
function withBreaks(address: string) {
  return address.split(/(?=[@./])/).map((part, index) => (
    <React.Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </React.Fragment>
  ));
}

function Fact({
  children,
  icon,
  note
}: {
  children: React.ReactNode;
  icon: IconProp;
  note?: React.ReactNode;
}) {
  return (
    <div className={factClass}>
      <Icon icon={icon} aria-hidden="true" />
      <div className="fact-line">{children}</div>
      {note ? <div className="fact-note">{note}</div> : null}
    </div>
  );
}
