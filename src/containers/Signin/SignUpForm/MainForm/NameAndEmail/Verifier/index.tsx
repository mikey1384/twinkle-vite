import React from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useSignupVoice } from '../../../../signupVoice';
import { bodyClass, linkButtonClass } from '../../../stepStyles';
import VerificationInput from './VerificationInput';

export default function Verifier({
  email,
  deliveryCheckToken,
  userType,
  onSetEmailSent,
  onSetVerifiedEmail,
  onGoogleVerified
}: {
  email: string;
  deliveryCheckToken?: string | null;
  userType?: string;
  onSetEmailSent: (value: boolean) => void;
  onSetVerifiedEmail: (value: string) => void;
  onGoogleVerified?: (params: {
    email: string;
    givenName?: string;
    familyName?: string;
  }) => void;
}) {
  const { say } = useSignupVoice();
  return (
    <ErrorBoundary componentPath="Signin/SignUpForm/MainForm/NameAndEmail/Verifier">
      <p className={bodyClass} style={{ marginTop: '2rem' }}>
        {say('We sent a 6-digit number to ', '')}
        <button
          type="button"
          onClick={handleEmailClick}
          className={linkButtonClass}
        >
          {email}
        </button>
        {say('. Type it below.', '로 6자리 인증번호를 보냈습니다. 아래에 입력해 주세요.')}
      </p>
      <VerificationInput
        email={email}
        deliveryCheckToken={deliveryCheckToken}
        userType={userType}
        onRetry={() => onSetEmailSent(false)}
        onSetVerifiedEmail={onSetVerifiedEmail}
        onGoogleVerified={onGoogleVerified}
      />
    </ErrorBoundary>
  );

  function handleEmailClick() {
    const emailProvider = 'http://www.' + email.split('@')[1];
    window.open(emailProvider);
  }
}
