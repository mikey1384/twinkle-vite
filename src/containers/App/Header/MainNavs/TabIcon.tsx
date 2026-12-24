import React from 'react';
import Icon from '~/components/Icon';

// The tab bar's own icons, on a 24 grid. A tab at rest is a grey outline; the
// open one, or one with something new, is filled like a comic panel.
type Part = [path: string, fill: string, kind?: 'line' | 'pole' | 'open' | 'bar' | 'chain'];
interface Drawing {
  parts: Part[];
  // Lumine's spark: only for finding and making (search, the rocket), never a
  // general decoration (Mikey, 2026-12-24)
  star?: [x: number, y: number, r: number];
  tilt?: boolean;
}

const INK = '#0b0a1f';
const RED = '#f43736';
const ORANGE = '#ffb21a';
const YELLOW = '#ffe12a';
const GREEN = '#2fbf5b';
const TEAL = '#19c7a6';
const SKY = '#38c6f4';
const BLUE = '#2f9bff';
const PURPLE = '#8f7bff';
const PINK = '#ff7ab8';

const BUBBLE = 'M5.4 3.4H18.6A3 3 0 0 1 21.6 6.4V13.6A3 3 0 0 1 18.6 16.6H11.4L6 21V16.6H5.4A3 3 0 0 1 2.4 13.6V6.4A3 3 0 0 1 5.4 3.4Z';
const CHECK = 'M8 12.4L10.9 15.3L16.2 9.2';

