import API from '~/constants/URL';
import { useAppContext } from '~/contexts';
import type { AiEnergyDisplayPolicy } from '~/helpers/aiEnergyDisplay';

export type ProductionFund = (
  | {
      team: true;
      spendableUnits: number;
      availableUnits: number;
      heldUnits: number;
      spentUnits: number;
    }
  | { team: false }
) & {
  title: string;
  producerIds: number[];
  goalCents: number;
  raisedUnits: number;
  batteryUnits: number;
  sponsorUnits: number;
  canManage: boolean;
  canContribute: boolean;
  canSponsor: boolean;
  // Battery one shot costs; null while filming is unavailable.
  shotUnits: number | null;
  // The viewer's own Battery: one full one, and what's left today.
  dayUnits?: number;
  remainingUnits?: number;
  history: Array<{
    id: number;
    kind: 'battery' | 'sponsor' | 'reserve' | 'release' | 'spend' | 'refund';
    units: number;
    createdAt: number;
    mine: boolean;
    credit: boolean;
  }>;
};
export type FundingAction =
  | { goalCents: number }
  | { requestId: string; units: number }
  | { requestId: string; amountCents: number; credit: boolean };

export interface Summary {
  buildId: number;
  title: string;
  ownerId: number;
  revision: number;
  updatedAt: number;
  // Finished takes the owner hasn't watched yet.
  waiting?: number;
}
// One movie on the wall. An older server sends none of these.
export type Listed = Summary & {
  shots?: number;
  filmed?: number;
  opening?: string;
  cover?: string | null;
};
export interface Shot {
  id: number;
  title: string;
  prompt: string;
  seconds: number;
  assetId: number | null;
  // Who is in it, by character id.
  characters?: number[];
}
export interface MovieCharacter {
  id: number;
  name: string;
  looks: string;
  url: string | null;
  // Taken out of the movie; an older shot may still have them.
  removed?: boolean;
}
export type Movie = Summary & {
  canEdit: boolean;
  // Its Director also writes. Missing from an older server: only the owner.
  canWrite?: boolean;
  // Set when the story is a member's.
  director?: { id: number; username: string; joined: boolean } | null;
  producer?: string | null;
  // Its owner writes and asks; the Twinkle team picks what gets filmed.
  planning?: boolean;
  channelId: number | null;
  shots: Shot[];
  // Missing from an older server.
  characters?: MovieCharacter[];
};
export interface Take {
  id: number;
  shotId: number;
  status: 'queued' | 'rendering' | 'checking' | 'ready' | 'failed';
  url?: string;
  receivedAt?: number;
  createdAt: number;
  userId: number;
  // Filmed and checked: the owner decides before `expires`.
  waiting?: boolean;
  expires?: number;
  ended?: 'blocked' | 'expired' | 'failed';
}
export interface Library {
  takes: Take[];
  film?: {
    // One press films a shot (the producer's own movie).
    own: boolean;
    open: boolean;
    quote: { energyUnits: number; seconds: number; model: string } | null;
  };
  aiUsagePolicy?: AiEnergyDisplayPolicy;
}
export interface Version {
  revision: number;
  userId: number;
  updatedAt: number;
}
interface MovieResult {
  movie: Movie;
}
export interface ShotRequest {
  id: number;
  shotId: number;
  status: 'pending' | 'withdrawn' | 'approved' | 'returned';
  producerNote?: string;
}
export interface Catalogue {
  enabled: boolean;
  planning?: boolean;
  // Lumine can write a new movie's first shots from an idea.
  plan?: boolean;
  movies: Listed[];
}

