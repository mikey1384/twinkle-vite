import { clearAppReferral, getReferralBuildId } from '~/helpers/appReferral';
import { clearPromoArrival } from '~/helpers/promoArrival';
import BackButton from '../../BackButton';
import ChoiceRow from '../../ChoiceRow';
import StepHeading from '../../StepHeading';
import {
  dividerClass,
  errorClass,
  fieldRowClass,
  linkButtonClass,
  stepClass
} from '../stepStyles';
import React, { useEffect, useMemo, useState } from 'react';
import Username from './Username';
import Password from './Password';
import NameAndEmail from './NameAndEmail';
import FriendCodeField from './FriendCodeField';
import FullName, { BranchName } from './FullName';
import {
  isFullName,
  joinName,
  useSaidError,
  useSignupVoice
} from '../../signupVoice';
import { saveParentLang } from '~/containers/ParentDashboard/parentLang';
import TwinkleWorldChoice from '~/components/TwinkleWorldChoice';
import { useToast } from '~/contexts/Toast';
import {
  signupEmailEligibility,
  twinkleWorldCopy
} from '~/helpers/twinkleWorldEmail';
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
import { borderRadius } from '~/constants/css';
import {
  clearGuardianConsent,
  clearSignupInvite,
  needsGuardianConsent
} from '~/helpers/signupPasses';
import { connectParentNext } from '~/helpers/parentInvite';
import { asksSignupReason, type SignupReason } from '~/helpers/signupReason';
import {
  clearAmbassadorAttribution,
  getStoredAmbassadorAttribution,
  normalizeReferralCode
} from '~/helpers/ambassadorAttribution';
import { css } from '@emotion/css';
const passwordPages = ['username', 'password', 'name_and_email'];
const titles: Record<string, [en: string, ko: string]> = {
  choose_method: [
    'How would you like to sign up?',
    '가입 방법을 선택해 주세요'
  ],
  google_finish: [
    'Almost done! Pick your username',
    '아이디를 정하시면 거의 끝납니다'
  ],
  username: ['What is your username going to be?', '아이디를 정해 주세요'],
  password: ['Set a password', '비밀번호를 정해 주세요'],
  name_and_email: [
    'What is your name and your email?',
    '성함과 이메일을 입력해 주세요'
  ]
};

