import { cancelScrollAnchorRestores } from '~/helpers/scrollAnchorRestorationCoordinator';

// keeps a card where it was on the screen when the page above it changes size
export function holdCard(el: HTMLElement, top: number) {
  const moved = el.getBoundingClientRect().top - top;
  if (Math.abs(moved) < 1) return;
  cancelScrollAnchorRestores();
  // desktop scrolls inside #App, phones scroll the window
  const app = document.getElementById('App');
  const inApp = !!app && app.scrollHeight > app.clientHeight && getComputedStyle(app).overflowY !== 'visible';
  (inApp ? app : window).scrollBy({ top: moved, behavior: 'auto' });
}

export function glideToCard(el: HTMLElement, always: boolean) {
  // everything is done: bring them to the button that pays
  const finish = el.querySelector<HTMLElement>('[data-ready-to-finish]');
  if (finish) return inView(finish) ? undefined : glide(finish, 'center');
  if (always || !inView(el)) glide(el, 'start');
}

// the mission they are on, on the Missions page
export function glideToStop(el: HTMLElement) {
  if (!inView(el)) glide(el, 'start');
}

// a part that took another one's place: its top stays in sight
export function glideToPart(el: HTMLElement | null) {
  if (!el) return;
  const { top } = el.getBoundingClientRect();
  if (top < 60 || top > window.innerHeight * 0.4) glide(el, 'start');
}

function inView(el: HTMLElement) {
  const box = el.getBoundingClientRect();
  return box.top >= 60 && box.bottom <= window.innerHeight;
}

export function glide(el: HTMLElement, block: ScrollLogicalPosition) {
  // the page must not go back to where they left it
  cancelScrollAnchorRestores();
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  requestAnimationFrame(() => el.scrollIntoView({ block, behavior: still ? 'auto' : 'smooth' }));
}
