// Every word on the guardian's approval page (/signup/guardian), one dictionary
// per language. What they agree to is versioned by the server
// (GUARDIAN_AGREEMENT_VERSION): when `agree` or `agreeRows` changes, raise it.

export type ConsentSource =
  'guest' | 'minecraft' | 'app' | 'app-account' | 'direct';

export interface ConsentText {
  kicker: string;
  title: (child: string) => string;
  // an account for one app only (not a Twinkle membership)
  appAccountTitle: (child: string) => string;
  intro: string;
  from: Record<
    ConsentSource,
    (inviter: string, minecraftName?: string) => string
  >;
  whatTitle: string;
  whatBody: string;
  learnMore: string;
  agreeTitle: string;
  // sign-ups from an app have no email unless the child adds one
  agreeRows: (fromApp: boolean, gameOnly: boolean) => [string, string][];
  privacyLink: string;
  agreeCollect: string;
  agreeGuardian: string;
  // the two ways to agree
  waysTitle: string;
  card: { title: string; body: string; button: string; opening: string };
  tickFirst: string;
  email: { title: string; body: string; quote: string; after: string };
  // while the card check is switched off
  approve: string;
  decline: string;
  declineHint: string;
  expiresOn: (date: string) => string;
  ended: Record<'approved' | 'declined' | 'expired' | 'used', [string, string]>;
  parentPage: string;
  invalid: [string, string];
  errors: Record<string, string>;
  error: string;
}

