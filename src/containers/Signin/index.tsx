import React, { useEffect, useState } from 'react';
import Modal from '~/components/Modal';
import LoginForm from './LoginForm';
import SignUpForm from './SignUpForm';
import RestoreAccount from './RestoreAccount';
import Main from './Main';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useAppContext } from '~/contexts';
import {
  hasRejectedAuthSessionMarker,
  readAuthToken
} from '~/helpers/userDataHelpers';
import { takeOpenToSignup } from '~/helpers/signupPasses';

const TITLES: Record<string, string> = {
  main: 'Log in or sign up',
  login: 'Log in',
  signUp: 'Create your account',
  restore: 'Reset your password'
};

export default function Signin({ onHide }: { onHide: () => void }) {
  const sessionInterruption = useAppContext(
    (v) => v.user.state.sessionInterruption
  );
  const onLogout = useAppContext((v) => v.user.actions.onLogout);
  const requiresCredentialReentry =
    sessionInterruption?.code === 'session_token_invalid';
  const [username, setUsername] = useState('');
  // an invite was just earned or followed, or the parent page sent them
  const [startAs] = useState(takeOpenToSignup);
  const [signUpTitle, setSignUpTitle] = useState(TITLES.signUp);
  const [currentPage, setCurrentPage] = useState(() =>
    requiresCredentialReentry ? 'login' : startAs ? 'signUp' : 'main'
  );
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
        closeOnBackdropClick={!username}
        title={isSignUp ? signUpTitle : TITLES[currentPage]}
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
            startAs={
              startAs === 'parent' || startAs === 'player' ? startAs : ''
            }
            onShowLoginForm={() => setCurrentPage('login')}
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
              <LoginForm
                sessionInterruption={
                  requiresCredentialReentry ? sessionInterruption : null
                }
                username={username}
                onSetUsername={setUsername}
                onShowSignupForm={() => setCurrentPage('signUp')}
                onShowSignupWithGoogleEmail={(identity) => {
                  applyGoogleSignupIdentity(identity);
                  setCurrentPage('signUp');
                }}
                onShowForgotPasswordForm={() => setCurrentPage('restore')}
              />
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
