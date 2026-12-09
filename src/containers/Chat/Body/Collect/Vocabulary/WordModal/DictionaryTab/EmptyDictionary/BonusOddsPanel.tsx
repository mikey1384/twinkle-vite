import React, { useId, useState } from 'react';
import { css, cx } from '@emotion/css';
import {
  getSatchelIconUri,
  getSatchelRarityLightMeta
} from '~/components/Satchel/itemArt';
import {
  CANONICAL_VOCAB_ROULETTE_ODDS,
  formatInkDustRange,
  formatOutcomePercent,
  getBlackCardQualityLine,
  getMaterialDropRows,
  getOutcomeOddsPills,
  type VocabRouletteOdds
} from '~/helpers/vocabRouletteOdds';

// The honest odds under the Bonus Chance wheel: six outcome pills straight
// from GET /chat/vocabulary/bonus/odds, and a one-tap Drop Table with every
// Forge Material's exact per-spin chance.
export default function BonusOddsPanel({
  odds = CANONICAL_VOCAB_ROULETTE_ODDS,
  defaultOpen = false
}: {
  odds?: VocabRouletteOdds;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const drawerId = useId();
  const pills = getOutcomeOddsPills(odds);
  const rows = getMaterialDropRows(odds);

  return (
    <div className={panelCls} data-bonus-odds="">
      <ul className={pillsCls} aria-label="Odds per spin">
        {pills.map((pill) => (
          <li key={pill.key} className={pillCls} data-odds={pill.key}>
            <i
              aria-hidden="true"
              className={cx(swatchCls, pill.key === 'ai_card' && jackpotSwatchCls)}
              style={{ background: pill.color }}
            />
            <span>{pill.label}</span>
            <b>{pill.percent}</b>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={toggleCls}
        aria-expanded={open}
        aria-controls={drawerId}
        onClick={() => setOpen((value) => !value)}
      >
        Drop Table <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div id={drawerId} className={drawerCls} data-drop-table="">
          <div className={drawerHeadCls}>
            <span>Forge Materials</span>
            <span>
              {formatOutcomePercent(odds.outcomesBps.material)} per spin
            </span>
          </div>
          <ul className={rowsCls}>
            {rows.map((row) => {
              const tint = getSatchelRarityLightMeta(row.rarity);
              return (
                <li key={row.itemSlug} className={rowCls} data-drop={row.itemSlug}>
                  <span
                    className={iconCls}
                    style={{ borderColor: tint.border, background: tint.bg }}
                  >
                    <img src={getSatchelIconUri(row.itemSlug)} alt="" />
                  </span>
                  <span className={nameCls}>
                    <span className={itemNameCls}>{row.name}</span>
                    <span className={rarityCls} style={{ color: tint.color }}>
                      {tint.label}
                    </span>
                  </span>
                  <span className={qtyCls}>×{row.quantity}</span>
                  <b className={percentCls}>{row.percent}</b>
                </li>
              );
            })}
          </ul>
          <p className={noteCls}>
            <b>Ink Dust</b> {formatInkDustRange(odds)}, every amount equally
            likely.
          </p>
          <p className={noteCls}>
            <b>Black AI Card</b> quality: {getBlackCardQualityLine(odds)}
          </p>
          <p className={honestCls}>
            Fixed honest odds on every spin — no hidden caps.
          </p>
        </div>
      )}
    </div>
  );
}

const panelCls = css`
  width: 100%;
  display: grid;
  gap: 0.9rem;
  justify-items: center;
`;

const pillsCls = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
`;

const pillCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  height: 2.6rem;
  padding: 0 0.9rem;
  border-radius: 999px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  font-size: 1.2rem;
  color: #475569;
  white-space: nowrap;
  b {
    color: #0f172a;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
`;

const swatchCls = css`
  width: 0.9rem;
  height: 0.9rem;
  border-radius: 3px;
  flex: none;
`;

const jackpotSwatchCls = css`
  box-shadow: 0 0 0 1.5px #f5c542;
`;

const toggleCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  height: 3rem;
  padding: 0 1.2rem;
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 1.25rem;
  font-weight: 700;
  cursor: pointer;
  &:hover {
    border-color: #94a3b8;
    color: #0f172a;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
`;

const drawerCls = css`
  width: 100%;
  box-sizing: border-box;
  display: grid;
  gap: 0.8rem;
  padding: 1.2rem 1.3rem;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  animation: bonus-drop-table-in 0.2s ease both;
  @keyframes bonus-drop-table-in {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const drawerHeadCls = css`
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #047857;
  > span:last-child {
    color: #64748b;
  }
`;

const rowsCls = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.2rem;
`;

const rowCls = css`
  display: grid;
  grid-template-columns: 2.8rem minmax(0, 1fr) auto 5.4rem;
  align-items: center;
  gap: 0.8rem;
  padding: 0.35rem 0;
  border-bottom: 1px solid #f1f5f9;
  &:last-child {
    border-bottom: 0;
  }
`;

const iconCls = css`
  width: 2.8rem;
  height: 2.8rem;
  box-sizing: border-box;
  border-radius: 7px;
  border: 1px solid;
  display: grid;
  place-items: center;
  img {
    width: 2rem;
    height: 2rem;
    image-rendering: pixelated;
  }
`;

const nameCls = css`
  display: flex;
  flex-direction: column;
  min-width: 0;
`;

const itemNameCls = css`
  font-size: 1.3rem;
  font-weight: 700;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const rarityCls = css`
  font-size: 1.05rem;
  font-weight: 700;
`;

const qtyCls = css`
  font-size: 1.25rem;
  font-weight: 700;
  color: #475569;
  font-variant-numeric: tabular-nums;
`;

const percentCls = css`
  text-align: right;
  font-size: 1.3rem;
  font-weight: 800;
  color: #0f172a;
  font-variant-numeric: tabular-nums;
`;

const noteCls = css`
  margin: 0;
  font-size: 1.2rem;
  line-height: 1.45;
  color: #475569;
  b {
    color: #0f172a;
  }
`;

const honestCls = css`
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
  color: #047857;
`;
