import { clearAppReferral, getReferralBuildId } from '~/helpers/appReferral';
import React, { useEffect, useMemo, useState } from 'react';
import Username from './Username';
import Password from './Password';
import NameAndEmail from './NameAndEmail';
import FriendCodeField from './FriendCodeField';
import TwinkleWorldChoice from '~/components/TwinkleWorldChoice';
import { useToast } from '~/contexts/Toast';
import { signupEmailEligibility, twinkleWorldCopy } from '~/helpers/twinkleWorldEmail';
import Button from '~/components/Button';
import GoogleAuthButton, {
  useGoogleOAuthClientId
} from '~/components/GoogleAuthButton';
import Icon from '~/components/Icon';
import Input from '~/components/Texts/Input';
import ModalFooter from '~/components/Modal/Footer';
import { useAppContext } from '~/contexts';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { setAnalyticsUser, trackEvent } from '~/helpers/analytics';
import { borderRadius, Color, mobileMaxWidth } from '~/constants/css';
import { clearGuardianConsent, clearSignupInvite } from '~/helpers/signupPasses';
import {
  clearAmbassadorAttribution,
  getStoredAmbassadorAttribution,
  normalizeReferralCode
} from '~/helpers/ambassadorAttribution';
import { css } from '@emotion/css';
const createMyAccountLabel = 'Create my account!';
const passwordPages = ['username', 'password', 'name_and_email'];
const titles: {
  [key: string]: string;
} = {
  choose_method: 'How would you like to sign up?',
  google_finish: 'Almost done! Pick your username',
  username: 'What is your username going to be?',
  password: 'Set a password',
  name_and_email: 'What is your name and your email?'
};

