// Words of the website's own Coins confirmation box (Twinkle.coins). Built
// from the server's quote and kept plain for kids: what you get, what it
// costs, where the Coins go. appTitle is the app's name as approved with its
// prices (the server's snapshot), shown in fixed wording and set apart in
// quotes, never leading the box. The item key is the one piece of text the
// app chooses (e.g. "main:12:-4"), so it never appears in the bold first line
// or the title: it gets its own muted line, marked as coming from the app and
// cut to COIN_KEY_SHOWN_CHARS (round-2 review N8).

export interface CoinQuoteBuilder {
  userId: number;
  username?: string | null;
  // Blocks paid for (at most the per-builder limit).
  units: number;
  coins: number;
  // Blocks Twinkle holds for them here, sent only when more than were paid.
  recorded?: number;
}
export interface CoinBatchSummaryGroup {
  priceId: string;
  title: string;
  count: number;
  unitCoins: number | null;
  subtotalCoins: number;
  totalBlocks?: number;
  variableSize?: boolean;
}
export type CoinConfirmRequest =
  | {
      kind: 'land-offers';
      balance: number;
      totalCoins: number;
      items: { label: string; coins: number }[];
    }
  | {
      kind: 'charge';
      appTitle: string;
      title: string;
      key?: string | null;
      coins: number;
      priceCoins: number;
      destination: 'removed' | 'owner';
      ownerName?: string | null;
      // From the server's tally (r2): who is credited in the plot and how many.
      builders: CoinQuoteBuilder[];
      unitName?: string;
      balance: number;
      preview?: boolean;
    }
  | {
      kind: 'purchase-batch';
      appTitle: string;
      itemCount: number;
      summaryGroups: CoinBatchSummaryGroup[];
      totalCoins: number;
      priceCoins: number;
      destination: 'removed' | 'owner';
      ownerName?: string | null;
      builders: CoinQuoteBuilder[];
      unitName?: string;
      balance: number;
      preview?: boolean;
    }
  | {
      kind: 'offer';
      appTitle: string;
      title: string;
      key: string;
      coins: number;
      holderName?: string | null;
      balance: number;
      // The offer rule's days from the server (COIN_OFFER_RULE); lapseAfterDays
      // null when offers never lapse.
      takeoverAfterDays?: number;
      lapseAfterDays?: number | null;
      reofferCooldownDays?: number;
    }
  | {
      kind: 'withdraw';
      appTitle: string;
      title: string;
      key: string;
      coins: number;
      holderName?: string | null;
      reofferCooldownDays?: number;
    }
  | {
      kind: 'keep';
      appTitle: string;
      title: string;
      key: string;
      coins: number;
      offererName?: string | null;
    }
  | {
      kind: 'sell';
      appTitle: string;
      title: string;
      key: string;
      coins: number;
      offererName?: string | null;
    }
  | {
      kind: 'takeover';
      appTitle: string;
      title: string;
      key: string;
      coins: number;
      holderName?: string | null;
      balance: number;
    };

export const COIN_KEY_SHOWN_CHARS = 24;
const n = (value: number) => Number(value || 0).toLocaleString();
// The app's own name for the item, shown apart from Twinkle's words.
export function coinKeyNote(key?: string | null) {
  if (!key) return null;
  const shown = key.length > COIN_KEY_SHOWN_CHARS ? `${key.slice(0, COIN_KEY_SHOWN_CHARS)}…` : key;
  return `Item name from the app: ${shown}`;
}
function inApp(appTitle: string) {
  return appTitle ? `in the app “${appTitle}”` : 'in this app';
}

// Where the Coins go, in one sentence. Builders are named in the list under
// it (review-r2 L6: one line per builder, never every name twice).
export function coinDestinationSentence(
  request: Extract<CoinConfirmRequest, { kind: 'charge' | 'purchase-batch' }>
) {
  const builders = request.builders.filter((builder) => builder.coins > 0);
  const builderTotal = builders.reduce((sum, builder) => sum + builder.coins, 0);
  const who =
    builders.length === 1 ? builders[0].username || 'a player' : `the ${n(builders.length)} builders listed below`;
  const base =
    request.priceCoins <= 0
      ? ''
      : request.destination === 'owner'
        ? `${builders.length ? `${n(request.priceCoins)} Coins go` : 'The Coins go'} to ${request.ownerName || 'the app owner'}, who made this app`
        : `${builders.length ? `${n(request.priceCoins)} Coins are` : 'The Coins are'} removed, so nobody gets them`;
  if (base && builders.length) return `${base}, and ${n(builderTotal)} go to ${who}, for blocks they placed here.`;
  if (builders.length) return `The Coins go to ${who}, for blocks they placed here.`;
  return base ? `${base}.` : 'It is free.';
}

