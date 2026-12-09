import type { Card } from '~/types';
import {
  getConfirmedAICardBurnState,
  normalizeAICardId
} from './aiCardCanonicalUpdates';
import {
  getAICardDistillationYield,
  type DistillCreditedMaterial,
  type DistillMaterialSlug
} from './aiCardDistillation';

export const AI_CARD_BURN_ANIMATION_MS = 2000;
export const AI_CARD_DISTILL_ANIMATION_MS = 2200;
const DISTILL_SOCKET_DEFER_MS = 450;

export type AICardTransitionRitual =
  | {
      kind: 'burn';
      xpAwarded: number | string;
    }
  | {
      kind: 'distill';
      // The highest-tier material (yield.items[0]); kept for older readers.
      essenceSlug: DistillMaterialSlug;
      essenceName: string;
      quantity: number;
      iconKey: DistillMaterialSlug;
      // Every credited material, highest tier first (API 2.7.66).
      items?: DistillCreditedMaterial[];
      // 'grant': this member's settled HTTP receipt (personal copy allowed).
      // 'presentation': derived from a burn_ai_card socket card, as any
      // viewer sees it; never a receipt. Missing reads as presentation.
      source?: 'grant' | 'presentation';
    };

type UpdateAICard = (args: {
  cardId: number;
  newState: Record<string, unknown>;
}) => void;

interface PendingBurnTransition {
  confirmedBurnCard: Card;
  onUpdateAICard: UpdateAICard;
  ritual?: AICardTransitionRitual;
  isExplicitRitual?: boolean;
  timerId?: ReturnType<typeof setTimeout>;
}

interface DeferredSocketBurn {
  confirmedBurnCard: Card;
  onUpdateAICard: UpdateAICard;
  timerId: ReturnType<typeof setTimeout>;
}

// The successful HTTP response and socket broadcast normally arrive together.
// Keep one animation boundary per card and let either path replace its
// confirmed payload without restarting the transition.
const pendingBurnTransitions = new Map<number, PendingBurnTransition>();
const distillInFlightCounts = new Map<number, number>();
const deferredSocketBurns = new Map<number, DeferredSocketBurn>();
// Cards whose retirement animation already finished in this tab. A receipt
// that lands afterwards (a late response or a same-ID replay) only swaps the
// settled ritual; it never replays the animation.
const finishedTransitions = new Set<number>();
const FINISHED_TRANSITION_LIMIT = 200;

export function isDistillGrantRitual(
  ritual: AICardTransitionRitual | null | undefined
) {
  return ritual?.kind === 'distill' && ritual.source === 'grant';
}

function deriveDistillRitualFromCard(
  card: Card
): AICardTransitionRitual | undefined {
  if (!Boolean(Number(card.isDistilled))) return undefined;
  const yieldSpec = getAICardDistillationYield({
    level: Number(card.level),
    quality: String(card.quality || '')
  });
  return buildDistillRitual(yieldSpec?.items || [], 'presentation');
}

// One ritual shape for the owner's settled grant and a spectator's socket
// presentation: the lead material on top, every material in `items`.
export function buildDistillRitual(
  items: DistillCreditedMaterial[],
  source: 'grant' | 'presentation'
): AICardTransitionRitual {
  const lead = items[0];
  return {
    source,
    kind: 'distill',
    essenceSlug: lead?.itemSlug || 'elite_prism',
    essenceName: lead?.itemName || 'Satchel Essence',
    quantity: lead?.quantity || 1,
    iconKey: lead?.iconKey || lead?.itemSlug || 'elite_prism',
    items
  };
}

export function markAICardDistillInFlight(cardId: number) {
  const normalized = normalizeAICardId(cardId);
  if (!normalized) return;
  distillInFlightCounts.set(
    normalized,
    (distillInFlightCounts.get(normalized) || 0) + 1
  );
}

export function clearAICardDistillInFlight(cardId: number) {
  const normalized = normalizeAICardId(cardId);
  if (!normalized) return;
  const current = distillInFlightCounts.get(normalized) || 0;
  if (current <= 1) {
    distillInFlightCounts.delete(normalized);
  } else {
    distillInFlightCounts.set(normalized, current - 1);
  }
}

