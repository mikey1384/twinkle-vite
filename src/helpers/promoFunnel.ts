// How a promoted story did: who went on from it (or from its ?tour= link)
// to Zero and Ciel, an account, the tour and the game itself. Twinkle's own
// daily counts, for the daily website-management report. Each step counts once
// per story in this browser for 30 days. What was counted stays here: the
// server gets a story, language, kind of site and step, never who or where.
// The story page writes the first record (scripts/magazineArticles/visit.mjs).
import type { AnalyticsEventName } from './analyticsEvents';
import { USER_ACTIVITY_INPUT_EVENT } from './userActivity';

export const PROMO_STORIES = {
  alzebra: '/app/2813',
  'word-battle': '/chat/vocabulary',
  grammarbles: '/grammarbles'
} as const;
export type PromoStory = keyof typeof PROMO_STORIES;
export type PromoStep =
  | 'arrive_guest'
  | 'arrive_member'
  | 'greeted'
  | 'pick_zero'
  | 'pick_ciel'
  | 'no_thanks'
  | 'parent_asked'
  | 'sign_up'
  | 'log_in'
  | 'tour_start'
  | 'tour_skip'
  | 'tour_finish'
  | 'play';

const ENTRY_STEPS: string[] = ['sign_up', 'log_in'];
const ACCOUNT_STEPS = [...ENTRY_STEPS, 'parent_asked'];

interface Visit {
  door: string;
  from: string;
  at: number;
  done: string[];
  arrived?: number;
}

const KEY = 'promo-visits';
// an under-14's parent can take days to approve
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;
const ALZEBRA_ID = 2813;
const INPUTS = ['pointerdown', 'touchstart', 'keydown', 'wheel'];

export function createPromoFunnel(
  win: Window,
  send: (body: string) => Promise<unknown>,
  now = () => Date.now()
) {
  // Bots open links too: nothing counts before a person's own input
  // (index.html's rule), and what waits for it goes out then.
  let waiting: (() => void)[] | null = [];
  for (const type of INPUTS) win.addEventListener(type, onInput, { capture: true, passive: true });
  win.addEventListener(USER_ACTIVITY_INPUT_EVENT, onGameInput);
  return { arrive, step, event };

  function onInput(input: Event) {
    if (input.isTrusted) noteHuman();
  }

  function noteHuman() {
    for (const type of INPUTS) win.removeEventListener(type, onInput, true);
    const steps = waiting || [];
    waiting = null;
    steps.forEach((run) => run());
  }

  // once per document, before the app cleans the address
  function arrive(isMember: () => boolean) {
    const url = new URL(win.location.href);
    const story = storyFor(url);
    if (story) count(() => land(story, isMember()));
  }

  function land(story: PromoStory, isMember: boolean) {
    const visits = read();
    const visit = visits[story] || { door: 'link', from: 'none', at: now(), done: [] };
    visit.arrived = now();
    visits[story] = visit;
    save(visits);
    // a reload after logging in is still the same guest's arrival
    if (!visit.done.some((name) => name.startsWith('arrive_'))) step(isMember ? 'arrive_member' : 'arrive_guest', story);
  }

  // Without a story: the one they last came from
  function step(name: PromoStep, story?: string) {
    count(() => record(name, story));
  }

  function count(run: () => void) {
    if (waiting) waiting.push(run);
    else run();
  }

  function record(name: PromoStep, story?: string) {
    const visits = read();
    const key = story ?? lastArrival(visits);
    const visit = key ? visits[key] : undefined;
    if (!key || !visit?.arrived || visit.done.includes(name)) return;
    // an account counts for someone who came without one, and only once
    if (ACCOUNT_STEPS.includes(name) && !visit.done.includes('arrive_guest')) return;
    if (ENTRY_STEPS.includes(name) && ENTRY_STEPS.some((step) => visit.done.includes(step))) return;
    visit.done.push(name);
    // where storage is blocked a reload would count again: don't count at all
    if (!save(visits)) return;
    void send(
      JSON.stringify({ story: key, door: visit.door, from: visit.from, step: name })
    ).catch(() => {});
  }

  function event(name: AnalyticsEventName) {
    if (name === 'sign_up') step('sign_up');
    else if (name === 'login') step('log_in');
    else if (name === 'guardian_consent_request') step('parent_asked');
    else if (name === 'grammarbles_complete' || name === 'grammarbles_quest_complete') step('play', 'grammarbles');
    else if (name === 'word_battle_complete') step('play', 'word-battle');
  }

  function onGameInput(input: Event) {
    noteHuman();
    if ((input as CustomEvent).detail?.buildId !== ALZEBRA_ID) return;
    win.removeEventListener(USER_ACTIVITY_INPUT_EVENT, onGameInput);
    step('play', 'alzebra');
  }

  // a topic tour's link, or a page opened from its story
  function storyFor(url: URL) {
    const tour = url.searchParams.get('tour');
    if (tour) return isStory(tour) ? tour : undefined;
    let from: URL;
    try {
      from = new URL(win.document.referrer);
    } catch {
      return;
    }
    const story = /^\/magazine\/\d+\/(?:ko\/)?([a-z-]+)\/?$/.exec(from.pathname)?.[1] || '';
    if (from.origin === url.origin && isStory(story) && PROMO_STORIES[story] === url.pathname) return story;
  }

  function read(): Record<string, Visit> {
    try {
      const saved = JSON.parse(win.localStorage.getItem(KEY) || '{}');
      return Object.fromEntries(
        Object.entries(saved as Record<string, Visit>).filter(
          ([story, visit]) => isStory(story) && Array.isArray(visit?.done) && now() - visit.at < KEEP_MS
        )
      );
    } catch {
      return {};
    }
  }

  function save(visits: Record<string, Visit>) {
    try {
      win.localStorage.setItem(KEY, JSON.stringify(visits));
      return true;
    } catch {
      return false;
    }
  }
}

function isStory(name: string): name is PromoStory {
  return Object.prototype.hasOwnProperty.call(PROMO_STORIES, name);
}

function lastArrival(visits: Record<string, Visit>) {
  return Object.keys(visits)
    .filter((story) => visits[story].arrived)
    .sort((a, b) => Number(visits[b].arrived) - Number(visits[a].arrived))[0];
}

let funnel: ReturnType<typeof createPromoFunnel> | undefined;

// Counting must never interrupt what is counted.
function quietly(count: () => void) {
  try {
    count();
  } catch {
    // ignore
  }
}

export function startPromoFunnel(api: string, isMember: () => boolean) {
  quietly(() => {
    if (window.location.origin !== 'https://www.twin-kle.com' || navigator.webdriver || window.top !== window.self) return;
    if (window.localStorage.getItem('twinkle-analytics-opt-out') === '1') return;
    funnel = createPromoFunnel(window, (body) =>
      // plain text needs no permission request first
      fetch(`${api}/telemetry/promo`, {
        method: 'POST',
        keepalive: true,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        body
      })
    );
    funnel.arrive(isMember);
  });
}

export const countPromoStep = (name: PromoStep, story?: string) => quietly(() => funnel?.step(name, story));
export const countPromoEvent = (name: AnalyticsEventName) => quietly(() => funnel?.event(name));
