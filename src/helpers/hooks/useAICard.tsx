import { useMemo } from 'react';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { cardLevelHash, qualityProps } from '~/constants/defaultValues';
import holoUrl from './holo.webp';
import sparklesUrl from './sparkles.gif';
import velvetStarlightEd2Url from './velvet-starlight-ed2.webp';
import holoEd2FoilUrl from './holo-ed2-foil.webp';
import microVortexEd2Url from './micro-vortex-ed2.webp';
import {
  totalMysteryCycleKeyframes,
  TOTAL_MYSTERY_CYCLE_SECONDS
} from '~/components/AICard/totalMysteryGlow';
import {
  getAICardQualityLayers,
  isEdition2AICard,
  type AICardQualityLayers
} from '~/helpers/aiCardQualityLayers';
import {
  getAICardDisplayEngine,
  getAICardDisplayPrompt,
  getAICardDisplayWord
} from '~/helpers/aiCardDisplay';

export { getAICardQualityLayers, isEdition2AICard, type AICardQualityLayers };

const classicColor1 = '#ec9bb6';
const classicColor2 = '#ccac6f';
const classicColor3 = '#69e4a5';
const classicColor4 = '#8ec5d6';
const classicColor5 = '#b98cce';

type Edition2BezelMaterial = 'plastic' | 'metal';

interface Edition2ChromeTheme {
  /** Real physical card material family: translucent colored acrylic vs. machined metal chrome */
  material: Edition2BezelMaterial;
  /** Clean outer perimeter backing color for .card-face--back so dark cardstock never anti-aliases outside the bezel */
  edgeBaseColor: string;
  /** Base studio-lit directional bezel shading + 3D tilt-coupled catchlights */
  bevelBackground: string;
  /** Physical molded acrylic or machined metal bevel lip shadow */
  bevelBoxShadow: string;
  /** Internal subsurface light (plastic car-lens) or blackbody thermal core (heated iron metal) */
  innerGlowBackground: string;
  innerGlowBoxShadow: string;
  innerGlowBlend: 'screen' | 'color-dodge';
  /** Tight outer radiance hugging the bezel (clean lens scatter vs. dense heated-iron halo) */
  outerRadianceShadow: string;
  /** Breathing cycle duration in seconds (calm plastic lens vs. heavy forge bellows) */
  glowDurationSec: number;
  /** Optional tight lit-edge specular glint RGB on hover/tilt (Rare crystal acrylic & metal chrome) */
  tiltGlintRgb: string | null;
  tiltGlintBrightRgb: string | null;
  /** Optional inner crystal facet line along the inner rim of the bezel (plastic crystal tiers) */
  facetLine: { color: string; glow: string } | null;
  borderDesktop: string;
  borderCompact: string;
  isMystery: boolean;
}

