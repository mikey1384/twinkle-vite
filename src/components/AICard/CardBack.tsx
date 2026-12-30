import React from 'react';
import { hasDefinitionText, unavailableDefinition } from '~/helpers/wordDefinitions';
import { NAME_CARD_STYLE } from '~/components/Satchel/nameSeal';
import { css, keyframes } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { Card as CardType } from '~/types';

export interface AICardDefinitionItem {
  id?: number;
  partOfSpeech: string;
  definition: string;
}

interface CardBackTheme {
  surface: string;
  frameBorder: string;
  accent: string;
  divider: string;
  headword: string;
  headwordShadow?: string;
  body: string;
  footer: string;
  watermark: string;
}

const BACK_THEMES: Record<number, CardBackTheme> = {
  // Level 1 (Blue): Deep royal sapphire
  1: {
    surface:
      'radial-gradient(circle at 50% 34%, #2554cc 0%, #1d3b8c 54%, #121e49 100%)',
    frameBorder: 'rgba(186, 230, 253, 0.28)',
    accent: '#bae6fd',
    divider: 'rgba(186, 230, 253, 0.36)',
    headword: '#ffffff',
    body: 'rgba(241, 245, 249, 0.94)',
    footer: 'rgba(224, 242, 254, 0.78)',
    watermark: 'rgba(186, 230, 253, 0.065)'
  },
  // Level 2 (Pink): Rich velvet rose-berry
  2: {
    surface:
      'radial-gradient(circle at 50% 34%, #be185d 0%, #831843 54%, #490723 100%)',
    frameBorder: 'rgba(251, 207, 232, 0.3)',
    accent: '#fbcfe8',
    divider: 'rgba(251, 207, 232, 0.36)',
    headword: '#fff7fb',
    body: 'rgba(253, 242, 248, 0.94)',
    footer: 'rgba(252, 231, 243, 0.78)',
    watermark: 'rgba(251, 207, 232, 0.065)'
  },
  // Level 3 (Orange): Rich burnished amber (WCAG AA+ contrast on body & POS)
  3: {
    surface:
      'radial-gradient(circle at 50% 34%, #9e4308 0%, #702c05 54%, #3a1503 100%)',
    frameBorder: 'rgba(253, 230, 138, 0.36)',
    accent: '#fef3c7',
    divider: 'rgba(253, 230, 138, 0.4)',
    headword: '#fffbeb',
    body: 'rgba(255, 253, 245, 0.96)',
    footer: 'rgba(254, 243, 199, 0.86)',
    watermark: 'rgba(253, 230, 138, 0.065)'
  },
  // Level 4 (Magenta): Rich imperial plum-magenta
  4: {
    surface:
      'radial-gradient(circle at 50% 34%, #9c1ca8 0%, #681373 54%, #350656 100%)',
    frameBorder: 'rgba(245, 208, 254, 0.3)',
    accent: '#f5d0fe',
    divider: 'rgba(245, 208, 254, 0.36)',
    headword: '#fdf4ff',
    body: 'rgba(250, 245, 255, 0.94)',
    footer: 'rgba(245, 208, 254, 0.82)',
    watermark: 'rgba(245, 208, 254, 0.065)'
  },
  // Level 5 (Gold): Brushed metallic antique-gold foil lacquer — luminous gold edges with
  // deep lacquered center so ivory/gold foil typography clears WCAG AA (>= 5.5:1) cleanly
  5: {
    surface:
      'linear-gradient(132deg, rgba(254, 240, 138, 0.24) 0%, transparent 28%, transparent 72%, rgba(250, 204, 21, 0.18) 100%), radial-gradient(circle at 50% 30%, #7b5208 0%, #593905 56%, #311d03 100%)',
    frameBorder: 'rgba(253, 224, 71, 0.5)',
    accent: '#fef9c3',
    divider: 'rgba(253, 224, 71, 0.48)',
    headword: '#fefce8',
    headwordShadow: '0 1px 10px rgba(253, 224, 71, 0.24)',
    body: 'rgba(255, 253, 245, 0.96)',
    footer: 'rgba(254, 249, 195, 0.86)',
    watermark: 'rgba(254, 240, 138, 0.075)'
  },
  // Level 6 (Black): Deep obsidian lacquer with warm metallic gold foil
  6: {
    surface:
      'linear-gradient(145deg, rgba(250, 204, 21, 0.06) 0%, transparent 45%), radial-gradient(circle at 50% 32%, #1e293b 0%, #0f172a 54%, #030712 100%)',
    frameBorder: 'rgba(250, 204, 21, 0.36)',
    accent: '#fcd34d',
    divider: 'rgba(250, 204, 21, 0.38)',
    headword: '#fefce8',
    headwordShadow: '0 1px 10px rgba(250, 204, 21, 0.18)',
    body: 'rgba(241, 245, 249, 0.93)',
    footer: 'rgba(226, 232, 240, 0.78)',
    watermark: 'rgba(250, 204, 21, 0.06)'
  }
};

