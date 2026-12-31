// One video at a time. Starting a second one pauses the first, wherever it is
// on the page.
let activeVideo: HTMLMediaElement | null = null;

export function claimPlayback(video: HTMLMediaElement) {
  pick();
  if (activeVideo && activeVideo !== video && !activeVideo.paused) {
    activeVideo.pause();
  }
  activeVideo = video;
}

export function releasePlayback(video: HTMLMediaElement | null) {
  if (video && activeVideo === video) activeVideo = null;
}

// Full screen and picture-in-picture leave the page's own spot empty, so
// "scrolled away" means nothing there.
export function isShownOutsidePage(video: HTMLVideoElement) {
  const webkitVideo = video as HTMLVideoElement & {
    webkitDisplayingFullscreen?: boolean;
    webkitPresentationMode?: string;
  };
  const fullscreen =
    document.fullscreenElement ||
    (document as Document & { webkitFullscreenElement?: Element | null })
      .webkitFullscreenElement;
  return Boolean(
    fullscreen?.contains(video) ||
    document.pictureInPictureElement === video ||
    webkitVideo.webkitDisplayingFullscreen ||
    webkitVideo.webkitPresentationMode === 'picture-in-picture'
  );
}

interface Candidate {
  node: HTMLElement;
  video: () => HTMLVideoElement | null;
  select: (chosen: boolean) => void;
}
const candidates = new Map<Element, Candidate>();
const visible = new Set<Candidate>();
let selected: Candidate | undefined;
let observer: IntersectionObserver | undefined;
let timer = 0;
let away = false;
let sound = false;

export function preferSound(value?: boolean) {
  if (value !== undefined) sound = value;
  return sound;
}

// Something else with sound started (a YouTube video): never talk over it.
export function quietPreviews() {
  sound = false;
  pick();
  schedule();
}

export function allowsPreview(src: string) {
  return /\.(mp4|webm|mov|m4v)([?#]|$)/i.test(src) && previewsEnabled();
}

function previewsEnabled() {
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  return Boolean(
    window.IntersectionObserver &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
    !connection?.saveData &&
    !['2g', 'slow-2g'].includes(connection?.effectiveType || '')
  );
}

function pick(next?: Candidate) {
  if (selected === next) return;
  selected?.select(false);
  selected = next;
  next?.select(true);
}

function schedule() {
  window.clearTimeout(timer);
  if ((visible.size || selected) && !away && !document.hidden)
    timer = window.setTimeout(choose, 250);
}

// Intersection alone cannot see a modal or a retained page covering Home.
// Recheck only intersecting tiles while idle, never measure the list on scroll.
function choose() {
  let best: Candidate | undefined;
  let distance = Infinity;
  const current = selected?.video();
  if (current && isShownOutsidePage(current)) return schedule();
  if (
    previewsEnabled() &&
    (!activeVideo ||
      (activeVideo.paused &&
        !(
          activeVideo instanceof HTMLVideoElement &&
          isShownOutsidePage(activeVideo)
        ))) &&
    !document.fullscreenElement &&
    !(document as Document & { webkitFullscreenElement?: Element })
      .webkitFullscreenElement &&
    !document.pictureInPictureElement &&
    !document.documentElement.style.getPropertyValue('--cinema-stage-top')
  ) {
    for (const item of visible) {
      const { node } = item;
      const box = node.getBoundingClientRect();
      const top = Math.max(0, box.top);
      const bottom = Math.min(innerHeight, box.bottom);
      const x = box.left + box.width / 2;
      const y = (top + bottom) / 2;
      // A preview the member is listening to keeps its place while visible.
      const audible =
        item === selected && current && !current.paused && !current.muted;
      const delta = audible
        ? -1
        : Math.abs((box.top + box.bottom - innerHeight) / 2);
      if (
        delta < distance &&
        box.height &&
        (audible
          ? bottom > top
          : bottom - top >= 0.6 * Math.min(innerHeight, box.height)) &&
        Math.min(innerWidth, box.right) - Math.max(0, box.left) >=
          0.6 * Math.min(innerWidth, box.width) &&
        node.contains(document.elementFromPoint(x, y)) &&
        !node.closest('[inert], [aria-hidden="true"]')
      ) {
        best = item;
        distance = delta;
      }
    }
  }
  pick(best);
  schedule();
}

function visibility(event: Event) {
  if (event.type === 'pagehide') away = true;
  if (event.type === 'pageshow') away = false;
  if (away || document.hidden || event.type === 'popstate') pick();
  schedule();
}

const events = [
  'scroll',
  'resize',
  'pagehide',
  'pageshow',
  'visibilitychange',
  'fullscreenchange',
  'popstate'
];

export function watchPreview(item: Candidate) {
  if (!observer) {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const candidate = candidates.get(entry.target);
        if (!candidate) continue;
        if (entry.isIntersecting) visible.add(candidate);
        else {
          visible.delete(candidate);
          const video = candidate.video();
          if (candidate === selected && !(video && isShownOutsidePage(video)))
            pick();
        }
      }
      schedule();
    });
    away = false;
    events.forEach((name) => window.addEventListener(name, visibility, true));
  }
  candidates.set(item.node, item);
  observer.observe(item.node);
  return () => {
    observer?.unobserve(item.node);
    candidates.delete(item.node);
    visible.delete(item);
    if (selected === item) pick();
    if (!candidates.size) {
      observer?.disconnect();
      observer = undefined;
      window.clearTimeout(timer);
      events.forEach((name) =>
        window.removeEventListener(name, visibility, true)
      );
    }
  };
}
