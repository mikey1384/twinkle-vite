import React, { useState } from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import SatchelModal from '~/components/Satchel/SatchelModal';
import {
  getSatchelIconUri,
  getSatchelRarityMeta
} from '~/components/Satchel/itemArt';
import type { ArenaBossLootSummary } from './types';

export default function ArenaBossLootStrip({
  loot
}: {
  loot: ArenaBossLootSummary | null | undefined;
}) {
  const [satchelOpen, setSatchelOpen] = useState(false);

  if (!loot?.items?.length) return null;

  const hasLegendary = loot.items.some(
    (item) =>
      item.rarity === 'legendary' || item.itemSlug === 'prismatic_lexicon_heart'
  );

  return (
    <>
      <div
        className={cx(stripRootCls, hasLegendary && stripLegendaryCls)}
        role="region"
        aria-label="Arena Boss Victory Loot"
      >
        <div className="loot-head">
          <div className="loot-title-group">
            <span className="loot-chest-socket">
              <img
                src={getSatchelIconUri('chest')}
                alt=""
                className="loot-chest-icon"
              />
            </span>
            <div className="loot-title-text">
              <div className="loot-badges">
                <span className="loot-eyebrow">
                  {loot.firstDefeat
                    ? 'FIRST DEFEAT RAID CHEST'
                    : 'BOSS VICTORY LOOT'}
                </span>
                {hasLegendary && (
                  <span className="loot-legendary-pill">
                    <Icon icon="sparkles" /> LEGENDARY DROP
                  </span>
                )}
              </div>
              <p className="loot-sub">
                {loot.firstDefeat
                  ? 'Added to your Twinkle Satchel for slaying this Arena Boss!'
                  : 'Bonus Satchel haul added for defeating this Arena Boss.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="loot-open-btn desktop-only"
            onClick={() => setSatchelOpen(true)}
          >
            <Icon icon="hammer" />
            <span>Open Satchel &amp; Forge</span>
          </button>
        </div>

        <div className="loot-grid">
          {loot.items.map((item) => {
            const meta = getSatchelRarityMeta(item.rarity);
            const isLegendary = item.rarity === 'legendary';
            const isEpic = item.rarity === 'epic';
            return (
              <div
                key={item.itemSlug}
                className={cx(
                  'loot-chip',
                  isLegendary && 'legendary',
                  isEpic && 'epic'
                )}
                style={{
                  borderColor: meta.border,
                  background: meta.bg,
                  boxShadow:
                    isLegendary || isEpic ? `0 0 14px ${meta.glow}` : undefined
                }}
              >
                <div
                  className="loot-chip-icon-wrap"
                  style={{ borderColor: meta.border }}
                >
                  <img
                    src={getSatchelIconUri(item.iconKey)}
                    alt=""
                    className="loot-chip-icon"
                  />
                </div>
                <div className="loot-chip-body">
                  <div className="loot-chip-title" style={{ color: meta.color }}>
                    <span className="loot-qty">+{item.quantity}</span>{' '}
                    <span className="loot-name">{item.name}</span>
                  </div>
                  <div className="loot-chip-meta">
                    <span
                      className="loot-rarity-tag"
                      style={{ color: meta.color, background: meta.badgeBg }}
                    >
                      {meta.label}
                    </span>
                    <span className="loot-held">
                      Held: {item.newBalance.toLocaleString('en-US')}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          className="loot-open-btn mobile-only"
          onClick={() => setSatchelOpen(true)}
        >
          <Icon icon="hammer" />
          <span>Open Satchel &amp; Forge</span>
        </button>
      </div>

      {satchelOpen && (
        <SatchelModal
          isOpen={satchelOpen}
          initialTab="forge"
          onClose={() => setSatchelOpen(false)}
        />
      )}
    </>
  );
}

const stripRootCls = css`
  width: 100%;
  margin-top: 0.7rem;
  padding: 1.15rem 1.25rem;
  border-radius: 12px;
  background: #160f2b;
  border: 1.5px solid #49387a;
  color: #f4f1ff;
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  box-shadow: 0 8px 24px rgba(17, 12, 34, 0.22);

  .loot-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.85rem;
  }
  .loot-title-group {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    min-width: 0;
  }
  .loot-chest-socket {
    width: 42px;
    height: 42px;
    border-radius: 10px;
    background: rgba(255, 211, 77, 0.14);
    border: 1.5px solid rgba(255, 211, 77, 0.55);
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  .loot-chest-icon {
    width: 28px;
    height: 28px;
    image-rendering: pixelated;
  }
  .loot-title-text {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
  }
  .loot-badges {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
  }
  .loot-eyebrow {
    font-size: 1.15rem;
    font-weight: 900;
    letter-spacing: 0.06em;
    color: #ffd34d;
  }
  .loot-legendary-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 1rem;
    font-weight: 900;
    color: #120d1f;
    background: #ffe27a;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
  }
  .loot-sub {
    margin: 0;
    font-size: 1.18rem;
    line-height: 1.4;
    color: #cdc5e8;
  }
  .loot-open-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    min-height: 38px;
    padding: 0.55rem 1rem;
    border-radius: 9px;
    border: 1.5px solid #ffd34d;
    background: rgba(255, 211, 77, 0.14);
    color: #ffe58f;
    font-size: 1.2rem;
    font-weight: 800;
    cursor: pointer;
    white-space: nowrap;
    transition: background 140ms ease;
    &:hover {
      background: rgba(255, 211, 77, 0.24);
    }
    &:focus-visible {
      outline: 2px solid #ffffff;
      outline-offset: 2px;
    }
  }
  .mobile-only {
    display: none;
  }
  .loot-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
    gap: 0.65rem;
  }
  .loot-chip {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    padding: 0.65rem 0.75rem;
    border-radius: 10px;
    border: 1.5px solid;
    min-width: 0;
  }
  .loot-chip-icon-wrap {
    width: 38px;
    height: 38px;
    border-radius: 8px;
    background: rgba(18, 13, 31, 0.72);
    border: 1px solid;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  .loot-chip-icon {
    width: 26px;
    height: 26px;
    image-rendering: pixelated;
  }
  .loot-chip-body {
    display: flex;
    flex-direction: column;
    gap: 0.28rem;
    min-width: 0;
    flex: 1;
  }
  .loot-chip-title {
    font-size: 1.22rem;
    font-weight: 800;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .loot-qty {
    font-size: 1.32rem;
    font-weight: 900;
    font-variant-numeric: tabular-nums;
  }
  .loot-name {
    font-weight: 800;
  }
  .loot-chip-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
    font-size: 1.02rem;
  }
  .loot-rarity-tag {
    font-weight: 800;
    padding: 0.08rem 0.45rem;
    border-radius: 999px;
  }
  .loot-held {
    color: #bfb6db;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  @media (max-width: 520px) {
    padding: 1rem;
    .desktop-only {
      display: none;
    }
    .mobile-only {
      display: inline-flex;
      width: 100%;
    }
    .loot-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.55rem;
    }
    .loot-chip {
      padding: 0.55rem 0.6rem;
      gap: 0.5rem;
      align-items: flex-start;
    }
    .loot-chip-icon-wrap {
      width: 32px;
      height: 32px;
    }
    .loot-chip-icon {
      width: 22px;
      height: 22px;
    }
    .loot-chip-title {
      font-size: 1.12rem;
    }
    .loot-qty {
      font-size: 1.2rem;
    }
    .loot-chip-meta {
      gap: 0.3rem;
      font-size: 0.96rem;
    }
  }
`;

const stripLegendaryCls = css`
  border-color: #ffd34d;
  box-shadow: 0 0 26px rgba(255, 211, 77, 0.28);
`;