const GOOGLE_FAILED_KO =
  'Google 계정으로 가입하지 못했습니다. 아이디와 비밀번호로 가입해 주세요.';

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
  signupReason,
  hagwonBranch,
  hagwonName, hagwonDetail, hagwonPassphrase,
  guardianConsent,
  userType,
  googleName,
  workRole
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
  signupReason?: SignupReason;
  hagwonBranch?: string | null;
  // the name their hagwon branch knows them by
  hagwonName?: string; hagwonDetail?:string; hagwonPassphrase?: string;
  guardianConsent?: { consentId: number; secret: string };
  userType: string;
  // the whole name Google gave, in any alphabet
  googleName: string;
  workRole?: 'staff';
}) {
  const { audience, lang, say } = useSignupVoice();
  // one field for the whole name, kept as the first name
  const hasFullName = audience === 'parent' || audience === 'staff';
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
  const [errorMessage, setErrorMessage] = useSaidError();
  // 14 to 17: nobody has to say yes, so a parent is only suggested
  const isTeen =
    audience === 'player' &&
    userType !== 'mentor' &&
    Boolean(birthYear && birthMonth && birthDate) &&
    !guardianConsent &&
    !needsGuardianConsent(Number(birthYear), Number(birthMonth)) &&
    !asksSignupReason(birthDate);
  const [wantsParent, setWantsParent] = useState(false);
  const [verifyingGoogle, setVerifyingGoogle] = useState(false);
  const [signingUp, setSigningUp] = useState(false);
  const [storedAttribution] = useState(() => getStoredAmbassadorAttribution());
  const [referralCode, setReferralCode] = useState(
    () => storedAttribution?.code || ''
  );

  // names Google gave before they said who they are
  useEffect(() => {
    if (!hasFullName) return;
    // the parts Google gave in English letters are already in the fields
    const isGoogles =
      googleName.includes(firstname) && googleName.includes(lastname);
    if (googleName && isGoogles) onSetFirstname(googleName);
    else if (lastname) onSetFirstname(joinName(firstname, lastname));
    if (lastname) onSetLastname('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasFullName]);

  // If Google OAuth is disabled/killed on the server, go straight to username.
  useEffect(() => {
    if (displayedPage === 'choose_method' && googleChecked && !googleClientId) {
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
      (displayedPage === 'name_and_email' ||
        displayedPage === 'google_finish') &&
      userType === 'mentor'
    ) {
      return say(
        'The following message will be sent to the admins for approval',
        '운영자가 확인할 내용입니다'
      );
    }
    return say(...titles[displayedPage]);
  }, [displayedPage, say, userType]);

  const isEmailVerified = useMemo(() => {
    return Boolean(email) && email === verifiedEmail;
  }, [email, verifiedEmail]);

  const googleFirstnameError = useMemo(() => {
    if (!firstname || hasFullName) return '';
    return isValidRealname(firstname)
      ? ''
      : 'Use English letters for first name';
  }, [firstname, hasFullName]);
  const googleLastnameError = useMemo(() => {
    if (!lastname || hasFullName) return '';
    return isValidRealname(lastname) ? '' : 'Use English letters for last name';
  }, [hasFullName, lastname]);
  const isNameMissing = hasFullName
    ? !isFullName(firstname)
    : stringIsEmpty(firstname) || stringIsEmpty(lastname);

  const showToast = useToast();
  const eligibility = signupEmailEligibility({
    userType,
    birthYear,
    birthMonth,
    guardianConsent
  });
  const offerEmail =
    isOnFinalPage && isEmailVerified && eligibility !== 'hidden'
      ? verifiedEmail
      : '';
  const [choice, setChoice] = useState<{
    email: string;
    ageConfirmed: boolean;
  } | null>(null);
  // Returning to a previous step or switching Google accounts resets both
  // choices. Matching the address also prevents a stale opt-in before effects run.
  useEffect(() => {
    setChoice(null);
  }, [offerEmail]);
  const selected = Boolean(offerEmail && choice?.email === offerEmail);
  const optIn =
    selected && (eligibility === 'eligible' || choice?.ageConfirmed === true);

  const isGoogleFinishIncomplete = useMemo(() => {
    const isTeacherRequirementMet =
      !stringIsEmpty(branchName) &&
      (workRole === 'staff' || !stringIsEmpty(classLabel));
    return (
      !isUsernameAvailable ||
      !isEmailVerified ||
      isNameMissing ||
      Boolean(googleFirstnameError) ||
      Boolean(googleLastnameError) ||
      (userType === 'mentor' && !isTeacherRequirementMet)
    );
  }, [
    branchName,
    classLabel,
    isNameMissing,
    googleFirstnameError,
    googleLastnameError,
    isEmailVerified,
    isUsernameAvailable,
    userType,
    workRole
  ]);

  const isEmailAndNamePageIncomplete = useMemo(() => {
    const isTeacherRequirementMet =
      !stringIsEmpty(branchName) &&
      (workRole === 'staff' || !stringIsEmpty(classLabel));
    return (
      hasEmailError ||
      hasNameError ||
      isNameMissing ||
      stringIsEmpty(email) ||
      !isEmailVerified ||
      (userType === 'mentor' && !isTeacherRequirementMet)
    );
  }, [
    branchName,
    classLabel,
    email,
    hasEmailError,
    hasNameError,
    isEmailVerified,
    isNameMissing,
    userType,
    workRole
  ]);

  const isPageIncomplete =
    (displayedPage === 'google_finish' && isGoogleFinishIncomplete) ||
    (displayedPage === 'username' && !isUsernameAvailable) ||
    (displayedPage === 'password' &&
      (stringIsEmpty(password) || password !== reenteredPassword)) ||
    (displayedPage === 'name_and_email' && isEmailAndNamePageIncomplete);

  return (
    <div className={stepClass} onKeyDown={handleEnter}>
      <StepHeading title={displayedTitle} />
      {displayedPage === 'choose_method' && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 'calc(18 * var(--px))'
          }}
        >
          <GoogleAuthButton
            mode="signin"
            showDivider={false}
            lang={lang}
            caption={
              hasFullName
                ? say(
                    'Fastest: no password or email code needed',
                    '가장 빠릅니다. 비밀번호와 인증번호가 필요 없습니다.'
                  )
                : 'Fastest — sign up with your Google or school Google account (no password or email code needed)'
            }
            disabled={verifyingGoogle}
            onCredential={handleGoogleChooseSignup}
            onError={(msg) => setErrorMessage(msg)}
          />
          <div className={dividerClass} style={{ width: '100%' }}>
            {say('or', '또는')}
          </div>
          <ChoiceRow
            icon="user"
            title={say('Use a username & password', '아이디와 비밀번호로 가입')}
            description={say(
              "You'll verify an email with a code",
              '이메일로 인증번호를 받습니다'
            )}
            disabled={verifyingGoogle}
            onClick={() => {
              setErrorMessage('');
              onSetIsGoogleSignup(false);
              setDisplayedPage('username');
            }}
          />
        </div>
      )}
      {displayedPage === 'google_finish' && (
        <div>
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
              background: 'var(--tw-success-tint)',
              border: '1px solid var(--tw-success-border)',
              color: 'var(--tw-success-ink)',
              fontSize: '1.35rem'
            }}
          >
            <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Icon icon="check-circle" style={{ marginRight: '0.6rem' }} />
              {say('Google verified:', 'Google 확인됨:')} <b>{verifiedEmail}</b>
            </span>
            <button
              type="button"
              onClick={() => {
                setErrorMessage('');
                onSetEmail('');
                onSetVerifiedEmail('');
                onSetIsGoogleSignup(false);
                setDisplayedPage(googleClientId ? 'choose_method' : 'username');
              }}
              className={linkButtonClass}
            >
              {say('Switch account', '다른 계정 사용')}
            </button>
          </div>
          <Username
            fullWidth
            username={username}
            isUsernameAvailable={isUsernameAvailable}
            onSetIsUsernameAvailable={onSetIsUsernameAvailable}
            onSetUsername={onSetUsername}
          />
          {hasFullName && (
            <div className={fullNameClass}>
              <FullName
                name={firstname}
                hasError={!!firstname && !isFullName(firstname)}
                onSetName={onSetFirstname}
              />
              {workRole === 'staff' && (
                <BranchName
                  branchName={branchName}
                  onSetBranchName={onSetBranchName}
                />
              )}
            </div>
          )}
          {!hasFullName && (
            <div className={fieldRowClass} style={{ marginTop: '1.8rem' }}>
              <div>
                <label htmlFor="signup-first-name">First name</label>
                <Input
                  id="signup-first-name"
                  maxLength={30}
                  hasError={Boolean(googleFirstnameError)}
                  value={firstname}
                  placeholder="First name (English)"
                  onChange={(text) => onSetFirstname(text)}
                />
                {googleFirstnameError && (
                  <p className={errorClass}>{googleFirstnameError}</p>
                )}
              </div>
              <div>
                <label htmlFor="signup-last-name">Last name</label>
                <Input
                  id="signup-last-name"
                  maxLength={30}
                  hasError={Boolean(googleLastnameError)}
                  value={lastname}
                  placeholder="Last name (English)"
                  onChange={(text) => onSetLastname(text.trim())}
                />
                {googleLastnameError && (
                  <p className={errorClass}>{googleLastnameError}</p>
                )}
              </div>
            </div>
          )}
          {userType === 'mentor' && !hasFullName && (
            <div className={fieldRowClass} style={{ marginTop: '1.2rem' }}>
              <div>
                <label htmlFor="signup-class-name">Class name</label>
                <Input
                  id="signup-class-name"
                  maxLength={50}
                  placeholder="Class name"
                  onChange={onSetClassLabel}
                  value={classLabel}
                />
              </div>
              <div>
                <label htmlFor="signup-branch-name">Branch name</label>
                <Input
                  id="signup-branch-name"
                  maxLength={50}
                  placeholder="Branch name"
                  onChange={onSetBranchName}
                  value={branchName}
                />
              </div>
            </div>
          )}
          {!hasFullName && (
            <FriendCodeField value={referralCode} onChange={setReferralCode} />
          )}
        </div>
      )}
      {displayedPage === 'username' && (
        <Username
          fullWidth
          username={username}
          isUsernameAvailable={isUsernameAvailable}
          onSetIsUsernameAvailable={onSetIsUsernameAvailable}
          onSetUsername={onSetUsername}
        />
      )}
      {displayedPage === 'password' && (
        <Password
          fullWidth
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
          {!hasFullName && (
            <FriendCodeField value={referralCode} onChange={setReferralCode} />
          )}
        </>
      )}
      {offerEmail && (
        <div
          className={css`
            max-width: 48rem;
            margin: 1.6rem auto 0;
            padding: 0.4rem 1.4rem 0.8rem;
            border-radius: 1.2rem;
            background: #f4f8ff;
            border: 1px solid #dce7fb;
          `}
        >
          <TwinkleWorldChoice
            lang={lang}
            checked={selected}
            disabled={signingUp}
            onChange={(checked) =>
              setChoice(
                checked ? { email: offerEmail, ageConfirmed: false } : null
              )
            }
          />
          {selected && eligibility === 'confirm' && (
            <TwinkleWorldChoice
              age
              lang={lang}
              checked={!!choice?.ageConfirmed}
              disabled={signingUp}
              hint={
                choice?.ageConfirmed ? undefined : twinkleWorldCopy(lang).skip
              }
              onChange={(ageConfirmed) =>
                setChoice({ email: offerEmail, ageConfirmed })
              }
            />
          )}
        </div>
      )}
      {isTeen && isOnFinalPage && (
        <label className={parentLineClass}>
          <input
            type="checkbox"
            checked={wantsParent}
            disabled={signingUp}
            onChange={(e) => setWantsParent(e.target.checked)}
          />
          <span>
            Connect a parent next (optional)
            <small>They can see what you learn and make, never your chats.</small>
          </span>
        </label>
      )}
      {errorMessage && (
        <p role="alert" className={errorClass}>
          {errorMessage}
        </p>
      )}
      {userType === 'mentor' &&
        displayedPage !== 'choose_method' &&
        displayedPage !== 'username' && (
          <div style={{ marginTop: '2rem', textAlign: 'center' }}>
            <button
              type="button"
              className={linkButtonClass}
              onClick={onBackToSelection}
            >
              {workRole === 'staff'
                ? say("Actually, I'm not office staff", '사무직원이 아닙니다')
                : "Actually, I'm not a teacher"}
            </button>
          </div>
        )}
      {/* the same Back and Next as before, in the window's footer */}
      <ModalFooter>
        <BackButton onClick={handlePrevious} />
        {displayedPage === 'choose_method' && (
          <Button variant="ghost" color="theme" onClick={onShowLoginForm}>
            {say('I already have an account', '이미 계정이 있습니다')}
          </Button>
        )}
        {displayedPage !== 'choose_method' && (
          <Button
            disabled={isPageIncomplete}
            loading={signingUp}
            onClick={handleNext}
          >
            <span>
              {isOnFinalPage
                ? say('Create my account!', '계정 만들기')
                : say('Next', '다음')}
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
        if (hasFullName) {
          onSetFirstname(
            firstname || joinName(result.givenName, result.familyName)
          );
          onSetLastname('');
        }
        setDisplayedPage('google_finish');
      } else {
        setErrorMessage(
          'Google sign-up could not be verified. You can sign up with username & password instead.',
          GOOGLE_FAILED_KO
        );
      }
    } catch (error: any) {
      setErrorMessage(
        getErrorMessage(
          error,
          'Google sign-up failed. If your school blocks Google sign-in, use username & password instead.'
        ),
        GOOGLE_FAILED_KO
      );
    } finally {
      setVerifyingGoogle(false);
    }
  }

  // Enter in a field does what the footer's button does
  function handleEnter(event: React.KeyboardEvent<HTMLDivElement>) {
    const field = event.target as HTMLInputElement;
    if (
      event.key !== 'Enter' ||
      event.nativeEvent.isComposing ||
      field.tagName !== 'INPUT' ||
      field.type === 'checkbox' ||
      displayedPage === 'choose_method' ||
      isPageIncomplete ||
      signingUp
    ) {
      return;
    }
    handleNext();
  }

  function handlePrevious() {
    setErrorMessage('');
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
        className: workRole === 'staff' ? '' : (classLabel || '').trim(),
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
        signupReason,
        hagwonBranch,
        hagwonName, hagwonDetail, hagwonPassphrase,
        guardianConsent,
        referralBuildId: getReferralBuildId(),
        userType,
        workRole,
        ...(cleanReferralCode && !hasFullName
          ? { referralCode: cleanReferralCode }
          : {}),
        ...(latestAttribution?.token
          ? { ambassadorToken: latestAttribution.token }
          : {})
      });
      // clears the invite with its consent; a direct key has only the consent
      // (a parent's own sign-up leaves the child's request in this browser alone)
      if (invite) clearSignupInvite();
      else if (audience !== 'parent') clearGuardianConsent();
      clearAppReferral();
      // a parent signs up first: what brought the family still opens for the child
      if (audience !== 'parent') clearPromoArrival();
      clearAmbassadorAttribution();
      // their page opens in the language they signed up in
      if (audience === 'parent') saveParentLang(lang);
      if (isTeen && wantsParent) connectParentNext();
      const { twinkleWorld, ...account } = data;
      onSignup(account);
      onSetUserState({ userId: account.id, newState: account });
      if (optIn) {
        const copy = twinkleWorldCopy(lang);
        showToast({
          message:
            twinkleWorld?.subscribed === true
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
      if (error?.code === 'guardian_consent' && audience === 'parent') {
        // a child asked for a parent's yes on this device in the last days
        setErrorMessage(
          'A child was signing up on this device. Please open the approval email we sent you: you can make your parent account there. Or sign up on your own phone.',
          '이 기기에서 자녀가 가입하고 있었습니다. 받으신 가입 승인 이메일을 열어 주세요. 그곳에서 학부모 계정을 만드실 수 있습니다. 이메일이 없으면 본인 휴대전화에서 가입해 주세요.'
        );
        return;
      }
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
      setErrorMessage(
        msg.trim(),
        '계정을 만들지 못했습니다. 아이디와 이메일을 확인하신 뒤 다시 시도해 주세요.'
      );
    } finally {
      setSigningUp(false);
    }
  }
}

const parentLineClass = css`
  display: flex;
  align-items: flex-start;
  gap: calc(10 * var(--px));
  margin-top: calc(18 * var(--px));
  padding: calc(12 * var(--px));
  border: 1px solid var(--ui-border);
  border-radius: ${borderRadius};
  font-size: 1.5rem;
  line-height: 1.5;
  cursor: pointer;
  input {
    flex: none;
    width: 1.8rem;
    height: 1.8rem;
    margin: 0.2rem 0 0;
  }
  small {
    display: block;
    color: #64748b;
    font-size: 1.3rem;
  }
`;

const fullNameClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(14 * var(--px));
  margin-top: calc(18 * var(--px));
`;
