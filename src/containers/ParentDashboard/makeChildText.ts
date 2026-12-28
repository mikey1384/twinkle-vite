import { CONSENT_TEXT } from '~/containers/GuardianConsent/text';
import type { ParentLang } from './copy';

// What a parent agrees to when they make their child's account. The server keeps
// which version they saw (twinkle-api helpers/user/parentChildApproval.ts): raise
// both when anything here, or the shared rows in GuardianConsent/text.ts, changes.
export const PARENT_AGREEMENT_VERSION = 'parent-20261225';

const WORDS = {
  ko: {
    step: (step: number) => `${step}/2단계`,
    collect:
      '자녀분의 이름, 정하신 아이디, 태어난 연월, 이용 기록입니다. 이메일 주소는 받지 않습니다.',
    noCard: (email: string) =>
      `쓰실 수 있는 카드가 없으면, 자녀분이 직접 가입하면서 보호자 이메일로 ${email} 을 입력하면 됩니다. 이메일에 답장하여 동의하실 수 있습니다.`,
    next: '다음',
    tickFirst: '이름과 태어난 연월을 넣고, 위의 두 항목에 체크해 주세요.',
    confirmed: '보호자 확인이 끝났습니다.',
    child: (name: string, year: number, month: number) =>
      `${name}, ${year}년 ${month}월생`,
    change: '자녀 정보 바꾸기',
    accountLead: '자녀가 로그인할 때 쓸 아이디와 비밀번호를 정해 주세요.',
    checking: '카드 확인 결과를 보고 있습니다...',
    unanswered:
      '카드 확인 결과를 아직 받지 못했습니다. 카드를 다시 넣지 않으셔도 됩니다.',
    notLoaded: '화면을 불러오지 못했습니다. 다시 시도해 주세요.',
    waitAMinute: '너무 여러 번 확인했습니다. 1분 뒤에 다시 확인해 주세요.',
    checkAgain: '다시 확인하기',
    errors: {
      not_passed: '카드 확인이 끝나지 않았습니다. 다시 시도해 주세요.',
      prepaid:
        '선불카드나 기프트카드는 쓸 수 없습니다. 신용카드나 체크카드를 써 주세요.',
      too_many:
        '카드 확인을 너무 여러 번 시도하셨습니다. 내일 다시 시도해 주세요.',
      not_open: '시간이 지나 확인이 끝났습니다. 다시 시도해 주세요.',
      not_agreed: '내용이 바뀌었습니다. 페이지를 새로 고쳐 주세요.',
      check_required:
        '보호자 확인이 다시 필요합니다. 카드로 한 번 더 확인해 주세요.',
      unavailable:
        '지금은 카드로 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.'
    } as Record<string, string>
  },
  en: {
    step: (step: number) => `Step ${step} of 2`,
    collect:
      "Your child's first name, the username you choose, their birth year and month, and their activity. No email address.",
    noCard: (email: string) =>
      `No card you can use? Your child can sign up themselves with ${email} as their parent’s email, and you can agree by replying to our email.`,
    next: 'Next',
    tickFirst:
      'Please fill in the name and birth month, and tick the two boxes above.',
    confirmed: 'You are confirmed as the parent or guardian.',
    child: (name: string, year: number, month: number) =>
      `${name}, born ${new Date(year, month - 1).toLocaleDateString('en-US', { year: 'numeric', month: 'long' })}`,
    change: 'Change child’s details',
    accountLead:
      'Choose the username and password your child will sign in with.',
    checking: 'Looking at the card check...',
    unanswered:
      'We couldn’t get the result of the card check yet. You don’t need to enter your card again.',
    notLoaded: 'We couldn’t load this form. Please try again.',
    waitAMinute: 'Too many tries. Wait a minute, then check again.',
    checkAgain: 'Check again',
    errors: {
      not_passed: 'The card check was not finished. Please try again.',
      prepaid:
        "Prepaid and gift cards can't be used. Please use a credit or debit card.",
      too_many: 'There were too many tries. Please try again tomorrow.',
      not_open: 'That check has run out. Please try again.',
      not_agreed: 'The text has changed. Please reload the page.',
      check_required: 'Please confirm with a card once more.',
      unavailable:
        'The card check is not available right now. Please try again later.'
    } as Record<string, string>
  }
};

export function makeChildText(lang: ParentLang) {
  const shared = CONSENT_TEXT[lang];
  const words = WORDS[lang];
  const [[collectTitle], ...rest] = shared.agreeRows(true, false);
  return {
    ...words,
    agreeTitle: shared.agreeTitle,
    rows: [[collectTitle, words.collect], ...rest] as [string, string][],
    agreeCollect: shared.agreeCollect,
    agreeGuardian: shared.agreeGuardian,
    card: shared.card
  };
}
