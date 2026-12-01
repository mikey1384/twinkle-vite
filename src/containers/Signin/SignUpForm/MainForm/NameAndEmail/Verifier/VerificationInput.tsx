import React, { useMemo, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Input from '~/components/Texts/Input';
import {
  EmailBounceBanner,
  useEmailDeliveryStatus
} from '~/components/EmailDeliveryNotice';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { useAppContext } from '~/contexts';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

export default function VerificationInput({
  onRetry,
  email,
  deliveryCheckToken,
  userType,
  onSetVerifiedEmail
}: {
  email: string;
  deliveryCheckToken?: string | null;
  userType?: string;
  onRetry: () => void;
  onSetVerifiedEmail: (value: string) => void;
}) {
  const linkRole = useRoleColor('link', { fallback: 'logoBlue' });
  const linkColor = useMemo(
    () => linkRole.getColor() || Color.logoBlue(),
    [linkRole]
  );
  const [verificationCode, setVerificationCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const verifyEmailViaOTPForSignup = useAppContext(
    (v) => v.requestHelpers.verifyEmailViaOTPForSignup
  );
  const { status: deliveryStatus, domain: bounceDomain } =
    useEmailDeliveryStatus(deliveryCheckToken);

  return (
    <ErrorBoundary
      componentPath="Signin/SignUpForm/MainForm/NameAndEmail/Verifier/VerificationInput"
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
        audience={userType === 'student' ? 'student' : 'work'}
        onUseAnotherEmail={onRetry}
      />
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
      try {
        const success = await verifyEmailViaOTPForSignup({ otp: text, email });
        if (success) {
          setVerifying(false);
          onSetVerifiedEmail(email);
        } else {
          setErrorMsg(`That is not the number we sent you. Please try again`);
          setVerifying(false);
        }
      } catch (error: any) {
        setErrorMsg(error?.data?.error);
        setVerifying(false);
      }
    }
  }
}
