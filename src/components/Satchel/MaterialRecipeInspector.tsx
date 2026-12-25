import React, { useMemo } from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { getSatchelIconUri, getSatchelRarityLightMeta } from './itemArt';
import {
  computeQtyToComplete,
  computeRecipeProgress,
  describeRecipeOutput,
  recipeOutputIconKey,
  type RecipeProgress
} from './recipeProgress';
import type { CatalogRecipe, MaterialDropSource } from './types';

export type RecipeInspectorMode = 'buy' | 'sell' | 'view';

// "Used to craft" with live progress against the member's Satchel. Shared by
// the Auction House (Buy and Sell), the Satchel inspector and trade views.
export default function MaterialRecipeInspector({
  focusSlug,
  focusName,
  recipes,
  ownedBySlug,
  deltaQty = 0,
  mode = 'view',
  heading = 'Used to craft',
  headingNote,
  maxBuyable = 0,
  buyBusy = false,
  quoteCoinsForQty,
  onBuyToComplete,
  onSelectRecipe,
  emptyText
}: {
  focusSlug: string;
  focusName: string;
  recipes: CatalogRecipe[];
  ownedBySlug: Record<string, number>;
  deltaQty?: number;
  mode?: RecipeInspectorMode;
  heading?: string;
  headingNote?: string;
  maxBuyable?: number;
  buyBusy?: boolean;
  quoteCoinsForQty?: (qty: number) => number | null;
  onBuyToComplete?: (qty: number) => void;
  onSelectRecipe?: (recipeSlug: string) => void;
  emptyText?: string;
}) {
  const progress = useMemo(
    () =>
      computeRecipeProgress({ recipes, ownedBySlug, focusSlug, deltaQty }),
    [recipes, ownedBySlug, focusSlug, deltaQty]
  );

  if (progress.length === 0) {
    return emptyText ? (
      <section className={sectionCls} aria-label={heading}>
        <div className={headRowCls}>
          <span>{heading}</span>
        </div>
        <p className={mutedCls}>{emptyText}</p>
      </section>
    ) : null;
  }

  return (
    <section className={sectionCls} aria-label={heading}>
      <div className={headRowCls}>
        <span>{heading}</span>
        {headingNote && <span className="note">{headingNote}</span>}
      </div>
      <div className={listCls}>
        {progress.map((entry) => (
          <RecipeProgressCard
            key={entry.recipe.slug}
            entry={entry}
            mode={mode}
            focusSlug={focusSlug}
            focusName={focusName}
            ownedBySlug={ownedBySlug}
            maxBuyable={maxBuyable}
            buyBusy={buyBusy}
            quoteCoinsForQty={quoteCoinsForQty}
            onBuyToComplete={onBuyToComplete}
            onSelectRecipe={onSelectRecipe}
          />
        ))}
      </div>
    </section>
  );
}

