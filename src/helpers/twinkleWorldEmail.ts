import { needsGuardianConsent } from './signupPasses';

export const TWINKLE_WORLD_VERSION = 'twinkle-world-v1';

export interface TwinkleWorldPreference {
  subscribed: boolean;
  canSubscribe: boolean;
  reason: 'verify_email' | 'guardian_required' | 'role' | 'suppressed' | null;
  version: string;
  addressBinding: string | null;
  needsResubscribeConfirmation: boolean;
  needsAgeConfirmation: boolean;
  changedAt: number | null;
}

export function signupEmailEligibility({
  userType,
  birthYear,
  birthMonth,
  guardianConsent
}: {
  userType: string;
  birthYear?: number;
  birthMonth?: number;
  guardianConsent?: unknown;
}) {
  if (userType !== 'student' || guardianConsent) return 'hidden';
  if (!birthYear && !birthMonth) return 'confirm';
  return birthYear && birthMonth && !needsGuardianConsent(birthYear, birthMonth)
    ? 'eligible'
    : 'hidden';
}

// without a language, the browser's
export function twinkleWorldCopy(lang?: 'en' | 'ko') {
  const ko = lang
    ? lang === 'ko'
    : typeof navigator !== 'undefined' && /^ko\b/i.test(navigator.language);
  return {
    lang: ko ? 'ko' : 'en',
    title: ko
      ? '트윈클 월드 이메일 받기 (선택)'
      : 'Email me Twinkle World (optional)',
    value: ko
      ? '새 호가 나올 때마다 영문 이메일로 알려 드려요. 게임과 회원 작품을 한글판과 영문판으로 만나 보세요.'
      : 'Get an English email with each new issue. Discover games and member projects in English and Korean.',
    terms: ko
      ? '트윈클 웹사이트 운영팀은 수신 거부 시까지 광고성 정보 발송을 위해 계정 ID와 인증된 이메일 주소를 사용합니다. 설정이나 이메일에서 언제든 수신을 거부할 수 있으며, 동의하지 않아도 가입과 이용에 영향이 없습니다.'
      : 'The Twinkle website team uses your account ID and verified email for promotional emails until you unsubscribe in Settings or any issue. Your choice won’t affect your account.',
    age: ko ? '만 14세 이상입니다.' : 'I’m 14 or older.',
    skip: ko
      ? '확인하지 않으면 이메일 구독 없이 가입됩니다.'
      : 'Leave this unchecked to join without emails.',
    check: ko
      ? '설정에서 트윈클 월드 이메일 구독 상태를 확인해 주세요.'
      : 'Check your Twinkle World email preference in Settings.',
    subscribe: ko ? '구독하기' : 'Subscribe',
    resubscribe: ko ? '다시 구독하기' : 'Resubscribe',
    unsubscribe: ko ? '수신 거부' : 'Unsubscribe',
    deliveryPaused: ko
      ? '구독 중이지만 지금은 이메일을 보내 드릴 수 없어요.'
      : 'You’re subscribed, but we can’t deliver issues right now.',
    verify: ko
      ? '프로필에서 이메일을 인증하면 구독할 수 있어요.'
      : 'Verify an email in your profile to subscribe.',
    unavailable: ko
      ? '이 계정으로는 이메일을 구독할 수 없어요.'
      : 'Email subscriptions aren’t available for this account.',
    guardian: ko
      ? '만 14세 이상만 이메일을 구독할 수 있어요.'
      : 'Email subscriptions are for ages 14 and up.',
    send: ko ? '인증번호 받기' : 'Send code',
    code: ko ? '이메일 인증번호 6자리' : '6-digit email code',
    resend: ko ? '다시 받기' : 'Resend code',
    sendFailed: ko
      ? '인증번호를 보낼 수 없어요. 잠시 후 다시 시도해 주세요.'
      : 'We couldn’t send a code. Try again later.',
    invalid: ko
      ? '인증번호를 확인하거나 새 번호를 받아 주세요.'
      : 'Check the code or request a new one.',
    destination: ko
      ? '구독하려면 이메일을 확인해 주세요.'
      : 'Confirm your email to subscribe.',
    retry: ko ? '다시 확인' : 'Check again',
    error: ko
      ? '구독 상태를 확인할 수 없어요.'
      : 'We couldn’t confirm your subscription status.',
    status(subscribed: boolean, changedAt: number | null) {
      const description = ko
        ? subscribed
          ? '트윈클 월드 이메일 구독 중'
          : '트윈클 월드 이메일 구독 안 함'
        : subscribed
          ? 'Subscribed to Twinkle World emails'
          : 'Twinkle World emails off';
      if (!changedAt || !Number.isFinite(changedAt)) return description;
      const date = new Date(changedAt * 1000);
      return (
        description +
        ' · ' +
        date.toLocaleDateString(ko ? 'ko-KR' : 'en-US', { dateStyle: 'medium' })
      );
    }
  };
}
