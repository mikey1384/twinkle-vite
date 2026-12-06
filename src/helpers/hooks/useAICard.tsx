import { useMemo } from 'react';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import {
  cardLevelHash,
  cardProps,
  qualityProps
} from '~/constants/defaultValues';
import holoUrl from './holo.webp';
import sparklesUrl from './sparkles.gif';
import {
  isTotalMysteryQuality,
  totalMysteryCycleKeyframes,
  TOTAL_MYSTERY_CYCLE_SECONDS
} from '~/components/AICard/totalMysteryGlow';
import {
  getAICardQualityMeta,
  getAICardTierTheme
} from '~/components/AICard/collectorTheme';
import {
  getAICardDisplayEngine,
  getAICardDisplayPrompt,
  getAICardDisplayWord,
  isUnrevealedTotalMystery
} from '~/helpers/aiCardDisplay';

const color1 = '#ec9bb6';
const color2 = '#ccac6f';
const color3 = '#69e4a5';
const color4 = '#8ec5d6';
const color5 = '#b98cce';

function totalMysteryGlowShadow(color: string) {
  return `0px 0px 8px ${color},
    0px 0px 14px ${color},
    0 0 8px 2px rgba(255, 255, 255, 0.32),
    0 32px 26px -20px rgba(15, 23, 42, 0.42)`;
}

