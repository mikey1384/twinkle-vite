import type { ParentLang } from './copy';

export const HAGWON_COPY = {
  ko: {
    ask: '자녀가 트윈클 학원에 다니나요?',
    askNote: '다니는 지점을 알려 주시면 확인한 뒤 모든 기능을 무료로 열어 드립니다.',
    label: '트윈클 학원',
    pick: '지점을 선택해 주세요',
    none: '트윈클 학원에 다니지 않습니다',
    waiting: (branch: string) => `${branch} · 지점에 확인하고 있습니다`,
    waitingNote: '확인되면 모든 기능이 무료로 열립니다.',
    confirmed: (branch: string) => `${branch} · 확인되었습니다`,
    left: (branch: string) => `${branch} · 더 이상 다니지 않는다고 하셔서 확인하고 있습니다`,
    notFound: (branch: string) => `${branch}에서 확인하지 못했습니다. 다른 지점이라면 바꿔 주세요. 문의는 의견 보내기로 알려 주세요.`,
    no: '다니지 않음',
    change: '바꾸기',
    save: '저장하기',
    cancel: '취소',
    failed: '저장하지 못했습니다. 다시 시도해 주세요.'
  },
  en: {
    ask: 'Does your child go to a Twinkle hagwon?',
    askNote: 'Tell us which branch. Once we’ve checked, everything opens for free.',
    label: 'Twinkle hagwon',
    pick: 'Pick a branch',
    none: 'My child doesn’t go to one',
    waiting: (branch: string) => `${branch} · We’re checking with the branch`,
    waitingNote: 'Once it’s confirmed, everything opens for free.',
    confirmed: (branch: string) => `${branch} · Confirmed`,
    left: (branch: string) => `${branch} · You said they don’t go anymore. We’re checking`,
    notFound: (branch: string) => `We couldn’t confirm this with ${branch}. If it’s another branch, change it here. Questions? Use Share an idea.`,
    no: 'Doesn’t go to one',
    change: 'Change',
    save: 'Save',
    cancel: 'Cancel',
    failed: 'That didn’t save. Please try again.'
  }
} satisfies Record<ParentLang, object>;
