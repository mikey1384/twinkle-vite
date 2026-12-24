import React from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import AskAgentButton from '~/components/Buttons/AskAgentButton';
import { mobileMaxWidth } from '~/constants/css';
import { INK, SOFT, SUN, title } from './styles';

// The one thing to do next: a wide comic panel and a single button
export default function NextUp({
  art,
  artPosition,
  name,
  line,
  detail,
  button,
  mission,
  onGo
}: {
  art: string;
  artPosition?: string;
  name: string;
  line: string;
  detail?: string;
  button: string;
  mission?: { id: number; title: string } | null;
  onGo: () => void;
}) {
  return (
    <section
      className={css`
        border: 3px solid ${INK};
        border-radius: 12px;
        overflow: hidden;
        background: #fff;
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
          <h2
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
          </h2>
          <p style={{ margin: 0, fontSize: '1.8rem', lineHeight: 1.5 }}>
            {line}
          </p>
          {detail && (
            <p style={{ margin: '0.2rem 0 0', fontSize: '1.5rem', color: SOFT }}>
              {detail}
            </p>
          )}
        </div>
        <div
          className={css`
            display: flex;
            align-items: center;
            gap: 1.2rem;
            @media (max-width: ${mobileMaxWidth}) {
              align-items: stretch;
              margin-top: 1.4rem;
              > :last-child {
                flex: 1;
              }
            }
          `}
        >
          {mission && (
            <AskAgentButton
              label="Help me with this"
              context={{
                kind: 'mission',
                id: Number(mission.id),
                label: `the "${mission.title}" mission`
              }}
            />
          )}
          <Button
            color="green"
            variant="solid"
            style={{ fontSize: '1.9rem', padding: '1.3rem 3rem' }}
            onClick={onGo}
          >
            {button}
          </Button>
        </div>
      </div>
    </section>
  );
}
