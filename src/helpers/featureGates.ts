import { getStoredItem, setStoredItem } from '~/helpers/userDataHelpers';

export const FEATURE_LOCKED_EVENT = 'twinkle-feature-locked';

// Pages that are one feature. Reading, profiles, settings and apps opened by
// link (/app/:id) are never here; the server refuses single actions itself.
const PAGES: [RegExp, string][] = [
  [/^\/chat\/vocabulary(\/|$)/, 'learning'],
  [/^\/chat\/(ai-cards|trade)(\/|$)/, 'cards'],
  [/^\/chat(\/|$)/, 'companions'],
  [/^\/grammarbles\/?$/, 'learning'],
  [/^\/arena\/?$/, 'challenges'],
  [/^\/(ai-cards|trade)\/?$/, 'cards'],
  [/^\/build(\/new)?\/?$/, 'lumine']
];

export function lockedFeatureAt(pathname: string, lockedFeatures?: string[] | null, aiCardsOpen = false) {
  if (!lockedFeatures?.length) return '';
  const feature = PAGES.find(([path]) => path.test(pathname))?.[1] || '';
  if (feature === 'cards' && aiCardsOpen && /\/ai-cards(\/|$)/.test(pathname)) return '';
  // Chat itself opens with Zero and Ciel, or with members
  if (feature === 'companions' && !lockedFeatures.includes('people')) return '';
  return lockedFeatures.includes(feature) ? feature : '';
}

// Zero or Ciel, whoever the member picked to come along on their missions
export const missionGuide = (): 'zero' | 'ciel' =>
  getStoredItem('missionGuide') === 'ciel' ? 'ciel' : 'zero';
export const saveMissionGuide = (guide: 'zero' | 'ciel') => setStoredItem('missionGuide', guide);
