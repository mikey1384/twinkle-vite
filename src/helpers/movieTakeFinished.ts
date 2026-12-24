// A movie shot finished filming. The API sends movie_take_finished to whoever
// decides on the take (see the API's helpers/build/movieTakeNotice.ts).
export interface MovieTakeNotice {
  takeId: number;
  buildId: number;
  shotId: number;
  title: string;
  shotTitle: string;
  own: boolean;
  ready: boolean;
  blocked: boolean;
}

export const MOVIE_TAKE_FINISHED_EVENT = 'movie_take_finished';

export function normalizeMovieTakeNotice(
  value: unknown
): MovieTakeNotice | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const [takeId, buildId, shotId] = [raw.takeId, raw.buildId, raw.shotId].map(
    Number
  );
  if (![takeId, buildId, shotId].every((n) => Number.isSafeInteger(n) && n > 0))
    return null;
  return {
    takeId,
    buildId,
    shotId,
    title: String(raw.title || '').trim() || 'Your movie',
    shotTitle: String(raw.shotTitle || '').trim() || 'Your shot',
    own: Boolean(raw.own),
    ready: Boolean(raw.ready),
    blocked: Boolean(raw.blocked)
  };
}

export function movieTakeLink(notice: MovieTakeNotice) {
  return notice.own
    ? `/build/movies/${notice.buildId}?shot=${notice.shotId}`
    : '/build/movies';
}

// The page that already shows this result.
export function isMovieTakePage(pathname: string, notice: MovieTakeNotice) {
  return (
    String(pathname || '').replace(/\/$/, '') ===
    movieTakeLink(notice).split('?')[0]
  );
}

export function describeMovieTake(notice: MovieTakeNotice) {
  const shot = `“${notice.shotTitle}”`;
  if (notice.ready)
    return {
      title: 'Your shot is ready!',
      message: `${notice.title}: ${shot} is ready to watch.`,
      success: true
    };
  return {
    title: 'That shot didn’t work',
    message: notice.blocked
      ? `${notice.title}: ${shot} didn’t pass the safety check. Its Battery is back in the movie.`
      : `${notice.title}: ${shot} couldn’t be filmed. Its Battery is back in the movie.`,
    success: false
  };
}