const MYSTERY_CHROME_THEME: Edition2ChromeTheme = {
  // Real machined Starman 4-tier metal chrome: translucent 4-tier Emerald -> Amethyst ->
  // Molten Red-Orange -> 24K Gold metal finish over a smoothly shifting anodized base,
  // sculpted with PlatinumSurface-inspired machined plate contrast + 3D tilt catchlights
  // + one-time Platinum entrance glint sweep + heated-iron blackbody radiance (0% leak).
  material: 'metal',
  edgeBaseColor: '#22c55e',
  bevelBackground: `
    radial-gradient(
      ellipse 68% 48% at var(--bevel-glint-x, 20%) var(--bevel-glint-y, 14%),
      rgba(255, 255, 255, 0.94) 0%,
      rgba(255, 255, 255, 0.42) 30%,
      transparent 70%
    ),
    radial-gradient(
      ellipse 54% 40% at calc(100% - var(--bevel-glint-x, 20%))
        calc(100% - var(--bevel-glint-y, 14%)),
      rgba(255, 255, 255, 0.48) 0%,
      transparent 64%
    ),
    linear-gradient(
      172deg,
      rgba(255, 255, 255, 0.34) 0%,
      rgba(255, 255, 255, 0) 36%,
      rgba(0, 0, 0, 0.12) 72%,
      rgba(0, 0, 0, 0.22) 100%
    ),
    linear-gradient(
      var(--bevel-light-angle, 140.2deg),
      rgba(255, 255, 255, 0.34) 0%,
      rgba(255, 255, 255, 0.06) 24%,
      rgba(0, 0, 0, 0.28) 56%,
      rgba(0, 0, 0, 0.14) 76%,
      rgba(255, 255, 255, 0.28) 100%
    ),
    linear-gradient(
      calc(var(--bevel-light-angle, 140.2deg) + 32deg),
      rgba(34, 197, 94, 0.72) 0%,
      rgba(168, 85, 247, 0.72) 34%,
      rgba(240, 84, 44, 0.72) 67%,
      rgba(250, 204, 21, 0.76) 100%
    )
  `,
  bevelBoxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.9),
    inset 0 -1px 0 rgba(255, 255, 255, 0.28),
    inset 0 0 0 0.75px rgba(255, 255, 255, 0.45)`,
  innerGlowBackground: `linear-gradient(
    var(--bevel-light-angle, 140.2deg),
    rgba(255, 255, 255, 0.86) 0%,
    rgba(255, 255, 255, 0.46) 34%,
    rgba(255, 255, 255, 0.64) 68%,
    rgba(255, 255, 255, 0.84) 100%
  )`,
  innerGlowBoxShadow: `inset 0 0 2.5px 0.9px rgba(255, 255, 255, 0.94),
    inset 0 0 5px 1.4px rgba(255, 255, 255, 0.6)`,
  innerGlowBlend: 'color-dodge',
  outerRadianceShadow: 'none',
  glowDurationSec: 10.4,
  tiltGlintRgb: '250, 204, 21',
  tiltGlintBrightRgb: '255, 255, 255',
  facetLine: null,
  borderDesktop: '4.5px',
  borderCompact: '3px',
  isMystery: true
};

function getEdition2ChromeTheme({
  isPrism,
  isGrad,
  isGlossy,
  isGlowy,
  isTotalMystery
}: {
  isPrism: boolean;
  isGrad: boolean;
  isGlossy: boolean;
  isGlowy: boolean;
  isTotalMystery: boolean;
}): Edition2ChromeTheme | null {
  if (isTotalMystery) {
    return MYSTERY_CHROME_THEME;
  }
  if (isPrism) {
    // Legendary — heated-iron incandescent 24K liquid-gold machined metal chrome
    return {
      material: 'metal',
      edgeBaseColor: '#eab308',
      bevelBackground: `
        radial-gradient(
          ellipse 68% 48% at var(--bevel-glint-x, 20%) var(--bevel-glint-y, 14%),
          rgba(255, 255, 255, 0.96) 0%,
          rgba(254, 240, 138, 0.68) 28%,
          rgba(250, 204, 21, 0.2) 54%,
          transparent 72%
        ),
        radial-gradient(
          ellipse 54% 40% at calc(100% - var(--bevel-glint-x, 20%))
            calc(100% - var(--bevel-glint-y, 14%)),
          rgba(254, 249, 195, 0.58) 0%,
          rgba(234, 179, 8, 0.2) 44%,
          transparent 68%
        ),
        linear-gradient(
          172deg,
          rgba(255, 255, 255, 0.42) 0%,
          rgba(255, 255, 255, 0) 36%,
          rgba(66, 32, 6, 0.14) 72%,
          rgba(66, 32, 6, 0.26) 100%
        ),
        linear-gradient(
          var(--bevel-light-angle, 140.2deg),
          #ffffff 0%,
          #fef08a 14%,
          #eab308 34%,
          #663708 58%,
          #ca8a04 78%,
          #fef9c3 93%,
          #854d0e 100%
        )
      `,
      bevelBoxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.94),
        inset 0 -1px 0 rgba(161, 98, 7, 0.4),
        inset 0 0 0 0.8px rgba(254, 249, 195, 0.54)`,
      innerGlowBackground: `linear-gradient(
        var(--bevel-light-angle, 140.2deg),
        rgba(255, 255, 255, 0.92) 0%,
        rgba(254, 249, 195, 0.76) 24%,
        rgba(250, 204, 21, 0.72) 54%,
        rgba(234, 179, 8, 0.64) 78%,
        rgba(254, 240, 138, 0.84) 100%
      )`,
      innerGlowBoxShadow: `inset 0 0 2.5px 0.9px rgba(255, 255, 255, 0.96),
        inset 0 0 5.5px 1.6px rgba(250, 204, 21, 0.95)`,
      innerGlowBlend: 'color-dodge',
      outerRadianceShadow: `0 0 2.5px 0.6px rgba(254, 249, 195, 0.8),
        0 0 6px 1px rgba(250, 204, 21, 0.74),
        0 0 9.5px 0px rgba(217, 119, 6, 0.38)`,
      glowDurationSec: 9.8,
      tiltGlintRgb: '250, 204, 21',
      tiltGlintBrightRgb: '254, 240, 138',
      facetLine: null,
      borderDesktop: '4.5px',
      borderCompact: '3px',
      isMystery: false
    };
  }
  if (isGrad) {
    // Elite — heated-iron incandescent molten red-orange machined metal chrome
    return {
      material: 'metal',
      edgeBaseColor: '#ea580c',
      bevelBackground: `
        radial-gradient(
          ellipse 66% 48% at var(--bevel-glint-x, 20%) var(--bevel-glint-y, 14%),
          rgba(255, 247, 237, 0.95) 0%,
          rgba(253, 186, 116, 0.62) 30%,
          rgba(249, 115, 22, 0.2) 54%,
          transparent 72%
        ),
        radial-gradient(
          ellipse 54% 40% at calc(100% - var(--bevel-glint-x, 20%))
            calc(100% - var(--bevel-glint-y, 14%)),
          rgba(254, 215, 170, 0.52) 0%,
          rgba(220, 38, 38, 0.18) 44%,
          transparent 66%
        ),
        linear-gradient(
          172deg,
          rgba(255, 255, 255, 0.38) 0%,
          rgba(255, 255, 255, 0) 36%,
          rgba(69, 10, 10, 0.16) 72%,
          rgba(69, 10, 10, 0.28) 100%
        ),
        linear-gradient(
          var(--bevel-light-angle, 140.2deg),
          #fff7ed 0%,
          #fb923c 15%,
          #ea580c 34%,
          #6b1010 58%,
          #dc2626 78%,
          #fed7aa 93%,
          #9a3412 100%
        )
      `,
      bevelBoxShadow: `inset 0 1px 0 rgba(255, 247, 237, 0.9),
        inset 0 -1px 0 rgba(180, 52, 18, 0.4),
        inset 0 0 0 0.75px rgba(255, 237, 213, 0.46)`,
      innerGlowBackground: `linear-gradient(
        var(--bevel-light-angle, 140.2deg),
        rgba(255, 251, 235, 0.88) 0%,
        rgba(253, 186, 116, 0.74) 24%,
        rgba(249, 115, 22, 0.7) 54%,
        rgba(239, 68, 68, 0.62) 78%,
        rgba(255, 237, 213, 0.82) 100%
      )`,
      innerGlowBoxShadow: `inset 0 0 2.2px 0.8px rgba(255, 251, 235, 0.94),
        inset 0 0 5px 1.5px rgba(249, 115, 22, 0.92)`,
      innerGlowBlend: 'color-dodge',
      outerRadianceShadow: `0 0 2.5px 0.6px rgba(255, 237, 213, 0.74),
        0 0 5.5px 1px rgba(249, 115, 22, 0.72),
        0 0 9px 0px rgba(220, 38, 38, 0.36)`,
      glowDurationSec: 9.2,
      tiltGlintRgb: '249, 115, 22',
      tiltGlintBrightRgb: '253, 186, 116',
      facetLine: null,
      borderDesktop: '4px',
      borderCompact: '3px',
      isMystery: false
    };
  }
  if (isGlossy) {
    // Rare — jewel-cut amethyst crystal-acrylic with inner facet line, satin gloss band & violet edge glint
    return {
      material: 'plastic',
      edgeBaseColor: '#a855f7',
      bevelBackground: `
        radial-gradient(
          ellipse 70% 46% at var(--bevel-glint-x, 20%) var(--bevel-glint-y, 14%),
          rgba(255, 255, 255, 0.96) 0%,
          rgba(245, 208, 254, 0.72) 24%,
          rgba(232, 121, 249, 0.24) 50%,
          transparent 70%
        ),
        radial-gradient(
          ellipse 54% 40% at calc(100% - var(--bevel-glint-x, 20%))
            calc(100% - var(--bevel-glint-y, 14%)),
          rgba(250, 232, 255, 0.56) 0%,
          rgba(192, 38, 211, 0.2) 44%,
          transparent 66%
        ),
        linear-gradient(
          var(--bevel-light-angle, 140.2deg),
          transparent 26%,
          rgba(250, 232, 255, 0.46) 37%,
          rgba(255, 255, 255, 0.7) 41%,
          rgba(240, 171, 252, 0.38) 46%,
          rgba(165, 243, 252, 0.18) 50%,
          transparent 58%
        ),
        linear-gradient(
          168deg,
          rgba(255, 255, 255, 0.3) 0%,
          rgba(255, 255, 255, 0.02) 40%,
          rgba(59, 7, 100, 0.24) 100%
        ),
        linear-gradient(
          var(--bevel-light-angle, 140.2deg),
          rgba(232, 121, 249, 0.97) 0%,
          rgba(168, 85, 247, 0.96) 28%,
          rgba(124, 58, 237, 0.98) 60%,
          rgba(192, 38, 211, 0.95) 84%,
          rgba(240, 171, 252, 0.96) 100%
        )
      `,
      bevelBoxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.96),
        inset 1px 0 0 rgba(255, 255, 255, 0.64),
        inset 0 -1px 0 rgba(88, 28, 135, 0.55),
        inset -1px 0 0 rgba(107, 33, 168, 0.4)`,
      innerGlowBackground: `radial-gradient(
        ellipse 90% 70% at 50% 0%,
        rgba(240, 171, 252, 0.9) 0%,
        rgba(217, 70, 239, 0.86) 38%,
        rgba(192, 38, 211, 0.82) 70%,
        rgba(147, 51, 234, 0.8) 100%
      )`,
      innerGlowBoxShadow: `inset 0 0 1.5px 0.5px rgba(250, 232, 255, 0.7),
        inset 0 0 6px 2px rgba(192, 38, 211, 0.9)`,
      innerGlowBlend: 'screen',
      outerRadianceShadow: `0 0 2.5px 0.5px rgba(245, 208, 254, 0.82),
        0 0 6.5px 1px rgba(217, 70, 239, 0.72),
        0 0 11px 0px rgba(147, 51, 234, 0.46)`,
      glowDurationSec: 8.4,
      tiltGlintRgb: '217, 70, 239',
      tiltGlintBrightRgb: '245, 208, 254',
      facetLine: {
        color: 'rgba(250, 232, 255, 0.78)',
        glow: 'rgba(232, 121, 249, 0.6)'
      },
      borderDesktop: '4px',
      borderCompact: '2.75px',
      isMystery: false
    };
  }
  if (isGlowy) {
    // Superior — translucent emerald polycarbonate plastic with internal car-lens LED glow
    return {
      material: 'plastic',
      edgeBaseColor: '#34d399',
      bevelBackground: `
        radial-gradient(
          ellipse 72% 48% at var(--bevel-glint-x, 20%) var(--bevel-glint-y, 14%),
          rgba(255, 255, 255, 0.76) 0%,
          rgba(167, 243, 208, 0.4) 34%,
          transparent 70%
        ),
        radial-gradient(
          ellipse 56% 40% at calc(100% - var(--bevel-glint-x, 20%))
            calc(100% - var(--bevel-glint-y, 14%)),
          rgba(209, 250, 229, 0.36) 0%,
          transparent 64%
        ),
        linear-gradient(
          168deg,
          rgba(255, 255, 255, 0.32) 0%,
          rgba(255, 255, 255, 0.04) 38%,
          rgba(6, 95, 70, 0.12) 100%
        ),
        linear-gradient(
          var(--bevel-light-angle, 140.2deg),
          rgba(74, 222, 128, 0.78) 0%,
          rgba(34, 197, 94, 0.7) 34%,
          rgba(16, 185, 129, 0.76) 68%,
          rgba(110, 231, 183, 0.72) 100%
        )
      `,
      bevelBoxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.84),
        inset 1px 0 0 rgba(255, 255, 255, 0.54),
        inset 0 -1px 0 rgba(52, 211, 153, 0.42),
        inset 0 0 0 1px rgba(167, 243, 208, 0.36)`,
      innerGlowBackground: `radial-gradient(
        ellipse 88% 68% at 50% 0%,
        rgba(236, 253, 245, 0.88) 0%,
        rgba(110, 231, 183, 0.58) 46%,
        rgba(52, 211, 153, 0.44) 100%
      )`,
      innerGlowBoxShadow: `inset 0 0 3px 1px rgba(236, 253, 245, 0.92),
        inset 0 0 6px 2px rgba(52, 211, 153, 0.78)`,
      innerGlowBlend: 'screen',
      outerRadianceShadow: `0 0 4.5px 0px rgba(52, 211, 153, 0.62),
        0 0 9px 0px rgba(16, 185, 129, 0.28)`,
      glowDurationSec: 7.6,
      tiltGlintRgb: null,
      tiltGlintBrightRgb: null,
      facetLine: null,
      borderDesktop: '4px',
      borderCompact: '2.75px',
      isMystery: false
    };
  }
  return null;
}

