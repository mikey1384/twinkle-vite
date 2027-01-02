// The Novel Notes playlist by book. Every video's title says its book, and most say
// the session and part ("Holes Se02 Part 1 V2- Novel Notes, Twin.kle English
// Academy"), so a new video finds its own place.
export interface NoteVideo {
  id: number;
  title: string;
  content: string;
}
export interface NotePart {
  video: NoteVideo;
  session: number;
  part: number;
}
export interface NoteBook {
  name: string;
  slug: string;
  parts: NotePart[];
}

// titles that shorten or misspell the book
const FULL_NAMES: Record<string, string> = {
  'alvin ho': 'Alvin Ho',
  'boxcar children': 'The Boxcar Children',
  'charlie and the choc': 'Charlie and the Chocolate Factory',
  'chocolate touch': 'The Chocolate Touch',
  'chronicles of narnia': 'The Chronicles of Narnia',
  'dragon master': 'Dragon Masters',
  'dragon master book 3': 'Dragon Masters',
  'edward t': 'Edward Tulane',
  geranimo: 'Geronimo Stilton',
  'girl who drank the moon': 'The Girl Who Drank the Moon',
  'gooney bird': 'Gooney Bird Greene',
  hatchet: 'Hatchet',
  'hunger games': 'The Hunger Games',
  'iron man': 'The Iron Man',
  'james the giant peach': 'James and the Giant Peach',
  'jeremy tatcher': 'Jeremy Thatcher, Dragon Hatcher',
  'jeremy thatcher': 'Jeremy Thatcher, Dragon Hatcher',
  'lightning thief': 'The Lightning Thief',
  'little prince': 'The Little Prince',
  'magic treehouse': 'Magic Tree House',
  narnia: 'The Chronicles of Narnia',
  'owl diaries a woodland wedding': 'Owl Diaries: A Woodland Wedding',
  'rats of nimh': 'Mrs. Frisby and the Rats of NIMH',
  'sideways school': 'Sideways Stories from Wayside School',
  'stepping on the cracks': 'Stepping on the Cracks',
  stonefox: 'Stone Fox',
  stonefoxe: 'Stone Fox',
  'tales of a 4th grade': 'Tales of a Fourth Grade Nothing',
  'trumpet of the swan': 'The Trumpet of the Swan',
  warriors: 'Warriors',
  'wild robot escapes': 'The Wild Robot Escapes',
  witches: 'The Witches',
  'world according to humphrey': 'The World According to Humphrey',
  'wrinkle in time': 'A Wrinkle in Time'
};
const MARKER = /novel\s*notes/i;

const bare = (name: string) =>
  name
    .toLowerCase()
    .replace(/^(the|a)\s+/, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Most of the playlist is Novel Notes, whatever its number or name is. */
export function isNovelNotes(videos: { title?: string }[]) {
  const notes = videos.filter((video) => MARKER.test(video.title || ''));
  return notes.length >= 5 && notes.length * 2 > videos.length;
}

export function readNoteTitle(title: string) {
  let name = title.split(MARKER)[0];
  const session = Number(name.match(/\bse?\s?0?(\d)\b/i)?.[1] || 0);
  const part = Number(name.match(/\bpart\s?(\d)/i)?.[1] || 0);
  name = name
    .replace(/\bse?\s?0?\d\b/gi, ' ')
    .replace(/\bpart\s?\d/gi, ' ')
    .replace(/\bv\d\b|\b20\d\d\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[\s,_-]+$/, '')
    .replace(/([^\d\s#])\s*#?(\d)$/, '$1 $2')
    .trim();
  return { name: FULL_NAMES[bare(name)] || name, session, part };
}

export function groupByBook(videos: NoteVideo[]): NoteBook[] {
  const books = new Map<string, NoteBook>();
  for (const video of videos) {
    const { name, session, part } = readNoteTitle(video.title || '');
    const key = bare(name);
    const book = books.get(key) || {
      name,
      slug: key.replace(/ /g, '-'),
      parts: []
    };
    book.parts.push({ video, session, part });
    books.set(key, book);
  }
  for (const { parts } of books.values()) {
    // "The Wild Robot Part 2" belongs with "The Wild Robot Se01 Part 1"
    const sessions = new Set(parts.map((one) => one.session).filter(Boolean));
    if (sessions.size !== 1) continue;
    for (const one of parts) if (one.part) one.session ||= [...sessions][0];
  }
  return [...books.values()]
    .map((book) => ({
      ...book,
      parts: book.parts.sort(
        (a, b) =>
          (a.session || 99) - (b.session || 99) ||
          a.part - b.part ||
          a.video.id - b.video.id
      )
    }))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}
