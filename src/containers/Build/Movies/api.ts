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
}
export interface Shot {
  id: number;
  title: string;
  prompt: string;
  seconds: number;
  assetId: number | null;
}
export type Movie = Summary & {
  canEdit: boolean;
  channelId: number | null;
  shots: Shot[];
};
export interface Take {
  id: number;
  shotId: number;
  status: 'queued' | 'rendering' | 'checking' | 'ready' | 'failed';
  url?: string;
  receivedAt?: number;
  createdAt: number;
  userId: number;
}
export interface Library {
  takes: Take[];
  enabled: boolean;
  quote?: { energyUnits: number; seconds: number; model: string };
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
export interface Catalogue {
  enabled: boolean;
  movies: Summary[];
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
    open: (): Promise<MovieResult> => request(userId, path),
    save: (
      revision: number,
      edit:
        | { shots: (Omit<Shot, 'id'> & { id?: number })[] }
        | { restoreRevision: number }
    ): Promise<MovieResult> =>
      request(userId, path, 'put', { revision, ...edit }),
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
            t.status === 'ready' &&
            t.url?.startsWith(`/build/movies/${id}/takes/${t.id}?`)
              ? API + t.url
              : undefined
        }))
      };
    },
    generate: (body: {
      revision: number;
      shotId: number;
      requestId: string;
      energyUnits: number;
      funding?: 'movie';
    }): Promise<{ id: number }> =>
      request(userId, path + '/takes', 'post', body)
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
