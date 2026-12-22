import React, { useEffect, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Button from '~/components/Button';
import MainForm from './MainForm';
import SecretPassPhrase from './SecretPassPhrase';
import InvitePass from './InvitePass';
import AgeCheck, { type BirthAnswer } from './AgeCheck';
import UnderFourteen from './UnderFourteen';
import { choiceTextClass } from './stepStyles';
import GuardianConsent from './GuardianConsent';
import ClassCodeEntry from '~/containers/Classrooms/ClassCodeEntry';
import AskTeacher from '~/containers/Classrooms/AskTeacher';
import { getClassAsk } from '~/containers/Classrooms/shared';
import Icon from '~/components/Icon';
import ModalFooter from '~/components/Modal/Footer';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';
import {
  clearSignupInvite,
  createDirectSignupKey,
  getDirectGuardianConsent,
  getGuardianConsent,
  getSignupInvite,
  needsGuardianConsent,
  type SignupInvite
} from '~/helpers/signupPasses';
import { css } from '@emotion/css';
const iAlreadyHaveAnAccountLabel = 'I already have an account';
// The sign-up page of the sign-in window, in the standard Modal layout: the
// window's title bar and footer belong to the Modal (Signin/index.tsx gives
// the title; footer buttons arrive through ModalFooter), and this renders
// the body.
//
// The steps (Mikey, 2026-12-22): anyone joins with their birth date and a
// verified email or Google account. Under 14 also needs either the Twinkle
// students' question or a parent's or guardian's approval by email. Teachers
// always answer the question, then wait for approval as before.

export default function SignUpForm({
  branchName,
  classLabel,
  firstname,
  lastname,
  username,
  password,
  email,
  verifiedEmail,
  isGoogleSignup,
  isPassphraseValid,
  isUsernameAvailable,
  hasNameError,
  hasEmailError,
  reenteredPassword,
  onSetFirstname,
  onSetLastname,
  onSetEmail,
  onSetVerifiedEmail,
  onSetIsGoogleSignup,
  onApplyGoogleIdentity,
  onSetBranchName,
  onSetClassLabel,
  onSetIsPassphraseValid,
  onSetIsUsernameAvailable,
  onSetHasNameError,
  onSetHasEmailError,
  onSetPassword,
  onSetReenteredPassword,
  onSetUsername,
  onShowLoginForm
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
  isPassphraseValid: boolean;
  isUsernameAvailable: boolean;
  hasNameError: boolean;
  hasEmailError: boolean;
  reenteredPassword: string;
  onSetBranchName: (branchName: string) => void;
  onSetClassLabel: (classLabel: string) => void;
  onSetFirstname: (firstname: string) => void;
  onSetLastname: (lastname: string) => void;
  onSetEmail: (email: string) => void;
  onSetVerifiedEmail: (email: string) => void;
  onSetIsGoogleSignup: (value: boolean) => void;
  onApplyGoogleIdentity: (params: {
    email: string;
    givenName?: string;
    familyName?: string;
  }) => void;
  onSetIsPassphraseValid: (isValid: boolean) => void;
  onSetIsUsernameAvailable: (isAvailable: boolean) => void;
  onSetHasNameError: (hasError: boolean) => void;
  onSetHasEmailError: (hasError: boolean) => void;
  onSetPassword: (password: string) => void;
  onSetReenteredPassword: (password: string) => void;
  onSetUsername: (username: string) => void;
  onShowLoginForm: () => void;
}) {
  const [isTeacher, setIsTeacher] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const getInviteView = useAppContext((v) => v.requestHelpers.getSignupInvite);
  // an invite pass in this browser: who invited you
  const [invite, setInvite] = useState<SignupInvite | null>(null);
  const [inviteAccepted, setInviteAccepted] = useState(false);
  // a parent was already asked from this browser: back to the waiting screen
  const [resumed] = useState(() =>
    getSignupInvite() ? null : getDirectGuardianConsent()
  );
  const [directKey] = useState(
    () => resumed?.inviteToken || createDirectSignupKey()
  );
  const [birth, setBirth] = useState<BirthAnswer | null>(resumed);
  const [birthAnswered, setBirthAnswered] = useState(!!resumed);
  // under 14: the students' question, or a parent's or guardian's approval
  const [youngPath, setYoungPath] = useState<'' | 'student' | 'parent'>(
    resumed ? 'parent' : ''
  );
  const [serverSaysYoung, setServerSaysYoung] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState<{
    consentId: number;
    secret: string;
  } | null>(null);
  const isYoung =
    serverSaysYoung ||
    (!!birth && needsGuardianConsent(birth.birthYear, birth.birthMonth));
  const passphraseAnswered = isPassphraseValid && !!passphrase;
  const activeInvite = inviteAccepted ? invite : null;

  useEffect(() => {
    const stored = getSignupInvite();
    if (!stored) return;
    let cancelled = false;
    (async () => {
      try {
        const { invite: view, unavailable } = await getInviteView(stored.token);
        if (cancelled) return;
        if (view) {
          setInvite({ ...stored, ...view });
          // a guardian was already asked: back to the waiting screen
          const consent = getGuardianConsent(stored.token);
          if (consent) {
            setBirth({
              birthYear: consent.birthYear,
              birthMonth: consent.birthMonth,
              birthDate: consent.birthDate
            });
            setBirthAnswered(true);
            setYoungPath('parent');
            setInviteAccepted(true);
          }
        } else if (!unavailable) clearSignupInvite(); // used or expired
      } catch {
        // joining without the invite still works
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // The server needs the passphrase with the sign-up itself. If the form
    // came back without it (remounted), ask the question again.
    if (isPassphraseValid && !passphrase) {
      onSetIsPassphraseValid(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPassphraseValid, passphrase]);

  // the two other ways in (a teacher's class code, asking a teacher); a
  // request already sent from this browser reopens on its waiting screen
  const [otherWay, setOtherWay] = useState<'' | 'code' | 'ask'>(() =>
    getClassAsk() ? 'ask' : ''
  );
  const onEntryScreen = !otherWay && !isTeacher && !birthAnswered && !invite;
  // who the form is for, once every earlier step is answered
  const userType = isTeacher
    ? passphraseAnswered
      ? 'mentor'
      : ''
    : birthAnswered &&
        (!isYoung ||
          (youngPath === 'student' && passphraseAnswered) ||
          (youngPath === 'parent' && guardianConsent))
      ? 'student'
      : '';

  return (
    <ErrorBoundary componentPath="Signin/SignupForm">
      <div className={bodyClass}>
        {otherWay === 'code' ? (
          <ClassCodeEntry onBack={() => setOtherWay('')} />
        ) : otherWay === 'ask' ? (
          <AskTeacher
            onBack={() => setOtherWay('')}
            onUseClassCode={() => setOtherWay('code')}
          />
        ) : userType ? (
          <MainForm
            branchName={branchName}
            classLabel={classLabel}
            firstname={firstname}
            lastname={lastname}
            username={username}
            password={password}
            email={email}
            verifiedEmail={verifiedEmail}
            isGoogleSignup={isGoogleSignup}
            reenteredPassword={reenteredPassword}
            isUsernameAvailable={isUsernameAvailable}
            hasEmailError={hasEmailError}
            hasNameError={hasNameError}
            onSetBranchName={onSetBranchName}
            onSetClassLabel={onSetClassLabel}
            onSetFirstname={onSetFirstname}
            onSetLastname={onSetLastname}
            onSetEmail={onSetEmail}
            onSetVerifiedEmail={onSetVerifiedEmail}
            onSetIsGoogleSignup={onSetIsGoogleSignup}
            onApplyGoogleIdentity={onApplyGoogleIdentity}
            onSetPassword={onSetPassword}
            onSetReenteredPassword={onSetReenteredPassword}
            onSetHasNameError={onSetHasNameError}
            onSetHasEmailError={onSetHasEmailError}
            onSetIsUsernameAvailable={onSetIsUsernameAvailable}
            onSetUsername={onSetUsername}
            onBackToSelection={handleBackFromForm}
            onNeedsGuardian={() => {
              setServerSaysYoung(true);
              setYoungPath('');
            }}
            onShowLoginForm={onShowLoginForm}
            passphrase={passphrase}
            invite={
              isTeacher
                ? undefined
                : activeInvite?.token ||
                  (youngPath === 'parent' && guardianConsent
                    ? directKey
                    : undefined)
            }
            birthYear={isTeacher ? undefined : birth?.birthYear}
            birthMonth={isTeacher ? undefined : birth?.birthMonth}
            birthDate={isTeacher ? undefined : birth?.birthDate}
            guardianConsent={
              isYoung && youngPath === 'parent' && guardianConsent
                ? guardianConsent
                : undefined
            }
            userType={userType}
          />
        ) : isTeacher || (birthAnswered && youngPath === 'student') ? (
          <SecretPassPhrase
            onBack={handleLeaveQuestion}
            onSetPassphrase={setPassphrase}
            onSetIsPassphraseValid={onSetIsPassphraseValid}
            passphrase={passphrase}
          />
        ) : invite && !inviteAccepted ? (
          <InvitePass
            inviterName={invite.inviterName || ''}
            source={invite.source || 'guest'}
            minecraftName={invite.minecraftName}
            onContinue={() => setInviteAccepted(true)}
            onSkipInvite={() => setInvite(null)}
            onLogIn={onShowLoginForm}
          />
        ) : !birth || !birthAnswered ? (
          <AgeCheck
            initial={birth}
            onBack={invite ? () => setInviteAccepted(false) : undefined}
            onContinue={(answer) => {
              setBirth(answer);
              setBirthAnswered(true);
            }}
          />
        ) : youngPath === 'parent' ? (
          <GuardianConsent
            key={activeInvite?.token || directKey}
            inviteToken={activeInvite?.token || directKey}
            birthYear={birth.birthYear}
            birthMonth={birth.birthMonth}
            birthDate={birth.birthDate}
            initialFirstName={firstname}
            changeLabel="Back"
            onChangeBirth={() => setYoungPath('')}
            onApproved={({ consentId, secret, childFirstName }) => {
              if (!firstname.trim()) onSetFirstname(childFirstName);
              setGuardianConsent({ consentId, secret });
            }}
          />
        ) : (
          <UnderFourteen
            onStudent={() => setYoungPath('student')}
            onParent={() => setYoungPath('parent')}
            onBack={() => setBirthAnswered(false)}
          />
        )}
        {onEntryScreen && (
          <section className={otherWaysClass}>
            <div className={otherWaysLabelClass}>Other ways to join</div>
            <div className={otherWaysRowClass}>
              <Button
                variant="soft"
                color="logoBlue"
                uppercase={false}
                stretch
                onClick={() => setOtherWay('code')}
              >
                <Icon icon="qrcode" />
                <span className={choiceTextClass}>
                  <b>I have a class code</b>
                  <small>From your teacher’s screen or board</small>
                </span>
              </Button>
              <Button
                variant="soft"
                color="logoBlue"
                uppercase={false}
                stretch
                onClick={() => setOtherWay('ask')}
              >
                <Icon icon="chalkboard-teacher" />
                <span className={choiceTextClass}>
                  <b>Ask my teacher</b>
                  <small>Find your teacher and ask for an account</small>
                </span>
              </Button>
              <Button
                variant="soft"
                color="logoBlue"
                uppercase={false}
                stretch
                onClick={() => setIsTeacher(true)}
              >
                <Icon icon="school" />
                <span className={choiceTextClass}>
                  <b>I’m a teacher</b>
                  <small>Answer our question and ask for approval</small>
                </span>
              </Button>
            </div>
          </section>
        )}
      </div>
      {/* MainForm, the class-code screen and Ask my teacher bring their own
          footer buttons (ModalFooter) */}
      {!otherWay && !userType && (
        <ModalFooter>
          <Button variant="ghost" color="orange" onClick={onShowLoginForm}>
            {iAlreadyHaveAnAccountLabel}
          </Button>
        </ModalFooter>
      )}
    </ErrorBoundary>
  );

  function handleLeaveQuestion() {
    setPassphrase('');
    onSetIsPassphraseValid(false);
    setIsTeacher(false);
    setYoungPath('');
  }

  function handleBackFromForm() {
    if (isTeacher || (isYoung && youngPath === 'student')) {
      handleLeaveQuestion();
    } else if (guardianConsent) setGuardianConsent(null);
    else setBirthAnswered(false);
  }
}

// the steps' own spacing rules, as before the layout change
const bodyClass = css`
  width: 100%;
  min-height: 22vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 1.5rem 0.5rem 0.5rem;
  section:first-of-type {
    margin-top: 0;
  }
  input {
    margin-top: 0.5rem;
  }
  label {
    font-weight: bold;
  }
`;
const otherWaysClass = css`
  width: 100%;
  max-width: 52rem;
  margin: 3rem auto 0 !important;
  padding-top: 1.6rem;
  border-top: 1px solid var(--ui-border);
`;
const otherWaysLabelClass = css`
  margin-bottom: 1rem;
  text-align: center;
  font-size: 1.3rem;
  font-weight: 700;
  color: ${Color.darkGray()};
`;
const otherWaysRowClass = css`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
  }
`;
