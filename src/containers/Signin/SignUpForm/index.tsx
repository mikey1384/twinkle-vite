import React, { useEffect, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Button from '~/components/Button';
import BackButton from '../BackButton';
import MainForm from './MainForm';
import SecretPassPhrase from './SecretPassPhrase';
import InvitePass from './InvitePass';
import AgeCheck, { type BirthAnswer } from './AgeCheck';
import UnderFourteen from './UnderFourteen';
import WhatBringsYou from './WhatBringsYou';
import ChoiceRow from '../ChoiceRow';
import { choiceListClass, dividerClass, pageClass } from './stepStyles';
import GuardianConsent from './GuardianConsent';
import ClassCodeEntry from '~/containers/Classrooms/ClassCodeEntry';
import AskTeacher from '~/containers/Classrooms/AskTeacher';
import { getClassAsk } from '~/containers/Classrooms/shared';
import ModalFooter from '~/components/Modal/Footer';
import { useAppContext } from '~/contexts';
import {
  clearGuardianConsent,
  clearSignupInvite,
  createDirectSignupKey,
  getDirectGuardianConsent,
  getGuardianConsent,
  getSignupInvite,
  needsGuardianConsent,
  type SignupInvite
} from '~/helpers/signupPasses';
import { asksSignupReason, type SignupReason } from '~/helpers/signupReason';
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
// always answer the question, then wait for approval as before. Grown-ups also
// say what brings them here (2026-12-24).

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
  // (even with an invite still stored: the child chose to join without it)
  const [resumed] = useState(getDirectGuardianConsent);
  const [directKey, setDirectKey] = useState(
    () => resumed?.inviteToken || createDirectSignupKey()
  );
  const [birth, setBirth] = useState<BirthAnswer | null>(resumed);
  const [birthAnswered, setBirthAnswered] = useState(!!resumed);
  // 18 and older: what brings them here
  const [reason, setReason] = useState<SignupReason | null>(null);
  const [reasonAnswered, setReasonAnswered] = useState(false);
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
  const needsReason =
    birthAnswered && !reasonAnswered && asksSignupReason(birth?.birthDate);
  const passphraseAnswered = isPassphraseValid && !!passphrase;
  const activeInvite = inviteAccepted ? invite : null;

  useEffect(() => {
    const stored = getSignupInvite();
    if (!stored || resumed) return;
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
        !needsReason &&
        (!isYoung ||
          (youngPath === 'student' && passphraseAnswered) ||
          (youngPath === 'parent' && guardianConsent))
      ? 'student'
      : '';
  // the way back from the steps that share this window's footer
  const stepBack =
    isTeacher || (birthAnswered && youngPath)
      ? handleLeaveQuestion
      : birthAnswered
        ? () => setBirthAnswered(false)
        : invite && inviteAccepted
          ? () => setInviteAccepted(false)
          : null;

  return (
    <ErrorBoundary componentPath="Signin/SignupForm">
      <div className={pageClass}>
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
            signupReason={(reasonAnswered && !isTeacher && !isYoung && reason) || undefined}
            guardianConsent={
              isYoung && youngPath === 'parent' && guardianConsent
                ? guardianConsent
                : undefined
            }
            userType={userType}
          />
        ) : isTeacher || (birthAnswered && youngPath === 'student') ? (
          <SecretPassPhrase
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
            onContinue={handleBirthAnswer}
          />
        ) : needsReason ? (
          <WhatBringsYou
            reason={reason}
            onSetReason={setReason}
            onTeacher={() => setIsTeacher(true)}
            onContinue={() => setReasonAnswered(true)}
          />
        ) : youngPath === 'parent' ? (
          <GuardianConsent
            key={activeInvite?.token || directKey}
            inviteToken={activeInvite?.token || directKey}
            birthYear={birth.birthYear}
            birthMonth={birth.birthMonth}
            birthDate={birth.birthDate}
            initialFirstName={firstname}
            onApproved={({ consentId, secret, childFirstName }) => {
              if (!firstname.trim()) onSetFirstname(childFirstName);
              setGuardianConsent({ consentId, secret });
            }}
          />
        ) : (
          <UnderFourteen
            onStudent={() => setYoungPath('student')}
            onParent={handleAskParent}
          />
        )}
        {onEntryScreen && (
          <section className={otherWaysClass}>
            <div className={dividerClass}>Other ways to join</div>
            <div className={choiceListClass}>
              <ChoiceRow
                icon="qrcode"
                title="I have a class code"
                description="Type it in to join"
                onClick={() => setOtherWay('code')}
              />
              <ChoiceRow
                icon="chalkboard-teacher"
                title="Ask my teacher"
                description="Find them and ask to join"
                onClick={() => setOtherWay('ask')}
              />
              <ChoiceRow
                icon="school"
                title="I’m a teacher"
                description="We'll review your request"
                onClick={() => setIsTeacher(true)}
              />
            </div>
          </section>
        )}
      </div>
      {/* MainForm, the class-code screen and Ask my teacher bring their own
          footer buttons (ModalFooter) */}
      {!otherWay && !userType && (
        <ModalFooter>
          {stepBack && (
            <BackButton onClick={stepBack} />
          )}
          <Button variant="ghost" color="theme" onClick={onShowLoginForm}>
            {iAlreadyHaveAnAccountLabel}
          </Button>
        </ModalFooter>
      )}
    </ErrorBoundary>
  );

  function handleBirthAnswer(answer: BirthAnswer) {
    // A different birthday drops the request made for the old one: it was sent
    // with that date, and may no longer be needed at all.
    if (
      birth &&
      (birth.birthDate !== answer.birthDate ||
        birth.birthYear !== answer.birthYear ||
        birth.birthMonth !== answer.birthMonth)
    ) {
      clearGuardianConsent();
      setGuardianConsent(null);
      setServerSaysYoung(false);
      setYoungPath('');
    }
    setReasonAnswered(false);
    setBirth(answer);
    setBirthAnswered(true);
  }

  function handleAskParent() {
    // Each new request gets its own key: an approval works once.
    if (!getGuardianConsent(directKey)) setDirectKey(createDirectSignupKey());
    setYoungPath('parent');
  }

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
    else if (reasonAnswered) setReasonAnswered(false);
    else setBirthAnswered(false);
  }
}

const otherWaysClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(14 * var(--px));
  margin-top: calc(24 * var(--px));
`;
