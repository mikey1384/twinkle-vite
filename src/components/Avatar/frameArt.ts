import type { FrameKey } from './catalog';

// Where each frame drawing (public/img/avatar-frames) sits around the picture,
// in percent of the picture's own size: measured from the drawing's opening.
// ring and edge color the thin ring used on small pictures.
export const FRAME_ART: Record<
  FrameKey,
  { width: number; left: number; top: number; ring: string; edge: string }
> = {
  iron: {
    width: 122.3,
    left: -11.2,
    top: -10.5,
    ring: '#6f7783',
    edge: '#2f1711'
  },
  bronze: {
    width: 128.8,
    left: -14.4,
    top: -14.4,
    ring: '#c98a4b',
    edge: '#5a3418'
  },
  silver: {
    width: 132.9,
    left: -16.5,
    top: -10.8,
    ring: '#d5dbe5',
    edge: '#6d7788'
  },
  sapphire: {
    width: 128.1,
    left: -13.4,
    top: -25.9,
    ring: '#4d8fe0',
    edge: '#24457f'
  },
  gold: {
    width: 139.5,
    left: -17.9,
    top: -21.6,
    ring: '#f0b93a',
    edge: '#7a5210'
  },
  platinum: {
    width: 144.6,
    left: -16.0,
    top: -29.8,
    ring: '#c9b8f2',
    edge: '#6b56a8'
  }
};
