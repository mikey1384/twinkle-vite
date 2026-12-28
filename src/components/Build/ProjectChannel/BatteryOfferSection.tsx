import React, { useMemo, useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { formatBatteryExpiry } from '~/helpers/battery';
import {
  computeBatteryOfferUnitsFromPercent,
  filterVisibleBatteryOffersForViewer,
  filterVisibleBatteryReceiptsForViewer,
  formatOfferEnergySummary
} from './studioAiOfferHelpers';
import type { TeamBatteryOffersViewerPayload } from './types';

const sectionWrapClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const sectionHeadingClass = css`
  font-size: 1.08rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: ${Color.darkerGray()};
`;

const walletCardClass = css`
  padding: 1rem;
  border-radius: 8px;
  border: 1px solid ${Color.green(0.35)};
  background: ${Color.green(0.06)};
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
`;

const offerChoiceBtnClass = css`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.9rem 1rem;
  border-radius: 8px;
  border: 1px solid ${Color.green(0.4)};
  background: ${Color.green(0.06)};
  color: ${Color.darkerGray()};
  text-align: left;
  cursor: pointer;
  transition: background-color 0.12s ease, border-color 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: ${Color.green(0.12)};
      border-color: ${Color.green(0.7)};
    }
  }
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  @media (max-width: ${mobileMaxWidth}), (pointer: coarse) {
    min-height: 44px;
  }
`;

const presetRowClass = css`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.45rem;
`;

const presetBtnClass = css`
  min-height: 3.1rem;
  border-radius: 8px;
  border: 1px solid ${Color.borderGray()};
  background: #ffffff;
  color: ${Color.darkerGray()};
  font-size: 1.18rem;
  font-weight: 700;
  cursor: pointer;
  &[aria-pressed='true'] {
    border-color: var(--tw-success-hover, #15803d);
    background: ${Color.green(0.12)};
    color: var(--tw-success-lip, #166534);
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      border-color: ${Color.green(0.7)};
    }
  }
  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  @media (max-width: ${mobileMaxWidth}), (pointer: coarse) {
    min-height: 44px;
  }
`;

const rangeSliderClass = css`
  width: 100%;
  accent-color: var(--tw-success-hover, #15803d);
  cursor: pointer;
  @media (max-width: ${mobileMaxWidth}), (pointer: coarse) {
    min-height: 44px;
  }
`;

const gaugeClass = css`
  height: 0.7rem;
  border-radius: 8px;
  background: ${Color.highlightGray()};
  display: flex;
  overflow: hidden;
`;

const primaryGreenBtnClass = css`
  width: 100%;
  min-height: 3.6rem;
  padding: 0.65rem 1rem;
  border-radius: 8px;
  border: 0;
  background: var(--tw-success-hover, #15803d);
  color: #ffffff;
  font-size: 1.24rem;
  font-weight: 700;
  cursor: pointer;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: var(--tw-success-lip, #166534);
    }
  }
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  @media (max-width: ${mobileMaxWidth}), (pointer: coarse) {
    min-height: 44px;
  }
`;

const outlineBtnClass = css`
  min-height: 3.1rem;
  padding: 0.5rem 0.9rem;
  border-radius: 8px;
  border: 1px solid ${Color.borderGray()};
  background: #ffffff;
  color: ${Color.darkerGray()};
  font-size: 1.16rem;
  font-weight: 700;
  cursor: pointer;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: ${Color.highlightGray()};
    }
  }
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  @media (max-width: ${mobileMaxWidth}), (pointer: coarse) {
    min-height: 44px;
  }
`;

const dangerOutlineBtnClass = css`
  ${outlineBtnClass};
  color: ${Color.rose()};
  border-color: ${Color.rose(0.4)};
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: ${Color.rose(0.08)};
    }
  }
`;

const receiptItemClass = css`
  padding: 0.6rem 0.75rem;
  border-radius: 8px;
  background: ${Color.green(0.08)};
  color: var(--tw-success-lip, #166534);
  font-size: 1.14rem;
  line-height: 1.4;
`;

const mutedNoteClass = css`
  font-size: 1.14rem;
  color: ${Color.darkerGray()};
  line-height: 1.45;
`;

const tagClass = css`
  font-size: 1.04rem;
  font-weight: 700;
  padding: 0.2rem 0.55rem;
  border-radius: 8px;
  background: ${Color.highlightGray()};
  color: ${Color.darkerGray()};
`;

const PRESET_PERCENTS = [5, 10, 20, 40];

export default function BatteryOfferSection({
  isFounder,
  viewerUserId,
  ownerUserId,
  ownerUsername,
  buildTitle,
  activeSubchannelId = 0,
  batteryOffers,
  busy = false,
  onCreateOffer,
  onRevokeOffer
}: {
  isFounder: boolean;
  viewerUserId: number;
  ownerUserId: number;
  ownerUsername: string;
  buildTitle: string;
  activeSubchannelId?: number;
  batteryOffers?: TeamBatteryOffersViewerPayload | null;
  busy?: boolean;
  onCreateOffer?: (input: {
    capEnergyUnits: number;
    percent: number;
  }) => Promise<void> | void;
  onRevokeOffer?: (offerId: number) => Promise<void> | void;
}) {
  const [step, setStep] = useState<'idle' | 'amount' | 'review'>('idle');
  const [selectedPercent, setSelectedPercent] = useState<number>(20);
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');

  const visibleOffers = useMemo(
    () =>
      filterVisibleBatteryOffersForViewer({
        payload: batteryOffers,
        viewerUserId,
        ownerUserId,
        activeSubchannelId
      }),
    [batteryOffers, viewerUserId, ownerUserId, activeSubchannelId]
  );

  const visibleReceipts = useMemo(
    () =>
      filterVisibleBatteryReceiptsForViewer({
        payload: batteryOffers,
        viewerUserId,
        ownerUserId,
        activeSubchannelId
      }),
    [batteryOffers, viewerUserId, ownerUserId, activeSubchannelId]
  );

  if (Number(activeSubchannelId || 0) > 0) {
    return null;
  }

  const resetText = batteryOffers?.resetAt
    ? formatBatteryExpiry(batteryOffers.resetAt)
    : 'the next daily reset (00:00 UTC)';

  const myGiveableUnits = Math.max(
    0,
    Math.floor(Number(batteryOffers?.myGiveableUnits || 0))
  );
  const myBaseBatteryUnits = Math.max(
    1,
    Math.floor(Number(batteryOffers?.myBaseBatteryUnits || 1))
  );
  const maxAvailablePercent = Math.max(
    0,
    Math.min(100, Math.floor((myGiveableUnits / myBaseBatteryUnits) * 100))
  );
  const effectivePercent = Math.max(
    1,
    Math.min(maxAvailablePercent || 1, selectedPercent)
  );
  const effectiveCapUnits = computeBatteryOfferUnitsFromPercent({
    percent: effectivePercent,
    baseBatteryUnits: myBaseBatteryUnits,
    giveableUnits: myGiveableUnits
  });

  async function handleConfirmOffer() {
    if (!onCreateOffer || effectiveCapUnits <= 0 || submitting || busy) return;
    setSubmitting(true);
    setErrorText('');
    try {
      await onCreateOffer({
        capEnergyUnits: effectiveCapUnits,
        percent: effectivePercent
      });
      setStep('idle');
    } catch (err: any) {
      setErrorText(
        err?.response?.data?.error ||
          err?.message ||
          'Could not create your battery offer right now.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevoke(offerId: number) {
    if (!onRevokeOffer || submitting || busy) return;
    setSubmitting(true);
    setErrorText('');
    try {
      await onRevokeOffer(offerId);
    } catch (err: any) {
      setErrorText(
        err?.response?.data?.error ||
          err?.message ||
          'Could not update this battery offer right now.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (isFounder) {
    return (
      <div
        className={sectionWrapClass}
        data-testid="pc-founder-battery-offers-section"
      >
        <div className={sectionHeadingClass}>
          Built-in Lumine · Battery offers
        </div>
        {visibleOffers.length === 0 ? (
          <div className={mutedNoteClass}>
            Teammates can offer part of their daily base battery for your Main
            built-in Lumine requests. Only you and the donor can see each offer.
          </div>
        ) : (
          visibleOffers.map((offer) => {
            const isActive = offer.status === 'active';
            const statusLabel = offer.hasInFlightHold
              ? 'In use'
              : isActive
                ? offer.availableEnergyUnits > 0
                  ? 'Available'
                  : 'Unavailable'
                : offer.status;
            const usedWidth =
              offer.capEnergyUnits > 0
                ? Math.min(
                    100,
                    Math.round(
                      (offer.settledEnergyUnits / offer.capEnergyUnits) * 100
                    )
                  )
                : 0;
            const availWidth =
              offer.capEnergyUnits > 0
                ? Math.min(
                    100 - usedWidth,
                    Math.round(
                      (offer.availableEnergyUnits / offer.capEnergyUnits) * 100
                    )
                  )
                : 0;
            return (
              <div
                key={offer.id}
                className={walletCardClass}
                data-testid={`pc-battery-offer-card-${offer.id}`}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <strong>
                    @
                    <UsernameText
                      plain
                      user={{ id: offer.donorUserId, username: offer.donorUsername }}
                    />
                    ’s offer
                  </strong>
                  <span className={tagClass}>{statusLabel}</span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: '0.5rem'
                  }}
                >
                  <strong
                    style={{
                      fontSize: '1.5rem',
                      color: 'var(--tw-success-lip, #166534)'
                    }}
                  >
                    {offer.availablePercent}% left
                  </strong>
                  <span className={mutedNoteClass}>
                    {offer.usedPercent}% used of{' '}
                    {formatOfferEnergySummary({
                      units: offer.capEnergyUnits,
                      baseBatteryUnits: offer.donorBaseBatteryUnits
                    })}
                  </span>
                </div>
                <div className={gaugeClass}>
                  <i
                    style={{
                      width: `${usedWidth}%`,
                      background: Color.green()
                    }}
                  />
                  <i
                    style={{
                      width: `${availWidth}%`,
                      background: Color.green(0.35)
                    }}
                  />
                </div>
                <div className={mutedNoteClass}>
                  {buildTitle} · Main only · Ends {resetText}. Pick this offer
                  from the Ask Lumine menu for one request.
                </div>
                {isActive && onRevokeOffer ? (
                  <button
                    type="button"
                    className={dangerOutlineBtnClass}
                    disabled={busy || submitting}
                    onClick={() => void handleRevoke(offer.id)}
                    data-testid={`pc-decline-battery-offer-${offer.id}`}
                  >
                    Decline offer
                  </button>
                ) : null}
              </div>
            );
          })
        )}

        {visibleReceipts.length > 0 ? (
          <div className={sectionWrapClass} data-testid="pc-battery-receipts">
            <div className={sectionHeadingClass}>Private receipts</div>
            {visibleReceipts.slice(0, 5).map((receipt) => (
              <div
                key={receipt.id}
                className={receiptItemClass}
                data-testid={`pc-battery-receipt-${receipt.id}`}
              >
                @
                <UsernameText
                  plain
                  user={{ id: receipt.donorUserId, username: receipt.donorUsername }}
                />
                ’s offer ·{' '}
                {receipt.status === 'held'
                  ? `In progress (up to ${receipt.heldEnergyUnits.toLocaleString('en-US')} units held)`
                  : `Settled ${receipt.settledPercent}% (${receipt.settledEnergyUnits.toLocaleString('en-US')} units), released ${receipt.releasedEnergyUnits.toLocaleString('en-US')} units`}
              </div>
            ))}
          </div>
        ) : null}

        {errorText ? (
          <div role="alert" style={{ color: Color.rose(), fontSize: '1.16rem' }}>
            {errorText}
          </div>
        ) : null}
      </div>
    );
  }

  // Teammate (donor) view
  const activeOrLatestOffer =
    visibleOffers.find((o) => o.status === 'active' || o.hasInFlightHold) ||
    visibleOffers[0] ||
    null;
  const hasOpenOffer = Boolean(
    activeOrLatestOffer &&
      (activeOrLatestOffer.status === 'active' ||
        activeOrLatestOffer.hasInFlightHold)
  );

  return (
    <div
      className={sectionWrapClass}
      data-testid="pc-donor-battery-offer-section"
    >
      <div className={sectionHeadingClass}>AI Energy · Main built-in only</div>

      {hasOpenOffer && activeOrLatestOffer ? (
        <div
          className={walletCardClass}
          data-testid={`pc-my-battery-offer-${activeOrLatestOffer.id}`}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            <strong>Your offer to @{ownerUsername}</strong>
            <span className={tagClass}>
              {activeOrLatestOffer.hasInFlightHold
                ? 'In use'
                : activeOrLatestOffer.status === 'active'
                  ? 'Available'
                  : activeOrLatestOffer.status}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              gap: '0.5rem'
            }}
          >
            <strong
              style={{
                fontSize: '1.5rem',
                color: 'var(--tw-success-lip, #166534)'
              }}
            >
              {activeOrLatestOffer.availablePercent}% left
            </strong>
            <span className={mutedNoteClass}>
              {activeOrLatestOffer.usedPercent}% used of{' '}
              {formatOfferEnergySummary({
                units: activeOrLatestOffer.capEnergyUnits,
                baseBatteryUnits: activeOrLatestOffer.donorBaseBatteryUnits
              })}
            </span>
          </div>
          <div className={mutedNoteClass}>
            {activeOrLatestOffer.hasInFlightHold
              ? 'A request is in progress and can settle inside its existing hold.'
              : `Ends ${resetText}. No auto-renewal.`}
          </div>
          {activeOrLatestOffer.status === 'active' && onRevokeOffer ? (
            <button
              type="button"
              className={dangerOutlineBtnClass}
              disabled={busy || submitting}
              onClick={() => void handleRevoke(activeOrLatestOffer.id)}
              data-testid={`pc-withdraw-battery-offer-${activeOrLatestOffer.id}`}
            >
              Withdraw offer
            </button>
          ) : null}
        </div>
      ) : step === 'idle' ? (
        <>
          {activeOrLatestOffer ? (
            <div className={receiptItemClass}>
              Last offer {activeOrLatestOffer.status} ·{' '}
              {activeOrLatestOffer.usedPercent}% (
              {activeOrLatestOffer.settledEnergyUnits.toLocaleString('en-US')}{' '}
              units) used
            </div>
          ) : null}
          <button
            type="button"
            className={offerChoiceBtnClass}
            disabled={busy || submitting}
            onClick={() => {
              setSelectedPercent(Math.min(20, Math.max(1, maxAvailablePercent)));
              setErrorText('');
              setStep('amount');
            }}
            data-testid="pc-open-battery-offer-btn"
          >
            <span>
              <strong style={{ display: 'block', fontSize: '1.3rem' }}>
                Offer my battery
              </strong>
              <span className={mutedNoteClass}>
                Set a daily limit for @{ownerUsername} on {buildTitle} Main.
                Withdraw unused Energy any time.
              </span>
            </span>
          </button>
        </>
      ) : step === 'amount' ? (
        <div className={walletCardClass} data-testid="pc-battery-amount-step">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <strong>Daily base battery available</strong>
            <strong>
              {formatOfferEnergySummary({
                units: myGiveableUnits,
                baseBatteryUnits: myBaseBatteryUnits
              })}
            </strong>
          </div>
          <div className={mutedNoteClass}>
            Recharges and Energy already in use are excluded.
          </div>
          {maxAvailablePercent <= 0 ? (
            <div className={mutedNoteClass}>
              No giveable daily base battery is left today. Try again after{' '}
              {resetText}.
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <span>Offer up to</span>
                <strong style={{ color: 'var(--tw-success-lip, #166534)' }}>
                  {formatOfferEnergySummary({
                    units: effectiveCapUnits,
                    baseBatteryUnits: myBaseBatteryUnits
                  })}
                </strong>
              </div>
              <div className={presetRowClass}>
                {PRESET_PERCENTS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    className={presetBtnClass}
                    aria-pressed={effectivePercent === pct}
                    disabled={pct > maxAvailablePercent}
                    onClick={() => setSelectedPercent(pct)}
                    data-testid={`pc-battery-preset-${pct}`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
              <input
                type="range"
                aria-label="Percentage of your daily base battery"
                min={1}
                max={maxAvailablePercent}
                step={1}
                value={effectivePercent}
                onChange={(e) => setSelectedPercent(Number(e.target.value))}
                className={rangeSliderClass}
                data-testid="pc-battery-range-slider"
              />
              <div className={mutedNoteClass}>
                No Energy moves now. Ends {resetText}. No auto-renewal.
              </div>
              <button
                type="button"
                className={primaryGreenBtnClass}
                onClick={() => setStep('review')}
                data-testid="pc-battery-review-btn"
              >
                Review offer
              </button>
            </>
          )}
          <button
            type="button"
            className={outlineBtnClass}
            onClick={() => setStep('idle')}
          >
            Back
          </button>
        </div>
      ) : (
        <div className={walletCardClass} data-testid="pc-battery-review-step">
          <strong>Review your offer to @{ownerUsername}</strong>
          <div
            style={{
              fontSize: '1.35rem',
              color: 'var(--tw-success-lip, #166534)',
              fontWeight: 800
            }}
          >
            Up to{' '}
            {formatOfferEnergySummary({
              units: effectiveCapUnits,
              baseBatteryUnits: myBaseBatteryUnits
            })}
          </div>
          <div className={mutedNoteClass}>
            {buildTitle} · Main built-in Lumine only. Only actual use counts
            against your limit. No Energy moves now. Withdraw unused Energy any
            time; in-flight work can still settle inside its hold. Ends{' '}
            {resetText}. No Coins, recharges, or extra editing, merge, or
            publish rights.
          </div>
          <button
            type="button"
            className={primaryGreenBtnClass}
            disabled={busy || submitting}
            onClick={() => void handleConfirmOffer()}
            data-testid="pc-battery-confirm-btn"
          >
            {submitting
              ? 'Offering…'
              : `Offer up to ${effectivePercent}% to @${ownerUsername}`}
          </button>
          <button
            type="button"
            className={outlineBtnClass}
            disabled={submitting}
            onClick={() => setStep('amount')}
          >
            Change amount
          </button>
        </div>
      )}

      {visibleReceipts.length > 0 ? (
        <div className={sectionWrapClass} data-testid="pc-donor-battery-receipts">
          <div className={sectionHeadingClass}>Your private receipts</div>
          {visibleReceipts.slice(0, 5).map((receipt) => (
            <div
              key={receipt.id}
              className={receiptItemClass}
              data-testid={`pc-battery-receipt-${receipt.id}`}
            >
              {receipt.status === 'held'
                ? `In progress (up to ${receipt.heldEnergyUnits.toLocaleString('en-US')} units held)`
                : `Used ${receipt.settledPercent}% (${receipt.settledEnergyUnits.toLocaleString('en-US')} units) · Released ${receipt.releasedEnergyUnits.toLocaleString('en-US')} units`}
            </div>
          ))}
        </div>
      ) : null}

      {errorText ? (
        <div role="alert" style={{ color: Color.rose(), fontSize: '1.16rem' }}>
          {errorText}
        </div>
      ) : null}
    </div>
  );
}