// Who is paid for work they placed here: one clean line per builder without
// internal client-trust caveats or recording-cap footnotes (Mikey 12-01).
export function coinBuilderList(
  request: Extract<CoinConfirmRequest, { kind: 'charge' | 'purchase-batch' }>
) {
  const builders = request.builders.filter((builder) => builder.units > 0 && builder.coins > 0);
  if (!builders.length) return null;
  return {
    heading: 'Paid to builders:',
    rows: builders.map(
      (builder) => `${builder.username || 'a player'}: ${n(builder.coins)} Coins`
    ),
    note: null as string | null
  };
}

function formatGroupLabel(title: string, count: number) {
  if (count === 1) return `${n(count)} ${title}`;
  if (/[a-z]$/i.test(title)) {
    return `${n(count)} ${/s$/i.test(title) ? title : `${title}s`}`;
  }
  return `${n(count)} × ${title}`;
}

export function coinConfirmText(request: CoinConfirmRequest) {
  if (request.kind === 'land-offers') {
    const count = request.items.length;
    return {
      title: count === 1 ? 'Send this offer?' : `Send ${n(count)} separate offers?`,
      lines: ['Each owner can sell or keep each plot separately. You pay only when a plot sells.'],
      appNote: null,
      batchSummary: {
        items: request.items.map(item => ({ label: item.label, amount: n(item.coins) + ' Coins' })),
        totalLabel: 'Total offered',
        totalValue: n(request.totalCoins) + ' Coins',
        balanceLine: `You have ${n(request.balance)} Coins.`,
        destinationLine: 'Each price goes to that plot’s owner. If they don’t answer in 30 days, you can buy at that price for 14 days unless they keep it.'
      },
      confirmLabel: count === 1 ? 'Send offer' : 'Send offers'
    };
  }
  if (request.kind === 'purchase-batch') {
    const plotWord = request.itemCount === 1 ? 'land plot' : 'land plots';
    const isPaid = request.totalCoins > 0;
    const headline = `You are about to ${isPaid ? 'buy' : 'get'} ${n(request.itemCount)} ${plotWord} ${inApp(request.appTitle)}.`;
    const builders = request.builders.filter((builder) => builder.units > 0 && builder.coins > 0);
    const builderTotal = builders.reduce((sum, builder) => sum + builder.coins, 0);
    const builderList = coinBuilderList(request);
    const batchItems = request.summaryGroups.map((group) => {
      if (group.variableSize || group.unitCoins === null) {
        const label =
          group.title ||
          (typeof group.totalBlocks === 'number' && group.totalBlocks > 0
            ? `${n(group.count)} land ${group.count === 1 ? 'parcel' : 'parcels'} (${n(group.totalBlocks)} blocks)`
            : formatGroupLabel('land parcel', group.count));
        return {
          label,
          amount: `${n(group.subtotalCoins)} Coins`
        };
      }
      const label = formatGroupLabel(group.title, group.count);
      if (group.unitCoins <= 0) {
        return { label, amount: '0 Coins' };
      }
      if (group.count === 1) {
        return { label, amount: `${n(group.subtotalCoins)} Coins` };
      }
      return {
        label: `${label} × ${n(group.unitCoins)} Coins`,
        amount: `${n(group.subtotalCoins)} Coins`
      };
    });
    if (builders.length && builderTotal > 0) {
      batchItems.push({
        label: `Paid to ${n(builders.length)} ${builders.length === 1 ? 'builder' : 'builders'} (listed below)`,
        amount: `${n(builderTotal)} Coins`
      });
    }
    const destinationLine = coinDestinationSentence(request);
    const remaining = request.balance - request.totalCoins;
    const balanceLine =
      isPaid && remaining >= 0
        ? `Your balance: ${n(request.balance)} Coins (after: ${n(remaining)} Coins)`
        : `Your balance: ${n(request.balance)} Coins`;
    return {
      title: isPaid ? `Buy ${n(request.itemCount)} ${plotWord}?` : `Get ${n(request.itemCount)} ${plotWord}?`,
      lines: [headline],
      previewNotice: request.preview ? 'Preview: nothing will be charged.' : null,
      batchSummary: {
        items: batchItems,
        totalLabel: request.preview ? 'Total (preview)' : 'Total',
        totalValue: `${n(request.totalCoins)} Coins`,
        balanceLine,
        destinationLine
      },
      builderList,
      appNote: null as string | null,
      confirmLabel: isPaid ? `Buy for ${n(request.totalCoins)} Coins` : 'Get it'
    };
  }
  if (request.kind === 'charge') {
    const builderList = coinBuilderList(request);
    return {
      title: request.coins > 0 ? `Buy ${request.title}?` : `Get ${request.title}?`,
      lines: [
        `You are about to ${request.coins > 0 ? 'buy' : 'get'} ${request.title} ${inApp(request.appTitle)}.`,
        request.coins > 0
          ? `Price: ${n(request.coins)} Coins. You have ${n(request.balance)}.`
          : 'Price: free.',
        coinDestinationSentence(request),
        ...(request.preview ? ['Preview: nothing will be charged.'] : [])
      ],
      builderList,
      appNote: null as string | null,
      confirmLabel: request.coins > 0 ? `Buy for ${n(request.coins)} Coins` : 'Get it'
    };
  }
  if (request.kind === 'offer') {
    const holder = request.holderName || 'the player who has it';
    const takeover = request.takeoverAfterDays ?? 30;
    // The lapse is one server constant (Mikey is deciding whether to keep it):
    // the box names its days whenever it is on.
    const lapse = request.lapseAfterDays === undefined ? 44 : request.lapseAfterDays;
    return {
      title: `Offer ${n(request.coins)} Coins for ${request.title}?`,
      lines: [
        `${holder} has ${request.title} ${inApp(request.appTitle)}.`,
        `If ${holder} sells, ${n(request.coins)} Coins leave your balance right away and go to ${holder}. You have ${n(request.balance)}.`,
        lapse
          ? `If ${holder} does not answer in ${takeover} days, you can buy it for your ${n(request.coins)} Coins between day ${takeover} and day ${lapse}. After day ${lapse} your offer ends.`
          : `If ${holder} does not answer in ${takeover} days, you can buy it for your ${n(request.coins)} Coins.`,
        `Until you buy, ${holder} can still keep it, even after day ${takeover}. Nothing is taken from you now.`
      ],
      appNote: null as string | null,
      confirmLabel: 'Make offer'
    };
  }
  if (request.kind === 'withdraw') {
    const holder = request.holderName || 'the player who has it';
    const wait = request.reofferCooldownDays ?? 7;
    return {
      title: `Withdraw your offer for ${request.title}?`,
      lines: [
        `You offered ${n(request.coins)} Coins to ${holder} for ${request.title} ${inApp(request.appTitle)}.`,
        `If you withdraw it, the offer ends and its 30-day wait is lost. You cannot offer on it again for ${wait} days.`
      ],
      appNote: null as string | null,
      confirmLabel: 'Withdraw offer'
    };
  }
  if (request.kind === 'keep') {
    const offerer = request.offererName || 'The other player';
    return {
      title: `Keep ${request.title}?`,
      lines: [
        `${offerer} offered ${n(request.coins)} Coins for ${request.title}.`,
        `If you keep it, nothing changes and ${offerer} cannot offer on it again for 7 days.`
      ],
      appNote: null as string | null,
      confirmLabel: 'Keep it'
    };
  }
  if (request.kind === 'sell') {
    const offerer = request.offererName || 'The other player';
    return {
      title: `Sell ${request.title} for ${n(request.coins)} Coins?`,
      lines: [
        `${offerer} gets ${request.title} and you get ${n(request.coins)} Coins.`,
        'You cannot take this back.'
      ],
      appNote: null as string | null,
      confirmLabel: 'Sell'
    };
  }
  const holder = request.holderName || 'The player who had it';
  return {
    title: `Buy ${request.title} for ${n(request.coins)} Coins?`,
    lines: [
      `${holder} did not answer your offer for 30 days.`,
      `The ${n(request.coins)} Coins go to ${holder}, and ${request.title} becomes yours. You have ${n(request.balance)}.`
    ],
    appNote: null as string | null,
    confirmLabel: `Buy for ${n(request.coins)} Coins`
  };
}
