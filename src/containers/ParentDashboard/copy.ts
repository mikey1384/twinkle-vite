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

export const PARENT_COPY = {
  ko: {
    brandTitle: 'Twinkle',
    brandSub: '학부모 홈',
    navApps: '만든 앱',
    navGrowth: '성장 리포트',
    navMembership: '멤버십',
    navSignOut: '로그아웃',
    privacyPill: '비공개 AI 대화·DM·일기 원문은 절대 공개되지 않습니다',
    signInEyebrow: 'Lumine for Parents · 학부모 홈',
    signInTitle: '쇼츠 대신 친구들과 함께 만들고 생각하는 시간 — 학부모 홈에서 직접 확인하세요',
    signInLead:
      '실제 또래 친구들이 플레이하고 응원하는 안전한 커뮤니티 안에서 아이가 만든 앱을 직접 해보고, 영어·수학 사고력 성장과 운영진의 주간 멘토 노트까지 한곳에서 볼 수 있어요. 사적인 대화와 일기는 100% 보호됩니다.',
    signInEmailLabel: '보호자 이메일',
    signInEmailPlaceholder: 'parent@example.com',
    signInSubmit: '로그인 링크 받기',
    signInSending: '전송 중...',
    signInSentTitle: '이메일을 확인해 주세요',
    signInSentHint: '링크는 30분간 1회 사용할 수 있어요. 메일이 보이지 않으면 스팸함을 확인해 주세요.',
    signInBack: '다른 이메일로 다시 받기',
    signInOfferCta: 'Lumine Builder Pass 알아보기',

    ownerBarTitle: '관리자 미리보기 · 자녀 지정 (Parent Mode)',
    ownerSearchPlaceholder: '아이디 또는 회원 ID 검색...',
    ownerSearchBtn: '검색',
    ownerLiveBadge: '라이브 테스트 (양방향 저장)',
    ownerSimBadge: '읽기 전용 안전 미리보기 (DB 변경 0건)',
    ownerSimBanner:
      '실제 회원 계정 미리보기 중입니다. 설정 변경·응원 보내기·읽음 표시는 화면에서만 시뮬레이션되며, 실제 회원 데이터나 알림은 단 한 건도 변경되지 않습니다. 비공개 대화·일기 차단 원칙도 동일하게 적용됩니다.',

    heroSubtitle: '의 2026 트윈클 창작·성장 스냅샷',
    planSectionLabel: '가족 멤버십',
    planIncludesTitle: '하나의 멤버십에 모두 포함',
    planManageBtn: '구독·결제 관리',
    planUpgradeBtn: '14일 무료 체험 시작',
    planAcademyLearnMoreBtn: '졸업 후 멤버십 안내',
    heroQuickApps: '공개 앱',
    heroQuickActive: '7일 활동',
    heroQuickWords: '마스터 단어',
    planAcademyOriginNote:
      '멤버십 변경 및 14일 무료 체험은 Stage5 공식 사이트(twinkle.network)에서 안전하게 진행됩니다.',
    planArenaExclusion:
      '가족 멤버십에는 또래 커뮤니티, 창작 스튜디오, 전용 도메인, 주간 멘토 노트가 포함돼요. 시험 대비용 Arena는 멤버십에 포함되지 않아요.',

    portfolioTitle: '친구들이 실제로 플레이하는 아이의 작품',
    portfolioSub: '혼자 쓰고 닫는 도구가 아니라, 또래 친구들이 직접 놀고 반응하는 진짜 작품들이에요. 지금 눌러서 함께 플레이해 보세요.',
    portfolioEmptyTitle: '아직 공개된 앱이 없어요',
    portfolioEmptyBody:
      '아이가 Lumine에서 첫 번째 앱을 공개하면 이곳에 바로 플레이 카드가 나타납니다.',
    portfolioPlayBtn: '아이 앱 바로 플레이',
    portfolioCheerBtn: '함께 플레이 · 응원',
    portfolioCustomDomain: '전용 도메인',
    portfolioUpdatesLabel: '최신 버전',
    portfolioPlayersLabel: '플레이한 친구',
    portfolioCheersLabel: '받은 응원',
    cheerPromptTitle: '따뜻한 한마디 남기기',
    cheerKindPlayed: '함께 플레이했어요',
    cheerKindApplause: '멋져요 박수',
    cheerKindProud: '응원 메모',
    cheerPlaceholder: '예: 보스 스테이지 아이디어가 정말 기발했어!',
    cheerSendBtn: '응원 보내기',
    cheerCancelBtn: '닫기',
    cheerSavedLive: '응원을 기록했어요!',
    cheerSavedSim: '미리보기 시뮬레이션 완료 (실제 회원 DB에는 저장되지 않았어요)',

    conciergeTitle: '이번 주 멘토 노트 & 저녁 식탁 질문',
    conciergeSub: '트윈클 운영진이 아이의 공개 작품과 꾸준한 활동을 보고 남기는 짧은 관찰 노트예요.',
    conciergeDinnerLabel: '오늘 저녁 식탁 대화 질문',
    conciergeMarkRead: '읽음 표시',
    conciergeReadDone: '읽음 완료',
    conciergeFallbackBadge: '공개 활동 기반 추천 질문',
    conciergeNoLiveNote:
      '이번 주 멘토 노트가 아직 올라오지 않았어요. 아래 질문으로 아이와 2분만 가볍게 이야기해 보세요.',

    fiveStatTitle: '아이가 키워가고 있는 5가지 힘',
    fiveStatSub: '점수나 등수가 아니라 아이가 스스로 키워가는 힘의 방향이에요. 한 분야를 깊게 파는 것도 멋집니다.',
    statLabels: {
      building: { name: '만들기 (Building)', desc: '아이디어를 실제 앱·작품으로 만들고 고쳐 나가는 힘' },
      adapting: { name: '도구 적응 (Adapting)', desc: 'AI와 새로운 도구를 스스로 탐색해 활용하는 힘' },
      thinking: { name: '깊이 생각하기 (Thinking)', desc: '어려운 퍼즐과 문제를 끝까지 풀어내는 사고력' },
      connecting: { name: '함께하기 (Connecting)', desc: '친구들과 나누고 피드백을 주고받는 소통력' },
      self_awareness: { name: '자기 관찰 (Self-awareness)', desc: '자신의 습관과 강점을 돌아보고 다음 목표를 정하는 힘' }
    },

    statLeadTag: '두드러짐',
    rhythmTitle: '최근 7일 활동 리듬',
    rhythmActiveDays: '최근 7일 중 활동',
    rhythmDaysUnit: '일',
    rhythm28dLabel: '최근 28일',
    rhythmBuildsLabel: '14일간 앱 업데이트',
    rhythmWordsLabel: '7일간 익힌 영단어',
    rhythmMilestonesLabel: '7일간 수학·문법 마일스톤',

    learningTitle: '아이가 꾸준히 탐구한 기록',
    learningSub: '성적 줄세우기가 아니라 호기심과 꾸준함의 기록이에요.',
    alzebraTitle: 'Alzebra (대수 퍼즐 RPG)',
    alzebraMetric: '마일스톤 달성',
    alzebraSub: '방정식 해결',
    wordBattleTitle: 'Word Battle (영단어 배틀)',
    wordBattleMetric: '누적 마스터 단어',
    wordBattleRecent: '최근 7일',
    grammarblesTitle: 'Grammarbles (영어 문법)',
    grammarblesMetric: '마스터한 문법 스킬',
    grammarblesSub: '퀘스트 클리어',
    mathLabTitle: 'Math Lab (사고력 수학)',
    mathLabMetric: '해결한 퍼즐',
    mathLabSub: '재도전 끝 성공',
    logicTitle: 'Nonogram & Arena 꾸준함',
    logicMetric: '노노그램 클리어',
    logicSub: 'Arena 완료 세션 (노력 기록)',

    controlsTitle: '학부모 설정 & 함께 참여하기',
    controlsSub: '건강한 기본값이 설정되어 있어요. 우리 가족 리듬에 맞게 편하게 조정하세요.',
    prefDigestLang: '주간 리포트 언어',
    prefWeeklyDigest: '주간 멘토 리포트 이메일 받기',
    prefCoPlay: '새 앱 공개 시 함께 플레이 알림',
    prefCheerBadge: '내 응원 메시지를 아이에게 표시',
    prefFocusAreas: '관심 성장 영역 (부드러운 추천 반영)',
    focusLabels: {
      building: '게임·앱 직접 만들기',
      math_puzzles: '수학·논리 퍼즐',
      vocab_grammar: '영어 독해·단어·문법',
      creative_music_writing: '음악·글쓰기 창작'
    },
    prefDailyGoal: '권장 하루 활동 목표',
    prefMinutesUnit: '분',
    prefQuietHours: '휴식 시간 (권장)',
    prefQuietNone: '설정 안 함',
    prefSaveBtn: '설정 저장',
    prefSaving: '저장 중...',
    prefSavedLive: '설정이 저장되었습니다.',
    prefSavedSim: '시뮬레이션 적용 완료 (실제 회원 DB는 변경되지 않았어요)',

    recentCheersTitle: '최근 보낸 응원',
    recentCheersEmpty: '위에서 아이가 만든 앱에 첫 번째 응원을 남겨 보세요!',

    privacyFooterTitle: '아이만의 사적인 공간은 그대로 지켜드려요',
    privacyFooterBody:
      'Zero·Ciel과의 1:1 대화, 친구들과의 비공개 DM, Daily Reflection 일기 원문은 학부모 홈에 절대 표시되지 않아요. 아이가 눈치 보지 않고 편하게 생각하고 성장할 수 있도록 공개 작품과 성장 기록만 보여드립니다.'
  },
  en: {
    brandTitle: 'Twinkle',
    brandSub: 'Parent Home',
    navApps: 'Apps',
    navGrowth: 'Growth',
    navMembership: 'Membership',
    navSignOut: 'Sign Out',
    privacyPill: 'Private AI chats, DMs & raw reflection diaries are never shown',
    signInEyebrow: 'Lumine for Parents · Parent Home',
    signInTitle: 'Real friends playing what your child builds — replacing mindless scrolling with real craft',
    signInLead:
      'Inside a safe, troll-free peer community, play the games and apps your child created, follow their English and math thinking, and read weekly mentor notes written by real stewards. Private chats and diaries stay 100% private.',
    signInEmailLabel: 'Parent Email',
    signInEmailPlaceholder: 'parent@example.com',
    signInSubmit: 'Email Sign-In Link',
    signInSending: 'Sending...',
    signInSentTitle: 'Check your inbox',
    signInSentHint: 'Your one-time link is valid for 30 minutes. Check spam if it does not arrive shortly.',
    signInBack: 'Use a different email',
    signInOfferCta: 'Explore Lumine Builder Pass',

    ownerBarTitle: 'Owner Admin Preview · Designate Child (Parent Mode)',
    ownerSearchPlaceholder: 'Search username or user ID...',
    ownerSearchBtn: 'Search',
    ownerLiveBadge: 'Live Test Account (Two-way writes)',
    ownerSimBadge: 'Read-Only Safe Preview (0 DB mutations)',
    ownerSimBanner:
      'Previewing a real member account. Saving preferences, cheering apps, and marking notes read are simulated locally with zero database mutations or member notifications. The hard privacy wall remains 100% enforced.',

    heroSubtitle: '’s 2026 Twinkle Creative & Growth Snapshot',
    planSectionLabel: 'Family Membership',
    planIncludesTitle: 'Included in one unified membership',
    planManageBtn: 'Manage Membership',
    planUpgradeBtn: 'Start 14-Day Free Trial',
    planAcademyLearnMoreBtn: 'Alumni Membership Info',
    heroQuickApps: 'Published Apps',
    heroQuickActive: 'Active (7d)',
    heroQuickWords: 'Words Mastered',
    planAcademyOriginNote:
      'Membership billing and 14-day zero-card trials run securely on Stage5 (twinkle.network).',
    planArenaExclusion:
      'The family membership covers the peer community, creation studio, custom domain, and weekly mentor notes. Arena test practice is not part of the membership.',

    portfolioTitle: 'Creations Played by Real Peers',
    portfolioSub: 'Unlike lonely tools kids close after 2 minutes, real friends play and cheer on these apps. Tap any app to play it together.',
    portfolioEmptyTitle: 'No published apps yet',
    portfolioEmptyBody:
      'As soon as your child publishes their first Lumine app, a playable card appears right here.',
    portfolioPlayBtn: 'Play My Child’s App',
    portfolioCheerBtn: 'Play Together / Cheer',
    portfolioCustomDomain: 'Custom Domain',
    portfolioUpdatesLabel: 'version',
    portfolioPlayersLabel: 'players',
    portfolioCheersLabel: 'cheers',
    cheerPromptTitle: 'Send a warm note',
    cheerKindPlayed: 'Played together',
    cheerKindApplause: 'Applause',
    cheerKindProud: 'Proud note',
    cheerPlaceholder: 'e.g., That boss level twist was so creative!',
    cheerSendBtn: 'Send Cheer',
    cheerCancelBtn: 'Close',
    cheerSavedLive: 'Cheer saved!',
    cheerSavedSim: 'Preview simulation only (0 changes written to member DB)',

    conciergeTitle: 'This week’s mentor note & dinner question',
    conciergeSub: 'Short weekly observations from our real team based only on your child’s public creations and steady habits.',
    conciergeDinnerLabel: 'Tonight’s Dinner-Table Question',
    conciergeMarkRead: 'Mark as read',
    conciergeReadDone: 'Read',
    conciergeFallbackBadge: 'Activity-based starter',
    conciergeNoLiveNote:
      'This week’s mentor note isn’t up yet. Here is an easy 2-minute conversation starter from recent activity:',

    fiveStatTitle: 'How your child is growing',
    fiveStatSub: 'No grades or rankings — just the shape of strengths your child chooses to build. Going deep in one area is great.',
    statLabels: {
      building: { name: 'Building', desc: 'Turning ideas into real apps and iterating on them' },
      adapting: { name: 'Adapting', desc: 'Picking up AI and new tools with confidence' },
      thinking: { name: 'Thinking', desc: 'Sticking with tough puzzles and reasoning problems' },
      connecting: { name: 'Connecting', desc: 'Sharing creations and welcoming peer feedback' },
      self_awareness: { name: 'Self-awareness', desc: 'Noticing own habits and choosing what to level next' }
    },

    statLeadTag: 'Leading',
    rhythmTitle: '7-Day Activity Rhythm',
    rhythmActiveDays: 'Active in last 7 days',
    rhythmDaysUnit: 'days',
    rhythm28dLabel: 'Last 28 days',
    rhythmBuildsLabel: 'App updates (14d)',
    rhythmWordsLabel: 'Words mastered (7d)',
    rhythmMilestonesLabel: 'Math & grammar (7d)',

    learningTitle: 'What your child has been exploring',
    learningSub: 'Curiosity and steady effort — never test scores or surveillance.',
    alzebraTitle: 'Alzebra (Algebra RPG)',
    alzebraMetric: 'Milestones earned',
    alzebraSub: 'Equations solved',
    wordBattleTitle: 'Word Battle (Vocabulary)',
    wordBattleMetric: 'Words mastered',
    wordBattleRecent: 'Last 7d',
    grammarblesTitle: 'Grammarbles (Grammar)',
    grammarblesMetric: 'Skills mastered',
    grammarblesSub: 'Quests cleared',
    mathLabTitle: 'Math Lab (Reasoning)',
    mathLabMetric: 'Puzzles solved',
    mathLabSub: 'Solved after retry',
    logicTitle: 'Nonogram & Arena Effort',
    logicMetric: 'Nonogram clears',
    logicSub: 'Arena completed sessions (effort)',

    controlsTitle: 'Parent Controls & Co-Play',
    controlsSub: 'Healthy defaults are active out of the box. Tune them anytime to fit your family.',
    prefDigestLang: 'Weekly Digest Language',
    prefWeeklyDigest: 'Receive weekly mentor digest email',
    prefCoPlay: 'Co-play reminder when a new app is published',
    prefCheerBadge: 'Show my encouragement notes to my child',
    prefFocusAreas: 'Gentle Focus Nudges',
    focusLabels: {
      building: 'Building Games & Apps',
      math_puzzles: 'Math & Logic Puzzles',
      vocab_grammar: 'Reading, Vocab & Grammar',
      creative_music_writing: 'Music & Writing'
    },
    prefDailyGoal: 'Healthy Daily Goal',
    prefMinutesUnit: 'min',
    prefQuietHours: 'Quiet Hours (optional)',
    prefQuietNone: 'Off',
    prefSaveBtn: 'Save Preferences',
    prefSaving: 'Saving...',
    prefSavedLive: 'Preferences saved.',
    prefSavedSim: 'Preview simulation applied (0 DB mutations on member account)',

    recentCheersTitle: 'Recent Parent Cheers',
    recentCheersEmpty: 'Tap "Play Together / Cheer" on any app above to send your first cheer!',

    privacyFooterTitle: 'Keeping your child’s private space private',
    privacyFooterBody:
      'Private 1:1 chats with Zero/Ciel, private peer DMs, and raw Daily Reflection diaries never appear in Parent Home. Kids keep a safe place to think honestly while parents see public creations and steady growth.'
  }
} as const;