function classicTotalMysteryGlowShadow(color: string) {
  return `0px 0px 7px ${color},
    0px 0px 7px ${color},
    0 0 7px ${color},
    0 0 7px ${color},
    0 0 7px 2px rgba(255, 255, 255, 0.3),
    0 35px 28px -22px rgba(15, 23, 42, 0.35)`;
}

export default function useAICard(card: any, compact = false) {
  const {
    memoizedQualityProps,
    cardColor,
    promptText,
    word,
    engine
  } = useMemo(() => {
    const mp = qualityProps[card?.quality] || {};
    const cardObj: any = card?.level ? cardLevelHash[card.level] : {};
    const derivedColor = Color[card?.isBurned ? 'black' : cardObj.color]?.();

    function getPromptText(prompt = '', targetWord = '', colorStr = '') {
      if (!targetWord) return prompt;
      const escaped = targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'gi');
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
    const resolvedWord = getAICardDisplayWord(displayCard);
    const resolvedPrompt = getAICardDisplayPrompt(displayCard);
    const finalPromptText =
      resolvedWord && resolvedWord !== '???'
        ? getPromptText(resolvedPrompt, resolvedWord, cardObj.color)
        : resolvedPrompt;
    const finalEngine = getAICardDisplayEngine({
      engine: card?.engine,
      imagePath: card?.imagePath,
      isBurned: card?.isBurned,
      isMysteryCard: card?.isMysteryCard
    });

    return {
      memoizedQualityProps: mp,
      cardColor: derivedColor,
      promptText: finalPromptText,
      word: resolvedWord,
      engine: finalEngine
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

  if (!card) return {};

  const layers = getAICardQualityLayers(card);
  const {
    isEdition2,
    isBlackCard,
    isGlowy,
    isGlossy,
    isGrad,
    isSparky,
    isPrism,
    isTotalMystery
  } = layers;

  const qualityColor = memoizedQualityProps.color || cardColor;

  // =========================================================================
  // CLASSIC EDITION (edition = 1) — 100% frozen original 2.7.37 / 2.7.39 look
  // =========================================================================
  if (!isEdition2) {
    const classicMysteryFrames = isTotalMystery
      ? totalMysteryCycleKeyframes(
          (color) => `box-shadow: ${classicTotalMysteryGlowShadow(color)};`
        )
      : '';
    const classicMysteryAnimation = isTotalMystery
      ? `${classicMysteryFrames} ${TOTAL_MYSTERY_CYCLE_SECONDS}s linear infinite`
      : '';

    return {
      promptText,
      word,
      cardColor,
      engine,
      layers,
      cardCss: css`
        .card {
          --classic-grad-pos: 50% 50%;
          --classic-sprk-pos: 50% 50%;
          --classic-sprk-opc: 1;
          will-change: transform, opacity, filter;
          transform: translateZ(0);
          touch-action: pan-x pan-y;
          position: relative;
          overflow: hidden;
          border-radius: 5% / 3.5%;
          transform-origin: center;

          box-shadow: ${isPrism
            ? `0px 0px 7px ${qualityColor},
               0px 0px 10px ${qualityColor},
               0 0 12px ${qualityColor},
               0 0 15px ${qualityColor},
               0 0 7px 2px rgba(255, 255, 255, 0.3),
               0 35px 28px -22px rgba(15, 23, 42, 0.35)`
            : isGlowy
              ? `0px 0px 7px ${qualityColor},
                 0px 0px 7px ${qualityColor},
                 0 0 7px ${qualityColor},
                 0 0 7px ${qualityColor},
                 0 0 7px 2px rgba(255, 255, 255, 0.3),
                 0 35px 28px -22px rgba(15, 23, 42, 0.35)`
              : `-5px -5px 5px -5px ${cardColor},
                 3px 3px 3px -3px ${cardColor},
                 -5px -5px 7px -3px transparent,
                 5px 5px 7px -3px transparent,
                 0 0 3px 0px rgba(255, 255, 255, 0),
                 0 24px 22px -18px rgba(15, 23, 42, 0.35)`};

          background-color: ${cardColor};
          ${isTotalMystery ? `animation: ${classicMysteryAnimation};` : ''}
          transition:
            transform 0.4s cubic-bezier(0.22, 1, 0.36, 1),
            box-shadow 0.2s ease;

          &[data-touch-tilting='true'] {
            ${isPrism
              ? `box-shadow:
                  -20px -20px 30px -25px ${qualityColor},
                  20px 20px 30px -25px ${qualityColor},
                  -7px -7px 10px -5px ${qualityColor},
                  7px 7px 10px -5px ${qualityColor},
                  0 0 20px 6px ${qualityColor},
                  0 55px 35px -30px rgba(15, 23, 42, 0.5);`
              : isGlowy
                ? `box-shadow:
                  -20px -20px 30px -25px ${qualityColor},
                  20px 20px 30px -25px ${qualityColor},
                  -7px -7px 10px -5px ${qualityColor},
                  7px 7px 10px -5px ${qualityColor},
                  0 0 13px 4px rgba(255, 255, 255, 0.3),
                  0 55px 35px -30px rgba(15, 23, 42, 0.5);`
                : `box-shadow:
                  -8px -8px 15px -10px ${cardColor},
                  8px 8px 15px -10px ${cardColor},
                  0 45px 30px -25px rgba(0, 0, 0, 0.4);`}
            ${isGrad
              ? `background-image: linear-gradient(
                   115deg,
                   transparent 20%,
                   ${classicColor1} 36%,
                   ${classicColor2} 43%,
                   ${classicColor3} 50%,
                   ${classicColor4} 57%,
                   ${classicColor5} 64%,
                   transparent 80%
                 );`
              : ''}
          }

          @media (hover: hover) {
            &:hover {
              transform: translateY(-6px);
              ${isPrism
                ? `box-shadow:
                    -20px -20px 30px -25px ${qualityColor},
                    20px 20px 30px -25px ${qualityColor},
                    -7px -7px 10px -5px ${qualityColor},
                    7px 7px 10px -5px ${qualityColor},
                    0 0 20px 6px ${qualityColor},
                    0 55px 35px -30px rgba(15, 23, 42, 0.5);`
                : isGlowy
                  ? `box-shadow:
                    -20px -20px 30px -25px ${qualityColor},
                    20px 20px 30px -25px ${qualityColor},
                    -7px -7px 10px -5px ${qualityColor},
                    7px 7px 10px -5px ${qualityColor},
                    0 0 13px 4px rgba(255, 255, 255, 0.3),
                    0 55px 35px -30px rgba(15, 23, 42, 0.5);`
                  : `box-shadow:
                    -8px -8px 15px -10px ${cardColor},
                    8px 8px 15px -10px ${cardColor},
                    0 45px 30px -25px rgba(0, 0, 0, 0.4);`}
              ${isGrad
                ? `background-image: linear-gradient(
                     115deg,
                     transparent 20%,
                     ${classicColor1} 36%,
                     ${classicColor2} 43%,
                     ${classicColor3} 50%,
                     ${classicColor4} 57%,
                     ${classicColor5} 64%,
                     transparent 80%
                   );`
                : ''}
            }
          }

          &:before {
            content: '';
            position: absolute;
            left: 0;
            right: 0;
            bottom: 0;
            top: 0;
            background-repeat: no-repeat;
            background-position: 50% 50%;
            background-size: 300% 300%;
            opacity: 0.5;
            mix-blend-mode: color-dodge;
            transition: all 0.33s ease;
            pointer-events: none;
            z-index: 2;
            ${!card.isBurned
              ? `background-image: linear-gradient(
                   115deg,
                   transparent 0%,
                   ${classicColor1} 25%,
                   transparent 47%,
                   transparent 53%,
                   ${cardColor} 75%,
                   transparent 100%
                 );`
              : ''}
            ${card.isBurned ? 'opacity: 1;' : 'filter: brightness(0.5) contrast(1);'}
            ${isGlossy ? 'transition: none; animation: gloss 7s ease-in-out infinite;' : ''}
          }

          &:after {
            content: '';
            position: absolute;
            left: 0;
            right: 0;
            bottom: 0;
            top: 0;
            opacity: 0;
            mix-blend-mode: color-dodge;
            transition: all 0.33s ease;
            pointer-events: none;
            z-index: 3;
          }

          ${isPrism
            ? `
            &:after {
              background-image:
                linear-gradient(
                  45deg,
                  transparent 0%,
                  rgba(255, 0, 0, 0.15) 10%,
                  rgba(255, 165, 0, 0.15) 20%,
                  rgba(255, 255, 0, 0.15) 30%,
                  rgba(0, 255, 0, 0.15) 40%,
                  rgba(0, 127, 255, 0.15) 50%,
                  rgba(75, 0, 130, 0.15) 60%,
                  rgba(148, 0, 211, 0.15) 70%,
                  transparent 80%,
                  transparent 100%
                ),
                conic-gradient(
                  from 0deg at 50% 50%,
                  #ff000070 0deg, #ff880070 30deg, #ffff0070 60deg,
                  #00ff0070 90deg, #00ffff70 120deg, #0088ff70 150deg,
                  #0000ff70 180deg, #8800ff70 210deg, #ff00ff70 240deg,
                  #ff008870 270deg, #ff000070 300deg, #ff880070 330deg, #ff000070 360deg
                ),
                url(${sparklesUrl}),
                url(${holoUrl}),
                linear-gradient(
                  125deg,
                  #ff008460 15%,
                  #fca40050 30%,
                  #ffff0040 40%,
                  #00ff8a30 60%,
                  #00cfff50 70%,
                  #cc4cfa60 85%
                );
              background-position: 50% 50%;
              background-size: 300% 300%, 150% 150%, 160%, 160%, 100% 100%;
              background-blend-mode: overlay;
              filter: brightness(1) contrast(1) saturate(1.1);
              transition: all 0.33s ease;
              animation: holoRainbow 8s linear infinite, prismShift 12s ease-in-out infinite;
              opacity: 0.8;
            }
          `
            : isSparky
              ? `
            &:after {
              background-image:
                conic-gradient(
                  from 0deg at 50% 50%,
                  #ff000060 0deg, #ff880060 30deg, #ffff0060 60deg,
                  #00ff0060 90deg, #00ffff60 120deg, #0088ff60 150deg,
                  #0000ff60 180deg, #8800ff60 210deg, #ff00ff60 240deg,
                  #ff008860 270deg, #ff000060 300deg, #ff880060 330deg, #ff000060 360deg
                ),
                url(${sparklesUrl}),
                url(${holoUrl}),
                linear-gradient(
                  125deg,
                  #ff008450 15%,
                  #fca40040 30%,
                  #ffff0030 40%,
                  #00ff8a20 60%,
                  #00cfff40 70%,
                  #cc4cfa50 85%
                );
              background-position: 50% 50%;
              background-size: 150% 150%, 160%, 160%, 100% 100%;
              background-blend-mode: overlay;
              filter: brightness(1) contrast(1);
              transition: all 0.33s ease;
              animation: holoRainbow 8s linear infinite;
              opacity: 0.75;
            }
          `
              : ''}

          &[data-touch-tilting='true']:after {
            ${isPrism
              ? 'filter: brightness(1.1) contrast(1.1) saturate(1.2);'
              : !card.isBurned
                ? 'filter: brightness(1) contrast(1);'
                : ''}
            ${isGlossy
              ? 'background-position: var(--classic-sprk-pos); opacity: var(--classic-sprk-opc);'
              : 'opacity: 1;'}
          }

          &[data-touch-tilting='true']:before {
            animation: none;
            ${isGrad
              ? `background-image: linear-gradient(
                   110deg,
                   transparent 25%,
                   ${classicColor1} 48%,
                   ${cardColor} 52%,
                   transparent 75%
                 );`
              : ''}
            background-position: ${isGlossy ? 'var(--classic-grad-pos)' : '50% 50%'};
            background-size: 250% 250%;
            opacity: 0.88;
            ${!card.isBurned ? 'filter: brightness(0.66) contrast(1.33);' : ''}
            transition: none;
          }

          &[data-touch-tilting='true']:before,
          &[data-touch-tilting='true']:after {
            animation: none;
          }

          @media (hover: hover) {
            &:hover:after {
              ${isPrism
                ? 'filter: brightness(1.1) contrast(1.1) saturate(1.2);'
                : !card.isBurned
                  ? 'filter: brightness(1) contrast(1);'
                  : ''}
              ${isGlossy
                ? 'background-position: var(--classic-sprk-pos); opacity: var(--classic-sprk-opc);'
                : 'opacity: 1;'}
            }

            &:hover:before {
              animation: none;
              ${isGrad
                ? `background-image: linear-gradient(
                     110deg,
                     transparent 25%,
                     ${classicColor1} 48%,
                     ${cardColor} 52%,
                     transparent 75%
                   );`
                : ''}
              background-position: ${isGlossy ? 'var(--classic-grad-pos)' : '50% 50%'};
              background-size: 250% 250%;
              opacity: 0.88;
              ${!card.isBurned ? 'filter: brightness(0.66) contrast(1.33);' : ''}
              transition: none;
            }

            &:hover:before,
            &:hover:after {
              animation: none;
            }
          }

          &.animated {
            transition: none;
            animation: holoCard 12s ease 0s 1
              ${isTotalMystery ? `, ${classicMysteryAnimation}` : ''};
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

          width: ${compact
            ? 'var(--ai-card-preview-art-width, 7.5rem)'
            : 'var(--ai-card-width, clamp(12.9vw, 32vh, 30vw))'};
          height: ${compact
            ? 'var(--ai-card-preview-art-height, 10.5rem)'
            : 'var(--ai-card-height, clamp(20vw, 46vh, 42vw))'};
          @media (max-width: ${mobileMaxWidth}) {
            width: ${compact
              ? 'var(--ai-card-preview-art-width, 7.5rem)'
              : 'var(--ai-card-width, clamp(25vw, 16vh, 35vw))'};
            height: ${compact
              ? 'var(--ai-card-preview-art-height, 10.5rem)'
              : 'var(--ai-card-height, clamp(30vw, 25vh, 50vw))'};
          }
        }

        .card-flipper {
          position: relative;
          width: 100%;
          height: 100%;
        }

        .card-face--front {
          position: relative;
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
        }

        @keyframes holoSparkle {
          0%,
          100% {
            opacity: 0.75;
            background-position: 50% 50%;
            filter: brightness(1.2) contrast(1.25);
          }
          5%,
          8% {
            opacity: 1;
            background-position: 40% 40%;
            filter: brightness(0.8) contrast(1.2);
          }
          13%,
          16% {
            opacity: 0.5;
            background-position: 50% 50%;
            filter: brightness(1.2) contrast(0.8);
          }
          35%,
          38% {
            opacity: 1;
            background-position: 60% 60%;
            filter: brightness(1) contrast(1);
          }
          55% {
            opacity: 0.33;
            background-position: 45% 45%;
            filter: brightness(1.2) contrast(1.25);
          }
        }

        @keyframes gloss {
          0%,
          100% {
            background-position: 0% 50%;
            opacity: 0.4;
          }
          50% {
            background-position: 100% 50%;
            opacity: 0.7;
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
            opacity: 0.5;
            background-position: 50% 50%;
            filter: brightness(0.5) contrast(1);
          }
          5%,
          9% {
            background-position: 100% 100%;
            opacity: 1;
            filter: brightness(0.75) contrast(1.25);
          }
          13%,
          17% {
            background-position: 0% 0%;
            opacity: 0.88;
          }
          35%,
          39% {
            background-position: 100% 100%;
            opacity: 1;
            filter: brightness(0.5) contrast(1);
          }
          55% {
            background-position: 0% 0%;
            opacity: 1;
            filter: brightness(0.75) contrast(1.25);
          }
        }

        @keyframes holoCard {
          0%,
          100% {
            transform: rotateZ(0deg) rotateX(0deg) rotateY(0deg);
          }
          5%,
          8% {
            transform: rotateZ(0deg) rotateX(6deg) rotateY(-20deg);
          }
          13%,
          16% {
            transform: rotateZ(0deg) rotateX(-9deg) rotateY(32deg);
          }
          35%,
          38% {
            transform: rotateZ(3deg) rotateX(12deg) rotateY(20deg);
          }
          55% {
            transform: rotateZ(-3deg) rotateX(-12deg) rotateY(-27deg);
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

        @media (prefers-reduced-motion: reduce) {
          .card,
          .card:before,
          .card:after {
            animation: none !important;
          }
        }
      `
    };
  }

  // =========================================================================
  // EDITION 2+ (edition >= 2) — Crisp Quality-Colored Metallic Chrome Border,
  // Strict Additive Surface Craft (zero fuzzy outer neon glow!) & 3D Collector Back
  // =========================================================================
  const chromeTheme = getEdition2ChromeTheme({
    isPrism,
    isGrad,
    isGlossy,
    isGlowy,
    isTotalMystery
  });
  const hasChrome = !!chromeTheme;
  const isMetalBezel = chromeTheme?.material === 'metal';

  // Physical card elevation at rest: ZERO ambient glow or pulsing halo!
  // On hover/tilt, metal chrome (Elite/Legendary) catches a tight lit-edge specular glint
  // driven purely by 3D spring physics — fading smoothly back to 0 when resting on the desk.
  const neutralRestElevation = isBlackCard
    ? `0 2px 6px rgba(15, 23, 42, 0.24),
       0 20px 26px -18px rgba(15, 23, 42, 0.48)`
    : `0 2px 6px rgba(15, 23, 42, 0.14),
       0 18px 24px -16px rgba(15, 23, 42, 0.34)`;

  const neutralHoverElevation = isBlackCard
    ? `0 6px 14px rgba(15, 23, 42, 0.28),
       0 28px 34px -18px rgba(15, 23, 42, 0.56)`
    : `0 6px 14px rgba(15, 23, 42, 0.18),
       0 26px 32px -18px rgba(15, 23, 42, 0.42)`;

  const metalTiltEdgeGlint =
    chromeTheme &&
    !chromeTheme.isMystery &&
    chromeTheme.tiltGlintRgb &&
    chromeTheme.tiltGlintBrightRgb
      ? `var(--bevel-bloom-x, -1.08px) var(--bevel-bloom-y, -1.3px) calc(var(--bevel-bloom, 0) * 6px) 0px rgba(${chromeTheme.tiltGlintRgb}, calc(var(--bevel-bloom, 0) * 0.5)),
         0 0 calc(var(--bevel-bloom, 0) * 4px) 0px rgba(${chromeTheme.tiltGlintBrightRgb}, calc(var(--bevel-bloom, 0) * 0.3)),`
      : '';

  const restFaceShadow = `${metalTiltEdgeGlint} ${neutralRestElevation}`;
  const hoverFaceShadow = `${metalTiltEdgeGlint} ${neutralHoverElevation}`;

  const chromeBorderSize = chromeTheme
    ? compact
      ? chromeTheme.borderCompact
      : chromeTheme.borderDesktop
    : '0px';
  const chromeBorderMobile = chromeTheme ? chromeTheme.borderCompact : '0px';

  return {
    promptText,
    word,
    cardColor,
    engine,
    layers,
    cardCss: css`
      .card {
        --glare-x: 50%;
        --glare-y: 50%;
        --glare-angle: 128deg;
        --fresnel: 0;
        --diffraction-hue: 0deg;
        --bevel-glint-x: 20%;
        --bevel-glint-y: 14%;
        --bevel-light-angle: 140.2deg;
        --bevel-bloom: 0;
        --bevel-bloom-x: -1.08px;
        --bevel-bloom-y: -1.3px;
        will-change: transform, opacity;
        transform-style: preserve-3d;
        touch-action: pan-x pan-y;
        position: relative;
        border-radius: 5% / 3.5%;
        transform-origin: center;
        width: ${compact
          ? 'var(--ai-card-preview-art-width, 7.5rem)'
          : 'var(--ai-card-width, clamp(12.9vw, 32vh, 30vw))'};
        height: ${compact
          ? 'var(--ai-card-preview-art-height, 10.5rem)'
          : 'var(--ai-card-height, clamp(20vw, 46vh, 42vw))'};

        @media (max-width: ${mobileMaxWidth}) {
          width: ${compact
            ? 'var(--ai-card-preview-art-width, 7.5rem)'
            : 'var(--ai-card-width, clamp(25vw, 16vh, 35vw))'};
          height: ${compact
            ? 'var(--ai-card-preview-art-height, 10.5rem)'
            : 'var(--ai-card-height, clamp(30vw, 25vh, 50vw))'};
        }

        &.animated {
          animation: holoCard 12s ease 0s 1;
        }
      }

      .card-flipper {
        position: relative;
        width: 100%;
        height: 100%;
        transform-style: preserve-3d;
        transition: transform 0.56s cubic-bezier(0.22, 1, 0.36, 1);
      }

      .card-flipper--flipped {
        transform: rotateY(180deg);
      }

      .card-face {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        border-radius: 5% / 3.5%;
        overflow: hidden;
        backface-visibility: hidden;
        -webkit-backface-visibility: hidden;
        background-color: ${cardColor};
        box-shadow: ${restFaceShadow};
        transition: box-shadow 0.2s ease;
      }

      /* Tight external bezel radiance (strictly outside the card border-box so artwork shadows
         stay 100% untouched):
         - Plastic (Superior/Rare): airy translucent car-lens light scatter, slowly waking & fading
         - Metal (Elite/Legendary/Mystery): dense tight heated-iron thermal halo on forge bellows */
      .card-bevel-radiance {
        position: absolute;
        inset: 0;
        border-radius: 5% / 3.5%;
        pointer-events: none;
        background: transparent;
        box-shadow: ${chromeTheme && !chromeTheme.isMystery
          ? chromeTheme.outerRadianceShadow
          : 'none'};
        opacity: 0.14;
        animation: ${chromeTheme && !chromeTheme.isMystery
          ? isMetalBezel
            ? `ed2MetalForgeGlow ${chromeTheme.glowDurationSec}s cubic-bezier(0.32, 0.04, 0.22, 1) var(--glow-phase, 0s) infinite`
            : `ed2PlasticLensGlow ${chromeTheme.glowDurationSec}s ease-in-out var(--glow-phase, 0s) infinite`
          : 'none'};
        will-change: opacity;
      }

      .card-bevel-radiance--mystery {
        opacity: 0.16;
        animation:
          ed2StarmanThermalHalo 11.6s ease-in-out var(--starman-phase, 0s)
            infinite,
          ed2MetalForgeGlow ${MYSTERY_CHROME_THEME.glowDurationSec}s
            cubic-bezier(0.32, 0.04, 0.22, 1) var(--glow-phase, 0s) infinite;
      }

      .card-face--front {
        display: flex;
        align-items: center;
        transform: rotateY(0deg);
      }

      .card-face--back {
        transform: rotateY(180deg);
        background-color: ${chromeTheme ? chromeTheme.edgeBaseColor : '#0b1026'};
        ${chromeTheme ? 'padding: 1.5px; box-sizing: border-box;' : ''}
      }

      .card-face--back-mystery {
        background-color: #16a34a;
        padding: 1.5px;
        box-sizing: border-box;
        animation: ed2StarmanBezelColor 11.6s ease-in-out var(--starman-phase, 0s)
          infinite;
      }

      .card-face--back > [data-card-back] {
        border-radius: inherit;
      }

      .card[data-touch-tilting='true'] .card-face {
        box-shadow: ${hoverFaceShadow};
      }

      @media (hover: hover) {
        .card:hover .card-face {
          box-shadow: ${hoverFaceShadow};
        }
      }

      /* Layer 2 (Rare+): Soft directional satin sheen driven by 3D specular glare + Fresnel.
         Dialed back on Legendary so dark artwork shadows remain 100% deep & crisp. */
      .card-layer-satin {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        z-index: 3;
        mix-blend-mode: soft-light;
        background-image:
          radial-gradient(
            circle at var(--glare-x, 50%) var(--glare-y, 50%),
            rgba(255, 255, 255, 0.34) 0%,
            rgba(255, 255, 255, 0.1) 36%,
            transparent 70%
          ),
          linear-gradient(
            var(--glare-angle, 128deg),
            transparent 22%,
            rgba(255, 255, 255, 0.28) 48%,
            rgba(255, 255, 255, 0.08) 56%,
            transparent 76%
          );
        background-size: 100% 100%, 240% 240%;
        background-position: 50% 50%, 50% 50%;
        opacity: ${isPrism ? 0.14 : isGlossy ? 0.24 : 0};
        transition: opacity 0.22s ease;
      }

      .card[data-touch-tilting='true'] .card-layer-satin {
        background-position:
          50% 50%,
          var(--glare-x, 50%) var(--glare-y, 50%);
        opacity: ${isPrism
          ? 'calc(0.2 + var(--fresnel, 0) * 0.18)'
          : isGlossy
            ? 'calc(0.42 + var(--fresnel, 0) * 0.34)'
            : 0};
      }

      @media (hover: hover) {
        .card:hover .card-layer-satin {
          background-position:
            50% 50%,
            var(--glare-x, 50%) var(--glare-y, 50%);
          opacity: ${isPrism
            ? 'calc(0.2 + var(--fresnel, 0) * 0.18)'
            : isGlossy
              ? 'calc(0.42 + var(--fresnel, 0) * 0.34)'
              : 0};
        }
      }

      /* Layer 3 (Elite+): Pure color-dodge specular directional refraction glint
         (ZERO screen haze over dark artwork shadows!) */
      .card-layer-prism-sweep {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        z-index: 4;
        mix-blend-mode: color-dodge;
        background-image: linear-gradient(
          var(--glare-angle, 128deg),
          transparent 24%,
          rgba(255, 232, 200, 0.24) 40%,
          rgba(255, 250, 235, 0.38) 49%,
          rgba(253, 186, 116, 0.22) 57%,
          rgba(244, 114, 182, 0.14) 66%,
          transparent 80%
        );
        background-size: 250% 250%;
        background-position: var(--glare-x, 50%) var(--glare-y, 50%);
        opacity: ${isGrad ? 0.24 : 0};
        transition: opacity 0.22s ease;
      }

      .card[data-touch-tilting='true'] .card-layer-prism-sweep {
        opacity: ${isGrad ? 'calc(0.42 + var(--fresnel, 0) * 0.38)' : 0};
      }

      @media (hover: hover) {
        .card:hover .card-layer-prism-sweep {
          opacity: ${isGrad ? 'calc(0.42 + var(--fresnel, 0) * 0.38)' : 0};
        }
      }

      /* Layer 4a (Legendary): Pure color-dodge backlit diagonal inner shine
         (NO normal-alpha milky inset fog — preserves deep espresso artwork shadows while
         making bright gold/light bands glow luxuriously from within!) */
      .card-layer-inner-shine {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        z-index: 4;
        mix-blend-mode: color-dodge;
        background-image: linear-gradient(
          var(--glare-angle, 118deg),
          transparent 6%,
          rgba(236, 155, 182, 0.44) 26%,
          transparent 46%,
          transparent 54%,
          ${isBlackCard ? 'rgba(250, 204, 21, 0.38)' : cardColor} 74%,
          transparent 94%
        );
        background-size: 290% 290%;
        background-position: 25% 50%;
        filter: brightness(0.56) contrast(1.06);
        opacity: ${isPrism ? 0.56 : 0};
        animation: ${isPrism ? 'ed2InnerShineGlide 10s ease-in-out infinite' : 'none'};
        transition: opacity 0.22s ease, filter 0.22s ease;
      }

      .card[data-touch-tilting='true'] .card-layer-inner-shine {
        animation: none;
        background-position: var(--glare-x, 50%) var(--glare-y, 50%);
        filter: brightness(calc(0.62 + var(--fresnel, 0) * 0.26)) contrast(1.24);
        opacity: ${isPrism ? 'calc(0.72 + var(--fresnel, 0) * 0.22)' : 0};
      }

      @media (hover: hover) {
        .card:hover .card-layer-inner-shine {
          animation: none;
          background-position: var(--glare-x, 50%) var(--glare-y, 50%);
          filter: brightness(calc(0.62 + var(--fresnel, 0) * 0.26)) contrast(1.24);
          opacity: ${isPrism ? 'calc(0.72 + var(--fresnel, 0) * 0.22)' : 0};
        }
      }

      /* Layer 4 (Legendary): 100% original Edition 2 Velvet Starlight Nebula stack
         (conic prism + deliberate 54-frame 3.78s velvet-starlight-ed2.webp + silky holo-ed2-foil.webp
         with zero legacy chunky hex blobs + vivid rainbow foil) driven by 3D diffraction hue & Fresnel */
      .card-layer-holo {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        z-index: 5;
        mix-blend-mode: color-dodge;
        background-image:
          linear-gradient(
            45deg,
            transparent 0%,
            rgba(255, 0, 0, 0.16) 10%,
            rgba(255, 165, 0, 0.16) 20%,
            rgba(255, 255, 0, 0.16) 30%,
            rgba(0, 255, 0, 0.16) 40%,
            rgba(0, 127, 255, 0.16) 50%,
            rgba(75, 0, 130, 0.16) 60%,
            rgba(148, 0, 211, 0.16) 70%,
            transparent 80%,
            transparent 100%
          ),
          conic-gradient(
            from 0deg at 50% 50%,
            #ff000072 0deg,
            #ff880072 30deg,
            #ffff0072 60deg,
            #00ff0072 90deg,
            #00ffff72 120deg,
            #0088ff72 150deg,
            #0000ff72 180deg,
            #8800ff72 210deg,
            #ff00ff72 240deg,
            #ff008872 270deg,
            #ff000072 300deg,
            #ff880072 330deg,
            #ff000072 360deg
          ),
          url(${velvetStarlightEd2Url}),
          url(${holoEd2FoilUrl}),
          linear-gradient(
            125deg,
            #ff008460 15%,
            #fca40054 30%,
            #ffff0044 40%,
            #00ff8a34 60%,
            #00cfff52 70%,
            #cc4cfa60 85%
          );
        background-size: 300% 300%, 150% 150%, 108%, 135%, 100% 100%;
        background-position: 50% 50%, 50% 50%, 50% 50%, 50% 50%, 50% 50%;
        background-blend-mode: overlay;
        filter: brightness(1.04) contrast(1.08) saturate(1.2);
        opacity: ${isPrism || isSparky ? 0.86 : 0};
        animation: ${isPrism || isSparky
          ? 'ed2HoloRainbow 16s linear infinite, ed2PrismShift 18s ease-in-out infinite'
          : 'none'};
        transition: opacity 0.22s ease, filter 0.22s ease;
      }

      .card[data-touch-tilting='true'] .card-layer-holo {
        animation: none;
        background-position:
          var(--glare-x, 50%) var(--glare-y, 50%),
          50% 50%,
          calc(50% + (var(--glare-x, 50%) - 50%) * -0.22)
            calc(50% + (var(--glare-y, 50%) - 50%) * -0.22),
          calc(50% + (var(--glare-x, 50%) - 50%) * 0.28)
            calc(50% + (var(--glare-y, 50%) - 50%) * 0.28),
          50% 50%;
        opacity: ${isPrism || isSparky ? 1 : 0};
        filter: brightness(calc(1.08 + var(--fresnel, 0) * 0.14)) contrast(1.12)
          saturate(calc(1.2 + var(--fresnel, 0) * 0.16))
          hue-rotate(var(--diffraction-hue, 0deg));
      }

      @media (hover: hover) {
        .card:hover .card-layer-holo {
          animation: none;
          background-position:
            var(--glare-x, 50%) var(--glare-y, 50%),
            50% 50%,
            calc(50% + (var(--glare-x, 50%) - 50%) * -0.22)
              calc(50% + (var(--glare-y, 50%) - 50%) * -0.22),
            calc(50% + (var(--glare-x, 50%) - 50%) * 0.28)
              calc(50% + (var(--glare-y, 50%) - 50%) * 0.28),
            50% 50%;
          opacity: ${isPrism || isSparky ? 1 : 0};
          filter: brightness(calc(1.08 + var(--fresnel, 0) * 0.14)) contrast(1.12)
            saturate(calc(1.2 + var(--fresnel, 0) * 0.16))
            hue-rotate(var(--diffraction-hue, 0deg));
        }
      }

      /* Layer 4b (Legendary): Polyrhythmic rapid inward-flowing micro-sparkle vortex
         (36 frames x 30ms = 1.08s @ 33fps contrasting with 3.78s Velvet Starlight Nebula).
         Uses pure color-dodge on colored cards so dark artwork shadows stay 100% haze-free! */
      .card-layer-micro-vortex {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        z-index: 6;
        mix-blend-mode: ${isBlackCard ? 'screen' : 'color-dodge'};
        background-image: url(${microVortexEd2Url});
        background-repeat: no-repeat;
        background-size: 104% 104%;
        background-position: 50% 50%;
        opacity: ${isPrism || isSparky ? 0.82 : 0};
        transition: opacity 0.22s ease;
      }

      .card[data-touch-tilting='true'] .card-layer-micro-vortex {
        background-position:
          calc(50% + (var(--glare-x, 50%) - 50%) * -0.1)
          calc(50% + (var(--glare-y, 50%) - 50%) * -0.1);
        opacity: ${isPrism || isSparky ? 1 : 0};
      }

      @media (hover: hover) {
        .card:hover .card-layer-micro-vortex {
          background-position:
            calc(50% + (var(--glare-x, 50%) - 50%) * -0.1)
            calc(50% + (var(--glare-y, 50%) - 50%) * -0.1);
          opacity: ${isPrism || isSparky ? 1 : 0};
        }
      }

      /* Sealed Total Mystery (Edition 2+): 100% neutral Starman pearlescent diagonal satin foil sheen */
      .card-layer-mystery-foil {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        z-index: 4;
        mix-blend-mode: color-dodge;
        background-image:
          radial-gradient(
            circle at var(--glare-x, 50%) var(--glare-y, 50%),
            rgba(255, 255, 255, 0.34) 0%,
            rgba(254, 249, 195, 0.14) 38%,
            transparent 72%
          ),
          linear-gradient(
            var(--glare-angle, 122deg),
            transparent 16%,
            rgba(134, 239, 172, 0.24) 31%,
            rgba(216, 180, 254, 0.26) 42%,
            rgba(255, 255, 255, 0.44) 50%,
            rgba(253, 186, 116, 0.26) 59%,
            rgba(254, 240, 138, 0.26) 70%,
            transparent 84%
          );
        background-size: 100% 100%, 260% 260%;
        background-position: 50% 50%, 50% 50%;
        opacity: ${isTotalMystery ? 0.34 : 0};
        animation: ${isTotalMystery ? 'mysteryFoilGlide 6s ease-in-out infinite' : 'none'};
        transition: opacity 0.22s ease;
      }

      .card[data-touch-tilting='true'] .card-layer-mystery-foil {
        animation: none;
        background-position:
          50% 50%,
          var(--glare-x, 50%) var(--glare-y, 50%);
        opacity: ${isTotalMystery ? 'calc(0.56 + var(--fresnel, 0) * 0.32)' : 0};
      }

      @media (hover: hover) {
        .card:hover .card-layer-mystery-foil {
          animation: none;
          background-position:
            50% 50%,
            var(--glare-x, 50%) var(--glare-y, 50%);
          opacity: ${isTotalMystery ? 'calc(0.56 + var(--fresnel, 0) * 0.32)' : 0};
        }
      }

      /* Layer 1 (Real Physical Card Material Ladder — Edition 2+):
         - Superior & Rare: Translucent colored clear plastic / jewel acrylic (calm at rest,
           no heavy metal shadows, no bloom, no Platinum glint — glides smoothly with 3D tilt).
         - Elite, Legendary & Sealed Mystery: Real machined metal chrome inspired by
           PlatinumSurface/styles.ts + one-time Platinum entrance glint sweep (then calm metal!). */
      .card-layer-chrome {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        overflow: hidden;
        padding: ${chromeBorderSize};
        pointer-events: none;
        z-index: 7;
        background-color: ${chromeTheme?.isMystery ? '#16a34a' : 'transparent'};
        background-image: ${chromeTheme ? chromeTheme.bevelBackground : 'none'};
        background-size: 100% 100%;
        background-position: 50% 50%;
        box-shadow: ${chromeTheme ? chromeTheme.bevelBoxShadow : 'none'};
        -webkit-mask:
          linear-gradient(#fff 0 0) content-box,
          linear-gradient(#fff 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
        opacity: ${hasChrome ? 1 : 0};
        animation: ${chromeTheme?.isMystery
          ? 'ed2StarmanBezelColor 11.6s ease-in-out var(--starman-phase, 0s) infinite'
          : 'none'};
        transition: filter 0.22s ease;

        @media (max-width: ${mobileMaxWidth}) {
          padding: ${chromeBorderMobile};
        }
      }

      /* Platinum-style one-time diagonal entrance glint sweep (metal chrome tiers:
         Elite, Legendary, Sealed Total Mystery) OR inner crystal facet line (Rare plastic) —
         clipped strictly to the bezel ring! */
      .card-layer-chrome::before {
        content: '';
        position: absolute;
        pointer-events: none;
        ${chromeTheme?.facetLine
          ? `inset: calc(${chromeBorderSize} - 1px);
             border: 0.75px solid ${chromeTheme.facetLine.color};
             border-radius: inherit;
             box-shadow: 0 0 1.5px ${chromeTheme.facetLine.glow};
             background: none;
             mix-blend-mode: normal;
             opacity: 1;
             transform: none;
             animation: none;

             @media (max-width: ${mobileMaxWidth}) {
               inset: calc(${chromeBorderMobile} - 1px);
             }`
          : `inset: -40% -65%;
             background: ${isMetalBezel
               ? `linear-gradient(
                   105deg,
                   rgba(255, 255, 255, 0) 41%,
                   rgba(255, 255, 255, 0.22) 47%,
                   rgba(255, 255, 255, 0.68) 50%,
                   rgba(255, 255, 255, 0.22) 53%,
                   rgba(255, 255, 255, 0) 59%
                 )`
               : 'none'};
             mix-blend-mode: screen;
             opacity: 0;
             transform: translate3d(-65%, 0, 0);
             animation: ${isMetalBezel
               ? 'ed2MetalEntranceGlint 1.85s cubic-bezier(0.45, 0.05, 0.25, 1) var(--metal-glint-delay, 0.28s) 1 forwards'
               : 'none'};`}
      }

      /* Internal material radiance strictly clipped inside the bezel ring:
         - Plastic (Superior/Rare): subsurface LED light emitting smoothly inside clear polycarbonate
         - Metal (Elite/Legendary/Mystery): heated-iron white-hot blackbody incandescence in metal */
      .card-layer-chrome::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        background: ${chromeTheme ? chromeTheme.innerGlowBackground : 'none'};
        box-shadow: ${chromeTheme ? chromeTheme.innerGlowBoxShadow : 'none'};
        mix-blend-mode: ${chromeTheme ? chromeTheme.innerGlowBlend : 'normal'};
        opacity: 0.14;
        animation: ${chromeTheme
          ? isMetalBezel
            ? `ed2MetalForgeGlow ${chromeTheme.glowDurationSec}s cubic-bezier(0.32, 0.04, 0.22, 1) var(--glow-phase, 0s) infinite`
            : `ed2PlasticLensGlow ${chromeTheme.glowDurationSec}s ease-in-out var(--glow-phase, 0s) infinite`
          : 'none'};
      }

      .card-layer-chrome--mystery {
        padding: ${compact
          ? MYSTERY_CHROME_THEME.borderCompact
          : MYSTERY_CHROME_THEME.borderDesktop};
        background-color: #16a34a;
        background-image: ${MYSTERY_CHROME_THEME.bevelBackground};
        background-size: 100% 100%;
        box-shadow: ${MYSTERY_CHROME_THEME.bevelBoxShadow};
        opacity: 1;
        animation: ed2StarmanBezelColor 11.6s ease-in-out var(--starman-phase, 0s)
          infinite;

        &::before {
          background: linear-gradient(
            105deg,
            rgba(255, 255, 255, 0) 41%,
            rgba(255, 255, 255, 0.22) 47%,
            rgba(255, 255, 255, 0.68) 50%,
            rgba(255, 255, 255, 0.22) 53%,
            rgba(255, 255, 255, 0) 59%
          );
          animation: ed2MetalEntranceGlint 1.85s
            cubic-bezier(0.45, 0.05, 0.25, 1) var(--metal-glint-delay, 0.28s) 1
            forwards;
        }

        &::after {
          background: ${MYSTERY_CHROME_THEME.innerGlowBackground};
          box-shadow: ${MYSTERY_CHROME_THEME.innerGlowBoxShadow};
          mix-blend-mode: ${MYSTERY_CHROME_THEME.innerGlowBlend};
          animation: ed2MetalForgeGlow ${MYSTERY_CHROME_THEME.glowDurationSec}s
            cubic-bezier(0.32, 0.04, 0.22, 1) var(--glow-phase, 0s) infinite;
        }

        @media (max-width: ${mobileMaxWidth}) {
          padding: ${MYSTERY_CHROME_THEME.borderCompact};
        }
      }

      .card[data-touch-tilting='true'] .card-layer-chrome {
        filter: ${isMetalBezel
          ? 'brightness(calc(1.03 + var(--bevel-bloom, 0) * 0.22)) saturate(calc(1.03 + var(--bevel-bloom, 0) * 0.14))'
          : 'brightness(calc(1.02 + var(--bevel-bloom, 0) * 0.12))'};
      }

      @media (hover: hover) {
        .card:hover .card-layer-chrome {
          filter: ${isMetalBezel
            ? 'brightness(calc(1.03 + var(--bevel-bloom, 0) * 0.22)) saturate(calc(1.03 + var(--bevel-bloom, 0) * 0.14))'
            : 'brightness(calc(1.02 + var(--bevel-bloom, 0) * 0.12))'};
        }
      }

      /* Translucent plastic car-lens cadence: calm clear rest -> smooth inner illumination -> soft fade */
      @keyframes ed2PlasticLensGlow {
        0%,
        16%,
        100% {
          opacity: 0.08;
        }
        50% {
          opacity: 0.94;
        }
        82% {
          opacity: 0.14;
        }
      }

      /* Heated-iron forge cadence: smoldering ember -> bellows stoke -> white-hot hold -> slow cooling */
      @keyframes ed2MetalForgeGlow {
        0%,
        100% {
          opacity: 0.16;
        }
        26% {
          opacity: 0.96;
        }
        38% {
          opacity: 0.86;
        }
        74% {
          opacity: 0.24;
        }
      }

      /* PlatinumSurface-inspired one-time diagonal entrance light sweep across metal chrome */
      @keyframes ed2MetalEntranceGlint {
        0% {
          transform: translate3d(-65%, 0, 0);
          opacity: 0;
        }
        12% {
          opacity: 1;
        }
        84% {
          transform: translate3d(65%, 0, 0);
          opacity: 1;
        }
        100% {
          transform: translate3d(65%, 0, 0);
          opacity: 0;
        }
      }

      /* Sealed Total Mystery (Ed. 2): Smooth Super Mario Starman 4-tier quality metal shift
         (Emerald -> Amethyst -> Molten Red-Orange -> 24K Liquid Gold — zero circling stripes!) */
      @keyframes ed2StarmanBezelColor {
        0%,
        100% {
          background-color: #16a34a;
        }
        24% {
          background-color: #9333ea;
        }
        51% {
          background-color: #f0542c;
        }
        76% {
          background-color: #eab308;
        }
      }

      @keyframes ed2StarmanThermalHalo {
        0%,
        100% {
          box-shadow:
            0 0 2.5px 0.6px rgba(220, 252, 231, 0.78),
            0 0 5.5px 1px rgba(34, 197, 94, 0.74),
            0 0 9px 0px rgba(21, 128, 61, 0.36);
        }
        24% {
          box-shadow:
            0 0 2.5px 0.6px rgba(243, 232, 255, 0.78),
            0 0 5.5px 1px rgba(168, 85, 247, 0.74),
            0 0 9px 0px rgba(126, 34, 206, 0.36);
        }
        51% {
          box-shadow:
            0 0 2.5px 0.6px rgba(255, 237, 213, 0.78),
            0 0 5.5px 1px rgba(249, 115, 22, 0.76),
            0 0 9px 0px rgba(220, 38, 38, 0.38);
        }
        76% {
          box-shadow:
            0 0 2.5px 0.6px rgba(254, 249, 195, 0.82),
            0 0 6px 1px rgba(250, 204, 21, 0.76),
            0 0 9.5px 0px rgba(217, 119, 6, 0.38);
        }
      }

      @keyframes mysteryFoilGlide {
        0%,
        100% {
          background-position: 50% 50%, 12% 35%;
          opacity: 0.22;
        }
        50% {
          background-position: 50% 50%, 88% 65%;
          opacity: 0.38;
        }
      }

      @keyframes ed2InnerShineGlide {
        0%,
        100% {
          background-position: 8% 50%;
          opacity: 0.56;
        }
        50% {
          background-position: 92% 50%;
          opacity: 0.78;
        }
      }

      @keyframes ed2HoloRainbow {
        0% {
          filter: brightness(1.04) contrast(1.08) saturate(1.2) hue-rotate(0deg);
        }
        100% {
          filter: brightness(1.04) contrast(1.08) saturate(1.2) hue-rotate(360deg);
        }
      }

      @keyframes ed2PrismShift {
        0%,
        100% {
          background-position: 0% 0%, 50% 50%, 50% 50%, 50% 50%, 50% 50%;
        }
        50% {
          background-position: 100% 100%, 50% 50%, 50% 50%, 50% 50%, 50% 50%;
        }
      }

      @keyframes holoCard {
        0%,
        100% {
          transform: rotateZ(0deg) rotateX(0deg) rotateY(0deg);
        }
        10% {
          transform: rotateZ(0deg) rotateX(4deg) rotateY(-12deg);
        }
        35% {
          transform: rotateZ(1.5deg) rotateX(-5deg) rotateY(14deg);
        }
        65% {
          transform: rotateZ(-1.5deg) rotateX(6deg) rotateY(-10deg);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .card,
        .card-face,
        .card-bevel-radiance,
        .card-layer-chrome,
        .card-layer-chrome::before,
        .card-layer-chrome::after,
        .card-layer-satin,
        .card-layer-inner-shine,
        .card-layer-holo,
        .card-layer-mystery-foil {
          animation: none !important;
        }
        .card-layer-chrome::before,
        .card-layer-chrome::after,
        .card-bevel-radiance {
          opacity: 0 !important;
        }
        .card-layer-micro-vortex {
          display: none !important;
        }
        .card:hover {
          transform: none;
        }
        .card-flipper {
          transition: none;
          transform: none !important;
        }
        .card-face--front,
        .card-face--back {
          transform: none !important;
          transition: opacity 0.18s ease;
        }
        .card-flipper--flipped .card-face--front {
          opacity: 0;
          pointer-events: none;
        }
        .card-flipper:not(.card-flipper--flipped) .card-face--back {
          opacity: 0;
          pointer-events: none;
        }
      }
    `
  };
}
