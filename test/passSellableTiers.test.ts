import assert from 'node:assert/strict';
import test from 'node:test';
import { sellableTiers, type OfferPlan } from '../src/containers/LuminePass/planPrice';

const plan = (tier: OfferPlan['tier'], extra: Partial<OfferPlan> = {}): OfferPlan => ({
  tier,
  billingInterval: tier === 'annual' ? 'year' : 'month',
  currency: 'USD',
  amountCents: 1900,
  taxInclusive: true,
  approxKrwLabel: '',
  customDomainUnlock: 'month_2',
  available: true,
  stripePriceConfigured: true,
  ...extra
});
const monthly = [plan('founding_50'), plan('standard')];

test('a parent sees one monthly price: the first-50 one while places are left', () => {
  assert.deepEqual(sellableTiers(monthly, 50), ['founding_50']);
  assert.deepEqual(sellableTiers(monthly, 0), ['standard']);
  assert.deepEqual(sellableTiers([plan('founding_50', { stripePriceConfigured: false }), plan('standard')], 50), ['standard']);
});

test('yearly shows only when the server sells it', () => {
  assert.deepEqual(sellableTiers([...monthly, plan('annual')], 50), ['founding_50', 'annual']);
});
