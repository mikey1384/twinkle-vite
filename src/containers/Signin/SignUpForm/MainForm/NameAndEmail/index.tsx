import React, { useEffect, useState } from 'react';
import Input from '~/components/Texts/Input';
import EmailSection from './EmailSection';
import Verifier from './Verifier';import { stringIsEmpty, isValidEmailAddress } from '~/helpers/stringHelpers';
import { css } from '@emotion/css';
import { useAppContext } from '~/contexts';
import {
  errorClass,
  fieldRowClass,
  linkButtonClass,
  successClass
} from '../../stepStyles';
import ClassHint from '~/containers/Classrooms/ClassHint';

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
  const onCloseSigninModal = useAppContext(
    (v) => v.user.actions.onCloseSigninModal
  );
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
        const hasFirstNameError = !!(firstname && !isValidRealname(firstname));
        const hasLastNameError = !!(lastname && !isValidRealname(lastname));

        onSetHasNameError(hasFirstNameError || hasLastNameError);

        setFirstnameErrorMsg(hasFirstNameError ? 'Invalid first name' : '');
        setLastnameErrorMsg(hasLastNameError ? 'Invalid last name' : '');
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [firstname, lastname, onSetHasNameError]);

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
    if (!firstname && givenName && isValidRealname(givenName)) {
      onSetFirstname(givenName);
    }
    if (!lastname && familyName && isValidRealname(familyName)) {
      onSetLastname(familyName);
    }
  }

  return (
    <div>
      {userType === 'mentor' ? (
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
            Email verified. You're all set to create your account!
          </p>
          {/* one quiet line, once, for a mailbox that already signed up
              several accounts (Classrooms/ClassHint.tsx) */}
          <ClassHint
            kind="a"
            email={verifiedEmail}
            onNavigate={onCloseSigninModal}
          />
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
              Use another email address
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

const sayClass = css`
  margin: 0 0 calc(10 * var(--px));
  font-size: calc(17 * var(--px));
  font-weight: 700;
  color: var(--tw-ink, #0f172a);
`;
