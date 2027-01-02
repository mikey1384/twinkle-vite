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
import { GuestWords } from '~/components/BothLanguages';
import { guestLead, guestText } from '~/ko/guestLang';
const createDevAccountLabel = 'Create dev account';

// Where both languages show, the English takes the line under the choice.
function choiceWords(title: [string, string], about: [string, string]) {
  const [en, ko] = title;
  return guestLead === 'both'
    ? { title: ko, description: en }
    : { title: guestText(en, ko), description: guestText(...about) };
}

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
          title={
            sessionInterruption?.title || (
              <GuestWords
                en={`Welcome to ${SITE_NAME}`}
                ko="트윈클에 오신 것을 환영합니다"
              />
            )
          }
        >
          {sessionInterruption ? (
            sessionInterruption.message
          ) : (
            <GuestWords
              en="Do you have an account?"
              ko="계정이 있으신가요?"
            />
          )}
        </StepHeading>
        {errorMessage ? (
          <p role="alert" className={errorClass}>
            {errorMessage}
          </p>
        ) : null}
        <div className={choiceListClass}>
          <ChoiceRow
            icon="user"
            {...choiceWords(
              sessionInterruption
                ? ['Sign in again', '다시 로그인']
                : ['Yes, log me in', '네, 로그인할게요'],
              ['With your username and password', '아이디와 비밀번호로']
            )}
            onClick={onShowLoginForm}
          />
          <ChoiceRow
            icon="user-plus"
            {...choiceWords(
              ["No, I'm new here", '아니요, 처음이에요'],
              ['Create an account', '계정 만들기']
            )}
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
            lang={guestLead === 'en' ? undefined : 'ko'}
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
          {guestLead === 'both'
            ? guestText('Find my account', '계정 찾기')
            : guestText(
                'I forgot my username or password',
                '아이디나 비밀번호를 잊었어요'
              )}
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
