export interface Letter {
  id: number;
  title: string;
  note: string;
  subject: string;
  body: string;
  version: number;
  updatedAt: number;
}
export type LetterDraft = Pick<Letter, 'title' | 'note' | 'subject' | 'body'> & {
  version?: number;
};

// Anything he puts in [brackets] is a part to fill in. There is no list to keep.
const PLACEHOLDER = /\[([^[\]\n]{1,60})\]/g;

export function placeholdersIn(...texts: string[]) {
  const names = texts.flatMap((text) =>
    [...text.matchAll(PLACEHOLDER)].map((match) => match[1])
  );
  return [...new Set(names)];
}

// The text in pieces, so the filled and the still empty parts can be marked.
export function letterPieces(text: string, values: Record<string, string>) {
  const pieces: { text: string; state: 'plain' | 'filled' | 'empty' }[] = [];
  let from = 0;
  for (const match of text.matchAll(PLACEHOLDER)) {
    if (match.index > from)
      pieces.push({ text: text.slice(from, match.index), state: 'plain' });
    const value = values[match[1]]?.trim();
    pieces.push(
      value
        ? { text: value, state: 'filled' }
        : { text: match[0], state: 'empty' }
    );
    from = match.index + match[0].length;
  }
  if (from < text.length)
    pieces.push({ text: text.slice(from), state: 'plain' });
  return pieces;
}

export function fillLetter(text: string, values: Record<string, string>) {
  return letterPieces(text, values)
    .map((piece) => piece.text)
    .join('');
}

// Words he hasn't saved yet survive a closed tab. They stay on this device.
const draftKey = (id: number) => `management-letter-draft:${id || 'new'}`;

export function readDraft(id: number): LetterDraft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey(id)) || 'null');
    return ['title', 'note', 'subject', 'body'].every((part) => typeof draft?.[part] === 'string') ? draft : null;
  } catch {
    return null;
  }
}

export function keepDraft(id: number, draft: LetterDraft | null) {
  try {
    if (draft) localStorage.setItem(draftKey(id), JSON.stringify(draft));
    else localStorage.removeItem(draftKey(id));
  } catch {
    // no storage: the words are still in the box
  }
}
