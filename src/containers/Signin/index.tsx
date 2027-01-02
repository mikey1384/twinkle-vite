import React, { useEffect, useState } from 'react';
import Modal from '~/components/Modal';
import LoginForm from './LoginForm';
import SignUpForm from './SignUpForm';
import RestoreAccount from './RestoreAccount';
import Main from './Main';
import ErrorBoundary from '~/components/ErrorBoundary';
import { keepChildToMake } from '~/helpers/parentInvite';
import { useAppContext } from '~/contexts';
import {
  hasRejectedAuthSessionMarker,
  readAuthToken
} from '~/helpers/userDataHelpers';
import { takeChildToLogIn, takeOpenToSignup } from '~/helpers/signupPasses';
import { detectSavedParentLang } from '~/containers/ParentDashboard/parentLang';
import { guestLead, guestText } from '~/ko/guestLang';
import { SignupVoiceProvider, joinName } from './signupVoice';

const SIGN_UP_TITLE = 'Create your account';
const TITLES: Record<string, [en: string, ko: string]> = {
  main: ['Log in or sign up', '로그인 또는 가입'],
  login: ['Log in', '로그인'],
  restore: ['Reset your password', '계정 찾기']
};

export default function Signin({ onHide }: { onHide: () => void }) {
  const sessionInterruption = useAppContext(
    (v) => v.user.state.sessionInterruption
  );
  const onLogout = useAppContext((v) => v.user.actions.onLogout);
  const requiresCredentialReentry =
    sessionInterruption?.code === 'session_token_invalid';
  const [childUsername] = useState(takeChildToLogIn);
  const [username, setUsername] = useState(childUsername);
  // an invite was just earned or followed, or the parent page sent them
  const [startAs] = useState(takeOpenToSignup);
  const [signUpTitle, setSignUpTitle] = useState(SIGN_UP_TITLE);
  const [currentPage, setCurrentPage] = useState(() =>
    requiresCredentialReentry ||
    startAs === 'parentLogin' ||
    startAs === 'childLogin'
      ? 'login'
      : startAs
        ? 'signUp'
        : 'main'
  );
  // parents who came from their own page, or from sign-up in Korean. Anyone else:
  // what this device reads
  const [loginLang, setLoginLang] = useState<'ko' | 'en' | 'both'>(() =>
    startAs === 'parentLogin' || startAs === 'childLogin'
      ? detectSavedParentLang()
      : guestLead
  );
  // as Google gave it: parents and staff write their name in any alphabet
  const [googleName, setGoogleName] = useState('');
  const [isUsernameAvailable, setIsUsernameAvailable] = useState(false);
  const [password, setPassword] = useState('');
  const [reenteredPassword, setReenteredPassword] = useState('');
  const [isPassphraseValid, setIsPassphraseValid] = useState(false);
  const [firstname, setFirstname] = useState('');
  const [lastname, setLastname] = useState('');
  const [email, setEmail] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [isGoogleSignup, setIsGoogleSignup] = useState(false);
  const [classLabel, setClassLabel] = useState('');
  const [branchName, setBranchName] = useState('');
  const [hasNameError, setHasNameError] = useState(false);
  const [hasEmailError, setHasEmailError] = useState(false);

  function applyGoogleSignupIdentity({
    email: googleEmail,
    givenName,
    familyName
  }: {
    email: string;
    givenName?: string;
    familyName?: string;
  }) {
    const namePattern = /^[a-zA-Z]+((\s|-|')[a-zA-Z]+)?$/;
    setEmail(googleEmail);
    setVerifiedEmail(googleEmail);
    setIsGoogleSignup(true);
    setHasEmailError(false);
    setGoogleName(joinName(givenName, familyName));
    if (!firstname && givenName && namePattern.test(givenName)) {
      setFirstname(givenName);
    }
    if (!lastname && familyName && namePattern.test(familyName)) {
      setLastname(familyName);
    }
  }

  useEffect(() => {
    if (requiresCredentialReentry) setCurrentPage('login');
  }, [requiresCredentialReentry]);
  const isSignUp = currentPage === 'signUp';

  return (
    <ErrorBoundary componentPath="Signin/index">
      <Modal
        modalKey="Signin"
        isOpen
        onClose={handleModalClose}
        closeOnBackdropClick={!username || username === childUsername}
        title={
          isSignUp
            ? signUpTitle
            : currentPage === 'login' && loginLang !== 'both'
              ? loginLang === 'ko'
                ? '로그인'
                : 'Log in'
              : guestText(...TITLES[currentPage])
        }
        style={{ maxWidth: 'calc(520 * var(--px))' }}
      >
        {isSignUp ? (
          <SignUpForm
            branchName={branchName}
            classLabel={classLabel}
            firstname={firstname}
            lastname={lastname}
            username={username}
            password={password}
            email={email}
            verifiedEmail={verifiedEmail}
            isGoogleSignup={isGoogleSignup}
            isPassphraseValid={isPassphraseValid}
            isUsernameAvailable={isUsernameAvailable}
            hasEmailError={hasEmailError}
            hasNameError={hasNameError}
            reenteredPassword={reenteredPassword}
            onSetBranchName={setBranchName}
            onSetClassLabel={setClassLabel}
            onSetFirstname={setFirstname}
            onSetLastname={setLastname}
            onSetEmail={setEmail}
            onSetVerifiedEmail={setVerifiedEmail}
            onSetIsGoogleSignup={setIsGoogleSignup}
            onApplyGoogleIdentity={applyGoogleSignupIdentity}
            onSetHasEmailError={setHasEmailError}
            onSetHasNameError={setHasNameError}
            onSetIsPassphraseValid={setIsPassphraseValid}
            onSetIsUsernameAvailable={setIsUsernameAvailable}
            onSetPassword={setPassword}
            onSetReenteredPassword={setReenteredPassword}
            onSetUsername={setUsername}
            onSetTitle={setSignUpTitle}
            googleName={googleName}
            startAs={
              startAs === 'parentLogin'
                ? 'parent'
                : startAs === 'invite' || startAs === 'childLogin'
                  ? ''
                  : startAs
            }
            onShowLoginForm={(lang) => {
              setLoginLang(lang === 'ko' ? 'ko' : guestLead);
              setCurrentPage('login');
            }}
          />
        ) : (
          <>
            {currentPage === 'main' && (
              <Main
                onShowLoginForm={() => setCurrentPage('login')}
                onShowSignUpForm={() => setCurrentPage('signUp')}
                onShowSignupWithGoogleEmail={(identity) => {
                  applyGoogleSignupIdentity(identity);
                  setCurrentPage('signUp');
                }}
                onShowForgotPasswordForm={() => setCurrentPage('restore')}
              />
            )}
            {currentPage === 'login' && (
              <SignupVoiceProvider audience="parent" lang={loginLang}>
                <LoginForm
                  sessionInterruption={
                    requiresCredentialReentry ? sessionInterruption : null
                  }
                  asChild={Boolean(childUsername)}
                  username={username}
                  onSetUsername={setUsername}
                  onShowSignupForm={() => setCurrentPage('signUp')}
                  onShowSignupWithGoogleEmail={(identity) => {
                    applyGoogleSignupIdentity(identity);
                    setCurrentPage('signUp');
                  }}
                  onShowForgotPasswordForm={() => setCurrentPage('restore')}
                />
              </SignupVoiceProvider>
            )}
            {currentPage === 'restore' && (
              <RestoreAccount
                username={username}
                onShowLoginForm={() => setCurrentPage('login')}
                onHide={handleRestoreClose}
              />
            )}
          </>
        )}
      </Modal>
    </ErrorBoundary>
  );

  function handleModalClose() {
    // what a child said for their parent isn't for whoever comes next
    keepChildToMake(null);
    if (!sessionInterruption) {
      onHide();
      return;
    }
    // Closing recovery means continuing as a clean guest. Never let a late
    // close erase a newer login that another tab has already stored.
    if (hasRejectedAuthSessionMarker() || !readAuthToken().token) {
      onLogout();
    }
  }

  function handleRestoreClose() {
    handleModalClose();
  }
}