const BURNED_THEME: CardBackTheme = {
  surface:
    'radial-gradient(circle at 50% 34%, #2c2f36 0%, #191b20 56%, #0b0c10 100%)',
  frameBorder: 'rgba(212, 212, 216, 0.24)',
  accent: '#d4d4d8',
  divider: 'rgba(212, 212, 216, 0.3)',
  headword: '#f4f4f5',
  body: 'rgba(228, 228, 231, 0.9)',
  footer: 'rgba(212, 212, 216, 0.76)',
  watermark: 'rgba(228, 228, 231, 0.05)'
};

const skeletonPulse = keyframes`
  0%, 100% { opacity: 0.32; }
  50% { opacity: 0.68; }
`;

function TwinkleStarWatermark({ fill }: { fill: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      className={css`
        position: absolute;
        left: 50%;
        top: 50%;
        width: 72%;
        height: 72%;
        transform: translate(-50%, -50%);
        pointer-events: none;
        z-index: 0;
      `}
    >
      <path
        d="M60 6 C63 40 80 57 114 60 C80 63 63 80 60 114 C57 80 40 63 6 60 C40 57 57 40 60 6 Z"
        fill={fill}
      />
      <circle
        cx="60"
        cy="60"
        r="34"
        fill="none"
        stroke={fill}
        strokeWidth="1.2"
      />
    </svg>
  );
}

