import type { FrameKey } from './catalog';

// Painted frames go around photos, pixel ones around pixel avatars, unless the
// member asks for another mix.
export type FrameArt = 'painted' | 'pixel';

export interface Placement {
  width: number;
  height: number;
  left: number;
  top: number;
}

// Where each drawing (public/img/avatar-frames) sits around the picture, in
// percent of the picture's own size: measured from the drawing's opening. The
// painted and small ones cover the picture's very edge, so no gap can show.
// "small" is the bolder drawing for small pictures; ring and edge color the
// thin ring used on tiny ones.
export const FRAME_ART: Record<
  FrameKey,
  { ring: string; edge: string } & Record<
    FrameArt,
    { full: Placement; small: Placement }
  >
> = {
  iron: {
    ring: '#6f7783',
    edge: '#2f1711',
    painted: {
      full: { width: 125.0, height: 126.3, left: -12.2, top: -13.4 },
      small: { width: 120.0, height: 120.7, left: -9.3, top: -10.1 }
    },
    pixel: {
      full: { width: 122.3, height: 123.7, left: -11.2, top: -10.5 },
      small: { width: 120.0, height: 120.0, left: -9.3, top: -10.1 }
    }
  },
  bronze: {
    ring: '#c98a4b',
    edge: '#5a3418',
    painted: {
      full: { width: 127.2, height: 129.1, left: -13.1, top: -15.0 },
      small: { width: 117.9, height: 118.6, left: -8.3, top: -9.5 }
    },
    pixel: {
      full: { width: 128.8, height: 128.8, left: -14.4, top: -14.4 },
      small: { width: 117.9, height: 117.9, left: -8.3, top: -9.5 }
    }
  },
  silver: {
    ring: '#d5dbe5',
    edge: '#6d7788',
    painted: {
      full: { width: 146.9, height: 144.6, left: -22.5, top: -32.1 },
      small: { width: 123.6, height: 124.5, left: -10.2, top: -17.9 }
    },
    pixel: {
      full: { width: 132.9, height: 121.6, left: -16.5, top: -10.8 },
      small: { width: 123.6, height: 123.6, left: -10.2, top: -17.9 }
    }
  },
  sapphire: {
    ring: '#4d8fe0',
    edge: '#24457f',
    painted: {
      full: { width: 126.2, height: 148.2, left: -13.1, top: -29.8 },
      small: { width: 111.3, height: 130.1, left: -5.2, top: -24.7 }
    },
    pixel: {
      full: { width: 128.1, height: 138.7, left: -13.4, top: -25.9 },
      small: { width: 111.3, height: 129.8, left: -5.2, top: -24.7 }
    }
  },
  gold: {
    ring: '#f0b93a',
    edge: '#7a5210',
    painted: {
      full: { width: 140.0, height: 146.7, left: -11.3, top: -25.9 },
      small: { width: 112.7, height: 117.5, left: -4.7, top: -15.2 }
    },
    pixel: {
      full: { width: 139.5, height: 144.4, left: -17.9, top: -21.6 },
      small: { width: 112.7, height: 117.3, left: -4.7, top: -15.2 }
    }
  },
  platinum: {
    ring: '#c9b8f2',
    edge: '#6b56a8',
    painted: {
      full: { width: 144.9, height: 150.7, left: -16.6, top: -29.4 },
      small: { width: 117.6, height: 122.0, left: -6.7, top: -15.8 }
    },
    pixel: {
      full: { width: 144.6, height: 155.9, left: -16.0, top: -29.8 },
      small: { width: 117.6, height: 122.6, left: -6.7, top: -15.8 }
    }
  }
};

// Painted files come 320 and 640 wide; the pixel one is a single tiny file.
export function frameUrl(
  frame: FrameKey,
  art: FrameArt,
  size: 'small' | '320' | '640'
) {
  const file =
    art === 'painted'
      ? `${frame}-${size}.webp`
      : size === 'small'
        ? `${frame}-small.png`
        : `${frame}.png`;
  return `/img/avatar-frames/${file}`;
}
