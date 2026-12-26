// A child whose account doesn't include heavy AI pressed something that needs
// it. The server marks its answer `wayIn` only while the way in is switched on
// (twinkle-api helpers/passHousehold.ts); without the mark nothing opens and
// the line under the button is all they see, as before.
export type PlanFeature = 'lumine' | 'image' | 'music' | 'video' | 'voice';

const TITLES: Record<PlanFeature, string> = {
  lumine: 'Build with Lumine',
  image: 'Make pictures with AI',
  music: 'Make music with AI',
  video: 'Make videos with AI',
  voice: 'Call Zero and Ciel'
};
const PARAM = 'askParent';
const listeners = new Set<(feature: PlanFeature) => void>();

export function planFeatureTitle(feature: PlanFeature) {
  return TITLES[feature];
}

export function noticePlanNeeded(denial: any) {
  if (denial?.code !== 'ai_plan_required' || denial.wayIn !== true) return;
  // 'agent' answers can come from a page working by itself: words only
  if (!Object.hasOwn(TITLES, String(denial.feature))) return;
  listeners.forEach((listener) => listener(denial.feature));
}

export function onPlanNeeded(listener: (feature: PlanFeature) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// twin-kle.com hands over to twinkle.network, which carries on at the email step
export function askParentPath(feature: PlanFeature) {
  return `/?${PARAM}=${feature}`;
}

export function readAskParent(search: string): PlanFeature | null {
  const feature = new URLSearchParams(search || '').get(PARAM) || '';
  return Object.hasOwn(TITLES, feature) ? (feature as PlanFeature) : null;
}

export function withoutAskParent(search: string) {
  const params = new URLSearchParams(search || '');
  params.delete(PARAM);
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}
