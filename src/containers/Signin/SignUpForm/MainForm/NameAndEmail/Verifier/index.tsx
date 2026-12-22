import React from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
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
  return (
    <ErrorBoundary componentPath="Signin/SignUpForm/MainForm/NameAndEmail/Verifier">
      <p className={bodyClass} style={{ marginTop: '2rem' }}>
        We sent a 6-digit number to{' '}
        <button
          type="button"
          onClick={handleEmailClick}
          className={linkButtonClass}
        >
          {email}
        </button>
        . Type it below.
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