const DRAWINGS: Record<string, Drawing> = {
  home: {
    parts: [
      ['M12 3.2L21 11.2H18.8V20.4H5.2V11.2H3Z', RED],
      ['M9.6 20.4V14.2H14.4V20.4Z', YELLOW]
    ]
  },
  search: {
    parts: [
      ['M14.6 14.6L20.6 20.6', ORANGE, 'line'],
      ['M3 9.8a6.8 6.8 0 1 0 13.6 0a6.8 6.8 0 1 0-13.6 0Z', SKY]
    ],
    star: [9.8, 9.8, 3.8]
  },
  comments: {
    parts: [
      ['M15.5 9.6H18.6A2.9 2.9 0 0 1 21.5 12.5V15.6A2.9 2.9 0 0 1 19.8 18.2L20.6 21.4L16.6 18.6H12.4A2.9 2.9 0 0 1 9.5 15.7V12Z', PINK],
      ['M5.6 2.8H13.6A3.2 3.2 0 0 1 16.8 6V10.6A3.2 3.2 0 0 1 13.6 13.8H8.6L4 17.2L4.6 13.6A3.2 3.2 0 0 1 2.4 10.6V6A3.2 3.2 0 0 1 5.6 2.8Z', BLUE],
      ['M6.3 8.3H6.31M9.6 8.3H9.61M12.9 8.3H12.91', '', 'open']
    ]
  },
  'rocket-launch': {
    tilt: true,
    parts: [
      ['M10 18.6H14L12 23Z', ORANGE],
      ['M8.4 10.6L4.4 15V19L8.6 17.2Z', RED],
      ['M15.6 10.6L19.6 15V19L15.4 17.2Z', RED],
      ['M12 .8C16.4 4.6 16.8 11 15.6 17.4H8.4C7.2 11 7.6 4.6 12 .8Z', PURPLE]
    ],
    star: [12, 9.4, 3.2]
  },
  tasks: {
    parts: [
      ['M2.4 21.2L10 12.6L12.6 15.4L14.8 13.4L21.6 21.2Z', GREEN],
      ['M9.4 2.4V14', '', 'pole'],
      ['M9.6 2.6C13 .9 16 4.4 21.4 2.6L19.2 6.6L21.4 10.8C16 12.4 13 8.9 9.6 10.6Z', RED]
    ]
  },
  clone: {
    parts: [
      ['M5 7.4H4.6A1.8 1.8 0 0 0 2.8 9.2V19.4A1.8 1.8 0 0 0 4.6 21.2H14.8A1.8 1.8 0 0 0 16.6 19.4V19', '', 'open'],
      ['M9.4 2.8H19.2A2 2 0 0 1 21.2 4.8V14.6A2 2 0 0 1 19.2 16.6H9.4A2 2 0 0 1 7.4 14.6V4.8A2 2 0 0 1 9.4 2.8Z', TEAL]
    ]
  },
  bars: {
    parts: [
      ['M4 5.6H20', '', 'bar'],
      ['M4 12H16', '', 'bar'],
      ['M4 18.4H20', '', 'bar']
    ]
  },
  user: {
    parts: [
      ['M3.4 21.2C3.4 16.4 7 14 12 14S20.6 16.4 20.6 21.2Z', BLUE],
      ['M7 7.6a5 5 0 1 0 10 0a5 5 0 1 0-10 0Z', ORANGE]
    ]
  },
  'user-group-crown': {
    parts: [
      ['M4.4 21.2C4.4 17.2 7.6 15.2 12 15.2S19.6 17.2 19.6 21.2Z', PURPLE],
      ['M8 11.6a4 4 0 1 0 8 0a4 4 0 1 0-8 0Z', ORANGE],
      ['M6.6 8.4L5.6 2.4L9.2 5L12 1.8L14.8 5L18.4 2.4L17.4 8.4Z', YELLOW]
    ]
  },
  film: {
    parts: [
      ['M4.4 4.4H19.6A2 2 0 0 1 21.6 6.4V17.6A2 2 0 0 1 19.6 19.6H4.4A2 2 0 0 1 2.4 17.6V6.4A2 2 0 0 1 4.4 4.4Z', RED],
      ['M9.6 8.2L16 12L9.6 15.8Z', YELLOW]
    ]
  },
  'cards-blank': {
    parts: [
      ['M10.6 3.4L19.8 5.4A1.6 1.6 0 0 1 21 7.3L18.6 18.4A1.6 1.6 0 0 1 16.7 19.6L10 18.2Z', PINK],
      ['M4.6 2.8H12A1.8 1.8 0 0 1 13.8 4.6V19.4A1.8 1.8 0 0 1 12 21.2H4.6A1.8 1.8 0 0 1 2.8 19.4V4.6A1.8 1.8 0 0 1 4.6 2.8Z', PURPLE],
      ['M8.3 8.4L10.8 12L8.3 15.6L5.8 12Z', YELLOW]
    ]
  },
  'book-open': {
    parts: [
      ['M12 6.4C9.4 4.2 6 3.8 2.4 4.4V18.6C6 18 9.4 18.4 12 20.6Z', SKY],
      ['M12 6.4C14.6 4.2 18 3.8 21.6 4.4V18.6C18 18 14.6 18.4 12 20.6Z', YELLOW]
    ]
  },
  book: {
    parts: [
      ['M6.4 2.8H19.6V21.2H6.4A2.4 2.4 0 0 1 4 18.8V5.2A2.4 2.4 0 0 1 6.4 2.8Z', TEAL],
      ['M4.2 18.4A2.4 2.4 0 0 1 6.4 16.6H19.6', '', 'open'],
      ['M8.6 7.6H15M8.6 11.4H12.6', '', 'open']
    ]
  },
  bolt: { parts: [['M13.6 1.8L4 13.6H10.6L9 22.2L20 9.6H13Z', YELLOW]] },
  'clipboard-check': {
    parts: [
      ['M6 4.4H18A1.8 1.8 0 0 1 19.8 6.2V19.6A1.8 1.8 0 0 1 18 21.4H6A1.8 1.8 0 0 1 4.2 19.6V6.2A1.8 1.8 0 0 1 6 4.4Z', SKY],
      ['M8.6 2.6H15.4V6.4H8.6Z', ORANGE],
      ['M8.2 13.6L10.9 16.3L15.8 10.8', '', 'open']
    ]
  },
  trophy: {
    parts: [
      ['M6.6 5H2.8C2.8 9.2 4.4 11.4 7.8 11.8M17.4 5H21.2C21.2 9.2 19.6 11.4 16.2 11.8', '', 'open'],
      ['M12 14V18.4', '', 'pole'],
      ['M7.4 18.2H16.6V21.2H7.4Z', RED],
      ['M6.4 2.8H17.6V8.4A5.6 5.6 0 0 1 6.4 8.4Z', ORANGE]
    ]
  },
  'check-circle': {
    parts: [
      ['M2.8 12a9.2 9.2 0 1 0 18.4 0a9.2 9.2 0 1 0-18.4 0Z', GREEN],
      [CHECK, '', 'open']
    ]
  },
  'pencil-alt': {
    parts: [
      ['M15.4 3.4L20.6 8.6L8.4 20.8L2.6 21.4L3.2 15.6Z', YELLOW],
      ['M15.4 3.4L17 1.9A1.6 1.6 0 0 1 19.2 1.9L22.1 4.8A1.6 1.6 0 0 1 22.1 7L20.6 8.6Z', PINK]
    ]
  },
  share: { parts: [['M13.4 3.4L22 11L13.4 18.6V14.2C8.2 14.2 5 15.8 2.4 20.4C2.6 12.6 6.8 8 13.4 7.8Z', BLUE]] },
  'comment-alt': {
    parts: [
      [BUBBLE, BLUE],
      ['M7.6 10H7.61M12 10H12.01M16.4 10H16.41', '', 'open']
    ]
  },
  wrench: {
    parts: [
      ['M20.8 6.4A5.6 5.6 0 0 1 13.4 12.4L6.6 20.2A2.6 2.6 0 0 1 2.9 16.5L10.8 9.8A5.6 5.6 0 0 1 16.8 2.4L14.2 5.6L15 8.4L17.8 9.2Z', SKY]
    ]
  },
  'spell-check': {
    parts: [
      ['M4.2 3.4H19.8A1.8 1.8 0 0 1 21.6 5.2V18.8A1.8 1.8 0 0 1 19.8 20.6H4.2A1.8 1.8 0 0 1 2.4 18.8V5.2A1.8 1.8 0 0 1 4.2 3.4Z', PINK],
      ['M7.2 16.4L10 7.6L12.8 16.4M8.3 13.4H11.7M15 14L16.4 15.6L18.4 12.4', '', 'open']
    ]
  },
  compass: {
    parts: [
      ['M2.8 12a9.2 9.2 0 1 0 18.4 0a9.2 9.2 0 1 0-18.4 0Z', SKY],
      ['M17 7L13.8 13.8L7 17L10.2 10.2Z', RED]
    ]
  },
  newspaper: {
    parts: [
      ['M6 4H21.4V18.2A2.2 2.2 0 0 1 19.2 20.4H4.8A2.2 2.2 0 0 1 2.6 18.2V9H6V18', YELLOW],
      ['M9.4 7.6H18V11.6H9.4Z', RED],
      ['M9.6 15.8H17.8', '', 'open']
    ]
  },
  sparkles: {
    parts: [
      [starPath(9.4, 13.4, 8), YELLOW],
      [starPath(18.4, 6, 4.4), PINK]
    ]
  },
  'exchange-alt': {
    parts: [
      ['M2.6 9.8V6.2H14.4V2.6L21.4 8L14.4 13.4V9.8Z', GREEN],
      ['M21.4 14.2V17.8H9.6V21.4L2.6 16L6.4 13.1L9.6 14.2Z', ORANGE]
    ]
  },
  link: {
    parts: [
      ['M10.4 7.2L13.4 4.2A4.5 4.5 0 0 1 19.8 10.6L16.8 13.6', TEAL, 'chain'],
      ['M13.6 16.8L10.6 19.8A4.5 4.5 0 0 1 4.2 13.4L7.2 10.4', PURPLE, 'chain'],
      ['M9 15L15 9', '', 'open']
    ]
  },
  image: {
    parts: [
      ['M4.4 3.6H19.6A2 2 0 0 1 21.6 5.6V18.4A2 2 0 0 1 19.6 20.4H4.4A2 2 0 0 1 2.4 18.4V5.6A2 2 0 0 1 4.4 3.6Z', SKY],
      ['M2.8 18.6L8.6 11.4L13 16.4L15.6 13.8L21 19.4', GREEN],
      ['M14.4 8a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0Z', YELLOW]
    ]
  },
  star: {
    parts: [['M12 2.2L15 8.7L22 9.5L16.8 14.3L18.2 21.4L12 17.8L5.8 21.4L7.2 14.3L2 9.5L9 8.7Z', YELLOW]]
  },
  lightbulb: {
    parts: [
      ['M9 17.4H15V21.4H9Z', SKY],
      ['M12 2.4A7 7 0 0 1 16 15C15.3 15.6 15 16.4 15 17.4H9C9 16.4 8.7 15.6 8 15A7 7 0 0 1 12 2.4Z', YELLOW]
    ]
  }
};

