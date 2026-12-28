import type { AppChatReportTarget, AppReportNoun } from './appChatReport';

// What this player's app was just given by Twinkle: entries saved with
// Twinkle.sharedDb, app chat and Twinkle World chat. Twinkle's own Report button
// lists it. It stays on this page: nothing is asked for, sent or told to the app.

type ItemNoun = Exclude<AppReportNoun, 'player' | 'app'>;

export interface ShownAppItem {
  key: string;
  noun: ItemNoun;
  // 0: no Twinkle account on it (a Minecraft player)
  userId: number;
  username: string;
  // '' when the app saved no words or picture we can show, such as a score
  text: string;
  image?: string;
  // seconds
  at: number;
  target: AppChatReportTarget;
}

export interface ShownAppPerson {
  userId: number;
  username: string;
  // the newest thing they wrote: the report says why the person was picked
  item: ShownAppItem;
  alsoEntryIds: number[];
  counts: Array<[ItemNoun, number]>;
}

const MAX_ITEMS = 300;
const TEXT_MAX = 300;
const ALSO_MAX = 10;
const TITLE_FIELDS = ['title', 'name', 'caption', 'subject'];
const TEXT_FIELDS = ['text', 'message', 'body', 'content', 'comment', 'reply', 'review', 'description', 'note', 'caption', 'bio'];
const UPLOADS = 'https://d3jvoamd2k4p0s.cloudfront.net/attachments/build-runtime/';
const PICTURE = /\.(?:png|jpe?g|gif|webp)$/i;

const words = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
// an account made in one app is saved as "name~<app id>"
const displayName = (value: unknown) => String(value || '').replace(/~\d+$/, '');

function firstField(data: Record<string, unknown>, names: string[], except?: string) {
  return names.find((name) => name !== except && words(data[name]));
}

// The website shows and the server keeps only pictures this app uploaded.
function pictureIn(data: Record<string, unknown>, buildId: number) {
  for (const [field, value] of Object.entries(data)) {
    const path = words(value);
    const url = path.startsWith(`${buildId}/`) ? UPLOADS + path : path;
    if (url.startsWith(`${UPLOADS}${buildId}/`) && PICTURE.test(url) && !url.includes('..')) return { field, url };
  }
  return null;
}

function entryItem(entry: any, topicName: unknown, buildId: number): ShownAppItem | null {
  const entryId = Number(entry?.id);
  const userId = Number(entry?.claimedByUserId || 0) || Number(entry?.userId || 0);
  if (!entryId || !userId) return null;
  const data = entry.data && typeof entry.data === 'object' && !Array.isArray(entry.data) ? entry.data : {};
  const picture = pictureIn(data, buildId);
  const titleField = firstField(data, TITLE_FIELDS);
  const textField =
    firstField(data, TEXT_FIELDS, titleField) ||
    // an app's own name for it: something that reads like a sentence
    Object.keys(data).find((name) => name !== titleField && /\S\s+\S/.test(words(data[name])));
  const kind: ItemNoun = /comment|repl(?:y|ies)/i.test(String(topicName || entry.topicName || ''))
    ? 'comment'
    : picture
      ? 'picture'
      : 'post';
  return {
    key: `entry:${entryId}`,
    noun: kind,
    userId,
    // once claimed, an entry is its claimer's, whose name isn't on it
    username: userId === Number(entry.userId) ? displayName(entry.username) : '',
    text: [titleField, textField]
      .map((field) => (field ? words(data[field]) : ''))
      .filter(Boolean)
      .join('\n')
      .slice(0, TEXT_MAX),
    image: picture?.url,
    at: Number(entry.createdAt || 0),
    target: { source: 'entry', entryId, kind, titleField, textField, imageField: picture?.field }
  };
}

