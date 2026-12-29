import type { ParentLang } from './copy';

export function clockText(minutes: number, lang: ParentLang) {
  const hour = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (lang === 'ko') {
    if (!minutes) return '자정';
    return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시${rest ? ` ${rest}분` : ''}`;
  }
  if (!minutes) return 'midnight';
  return `${hour % 12 || 12}:${String(rest).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function lengthText(minutes: number, lang: ParentLang, short = false) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (lang === 'ko') return [hours && `${hours}시간`, rest && `${rest}분`].filter(Boolean).join(' ');
  if (short) return [hours && `${hours}h`, rest && `${rest}m`].filter(Boolean).join(' ');
  return [hours && `${hours} hour${hours > 1 ? 's' : ''}`, rest && `${rest} minutes`].filter(Boolean).join(' ');
}

export const LIMIT_COPY = {
  ko: {
    open: '이용 시간',
    loading: '불러오는 중입니다.',
    week: '지난 7일 이용 시간',
    weekNote: '트윈클 웹사이트에서 화면을 실제로 보고 있던 시간만 셉니다.',
    weekdays: ['일', '월', '화', '수', '목', '금', '토'],
    today: '오늘',
    zero: '0분',
    daily: '하루 이용 시간',
    noLimit: '제한 없음',
    bedtime: '잠자는 시간',
    bedtimeEnd: '잠자는 시간이 끝나는 때',
    noBedtime: '정하지 않음',
    from: (time: string) => `${time}부터`,
    until: (time: string) => `${time}까지`,
    perDay: (time: string) => `하루 ${time}`,
    asleep: (from: string, until: string) => `${from}부터 ${until}까지 잠자는 시간`,
    other: '다른 보호자가 정한 시간',
    stricter: '둘 중 더 엄격한 쪽이 적용됩니다.',
    otherAsked: '다른 보호자가 제안한 시간',
    otherOff: '자녀가 동의하지 않아 지금은 적용되지 않습니다.',
    teen: '만 14세 이상은 자녀가 직접 결정합니다. 보호자께서 제안하시면 자녀에게 전달됩니다.',
    answers: {
      waiting: '자녀의 답을 기다리고 있습니다.',
      yes: '자녀가 동의하여 적용 중입니다.',
      no: '자녀가 동의하지 않아 적용되지 않습니다.'
    },
    how: '시간이 끝나기 10분 전에 알려 주고, 끝난 뒤에도 하던 일을 마칠 수 있도록 5분을 더 줍니다. 선생님, Zero, Ciel과의 대화는 계속 할 수 있습니다. 자녀도 누가 정한 시간인지 볼 수 있습니다. 트윈클 웹사이트에만 적용되며, 따로 주소가 있는 앱을 그 주소에서 바로 열면 적용되지 않습니다.',
    save: '저장하기',
    suggest: '자녀에게 제안하기',
    saved: '저장했습니다. 자녀에게도 알렸습니다.',
    suggested: '자녀에게 전달했습니다.'
  },
  en: {
    open: 'Time on Twinkle',
    loading: 'Loading.',
    week: 'Time in the last 7 days',
    weekNote: 'Only time they were really looking at the Twinkle website counts.',
    weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    today: 'Today',
    zero: '0m',
    daily: 'Time each day',
    noLimit: 'No limit',
    bedtime: 'Bedtime',
    bedtimeEnd: 'When bedtime ends',
    noBedtime: 'Not set',
    from: (time: string) => `From ${time}`,
    until: (time: string) => `until ${time}`,
    perDay: (time: string) => `${time} a day`,
    asleep: (from: string, until: string) => `bedtime from ${from} to ${until}`,
    other: 'Set by the other parent',
    stricter: 'The stricter one counts.',
    otherAsked: 'Suggested by the other parent',
    otherOff: 'It is not on, because your child has not said yes.',
    teen: 'From 14, your child decides. We pass on what you suggest.',
    answers: {
      waiting: 'Waiting for your child’s answer.',
      yes: 'Your child said yes, so it is on.',
      no: 'Your child said no, so it is not on.'
    },
    how: 'They get a note 10 minutes before the end, and 5 more minutes to finish what they are doing. They can always write to their teachers, Zero and Ciel. They can see who set the time. This is for the Twinkle website only, not for apps opened at their own web address.',
    save: 'Save',
    suggest: 'Suggest it to my child',
    saved: 'Saved. We told your child too.',
    suggested: 'We passed it on to your child.'
  }
} as const;