export default function CardBack({
  card,
  word,
  definitions,
  loadingDefinitions,
  sealed,
  isBackVisible = true,
  onFlipBack
}: {
  card: CardType;
  word: string;
  definitions: AICardDefinitionItem[];
  loadingDefinitions: boolean;
  sealed: boolean;
  isBackVisible?: boolean;
  onFlipBack?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  if (sealed) {
    return (
      <div
        className={css`
          position: relative;
          width: 100%;
          height: 100%;
          display: flex;
          padding: 10px;
          box-sizing: border-box;
          background: radial-gradient(
            circle at 50% 38%,
            #1e293b 0%,
            #0f172a 55%,
            #050816 100%
          );
          color: #e2e8f0;
          @media (max-width: ${mobileMaxWidth}) {
            padding: 7px;
          }
        `}
        data-card-back="sealed"
      >
        <div
          className={css`
            position: relative;
            flex: 1;
            min-height: 0;
            border-radius: 7px;
            border: 1px solid rgba(148, 163, 184, 0.26);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            text-align: center;
            padding: 12px 12px 9px;
            overflow: hidden;
            @media (max-width: ${mobileMaxWidth}) {
              padding: 8px 8px 6px;
            }
          `}
        >
          <TwinkleStarWatermark fill="rgba(148, 163, 184, 0.055)" />

          <span
            aria-hidden="true"
            style={{
              position: 'relative',
              zIndex: 1,
              fontSize: '0.9rem',
              color: 'rgba(148, 163, 184, 0.65)',
              lineHeight: 1
            }}
          >
            ✦
          </span>

          <div
            className={css`
              position: relative;
              z-index: 1;
              flex: 1;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              gap: 10px;
              @media (max-width: ${mobileMaxWidth}) {
                gap: 6px;
              }
            `}
          >
            <div
              className={css`
                width: 44px;
                height: 44px;
                border-radius: 10px;
                border: 1px solid rgba(226, 232, 240, 0.34);
                background: rgba(255, 255, 255, 0.04);
                transform: rotate(45deg);
                display: flex;
                align-items: center;
                justify-content: center;
                margin-bottom: 4px;
                @media (max-width: ${mobileMaxWidth}) {
                  width: 30px;
                  height: 30px;
                }
              `}
              aria-hidden="true"
            >
              <span
                style={{
                  transform: 'rotate(-45deg)',
                  fontSize: '1.5rem',
                  fontWeight: 700,
                  color: 'rgba(226, 232, 240, 0.9)',
                  lineHeight: 1
                }}
              >
                ?
              </span>
            </div>
            <div
              className={css`
                font-family: 'Montserrat', 'Lato', sans-serif;
                font-size: 1.38rem;
                font-weight: 700;
                letter-spacing: 0.03em;
                color: #f1f5f9;
                @media (max-width: ${mobileMaxWidth}) {
                  font-size: 1.1rem;
                }
              `}
            >
              Sealed Mystery
            </div>
            <div
              className={css`
                font-family: 'Lato', sans-serif;
                font-size: 1.12rem;
                line-height: 1.42;
                color: rgba(203, 213, 225, 0.82);
                max-width: 18ch;
                @media (max-width: ${mobileMaxWidth}) {
                  font-size: 0.95rem;
                }
              `}
            >
              Reveal to uncover word &amp; meaning
            </div>
          </div>

          <div
            className={css`
              position: relative;
              z-index: 1;
              width: 100%;
              min-height: 20px;
              display: flex;
              align-items: center;
              justify-content: center;
              color: rgba(203, 213, 225, 0.78);
              font-family: 'Lato', sans-serif;
              font-size: 0.96rem;
              font-weight: 500;
              letter-spacing: 0.02em;
              @media (max-width: ${mobileMaxWidth}) {
                min-height: 18px;
                font-size: 0.86rem;
              }
            `}
          >
            <span>#{card.id}</span>
            {onFlipBack && (
              <button
                type="button"
                tabIndex={isBackVisible ? 0 : -1}
                onClick={onFlipBack}
                aria-label="Flip card back to front"
                title="Flip to front"
                className={flipBackBtnCls}
                style={{ color: 'rgba(226, 232, 240, 0.84)' }}
              >
                ↻
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const theme = card?.isBurned
    ? BURNED_THEME
    : BACK_THEMES[Number(card?.level)] || BACK_THEMES[1];

  const displayWord = (word || card?.word || '—').trim();
  const isLongWord = displayWord.length >= 11;

  const visibleDefs = definitions.filter(hasDefinitionText).slice(0, 2);
  const distinctPOS = Array.from(
    new Set(
      visibleDefs
        .map((d) => (d.partOfSpeech || '').trim().toLowerCase())
        .filter(Boolean)
    )
  );
  const sharedPOS = distinctPOS.length === 1 ? distinctPOS[0] : '';

  return (
    <div
      className={css`
        position: relative;
        width: 100%;
        height: 100%;
        display: flex;
        padding: 10px;
        box-sizing: border-box;
        background: ${theme.surface};
        @media (max-width: ${mobileMaxWidth}) {
          padding: 7px;
        }
      `}
      data-card-back="definition"
    >
      {/* Delicate inner hairline frame */}
      <div
        className={css`
          position: relative;
          flex: 1;
          min-height: 0;
          border-radius: 7px;
          border: 1px solid ${theme.frameBorder};
          padding: 11px 13px 8px;
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          text-align: center;
          overflow: hidden;
          @media (max-width: ${mobileMaxWidth}) {
            padding: 7px 8px 6px;
          }
        `}
      >
        <TwinkleStarWatermark fill={theme.watermark} />

        {/* Quiet top ornament */}
        <span
          aria-hidden="true"
          className={css`
            position: relative;
            z-index: 1;
            flex-shrink: 0;
            font-size: 0.9rem;
            line-height: 1;
            color: ${theme.accent};
            opacity: 0.72;
            @media (max-width: ${mobileMaxWidth}) {
              font-size: 0.76rem;
            }
          `}
        >
          ✦
        </span>

        {/* Vertically centered sculptural editorial stack */}
        <div
          className={css`
            position: relative;
            z-index: 1;
            flex: 1;
            min-height: 0;
            width: 100%;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 4px 0;
            overflow: hidden;
          `}
        >
          {/* Sculptural Headword */}
          <div
            className={css`
              font-family: 'Montserrat', 'Lato', sans-serif;
              font-size: ${isLongWord ? '1.78rem' : '2.05rem'};
              font-weight: 800;
              line-height: 1.12;
              letter-spacing: -0.015em;
              color: ${theme.headword};
              text-shadow: ${theme.headwordShadow || '0 1px 6px rgba(0, 0, 0, 0.2)'};
              overflow-wrap: anywhere;
              max-width: 100%;
              @media (max-width: ${mobileMaxWidth}) {
                font-size: ${isLongWord ? '1.3rem' : '1.48rem'};
              }
            `}
          >
            {displayWord}
          </div>

          {/* Tracked whisper-caps Part of Speech */}
          {sharedPOS && (
            <div
              className={css`
                margin-top: 4px;
                font-family: 'Montserrat', 'Lato', sans-serif;
                font-size: 0.92rem;
                font-weight: 700;
                letter-spacing: 0.16em;
                text-transform: uppercase;
                color: ${theme.accent};
                @media (max-width: ${mobileMaxWidth}) {
                  margin-top: 3px;
                  font-size: 0.8rem;
                  letter-spacing: 0.14em;
                }
              `}
            >
              {sharedPOS}
            </div>
          )}

          {/* Centered hairline rule with tiny star */}
          <div
            aria-hidden="true"
            className={css`
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 7px;
              margin: 10px 0 11px;
              width: 100%;
              @media (max-width: ${mobileMaxWidth}) {
                gap: 5px;
                margin: 6px 0 7px;
              }
            `}
          >
            <span
              style={{
                width: '24px',
                height: '1px',
                background: theme.divider
              }}
            />
            <span
              style={{
                fontSize: '0.72rem',
                lineHeight: 1,
                color: theme.accent,
                opacity: 0.72
              }}
            >
              ✦
            </span>
            <span
              style={{
                width: '24px',
                height: '1px',
                background: theme.divider
              }}
            />
          </div>

          {/* 1-2 Concise Canonical Definitions */}
          <div
            className={css`
              width: 100%;
              display: flex;
              flex-direction: column;
              align-items: center;
              gap: 9px;
              overflow: hidden;
              @media (max-width: ${mobileMaxWidth}) {
                gap: 6px;
              }
            `}
          >
            {loadingDefinitions ? (
              <div
                style={{
                  width: '86%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '6px 0'
                }}
                aria-label="Loading definition"
              >
                <div
                  className={css`
                    height: 9px;
                    width: 92%;
                    border-radius: 4px;
                    background: rgba(255, 255, 255, 0.28);
                    animation: ${skeletonPulse} 1.4s ease-in-out infinite;
                    @media (prefers-reduced-motion: reduce) {
                      animation: none;
                      opacity: 0.55;
                    }
                  `}
                />
                <div
                  className={css`
                    height: 9px;
                    width: 72%;
                    border-radius: 4px;
                    background: rgba(255, 255, 255, 0.22);
                    animation: ${skeletonPulse} 1.4s ease-in-out 0.2s infinite;
                    @media (prefers-reduced-motion: reduce) {
                      animation: none;
                      opacity: 0.55;
                    }
                  `}
                />
              </div>
            ) : visibleDefs.length > 0 ? (
              visibleDefs.map((item, idx) => (
                <div
                  key={item.id ?? `${item.partOfSpeech}-${idx}`}
                  className={css`
                    width: 100%;
                    font-family: 'Lato', 'Arial', sans-serif;
                    font-size: ${visibleDefs.length > 1 ? '1.18rem' : '1.34rem'};
                    line-height: 1.46;
                    color: ${theme.body};
                    text-wrap: pretty;
                    display: -webkit-box;
                    -webkit-box-orient: vertical;
                    -webkit-line-clamp: ${visibleDefs.length > 1 ? 4 : 6};
                    overflow: hidden;
                    @media (max-width: ${mobileMaxWidth}) {
                      font-size: ${visibleDefs.length > 1 ? '1.02rem' : '1.12rem'};
                      line-height: 1.36;
                      -webkit-line-clamp: ${visibleDefs.length > 1 ? 4 : 6};
                    }
                  `}
                >
                  {!sharedPOS && item.partOfSpeech && (
                    <span
                      className={css`
                        display: inline-block;
                        margin-right: 5px;
                        font-family: 'Montserrat', 'Lato', sans-serif;
                        font-size: 0.78em;
                        font-weight: 700;
                        letter-spacing: 0.1em;
                        text-transform: uppercase;
                        color: ${theme.accent};
                      `}
                    >
                      {item.partOfSpeech}
                    </span>
                  )}
                  {visibleDefs.length > 1 && sharedPOS && (
                    <span
                      style={{
                        fontWeight: 700,
                        marginRight: '4px',
                        color: theme.accent
                      }}
                    >
                      {idx + 1}.
                    </span>
                  )}
                  {item.definition}
                </div>
              ))
            ) : (
              <div
                className={css`
                  font-family: 'Lato', sans-serif;
                  font-size: 1.14rem;
                  line-height: 1.45;
                  font-style: italic;
                  color: ${theme.footer};
                  max-width: 22ch;
                  @media (max-width: ${mobileMaxWidth}) {
                    font-size: 0.98rem;
                  }
                `}
              >
                {card?.style === NAME_CARD_STYLE ? 'A Twinkle member’s own name, spelled with monsters they beat.' : unavailableDefinition}
              </div>
            )}
          </div>
        </div>

        {/* Quiet centered card-number footer inside the hairline frame */}
        <div
          className={css`
            position: relative;
            z-index: 1;
            flex-shrink: 0;
            width: 100%;
            min-height: 20px;
            margin-top: 6px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: ${theme.footer};
            font-family: 'Lato', sans-serif;
            font-size: 0.96rem;
            font-weight: 500;
            letter-spacing: 0.02em;
            @media (max-width: ${mobileMaxWidth}) {
              min-height: 18px;
              margin-top: 4px;
              font-size: 0.86rem;
            }
          `}
        >
          <span>#{card.id}</span>
          {onFlipBack && (
            <button
              type="button"
              tabIndex={isBackVisible ? 0 : -1}
              onClick={onFlipBack}
              aria-label="Flip card back to artwork"
              title="Flip to front"
              className={flipBackBtnCls}
              style={{ color: theme.footer }}
            >
              ↻
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const flipBackBtnCls = css`
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  border: none;
  border-radius: 6px;
  background: transparent;
  padding: 2px 3px;
  margin: 0;
  cursor: pointer;
  font-size: 1.2rem;
  line-height: 1;
  opacity: 0.86;
  transition: opacity 0.18s ease, transform 0.18s ease;
  flex-shrink: 0;
  &:hover {
    opacity: 1;
    transform: translateY(-50%) rotate(-28deg);
  }
  &:focus-visible {
    opacity: 1;
    transform: translateY(-50%) rotate(-28deg);
    outline: 1.5px solid currentColor;
    outline-offset: 2px;
  }
`;