function messageItem(message: any): ShownAppItem | null {
  const messageId = Number(message?.id);
  if (!messageId || !message.roomKey || !message.userId || (message.role || 'user') !== 'user') return null;
  return {
    key: `chat:${messageId}`,
    noun: 'message',
    userId: Number(message.userId),
    username: displayName(message.username),
    text: words(message.text).slice(0, TEXT_MAX),
    at: Number(message.createdAt || 0),
    target: { source: 'app', roomKey: String(message.roomKey), messageId }
  };
}

function minecraftItem(event: any): ShownAppItem | null {
  const at = Date.parse(event?.at || '');
  if (!['chat', 'web'].includes(event?.kind) || !event.seq || !event.text || !at) return null;
  return {
    key: `mc:${event.seq}:${event.at}`,
    noun: 'message',
    userId: Number(event.userId || 0),
    username: String(event.name || ''),
    text: words(event.text).slice(0, TEXT_MAX),
    at: Math.floor(at / 1000),
    target: { source: 'minecraft', seq: Number(event.seq), at: String(event.at) }
  };
}

const listOf = (value: unknown) => (Array.isArray(value) ? value : []);

export function createShownAppItems() {
  // oldest hand-over first
  const items = new Map<string, ShownAppItem>();

  function add(found: Array<ShownAppItem | null>) {
    for (const item of found) {
      if (!item) continue;
      items.delete(item.key);
      items.set(item.key, item);
    }
    for (const key of items.keys()) {
      if (items.size <= MAX_ITEMS) break;
      items.delete(key);
    }
  }

  // Never throws: this runs while the app's own request is answered.
  function quietly(work: () => void) {
    try {
      work();
    } catch {
      // the list only misses this one
    }
  }

  return {
    clear: () => items.clear(),
    /** An answer Twinkle is about to give the app. */
    record({ type, payload, response, buildId }: { type: string; payload: any; response: any; buildId: number }) {
      quietly(() => {
        if (/^shared-db:(?:get-entries|query-entries|get-entries-by-ids|add-entry|claim-entry)$/.test(type)) {
          add([...listOf(response?.entries), response?.entry].map((entry) => entryItem(entry, payload?.topicName, buildId)));
        } else if (type === 'chat:list-messages') {
          add(listOf(response?.messages).map(messageItem));
        } else if (type === 'minecraft:chat' || type === 'minecraft:chat-history') {
          add(listOf(response?.events).map(minecraftItem));
        }
      });
    },
    /** A live chat event on its way to the app. */
    recordChatEvent(event: any) {
      quietly(() => {
        if (event?.type === 'message.created') add([messageItem(event.message)]);
        if (event?.type === 'message.deleted') items.delete(`chat:${Number(event.messageId)}`);
      });
    },
    /** Newest first, without the player's own. */
    list(viewerId: number) {
      const others = [...items.values()]
        .filter((item) => item.userId !== viewerId)
        .reverse()
        .sort((a, b) => b.at - a.at);
      const people = new Map<number, ShownAppPerson>();
      for (const item of others) {
        if (!item.userId || !item.username) continue;
        const person = people.get(item.userId);
        const seen = person || { userId: item.userId, username: item.username, item, alsoEntryIds: [], counts: [] };
        if (!person) people.set(item.userId, seen);
        if (!isShowable(item)) continue;
        // something with words says more than a score
        if (!isShowable(seen.item)) seen.item = item;
        const count = seen.counts.find(([noun]) => noun === item.noun);
        if (count) count[1] += 1;
        else seen.counts.push([item.noun, 1]);
        if (item.target.source === 'entry' && item !== seen.item && seen.alsoEntryIds.length < ALSO_MAX) {
          seen.alsoEntryIds.push(item.target.entryId);
        }
      }
      return { items: others.filter(isShowable), people: [...people.values()] };
    }
  };
}

const isShowable = (item: ShownAppItem) => Boolean(item.text || item.image);

export type ShownAppItems = ReturnType<typeof createShownAppItems>;
export type ShownAppList = ReturnType<ShownAppItems['list']>;