function RecipeProgressCard({
  entry,
  mode,
  focusSlug,
  focusName,
  ownedBySlug,
  maxBuyable,
  buyBusy,
  quoteCoinsForQty,
  onBuyToComplete,
  onSelectRecipe
}: {
  entry: RecipeProgress;
  mode: RecipeInspectorMode;
  focusSlug: string;
  focusName: string;
  ownedBySlug: Record<string, number>;
  maxBuyable: number;
  buyBusy: boolean;
  quoteCoinsForQty?: (qty: number) => number | null;
  onBuyToComplete?: (qty: number) => void;
  onSelectRecipe?: (recipeSlug: string) => void;
}) {
  const { recipe } = entry;
  const meta = getSatchelRarityLightMeta(recipe.rarity);
  const qtyToComplete =
    mode === 'buy'
      ? computeQtyToComplete({ recipe, ownedBySlug, focusSlug })
      : null;
  const canBuyToComplete =
    !!onBuyToComplete &&
    qtyToComplete != null &&
    qtyToComplete <= maxBuyable &&
    !entry.completesWithDelta;
  const completeCoins =
    canBuyToComplete && qtyToComplete != null
      ? quoteCoinsForQty?.(qtyToComplete) ?? null
      : null;
  const focusAfter = entry.ingredients.find((i) => i.isFocus);
  const othersMissing = entry.missingAfter.filter(
    (m) => m.itemSlug !== focusSlug
  );
  const focusMissing = entry.missingAfter.find((m) => m.itemSlug === focusSlug);

  return (
    <div
      className={cx(cardCls, entry.completesWithDelta && cardCompleteCls)}
      data-recipe={recipe.slug}
    >
      <div className="rc-head">
        <div
          className="rc-icon"
          style={{ background: meta.bg, borderColor: meta.border }}
        >
          <img src={getSatchelIconUri(recipeOutputIconKey(recipe))} alt="" />
        </div>
        <div className="rc-title">
          {onSelectRecipe ? (
            <button
              type="button"
              className="rc-name rc-name-btn"
              onClick={() => onSelectRecipe(recipe.slug)}
            >
              {recipe.name}
            </button>
          ) : (
            <span className="rc-name">{recipe.name}</span>
          )}
          <span className="rc-sub">
            <span
              className="rc-rarity"
              style={{ color: meta.color, background: meta.badgeBg }}
            >
              {meta.label}
            </span>
            <span>
              {describeRecipeOutput(recipe)} · needs {entry.focusRequired}
            </span>
          </span>
        </div>
      </div>

      <div className="rc-chips">
        {entry.ingredients.map((ing) => {
          const changed = ing.isFocus && ing.after !== ing.owned;
          return (
            <span
              key={ing.itemSlug}
              className={cx(
                'rc-chip',
                ing.satisfiedAfter && 'ok',
                ing.isFocus && 'focus'
              )}
              title={ing.name}
            >
              <img src={getSatchelIconUri(ing.iconKey)} alt="" />
              <span className="sr-only">{ing.name}: </span>
              {changed ? (
                <>
                  <span className="was">{addCommasToNumber(ing.owned)}</span>
                  <span aria-hidden="true">→</span>
                  <span className="sr-only"> becomes </span>
                </>
              ) : null}
              <span>
                {addCommasToNumber(ing.after)} / {addCommasToNumber(ing.quantity)}
              </span>
              {ing.satisfiedAfter && <span aria-hidden="true">✓</span>}
            </span>
          );
        })}
      </div>

      <div className="rc-foot">
        {entry.completesWithDelta ? (
          <>
            <span className={completeBadgeCls} role="status">
              ✓ Completes this recipe!
            </span>
            <span className="rc-foot-note">Ready to forge after buying</span>
          </>
        ) : entry.readyAfter ? (
          <span className="rc-foot-ok">
            <Icon icon="check" /> Ready to forge
            {mode === 'sell' ? ' even after this sale' : ''}
          </span>
        ) : canBuyToComplete && qtyToComplete != null ? (
          <button
            type="button"
            className={buyToCompleteBtnCls}
            data-agent-own-tap=""
            disabled={buyBusy}
            onClick={() => onBuyToComplete?.(qtyToComplete)}
          >
            <Icon icon="coins" />
            <span>
              Buy {qtyToComplete} to complete
              {completeCoins != null
                ? ` · ${addCommasToNumber(completeCoins)} Coins`
                : ''}
            </span>
          </button>
        ) : (
          <span className="rc-foot-note">
            {focusAfter?.satisfiedAfter ? (
              <>
                {focusName} covered · still need{' '}
                <strong>{formatMissing(othersMissing)}</strong>
              </>
            ) : (
              <>
                <strong>
                  {focusMissing ? `${focusMissing.quantity} more ${focusName}` : ''}
                </strong>
                {othersMissing.length > 0 && (
                  <>
                    {' '}
                    · also <strong>{formatMissing(othersMissing)}</strong>
                  </>
                )}
              </>
            )}
          </span>
        )}
      </div>
    </div>
  );
}

function formatMissing(
  missing: Array<{ name: string; quantity: number }>
): string {
  return missing
    .map((m) => `${addCommasToNumber(m.quantity)} more ${m.name}`)
    .join(', ');
}

export function MaterialFacts({
  dropSources,
  disenchantQty,
  disenchantIntoName,
  compact = false,
  hideDisenchant = false
}: {
  dropSources?: MaterialDropSource[];
  disenchantQty?: number;
  disenchantIntoName?: string | null;
  compact?: boolean;
  hideDisenchant?: boolean;
}) {
  const sources = dropSources || [];
  const hasDisenchant = !!disenchantQty && disenchantQty > 0;
  if (sources.length === 0 && (hideDisenchant || (!hasDisenchant && !compact))) {
    return null;
  }
  return (
    <dl className={cx(factsCls, compact && factsCompactCls)}>
      {sources.length > 0 && (
        <>
          <dt>Found in</dt>
          <dd>
            {sources.map((src) => (
              <div key={`${src.key}:${src.detail}`} className="src-line">
                <strong>{src.label}</strong> · {src.detail}
              </div>
            ))}
          </dd>
        </>
      )}
      {!hideDisenchant && (
        <>
          <dt>Disenchant</dt>
          <dd>
            {hasDisenchant
              ? `${disenchantQty} ${disenchantIntoName || 'Ink Dust'} each`
              : 'Can’t be disenchanted'}
          </dd>
        </>
      )}
    </dl>
  );
}

const sectionCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  min-width: 0;
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
`;

const headRowCls = css`
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.8rem;
  flex-wrap: wrap;
  font-size: 1.3rem;
  font-weight: 700;
  color: #334155;
  .note {
    font-weight: 600;
    color: #64748b;
    font-size: 1.2rem;
  }
`;

const mutedCls = css`
  margin: 0;
  font-size: 1.25rem;
  color: #64748b;
`;

const listCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
`;

const cardCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding: 1.1rem 1.2rem;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #ffffff;
  min-width: 0;
  transition: background 0.2s ease, border-color 0.2s ease;
  .rc-head {
    display: flex;
    gap: 0.9rem;
    align-items: center;
    min-width: 0;
  }
  .rc-icon {
    flex: 0 0 auto;
    width: 3.6rem;
    height: 3.6rem;
    border-radius: 9px;
    border: 1px solid;
    display: flex;
    align-items: center;
    justify-content: center;
    img {
      width: 2.2rem;
      height: 2.2rem;
      image-rendering: pixelated;
    }
  }
  .rc-title {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
  }
  .rc-name {
    font-size: 1.4rem;
    font-weight: 700;
    color: #0f172a;
    overflow-wrap: anywhere;
  }
  .rc-name-btn {
    border: none;
    background: none;
    padding: 0;
    text-align: left;
    cursor: pointer;
    font: inherit;
    font-size: 1.4rem;
    font-weight: 700;
    &:hover,
    &:focus-visible {
      color: var(--ah-accent-ink, #2563eb);
      text-decoration: underline;
    }
  }
  .rc-sub {
    display: flex;
    gap: 0.6rem;
    align-items: center;
    flex-wrap: wrap;
    font-size: 1.2rem;
    color: #64748b;
  }
  .rc-rarity {
    font-weight: 700;
    padding: 0.1rem 0.7rem;
    border-radius: 999px;
    font-size: 1.15rem;
  }
  .rc-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .rc-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.3rem 0.8rem;
    border-radius: 999px;
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    font-size: 1.2rem;
    font-weight: 700;
    color: #475569;
    font-variant-numeric: tabular-nums;
    img {
      width: 1.5rem;
      height: 1.5rem;
      image-rendering: pixelated;
    }
    .was {
      color: #64748b;
    }
    &.ok {
      background: #f0fdf4;
      border-color: #bbf7d0;
      color: #15803d;
    }
    &.focus {
      border-color: var(--ah-accent-border, #bfdbfe);
    }
    &.focus.ok {
      border-color: #86efac;
    }
  }
  .rc-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.8rem;
    flex-wrap: wrap;
    font-size: 1.25rem;
    color: #475569;
  }
  .rc-foot-note {
    color: #475569;
    strong {
      color: #0f172a;
    }
  }
  .rc-foot-ok {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    color: #15803d;
    font-weight: 700;
  }
`;

const cardCompleteCls = css`
  background: #f0fdf4;
  border-color: #86efac;
`;

const completeBadgeCls = css`
  display: inline-flex;
  align-items: center;
  padding: 0.35rem 1rem;
  border-radius: 999px;
  background: #16a34a;
  color: #ffffff;
  font-weight: 800;
  font-size: 1.3rem;
  animation: recipeCompletePop 0.28s ease-out;
  @keyframes recipeCompletePop {
    0% {
      transform: scale(0.85);
      opacity: 0.4;
    }
    70% {
      transform: scale(1.05);
    }
    100% {
      transform: scale(1);
      opacity: 1;
    }
  }
`;

const buyToCompleteBtnCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 1.1rem;
  border-radius: 999px;
  border: 1px solid #86efac;
  background: #f0fdf4;
  color: #15803d;
  font-weight: 800;
  font-size: 1.25rem;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.1s ease;
  &:hover:not(:disabled) {
    background: #dcfce7;
  }
  &:active:not(:disabled) {
    transform: translateY(1px);
  }
  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;

const factsCls = css`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.5rem 1.2rem;
  margin: 0;
  padding: 1.1rem 1.2rem;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #f8fafc;
  font-size: 1.25rem;
  dt {
    font-weight: 700;
    color: #475569;
  }
  dd {
    margin: 0;
    color: #334155;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .src-line + .src-line {
    margin-top: 0.25rem;
  }
  .src-line strong {
    font-weight: 700;
    color: #0f172a;
  }
`;

const factsCompactCls = css`
  padding: 0;
  border: none;
  background: transparent;
  font-size: 1.2rem;
`;
