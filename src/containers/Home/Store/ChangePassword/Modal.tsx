import React, { useEffect, useMemo, useRef, useState } from 'react';
import usePendingAction from '~/helpers/hooks/usePendingAction';
import Modal from '~/components/Modal';
import LegacyModalLayout from '~/components/Modal/LegacyModalLayout';
import Button from '~/components/Button';
import GoogleAuthButton from '~/components/GoogleAuthButton';
import Input from '~/components/Texts/Input';
import VerificationEmailSendModal from './VerificationEmailSendModal';
import { css } from '@emotion/css';
import { isValidPassword, stringIsEmpty } from '~/helpers/stringHelpers';
import { Color } from '~/constants/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { SITE_NAME } from '~/constants/siteBrand';

const currentPasswordLabel = 'Current Password';
const enterCurrentPasswordLabel = 'Enter your current password';
const enterNewPasswordLabel = 'Enter a new password';
const iForgotMyPasswordLabel = 'I forgot my password';
const newPasswordLabel = 'New Password';
const passwordsNeedToBeAtLeastLabel =
  'Passwords need to be at least 5 characters long';
const incorrectPasswordLabel = 'Incorrect password';
const retypeNewPasswordLabel = 'Retype new password';
const retypePasswordDoesNotMatchLabel = 'The passwords do not match';

