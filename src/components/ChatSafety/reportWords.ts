// The words of the report window and of Twinkle's own report list. The website
// is in English; an app's own address (lumine.app) also has Korean.
export type ReportLang = 'en' | 'ko';

export type ReportSubject =
  | 'message'
  | 'post'
  | 'comment'
  | 'picture'
  | 'player'
  | 'app'
  | 'cover photo'
  | 'notice';

const EN_NOUNS: Partial<Record<ReportSubject, [string, string]>> = {
  message: ['message', 'messages'],
  post: ['post', 'posts'],
  comment: ['comment', 'comments'],
  picture: ['picture', 'pictures']
};
const KO_NOUNS: Record<ReportSubject, string> = {
  message: '메시지',
  post: '글',
  comment: '댓글',
  picture: '그림',
  player: '사람',
  app: '앱',
  'cover photo': '커버 사진',
  notice: '알림'
};

const KO_SOMEONE = '이 사람';

const en = {
  title: (subject: ReportSubject) => `Report this ${subject}`,
  whatIsWrong: (subject: ReportSubject) => `What’s wrong with this ${subject}?`,
  someone: 'The other player',
  wontBeTold: (subject: ReportSubject, name: string) =>
    subject === 'app'
      ? 'The app’s maker won’t be told who reported it.'
      : `${name} won’t be told who reported them.`,
  addNote: 'Add a note (optional)',
  notePlaceholder: 'Anything else we should know?',
  cancel: 'Cancel',
  send: 'Send report',
  sent: 'Report sent',
  received: 'Thanks. Our team will look at this.',
  done: 'Done',
  failed: 'The report couldn’t be sent. Please try again.',
  reasons: {
    harassment: ['Bullying or harassment', 'Mean, threatening or hurtful messages'],
    sexual: ['Sexual content', 'Sexual words, pictures or requests'],
    personal_info: ['Asking for personal info', 'Your address, school, phone number, photos or passwords'],
    spam: ['Spam or scam', 'Tricks, fake offers or the same message over and over'],
    other: ['Something else', 'Tell us in the note']
  } as Record<string, [string, string]>,
  otherForApp: 'Like an app that doesn’t work or pretends to be someone else',
  pickTitle: 'What do you want to report?',
  pickNote: (app: string) => `These are from ${app}. The app isn’t told what you pick.`,
  posts: 'Posts and chat',
  people: 'People',
  wholeApp: 'Report the whole app',
  showMore: 'Show more',
  empty: (canReportApp: boolean) =>
    `There’s nothing from other people here yet.${canReportApp ? ' You can still report the whole app.' : ''}`,
  noPosts: 'No posts or messages here yet.',
  noPeople: 'We can’t show any names here. Pick a post or message instead.',
  thisApp: 'this app',
  screenshotAlt: 'Your game screen',
  sendScreenshot: 'Send this screenshot too',
  screenshotHint: 'Only our safety team can see it.',
  signInFirst: 'Sign in to report a post, a message or a person. You can report the whole app without signing in.',
  signIn: 'Sign in',
  inThisApp: 'In this app',
  count: (noun: ReportSubject, n: number) => `${n} ${EN_NOUNS[noun]?.[n === 1 ? 0 : 1] || noun}`
};

const ko: typeof en = {
  title: (subject) => `이 ${KO_NOUNS[subject]} 신고하기`,
  whatIsWrong: () => '무엇이 문제인가요?',
  someone: KO_SOMEONE,
  wontBeTold: (subject, name) =>
    subject === 'app'
      ? '누가 신고했는지 앱을 만든 사람에게 알리지 않아요.'
      : `누가 신고했는지 ${name === KO_SOMEONE ? name : `${name}님`}에게 알리지 않아요.`,
  addNote: '자세히 알려 주세요 (선택)',
  notePlaceholder: '더 알려 줄 것이 있나요?',
  cancel: '취소',
  send: '신고 보내기',
  sent: '신고를 보냈어요',
  received: '고마워요. 트윈클이 확인할게요.',
  done: '닫기',
  failed: '보내지 못했어요. 다시 해 주세요.',
  reasons: {
    harassment: ['괴롭힘', '못된 말, 협박, 상처 주는 말'],
    sexual: ['성적인 내용', '성적인 말이나 그림, 요구'],
    personal_info: ['개인정보를 물어봐요', '주소, 학교, 전화번호, 사진, 비밀번호'],
    spam: ['스팸이나 사기', '속임수, 가짜 제안, 계속 반복되는 메시지'],
    other: ['기타', '아래에 적어 주세요']
  },
  otherForApp: '작동하지 않거나 다른 사람인 척하는 앱 등',
  pickTitle: '무엇을 신고할까요?',
  pickNote: (app) => `${app}에 있는 것들이에요. 무엇을 골랐는지 앱에는 알리지 않아요.`,
  posts: '글과 채팅',
  people: '사람',
  wholeApp: '앱 전체 신고하기',
  showMore: '더 보기',
  empty: (canReportApp) =>
    `아직 다른 사람이 올린 것이 없어요.${canReportApp ? ' 앱 전체를 신고할 수는 있어요.' : ''}`,
  noPosts: '아직 글이나 메시지가 없어요.',
  noPeople: '여기에는 보여 줄 이름이 없어요. 대신 글이나 메시지를 골라 주세요.',
  thisApp: '이 앱',
  screenshotAlt: '내 게임 화면',
  sendScreenshot: '이 화면 사진도 보내기',
  screenshotHint: '트윈클 안전팀만 볼 수 있어요.',
  signInFirst: '글, 메시지, 사람을 신고하려면 로그인해 주세요. 앱 전체는 로그인하지 않아도 신고할 수 있어요.',
  signIn: '로그인',
  inThisApp: '이 앱에 있어요',
  count: (noun, n) => `${KO_NOUNS[noun]} ${n}개`
};

export const REPORT_WORDS = { en, ko };
