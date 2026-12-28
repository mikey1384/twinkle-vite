// The parent's own account, offered on the approval page (ParentAccountStep.tsx).
interface ParentStepText {
  title: string;
  lead: string;
  email: (email: string) => string;
  username: string;
  usernameNote: string;
  password: string;
  passwordNote: string;
  make: string;
  making: string;
  skip: string;
  later: string;
  hasAccount: (username: string) => string;
  logIn: string;
  childFirst: string;
  errors: Record<string, string>;
}

export const PARENT_STEP_TEXT: Record<'ko' | 'en', ParentStepText> = {
  ko: {
    title: '자녀의 활동을 보시겠습니까?',
    lead: '학부모 계정을 만드시면 자녀가 무엇을 배우고 만드는지 보실 수 있습니다. 이메일은 이미 확인되었으므로 아이디와 비밀번호만 정하시면 됩니다. 자녀와는 자동으로 연결됩니다.',
    email: (email) => `이메일: ${email}`,
    username: '아이디',
    usernameNote: '영문자, 숫자, 밑줄(_)로 3자에서 19자까지 가능합니다.',
    password: '비밀번호',
    passwordNote: '5자 이상으로 정해 주십시오.',
    make: '학부모 계정 만들기',
    making: '만드는 중입니다...',
    skip: '다음에 하기',
    later:
      '알겠습니다. 자녀는 그대로 이용할 수 있습니다. 나중에 이메일의 링크를 다시 여시면 만드실 수 있습니다.',
    hasAccount: (username) =>
      `이 이메일로 만드신 학부모 계정(${username})이 있습니다. 로그인하시면 자녀와 연결됩니다.`,
    logIn: '로그인하기',
    childFirst:
      '이 기기에서 자녀가 가입하고 있습니다. 자녀가 먼저 가입을 마친 뒤, 이메일의 링크를 다시 여시면 학부모 계정을 만드실 수 있습니다.',
    errors: {
      bad_username: '아이디는 영문자, 숫자, 밑줄(_)로 3자에서 19자까지 입력해 주십시오.',
      username_taken: '이미 사용 중인 아이디입니다. 다른 아이디를 입력해 주십시오.',
      bad_password: '비밀번호는 5자 이상으로 정해 주십시오.',
      too_many: '여러 번 시도하셨습니다. 1분 뒤에 다시 시도해 주십시오.',
      no_offer: '이 링크로는 더 이상 만드실 수 없습니다. 학부모 페이지에서 만들어 주십시오.',
      failed: '계정을 만들지 못했습니다. 다시 시도해 주십시오.'
    }
  },
  en: {
    title: 'Want to see what your child does here?',
    lead: 'With a parent account you can see what your child learns and makes. Your email is already confirmed, so you only choose a username and a password. Your child is connected automatically.',
    email: (email) => `Email: ${email}`,
    username: 'Username',
    usernameNote: '3 to 19 letters, numbers or underscores (_).',
    password: 'Password',
    passwordNote: 'At least 5 characters.',
    make: 'Make my parent account',
    making: 'Making it...',
    skip: 'Later',
    later:
      'No problem. Your child can use Twinkle either way. To make one later, open the link in the email again.',
    hasAccount: (username) =>
      `You already have a parent account with this email (${username}). Log in, and your child is connected.`,
    logIn: 'Log in',
    childFirst:
      'Your child is signing up on this device. Once they finish, open the link in the email again to make your parent account.',
    errors: {
      bad_username: 'Use 3 to 19 letters, numbers or underscores (_).',
      username_taken: 'That username is taken. Please try another one.',
      bad_password: 'Your password needs at least 5 characters.',
      too_many: 'Too many tries. Please wait a minute and try again.',
      no_offer: 'This link can no longer make an account. You can make one on the parent page.',
      failed: 'We couldn’t make the account. Please try again.'
    }
  }
};
