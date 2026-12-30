import { trackEvent } from '~/helpers/analytics';
import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';
import { css, cx } from '@emotion/css';
import AICard from '~/components/AICard';
import Icon from '~/components/Icon';
import { useAppContext, useKeyContext } from '~/contexts';
import {
  describeDistillExamples,
  DISTILLED_ESSENCE_GUIDES,
  isDistilledEssenceSlug,
  readSnapshotQuantities
} from '~/helpers/aiCardDistillation';
import { getSatchelIconUri, getSatchelRarityLightMeta } from './itemArt';
import { publishSatchelSnapshot } from '~/helpers/satchelSnapshot';
import {
  claimForgeRequest,
  getPendingForgeRequest,
  getPendingGrantsVersion,
  getUnresolvedForgeRecipeSlugs,
  resolveForgeRequest,
  subscribePendingGrants
} from '~/helpers/pendingGrantRequests';
import {
  getForgeGrantedItem,
  isCatalystRefinementRecipe
} from './forgeRefinement';
import DirectorStampPicker from './DirectorStampPicker';
import NameSealPanel from './NameSealPanel';
import { makesBlackCard, NAME_CARD_OUTPUT } from './nameSeal';
import { addStampCost, getStampState, parseStamp } from './directorStamps';
import {
  reportForgeNoAnswer,
  reportForgeOpened,
  reportNothingToForge,
  reportStampSet
} from './forgeTelemetry';
import {
  findInterruptedForge,
  isRefundNews,
  markRefundSeen
} from './forgeRefundNotice';
import {
  describeMarket,
  describeSources,
  describeWhereToGet
} from './materialGuidance';
import type {
  AuctionHouseCommodity,
  ForgeIngredientDetail,
  ForgeRecipe,
  ForgeStatePayload
} from './types';
import { useRevealOnChange } from './useRevealOnChange';

const QUALITY_BADGE_MAP: Record<
  string,
  { label: string; color: string; bg: string; border: string }
> = {
  common: {
    label: 'COMMON BLACK CARD',
    color: '#334155',
    bg: '#f1f5f9',
    border: '#cbd5e1'
  },
  superior: {
    label: 'SUPERIOR BLACK CARD',
    color: '#15803d',
    bg: '#f0fdf4',
    border: '#86efac'
  },
  rare: {
    label: 'RARE BLACK CARD',
    color: '#1d4ed8',
    bg: '#eff6ff',
    border: '#93c5fd'
  },
  elite: {
    label: 'ELITE BLACK CARD',
    color: '#7e22ce',
    bg: '#faf5ff',
    border: '#d8b4fe'
  },
  legendary: {
    label: 'LEGENDARY BLACK CARD',
    color: '#b45309',
    bg: '#fffbeb',
    border: '#fcd34d'
  }
};


// What they were making, kept while they look at an ingredient or go to buy it.
export interface ForgeDraft {
  recipeSlug: string;
  word: string;
  stamp: string;
}

