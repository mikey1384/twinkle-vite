// 트윈클 사용 설명서 (/guide): every word on the page. Facts come from the feature
// guide Zero and Ciel use (twinkle-api helpers/ai/websiteAgent/featureGuide) and
// the parent guide, checked 2027-01-02. When a feature changes, change it here in
// the same release. Button names stay as they are on screen in English, because
// students see them in English.

export interface GuideFeature {
  id: string;
  name: string;
  what: string;
  open: string;
  steps: string[];
  learns?: string;
  link?: string;
  picture?: 'mathLab' | 'grammarbles' | 'typing';
}

export interface GuideChapter {
  id: string;
  title: string;
  intro?: string;
  features?: GuideFeature[];
  points?: { title: string; body: string }[];
}

export const GUIDE_CHAPTERS: GuideChapter[] = [
  {
    id: 'start',
    title: '처음 10분',
    intro:
      '처음이시면 이 네 가지만 해 보세요. 나머지는 필요할 때 찾아보시면 돼요.',
    points: [
      {
        title: '1. 로그인하기',
        body: '오른쪽 위(휴대폰은 첫 화면)의 Log in을 누르세요. 아이디나 비밀번호가 기억나지 않으면 로그인 창에서 바로 찾을 수 있어요.'
      },
      {
        title: '2. Zero나 Ciel과 둘러보기',
        body: '채팅에서 Zero나 Ciel을 열고 “Show me around Twinkle”을 누르세요. 화면을 하나씩 열어 짚어 줘요. 중간에 그만둬도 그 자리부터 이어서 볼 수 있어요.'
      },
      {
        title: '3. 메뉴 다섯 개 알기',
        body: 'Home(홈)은 모두의 글, Explore(둘러보기)는 읽을거리와 영상, Missions(미션)는 차근차근 배우는 과제, Chat(채팅)은 대화, Build(만들기)는 게임과 앱 만들기예요.'
      },
      {
        title: '4. 모르는 건 물어보기',
        body: 'Zero와 Ciel은 한국어로 물어도 대답해요. “단어 공부는 어디서 해?”처럼 물으면 그 화면을 열어 줘요.'
      }
    ]
  },
  {
    id: 'daily',
    title: '하루에 세 가지',
    intro:
      '매일 할 일은 세 가지뿐이에요. Home 맨 위 버튼으로 열고, 끝내면 ✓가 붙어요. 셋을 다 끝내면 그날의 보상을 받아요. 하루는 한국 시간 오전 9시에 새로 시작해요.',
    features: [
      {
        id: 'wordle',
        name: 'Wordle',
        what: '여섯 번 안에 영어 단어 하나를 맞혀요.',
        open: 'Home 맨 위 Wordle 버튼',
        steps: [
          '아는 단어를 아무거나 넣어 보세요.',
          '초록색은 글자와 자리가 모두 맞고, 노란색은 글자만 맞아요.',
          '초록색은 그대로 두고 노란색은 자리를 옮겨 다시 넣어요. 이 규칙을 끝까지 지키면 XP가 두 배예요.'
        ],
        learns: '철자, 어휘, 논리적으로 좁혀 가기'
      },
      {
        id: 'grammarbles',
        name: 'Grammarbles',
        what: '빈칸에 맞는 문법을 고르는 게임이에요. 모험 지도를 따라가는 Quest와 시간을 재는 Classic이 있어요.',
        open: 'Home 맨 위 Grammarbles 버튼',
        steps: [
          '처음이면 Quest를 고르세요. 속도보다 정확하게 푸는 게 중요해요.',
          '틀리면 이유를 읽고, 같은 문제를 뒤에서 다시 풀어요.',
          '문제가 이상하면 Challenge를 누르세요. AI가 다시 확인하고, 학생 말이 맞으면 문제를 고치고 코인을 줘요.'
        ],
        learns: '문법, 그리고 근거를 들어 되묻는 힘',
        link: '/grammarbles',
        picture: 'grammarbles'
      },
      {
        id: 'ai-story',
        name: 'AI Story',
        what: '짧은 영어 이야기를 읽거나 듣고 문제를 풀어요.',
        open: 'Home 맨 위 Arena 버튼 → Train → AI Story',
        steps: [
          '레벨을 고르세요. Lv1은 AR 1~2, Lv2는 AR 3~5, Lv3은 TOEFL Junior, Lv4는 TOEFL, Lv5는 SAT 수준이에요.',
          'Read(읽기)나 Listen(듣기)을 고르세요.',
          '모든 문제를 맞혀야 통과예요.'
        ],
        learns: '독해, 듣기, 문맥 속 어휘',
        link: '/arena?mode=train&tool=ai-story'
      }
    ]
  },
  {
    id: 'english',
    title: '영어와 시험',
    features: [
      {
        id: 'word-master',
        name: 'Word Master',
        what: '영어 단어를 찾아 뜻을 읽고, 아직 아무도 모으지 않은 단어를 모아요.',
        open: 'Chat 왼쪽 위 Word Master',
        steps: [
          '단어를 입력하면 뜻이 나와요.',
          '올해 아무도 모으지 않은 단어면 내 것으로 모을 수 있어요.',
          '잡은 단어 몬스터는 Den에서 겨뤄요.'
        ],
        learns: '어휘와 사전 찾는 습관',
        link: '/chat/vocabulary'
      },
      {
        id: 'reflection',
        name: 'Daily Reflection',
        what: '하루에 질문 하나를 받고 영어로 생각을 써요.',
        open: 'Home 맨 위 Today’s Q 버튼',
        steps: [
          '삶에 대한 질문은 Classic, 키우고 싶은 힘을 고르려면 Training이에요.',
          '지우기와 붙여넣기가 안 되고, 10초 동안 멈추면 제출돼요. 완벽한 글보다 끊지 않고 쓰는 연습이에요.',
          '부담스러우면 Free Page에서 점수 없이 쓰거나 그려도 돼요.'
        ],
        learns: '자기 생각을 영어로 이어 쓰기',
        link: '/daily-reflection'
      },
      {
        id: 'arena',
        name: 'Arena',
        what: '수능, 내신, TOEFL, TOEIC, SAT 같은 시험을 실제 형식과 시간 그대로 풀어요.',
        open: 'Home 맨 위 Arena 버튼',
        steps: [
          '시험과 길이(Short, Medium, Full)를 고르세요.',
          '빨간 시작 버튼을 눌러야 시간이 가요.',
          '끝나면 틀린 문제의 풀이를 한 단계씩 볼 수 있고, 틀린 것만 다시 풀 수 있어요.'
        ],
        learns: '시험 형식에 익숙해지기, 오답 정리',
        link: '/arena'
      },
      {
        id: 'typing',
        name: 'Arcade Typing',
        what: '우주선을 움직이며 영어 타자를 연습해요.',
        open: 'Arcade Typing 앱',
        steps: ['정확하게 칠수록 점수와 별이 올라가요.'],
        learns: '자판을 보지 않고 정확하게 치기',
        link: '/app/333',
        picture: 'typing'
      },
      {
        id: 'videos',
        name: '수업 영상',
        what: '선생님이 올린 영상과 재생목록이 모여 있어요.',
        open: 'Explore → Videos',
        steps: [
          '별이 붙은 영상은 보는 동안 XP를 받아요.',
          '재생목록 주소를 복사해 보내면 바로 그 목록이 열려요.'
        ],
        link: '/videos'
      },
      {
        id: 'novel-notes',
        name: 'Novel Notes',
        what: '수업에서 읽는 책을 선생님이 영상으로 설명해 줘요. 책마다 모여 있어요.',
        open: 'Novel Notes 재생목록',
        steps: [
          '책 제목으로 찾거나 세션을 골라 보세요.',
          '공유를 누르면 그 책만 열리는 주소를 학부모님께 보낼 수 있어요.'
        ],
        link: '/playlists/2492'
      }
    ]
  },
  {
    id: 'think',
    title: '수학과 생각하기',
    features: [
      {
        id: 'math-lab',
        name: 'Math Lab',
        what: '초1부터 고3까지, 학년마다 생각하는 수학 퍼즐이 있어요. 배운 내용만 써요.',
        open: 'Math Lab 앱',
        steps: [
          '학년을 고르고 퍼즐을 하나 여세요.',
          '막히면 힌트를 보세요.',
          '첫 답을 내면, 맞든 틀리든 직접 움직여 보는 풀이가 열려요.'
        ],
        learns: '공식보다 먼저 생각하는 습관',
        link: '/app/2460',
        picture: 'mathLab'
      },
      {
        id: 'alzebra',
        name: 'Alzebra',
        what: '방정식을 풀어 마법을 쓰는 모험 게임이에요.',
        open: 'Alzebra 앱',
        steps: ['섬을 걸어 다니며 퍼즐을 풀고 수호자를 만나요.'],
        learns: '식의 양쪽을 같게 지키는 감각',
        link: '/app/2813'
      },
      {
        id: 'chess',
        name: '체스 퍼즐',
        what: '1레벨부터 차근차근 올라가는 체스 문제예요.',
        open: 'Home 맨 위 체스 버튼 → Play Chess Puzzles',
        steps: ['열 번 연속으로 이기면 승급전이 열려요.'],
        learns: '몇 수 앞을 읽기, 침착하게 판단하기'
      }
    ]
  },
  {
    id: 'make',
    title: '만들기',
    intro: '트윈클의 게임 대부분은 학생이 직접 만든 작품이에요.',
    features: [
      {
        id: 'build',
        name: 'Build와 Lumine',
        what: '만들고 싶은 게임이나 앱을 말로 설명하면, AI인 Lumine이 만들어 줘요.',
        open: 'Build 메뉴',
        steps: [
          '“고양이가 생선을 피하는 게임”처럼 만들고 싶은 것을 적어요. 한국어도 돼요.',
          '직접 해 보고 고칠 점을 말해요. 이걸 반복하는 게 공부예요.',
          'Publish를 누르면 다른 회원들이 할 수 있어요.'
        ],
        learns: 'AI에게 정확히 설명하기, 시험해 보고 고치기, 함께 만들기',
        link: '/build'
      },
      {
        id: 'book-maker',
        name: 'Book Maker',
        what: '학생이 쓴 글을 책으로 엮어요.',
        open: 'Book Maker 앱',
        steps: ['글을 모아 책으로 만들고 다른 회원과 나눠요.'],
        learns: '읽는 사람이 있는 글쓰기',
        link: '/app/884'
      },
      {
        id: 'missions',
        name: 'Missions',
        what: '컴퓨터 기초와 트윈클 사용법을 순서대로 익히는 과제예요.',
        open: 'Missions 메뉴',
        steps: [
          '컴퓨터가 처음이면 Computer Basics부터, 트윈클이 처음이면 Explore Twinkle부터 하세요.'
        ],
        link: '/missions'
      }
    ]
  },
  {
    id: 'together',
    title: '함께하기',
    features: [
      {
        id: 'home',
        name: '글과 댓글',
        what: '글을 올리고 서로 답해요.',
        open: 'Home → Post Something',
        steps: [
          '질문이나 이야기를 올려요.',
          '읽은 글에 댓글을 달아요.',
          '좋은 글은 이유를 적어 추천할 수 있어요.'
        ],
        learns: '진짜 독자에게 영어로 말하기',
        link: '/'
      },
      {
        id: 'chat',
        name: 'Chat',
        what: '일대일이나 그룹으로 이야기해요.',
        open: 'Chat 메뉴',
        steps: [
          '+ new group으로 반 채팅방을 만들 수 있어요.',
          '불편한 사람은 차단하고, 문제가 있는 메시지는 신고하세요.'
        ],
        link: '/chat'
      },
      {
        id: 'zero-ciel',
        name: 'Zero와 Ciel',
        what: '무엇이든 물어볼 수 있는 AI 친구예요. 글로도, 통화로도 이야기해요.',
        open: 'Home의 Zero·Ciel 버튼, 글마다 있는 Ask 버튼',
        steps: [
          '글이나 문제 옆의 Ask를 누르면 그 내용을 함께 봐요.',
          '트윈클의 게임과 퍼즐에서는 답 대신 힌트를 먼저 줘요.'
        ]
      }
    ]
  },
  {
    id: 'games',
    title: '게임이 너무 많은 것 아닌가요?',
    intro:
      '많아 보이는 게 당연해요. 그런데 대부분은 공부를 게임처럼 만든 것이거나, 학생이 만든 작품이에요. 솔직하게 나눠 볼게요.',
    points: [
      {
        title: '공부가 중심인 것',
        body: 'Grammarbles, AI Story, Word Master, Wordle, Math Lab, Arena, Daily Reflection, Arcade Typing. 문제를 풀거나 글을 써야 앞으로 나가요.'
      },
      {
        title: '만드는 것이 공부인 것',
        body: '학생들이 Build로 만든 게임이에요. 하는 시간보다 만드는 시간에 더 많이 배워요. 아이가 만든 게임이 있는지 한번 물어봐 주세요.'
      },
      {
        title: '재미가 중심인 것',
        body: 'Dark Citadel 같은 액션 게임은 일반 게임에 가까워요. 시간을 정해 두시는 게 좋아요.'
      },
      {
        title: '집에서 정하기 좋은 약속',
        body: '“하루 세 가지를 먼저 끝내고 나머지는 자유롭게.” 하루 세 가지는 Home 맨 위에 모여 있어서 다 했는지 바로 보여요.'
      }
    ]
  },
  {
    id: 'words',
    title: 'XP, 코인, AP, AI 카드가 뭔가요?',
    intro: '아래 네 가지는 모두 활동해서 얻는 것이고, 돈으로 살 수 없어요.',
    points: [
      {
        title: 'XP',
        body: '얼마나 열심히 했는지 보여 주는 점수예요. 쓰면 없어지는 돈이 아니라 계속 쌓여요.'
      },
      {
        title: '코인',
        body: '트윈클 안에서 쓰는 돈이에요. AI 배터리를 충전하거나 카드를 사고팔 때 써요.'
      },
      {
        title: 'AP',
        body: '업적을 이루면 받는 점수예요. 많이 모으면 레벨이 오르고 할 수 있는 일이 늘어요.'
      },
      {
        title: '카르마(KP)',
        body: '다른 회원에게 도움이 되면 쌓여요. 설정의 여러 기능을 여는 데 필요하고, 열어도 줄지 않아요.'
      },
      {
        title: 'AI 카드',
        body: 'AI가 그린 수집 카드예요. 어떤 카드가 나올지는 운이에요. 공부보다는 모으는 재미예요.'
      },
      {
        title: 'AI 배터리',
        body: 'Zero, Ciel, Lumine을 쓸 수 있는 하루 사용량이에요. 매일 오전 9시에 다시 채워져요.'
      }
    ]
  },
  {
    id: 'safety',
    title: '아이들을 어떻게 지키나요?',
    intro: '실제로 하고 있는 일만 적었어요. 아직 못 하는 일도 함께 적었어요.',
    points: [
      {
        title: '가입',
        body: '트윈클 학생이 아닌 만 14세 미만 아이는 보호자가 동의해야 계정이 생겨요.'
      },
      {
        title: '모르는 사람의 메시지',
        body: '학원 밖에서 가입한 회원은, 상대가 친구로 추가하거나 먼저 말을 걸어야 메시지를 보낼 수 있어요.'
      },
      {
        title: '차단과 신고',
        body: '누구나 상대를 조용히 차단할 수 있어요. 채팅 메시지를 신고하면 운영자 Mikey에게 바로 알려져요.'
      },
      {
        title: '매일 살펴보기',
        body: '공개된 글과 AI의 답변을 하루에 한 번 점검하고, 걱정되는 내용은 Mikey가 직접 봐요.'
      },
      {
        title: '보호자에게 보이지 않는 것',
        body: 'Zero·Ciel과 나눈 대화, 일기, 공개하지 않은 작품은 보호자에게 보여 드리지 않아요.'
      },
      {
        title: '아직 못 하는 일',
        body: '채팅을 보내는 순간 자동으로 걸러 내는 기능은 없어요. 점검과 신고는 글이 올라온 뒤에 이루어져요.'
      }
    ]
  },
  {
    id: 'teachers',
    title: '선생님께',
    intro: '수업과 상담에 바로 쓸 수 있는 것들이에요.',
    points: [
      {
        title: '학생 글 찾기',
        body: '검색창에 학생 이름이나 제목 일부를 넣으세요. 글, 영상, 작품을 한 번에 찾아요.'
      },
      {
        title: '영상 보내기',
        body: 'Explore → Videos에서 재생목록을 열고 주소를 복사해 학부모님께 보내세요.'
      },
      {
        title: '반 채팅방',
        body: 'Chat에서 + new group을 누르고 학생을 초대하세요. 한 번에 50명까지 부를 수 있어요.'
      },
      {
        title: '우리 반 복습 게임',
        body: 'Build에서 “이 단어 20개로 퀴즈 게임 만들어 줘”라고 적어 보세요. 완성되면 링크로 나눌 수 있어요.'
      },
      {
        title: '화면을 한국어로',
        body: '오른쪽 위 계정 메뉴(휴대폰은 메뉴)에서 한국어와 English를 바꿀 수 있어요. 학생 화면은 그대로 영어예요.'
      }
    ]
  }
];