export function queueCanonicalAICardBurnTransition({
  cardId,
  card,
  onUpdateAICard,
  ritual
}: {
  cardId: number;
  card?: Card | null;
  onUpdateAICard: UpdateAICard;
  ritual?: AICardTransitionRitual;
}) {
  if (
    !card ||
    normalizeAICardId(card.id) !== cardId ||
    Number(card.isBurned) !== 1
  ) {
    return false;
  }

  // If the server's burn_ai_card socket broadcast arrives a few milliseconds
  // before the HTTP POST /distill response carrying the canonical yield, hold
  // briefly so HTTP can supply exact yield; if the timer fires (or on any
  // other viewer's tab), derive the Distill ritual directly from card.isDistilled.
  if (!ritual && (distillInFlightCounts.get(cardId) || 0) > 0) {
    const existingDeferred = deferredSocketBurns.get(cardId);
    if (existingDeferred) {
      existingDeferred.confirmedBurnCard = card;
      existingDeferred.onUpdateAICard = onUpdateAICard;
      return true;
    }
    const timerId = setTimeout(() => {
      const deferred = deferredSocketBurns.get(cardId);
      if (!deferred) return;
      deferredSocketBurns.delete(cardId);
      startCanonicalTransition({
        cardId,
        card: deferred.confirmedBurnCard,
        onUpdateAICard: deferred.onUpdateAICard,
        ritual: deriveDistillRitualFromCard(deferred.confirmedBurnCard)
      });
    }, DISTILL_SOCKET_DEFER_MS);
    deferredSocketBurns.set(cardId, {
      confirmedBurnCard: card,
      onUpdateAICard,
      timerId
    });
    return true;
  }

  const deferred = deferredSocketBurns.get(cardId);
  if (deferred) {
    clearTimeout(deferred.timerId);
    deferredSocketBurns.delete(cardId);
  }

  if (ritual && finishedTransitions.has(cardId) && !pendingBurnTransitions.has(cardId)) {
    onUpdateAICard({
      cardId,
      newState: {
        ...getConfirmedAICardBurnState(card),
        isBurning: false,
        burnRitual: null,
        lastRitualResult: ritual
      }
    });
    return true;
  }

  const isExplicitRitual = Boolean(ritual);
  const effectiveRitual = ritual || deriveDistillRitualFromCard(card);
  return startCanonicalTransition({
    cardId,
    card,
    onUpdateAICard,
    ritual: effectiveRitual,
    isExplicitRitual
  });
}

function startCanonicalTransition({
  cardId,
  card,
  onUpdateAICard,
  ritual,
  isExplicitRitual = false
}: {
  cardId: number;
  card: Card;
  onUpdateAICard: UpdateAICard;
  ritual?: AICardTransitionRitual;
  isExplicitRitual?: boolean;
}) {
  const pendingTransition = pendingBurnTransitions.get(cardId);
  if (pendingTransition) {
    pendingTransition.confirmedBurnCard = card;
    pendingTransition.onUpdateAICard = onUpdateAICard;
    const shouldReplaceRitual =
      Boolean(ritual) &&
      (!pendingTransition.ritual ||
        (ritual!.kind === 'distill' &&
          pendingTransition.ritual.kind !== 'distill') ||
        (isExplicitRitual && !pendingTransition.isExplicitRitual));
    if (shouldReplaceRitual && ritual) {
      const upgradingToDistill =
        ritual.kind === 'distill' &&
        pendingTransition.ritual?.kind !== 'distill';
      pendingTransition.ritual = ritual;
      pendingTransition.isExplicitRitual = isExplicitRitual;
      onUpdateAICard({ cardId, newState: { burnRitual: ritual } });
      if (upgradingToDistill) {
        if (pendingTransition.timerId) {
          clearTimeout(pendingTransition.timerId);
        }
        pendingTransition.timerId = setTimeout(() => {
          finishCanonicalAICardBurnTransition(cardId);
        }, AI_CARD_DISTILL_ANIMATION_MS);
      }
    }
    return true;
  }

  const durationMs =
    ritual?.kind === 'distill'
      ? AI_CARD_DISTILL_ANIMATION_MS
      : AI_CARD_BURN_ANIMATION_MS;

  const entry: PendingBurnTransition = {
    confirmedBurnCard: card,
    onUpdateAICard,
    ritual,
    isExplicitRitual
  };
  pendingBurnTransitions.set(cardId, entry);

  onUpdateAICard({
    cardId,
    newState: ritual
      ? { isBurning: true, burnRitual: ritual }
      : { isBurning: true }
  });

  entry.timerId = setTimeout(() => {
    finishCanonicalAICardBurnTransition(cardId);
  }, durationMs);

  return true;
}

function finishCanonicalAICardBurnTransition(cardId: number) {
  const pendingTransition = pendingBurnTransitions.get(cardId);
  if (!pendingTransition) return;
  pendingBurnTransitions.delete(cardId);
  finishedTransitions.add(cardId);
  if (finishedTransitions.size > FINISHED_TRANSITION_LIMIT) {
    const oldest = finishedTransitions.values().next().value;
    if (oldest !== undefined) finishedTransitions.delete(oldest);
  }

  // Burn responses disclose mystery fields, but they do not own image,
  // listing, or ownership state. Applying only burn-owned confirmed fields
  // makes this transition commute with a reveal or marketplace event that
  // finishes while the animation is running.
  const completionState: Record<string, unknown> = {
    ...getConfirmedAICardBurnState(pendingTransition.confirmedBurnCard),
    isBurning: false
  };
  if (pendingTransition.ritual) {
    completionState.burnRitual = null;
    completionState.lastRitualResult = pendingTransition.ritual;
  }
  pendingTransition.onUpdateAICard({
    cardId,
    newState: completionState
  });
}
