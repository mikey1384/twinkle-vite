import { trackEvent } from '~/helpers/analytics';
import {
  buildDistillRitual,
  clearAICardDistillInFlight,
  markAICardDistillInFlight,
  queueCanonicalAICardBurnTransition
} from './aiCardBurnTransition';
import {
  DISTILL_YIELD_VERSION,
  getSettledDistillItems,
  withCurrentHoldings
} from './aiCardDistillation';
import { claimDistillRequest, resolveDistillRequest } from './pendingGrantRequests';
import { publishSatchelSnapshot } from './satchelSnapshot';

type UpdateAICard = (args: {
  cardId: number;
  newState: Record<string, unknown>;
}) => void;

// One distill request for (member, card). The first send mints the request
// ID; any later send (the owner's retry, or the retired card's reconcile
// after a socket arrived first) reuses it while the outcome is unknown, so
// the server settles at most once and a replay returns the original grant
// with a current Satchel snapshot. Only the owner's confirmed v2 preview
// reaches this function.
export async function runDistillGrant({
  userId,
  cardId,
  distillAICard,
  onUpdateAICard
}: {
  userId: number;
  cardId: number;
  distillAICard: (args: {
    cardId: number;
    clientRequestId: string;
    yieldVersion: number;
  }) => Promise<any>;
  onUpdateAICard: UpdateAICard;
}) {
  const pending = claimDistillRequest({ userId, cardId });
  markAICardDistillInFlight(cardId);
  try {
    const data = await distillAICard({
      cardId,
      clientRequestId: pending.clientRequestId,
      yieldVersion: DISTILL_YIELD_VERSION
    });
    resolveDistillRequest({ userId, cardId });
    if (data?.card) {
      if (!data.duplicate) {
        trackEvent('ai_card_action', { action: 'distill' });
      }
      queueCanonicalAICardBurnTransition({
        cardId,
        card: data.card,
        onUpdateAICard,
        ritual: buildDistillRitual(
          withCurrentHoldings(getSettledDistillItems(data.yield), data.satchel),
          'grant'
        )
      });
      publishSatchelSnapshot(data.satchel);
    }
    return data;
  } catch (error) {
    resolveDistillRequest({ userId, cardId, error: error ?? null });
    throw error;
  } finally {
    clearAICardDistillInFlight(cardId);
  }
}
