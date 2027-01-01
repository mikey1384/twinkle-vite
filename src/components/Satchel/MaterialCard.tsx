import React, { useMemo, useState } from 'react';
import { css, cx, keyframes } from '@emotion/css';
import Icon from '~/components/Icon';
import { formatCoins } from '~/components/Market/formatters';
import { useMarketPriceHistory } from '~/components/Market/useMarketPriceHistory';
import { getSatchelIconUri, getSatchelRarityLightMeta } from './itemArt';
import {
  describeMaterialPrice,
  describeOwned,
  describeStillNeeded,
  shortCoins
} from './materialCardFacts';
import { MaterialFacts } from './MaterialRecipeInspector';
import { computeRecipeProgress, recipeOutputIconKey } from './recipeProgress';
import type { CatalogRecipe, MaterialDropSource, SatchelItem } from './types';

export interface MaterialCardItem {
  itemSlug: string;
  name: string;
  rarity: string;
  iconKey: string;
  category?: string;
  tradable?: boolean;
  flavorText?: string;
  dropSources?: MaterialDropSource[];
  disenchantQty?: number;
  disenchantIntoName?: string | null;
  // What the Auction House has right now. Leave out when it wasn't read.
  lowestUnitPrice?: number | null;
  highestBuyOrderPrice?: number | null;
}

const RECIPES_SHOWN = 3;

const OTHER_USES: Record<string, string> = {
  consumable: 'Use it in Word Battles.',
  cosmetic: 'Wear it on your avatar.',
  trophy: 'A trophy to keep and show off.'
};

// Everything worth knowing about a material at a glance: what it goes for, how
// many the member has, what it makes and where it comes from.
export default function MaterialCard({
  item,
  recipes,
  ownedBySlug,
  ownedItem
}: {
  item: MaterialCardItem;
  recipes: CatalogRecipe[];
  // Omit when the viewer's own bag isn't known.
  ownedBySlug?: Record<string, number>;
  // The viewer's own stack, when it is at hand, to say what is held in trades.
  ownedItem?: Pick<SatchelItem, 'quantity' | 'lockedQuantity' | 'worn'>;
}) {
  const [allRecipes, setAllRecipes] = useState(false);
  const tradable = item.tradable !== false;
  const { data, loading, error } = useMarketPriceHistory(
    { assetType: 'material', itemSlug: item.itemSlug, window: '30d' },
    { enabled: tradable }
  );
  const meta = getSatchelRarityLightMeta(item.rarity);
  const price = describeMaterialPrice({
    history: data,
    loading,
    failed: !!error,
    tradable,
    lowest: item.lowestUnitPrice,
    topOffer: item.highestBuyOrderPrice
  });
  const owned = ownedBySlug
    ? describeOwned({
        available: ownedBySlug[item.itemSlug] || 0,
        item: ownedItem,
        unitPrice: price.worthEach
      })
    : null;
  const progress = useMemo(
    () =>
      computeRecipeProgress({
        recipes,
        ownedBySlug: ownedBySlug || {},
        focusSlug: item.itemSlug
      }).sort((a, b) => Number(b.readyBefore) - Number(a.readyBefore)),
    [recipes, ownedBySlug, item.itemSlug]
  );
  const shown = allRecipes ? progress : progress.slice(0, RECIPES_SHOWN);
  const otherUse = OTHER_USES[item.category || ''];

  return (
    <div className={cardCls}>
      <div
        className="head"
        style={{ background: meta.badgeBg, borderColor: meta.border }}
      >
        <div className="icon" style={{ borderColor: meta.border }}>
          <img src={getSatchelIconUri(item.iconKey)} alt="" />
        </div>
        <div className="title">
          <span className="name">{item.name}</span>
          <span className="rarity" style={{ color: meta.color }}>
            {meta.label}
          </span>
        </div>
      </div>

      <div className="body">
        {item.flavorText && <p className="flavor">{item.flavorText}</p>}

        <div className="tiles">
          <div className="tile" data-testid="material-card-price">
            <span className="tile-label">{price.label}</span>
            {price.loading ? (
              <>
                <span className="wait" aria-label="Checking the price" />
                <span className="tile-sub">&nbsp;</span>
              </>
            ) : (
              <>
                <span className="tile-value">
                  {price.coins != null ? (
                    <>
                      <Icon icon="coins" className="coin" />
                      {price.coins >= 1_000_000
                        ? shortCoins(price.coins)
                        : formatCoins(price.coins)}
                    </>
                  ) : (
                    '—'
                  )}
                </span>
                <span className="tile-sub">{price.sub}</span>
              </>
            )}
          </div>
          {owned && (
            <div className="tile" data-testid="material-card-owned">
              <span className="tile-label">You own</span>
              <span className={cx('tile-value', !owned.count && 'none')}>
                {formatCoins(owned.count)}
              </span>
              <span className="tile-sub">{owned.sub}</span>
            </div>
          )}
        </div>

        {price.now.length > 0 && (
          <div className="now">
            {price.now.map(({ label, coins }) => (
              <span key={label}>
                {label} <b>{formatCoins(coins)}</b> {coins === 1 ? 'Coin' : 'Coins'}
              </span>
            ))}
          </div>
        )}

        {progress.length > 0 ? (
          <div className="uses">
            <div className="label">Used to make</div>
            {shown.map((entry) => {
              const have = entry.ingredients.find((i) => i.isFocus)?.owned || 0;
              const enough = have >= entry.focusRequired;
              const stillNeeded =
                ownedBySlug && enough ? describeStillNeeded(entry) : '';
              const outMeta = getSatchelRarityLightMeta(entry.recipe.rarity);
              return (
                <div key={entry.recipe.slug} className="use">
                  <span
                    className="use-icon"
                    style={{
                      background: outMeta.bg,
                      borderColor: outMeta.border
                    }}
                  >
                    <img
                      src={getSatchelIconUri(recipeOutputIconKey(entry.recipe))}
                      alt=""
                    />
                  </span>
                  <span className="use-main">
                    <span className="use-name">{entry.recipe.name}</span>
                    {stillNeeded && (
                      <span className="use-sub">{stillNeeded}</span>
                    )}
                    {ownedBySlug && (
                      <span className="bar" aria-hidden="true">
                        <span
                          className={cx(enough && 'full')}
                          style={{
                            width: `${Math.min(100, (have / entry.focusRequired) * 100)}%`
                          }}
                        />
                      </span>
                    )}
                  </span>
                  {ownedBySlug && entry.readyBefore ? (
                    <span className="ready">Ready</span>
                  ) : (
                    <span className={cx('count', enough && 'enough')}>
                      {ownedBySlug
                        ? `${shortCoins(have)} / ${formatCoins(entry.focusRequired)}`
                        : `Needs ${formatCoins(entry.focusRequired)}`}
                    </span>
                  )}
                </div>
              );
            })}
            {progress.length > shown.length && (
              <button
                type="button"
                className="more"
                onClick={() => setAllRecipes(true)}
              >
                Show all {progress.length}
              </button>
            )}
          </div>
        ) : otherUse ? (
          <p className="other-use">{otherUse}</p>
        ) : null}

        <MaterialFacts
          compact
          dropSources={item.dropSources}
          disenchantQty={item.disenchantQty}
          disenchantIntoName={item.disenchantIntoName}
          hideDisenchant={!item.disenchantQty}
        />
      </div>
    </div>
  );
}

