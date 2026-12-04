import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import AICard from '~/components/AICard';
import Icon from '~/components/Icon';
import { useAppContext } from '~/contexts';
import {
  DISTILLED_ESSENCE_GUIDES,
  isDistilledEssenceSlug
} from '~/helpers/aiCardDistillation';
import { getSatchelIconUri, getSatchelRarityMeta } from './itemArt';
import type { ForgeRecipe, ForgeStatePayload } from './types';

const QUALITY_BADGE_MAP: Record<
  string,
  { label: string; color: string; bg: string; border: string; glow: string }
> = {
  common: {
    label: 'COMMON BLACK CARD',
    color: '#f4f5fa',
    bg: 'rgba(244, 245, 250, 0.12)',
    border: '#9a9eb8',
    glow: 'rgba(244, 245, 250, 0.25)'
  },
  superior: {
    label: 'SUPERIOR BLACK CARD',
    color: '#4be36d',
    bg: 'rgba(75, 227, 109, 0.16)',
    border: '#3ec75d',
    glow: 'rgba(75, 227, 109, 0.36)'
  },
  rare: {
    label: 'RARE BLACK CARD',
    color: '#4da6ff',
    bg: 'rgba(77, 166, 255, 0.18)',
    border: '#3e92eb',
    glow: 'rgba(77, 166, 255, 0.4)'
  },
  elite: {
    label: 'ELITE BLACK CARD',
    color: '#c27bff',
    bg: 'rgba(194, 123, 255, 0.2)',
    border: '#b262f5',
    glow: 'rgba(194, 123, 255, 0.45)'
  },
  legendary: {
    label: 'LEGENDARY BLACK CARD',
    color: '#ffd34d',
    bg: 'rgba(255, 211, 77, 0.22)',
    border: '#f5b82e',
    glow: 'rgba(255, 211, 77, 0.55)'
  }
};

