export interface PublicGroupPreview {
  pathId: number;
  channelName: string;
  thumbPath: string | null;
  memberCount: number;
  project?: { thumbnailUrl: string | null };
}

// InternalComponent has already resolved the site host. Do not interpret a
// subchannel, collection, external host or query parameter as a chat room.
export function publicGroupLinkId(src: string) {
  const match = /^\/chat\/([1-9]\d*)\/?(?:[?#].*)?$/.exec(src);
  const id = Number(match?.[1]);
  return Number.isSafeInteger(id) ? id : null;
}

type Lookup = (ids: number[]) => Promise<PublicGroupPreview[]>;
type Resolve = (preview?: PublicGroupPreview) => void;

// Share a render's requests and any still in flight. No completed response
// survives in this queue, including when the next viewer is the same user.
export function createPreviewQueue() {
  const pending = new Map<number, Map<number, Promise<PublicGroupPreview | undefined>>>();
  const queued = new Map<number, Map<number, Resolve>>();

  function read(viewerId: number, pathId: number, lookup: Lookup) {
    let requests = pending.get(viewerId);
    if (!requests) pending.set(viewerId, (requests = new Map()));
    const existing = requests.get(pathId);
    if (existing) return existing;
    let batch = queued.get(viewerId);
    if (!batch) {
      queued.set(viewerId, (batch = new Map()));
      const current = batch;
      queueMicrotask(async () => {
        if (queued.get(viewerId) === current) queued.delete(viewerId);
        const ids = [...current.keys()];
        for (let i = 0; i < ids.length; i += 32) {
          const page = ids.slice(i, i + 32);
          const previews = new Map<number, PublicGroupPreview>();
          try {
            for (const row of await lookup(page)) previews.set(row.pathId, row);
          } catch {
            // Network, authorization and deployment failures keep a plain link.
          }
          for (const id of page) {
            requests.delete(id);
            current.get(id)?.(previews.get(id));
          }
        }
        if (!requests.size && pending.get(viewerId) === requests) pending.delete(viewerId);
      });
    }
    const request = new Promise<PublicGroupPreview | undefined>(resolve => {
      batch.set(pathId, resolve);
    });
    requests.set(pathId, request);
    return request;
  }

  return { read };
}
