import React, { useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import GoogleAuthButton from '~/components/GoogleAuthButton';
import Input from '~/components/Texts/Input';
import {
  EmailBounceBanner,
  useEmailDeliveryStatus
} from '~/components/EmailDeliveryNotice';
import {
  errorClass,
  linkButtonClass,
  noteClass
} from '../../../stepStyles';
import { useSignupVoice } from '../../../../signupVoice';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { useAppContext } from '~/contexts';

const GOOGLE_FAILED_KO =
  'Google 계정으로 인증하지 못했습니다. 다른 이메일을 사용해 주세요.';

export default function VerificationInput({
  onRetry,
  email,
  deliveryCheckToken,
  userType,
  onSetVerifiedEmail,
  onGoogleVerified
}: {
  email: string;
  deliveryCheckToken?: string | null;
  userType?: string;
  onRetry: () => void;
  onSetVerifiedEmail: (value: string) => void;
  onGoogleVerified?: (params: {
    email: string;
    givenName?: string;
    familyName?: string;
  }) => void;
}) {
  const { audience, lang, say } = useSignupVoice();
  const [verificationCode, setVerificationCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const verifyEmailViaOTPForSignup = useAppContext(
    (v) => v.requestHelpers.verifyEmailViaOTPForSignup
  );
  const verifySignupEmailWithGoogle = useAppContext(
    (v) => v.requestHelpers.verifySignupEmailWithGoogle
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
        width: '100%'
      }}
    >
      <EmailBounceBanner
        status={deliveryStatus}
        domain={bounceDomain}
        audience={
          audience !== 'parent' && userType === 'student' ? 'student' : 'work'
        }
        lang={lang}
        onUseAnotherEmail={onRetry}
      />
      {deliveryStatus === 'policy_blocked' && onGoogleVerified && (
        <div style={{ marginBottom: '1.2rem', width: '100%' }}>
          <GoogleAuthButton
            mode="verify"
            showDivider={false}
            lang={lang}
            caption={say(
              'If this is a school Google account, you can verify it directly with Google instead:',
              'Google 계정이시면 Google로 바로 인증하실 수 있습니다.'
            )}
            disabled={verifying}
            onCredential={handleGoogleVerify}
            onError={(msg) => setErrorMsg(msg)}
          />
        </div>
      )}
      <Input
        inputMode="numeric"
        autoComplete="one-time-code"
        disabled={verifying}
        type="text"
        maxLength={6}
        placeholder={say('Enter the 6-digit number', '6자리 인증번호')}
        onChange={handleCodeInput}
        value={verificationCode}
      />
      {errorMsg && (
        <p role="alert" className={errorClass} style={{ marginTop: '0.8rem' }}>
          {errorMsg}
        </p>
      )}
      <p className={noteClass} style={{ marginTop: '1.2rem' }}>
        {say(
          "No email? Check that the address is right and your inbox isn't full.",
          '메일이 오지 않았습니까? 주소가 맞는지, 스팸함에 있지 않은지 확인해 주세요.'
        )}{' '}
        <button type="button" onClick={onRetry} className={linkButtonClass}>
          {say('Send it again', '다시 보내기')}
        </button>
      </p>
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
          setErrorMsg(
            say(
              'That is not the number we sent you. Please try again',
              '보내 드린 번호와 다릅니다. 다시 확인해 주세요.'
            )
          );
          setVerifying(false);
        }
      } catch (error: any) {
        setErrorMsg(
          say(
            error?.data?.error || 'Could not check the number. Please try again',
            '번호를 확인하지 못했습니다. 다시 시도해 주세요.'
          )
        );
        setVerifying(false);
      }
    }
  }

  async function handleGoogleVerify(idToken: string) {
    setErrorMsg('');
    setVerifying(true);
    try {
      const result = await verifySignupEmailWithGoogle(idToken);
      if (result?.success && result?.email) {
        onGoogleVerified?.({
          email: result.email,
          givenName: result.givenName,
          familyName: result.familyName
        });
      } else {
        setErrorMsg(
          say(
            'Google email verification failed. Try another email instead.',
            GOOGLE_FAILED_KO
          )
        );
      }
    } catch (error: any) {
      setErrorMsg(
        say(
          getErrorMessage(
            error,
            'Google email verification failed. Try a personal email instead.'
          ),
          GOOGLE_FAILED_KO
        )
      );
    } finally {
      setVerifying(false);
    }
  }
}