export function useMovieRequest() {
  return useAppContext((v) => v.requestHelpers.movieRequest) as (
    userId: number,
    path: string,
    method?: 'get' | 'post' | 'put',
    data?: unknown
  ) => Promise<any>;
}
export function useMovies(userId: number, id: number) {
  const request = useMovieRequest();
  const path = '/' + id;
  return {
    fund: (): Promise<ProductionFund> => request(userId, path + '/fund'),
    updateFund: (
      body: FundingAction
    ): Promise<ProductionFund | { url: string }> =>
      request(userId, path + '/fund', 'post', body),
    list: (): Promise<Catalogue> => request(userId, ''),
    create: (title: string): Promise<MovieResult> =>
      request(userId, '', 'post', { title }),
    // The same `requestId` gets the same movie, and is paid for once.
    plan: (idea: string, requestId: string): Promise<MovieResult> =>
      request(userId, '/plan', 'post', { idea, requestId }),
    open: (): Promise<MovieResult> => request(userId, path),
    save: (
      revision: number,
      edit:
        | { shots: (Omit<Shot, 'id'> & { id?: number })[] }
        | { restoreRevision: number }
    ): Promise<MovieResult> =>
      request(userId, path, 'put', { revision, ...edit }),
    // The same `requestId` gets the same drawing, and is paid for once.
    drawCharacter: (body: {
      name: string;
      looks: string;
      requestId: string;
      replaces?: number;
    }): Promise<{ character: MovieCharacter }> =>
      request(userId, path + '/characters', 'post', body),
    useCharacter: (
      characterId: number,
      body: { replaces?: number; shotId?: number }
    ): Promise<MovieResult> =>
      request(userId, path + `/characters/${characterId}/use`, 'post', body),
    removeCharacter: (characterId: number): Promise<MovieResult> =>
      request(userId, path + `/characters/${characterId}/remove`, 'post', {}),
    requests: (): Promise<{ enabled: boolean; items: ShotRequest[] }> =>
      request(userId, path + '/proposals'),
    ask: (revision: number, shotId: number): Promise<{ item: ShotRequest }> =>
      request(userId, path + '/proposals', 'post', {
        revision,
        shotId,
        requestId: crypto.randomUUID()
      }),
    takeBack: (requestId: number): Promise<{ item: ShotRequest }> =>
      request(userId, path + '/proposals/' + requestId, 'post', {
        action: 'withdraw'
      }),
    history: (): Promise<{ versions: Version[] }> =>
      request(userId, path + '/history'),
    takes: async (): Promise<Library> => {
      const result: Library = await request(userId, path + '/takes');
      return {
        ...result,
        takes: result.takes.map((t) => ({
          ...t,
          receivedAt: Date.now(),
          url:
            (t.status === 'ready' &&
              t.url?.startsWith(`/build/movies/${id}/takes/${t.id}?`)) ||
            (t.waiting &&
              t.url?.startsWith(`/build/movies/producer/jobs/${t.id}/preview?`))
              ? API + t.url
              : undefined
        }))
      };
    },
    make: (
      shotId: number,
      body: { requestId: string; quotedUnits: number; payOwn: boolean }
    ): Promise<{ jobId: number }> =>
      request(userId, path + '/shots/' + shotId + '/make', 'post', body),
    // keep: put a finished take in its shot. pass: leave it under Takes.
    decide: (takeId: number, choice: 'keep' | 'pass'): Promise<MovieResult> =>
      request(userId, path + '/takes/' + takeId + '/' + choice, 'post', {})
  };
}

export function readyUrl(takes: Take[], shot: Shot) {
  return takes.find(
    (t) => t.id === shot.assetId && t.shotId === shot.id && t.status === 'ready'
  )?.url;
}

export function resolveMovieMediaUrl(
  path: string | undefined
): string | undefined {
  if (!path) return undefined;
  if (path.startsWith('/build/movies/')) return API + path;
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('blob:')
  ) {
    return path;
  }
  return undefined;
}

// Match the server's Project Channel access flags. A signed-in member
// often has an empty restrictions object or restrictions in other features.
export function movieAccessBlocked(raw: unknown): boolean {
  if (!raw) return false;
  try {
    const flags = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Boolean(flags?.all || flags?.build || flags?.chat);
  } catch {
    return true;
  }
}

export const isLive = (t: Take) =>
  t.status !== 'ready' && t.status !== 'failed';

export function accessLost(err: any) {
  return (
    [401, 403, 404].includes(err?.response?.status) ||
    err?.code === 'account_changed'
  );
}
