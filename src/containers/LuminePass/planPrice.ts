import type { PassLang, PassTierKey } from './copy';

// Prices come from the server's plan list and nowhere else, so changing one
// needs no website release (helpers/purchases/luminePass.ts, LUMINE_PASS_PLANS).
export interface OfferPlan {
  tier: PassTierKey;
  billingInterval: 'month' | 'year';
  currency: 'USD';
  amountCents: number;
  taxInclusive: boolean;
  approxKrwLabel: string;
  customDomainUnlock: 'day_1' | 'month_2';
  available: boolean;
  stripePriceConfigured: boolean;
}

export function usd(cents: number) {
  return `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;
}

/**
 * The plans to put in front of a parent: the first-50 price while places are
 * left, otherwise the regular one (never both), plus yearly if it's on sale.
 */
export function sellableTiers(plans: OfferPlan[] | undefined, foundingRemaining: number | null): PassTierKey[] {
  const founding = plans?.find((p) => p.tier === 'founding_50');
  const foundingOpen =
    (foundingRemaining === null || foundingRemaining > 0) &&
    (!founding || (founding.available && founding.stripePriceConfigured));
  const tiers: PassTierKey[] = [foundingOpen ? 'founding_50' : 'standard'];
  if (plans?.some((p) => p.tier === 'annual')) tiers.push('annual');
  return tiers;
}

/** What a page shows for one plan; empty text until the list has loaded. */
export function planPrice(plans: OfferPlan[] | undefined, tier: PassTierKey, lang: PassLang) {
  const plan = plans?.find((p) => p.tier === tier);
  if (!plan) return { dollars: null, price: '', fine: '', monthly: '', savePercent: 0 };
  const won = plan.approxKrwLabel.match(/₩[\d,]+/)?.[0];
  const yearly = plan.billingInterval === 'year';
  const ko = lang === 'ko';
  const perMonth = usd(Math.round(plan.amountCents / 12));
  const month = plans?.find((p) => p.tier === 'standard');
  const saved = yearly && month ? Math.floor((1 - plan.amountCents / (month.amountCents * 12)) * 100) : 0;
  return {
    dollars: plan.amountCents / 100,
    price: usd(plan.amountCents),
    fine: [
      yearly && (ko ? `월 ${perMonth}` : `${perMonth}/mo`),
      won && (ko ? `약 ${won}${yearly ? '/년' : ''}` : `About ${won}${yearly ? '/yr' : ''} (varies with exchange rate)`),
      won && ko && '환율에 따라 변동',
      plan.taxInclusive && (ko ? '부가세 포함' : 'VAT incl.')
    ]
      .filter(Boolean)
      .join(' · '),
    monthly: month ? usd(month.amountCents) : '',
    savePercent: Math.max(0, saved)
  };
}
