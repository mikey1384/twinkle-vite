import React, { useEffect, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import {
  getSatchelIconUri,
  getSatchelRarityMeta,
  SATCHEL_ICONS
} from '~/components/Satchel/itemArt';
import SatchelModal from '~/components/Satchel/SatchelModal';
import { LOOT_ICONS } from './art';
import { playBattleSound } from './battleSfx';
import {
  coinPouchName,
  dropTitle,
  LootDrop,
  LootSummary,
  pointsLabel,
  rarityOf,
  Rarity,
  sealName,
  xpCrystalName
} from './loot';

const PIXEL_FONT = "'Press Start 2P', monospace";
// Staggered WoW-style slot reveal cadence; epic/legendary drops build a beat of suspense.
const FIRST_SLOT_MS = 420;
const SLOT_MS = 680;
const HIGH_RARITY_EXTRA_MS = 260;

const RARITY_COLOR: Record<Rarity, string> = {
  poor: '#9d9d9d',
  common: '#f4f5fa',
  uncommon: '#4be36d',
  rare: '#4da6ff',
  epic: '#c27bff',
  legendary: '#ffd34d'
};

function soundFor(drop: LootDrop) {
  if (drop.kind === 'points' && drop.tier === 'massive') return 'massiveDrop' as const;
  const r = rarityOf(drop);
  if (r === 'legendary') return 'massiveDrop' as const;
  if (r === 'epic' || r === 'rare') return 'rareDrop' as const;
  return 'drop' as const;
}

// WoW × Dragon Quest post-battle loot chest:
// - Named RPG spoils for Coins, XP, and Word Master points
// - Staggered Satchel material, Battery, and Black Card slots with rarity beams,
//   inline "Added to Satchel" / "Tradable" badges, Forge progress pills, and dark tooltips
// - Zero deflating "Nothing else dropped" messages!
export default function LootWindow({
  summary,
  won,
  instant,
  onRevealed
}: {
  summary: LootSummary;
  won: boolean;
  instant?: boolean;
  onRevealed: () => void;
}) {
  const { drops } = summary;
  const [shown, setShown] = useState(instant ? drops.length : 0);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const [satchelOpen, setSatchelOpen] = useState(false);
  const [satchelInitialTab, setSatchelInitialTab] = useState<'satchel' | 'forge'>('satchel');
  const [satchelRecipeSlug, setSatchelRecipeSlug] = useState<string | null>(null);
  const playedRef = useRef(instant ? drops.length : 0);
  const revealedRef = useRef(false);
  const windowRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const onRevealedRef = useRef(onRevealed);
  onRevealedRef.current = onRevealed;

  useEffect(() => {
    if (shown > playedRef.current) {
      const opened = drops.slice(playedRef.current, shown);
      playedRef.current = shown;
      const best = opened[opened.length - 1];
      if (best) playBattleSound(soundFor(best));
    }
    if (shown >= drops.length) {
      if (document.activeElement === skipRef.current) windowRef.current?.focus();
      if (!revealedRef.current) {
        revealedRef.current = true;
        onRevealedRef.current();
      }
      return;
    }
    const nextDrop = drops[shown];
    const nextRarity = nextDrop ? rarityOf(nextDrop) : 'common';
    const isHigh = nextRarity === 'epic' || nextRarity === 'legendary';
    const delay =
      shown === 0
        ? FIRST_SLOT_MS
        : SLOT_MS + (isHigh ? HIGH_RARITY_EXTRA_MS : 0);
    const timer = window.setTimeout(() => setShown((count) => count + 1), delay);
    return () => window.clearTimeout(timer);
  }, [drops, shown]);

  const skippable = shown < drops.length;
  const hasSatchelDrop = drops.some((d) => d.kind === 'satchel_item');
  const readyForgeDrop = drops.find(
    (d): d is Extract<LootDrop, { kind: 'satchel_item' }> =>
      d.kind === 'satchel_item' && Boolean(d.recipeHint?.ready)
  );

  return (
    <>
      <div
        ref={windowRef}
        tabIndex={-1}
        className={cx(windowCls, skippable && skippableCls)}
        data-testid="battle-loot-window"
        onClick={skippable ? () => setShown(drops.length) : undefined}
      >
        <div className={chestHeaderCls}>
          <img
            src={SATCHEL_ICONS.chest}
            alt=""
            className={cx(chestIconCls, skippable && chestRattleCls)}
          />
          <div className={titleCls}>
            {won ? 'VICTORY SPOILS' : 'FOR PLAYING'}
          </div>
        </div>

        {(summary.basePoints > 0 || summary.xp > 0 || summary.coins > 0) && (
          <div className={paidGridCls} data-testid="battle-reward-chips">
            {summary.xp > 0 && (
              <div className={spoilChipCls} data-kind="xp">
                <img src={LOOT_ICONS.xp} alt="" className={spoilIconCls} />
                <div className={spoilMetaCls}>
                  <span className={spoilNameCls}>{xpCrystalName(summary.xp)}</span>
                  <span className={spoilValCls} style={{ color: '#7ef0a8' }}>
                    +{addCommasToNumber(summary.xp)} XP
                  </span>
                </div>
              </div>
            )}
            {summary.coins > 0 && (
              <div className={spoilChipCls} data-kind="coins">
                <img src={SATCHEL_ICONS.coins} alt="" className={spoilIconCls} />
                <div className={spoilMetaCls}>
                  <span className={spoilNameCls}>{coinPouchName(summary.coins)}</span>
                  <span className={spoilValCls} style={{ color: '#ffd34d' }}>
                    +{addCommasToNumber(summary.coins)} Coins
                  </span>
                </div>
              </div>
            )}
            {summary.basePoints > 0 && (
              <div className={spoilChipCls} data-kind="points">
                <img src={SATCHEL_ICONS.seal} alt="" className={spoilIconCls} />
                <div className={spoilMetaCls}>
                  <span className={spoilNameCls}>{sealName(summary.basePoints)}</span>
                  <span className={spoilValCls} style={{ color: '#ff8fb8' }}>
                    {pointsLabel(summary.basePoints)}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {drops.length > 0 && (
          <div className={slotsCls} aria-live="polite">
            {drops.map((drop, i) =>
              i < shown ? (
                <DropSlot
                  key={i}
                  drop={drop}
                  expanded={expandedIndex === i}
                  onToggle={() =>
                    setExpandedIndex((prev) => (prev === i ? null : i))
                  }
                  onOpenForge={(recipeSlug) => {
                    setSatchelRecipeSlug(recipeSlug || null);
                    setSatchelInitialTab('forge');
                    setSatchelOpen(true);
                  }}
                />
              ) : (
                <div key={i} className={closedSlotCls} aria-hidden="true">
                  ?
                </div>
              )
            )}
          </div>
        )}

        {skippable ? (
          <button
            ref={skipRef}
            type="button"
            className={lootAllBtnCls}
            aria-label="Loot all rewards now"
            onClick={(event) => {
              event.stopPropagation();
              setShown(drops.length);
            }}
          >
            LOOT ALL ▶
          </button>
        ) : won && hasSatchelDrop ? (
          <div
            className={satchelQuickBarCls}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className={quickActionBtnCls}
              onClick={() => {
                setSatchelInitialTab('satchel');
                setSatchelRecipeSlug(null);
                setSatchelOpen(true);
              }}
            >
              Open Satchel
            </button>
            <button
              type="button"
              className={cx(
                quickActionBtnCls,
                readyForgeDrop && quickActionReadyCls
              )}
              onClick={() => {
                setSatchelInitialTab('forge');
                setSatchelRecipeSlug(
                  readyForgeDrop?.recipeHint?.recipeSlug || null
                );
                setSatchelOpen(true);
              }}
            >
              {readyForgeDrop ? 'Forge Ready!' : 'Forge Bench'}
            </button>
          </div>
        ) : null}
      </div>

      {satchelOpen && (
        <SatchelModal
          isOpen={satchelOpen}
          initialTab={satchelInitialTab}
          initialRecipeSlug={satchelRecipeSlug}
          onClose={() => setSatchelOpen(false)}
        />
      )}
    </>
  );
}

function DropSlot({
  drop,
  expanded,
  onToggle,
  onOpenForge
}: {
  drop: LootDrop;
  expanded: boolean;
  onToggle: () => void;
  onOpenForge: (recipeSlug?: string) => void;
}) {
  const rarity = rarityOf(drop);
  const massive = drop.kind === 'points' && drop.tier === 'massive';
  const color = RARITY_COLOR[rarity];
  const meta = getSatchelRarityMeta(rarity);
  const isHigh = rarity === 'rare' || rarity === 'epic' || rarity === 'legendary';

  const iconSrc =
    drop.kind === 'satchel_item'
      ? getSatchelIconUri(drop.iconKey)
      : drop.kind === 'black_ai_card'
        ? LOOT_ICONS.card
        : drop.kind === 'energy_recharge'
          ? LOOT_ICONS.battery
          : SATCHEL_ICONS.seal;

  return (
    <div
      className={cx(
        slotCls,
        isHigh && glowCls,
        (massive || rarity === 'legendary') && legendaryCls
      )}
      style={{
        borderColor: color,
        ['--glow' as any]: meta.glow
      }}
      data-testid={`loot-slot-${drop.kind}`}
      data-rarity={rarity}
    >
      <div className={slotMainRowCls}>
        <div
          className={slotIconWrapCls}
          style={{ borderColor: meta.border, background: meta.bg }}
        >
          <img src={iconSrc} alt="" className={slotIconCls} />
        </div>
        <div className={slotBodyCls}>
          <div className={slotTopLineCls}>
            {drop.kind === 'satchel_item' ? (
              <button
                type="button"
                className={slotToggleBtnCls}
                aria-expanded={expanded}
                aria-label={`${expanded ? 'Hide' : 'Show'} details for ${drop.name}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onToggle();
                }}
              >
                <span className={slotTitleCls} style={{ color }}>
                  {dropTitle(drop)}
                </span>
                <span className={chevronCls} aria-hidden="true">
                  {expanded ? '▴' : '▾'}
                </span>
              </button>
            ) : (
              <span
                className={cx(slotTitleCls, massive && massiveTitleCls)}
                style={{ color }}
              >
                {dropTitle(drop)}
              </span>
            )}
            {drop.kind === 'satchel_item' && (
              <span
                className={rarityTagCls}
                style={{ color, background: meta.badgeBg }}
              >
                {meta.label}
              </span>
            )}
          </div>

          {drop.kind === 'satchel_item' && (
            <div className={slotTagRowCls}>
              <span className={satchelTagCls}>Added to Satchel</span>
              {drop.tradable && (
                <span className={tradableTagCls}>Tradable ✓</span>
              )}
              {drop.recipeHint && (
                <button
                  type="button"
                  className={cx(
                    recipePillCls,
                    drop.recipeHint.ready && recipePillReadyCls
                  )}
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpenForge(drop.recipeHint?.recipeSlug);
                  }}
                >
                  {drop.recipeHint.ready
                    ? `Ready to make: ${drop.recipeHint.recipeName}`
                    : drop.recipeHint.needs
                    ? `${drop.recipeHint.needs} ${drop.recipeHint.owned}/${drop.recipeHint.required} for ${drop.recipeHint.recipeName}`
                    : `${drop.recipeHint.owned}/${drop.recipeHint.required} toward ${drop.recipeHint.recipeName}`}
                </button>
              )}
            </div>
          )}

          {drop.kind === 'points' && !massive && (
            <div className={slotSubCls}>
              Bonus Word Master Points ({pointsLabel(drop.points)})
            </div>
          )}
          {drop.kind === 'black_ai_card' && (
            <div className={slotSubCls}>
              Summoning straight to your AI Card collection!
            </div>
          )}
          {drop.kind === 'energy_recharge' && (
            <div className={slotSubCls}>
              Full Overcharge Core · AI Battery restored to 100%
            </div>
          )}
        </div>
      </div>

      {expanded && drop.kind === 'satchel_item' && drop.flavorText && (
        <div className={tooltipBoxCls}>
          <p>{drop.flavorText}</p>
          <span className="tip-foot">
            Held in Satchel: {drop.newBalance} ·{' '}
            {drop.tradable
              ? 'Craft now, trade with friends, or save for future recipes'
              : 'Soulbound collection item'}
          </span>
        </div>
      )}
    </div>
  );
}

const windowCls = css`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 14px;
  background: radial-gradient(circle at 50% 0%, #1d1538 0%, #0f0b1a 75%);
  border: 3px solid #ffd34d;
  box-shadow:
    0 0 0 3px #0f0b1a,
    inset 0 0 0 2px #362c59,
    0 0 24px rgba(255, 211, 77, 0.16);
  &:focus {
    outline: none;
  }
`;

const skippableCls = css`
  cursor: pointer;
`;

const chestHeaderCls = css`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const chestIconCls = css`
  width: 28px;
  height: 28px;
  image-rendering: pixelated;
`;

const chestRattleCls = css`
  animation: loot-chest-rattle 0.45s steps(2) infinite;
  @keyframes loot-chest-rattle {
    0% {
      transform: rotate(-4deg);
    }
    50% {
      transform: rotate(4deg);
    }
    100% {
      transform: rotate(-4deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const titleCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 11px;
  letter-spacing: 1.5px;
  color: #ffd34d;
  text-shadow: 2px 2px 0 #000;
`;

const paidGridCls = css`
  width: 100%;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(155px, 1fr));
  gap: 8px;
  @media (max-width: 420px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const spoilChipCls = css`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  background: #18122b;
  border: 1.5px solid #352b58;
  border-radius: 6px;
  min-width: 0;
  overflow: hidden;
`;

const spoilIconCls = css`
  width: 24px;
  height: 24px;
  image-rendering: pixelated;
  flex-shrink: 0;
`;

const spoilMetaCls = css`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  overflow: hidden;
`;

const spoilNameCls = css`
  font-size: 11px;
  font-weight: 700;
  color: #cfc8e8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const spoilValCls = css`
  font-size: 12.5px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const slotsCls = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const slotBase = `
  box-sizing: border-box;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 9px 11px;
  background: #1a142e;
  border: 2px solid #ffffff;
  border-radius: 6px;
`;

const slotCls = css`
  ${slotBase}
  animation: loot-slot-open 0.28s steps(3) 1;
  @keyframes loot-slot-open {
    0% {
      transform: scale(0.92);
      opacity: 0;
    }
    100% {
      transform: scale(1);
      opacity: 1;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const closedSlotCls = css`
  ${slotBase}
  min-height: 48px;
  align-items: center;
  justify-content: center;
  border-color: #3a3150;
  color: #6a5f88;
  font-family: ${PIXEL_FONT};
  font-size: 12px;
`;

const glowCls = css`
  box-shadow: 0 0 0 2px #0f0b1a, 0 0 14px var(--glow);
`;

const legendaryCls = css`
  background: linear-gradient(135deg, #2d1d0c 0%, #1d142e 100%);
  animation:
    loot-slot-open 0.3s steps(3) 1,
    loot-legendary-pulse 0.85s ease-in-out 4;
  @keyframes loot-legendary-pulse {
    0%,
    100% {
      box-shadow: 0 0 0 2px #0f0b1a, 0 0 10px var(--glow);
    }
    50% {
      box-shadow: 0 0 0 2px #0f0b1a, 0 0 26px var(--glow);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const slotMainRowCls = css`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
`;

const slotIconWrapCls = css`
  width: 40px;
  height: 40px;
  border-radius: 6px;
  border: 1.5px solid;
  display: grid;
  place-items: center;
  flex-shrink: 0;
`;

const slotIconCls = css`
  width: 28px;
  height: 28px;
  image-rendering: pixelated;
`;

const slotBodyCls = css`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
`;

const slotTopLineCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
`;

const slotToggleBtnCls = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  margin: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  text-align: left;
  border-radius: 4px;
  &:focus-visible {
    outline: 2px solid #ffd34d;
    outline-offset: 2px;
  }
`;

const chevronCls = css`
  font-size: 12px;
  color: #b7aed6;
`;

const slotTitleCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 10px;
  line-height: 1.5;
  overflow-wrap: anywhere;
`;

const massiveTitleCls = css`
  font-size: 12px;
  @media (max-width: 480px) {
    font-size: 10px;
  }
`;

const rarityTagCls = css`
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  white-space: nowrap;
`;

const slotTagRowCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
`;

const satchelTagCls = css`
  font-size: 10.5px;
  font-weight: 700;
  color: #d7cff2;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 999px;
  padding: 2px 7px;
`;

const tradableTagCls = css`
  font-size: 10.5px;
  font-weight: 700;
  color: #84f59f;
  background: rgba(75, 227, 109, 0.14);
  border: 1px solid rgba(75, 227, 109, 0.35);
  border-radius: 999px;
  padding: 2px 7px;
`;

const recipePillCls = css`
  font-size: 11px;
  font-weight: 700;
  color: #ffe38f;
  background: rgba(255, 211, 77, 0.12);
  border: 1px solid rgba(255, 211, 77, 0.38);
  border-radius: 999px;
  padding: 3px 9px;
  cursor: pointer;
  &:hover {
    background: rgba(255, 211, 77, 0.22);
  }
  &:focus-visible {
    outline: 2px solid #ffd34d;
    outline-offset: 2px;
  }
`;

const recipePillReadyCls = css`
  color: #0b1f10;
  background: #4be36d;
  border-color: #9bf2b0;
  &:hover {
    background: #6bf088;
  }
`;

const slotSubCls = css`
  font-size: 11.5px;
  color: #c5bddf;
`;

const tooltipBoxCls = css`
  background: #100c1c;
  border: 1px solid #3c3261;
  border-radius: 6px;
  padding: 8px 10px;
  p {
    margin: 0 0 4px;
    font-size: 12px;
    line-height: 1.45;
    color: #e6e1f7;
  }
  .tip-foot {
    font-size: 11px;
    color: #a89ec9;
  }
`;

const lootAllBtnCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 10px;
  min-height: 38px;
  color: #120d1f;
  background: #ffd34d;
  border: 2px solid #fff0b3;
  border-radius: 6px;
  padding: 8px 16px;
  cursor: pointer;
  &:hover {
    background: #ffe07a;
  }
  &:focus-visible {
    outline: 3px solid #ffffff;
    outline-offset: 2px;
  }
`;

const satchelQuickBarCls = css`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  width: 100%;
`;

const quickActionBtnCls = css`
  font-size: 12px;
  font-weight: 800;
  min-height: 38px;
  color: #f4f1ff;
  background: #241b44;
  border: 2px solid #57458f;
  border-radius: 8px;
  padding: 7px 14px;
  cursor: pointer;
  &:hover {
    background: #31255c;
    border-color: #ffd34d;
  }
  &:focus-visible {
    outline: 2px solid #ffd34d;
    outline-offset: 2px;
  }
`;

const quickActionReadyCls = css`
  color: #0b1f10;
  background: #4be36d;
  border-color: #b8ffc9;
  &:hover {
    background: #6bf088;
    border-color: #ffffff;
  }
`;
