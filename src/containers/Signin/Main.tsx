import React, { useState } from 'react';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import GoogleAuthButton from '~/components/GoogleAuthButton';
import Icon from '~/components/Icon';
import ModalFooter from '~/components/Modal/Footer';
import { cx } from '@emotion/css';
import ChoiceRow from './ChoiceRow';
import GoogleResult from './GoogleResult';
import StepHeading from './StepHeading';
import {
  choiceListClass,
  errorClass,
  pageClass,
  stepClass
} from './SignUpForm/stepStyles';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { setAnalyticsUser, trackEvent } from '~/helpers/analytics';
import { useAppContext } from '~/contexts';
import { SITE_NAME } from '~/constants/siteBrand';
const createDevAccountLabel = 'Create dev account';
const iForgotMyPasswordLabel = 'I forgot my username or password';

export default function Main({
  onShowForgotPasswordForm,
  onShowLoginForm,
  onShowSignUpForm,
  onShowSignupWithGoogleEmail
}: {
  onShowForgotPasswordForm: () => void;
  onShowLoginForm: () => void;
  onShowSignUpForm: () => void;
  onShowSignupWithGoogleEmail?: (params: {
    email: string;
    givenName?: string;
    familyName?: string;
  }) => void;
}) {
  const onLogin = useAppContext((v) => v.user.actions.onLogin);
  const onSignup = useAppContext((v) => v.user.actions.onSignup);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const sessionInterruption = useAppContext(
    (v) => v.user.state.sessionInterruption
  );
  const createDevAccount = useAppContext(
    (v) => v.requestHelpers.createDevAccount
  );
  const loginWithGoogle = useAppContext(
    (v) => v.requestHelpers.loginWithGoogle
  );
  const [creatingDevAccount, setCreatingDevAccount] = useState(false);
  const [loggingInWithGoogle, setLoggingInWithGoogle] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [googleIdToken, setGoogleIdToken] = useState<string | null>(null);
  const [googleCandidates, setGoogleCandidates] = useState<
    Array<{ id: number; username: string; profilePicUrl?: string | null }>
  >([]);
  const [googleNoAccount, setGoogleNoAccount] = useState<{
    email: string;
    givenName?: string;
    familyName?: string;
  } | null>(null);

  return (
    <ErrorBoundary componentPath="Signin/Main">
      <div className={cx(pageClass, stepClass)}>
        <StepHeading
          title={sessionInterruption?.title || `Welcome to ${SITE_NAME}`}
        >
          {sessionInterruption
            ? sessionInterruption.message
            : 'Do you have an account?'}
        </StepHeading>
        {errorMessage ? (
          <p role="alert" className={errorClass}>
            {errorMessage}
          </p>
        ) : null}
        <div className={choiceListClass}>
          <ChoiceRow
            icon="user"
            title={sessionInterruption ? 'Sign in again' : 'Yes, log me in'}
            description="With your username and password"
            onClick={onShowLoginForm}
          />
          <ChoiceRow
            icon="user-plus"
            title="No, I'm new here"
            description="Create an account"
            onClick={onShowSignUpForm}
          />
        </div>
        {(googleCandidates.length > 0 && googleIdToken) || googleNoAccount ? (
          <GoogleResult
            candidates={googleIdToken ? googleCandidates : []}
            noAccountEmail={googleNoAccount?.email}
            loading={loggingInWithGoogle}
            onPick={(userId) => handleGoogleLogin(googleIdToken!, userId)}
            onReset={() => {
              setErrorMessage('');
              setGoogleNoAccount(null);
              setGoogleCandidates([]);
              setGoogleIdToken(null);
            }}
            onCreate={() => {
              if (googleNoAccount && onShowSignupWithGoogleEmail) {
                onShowSignupWithGoogleEmail(googleNoAccount);
              } else {
                onShowSignUpForm();
              }
            }}
          />
        ) : (
          <GoogleAuthButton
            mode="signin"
            disabled={loggingInWithGoogle}
            onCredential={(idToken) => handleGoogleLogin(idToken)}
            onError={(msg) => setErrorMessage(msg)}
          />
        )}
        {import.meta.env.DEV ? (
          <Button
            color="success"
            variant="soft"
            loading={creatingDevAccount}
            onClick={handleCreateDevAccount}
          >
            <Icon icon="user-plus" />
            <span>{createDevAccountLabel}</span>
          </Button>
        ) : null}
      </div>
      <ModalFooter>
        <Button variant="ghost" color="theme" onClick={onShowForgotPasswordForm}>
          {iForgotMyPasswordLabel}
        </Button>
      </ModalFooter>
    </ErrorBoundary>
  );

  async function handleGoogleLogin(idToken: string, selectedUserId?: number) {
    try {
      setLoggingInWithGoogle(true);
      setErrorMessage('');
      setGoogleNoAccount(null);
      const data = await loginWithGoogle({
        idToken,
        userId: selectedUserId
      });
      if (data?.requiresAccountSelection && Array.isArray(data.accounts)) {
        setGoogleIdToken(idToken);
        setGoogleCandidates(data.accounts);
        return;
      }
      if (data?.noAccount && data?.email) {
        setGoogleCandidates([]);
        setGoogleIdToken(null);
        setGoogleNoAccount({
          email: data.email,
          givenName: data.givenName,
          familyName: data.familyName
        });
        return;
      }
      if (data?.id && data?.token) {
        setGoogleCandidates([]);
        setGoogleIdToken(null);
        onLogin(data);
        onSetUserState({ userId: data.id, newState: data });
        setAnalyticsUser(data);
        trackEvent('login', { method: 'google' });
      }
    } catch (error: any) {
      setErrorMessage(
        getErrorMessage(
          error,
          'Google sign-in failed. Try signing in with your username and password.'
        )
      );
    } finally {
      setLoggingInWithGoogle(false);
    }
  }

  async function handleCreateDevAccount() {
    try {
      setCreatingDevAccount(true);
      setErrorMessage('');
      const data = await createDevAccount();
      onSignup(data);
      onSetUserState({ userId: data.id, newState: data });
    } catch (error: any) {
      setErrorMessage(
        typeof error === 'string'
          ? error
          : error?.message || 'Failed to create dev account'
      );
    } finally {
      setCreatingDevAccount(false);
    }
  }
}