export default function useAICard(card: any, compact = false) {
  const {
    memoizedCardQuality,
    memoizedQualityProps,
    cardColor,
    promptText,
    word,
    engine,
    tierTheme,
    qualityMeta
  } = useMemo(() => {
    const unrevealedTotalMystery = isUnrevealedTotalMystery({
      quality: card?.quality,
      isTotalMystery: card?.isTotalMystery,
      isBurned: card?.isBurned,
      imagePath: card?.imagePath
    });
    const effectiveQuality = unrevealedTotalMystery ? '???' : card?.quality;
    const mq = cardProps[effectiveQuality] || [];
    const mp = qualityProps[effectiveQuality] || {};

    const cardObj: any = card?.level ? cardLevelHash[card.level] : {};
    const derivedColor = Color[card?.isBurned ? 'black' : cardObj.color]?.();
    const resolvedTierTheme = getAICardTierTheme(card?.level, card?.isBurned);
    const resolvedQualityMeta = getAICardQualityMeta(
      effectiveQuality,
      card?.isBurned,
      unrevealedTotalMystery
    );

    function getPromptText(prompt = '', word = '', colorStr = '') {
      if (!word) return prompt;
      const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escapedWord, 'gi');
      return prompt.replace(regex, (matched) => {
        return `<b style="color:${Color[colorStr]?.()}">${matched}</b>`;
      });
    }
    const displayCard = {
      word: card?.word,
      prompt: card?.prompt,
      quality: card?.quality,
      isTotalMystery: card?.isTotalMystery,
      isBurned: card?.isBurned,
      imagePath: card?.imagePath
    };
    const word = getAICardDisplayWord(displayCard);
    const prompt = getAICardDisplayPrompt(displayCard);
    const finalPromptText =
      word && word !== '???'
        ? getPromptText(prompt, word, cardObj.color)
        : prompt;
    const finalEngine = getAICardDisplayEngine({
      engine: card?.engine,
      imagePath: card?.imagePath,
      isBurned: card?.isBurned,
      isMysteryCard: card?.isMysteryCard
    });

    return {
      memoizedCardQuality: mq,
      memoizedQualityProps: mp,
      cardColor: derivedColor,
      promptText: finalPromptText,
      word,
      engine: finalEngine,
      tierTheme: resolvedTierTheme,
      qualityMeta: resolvedQualityMeta
    };
  }, [
    card?.quality,
    card?.level,
    card?.prompt,
    card?.word,
    card?.isBurned,
    card?.isMysteryCard,
    card?.isTotalMystery,
    card?.imagePath,
    card?.engine
  ]);

  const isGlowy = memoizedCardQuality.includes('glowy') && !card?.isBurned;
  const isGlossy = memoizedCardQuality.includes('glossy') && !card?.isBurned;
  const isGrad = memoizedCardQuality.includes('grad') && !card?.isBurned;
  const isSparky = memoizedCardQuality.includes('sparky') && !card?.isBurned;
  const isPrism = memoizedCardQuality.includes('prism') && !card?.isBurned;
  const isObsidianGold = tierTheme.isObsidianGold && !card?.isBurned;
  const qualityColor = memoizedQualityProps.color || cardColor;
  // Unrevealed total mystery card: quality is hidden, so the glow crossfades
  // through the four glowy quality colors instead of showing one.
  const isTotalMystery =
    (isTotalMysteryQuality(card?.quality) || isUnrevealedTotalMystery(card)) &&
    !card?.isBurned;
  const isBurnedFlag = Boolean(card?.isBurned);

  const cardCss = useMemo(() => {
    const totalMysteryGlowFrames = isTotalMystery
      ? totalMysteryCycleKeyframes(
          (color) => `box-shadow: ${totalMysteryGlowShadow(color)};`
        )
      : '';
    const totalMysteryGlowAnimation = isTotalMystery
      ? `${totalMysteryGlowFrames} ${TOTAL_MYSTERY_CYCLE_SECONDS}s linear infinite`
      : '';
    const baseRimShadow = `inset 0 1px 0 ${tierTheme.innerBevelTop}, inset 0 -2px 5px ${tierTheme.innerBevelBottom}, 0 0 0 1px ${tierTheme.outerRim}`;

    return css`
      .card {
        --card-mx: 50%;
        --card-my: 50%;
        --card-sheen-opacity: 0;
        ${compact ? '' : 'will-change: transform, opacity; transform: translateZ(0);'}
        touch-action: pan-y;
        position: relative;
        overflow: hidden;
        border-radius: 5.5% / 3.8%;
        transform-origin: center;
        background: ${tierTheme.stockGradient};
        background-color: ${cardColor};
        box-sizing: border-box;

        box-shadow: ${
          isPrism
            ? `${baseRimShadow},
               0px 0px 8px ${qualityColor},
               0px 0px 14px ${qualityColor},
               0 0 18px ${qualityColor},
               0 0 8px 2px rgba(255, 255, 255, 0.34),
               0 26px 28px -18px rgba(15, 23, 42, 0.45)`
            : isObsidianGold
              ? `${baseRimShadow},
               0 0 14px rgba(255, 212, 102, 0.35),
               0 0 4px 1px rgba(255, 232, 160, 0.25),
               0 26px 28px -18px rgba(5, 7, 22, 0.65)`
              : isGlowy
                ? `${baseRimShadow},
               0px 0px 8px ${qualityColor},
               0px 0px 12px ${qualityColor},
               0 0 7px 2px rgba(255, 255, 255, 0.3),
               0 26px 26px -18px rgba(15, 23, 42, 0.42)`
                : `${baseRimShadow},
               0 16px 24px -14px rgba(15, 23, 42, 0.42)`
        };

        ${isTotalMystery ? `animation: ${totalMysteryGlowAnimation};` : ''}

        transition:
          transform 0.38s cubic-bezier(0.22, 1, 0.36, 1),
          box-shadow 0.24s ease;

        &:hover {
          ${compact ? '' : 'transform: translateY(-5px);'}
          ${
            isPrism
              ? `box-shadow:
                  ${baseRimShadow},
                  -18px -18px 28px -22px ${qualityColor},
                  18px 18px 28px -22px ${qualityColor},
                  0 0 22px 6px ${qualityColor},
                  0 42px 34px -24px rgba(15, 23, 42, 0.55);`
              : isObsidianGold
                ? `box-shadow:
                  ${baseRimShadow},
                  0 0 22px rgba(255, 215, 108, 0.52),
                  0 0 10px rgba(255, 238, 178, 0.35),
                  0 40px 32px -24px rgba(4, 6, 20, 0.72);`
                : isGlowy
                  ? `box-shadow:
                  ${baseRimShadow},
                  -16px -16px 26px -22px ${qualityColor},
                  16px 16px 26px -22px ${qualityColor},
                  0 0 14px 4px rgba(255, 255, 255, 0.32),
                  0 40px 32px -24px rgba(15, 23, 42, 0.52);`
                  : `box-shadow:
                  ${baseRimShadow},
                  -6px -6px 14px -10px ${cardColor},
                  6px 6px 14px -10px ${cardColor},
                  0 34px 28px -20px rgba(15, 23, 42, 0.46);`
          }
        }

        /* Specular pointer-tracked foil sheen + subtle gloss sweep */
        &:before {
          content: '';
          position: absolute;
          inset: 0;
          background-repeat: no-repeat;
          background-position: var(--card-mx) var(--card-my);
          background-size: 240% 240%;
          opacity: ${
            isBurnedFlag
              ? 0
              : isObsidianGold
                ? 0.46
                : isGlossy || isGrad || isPrism
                  ? 0.48
                  : 0.24
          };
          mix-blend-mode: ${isObsidianGold ? 'screen' : 'color-dodge'};
          transition: opacity 0.28s ease;
          pointer-events: none;
          z-index: 4;
          ${
            !isBurnedFlag
              ? isObsidianGold
                ? `background-image:
                    radial-gradient(
                      circle at var(--card-mx) var(--card-my),
                      rgba(255, 236, 165, 0.45) 0%,
                      rgba(218, 165, 52, 0.2) 28%,
                      transparent 62%
                    ),
                    linear-gradient(
                      118deg,
                      transparent 18%,
                      rgba(255, 233, 153, 0.28) 46%,
                      rgba(255, 250, 224, 0.45) 50%,
                      rgba(212, 162, 56, 0.22) 54%,
                      transparent 80%
                    );`
                : isGrad
                  ? `background-image:
                    radial-gradient(
                      circle at var(--card-mx) var(--card-my),
                      rgba(255, 255, 255, 0.42) 0%,
                      rgba(255, 255, 255, 0.14) 32%,
                      transparent 64%
                    ),
                    linear-gradient(
                      115deg,
                      transparent 18%,
                      ${color1} 36%,
                      ${color2} 43%,
                      ${color3} 50%,
                      ${color4} 57%,
                      ${color5} 64%,
                      transparent 82%
                    );`
                  : `background-image:
                    radial-gradient(
                      circle at var(--card-mx) var(--card-my),
                      rgba(255, 255, 255, 0.38) 0%,
                      transparent 58%
                    ),
                    linear-gradient(
                      115deg,
                      transparent 12%,
                      rgba(255, 255, 255, 0.22) 44%,
                      ${tierTheme.foilPrimary} 50%,
                      rgba(255, 255, 255, 0.18) 56%,
                      transparent 86%
                    );`
              : ''
          }
          ${
            !compact && (isGlossy || isObsidianGold) && !isBurnedFlag
              ? 'animation: gloss 7.5s ease-in-out infinite;'
              : ''
          }
        }

        &:after {
          content: '';
          position: absolute;
          inset: 0;
          opacity: 0;
          mix-blend-mode: color-dodge;
          transition: opacity 0.33s ease;
          pointer-events: none;
          z-index: 5;
        }

        ${
          isPrism
            ? `
          &:after {
            background-image:
              linear-gradient(
                45deg,
                transparent 0%,
                rgba(255, 0, 0, 0.14) 10%,
                rgba(255, 165, 0, 0.14) 20%,
                rgba(255, 255, 0, 0.14) 30%,
                rgba(0, 255, 0, 0.14) 40%,
                rgba(0, 127, 255, 0.14) 50%,
                rgba(75, 0, 130, 0.14) 60%,
                rgba(148, 0, 211, 0.14) 70%,
                transparent 80%,
                transparent 100%
              ),
              conic-gradient(
                from 0deg at 50% 50%,
                #ff000068 0deg, #ff880068 30deg, #ffff0068 60deg,
                #00ff0068 90deg, #00ffff68 120deg, #0088ff68 150deg,
                #0000ff68 180deg, #8800ff68 210deg, #ff00ff68 240deg,
                #ff008868 270deg, #ff000068 300deg, #ff880068 330deg, #ff000068 360deg
              ),
              url(${sparklesUrl}),
              url(${holoUrl}),
              linear-gradient(
                125deg,
                #ff008455 15%,
                #fca40045 30%,
                #ffff0038 40%,
                #00ff8a28 60%,
                #00cfff45 70%,
                #cc4cfa55 85%
              );
            background-position: var(--card-mx) var(--card-my), 50% 50%, 50% 50%, 50% 50%, 50% 50%;
            background-size: 280% 280%, 150% 150%, 160%, 160%, 100% 100%;
            background-blend-mode: overlay;
            filter: brightness(1) contrast(1) saturate(1.1);
            ${compact ? '' : 'animation: holoRainbow 9s linear infinite, prismShift 12s ease-in-out infinite;'}
            opacity: ${compact ? 0.55 : 0.72};
          }
        `
            : isSparky
              ? `
          &:after {
            background-image:
              conic-gradient(
                from 0deg at 50% 50%,
                #ff000058 0deg, #ff880058 30deg, #ffff0058 60deg,
                #00ff0058 90deg, #00ffff58 120deg, #0088ff58 150deg,
                #0000ff58 180deg, #8800ff58 210deg, #ff00ff58 240deg,
                #ff008858 270deg, #ff000058 300deg, #ff880058 330deg, #ff000058 360deg
              ),
              url(${sparklesUrl}),
              url(${holoUrl}),
              linear-gradient(
                125deg,
                #ff008448 15%,
                #fca40038 30%,
                #ffff0028 40%,
                #00ff8a20 60%,
                #00cfff38 70%,
                #cc4cfa48 85%
              );
            background-position: 50% 50%;
            background-size: 150% 150%, 160%, 160%, 100% 100%;
            background-blend-mode: overlay;
            filter: brightness(1) contrast(1);
            ${compact ? '' : 'animation: holoRainbow 9s linear infinite;'}
            opacity: ${compact ? 0.5 : 0.68};
          }
        `
              : ''
        }

        &:hover:after {
          ${isPrism ? 'filter: brightness(1.08) contrast(1.08) saturate(1.18);' : !isBurnedFlag ? 'filter: brightness(1) contrast(1);' : ''}
          opacity: ${isPrism || isSparky ? 0.92 : 0};
        }

        &:hover:before {
          animation: none;
          opacity: ${
            isBurnedFlag
              ? 0
              : isObsidianGold
                ? 'max(0.75, var(--card-sheen-opacity))'
                : isGlossy || isGrad || isPrism
                  ? 'max(0.72, var(--card-sheen-opacity))'
                  : 'max(0.45, var(--card-sheen-opacity))'
          };
          transition: none;
        }

        &.is-flippable {
          .card-face-front,
          .card-face-back {
            box-shadow: ${
              isPrism
                ? `${baseRimShadow},
                   0px 0px 8px ${qualityColor},
                   0px 0px 14px ${qualityColor},
                   0 0 18px ${qualityColor},
                   0 0 8px 2px rgba(255, 255, 255, 0.34),
                   0 26px 28px -18px rgba(15, 23, 42, 0.45)`
                : isObsidianGold
                  ? `${baseRimShadow},
                   0 0 16px rgba(255, 212, 102, 0.38),
                   0 0 5px 1px rgba(255, 232, 160, 0.25),
                   0 26px 28px -18px rgba(5, 7, 22, 0.65)`
                  : isGlowy
                    ? `${baseRimShadow},
                   0px 0px 8px ${qualityColor},
                   0px 0px 12px ${qualityColor},
                   0 0 7px 2px rgba(255, 255, 255, 0.3),
                   0 26px 26px -18px rgba(15, 23, 42, 0.42)`
                    : `${baseRimShadow},
                   0 18px 26px -14px rgba(15, 23, 42, 0.44)`
            };
            ${isTotalMystery ? `animation: ${totalMysteryGlowAnimation};` : ''}
          }
          .card-face-front:before {
            content: '';
            position: absolute;
            inset: 0;
            background-repeat: no-repeat;
            background-position: var(--card-mx) var(--card-my);
            background-size: 240% 240%;
            opacity: ${
              isBurnedFlag
                ? 0
                : isObsidianGold
                  ? 0.46
                  : isGlossy || isGrad || isPrism
                    ? 0.48
                    : 0.22
            };
            mix-blend-mode: ${isObsidianGold ? 'screen' : 'color-dodge'};
            pointer-events: none;
            z-index: 6;
            ${
              !isBurnedFlag
                ? isObsidianGold
                  ? `background-image:
                      radial-gradient(
                        circle at var(--card-mx) var(--card-my),
                        rgba(255, 236, 165, 0.45) 0%,
                        rgba(218, 165, 52, 0.2) 28%,
                        transparent 62%
                      ),
                      linear-gradient(
                        118deg,
                        transparent 18%,
                        rgba(255, 233, 153, 0.28) 46%,
                        rgba(255, 250, 224, 0.45) 50%,
                        rgba(212, 162, 56, 0.22) 54%,
                        transparent 80%
                      );`
                  : isGrad
                    ? `background-image:
                      radial-gradient(
                        circle at var(--card-mx) var(--card-my),
                        rgba(255, 255, 255, 0.42) 0%,
                        rgba(255, 255, 255, 0.14) 32%,
                        transparent 64%
                      ),
                      linear-gradient(
                        115deg,
                        transparent 18%,
                        ${color1} 36%,
                        ${color2} 43%,
                        ${color3} 50%,
                        ${color4} 57%,
                        ${color5} 64%,
                        transparent 82%
                      );`
                    : `background-image:
                      radial-gradient(
                        circle at var(--card-mx) var(--card-my),
                        rgba(255, 255, 255, 0.42) 0%,
                        transparent 58%
                      ),
                      linear-gradient(
                        115deg,
                        transparent 12%,
                        rgba(255, 255, 255, 0.22) 44%,
                        ${tierTheme.foilPrimary} 50%,
                        rgba(255, 255, 255, 0.18) 56%,
                        transparent 86%
                      );`
                : ''
            }
            ${
              (isGlossy || isObsidianGold) && !isBurnedFlag
                ? 'animation: gloss 7.5s ease-in-out infinite;'
                : ''
            }
          }
          &:hover .card-face-front:before {
            animation: none;
            opacity: ${
              isBurnedFlag
                ? 0
                : isObsidianGold
                  ? 'max(0.75, var(--card-sheen-opacity))'
                  : isGlossy || isGrad || isPrism
                    ? 'max(0.72, var(--card-sheen-opacity))'
                    : 'max(0.45, var(--card-sheen-opacity))'
            };
          }
          ${
            isPrism || isSparky
              ? `
            .card-face-front:after {
              content: '';
              position: absolute;
              inset: 0;
              pointer-events: none;
              z-index: 7;
              mix-blend-mode: color-dodge;
              background-image:
                conic-gradient(
                  from 0deg at 50% 50%,
                  #ff000058 0deg, #ff880058 30deg, #ffff0058 60deg,
                  #00ff0058 90deg, #00ffff58 120deg, #0088ff58 150deg,
                  #0000ff58 180deg, #8800ff58 210deg, #ff00ff58 240deg,
                  #ff008858 270deg, #ff000058 300deg, #ff880058 330deg, #ff000058 360deg
                ),
                url(${sparklesUrl}),
                url(${holoUrl});
              background-position: 50% 50%;
              background-size: 150% 150%, 160%, 160%;
              background-blend-mode: overlay;
              animation: holoRainbow 9s linear infinite;
              opacity: ${isPrism ? 0.65 : 0.56};
            }
          `
              : ''
          }
        }

        &.animated {
          transition: none;
          animation: holoCard 12s ease 0s 1
            ${isTotalMystery ? `, ${totalMysteryGlowAnimation}` : ''};
          &:before {
            transition: none;
            animation: holoGradient 12s ease 0s 1;
          }
          &:after {
            transition: none;
            animation: holoSparkle 12s ease 0s 1
              ${isPrism ? ', prismShift 12s ease-in-out infinite' : ''};
          }
        }

        width: ${compact ? 'var(--ai-card-preview-art-width, 7.5rem)' : 'clamp(12.9vw, 32vh, 30vw)'};
        height: ${compact ? 'var(--ai-card-preview-art-height, 10.5rem)' : 'clamp(20vw, 46vh, 42vw)'};
        @media (max-width: ${mobileMaxWidth}) {
          width: ${compact ? 'var(--ai-card-preview-art-width, 7.5rem)' : 'clamp(25vw, 16vh, 35vw)'};
          height: ${compact ? 'var(--ai-card-preview-art-height, 10.5rem)' : 'clamp(30vw, 25vh, 50vw)'};
        }

        @media (prefers-reduced-motion: reduce) {
          &:not(.ai-card-ritual-active) {
            animation: none !important;
          }
          transition: box-shadow 0.2s ease !important;
          &:before,
          &:after,
          .card-face-front,
          .card-face-front:before,
          .card-face-front:after,
          .card-face-back {
            animation: none !important;
          }
          &:hover {
            transform: none !important;
          }
        }
      }

      @keyframes holoSparkle {
        0%,
        100% {
          opacity: 0.72;
          background-position: 50% 50%;
          filter: brightness(1.15) contrast(1.2);
        }
        5%,
        8% {
          opacity: 0.95;
          background-position: 40% 40%;
          filter: brightness(0.85) contrast(1.15);
        }
        13%,
        16% {
          opacity: 0.5;
          background-position: 50% 50%;
          filter: brightness(1.15) contrast(0.85);
        }
        35%,
        38% {
          opacity: 0.95;
          background-position: 60% 60%;
          filter: brightness(1) contrast(1);
        }
        55% {
          opacity: 0.35;
          background-position: 45% 45%;
          filter: brightness(1.15) contrast(1.2);
        }
      }

      @keyframes gloss {
        0%,
        100% {
          background-position: 10% 40%;
          opacity: 0.32;
        }
        50% {
          background-position: 90% 60%;
          opacity: 0.58;
        }
      }

      @keyframes holoRainbow {
        0% {
          filter: brightness(1) contrast(1) hue-rotate(0deg);
        }
        100% {
          filter: brightness(1) contrast(1) hue-rotate(360deg);
        }
      }

      @keyframes holoGradient {
        0%,
        100% {
          opacity: 0.45;
          background-position: 50% 50%;
        }
        5%,
        9% {
          background-position: 90% 90%;
          opacity: 0.85;
        }
        13%,
        17% {
          background-position: 10% 10%;
          opacity: 0.78;
        }
        35%,
        39% {
          background-position: 90% 90%;
          opacity: 0.85;
        }
        55% {
          background-position: 10% 10%;
          opacity: 0.85;
        }
      }

      @keyframes holoCard {
        0%,
        100% {
          transform: rotateZ(0deg) rotateX(0deg) rotateY(0deg);
        }
        5%,
        8% {
          transform: rotateZ(0deg) rotateX(6deg) rotateY(-18deg);
        }
        13%,
        16% {
          transform: rotateZ(0deg) rotateX(-8deg) rotateY(24deg);
        }
        35%,
        38% {
          transform: rotateZ(2.5deg) rotateX(10deg) rotateY(16deg);
        }
        55% {
          transform: rotateZ(-2.5deg) rotateX(-10deg) rotateY(-20deg);
        }
      }

      @keyframes prismShift {
        0%,
        100% {
          background-position:
            0% 0%,
            50% 50%,
            50% 50%,
            50% 50%,
            50% 50%;
        }
        50% {
          background-position:
            100% 100%,
            50% 50%,
            50% 50%,
            50% 50%,
            50% 50%;
        }
      }
    `;
  }, [
    cardColor,
    compact,
    isBurnedFlag,
    isGlossy,
    isGlowy,
    isGrad,
    isObsidianGold,
    isPrism,
    isSparky,
    isTotalMystery,
    qualityColor,
    tierTheme
  ]);

  if (!card) return {};

  return {
    promptText,
    word,
    cardColor,
    engine,
    tierTheme,
    qualityMeta,
    cardCss
  };
}
