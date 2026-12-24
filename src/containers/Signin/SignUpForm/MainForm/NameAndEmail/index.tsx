import React, { useEffect, useState } from 'react';
import Input from '~/components/Texts/Input';
import EmailSection from './EmailSection';
import Verifier from './Verifier';
import FullName, { BranchName } from '../FullName';
import { isFullName, joinName, useSignupVoice } from '../../../signupVoice';
import { stringIsEmpty, isValidEmailAddress } from '~/helpers/stringHelpers';
import { css } from '@emotion/css';
import {
  errorClass,
  fieldRowClass,
  linkButtonClass,
  successClass
} from '../../stepStyles';

const firstNameLabel = 'First name';
const lastNameLabel = 'Last name';
const whatIsYourFirstNameLabel = 'What is your first name?';
const whatIsYourLastNameLabel = 'What is your last name?';

export default function UsernamePassword({
  classLabel,
  branchName,
  firstname,
  lastname,
  email,
  verifiedEmail,
  onSetBranchName,
  onSetClassLabel,
  onSetFirstname,
  onSetLastname,
  onSetEmail,
  onSetVerifiedEmail,
  onSetHasEmailError,
  onSetHasNameError,
  userType
}: {
  classLabel: string;
  branchName: string;
  firstname: string;
  lastname: string;
  email: string;
  verifiedEmail: string;
  onSetBranchName: (value: string) => void;
  onSetClassLabel: (value: string) => void;
  onSetFirstname: (value: string) => void;
  onSetLastname: (value: string) => void;
  onSetEmail: (value: string) => void;
  onSetVerifiedEmail: (value: string) => void;
  onSetHasEmailError: (value: boolean) => void;
  onSetHasNameError: (value: boolean) => void;
  userType: string;
}) {
  const { audience, say } = useSignupVoice();
  const hasFullName = audience === 'parent' || audience === 'staff';
  const [firstnameErrorMsg, setFirstnameErrorMsg] = useState('');
  const [lastnameErrorMsg, setLastnameErrorMsg] = useState('');
  const [isLastnameHighlighted, setIsLastnameHighlighted] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [deliveryCheckToken, setDeliveryCheckToken] = useState<string | null>(
    null
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      if (firstname && stringIsEmpty(lastname)) {
        setIsLastnameHighlighted(true);
      } else {
        setIsLastnameHighlighted(false);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [firstname, lastname]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (firstname || lastname) {
        const isValid = hasFullName ? isFullName : isValidRealname;
        const hasFirstNameError = !!(firstname && !isValid(firstname));
        const hasLastNameError = !!(lastname && !isValid(lastname));

        onSetHasNameError(hasFirstNameError || hasLastNameError);

        setFirstnameErrorMsg(hasFirstNameError ? 'Invalid first name' : '');
        setLastnameErrorMsg(hasLastNameError ? 'Invalid last name' : '');
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [firstname, hasFullName, lastname, onSetHasNameError]);

  useEffect(() => {
    if (stringIsEmpty(email) || isValidEmailAddress(email)) {
      onSetHasEmailError(false);
    }
  }, [firstname, lastname, email, onSetHasEmailError]);

  function isValidRealname(realName: string) {
    const pattern = new RegExp(/^[a-zA-Z]+((\s|-|')[a-zA-Z]+)?$/);
    return pattern.test(realName);
  }

  function handleGoogleEmailVerified({
    email: googleEmail,
    givenName,
    familyName
  }: {
    email: string;
    givenName?: string;
    familyName?: string;
  }) {
    onSetEmail(googleEmail);
    onSetVerifiedEmail(googleEmail);
    onSetHasEmailError(false);
    setEmailSent(false);
    setDeliveryCheckToken(null);
    if (hasFullName) {
      if (!firstname) onSetFirstname(joinName(givenName, familyName));
      return;
    }
    if (!firstname && givenName && isValidRealname(givenName)) {
      onSetFirstname(givenName);
    }
    if (!lastname && familyName && isValidRealname(familyName)) {
      onSetLastname(familyName);
    }
  }

  return (
    <div>
      {hasFullName ? (
        <section className={fullNameClass}>
          <FullName
            name={firstname}
            hasError={!!firstnameErrorMsg}
            onSetName={(name) => {
              setFirstnameErrorMsg('');
              onSetFirstname(name);
            }}
          />
          {audience === 'staff' && (
            <BranchName
              branchName={branchName}
              onSetBranchName={onSetBranchName}
            />
          )}
        </section>
      ) : userType === 'mentor' ? (
        <section>
          <p
            className={sayClass}
          >
            Hi, my name is
          </p>
          <div className={fieldRowClass} style={{ marginBottom: '2rem' }}>
            <div>
              <label htmlFor="signup-first-name">
                First name
              </label>
              <Input
                id="signup-first-name"
                maxLength={30}
                hasError={!!firstnameErrorMsg}
                value={firstname}
                placeholder="First name"
                onChange={(text) => {
                  setFirstnameErrorMsg('');
                  onSetFirstname(text);
                }}
              />
              {firstnameErrorMsg && (
                <p className={errorClass}>{firstnameErrorMsg}</p>
              )}
            </div>
            <div>
              <label htmlFor="signup-last-name">
                Last name
              </label>
              <Input
                id="signup-last-name"
                maxLength={30}
                hasError={!!lastnameErrorMsg}
                value={lastname}
                placeholder="Last name"
                onChange={(text) => {
                  setLastnameErrorMsg('');
                  onSetLastname(text.trim());
                }}
              />
              {lastnameErrorMsg && (
                <p className={errorClass}>{lastnameErrorMsg}</p>
              )}
            </div>
          </div>
          <p
            className={sayClass}
          >
            {`and I'm a teacher at`}
          </p>
          <div className={fieldRowClass} style={{ marginBottom: '2rem' }}>
            <div>
              <label htmlFor="signup-class-name">
                Class name
              </label>
              <Input
                id="signup-class-name"
                maxLength={50}
                placeholder="Class name"
                onChange={onSetClassLabel}
                value={classLabel}
              />
            </div>
            <div>
              <label htmlFor="signup-branch-name">
                Branch name
              </label>
              <Input
                id="signup-branch-name"
                maxLength={50}
                placeholder="Branch name"
                onChange={onSetBranchName}
                value={branchName}
              />
            </div>
          </div>
          <p className={sayClass}>
            I would like to request a teacher account.
          </p>
        </section>
      ) : (
        <div>
          <section>
            <label htmlFor="signup-first-name">{firstNameLabel}</label>
            <Input
              id="signup-first-name"
              maxLength={30}
              hasError={!!firstnameErrorMsg}
              value={firstname}
              placeholder={whatIsYourFirstNameLabel}
              onChange={(text) => {
                setFirstnameErrorMsg('');
                onSetFirstname(text);
              }}
            />
            {firstnameErrorMsg && (
              <p className={errorClass}>{firstnameErrorMsg}</p>
            )}
          </section>
          <section style={{ marginTop: '1rem' }}>
            <label htmlFor="signup-last-name">{lastNameLabel}</label>
            <Input
              id="signup-last-name"
              maxLength={30}
              isHighlighted={isLastnameHighlighted}
              hasError={!!lastnameErrorMsg}
              value={lastname}
              placeholder={whatIsYourLastNameLabel}
              onChange={(text) => {
                setLastnameErrorMsg('');
                onSetLastname(text.trim());
              }}
            />
            {lastnameErrorMsg && (
              <p className={errorClass}>{lastnameErrorMsg}</p>
            )}
          </section>
        </div>
      )}
      {verifiedEmail ? (
        <div
          style={{ marginTop: '2rem' }}
        >
          <p className={successClass}>
            {say(
              "Email verified. You're all set to create your account!",
              '이메일을 확인했습니다. 이제 계정을 만드실 수 있습니다.'
            )}
          </p>
          <div style={{ marginTop: '1.3rem' }}>
            <button
              type="button"
              className={linkButtonClass}
              onClick={() => {
                onSetEmail('');
                onSetVerifiedEmail('');
                setEmailSent(false);
                setDeliveryCheckToken(null);
              }}
            >
              {say('Use another email address', '다른 이메일 사용하기')}
            </button>
          </div>
        </div>
      ) : emailSent ? (
        <Verifier
          email={email}
          deliveryCheckToken={deliveryCheckToken}
          userType={userType}
          onSetEmailSent={(sent) => {
            setEmailSent(sent);
            if (!sent) setDeliveryCheckToken(null);
          }}
          onSetVerifiedEmail={onSetVerifiedEmail}
          onGoogleVerified={handleGoogleEmailVerified}
        />
      ) : (
        <EmailSection
          email={email}
          onSetEmail={onSetEmail}
          onSetEmailSent={setEmailSent}
          onSetDeliveryCheckToken={setDeliveryCheckToken}
          onSetHasEmailError={onSetHasEmailError}
          onGoogleVerified={handleGoogleEmailVerified}
          userType={userType}
        />
      )}
    </div>
  );
}

const fullNameClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(14 * var(--px));
`;

const sayClass = css`
  margin: 0 0 calc(10 * var(--px));
  font-size: calc(17 * var(--px));
  font-weight: 700;
  color: var(--tw-ink, #0f172a);
`;