export const CONSENT_TEXT: Record<'ko' | 'en', ConsentText> = {
  ko: {
    kicker: '보호자 동의',
    title: (child) => `자녀분(${child})이 트윈클닷컴 가입을 요청했습니다`,
    appAccountTitle: (child) =>
      `자녀분(${child})이 게임 계정 만들기를 요청했습니다`,
    intro:
      '만 14세 미만은 보호자님이 동의하셔야 가입할 수 있습니다. 자녀분이 보호자 이메일로 이 주소를 입력했습니다.',
    from: {
      direct: () => '자녀분이 트윈클닷컴 웹사이트에서 직접 신청했습니다.',
      guest: (inviter) =>
        `트윈클닷컴 회원 ${inviter} 님이 저희 앱의 비공개 방에서 자녀분과 함께 논 뒤 초대했습니다.`,
      minecraft: (inviter, minecraftName) =>
        `저희 마인크래프트 서버의 관리자 ${inviter} 님이 자녀분을 추천했습니다${
          minecraftName ? ` (마인크래프트 이름: ${minecraftName})` : ''
        }.`,
      app: (inviter) =>
        `트윈클닷컴 회원 ${inviter} 님이 만든 게임에서 진행 상황을 저장하려고 합니다.`,
      'app-account': (inviter) =>
        `이 게임은 트윈클닷컴 회원 ${inviter} 님이 만들었습니다. 이 계정은 그 게임에서만 쓰이며 트윈클닷컴 회원 가입이 아닙니다. 게임을 만든 회원은 게임의 플레이어를 보고 관리할 수 있으며, 계정 정보는 트윈클닷컴이 보관합니다.`
    },
    whatTitle: '트윈클닷컴은 어떤 곳입니까?',
    whatBody:
      '한국의 트윈클 어학원에서 시작된 웹사이트입니다. 회원들은 영어로 대화하고, 단어와 문법을 연습하며, 게임과 앱을 직접 만듭니다. 채팅에서 누구든 다른 회원을 신고하거나 차단할 수 있으며, 모든 신고는 저희 팀이 확인합니다.',
    learnMore: '더 알아보기',
    agreeTitle: '동의하시는 내용',
    agreeRows: (fromApp, gameOnly) => [
      [
        '수집하는 정보',
        fromApp
          ? '자녀분이 입력한 이름, 정한 아이디, 태어난 연월, 이용 기록입니다. 자녀분이 직접 추가하지 않는 한 이메일 주소는 받지 않습니다.'
          : '자녀분의 이름, 아이디, 이메일 주소, 생년월일, 글과 채팅, 게임 등의 이용 기록입니다.'
      ],
      [
        '사용하는 이유',
        gameOnly
          ? '계정을 만들고, 이 게임을 이용하게 하고, 이용자의 안전을 지키기 위해서입니다.'
          : '계정을 만들고, 영어 학습과 게임, 채팅 기능을 제공하고, 회원의 안전을 지키기 위해서입니다.'
      ],
      [
        '보관하는 기간',
        '계정이 있는 동안 일본에 있는 서버에 보관합니다. 보호자님은 언제든지 삭제를 요청하실 수 있습니다. 법에서 정한 경우나 안전 신고를 확인하는 동안에는 더 보관할 수 있습니다.'
      ],
      [
        '동의하지 않으시면',
        '동의하지 않으셔도 됩니다. 다만 자녀분의 계정은 만들 수 없습니다.'
      ]
    ],
    privacyLink: '개인정보 처리방침 보기(영문)',
    agreeCollect:
      '위 내용을 확인했으며, 자녀의 개인정보 수집과 이용에 동의합니다.',
    agreeGuardian: '저는 이 자녀의 부모 또는 법정대리인입니다.',
    waysTitle: '편하신 방법 하나로 동의해 주십시오',
    card: {
      title: '카드로 바로 동의하기',
      body: '다음 화면에 카드 번호를 넣는 칸이 나옵니다. 보호자이신지 확인하는 데에만 쓰며, 요금은 0원입니다. ‘저장’을 누르시면 바로 이 페이지로 돌아옵니다. 결제 회사 Stripe의 페이지이고, 트윈클닷컴을 운영하는 Stage5 Tools LLC의 이름이 보입니다. 트윈클닷컴은 카드 번호를 보거나 보관하지 않습니다. Visa, Mastercard 등 해외에서도 쓸 수 있는 카드가 필요합니다.',
      button: '카드로 동의하기',
      opening: '카드 확인 페이지를 여는 중입니다...'
    },
    tickFirst: '위의 두 항목에 먼저 체크해 주십시오.',
    email: {
      title: '이메일 답장으로 동의하기',
      body: '받으신 가입 요청 이메일에 아래와 같이 답장해 주십시오.',
      quote: '부모 또는 법정대리인으로서 동의합니다',
      after: '저희가 직접 읽고 확인하므로 카드보다 시간이 조금 더 걸립니다.'
    },
    approve: '부모 또는 법정대리인으로서 동의합니다',
    decline: '동의하지 않습니다',
    declineHint:
      '이메일에서 ‘동의하지 않기’를 누르셨습니다. 아래의 ‘동의하지 않습니다’를 눌러 한 번 더 확인해 주십시오.',
    expiresOn: (date) => `이 요청은 ${date}까지 유효합니다.`,
    ended: {
      approved: [
        '동의해 주셔서 감사합니다',
        '이제 자녀분이 계정 만들기를 마칠 수 있습니다.'
      ],
      used: [
        '계정이 만들어졌습니다',
        '보호자님의 동의로 자녀분의 계정이 만들어졌습니다. 감사합니다.'
      ],
      declined: [
        '동의하지 않으셨습니다',
        '자녀분의 계정은 만들어지지 않습니다. 마음이 바뀌시면 자녀분이 새 요청을 보낼 수 있습니다.'
      ],
      expired: [
        '만료된 요청입니다',
        '자녀분이 가입 페이지에서 새 요청을 보낼 수 있습니다.'
      ]
    },
    parentPage: '학부모 홈 보기',
    invalid: [
      '유효하지 않은 링크입니다',
      '링크 일부가 빠졌을 수 있습니다. 이메일에 있는 링크를 다시 열어 주십시오.'
    ],
    errors: {
      not_passed:
        '카드 확인이 끝나지 않았습니다. 다시 시도하시거나 이메일로 동의해 주십시오.',
      prepaid:
        '선불카드나 기프트카드는 쓸 수 없습니다. 신용카드나 체크카드를 쓰시거나 이메일로 동의해 주십시오.',
      too_many:
        '카드 확인을 너무 여러 번 시도하셨습니다. 이메일로 동의해 주십시오.',
      not_open: '이 요청은 이미 끝났습니다. 페이지를 새로 고쳐 주십시오.',
      not_agreed: '내용이 바뀌었습니다. 페이지를 새로 고쳐 주십시오.',
      unavailable:
        '지금은 카드로 확인할 수 없습니다. 이메일로 동의하시거나 잠시 후 다시 시도해 주십시오.',
      lost: '카드 확인을 이어 가지 못했습니다. 이메일에 있는 링크를 다시 열어 주십시오.'
    },
    error: '문제가 생겼습니다. 잠시 후 다시 시도해 주십시오.'
  },
  en: {
    kicker: 'Parent or guardian approval',
    title: (child) => `${child} would like to join Twinkle`,
    appAccountTitle: (child) =>
      `${child} would like to make an account in a game`,
    intro:
      'A child under 14 can join only if a parent or guardian agrees. They gave your email as theirs.',
    from: {
      direct: () => 'They asked to join on our website, twin-kle.com.',
      guest: (inviter) =>
        `${inviter}, a Twinkle member, invited them after they played together in a private room of one of our apps.`,
      minecraft: (inviter, minecraftName) =>
        `${inviter || 'A moderator'}, a moderator of our Minecraft server, vouched for them${
          minecraftName ? ` (Minecraft name: ${minecraftName})` : ''
        }.`,
      app: (inviter) =>
        `They want to save their progress in a game that ${inviter}, a Twinkle member, made.`,
      'app-account': (inviter) =>
        `The game was made by ${inviter}, a Twinkle member. The account works only in that game and is not a Twinkle membership. The game's maker can see and manage its players, and Twinkle keeps the account's data.`
    },
    whatTitle: 'What is Twinkle?',
    whatBody:
      'A website that began at Twinkle English Academy in Korea. Members talk in English, practice words and grammar, and make games and apps of their own. Anyone can report or block another member in chat, and our team reviews every report.',
    learnMore: 'Learn more',
    agreeTitle: 'What you are agreeing to',
    agreeRows: (fromApp, gameOnly) => [
      [
        'What we collect',
        fromApp
          ? 'The name your child gave, the username they choose, their birth year and month, and their activity. We have no email address for them unless they add one.'
          : "Your child's name, username, email address, birth date and activity (posts, chats, games and so on)."
      ],
      [
        'Why',
        gameOnly
          ? 'To make the account, to run this game, and to keep players safe.'
          : 'To make the account, to run the learning, game and chat features, and to keep members safe.'
      ],
      [
        'How long',
        'For as long as the account exists, on servers in Japan. You can ask us to delete it at any time. We may keep it longer where the law says so or while we check a safety report.'
      ],
      [
        "If you don't agree",
        "You don't have to. Your child just can't have an account."
      ]
    ],
    privacyLink: 'Read our privacy policy',
    agreeCollect:
      "I have read this and agree to the collection and use of my child's information.",
    agreeGuardian: 'I am this child’s parent or legal guardian.',
    waysTitle: 'Agree in whichever way is easier',
    card: {
      title: 'Agree now with a card',
      body: 'The next page asks for a card number. It only confirms that you are the parent or guardian, and nothing is charged. Press Save there and you come straight back here. The page belongs to Stripe, a payment company, and shows the name Stage5 Tools LLC, the company that runs Twinkle. Twinkle never sees or keeps the card number.',
      button: 'Agree with a card',
      opening: 'Opening the card page...'
    },
    tickFirst: 'Please tick the two boxes above first.',
    email: {
      title: 'Agree by email',
      body: 'Reply to the email we sent you with these words.',
      quote: 'I am the parent or legal guardian and I agree',
      after: 'A person reads each reply, so this takes a little longer.'
    },
    approve: 'I am the parent or legal guardian and I agree',
    decline: 'I do not agree',
    declineHint:
      'You chose Decline in the email. Press “I do not agree” below to confirm.',
    expiresOn: (date) => `This request is open until ${date}.`,
    ended: {
      approved: [
        'Thank you for approving',
        'Your child can now finish making their account.'
      ],
      used: [
        'The account has been made',
        "Your child's account was made with your approval. Thank you."
      ],
      declined: [
        'You did not agree',
        'No account will be made for your child. If you change your mind, your child can send a new request.'
      ],
      expired: [
        'This request has expired',
        'Your child can send a new request from the sign-up page.'
      ]
    },
    parentPage: 'Go to the parent page',
    invalid: [
      "This link isn't valid",
      'Part of the link may be missing. Please open the link in the email again.'
    ],
    errors: {
      not_passed:
        'The card check was not finished. Please try again, or agree by email.',
      prepaid:
        "Prepaid and gift cards can't be used. Please use a credit or debit card, or agree by email.",
      too_many: 'There were too many tries. Please agree by email.',
      not_open: 'This request was already answered. Please reload the page.',
      not_agreed: 'The text has changed. Please reload the page.',
      unavailable:
        'The card check is not available right now. Please agree by email, or try again later.',
      lost: "We couldn't pick up the card check. Please open the link in the email again."
    },
    error: 'Something went wrong. Please try again.'
  }
};
