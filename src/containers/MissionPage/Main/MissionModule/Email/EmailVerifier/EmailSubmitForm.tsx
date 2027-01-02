import React, { useState, useMemo, useRef } from 'react';
import Input from '~/components/Texts/Input';
import Button from '~/components/Button';
import GoogleAuthButton from '~/components/GoogleAuthButton';
import {
  EmailDomainHintBanner,
  EmailTypoBanner,
  useEmailDomainHint
} from '~/components/EmailDeliveryNotice';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { isValidEmailAddress } from '~/helpers/stringHelpers';
import { useAppContext, useKeyContext } from '~/contexts';

export default function EmailSubmitForm({
  email,
  onSetEmail,
  onSetEmailSent,
  onSetDeliveryCheckToken,
  submitButtonColor
}: {
  email: string;
  onSetEmailSent: (value: boolean) => void;
  onSetDeliveryCheckToken: (value: string | null) => void;
  onSetEmail: (value: string) => void;
  submitButtonColor: string;
}) {
  const sendVerificationOTPEmail = useAppContext(
    (v) => v.requestHelpers.sendVerificationOTPEmail
  );
  const verifyEmailWithGoogle = useAppContext(
    (v) => v.requestHelpers.verifyEmailWithGoogle
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const userId = useKeyContext((v) => v.myState.userId);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [verifyingGoogle, setVerifyingGoogle] = useState(false);
  const sendingEmailRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState('');
  const emailIsValid = useMemo(() => isValidEmailAddress(email), [email]);
  const {
    domain: hintDomain,
    hint,
    suggestion,
    undeliverable
  } = useEmailDomainHint(email);

  return (
    <div
      style={{
        marginTop: '1rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%'
      }}
    >
      <Input
        className={css`
          width: 50%;
          @media (max-width: ${mobileMaxWidth}) {
            width: 100%;
          }
        `}
        disabled={sendingEmail}
        type="email"
        maxLength={100}
        placeholder="somebody@something.com"
        onChange={onSetEmail}
        value={email}
      />
      <EmailTypoBanner
        email={email}
        domain={hintDomain}
        suggestion={suggestion}
        undeliverable={undeliverable}
        onFix={onSetEmail}
      />
      <EmailDomainHintBanner
        hint={hint}
        domain={hintDomain}
        style={{ width: '100%', maxWidth: '52rem' }}
      />
      <div style={{ marginTop: '1.5rem' }}>
        {errorMsg && <p style={{ color: Color.red() }}>{errorMsg}</p>}
        <Button
          disabled={!emailIsValid}
          loading={sendingEmail}
          style={{ fontSize: '1.7rem' }}
          variant="solid"
          color={submitButtonColor}
          onClick={() => handleConfirmEmail(email)}
        >
          {/* Button shows the spinner while loading */}
          {sendingEmail ? (
            'One moment...'
          ) : (
            'Submit'
          )}
        </Button>
      </div>
      <GoogleAuthButton
        mode="verify"
        caption={
          hint
            ? 'Using a school Google email? Verify directly with Google — no email needed.'
            : 'Have a Google or school Google account? Verify instantly without waiting for an email.'
        }
        disabled={sendingEmail || verifyingGoogle}
        onCredential={handleGoogleVerify}
        onError={(msg) => setErrorMsg(msg)}
      />
    </div>
  );

  async function handleGoogleVerify(idToken: string) {
    setErrorMsg('');
    try {
      setVerifyingGoogle(true);
      const result = await verifyEmailWithGoogle(idToken);
      if (result?.success && result?.email) {
        onSetEmail(result.email);
        onSetUserState({
          userId,
          newState: {
            verifiedEmail: result.email,
            emailMissionAttempted: true
          }
        });
      } else {
        setErrorMsg('Google email verification failed. Try another email instead.');
      }
    } catch (error: any) {
      setErrorMsg(
        getErrorMessage(
          error,
          'Google email verification failed. If your school blocks Google sign-in, try a personal email instead.'
        )
      );
    } finally {
      setVerifyingGoogle(false);
    }
  }

  async function handleConfirmEmail(email: string) {
    if (sendingEmailRef.current) return;
    setErrorMsg('');
    try {
      sendingEmailRef.current = true;
      setSendingEmail(true);
      const result = await sendVerificationOTPEmail(email);
      sendingEmailRef.current = false;
      setSendingEmail(false);
      if (result?.success) {
        onSetDeliveryCheckToken(result.deliveryCheckToken || null);
        onSetEmailSent(true);
      } else {
        setErrorMsg('An error occurred while sending a verification email');
      }
    } catch (error) {
      sendingEmailRef.current = false;
      setSendingEmail(false);
      console.error(error);
      setErrorMsg(
        getErrorMessage(
          error,
          'An error occurred while sending a verification email'
        )
      );
    }
  }
}
