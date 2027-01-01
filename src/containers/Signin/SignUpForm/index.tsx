import { css } from '@emotion/css';
import React, { useEffect, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Button from '~/components/Button';
import BackButton from '../BackButton';
import MainForm from './MainForm';
import SecretPassPhrase from './SecretPassPhrase';
import InvitePass from './InvitePass';
import AgeCheck, { type BirthAnswer } from './AgeCheck';
import ParentHere from './ParentHere';
import UnderFourteen from './UnderFourteen';
import { keepChildToMake } from '~/helpers/parentInvite';
import WhatBringsYou from './WhatBringsYou';
import { KnowsUs, WhatDoYouDo, WhoAreYou } from './WhoAreYou';
import { ParentIntro, TooYoungForParent } from './ParentIntro';
import LangSwitch from './LangSwitch';
import {
  SignupVoiceProvider,
  speaksKorean,
  type SignupAudience
} from '../signupVoice';
import type { ParentLang } from '~/containers/ParentDashboard/copy';
import {
  detectSavedParentLang,
  saveParentLang
} from '~/containers/ParentDashboard/parentLang';
import { pageClass } from './stepStyles';
import GuardianConsent from './GuardianConsent';
import HagwonQuestion from './HagwonQuestion';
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
//
// First of all, who is joining (2026-12-24): to play, as a parent, or from a
// Twinkle academy. Skipped where the way in already says it: the parent page, an
// invite, or the Word Battle tour. Office staff answer the academy's question
// like teachers do.

const PARENT_REASON: SignupReason = { choice: 'parent', detail: '' };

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
  onSetTitle,
  onShowLoginForm,
  googleName,
  startAs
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
  // the window's title, in the language of the form
  onSetTitle: (title: string) => void;
  // in the language the form was in
  onShowLoginForm: (lang?: ParentLang) => void;
  // the whole name Google gave, in any alphabet
  googleName: string;
  // the way in already said who they are
  startAs?: 'parent' | 'player' | '';
}) {
  const [who, setWho] = useState<'' | 'player' | 'parent' | 'work'>(
    () =>
      startAs ||
      (getDirectGuardianConsent() || isOnPlayersTour() ? 'player' : '')
  );
  const [workRole, setWorkRole] = useState<'' | 'teacher' | 'staff'>('');
  const [lang, setLang] = useState<ParentLang>(detectSavedParentLang);
  // the parent page has the introduction itself
  const [introStep, setIntroStep] = useState<'ask' | 'read' | 'done'>(
    startAs === 'parent' ? 'done' : 'ask'
  );
  const isParent = who === 'parent';
  // teachers and office staff take the same steps
  const isTeacher = who === 'work' && !!workRole;
  const [passphrase, setPassphrase] = useState('');
  const getInviteView = useAppContext((v) => v.requestHelpers.getSignupInvite);
  // an invite pass in this browser: who invited you
  const [invite, setInvite] = useState<SignupInvite | null>(null);
  const [inviteAccepted, setInviteAccepted] = useState(false);
  // a parent was already asked from this browser: back to the waiting screen
  // (even with an invite still stored: the child chose to join without it)
  // never for a parent from their own page: it's the child's, on a shared computer
  const [resumed] = useState(() =>
    startAs === 'parent' ? null : getDirectGuardianConsent()
  );
  const [directKey, setDirectKey] = useState(
    () => resumed?.inviteToken || createDirectSignupKey()
  );
  const [birth, setBirth] = useState<BirthAnswer | null>(resumed);
  const [birthAnswered, setBirthAnswered] = useState(!!resumed);
  // 18 and older: what brings them here
  const [reason, setReason] = useState<SignupReason | null>(null);
  const [reasonAnswered, setReasonAnswered] = useState(false);
  // under 18: the hagwon branch they say they go to (null: none)
  const [hagwonBranch, setHagwonBranch] = useState<string | null>();
  const [hagwonDetail,setDetail]=useState<string>();
  const [hagwonName, setHagwonName] = useState<string>();
  const [hagwonPassphrase, setHagwonPassphrase] = useState<string>();
  const [hagwonAnswered, setHagwonAnswered] = useState(false);
  const [hagwonPick, setHagwonPick] = useState('');
  const [hagwonYes, setHagwonYes] = useState(false);
  // under 14: a parent or guardian approves; a Twinkle student answers the
  // students' question first
  const [youngPath, setYoungPath] = useState<'' | 'student' | 'parent'>(
    resumed ? (resumed.asStudent ? 'student' : 'parent') : ''
  );
  // a Twinkle student under 14 does it without a parent next to them
  const [asksByEmail, setAsksByEmail] = useState(!!resumed);
  const [serverSaysYoung, setServerSaysYoung] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState<{
    consentId: number;
    secret: string;
  } | null>(null);
  const isYoung =
    serverSaysYoung ||
    (!!birth && needsGuardianConsent(birth.birthYear, birth.birthMonth));
  const isGrownUp = asksSignupReason(birth?.birthDate);
  const needsReason =
    !isParent && birthAnswered && !reasonAnswered && isGrownUp;
  const audience: SignupAudience = isParent
    ? 'parent'
    : (who === 'work' && workRole) || 'player';
  const korean = speaksKorean(audience) && lang === 'ko';
  const passphraseAnswered = isPassphraseValid && !!passphrase;
  const activeInvite = inviteAccepted ? invite : null;

  useEffect(() => {
    const stored = getSignupInvite();
    if (!stored || resumed || startAs === 'parent') return;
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
            setWho('player');
            setBirth({
              birthYear: consent.birthYear,
              birthMonth: consent.birthMonth,
              birthDate: consent.birthDate
            });
            setBirthAnswered(true);
            setYoungPath(consent.asStudent ? 'student' : 'parent');
            setAsksByEmail(true);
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

  // who the form is for, once every earlier step is answered
  const readyType = isTeacher
    ? passphraseAnswered
      ? 'mentor'
      : ''
    : isParent
      ? introStep === 'done' && birthAnswered && isGrownUp
        ? 'student'
        : ''
      : (who || invite) &&
          who !== 'work' &&
          birthAnswered &&
          !needsReason &&
          (!isYoung ||
            (guardianConsent &&
              (youngPath === 'parent' || passphraseAnswered)))
        ? 'student'
        : '';
  // the last question, once they may join: grown-ups said what brings them
  const needsHagwon =
    readyType === 'student' &&
    !hagwonAnswered &&
    // a parent answers for their child
    (isParent || !asksSignupReason(birth?.birthDate));
  const userType = needsHagwon ? '' : readyType;
  // the way back from the steps that share this window's footer
  const stepBack = needsHagwon
    ? hagwonPick
      ? () => setHagwonPick('')
      : hagwonYes
        ? () => setHagwonYes(false)
        : leaveLastStep
    : isTeacher || (!isParent && birthAnswered && youngPath)
      ? handleLeaveQuestion
      : isParent && introStep === 'read'
        ? () => setIntroStep('ask')
        : who &&
            birthAnswered &&
            who !== 'work' &&
            !(isParent && introStep === 'ask')
          ? () => setBirthAnswered(false)
          : isParent && introStep === 'done' && startAs !== 'parent'
            ? () => setIntroStep('ask')
            : who
              ? () => setWho('')
              : invite && inviteAccepted
                ? () => setInviteAccepted(false)
                : null;

  // the child said their birthday for a parent who then didn't go on
  useEffect(() => {
    if (!isParent) keepChildToMake(null);
  }, [isParent]);

  useEffect(() => {
    onSetTitle(korean ? '계정 만들기' : 'Create your account');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [korean]);

  return (
    <ErrorBoundary componentPath="Signin/SignupForm">
      <SignupVoiceProvider audience={audience} lang={lang}>
        <div
          className={`${pageClass} ${koreanClass}`}
          lang={korean ? 'ko' : undefined}
        >
          {speaksKorean(audience) && (
            <LangSwitch
              lang={lang}
              onChange={(next) => {
                setLang(next);
                // their page opens in it too
                if (isParent) saveParentLang(next);
              }}
            />
          )}
          {userType ? (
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
                clearHagwon();
                setServerSaysYoung(true);
                setYoungPath('');
              }}
              onShowLoginForm={handleShowLogin}
              passphrase={isParent ? '' : passphrase}
              googleName={googleName}
              workRole={isTeacher && workRole === 'staff' ? 'staff' : undefined}
              invite={
                isTeacher || isParent
                  ? undefined
                  : activeInvite?.token ||
                    (isYoung && guardianConsent ? directKey : undefined)
              }
              birthYear={isTeacher ? undefined : birth?.birthYear}
              birthMonth={isTeacher ? undefined : birth?.birthMonth}
              birthDate={isTeacher ? undefined : birth?.birthDate}
              signupReason={
                isParent
                  ? PARENT_REASON
                  : (reasonAnswered && !isTeacher && !isYoung && reason) ||
                    undefined
              }
              guardianConsent={
                !isParent && isYoung && guardianConsent
                  ? guardianConsent
                  : undefined
              }
              hagwonBranch={isTeacher ? undefined : hagwonBranch}
              hagwonDetail={hagwonDetail}
              hagwonPassphrase={isTeacher ? undefined : hagwonPassphrase}
              hagwonName={isTeacher ? undefined : hagwonName}
              userType={userType}
            />
          ) : needsHagwon ? (
            <HagwonQuestion
              forChild={isParent}
              korean={korean}
              isStudent={!isParent && isYoung && youngPath === 'student'}
              saidYes={hagwonYes}
              branch={hagwonPick}
              typedName={hagwonName}
              onBranch={setHagwonPick}
              onYes={() => setHagwonYes(true)}
              onAnswer={(branch, name, detail, passphrase) => {
                setDetail(detail);
                setHagwonPassphrase(passphrase);
                setHagwonBranch(branch);
                setHagwonName(name);
                setHagwonAnswered(true);
              }}
            />
          ) : !isParent &&
            who !== 'work' &&
            birthAnswered &&
            youngPath === 'student' &&
            !asksByEmail ? (
            <ParentHere
              onParent={handleParentHere}
              onAlone={() => setAsksByEmail(true)}
            />
          ) : isTeacher ||
            (!isParent &&
              birthAnswered &&
              youngPath === 'student' &&
              !passphraseAnswered) ? (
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
              onContinue={() => {
                setInviteAccepted(true);
                setWho('player');
              }}
              onSkipInvite={() => setInvite(null)}
              onLogIn={handleShowLogin}
            />
          ) : !who ? (
            <WhoAreYou
              onPlayer={() => setWho('player')}
              onParent={() => {
                // a birthday typed before may be the child's
                setBirthAnswered(false);
                setIntroStep('ask');
                setWho('parent');
              }}
              onWork={() => setWho('work')}
            />
          ) : who === 'work' ? (
            <WhatDoYouDo
              onTeacher={() => setWorkRole('teacher')}
              onStaff={() => setWorkRole('staff')}
            />
          ) : isParent && introStep === 'ask' ? (
            <KnowsUs
              onYes={() => setIntroStep('done')}
              onNo={() => setIntroStep('read')}
            />
          ) : isParent && introStep === 'read' ? (
            <ParentIntro onContinue={() => setIntroStep('done')} />
          ) : !birth || !birthAnswered ? (
            <AgeCheck initial={birth} onContinue={handleBirthAnswer} />
          ) : isParent ? (
            <TooYoungForParent
              onFixBirthday={() => setBirthAnswered(false)}
              onPlayer={() => setWho('player')}
            />
          ) : needsReason ? (
            <WhatBringsYou
              reason={reason}
              onSetReason={setReason}
              onParent={() => {
                setIntroStep('ask');
                setWho('parent');
              }}
              onTeacher={() => setWho('work')}
              onContinue={() => setReasonAnswered(true)}
            />
          ) : youngPath ? (
            <GuardianConsent
              key={activeInvite?.token || directKey}
              inviteToken={activeInvite?.token || directKey}
              birthYear={birth.birthYear}
              birthMonth={birth.birthMonth}
              birthDate={birth.birthDate}
              initialFirstName={firstname}
              asStudent={youngPath === 'student'}
              onApproved={({ consentId, secret, childFirstName }) => {
                if (!firstname.trim()) onSetFirstname(childFirstName);
                setGuardianConsent({ consentId, secret });
              }}
            />
          ) : (
            <UnderFourteen
              onStudent={() => handleYoungPath('student')}
              onParent={() => handleYoungPath('parent')}
            />
          )}
        </div>
        {/* MainForm brings its own footer buttons (ModalFooter) */}
        {!userType && (
          <ModalFooter>
            {stepBack && <BackButton onClick={stepBack} />}
            <Button variant="ghost" color="theme" onClick={handleShowLogin}>
              {korean ? '이미 계정이 있습니다' : 'I already have an account'}
            </Button>
          </ModalFooter>
        )}
      </SignupVoiceProvider>
    </ErrorBoundary>
  );

  function handleShowLogin() {
    onShowLoginForm(korean ? 'ko' : 'en');
  }

  function handleBirthAnswer(answer: BirthAnswer) {
    // A different birthday drops the request made for the old one: it was sent
    // with that date, and may no longer be needed at all.
    if (
      birth &&
      (birth.birthDate !== answer.birthDate ||
        birth.birthYear !== answer.birthYear ||
        birth.birthMonth !== answer.birthMonth)
    ) {
      if (!isParent) clearGuardianConsent();
      setGuardianConsent(null);
      setServerSaysYoung(false);
      setYoungPath('');
    }
    setReasonAnswered(false);
    clearHagwon();
    setBirth(answer);
    setBirthAnswered(true);
  }

  function handleYoungPath(path: 'student' | 'parent') {
    // Each new request gets its own key: an approval works once.
    const asked = getGuardianConsent(directKey);
    if (!asked) setDirectKey(createDirectSignupKey());
    // a request already sent goes on where it was
    setAsksByEmail(!!asked);
    setYoungPath(path);
  }

  // the parent takes over: their own account first, then the child's
  function handleParentHere() {
    if (birth) {
      keepChildToMake({ year: birth.birthYear, month: birth.birthMonth });
    }
    clearHagwon();
    setYoungPath('');
    setBirth(null);
    setBirthAnswered(false);
    // a Twinkle student's parent knows us
    setIntroStep('done');
    setWho('parent');
  }

  function clearHagwon() {
    setHagwonAnswered(false);
    setHagwonYes(false);
    setHagwonPick('');
    setHagwonBranch(undefined);
    setHagwonName(undefined);setDetail(undefined);setHagwonPassphrase(undefined);
  }

  function handleLeaveQuestion() {
    clearHagwon();
    setPassphrase('');
    onSetIsPassphraseValid(false);
    setWorkRole('');
    setYoungPath('');
  }

  function handleBackFromForm() {
    // one step back: what they picked and typed is still there
    if (hagwonAnswered && !isTeacher) setHagwonAnswered(false);
    else leaveLastStep();
  }

  function leaveLastStep() {
    if (isParent) setBirthAnswered(false);
    else if (isTeacher) handleLeaveQuestion();
    else if (guardianConsent) setGuardianConsent(null);
    else if (reasonAnswered) setReasonAnswered(false);
    else setBirthAnswered(false);
  }
}

// whole words, including the Korean lines on the first question
const koreanClass = css`
  word-break: keep-all;
  overflow-wrap: anywhere;
`;

// a story's tour link (Word Battle, Grammarbles): they came to play
function isOnPlayersTour() {
  const tour = new URLSearchParams(window.location.search).get('tour') || '';
  return ['word-battle', 'grammarbles'].includes(tour);
}
