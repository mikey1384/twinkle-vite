import type { ParentLang } from './copy';

// What a parent new to us reads, on the signed-out parent page and while
// signing up. Every line has to stay true of the site: the safety answer is
// services/limitedAccounts.ts and the under-14 approval on the server.
export const PARENT_INTRO: Record<
  ParentLang,
  {
    title: string;
    lead: string;
    join: string;
    logIn: string;
    emailLink: string;
    points: {
      icon: 'pencil-alt' | 'shield-alt' | 'child';
      title: string;
      text: string;
    }[];
  }
> = {
  ko: {
    title: '자녀가 영어로 배우고 만드는 곳입니다',
    lead: '트윈클닷컴(twin-kle.com)은 아이들이 또래와 함께 영어를 쓰며 배우는 웹사이트입니다.',
    join: '학부모 계정 만들기',
    logIn: '로그인',
    emailLink: '자녀의 가입을 이메일로 승인하셨습니까? 이메일로 로그인',
    points: [
      {
        icon: 'pencil-alt',
        title: '무엇을 합니까?',
        text: '영어로 글을 쓰고, 단어와 문법과 수학을 연습하고, 자기만의 게임과 앱을 만듭니다.'
      },
      {
        icon: 'shield-alt',
        title: '안전합니까?',
        text: '14세 미만은 보호자의 동의가 있거나 트윈클 학원 학생이어야 가입할 수 있습니다. 새로 가입하는 성인은 운영자가 한 분씩 확인합니다.'
      },
      {
        icon: 'child',
        title: '어떻게 시작합니까?',
        text: '학부모 계정을 먼저 만들어 주세요. 계정이 있는 자녀는 코드로 연결하실 수 있습니다. 14세 미만 자녀가 보호자 이메일을 입력해 가입하면, 승인하실 때 자동으로 연결됩니다.'
      }
    ]
  },
  en: {
    title: 'Where your child learns and makes things in English',
    lead: 'Twinkle (twin-kle.com) is a website where children learn by using English with others their age.',
    join: 'Make a parent account',
    logIn: 'Log in',
    emailLink:
      'Approved your child’s sign-up by email? Sign in with that email',
    points: [
      {
        icon: 'pencil-alt',
        title: 'What do they do?',
        text: 'They write in English, practice words, grammar and math, and make games and apps of their own.'
      },
      {
        icon: 'shield-alt',
        title: 'Is it safe?',
        text: 'Under 14, a child needs a parent’s approval or has to be a Twinkle academy student. We check each adult who signs up.'
      },
      {
        icon: 'child',
        title: 'How do we start?',
        text: 'Make your parent account first. If your child has an account, connect it with a code. If a child under 14 signs up with your email, you are connected once you approve.'
      }
    ]
  }
};
