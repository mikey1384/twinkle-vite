export const SETTING_COPY = {
  ko: {
    openChat: '채팅 설정',
    chatTitle: '자녀와 채팅할 수 있는 사람',
    choices: [
      ['', '모두', '지금처럼 이용합니다.'],
      ['friends', '친구만', '일대일 채팅과 통화, 채팅방 초대는 자녀가 친구로 추가한 회원만 할 수 있습니다. 이미 들어가 있는 단체 채팅방은 그대로 이용합니다.'],
      ['off', '끄기', '단체 채팅방을 포함한 모든 채팅을 닫습니다.']
    ],
    always: '선생님, Zero, Ciel과는 언제든지 대화할 수 있습니다. 대화 내용은 지워지지 않으며, 자녀도 누가 정했는지 볼 수 있습니다.',
    names: { friends: '친구만', off: '끄기', on: '일시 정지' },
    pause: '일시 정지',
    pauseTitle: '트윈클을 잠시 멈출까요?',
    pauseLead: '자녀가 하던 일을 마칠 수 있도록 5분을 준 뒤, 보호자께서 다시 열 때까지 트윈클이 닫힙니다. 지워지는 것은 없습니다.',
    pauseYes: '일시 정지하기',
    pauseSuggest: '자녀에게 제안하기',
    paused: '트윈클이 일시 정지되었습니다.',
    pauseAsked: '일시 정지를 제안했습니다.',
    resume: '다시 열기',
    takeBack: '제안 취소하기',
    otherPaused: '다른 보호자가 일시 정지했습니다. 그분이 다시 열어야 이용할 수 있습니다.',
    otherChat: (name: string, on: boolean) => (on ? `다른 보호자가 정한 채팅 설정: ${name}. 둘 중 더 엄격한 쪽이 적용됩니다.` : `다른 보호자가 제안한 채팅 설정: ${name}. 자녀가 동의하지 않아 지금은 적용되지 않습니다.`)
  },
  en: {
    openChat: 'Chat setting',
    chatTitle: 'Who can your child chat with?',
    choices: [
      ['', 'Everyone', 'As it is now.'],
      ['friends', 'Friends only', 'Private messages, calls and group invitations only with members your child added as friends. Group chats they are already in stay open.'],
      ['off', 'Off', 'All chats close, group chats too.']
    ],
    always: 'They can always write to their teachers, Zero and Ciel. No messages are deleted, and your child can see who set this.',
    names: { friends: 'Friends only', off: 'Off', on: 'Pause' },
    pause: 'Pause',
    pauseTitle: 'Pause Twinkle for your child?',
    pauseLead: 'They get 5 minutes to finish what they are doing. Then Twinkle stays closed until you open it again. Nothing is deleted.',
    pauseYes: 'Pause Twinkle',
    pauseSuggest: 'Suggest it to my child',
    paused: 'Twinkle is paused.',
    pauseAsked: 'You suggested a pause.',
    resume: 'Open it again',
    takeBack: 'Take it back',
    otherPaused: 'The other parent paused Twinkle. It opens when they open it again.',
    otherChat: (name: string, on: boolean) => (on ? `The other parent chose: ${name}. The stricter one counts.` : `The other parent suggested: ${name}. It is not on, because your child has not said yes.`)
  }
} as const;
