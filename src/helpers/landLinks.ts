import { ALLOWED_TWINKLE_HOSTS } from './newspaperLinks';

export const EXPLORERS_BUILD_ID = 363;

export interface LandLink {
  buildId: number;
  region: string;
  receiptId: number;
  path: string;
}

export interface LandCard {
  receiptId: number;
  region: string;
  worldName: string;
  name: string | null;
  owner?: null;
  pictureUrl: string | null;
  people: number;
  path: string;
}

// The link Twinkle Explorers gives a land's owner to share:
// /app/363/visit-<world>-<claim id>. The claim id names one owner's claim, so
// the link ends with it and never leads to the next owner.
export function parseLandLink(src: unknown): LandLink | null {
  const raw = String(src ?? '').trim();
  if (!raw || raw.startsWith('//') || /[\s\\]/.test(raw)) return null;
  try {
    const url = new URL(
      raw.startsWith('www.') ? `https://${raw}` : raw,
      'https://www.twin-kle.com'
    );
    if (
      !/^https?:$/.test(url.protocol) ||
      !ALLOWED_TWINKLE_HOSTS.has(url.hostname.toLowerCase()) ||
      url.username ||
      url.password
    )
      return null;
    const match =
      /^\/app\/363\/visit-([a-z0-9-]{1,64})-([1-9]\d{0,14})\/?$/.exec(
        url.pathname
      );
    if (!match) return null;
    return {
      buildId: EXPLORERS_BUILD_ID,
      region: match[1],
      receiptId: Number(match[2]),
      path: url.pathname.replace(/\/$/, '')
    };
  } catch {
    return null;
  }
}

// The game counts a visit from this card as "from a post". Anything else that
// opens the same link (chat outside Twinkle, a new tab) is "from a link".
export function landVisitState(land: LandLink) {
  return {
    buildLaunchTarget: {
      source: 'deepLink',
      target: { path: land.path.split('/').pop(), from: 'post' }
    }
  };
}

// Somebody opened the game with a land link. The game welcomes a guest there and
// offers an account itself, so the "Sign in" bar stays away.
export function isLandVisitTarget(
  buildId: unknown,
  launchTarget: { target?: unknown } | null | undefined
) {
  const path = (launchTarget?.target as { path?: unknown } | undefined)?.path;
  return (
    Number(buildId) === EXPLORERS_BUILD_ID &&
    typeof path === 'string' &&
    /^visit-[a-z0-9-]{1,64}-[1-9]\d{0,14}\/?$/.test(path)
  );
}

export function landPeopleLine(people: number) {
  if (!(people > 0)) return '';
  return people === 1
    ? '1 person visited this week'
    : `${people.toLocaleString('en-US')} people visited this week`;
}
