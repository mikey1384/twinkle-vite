import React, { useState, useMemo, useRef } from 'react';
import Input from '~/components/Texts/Input';
import Button from '~/components/Button';
import {
  EmailDomainHintBanner,
  useEmailDomainHint
} from '~/components/EmailDeliveryNotice';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { isValidEmailAddress } from '~/helpers/stringHelpers';
import { useAppContext } from '~/contexts';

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
  const [sendingEmail, setSendingEmail] = useState(false);
  const sendingEmailRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState('');
  const emailIsValid = useMemo(() => isValidEmailAddress(email), [email]);
  const { domain: hintDomain, hint } = useEmailDomainHint(email);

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
    </div>
  );

  async function handleConfirmEmail(email: string) {
    if (sendingEmailRef.current) return;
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
    }
  }
}
