// Counts one reader of a story and remembers the story for the app
// (src/helpers/promoFunnel.ts), which counts what they do next. The record
// stays in this browser. Only the story, its language and the kind of site
// they came from are sent: no address, ID or account.
const API = 'https://api.twinkle.network/telemetry/promo';

// Written into the page as is, so it may use nothing from this file.
export function countReader(win, story, door, api) {
  const { document, location, navigator } = win;
  if (location.origin !== 'https://www.twin-kle.com' || navigator.webdriver || win.top !== win.self) return;
  const inputs = ['pointerdown', 'touchstart', 'keydown', 'wheel'];
  let timer;
  const listen = (on) => inputs.forEach((type) => win[on](type, onInput, { capture: true, passive: true }));
  const wait = () => {
    win.clearTimeout(timer);
    if (document.visibilityState === 'visible') timer = win.setTimeout(count, 10000);
  };
  listen('addEventListener');
  document.addEventListener('visibilitychange', wait);
  wait();

  function onInput(event) {
    if (event.isTrusted) count();
  }

  // a person: they touched the page, or kept it open for ten seconds
  function count() {
    win.clearTimeout(timer);
    listen('removeEventListener');
    document.removeEventListener('visibilitychange', wait);
    const visit = { door, from: source(), at: Date.now(), done: ['read'] };
    try {
      const saved = JSON.parse(win.localStorage.getItem('promo-visits') || '{}');
      const known = saved[story];
      if (known && Date.now() - known.at < 30 * 86400000 && known.done.includes('read')) return;
      saved[story] = visit;
      win.localStorage.setItem('promo-visits', JSON.stringify(saved));
    } catch {
      // without storage only this page can be counted
    }
    // plain text needs no permission request first, so it survives leaving
    win
      .fetch(api, {
        method: 'POST',
        keepalive: true,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        body: JSON.stringify({ story, door, from: visit.from, step: 'read' })
      })
      .catch(() => {});
  }

  function source() {
    let host = '';
    try {
      host = new URL(document.referrer).hostname;
    } catch {
      // opened directly, or the other site hides itself
    }
    host = new URLSearchParams(location.search).get('utm_source') || host;
    if (!host) return 'none';
    if (/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com)$/.test(host)) return 'ai';
    if (/(^|\.)google\.[a-z.]+$/.test(host)) return 'google';
    if (/(^|\.)naver\.com$/.test(host)) return 'naver';
    if (/(^|\.)(bing\.com|daum\.net|yahoo\.com|yahoo\.co\.jp|duckduckgo\.com)$/.test(host)) return 'search';
    if (/(^|\.)(twin-kle\.com|twinkle\.network)$/.test(host)) return 'twinkle';
    return 'other';
  }
}

export const visitScript = (story, door) =>
  `(${countReader})(window, ${JSON.stringify(story)}, ${JSON.stringify(door)}, ${JSON.stringify(API)});`;
