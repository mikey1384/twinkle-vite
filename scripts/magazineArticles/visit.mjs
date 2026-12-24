// Counts one reader of a story and remembers the story for the app
// (src/helpers/promoFunnel.ts), which counts what they do next. The record
// stays in this browser. Only the story, its language and the kind of site
// they came from are sent: no address, ID or account.
const API = 'https://api.twinkle.network/telemetry/promo';

// Written into the page as is, so it may use nothing from this file.
export function countReader(win, story, door, api) {
  const { document, location, navigator } = win;
  if (location.origin !== 'https://www.twin-kle.com' || navigator.webdriver || win.top !== win.self) return;
  try {
    if (win.localStorage.getItem('twinkle-analytics-opt-out') === '1') return;
  } catch {
    // storage can be blocked
  }
  // a person: patient bots sit on a page, so no timer (as in index.html)
  const inputs = ['pointerdown', 'touchstart', 'keydown', 'wheel'];
  const listen = (on) => inputs.forEach((type) => win[on](type, onInput, { capture: true, passive: true }));
  listen('addEventListener');

  function onInput(event) {
    if (event.isTrusted) count();
  }

  function count() {
    listen('removeEventListener');
    const visit = { door, from: source(), at: Date.now(), done: ['read'] };
    try {
      const saved = JSON.parse(win.localStorage.getItem('promo-visits') || '{}');
      const known = saved[story];
      if (known && Date.now() - known.at < 30 * 86400000) {
        if (known.done.includes('read')) return;
        // they first came by a shared link: keep what that visit counted
        known.done.push('read');
      } else saved[story] = visit;
      win.localStorage.setItem('promo-visits', JSON.stringify(saved));
    } catch {
      // without storage only this page can be counted
    }
    // plain text needs no permission request first, so it survives leaving
    try {
      win.fetch(api, {
        method: 'POST',
        keepalive: true,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        body: JSON.stringify({ story, door, from: visit.from, step: 'read' })
      })
      .catch(() => {});
    } catch {
      // counting never breaks the story
    }
  }

  function source() {
    let host = '';
    try {
      host = new URL(document.referrer).hostname;
    } catch {
      // opened directly, or the other site hides itself
    }
    const tag = (new URLSearchParams(location.search).get('utm_source') || '').toLowerCase();
    if (!host && !tag) return 'none';
    const tagged = kind(tag);
    return tagged === 'other' ? kind(host) : tagged;
  }

  // a site, or a campaign tag that names one ("naver")
  function kind(name) {
    if (/(^|\.)(chatgpt|openai|perplexity|claude|gemini\.google|copilot\.microsoft)(\.(com|ai))?$/.test(name)) return 'ai';
    if (/(^|\.)google(\.[a-z.]+)?$/.test(name)) return 'google';
    if (/(^|\.)naver(\.com)?$/.test(name)) return 'naver';
    if (/(^|\.)(bing|daum|yahoo|duckduckgo)(\.(com|net|co\.jp))?$/.test(name)) return 'search';
    if (/(^|\.)(twin-kle\.com|twinkle\.network)$/.test(name)) return 'twinkle';
    return 'other';
  }
}

export const visitScript = (story, door) =>
  `(${countReader})(window, ${JSON.stringify(story)}, ${JSON.stringify(door)}, ${JSON.stringify(API)});`;
