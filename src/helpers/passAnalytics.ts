import { useEffect, useRef } from 'react';
import { trackEvent } from './analytics';
import { currentCampaign } from './analyticsCampaign';
import { passOffer, type PassTier } from './analyticsEvents';

export async function checkoutAnalytics(
  useAdultBrowser: boolean,
  lang: 'en' | 'ko'
) {
  const campaign = { ...currentCampaign(), lang };
  if (
    !useAdultBrowser ||
    !window.twinkleAnalyticsEnabled ||
    !window.twinkleAnalyticsConfigured ||
    !window.gtag
  )
    return { campaign };
  function get(field: string) {
    return new Promise<string | undefined>((resolve) => {
      const timeout = window.setTimeout(() => resolve(undefined), 150);
      try {
        window.gtag('get', 'G-S5ZDMC9JF8', field, (value: unknown) => {
          window.clearTimeout(timeout);
          resolve(
            typeof value === 'string' || typeof value === 'number'
              ? String(value)
              : undefined
          );
        });
      } catch {
        window.clearTimeout(timeout);
        resolve(undefined);
      }
    });
  }
  const [gaClientId, gaSessionId] = await Promise.all([
    get('client_id'),
    get('session_id')
  ]);
  return { campaign, gaClientId, gaSessionId };
}

export function redirectToCheckout(
  response: { priceTier: PassTier; amountCents: number; checkoutUrl: string },
  flow: 'self' | 'guardian' | 'upgrade',
  audience: 'public' | 'beta'
) {
  const url = new URL(response.checkoutUrl);
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new Error('Invalid checkout address.');
  trackEvent('begin_checkout', {
    ...passOffer(response.priceTier, response.amountCents / 100),
    flow,
    audience
  });
  window.location.assign(url.href);
}

export function usePassOffer(
  tier: PassTier,
  price: number | null,
  audience: 'public' | 'beta'
) {
  const viewed = useRef(new Set<string>());
  useEffect(() => {
    const key = audience + tier;
    if (price === null || !Number.isFinite(price) || viewed.current.has(key))
      return;
    viewed.current.add(key);
    trackEvent('view_item', { ...passOffer(tier, price), audience });
  }, [tier, price, audience]);
}
