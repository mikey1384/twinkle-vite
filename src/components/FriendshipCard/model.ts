export interface FriendshipCardFacts {
  friendsSince: number;
  firstMessageAt: number;
  messages: number;
  busiestMonth: string;
  chessGames: number;
  trades: number;
  comments: number;
  sharedApps: string[];
  sharedGroups: string[];
}
export interface FriendshipCardData {
  state: 'none' | 'ready' | 'away';
  knownAs: string[];
  canMakeAt?: number;
  canBringBack?: boolean;
  card?: {
    title: string;
    howYouMet: string;
    story: string;
    together: string[];
    moments: {
      messageId: number;
      caption: string;
      userId: number;
      quote: string;
      timeStamp: number;
    }[];
    facts: FriendshipCardFacts;
    madeAt: number;
    canRefreshAt: number;
  };
}

const month = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long'
  });

// Only what there is something to say about: no row of zeros.
export function cardFacts(facts: FriendshipCardFacts) {
  const [year, monthNumber] = (facts.busiestMonth || '').split('-').map(Number);
  const rows: { label: string; value: string | 0 | '' }[] = [
    { label: 'Friends since', value: facts.friendsSince && month(facts.friendsSince) },
    { label: 'First message', value: facts.firstMessageAt && month(facts.firstMessageAt) },
    { label: 'Messages', value: facts.messages && facts.messages.toLocaleString() },
    {
      label: 'Chattiest month',
      value:
        facts.messages >= 20 && year
          ? month(Date.UTC(year, monthNumber - 1, 15) / 1000)
          : ''
    },
    { label: 'Chess games', value: facts.chessGames && facts.chessGames.toLocaleString() },
    { label: 'Trades and gifts', value: facts.trades && facts.trades.toLocaleString() },
    { label: 'Replies to each other', value: facts.comments && facts.comments.toLocaleString() },
    { label: 'Apps you both worked on', value: facts.sharedApps.join(', ') },
    { label: 'Groups you share', value: facts.sharedGroups.join(', ') }
  ];
  return rows.flatMap(({ label, value }) => (value ? [{ label, value }] : []));
}

// The server's own words when it turned the request down (an API error arrives
// as { status, message }); a plain line for anything else.
export function refusalText(error: any, otherwise: string) {
  const status = Number(error?.status);
  return status >= 400 && status < 500 && error?.message
    ? String(error.message)
    : otherwise;
}
