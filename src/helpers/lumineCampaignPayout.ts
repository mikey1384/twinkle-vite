// Lumine campaign payouts (API 2.7.67). Every amount comes from the
// server's `payoutRates`; `isOtherCreatorApp` (not `isOwnApp`) decides the
// promotion classification. Nothing here hardcodes a KP amount, so a Karma
// V2 rollback (all rates 0) or a future rate change shows up as-is.

export interface PayoutRates {
  outsideVisitKp: number;
  memberClickKp: number;
  signupKp: number;
  creatorVisitRoyaltyKp: number;
  creatorSignupRoyaltyKp: number;
}

export interface CampaignPayout {
  isOtherCreatorApp: boolean;
  payoutRates: PayoutRates;
}

export const CHAMPION_BONUS_LABEL = '1.5× Champion Bonus';

function toKp(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

// null when the response has no payout metadata (an older API): the UI then
// shows no offer rather than a guessed one.
export function readCampaignPayout(raw: any): CampaignPayout | null {
  const rates = raw?.payoutRates;
  if (!rates || typeof rates !== 'object') return null;
  return {
    isOtherCreatorApp: raw?.isOtherCreatorApp === true,
    payoutRates: {
      outsideVisitKp: toKp(rates.outsideVisitKp),
      memberClickKp: toKp(rates.memberClickKp),
      signupKp: toKp(rates.signupKp),
      creatorVisitRoyaltyKp: toKp(rates.creatorVisitRoyaltyKp),
      creatorSignupRoyaltyKp: toKp(rates.creatorSignupRoyaltyKp)
    }
  };
}

function kp(amount: number) {
  return `+${amount.toLocaleString('en-US')} KP`;
}

export interface CampaignOffer {
  championBonus: boolean;
  title: string;
  rates: Array<{ key: string; amount: string; label: string }>;
  royaltyNote: string | null;
  paused: boolean;
}

export function describeCampaignOffer(payout: CampaignPayout): CampaignOffer {
  const r = payout.payoutRates;
  const rates = [
    { key: 'visit', value: r.outsideVisitKp, label: 'outside visit' },
    { key: 'click', value: r.memberClickKp, label: 'member click' },
    { key: 'signup', value: r.signupKp, label: 'activated signup' }
  ]
    .filter((rate) => rate.value > 0)
    .map(({ key, value, label }) => ({ key, amount: kp(value), label }));
  const paused = rates.length === 0;
  const championBonus = payout.isOtherCreatorApp && !paused;
  const royaltyParts = [
    r.creatorVisitRoyaltyKp > 0 ? `${kp(r.creatorVisitRoyaltyKp)} per outside visit` : '',
    r.creatorSignupRoyaltyKp > 0 ? `${kp(r.creatorSignupRoyaltyKp)} per new member` : ''
  ].filter(Boolean);
  return {
    championBonus,
    title: paused
      ? 'KP payouts are paused right now'
      : payout.isOtherCreatorApp
        ? 'Promoting another creator’s app'
        : 'Promoting your own app',
    rates,
    royaltyNote:
      payout.isOtherCreatorApp && royaltyParts.length > 0
        ? `The creator also earns a royalty: ${royaltyParts.join(' and ')}.`
        : null,
    paused
  };
}

export function campaignOfferSummary(payout: CampaignPayout) {
  const offer = describeCampaignOffer(payout);
  if (offer.paused) return offer.title;
  return offer.rates.map((rate) => `${rate.amount} / ${rate.label}`).join(' · ');
}

// True only when the server quoted at least one positive promoter rate.
// Unknown (no payout metadata) and rollback (all zero) are both inactive, so
// no surface advertises earnings the server is not offering.
export function hasActiveCampaignPayout(payout: CampaignPayout | null) {
  return !!payout && !describeCampaignOffer(payout).paused;
}

// The 1.5× Champion Bonus chip on a campaign row: another creator's app AND
// live rates. `isOtherCreatorApp` alone (e.g. during a rollback) is not an
// offer. Recorded kpEarned stays visible regardless.
export function hasChampionBonus(raw: any) {
  const payout = readCampaignPayout(raw);
  return !!payout && describeCampaignOffer(payout).championBonus;
}

// The "Share Your Lumine App" entry in Ways to Earn Karma. Amounts come only
// from the launchpad's referral rates; when the launchpad is omitted
// (unknown) or every rate is zero (rollback) the copy is neutral and no KP
// pill is shown.
export function describeReferralLaunchpadOffer(
  referrals: { cpcOutsideKp?: unknown; kpPerAction?: unknown } | null | undefined
): { pill: string | null; description: string } {
  const outside = toKp(referrals?.cpcOutsideKp);
  const signup = toKp(referrals?.kpPerAction);
  const parts = [
    outside > 0 ? `${kp(outside)} / outside visit` : '',
    signup > 0 ? `${kp(signup)} / signup` : ''
  ].filter(Boolean);
  if (parts.length === 0) {
    return {
      pill: null,
      description:
        'Share any published Lumine app’s website outside Twinkle and see the real visitors & new learners each link brings.'
    };
  }
  return {
    pill: parts.join(' · '),
    description:
      'Share any published Lumine app’s website outside Twinkle — earn KP for real visitors & new learners (and Bridge Builder credit!).'
  };
}