function isValidRealname(realName: string) {
  return /^[a-zA-Z]+((\s|-|')[a-zA-Z]+)?$/.test(realName);
}

export default function MainForm({
  branchName,
  classLabel,
  firstname,
  lastname,
  username,
  password,
  email,
  verifiedEmail,
  isGoogleSignup,
  reenteredPassword,
  isUsernameAvailable,
  hasEmailError,
  hasNameError,
  onBackToSelection,
  onNeedsGuardian,
  onShowLoginForm,
  onSetBranchName,
  onSetClassLabel,
  onSetFirstname,
  onSetLastname,
  onSetHasEmailError,
  onSetHasNameError,
  onSetEmail,
  onSetVerifiedEmail,
  onSetIsGoogleSignup,
  onApplyGoogleIdentity,
  onSetIsUsernameAvailable,
  onSetPassword,
  onSetReenteredPassword,
  onSetUsername,
  passphrase,
  invite,
  birthYear,
  birthMonth,
  birthDate,
  guardianConsent,
  userType
}: {
  branchName: string;
  classLabel: string;
  firstname: string;
  lastname: string;
  username: string;
  password: string;
  email: string;
  verifiedEmail: string;
  isGoogleSignup: boolean;
  reenteredPassword: string;
  isUsernameAvailable: boolean;
  hasEmailError: boolean;
  hasNameError: boolean;
  onBackToSelection: () => void;
  // the server still counts this sign-up as under 14
  onNeedsGuardian: () => void;
  onShowLoginForm: () => void;
  onSetBranchName: (branchName: string) => void;
  onSetClassLabel: (classLabel: string) => void;
  onSetEmail: (email: string) => void;
  onSetVerifiedEmail: (email: string) => void;
  onSetIsGoogleSignup: (value: boolean) => void;
  onApplyGoogleIdentity: (params: {
    email: string;
    givenName?: string;
    familyName?: string;
  }) => void;
  onSetFirstname: (firstname: string) => void;
  onSetLastname: (lastname: string) => void;
  onSetHasEmailError: (hasError: boolean) => void;
  onSetHasNameError: (hasError: boolean) => void;
  onSetIsUsernameAvailable: (isAvailable: boolean) => void;
  onSetPassword: (password: string) => void;
  onSetReenteredPassword: (password: string) => void;
  onSetUsername: (username: string) => void;
  passphrase: string;
  invite?: string;
  birthYear?: number;
  birthMonth?: number;
  birthDate?: string;
  guardianConsent?: { consentId: number; secret: string };
  userType: string;
}) {
  const onSignup = useAppContext((v) => v.user.actions.onSignup);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const signup = useAppContext((v) => v.requestHelpers.signup);
  const verifySignupEmailWithGoogle = useAppContext(
    (v) => v.requestHelpers.verifySignupEmailWithGoogle
  );
  const { clientId: googleClientId, checked: googleChecked } =
    useGoogleOAuthClientId();
  const [displayedPage, setDisplayedPage] = useState(() =>
    isGoogleSignup && verifiedEmail ? 'google_finish' : 'choose_method'
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [verifyingGoogle, setVerifyingGoogle] = useState(false);
  const [signingUp, setSigningUp] = useState(false);
  const [storedAttribution] = useState(() => getStoredAmbassadorAttribution());
  const [referralCode, setReferralCode] = useState(
    () => storedAttribution?.code || ''
  );

  // If Google OAuth is disabled/killed on the server, go straight to username.
  useEffect(() => {
    if (
      displayedPage === 'choose_method' &&
      googleChecked &&
      !googleClientId
    ) {
      setDisplayedPage('username');
    }
  }, [displayedPage, googleChecked, googleClientId]);

  const isOnFinalPage = useMemo(
    () =>
      displayedPage === 'google_finish' ||
      displayedPage === passwordPages[passwordPages.length - 1],
    [displayedPage]
  );
  const displayedTitle = useMemo(() => {
    if (
      (displayedPage === 'name_and_email' || displayedPage === 'google_finish') &&
      userType === 'mentor'
    ) {
      return 'The following message will be sent to the admins for approval';
    }
    return titles[displayedPage];
  }, [displayedPage, userType]);

  const isEmailVerified = useMemo(() => {
    return Boolean(email) && email === verifiedEmail;
  }, [email, verifiedEmail]);

  const googleFirstnameError = useMemo(() => {
    if (!firstname) return '';
    return isValidRealname(firstname) ? '' : 'Use English letters for first name';
  }, [firstname]);
  const googleLastnameError = useMemo(() => {
    if (!lastname) return '';
    return isValidRealname(lastname) ? '' : 'Use English letters for last name';
  }, [lastname]);

  const showToast = useToast();
  const eligibility = signupEmailEligibility({
    userType, birthYear, birthMonth, guardianConsent
  });
  const offerEmail = isOnFinalPage && isEmailVerified && eligibility !== 'hidden'
    ? verifiedEmail
    : '';
  const [choice, setChoice] = useState<{ email: string; ageConfirmed: boolean } | null>(null);
  // Returning to a previous step or switching Google accounts resets both
  // choices. Matching the address also prevents a stale opt-in before effects run.
  useEffect(() => { setChoice(null); }, [offerEmail]);
  const selected = Boolean(offerEmail && choice?.email === offerEmail);
  const optIn = selected && (eligibility === 'eligible' || choice?.ageConfirmed === true);

  const isGoogleFinishIncomplete = useMemo(() => {
    const isTeacherRequirementMet =
      !stringIsEmpty(branchName) && !stringIsEmpty(classLabel);
    return (
      !isUsernameAvailable ||
      !isEmailVerified ||
      stringIsEmpty(firstname) ||
      stringIsEmpty(lastname) ||
      Boolean(googleFirstnameError) ||
      Boolean(googleLastnameError) ||
      (userType === 'mentor' && !isTeacherRequirementMet)
    );
  }, [
    branchName,
    classLabel,
    firstname,
    googleFirstnameError,
    googleLastnameError,
    isEmailVerified,
    isUsernameAvailable,
    lastname,
    userType
  ]);

  const isEmailAndNamePageIncomplete = useMemo(() => {
    const isTeacherRequirementMet =
      !stringIsEmpty(branchName) && !stringIsEmpty(classLabel);
    return (
      hasEmailError ||
      hasNameError ||
      stringIsEmpty(firstname) ||
      stringIsEmpty(lastname) ||
      stringIsEmpty(email) ||
      !isEmailVerified ||
      (userType === 'mentor' && !isTeacherRequirementMet)
    );
  }, [
    branchName,
    classLabel,
    email,
    firstname,
    hasEmailError,
    hasNameError,
    isEmailVerified,
    lastname,
    userType
  ]);

  return (
    <div>
      <div
        className={css`
          text-align: center;
          font-family: 'Roboto', sans-serif;
          font-size: ${
            (displayedPage === 'name_and_email' ||
              displayedPage === 'google_finish') &&
            userType === 'mentor'
              ? '2.2rem'
              : '2.5rem'
          };
          margin-bottom: 20px;
          color: #333333;
          font-weight: 500;
          @media (max-width: ${mobileMaxWidth}) {
            font-size: 2rem;
          }
        `}
      >
        {displayedTitle}
      </div>
      {displayedPage === 'choose_method' && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '0.5rem 0 1rem'
          }}
        >
          <GoogleAuthButton
            mode="signin"
            showDivider={false}
            caption="Fastest — sign up with your Google or school Google account (no password or email code needed)"
            disabled={verifyingGoogle}
            onCredential={handleGoogleChooseSignup}
            onError={(msg) => setErrorMessage(msg)}
          />
          <div
            className={css`
              width: 100%;
              max-width: 34rem;
              display: flex;
              align-items: center;
              gap: 1rem;
              margin: 2rem 0 1.4rem;
              color: ${Color.gray()};
              font-size: 1.3rem;
              &::before,
              &::after {
                content: '';
                flex: 1;
                height: 1px;
                background: var(--ui-border);
              }
            `}
          >
            <span>or</span>
          </div>
          <Button
            variant="soft"
            tone="raised"
            color="logoBlue"
            disabled={verifyingGoogle}
            onClick={() => {
              setErrorMessage('');
              onSetIsGoogleSignup(false);
              setDisplayedPage('username');
            }}
          >
            Sign up with username &amp; password
          </Button>
        </div>
      )}
      {displayedPage === 'google_finish' && (
        <div style={{ maxWidth: '48rem', margin: '0 auto' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.8rem',
              padding: '0.9rem 1.2rem',
              marginBottom: '1.8rem',
              borderRadius,
              background: '#eefbf3',
              border: '1px solid #a7e3be',
              color: '#1b5e38',
              fontSize: '1.35rem'
            }}
          >
            <span>
              <Icon icon="check-circle" style={{ marginRight: '0.6rem' }} />
              Google verified: <b>{verifiedEmail}</b>
            </span>
            <span
              onClick={() => {
                setErrorMessage('');
                onSetEmail('');
                onSetVerifiedEmail('');
                onSetIsGoogleSignup(false);
                setDisplayedPage(googleClientId ? 'choose_method' : 'username');
              }}
              style={{
                cursor: 'pointer',
                textDecoration: 'underline',
                fontWeight: 600
              }}
            >
              Switch account
            </span>
          </div>
          <Username
            username={username}
            isUsernameAvailable={isUsernameAvailable}
            onSetIsUsernameAvailable={onSetIsUsernameAvailable}
            onSetUsername={onSetUsername}
          />
          <div
            style={{
              display: 'flex',
              gap: '1rem',
              marginTop: '1.8rem'
            }}
          >
            <div style={{ flex: 1 }}>
              <label>First Name</label>
              <Input
                maxLength={30}
                hasError={Boolean(googleFirstnameError)}
                value={firstname}
                placeholder="First name (English)"
                onChange={(text) => onSetFirstname(text)}
              />
              {googleFirstnameError && (
                <p style={{ color: 'red', fontSize: '1.25rem' }}>
                  {googleFirstnameError}
                </p>
              )}
            </div>
            <div style={{ flex: 1 }}>
              <label>Last Name</label>
              <Input
                maxLength={30}
                hasError={Boolean(googleLastnameError)}
                value={lastname}
                placeholder="Last name (English)"
                onChange={(text) => onSetLastname(text.trim())}
              />
              {googleLastnameError && (
                <p style={{ color: 'red', fontSize: '1.25rem' }}>
                  {googleLastnameError}
                </p>
              )}
            </div>
          </div>
          {userType === 'mentor' && (
            <div
              style={{
                display: 'flex',
                gap: '1rem',
                marginTop: '1.2rem'
              }}
            >
              <div style={{ flex: 1 }}>
                <label>Class name</label>
                <Input
                  maxLength={50}
                  placeholder="Class name"
                  onChange={onSetClassLabel}
                  value={classLabel}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label>Branch name</label>
                <Input
                  maxLength={50}
                  placeholder="Branch name"
                  onChange={onSetBranchName}
                  value={branchName}
                />
              </div>
            </div>
          )}
          <FriendCodeField value={referralCode} onChange={setReferralCode} />
        </div>
      )}
      {displayedPage === 'username' && (
        <Username
          username={username}
          isUsernameAvailable={isUsernameAvailable}
          onSetIsUsernameAvailable={onSetIsUsernameAvailable}
          onSetUsername={onSetUsername}
        />
      )}
      {displayedPage === 'password' && (
        <Password
          password={password}
          reenteredPassword={reenteredPassword}
          onSetPassword={onSetPassword}
          onSetReenteredPassword={onSetReenteredPassword}
        />
      )}
      {displayedPage === 'name_and_email' && (
        <>
          <NameAndEmail
            branchName={branchName}
            classLabel={classLabel}
            firstname={firstname}
            lastname={lastname}
            email={email}
            verifiedEmail={verifiedEmail}
            onSetFirstname={onSetFirstname}
            onSetLastname={onSetLastname}
            onSetBranchName={onSetBranchName}
            onSetClassLabel={onSetClassLabel}
            onSetEmail={onSetEmail}
            onSetVerifiedEmail={onSetVerifiedEmail}
            onSetHasEmailError={onSetHasEmailError}
            onSetHasNameError={onSetHasNameError}
            userType={userType}
          />
          <FriendCodeField value={referralCode} onChange={setReferralCode} />
        </>
      )}
      {offerEmail && (
        <div className={css`
          max-width: 48rem;
          margin: 1.6rem auto 0;
          padding: 0.4rem 1.4rem 0.8rem;
          border-radius: 1.2rem;
          background: #f4f8ff;
          border: 1px solid #dce7fb;
        `}>
          <TwinkleWorldChoice
            checked={selected}
            disabled={signingUp}
            onChange={(checked) => setChoice(checked
              ? { email: offerEmail, ageConfirmed: false }
              : null)}
          />
          {selected && eligibility === 'confirm' && (
            <TwinkleWorldChoice
              age
              checked={!!choice?.ageConfirmed}
              disabled={signingUp}
              hint={choice?.ageConfirmed ? undefined : twinkleWorldCopy().skip}
              onChange={(ageConfirmed) => setChoice({ email: offerEmail, ageConfirmed })}
            />
          )}
        </div>
      )}
      {errorMessage && (
        <p style={{ color: 'red', textAlign: 'center', marginTop: '1rem' }}>
          {errorMessage}
        </p>
      )}
      {userType === 'mentor' &&
        displayedPage !== 'choose_method' &&
        displayedPage !== 'username' && (
        <div style={{ marginTop: '2rem', textAlign: 'center' }}>
          <a
            style={{
              display: 'inline-block',
              cursor: 'pointer',
              fontSize: '1.2rem',
              fontWeight: 'bold'
            }}
            onClick={onBackToSelection}
          >Actually, I'm not a teacher</a>
        </div>
      )}
      {/* the same Back and Next as before, in the window's footer */}
      <ModalFooter>
        <Button
          variant="soft"
          tone="raised"
          color="redOrange"
          style={{ marginRight: 'auto' }}
          onClick={handlePrevious}
        >
          <Icon icon="chevron-left" />
          <span style={{ marginLeft: '0.7rem' }}>Back</span>
        </Button>
        <Button variant="ghost" color="orange" onClick={onShowLoginForm}>
          I already have an account
        </Button>
        {displayedPage !== 'choose_method' && (
          <Button
            variant="soft"
            tone="raised"
            disabled={
              (displayedPage === 'google_finish' && isGoogleFinishIncomplete) ||
              (displayedPage === 'username' && !isUsernameAvailable) ||
              (displayedPage === 'password' &&
                (stringIsEmpty(password) || password !== reenteredPassword)) ||
              (displayedPage === 'name_and_email' &&
                isEmailAndNamePageIncomplete)
            }
            loading={signingUp}
            color={isOnFinalPage ? 'green' : 'logoBlue'}
            onClick={handleNext}
          >
            <span style={{ marginRight: '0.7rem' }}>
              {isOnFinalPage ? createMyAccountLabel : 'Next'}
            </span>
            <Icon icon="chevron-right" />
          </Button>
        )}
      </ModalFooter>
    </div>
  );

  async function handleGoogleChooseSignup(idToken: string) {
    setErrorMessage('');
    try {
      setVerifyingGoogle(true);
      const result = await verifySignupEmailWithGoogle(idToken);
      if (result?.success && result?.email) {
        onApplyGoogleIdentity({
          email: result.email,
          givenName: result.givenName,
          familyName: result.familyName
        });
        setDisplayedPage('google_finish');
      } else {
        setErrorMessage(
          'Google sign-up could not be verified. You can sign up with username & password instead.'
        );
      }
    } catch (error: any) {
      setErrorMessage(
        getErrorMessage(
          error,
          'Google sign-up failed. If your school blocks Google sign-in, use username & password instead.'
        )
      );
    } finally {
      setVerifyingGoogle(false);
    }
  }

  function handlePrevious() {
    if (displayedPage === 'choose_method') {
      return onBackToSelection();
    }
    if (displayedPage === 'google_finish') {
      if (googleClientId) {
        return setDisplayedPage('choose_method');
      }
      return onBackToSelection();
    }
    const index = passwordPages.indexOf(displayedPage);
    if (index > 0) {
      return setDisplayedPage(passwordPages[index - 1]);
    }
    if (googleClientId) {
      return setDisplayedPage('choose_method');
    }
    onBackToSelection();
  }

  function handleNext() {
    if (isOnFinalPage) {
      return onSubmit();
    }
    const index = passwordPages.indexOf(displayedPage);
    if (index >= 0 && index < passwordPages.length - 1) {
      setDisplayedPage(passwordPages[index + 1]);
    }
  }

  async function onSubmit() {
    try {
      setSigningUp(true);
      setErrorMessage('');
      const usingGoogle = displayedPage === 'google_finish' && isGoogleSignup;
      const cleanReferralCode = normalizeReferralCode(referralCode);
      const latestAttribution =
        getStoredAmbassadorAttribution() || storedAttribution;
      const data = await signup({
        firstname: firstname.trim(),
        lastname: lastname.trim(),
        username,
        branchName: (branchName || '').trim(),
        className: (classLabel || '').trim(),
        email,
        verifiedEmail,
        twinkleWorldOptIn: optIn,
        twinkleWorldAgeConfirmed: optIn && eligibility === 'confirm',
        password: usingGoogle ? '' : password,
        passphrase,
        invite,
        birthYear,
        birthMonth,
        birthDate,
        guardianConsent,
        referralBuildId: getReferralBuildId(),
        userType,
        ...(cleanReferralCode ? { referralCode: cleanReferralCode } : {}),
        ...(latestAttribution?.token
          ? { ambassadorToken: latestAttribution.token }
          : {})
      });
      // clears the invite with its consent; a direct key has only the consent
      if (invite) clearSignupInvite();
      else clearGuardianConsent();
      clearAppReferral();
      clearAmbassadorAttribution();
      const { twinkleWorld, ...account } = data;
      onSignup(account);
      onSetUserState({ userId: account.id, newState: account });
      if (optIn) {
        const copy = twinkleWorldCopy();
        showToast({
          message: twinkleWorld?.subscribed === true
            ? copy.status(true, twinkleWorld.changedAt)
            : copy.check,
          duration: 6500,
          linkTo: '/settings'
        });
      }
      setAnalyticsUser(data);
      trackEvent('sign_up', {
        method: usingGoogle ? 'google' : 'password',
        user_type: userType || 'student'
      });
    } catch (error: any) {
      if (error?.code === 'guardian_consent' && !guardianConsent) {
        onNeedsGuardian();
        return;
      }
      const msg =
        typeof error === 'string'
          ? error
          : error?.message ||
            error?.response?.data ||
            'An unexpected error occurred';
      setErrorMessage(msg.trim());
    } finally {
      setSigningUp(false);
    }
  }
}
