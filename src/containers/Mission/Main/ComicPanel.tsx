import React from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { INK, SUN, title } from './styles';

// which part of a square mission picture a wide panel keeps: the faces
const MISSION_ART_POSITIONS: Record<string, string> = {
  basics: '50% 8%',
  karma: '50% 45%',
  username: '50% 10%'
};

export const missionArtPosition = (missionType: string) =>
  MISSION_ART_POSITIONS[missionType] || '50% 38%';

// A wide picture with the name across its edge. The Missions page and every
// mission's own page open with one.
export default function ComicPanel({
  art,
  artPosition,
  name,
  isPageTitle,
  actions,
  footer,
  children
}: {
  art: string;
  artPosition?: string;
  name: string;
  isPageTitle?: boolean;
  actions?: React.ReactNode;
  // below the words, across the whole panel
  footer?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const Heading = isPageTitle ? 'h1' : 'h2';
  return (
    <section
      className={css`
        border: 3px solid ${INK};
        border-radius: 12px;
        overflow: hidden;
        background: #fff;
        color: ${INK};
      `}
    >
      <img
        src={art}
        alt=""
        style={{ objectPosition: artPosition }}
        className={css`
          display: block;
          width: 100%;
          aspect-ratio: 3 / 1;
          object-fit: cover;
          background: #e7ebf2;
          @media (max-width: ${mobileMaxWidth}) {
            aspect-ratio: 2 / 1;
          }
        `}
      />
      <div
        className={css`
          display: flex;
          align-items: center;
          gap: 2.4rem;
          padding: 0 2.6rem 2.2rem;
          @media (max-width: ${mobileMaxWidth}) {
            display: block;
            padding: 0 1.4rem 1.5rem;
          }
        `}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <Heading
            className={`${title} ${css`
              position: relative;
              margin: -3.4rem 0 0.8rem;
              font-size: 6.4rem;
              color: ${SUN};
              -webkit-text-stroke: 9px ${INK};
              paint-order: stroke fill;
              transform: rotate(-1.5deg);
              transform-origin: left;
              @media (max-width: ${mobileMaxWidth}) {
                margin-top: -2.2rem;
                font-size: 4.2rem;
                -webkit-text-stroke-width: 7px;
              }
              @media (max-width: 340px) {
                font-size: 3.5rem;
              }
            `}`}
          >
            {name}
          </Heading>
          {children}
        </div>
        {actions}
      </div>
      {footer}
    </section>
  );
}