export default function ChangePasswordModal({
  onHide
}: {
  onHide: () => void;
}) {
  const { pendingAction, runAction } = usePendingAction();
  const doneRole = useRoleColor('done', { fallback: 'blue' });
  const doneColorKey = doneRole.colorKey;
  const linkRole = useRoleColor('link', { fallback: 'logoBlue' });
  const linkColor = useMemo(
    () => linkRole.getColor() || Color.logoBlue(),
    [linkRole]
  );
  const changePasswordFromStore = useAppContext(
    (v) => v.requestHelpers.changePasswordFromStore
  );
  const checkIfPasswordMatches = useAppContext(
    (v) => v.requestHelpers.checkIfPasswordMatches
  );
  const confirmPasswordWithGoogle = useAppContext(
    (v) => v.requestHelpers.confirmPasswordWithGoogle
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const userId = useKeyContext((v) => v.myState.userId);
  const hasPassword = useKeyContext((v) => v.myState.hasPassword);
  const isPasswordless = hasPassword === false;
  const [success, setSuccess] = useState(false);
  const [changing, setChanging] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [googleIdToken, setGoogleIdToken] = useState<string | null>(null);
  const [currentPasswordVerified, setCurrentPasswordVerified] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [retypeNewPassword, setRetypeNewPassword] = useState('');
  const [verificationEmailSendModalShown, setVerificationEmailSendModalShown] =
    useState(false);
  const [errorMsgObj, setErrorMsgObj] = useState<{
    currentPassword?: string;
    newPassword?: string;
    retypeNewPassword?: string;
  }>({
    currentPassword: '',
    newPassword: ''
  });
  const newPasswordTimerRef: React.RefObject<any> = useRef(null);
  const retypeNewPasswordTimerRef: React.RefObject<any> = useRef(null);
  const passwordIsValid = useMemo(() => {
    return isValidPassword(newPassword);
  }, [newPassword]);
  const newPasswordIsTheSameAsTheCurrentOne = useMemo(() => {
    if (stringIsEmpty(newPassword) || stringIsEmpty(currentPassword)) {
      return false;
    }
    return newPassword === currentPassword;
  }, [currentPassword, newPassword]);
  const retypePasswordMatches = useMemo(() => {
    if (stringIsEmpty(newPassword) || stringIsEmpty(retypeNewPassword)) {
      return false;
    }
    return newPassword === retypeNewPassword;
  }, [newPassword, retypeNewPassword]);

  const submitDisabled = useMemo(() => {
    if (!currentPasswordVerified) {
      return isPasswordless || stringIsEmpty(currentPassword);
    }
    return (
      !passwordIsValid ||
      !retypePasswordMatches ||
      newPasswordIsTheSameAsTheCurrentOne ||
      changing
    );
  }, [
    currentPassword,
    currentPasswordVerified,
    isPasswordless,
    passwordIsValid,
    newPasswordIsTheSameAsTheCurrentOne,
    retypePasswordMatches,
    changing
  ]);

  useEffect(() => {
    clearTimeout(newPasswordTimerRef.current);
    newPasswordTimerRef.current = setTimeout(() => {
      if (!stringIsEmpty(newPassword) && !passwordIsValid) {
        setErrorMsgObj((obj) => ({
          ...obj,
          newPassword: passwordsNeedToBeAtLeastLabel
        }));
      }
    }, 500);
  }, [newPassword, passwordIsValid]);

  useEffect(() => {
    if (newPasswordIsTheSameAsTheCurrentOne) {
      setErrorMsgObj((obj) => ({
        ...obj,
        newPassword: 'Your new password is the same as your current one'
      }));
    }
  }, [newPasswordIsTheSameAsTheCurrentOne]);

  useEffect(() => {
    clearTimeout(retypeNewPasswordTimerRef.current);
    retypeNewPasswordTimerRef.current = setTimeout(() => {
      if (!stringIsEmpty(retypeNewPassword) && !retypePasswordMatches) {
        setErrorMsgObj((obj) => ({
          ...obj,
          retypeNewPassword: retypePasswordDoesNotMatchLabel
        }));
      }
    }, 500);
  }, [retypeNewPassword, retypePasswordMatches]);

  return (
    <Modal
      modalKey="ChangePasswordModal"
      isOpen
      size="sm"
      onClose={onHide}
      closeOnBackdropClick={false}
      hasHeader={false}
      bodyPadding={0}
    >
      <LegacyModalLayout>
        <header>
          {isPasswordless ? 'Set a Password' : 'Change Your Password'}
        </header>
        <main>
          <div
            className={css`
              label {
                font-weight: bold;
              }
              span {
                font-size: 1.3rem;
              }
            `}
            style={{ width: '100%' }}
          >
            {isPasswordless ? (
              <div>
                <p
                  style={{
                    margin: '0 0 1rem',
                    fontSize: '1.4rem',
                    color: Color.darkerGray(),
                    lineHeight: 1.45
                  }}
                >
                  You signed up with Google. Confirm your Google account first
                  to set a password.
                </p>
                {!currentPasswordVerified && (
                  <GoogleAuthButton
                    mode="signin"
                    showDivider={false}
                    disabled={pendingAction === 'verifyGoogle'}
                    onCredential={(idToken) =>
                      runAction('verifyGoogle', () =>
                        handleVerifyGoogle(idToken)
                      )
                    }
                    onError={(msg) =>
                      setErrorMsgObj((obj) => ({
                        ...obj,
                        currentPassword: msg
                      }))
                    }
                  />
                )}
                {errorMsgObj.currentPassword ? (
                  <span style={{ color: 'red', marginTop: '0.5rem' }}>
                    {errorMsgObj.currentPassword}
                  </span>
                ) : null}
              </div>
            ) : (
              <div>
                <label>{currentPasswordLabel}</label>
                <Input
                  name="current-password"
                  value={currentPassword}
                  style={{ marginTop: '0.5rem' }}
                  onChange={(text) => {
                    setErrorMsgObj((obj) => ({
                      ...obj,
                      currentPassword: ''
                    }));
                    setCurrentPassword(text);
                  }}
                  placeholder={enterCurrentPasswordLabel}
                  type="password"
                  hasError={!!errorMsgObj.currentPassword}
                  onKeyPress={async (event: any) => {
                    if (
                      event.key === 'Enter' &&
                      !stringIsEmpty(currentPassword)
                    ) {
                      await handleVerifyCurrentPassword();
                    }
                  }}
                />
                {errorMsgObj.currentPassword ? (
                  <span style={{ color: 'red', marginTop: '0.5rem' }}>
                    {errorMsgObj.currentPassword}
                  </span>
                ) : null}
                <div
                  style={{
                    marginTop: '0.5rem',
                    display: 'flex',
                    justifyContent: 'flex-end'
                  }}
                >
                  <span
                    style={{
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      color: linkColor
                    }}
                    className={css`
                      &:hover {
                        text-decoration: underline;
                      }
                    `}
                    onClick={() => setVerificationEmailSendModalShown(true)}
                  >
                    {iForgotMyPasswordLabel}...
                  </span>
                </div>
              </div>
            )}
            {currentPasswordVerified && (
              <>
                <div style={{ marginTop: '2rem' }}>
                  <label>{newPasswordLabel}</label>
                  <Input
                    name="new-password"
                    value={newPassword}
                    style={{ marginTop: '0.5rem' }}
                    onChange={(text) => {
                      setErrorMsgObj((obj) => ({
                        ...obj,
                        newPassword: ''
                      }));
                      setNewPassword(text);
                    }}
                    placeholder={enterNewPasswordLabel}
                    type="password"
                    hasError={!!errorMsgObj.newPassword}
                  />
                  {errorMsgObj.newPassword ? (
                    <span style={{ color: 'red', marginTop: '0.5rem' }}>
                      {errorMsgObj.newPassword}
                    </span>
                  ) : null}
                </div>
                {passwordIsValid && (
                  <div style={{ marginTop: '1.5rem' }}>
                    <label>{retypeNewPasswordLabel}</label>
                    <Input
                      name="retype-new-password"
                      value={retypeNewPassword}
                      style={{ marginTop: '0.5rem' }}
                      onChange={(text) => {
                        setErrorMsgObj((obj) => ({
                          ...obj,
                          retypeNewPassword: ''
                        }));
                        setRetypeNewPassword(text);
                      }}
                      placeholder={retypeNewPasswordLabel}
                      type="password"
                      hasError={!!errorMsgObj.retypeNewPassword}
                    />
                    {errorMsgObj.retypeNewPassword ? (
                      <span style={{ color: 'red', marginTop: '0.5rem' }}>
                        {errorMsgObj.retypeNewPassword}
                      </span>
                    ) : null}
                  </div>
                )}
              </>
            )}
          </div>
        </main>
        <footer>
          <Button onClick={onHide} variant="ghost">
            Close
          </Button>
          {(!isPasswordless || currentPasswordVerified) && (
            <Button
              loading={pendingAction !== null}
              style={{ marginLeft: '1rem' }}
              color={success ? 'green' : doneColorKey}
              onClick={
                currentPasswordVerified
                  ? handleSubmit
                  : handleVerifyCurrentPassword
              }
              disabled={submitDisabled}
            >
              {success
                ? 'Success!'
                : isPasswordless
                ? 'Set Password'
                : currentPasswordVerified
                ? 'Change'
                : 'Verify'}
            </Button>
          )}
        </footer>
        {verificationEmailSendModalShown && (
          <VerificationEmailSendModal
            onHide={() => setVerificationEmailSendModalShown(false)}
          />
        )}
      </LegacyModalLayout>
    </Modal>
  );

  function handleVerifyCurrentPassword(

    ...args: Parameters<typeof handleVerifyCurrentPasswordRequest>

  ) {
    return runAction('verify', () => handleVerifyCurrentPasswordRequest(...args));
  }

  async function handleVerifyCurrentPasswordRequest() {
    try {
      const passwordMatches = await checkIfPasswordMatches(currentPassword);
      if (passwordMatches) {
        setCurrentPasswordVerified(true);
      } else {
        setErrorMsgObj((obj) => ({
          ...obj,
          currentPassword: incorrectPasswordLabel
        }));
      }
    } catch (error) {
      console.error(error);
      setErrorMsgObj((obj) => ({
        ...obj,
        currentPassword:
          'An error occurred while verifying your password. Please try again.'
      }));
    }
  }

  async function handleVerifyGoogle(idToken: string) {
    setErrorMsgObj((obj) => ({ ...obj, currentPassword: '' }));
    const matched = await confirmPasswordWithGoogle(idToken);
    if (matched) {
      setGoogleIdToken(idToken);
      setCurrentPasswordVerified(true);
    } else {
      setErrorMsgObj((obj) => ({
        ...obj,
        currentPassword:
          'That Google account does not match your Twinkle account.'
      }));
    }
  }

  function handleSubmit(...args: Parameters<typeof handleSubmitRequest>) {
    return runAction('change', () => handleSubmitRequest(...args));
  }

  async function handleSubmitRequest() {
    setChanging(true);
    try {
      const { isSuccess } = await changePasswordFromStore({
        currentPassword: isPasswordless ? '' : currentPassword,
        ...(isPasswordless && googleIdToken ? { googleIdToken } : {}),
        newPassword
      });
      if (isSuccess) {
        if (isPasswordless && userId) {
          onSetUserState({ userId, newState: { hasPassword: true } });
        }
        setSuccess(true);
        setTimeout(() => {
          onHide();
        }, 1300);
      } else {
        setErrorMsgObj((obj) => ({
          ...obj,
          currentPassword: isPasswordless
            ? 'Google verification expired. Please confirm your Google account again.'
            : incorrectPasswordLabel
        }));
        if (isPasswordless) {
          setGoogleIdToken(null);
          setCurrentPasswordVerified(false);
        }
        setChanging(false);
      }
    } catch (error) {
      console.error(error);
      setErrorMsgObj((obj) => ({
        ...obj,
        currentPassword: getErrorMessage(
          error,
          `Your password changed, but ${SITE_NAME} could not save the new login session. Please sign in again.`
        )
      }));
      setChanging(false);
    }
  }
}
