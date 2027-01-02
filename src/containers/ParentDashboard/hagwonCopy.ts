import type { ParentLang } from './copy';

// the branches as families know them; the same names as the check email
// (twinkle-api helpers/user/branchCheckEmail.ts)
const KOREAN_BRANCHES: Record<string, string> = {
  bundang: '분당점',
  daechi: '대치점',
  haeundae: '해운대점',
  ilsan: '일산점',
  littlestar: '리틀스타',
  mapo: '마포점',
  mokdong: '목동점',
  songdo: '송도점',
  twinkleu: '트윈클유'
};
export const branchName = (name: string, lang: ParentLang) =>
  (lang === 'ko' && KOREAN_BRANCHES[name.toLowerCase().replace(/[^a-z]/g, '')]) || name;

// the day a yes for now ends, as families and staff read it
export const freeDay = (at: number, lang: ParentLang) =>
  new Date(at * 1000).toLocaleDateString(lang === 'ko' ? 'ko-KR' : 'en-US', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' });

export const TWINKLE_QUESTION = 'Who is Big Bad Wolf’s brother?';

export const HAGWON_COPY = {
  ko: {
    ask: '자녀가 트윈클 학원에 다니나요?',
    askNote: '학원에 다니는 학생은 무료로 이용합니다. 지점을 알려 주시면 확인해 드립니다.',
    name: '학원에 등록된 자녀의 한글 이름',
    namePlaceholder: '예: 김민지',
    nameNote: '해당 지점 담당자와 트윈클닷컴 운영자만 이름을 볼 수 있습니다. 학생이 그만두면 이름을 지웁니다.',
    nameMissing: (branch: string) => `${branch}에서 확인할 수 있도록 자녀의 한글 이름을 알려 주세요.`,
    question: '트윈클 학생이 아는 질문 (선택)',
    questionNote: '답은 영어로 입력해 주세요. 자녀에게 물어보셔도 됩니다. 모르시면 비워 두세요. 지점에서 확인되면 무료 이용이 시작됩니다.',
    wrongAnswer: '맞지 않는 답입니다. 다시 입력하시거나 비워 두세요.',
    tooManyTries: '여러 번 시도하셨습니다. 1분 뒤에 다시 시도해 주세요.',
    label: '트윈클 학원',
    pick: '지점을 선택해 주세요',
    none: '트윈클 학원에 다니지 않습니다',
    waiting: (branch: string) => `${branch} · 지점에 확인하고 있습니다`,
    waitingNote: '확인을 기다리는 동안에도 그대로 이용하실 수 있습니다.',
    waitingNoteLearner: '확인되면 트윈클닷컴의 모든 곳이 열립니다.',
    forNow: (branch: string, day?: string) =>
      day ? `${branch} · ${day}까지 무료로 이용합니다. 지점에서 확인하면 계속 무료입니다.` : `${branch} · 지점에 확인하고 있습니다`,
    freeEnded: '지점 확인이 아직 없어 무료 이용이 종료되었습니다. 계정과 기록은 그대로이며, 지점에서 확인하면 다시 무료로 이용합니다.',
    confirmed: (branch: string) => `${branch} · 확인되었습니다`,
    left: (branch: string) => `${branch} · 더 이상 다니지 않는다고 하셔서 확인하고 있습니다`,
    notFound: (branch: string) => `${branch}에서 확인하지 못했습니다. 다른 지점이라면 바꿔 주세요. 문의는 의견 보내기로 알려 주세요.`,
    askTitle: (branch: string) => `${branch}에서 아직 재원 확인을 받지 못했습니다.`,
    askUntil: (day: string) => `확인되면 무료로 계속 이용합니다. 확인이 없으면 ${day}에 무료 이용이 끝나고, 계정과 기록은 그대로 남습니다.`,
    askEnded: '무료 이용이 끝났습니다. 계정과 기록은 그대로이며, 지점에서 확인하면 바로 다시 무료로 이용합니다.',
    askButton: (branch: string) => `${branch}에 확인 요청하기`,
    askHow: '트윈클닷컴이 지점 담당 선생님께 이메일을 대신 보냅니다. 따로 쓰실 내용은 없습니다.',
    askSent: (branch: string, day: string) => `${day}에 ${branch}에 확인을 요청했습니다. 지점에서 확인하면 바로 반영됩니다.`,
    askFailed: '요청을 보내지 못했습니다. 다시 눌러 주세요.',
    no: '다니지 않음',
    change: '바꾸기',
    save: '저장하기',
    cancel: '취소',
    failed: '저장하지 못했습니다. 다시 시도해 주세요.'
  },
  en: {
    ask: 'Does your child go to a Twinkle hagwon?',
    askNote: 'Hagwon students use Twinkle for free. Tell us which branch and we’ll check.',
    name: 'Your child’s Korean name at the hagwon',
    namePlaceholder: '예: 김민지',
    nameNote: 'Only the branch’s checkers and the Twinkle owner can see the name. We delete it when the student leaves.',
    nameMissing: (branch: string) => `Tell us your child’s Korean name so ${branch} can check.`,
    question: 'A question Twinkle students know (optional)',
    questionNote: 'You can ask your child. Leave it empty if you don’t know: free access then starts once the branch confirms.',
    wrongAnswer: 'That isn’t the answer. Try again, or leave it empty.',
    tooManyTries: 'Too many tries. Wait a minute and try again.',
    label: 'Twinkle hagwon',
    pick: 'Pick a branch',
    none: 'My child doesn’t go to one',
    waiting: (branch: string) => `${branch} · We’re checking with the branch`,
    waitingNote: 'Your child can keep using Twinkle while we check.',
    waitingNoteLearner: 'Once it’s confirmed, all of Twinkle opens.',
    forNow: (branch: string, day?: string) =>
      day ? `${branch} · Free until ${day}. It stays free once the branch confirms.` : `${branch} · We’re checking with the branch`,
    freeEnded: 'The branch hasn’t confirmed yet, so free access has ended. The account and everything in it is still here, and it’s free again once the branch confirms.',
    confirmed: (branch: string) => `${branch} · Confirmed`,
    left: (branch: string) => `${branch} · You said they don’t go anymore. We’re checking`,
    notFound: (branch: string) => `We couldn’t confirm this with ${branch}. If it’s another branch, change it here. Questions? Use Share an idea.`,
    askTitle: (branch: string) => `We’re still waiting for ${branch} to confirm.`,
    askUntil: (day: string) => `Once they do, it stays free. Without it, free access ends on ${day}. The account and everything in it stays.`,
    askEnded: 'Free access has ended. The account and everything in it is still here, and it’s free again as soon as the branch confirms.',
    askButton: (branch: string) => `Ask ${branch} to confirm`,
    askHow: 'We email the branch’s staff for you. There’s nothing to write.',
    askSent: (branch: string, day: string) => `You asked ${branch} on ${day}. It changes here as soon as they confirm.`,
    askFailed: 'The request didn’t go out. Please press it again.',
    no: 'Doesn’t go to one',
    change: 'Change',
    save: 'Save',
    cancel: 'Cancel',
    failed: 'That didn’t save. Please try again.'
  }
} satisfies Record<ParentLang, object>;
