import React, { useMemo, useRef, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import { Color, mobileMaxWidth } from '~/constants/css';
import { cardLevelHash, qualityProps } from '~/constants/defaultValues';
import { css } from '@emotion/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { getAICardDistillationYield } from '~/helpers/aiCardDistillation';
import {
  getSatchelIconUri,
  getSatchelRarityMeta
} from '~/components/Satchel/itemArt';
import { useKeyContext } from '~/contexts';
import {
  craftedAssetPlace,
  type CardCraftBadge
} from '../../CraftedBadge';

function makeDistillRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `distill-${crypto.randomUUID().slice(0, 16)}`;
  }
  return `distill-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const burnPrice: Record<number, number> = {
  1: 500,
  2: 625,
  3: 750,
  4: 825,
  5: 1000,
  6: 1000
};

export default function Menu({
  burnXP,
  cardIsBurning = false,
  cardLevel,
  cardQuality,
  craftBadge,
  onBurnConfirm,
  onDistillConfirm,
  onSetSellModalShown,
  twinkleCoins,
  xpNumberColor
}: {
  burnXP: number | string;
  cardIsBurning?: boolean;
  cardLevel: number;
  cardQuality: string;
  craftBadge: CardCraftBadge | null;
  onBurnConfirm: () => Promise<void> | void;
  onDistillConfirm: (clientRequestId: string) => Promise<any>;
  onSetSellModalShown: (v: boolean) => void;
  twinkleCoins: number;
  xpNumberColor: string;
}) {
  const [isBurning, setIsBurning] = useState(false);
  const [isDistilling, setIsDistilling] = useState(false);
  const [confirmModalShown, setConfirmModalShown] = useState(false);
  const [distillModalShown, setDistillModalShown] = useState(false);
  const [distillError, setDistillError] = useState('');
  const distillReqIdRef = useRef<string>('');
  const actionsLocked = isBurning || isDistilling || cardIsBurning;
  const banned = useKeyContext((v) => v.myState.banned);
  const appliedBurnPrice = useMemo(() => burnPrice[cardLevel], [cardLevel]);
  const hasEnoughTwinkleCoins = twinkleCoins >= appliedBurnPrice;
  const distillYield = useMemo(
    () =>
      getAICardDistillationYield({
        level: cardLevel,
        quality: cardQuality
      }),
    [cardLevel, cardQuality]
  );
  const distillRarityMeta = distillYield
    ? getSatchelRarityMeta(distillYield.rarity)
    : null;

  return (
    <ErrorBoundary componentPath="components/Modals/AICardModal/UnlistedMenu/OwnerMenu/Menu">
      <div
        className={css`
          display: flex;
          align-items: center;
          justify-content: center;
          flex-direction: column;
        `}
      >
        <p
          className={css`
            margin-bottom: 2rem;
            @media (max-width: ${mobileMaxWidth}) {
              margin-bottom: 1rem;
            }
          `}
        >
          {`List this card on the market so others can buy it.`}
        </p>
        <Button
          onClick={() => onSetSellModalShown(true)}
          color="oceanBlue"
          variant="solid"
          disabled={actionsLocked || !!banned?.aiCards}
        >
          <Icon icon="shopping-cart" />
          <span style={{ marginLeft: '0.7rem' }}>List for sale</span>
        </Button>
      </div>
      <div
        style={{
          marginTop: '3rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column'
        }}
      >
        <p
          className={css`
            margin-bottom: 2rem;
            @media (max-width: ${mobileMaxWidth}) {
              margin-bottom: 1rem;
            }
          `}
        >
          Burn this card and earn{' '}
          <b style={{ color: Color[xpNumberColor]() }}>
            {addCommasToNumber(burnXP)}
          </b>{' '}
          <b style={{ color: Color.gold() }}>XP</b>. The more valuable the{' '}
          <b style={{ color: Color[cardLevelHash[cardLevel]?.color || 'logoBlue']() }}>
            color
          </b>{' '}
          and the higher the{' '}
          {cardQuality === 'common' ? (
            'quality'
          ) : (
            <b style={{ color: qualityProps[cardQuality]?.color || Color.darkGray() }}>quality</b>
          )}{' '}
          of a card, the more <b style={{ color: Color.gold() }}>XP</b> you earn
          by burning it. This action is irreversible, so use it wisely.
        </p>
        <Button
          onClick={() => setConfirmModalShown(true)}
          color="redOrange"
          disabled={
            !hasEnoughTwinkleCoins ||
            actionsLocked ||
            !!banned?.aiCards
          }
          variant="solid"
        >
          <Icon icon="fire" />
          <div style={{ marginLeft: '0.7rem' }}>
            <span>Burn</span>
            <span style={{ marginLeft: '0.7rem' }}>
              (
              <Icon
                style={{ fontWeight: 'bold', marginRight: '0.2rem' }}
                icon="coins"
              />
              {addCommasToNumber(appliedBurnPrice)})
            </span>
          </div>
        </Button>
      </div>
      {distillYield && distillRarityMeta && (
        <div
          style={{
            marginTop: '3rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
            width: '100%'
          }}
        >
          <p
            className={css`
              margin-bottom: 1.5rem;
              text-align: center;
              @media (max-width: ${mobileMaxWidth}) {
                margin-bottom: 1rem;
              }
            `}
          >
            <b>Permanently uses up this card</b> to distill{' '}
            <b
              style={{
                color: Color[cardLevelHash[cardLevel]?.color || 'logoBlue']()
              }}
            >
              {distillYield.colorLabel}
            </b>{' '}
            <b
              style={{
                color: qualityProps[cardQuality]?.color || Color.darkGray()
              }}
            >
              {distillYield.qualityLabel}
            </b>{' '}
            into{' '}
            <b>
              +{distillYield.quantity} {distillYield.itemName}
            </b>{' '}
            for the Satchel Forge (0 Coins, no Burn XP).
          </p>
          <Button
            onClick={() => {
              distillReqIdRef.current = makeDistillRequestId();
              setDistillError('');
              setDistillModalShown(true);
            }}
            color="purple"
            disabled={actionsLocked || !!banned?.aiCards}
            variant="solid"
          >
            <img
              src={getSatchelIconUri(distillYield.iconKey)}
              alt=""
              style={{
                width: '1.8rem',
                height: '1.8rem',
                imageRendering: 'pixelated'
              }}
            />
            <span style={{ marginLeft: '0.7rem' }}>
              Distill (+{distillYield.quantity} {distillYield.itemName})
            </span>
          </Button>
        </div>
      )}
      {confirmModalShown && (
        <ConfirmModal
          modalOverModal
          disabled={actionsLocked}
          onHide={() => {
            if (!actionsLocked) {
              setConfirmModalShown(false);
            }
          }}
          title="Burn this card"
          descriptionFontSize="1.6rem"
          description={
            <span>
              Are you sure you want to burn this card? Once you do, it will be{' '}
              <b>permanently</b> destroyed and you {`won't`} be able to sell it
              or use it for future AI Card related features. This action is
              irreversible, so make sure this is what you really want to do
              before proceeding
              {craftBadge ? (
                <span className={craftedBurnWarningClass}>
                  Burning also removes <b>{craftBadge.name}</b> from{' '}
                  <b>{craftedAssetPlace(craftBadge)}</b> for good.
                </span>
              ) : null}
            </span>
          }
          onConfirm={handleBurn}
        />
      )}
      {distillModalShown && distillYield && distillRarityMeta && (
        <ConfirmModal
          modalOverModal
          onHide={() => {
            if (!isDistilling) {
              setDistillError('');
              setDistillModalShown(false);
            }
          }}
          title="Distill card for Satchel Forge"
          confirmButtonLabel="Distill"
          confirmButtonColor="purple"
          disabled={actionsLocked}
          descriptionFontSize="1.5rem"
          description={
            <div className={distillConfirmWrapCls}>
              <div className={distillCardBadgeRowCls}>
                <span className="distill-card-pill">
                  <span
                    style={{
                      color:
                        Color[cardLevelHash[cardLevel]?.color || 'logoBlue']()
                    }}
                  >
                    {distillYield.colorLabel}
                  </span>
                  {' · '}
                  <span
                    style={{
                      color: distillRarityMeta.color
                    }}
                  >
                    {distillYield.qualityLabel}
                  </span>{' '}
                  AI Card
                </span>
                <span className="distill-arrow" aria-hidden="true">
                  →
                </span>
                <span
                  className="distill-yield-pill"
                  style={{
                    borderColor: distillRarityMeta.border,
                    background: '#19132e',
                    color: distillRarityMeta.color
                  }}
                >
                  <img
                    src={getSatchelIconUri(distillYield.iconKey)}
                    alt=""
                    className="distill-yield-icon"
                  />
                  +{distillYield.quantity} {distillYield.itemName}
                </span>
                <span className="distill-permanent-chip">
                  Permanently uses up this card
                </span>
              </div>
              <p className="distill-warn-text">
                <b>Permanently uses up this card:</b> it will disappear from
                your collection forever and crystallize into{' '}
                <b>
                  +{distillYield.quantity} {distillYield.itemName}
                </b>{' '}
                in your Twinkle Satchel (tradable Forge catalyst).
              </p>
              <div className="distill-no-xp-box">
                <Icon
                  icon="triangle-exclamation"
                  style={{
                    color: Color.orange(),
                    fontSize: '1.6rem',
                    marginTop: '0.15rem',
                    flexShrink: 0
                  }}
                />
                <span>
                  <b>No Burn XP is awarded.</b> You cannot burn this card for XP
                  after distilling it.
                </span>
              </div>
              {craftBadge ? (
                <span className={craftedBurnWarningClass}>
                  Distilling also removes <b>{craftBadge.name}</b> from{' '}
                  <b>{craftedAssetPlace(craftBadge)}</b> for good.
                </span>
              ) : null}
              {distillError ? (
                <div className={distillErrorBoxCls} role="alert">
                  {distillError}
                </div>
              ) : null}
            </div>
          }
          onConfirm={handleDistill}
        />
      )}
    </ErrorBoundary>
  );

  async function handleBurn() {
    if (actionsLocked) return;
    setIsBurning(true);
    try {
      await onBurnConfirm();
      setConfirmModalShown(false);
    } catch (_error) {
      setIsBurning(false);
    }
  }

  async function handleDistill() {
    if (actionsLocked) return;
    setIsDistilling(true);
    setDistillError('');
    try {
      const reqId = distillReqIdRef.current || makeDistillRequestId();
      distillReqIdRef.current = reqId;
      const result = await onDistillConfirm(reqId);
      setDistillModalShown(false);
      // Keep owner buttons disabled during the 2-second burn animation when canonical
      // burn transition succeeds (matching handleBurn); only re-enable if no card returned.
      if (!result?.card) {
        setIsDistilling(false);
      }
    } catch (error: any) {
      setDistillError(
        error?.response?.data?.error ||
          error?.message ||
          'Could not distill this card right now. Please try again.'
      );
      setIsDistilling(false);
    }
  }
}

const distillConfirmWrapCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  .distill-warn-text {
    margin: 0;
    line-height: 1.5;
  }
  .distill-no-xp-box {
    display: flex;
    align-items: flex-start;
    gap: 0.7rem;
    padding: 0.85rem 1rem;
    border-radius: 8px;
    background: ${Color.gold(0.12)};
    border: 1px solid ${Color.gold(0.45)};
    color: ${Color.darkerGray()};
    font-size: 1.35rem;
    line-height: 1.45;
  }
`;

const distillCardBadgeRowCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.7rem;
  padding: 0.9rem;
  border-radius: 10px;
  background: ${Color.wellGray()};
  border: 1px solid ${Color.borderGray()};
  .distill-card-pill {
    font-size: 1.3rem;
    font-weight: 800;
    padding: 0.4rem 0.85rem;
    border-radius: 999px;
    background: #19132e;
    border: 1.5px solid #3c3061;
    color: #f4f1ff;
  }
  .distill-arrow {
    font-size: 1.6rem;
    font-weight: 800;
    color: ${Color.gray()};
  }
  .distill-yield-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1.35rem;
    font-weight: 800;
    padding: 0.4rem 0.85rem;
    border-radius: 999px;
    border: 1.5px solid;
  }
  .distill-yield-icon {
    width: 20px;
    height: 20px;
    image-rendering: pixelated;
  }
  .distill-permanent-chip {
    display: inline-flex;
    align-items: center;
    padding: 0.35rem 0.8rem;
    border-radius: 999px;
    background: ${Color.rose(0.12)};
    border: 1.5px solid ${Color.rose(0.55)};
    color: ${Color.rose()};
    font-size: 1.25rem;
    font-weight: 800;
  }
`;

const distillErrorBoxCls = css`
  padding: 0.8rem 1rem;
  border-radius: 8px;
  background: ${Color.rose(0.1)};
  border: 1px solid ${Color.rose(0.45)};
  color: ${Color.rose()};
  font-size: 1.35rem;
  font-weight: 700;
`;

const craftedBurnWarningClass = css`
  display: block;
  margin-top: 1.2rem;
  padding: 0.8rem 1rem;
  border-radius: 6px;
  background: ${Color.rose(0.08)};
  color: ${Color.rose()};
  font-weight: bold;
`;
