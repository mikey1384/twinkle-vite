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
    utmSource: params.get('utm_source'),
    utmMedium: params.get('utm_medium'),
    utmCampaign: params.get('utm_campaign')
  };
}

export const SHOWCASE_COPY = {
  ko: {
    navGames: '게임',
    navParents: '부모님께',
    navPass: '빌더 패스',
    ctaStart: '무료로 시작',
    ribbon:
      '스테이지5 영상에서 오셨군요. 영상에 나온 게임을 아래에서 바로 해보실 수 있습니다.',
    heroH1Prefix: '유튜브 쇼츠 대신,',
    heroH1Em: '자기 게임을 만들어',
    heroH1Suffix: '친구에게 보내는 아이들.',
    heroSub:
      '로그인 없이 카드를 눌러 바로 해보세요. 학생 게임은 10~15세 학생들이 AI에게 말로 설명해 만들었어요.',
    heroH1BadgePrefix: '방금 한 게임,',
    heroH1BadgeEm: '학생이 만들었어요.',
    heroH1BadgeFlagPrefix: '방금 한 게임,',
    heroH1BadgeFlagEm: 'Lumine으로 만들었어요.',
    heroSubBadge: '한 문장이면 나도 시작할 수 있어요.',
    galleryHeading: '지금 바로 해볼 수 있는 게임',
    proof1: '공개된 앱·게임',
    proof2: '실제 친구들이 플레이',
    proof3Bold: '가입 없이',
    proof3: '누르면 바로 시작',
    players: (n: number) => `${n}명 플레이`,
    live: '플레이 가능',
    play: '바로 플레이',
    openNewTab: '새 탭에서 열기',
    modalLoading: '게임을 불러오는 중이에요…',
    modalClose: '닫기',
    nudge: '재밌었나요? 나만의 게임도 한 문장이면 시작할 수 있어요. 무료예요.',
    stripText:
      '방금 해 본 게임처럼, 나만의 게임도 한 문장으로 시작할 수 있어요.',
    stripGo: '아이디어 적기',
    stripDismiss: '닫기',
    startTitle: '어떤 게임을 만들고 싶어요?',
    startSubtitle: '한 문장이면 충분해요. Lumine이 첫 버전을 바로 만들어 줘요.',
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
      '입력한 아이디어를 저장해 두고, 카카오톡으로 부모님께 허락 요청을 보내요. 보호자 동의 기능이 열리면 부모님 2탭 승인 후 바로 제작 화면이 열립니다.',
    startSavedLabel: '저장된 아이디어',
    startRequestParent: '부모님께 허락 요청 보내기',
    startOlderNote: '만 14세 이상이면 바로 Lumine 만들기 화면으로 이어져요.',
    startRequestSentToast:
      '베타 미리보기: 부모님께 보낼 허락 요청 링크를 준비했어요. 승인 후 이 아이디어로 바로 시작합니다.',
    startNote: '가입 전에도 아이디어는 안전하게 보관돼요.',
    sendParent: '부모님께 이 페이지 보내기',
    sendParentDone:
      '부모님께 공유할 링크를 복사했어요 (카카오톡에 바로 붙여넣어 보내보세요).',
    missionEyebrow: '부모님께',
    missionTitle: '게임하는 시간이, 게임 만드는 시간으로.',
    missionLede:
      'Lumine에서 아이들은 코드를 외우는 대신, 만들고 싶은 느낌을 말로 설명해 게임을 만듭니다. 직접 해 보며 마음에 들지 않는 부분을 다시 말해 다듬고, 완성한 게임은 친구들이 실제로 플레이합니다.',
    step1Title: '느낌을 말로 설명하기',
    step1Quote:
      '“행성이 내 마우스를 따라 빙글빙글 도는 우주 놀이터 만들어 줘”',
    step2Title: '해 보고, 마음에 안 드는 걸 말하기',
    step2Quote:
      '“좀 느려. 지나간 자리에 별빛 꼬리 달아 줘. 더 통통 튀게!”',
    step2Try: '아래 요청을 눌러 직접 바꿔 보세요.',
    step2Aria: '직접 바꿔 볼 수 있는 물리 놀이터',
    tasteStar: '“별빛 꼬리 달아 줘”',
    tasteBouncy: '“더 통통 튀게”',
    tasteCalm: '“더 느긋하게”',
    step3Title: '자기 웹 주소로 친구에게 보내기',
    step3Caption: '친구에게 보내면 이렇게 보입니다',
    step3OgTitle: 'Infinity Craft · 학생이 만든 게임',
    step3OgDesc: '로그인 없이 바로 플레이 · 나도 만들 수 있어요',
    step3OgMark: '✦ 학생이 만든 게임 · Lumine',
    step3Time: '오후 4:12',
    missionQuote:
      '“AI 시대에 오래 남는 힘은 암기가 아니라, 자기 취향을 믿고 친구가 실제로 써 볼 결과물을 끝까지 완성해 보는 경험이라고 믿습니다.”',
    missionSig: '— Mikey, Lumine을 만든 사람 · @stage_5',
    passEyebrow: '빌더 패스',
    passTitle:
      '플레이는 언제나 무료입니다. 매주 만드는 아이에게는 빌더 패스가 있습니다.',
    safety1: '공개 전 검토',
    safety2: '신고 기능',
    safety3: '실명·학교 비공개',
    plan1Name: 'Free Explorer',
    plan1Price: '$0',
    plan1PriceSub: '무료',
    plan1Bill: '가입 없이 플레이 · 결제 정보 불필요',
    plan1For: '처음 시작하는 모든 아이를 위한 무료 플랜입니다.',
    plan1A: '모든 게임을 로그인 없이 플레이',
    plan1B: '매일 충전되는 무료 AI 제작 환경 (소진 시 빠른 모드로 계속 제작)',
    plan1C: '*.lumine.app 주소로 무료 공개',
    plan1Cta: '무료로 만들기 시작',
    plan2Name: 'Lumine Builder Pass',
    plan2Price: '$29',
    plan2PriceSub: '/ 월 · 약 ₩39,000',
    plan2Bill:
      '카드 없이 14일 무료 체험 · 해외 USD 결제 (원화차단 카드 정상 결제) · 부가세 포함 · 7일 이내 전액 환불',
    plan2For:
      '매주 새로운 작품을 만들고 성장 과정을 함께 보고 싶은 가정을 위한 패스입니다.',
    plan2AHead: '부모님 대시보드 + 주간 컨시어지 노트',
    plan2ASub:
      '아이가 만든 플레이 가능한 작품 포트폴리오와 5가지 성장 요약, 매주 따뜻한 관찰 노트를 받아보세요. 아이의 사적인 대화와 일기는 100% 비공개로 지켜집니다.',
    plan2BHead: 'Lumine AI 스튜디오 전 기능 + 넉넉한 제작 용량',
    plan2BSub:
      '매일·매월 넉넉한 프론티어 AI 제작 용량과 빠른 모드 연속 지원으로 끊김 없이 작품을 완성합니다. (Founding 50 $19/월 · 연간 $249/년)',
    plan2CHead: '나만의 .app 또는 .com 도메인 1개 포함',
    plan2CSub:
      '예: dragon-bakery.app (연간 플랜 즉시 · 월간 플랜 2개월차 제공). 해지해도 기존 *.lumine.app 주소와 작품은 그대로 유지됩니다.',
    plan2Cta: '보호자로 14일 무료 체험 시작 (베타 미리보기)',
    plan2BetaToast:
      '베타 미리보기: 곧 카드 없는 14일 무료 체험과 Stage5 보호자 결제가 열립니다.',
    footerTag:
      '아이들이 AI로 직접 만들고, 친구들이 실제로 플레이하는 창작 스튜디오입니다.',
    footerOp: '운영',
    footerL1:
      'Lumine은 Stage5 Tools LLC가 독립적으로 운영하는 소프트웨어 서비스입니다. 입시·시험 대비나 학원 수업을 제공하지 않습니다.',
    footerL2:
      '만 19세 미만의 유료 구독은 법정대리인(부모님)의 동의가 필요하며(민법 제5조), 만 14세 미만 아동의 개인정보는 법정대리인 동의 후에만 처리합니다(개인정보 보호법). 결제일로부터 7일 이내 전액 환불(청약철회)이 가능합니다.',
    footerL3:
      'Lumine의 앱과 게임은 AI의 도움을 받아 제작된 소프트웨어입니다(AI 생성물 표시). 공개 페이지에는 학생 창작자의 실명·학교·나이를 표시하지 않습니다.',
    footerAddr:
      'Stage5 Tools LLC · 대표 Jong Uk Lee · 30 N Gould St, Sheridan, WY · 문의',
    footerCopyLinks: '개인정보처리방침 · 이용약관'
  },
  en: {
    navGames: 'Games',
    navParents: 'For Parents',
    navPass: 'Builder Pass',
    ctaStart: 'Start Free',
    ribbon:
      'Welcome from @stage_5. Every game from the video is right below, ready to play.',
    heroH1Prefix: 'Instead of scrolling Shorts, kids build ',
    heroH1Em: 'real games',
    heroH1Suffix: ' their friends actually play.',
    heroSub:
      'Tap any card to play, no sign-up. The student games were made by 10–15 year olds who described them to AI in their own words.',
    heroH1BadgePrefix: 'A student built the game ',
    heroH1BadgeEm: 'you just played.',
    heroH1BadgeFlagPrefix: 'The game you just played ',
    heroH1BadgeFlagEm: 'was made with Lumine.',
    heroSubBadge: 'You can start yours with one sentence.',
    galleryHeading: 'Games you can play right now',
    proof1: 'published apps & games',
    proof2: 'played by real peers',
    proof3Bold: 'No sign-up',
    proof3: 'tap and play',
    players: (n: number) => `${n} players`,
    live: 'Live',
    play: 'Play Now',
    openNewTab: 'Open in new tab',
    modalLoading: 'Loading live game…',
    modalClose: 'Close',
    nudge:
      'Enjoyed it? Your own game can start with one sentence. It’s free.',
    stripText:
      'Like the game you just played? Yours can start with one sentence.',
    stripGo: 'Write my idea',
    stripDismiss: 'Dismiss',
    startTitle: 'What game do you want to make?',
    startSubtitle:
      'One sentence is enough. Lumine builds your first version right away.',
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
      'We hold your typed idea and send your parent a 1-tap approval link on KakaoTalk. Once parent approval goes live, your workspace opens immediately with this exact idea.',
    startSavedLabel: 'Saved idea',
    startRequestParent: 'Ask a parent for permission',
    startOlderNote: '14 or older? You continue straight into Lumine Studio.',
    startRequestSentToast:
      'Beta preview: parent approval link prepared. Once approved, you start with this exact idea.',
    startNote: 'Your idea stays saved even before you sign up.',
    sendParent: 'Send this page to a parent',
    sendParentDone: 'Link copied — ready to share with a parent.',
    missionEyebrow: 'For parents',
    missionTitle: 'An alternative to video games in the age of AI',
    missionLede:
      'On Lumine, kids don’t memorize code; they describe the feeling they want, and AI builds the game. They play it, say what still isn’t right, and ship it to friends who really play it.',
    step1Title: 'Describe the feeling',
    step1Quote:
      '“Make a space playground where planets spin around following my mouse.”',
    step2Title: 'Trust your taste & iterate',
    step2Quote:
      '“Too slow. Add starlight trails where they’ve been. Make it bouncier!”',
    step2Try: 'Tap a request below and watch it change.',
    step2Aria: 'A live physics playground you can change',
    tasteStar: '“Add starlight trails”',
    tasteBouncy: '“Make it bouncier”',
    tasteCalm: '“Slower & calmer”',
    step3Title: 'Ship to a real address',
    step3Caption: 'How it looks when shared with friends',
    step3OgTitle: 'Infinity Craft · Built by a student',
    step3OgDesc: 'Play instantly, no login · You can make one too',
    step3OgMark: '✦ Built by a student · Lumine',
    step3Time: '4:12 PM',
    missionQuote:
      '“What lasts in the age of AI isn’t memorization but trusting your own taste and finishing something real your friends can play.”',
    missionSig: '— Mikey, creator of Lumine · @stage_5',
    passEyebrow: 'Builder Pass',
    passTitle:
      'Playing is always free. For kids who build every week, there’s the Builder Pass.',
    safety1: 'Reviewed before publishing',
    safety2: '1-tap reporting',
    safety3: 'No real names or schools',
    plan1Name: 'Free Explorer',
    plan1Price: '$0',
    plan1PriceSub: 'free',
    plan1Bill: 'Play without an account · No card needed',
    plan1For: 'For every kid just getting started.',
    plan1A: 'Play every game with zero login',
    plan1B: 'Daily free AI building allowance (smooth fast-mode continuity)',
    plan1C: 'Publish free on *.lumine.app',
    plan1Cta: 'Start building free',
    plan2Name: 'Lumine Builder Pass',
    plan2Price: '$29',
    plan2PriceSub: '/ mo',
    plan2Bill:
      '14-day no-card free trial · VAT included · Cancel anytime · 7-day full refund',
    plan2For:
      'For young creators shipping every week and parents cheering them on.',
    plan2AHead: 'Parent Dashboard + Weekly Concierge Notes',
    plan2ASub:
      'Playable kid-built portfolio, 5-stat growth portrait & genuinely observant weekly highlights — private chats and diaries stay 100% private.',
    plan2BHead: 'Full Lumine AI Studio',
    plan2BSub:
      'Generous daily & monthly frontier AI building allowance with seamless fast-mode continuity — never locked out. (Founding 50 $19/mo · Annual $249/yr)',
    plan2CHead: '1 custom .app or .com domain included',
    plan2CSub:
      'e.g. dragon-bakery.app (Day 1 on Annual, Month 2 on Monthly). If you cancel, your *.lumine.app address and projects stay intact.',
    plan2Cta: 'Start 14-day free trial as a parent (Beta preview)',
    plan2BetaToast:
      'Beta preview: 14-day no-card free trial and Stage5 parent checkout are opening soon.',
    footerTag:
      'A game studio where kids build with AI and friends actually play.',
    footerOp: 'Operated by',
    footerL1:
      'Lumine is an independent software service operated by Stage5 Tools LLC. It does not provide exam prep or academy tutoring.',
    footerL2:
      'Subscriptions for users under 19 require parent/guardian consent (Korean Civil Act Art. 5); personal data of children under 14 is processed only with guardian consent (PIPA). Full refunds are available within 7 days of purchase.',
    footerL3:
      'Apps and games on Lumine are software made with AI assistance (AI-generated content disclosure). Public pages never show student creators’ real names, schools or ages.',
    footerAddr:
      'Stage5 Tools LLC · Representative: Jong Uk Lee · 30 N Gould St, Sheridan, WY · Contact',
    footerCopyLinks: 'Privacy · Terms'
  }
} as const;
