import React from 'react';
import { css, cx } from '@emotion/css';
import type { SparkForumIconName } from '~/helpers/subjectSparkForum';

// Line icons from the approved Phase 2 preview, kept inline so the forum
// never depends on which Font Awesome glyphs are registered.
const PATHS: Record<SparkForumIconName, React.ReactNode> = {
  pin: (
    <>
      <path d="M9 3h6l-1 6 3.5 3.5h-11L10 9z" />
      <path d="M12 12.5V21" />
    </>
  ),
  tag: (
    <>
      <path d="M3 12V4.5A1.5 1.5 0 0 1 4.5 3H12l9 9-9 9z" />
      <circle cx="7.5" cy="7.5" r="1.4" />
    </>
  ),
  scroll: (
    <>
      <path d="M7 4h10.5A2.5 2.5 0 0 1 20 6.5v0A2.5 2.5 0 0 1 17.5 9H17v9.5a2.5 2.5 0 0 1-2.5 2.5H6" />
      <path d="M7 4a2.5 2.5 0 0 0-2.5 2.5V18a3 3 0 0 0 3 3" />
      <path d="M9.5 9h4.5M9.5 12.5h4.5M9.5 16h3" />
    </>
  ),
  hall: (
    <>
      <path d="M3 9.5 12 4l9 5.5" />
      <path d="M5.5 10v8M10 10v8M14 10v8M18.5 10v8" />
      <path d="M3.5 20.5h17" />
    </>
  ),
  folders: (
    <>
      <path d="M3 7.5A2 2 0 0 1 5 5.5h4l2 2h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="M3 11h18" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.2a8.8 8.8 0 1 0 0 17.6c1.1 0 1.7-.7 1.7-1.5 0-.5-.2-.9-.5-1.2-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6h1.8a5 5 0 0 0 5-5c0-4-4.1-7.2-9.2-7.2z" />
      <circle cx="7.6" cy="11.4" r="1.1" />
      <circle cx="10" cy="7.4" r="1.1" />
      <circle cx="14.6" cy="7.4" r="1.1" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
      <path d="M3.5 16.5 8.5 12l4 3.5 3-2.5 5 4" />
      <circle cx="15.8" cy="9" r="1.6" />
    </>
  ),
  medal: (
    <>
      <circle cx="12" cy="15" r="5.5" />
      <path d="M8.6 10.6 6 3h4l2 4.8L14 3h4l-2.6 7.6" />
    </>
  ),
  layout: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="M3 9.5h18M15 9.5V20" />
    </>
  ),
  poll: <path d="M5 20v-8M10 20V5M15 20v-5M20 20v-9" />,
  book: (
    <>
      <path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v15H7a2.5 2.5 0 0 0-2.5 2.5z" />
      <path d="M4.5 20.5V5.5M19.5 18v3H7" />
      <path d="M9 7.5h6.5M9 11h4" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 19.5 6v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </>
  ),
  quill: (
    <>
      <path d="M20 3.5C12.5 4 7.5 9 6 16.5L4.5 21" />
      <path d="M20 3.5c-.4 6.3-4.6 10.6-11.5 12" />
      <path d="M10.5 10.5H15" />
    </>
  ),
  star: (
    <path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.2 6.1L12 16.8l-5.5 2.9 1.2-6.1-4.5-4.2 6.1-.8z" />
  ),
  game: (
    <>
      <rect x="2.5" y="7" width="19" height="11" rx="5.5" />
      <path d="M7 12.5h4M9 10.5v4" />
      <circle cx="15.5" cy="11.3" r=".6" />
      <circle cx="17.6" cy="13.6" r=".6" />
    </>
  ),
  timeline: (
    <>
      <path d="M12 3v18" />
      <circle cx="12" cy="7" r="2" />
      <circle cx="12" cy="16.5" r="2" />
      <path d="M14 7h6M4 16.5h6" />
    </>
  ),
  crown: (
    <>
      <path d="M3.5 17.5 2.5 7.5l5 4L12 4.5l4.5 7 5-4-1 10z" />
      <path d="M4 20.5h16" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeoff: (
    <>
      <path d="M3 3l18 18" />
      <path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5C18 5.5 21.5 12 21.5 12a17 17 0 0 1-3 3.8M6.4 6.9C3.9 8.6 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </>
  ),
  tree: (
    <>
      <circle cx="12" cy="4.5" r="2" />
      <circle cx="5" cy="19.5" r="2" />
      <circle cx="12" cy="19.5" r="2" />
      <circle cx="19" cy="19.5" r="2" />
      <path d="M12 6.5v11M12 11.5H5v6M12 11.5h7v6" />
    </>
  ),
  x: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-14.6-4.5L4 8" />
      <path d="M4 3.5V8h4.5" />
      <path d="M4 13a8 8 0 0 0 14.6 4.5L20 16" />
      <path d="M20 20.5V16h-4.5" />
    </>
  ),
  wand: (
    <>
      <path d="m4 20 11-11" />
      <path d="m13.5 7.5 3 3" />
      <path d="M18 2.5v3M16.5 4h3M20.5 9v2M19.5 10h2M9 3v2M8 4h2" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8" />
    </>
  ),
  flag: (
    <>
      <path d="M5 21V4" />
      <path d="M5 4.5h11l-2 4 2 4H5" />
    </>
  ),
  sparkle: (
    <path d="M12 3.5 13.9 10.1 20.5 12 13.9 13.9 12 20.5 10.1 13.9 3.5 12 10.1 10.1z" />
  ),
  quote: (
    <path d="M6 7.5h4.5V12c0 3-1.8 5-4.5 5.5M13.5 7.5H18V12c0 3-1.8 5-4.5 5.5" />
  ),
  heart: (
    <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z" />
  )
};

const iconCss = css`
  width: 1.15em;
  height: 1.15em;
  flex-shrink: 0;
  display: inline-block;
  vertical-align: -0.2em;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
`;

export default function SparkForumIcon({
  name,
  className,
  style
}: {
  name: SparkForumIconName;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      className={cx(iconCss, className)}
      style={style}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}

const spinnerCss = css`
  display: inline-block;
  width: 1em;
  height: 1em;
  flex-shrink: 0;
  border-radius: 50%;
  border: 2px solid currentColor;
  border-right-color: transparent;
  animation: spark-forum-spin 0.7s linear infinite;
  vertical-align: -0.15em;
  @keyframes spark-forum-spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation-duration: 1.6s;
  }
`;

export function SparkSpinner({ className }: { className?: string }) {
  return (
    <span className={cx(spinnerCss, className)} role="status" aria-label="Saving" />
  );
}
