import React, { useMemo, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import { Color } from '~/constants/css';
import { cardLevelHash, qualityProps } from '~/constants/defaultValues';
import { css } from '@emotion/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import {
  distillMaterialLabel,
  formatDistillItems,
  normalizeDistillationPreview
} from '~/helpers/aiCardDistillation';
import {
  getSatchelIconUri,
  getSatchelRarityLightMeta
} from '~/components/Satchel/itemArt';
import { useKeyContext } from '~/contexts';
import {
  craftedAssetPlace,
  type CardCraftBadge
} from '../../CraftedBadge';

// Server codes (API 2.7.66) → member copy, whether to re-read the card, and
// whether the confirmed quantities expired (new confirmation, new request ID).
export function describeDistillError(error: any): {
  message: string;
  refresh: boolean;
  newConfirmation: boolean;
} {
  const code = String(error?.code || '');
  const serverMessage =
    (typeof error?.message === 'string' && error.message) ||
    error?.response?.data?.error ||
    '';
  switch (code) {
    case 'DISTILL_YIELD_CHANGED':
      return {
        message:
          'This card’s materials were updated. Check the new amounts above, then confirm again.',
        refresh: true,
        newConfirmation: true
      };
    case 'CARD_LISTED_FOR_SALE':
      return {
        message: 'Take this card off the market before distilling it.',
        refresh: true,
        newConfirmation: false
      };
    case 'CARD_IN_ACTIVE_TRADE':
      return {
        message:
          'This card is part of an open trade. Cancel or finish the trade first.',
        refresh: false,
        newConfirmation: false
      };
    case 'CARD_UNREVEALED':
      return {
        message: 'Reveal this card before distilling it.',
        refresh: true,
        newConfirmation: false
      };
    case 'CARD_IMAGE_GENERATING':
      return {
        message: 'Wait for this card’s image to finish, then try again.',
        refresh: true,
        newConfirmation: false
      };
    case 'CARD_ALREADY_BURNED':
    case 'CARD_ALREADY_DISTILLED':
    case 'DISTILL_STATE_CHANGED':
    case 'CARD_NOT_FOUND':
    case 'CARD_UNAVAILABLE':
    case 'CARD_NOT_DISTILLABLE':
      return {
        message:
          serverMessage || 'This card can’t be distilled anymore.',
        refresh: true,
        newConfirmation: true
      };
    default:
      return {
        message:
          serverMessage ||
          'Could not distill this card right now. Please try again.',
        refresh: false,
        newConfirmation: false
      };
  }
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
  distillationYield,
  onBurnConfirm,
  onDistillConfirm,
  onRefreshCard,
  onSetSellModalShown,
  twinkleCoins,
  xpNumberColor
}: {
  burnXP: number | string;
  cardIsBurning?: boolean;
  cardLevel: number;
  cardQuality: string;
  craftBadge: CardCraftBadge | null;
  distillationYield: unknown;
  onBurnConfirm: () => Promise<void> | void;
  // Sends the confirmed v2 preview; the request ID is owned by the
  // pending-grant store so a retry or a remount reuses it.
  onDistillConfirm: () => Promise<any>;
  // Resolves true once a fresh card (and its preview) was applied.
  onRefreshCard: () => Promise<boolean>;
  onSetSellModalShown: (v: boolean) => void;
  twinkleCoins: number;
  xpNumberColor: string;
}) {
  const [isBurning, setIsBurning] = useState(false);
  const [isDistilling, setIsDistilling] = useState(false);
  const [confirmModalShown, setConfirmModalShown] = useState(false);
  const [distillModalShown, setDistillModalShown] = useState(false);
  const [distillError, setDistillError] = useState('');
  const [distillRefreshing, setDistillRefreshing] = useState(false);
  // After the server rejects the confirmed quantities (DISTILL_YIELD_CHANGED
  // and other expired-confirmation codes), the preview on screen is stale.
  // It stays unconfirmable until a card reload actually succeeds.
  const [previewState, setPreviewState] = useState<
    'current' | 'reloading' | 'failed'
  >('current');
  const previewIsCurrent = previewState === 'current';
  const banned = useKeyContext((v) => v.myState.banned);
  const appliedBurnPrice = useMemo(() => burnPrice[cardLevel], [cardLevel]);
  const hasEnoughTwinkleCoins = twinkleCoins >= appliedBurnPrice;
  // The server's preview alone decides whether Distill shows and what it
  // pays; the client never infers eligibility or quantities.
  const distillPreview = useMemo(
    () => normalizeDistillationPreview(distillationYield),
    [distillationYield]
  );
  const distillSummary = distillPreview
    ? formatDistillItems(distillPreview.items)
    : '';
  const cardColor = Color[cardLevelHash[cardLevel]?.color || 'logoBlue']();

  return (
    <ErrorBoundary componentPath="components/Modals/AICardModal/UnlistedMenu/OwnerMenu/Menu">
      <div className={ownerActionsCardClass}>
        <div className={ownerActionBlockClass}>
          <Button
            onClick={() => onSetSellModalShown(true)}
            color="theme"
            variant="solid"
            stretch
            icon="shopping-cart"
            disabled={isBurning || isDistilling || cardIsBurning || !!banned?.aiCards}
          >
            List for sale
          </Button>
          <p className={ownerActionHintClass}>
            List this card on the market so others can buy it.
          </p>
        </div>

        <div className={ownerActionBlockClass}>
          <Button
            onClick={() => setConfirmModalShown(true)}
            variant="danger"
            stretch
            icon="fire"
            disabled={
              !hasEnoughTwinkleCoins ||
              isBurning ||
              isDistilling ||
              cardIsBurning ||
              !!banned?.aiCards
            }
          >
            <span>Burn</span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                opacity: 0.9
              }}
            >
              (<Icon icon="coins" />
              {addCommasToNumber(appliedBurnPrice)})
            </span>
          </Button>
          <p className={ownerActionHintClass}>
            Burn this card and earn{' '}
            <b style={{ color: Color[xpNumberColor]() }}>
              {addCommasToNumber(burnXP)}
            </b>{' '}
            <b style={{ color: Color.gold() }}>XP</b>. Higher{' '}
            <b
              style={{
                color: Color[cardLevelHash[cardLevel]?.color || 'logoBlue']()
              }}
            >
              color
            </b>{' '}
            and{' '}
            {cardQuality === 'common' ? (
              'quality'
            ) : (
              <b
                style={{
                  color: qualityProps[cardQuality]?.color || Color.darkGray()
                }}
              >
                quality
              </b>
            )}{' '}
            give more <b style={{ color: Color.gold() }}>XP</b>. Irreversible.
          </p>
        </div>

        {distillPreview && (
          <div className={ownerActionBlockClass} data-distill-action="true">
            <Button
              onClick={handleOpenDistill}
              color="forge"
              variant="soft"
              stretch
              disabled={
                isDistilling || isBurning || cardIsBurning || !!banned?.aiCards
              }
            >
              <span className={distillButtonInnerCls}>
                <span>Distill</span>
                {previewIsCurrent ? (
                  <span
                    className="distill-yield-badges"
                    aria-label={distillSummary}
                  >
                    {distillPreview.items.map((item) => {
                      const meta = getSatchelRarityLightMeta(item.rarity);
                      return (
                        <span
                          key={item.itemSlug}
                          className="distill-yield-badge"
                          data-item={item.itemSlug}
                          style={{
                            borderColor: meta.border,
                            background: meta.bg,
                            color: meta.color
                          }}
                          aria-hidden="true"
                        >
                          <img src={getSatchelIconUri(item.iconKey)} alt="" />
                          {addCommasToNumber(item.quantity)}
                        </span>
                      );
                    })}
                  </span>
                ) : null}
              </span>
            </Button>
            {previewIsCurrent ? (
              <p className={ownerActionHintClass}>
                Distill this{' '}
                <b style={{ color: cardColor }}>{distillPreview.colorLabel}</b>{' '}
                <b
                  style={{
                    color: qualityProps[cardQuality]?.color || Color.darkGray()
                  }}
                >
                  {distillPreview.qualityLabel}
                </b>{' '}
                card into <b>{distillSummary}</b> · 0 Coins, 0 XP.
              </p>
            ) : (
              <p className={ownerActionHintClass}>
                {previewState === 'reloading'
                  ? 'This card’s materials changed. Loading the current amounts…'
                  : 'This card’s materials changed. Open Distill to load the current amounts.'}
              </p>
            )}
          </div>
        )}
      </div>
      {confirmModalShown && (
        <ConfirmModal
          modalOverModal
          onHide={() => setConfirmModalShown(false)}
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
      {distillModalShown && distillPreview && (
        <ConfirmModal
          modalOverModal
          onHide={() => {
            if (!isDistilling) {
              setDistillError('');
              setDistillModalShown(false);
            }
          }}
          title="Distill this card?"
          confirmButtonLabel="Distill"
          confirmButtonColor="purple"
          disabled={isDistilling || distillRefreshing || !previewIsCurrent}
          descriptionFontSize="1.5rem"
          description={
            <div className={distillConfirmWrapCls}>
              <div className="distill-source">
                <span className="distill-source-label">
                  <span style={{ color: cardColor }}>
                    {distillPreview.colorLabel}
                  </span>
                  {' · '}
                  <span
                    style={{
                      color:
                        qualityProps[cardQuality]?.color || Color.darkGray()
                    }}
                  >
                    {distillPreview.qualityLabel}
                  </span>{' '}
                  AI Card
                </span>
                <span className="distill-source-note">
                  {previewIsCurrent
                    ? `becomes ${distillPreview.items.length > 1 ? 'these materials' : 'this material'}`
                    : 'materials changed'}
                </span>
              </div>
              {previewIsCurrent ? (
                <ul className="distill-yield-list" aria-label="You receive">
                  {distillPreview.items.map((item) => {
                    const meta = getSatchelRarityLightMeta(item.rarity);
                    return (
                      <li
                        key={item.itemSlug}
                        className="distill-yield-row"
                        data-item={item.itemSlug}
                      >
                        <span
                          className="distill-yield-icon-box"
                          style={{ borderColor: meta.border, background: meta.bg }}
                        >
                          <img src={getSatchelIconUri(item.iconKey)} alt="" />
                        </span>
                        <span className="distill-yield-name">
                          +{distillMaterialLabel(item)}
                        </span>
                        <span
                          className="distill-yield-rarity"
                          style={{
                            color: meta.color,
                            borderColor: meta.border,
                            background: meta.badgeBg
                          }}
                        >
                          {meta.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div
                  className={distillStaleBoxCls}
                  role="status"
                  data-distill-preview-state={previewState}
                >
                  {previewState === 'reloading' ? (
                    <span>Loading the current amounts…</span>
                  ) : (
                    <>
                      <span>
                        Couldn’t load the current amounts, so this card can’t
                        be distilled yet.
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void reloadPreview()}
                      >
                        Retry
                      </Button>
                    </>
                  )}
                </div>
              )}
              <div className="distill-compare" role="group" aria-label="Distill compared with Burn">
                <div className="distill-compare-tile is-chosen">
                  <span className="distill-compare-title">
                    <Icon icon="wand-magic-sparkles" />
                    Distill
                  </span>
                  <span className="distill-compare-line">
                    0 Coins · 0 XP → materials
                  </span>
                </div>
                <div className="distill-compare-tile">
                  <span className="distill-compare-title">
                    <Icon icon="fire" />
                    Burn
                  </span>
                  <span className="distill-compare-line">
                    {addCommasToNumber(appliedBurnPrice)} Coins →{' '}
                    {addCommasToNumber(burnXP)} XP
                  </span>
                </div>
              </div>
              <p className="distill-warn-text">
                The card is <b>permanently consumed</b> and can’t be burned for
                XP afterward. Materials go to your Satchel.
              </p>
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
    setIsBurning(true);
    try {
      await onBurnConfirm();
      setConfirmModalShown(false);
    } catch (_error) {
      setIsBurning(false);
    }
  }

  function handleOpenDistill() {
    setDistillError('');
    setDistillModalShown(true);
    if (previewState === 'failed') void reloadPreview();
  }

  async function reloadPreview() {
    setPreviewState('reloading');
    const reloaded = await onRefreshCard().catch(() => false);
    setPreviewState(reloaded ? 'current' : 'failed');
    return reloaded;
  }

  async function handleDistill() {
    if (isDistilling || !distillPreview || !previewIsCurrent) return;
    setIsDistilling(true);
    setDistillError('');
    try {
      const result = await onDistillConfirm();
      setDistillModalShown(false);
      // Keep owner buttons disabled through the ritual when the server
      // returned the retired card; only re-enable if it did not.
      if (!result?.card) {
        setIsDistilling(false);
      }
    } catch (error: any) {
      const { message, refresh, newConfirmation } =
        describeDistillError(error);
      setDistillError(message);
      setIsDistilling(false);
      if (newConfirmation) {
        // The confirmed quantities expired: hide them until a fresh preview
        // arrives. The next send gets a new request ID (the store dropped
        // the old one on this definitive answer).
        const reloaded = await reloadPreview();
        if (!reloaded) {
          setDistillError(
            'This card’s materials changed, and the current amounts couldn’t be loaded.'
          );
        }
      } else if (refresh) {
        setDistillRefreshing(true);
        try {
          await onRefreshCard();
        } finally {
          setDistillRefreshing(false);
        }
      }
    }
  }
}

const distillStaleBoxCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: calc(8 * var(--px));
  padding: calc(10 * var(--px)) calc(12 * var(--px));
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: calc(8 * var(--px));
  background: var(--tw-well, #f8fafc);
  color: var(--tw-muted, #475569);
  font-size: calc(13 * var(--px));
  line-height: 1.45;
`;

const ownerActionsCardClass = css`
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  background: var(--tw-well, #f8fafc);
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: calc(10 * var(--px));
  padding: calc(12 * var(--px));
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: calc(14 * var(--px));
`;

// Long labels such as Distill with two yield badges wrap inside the track
// instead of forcing the panel wider than its column.
const ownerActionBlockClass = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  gap: calc(6 * var(--px));
  & > button {
    min-width: 0;
    max-width: 100%;
    height: auto;
    padding-top: calc(8 * var(--px));
    padding-bottom: calc(8 * var(--px));
    white-space: normal;
    text-align: center;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
`;

const ownerActionHintClass = css`
  margin: 0;
  padding: 0 calc(2 * var(--px));
  font-size: calc(12.5 * var(--px));
  line-height: 1.45;
  color: var(--tw-muted, #64748b);
  text-align: left;
`;

const distillButtonInnerCls = css`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: calc(6 * var(--px)) calc(8 * var(--px));
  min-width: 0;
  max-width: 100%;
  .distill-yield-badges {
    display: inline-flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: calc(4 * var(--px));
    min-width: 0;
  }
  .distill-yield-badge {
    display: inline-flex;
    align-items: center;
    gap: calc(3 * var(--px));
    height: calc(22 * var(--px));
    padding: 0 calc(6 * var(--px)) 0 calc(3 * var(--px));
    border: 1px solid;
    border-radius: 6px;
    font-size: calc(12.5 * var(--px));
    font-weight: 800;
    line-height: 1;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .distill-yield-badge img {
    width: calc(16 * var(--px));
    height: calc(16 * var(--px));
    image-rendering: pixelated;
  }
`;

const distillConfirmWrapCls = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  text-align: left;
  .distill-source {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.5rem;
  }
  .distill-source-label {
    font-weight: 800;
    color: ${Color.black()};
  }
  .distill-source-note {
    color: ${Color.darkGray()};
    font-size: 1.35rem;
  }
  .distill-yield-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    border: 1px solid ${Color.borderGray()};
    border-radius: 10px;
    overflow: hidden;
  }
  .distill-yield-row {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    min-width: 0;
    padding: 0.75rem 0.9rem;
    background: ${Color.white()};
  }
  .distill-yield-row + .distill-yield-row {
    border-top: 1px solid ${Color.borderGray()};
  }
  .distill-yield-icon-box {
    flex-shrink: 0;
    width: 3.4rem;
    height: 3.4rem;
    border: 1px solid;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .distill-yield-icon-box img {
    width: 2.4rem;
    height: 2.4rem;
    image-rendering: pixelated;
  }
  .distill-yield-name {
    flex: 1 1 auto;
    min-width: 0;
    font-weight: 800;
    color: ${Color.black()};
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .distill-yield-rarity {
    flex-shrink: 0;
    padding: 0.15rem 0.55rem;
    border: 1px solid;
    border-radius: 6px;
    font-size: 1.1rem;
    font-weight: 800;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }
  .distill-compare {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.7rem;
  }
  .distill-compare-tile {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    min-width: 0;
    padding: 0.75rem 0.9rem;
    border: 1px solid ${Color.borderGray()};
    border-radius: 8px;
    background: ${Color.wellGray()};
    color: ${Color.darkGray()};
  }
  .distill-compare-tile.is-chosen {
    border-color: ${Color.purple(0.55)};
    background: ${Color.purple(0.07)};
    color: ${Color.black()};
  }
  .distill-compare-title {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-weight: 800;
    font-size: 1.35rem;
  }
  .distill-compare-line {
    font-size: 1.25rem;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .distill-warn-text {
    margin: 0;
    line-height: 1.5;
    font-size: 1.35rem;
    color: ${Color.darkerGray()};
  }
  @media (max-width: 420px) {
    .distill-compare {
      grid-template-columns: minmax(0, 1fr);
    }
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
  border-radius: 8px;
  background: ${Color.rose(0.08)};
  color: ${Color.rose()};
  font-weight: bold;
`;