export default function ForgeBench({
  forgeState,
  initialRecipeSlug,
  draft,
  onDraftChange,
  onForged,
  onInspectCard,
  onSelectMaterial,
  onBuyMaterialOnAH,
  commodityBySlug,
  marketKnown = false,
  interruptedForge = null,
  refundNoticeId,
  onRefundNotice,
  onOpenMyCards,
  onOpenExam
}: {
  forgeState: ForgeStatePayload;
  initialRecipeSlug?: string | null;
  draft?: ForgeDraft | null;
  onDraftChange?: (draft: ForgeDraft) => void;
  onForged: () => Promise<void>;
  onInspectCard?: (cardId: number) => void;
  onSelectMaterial?: (itemSlug: string) => void;
  onBuyMaterialOnAH?: (
    itemSlug: string,
    missingQty: number,
    recipeSlug: string
  ) => void;
  // The materials catalog, empty until it arrives. Its stock counts are only
  // current while `marketKnown`.
  commodityBySlug?: Record<string, AuctionHouseCommodity>;
  marketKnown?: boolean;
  // The refunded forge they may be told about, and the one whose notice is up.
  interruptedForge?: ReturnType<typeof findInterruptedForge>;
  refundNoticeId?: number | null;
  onRefundNotice?: (jobId: number | null) => void;
  onOpenMyCards?: () => void;
  onOpenExam: (path: string) => void;
}) {
  const forgeRecipe = useAppContext((v) => v.requestHelpers.forgeRecipe);
  const userId = useKeyContext((v) => v.myState.userId);
  const anvilRef = useRef<HTMLDivElement>(null);
  const refundNoticeRef = useRef<HTMLDivElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);
  // A remount (Satchel reload, load-error Retry) lands on the recipe they had
  // open, else one whose craft is still unresolved, so its same-ID replay is
  // one tap away, else one they can make.
  const keptDraft =
    draft && forgeState.recipes.some((r) => r.slug === draft.recipeSlug)
      ? draft
      : null;
  const [selectedSlug, setSelectedSlug] = useState<string>(
    () =>
      initialRecipeSlug ||
      keptDraft?.recipeSlug ||
      getUnresolvedForgeRecipeSlugs(userId).find((slug) =>
        forgeState.recipes.some((recipe) => recipe.slug === slug)
      ) ||
      forgeState.recipes.find((recipe) => recipe.craftable)?.slug ||
      forgeState.recipes[0]?.slug ||
      ''
  );
  // Only a recipe they chose is worth keeping, not the one shown by default.
  const pickedRef = useRef(Boolean(initialRecipeSlug || keptDraft));
  const [chosenWord, setChosenWord] = useState<string>(
    () => (keptDraft?.recipeSlug === selectedSlug && keptDraft.word) || ''
  );
  const [chosenStamp, setChosenStamp] = useState<string>(
    () => (keptDraft?.recipeSlug === selectedSlug && keptDraft.stamp) || ''
  );
  function keepDraft() {
    pickedRef.current = true;
    onDraftChange?.({
      recipeSlug: selectedSlug,
      word: chosenWord,
      stamp: chosenStamp
    });
  }
  useEffect(() => {
    if (!pickedRef.current && !chosenWord && !chosenStamp) return;
    onDraftChange?.({
      recipeSlug: selectedSlug,
      word: chosenWord,
      stamp: chosenStamp
    });
  }, [onDraftChange, selectedSlug, chosenWord, chosenStamp]);
  useSyncExternalStore(
    subscribePendingGrants,
    getPendingGrantsVersion,
    getPendingGrantsVersion
  );
  // The output type of the craft in flight: they may select another recipe
  // meanwhile.
  const [forgingType, setForgingType] = useState('');
  const forging = Boolean(forgingType);
  const [error, setError] = useState('');
  // Name Seal: the name whose card they are about to agree to.
  const [confirmingName, setConfirmingName] = useState('');
  const [revealResult, setRevealResult] = useState<{
    card?: any;
    grantedItem?: {
      itemSlug: string;
      name: string;
      iconKey?: string;
      quantity: number;
      balanceAfter: number;
      // current holding from the returned Satchel snapshot
      heldNow?: number;
    };
    recipeName: string;
  } | null>(null);
  useRevealOnChange(revealRef, revealResult);

  useEffect(() => {
    if (initialRecipeSlug) {
      pickedRef.current = true;
      setSelectedSlug(initialRecipeSlug);
      if (typeof window !== 'undefined' && window.innerWidth <= 860) {
        // Not past a refund notice, which is told only once.
        requestAnimationFrame(() =>
          (refundNoticeRef.current || anvilRef.current)?.scrollIntoView({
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

  const nameRecipe =
    forgeState.recipes.find(
      (recipe) => recipe.outputType === NAME_CARD_OUTPUT && recipe.nameSeal
    ) || null;

  const transmuteRecipes = useMemo(
    () =>
      forgeState.recipes.filter(
        (recipe) =>
          !makesBlackCard(recipe.outputType) &&
          recipe.category === 'catalyst_transmute'
      ),
    [forgeState.recipes]
  );

  const quickCraftRecipes = useMemo(
    () =>
      forgeState.recipes.filter(
        (recipe) =>
          !makesBlackCard(recipe.outputType) &&
          recipe.category !== 'catalyst_transmute' &&
          recipe.category !== 'avatar_wear'
      ),
    [forgeState.recipes]
  );

  const avatarRecipes = useMemo(
    () =>
      forgeState.recipes.filter((recipe) => recipe.category === 'avatar_wear'),
    [forgeState.recipes]
  );

  const readyRecipes = useMemo(
    () => forgeState.recipes.filter((recipe) => recipe.craftable),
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

  // It waits while any Black Card craft is unconfirmed, because that note
  // offers to send the same craft again.
  const noticeWaits =
    Boolean(revealResult?.card) ||
    makesBlackCard(forgingType) ||
    [...blackCardRecipes, ...(nameRecipe ? [nameRecipe] : [])].some((recipe) =>
      getPendingForgeRequest({ userId, recipeSlug: recipe.slug })
    );
  const interruptedId = interruptedForge?.id;
  const refundIsNews =
    !noticeWaits &&
    Boolean(interruptedForge && isRefundNews(userId, interruptedForge));
  const showRefundNotice =
    refundIsNews ||
    (!noticeWaits && Boolean(interruptedId) && refundNoticeId === interruptedId);
  useEffect(() => {
    if (!refundIsNews || !interruptedId) return;
    markRefundSeen(userId, interruptedId);
    onRefundNotice?.(interruptedId);
  }, [refundIsNews, interruptedId, userId, onRefundNotice]);

  const isBlackCardRecipe =
    selectedRecipe?.outputType === 'word_battle_black_card';
  const nameSeal =
    (selectedRecipe?.outputType === NAME_CARD_OUTPUT &&
      selectedRecipe.nameSeal) ||
    null;
  const { directorStamps } = forgeState;
  const pendingCraft = selectedRecipe
    ? getPendingForgeRequest({ userId, recipeSlug: selectedRecipe.slug })
    : null;
  // An unresolved craft (outcome unknown): only a same-ID replay is offered
  // until the server answers.
  const unresolvedCraft = pendingCraft?.status === 'unresolved';
  const pickedStamp = isBlackCardRecipe
    ? parseStamp(chosenStamp, directorStamps)
    : null;
  const pickedStampReady = Boolean(
    pickedStamp &&
      getStampState(pickedStamp.director, pickedStamp.level) === 'ready'
  );
  // A sent craft keeps the stamp and word it was sent with, even once the
  // server has marked that stamp used.
  const activeStampKey = pendingCraft
    ? pendingCraft.stamp || ''
    : pickedStampReady
      ? chosenStamp
      : '';
  const activeStamp = isBlackCardRecipe
    ? parseStamp(activeStampKey, directorStamps)
    : null;
  const shownWord = pendingCraft ? pendingCraft.chosenWord || '' : chosenWord;
  const ingredients =
    selectedRecipe && activeStamp && directorStamps
      ? addStampCost(selectedRecipe, directorStamps.cost)
      : selectedRecipe?.ingredientsDetailed || [];
  const distillTip = getDistillTip(ingredients);
  const stampCostMissing =
    (activeStamp &&
      ingredients.find((ing) => ing.itemSlug === directorStamps?.cost.itemSlug)
        ?.missing) ||
    0;
  const craftable = Boolean(selectedRecipe?.craftable) && !stampCostMissing;

  // A choice that was used, or left behind on another kind of recipe, is gone.
  // It must not come back by itself later.
  useEffect(() => {
    if (chosenStamp && !pickedStampReady) setChosenStamp('');
  }, [chosenStamp, pickedStampReady]);

  // The bench is on screen only while it is mounted.
  useEffect(() => reportForgeOpened(), []);

  const noRecipe = !blackCardRecipes.length;
  const stampsHidden = !directorStamps?.directors?.length;
  useEffect(() => {
    if (noRecipe) reportNothingToForge('no_recipe');
    if (stampsHidden) reportNothingToForge('stamps_hidden');
  }, [noRecipe, stampsHidden]);

  // What stands between a chosen stamp and the Forge button.
  useEffect(() => {
    if (chosenStamp && pickedStampReady && selectedRecipe && !pendingCraft) {
      reportStampSet(craftable, selectedRecipe.slug, ingredients);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosenStamp, pickedStampReady, selectedRecipe?.slug, craftable, Boolean(pendingCraft)]);

  const qualityKey = String(
    selectedRecipe?.outputConfig?.quality || 'common'
  ).toLowerCase();
  const qualityBadge =
    QUALITY_BADGE_MAP[qualityKey] || QUALITY_BADGE_MAP.common;

  function selectRecipe(slug: string) {
    pickedRef.current = true;
    setSelectedSlug(slug);
    setError('');
    setConfirmingName('');
    if (typeof window !== 'undefined' && window.innerWidth <= 860) {
      requestAnimationFrame(() =>
        anvilRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        })
      );
    }
  }

  async function handleForge() {
    if (!selectedRecipe || forging) return;
    // Some usernames are a kid's real name, so they agree to it first.
    if (nameSeal && !unresolvedCraft && confirmingName !== nameSeal.username) {
      if (craftable) setConfirmingName(nameSeal.username);
      return;
    }
    setConfirmingName('');
    // A craft whose response was lost replays under its original ID (and
    // word) even when a new craft is no longer allowed, e.g. because that
    // very craft already spent the ingredients.
    const unresolved = getPendingForgeRequest({
      userId,
      recipeSlug: selectedRecipe.slug
    });
    if (!craftable && !unresolved) return;
    const recipe = selectedRecipe;
    setForgingType(recipe.outputType);
    setError('');
    setRevealResult(null);
    try {
      const pending = claimForgeRequest({
        userId,
        recipeSlug: recipe.slug,
        chosenWord: isBlackCardRecipe ? chosenWord : undefined,
        stamp: activeStampKey || undefined,
        memberName: nameSeal?.username
      });
      const result = await forgeRecipe({
        recipeSlug: recipe.slug,
        clientRequestId: pending.clientRequestId,
        chosenWord: pending.chosenWord,
        stamp: pending.stamp,
        memberName: pending.memberName
      });
      resolveForgeRequest({ userId, recipeSlug: recipe.slug });
      setChosenStamp('');
      const grantedItem = getForgeGrantedItem(result);
      if ((result?.card || grantedItem) && !result?.duplicate) {
        trackEvent('trade_action', { action: 'forge' });
      }
      const held = readSnapshotQuantities(result?.satchel);
      setRevealResult({
        card: result?.card,
        grantedItem: grantedItem
          ? {
              ...grantedItem,
              iconKey: recipe.outputItemMeta?.iconKey || grantedItem.itemSlug,
              heldNow: held ? (held.get(grantedItem.itemSlug) ?? 0) : undefined
            }
          : undefined,
        recipeName: recipe.name
      });
      publishSatchelSnapshot(result?.satchel);
      await onForged();
    } catch (err: any) {
      // a definite server answer ends this attempt; a lost one keeps its ID
      resolveForgeRequest({ userId, recipeSlug: recipe.slug, error: err ?? null });
      reportForgeNoAnswer(
        err,
        activeStampKey
          ? 'stamp'
          : isBlackCardRecipe || nameSeal
            ? 'card'
            : 'craft'
      );
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'The forge could not complete right now. Please try again.'
      );
      await onForged().catch(() => {});
    } finally {
      setForgingType('');
    }
  }

  return (
    <div className={benchRootCls}>
      {showRefundNotice && (
        <div ref={refundNoticeRef} className={refundNoticeCls} role="status">
          <span>
            Your last Black Card forge was interrupted. Everything it used was
            returned to you.
          </span>
          <button
            type="button"
            onClick={() => onRefundNotice?.(null)}
            aria-label="Close refund notice"
          >
            ×
          </button>
        </div>
      )}
      {revealResult && (
        <div
          ref={revealRef}
          className={revealBannerCls}
          role="status"
          aria-live="polite"
        >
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
                  {revealResult.card.style === 'name seal' ? 'Name' : 'Word'}:{' '}
                  <strong>{revealResult.card.word}</strong> · Style:{' '}
                  <strong>
                    {revealResult.card.style === 'exam director'
                      ? 'Exam Director'
                      : revealResult.card.style === 'name seal'
                        ? 'Name Seal'
                        : 'Word Battle'}
                  </strong>
                </p>
                {revealResult.card.prompt && (
                  <p className="reveal-prompt">“{revealResult.card.prompt}”</p>
                )}
                {revealResult.card.id && onInspectCard && (
                  <button
                    type="button"
                    className={cx(ctaBtnCls, ctaPrimaryCls)}
                    style={{ width: 'auto', padding: '0.65rem 1.25rem' }}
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
                  {typeof revealResult.grantedItem.heldNow === 'number'
                    ? `Now in your Satchel (${revealResult.grantedItem.heldNow.toLocaleString('en-US')} held).`
                    : `Added to your Satchel (${Number(
                        revealResult.grantedItem.balanceAfter
                      ).toLocaleString('en-US')} held right after this craft).`}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <div className={benchLayoutCls}>
        <div className={recipeListColCls}>
          {readyRecipes.length > 0 && (
            <div
              role="group"
              aria-label="Ready to make now"
              style={{ marginBottom: '1.2rem' }}
            >
              <div className={sectionHeadCls} style={{ marginBottom: '0.7rem' }}>
                <span className="sec-title">Ready to make now</span>
              </div>
              <div className={quickGridCls}>
                {readyRecipes.map((recipe) => {
                  const active = selectedRecipe?.slug === recipe.slug;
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
                    >
                      <div className="rc-top">
                        {recipe.outputItemMeta?.iconKey && (
                          <img
                            src={getSatchelIconUri(recipe.outputItemMeta.iconKey)}
                            alt=""
                            className="rc-quick-icon"
                          />
                        )}
                        <span className="rc-ready">READY</span>
                      </div>
                      <div className="rc-name">{recipe.name}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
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

          {nameRecipe && (
            <>
              <div className={sectionHeadCls} style={{ marginTop: '1.2rem' }}>
                <span className="sec-title">Your Name</span>
                <span className="sec-sub">One Black card for each username you use</span>
              </div>
              <div className={recipeGridCls}>
                <button
                  type="button"
                  aria-pressed={selectedRecipe?.slug === nameRecipe.slug}
                  onClick={() => selectRecipe(nameRecipe.slug)}
                  className={cx(
                    recipeCardCls,
                    selectedRecipe?.slug === nameRecipe.slug && recipeCardActiveCls
                  )}
                >
                  <div className="rc-top">
                    <span className="rc-tier" style={{ color: '#1d4ed8' }}>
                      NAME SEAL
                    </span>
                    {nameRecipe.craftable ? (
                      <span className="rc-ready">READY</span>
                    ) : (
                      <span className="rc-cap">
                        {nameRecipe.nameSeal!.made
                          ? 'Made'
                          : `${nameRecipe.nameSeal!.letters.length - nameRecipe.nameSeal!.missing.length} of ${nameRecipe.nameSeal!.letters.length} letters`}
                      </span>
                    )}
                  </div>
                  <div className="rc-name">{nameRecipe.nameSeal!.username}</div>
                </button>
              </div>
            </>
          )}

          {transmuteRecipes.length > 0 && (
            <>
              <div className={sectionHeadCls} style={{ marginTop: '1.2rem' }}>
                <span className="sec-title">Catalyst Transmutes</span>
                <span className="sec-sub">Transmute &amp; refine tradable catalysts</span>
              </div>
              <div className={recipeGridCls}>
                {transmuteRecipes.map((recipe) => {
                  const meta = getSatchelRarityLightMeta(recipe.rarity);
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
                            {meta.label.toUpperCase()}{' '}
                            {isCatalystRefinementRecipe(recipe)
                              ? 'REFINE'
                              : 'CATALYST'}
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

          {[
            {
              title: 'Quick Battle Crafts',
              note: 'Fast Ink Dust brews',
              recipes: quickCraftRecipes
            },
            {
              title: 'Avatar Clothes',
              note: 'Wear them in My avatar',
              recipes: avatarRecipes
            }
          ].map(({ title, note, recipes }) => recipes.length > 0 && (
            <React.Fragment key={title}>
              <div className={sectionHeadCls} style={{ marginTop: '1.2rem' }}>
                <span className="sec-title">{title}</span>
                <span className="sec-sub">{note}</span>
              </div>
              <div className={quickGridCls}>
                {recipes.map((recipe) => {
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
                            {isFull
                              ? `Full (${held}/${cap})`
                              : `Held ${held}/${cap}`}
                          </span>
                        ) : null}
                      </div>
                      <div className="rc-name">{recipe.name}</div>
                    </button>
                  );
                })}
              </div>
            </React.Fragment>
          ))}
        </div>

        {selectedRecipe && (
          <div ref={anvilRef} className={anvilPanelCls}>
            <div className="anvil-head">
              {isBlackCardRecipe || nameSeal ? (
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
              ) : isCatalystRefinementRecipe(selectedRecipe) ? (
                <span className="quality-pill">CATALYST REFINEMENT</span>
              ) : selectedRecipe.category === 'catalyst_transmute' ? (
                <span className="quality-pill">CATALYST TRANSMUTE</span>
              ) : (
                <span className="quality-pill">
                  {selectedRecipe.category === 'avatar_wear'
                    ? 'AVATAR CLOTHES'
                    : 'SATCHEL CRAFT'}
                </span>
              )}
              {(isBlackCardRecipe || nameSeal) && (
                <span className="style-pill">
                  Style: {nameSeal ? 'Name Seal' : activeStamp?.level === 'gold' ? 'Exam Director' : 'Word Battle'}
                </span>
              )}
            </div>

            <h3 className="anvil-title">{selectedRecipe.name}</h3>
            <p className="anvil-desc">{selectedRecipe.description}</p>
            {nameSeal && <NameSealPanel seal={nameSeal} />}

            {isCatalystRefinementRecipe(selectedRecipe) && (
              <div className="anvil-note">
                Refines lower catalysts up one tier into a tradable{' '}
                {selectedRecipe.name}. Settles instantly — no word needed.
              </div>
            )}

            {isBlackCardRecipe && (
              <div className="anvil-note">
                {activeStamp?.level === 'gold'
                  ? `Forges a genuine Black AI Card starring ${activeStamp.director.name}, in pixel art inspired by the materials you assemble.`
                  : 'Forges a genuine Black AI Card with retro Word Battle pixel art inspired directly by the materials you assemble.'}
              </div>
            )}

            <div className="slots-label">Required Materials</div>
            <div className="slots-list">
              {ingredients.map((ing) => {
                const meta = getSatchelRarityLightMeta(ing.rarity);
                const met = ing.missing === 0;
                const craftableRecipeSlug =
                  (typeof ing.visualMeta?.craftedByRecipe === 'string' &&
                  forgeState.recipes.some(
                    (r) => r.slug === ing.visualMeta?.craftedByRecipe
                  )
                    ? ing.visualMeta.craftedByRecipe
                    : null) ||
                  recipeSlugByOutputItem.get(ing.itemSlug) ||
                  null;
                const distillGuide = isDistilledEssenceSlug(ing.itemSlug)
                  ? DISTILLED_ESSENCE_GUIDES[ing.itemSlug]
                  : null;
                const canBuyOnAH =
                  !met &&
                  Boolean(onBuyMaterialOnAH) &&
                  ing.tradable !== false;
                const commodity = commodityBySlug?.[ing.itemSlug];
                const market = describeMarket(
                  marketKnown ? commodity : undefined
                );
                const subHint = distillGuide
                  ? ing.tradable === false
                    ? 'Soulbound · Distill AI Cards or Arena Solo'
                    : craftableRecipeSlug
                      ? describeSources(
                          ['Distill AI Cards', 'refine here'],
                          market
                        )
                      : describeSources(
                          ['Distill AI Cards', 'Arena Solo'],
                          market
                        )
                  : craftableRecipeSlug
                    ? market.shortage
                      ? `Forged Catalyst · craft it here · ${market.shortage}`
                      : 'Forged Catalyst · craft or buy in Trade'
                    : ing.itemSlug === 'boss_lexicon_core'
                      ? describeSources(
                          ['Word Battles (Lv 3–5)', 'Arena Bosses'],
                          market
                        )
                      : ing.itemSlug === 'prismatic_lexicon_heart'
                        ? describeSources(
                            ['Lv 4–5 Word Battles', 'Arena Bosses'],
                            market
                          )
                        : met
                          ? null
                          : describeWhereToGet({
                              dropSources: commodity?.dropSources,
                              tradable: ing.tradable,
                              market
                            });
                return (
                  <div
                    key={ing.itemSlug}
                    className={cx('slot-row-wrap', met ? 'met' : 'short')}
                  >
                    <button
                      type="button"
                      className="slot-row-main"
                      aria-label={
                        craftableRecipeSlug
                          ? `Open Forge recipe for ${ing.name} (${ing.available} of ${ing.required} available)`
                          : `Inspect ${ing.name} in Satchel (${ing.available} of ${ing.required} available)`
                      }
                      onClick={() => {
                        if (craftableRecipeSlug) {
                          selectRecipe(craftableRecipeSlug);
                        } else {
                          keepDraft();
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
                        <span
                          className="slot-name"
                          style={{ color: meta.color }}
                        >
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
                      </div>
                    </button>
                    {canBuyOnAH && (
                      <button
                        type="button"
                        className={cx(
                          'slot-ah-btn',
                          market.shortage && 'quiet'
                        )}
                        onClick={() => {
                          keepDraft();
                          onBuyMaterialOnAH?.(
                            ing.itemSlug,
                            ing.missing,
                            selectedRecipe.slug
                          );
                        }}
                      >
                        {market.buyLabel}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {distillTip && (
              <div className="distill-callout">
                <div>
                  <strong>Need {distillTip.need}?</strong> {distillTip.rule}.
                  Distilling uses up the card (0 Coins, no Burn XP).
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
            )}

            {isBlackCardRecipe && (
              <div className="word-picker-box">
                <label htmlFor="forge-word-select">
                  Word Inspiration (optional)
                </label>
                <select
                  id="forge-word-select"
                  value={shownWord}
                  onChange={(e) => setChosenWord(e.target.value)}
                  disabled={forging || Boolean(pendingCraft)}
                >
                  {shownWord &&
                    !eligibleWords.some((w) => w.word === shownWord) && (
                      <option value={shownWord}>{shownWord}</option>
                    )}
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

            {isBlackCardRecipe && Boolean(directorStamps?.directors.length) && (
              <DirectorStampPicker
                stamps={directorStamps!}
                value={activeStamp ? activeStampKey : ''}
                disabled={forging || Boolean(pendingCraft)}
                replaying={unresolvedCraft && !forging}
                onChange={setChosenStamp}
                onOpenExam={onOpenExam}
              />
            )}

            {error && (
              <div className="anvil-error" role="alert">
                {error}
              </div>
            )}

            {unresolvedCraft && !forging && (
              <div className="anvil-note" data-forge-unresolved="true">
                Your last craft of {selectedRecipe.name} didn&apos;t confirm.
                Retrying sends that same craft again, so it can only settle
                once.
              </div>
            )}

            {!selectedRecipe.craftable &&
              !unresolvedCraft &&
              selectedRecipe.blockedReason && (
                <div className="anvil-hint">{selectedRecipe.blockedReason}</div>
              )}

            {stampCostMissing > 0 && !pendingCraft && (
              <div className="anvil-hint">
                With the stamp, you need {stampCostMissing} more{' '}
                {directorStamps?.cost.name}
                {stampCostMissing > 1 ? 's' : ''}.
              </div>
            )}

            {confirmingName && !forging && (
              <div className="anvil-note" role="alert">
                Make a card of <strong>{confirmingName}</strong>? Everyone can
                see this card, and someone else can own it if you sell it or
                give it away. If your username is your real name, think about
                it first.
              </div>
            )}

            <div className="anvil-cta">
              {confirmingName && !forging && (
                <button
                  type="button"
                  className={cx(ctaBtnCls, ctaQuietCls)}
                  onClick={() => setConfirmingName('')}
                >
                  <span>Not now</span>
                </button>
              )}
              <button
                type="button"
                disabled={
                  (!craftable && !unresolvedCraft) || forging
                }
                onClick={handleForge}
                className={cx(
                  ctaBtnCls,
                  isBlackCardRecipe || nameSeal ? ctaPrimaryCls : ctaSuccessCls
                )}
              >
                <Icon icon={forging ? 'spinner' : 'hammer'} spin={forging} />
                <span>
                  {forging
                    ? isBlackCardRecipe || nameSeal
                      ? 'Forging Black AI Card...'
                      : 'Crafting...'
                    : unresolvedCraft
                      ? 'Retry last craft'
                      : nameSeal
                        ? confirmingName
                          ? 'Yes, forge it'
                          : 'Forge my name'
                        : isBlackCardRecipe
                        ? `Forge ${qualityKey.charAt(0).toUpperCase() + qualityKey.slice(1)} Black Card${activeStamp ? ` with ${activeStamp.label} Stamp` : ''}`
                        : `Craft ${selectedRecipe.name}`}
                </span>
              </button>
            </div>

            <p className="future-note">
              Materials power today&apos;s Forge recipes, can be bought or sold
              on the Auction House, and may unlock new recipes in future
              updates.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// One callout at a time: a top catalyst first, then the two common materials,
// which the same cards give together.
function getDistillTip(ingredients: ForgeIngredientDetail[]) {
  const missing = ingredients.filter((ing) => ing.missing > 0);
  const essence = missing.find((ing) => isDistilledEssenceSlug(ing.itemSlug));
  if (essence && isDistilledEssenceSlug(essence.itemSlug)) {
    const guide = DISTILLED_ESSENCE_GUIDES[essence.itemSlug];
    return { need: guide.itemName, rule: guide.shortRule };
  }
  const parchment = missing.find((ing) => ing.itemSlug === 'parchment_essence');
  const dust = missing.find((ing) => ing.itemSlug === 'ink_dust');
  const rule = describeDistillExamples(
    parchment ? 'parchment_essence' : 'ink_dust'
  );
  if ((!parchment && !dust) || !rule) return null;
  return {
    need: [parchment, dust].flatMap((ing) => ing?.name || []).join(' and '),
    rule
  };
}

const benchRootCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
`;

// The bench's own blue note, with a close button.
const refundNoticeCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 4px 4px 12px;
  border: 1px solid #bfdbfe;
  border-radius: 10px;
  background: #eff6ff;
  color: #1e40af;
  font-size: 14px;
  line-height: 1.4;
  span {
    padding: 6px 0;
  }
  button {
    flex-shrink: 0;
    width: 44px;
    height: 44px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: #1e40af;
    font-size: 22px;
    line-height: 1;
    cursor: pointer;
    &:hover {
      background: #dbeafe;
    }
    &:focus-visible {
      outline: 2px solid #2563eb;
    }
  }
`;

const ctaBtnCls = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 46px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid transparent;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease;

  &:disabled {
    background: #e2e8f0;
    border-color: #cbd5e1;
    color: #475569;
    cursor: not-allowed;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
`;

const ctaQuietCls = css`
  background: #ffffff;
  border-color: #cbd5e1;
  color: #334155;
`;

const ctaPrimaryCls = css`
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
  &:hover:not(:disabled) {
    background: #1d4ed8;
    border-color: #1d4ed8;
  }
`;

const ctaSuccessCls = css`
  background: #15803d;
  border-color: #15803d;
  color: #ffffff;
  &:hover:not(:disabled) {
    background: #166534;
    border-color: #166534;
  }
`;

const revealBannerCls = css`
  scroll-margin: 76px 0 96px;
  background: #ffffff;
  border: 2px solid #2563eb;
  border-radius: 14px;
  padding: 1.25rem;
  box-shadow: 0 2px 8px rgba(37, 99, 235, 0.12);
  color: #0f172a;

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
    letter-spacing: 0.06em;
    color: #1d4ed8;
  }
  .reveal-close {
    background: #f1f5f9;
    color: #334155;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    min-width: 36px;
    min-height: 36px;
    font-size: 1.8rem;
    cursor: pointer;
    line-height: 1;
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
    }
  }
  .reveal-card-info {
    flex: 1;
    min-width: 0;
    h4 {
      margin: 0 0 0.4rem;
      font-size: 1.6rem;
      color: #0f172a;
    }
    .reveal-word {
      margin: 0 0 0.5rem;
      font-size: 1.25rem;
      color: #475569;
    }
    .reveal-prompt {
      margin: 0 0 0.9rem;
      font-size: 1.2rem;
      font-style: italic;
      color: #334155;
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
      color: #15803d;
    }
    p {
      margin: 0;
      font-size: 1.25rem;
      color: #475569;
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
  gap: 1.25rem;
  align-items: start;
  @media (max-width: 860px) {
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
    font-size: 15px;
    font-weight: 800;
    color: #0f172a;
  }
  .sec-pill {
    font-size: 12px;
    font-weight: 700;
    color: #1d4ed8;
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    border-radius: 999px;
    padding: 2px 9px;
  }
  .sec-sub {
    font-size: 13px;
    color: #64748b;
  }
`;

const recipeGridCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
`;

const quickGridCls = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 0.65rem;
`;

const recipeCardCls = css`
  text-align: left;
  width: 100%;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 0.9rem 1rem;
  color: #0f172a;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  transition: border-color 140ms ease, box-shadow 140ms ease;

  &:hover {
    border-color: #94a3b8;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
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
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.04em;
  }
  .rc-ready {
    font-size: 11px;
    font-weight: 800;
    color: #15803d;
    background: #dcfce7;
    border-radius: 999px;
    padding: 2px 8px;
  }
  .rc-cap {
    font-size: 12px;
    font-weight: 700;
    color: #64748b;
    white-space: nowrap;
  }
  .rc-name {
    font-size: 14px;
    font-weight: 700;
    line-height: 1.3;
    margin-bottom: 6px;
    color: #0f172a;
  }
  .rc-ing-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .rc-ing-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    font-weight: 700;
    color: #475569;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 2px 6px;
    font-variant-numeric: tabular-nums;
  }
  .rc-ing-chip.ok {
    color: #15803d;
    background: #f0fdf4;
    border-color: #86efac;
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
  border-color: #2563eb;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.14);
`;

const anvilPanelCls = css`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1.05rem 1.15rem;
  color: #0f172a;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
  position: sticky;
  top: 0;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
  scroll-margin: 1.2rem 0;
  @media (max-width: 860px) {
    position: static;
  }

  .anvil-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }
  .quality-pill {
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.04em;
    padding: 3px 9px;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background: #f1f5f9;
    color: #334155;
  }
  .style-pill {
    font-size: 12px;
    font-weight: 700;
    color: #1d4ed8;
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    border-radius: 999px;
    padding: 3px 9px;
  }
  .anvil-title {
    margin: 0;
    font-size: 17px;
    font-weight: 800;
    line-height: 1.25;
    color: #0f172a;
  }
  .anvil-desc {
    margin: 0;
    font-size: 13px;
    line-height: 1.45;
    color: #475569;
  }
  .anvil-note {
    font-size: 13px;
    line-height: 1.4;
    color: #1e40af;
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    border-radius: 10px;
    padding: 8px 10px;
  }
  .slots-label {
    font-size: 12px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #64748b;
  }
  .slots-list {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
  .slot-row-wrap {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 0.45rem 0.65rem;
    flex-wrap: wrap;
  }
  .slot-row-wrap.met {
    border-color: #86efac;
    background: #f0fdf4;
  }
  .slot-row-main {
    flex: 1 1 200px;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    text-align: left;
    background: transparent;
    border: none;
    padding: 0.25rem;
    cursor: pointer;
    color: inherit;
    min-height: 44px;
    &:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 2px;
      border-radius: 8px;
    }
  }
  .slot-ah-btn {
    flex-shrink: 0;
    min-height: 44px;
    padding: 0 12px;
    border-radius: 8px;
    border: 1px solid #2563eb;
    background: #ffffff;
    color: #2563eb;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
    &:hover {
      background: #eff6ff;
    }
    &:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 2px;
    }
  }
  .slot-ah-btn.quiet {
    border-color: #cbd5e1;
    color: #475569;
    &:hover {
      background: #f1f5f9;
    }
  }
  .slot-icon-box {
    width: 38px;
    height: 38px;
    border-radius: 8px;
    border: 1px solid;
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
    gap: 2px;
  }
  .slot-name {
    font-size: 14px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }
  .slot-hint {
    font-size: 12px;
    line-height: 1.35;
    color: #64748b;
    &::first-letter {
      text-transform: uppercase;
    }
  }
  .slot-locked {
    font-size: 12px;
    color: #7e22ce;
    font-weight: 600;
  }
  .distill-callout {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    background: #faf5ff;
    border: 1px solid #d8b4fe;
    border-radius: 10px;
    padding: 10px 12px;
    font-size: 13px;
    line-height: 1.45;
    color: #581c87;
  }
  .distill-link-btn {
    border: 1px solid #a855f7;
    background: #ffffff;
    color: #7e22ce;
    font-size: 13px;
    font-weight: 700;
    border-radius: 8px;
    min-height: 44px;
    padding: 0 12px;
    cursor: pointer;
    white-space: nowrap;
    &:hover {
      background: #f3e8ff;
    }
  }
  .slot-count {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 14px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .count-ok {
    color: #15803d;
  }
  .count-miss {
    color: #b91c1c;
  }
  .word-picker-box {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    label {
      font-size: 13px;
      font-weight: 700;
      color: #334155;
    }
    select {
      width: 100%;
      min-height: 44px;
      background: #ffffff;
      color: #0f172a;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 0.55rem 0.85rem;
      font-size: 14px;
      line-height: 1.3;
      @media (max-width: 767px) {
        font-size: 16px;
      }
      &:focus-visible {
        outline: 2px solid #2563eb;
        outline-offset: 2px;
      }
    }
  }
  .anvil-error {
    color: #991b1b;
    background: #fef2f2;
    border: 1px solid #fca5a5;
    border-radius: 10px;
    padding: 0.75rem 0.9rem;
    font-size: 1.25rem;
    font-weight: 600;
  }
  .anvil-hint {
    font-size: 13px;
    color: #64748b;
  }
  .anvil-cta {
    margin-top: 2px;
    display: flex;
    gap: 8px;
  }
  .future-note {
    margin: 0;
    font-size: 13px;
    line-height: 1.45;
    color: #64748b;
  }
`;