function makeClientRequestId(recipeSlug: string) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `forge-${recipeSlug.slice(0, 20)}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `forge-${recipeSlug.slice(0, 20)}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export default function ForgeBench({
  forgeState,
  initialRecipeSlug,
  onForged,
  onInspectCard,
  onSelectMaterial,
  onOpenMyCards
}: {
  forgeState: ForgeStatePayload;
  initialRecipeSlug?: string | null;
  onForged: () => Promise<void>;
  onInspectCard?: (cardId: number) => void;
  onSelectMaterial?: (itemSlug: string) => void;
  onOpenMyCards?: () => void;
}) {
  const forgeRecipe = useAppContext((v) => v.requestHelpers.forgeRecipe);
  const anvilRef = useRef<HTMLDivElement>(null);
  const [selectedSlug, setSelectedSlug] = useState<string>(
    initialRecipeSlug || forgeState.recipes[0]?.slug || ''
  );
  const [chosenWord, setChosenWord] = useState<string>('');
  const [forging, setForging] = useState(false);
  const [error, setError] = useState('');
  const [revealResult, setRevealResult] = useState<{
    card?: any;
    grantedItem?: {
      itemSlug: string;
      name: string;
      iconKey?: string;
      quantity: number;
      balanceAfter: number;
    };
    recipeName: string;
  } | null>(null);

  useEffect(() => {
    if (initialRecipeSlug) {
      setSelectedSlug(initialRecipeSlug);
      if (typeof window !== 'undefined' && window.innerWidth <= 767) {
        requestAnimationFrame(() =>
          anvilRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
          })
        );
      }
    }
  }, [initialRecipeSlug]);

  const blackCardRecipes = useMemo(
    () =>
      forgeState.recipes.filter(
        (recipe) => recipe.outputType === 'word_battle_black_card'
      ),
    [forgeState.recipes]
  );

  const transmuteRecipes = useMemo(
    () =>
      forgeState.recipes.filter(
        (recipe) =>
          recipe.outputType !== 'word_battle_black_card' &&
          recipe.category === 'catalyst_transmute'
      ),
    [forgeState.recipes]
  );

  const quickCraftRecipes = useMemo(
    () =>
      forgeState.recipes.filter(
        (recipe) =>
          recipe.outputType !== 'word_battle_black_card' &&
          recipe.category !== 'catalyst_transmute'
      ),
    [forgeState.recipes]
  );

  const recipeSlugByOutputItem = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of forgeState.recipes) {
      if (r.outputType === 'satchel_item' && r.outputConfig?.itemSlug) {
        map.set(String(r.outputConfig.itemSlug), r.slug);
      }
    }
    return map;
  }, [forgeState.recipes]);

  const selectedRecipe: ForgeRecipe | null = useMemo(() => {
    return (
      forgeState.recipes.find((r) => r.slug === selectedSlug) ||
      forgeState.recipes[0] ||
      null
    );
  }, [forgeState.recipes, selectedSlug]);

  const minWordLevel = Number(selectedRecipe?.outputConfig?.minWordLevel || 1);
  const eligibleWords = useMemo(() => {
    const words = forgeState.conqueredWords || [];
    return words.filter((w) => w.wordLevel >= minWordLevel);
  }, [forgeState.conqueredWords, minWordLevel]);

  useEffect(() => {
    if (chosenWord && !eligibleWords.some((w) => w.word === chosenWord)) {
      setChosenWord('');
    }
  }, [chosenWord, eligibleWords]);

  const isBlackCardRecipe =
    selectedRecipe?.outputType === 'word_battle_black_card';
  const qualityKey = String(
    selectedRecipe?.outputConfig?.quality || 'common'
  ).toLowerCase();
  const qualityBadge =
    QUALITY_BADGE_MAP[qualityKey] || QUALITY_BADGE_MAP.common;

  function selectRecipe(slug: string) {
    setSelectedSlug(slug);
    setError('');
    if (typeof window !== 'undefined' && window.innerWidth <= 767) {
      requestAnimationFrame(() =>
        anvilRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        })
      );
    }
  }

  async function handleForge() {
    if (!selectedRecipe || !selectedRecipe.craftable || forging) return;
    setForging(true);
    setError('');
    setRevealResult(null);
    try {
      const result = await forgeRecipe({
        recipeSlug: selectedRecipe.slug,
        clientRequestId: makeClientRequestId(selectedRecipe.slug),
        chosenWord: isBlackCardRecipe ? chosenWord : undefined
      });
      setRevealResult({
        card: result?.card,
        grantedItem: result?.grantedItem
          ? {
              ...result.grantedItem,
              iconKey:
                selectedRecipe.outputItemMeta?.iconKey ||
                result.grantedItem.itemSlug
            }
          : undefined,
        recipeName: selectedRecipe.name
      });
      await onForged();
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'The forge could not complete right now. Please try again.'
      );
      await onForged().catch(() => {});
    } finally {
      setForging(false);
    }
  }

  return (
    <div className={benchRootCls}>
      {revealResult && (
        <div className={revealBannerCls} role="status" aria-live="polite">
          <div className="reveal-header">
            <span className="reveal-tag">
              <Icon icon="sparkles" /> FORGE COMPLETE
            </span>
            <button
              type="button"
              className="reveal-close"
              onClick={() => setRevealResult(null)}
              aria-label="Dismiss forge result"
            >
              ×
            </button>
          </div>
          {revealResult.card ? (
            <div className="reveal-card-row">
              {revealResult.card.id && onInspectCard ? (
                <button
                  type="button"
                  className="reveal-card-frame interactive"
                  onClick={() => onInspectCard(revealResult.card.id)}
                  aria-label={`Inspect forged Black AI Card ${revealResult.card.word}`}
                >
                  <AICard card={revealResult.card} compact />
                </button>
              ) : (
                <div className="reveal-card-frame">
                  <AICard card={revealResult.card} compact />
                </div>
              )}
              <div className="reveal-card-info">
                <h4>{revealResult.recipeName}</h4>
                <p className="reveal-word">
                  Word: <strong>{revealResult.card.word}</strong> · Style:{' '}
                  <strong>Word Battle</strong>
                </p>
                {revealResult.card.prompt && (
                  <p className="reveal-prompt">“{revealResult.card.prompt}”</p>
                )}
                {revealResult.card.id && onInspectCard && (
                  <button
                    type="button"
                    className={cx(ctaBtnCls, ctaGoldCls)}
                    style={{ width: 'auto', padding: '0.7rem 1.3rem' }}
                    onClick={() => onInspectCard(revealResult.card.id)}
                  >
                    <Icon icon="magnifying-glass" />
                    <span>Inspect Black AI Card</span>
                  </button>
                )}
              </div>
            </div>
          ) : revealResult.grantedItem ? (
            <div className="reveal-item-row">
              <img
                src={getSatchelIconUri(
                  revealResult.grantedItem.iconKey ||
                    forgeState.satchel.items.find(
                      (i) => i.itemSlug === revealResult.grantedItem?.itemSlug
                    )?.iconKey
                )}
                alt=""
                className="reveal-item-icon"
              />
              <div>
                <h4>
                  Crafted +{revealResult.grantedItem.quantity}{' '}
                  {revealResult.grantedItem.name}
                </h4>
                <p>
                  Now in your Satchel ({revealResult.grantedItem.balanceAfter}{' '}
                  held).
                </p>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <div className={benchLayoutCls}>
        <div className={recipeListColCls}>
          <div className={sectionHeadCls}>
            <span className="sec-title">Word Battle Black AI Cards</span>
            <span className="sec-pill">Forge-Exclusive Style</span>
          </div>
          <div className={recipeGridCls}>
            {blackCardRecipes.map((recipe) => {
              const q = String(
                recipe.outputConfig?.quality || 'common'
              ).toLowerCase();
              const qMeta = QUALITY_BADGE_MAP[q] || QUALITY_BADGE_MAP.common;
              const active = selectedRecipe?.slug === recipe.slug;
              return (
                <button
                  key={recipe.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectRecipe(recipe.slug)}
                  className={cx(recipeCardCls, active && recipeCardActiveCls)}
                  style={{
                    borderColor: active ? qMeta.color : undefined,
                    ['--r-color' as any]: qMeta.color,
                    ['--r-glow' as any]: qMeta.glow
                  }}
                >
                  <div className="rc-top">
                    <span className="rc-tier" style={{ color: qMeta.color }}>
                      {q.toUpperCase()}
                    </span>
                    {recipe.craftable && (
                      <span className="rc-ready">READY</span>
                    )}
                  </div>
                  <div className="rc-name">{recipe.name}</div>
                  <div className="rc-ing-strip">
                    {recipe.ingredientsDetailed.map((ing) => (
                      <span
                        key={ing.itemSlug}
                        className={cx(
                          'rc-ing-chip',
                          ing.missing === 0 && 'ok'
                        )}
                      >
                        <img
                          src={getSatchelIconUri(ing.iconKey)}
                          alt=""
                          className="rc-mini-icon"
                        />
                        {ing.available}/{ing.required}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {transmuteRecipes.length > 0 && (
            <>
              <div className={sectionHeadCls} style={{ marginTop: '1.4rem' }}>
                <span className="sec-title">Catalyst Transmutes</span>
                <span className="sec-sub">Tradable forge catalysts</span>
              </div>
              <div className={recipeGridCls}>
                {transmuteRecipes.map((recipe) => {
                  const meta = getSatchelRarityMeta(recipe.rarity);
                  const active = selectedRecipe?.slug === recipe.slug;
                  const held = recipe.outputItemMeta?.owned ?? 0;
                  return (
                    <button
                      key={recipe.slug}
                      type="button"
                      aria-pressed={active}
                      onClick={() => selectRecipe(recipe.slug)}
                      className={cx(
                        recipeCardCls,
                        active && recipeCardActiveCls
                      )}
                      style={{
                        borderColor: active ? meta.color : undefined,
                        ['--r-color' as any]: meta.color,
                        ['--r-glow' as any]: meta.glow
                      }}
                    >
                      <div className="rc-top">
                        <span className="rc-transmute-head">
                          <img
                            src={getSatchelIconUri(
                              recipe.outputItemMeta?.iconKey
                            )}
                            alt=""
                            className="rc-quick-icon"
                          />
                          <span
                            className="rc-tier"
                            style={{ color: meta.color }}
                          >
                            {meta.label.toUpperCase()} CATALYST
                          </span>
                        </span>
                        {recipe.craftable ? (
                          <span className="rc-ready">READY</span>
                        ) : (
                          <span className="rc-cap">Held {held}</span>
                        )}
                      </div>
                      <div className="rc-name">{recipe.name}</div>
                      <div className="rc-ing-strip">
                        {recipe.ingredientsDetailed.map((ing) => (
                          <span
                            key={ing.itemSlug}
                            className={cx(
                              'rc-ing-chip',
                              ing.missing === 0 && 'ok'
                            )}
                          >
                            <img
                              src={getSatchelIconUri(ing.iconKey)}
                              alt=""
                              className="rc-mini-icon"
                            />
                            {ing.available}/{ing.required}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {quickCraftRecipes.length > 0 && (
            <>
              <div className={sectionHeadCls} style={{ marginTop: '1.4rem' }}>
                <span className="sec-title">Quick Battle Crafts</span>
                <span className="sec-sub">Fast Ink Dust brews</span>
              </div>
              <div className={quickGridCls}>
                {quickCraftRecipes.map((recipe) => {
                  const meta = getSatchelRarityMeta(recipe.rarity);
                  const active = selectedRecipe?.slug === recipe.slug;
                  const cap = recipe.outputItemMeta?.stackCap;
                  const held = recipe.outputItemMeta?.owned ?? 0;
                  const isFull = cap != null && held >= cap;
                  return (
                    <button
                      key={recipe.slug}
                      type="button"
                      aria-pressed={active}
                      onClick={() => selectRecipe(recipe.slug)}
                      className={cx(
                        recipeCardCls,
                        active && recipeCardActiveCls
                      )}
                      style={{
                        borderColor: active ? meta.color : undefined,
                        ['--r-color' as any]: meta.color,
                        ['--r-glow' as any]: meta.glow
                      }}
                    >
                      <div className="rc-top">
                        <img
                          src={getSatchelIconUri(
                            recipe.outputItemMeta?.iconKey
                          )}
                          alt=""
                          className="rc-quick-icon"
                        />
                        {recipe.craftable ? (
                          <span className="rc-ready">READY</span>
                        ) : cap != null ? (
                          <span className="rc-cap">
                            {isFull ? `Full (${held}/${cap})` : `Held ${held}/${cap}`}
                          </span>
                        ) : null}
                      </div>
                      <div className="rc-name">{recipe.name}</div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {selectedRecipe && (
          <div ref={anvilRef} className={anvilPanelCls}>
            <div className="anvil-head">
              {isBlackCardRecipe ? (
                <span
                  className="quality-pill"
                  style={{
                    color: qualityBadge.color,
                    background: qualityBadge.bg,
                    borderColor: qualityBadge.border
                  }}
                >
                  {qualityBadge.label}
                </span>
              ) : selectedRecipe.category === 'catalyst_transmute' ? (
                <span className="quality-pill">CATALYST TRANSMUTE</span>
              ) : (
                <span className="quality-pill">SATCHEL CRAFT</span>
              )}
              {isBlackCardRecipe && (
                <span className="style-pill">Style: Word Battle</span>
              )}
            </div>

            <h3 className="anvil-title">{selectedRecipe.name}</h3>
            <p className="anvil-desc">{selectedRecipe.description}</p>

            {isBlackCardRecipe && (
              <div className="anvil-note">
                Forges a genuine Black AI Card with retro Word Battle pixel art
                inspired directly by the materials you assemble.
              </div>
            )}

            <div className="slots-label">Required Materials</div>
            <div className="slots-list">
              {selectedRecipe.ingredientsDetailed.map((ing) => {
                const meta = getSatchelRarityMeta(ing.rarity);
                const met = ing.missing === 0;
                const craftableRecipeSlug =
                  (typeof ing.visualMeta?.craftedByRecipe === 'string' &&
                  forgeState.recipes.some(
                    (r) => r.slug === ing.visualMeta?.craftedByRecipe
                  )
                    ? ing.visualMeta.craftedByRecipe
                    : null) || recipeSlugByOutputItem.get(ing.itemSlug) || null;
                const distillGuide = isDistilledEssenceSlug(ing.itemSlug)
                  ? DISTILLED_ESSENCE_GUIDES[ing.itemSlug]
                  : null;
                const subHint = distillGuide
                  ? distillGuide.shortRule
                  : craftableRecipeSlug
                    ? 'Forged Catalyst · open recipe'
                    : ing.itemSlug === 'boss_lexicon_core'
                      ? 'Drops from Word Battles (Lv 3–5) & Arena Bosses'
                      : ing.itemSlug === 'prismatic_lexicon_heart'
                        ? 'Mythic drop from Lv 4–5 Word Battles & Normal/Hard Arena Boss first defeats'
                        : null;
                return (
                  <button
                    key={ing.itemSlug}
                    type="button"
                    className={cx('slot-row', met ? 'met' : 'short')}
                    aria-label={
                      craftableRecipeSlug
                        ? `Open Forge recipe for ${ing.name} (${ing.available} of ${ing.required} available)`
                        : `Inspect ${ing.name} in Satchel (${ing.available} of ${ing.required} available)`
                    }
                    onClick={() => {
                      if (craftableRecipeSlug) {
                        selectRecipe(craftableRecipeSlug);
                      } else {
                        onSelectMaterial?.(ing.itemSlug);
                      }
                    }}
                  >
                    <div
                      className="slot-icon-box"
                      style={{
                        borderColor: meta.border,
                        background: meta.bg
                      }}
                    >
                      <img
                        src={getSatchelIconUri(ing.iconKey)}
                        alt=""
                        className="slot-icon"
                      />
                    </div>
                    <div className="slot-info">
                      <span className="slot-name" style={{ color: meta.color }}>
                        {ing.name}
                      </span>
                      {subHint && <span className="slot-hint">{subHint}</span>}
                      {ing.locked > 0 && (
                        <span className="slot-locked">
                          {ing.locked} escrowed in trade
                        </span>
                      )}
                    </div>
                    <div className="slot-count">
                      <span className={met ? 'count-ok' : 'count-miss'}>
                        {ing.available} / {ing.required}
                      </span>
                      <span className="slot-arrow" aria-hidden="true">
                        {craftableRecipeSlug ? 'Craft →' : '→'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {(() => {
              const essenceIng = selectedRecipe.ingredientsDetailed.find((ing) =>
                isDistilledEssenceSlug(ing.itemSlug)
              );
              if (!essenceIng || !isDistilledEssenceSlug(essenceIng.itemSlug)) {
                return null;
              }
              const guide = DISTILLED_ESSENCE_GUIDES[essenceIng.itemSlug];
              return (
                <div className="distill-callout">
                  <div>
                    <strong>Need {guide.itemName}?</strong> {guide.shortRule}{' '}
                    (0 Coins, no Burn XP).
                  </div>
                  {onOpenMyCards && (
                    <button
                      type="button"
                      className="distill-link-btn"
                      onClick={onOpenMyCards}
                    >
                      My AI Cards →
                    </button>
                  )}
                </div>
              );
            })()}

            {isBlackCardRecipe && (
              <div className="word-picker-box">
                <label htmlFor="forge-word-select">
                  Word Inspiration (optional)
                </label>
                <select
                  id="forge-word-select"
                  value={chosenWord}
                  onChange={(e) => setChosenWord(e.target.value)}
                  disabled={forging}
                >
                  <option value="">
                    {eligibleWords.length > 0
                      ? `Auto-pick conquered word (Lv ${minWordLevel}+)`
                      : `Auto-pick Word Battle word (Lv ${minWordLevel}+)`}
                  </option>
                  {eligibleWords.map((w) => (
                    <option key={w.word} value={w.word}>
                      {w.word} (Lv {w.wordLevel})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {error && (
              <div className="anvil-error" role="alert">
                {error}
              </div>
            )}

            {!selectedRecipe.craftable && selectedRecipe.blockedReason && (
              <div className="anvil-hint">{selectedRecipe.blockedReason}</div>
            )}

            <div className="anvil-cta">
              <button
                type="button"
                disabled={!selectedRecipe.craftable || forging}
                onClick={handleForge}
                className={cx(
                  ctaBtnCls,
                  isBlackCardRecipe ? ctaGoldCls : ctaGreenCls
                )}
              >
                <Icon icon={forging ? 'spinner' : 'hammer'} spin={forging} />
                <span>
                  {forging
                    ? isBlackCardRecipe
                      ? 'Forging Black AI Card...'
                      : 'Crafting...'
                    : isBlackCardRecipe
                      ? `Forge ${qualityKey.charAt(0).toUpperCase() + qualityKey.slice(1)} Black Card`
                      : `Craft ${selectedRecipe.name}`}
                </span>
              </button>
            </div>

            <p className="future-note">
              Materials power today&apos;s Forge recipes, can be traded with
              friends, and may unlock new combinations in future updates.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

const benchRootCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
`;

const ctaBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.7rem;
  width: 100%;
  min-height: 44px;
  padding: 0.85rem 1.2rem;
  border-radius: 10px;
  border: 2px solid transparent;
  font-size: 1.4rem;
  font-weight: 800;
  cursor: pointer;
  transition: filter 140ms ease, transform 120ms ease;

  &:hover:not(:disabled) {
    filter: brightness(1.06);
  }
  &:active:not(:disabled) {
    transform: translateY(1px);
  }
  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  &:focus-visible {
    outline: 3px solid #ffffff;
    outline-offset: 2px;
  }
`;

const ctaGoldCls = css`
  background: linear-gradient(180deg, #ffe073 0%, #f5b82e 100%);
  border-color: #fff2b8;
  color: #120d1f;
  box-shadow: 0 4px 16px rgba(255, 211, 77, 0.28);
`;

const ctaGreenCls = css`
  background: linear-gradient(180deg, #6bf088 0%, #39c95d 100%);
  border-color: #b8ffc9;
  color: #0b1f10;
  box-shadow: 0 4px 16px rgba(75, 227, 109, 0.25);
`;

const revealBannerCls = css`
  background: linear-gradient(135deg, #241747 0%, #140e29 100%);
  border: 2px solid #ffd34d;
  border-radius: 12px;
  padding: 1.2rem;
  box-shadow: 0 0 24px rgba(255, 211, 77, 0.22);
  color: #f4f1ff;

  .reveal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.9rem;
  }
  .reveal-tag {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1.15rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #ffd34d;
  }
  .reveal-close {
    background: rgba(255, 255, 255, 0.12);
    color: #fff;
    border: none;
    border-radius: 6px;
    min-width: 34px;
    min-height: 34px;
    font-size: 1.8rem;
    cursor: pointer;
    line-height: 1;
    &:focus-visible {
      outline: 2px solid #ffd34d;
      outline-offset: 2px;
    }
  }
  .reveal-card-row {
    display: flex;
    gap: 1.4rem;
    align-items: center;
    flex-wrap: wrap;
    @media (max-width: 520px) {
      justify-content: center;
      text-align: center;
    }
  }
  .reveal-card-frame {
    width: 150px;
    flex-shrink: 0;
    padding: 0;
    background: transparent;
    border: 0;
    &.interactive {
      cursor: pointer;
      border-radius: 10px;
      &:focus-visible {
        outline: 3px solid #ffd34d;
        outline-offset: 3px;
      }
    }
  }
  .reveal-card-info {
    flex: 1;
    min-width: 0;
    h4 {
      margin: 0 0 0.4rem;
      font-size: 1.6rem;
      color: #ffd34d;
    }
    .reveal-word {
      margin: 0 0 0.5rem;
      font-size: 1.25rem;
      color: #d7cff2;
    }
    .reveal-prompt {
      margin: 0 0 0.9rem;
      font-size: 1.2rem;
      font-style: italic;
      color: #ece8fa;
      line-height: 1.45;
    }
  }
  .reveal-item-row {
    display: flex;
    align-items: center;
    gap: 1rem;
    h4 {
      margin: 0 0 0.25rem;
      font-size: 1.5rem;
      color: #4be36d;
    }
    p {
      margin: 0;
      font-size: 1.2rem;
      color: #d7cff2;
    }
  }
  .reveal-item-icon {
    width: 44px;
    height: 44px;
    image-rendering: pixelated;
  }
`;

const benchLayoutCls = css`
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 1.4rem;
  align-items: start;
  @media (max-width: 767px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const recipeListColCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  min-width: 0;
`;

const sectionHeadCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  flex-wrap: wrap;
  .sec-title {
    font-size: 1.35rem;
    font-weight: 800;
    color: #f4f1ff;
  }
  .sec-pill {
    font-size: 1.05rem;
    font-weight: 700;
    color: #ffd34d;
    background: rgba(255, 211, 77, 0.14);
    border: 1px solid rgba(255, 211, 77, 0.4);
    border-radius: 999px;
    padding: 0.2rem 0.7rem;
  }
  .sec-sub {
    font-size: 1.1rem;
    color: #a89ec9;
  }
`;

const recipeGridCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
`;

const quickGridCls = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 0.65rem;
`;

const recipeCardCls = css`
  text-align: left;
  width: 100%;
  background: #171228;
  border: 1.5px solid #30264f;
  border-radius: 10px;
  padding: 0.9rem 1rem;
  color: #f4f1ff;
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease, box-shadow 140ms ease;

  &:hover {
    background: #20183a;
    border-color: #6b58a6;
  }
  &:focus-visible {
    outline: 2px solid #ffd34d;
    outline-offset: 2px;
  }
  .rc-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.35rem;
  }
  .rc-tier {
    font-size: 1.05rem;
    font-weight: 800;
    letter-spacing: 0.06em;
  }
  .rc-ready {
    font-size: 1rem;
    font-weight: 800;
    color: #0b1f10;
    background: #4be36d;
    border-radius: 999px;
    padding: 0.1rem 0.55rem;
  }
  .rc-cap {
    font-size: 1.05rem;
    font-weight: 700;
    color: #b7aed6;
    white-space: nowrap;
  }
  .rc-name {
    font-size: 1.3rem;
    font-weight: 700;
    line-height: 1.3;
    margin-bottom: 0.45rem;
  }
  .rc-ing-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .rc-ing-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 1.05rem;
    font-weight: 700;
    color: #c7bfe3;
    background: #221a3c;
    border: 1px solid #3b3060;
    border-radius: 6px;
    padding: 0.15rem 0.45rem;
    font-variant-numeric: tabular-nums;
  }
  .rc-ing-chip.ok {
    color: #9bf2b0;
    border-color: rgba(75, 227, 109, 0.45);
  }
  .rc-mini-icon {
    width: 14px;
    height: 14px;
    image-rendering: pixelated;
  }
  .rc-transmute-head {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    min-width: 0;
  }
  .rc-quick-icon {
    width: 24px;
    height: 24px;
    image-rendering: pixelated;
  }
`;

const recipeCardActiveCls = css`
  background: #221942;
  box-shadow: 0 0 0 1px var(--r-color), 0 0 16px var(--r-glow);
`;

const anvilPanelCls = css`
  background: #140f24;
  border: 1.5px solid #362b5c;
  border-radius: 12px;
  padding: 1.3rem;
  color: #f4f1ff;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  min-width: 0;
  scroll-margin: 1.2rem 0;

  .anvil-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }
  .quality-pill {
    font-size: 1.05rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    padding: 0.25rem 0.7rem;
    border-radius: 999px;
    border: 1px solid #4c3f7a;
    background: #231a40;
    color: #d7cff2;
  }
  .style-pill {
    font-size: 1.05rem;
    font-weight: 700;
    color: #9ed2ff;
    background: rgba(77, 166, 255, 0.14);
    border: 1px solid rgba(77, 166, 255, 0.35);
    border-radius: 999px;
    padding: 0.25rem 0.7rem;
  }
  .anvil-title {
    margin: 0;
    font-size: 1.75rem;
    font-weight: 800;
    line-height: 1.25;
  }
  .anvil-desc {
    margin: 0;
    font-size: 1.25rem;
    line-height: 1.5;
    color: #c8c0e4;
  }
  .anvil-note {
    font-size: 1.15rem;
    line-height: 1.45;
    color: #ffe38f;
    background: rgba(255, 211, 77, 0.09);
    border: 1px solid rgba(255, 211, 77, 0.28);
    border-radius: 8px;
    padding: 0.7rem 0.85rem;
  }
  .slots-label {
    font-size: 1.15rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #a89ec9;
  }
  .slots-list {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }
  .slot-row {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    width: 100%;
    text-align: left;
    background: #1b1530;
    border: 1px solid #322854;
    border-radius: 9px;
    padding: 0.65rem 0.8rem;
    cursor: pointer;
    color: inherit;
    transition: background 120ms ease;
    &:hover {
      background: #241c40;
    }
    &:focus-visible {
      outline: 2px solid #ffd34d;
      outline-offset: 2px;
    }
  }
  .slot-row.met {
    border-color: rgba(75, 227, 109, 0.38);
  }
  .slot-icon-box {
    width: 38px;
    height: 38px;
    border-radius: 8px;
    border: 1.5px solid;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  .slot-icon {
    width: 26px;
    height: 26px;
    image-rendering: pixelated;
  }
  .slot-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }
  .slot-name {
    font-size: 1.25rem;
    font-weight: 700;
    overflow-wrap: anywhere;
  }
  .slot-hint {
    font-size: 1.05rem;
    line-height: 1.35;
    color: #b4abd4;
  }
  .slot-locked {
    font-size: 1.05rem;
    color: #d6a4ff;
  }
  .distill-callout {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.7rem;
    background: rgba(139, 92, 246, 0.14);
    border: 1px solid rgba(194, 123, 255, 0.38);
    border-radius: 9px;
    padding: 0.7rem 0.9rem;
    font-size: 1.15rem;
    line-height: 1.45;
    color: #e6dbff;
  }
  .distill-link-btn {
    border: 1px solid rgba(194, 123, 255, 0.55);
    background: rgba(194, 123, 255, 0.22);
    color: #f6eeff;
    font-size: 1.1rem;
    font-weight: 800;
    border-radius: 7px;
    padding: 0.4rem 0.75rem;
    cursor: pointer;
    white-space: nowrap;
    &:hover {
      background: rgba(194, 123, 255, 0.34);
    }
    &:focus-visible {
      outline: 2px solid #ffd34d;
      outline-offset: 2px;
    }
  }
  .slot-count {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 1.3rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .slot-arrow {
    font-size: 1.15rem;
    color: #9e94bf;
  }
  .count-ok {
    color: #4be36d;
  }
  .count-miss {
    color: #ff8c8c;
  }
  .word-picker-box {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    label {
      font-size: 1.15rem;
      font-weight: 700;
      color: #c8c0e4;
    }
    select {
      width: 100%;
      background: #1c1633;
      color: #f4f1ff;
      border: 1px solid #3f3469;
      border-radius: 8px;
      padding: 0.65rem 0.8rem;
      font-size: 1.25rem;
      @media (max-width: 767px) {
        min-height: 42px;
        font-size: 16px;
      }
      &:focus-visible {
        outline: 2px solid #ffd34d;
        outline-offset: 2px;
      }
    }
  }
  .anvil-error {
    color: #ff9c9c;
    background: rgba(255, 80, 80, 0.14);
    border: 1px solid rgba(255, 110, 110, 0.4);
    border-radius: 8px;
    padding: 0.7rem 0.85rem;
    font-size: 1.2rem;
  }
  .anvil-hint {
    font-size: 1.15rem;
    color: #b7aed6;
  }
  .anvil-cta {
    margin-top: 0.2rem;
  }
  .future-note {
    margin: 0;
    font-size: 1.1rem;
    line-height: 1.45;
    color: #9e94bf;
  }
`;
