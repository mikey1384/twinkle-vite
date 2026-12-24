export type ParentLang = 'ko' | 'en';

export function detectParentLang(search: string): ParentLang {
  const params = new URLSearchParams(search || '');
  const raw = (params.get('lang') || '').trim().toLowerCase();
  if (raw === 'en') return 'en';
  if (raw === 'ko') return 'ko';
  try {
    const saved = window.localStorage.getItem('twinkle-guardian-lang');
    if (saved === 'en' || saved === 'ko') return saved;
  } catch {
    // ignore storage errors
  }
  if (typeof navigator !== 'undefined' && navigator.language) {
    return navigator.language.toLowerCase().startsWith('ko') ? 'ko' : 'en';
  }
  return 'ko';
}

// Parent-facing Korean is formal (합니다체) and always names the service
// 트윈클닷컴, never a bare 트윈클 (Mikey 11-29).
export const PARENT_COPY = {
  ko: {
    brandTitle: 'Twinkle',
    brandSub: '학부모 홈',
    navApps: '작품',
    navGrowth: '성장',
    navMembership: '멤버십',
    navSignOut: '로그아웃',
    navSectionsLabel: '학부모 홈 메뉴',
    langLabel: '언어',
    privacyPill: '비공개 AI 대화·DM·일기·초안은 공개되지 않습니다',

    addTitle: '자녀를 연결해 주세요',
    addAnotherTitle: '자녀 추가하기',
    addSteps: [
      '자녀가 트윈클닷컴 메뉴에서 “Connect a parent”를 눌러 코드를 만듭니다.',
      '그 코드를 여기에 입력합니다. 코드는 30분 동안 사용하실 수 있습니다.',
      '자녀가 자기 화면에서 확인하면 연결됩니다. 트윈클닷컴의 확인이 필요한 경우에는 하루 이틀 걸릴 수 있습니다.'
    ],
    addCodeLabel: '자녀가 만든 코드',
    addSubmit: '연결하기',
    addBusy: '확인 중...',
    addChildUnnamed: '연결 요청을 보냈습니다',
    addWaitingChild: '자녀의 화면에서 “Yes”를 눌러 달라고 말씀해 주세요.',
    addWaitingUs: '트윈클닷컴에서 확인하고 있습니다. 보통 하루 이틀 안에 연결됩니다.',
    addConnected: '연결되었습니다.',
    stopLink: '연결 끊기',
    stopRequest: '요청 취소',
    stopAsk: '연결을 끊으시겠습니까? 다시 연결하시려면 자녀의 새 코드가 필요합니다.',
    stopYes: '네, 끊겠습니다',
    stopNo: '유지하기',
    stopFailed: '처리하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    addWrong: '맞지 않는 코드입니다. 자녀에게 새 코드를 만들어 달라고 해 주세요.',
    addTooMany: '여러 번 틀렸습니다. 한 시간 뒤에 다시 시도해 주세요.',
    addTooManyChildren: '자녀는 5명까지 연결하실 수 있습니다. 더 필요하시면 저희에게 알려 주세요.',
    addFailed: '연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    addNoAccount: (email: string): string =>
      `14세 미만 자녀가 직접 가입해도 됩니다. 보호자 이메일로 ${email} 을 입력하면, 가입을 승인하실 때 자동으로 연결됩니다.`,
    makeOffer: '자녀에게 아직 계정이 없으신가요?',
    makeOpen: '자녀 계정 만들기',
    makeTitle: '자녀 계정 만들기',
    makeLead: '만드시면 바로 연결됩니다. 자녀는 여기에서 정하신 아이디와 비밀번호로 자기 기기에서 로그인합니다.',
    makeName: '자녀 이름 (성 제외)',
    makeUsername: '아이디',
    makeUsernameHint: '영문, 숫자, 밑줄(_)로 3~19자입니다. 다른 회원에게 보이므로 실명은 피해 주세요.',
    makeBorn: '태어난 해와 달',
    makeYear: '년',
    makeMonth: '월',
    makePassword: '비밀번호 (5자 이상)',
    makeConsent: '저는 이 자녀의 부모 또는 법정대리인이며, 자녀의 가입과 아래 정보의 수집·이용에 동의합니다.',
    makeCollect: '수집하는 정보: 자녀분의 이름, 정하신 아이디, 태어난 달, 트윈클닷컴 이용 기록입니다. 이메일 주소는 받지 않습니다.',
    makePrivacy: '개인정보 처리방침(영문)',
    makeSubmit: '계정 만들기',
    makeBusy: '만드는 중...',
    passShown: '비밀번호',
    makeCancel: '취소',
    makeDone: (username: string): string =>
      `${username} 계정을 만들었습니다. 자녀의 기기에서 www.twin-kle.com을 열고, 정하신 아이디와 비밀번호로 로그인해 주세요.`,
    makeErrors: {
      username_taken: '이미 사용 중인 아이디입니다. 다른 아이디를 정해 주세요.',
      bad_username: '사용할 수 없는 아이디입니다. 다른 아이디를 정해 주세요.',
      bad_password: '비밀번호는 5자 이상이어야 합니다.',
      bad_name: '자녀 이름을 입력해 주세요.',
      bad_birthday: '태어난 해와 달을 골라 주세요.',
      grown_up: '만 18세 이상은 직접 가입하실 수 있습니다.',
      no_email: '먼저 이메일을 확인해 주세요.',
      too_many_children: '자녀는 5명까지 연결하실 수 있습니다. 더 필요하시면 저희에게 알려 주세요.',
      too_many_tries: '오늘은 계정을 더 만들 수 없습니다. 내일 다시 시도해 주세요.'
    } as Record<string, string>,
    makeFailed: '계정을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.',
    passOpen: '새 비밀번호 정하기',
    passLabel: '새 비밀번호 (5자 이상)',
    passNote: '자녀는 모든 기기에서 로그아웃되고, 부모님이 비밀번호를 바꾸셨다는 안내를 받습니다.',
    passSubmit: '바꾸기',
    passDone: '비밀번호를 바꿨습니다. 자녀에게 새 비밀번호를 알려 주세요.',
    passTooMany: '오늘은 더 바꾸실 수 없습니다. 내일 다시 시도해 주세요.',
    passOwn: '이제 자녀가 직접 비밀번호를 관리합니다.',
    inviteOpen: '다른 보호자 초대하기',
    inviteLead: '다른 보호자께서 www.twin-kle.com에서 학부모로 가입하신 뒤, 이 코드를 입력하시면 됩니다.',
    inviteNote: '코드는 3일 동안 한 번만 사용할 수 있습니다. 함께 자녀를 돌보는 분께만 알려 주세요. 자녀에게도 안내됩니다.',
    inviteOther: '다른 보호자도 연결되어 있습니다.',
    inviteFull: '이미 보호자 두 분이 연결되어 있습니다.',
    grownUp: (username: string): string =>
      `${username} 님이 성인이 되어 연결이 자동으로 끝났습니다. 계정은 그대로 유지됩니다.`,

    cheersOnlyTitle: '자녀에게 보내는 응원',
    guideEyebrow: '트윈클 월드 · 창간호',
    guideTitle: '자녀가 트윈클닷컴에서 무엇을 하는지 알려 드립니다',
    guideLead:
      '트윈클닷컴을 쉽게 소개하는 잡지입니다. 자녀가 어떤 것을 배우고 만드는지, 집에서 어떻게 함께하실 수 있는지 담았습니다.',
    guideOpen: '잡지 읽기',
    guidePagesTitle: '먼저 읽어 보세요',
    guideTheirs: '자녀가 하고 있습니다',
    guidePage: (page: number): string => `${page}쪽`,

    signInEyebrow: 'Lumine for Parents · 학부모 홈',
    signInTitle:
      '쇼츠 대신 친구들과 함께 만들고 생각하는 시간을 학부모 홈에서 직접 확인하세요',
    signInLead:
      '실제 또래 친구들이 플레이하고 응원하는 안전한 커뮤니티 안에서 자녀가 만든 앱을 직접 플레이하고, 영어·수학 사고력의 성장과 주간 소식을 한곳에서 보실 수 있습니다. 사적인 대화와 일기는 철저히 보호됩니다.',
    signInEmailLabel: '보호자 이메일',
    signInEmailPlaceholder: 'parent@example.com',
    signInSubmit: '로그인 링크 받기',
    signInSending: '전송 중...',
    signInSentTitle: '이메일을 확인해 주세요',
    signInSentHint:
      '링크는 30분 동안 한 번 사용하실 수 있습니다. 메일이 보이지 않으면 스팸함을 확인해 주세요.',
    signInBack: '다른 이메일로 다시 받기',
    signInOfferCta: 'Lumine Builder Pass 알아보기',

    ownerBarTitle: '관리자 미리보기',
    ownerBarSub: '자녀 지정 (Parent Mode)',
    ownerPresetsLabel: '고정 테스트 계정',
    ownerSearchPlaceholder: '아이디 또는 회원 ID 검색',
    ownerSearchBtn: '검색',
    ownerLiveBadge: '라이브 테스트 · 양방향 저장',
    ownerSimBadge: '읽기 전용 미리보기 · DB 변경 0건',
    ownerResultLive: '라이브',
    ownerResultSim: '읽기 전용',
    ownerSimBanner:
      '실제 회원 계정을 미리보는 중입니다. 설정 저장과 읽음 표시는 화면에서만 시뮬레이션되고, 응원 보내기는 꺼져 있습니다. 실제 회원 데이터나 알림은 단 한 건도 변경되지 않으며, 비공개 대화·일기 차단 원칙도 동일하게 적용됩니다.',

    greetMorning: '좋은 아침입니다',
    greetAfternoon: '좋은 오후입니다',
    greetEvening: '좋은 저녁입니다',
    greetLate: '안녕하세요',
    heroTitlePre: '',
    heroTitlePost: '의 작품과 성장을 확인해 보세요',
    heroTitleEmptyPre: '',
    heroTitleEmptyPost: '의 성장을 함께 지켜봐 주세요',
    heroSubtitle: '의 트윈클닷컴 창작·성장 스냅샷',
    heroLead:
      '친구들이 실제로 플레이하는 작품, 안전한 또래 커뮤니티, 꾸준한 성장을 한눈에 보여 드립니다.',
    kidActiveToday: '최근 트윈클닷컴에서 활동했습니다',
    kidMemberSince: '가입일',
    heroQuickApps: '공개한 앱',
    heroQuickActive: '활동한 날 (7일)',
    heroQuickWords: '익힌 단어',
    trustManage: '관리',

    planSectionLabel: '가족 멤버십',
    planManageBtn: '멤버십 관리',
    planUpgradeBtn: '14일 무료 체험 시작',
    planAcademyLearnMoreBtn: '졸업 후 멤버십 안내',
    planPillActive: '이용 중',
    planPillTrial: '무료 체험 중',
    planPillDaysLeft: '일 남음',
    planPillDayLeft: '일 남음',
    planPillIncluded: '재원 기간 포함',
    planPillLegacy: '무상 제공',
    planPillFree: '무료 플랜',
    planNextBilling: '다음 결제일',
    planCancelAtEnd: '현재 기간이 끝나면 해지됩니다',
    planAcademyOriginNote:
      '멤버십 변경과 14일 무료 체험은 Stage5 공식 사이트(twinkle.network)에서 안전하게 진행됩니다.',
    planArenaExclusion:
      '가족 멤버십에는 또래 커뮤니티, 창작 스튜디오, 전용 도메인, 주간 소식이 포함됩니다. 시험 대비용 Arena는 멤버십에 포함되지 않습니다.',

    portfolioTitle: '친구들이 실제로 플레이하는 작품',
    portfolioSub:
      '또래 친구들이 직접 플레이하고 응원하는 작품입니다. 눌러서 함께 플레이해 보세요.',
    portfolioEmptyTitle: '아직 공개된 앱이 없습니다',
    portfolioEmptyBody:
      '자녀가 Lumine에서 첫 번째 앱을 공개하면 이곳에 바로 플레이 카드가 나타납니다.',
    portfolioPlayBtn: '자녀의 앱 플레이하기',
    portfolioCheerBtn: '함께 플레이 · 응원하기',
    portfolioCustomDomain: '전용 도메인',
    portfolioLumineApp: 'Lumine 앱',
    portfolioUpdatesLabel: '버전',
    portfolioPlayersLabel: '플레이한 친구',
    portfolioPlayerLabel: '플레이한 친구',
    portfolioCheersLabel: '받은 응원',
    portfolioCheerLabel: '받은 응원',
    portfolioPlayAria: '플레이하기',

    cheerDrawerPre: '',
    cheerDrawerPost: '의 작품을 응원해 주세요',
    cheerAppPicker: '응원할 앱',
    cheerTogetherTitle: '2분만 함께 플레이해 보세요',
    cheerTogetherBody: '나란히 열어 함께 플레이한 뒤 응원을 남겨 주세요.',
    cheerQuickLabel: '빠른 응원',
    cheerKindPlayed: '함께 플레이했어요',
    cheerKindApplause: '멋져요, 박수!',
    cheerKindProud: '정말 자랑스러워요',
    cheerPlaceholder: '직접 응원 메시지를 적어 주세요 (선택)',
    cheerNoteLabel: '응원 메시지',
    cheerSendBtn: '응원 보내기',
    cheerSending: '보내는 중...',
    cheerCancelBtn: '닫기',
    cheerSavedLive: '응원을 보냈습니다.',
    cheerSavedSim: '미리보기 시뮬레이션만 완료되었습니다 (실제 회원 DB에는 저장되지 않았습니다)',
    cheerSimDisabled:
      '읽기 전용 미리보기에서는 실제 회원에게 응원을 보낼 수 없습니다.',

    conciergeEyebrow: '이번 주 소식',
    conciergeDinnerLabel: '저녁 식탁 질문',
    conciergeMarkRead: '읽음으로 표시',
    conciergeReadDone: '읽음',
    conciergeUnread: '읽지 않음',
    conciergeCopy: '복사',
    conciergeCopied: '복사했습니다',
    conciergeSig: '트윈클닷컴 학부모 홈',
    conciergeEarlier: '지난 소식',
    conciergeFallbackBadge: '공개 활동 기반 추천 질문',
    conciergeNoLiveNote:
      '이번 주 소식이 아직 올라오지 않았습니다. 아래 질문으로 자녀와 2분만 가볍게 이야기해 보세요.',

    growthEyebrow: '성적도, 순위도 없습니다',
    fiveStatTitle: '자녀가 키워 가는 5가지 힘',
    fiveStatSub:
      '점수나 등수가 아니라 자녀가 스스로 키워 가는 힘의 모양입니다. 한 분야를 깊게 파고드는 것도 훌륭합니다.',
    growthCardTitle: '성장 오각형',
    growthHoverHint: '항목을 눌러 보세요',
    statLabels: {
      building: {
        name: '만들기',
        desc: '아이디어를 실제 앱과 작품으로 만들고 계속 다듬어 가는 힘'
      },
      adapting: {
        name: '도구 적응',
        desc: 'AI와 새로운 도구를 스스로 탐색하고 활용하는 힘'
      },
      thinking: {
        name: '깊이 생각하기',
        desc: '어려운 퍼즐과 문제를 끝까지 풀어내는 사고력'
      },
      connecting: {
        name: '함께하기',
        desc: '작품을 나누고 친구들의 피드백을 주고받는 소통력'
      },
      self_awareness: {
        name: '자기 관찰',
        desc: '자신의 습관과 강점을 돌아보고 다음 목표를 스스로 정하는 힘'
      }
    },
    statLeadTag: '두드러진 강점',
    rhythmTitle: '최근 7일 활동 리듬',
    rhythmDaysUnit: '일',
    rhythm28dLabel: '최근 28일 중 활동',
    rhythmBuildsLabel: '앱 업데이트 (14일)',
    rhythmWordsLabel: '익힌 단어 (7일)',
    rhythmMilestonesLabel: '수학·문법 (7일)',
    rhythmAppsLabel: '공개 앱',
    rhythmActive: '활동',
    rhythmRest: '쉼',

    learningTitle: '자녀가 꾸준히 탐구해 온 것',
    wordBattleName: 'Word Battle',
    wordBattleSmall: '영단어',
    wordBattleMetric: '누적 마스터 단어',
    wordBattleRecentSuffix: '최근 7일',
    wordBattleRecentLabel: '최근 익힌 단어',
    wordBattleEmpty: '새로 익힌 단어가 이곳에 표시됩니다.',
    alzebraName: 'Alzebra',
    alzebraSmall: '대수 퍼즐 RPG',
    alzebraMetric: '달성한 마일스톤',
    alzebraSub: '푼 방정식',
    grammarblesName: 'Grammarbles',
    grammarblesSmall: '영어 문법',
    grammarblesMetric: '마스터한 문법 스킬',
    grammarblesSub: '완료한 퀘스트',
    mathLabName: 'Math Lab',
    mathLabSmall: '사고력 수학',
    mathLabMetric: '해결한 퍼즐',
    mathLabSub: '재도전 끝에 해결',
    logicTitle: 'Nonogram & Arena 꾸준함',
    logicSmall: '논리 · 연습',
    logicMetric: '노노그램 클리어',
    logicSub: 'Arena 완료 세션 (노력 기록)',
    exploreNote:
      '막대는 활동별로 기울인 노력을 서로 비교해 보여 드립니다. 성적, 점수, 순위가 아닙니다.',

    controlsEyebrow: '학부모 홈',
    controlsTitle: '주간 소식과 응원',
    controlsSub: '새로운 활동이 있을 때만 이메일을 보내 드립니다. 언제든 수신을 중단할 수 있습니다.',
    prefDigestLang: '이메일 언어',
    prefDigestLangDesc: '학부모 홈 화면 언어와 별도로 선택하실 수 있습니다.',
    prefWeeklyDigest: '주간 소식 이메일 받기',
    prefCoPlay: '주간 이메일에 함께 플레이할 제안 포함',
    cheersMuted: '응원 받기 일시 중지',
    replyThanks: '고마워요!',
    replyPlay: '같이 플레이해요!',
    prefSaveBtn: '설정 저장',
    prefSaving: '저장 중...',
    prefSavedLive: '설정이 저장되었습니다.',
    prefSavedSim: '시뮬레이션만 적용되었습니다 (실제 회원 DB는 변경되지 않았습니다)',
    prefAllSaved: '모든 변경 사항이 저장되어 있습니다',
    prefDirty: '저장되지 않은 변경 사항이 있습니다',

    recentCheersTitle: '최근 보낸 응원',
    recentCheersSub: '응원은 해당 앱과 함께 기록됩니다.',
    recentCheersEmpty: '자녀가 만든 앱에 첫 번째 응원을 남겨 보세요.',
    recentCheersSend: '응원 보내기',

    privacyFooterTitle: '자녀만의 사적인 공간을 지켜 드립니다',
    privacyFooterBody:
      'Zero·Ciel과의 1:1 대화, 친구들과의 비공개 DM, Daily Reflection 일기 원문은 학부모 홈에 절대 표시되지 않습니다. 자녀가 눈치 보지 않고 솔직하게 생각하며 성장할 수 있도록, 공개된 작품과 성장 기록만 보여 드립니다.'
  },
  en: {
    brandTitle: 'Twinkle',
    brandSub: 'Parent Home',
    navApps: 'Apps',
    navGrowth: 'Growth',
    navMembership: 'Membership',
    navSignOut: 'Sign Out',
    navSectionsLabel: 'Parent Home sections',
    langLabel: 'Language',
    privacyPill: 'Private chats, diaries and drafts stay private',

    addTitle: 'Connect your child',
    addAnotherTitle: 'Add another child',
    addSteps: [
      'On Twinkle, your child opens the menu, picks “Connect a parent” and gets a code.',
      'Type that code here. It works for 30 minutes.',
      'Your child says yes on their own screen. Sometimes we need to check too, which can take a day or two.'
    ],
    addCodeLabel: 'Your child’s code',
    addSubmit: 'Connect',
    addBusy: 'Checking...',
    addChildUnnamed: 'Request sent',
    addWaitingChild: 'Ask your child to tap “Yes” on their screen.',
    addWaitingUs: 'We are checking this. It usually takes a day or two.',
    addConnected: 'Connected.',
    stopLink: 'Disconnect',
    stopRequest: 'Cancel request',
    stopAsk: 'Disconnect? You will need a new code from your child to connect again.',
    stopYes: 'Yes, disconnect',
    stopNo: 'Keep',
    stopFailed: 'That didn’t work. Please try again in a moment.',
    addWrong: 'That code doesn’t work. Ask your child to make a new one.',
    addTooMany: 'Too many wrong codes. Please try again in an hour.',
    addTooManyChildren: 'You can connect up to 5 children. Tell us if you need more.',
    addFailed: 'We couldn’t connect. Please try again in a moment.',
    addNoAccount: (email: string): string =>
      `A child under 14 can also sign up themselves. If they enter ${email} as their parent’s email, you are connected once you approve.`,
    makeOffer: 'No account yet?',
    makeOpen: 'Make your child’s account',
    makeTitle: 'Make your child’s account',
    makeLead: 'You are connected right away. Your child signs in on their own device with the username and password you choose here.',
    makeName: 'Your child’s first name',
    makeUsername: 'Username',
    makeUsernameHint: '3 to 19 letters, numbers or _. Other members see it, so please don’t use a real name.',
    makeBorn: 'Year and month of birth',
    makeYear: 'Year',
    makeMonth: 'Month',
    makePassword: 'Password (5 characters or more)',
    makeConsent: 'I am this child’s parent or legal guardian, and I agree to them joining and to the collection and use of the information below.',
    makeCollect: 'What we collect: your child’s first name, the username you choose, their birth month and their activity on Twinkle. No email address.',
    makePrivacy: 'Privacy policy',
    makeSubmit: 'Make the account',
    makeBusy: 'Making...',
    passShown: 'Password',
    makeCancel: 'Cancel',
    makeDone: (username: string): string =>
      `${username} is ready. On your child’s device, open www.twin-kle.com and sign in with the username and password you chose.`,
    makeErrors: {
      username_taken: 'That username is taken. Please choose another.',
      bad_username: 'That username can’t be used. Please choose another.',
      bad_password: 'The password needs 5 characters or more.',
      bad_name: 'Please enter your child’s first name.',
      bad_birthday: 'Please choose the year and month of birth.',
      grown_up: 'People 18 or older can sign up themselves.',
      no_email: 'Please confirm your email first.',
      too_many_children: 'You can connect up to 5 children. Tell us if you need more.',
      too_many_tries: 'No more accounts can be made today. Please try again tomorrow.'
    } as Record<string, string>,
    makeFailed: 'We couldn’t make the account. Please try again in a moment.',
    passOpen: 'Set a new password',
    passLabel: 'New password (5 characters or more)',
    passNote: 'Your child is signed out everywhere, and is told that you changed it.',
    passSubmit: 'Change it',
    passDone: 'Password changed. Please tell your child the new one.',
    passTooMany: 'No more changes today. Please try again tomorrow.',
    passOwn: 'Your child looks after their own password now.',
    inviteOpen: 'Invite the other parent',
    inviteLead: 'They sign up at www.twin-kle.com as a parent, then type this code on their parent page.',
    inviteNote: 'It works once, for 3 days. Share it only with someone who raises your child with you. Your child is told too.',
    inviteOther: 'Another parent is connected too.',
    inviteFull: 'Two parents are connected already.',
    grownUp: (username: string): string =>
      `${username} is an adult now, so your connection ended by itself. Their account stays as it is.`,

    cheersOnlyTitle: 'Cheers for your child',
    guideEyebrow: 'Twinkle World · Issue 1',
    guideTitle: 'See what your child does on Twinkle',
    guideLead:
      'A magazine that shows what children learn and make here, and how you can join in at home.',
    guideOpen: 'Read the magazine',
    guidePagesTitle: 'Start with these',
    guideTheirs: 'Your child does this',
    guidePage: (page: number): string => `Page ${page}`,

    signInEyebrow: 'Lumine for Parents · Parent Home',
    signInTitle:
      'Real friends playing what your child builds — replacing mindless scrolling with real craft',
    signInLead:
      'Inside a safe, troll-free peer community, play the games and apps your child created, follow their English and math thinking, and read weekly notes based on recent activity. Private chats and diaries stay private.',
    signInEmailLabel: 'Parent Email',
    signInEmailPlaceholder: 'parent@example.com',
    signInSubmit: 'Email Sign-In Link',
    signInSending: 'Sending...',
    signInSentTitle: 'Check your inbox',
    signInSentHint:
      'Your one-time link is valid for 30 minutes. Check spam if it does not arrive shortly.',
    signInBack: 'Use a different email',
    signInOfferCta: 'Explore Lumine Builder Pass',

    ownerBarTitle: 'Owner preview',
    ownerBarSub: 'Designate child (Parent Mode)',
    ownerPresetsLabel: 'Pinned test accounts',
    ownerSearchPlaceholder: 'Search username or user ID',
    ownerSearchBtn: 'Search',
    ownerLiveBadge: 'Live test · two-way writes',
    ownerSimBadge: 'Read-only preview · 0 DB writes',
    ownerResultLive: 'Live',
    ownerResultSim: 'Read-only',
    ownerSimBanner:
      'Previewing a real member account. Saving preferences and marking notes read are simulated on screen only, and sending cheers is turned off. Zero member data or notifications change, and the hard privacy wall stays fully enforced.',

    greetMorning: 'Good morning',
    greetAfternoon: 'Good afternoon',
    greetEvening: 'Good evening',
    greetLate: 'Hello',
    heroTitlePre: 'Look what ',
    heroTitlePost: ' has been building',
    heroTitleEmptyPre: 'Follow ',
    heroTitleEmptyPost: '’s growth',
    heroSubtitle: '’s Twinkle Creative & Growth Snapshot',
    heroLead:
      'Creations real friends actually play, a safe peer community, and steady growth — at a glance.',
    kidActiveToday: 'Recently active on Twinkle',
    kidMemberSince: 'Member since',
    heroQuickApps: 'Published Apps',
    heroQuickActive: 'Active (7d)',
    heroQuickWords: 'Words Mastered',
    trustManage: 'Manage',

    planSectionLabel: 'Family Membership',
    planManageBtn: 'Manage Membership',
    planUpgradeBtn: 'Start 14-Day Free Trial',
    planAcademyLearnMoreBtn: 'Alumni Membership Info',
    planPillActive: 'Active',
    planPillTrial: 'Free trial',
    planPillDaysLeft: ' days left',
    planPillDayLeft: ' day left',
    planPillIncluded: 'Included while enrolled',
    planPillLegacy: 'Complimentary',
    planPillFree: 'Free plan',
    planNextBilling: 'Next billing',
    planCancelAtEnd: 'Ends when the current period finishes',
    planAcademyOriginNote:
      'Membership billing and 14-day zero-card trials run securely on Stage5 (twinkle.network).',
    planArenaExclusion:
      'The family membership covers the peer community, creation studio, custom domain, and weekly notes. Arena test practice is not part of the membership.',

    portfolioTitle: 'Creations Played by Real Peers',
    portfolioSub:
      'Real friends play and cheer on these apps. Tap one to play it together.',
    portfolioEmptyTitle: 'No published apps yet',
    portfolioEmptyBody:
      'As soon as your child publishes their first Lumine app, a playable card appears right here.',
    portfolioPlayBtn: 'Play My Child’s App',
    portfolioCheerBtn: 'Play Together / Cheer',
    portfolioCustomDomain: 'Custom Domain',
    portfolioLumineApp: 'Lumine App',
    portfolioUpdatesLabel: 'Version',
    portfolioPlayersLabel: 'Players',
    portfolioPlayerLabel: 'Player',
    portfolioCheersLabel: 'Cheers',
    portfolioCheerLabel: 'Cheer',
    portfolioPlayAria: 'Play',

    cheerDrawerPre: 'Cheer on ',
    cheerDrawerPost: '’s work',
    cheerAppPicker: 'Which app',
    cheerTogetherTitle: 'Play together for 2 minutes',
    cheerTogetherBody: 'Open it side by side, then leave a cheer.',
    cheerQuickLabel: 'Quick cheers',
    cheerKindPlayed: 'We played together',
    cheerKindApplause: 'Applause!',
    cheerKindProud: 'So proud of you',
    cheerPlaceholder: 'Or write your own note (optional)…',
    cheerNoteLabel: 'Your note',
    cheerSendBtn: 'Send Cheer',
    cheerSending: 'Sending...',
    cheerCancelBtn: 'Close',
    cheerSavedLive: 'Cheer sent.',
    cheerSavedSim: 'Preview simulation only (0 changes written to member DB)',
    cheerSimDisabled:
      'Cheers can’t be sent to a real member from the read-only preview.',

    conciergeEyebrow: 'This week’s note',
    conciergeDinnerLabel: 'Dinner-Table Question',
    conciergeMarkRead: 'Mark as read',
    conciergeReadDone: 'Read',
    conciergeUnread: 'Unread',
    conciergeCopy: 'Copy',
    conciergeCopied: 'Copied',
    conciergeSig: 'Twinkle Parent Home',
    conciergeEarlier: 'Earlier notes',
    conciergeFallbackBadge: 'Activity-based starter',
    conciergeNoLiveNote:
      'This week’s note isn’t up yet. Here is an easy 2-minute conversation starter from recent activity:',

    growthEyebrow: 'No grades · No rankings',
    fiveStatTitle: 'How Your Child Is Growing',
    fiveStatSub:
      'Not a score — the shape of the strengths your child chooses to build. Going deep in one area is great.',
    growthCardTitle: 'Growth Pentagon',
    growthHoverHint: 'Tap or hover to explore',
    statLabels: {
      building: {
        name: 'Building',
        desc: 'Turning ideas into real apps and iterating on them'
      },
      adapting: {
        name: 'Adapting',
        desc: 'Picking up AI and new tools with confidence'
      },
      thinking: {
        name: 'Thinking',
        desc: 'Sticking with tough puzzles and reasoning problems'
      },
      connecting: {
        name: 'Connecting',
        desc: 'Sharing creations and welcoming peer feedback'
      },
      self_awareness: {
        name: 'Self-awareness',
        desc: 'Noticing own habits and choosing what to level next'
      }
    },
    statLeadTag: 'Leading',
    rhythmTitle: '7-Day Activity Rhythm',
    rhythmDaysUnit: 'days',
    rhythm28dLabel: 'Active in the last 28 days',
    rhythmBuildsLabel: 'Updates (14d)',
    rhythmWordsLabel: 'Words (7d)',
    rhythmMilestonesLabel: 'Math/Grammar (7d)',
    rhythmAppsLabel: 'Apps',
    rhythmActive: 'active',
    rhythmRest: 'rest',

    learningTitle: 'What Your Child Has Been Exploring',
    wordBattleName: 'Word Battle',
    wordBattleSmall: 'Vocabulary',
    wordBattleMetric: 'Words mastered',
    wordBattleRecentSuffix: 'in the last 7 days',
    wordBattleRecentLabel: 'Recently mastered',
    wordBattleEmpty: 'Newly mastered words will appear here.',
    alzebraName: 'Alzebra',
    alzebraSmall: 'Algebra RPG',
    alzebraMetric: 'Milestones earned',
    alzebraSub: 'Equations solved',
    grammarblesName: 'Grammarbles',
    grammarblesSmall: 'Grammar',
    grammarblesMetric: 'Skills mastered',
    grammarblesSub: 'Quests cleared',
    mathLabName: 'Math Lab',
    mathLabSmall: 'Reasoning',
    mathLabMetric: 'Puzzles solved',
    mathLabSub: 'Solved after retry',
    logicTitle: 'Nonogram & Arena Effort',
    logicSmall: 'Logic & practice',
    logicMetric: 'Nonogram clears',
    logicSub: 'Arena sessions completed (effort)',
    exploreNote:
      'Bars compare where effort went across these activities — not grades, scores, or rankings.',

    controlsEyebrow: 'Parent Home',
    controlsTitle: 'Weekly notes & cheers',
    controlsSub: 'We’ll only email you in weeks with something new to share. You can turn emails off anytime.',
    prefDigestLang: 'Email language',
    prefDigestLangDesc: 'This can be different from the language of Parent Home.',
    prefWeeklyDigest: 'Receive weekly notes by email',
    prefCoPlay: 'Include ideas for playing together in weekly emails',
    cheersMuted: 'Cheers paused',
    replyThanks: 'Thanks!',
    replyPlay: 'Let’s play together!',
    prefSaveBtn: 'Save Preferences',
    prefSaving: 'Saving...',
    prefSavedLive: 'Preferences saved.',
    prefSavedSim: 'Preview simulation applied (0 DB mutations on member account)',
    prefAllSaved: 'All changes saved',
    prefDirty: 'Unsaved changes',

    recentCheersTitle: 'Recent Parent Cheers',
    recentCheersSub: 'Your encouragement, attached to the app it’s about.',
    recentCheersEmpty: 'Send your first cheer on an app your child made.',
    recentCheersSend: 'Send a cheer',

    privacyFooterTitle: 'Keeping your child’s private space private',
    privacyFooterBody:
      'Private 1:1 chats with Zero/Ciel, private peer DMs, and raw Daily Reflection diaries never appear in Parent Home. Kids keep a safe place to think honestly while parents see public creations and steady growth.'
  }
} as const;

export type ParentCopy = (typeof PARENT_COPY)[ParentLang];
