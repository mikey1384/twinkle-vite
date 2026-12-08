import { readCampaign } from '~/helpers/analyticsCampaign';

export type ShowcaseLang = 'ko' | 'en';
export type ShowcaseEntryMode = 'default' | 'stage5' | 'badge';
export type ShowcaseGameKey = 'inf' | 'egg' | 'phy' | 'alz' | 'red';

export interface ShowcaseGameItem {
  key: ShowcaseGameKey;
  buildId: number;
  featured: boolean;
  kind: 'student' | 'flagship';
  title: string;
  slug: string;
  host: string;
  url: string;
  thumbnailUrl: string | null;
  playerCount: number | null;
  creatorLabel: { ko: string; en: string };
  description: { ko: string; en: string };
}

export interface ShowcaseProofStats {
  publishedAppsCount: number;
  peerPlayPercent: number;
}

export function detectShowcaseLang(search?: string): ShowcaseLang {
  const params = new URLSearchParams(
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : ''
  );
  const queryLang = params.get('lang');
  if (queryLang === 'ko' || queryLang === 'en') return queryLang;
  const navLang =
    typeof navigator !== 'undefined'
      ? String(navigator.language || '').toLowerCase()
      : '';
  return !navLang || navLang.startsWith('ko') ? 'ko' : 'en';
}

export function parseShowcaseEntry(search?: string): {
  mode: ShowcaseEntryMode;
  from: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
} {
  const params = new URLSearchParams(
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : ''
  );
  const campaign = readCampaign(params);
  const rawRef = String(params.get('ref') || '')
    .trim()
    .toLowerCase();
  const mode: ShowcaseEntryMode =
    rawRef === 'stage5' ? 'stage5' : rawRef === 'badge' ? 'badge' : 'default';
  const from = String(params.get('from') || '')
    .trim()
    .toLowerCase();
  return {
    mode,
    from,
    utmSource: campaign.utm_source || null,
    utmMedium: campaign.utm_medium || null,
    utmCampaign: campaign.utm_campaign || null
  };
}

export const SHOWCASE_NEWS_PAGE_LABELS: Record<
  ShowcaseLang,
  Record<string, string>
> = {
  ko: {
    front: '1면',
    community: '커뮤니티',
    notices: '새 소식·알림',
    scores: '게임 기록',
    marketplace: '마켓'
  },
  en: {
    front: 'Front page',
    community: 'Community',
    notices: 'Releases & notices',
    scores: 'Scores',
    marketplace: 'Marketplace'
  }
};

const COPYRIGHT_YEAR = new Date().getFullYear();