const pulse = keyframes`
  50% { opacity: 0.45; }
`;

const cardCls = css`
  color: #0f172a;
  font-size: 13px;
  line-height: 1.4;

  .head {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    border-bottom: 1px solid;
  }
  .icon {
    flex: 0 0 52px;
    height: 52px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid;
    border-radius: 12px;
    background: #ffffff;
  }
  .icon img {
    width: 34px;
    height: 34px;
  }
  .icon img,
  .use-icon img {
    object-fit: contain;
    image-rendering: pixelated;
  }
  .title {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .name {
    font-size: 17px;
    font-weight: 800;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .rarity {
    font-size: 13px;
    font-weight: 700;
  }

  .body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 12px 14px 14px;
  }
  .flavor,
  .other-use {
    margin: 0;
    color: #475569;
  }

  .tiles {
    display: flex;
    gap: 8px;
  }
  .tile {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    padding: 9px 11px;
    border: 1px solid var(--tw-line, #e2e8f0);
    border-radius: 10px;
    background: #f8fafc;
  }
  .tile-label {
    color: #475569;
    font-size: 12px;
    font-weight: 600;
  }
  .tile-value {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 20px;
    font-weight: 800;
    line-height: 1.35;
    font-variant-numeric: tabular-nums;
  }
  .tile-value.none {
    color: #64748b;
  }
  .coin {
    color: #d97706;
    font-size: 14px;
  }
  .tile-sub {
    color: #475569;
    font-size: 12px;
  }
  .wait {
    width: 60%;
    height: 17px;
    margin: 5px 0;
    border-radius: 6px;
    background: #e2e8f0;
    animation: ${pulse} 1.2s ease-in-out infinite;
  }

  .now {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 14px;
    margin-top: -4px;
    color: #475569;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  .now b {
    color: #0f172a;
  }

  .label {
    margin-bottom: 2px;
    color: #475569;
    font-weight: 700;
  }
  .use {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 6px 0;
  }
  .use-icon {
    flex: 0 0 30px;
    height: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid;
    border-radius: 8px;
  }
  .use-icon img {
    width: 19px;
    height: 19px;
  }
  .use-main {
    flex: 1 1 0;
    min-width: 0;
  }
  .use-name {
    display: block;
    font-weight: 700;
    line-height: 1.3;
  }
  .use-sub {
    display: block;
    color: #475569;
    font-size: 12px;
    line-height: 1.35;
  }
  .bar {
    display: block;
    height: 4px;
    margin-top: 4px;
    border-radius: 2px;
    background: #e2e8f0;
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    border-radius: 2px;
    background: var(--tw-accent, #418ceb);
  }
  .bar .full {
    background: #16a34a;
  }
  .count {
    flex-shrink: 0;
    color: #475569;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .count.enough {
    color: #15803d;
  }
  .ready {
    flex-shrink: 0;
    padding: 2px 9px;
    border-radius: 999px;
    background: #dcfce7;
    color: #15803d;
    font-size: 12px;
    font-weight: 700;
  }
  .more {
    padding: 6px 0 2px;
    border: 0;
    background: none;
    color: var(--tw-accent-ink, #1d4ed8);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
  .more:hover {
    text-decoration: underline;
  }
  @media (prefers-reduced-motion: reduce) {
    .wait {
      animation: none;
    }
  }
`;
