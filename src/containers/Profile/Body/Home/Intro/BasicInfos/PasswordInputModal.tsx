import React, { useState } from 'react';
import usePendingAction from '~/helpers/hooks/usePendingAction';
import Modal from '~/components/Modal';
import LegacyModalLayout from '~/components/Modal/LegacyModalLayout';
import Button from '~/components/Button';
import GoogleAuthButton from '~/components/GoogleAuthButton';
import Input from '~/components/Texts/Input';
import { useAppContext, useKeyContext } from '~/contexts';
import { stringIsEmpty } from '~/helpers/stringHelpers';

export default function PasswordInputModal({
  onHide,
  onConfirm
}: {
  onHide: () => any;
  onConfirm: () => any;
}) {
  const { pendingAction, runAction } = usePendingAction();
  const doneColor = useKeyContext((v) => v.theme.done.color);
  const hasPassword = useKeyContext((v) => v.myState.hasPassword);
  const isPasswordless = hasPassword === false;
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const confirmPassword = useAppContext(
    (v) => v.requestHelpers.confirmPassword
  );
  const confirmPasswordWithGoogle = useAppContext(
    (v) => v.requestHelpers.confirmPasswordWithGoogle
  );

  return (
    <Modal modalKey="PasswordInputModal" isOpen size="sm" onClose={onHide} hasHeader={false} bodyPadding={0}>
      <LegacyModalLayout>
        <header>
          {isPasswordless ? 'Confirm Your Account' : 'Enter Your Password'}
        </header>
        <main>
          {isPasswordless ? (
            <GoogleAuthButton
              mode="signin"
              showDivider={false}
              caption="Confirm with your linked Google account to continue"
              disabled={pendingAction === 'handleConfirmGoogle'}
              onCredential={(idToken) =>
                runAction('handleConfirmGoogle', () =>
                  handleConfirmGoogleRequest(idToken)
                )
              }
              onError={(msg) => setErrorMsg(msg)}
            />
          ) : (
            <Input
              value={password}
              onChange={(text) => {
                setErrorMsg('');
                setPassword(text);
              }}
              placeholder="Enter your password"
              type="password"
              hasError={!!errorMsg}
              onKeyPress={(event: any) => {
                if (
                  !stringIsEmpty(password) &&
                  event.key === 'Enter' &&
                  !errorMsg
                ) {
                  handleConfirmPassword();
                }
              }}
            />
          )}
          {errorMsg ? (
            <span style={{ color: 'red', marginTop: '0.5rem' }}>
              {errorMsg}
            </span>
          ) : null}
        </main>
        <footer>
          <Button onClick={onHide} variant="ghost">
            Cancel
          </Button>
          {!isPasswordless && (
            <Button
              loading={pendingAction === 'handleConfirmPassword'}
              style={{ marginLeft: '1rem' }}
              color={doneColor}
              onClick={handleConfirmPassword}
            >
              Done
            </Button>
          )}
        </footer>
      </LegacyModalLayout>
    </Modal>
  );

  function handleConfirmPassword(
    ...args: Parameters<typeof handleConfirmPasswordRequest>
  ) {
    return runAction('handleConfirmPassword', () =>
      handleConfirmPasswordRequest(...args)
    );
  }

  async function handleConfirmPasswordRequest() {
    const success = await confirmPassword(password);
    if (success) {
      onConfirm();
      onHide();
    } else {
      setErrorMsg('wrong password');
    }
  }

  async function handleConfirmGoogleRequest(idToken: string) {
    setErrorMsg('');
    const success = await confirmPasswordWithGoogle(idToken);
    if (success) {
      onConfirm();
      onHide();
    } else {
      setErrorMsg('That Google account does not match your Twinkle account.');
    }
  }
}