export const SHOWCASE_COPY = {
  ko: {
    brandSub: '쇼케이스',
    navGames: '게임',
    navPaper: '신문',
    navFamilies: '부모님께',
    ctaStart: '나도 만들어 보기',
    ribbon:
      '스테이지5 영상에서 오셨군요. 영상에 나온 게임을 아래에서 바로 해 보실 수 있습니다.',
    heroDoor: '누구나 둘러보실 수 있습니다 · 로그인 불필요',
    heroTitleParts: [
      { text: '아이들이 직접 만든', tone: 'blue' },
      { text: ' 진짜 게임, 이야기, 세계 — 트윈클닷컴에서 만나 보세요.' }
    ] as { text: string; tone?: 'blue' }[],
    heroSub:
      '트윈클닷컴은 청소년들이 무언가를 만들고, 서로의 작품을 플레이하며, 영어로 서로를 응원하는 따뜻한 광장입니다. 편하게 둘러보세요. 이곳의 모든 작품은 무료로 플레이하고 읽으실 수 있습니다.',
    heroH1BadgePrefix: '방금 해 본 게임, ',
    heroH1BadgeEm: '학생이 만들었습니다.',
    heroH1BadgeFlagPrefix: '방금 해 본 게임, ',
    heroH1BadgeFlagEm: 'Lumine으로 만들었습니다.',
    heroSubBadge: '한 문장이면 나만의 게임도 시작할 수 있습니다.',
    heroPlay: '무료로 게임 해 보기',
    heroRead: '오늘의 신문 읽기',
    pulseTitle: '지금 트윈클닷컴에서는',
    pulseLatest: '최신 호',
    pulseProofTitle: '트윈클닷컴 한눈에 보기',
    shelfEyebrow: '지금 바로 플레이',
    shelfTitle: '아이들이 만든 게임을 플레이해 보세요',
    shelfSub: '브라우저에서 바로 열립니다. 다운로드도, 계정도 필요 없습니다.',
    shelfEmpty: '지금 공개된 게임을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
    galleryHeading: '지금 바로 해 볼 수 있는 게임',
    proof1: '공개된 앱·게임',
    proof2: '실제 친구들이 플레이',
    proof3Bold: '가입 없이',
    proof3: '누르면 바로 시작',
    players: (n: number) => `${n.toLocaleString('ko-KR')}명 플레이`,
    live: '플레이 가능',
    play: '브라우저에서 무료로 플레이',
    openNewTab: '새 탭에서 열기',
    modalLoading: '게임을 불러오는 중입니다…',
    modalClose: '닫기',
    nudge: '재미있었나요? 나만의 게임도 한 문장이면 시작할 수 있습니다. 무료입니다.',
    stripText: '방금 해 본 게임처럼, 나만의 게임도 한 문장으로 시작할 수 있습니다.',
    stripGo: '아이디어 적기',
    stripDismiss: '닫기',
    startEyebrow: '나도 만들어 보기',
    startTitle: '어떤 게임을 만들고 싶나요?',
    startSubtitle: '한 문장이면 충분합니다. Lumine이 첫 버전을 바로 만들어 줍니다.',
    startPlaceholder: '예: 고양이가 빵을 굽는 가게 게임',
    startSubmit: '만들기 시작',
    startChips: [
      '행성이 마우스를 따라 도는 우주 놀이터',
      '고양이 베이커리 타이쿤',
      '친구랑 겨루는 30초 퀴즈 배틀'
    ],
    startEmptyToast: '아이디어를 한 문장 적거나, 아래 예시를 눌러 보세요.',
    startGuardTitle: '만 14세 미만이라면? (베타 미리보기)',
    startGuardBody:
      '입력한 아이디어를 저장해 두고, 카카오톡으로 부모님께 허락 요청을 보냅니다. 보호자 동의 기능이 열리면 부모님 승인 후 바로 제작 화면이 열립니다.',
    startSavedLabel: '저장된 아이디어',
    startRequestParent: '부모님께 허락 요청 보내기',
    startOlderNote: '만 14세 이상이면 바로 Lumine 만들기 화면으로 이어집니다.',
    startRequestSentToast:
      '베타 미리보기: 부모님께 보낼 허락 요청 링크를 준비했습니다. 승인 후 이 아이디어로 바로 시작합니다.',
    startNote: '가입 전에도 아이디어는 안전하게 보관됩니다.',
    sendParent: '부모님께 이 페이지 보내기',
    sendParentDone: '부모님께 공유할 링크를 복사했습니다. 카카오톡에 붙여 넣어 보내 보세요.',
    tasteTitle: '말로 바꿔 보기',
    step2Try: '아래 요청을 눌러 직접 바꿔 보세요.',
    step2Aria: '직접 바꿔 볼 수 있는 물리 놀이터',
    tasteStar: '“별빛 꼬리 달아 줘”',
    tasteBouncy: '“더 통통 튀게”',
    tasteCalm: '“더 느긋하게”',
    npName: '신문',
    npTag: '커뮤니티가 직접 만드는 신문 · 회원이 쓰고, 누구나 읽습니다',
    npDaily: '매일 발행 · 무료로 읽기',
    npFree: '로그인 없이 읽기',
    npTopStories: '주요 기사',
    npReadAll: '이번 호 전체 읽기',
    npStories: (n: number, minutes: number) => `이번 호 기사 ${n}개 · 약 ${minutes}분 분량`,
    npBy: (name: string) => `글 ${name}`,
    npLoading: '오늘의 신문을 불러오고 있습니다…',
    npUnavailable:
      '오늘의 신문을 지금 불러오지 못했습니다. 신문은 매일 새로 발행되니 잠시 후 다시 들러 주세요.',
    npContents: '이번 호 차례',
    npClose: '닫기',
    npDate: (dateKey: string) => {
      const [y, m, d] = dateKey.split('-').map(Number);
      return y && m && d ? `${y}년 ${m}월 ${d}일` : dateKey;
    },
    whyEyebrow: '부모님께',
    whyTitle: '가족들이 트윈클닷컴에 머무는 이유',
    whySub: '아이를 바쁘게 해 주는 앱은 많습니다. 하지만 이곳에만 있는 것이 있습니다.',
    why1Title: '악성 사용자 없는 안전한 또래 커뮤니티',
    why1Body:
      '실제 아이들, 서로 아는 이름, 그리고 마을을 지켜보는 진짜 어른들이 있습니다. 불친절한 행동은 빠르게 정리되기에 아이들이 덜 완성된 작품도 편하게 나눕니다.',
    why2Title: '능동적인 창작, 영어·수학적 사고',
    why2Body:
      '스크롤 대신 레벨을 설계하고, 이야기를 쓰고, 단어 배틀을 하고, 대수 퍼즐을 풉니다. 기다리는 친구들이 있기에 아이들이 스스로 선택합니다.',
    why3Title: '부모님을 위한 창',
    why3Body:
      '부모님 홈에서는 아이가 만든 작품, 친구들의 반응, 실제 멘토의 주간 노트를 보실 수 있습니다. 아이의 비공개 대화는 비공개로 유지됩니다.',
    why3Link: '가족 멤버십 알아보기',
    endTitle: '트윈클닷컴을 이해하는 가장 좋은 방법은 아이가 만든 게임을 직접 플레이해 보는 것입니다.',
    endSub:
      '자녀도 이곳에서 만들고 나누기를 원하신다면, 가족 멤버십을 14일 무료 체험으로 시작하실 수 있습니다.',
    endPlay: '무료로 게임 해 보기',
    endMember: '가족 멤버십 알아보기',
    footerPaper: '신문',
    footerMember: '가족 멤버십',
    footerPrivacy: '개인정보 처리방침',
    footerCopy: `© ${COPYRIGHT_YEAR} 트윈클닷컴`,
    footerL1:
      'Lumine은 Stage5 Tools LLC가 독립적으로 운영하는 소프트웨어 서비스입니다. 입시·시험 대비나 학원 수업을 제공하지 않습니다.',
    footerL2:
      '만 19세 미만의 유료 구독은 법정대리인(부모님)의 동의가 필요하며(민법 제5조), 만 14세 미만 아동의 개인정보는 법정대리인 동의 후에만 처리합니다(개인정보 보호법). 결제일로부터 7일 이내 전액 환불(청약철회)이 가능합니다.',
    footerL3:
      'Lumine의 앱과 게임은 AI의 도움을 받아 제작된 소프트웨어입니다(AI 생성물 표시). 공개 페이지에는 학생 창작자의 실명·학교·나이를 표시하지 않습니다.',
    footerAddr: 'Stage5 Tools LLC · 대표 Jong Uk Lee · 30 N Gould St, Sheridan, WY · 문의'
  },
  en: {
    brandSub: 'Showcase',
    navGames: 'Games',
    navPaper: 'Newspaper',
    navFamilies: 'For families',
    ctaStart: 'Make my own',
    ribbon:
      'Welcome from @stage_5. Every game from the video is right below, ready to play.',
    heroDoor: 'Open to everyone · No sign-in needed',
    heroTitleParts: [
      { text: 'Real games, stories, and worlds — ' },
      { text: 'made by kids', tone: 'blue' },
      { text: ' on Twinkle.' }
    ] as { text: string; tone?: 'blue' }[],
    heroSub:
      'Twinkle is a friendly town square where young people build things, play each other’s work, and cheer each other on — all in English. Have a look around. Everything here is free to play and read.',
    heroH1BadgePrefix: 'A student built the game ',
    heroH1BadgeEm: 'you just played.',
    heroH1BadgeFlagPrefix: 'The game you just played ',
    heroH1BadgeFlagEm: 'was made with Lumine.',
    heroSubBadge: 'You can start your own with one sentence.',
    heroPlay: 'Try a Game Free',
    heroRead: 'Read Today’s Newspaper',
    pulseTitle: 'Happening on Twinkle now',
    pulseLatest: 'Latest edition',
    pulseProofTitle: 'Twinkle at a glance',
    shelfEyebrow: 'Playable right now',
    shelfTitle: 'Play something a kid made',
    shelfSub: 'Opens in your browser. No download, no account.',
    shelfEmpty: 'We couldn’t load the games just now. Please try again in a moment.',
    galleryHeading: 'Games you can play right now',
    proof1: 'published apps & games',
    proof2: 'played by real peers',
    proof3Bold: 'No sign-up',
    proof3: 'tap and play',
    players: (n: number) => `${n.toLocaleString('en-US')} players`,
    live: 'Playable now',
    play: 'Play Free in Browser',
    openNewTab: 'Open in new tab',
    modalLoading: 'Loading the game…',
    modalClose: 'Close',
    nudge: 'Enjoyed it? Your own game can start with one sentence. It’s free.',
    stripText: 'Like the game you just played? Yours can start with one sentence.',
    stripGo: 'Write my idea',
    stripDismiss: 'Dismiss',
    startEyebrow: 'Make your own',
    startTitle: 'What game do you want to make?',
    startSubtitle: 'One sentence is enough. Lumine builds your first version right away.',
    startPlaceholder: 'e.g. A cat bakery shop game',
    startSubmit: 'Start building',
    startChips: [
      'A space playground where planets follow my mouse',
      'Cat bakery tycoon',
      '30-second quiz battle with friends'
    ],
    startEmptyToast: 'Write your idea in one sentence, or tap an example below.',
    startGuardTitle: 'Under 14? (Beta preview)',
    startGuardBody:
      'We hold your idea and send your parent an approval link on KakaoTalk. Once parent approval opens, your workspace starts right away with this exact idea.',
    startSavedLabel: 'Saved idea',
    startRequestParent: 'Ask a parent',
    startOlderNote: '14 or older? You continue straight into Lumine.',
    startRequestSentToast:
      'Beta preview: parent approval link prepared. Once approved, you start with this exact idea.',
    startNote: 'Your idea stays saved even before you sign up.',
    sendParent: 'Send this page to a parent',
    sendParentDone: 'Link copied — ready to share with a parent.',
    tasteTitle: 'Change it with words',
    step2Try: 'Tap a request below to change it yourself.',
    step2Aria: 'A physics playground you can change',
    tasteStar: '“Add starlight trails”',
    tasteBouncy: '“Make it bouncier”',
    tasteCalm: '“Slower & calmer”',
    npName: 'Newspaper',
    npTag: 'The community’s own paper · Written by members, read by everyone',
    npDaily: 'Out every day · Free to read',
    npFree: 'No sign-in to read',
    npTopStories: 'Top stories',
    npReadAll: 'Read Full Edition',
    npStories: (n: number, minutes: number) =>
      `${n} ${n === 1 ? 'story' : 'stories'} in this edition · about ${minutes} minutes to read`,
    npBy: (name: string) => `By ${name}`,
    npLoading: 'Fetching today’s paper…',
    npUnavailable:
      'We couldn’t load today’s paper just now. A new edition comes out every day — please check back soon.',
    npContents: 'In this edition',
    npClose: 'Close',
    npDate: (dateKey: string) => {
      const [y, m, d] = dateKey.split('-').map(Number);
      if (!y || !m || !d) return dateKey;
      return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC'
      });
    },
    whyEyebrow: 'For parents',
    whyTitle: 'Why families stay',
    whySub: 'Plenty of apps keep kids busy. Here’s what you won’t find elsewhere.',
    why1Title: 'A safe, troll-free peer community',
    why1Body:
      'Real kids, real names they know, and real adults watching over the town. Unkind behavior is removed quickly — so children feel safe sharing unfinished work.',
    why2Title: 'Active craft, English & math thinking',
    why2Body:
      'Instead of scrolling, kids design levels, write stories, battle with vocabulary, and solve algebra puzzles — and they choose to, because friends are waiting.',
    why3Title: 'A window for parents',
    why3Body:
      'Parent Home shows what your child made, how friends responded, and a weekly note from a real mentor — while their private chats stay private.',
    why3Link: 'Explore Family Membership',
    endTitle: 'The best way to understand Twinkle is to play something a kid made.',
    endSub:
      'Then, if you’d like your own child to build and share here, the family membership starts with a free 14-day trial.',
    endPlay: 'Try a Game Free',
    endMember: 'Explore Family Membership',
    footerPaper: 'Newspaper',
    footerMember: 'Family Membership',
    footerPrivacy: 'Privacy',
    footerCopy: `© ${COPYRIGHT_YEAR} Twinkle`,
    footerL1:
      'Lumine is an independent software service operated by Stage5 Tools LLC. It does not provide exam prep or academy tutoring.',
    footerL2:
      'Subscriptions for users under 19 require parent/guardian consent (Korean Civil Act Art. 5); personal data of children under 14 is processed only with guardian consent (PIPA). Full refunds are available within 7 days of purchase.',
    footerL3:
      'Apps and games on Lumine are software made with AI assistance (AI-generated content disclosure). Public pages never show student creators’ real names, schools or ages.',
    footerAddr:
      'Stage5 Tools LLC · Representative: Jong Uk Lee · 30 N Gould St, Sheridan, WY · Contact'
  }
} as const;
