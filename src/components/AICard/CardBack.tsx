import React, { useId } from 'react';
import { css } from '@emotion/css';
import { getSatchelIconUri } from '~/components/Satchel/itemArt';
import {
  type AICardBackProvenance,
  type AICardQualityMeta,
  type AICardTierTheme
} from './collectorTheme';

const TIER_NEUTRAL_MYSTERY_STYLE = {
  backSurface:
    'radial-gradient(circle at 50% 24%, #262e6b 0%, #131842 52%, #070a1f 100%)',
  backPatternColor: 'rgba(218, 228, 255, 0.16)',
  backCrestPrimary: '#ffebb0',
  backCrestSecondary: '#b9c9ff',
  backPlaqueBg: 'rgba(7, 10, 30, 0.86)',
  backPlaqueBorder: 'rgba(245, 212, 125, 0.58)',
  backTextPrimary: '#f8fafc',
  backTextSecondary: '#cbd5f5'
};

export default function CardBack({
  theme,
  qualityMeta,
  provenance
}: {
  theme: AICardTierTheme;
  qualityMeta: AICardQualityMeta;
  provenance: AICardBackProvenance;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const patternId = `twinkle-back-lattice-${uid}`;
  const starId = `twinkle-back-stars-${uid}`;

  // Sealed Total Mystery cards use a tier-neutral celestial starlight back
  // so no color/tier or quality detail is spoiled before reveal.
  const useNeutralSealedSurface =
    provenance.isSealedMystery && provenance.isTotalMystery;
  const surface = useNeutralSealedSurface
    ? TIER_NEUTRAL_MYSTERY_STYLE
    : {
        backSurface: theme.backSurface,
        backPatternColor: theme.backPatternColor,
        backCrestPrimary: theme.backCrestPrimary,
        backCrestSecondary: theme.backCrestSecondary,
        backPlaqueBg: theme.backPlaqueBg,
        backPlaqueBorder: theme.backPlaqueBorder,
        backTextPrimary: theme.backTextPrimary,
        backTextSecondary: theme.backTextSecondary
      };
  const showStarfield = theme.isObsidianGold || useNeutralSealedSurface;

  return (
    <div
      className={cardBackRootCls}
      style={
        {
          background: surface.backSurface,
          '--back-foil': surface.backCrestPrimary,
          '--back-foil-dim': surface.backCrestSecondary,
          '--back-plaque-bg': surface.backPlaqueBg,
          '--back-plaque-border': surface.backPlaqueBorder,
          '--back-text-primary': surface.backTextPrimary,
          '--back-text-secondary': surface.backTextSecondary
        } as React.CSSProperties
      }
      data-card-back={
        provenance.isSealedMystery ? 'sealed-mystery' : 'provenance'
      }
    >
      {/* Fine engraved geometric guilloché lattice + starlight texture */}
      <svg
        className="card-back__pattern"
        width="100%"
        height="100%"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id={patternId}
            width="18"
            height="18"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M9 0 L18 9 L9 18 L0 9 Z"
              fill="none"
              stroke={surface.backPatternColor}
              strokeWidth="0.75"
            />
            <circle cx="9" cy="9" r="1" fill={surface.backPatternColor} />
          </pattern>
          {showStarfield && (
            <pattern
              id={starId}
              width="44"
              height="44"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="8" cy="11" r="1.1" fill="rgba(255, 232, 150, 0.55)" />
              <circle cx="31" cy="7" r="0.75" fill="rgba(255, 240, 185, 0.4)" />
              <circle cx="22" cy="28" r="1.25" fill="rgba(255, 224, 128, 0.5)" />
              <circle cx="38" cy="36" r="0.8" fill="rgba(255, 240, 185, 0.38)" />
              <path
                d="M11 33 L12 30.5 L13 33 L15.5 34 L13 35 L12 37.5 L11 35 L8.5 34 Z"
                fill="rgba(255, 232, 150, 0.52)"
              />
            </pattern>
          )}
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
        {showStarfield && (
          <rect width="100%" height="100%" fill={`url(#${starId})`} />
        )}
      </svg>

      {/* Ornate outer & inner metallic foil frame + tight corner filigree */}
      <svg
        className="card-back__filigree"
        viewBox="0 0 240 340"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <rect
          x="6"
          y="6"
          width="228"
          height="328"
          rx="11"
          fill="none"
          stroke={surface.backCrestPrimary}
          strokeOpacity="0.62"
          strokeWidth="1.2"
        />
        <rect
          x="10.5"
          y="10.5"
          width="219"
          height="319"
          rx="8"
          fill="none"
          stroke={surface.backCrestSecondary}
          strokeOpacity="0.4"
          strokeWidth="0.75"
          strokeDasharray="3 2"
        />
        {/* Crisp compact corner flourishes with clean clearance for header/footer */}
        <path
          d="M11 23 L11 11 L23 11"
          fill="none"
          stroke={surface.backCrestPrimary}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M229 23 L229 11 L217 11"
          fill="none"
          stroke={surface.backCrestPrimary}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M11 317 L11 329 L23 329"
          fill="none"
          stroke={surface.backCrestPrimary}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M229 317 L229 329 L217 329"
          fill="none"
          stroke={surface.backCrestPrimary}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <circle cx="15" cy="15" r="1.4" fill={surface.backCrestPrimary} />
        <circle cx="225" cy="15" r="1.4" fill={surface.backCrestPrimary} />
        <circle cx="15" cy="325" r="1.4" fill={surface.backCrestPrimary} />
        <circle cx="225" cy="325" r="1.4" fill={surface.backCrestPrimary} />
      </svg>

      {provenance.isSealedMystery ? (
        <div className="card-back__sealed">
          <div className="card-back__sealed-top">
            <span className="card-back__serial">{provenance.serialText}</span>
            <span className="card-back__tier-chip">
              {provenance.isTotalMystery ? 'MYSTERY' : theme.tierLabel}
            </span>
          </div>

          <div className="card-back__crest-stage" aria-hidden="true">
            <svg
              className="card-back__crest-svg"
              viewBox="0 0 140 140"
              fill="none"
            >
              <circle
                cx="70"
                cy="70"
                r="58"
                stroke={surface.backCrestPrimary}
                strokeOpacity="0.45"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <circle
                cx="70"
                cy="70"
                r="46"
                stroke={surface.backCrestPrimary}
                strokeOpacity="0.76"
                strokeWidth="1.4"
              />
              <polygon
                points="70,12 83,57 128,70 83,83 70,128 57,83 12,70 57,57"
                fill={surface.backCrestPrimary}
                fillOpacity="0.2"
                stroke={surface.backCrestPrimary}
                strokeWidth="1.5"
              />
              <polygon
                points="70,26 78,62 114,70 78,78 70,114 62,78 26,70 62,62"
                fill={surface.backCrestSecondary}
                fillOpacity="0.28"
                stroke={surface.backCrestPrimary}
                strokeWidth="1.2"
              />
              <circle
                cx="70"
                cy="70"
                r="17"
                fill={surface.backPlaqueBg}
                stroke={surface.backCrestPrimary}
                strokeWidth="1.6"
              />
            </svg>
            <span className="card-back__sealed-mark">✦</span>
          </div>

          <div className="card-back__sealed-footer">
            <div className="card-back__sealed-title">TWINKLE</div>
            <div className="card-back__sealed-subtitle">
              {provenance.isTotalMystery
                ? 'SEALED TOTAL MYSTERY'
                : 'SEALED MYSTERY CARD'}
            </div>
            <div className="card-back__sealed-hint">
              Reveal art to unlock provenance
            </div>
          </div>
        </div>
      ) : (
        <div className="card-back__content">
          {/* Top Twinkle Crest Bar — cleanly inset from corner filigree */}
          <div className="card-back__header">
            <span className="card-back__serial">{provenance.serialText}</span>
            <div className="card-back__crest-mini" aria-hidden="true">
              <svg viewBox="0 0 36 36" width="100%" height="100%" fill="none">
                <circle
                  cx="18"
                  cy="18"
                  r="14"
                  stroke={surface.backCrestPrimary}
                  strokeOpacity="0.55"
                  strokeWidth="1.1"
                />
                <path
                  d="M18 3 L21.4 14.6 L33 18 L21.4 21.4 L18 33 L14.6 21.4 L3 18 L14.6 14.6 Z"
                  fill={surface.backCrestPrimary}
                  fillOpacity="0.95"
                />
              </svg>
            </div>
            <span
              className="card-back__quality-chip"
              style={{
                borderColor: qualityMeta.badgeBorder,
                background: qualityMeta.badgeBg,
                color: qualityMeta.badgeText
              }}
            >
              {provenance.qualityLabel}
            </span>
          </div>

          {/* Center Collector Provenance Plaque with ornate geometric Twinkle crest watermark */}
          <div className="card-back__plaque">
            <svg
              className="card-back__plaque-crest"
              viewBox="0 0 140 140"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="70"
                cy="70"
                r="54"
                stroke={surface.backCrestPrimary}
                strokeOpacity="0.16"
                strokeWidth="1.1"
                strokeDasharray="4 4"
              />
              <circle
                cx="70"
                cy="70"
                r="40"
                stroke={surface.backCrestPrimary}
                strokeOpacity="0.14"
                strokeWidth="1"
              />
              <polygon
                points="70,12 82,58 128,70 82,82 70,128 58,82 12,70 58,58"
                fill={surface.backCrestPrimary}
                fillOpacity="0.08"
                stroke={surface.backCrestPrimary}
                strokeOpacity="0.2"
                strokeWidth="1.1"
              />
            </svg>

            <div className="card-back__word-row">
              <div className="card-back__word">{provenance.word || '???'}</div>
              <div className="card-back__edition-line">
                {theme.isObsidianGold
                  ? 'OBSIDIAN STARLIGHT'
                  : `${provenance.tierLabel} · ${provenance.qualityLabel}`}
              </div>
            </div>

            {provenance.quote ? (
              <div className="card-back__quote">
                &ldquo;{provenance.quote}&rdquo;
              </div>
            ) : null}

            <div className="card-back__meta-grid">
              {provenance.style ? (
                <div className="card-back__meta-cell">
                  <span className="card-back__meta-label">STYLE</span>
                  <span className="card-back__meta-value">
                    {provenance.style}
                  </span>
                </div>
              ) : null}
              {provenance.engine ? (
                <div className="card-back__meta-cell">
                  <span className="card-back__meta-label">ENGINE</span>
                  <span className="card-back__meta-value">
                    {provenance.engine}
                  </span>
                </div>
              ) : null}
              {provenance.summonedDate ? (
                <div className="card-back__meta-cell">
                  <span className="card-back__meta-label">SUMMONED</span>
                  <span className="card-back__meta-value">
                    {provenance.summonedDate}
                  </span>
                </div>
              ) : null}
              {provenance.ownerName ? (
                <div className="card-back__meta-cell">
                  <span className="card-back__meta-label">OWNER</span>
                  <span className="card-back__meta-value">
                    {provenance.ownerName}
                  </span>
                </div>
              ) : null}
              {provenance.summonerName ? (
                <div className="card-back__meta-cell card-back__meta-cell--full">
                  <span className="card-back__meta-label">SUMMONER</span>
                  <span className="card-back__meta-value">
                    {provenance.summonerName}
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          {/* Bottom Seal: Satchel Distillation Seal, Obsidian Non-Distillable, or Archival Stamp */}
          <div className="card-back__footer">
            {provenance.distillYield ? (
              <div className="card-back__distill-seal">
                <img
                  src={getSatchelIconUri(provenance.distillYield.iconKey)}
                  alt=""
                  className="card-back__distill-icon"
                />
                <span>
                  Distills → +{provenance.distillYield.quantity}{' '}
                  {provenance.distillYield.itemName}
                </span>
              </div>
            ) : provenance.isDistilled ? (
              <div className="card-back__archive-pill">
                ARCHIVED · DISTILLED CARD
              </div>
            ) : provenance.isBurned ? (
              <div className="card-back__archive-pill">
                ARCHIVED · BURNED CARD
              </div>
            ) : theme.isObsidianGold ? (
              <div className="card-back__archive-pill">
                ✦ BLACK · NON-DISTILLABLE
              </div>
            ) : (
              <div className="card-back__archive-pill">
                TWINKLE COLLECTOR SERIES
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const cardBackRootCls = css`
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: inherit;
  box-sizing: border-box;
  container-type: size;
  color: var(--back-text-primary);
  font-family: 'Lato', 'Poppins', -apple-system, BlinkMacSystemFont, sans-serif;
  user-select: none;

  .card-back__pattern,
  .card-back__filigree {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .card-back__sealed {
    position: relative;
    z-index: 2;
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    padding: 8.5% 9.5%;
    box-sizing: border-box;
  }

  .card-back__sealed-top {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
  }

  .card-back__crest-stage {
    position: relative;
    width: 60cqw;
    height: 60cqw;
    max-width: 150px;
    max-height: 150px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .card-back__crest-svg {
    width: 100%;
    height: 100%;
    filter: drop-shadow(0 0 12px rgba(255, 240, 180, 0.42));
    animation: twinkleBackCrestFloat 6s ease-in-out infinite;
  }

  .card-back__sealed-mark {
    position: absolute;
    font-size: clamp(14px, 11cqw, 28px);
    color: var(--back-foil);
    text-shadow: 0 0 12px rgba(255, 245, 200, 0.78);
  }

  .card-back__sealed-footer {
    width: 100%;
    text-align: center;
    padding: 4.5% 5%;
    border-radius: 8px;
    background: var(--back-plaque-bg);
    border: 1px solid var(--back-plaque-border);
  }

  .card-back__sealed-title {
    font-family: 'Montserrat', 'Poppins', sans-serif;
    font-weight: 900;
    font-size: clamp(10px, 6.2cqw, 16px);
    letter-spacing: 0.24em;
    color: var(--back-foil);
  }

  .card-back__sealed-subtitle {
    margin-top: 2px;
    font-size: clamp(7.5px, 3.8cqw, 10.5px);
    font-weight: 800;
    letter-spacing: 0.1em;
    color: var(--back-text-primary);
  }

  .card-back__sealed-hint {
    margin-top: 2px;
    font-size: clamp(7px, 3.4cqw, 9.5px);
    color: var(--back-text-secondary);
    opacity: 0.9;
  }

  .card-back__content {
    position: relative;
    z-index: 2;
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 8.2% 9.2%;
    gap: 2.6%;
    box-sizing: border-box;
  }

  .card-back__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    flex-shrink: 0;
  }

  .card-back__serial {
    font-family: 'Roboto Mono', monospace;
    font-size: clamp(8px, 4.2cqw, 11.5px);
    font-weight: 700;
    letter-spacing: 0.03em;
    color: var(--back-foil);
    background: var(--back-plaque-bg);
    border: 1px solid var(--back-plaque-border);
    padding: 2px 6px;
    border-radius: 999px;
    white-space: nowrap;
  }

  .card-back__crest-mini {
    width: clamp(15px, 8cqw, 22px);
    height: clamp(15px, 8cqw, 22px);
    flex-shrink: 0;
    filter: drop-shadow(0 0 6px rgba(255, 240, 190, 0.5));
  }

  .card-back__tier-chip,
  .card-back__quality-chip {
    font-family: 'Montserrat', sans-serif;
    font-size: clamp(7px, 3.4cqw, 9.5px);
    font-weight: 800;
    letter-spacing: 0.07em;
    padding: 2px 6px;
    border-radius: 999px;
    border: 1px solid var(--back-plaque-border);
    background: var(--back-plaque-bg);
    color: var(--back-foil);
    white-space: nowrap;
  }

  .card-back__plaque {
    position: relative;
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: clamp(3px, 1.8cqh, 8px);
    padding: clamp(5px, 3.2cqw, 11px) clamp(6px, 3.6cqw, 12px);
    border-radius: 9px;
    background: var(--back-plaque-bg);
    border: 1px solid var(--back-plaque-border);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
    overflow: hidden;
  }

  .card-back__plaque-crest {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 68%;
    height: 68%;
    transform: translate(-50%, -50%);
    pointer-events: none;
    z-index: 0;
  }

  .card-back__word-row,
  .card-back__quote,
  .card-back__meta-grid {
    position: relative;
    z-index: 1;
  }

  .card-back__word-row {
    text-align: center;
    border-bottom: 1px solid rgba(255, 255, 255, 0.14);
    padding-bottom: clamp(2px, 1.1cqh, 6px);
    flex-shrink: 0;
  }

  .card-back__word {
    font-family: 'Montserrat', 'Poppins', sans-serif;
    font-weight: 800;
    font-size: clamp(10.5px, 6.4cqw, 18px);
    line-height: 1.14;
    color: var(--back-text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .card-back__edition-line {
    margin-top: 2px;
    font-size: clamp(6.4px, 3cqw, 8.8px);
    font-weight: 700;
    letter-spacing: 0.09em;
    color: var(--back-foil-dim);
    line-height: 1.15;
    white-space: normal;
  }

  .card-back__quote {
    font-size: clamp(7.4px, 3.9cqw, 11px);
    line-height: 1.32;
    font-style: italic;
    text-align: center;
    color: var(--back-text-primary);
    opacity: 0.94;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    overflow: hidden;
    word-break: break-word;
  }

  .card-back__meta-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: clamp(3px, 1.2cqh, 6px) clamp(4px, 2.2cqw, 9px);
    border-top: 1px solid rgba(255, 255, 255, 0.12);
    padding-top: clamp(3px, 1.2cqh, 6px);
    flex-shrink: 0;
  }

  .card-back__meta-cell {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .card-back__meta-cell--full {
    grid-column: 1 / -1;
  }

  .card-back__meta-label {
    font-size: clamp(5.8px, 2.6cqw, 8px);
    font-weight: 800;
    letter-spacing: 0.08em;
    color: var(--back-text-secondary);
    opacity: 0.82;
    line-height: 1.08;
  }

  .card-back__meta-value {
    font-size: clamp(7px, 3.6cqw, 10.5px);
    font-weight: 700;
    color: var(--back-text-primary);
    line-height: 1.18;
    white-space: normal;
    overflow-wrap: break-word;
  }

  @container (max-width: 185px) {
    .card-back__quote {
      -webkit-line-clamp: 2;
    }
    .card-back__meta-grid {
      gap: 2.5px 5px;
    }
    .card-back__meta-value {
      font-size: 7.2px;
      line-height: 1.14;
    }
    .card-back__meta-label {
      font-size: 5.8px;
    }
  }

  .card-back__footer {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .card-back__distill-seal,
  .card-back__archive-pill {
    width: 100%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: clamp(2.5px, 1.1cqh, 4.5px) 7px;
    border-radius: 999px;
    background: var(--back-plaque-bg);
    border: 1px solid var(--back-plaque-border);
    font-size: clamp(6.6px, 3.3cqw, 9.8px);
    font-weight: 800;
    letter-spacing: 0.03em;
    color: var(--back-foil);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .card-back__archive-pill {
    font-family: 'Montserrat', sans-serif;
    font-size: clamp(6px, 2.8cqw, 8.6px);
    letter-spacing: 0.08em;
  }

  .card-back__distill-icon {
    width: clamp(10px, 5cqw, 14px);
    height: clamp(10px, 5cqw, 14px);
    image-rendering: pixelated;
    flex-shrink: 0;
  }

  @keyframes twinkleBackCrestFloat {
    0%,
    100% {
      transform: scale(1) rotate(0deg);
    }
    50% {
      transform: scale(1.04) rotate(6deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .card-back__crest-svg {
      animation: none;
    }
  }
`;
