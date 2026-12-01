import React, { useMemo, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import GoogleAuthButton from '~/components/GoogleAuthButton';
import Input from '~/components/Texts/Input';
import {
  EmailBounceBanner,
  useEmailDeliveryStatus
} from '~/components/EmailDeliveryNotice';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { useAppContext, useKeyContext } from '~/contexts';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

export default function VerificationCodeInput({
  onRetry,
  email,
  deliveryCheckToken
}: {
  email: string;
  deliveryCheckToken?: string | null;
  onRetry: () => void;
}) {
  const linkRole = useRoleColor('link', { fallback: 'logoBlue' });
  const [verificationCode, setVerificationCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const verifyEmailViaOTP = useAppContext(
    (v) => v.requestHelpers.verifyEmailViaOTP
  );
  const verifyEmailWithGoogle = useAppContext(
    (v) => v.requestHelpers.verifyEmailWithGoogle
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const userId = useKeyContext((v) => v.myState.userId);
  const linkColor = useMemo(
    () => linkRole.getColor() || Color.logoBlue(),
    [linkRole]
  );
  const { status: deliveryStatus, domain: bounceDomain } =
    useEmailDeliveryStatus(deliveryCheckToken);

  return (
    <ErrorBoundary
      componentPath="MissionModule/Email/EmailVerifier/VerificationCodeInput"
      style={{
        marginTop: '1rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%'
      }}
    >
      <EmailBounceBanner
        status={deliveryStatus}
        domain={bounceDomain}
        onUseAnotherEmail={onRetry}
      />
      {deliveryStatus === 'policy_blocked' && (
        <div style={{ marginBottom: '1.2rem', width: '100%' }}>
          <GoogleAuthButton
            mode="verify"
            showDivider={false}
            caption="If this is a school Google account, you can verify it directly with Google instead:"
            disabled={verifying}
            onCredential={handleGoogleVerify}
            onError={(msg) => setErrorMsg(msg)}
          />
        </div>
      )}
      <Input
        className={css`
          width: 50%;
          @media (max-width: ${mobileMaxWidth}) {
            width: 100%;
          }
        `}
        disabled={verifying}
        type="text"
        maxLength={6}
        placeholder="Enter the 6-digit number"
        onChange={handleCodeInput}
        value={verificationCode}
      />
      {errorMsg && (
        <p
          style={{
            color: Color.red(),
            fontWeight: 'bold',
            fontSize: '1.3rem',
            marginTop: '0.5rem',
            marginBottom: '0.5rem'
          }}
        >
          {errorMsg}
        </p>
      )}
      <p
        onClick={onRetry}
        style={{
          marginTop: '0.5rem',
          cursor: 'pointer',
          color: linkColor
        }}
        className={css`
          font-size: 1.3rem;
          &:hover {
            text-decoration: underline;
          }
        `}
      >{`Didn't receive an email? Make sure your email is correct and that your inbox isn't full. Tap here and we'll resend the email.`}</p>
    </ErrorBoundary>
  );

  async function handleCodeInput(text: string) {
    setErrorMsg('');
    setVerificationCode(text);
    if (text.length === 6) {
      setVerifying(true);
      const success = await verifyEmailViaOTP({ otp: text, email });
      if (success) {
        setVerifying(false);
        onSetUserState({
          userId,
          newState: { verifiedEmail: email, emailMissionAttempted: true }
        });
      } else {
        setErrorMsg(`That is not the number we sent you. Please try again`);
        setVerifying(false);
      }
    }
  }

  async function handleGoogleVerify(idToken: string) {
    setErrorMsg('');
    setVerifying(true);
    try {
      const result = await verifyEmailWithGoogle(idToken);
      if (result?.success && result?.email) {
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
          'Google email verification failed. Try a personal email instead.'
        )
      );
    } finally {
      setVerifying(false);
    }
  }
}
