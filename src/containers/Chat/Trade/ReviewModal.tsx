import React, { useState } from 'react';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import { AppOwnershipNotice } from '~/components/Build/TradeBuilds';
import GiftAppOptions from '~/components/Build/GiftAppOptions';
import type { BuildGiftOptions } from '~/helpers/buildCeo';
import Exchange from './Exchange';
import { batteryExpiresAtForOffer } from '~/helpers/battery';
import {
  extractBatteryHoldFromError,
  type BatteryHoldInfo
} from '~/helpers/batteryHold';
import BatteryHoldNotice from '~/components/BatteryHoldNotice';
import { summarizeBundleWithBurnValue } from './helpers/burnValue';
import { errorClass, noticeClass, footerActionsClass } from './styles';
import type { TradeReview } from './types';

export default function ReviewModal({
  review,
  partnerName,
  groupObjs,
  onInspectCard,
  isAICardModalShown,
  onHide,
  onConfirm
}: {
  review: TradeReview;
  partnerName: string;
  groupObjs: Record<number, any>;
  onInspectCard: (id: number) => void;
  isAICardModalShown: boolean;
  onHide: () => void;
  onConfirm: (giftOptions: BuildGiftOptions[]) => Promise<void>;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [batteryHoldError, setBatteryHoldError] =
    useState<BatteryHoldInfo | null>(null);
  const { terms, mode } = review;
  const giftedBuilds = mode === 'send' ? terms.give.builds : [];
  const [giftOptions, setGiftOptions] = useState<
    Record<number, BuildGiftOptions>
  >({});
  // An app whose settings can't be read is still a plain gift: it goes without
  // options, by the ordinary transfer rules.
  const [plainGiftIds, setPlainGiftIds] = useState<number[]>([]);
  const giftOptionsReady = giftedBuilds.every(
    (app) => giftOptions[app.id] || plainGiftIds.includes(app.id)
  );
  const action =
    mode === 'accept'
      ? 'Accept trade'
      : mode === 'send'
        ? `Give gift to ${partnerName}`
        : mode === 'show'
          ? 'Share showcase'
          : mode === 'request'
            ? 'Express interest'
            : 'Send trade offer';
  const explanation =
    mode === 'accept'
      ? 'These items move together when you accept.'
      : mode === 'send'
        ? `Your gift goes to ${partnerName} immediately. Nothing in return.`
        : mode === 'show'
          ? 'You keep everything. This only shows what you have.'
          : mode === 'request'
            ? `Let ${partnerName} know what you are interested in. No offer is made and nothing changes owners.`
            : `${partnerName} can accept this exact offer. You can withdraw it before they accept.`;

  return (
    <Modal
      modalKey="TradeReview"
      isOpen
      size="lg"
      title={
        mode === 'accept'
          ? 'Review & accept trade'
          : mode === 'send'
            ? 'Review your gift'
            : mode === 'show'
              ? 'Review showcase'
              : mode === 'request'
                ? 'Review your interest'
                : 'Review your offer'
      }
      modalLevel={2}
      closeOnBackdropClick={false}
      onClose={submitting || isAICardModalShown ? () => {} : onHide}
      footer={
        <div style={{ width: '100%' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.5rem 2rem',
              marginBottom: '1rem',
              fontSize: '1.2rem',
              lineHeight: 1.5
            }}
          >
            {mode === 'request' ? (
              <span>
                <b>Interested in:</b>{' '}
                {summarizeBundleWithBurnValue(terms.receive)}
              </span>
            ) : (
              <>
                <span>
                  <b>{mode === 'show' ? 'You show' : 'You give'}:</b>{' '}
                  {summarizeBundleWithBurnValue(terms.give)}
                </span>
                {mode !== 'show' && (
                  <span>
                    <b>You receive:</b>{' '}
                    {summarizeBundleWithBurnValue(terms.receive)}
                  </span>
                )}
              </>
            )}
          </div>
          <div className={footerActionsClass}>
            <Button
              variant="ghost"
              disabled={submitting || isAICardModalShown}
              onClick={onHide}
            >
              Back to {mode === 'accept' ? 'offer' : 'edit'}
            </Button>
            <Button
              color={mode === 'send' ? 'orange' : 'logoBlue'}
              loading={submitting}
              disabled={isAICardModalShown || !giftOptionsReady}
              onClick={handleConfirm}
            >
              {action}
            </Button>
          </div>
        </div>
      }
    >
      <div style={{ width: '100%', minWidth: 0 }}>
        <p
          className={noticeClass}
          data-warning={mode === 'send'}
          style={{ marginTop: 0 }}
        >
          {explanation}
        </p>
        {giftedBuilds.map((app) => (
          <GiftAppOptions
            key={app.id}
            build={app}
            recipientName={partnerName}
            value={giftOptions[app.id] || null}
            disabled={submitting}
            onChange={(options) =>
              setGiftOptions((current) => ({ ...current, [app.id]: options }))
            }
            onUnavailable={(unavailable) =>
              setPlainGiftIds((current) => [
                ...current.filter((id) => id !== app.id),
                ...(unavailable ? [app.id] : [])
              ])
            }
          />
        ))}
        <Exchange
          terms={terms}
          partnerName={partnerName}
          groupObjs={groupObjs}
          onInspectCard={onInspectCard}
          interest={mode === 'request' ? terms.receive : undefined}
          showcase={mode === 'show'}
          gift={mode === 'send'}
          batteryExpiresAt={
            review.batteryExpiresAt ||
            batteryExpiresAtForOffer(Math.floor(Date.now() / 1000))
          }
        />
        {review.coinExplanation && (
          <p className={noticeClass}>{review.coinExplanation}</p>
        )}
        {mode === 'trade' && (terms.give.materials?.length || 0) > 0 && (
          <p className={noticeClass}>
            Your offered Satchel materials are held in escrow until{' '}
            {partnerName} accepts or you withdraw the offer.
          </p>
        )}
        {mode === 'trade' && (terms.give.projectShares?.length || 0) > 0 && (
          <p className={noticeClass}>
            Your offered Project Shares are held in escrow until {partnerName}{' '}
            accepts or you withdraw the offer. Founder Seat (510+ shares) rules
            still apply automatically.
          </p>
        )}
        {mode !== 'show' &&
          mode !== 'request' &&
          (terms.give.builds.length > 0 || terms.receive.builds.length > 0) && (
            <AppOwnershipNotice />
          )}
        {batteryHoldError && (
          <BatteryHoldNotice
            hold={batteryHoldError}
            compact
            onExpired={() => setBatteryHoldError(null)}
            style={{ marginTop: '1.2rem' }}
          />
        )}
        {error && !batteryHoldError && (
          <p role="alert" className={errorClass}>
            {error}
          </p>
        )}
      </div>
    </Modal>
  );

  async function handleConfirm() {
    if (submitting || !giftOptionsReady) return;
    setSubmitting(true);
    setError('');
    setBatteryHoldError(null);
    try {
      await onConfirm(
        giftedBuilds.map((app) => giftOptions[app.id]).filter(Boolean)
      );
    } catch (error: any) {
      const held = extractBatteryHoldFromError(error);
      if (held) {
        setBatteryHoldError(held);
      } else {
        setError(
          error?.response?.data?.error ||
            error?.message ||
            'This could not be completed. Please try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }
}
