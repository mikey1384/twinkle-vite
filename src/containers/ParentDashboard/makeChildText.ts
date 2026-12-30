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
    minute: '약 1분',
    left: '카드 확인을 마치지 않고 돌아오셨습니다. 카드 없이 이메일 답장으로 동의하실 수도 있습니다.',
    email: {
      title: '카드 없이 이메일로 동의하기',
      body: (email: string) =>
        `${email}(으)로 동의 내용을 보내 드립니다. 답장해 주시면 저희가 직접 읽고 확인하므로, 카드보다 시간이 조금 더 걸립니다.`,
      button: '이메일 받기',
      sending: '보내는 중입니다...'
    },
    asked: {
      title: '이메일을 보내 드렸습니다',
      body: (name: string, email: string) =>
        `${email}에서 이메일을 여시고 답장해 주십시오. 확인이 끝나면 이메일로 알려 드리며, 그다음 여기에서 ${name}의 아이디와 비밀번호를 정하시면 됩니다.`,
      replyWith: '이렇게 답장해 주십시오.',
      close: '닫기',
      quote: '부모 또는 법정대리인으로서 동의합니다',
      spam: '이메일이 보이지 않으면 스팸함도 확인해 주십시오.',
      repliedTitle: '답장을 받았습니다',
      repliedBody: '저희가 읽고 확인한 뒤 이메일로 알려 드리겠습니다.',
      other: '다른 방법으로 동의하기'
    },
    nameTaken: '이미 사용 중인 아이디입니다. 이런 아이디는 쓸 수 있습니다.',
    nameTakenOnly: '이미 사용 중인 아이디입니다. 다른 아이디를 정해 주십시오.',
    nameFree: '사용할 수 있는 아이디입니다.',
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
        '너무 여러 번 시도하셨습니다. 내일 다시 시도해 주세요.',
      too_many_emails:
        '오늘은 이메일을 더 보내 드릴 수 없습니다. 이미 받으신 이메일에 답장해 주시거나 카드로 동의해 주세요.',
      email_failed: '이메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.',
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
    minute: 'about a minute',
    left: 'You came back without finishing the card check. You can also agree without a card, by replying to an email.',
    email: {
      title: 'Agree by email, without a card',
      body: (email: string) =>
        `We send what you are agreeing to to ${email}. A person reads your reply, so this takes a little longer than a card.`,
      button: 'Get the email',
      sending: 'Sending...'
    },
    asked: {
      title: 'We sent you the email',
      body: (name: string, email: string) =>
        `Open it at ${email} and reply. We email you when it is confirmed. Then you choose a username and password for ${name} here.`,
      replyWith: 'Reply with these words.',
      close: 'Close',
      quote: 'I am the parent or legal guardian and I agree',
      spam: 'If you can’t see it, please check your spam folder too.',
      repliedTitle: 'We got your reply',
      repliedBody: 'A person will read it, and we email you when it is confirmed.',
      other: 'Agree another way'
    },
    nameTaken: 'That username is taken. These are free.',
    nameTakenOnly: 'That username is taken. Please choose another.',
    nameFree: 'That username is free.',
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
      too_many_emails:
        'We can’t send more emails today. Please reply to one you have, or agree with a card.',
      email_failed: 'We couldn’t send the email. Please try again in a moment.',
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
    waysTitle: shared.waysTitle,
    card: shared.card
  };
}