export default function TabIcon({
  icon,
  lit,
  dot,
  className
}: {
  icon?: string;
  lit?: boolean;
  dot?: boolean;
  className?: string;
}) {
  const drawing = Object.hasOwn(DRAWINGS, icon || '') ? DRAWINGS[icon || ''] : undefined;
  if (!drawing) return <Icon className={className} icon={icon} />;
  const { parts, star, tilt } = drawing;
  return (
    <svg
      className={className}
      viewBox="1.3 1.3 21.4 21.4"
      aria-hidden="true"
      style={{ width: '1.2em', height: '1.2em', margin: '-0.1em', flexShrink: 0, overflow: 'visible' }}
    >
      <g
        transform={tilt ? 'rotate(42 12 12)' : undefined}
        stroke={lit ? INK : 'currentColor'}
        strokeWidth={1.8}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {parts.map(([path, color, kind]) =>
          kind === 'line' || kind === 'chain' ? (
            <React.Fragment key={path}>
              <path d={path} fill="none" strokeWidth={5} />
              <path d={path} fill="none" strokeWidth={1.7} stroke={lit ? color : '#fff'} />
            </React.Fragment>
          ) : (
            <path
              key={path}
              d={path}
              strokeWidth={kind === 'bar' ? 3 : kind ? 2.2 : undefined}
              fill={kind ? 'none' : lit ? color : '#fff'}
            />
          )
        )}
        {star && (
          <path
            d={starPath(...star)}
            // it stays upright when the drawing is tilted
            transform={tilt ? `rotate(-42 ${star[0]} ${star[1]})` : undefined}
            fill={lit ? YELLOW : 'currentColor'}
            stroke="none"
          />
        )}
      </g>
      {dot && <circle cx={21} cy={3} r={3.4} fill={RED} stroke="#fff" strokeWidth={1.6} />}
    </svg>
  );
}

function starPath(x: number, y: number, r: number) {
  const k = r * 0.26;
  return `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`;
}
