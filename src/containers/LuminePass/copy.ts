// Copy & regulatory disclosures for the Twinkle Family Membership pages
// (offer, zero-card 14-day free trial, parent consent, billing management, and
// the page where hagwon families name their branch).
//
// Guardrails enforced across every string:
// - Plain parent language only: no internal limits, model names, unit counts or
//   seller badges in headers (the seller is named in the legal footer and checkout).
// - Arena (exam prep) is never part of the paid membership.
// - Korean parent copy uses 트윈클닷컴 for the community and the official academy
//   name 트윈클 어학원 (no other academy name, ever).
// - The trial collects no card and never auto-charges.
// - The plan is "Twinkle Family Membership" everywhere, legal text and
//   emails included (Mikey, 2026-12-25). The seller, Stage5 Tools LLC, stays named.
// - The consent / withdrawal checkbox texts are legal records sent to the server
//   verbatim (Korean Civil Act Art. 5, PIPA cross-border notice, E-Commerce Act
//   Art. 17). Change them only with a deliberate legal review.

export type PassLang = 'ko' | 'en';
export type PassTierKey = 'founding_50' | 'standard' | 'annual';

export function detectPassLang(search?: string): PassLang {
  const params = new URLSearchParams(
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : ''
  );
  const q = params.get('lang');
  if (q === 'ko' || q === 'en') return q;
  try {
    const saved = window.localStorage.getItem('twinkle-guardian-lang');
    if (saved === 'ko' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  const nav =
    typeof navigator !== 'undefined' ? String(navigator.language || '').toLowerCase() : '';
  return !nav || nav.startsWith('ko') ? 'ko' : 'en';
}

export interface PassFaqItem {
  q: string;
  a: string;
}

const COPYRIGHT_YEAR = new Date().getFullYear();

export const PASS_COPY = {
  ko: {
    brand: '트윈클닷컴 가족 멤버십',
    brandSub: '가족 멤버십',
    branchBrandSub: '트윈클 어학원',
    navOffer: '멤버십 안내',
    navPlans: '멤버십 안내',
    navIncluded: '포함 내용',
    navFaq: '자주 묻는 질문',
    navShowcase: '아이들의 작품',
    navManage: '멤버십 관리',
    tierLabels: {
      founding_50: '첫 50명 월간',
      standard: '월간',
      annual: '연간'
    } as Record<string, string>,
    intervalLabels: {
      month: '월',
      year: '년'
    } as Record<string, string>,
    statusLabels: {
      awaiting_admin: '안전 확인 중',
      awaiting_parent: '보호자 승인 대기',
      trial_active: '무료 체험 중',
      trial_ended: '무료 체험 종료',
      checkout: '결제 진행 중',
      active: '이용 중',
      past_due: '결제 확인 필요',
      canceled: '해지됨',
      declined: '요청 거절됨',
      expired: '만료됨',
      refunded: '환불 완료'
    } as Record<string, string>,
    manageEyebrow: '부모님 전용',
    branchEyebrow: '무료 · 결제 정보 불필요',
    heroEyebrow: '트윈클닷컴 가족 멤버십',
    heroTitleParts: [
      { text: '아이가 ' },
      { text: '진짜 게임', tone: 'blue' },
      { text: '을 만들고, ' },
      { text: '진짜 친구들', tone: 'green' },
      { text: '이 플레이하는 안전한 곳입니다.' }
    ] as { text: string; tone?: 'blue' | 'green' }[],
    heroSub:
      '트윈클닷컴(twin-kle.com)은 사람이 직접 살피는 작은 커뮤니티입니다. 아이들은 영어로 게임과 이야기를 만들고, 실제로 플레이하고 응원하며 따뜻한 피드백을 남겨 주는 친구들과 나눕니다. 부모님께서는 그 성장을 매주 확인하실 수 있습니다.',
    trustNoCard: '카드 등록 없음',
    trustNoAutoCharge: '자동 결제 없음',
    trustPrivacy: '아이의 비공개 대화는 비공개로 유지됩니다',
    heroCtaPrimary: '14일 무료 체험 시작',
    heroCtaPrimaryNote: '(카드 등록 불필요)',
    heroCtaSubscribe: '멤버십 시작하기',
    heroCtaManage: '이미 회원이신가요? 관리하기',
    peekTitle: '이번 주 부모님이 보시는 화면',
    peekSample: '예시',
    peekBubble: '“보스 점프가 이제 정말 재미있어!”',
    peekBubbleBy: '— v14를 플레이한 친구',
    peekPeers: '명의 친구가 플레이',
    peekPlay: '플레이하기',
    peekNoteTitle: '주간 소식',
    peekNoteBy: '학부모 홈 · 예시',
    peekNote:
      '이번 주 열네 명의 친구가 SkyDash를 테스트했습니다. 자녀분은 의견을 귀 기울여 듣고 보스 점프를 네 번 다시 만들었으며, 그 과정에서 새 단어 9개를 익혔습니다.',
    peekQuestionLabel: '저녁 식탁 질문',
    peekQuestion: '“어떤 보스 반전이 가장 자랑스러웠니?”',
    peekPentaTitle: '성장 오각형',
    peekPentaSub: '점수가 아닌 강점',
    pentaAxes: ['만들기', '적응하기', '생각하기', '연결하기', '자기 인식'],
    academyWallEyebrow: '트윈클 어학원 안내',
    academyWallTitle: '가족 멤버십은 twinkle.network에서 안내해 드립니다.',
    academyWallBody:
      '트윈클 어학원 재원생은 twin-kle.com에서 무료로 계속 이용하실 수 있습니다. 졸업생 가정과 개별 가입 가정을 위한 트윈클닷컴 가족 멤버십과 14일 무료 체험은 twinkle.network에서 확인해 주세요.',
    academyWallCta: 'twinkle.network에서 멤버십 보기',
    academyWallBranchCta: '다니는 지점 알려 주기',
    grandfatheredNote:
      '기존 트윈클닷컴 회원 계정의 무료 이용 혜택은 그대로 유지됩니다. 가족 멤버십은 원하시는 가정만 선택하시면 됩니다.',
    activePassBannerTitle: (status: string) =>
      status === 'trial_active'
        ? '14일 무료 체험이 진행 중입니다'
        : status === 'active'
          ? '가족 멤버십을 이용 중입니다'
          : status === 'past_due'
            ? '결제 수단 확인이 필요합니다'
            : '가족 멤버십 상태',
    activePassTrialLeft: (days: number) =>
      `무료 체험 ${days}일 남음 · 구독을 신청하지 않으면 결제되지 않습니다.`,
    plansEyebrow: '멤버십',
    plansTitle: '시작하는 방법은 두 가지, 커뮤니티는 하나',
    plansSub:
      '지금 트윈클 어학원에 다니든, 세계 어디에서 가입하든 아이들은 같은 따뜻한 마을에서 만납니다.',
    academyPlanTitle: '트윈클 어학원 재원 가정',
    academyPlanWho: '현재 트윈클 어학원에 다니는 자녀가 있는 가정',
    academyPlanPrice: '포함',
    academyPlanFree: '재원 시 무료',
    academyPlanDesc:
      '현재 트윈클 어학원에 재원 중이신가요? 트윈클닷컴 커뮤니티와 부모님 홈이 포함되어 있어 별도의 구독이 필요하지 않습니다.',
    academyPlanCta: '다니는 지점 알려 주기',
    academyPlanFoot:
      '지점을 알려 주시면 저희가 확인해 드립니다. 결제도 카드도 필요하지 않습니다.',
    memberPlanTitle: '트윈클닷컴 가족 멤버십',
    memberPlanWho: '졸업생 가정 및 개별 가입 가정',
    memberPlanDesc:
      '졸업 후에도 자녀의 또래 커뮤니티, 창작 스튜디오, 맞춤 .app/.com 도메인, 부모님 홈, 주간 소식을 계속 이용하실 수 있습니다. 세계 어디에서나 가입하실 수도 있습니다.',
    billingMonthly: '월간',
    billingYearly: '연간',
    billingAria: '결제 주기',
    foundingTag: (n: number) => `첫 50명 특가 · ${n}자리 남음`,
    foundingKeep: (price: string, later: string) =>
      `이용하시는 동안 월 ${price} 요금이 그대로 유지됩니다.${later ? ` 첫 50명 이후 가입하시면 월 ${later}입니다.` : ''}`,
    yearlySaveTag: (monthly: string, percent: number) => `${monthly} 월간 요금 대비 ${percent}% 절약`,
    memberPlanTrialLine: '체험이 끝나면 직접 결정하시면 됩니다. 자동으로 결제되지 않습니다.',
    memberPlanArenaFoot: '아레나 시험 대비는 이 멤버십에 포함되지 않습니다.',
    featureCommunity: '안전한 또래 커뮤니티',
    featureStudio: '창작 스튜디오',
    featureHome: '부모님 홈',
    featureNotes: '주간 소식',
    featureDomain: '자녀만의 .app 또는 .com 도메인',
    featureKeep: '아이가 만든 모든 작품 보관',
    switchTitle: '어학원을 그만두고 멤버십으로 바꿔도 그대로 이어집니다.',
    switchBody: '아이는 같은 계정, 친구, 게임, 도메인을 그대로 유지합니다. 결제 주체만 바뀝니다.',
    byoFreeTag: '트윈클 AI 에너지 소모 없음',
    byoModeTag: '클릭 한 번으로 연결 · 터미널 불필요',
    byoTitle: '이미 Claude, ChatGPT, Cursor, Gemini를 구독 중이신가요?',
    byoBody:
      '터미널 없이 Claude, ChatGPT, Cursor, VS Code를 클릭 한 번으로 연결하거나(아이패드·크롬북·웹 모두 가능), 컴퓨터에서 lumine-cli로 바로 작업할 수 있습니다. 가지고 계신 AI 구독으로 Lumine 앱을 만들고, 원하시면 읽기 전용 학습 기록도 함께 연결해 보세요.',
    byoCtaSetup: '내 AI 연결 방법 보기',
    byoCtaManage: '연결된 AI 앱 관리',
    pillarsEyebrow: '포함 내용',
    pillarsTitle: '아이가 얻는 것, 그리고 부모님께서 보시는 것',
    pillarsSub:
      '스크린 타임을 두고 실랑이하실 필요가 없습니다. 이곳에서의 모든 시간은 만들고, 읽고, 풀고, 친구를 돕는 데 쓰입니다.',
    pillarPlayTitle: '플레이할 수 있는 작품과 진짜 친구들',
    pillarPlayBody:
      '자녀의 게임은 봇이나 낯선 사람이 아닌 실제 아이들이 플레이합니다. 친구들이 응원과 아이디어를 남기면, 아이는 다음 버전을 내놓습니다.',
    pillarNotesTitle: '세심한 주간 소식',
    pillarNotesBody:
      '공개 작품이나 퍼즐 풀이에 새 소식이 있는 주에는 실제 활동을 바탕으로 아이와 나눌 질문을 보내 드립니다.',
    pillarPrivacyYou: '부모님이 보시는 것',
    pillarPrivacyPrivate: '비공개로 유지',
    pillarPrivacyTitle: '아이의 사생활은 지켜 드립니다',
    pillarPrivacyBody:
      '부모님께서는 아이가 만든 것과 성장 과정을 보십니다. 아이의 비공개 대화와 일기는 아이의 것으로 남습니다.',
    pillarDomainTitle: '자녀만의 .app 도메인',
    pillarDomainBody:
      '아이의 이름이 담긴 진짜 웹 주소입니다. 조부모님께 자랑하고, 훗날 입시 포트폴리오에도 담을 수 있습니다.',
    stewardTitle: '진짜 사람들이 이 마을을 돌봅니다.',
    stewardLead: '트윈클닷컴은 소수의 선생님과 개발자들이 직접 돌봅니다. ',
    stewardStrong: '신고는 저희가 직접 읽고, 친절하지 않은 사람은 내보냅니다.',
    stewardTail: ' 그래서 아이들이 덜 완성된 작품도 편하게 보여 주고 도움을 청할 수 있습니다.',
    faqEyebrow: '부모님들이 자주 묻는 질문',
    faqTitle: '솔직하게 답해 드립니다.',
    faqSub: '아직 고민되시나요? 무료 체험은 비용이 들지 않으며 카드도 필요하지 않습니다.',
    faq: [
      {
        q: '체험이 끝나면 자동으로 결제되나요?',
        a: '아니요. 체험에는 카드가 필요하지 않으므로 결제될 것이 없습니다. 14일이 지나면 계속 이용하실지 직접 결정하시면 되며, 아무것도 하지 않으시면 아무 일도 일어나지 않습니다.'
      },
      {
        q: '부모로서 무엇을 볼 수 있고, 무엇이 비공개로 유지되나요?',
        a: '부모님 홈에서는 아이가 만든 작품, 친구들의 반응, 익히고 있는 단어와 기술, 주간 소식을 보실 수 있습니다. 아이의 비공개 대화와 일기는 부모님을 포함해 누구에게도 보이지 않습니다. 저희 팀은 안전이 우려되는 경우에만 개입합니다.'
      },
      {
        q: '어학원과 멤버십 사이를 옮기면 어떻게 되나요?',
        a: '아이가 느끼는 변화는 없습니다. 트윈클 어학원에 재원하는 동안에는 모든 것이 포함됩니다. 졸업 후에, 또는 다른 이유로 그만두시더라도 트윈클닷컴 가족 멤버십으로 계속 이용하실 수 있습니다. 계정, 친구, 게임, 도메인 모두 그대로입니다.'
      },
      {
        q: '결제는 어떻게 되나요? 언제든지 해지할 수 있나요?',
        a: '멤버십은 자녀 1명 기준이며 매월 미국 달러(USD)로 결제됩니다. 해외 원화결제 차단이 설정된 한국 카드도 정상적으로 결제됩니다. 해지는 멤버십 관리 화면에서 몇 번의 터치로 하실 수 있고, 아이가 만든 작품은 모두 보관됩니다. 첫 유료 결제 후 7일 이내에 이용하지 않으셨다면 전액 환불해 드립니다(이미 등록된 도메인의 등록 실비는 제외).'
      },
      {
        q: '아이는 트윈클닷컴에서 실제로 무엇을 하나요?',
        a: '게임과 이야기를 만들고, 친구들의 작품을 플레이하고, 영어 단어 배틀을 하며, 대수와 논리 퍼즐을 풉니다. 모든 활동이 실제 아이들과 함께 영어로 이루어지기 때문에 읽기와 쓰기가 자연스럽게 따라옵니다.'
      },
      {
        q: '아레나 시험 대비도 포함되나요?',
        a: '아니요. 아레나 시험 대비는 별도이며 가족 멤버십에 포함되지 않습니다.'
      }
    ] as PassFaqItem[],
    endTitle: '이번 주, 직접 확인해 보세요.',
    endSub: '14일, 카드 없이, 자동 결제 없이. 아이와 친구들, 그리고 아이가 만드는 작품만 있습니다.',
    endCta: '무료 체험 시작',
    endShowcase: '아이들의 작품 보기',
    footerPrivacy: '개인정보 처리방침',
    footerHelp: '도움말',
    footerCopy: `© ${COPYRIGHT_YEAR} 트윈클닷컴`,
    pricingDccBanner:
      '멤버십은 미국 달러(USD)로 결제됩니다. 해외 원화결제 차단이 설정된 한국 카드도 정상적으로 결제되며, 카드사의 해외 이용 수수료가 별도로 붙을 수 있습니다.',
    plans: {
      founding_50: {
        badge: '첫 50명 한정',
        name: '첫 50명 월간',
        period: '/ 월 · 자녀 1명',
        domainNote: '2개월차부터 맞춤 도메인 포함',
        cta: '14일 무료 체험 시작'
      },
      standard: {
        badge: '월간',
        name: '월간',
        period: '/ 월 · 자녀 1명',
        domainNote: '2개월차부터 맞춤 도메인 포함',
        cta: '14일 무료 체험 시작'
      },
      annual: {
        badge: '연간',
        name: '연간',
        period: '/ 년 · 자녀 1명',
        domainNote: '결제 첫날부터 .app / .com 도메인 포함',
        cta: '14일 무료 체험 시작'
      }
    },
    foundingLeft: (n: number, cap: number) => `첫 50명 남은 자리: ${n} / ${cap}`,
    foundingFull: '첫 50명 마감',
    arenaExclusionTitle: '아레나 시험 대비는 포함되지 않습니다',
    arenaExclusionBody:
      '트윈클닷컴 가족 멤버십은 창작 스튜디오, 부모님 홈, 주간 소식, 앱 호스팅을 제공하는 소프트웨어 구독입니다. 입시·공인시험 대비(아레나: IELTS/SAT/SSAT 등)와 어학원 정규 수업은 유료 멤버십에 포함되지 않으며, 아레나는 판매하지 않습니다.',
    trialEyebrow: '시작하기',
    trialBoxTitle: '카드 없이 14일 무료 체험 시작하기',
    trialBoxUnavailableTitle: '무료 체험 안내',
    trialBoxParentLead:
      '만 19세 미만(또는 연령이 확인되지 않은) 계정은 민법 제5조에 따라 부모님(법정대리인)의 승인이 필요합니다. 부모님 이메일을 입력하시면 승인 링크를 바로 보내 드립니다.',
    trialBoxAdultLead:
      '만 19세 이상 성인(또는 인증된 선생님) 계정으로 확인되었습니다. 아래 동의 후 카드 없이 14일 무료 체험을 바로 시작하실 수 있습니다.',
    trialBoxAlreadyActiveLead:
      '현재 가족 멤버십 체험 또는 구독이 진행 중입니다. 아래에서 멤버십을 시작하시거나 멤버십 관리에서 상태를 확인하실 수 있습니다.',
    trialBoxParentAlreadyActiveLead:
      '현재 가족 멤버십 체험 또는 구독이 진행 중입니다. 부모님께서 멤버십 관리에서 상태를 확인하실 수 있습니다.',
    trialBoxPriorUsedLead:
      '이 계정은 14일 무료 체험을 이미 이용했습니다. 아래에서 바로 멤버십을 시작하실 수 있습니다.',
    trialBoxParentPriorUsedLead:
      '이 계정은 14일 무료 체험을 이미 이용했습니다. 부모님 이메일을 입력하시면 멤버십 승인 링크를 보내 드립니다.',
    trialBoxLoggedOutLead:
      '자녀 계정으로 로그인하면 부모님께 승인 링크를 보낼 수 있습니다. 이미 승인 링크를 받으셨다면 메일의 링크에서 바로 시작하실 수 있습니다.',
    checkoutCardTitle: '멤버십 결제',
    checkoutCardLead:
      '체험 없이 바로 시작하시거나 체험 중에 멤버십으로 전환하시려면, 아래 안내를 확인하신 뒤 진행해 주세요.',
    checkoutSelectedPlanLabel: (name: string, price: string, period: string) =>
      `선택한 플랜: ${name} · ${price} ${period}`,
    labelParentEmail: '부모님(법정대리인) 이메일',
    labelSelfEmail: '결제·안내 이메일',
    placeholderParentEmail: 'parent@example.com',
    labelParentName: '부모님 성함 (선택)',
    placeholderParentName: '예: 김지연',
    consentCheckbox:
      '[필수] Stage5 Tools LLC의 이용약관, 국외 이전 포함 개인정보처리방침(AWS, Stripe, OpenAI, Anthropic, Google, Porkbun), AI 보조 소프트웨어 안내 및 민법 제5조 법정대리인 동의를 확인했습니다.',
    withdrawalCheckbox:
      '[필수] 전자상거래법 제17조에 따라 최초 유료 결제일로부터 7일 이내 미사용 시 전액 청약철회(환불)가 가능하며, 디지털 AI 연산 즉시 개시 및 연간 도메인 실제 등록 후 도메인 등록 실비 환불 기준을 확인했습니다.',
    btnSendParentLink: '부모님께 무료 체험 승인 링크 보내기',
    btnSendParentPaidLink: '부모님께 멤버십 승인 링크 보내기',
    btnStartSelfTrial: '카드 없이 14일 무료 체험 시작',
    btnSubscribeUsd: '결제 페이지로 이동',
    btnSending: '처리 중…',
    parentLinkReady: '부모님 이메일로 무료 체험 승인 링크를 보냈습니다!',
    parentPaidLinkReady: '부모님 이메일로 멤버십 승인 링크를 보냈습니다!',
    parentLinkSentBody: (emailMasked: string) =>
      `${emailMasked} 메일함에서 승인 링크를 열어 14일 무료 체험을 시작해 주세요.`,
    parentPaidLinkSentBody: (emailMasked: string) =>
      `${emailMasked} 메일함에서 승인 링크를 열어 멤버십을 진행해 주세요.`,
    parentLinkPendingReviewBody: '안전 확인 후 부모님 이메일로 승인 링크가 발송됩니다.',
    stripePendingNotice:
      '멤버십 결제는 곧 열립니다. 카드 없는 14일 무료 체험은 지금 바로 시작하실 수 있습니다.',
    // Parent Consent View
    parentPageTitle: '보호자 동의 및 14일 무료 체험',
    parentPageSub:
      '카드 등록 없이 14일간 먼저 체험해 보신 뒤, 원하실 때만 멤버십을 시작하세요. 체험은 자동으로 결제되지 않습니다.',
    parentNoTokenTitle: '부모님 승인 링크 안내',
    parentNoTokenBody:
      '자녀가 보낸 이메일의 승인 링크로 접속하시면 자녀 계정 정보와 카드 없는 14일 무료 체험 승인 화면이 열립니다.',
    parentChildLabel: '자녀 계정',
    parentBuildsCount: (n: number) => `공개된 작품 ${n}개`,
    parentStartTrialBtn: '카드 없이 14일 무료 체험 시작',
    parentAfterTrial: (days: number, price: string, fine: string, later: string) =>
      `처음 ${days}일은 무료이고 카드도 필요 없습니다. 그 뒤에는 보호자께서 계속하기를 선택하실 때만 월 ${price}입니다${fine ? `(${fine})` : ''}.${later ? ` 첫 50명 자리가 먼저 차면 월 ${later}입니다.` : ''}`,
    parentDeclineBtn: '아니요, 진행하지 않겠습니다',
    parentNotMyChildBtn: '제 자녀의 계정이 아닙니다 (차단)',
    parentDeclinedDone: '요청을 거절했습니다. 어떤 결제나 체험도 시작되지 않았습니다.',
    parentTrialStartedTitle: '14일 무료 체험이 시작되었습니다!',
    parentTrialStartedBody:
      '카드 정보가 저장되지 않았으므로 체험이 끝나도 자동으로 결제되지 않습니다. 자녀의 창작 스튜디오가 지금 열렸으며, 원하실 때 아래에서 멤버십을 시작하실 수 있습니다.',
    // Success Page
    successEyebrow: '결제 완료',
    successChecking: '결제 상태를 확인하고 있습니다…',
    successConfirmedTitle: '가족 멤버십이 시작되었습니다!',
    successConfirmedSub:
      '결제가 확인되었습니다. 멤버십 관리에서 언제든지 해지하시거나 카드를 변경하실 수 있습니다.',
    successPendingTitle: '결제 확인을 기다리고 있습니다',
    successPendingSub: '확인에 몇 초가 걸릴 수 있습니다. 잠시 후 자동으로 다시 확인합니다.',
    successNoSessionTitle: '결제 정보를 찾을 수 없습니다',
    successNoSessionSub:
      '결제 완료 화면에서 이동되지 않았거나 결제 정보가 없습니다. 멤버십 관리에서 상태를 확인해 주세요.',
    successRetryBtn: '상태 다시 확인',
    // Billing Manage Page
    manageTitle: '멤버십 및 결제 관리',
    manageSub:
      '비밀번호 없이 결제 이메일로 받은 1회용 링크로 로그인해 체험 상태, 맞춤 도메인, 해지와 카드 변경을 관리하실 수 있습니다.',
    manageEmailLabel: '결제/보호자 이메일',
    manageSendLinkBtn: '1회용 로그인 링크 받기',
    manageLinkSent: (email: string) =>
      `${email} 주소로 멤버십 기록이 있다면 1회용 로그인 링크를 보냈습니다. 15분 안에 메일의 링크를 눌러 주세요.`,
    manageOpenPortalBtn: '해지 · 카드 변경',
    manageTrialNoCardNote: '카드가 등록되지 않아 따로 해지하지 않으셔도 체험 종료 시 자동으로 끝납니다.',
    manageNoSubs: '이 이메일로 등록된 가족 멤버십 내역이 없습니다.',
    manageDomainLink: '구매한 맞춤 도메인 관리',
    manageSignOut: '로그아웃',
    // Hagwon question and the "tell us your branch" page
    hagwonQuestion: '자녀가 트윈클 어학원에 다니고 있나요?',
    hagwonQuestionSelf: '트윈클 어학원에 다니고 계신가요?',
    hagwonYes: '네',
    hagwonNo: '아니요',
    branchLabel: '지점',
    branchPick: '지점을 선택해 주세요',
    branchesFailed: '지점 목록을 불러오지 못했습니다.',
    branchesRetry: '다시 시도',
    branchSend: '지점 알려 주기',
    branchWaitingTitle: '지점에 확인하고 있습니다',
    branchWaitingBody:
      '재원생은 트윈클닷컴을 무료로 이용합니다. 확인이 끝날 때까지 체험이나 결제는 시작되지 않습니다.',
    branchTitle: '다니는 지점을 알려 주세요',
    branchSub:
      '현재 트윈클 어학원에 다니는 학생은 무료입니다. 지점을 알려 주시면 저희가 확인해 드립니다.',
    branchSignInPrompt: '먼저 자녀의 트윈클닷컴 계정으로 로그인해 주세요.',
    branchConfirmed: (name: string) => `${name} · 재원생으로 확인되었습니다`,
    branchSaveFailed: '저장하지 못했습니다. 다시 시도해 주세요.',
    branchNoPaymentFooter: '재원생은 무료이며, 유료 결제로 자동 전환되지 않습니다.',
    footerSeller:
      '판매자: Stage5 Tools LLC · 대표 Jong Uk Lee · 30 N Gould St, Sheridan, WY 82801, USA · 문의 support@twinkle.network',
    footerLegal:
      '트윈클닷컴 가족 멤버십은 Stage5 Tools LLC가 판매하고 운영하는 AI 창작 소프트웨어입니다. 트윈클 어학원 및 아레나 시험 대비와는 법적·상업적으로 분리되어 있습니다. 만 19세 미만은 법정대리인 동의가 필요하며(민법 제5조), 유료 결제 후 7일 이내 청약철회가 가능합니다(미사용 시, 도메인 등록 실비 제외 · 전자상거래법 제17조). Lumine의 결과물은 AI 보조 소프트웨어로 생성됩니다(AI 기본법 안내).'
  },
  en: {
    brand: 'Twinkle Family Membership',
    brandSub: 'Family Membership',
    branchBrandSub: 'Twinkle Academy',
    navOffer: 'Membership',
    navPlans: 'Plans',
    navIncluded: 'What’s included',
    navFaq: 'Questions',
    navShowcase: 'What kids made',
    navManage: 'Manage membership',
    tierLabels: {
      founding_50: 'First 50 Children · Monthly',
      standard: 'Monthly',
      annual: 'Yearly'
    } as Record<string, string>,
    intervalLabels: {
      month: 'month',
      year: 'year'
    } as Record<string, string>,
    statusLabels: {
      awaiting_admin: 'Safety check',
      awaiting_parent: 'Awaiting parent',
      trial_active: 'Free trial active',
      trial_ended: 'Trial ended',
      checkout: 'Checkout open',
      active: 'Active',
      past_due: 'Payment needed',
      canceled: 'Canceled',
      declined: 'Declined',
      expired: 'Expired',
      refunded: 'Refunded'
    } as Record<string, string>,
    manageEyebrow: 'For parents',
    branchEyebrow: 'Free · No payment details',
    heroEyebrow: 'Twinkle Family Membership',
    heroTitleParts: [
      { text: 'A safe place where kids build ' },
      { text: 'real games', tone: 'blue' },
      { text: ' — and ' },
      { text: 'real friends', tone: 'green' },
      { text: ' play them.' }
    ] as { text: string; tone?: 'blue' | 'green' }[],
    heroSub:
      'Twinkle is a small, human-watched community where children make games and stories in English, then share them with friends who actually play, cheer, and give kind feedback. You see the growth every week.',
    trustNoCard: 'No card upfront',
    trustNoAutoCharge: 'Never auto-charges',
    trustPrivacy: 'Private kid chats stay private',
    heroCtaPrimary: 'Start 14-Day Free Trial',
    heroCtaPrimaryNote: '(No Card Needed)',
    heroCtaSubscribe: 'Start Membership',
    heroCtaManage: 'Already a member? Manage',
    peekTitle: 'What your family sees this week',
    peekSample: 'Example',
    peekBubble: '“The boss jump feels so good now!”',
    peekBubbleBy: '— a friend, after playing v14',
    peekPeers: 'peers played',
    peekPlay: 'Play it',
    peekNoteTitle: 'Weekly Note',
    peekNoteBy: 'Parent Home · example',
    peekNote:
      'Fourteen friends tested SkyDash this week. Your child listened, rebuilt the boss jump four times, and learned 9 new words along the way.',
    peekQuestionLabel: 'Dinner-Table Question',
    peekQuestion: '“Which boss twist were you most proud of?”',
    peekPentaTitle: 'Growth Pentagon',
    peekPentaSub: 'Strengths, not scores',
    pentaAxes: ['Building', 'Adapting', 'Thinking', 'Connecting', 'Self-aware'],
    academyWallEyebrow: 'Twinkle Academy',
    academyWallTitle: 'The Family Membership lives on twinkle.network.',
    academyWallBody:
      'Students enrolled at Twinkle Academy keep free access on twin-kle.com. Graduated and independent families can find the Twinkle Family Membership and its 14-day free trial on twinkle.network.',
    academyWallCta: 'See the membership on twinkle.network',
    academyWallBranchCta: 'Tell us your branch',
    grandfatheredNote:
      'Existing Twinkle accounts keep their free access. The Family Membership is entirely optional.',
    activePassBannerTitle: (status: string) =>
      status === 'trial_active'
        ? 'Your 14-day free trial is active'
        : status === 'active'
          ? 'Your Family Membership is active'
          : status === 'past_due'
            ? 'Your payment method needs attention'
            : 'Membership status',
    activePassTrialLeft: (days: number) =>
      `${days} ${days === 1 ? 'day' : 'days'} left in your free trial · No charge unless you subscribe.`,
    plansEyebrow: 'Membership',
    plansTitle: 'Two simple paths. One safe community.',
    plansSub:
      'Whether your child studies at Twinkle Academy today or joins from somewhere else in the world, they land in the same friendly town.',
    academyPlanTitle: 'Twinkle Academy Enrolled Families',
    academyPlanWho: 'For families with a child studying at the Academy now',
    academyPlanPrice: 'Included',
    academyPlanFree: 'Free with enrollment',
    academyPlanDesc:
      'Currently enrolled at Twinkle Academy? Your family’s Twinkle community and Parent Home are included — no separate subscription needed.',
    academyPlanCta: 'Tell us your branch',
    academyPlanFoot:
      'Tell us the branch and we’ll confirm it. Nothing to pay, no card needed.',
    memberPlanTitle: 'Twinkle Family Membership',
    memberPlanWho: 'For alumni & independent families',
    memberPlanDesc:
      'Keep your child’s peer community, creation studio, custom .app/.com domain, Parent Home, and Weekly Notes after graduation — or join from anywhere in the world.',
    billingMonthly: 'Monthly',
    billingYearly: 'Yearly',
    billingAria: 'Billing period',
    foundingTag: (n: number) => `First 50 children · ${n} left`,
    foundingKeep: (price: string, later: string) =>
      `Your price stays ${price} a month for as long as you stay.${later ? ` After the first 50 children, it’s ${later} a month for new members.` : ''}`,
    yearlySaveTag: (monthly: string, percent: number) => `Save ${percent}% vs the ${monthly} monthly plan`,
    memberPlanTrialLine: 'When the trial ends, you decide. We never charge automatically.',
    memberPlanArenaFoot: 'Arena exam prep is not part of this membership.',
    featureCommunity: 'Safe peer community',
    featureStudio: 'Creation studio',
    featureHome: 'Parent Home',
    featureNotes: 'Weekly Notes',
    featureDomain: 'Their own .app or .com domain',
    featureKeep: 'Everything they’ve made, kept',
    switchTitle: 'Moving between the Academy and membership is seamless.',
    switchBody:
      'Your child keeps the same account, friends, games, and domain. Only who pays changes.',
    byoFreeTag: '$0 Twinkle AI Energy',
    byoModeTag: '1-Click Connect · No terminal',
    byoTitle: 'Already pay for Claude, ChatGPT, Cursor, or Gemini?',
    byoBody:
      'Connect Claude, ChatGPT, Cursor, or VS Code in 1 click (zero terminal — works on iPad, Chromebook, and web) or build from your computer with lumine-cli. Build your own Lumine apps — or turn on optional read-only Study Context — using your own AI subscription.',
    byoCtaSetup: 'Connect your own AI',
    byoCtaManage: 'Manage connected AI apps',
    pillarsEyebrow: 'What’s included',
    pillarsTitle: 'What your child gets — and what you get to see.',
    pillarsSub:
      'No screen-time trade-offs to manage. Every hour here is spent making, reading, solving, or helping a friend.',
    pillarPlayTitle: 'Playable creations & real peers',
    pillarPlayBody:
      'Your child’s games get played by real kids — not bots, not strangers. Friends leave cheers and ideas, and your child ships the next version.',
    pillarNotesTitle: 'Weekly Notes',
    pillarNotesBody:
      'When there’s new progress, get a note about a published project or a puzzle your child solved, with a question you can ask at dinner.',
    pillarPrivacyYou: 'YOU SEE',
    pillarPrivacyPrivate: 'STAYS PRIVATE',
    pillarPrivacyTitle: 'A strict privacy wall',
    pillarPrivacyBody:
      'You see what your child makes and how they’re growing. Their private chats and diaries stay theirs.',
    pillarDomainTitle: 'Your child’s own .app domain',
    pillarDomainBody:
      'A real web address with your child’s name on their work — something they can share with grandparents and put on a future school application.',
    stewardTitle: 'Real people look after this town.',
    stewardLead: 'A small team of teachers and builders looks after Twinkle. ',
    stewardStrong: 'We read reports ourselves and remove anyone unkind',
    stewardTail:
      ' — which is why kids here feel safe enough to share half-finished work and ask for help.',
    faqEyebrow: 'Questions parents ask',
    faqTitle: 'Straight answers.',
    faqSub: 'Still unsure? Start the free trial — it costs nothing and needs no card.',
    faq: [
      {
        q: 'Will I be charged automatically when the trial ends?',
        a: 'No. The trial needs no card, so there is nothing to charge. When the 14 days are up, you decide whether to continue — and if you do nothing, nothing happens.'
      },
      {
        q: 'What can I see as a parent — and what stays private?',
        a: 'Parent Home shows what your child makes, how friends respond to it, the words and skills they’re picking up, and a note about recent progress. Their private chats and diaries are never shown to you or to anyone else. Our team only steps in when someone’s safety is at risk.'
      },
      {
        q: 'We’re switching between the Academy and membership. What happens?',
        a: 'Nothing your child would notice. While enrolled at Twinkle Academy, everything is included. After graduation — or if you leave for any reason — you can continue with the Twinkle Family Membership. Same account, same friends, same games, same domain.'
      },
      {
        q: 'How is it billed, and can I cancel anytime?',
        a: 'It’s billed monthly in US dollars, and each membership covers one child. Korean cards with overseas KRW conversion blocked work normally. You can cancel in a couple of taps from Manage, and everything your child has made stays saved. If you haven’t used it within 7 days of your first payment, you get a full refund (excluding the cost of a domain that has already been registered).'
      },
      {
        q: 'What does my child actually do on Twinkle?',
        a: 'They build games and stories, play what friends made, battle with English words, and work through algebra and logic puzzles. Everything happens in English, with real kids, so reading and writing come along naturally.'
      },
      {
        q: 'Is Arena exam prep included?',
        a: 'No. Arena exam prep is separate and isn’t part of the family membership.'
      }
    ] as PassFaqItem[],
    endTitle: 'See it with your own eyes this week.',
    endSub:
      'Fourteen days, no card, no automatic charge. Just your child, their friends, and the things they make.',
    endCta: 'Start Free Trial',
    endShowcase: 'See what kids made',
    footerPrivacy: 'Privacy',
    footerHelp: 'Help',
    footerCopy: `© ${COPYRIGHT_YEAR} Twinkle`,
    pricingDccBanner:
      'Billed in US dollars. Korean cards with overseas KRW conversion blocked approve normally; your card issuer’s usual overseas fee may apply.',
    plans: {
      founding_50: {
        badge: 'First 50 Children',
        name: 'First 50 Children · Monthly',
        period: '/ mo per child',
        domainNote: 'Custom domain included from month 2',
        cta: 'Start 14-Day Free Trial'
      },
      standard: {
        badge: 'Monthly',
        name: 'Monthly',
        period: '/ mo per child',
        domainNote: 'Custom domain included from month 2',
        cta: 'Start 14-Day Free Trial'
      },
      annual: {
        badge: 'Yearly',
        name: 'Yearly',
        period: '/ yr per child',
        domainNote: 'Custom .app / .com domain from day 1',
        cta: 'Start 14-Day Free Trial'
      }
    },
    foundingLeft: (n: number, cap: number) => `First 50 children: ${n} / ${cap} left`,
    foundingFull: 'First 50 children: full',
    arenaExclusionTitle: 'Arena exam prep is not included',
    arenaExclusionBody:
      'The Twinkle Family Membership is a software subscription: creation studio, Parent Home, Weekly Notes, and app hosting. Exam prep (Arena: IELTS/SAT/SSAT) and academy classes are not part of it, and Arena is never sold.',
    trialEyebrow: 'Get started',
    trialBoxTitle: 'Start your 14-day free trial — no card',
    trialBoxUnavailableTitle: 'Free trial',
    trialBoxParentLead:
      'Accounts under 19 (or without a verified age) need a parent’s approval under Korean Civil Act Art. 5. Enter a parent’s email and we’ll send the approval link right away.',
    trialBoxAdultLead:
      'This is a verified adult (19+) or teacher account. Confirm the notice below to start your 14-day free trial right away — no card needed.',
    trialBoxAlreadyActiveLead:
      'Your Family Membership trial or subscription is already active. You can start the membership below or check details in Manage.',
    trialBoxParentAlreadyActiveLead:
      'Your Family Membership trial or subscription is already active. A parent can review it in Manage.',
    trialBoxPriorUsedLead:
      'This account has already used its 14-day free trial. You can start the membership below.',
    trialBoxParentPriorUsedLead:
      'This account has already used its 14-day free trial. Enter a parent’s email to send a membership approval link.',
    trialBoxLoggedOutLead:
      'Sign in with your child’s account to send a parent approval link — or, if you already received one, open the link in that email to start.',
    checkoutCardTitle: 'Membership checkout',
    checkoutCardLead:
      'Ready to start without waiting, or switching from an active trial? Confirm the notices below to continue to secure checkout.',
    checkoutSelectedPlanLabel: (name: string, price: string, period: string) =>
      `Selected plan: ${name} · ${price} ${period}`,
    labelParentEmail: 'Parent / guardian email',
    labelSelfEmail: 'Billing & receipt email',
    placeholderParentEmail: 'parent@example.com',
    labelParentName: 'Parent name (optional)',
    placeholderParentName: 'e.g. Jiyeon Kim',
    consentCheckbox:
      '[Required] I have read Stage5 Tools LLC’s Terms, PIPA Cross-Border Privacy Notice (AWS, Stripe, OpenAI, Anthropic, Google, Porkbun), AI-assisted software notice, and provide guardian consent under Korean Civil Act Art. 5.',
    withdrawalCheckbox:
      '[Required] I acknowledge the 7-day full withdrawal/refund policy (Korean E-Commerce Act Art. 17) for unused initial paid subscriptions, immediate commencement of digital AI compute, and ICANN non-refundability once an included custom domain is registered.',
    btnSendParentLink: 'Send parent approval link',
    btnSendParentPaidLink: 'Send parent membership link',
    btnStartSelfTrial: 'Start 14-Day Free Trial (No Card)',
    btnSubscribeUsd: 'Continue to checkout',
    btnSending: 'Working…',
    parentLinkReady: 'Parent approval link sent!',
    parentPaidLinkReady: 'Parent membership link sent!',
    parentLinkSentBody: (emailMasked: string) =>
      `Ask your parent to open the approval link sent to ${emailMasked} to start the 14-day free trial.`,
    parentPaidLinkSentBody: (emailMasked: string) =>
      `Ask your parent to open the link sent to ${emailMasked} to choose and complete a plan.`,
    parentLinkPendingReviewBody:
      'Your request gets a quick safety check before the email link is sent.',
    stripePendingNotice:
      'Membership checkout opens soon. You can start the 14-day free trial right now — no card needed.',
    // Parent Consent View
    parentPageTitle: 'Parent consent & 14-day free trial',
    parentPageSub:
      'Try 14 days first with no card and no automatic charge — start the membership only if you want to keep going.',
    parentNoTokenTitle: 'Parent approval link needed',
    parentNoTokenBody:
      'Open the approval link from the email sent for your child to see their profile and start the 14-day free trial.',
    parentChildLabel: 'Child’s account',
    parentBuildsCount: (n: number) => `${n} published creations`,
    parentStartTrialBtn: 'Start 14-Day Free Trial (No Card)',
    parentAfterTrial: (days: number, price: string, fine: string, later: string) =>
      `Free for ${days} days, no card needed. After that it’s ${price} a month${fine ? ` (${fine})` : ''}, only if you choose to continue.${later ? ` If the first 50 places fill up before then, it’s ${later} a month.` : ''}`,
    parentDeclineBtn: 'No thanks',
    parentNotMyChildBtn: 'Not my child (block future requests)',
    parentDeclinedDone: 'Request declined. No trial or charge was started.',
    parentTrialStartedTitle: 'Your 14-day free trial has started!',
    parentTrialStartedBody:
      'No card was stored, so nothing will be charged when the trial ends. Your child’s creation studio is open now, and you can start the membership below whenever you’re ready.',
    // Success Page
    successEyebrow: 'Payment complete',
    successChecking: 'Checking your membership status…',
    successConfirmedTitle: 'Your Family Membership is active!',
    successConfirmedSub:
      'Your payment is confirmed. You can cancel or update your card anytime in Manage.',
    successPendingTitle: 'Waiting for payment confirmation',
    successPendingSub: 'This can take a few seconds. Checking again automatically…',
    successNoSessionTitle: 'No payment found',
    successNoSessionSub:
      'This page needs a completed checkout. Open Manage to check your membership status.',
    successRetryBtn: 'Check again',
    // Billing Manage Page
    manageTitle: 'Membership & billing',
    manageSub:
      'Sign in with a one-time link sent to your billing email — no password — to check your trial, custom domain, card, or cancel.',
    manageEmailLabel: 'Billing / parent email',
    manageSendLinkBtn: 'Email me a sign-in link',
    manageLinkSent: (email: string) =>
      `If ${email} has a membership on file, we sent a one-time sign-in link. It works for 15 minutes.`,
    manageOpenPortalBtn: 'Cancel or update card',
    manageTrialNoCardNote:
      'No card is on file, so the trial simply ends on its own — nothing to cancel.',
    manageNoSubs: 'No Family Membership found for this email.',
    manageDomainLink: 'Manage custom domains',
    manageSignOut: 'Sign out',
    // Hagwon question and the "tell us your branch" page
    hagwonQuestion: 'Does your child go to a Twinkle hagwon?',
    hagwonQuestionSelf: 'Do you go to a Twinkle hagwon?',
    hagwonYes: 'Yes',
    hagwonNo: 'No',
    branchLabel: 'Branch',
    branchPick: 'Pick a branch',
    branchesFailed: 'The branch list didn’t load.',
    branchesRetry: 'Try again',
    branchSend: 'Tell us your branch',
    branchWaitingTitle: 'We’re checking with the branch',
    branchWaitingBody:
      'Twinkle is free for hagwon students. No trial or payment starts while we check.',
    branchTitle: 'Tell us your branch',
    branchSub:
      'Twinkle is free for current Twinkle Academy students. Tell us which branch and we’ll confirm it.',
    branchSignInPrompt: 'Please sign in to your child’s Twinkle account first.',
    branchConfirmed: (name: string) => `${name} · Confirmed as a student`,
    branchSaveFailed: 'That didn’t save. Please try again.',
    branchNoPaymentFooter: 'Students stay free. This never turns into a paid plan.',
    footerSeller:
      'Seller: Stage5 Tools LLC · Rep: Jong Uk Lee · 30 N Gould St, Sheridan, WY 82801, USA · support@twinkle.network',
    footerLegal:
      'The Twinkle Family Membership is AI creator software sold and run by Stage5 Tools LLC. It is legally & commercially separate from Twinkle English Academy and Arena exam prep. Users under 19 require guardian consent (Korean Civil Act Art. 5). Full 7-day withdrawal refunds apply for unused subscriptions (excluding registered domain fees, per Korean E-Commerce Act Art. 17). Lumine outputs are AI-assisted software (MSIT AI disclosure).'
  }
} as const;
