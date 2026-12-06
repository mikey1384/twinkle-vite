import type { Card } from '~/types';
import {
  getConfirmedAICardBurnState,
  normalizeAICardId
} from './aiCardCanonicalUpdates';
import { getAICardDistillationYield } from './aiCardDistillation';

const AI_CARD_BURN_ANIMATION_MS = 2000;
const AI_CARD_DISTILL_ANIMATION_MS = 2400;
const DISTILL_SOCKET_DEFER_MS = 350;

export type AICardTransitionRitual = NonNullable<Card['burnRitual']>;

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

function deriveDistillRitualFromCard(
  card: Card
): AICardTransitionRitual | undefined {
  if (!Boolean(Number(card.isDistilled))) return undefined;
  const yieldSpec = getAICardDistillationYield({
    level: Number(card.level),
    quality: String(card.quality || '')
  });
  return {
    kind: 'distill',
    essenceSlug: yieldSpec?.itemSlug || 'elite_prism',
    essenceName: yieldSpec?.itemName || 'Satchel Essence',
    quantity: yieldSpec?.quantity || 1,
    iconKey: yieldSpec?.iconKey || 'elite_prism'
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
    // Only upgrade pendingTransition.ritual when absent, upgrading non-distill -> distill,
    // or when an authoritative explicit HTTP distill ritual replaces a client-derived
    // socket distill ritual. Never let a trailing socket fallback clobber HTTP yield.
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
