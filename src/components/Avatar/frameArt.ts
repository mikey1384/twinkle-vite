import type { CSSProperties } from 'react';
import type { AiFrameKey, FrameKey } from './frames';

// Painted frames go around photos, pixel ones around pixel avatars, unless the
// member asks for another mix.
export type FrameArt = 'painted' | 'pixel';

export interface Placement {
  width: number;
  height: number;
  left: number;
  top: number;
}

// Where each drawing (public/img/xp-frames) sits around the picture, in
// percent of the picture's own size: measured from the drawing's opening. The
// painted and small ones cover the picture's very edge, so no gap can show.
// "small" is the bolder drawing for small pictures; ring and edge color the
// thin ring used on tiny ones. The AI members' frame has no pixel drawing: they
// always show a photo.
interface Drawings {
  full: Placement;
  small: Placement;
}
// The lit metal rim a frame can add around its owner's profile card.
interface CardGlow {
  metal: string;
  edge: string;
  halo: string;
}
interface Colors {
  ring: string;
  edge: string;
  card?: CardGlow;
}
export const FRAME_ART: Record<
  FrameKey,
  Colors & Record<FrameArt, Drawings>
> &
  Record<AiFrameKey, Colors & { painted: Drawings; pixel?: undefined }> = {
  black: {
    ring: '#333333',
    edge: '#9aa0a8',
    painted: {
      full: { width: 129.7, height: 131.3, left: -14.1, top: -15.8 },
      small: { width: 121.0, height: 121.5, left: -10.0, top: -9.8 }
    },
    pixel: {
      full: { width: 129.7, height: 130.9, left: -14.1, top: -15.8 },
      small: { width: 121.0, height: 121.0, left: -10.0, top: -9.8 }
    }
  },
  rose: {
    ring: '#df0066',
    edge: '#7d0039',
    painted: {
      full: { width: 121.4, height: 152.4, left: -9.4, top: -37.4 },
      small: { width: 105.7, height: 127.9, left: -2.6, top: -22.8 }
    },
    pixel: {
      full: { width: 121.4, height: 152.0, left: -9.4, top: -37.4 },
      small: { width: 105.7, height: 127.7, left: -2.6, top: -22.8 }
    }
  },
  purple: {
    ring: '#981ceb',
    edge: '#4f0d7c',
    painted: {
      full: { width: 132.0, height: 161.0, left: -15.8, top: -30.6 },
      small: { width: 116.4, height: 125.9, left: -7.8, top: -14.7 }
    },
    pixel: {
      full: { width: 132.0, height: 161.5, left: -15.8, top: -30.6 },
      small: { width: 116.4, height: 126.1, left: -7.8, top: -14.7 }
    }
  },
  darkBlue: {
    ring: '#0046c3',
    edge: '#00245f',
    painted: {
      full: { width: 149.7, height: 146.6, left: -23.4, top: -33.3 },
      small: { width: 120.1, height: 120.4, left: -9.1, top: -14.9 }
    },
    pixel: {
      full: { width: 149.7, height: 147.1, left: -23.4, top: -33.3 },
      small: { width: 120.1, height: 120.1, left: -9.1, top: -14.9 }
    }
  },
  vantaBlack: {
    ring: '#000000',
    edge: '#e4e8ee',
    painted: {
      full: { width: 127.3, height: 153.1, left: -13.5, top: -33.0 },
      small: { width: 108.0, height: 129.4, left: -3.8, top: -25.7 }
    },
    pixel: {
      full: { width: 127.3, height: 153.1, left: -13.5, top: -33.0 },
      small: { width: 108.0, height: 128.2, left: -3.8, top: -25.7 }
    }
  },
  red: {
    ring: '#ff4136',
    edge: '#8f1a12',
    painted: {
      full: { width: 152.7, height: 158.1, left: -25.2, top: -37.4 },
      small: { width: 109.0, height: 122.9, left: -3.8, top: -19.5 }
    },
    pixel: {
      full: { width: 152.7, height: 157.8, left: -25.2, top: -37.4 },
      small: { width: 109.0, height: 122.6, left: -3.8, top: -19.5 }
    }
  },
  gold: {
    ring: '#f0b93a',
    edge: '#7a5210',
    painted: {
      full: { width: 140.0, height: 146.7, left: -11.3, top: -25.9 },
      small: { width: 112.7, height: 117.5, left: -1.7, top: -15.2 }
    },
    pixel: {
      full: { width: 139.5, height: 144.4, left: -17.9, top: -21.6 },
      small: { width: 112.7, height: 117.3, left: -1.7, top: -15.2 }
    }
  },
  platinum: {
    ring: '#d5dce1',
    edge: '#68747e',
    // Polished platinum lit by its diamonds. The metal is neutral: only the halo
    // carries a color.
    card: {
      metal:
        'conic-gradient(from 300deg, #fdfcfa, #c9c6c1 8%, #8b8781 15%, #e9e6e1 22%, #fff 27%, #b9b5af 36%, #7d7974 44%, #d8d5d0 52%, #fdfcfa 58%, #a9a59f 68%, #8b8781 74%, #efece8 84%, #fdfcfa)',
      edge: '#77736d',
      halo: 'rgba(166, 182, 190, 0.85)'
    },
    painted: {
      full: { width: 145.2, height: 150.8, left: -16.7, top: -29.5 },
      small: { width: 117.5, height: 121.9, left: -4.6, top: -15.8 }
    },
    pixel: {
      full: { width: 144.6, height: 155.9, left: -16.0, top: -29.8 },
      small: { width: 117.6, height: 122.6, left: -4.7, top: -15.8 }
    }
  },
  zero: {
    ring: '#ff8c00',
    edge: '#3b3e44',
    painted: {
      full: { width: 120.2, height: 130.9, left: -9.8, top: -18.5 },
      small: { width: 110.3, height: 121.0, left: -5.1, top: -14.3 }
    }
  },
  ciel: {
    ring: '#ff69b4',
    edge: '#3b3e44',
    painted: {
      full: { width: 120.2, height: 130.9, left: -9.8, top: -18.5 },
      small: { width: 110.3, height: 121.0, left: -5.1, top: -14.3 }
    }
  },
  lumine: {
    ring: '#00c8e2',
    edge: '#3b3e44',
    painted: {
      full: { width: 120.2, height: 130.9, left: -9.8, top: -18.5 },
      small: { width: 110.3, height: 121.0, left: -5.1, top: -14.3 }
    }
  }
};

// The profile card's rim and glow. A band of white light between the two keeps
// a pale halo from looking like an ordinary shadow on a white page.
export function cardGlowStyle(
  frame?: FrameKey | AiFrameKey | null
): CSSProperties | null {
  const card = frame && FRAME_ART[frame]?.card;
  if (!card) return null;
  return {
    // The rim goes outside the content, so nothing in the card reflows when the
    // owner's look arrives after the card has opened.
    boxSizing: 'content-box',
    border: '3px solid transparent',
    background: `linear-gradient(#fff, #fff) padding-box, ${card.metal} border-box`,
    boxShadow: `0 0 0 1px ${card.edge}, 0 0 6px 5px #fff, 0 0 22px 10px ${card.halo}`
  };
}

// Painted files come 320 and 640 wide, and the small drawing 176 and 400; a pixel
// one is a single tiny file.
export function frameUrl(
  frame: FrameKey | AiFrameKey,
  art: FrameArt,
  size: 'small' | 'small-400' | '320' | '640'
) {
  const file =
    art === 'painted'
      ? `${frame}-${size}.webp`
      : size.startsWith('small')
        ? `${frame}-small.png`
        : `${frame}.png`;
  return `/img/xp-frames/${file}`;
}
