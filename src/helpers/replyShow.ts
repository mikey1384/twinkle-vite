export interface ReplyShowCardData {
  title: string;
  note: string;
  message: string;
  html: string | null;
  keep?: boolean;
}

export interface ReplyShowData {
  id: number;
  kind: 'directions' | 'touch';
  question: string;
  cards: ReplyShowCardData[];
  // What the creator already chose, so a reload never offers to send it twice.
  chosenCard: number | null;
}

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

export function readReplyShow(raw: any): ReplyShowData | null {
  const id = Number(raw?.id);
  if (!Number.isSafeInteger(id) || id <= 0 || !Array.isArray(raw.cards)) {
    return null;
  }
  if (raw.kind !== 'directions' && raw.kind !== 'touch') return null;
  const cards = raw.cards
    .slice(0, raw.kind === 'touch' ? 1 : 3)
    .map((card: any) => ({
      title: text(card?.title, 40),
      note: text(card?.note, 140),
      message: text(card?.message, 220),
      html: typeof card?.html === 'string' && card.html ? card.html : null,
      ...(card?.keep === true ? { keep: true } : {})
    }))
    .filter((card: ReplyShowCardData) => card.title && (card.html || card.keep));
  if (!cards.some((card: ReplyShowCardData) => card.html)) return null;
  const chosen = raw.chosenCard;
  return {
    id,
    kind: raw.kind,
    question: text(raw.question, 160),
    cards,
    chosenCard: Number.isInteger(chosen) && cards[chosen] ? chosen : null
  };
}

// A page reports what it is set to ("Speed: 7"). That goes with the message,
// so Lumine gets the exact value the creator felt was right.
export function buildTouchMessage(card: ReplyShowCardData, live: string) {
  const picked = live.replace(/\s+/g, ' ').trim().slice(0, 160);
  if (!picked) return '';
  return `${card.message || `For ${card.title}, use this:`} ${picked}`.trim();
}
