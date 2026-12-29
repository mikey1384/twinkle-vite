// Asking to delete a child's account, and taking that back (Mikey, 2026-12-29).
const day = (locale: string, at: number) => new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' }).format(at * 1000);

export const CLOSING_COPY = {
  ko: {
    open: '계정 삭제 요청',
    see: '계정 삭제 상태',
    saidNo: '자녀가 계정을 유지하기로 했습니다',
    saidNoNote: '14세 이상 자녀의 계정은 자녀가 직접 결정합니다. 7일 뒤에 다시 물어보실 수 있습니다.',
    loading: '불러오는 중입니다.',
    title: (name: string) => `${name} 계정을 삭제하시겠습니까?`,
    lead: '요청하시면 바로 로그인할 수 없게 됩니다. 30일 동안은 되돌리실 수 있고, 그 뒤에는 완전히 삭제됩니다.',
    teen: '14세 이상 자녀의 계정은 자녀가 직접 결정합니다. 자녀가 동의하면 30일 뒤에 삭제됩니다.',
    holds: (xp: number, coins: number, apps: number) => `이 계정에 있는 것: XP ${xp.toLocaleString()}, 코인 ${coins.toLocaleString()}, 앱 ${apps.toLocaleString()}개`,
    ask: '삭제 요청하기',
    suggest: '자녀에게 물어보기',
    cancel: '취소',
    closing: (at: number) => `${day('ko-KR', at)}에 삭제됩니다`,
    closingNote: '지금은 로그인할 수 없습니다. 그 전까지 언제든지 되돌리실 수 있습니다.',
    closingOther: '다른 보호자가 요청했습니다. 중지하시면 트윈클닷컴에서 확인한 뒤 결정합니다.',
    asked: '자녀의 답을 기다리고 있습니다',
    review: '트윈클닷컴에서 확인하고 있습니다',
    reviewNote: '보호자 한 분이 삭제를 중지했습니다. 계정은 지금 그대로 이용할 수 있습니다.',
    undo: '되돌리기',
    stop: '삭제 중지하기',
    failed: '저장하지 못했습니다. 다시 시도해 주세요.'
  },
  en: {
    open: 'Delete account',
    see: 'Account deletion',
    saidNo: 'Your child wants to keep their account',
    saidNoNote: 'From 14, your child decides about their own account. You can ask again after 7 days.',
    loading: 'Loading',
    title: (name: string) => `Delete ${name}’s account?`,
    lead: 'They can’t sign in from the moment you ask. You can bring it back for 30 days. After that it is deleted for good.',
    teen: 'From 14, your child decides about their own account. If they say yes, it is deleted 30 days later.',
    holds: (xp: number, coins: number, apps: number) => `On this account: ${xp.toLocaleString()} XP, ${coins.toLocaleString()} Coins, ${apps.toLocaleString()} ${apps === 1 ? 'app' : 'apps'}`,
    ask: 'Ask to delete it',
    suggest: 'Ask my child',
    cancel: 'Cancel',
    closing: (at: number) => `It will be deleted on ${day('en-US', at)}`,
    closingNote: 'Nobody can sign in to it now. You can bring it back any time before then.',
    closingOther: 'The other parent asked for this. If you stop it, Twinkle takes a look and decides.',
    asked: 'Waiting for your child’s answer',
    review: 'Twinkle is taking a look',
    reviewNote: 'One parent stopped it. The account works as usual for now.',
    undo: 'Bring it back',
    stop: 'Stop it',
    failed: 'That didn’t save. Please try again.'
  }
} as const;
