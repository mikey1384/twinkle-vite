import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { Color } from '~/constants/css';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import {
  getSatchelIconUri,
  getSatchelRarityLightMeta
} from '~/components/Satchel/itemArt';
import {
  distillMaterialLabel,
  getSettledDistillItems,
  type DistillCreditedMaterial
} from '~/helpers/aiCardDistillation';
import {
  isDistillGrantRitual,
  type AICardTransitionRitual
} from '~/helpers/aiCardBurnTransition';
import { runDistillGrant } from '~/helpers/aiCardDistillGrant';
import {
  getPendingDistillRequest,
  getPendingGrantsVersion,
  subscribePendingGrants
} from '~/helpers/pendingGrantRequests';

function ritualItems(
  ritual?: AICardTransitionRitual | null
): DistillCreditedMaterial[] {
  if (ritual?.kind !== 'distill') return [];
  const items = getSettledDistillItems(
    ritual.items?.length
      ? { items: ritual.items }
      : {
          itemSlug: ritual.essenceSlug,
          itemName: ritual.essenceName,
          iconKey: ritual.iconKey,
          quantity: ritual.quantity
        }
  );
  // getSettledDistillItems keeps newBalance; carry the snapshot holding too
  const heldBySlug = new Map(
    (ritual.items || []).map((item) => [item.itemSlug, item.heldNow])
  );
  return items.map((item) => {
    const heldNow = heldBySlug.get(item.itemSlug);
    return typeof heldNow === 'number' ? { ...item, heldNow } : item;
  });
}

// The retired card's menu column.
// - This member's settled HTTP grant ('grant' ritual): a personal receipt,
//   "Distilled into your Satchel", with current holdings from the returned
//   Satchel snapshot (or, without one, the balance right after the grant,
//   labelled as such: a replay's newBalance is historical).
// - A socket retirement (any viewer, 'presentation' ritual): what the card
//   became, never "your Satchel" and never a balance.
// - Nothing settled in this tab: the plain line.
export default function DistilledYieldReveal({
  ritual,
  reconcileState = 'idle',
  onRetryReconcile
}: {
  ritual?: AICardTransitionRitual | null;
  reconcileState?: 'idle' | 'confirming' | 'failed';
  onRetryReconcile?: () => void;
}) {
  const items = ritualItems(ritual);
  const isReceipt = isDistillGrantRitual(ritual) && items.length > 0;
  const reconcileNotice =
    reconcileState === 'confirming' ? (
      <div className="reveal-reconcile" role="status">
        Confirming your materials…
      </div>
    ) : reconcileState === 'failed' ? (
      <div className="reveal-reconcile" role="alert">
        <span>Couldn’t confirm your materials yet.</span>
        {onRetryReconcile ? (
          <Button variant="outline" size="sm" onClick={onRetryReconcile}>
            Retry
          </Button>
        ) : null}
      </div>
    ) : null;

  if (!items.length) {
    return reconcileNotice ? (
      <div className={revealCls}>
        <div className="reveal-title">This card was distilled</div>
        {reconcileNotice}
      </div>
    ) : (
      <div className={plainCls}>This card was distilled</div>
    );
  }

  return (
    <div
      className={revealCls}
      role="status"
      aria-live="polite"
      data-distill-reveal={isReceipt ? 'receipt' : 'presentation'}
    >
      <div className="reveal-title">
        {isReceipt ? 'Distilled into your Satchel' : 'This card was distilled into'}
      </div>
      <ul className="reveal-list">
        {items.map((item) => {
          const meta = getSatchelRarityLightMeta(item.rarity);
          return (
            <li key={item.itemSlug} data-item={item.itemSlug}>
              <span
                className="reveal-icon"
                style={{ borderColor: meta.border, background: meta.bg }}
              >
                <img src={getSatchelIconUri(item.iconKey)} alt="" />
              </span>
              <span className="reveal-name">+{distillMaterialLabel(item)}</span>
              {!isReceipt ? null : typeof item.heldNow === 'number' ? (
                <span className="reveal-balance">
                  {item.heldNow.toLocaleString('en-US')} held
                </span>
              ) : typeof item.newBalance === 'number' ? (
                <span className="reveal-balance">
                  {item.newBalance.toLocaleString('en-US')} after this grant
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
      {reconcileNotice}
      <div className="reveal-note">0 Coins · 0 XP</div>
    </div>
  );
}

// The reveal plus the owner's reconcile. If this member's distill request is
// unresolved (the response was lost) when the burn_ai_card socket retires
// the card, the owner menu is gone but the request ID is still in the
// pending-grant store: replay it once automatically, and offer Retry if that
// also fails. The replay returns the original grant and a current Satchel
// snapshot, which turn the presentation into this member's receipt.
export function DistilledCardPanel({
  cardId,
  ritual
}: {
  cardId: number;
  ritual?: AICardTransitionRitual | null;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const distillAICard = useAppContext((v) => v.requestHelpers.distillAICard);
  const onUpdateAICard = useChatContext((v) => v.actions.onUpdateAICard);
  useSyncExternalStore(
    subscribePendingGrants,
    getPendingGrantsVersion,
    getPendingGrantsVersion
  );
  const pending = getPendingDistillRequest({ userId, cardId });
  const [reconcileState, setReconcileState] = useState<
    'idle' | 'confirming' | 'failed'
  >('idle');
  const hasReceipt = isDistillGrantRitual(ritual);
  // 'sending' means the original POST is still in flight; let it land.
  const needsReconcile =
    !!userId && pending?.status === 'unresolved' && !hasReceipt;

  useEffect(() => {
    if (needsReconcile && reconcileState === 'idle') void reconcile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsReconcile, reconcileState]);

  return (
    <DistilledYieldReveal
      ritual={ritual}
      reconcileState={
        hasReceipt || !pending ? 'idle' : reconcileState
      }
      onRetryReconcile={() => void reconcile()}
    />
  );

  async function reconcile() {
    setReconcileState('confirming');
    try {
      await runDistillGrant({ userId, cardId, distillAICard, onUpdateAICard });
      setReconcileState('idle');
    } catch (error) {
      console.error(error);
      setReconcileState('failed');
    }
  }
}

const plainCls = css`
  font-weight: bold;
  color: ${Color.darkerGray()};
`;

const revealCls = css`
  width: 100%;
  max-width: 30rem;
  min-width: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding: 1.1rem 1.2rem;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 10px;
  background: var(--tw-well, #f8fafc);
  .reveal-title {
    font-size: 1.4rem;
    font-weight: 800;
    color: ${Color.black()};
  }
  .reveal-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }
  li {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    min-width: 0;
  }
  .reveal-icon {
    flex-shrink: 0;
    width: 3rem;
    height: 3rem;
    border: 1px solid;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .reveal-icon img {
    width: 2.1rem;
    height: 2.1rem;
    image-rendering: pixelated;
  }
  .reveal-name {
    flex: 1 1 auto;
    min-width: 0;
    font-size: 1.35rem;
    font-weight: 800;
    color: ${Color.black()};
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .reveal-balance {
    flex-shrink: 0;
    font-size: 1.15rem;
    font-weight: 600;
    color: ${Color.darkGray()};
    font-variant-numeric: tabular-nums;
  }
  .reveal-reconcile {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.6rem;
    font-size: 1.15rem;
    font-weight: 600;
    color: ${Color.darkGray()};
  }
  .reveal-note {
    font-size: 1.15rem;
    font-weight: 600;
    color: ${Color.darkGray()};
  }
`;
