import React, { useEffect, useRef, useState } from 'react';
import Button from '~/components/Button';
import Input from '~/components/Texts/Input';
import {
  EmailDomainHintBanner,
  useEmailDomainHint
} from '~/components/EmailDeliveryNotice';
import { isValidEmailAddress } from '~/helpers/stringHelpers';
import { useAppContext } from '~/contexts';
import { SITE_NAME } from '~/constants/siteBrand';

const emailIsNeededInCaseLabel =
  'Email is needed in case you forget your password';
const emailYoursOrYourParentsLabel = `Email (yours or your parent's)`;

export default function EmailSection({
  email,
  onSetEmail,
  onSetHasEmailError,
  onSetEmailSent,
  onSetDeliveryCheckToken,
  userType
}: {
  email: string;
  onSetEmail: (value: string) => void;
  onSetHasEmailError: (value: boolean) => void;
  onSetEmailSent: (value: boolean) => void;
  onSetDeliveryCheckToken: (value: string | null) => void;
  userType: string;
}) {
  const sendingEmailRef = useRef(false);
  const sendVerificationOTPEmailForSignup = useAppContext(
    (v) => v.requestHelpers.sendVerificationOTPEmailForSignup
  );
  const [emailErrorMsg, setEmailErrorMsg] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [sendVerificationButtonShown, setSendVerificationButtonShown] =
    useState(false);
  const { domain: hintDomain, hint } = useEmailDomainHint(email);

  useEffect(() => {
    setSendVerificationButtonShown(false);
    const timer = setTimeout(() => {
      if (email) {
        if (!isValidEmailAddress(email)) {
          setEmailErrorMsg('Invalid email address');
          onSetHasEmailError(true);
        } else {
          setSendVerificationButtonShown(true);
        }
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [email, onSetHasEmailError, userType]);

  return (
    <section style={{ marginTop: '2rem' }}>
      <label>
        {userType === 'student'
          ? emailYoursOrYourParentsLabel
          : 'Work Email Address'}
      </label>
      <Input
        value={email}
        hasError={!!emailErrorMsg}
        placeholder={
          userType === 'student'
            ? emailIsNeededInCaseLabel
            : `Your ${SITE_NAME} email address`
        }
        onChange={(text) => {
          setEmailErrorMsg('');
          onSetEmail(text.trim());
        }}
        type="email"
      />
      <EmailDomainHintBanner
        hint={hint}
        domain={hintDomain}
        audience={userType === 'student' ? 'student' : 'work'}
      />
      {sendVerificationButtonShown && (
        <div
          style={{ display: 'flex', width: '100%', justifyContent: 'center' }}
        >
          <Button
            style={{ marginTop: '1.5rem' }}
            variant="soft"
            tone="raised"
            color="logoBlue"
            loading={sendingEmail}
            onClick={() => handleConfirmEmail(email)}
          >
            Send verification email
          </Button>
        </div>
      )}
      <p style={{ color: 'red' }}>{emailErrorMsg}</p>
    </section>
  );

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
        setEmailErrorMsg(
          'An error occurred while sending a verification email'
        );
      }
    } catch (error) {
      console.error(error);
      setEmailErrorMsg('An error occurred while sending a verification email');
    } finally {
      sendingEmailRef.current = false;
      setSendingEmail(false);
    }
  }
}
