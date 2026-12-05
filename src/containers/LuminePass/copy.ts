// Copy & regulatory disclosures for Offense Piece A (Stage5 Tools LLC Lumine Builder Pass,
// Zero-Card 14-Day Free Trial, Parent Consent, Billing Management, and Academy Term Pass).
//
// Strict guardrails enforced across every string:
// - ZERO "5×" or misleading multiplier claims
// - Arena (exam prep) explicitly EXCLUDED from paid Lumine Builder Pass value proposition
// - Stage5 Tools LLC clearly named as sole merchant of record on twinkle.network / lumine.network
// - USD-only billing with Korean Won reference & 해외 원화결제 차단 (DCC) reassurance
// - Zero auto-charge on 14-day free trial (zero credit card collected)
// - Korean Civil Act Art. 5 (만 19세 미만 법정대리인 동의), PIPA Art. 28-8, E-Commerce Act Art. 17 (7일 청약철회), MSIT AI disclosure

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

export const PASS_COPY = {
  ko: {
    brand: 'Lumine',
    brandSub: 'Stage5 Tools LLC',
    navOffer: '빌더 패스 안내',
    navShowcase: '작품 구경',
    navManage: '구독·결제 관리',
    navTermPass: '어학원 학기 패스',
    tierLabels: {
      founding_50: 'Founding 50 월간',
      standard: 'Standard 월간',
      annual: 'Annual 연간'
    } as Record<string, string>,
    intervalLabels: {
      month: '월',
      year: '년'
    } as Record<string, string>,
    statusLabels: {
      awaiting_admin: '안전 검토 중',
      awaiting_parent: '보호자 승인 대기',
      trial_active: '무료 체험 중',
      trial_ended: '무료 체험 종료',
      checkout: '결제 진행 중',
      active: '구독 중',
      past_due: '결제 확인 필요',
      canceled: '해지됨',
      declined: '요청 거절됨',
      expired: '만료됨',
      refunded: '환불 완료'
    } as Record<string, string>,
    manageEyebrow: 'Stage5 Tools LLC · 부모님 전용 포털',
    termEyebrow: '100% 무료 · 결제·실명 정보 불필요',
    heroEyebrow: 'Stage5 Tools LLC · 카드 없는 14일 무료 체험',
    heroTitle: '아이가 직접 게임을 만들고, 부모님은 매주 성장을 플레이합니다.',
    heroSub:
      '신용카드 등록 없이 14일 무료 체험으로 시작하세요. 체험이 끝나도 자동으로 결제되지 않으며, 부모님이 직접 확인한 뒤 원하실 때만 USD 구독을 선택하실 수 있습니다.',
    heroBadgeNoCard: '카드 등록 없음 · 자동 결제 0원',
    heroBadgeDcc: '해외 USD 결제 (원화차단 카드 정상 결제)',
    heroBadgePrivacy: '아이의 사적인 AI 대화·일기 100% 비공개',
    heroCtaPrimary: '카드 없이 14일 무료 체험 시작',
    heroCtaSubscribe: 'USD 구독 선택하기',
    heroCtaManage: '이미 체험·구독 중이신가요? 결제 관리',
    academyWallEyebrow: '트윈클 어학원 포털 안내 (twin-kle.com)',
    academyWallTitle: '유료 결제는 독립 소프트웨어 도메인(twinkle.network)에서만 진행됩니다.',
    academyWallBody:
      '트윈클 어학원 재원생은 twin-kle.com에서 무료 학기 패스로 계속 이용하실 수 있습니다. 졸업생·외부 가정의 Stage5 Tools LLC Lumine 빌더 패스 안내와 14일 무료 체험은 별도 도메인에서 확인해 주세요.',
    academyWallCta: 'twinkle.network에서 빌더 패스 보기',
    academyWallTermCta: '재원생 무료 학기 패스 코드 입력',
    grandfatheredNote:
      '기존 트윈클닷컴 회원 계정은 무료 이용 혜택이 그대로 유지됩니다. 부모님 대시보드와 빌더 패스는 원하시는 가정에만 선택 적용됩니다.',
    activePassBannerTitle: (status: string) =>
      status === 'trial_active'
        ? '14일 무료 체험이 진행 중입니다'
        : status === 'active'
          ? 'Lumine 빌더 패스 구독 중'
          : status === 'past_due'
            ? '결제 수단 확인이 필요합니다'
            : '빌더 패스 상태',
    activePassTrialLeft: (days: number) =>
      `무료 체험 ${days}일 남음 · 종료 시 자동 결제되지 않습니다.`,
    valueEyebrow: '부모님이 빌더 패스를 선택하는 이유',
    valueTitle: '단순 AI 사용량이 아니라, 아이의 창작 여정을 함께 보는 창구입니다.',
    pillars: [
      {
        tag: '부모님 대시보드',
        title: '부모님 대시보드 & 플레이 가능한 작품집',
        body: '아이가 만든 실제 게임과 앱을 링크 하나로 바로 플레이하고, Building · Adapting · Thinking · Connecting · Self-awareness 5가지 성장 지표를 확인하세요.'
      },
      {
        tag: '주간 성장 노트',
        title: '주간 컨시어지 성장 노트',
        body: '단순 숫자 요약이 아니라, 이번 주 아이가 어떤 작품에서 몇 번이나 다듬고 친구들과 어떻게 상호작용했는지 관찰 기반 주간 노트로 전해 드립니다.'
      },
      {
        tag: '프라이버시 보호',
        title: '아이의 사적인 대화와 일기는 철저히 비공개',
        body: '부모님 대시보드는 공개 작품과 성장 신호만 보여줍니다. 아이의 Zero/Ciel 1:1 대화, 개인 메시지, 데일리 리플렉션 일기 원문은 절대 공개되지 않습니다.'
      },
      {
        tag: '맞춤 도메인',
        title: '나만의 .app / .com 웹 주소 1개 포함',
        body: '연간 플랜은 결제 첫날 즉시, 월간 플랜은 2개월차 갱신 시 나만의 도메인(연 약 $14 상당)을 추가 비용 없이 제공합니다. 첫날부터 *.lumine.app 주소도 무료입니다.'
      }
    ],
    pricingEyebrow: '투명한 USD 요금제 (부가세 포함)',
    pricingTitle: '14일 무료 체험 후, 마음에 들 때만 선택하세요.',
    pricingDccBanner:
      '해외 USD 결제 안내: Stage5 Tools LLC는 미국 법인으로서 모든 플랜을 USD로 청구합니다. 한국 카드의 해외 원화결제 차단(DCC 차단)이 켜져 있어도 정상 결제되며 불필요한 이중 환전(DCC)을 피할 수 있습니다 (카드사 해외 이용 수수료는 별도).',
    plans: {
      founding_50: {
        badge: '선착순 50가정 한정',
        name: 'Founding 50 월간',
        price: '$19',
        period: '/ 월',
        krw: '약 ₩26,000 · 환율에 따라 변동 · VAT 포함',
        domainNote: '2개월차 갱신 시 맞춤 도메인 포함',
        cta: 'Founding 50으로 14일 무료 체험'
      },
      standard: {
        badge: '표준 월간',
        name: 'Standard 월간',
        price: '$29',
        period: '/ 월',
        krw: '약 ₩39,000 · 환율에 따라 변동 · VAT 포함',
        domainNote: '2개월차 갱신 시 맞춤 도메인 포함',
        cta: 'Standard로 14일 무료 체험'
      },
      annual: {
        badge: 'Standard 대비 28% 절약 · 첫날 도메인',
        name: 'Annual 연간',
        price: '$249',
        period: '/ 년',
        krw: '월 $20.75 · 약 ₩340,000/년 · 환율에 따라 변동 · VAT 포함',
        domainNote: '결제 첫날 .app / .com 도메인 즉시 제공',
        cta: '연간 플랜으로 14일 무료 체험'
      }
    },
    foundingLeft: (n: number, cap: number) => `남은 Founding 자리: ${n} / ${cap}`,
    foundingFull: 'Founding 50 마감됨',
    batteryEyebrow: '실측 기반 AI 제작 배터리 안내',
    batteryTitle: '세 가지 유료 플랜 모두 동일한 넉넉한 제작 용량을 제공합니다.',
    batterySub:
      '과장된 배수 홍보 대신 실제 학생 제작 데이터를 바탕으로 설계했습니다. 월간 프론티어 한도에 도달해도 잠기지 않고 빠른 모드(Haiku 5.5 / GPT-6 Luna)로 매일 계속 만들 수 있습니다.',
    batteryHeaders: ['항목', '무료 외부 회원', 'Lumine 빌더 패스 (전 플랜 공통)'],
    batteryRows: [
      ['일일 기본 배터리', '$0.75 / 일 (750k)', '$2.50 / 일 (2.5M)'],
      ['일일 추가 충전 (1회)', '+$0.45 (일 최대 $1.20)', '+$1.00 부스트 (일 최대 $3.50)'],
      ['월간 프론티어·미디어 한도', '$5.00 / 월 소프트 페이스', '$10.00 / 월 통합 프론티어·미디어'],
      ['한도 도달 후 연속 제작', 'Haiku 5.5 / GPT-6 Luna 빠른 모드 ($0.08/일)', 'Haiku 5.5 / GPT-6 Luna 빠른 모드 ($0.08/일 · 잠금 없음)'],
      ['채팅 배터리 주고받기', '신규 미결제 외부 계정 발신 제한 (기존 회원 유지)', '고정 실단위 거래 + 제로섬 프론티어 한도 이전']
    ],
    arenaExclusionTitle: '교육청·학원법 준수 안내 (Arena 시험 대비 제외)',
    arenaExclusionBody:
      'Lumine 빌더 패스는 창작 소프트웨어, 부모님 대시보드, AI 스튜디오 연산 및 앱 호스팅을 제공하는 독립 소프트웨어 구독입니다. 입시·공인시험 대비(Arena: IELTS/SAT/SSAT 등)와 어학원 정규 숙제는 유료 구독 상품에 포함되지 않으며, Arena는 유료 판매 대상이 아닙니다.',
    trialBoxTitle: '신용카드 없이 14일 무료 체험 시작하기',
    trialBoxUnavailableTitle: '무료 체험 안내',
    trialBoxParentLead:
      '만 19세 미만(또는 연령 미확인) 계정은 대한민국 민법 제5조에 따라 법정대리인(부모님)의 승인이 필요합니다. 부모님 이메일을 입력하시면 한국어 승인 링크를 바로 보내 드립니다.',
    trialBoxAdultLead:
      '만 19세 이상 성인(또는 인증 교사) 계정으로 확인되었습니다. 아래 동의 후 신용카드 없이 14일 무료 체험을 바로 시작하실 수 있습니다.',
    trialBoxAlreadyActiveLead:
      '현재 Lumine 빌더 패스 체험 또는 구독이 활성화되어 있습니다. 아래에서 USD 구독을 선택하거나 결제 관리 페이지에서 상태를 확인하실 수 있습니다.',
    trialBoxParentAlreadyActiveLead:
      '현재 Lumine 빌더 패스 체험 또는 구독이 활성화되어 있습니다. 부모님 결제 관리 페이지에서 상태를 확인하거나 USD 구독을 관리할 수 있습니다.',
    trialBoxPriorUsedLead:
      '이 계정은 14일 무료 체험을 이미 이용했습니다. 아래에서 USD 구독 결제를 진행하실 수 있습니다.',
    trialBoxParentPriorUsedLead:
      '이 계정은 14일 무료 체험을 이미 이용했습니다. 부모님 이메일을 입력하시면 USD 구독 승인을 위한 한국어 링크를 보내 드립니다.',
    trialBoxLoggedOutLead:
      '이미 계정이 있다면 로그인 후 부모님 승인 링크를 보내거나, 부모님께서 받으신 승인 링크(/lumine-pass/parent)에서 바로 시작하실 수 있습니다.',
    checkoutCardTitle: 'USD 구독 결제 (Stage5 Tools LLC)',
    checkoutCardLead:
      '무료 체험 없이 바로 구독하거나 체험 중 USD 구독으로 전환하려면 아래 청약철회 안내를 확인한 뒤 진행해 주세요.',
    checkoutSelectedPlanLabel: (name: string, price: string, period: string) =>
      `선택한 플랜: ${name} · ${price} ${period} · Stage5 Tools LLC`,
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
    btnSendParentPaidLink: '부모님께 USD 구독 승인 링크 보내기',
    btnStartSelfTrial: '카드 없이 14일 무료 체험 시작',
    btnSubscribeUsd: 'USD Stripe 구독 결제 진행',
    btnSending: '처리 중…',
    parentLinkReady: '부모님 이메일로 무료 체험 승인 링크를 보냈습니다!',
    parentPaidLinkReady: '부모님 이메일로 USD 구독 승인 링크를 보냈습니다!',
    parentLinkSentBody: (emailMasked: string) =>
      `${emailMasked} 메일함에서 Stage5 Tools LLC 승인 링크를 열어 14일 무료 체험을 시작해 주세요.`,
    parentPaidLinkSentBody: (emailMasked: string) =>
      `${emailMasked} 메일함에서 Stage5 Tools LLC 승인 링크를 열어 USD 구독을 진행해 주세요.`,
    parentLinkPendingReviewBody:
      '안전 확인 후 부모님 이메일로 승인 링크가 발송됩니다.',
    stripePendingNotice:
      'USD 구독 결제는 곧 열립니다. 카드 없는 14일 무료 체험은 지금 바로 시작할 수 있습니다.',
    // Parent Consent View
    parentPageTitle: '보호자 동의 및 14일 무료 체험',
    parentPageSub:
      'Stage5 Tools LLC가 운영하는 Lumine 창작 스튜디오입니다. 카드 등록 없이 14일간 먼저 체험해 보신 뒤, 원하실 때만 구독을 시작하세요.',
    parentNoTokenTitle: '부모님 승인 링크 안내',
    parentNoTokenBody:
      '자녀가 보낸 이메일의 Stage5 Tools LLC 승인 링크로 접속하시면 자녀 계정 정보와 카드 없는 14일 무료 체험 승인 화면이 열립니다.',
    parentChildLabel: '자녀 계정',
    parentBuildsCount: (n: number) => `공개된 창작 작품 ${n}개`,
    parentStartTrialBtn: '신용카드 없이 14일 무료 체험 시작',
    parentDeclineBtn: '아니요, 진행하지 않겠습니다',
    parentNotMyChildBtn: '제 자녀의 계정이 아닙니다 (차단)',
    parentDeclinedDone: '요청을 거절했습니다. 어떤 결제나 체험도 시작되지 않았습니다.',
    parentTrialStartedTitle: '14일 무료 체험이 시작되었습니다!',
    parentTrialStartedBody:
      '카드 정보가 저장되지 않았으므로 체험 종료 후 자동으로 청구되지 않습니다. 지금 바로 자녀의 Lumine 스튜디오가 열렸으며, 원하실 때 아래에서 USD 구독을 시작하실 수 있습니다.',
    // Success Page
    successChecking: 'Stage5 서버에서 결제 확정 상태를 확인하고 있습니다…',
    successConfirmedTitle: 'Lumine 빌더 패스가 활성화되었습니다!',
    successConfirmedSub:
      'Stripe USD 결제가 서버에서 최종 확인되었습니다. 언제든 결제 관리 페이지에서 1클릭으로 해지하거나 카드를 변경하실 수 있습니다.',
    successPendingTitle: '결제 확인을 기다리고 있습니다',
    successPendingSub:
      'Stripe 웹훅 처리가 수 초 걸릴 수 있습니다. 잠시 후 자동으로 새로 확인합니다.',
    successNoSessionTitle: '결제 세션 정보를 찾을 수 없습니다',
    successNoSessionSub:
      'Stripe 결제 완료 페이지에서 이동되지 않았거나 세션 번호가 없습니다. 결제 관리 페이지에서 구독 상태를 확인해 주세요.',
    successRetryBtn: '상태 다시 확인',
    // Billing Manage Page
    manageTitle: '구독 및 결제 관리 (부모님 전용)',
    manageSub:
      '비밀번호 없이 결제 이메일 1회용 링크로 로그인해 무료 체험 상태, 포함 도메인 자격, 1클릭 해지 및 카드 변경을 진행할 수 있습니다.',
    manageEmailLabel: '결제/보호자 이메일',
    manageSendLinkBtn: '1회용 로그인 링크 받기',
    manageLinkSent: (email: string) =>
      `${email} 주소로 구독 기록이 있다면 1회용 로그인 링크를 발송했습니다. 메일함에서 15분 이내에 링크를 눌러주세요.`,
    manageOpenPortalBtn: '1클릭 해지 · 카드 변경 (Stripe)',
    manageTrialNoCardNote:
      '카드가 등록되지 않아 해지 절차 없이 체험 종료 시 자동으로 끝납니다.',
    manageNoSubs: '이 이메일로 등록된 Lumine 빌더 패스 내역이 없습니다.',
    manageDomainLink: '구매한 맞춤 도메인 관리',
    manageSignOut: '로그아웃',
    // Term Pass Page
    termTitle: '트윈클 어학원 재원생 무료\u00A0학기\u00A0패스',
    termSub:
      '현재 트윈클 어학원에 재원 중인 학생은 학기 코드를 입력해 100% 무료로 이용하실 수 있습니다. 결제 정보나 개인정보(실명·전화번호)를 전혀 요구하지 않습니다.',
    termSignInPrompt:
      '학기 패스 코드를 등록하려면 먼저 트윈클 학생 계정으로 로그인해 주세요.',
    termCodeLabel: '캠퍼스 학기 코드',
    termCodePlaceholder: '예: DAECHI-2027Q1',
    termSubmitBtn: '무료 학기 패스 등록하기',
    termActiveTitle: '재원생 무료 학기 패스 적용 중',
    termGrandfatheredTitle: '기존 트윈클닷컴 회원 무료 혜택 적용 중',
    termNoPaymentFooter:
      '트윈클 어학원 재원생 학기 패스는 0원 무료이며, 어떤 유료 결제나 자동 전환도 발생하지 않습니다.',
    footerSeller:
      '판매자: Stage5 Tools LLC · 대표 Jong Uk Lee · 30 N Gould St, Sheridan, WY 82801, USA · 문의 support@twinkle.network',
    footerLegal:
      'Lumine 빌더 패스는 Stage5 Tools LLC가 독립적으로 제공하는 AI 창작 소프트웨어 구독이며, 트윈클 어학원 및 Arena 시험 대비와는 법적·상업적으로 분리되어 있습니다. 만 19세 미만은 법정대리인 동의가 필요하며(민법 제5조), 유료 결제 후 7일 이내 청약철회가 가능합니다(미사용 시, 도메인 등록 실비 제외 · 전자상거래법 제17조). Lumine의 결과물은 AI 보조 소프트웨어로 생성됩니다(AI 기본법 안내).'
  },
  en: {
    brand: 'Lumine',
    brandSub: 'Stage5 Tools LLC',
    navOffer: 'Builder Pass',
    navShowcase: 'Showcase',
    navManage: 'Billing Manage',
    navTermPass: 'Academy Term Pass',
    tierLabels: {
      founding_50: 'Founding 50 Monthly',
      standard: 'Standard Monthly',
      annual: 'Annual Plan'
    } as Record<string, string>,
    intervalLabels: {
      month: 'month',
      year: 'year'
    } as Record<string, string>,
    statusLabels: {
      awaiting_admin: 'Pending Review',
      awaiting_parent: 'Awaiting Parent',
      trial_active: 'Free Trial Active',
      trial_ended: 'Trial Ended',
      checkout: 'Checkout Open',
      active: 'Active',
      past_due: 'Payment Needed',
      canceled: 'Canceled',
      declined: 'Declined',
      expired: 'Expired',
      refunded: 'Refunded'
    } as Record<string, string>,
    manageEyebrow: 'Stage5 Tools LLC · Parent Portal',
    termEyebrow: '100% Free · No Payment or Real-Name Info',
    heroEyebrow: 'Stage5 Tools LLC · 14-Day Zero-Card Free Trial',
    heroTitle: 'Kids build real games. Parents play their growth every week.',
    heroSub:
      'Start a 14-day free trial with zero credit card collected. Your trial never auto-charges — subscribe in USD only if you genuinely want to continue.',
    heroBadgeNoCard: 'No card upfront · Zero auto-charge',
    heroBadgeDcc: 'Billed in USD (Korean DCC-safe)',
    heroBadgePrivacy: 'Private AI chats & diaries stay 100% private',
    heroCtaPrimary: 'Start 14-Day Free Trial (No Card)',
    heroCtaSubscribe: 'Choose a USD Plan',
    heroCtaManage: 'Already subscribed? Manage billing',
    academyWallEyebrow: 'Twinkle Academy Portal (twin-kle.com)',
    academyWallTitle: 'Paid Stage5 subscriptions live exclusively on twinkle.network.',
    academyWallBody:
      'Currently enrolled Twinkle Academy students continue 100% free on twin-kle.com via a Quarterly Term Pass. Graduated alumni and external families can explore Stage5 Tools LLC’s Lumine Builder Pass on twinkle.network.',
    academyWallCta: 'Open Lumine Builder Pass on twinkle.network',
    academyWallTermCta: 'Enter Free Academy Term Pass Code',
    grandfatheredNote:
      'Existing pre-Dec-2026 Twinkle accounts remain grandfathered free and untouched. The Parent Dashboard and Builder Pass are strictly opt-in.',
    activePassBannerTitle: (status: string) =>
      status === 'trial_active'
        ? 'Your 14-day zero-card trial is active'
        : status === 'active'
          ? 'Lumine Builder Pass Active'
          : status === 'past_due'
            ? 'Payment method needs attention'
            : 'Builder Pass Status',
    activePassTrialLeft: (days: number) =>
      `${days} day(s) left in free trial · Zero automatic billing when it ends.`,
    valueEyebrow: 'Built for young creators & parents',
    valueTitle: 'More than AI compute — a joyful window into real creation.',
    pillars: [
      {
        tag: 'Parent Dashboard',
        title: 'Parent Dashboard & Playable Portfolio',
        body: 'Play the actual games and apps your child built in one tap, alongside their 5-stat growth portrait (Building, Adapting, Thinking, Connecting, Self-awareness).'
      },
      {
        tag: 'Weekly Concierge',
        title: 'Observant Weekly Concierge Notes',
        body: 'Receive genuine weekly studio highlights of what your child shipped, iterated on, and shared with peers — never generic automated filler.'
      },
      {
        tag: 'Strict Privacy Wall',
        title: 'Private Chats & Diaries Stay Private',
        body: 'Parents see published creations and high-level growth signals only. Private Zero/Ciel chats, peer DMs, and raw Daily Reflection text are never exposed.'
      },
      {
        tag: 'Custom Domain',
        title: '1 Custom .app or .com Domain Included',
        body: 'Unlocks Day 1 on Annual plans and at Month 2 renewal on Monthly plans (~$14/yr value, auto-renewed while subscribed). Free *.lumine.app hosting starts Day 1.'
      }
    ],
    pricingEyebrow: 'Transparent USD Pricing (VAT Inclusive)',
    pricingTitle: 'Try 14 days free. Subscribe only when you decide.',
    pricingDccBanner:
      'Billed in USD by Stage5 Tools LLC (US). Korean cards with 해외 원화결제 차단 enabled approve normally and avoid DCC double conversion; your card issuer’s standard overseas fee may apply.',
    plans: {
      founding_50: {
        badge: 'First 50 Families',
        name: 'Founding 50 Monthly',
        price: '$19',
        period: '/ mo',
        krw: 'Approx. ₩26,000 (varies with FX) · VAT incl.',
        domainNote: 'Custom domain included at Month 2 renewal',
        cta: 'Start 14-Day Trial (Founding $19)'
      },
      standard: {
        badge: 'Standard Monthly',
        name: 'Standard Monthly',
        price: '$29',
        period: '/ mo',
        krw: 'Approx. ₩39,000 (varies with FX) · VAT incl.',
        domainNote: 'Custom domain included at Month 2 renewal',
        cta: 'Start 14-Day Trial (Standard $29)'
      },
      annual: {
        badge: 'Save 28% vs Standard · Day-1 Domain',
        name: 'Annual Plan',
        price: '$249',
        period: '/ yr',
        krw: '$20.75/mo · Approx. ₩340,000/yr (varies with FX) · VAT incl.',
        domainNote: 'Custom .app / .com domain unlocked Day 1',
        cta: 'Start 14-Day Trial (Annual $249)'
      }
    },
    foundingLeft: (n: number, cap: number) => `Founding slots left: ${n} / ${cap}`,
    foundingFull: 'Founding 50 Sold Out',
    batteryEyebrow: 'Empirical AI Studio Battery & Continuity',
    batteryTitle: 'Identical generous studio capacity across all 3 paid plans.',
    batterySub:
      'Calibrated from real student usage data with zero misleading multipliers. Even after hitting the monthly Frontier+Media allowance, creators never face a lockout — they continue smoothly in Fast Mode (Haiku 5.5 / GPT-6 Luna).',
    batteryHeaders: ['Allowance', 'Free External', 'Lumine Builder Pass (All 3 Tiers)'],
    batteryRows: [
      ['Daily Base Battery', '$0.75 / day (750k)', '$2.50 / day (2.5M)'],
      ['Daily Recharge (1×)', '+$0.45 ($1.20/day max)', '+$1.00 burst ($3.50/day max)'],
      ['Monthly Frontier + Media Cap', '$5.00 / mo soft pace', '$10.00 / mo universal Frontier + Media'],
      ['Post-Cap Continuity', 'Haiku 5.5 / GPT-6 Luna fast mode ($0.08/day)', 'Haiku 5.5 / GPT-6 Luna fast mode ($0.08/day · no lockout)'],
      ['Chat Battery Trading', 'New unpaid external send fence (pre-Dec-2026 grandfathered)', 'Fixed real Energy units + zero-sum Frontier headroom transfer']
    ],
    arenaExclusionTitle: 'Independent Creator Software (Arena Exam Prep Excluded)',
    arenaExclusionBody:
      'Lumine Builder Pass sells creator software, Parent Dashboard & concierge highlights, AI studio compute, and app hosting under Stage5 Tools LLC. Curated exam prep (Arena: IELTS/SAT/SSAT) and academy tutoring are explicitly excluded from this paid offer.',
    trialBoxTitle: 'Start Your 14-Day Zero-Card Free Trial',
    trialBoxUnavailableTitle: 'Free Trial Status',
    trialBoxParentLead:
      'Under Korean Civil Act Art. 5, accounts under 19 (or without verified adult age) require parent/guardian approval. Enter a parent email to send the bilingual approval link.',
    trialBoxAdultLead:
      'Verified adult (19+) or teacher account. Confirm the consent notice below to start your 14-day zero-card free trial immediately.',
    trialBoxAlreadyActiveLead:
      'Your Lumine Builder Pass trial or subscription is already active. You can subscribe in USD below or check details in Billing Management.',
    trialBoxParentAlreadyActiveLead:
      'Your Lumine Builder Pass trial or subscription is already active. Ask your parent to open Billing Management to review status or manage the USD subscription.',
    trialBoxPriorUsedLead:
      'This account has already used its 14-day free trial. You can subscribe directly in USD below.',
    trialBoxParentPriorUsedLead:
      'This account has already used its 14-day free trial. Enter a parent email to send a bilingual link for USD subscription approval.',
    trialBoxLoggedOutLead:
      'Sign in to send a parent approval link, or open the approval link your child sent (/lumine-pass/parent).',
    checkoutCardTitle: 'USD Subscription Checkout (Stage5 Tools LLC)',
    checkoutCardLead:
      'Ready to subscribe without waiting, or upgrade from an active trial? Confirm the withdrawal notice below to continue to USD Stripe Checkout.',
    checkoutSelectedPlanLabel: (name: string, price: string, period: string) =>
      `Selected plan: ${name} · ${price} ${period} · Stage5 Tools LLC`,
    labelParentEmail: 'Parent / Guardian Email',
    labelSelfEmail: 'Billing & Receipt Email',
    placeholderParentEmail: 'parent@example.com',
    labelParentName: 'Parent Name (optional)',
    placeholderParentName: 'e.g. Jiyeon Kim',
    consentCheckbox:
      '[Required] I have read Stage5 Tools LLC’s Terms, PIPA Cross-Border Privacy Notice (AWS, Stripe, OpenAI, Anthropic, Google, Porkbun), AI-assisted software notice, and provide guardian consent under Korean Civil Act Art. 5.',
    withdrawalCheckbox:
      '[Required] I acknowledge the 7-day full withdrawal/refund policy (Korean E-Commerce Act Art. 17) for unused initial paid subscriptions, immediate commencement of digital AI compute, and ICANN non-refundability once an included custom domain is registered.',
    btnSendParentLink: 'Send Parent Approval Link',
    btnSendParentPaidLink: 'Send Parent USD Subscription Link',
    btnStartSelfTrial: 'Start 14-Day Free Trial (No Card)',
    btnSubscribeUsd: 'Continue to USD Stripe Checkout',
    btnSending: 'Working…',
    parentLinkReady: 'Parent approval link emailed!',
    parentPaidLinkReady: 'Parent USD subscription link emailed!',
    parentLinkSentBody: (emailMasked: string) =>
      `Ask your parent to open the Stage5 Tools LLC approval link sent to ${emailMasked} to start the 14-day zero-card free trial.`,
    parentPaidLinkSentBody: (emailMasked: string) =>
      `Ask your parent to open the Stage5 Tools LLC approval link sent to ${emailMasked} to choose and complete a USD plan.`,
    parentLinkPendingReviewBody:
      'Your request is pending a quick safety review before the email link is sent.',
    stripePendingNotice:
      'USD subscription checkout opens soon. You can start the 14-day zero-card free trial right now.',
    // Parent Consent View
    parentPageTitle: 'Parent Consent & 14-Day Free Trial',
    parentPageSub:
      'Independent creator studio operated by Stage5 Tools LLC. Try 14 days with zero credit card and zero auto-billing — subscribe only if you want to keep going.',
    parentNoTokenTitle: 'Parent Approval Link Required',
    parentNoTokenBody:
      'Please open the Stage5 Tools LLC approval link from the email sent for your child to review their creator profile and start the 14-day zero-card free trial.',
    parentChildLabel: 'Creator Account',
    parentBuildsCount: (n: number) => `${n} published creations`,
    parentStartTrialBtn: 'Start 14-Day Free Trial (No Card)',
    parentDeclineBtn: 'No thanks',
    parentNotMyChildBtn: 'Not my child (block future requests)',
    parentDeclinedDone: 'Request declined. No trial or charge was started.',
    parentTrialStartedTitle: '14-Day Zero-Card Trial Active!',
    parentTrialStartedBody:
      'No payment card was stored and nothing will auto-bill when the trial ends. Your child’s Lumine Studio is now unlocked, and you can subscribe in USD below whenever you’re ready.',
    // Success Page
    successChecking: 'Confirming subscription status with Stage5 server…',
    successConfirmedTitle: 'Lumine Builder Pass Is Active!',
    successConfirmedSub:
      'Your USD Stripe payment is confirmed by the server. You can cancel in 1 click or update your card anytime in Billing Management.',
    successPendingTitle: 'Waiting for payment confirmation',
    successPendingSub:
      'Stripe webhook confirmation may take a few seconds. Checking again automatically…',
    successNoSessionTitle: 'No Checkout Session Found',
    successNoSessionSub:
      'This page requires a Stripe checkout session ID. Open Billing Management to check your subscription status.',
    successRetryBtn: 'Check status again',
    // Billing Manage Page
    manageTitle: 'Billing & Subscription Management',
    manageSub:
      'Passwordless 1-time email sign-in for parents and payers to check trials, custom domain eligibility, update cards, or cancel in 1 click.',
    manageEmailLabel: 'Billing / Parent Email',
    manageSendLinkBtn: 'Email 1-Time Sign-In Link',
    manageLinkSent: (email: string) =>
      `If ${email} has a Lumine Builder Pass record, we emailed a 1-time sign-in link valid for 15 minutes.`,
    manageOpenPortalBtn: '1-Click Cancel / Update Card (Stripe)',
    manageTrialNoCardNote:
      'No card is on file, so the trial ends automatically with nothing to cancel.',
    manageNoSubs: 'No Lumine Builder Pass records found for this email.',
    manageDomainLink: 'Manage standalone custom domains',
    manageSignOut: 'Sign out',
    // Term Pass Page
    termTitle: 'Twinkle Academy Enrolled-Free Term Pass',
    termSub:
      'Currently enrolled Twinkle Academy students keep 100% complimentary access using their quarterly branch code. Zero payment details and zero personal data required.',
    termSignInPrompt:
      'Please sign in to your Twinkle student account first to activate a Term Pass code.',
    termCodeLabel: 'Quarterly Branch Code',
    termCodePlaceholder: 'e.g. DAECHI-2027Q1',
    termSubmitBtn: 'Activate Free Term Pass',
    termActiveTitle: 'Enrolled-Free Term Pass Active',
    termGrandfatheredTitle: 'Grandfathered Free Twinkle Access Active',
    termNoPaymentFooter:
      'Twinkle Academy Term Passes are 100% free and never convert into a paid subscription.',
    footerSeller:
      'Merchant of Record: Stage5 Tools LLC · Rep: Jong Uk Lee · 30 N Gould St, Sheridan, WY 82801, USA · support@twinkle.network',
    footerLegal:
      'Lumine Builder Pass is independent AI creator software operated by Stage5 Tools LLC and is legally & commercially separate from Twinkle English Academy and Arena exam prep. Users under 19 require guardian consent (Korean Civil Act Art. 5). Full 7-day withdrawal refunds apply for unused subscriptions (excluding registered domain fees, per Korean E-Commerce Act Art. 17). Lumine outputs are AI-assisted software (MSIT AI disclosure).'
  }
} as const;
