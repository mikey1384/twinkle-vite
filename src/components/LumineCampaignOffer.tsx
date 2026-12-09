import React from 'react';
import { css, cx } from '@emotion/css';
import {
  CHAMPION_BONUS_LABEL,
  describeCampaignOffer,
  type CampaignPayout
} from '~/helpers/lumineCampaignPayout';

// The payout offer for one campaign, straight from the server's
// `isOtherCreatorApp` + `payoutRates`. Shown in the Share & Earn modal and
// the campaign dashboard; amounts are never computed here.
export default function LumineCampaignOffer({
  payout,
  className
}: {
  payout: CampaignPayout;
  className?: string;
}) {
  const offer = describeCampaignOffer(payout);
  return (
    <div
      className={cx(offerCls, offer.championBonus && championCls, className)}
      data-testid="lumine-campaign-offer"
    >
      <div className="offer-head">
        {offer.championBonus && (
          <span className={badgeCls} data-testid="champion-bonus-badge">
            {CHAMPION_BONUS_LABEL}
          </span>
        )}
        <span className="offer-title">{offer.title}</span>
      </div>
      {offer.rates.length > 0 && (
        <ul className="offer-rates">
          {offer.rates.map((rate) => (
            <li key={rate.key}>
              <strong>{rate.amount}</strong>
              <span>/ {rate.label}</span>
            </li>
          ))}
        </ul>
      )}
      {offer.royaltyNote && <p className="offer-note">{offer.royaltyNote}</p>}
    </div>
  );
}

const offerCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  padding: 0.85rem 1rem;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  font-family: var(--tw-font-ui);
  .offer-head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .offer-title {
    font-size: 1.3rem;
    font-weight: 700;
    color: #334155;
  }
  .offer-rates {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem 1rem;
    li {
      display: inline-flex;
      align-items: baseline;
      gap: 0.3rem;
      font-size: 1.25rem;
      color: #475569;
      white-space: nowrap;
    }
    strong {
      font-size: 1.35rem;
      font-weight: 800;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }
  }
  .offer-note {
    margin: 0;
    font-size: 1.2rem;
    line-height: 1.45;
    color: #64748b;
  }
`;

const championCls = css`
  border-color: #fcd34d;
  background: #fffbeb;
  .offer-rates strong {
    color: #92400e;
  }
`;

const badgeCls = css`
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.6rem;
  border-radius: 6px;
  border: 1px solid #f59e0b;
  background: #ffffff;
  color: #b45309;
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: 0.01em;
  white-space: nowrap;
`;
