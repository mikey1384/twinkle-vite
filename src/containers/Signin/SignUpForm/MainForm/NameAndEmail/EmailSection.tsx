import React, { useEffect, useRef, useState } from 'react';
import Button from '~/components/Button';
import GoogleAuthButton from '~/components/GoogleAuthButton';
import Input from '~/components/Texts/Input';
import {
  EmailDomainHintBanner,
  EmailTypoBanner,
  useEmailDomainHint
} from '~/components/EmailDeliveryNotice';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { isValidEmailAddress } from '~/helpers/stringHelpers';
import { useAppContext } from '~/contexts';
import { useSaidError, useSignupVoice } from '../../../signupVoice';
import { errorClass } from '../../stepStyles';
import { SITE_NAME } from '~/constants/siteBrand';

const SEND_FAILED = 'An error occurred while sending a verification email';
const SEND_FAILED_KO =
  '인증 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.';
const GOOGLE_FAILED_KO =
  'Google 계정으로 인증하지 못했습니다. 다른 이메일을 사용해 주세요.';
const emailIsNeededInCaseLabel =
  'Email is needed in case you forget your password';
const emailYoursOrYourParentsLabel = `Email (yours or your parent's)`;

export default function EmailSection({
  email,
  onSetEmail,
  onSetHasEmailError,
  onSetEmailSent,
  onSetDeliveryCheckToken,
  onGoogleVerified,
  userType
}: {
  email: string;
  onSetEmail: (value: string) => void;
  onSetHasEmailError: (value: boolean) => void;
  onSetEmailSent: (value: boolean) => void;
  onSetDeliveryCheckToken: (value: string | null) => void;
  onGoogleVerified?: (params: {
    email: string;
    givenName?: string;
    familyName?: string;
  }) => void;
  userType: string;
}) {
  const { audience, lang, say } = useSignupVoice();
  // a member's own or their parent's; everyone else gives their own
  const isMember = userType === 'student' && audience !== 'parent';
  const sendingEmailRef = useRef(false);
  const sendVerificationOTPEmailForSignup = useAppContext(
    (v) => v.requestHelpers.sendVerificationOTPEmailForSignup
  );
  const verifySignupEmailWithGoogle = useAppContext(
    (v) => v.requestHelpers.verifySignupEmailWithGoogle
  );
  const [emailErrorMsg, setEmailErrorMsg] = useSaidError();
  const [sendingEmail, setSendingEmail] = useState(false);
  const [verifyingGoogle, setVerifyingGoogle] = useState(false);
  const [sendVerificationButtonShown, setSendVerificationButtonShown] =
    useState(false);
  const {
    domain: hintDomain,
    hint,
    suggestion,
    undeliverable
  } = useEmailDomainHint(email);

  useEffect(() => {
    setSendVerificationButtonShown(false);
    const timer = setTimeout(() => {
      if (email) {
        if (!isValidEmailAddress(email)) {
          setEmailErrorMsg(
            'Invalid email address',
            '이메일 주소를 확인해 주세요.'
          );
          onSetHasEmailError(true);
        } else {
          setSendVerificationButtonShown(true);
        }
      }
    }, 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email, onSetHasEmailError, userType]);

  return (
    <section style={{ marginTop: '1.4rem' }}>
      <label htmlFor="signup-email">
        {isMember
          ? emailYoursOrYourParentsLabel
          : audience === 'parent'
            ? say('Your email', '이메일')
            : say('Work email', '업무용 이메일')}
      </label>
      <Input
        id="signup-email"
        value={email}
        hasError={!!emailErrorMsg}
        placeholder={
          isMember
            ? emailIsNeededInCaseLabel
            : audience === 'parent'
              ? say('We’ll send a code to check it', '인증번호를 보내 드립니다')
              : say(
                  `Your ${SITE_NAME} email address`,
                  '인증번호를 보내 드립니다'
                )
        }
        onChange={(text) => {
          setEmailErrorMsg('');
          onSetEmail(text.trim());
        }}
        type="email"
        onKeyDown={(event: React.KeyboardEvent) => {
          if (
            event.key === 'Enter' &&
            sendVerificationButtonShown &&
            !sendingEmail
          ) {
            handleConfirmEmail(email);
          }
        }}
      />
      <EmailTypoBanner
        email={email}
        domain={hintDomain}
        suggestion={suggestion}
        undeliverable={undeliverable}
        onFix={handleFixEmail}
        lang={lang}
      />
      <EmailDomainHintBanner
        hint={hint}
        domain={hintDomain}
        audience={isMember ? 'student' : 'work'}
        lang={lang}
      />
      {sendVerificationButtonShown && (
        <div
          style={{ display: 'flex', width: '100%', justifyContent: 'center' }}
        >
          <Button
            style={{ marginTop: '1.2rem' }}
            stretch
            variant="soft"
            loading={sendingEmail}
            onClick={() => handleConfirmEmail(email)}
          >
            {say('Send verification email', '인증 메일 보내기')}
          </Button>
        </div>
      )}
      {onGoogleVerified && (
        <GoogleAuthButton
          mode="verify"
          lang={lang}
          caption={
            lang === 'ko'
              ? 'Google 계정이 있으시면 메일을 기다리지 않고 바로 인증하실 수 있습니다.'
              : hint
                ? 'Using a school Google email? Verify directly with Google — no email needed.'
                : 'Have a Google or school Google account? Verify instantly without waiting for an email.'
          }
          disabled={sendingEmail || verifyingGoogle}
          onCredential={handleGoogleVerify}
          onError={(msg) => setEmailErrorMsg(msg)}
        />
      )}
      {emailErrorMsg && (
        <p role="alert" className={errorClass}>
          {emailErrorMsg}
        </p>
      )}
    </section>
  );

  function handleFixEmail(fixed: string) {
    setEmailErrorMsg('');
    onSetEmail(fixed);
  }

  async function handleGoogleVerify(idToken: string) {
    setEmailErrorMsg('');
    try {
      setVerifyingGoogle(true);
      const result = await verifySignupEmailWithGoogle(idToken);
      if (result?.success && result?.email) {
        onGoogleVerified?.({
          email: result.email,
          givenName: result.givenName,
          familyName: result.familyName
        });
      } else {
        setEmailErrorMsg(
          'Google email verification failed. Try a personal email instead.',
          GOOGLE_FAILED_KO
        );
      }
    } catch (error: any) {
      setEmailErrorMsg(
        getErrorMessage(
          error,
          'Google email verification failed. If your school blocks Google sign-in, try a personal email instead.'
        ),
        GOOGLE_FAILED_KO
      );
    } finally {
      setVerifyingGoogle(false);
    }
  }

  async function handleConfirmEmail(email: string) {
    if (sendingEmailRef.current) return;
    setEmailErrorMsg('');
    try {
      sendingEmailRef.current = true;
      setSendingEmail(true);
      const result = await sendVerificationOTPEmailForSignup(email);
      sendingEmailRef.current = false;
      setSendingEmail(false);
      if (result?.success) {
        onSetDeliveryCheckToken(result.deliveryCheckToken || null);
        onSetEmailSent(true);
      } else {
        sendingEmailRef.current = false;
        setSendingEmail(false);
        setEmailErrorMsg(SEND_FAILED, SEND_FAILED_KO);
      }
    } catch (error) {
      console.error(error);
      setEmailErrorMsg(SEND_FAILED, SEND_FAILED_KO);
    } finally {
      sendingEmailRef.current = false;
      setSendingEmail(false);
    }
  }
}
