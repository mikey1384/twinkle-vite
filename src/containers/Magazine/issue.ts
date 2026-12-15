// Only advertise issues with a published cover and reader.
export function isMagazineIssuePath(path: string) {
  return /^\/magazine\/1\/?(?:[?#]|$)/.test(path);
}

export interface PageLink {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  href: string;
}

export interface Page {
  number: number;
  title: string;
  src: string;
  srcSet: string;
  thumbnail: string;
  text: string;
  width: number;
  height: number;
  links: PageLink[];
}

export type Language = 'en' | 'ko';
export interface Issue {
  language: Language;
  issue: number;
  cover: string;
  title: string;
  pdf: string;
  pages: Page[];
}

// The spine pairs even pages with the odd page that follows them. Both
// covers stand alone. Keep a deep-linked odd page when rotating to portrait.
export function spread(page: number, count: number, wide: boolean) {
  const first = wide && page > 1 ? page - (page % 2) : page;
  const last = wide && first > 1 ? Math.min(count, first + 1) : first;
  return {
    first,
    last,
    previous: Math.max(1, first - (wide ? 2 : 1)),
    next: Math.min(count, last + 1)
  };
}

export function pageNumber(value: string | null, count: number) {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= count ? page : 1;
}

// The two translations share pagination, so one bookmark follows the reader.
export function readPosition(issue: Issue) {
  try {
    return pageNumber(
      localStorage.getItem('twinkle-world:page:' + issue.issue),
      issue.pages.length
    );
  } catch {
    return 1;
  }
}

export function rememberPosition(issue: Issue, page: number) {
  try {
    localStorage.setItem('twinkle-world:page:' + issue.issue, String(page));
  } catch {
    // The URL still identifies this page in private browsers.
  }
}

export function editionSearch(search: URLSearchParams, language: Language) {
  const params = new URLSearchParams(search);
  if (language === 'ko') params.set('lang', 'ko');
  else params.delete('lang');
  const query = params.toString();
  return query ? '?' + query : '';
}

export function issueUrl(issue: Issue, page: number) {
  return (
    '/magazine/' +
    issue.issue +
    '?page=' +
    page +
    (issue.language === 'ko' ? '&lang=ko' : '')
  );
}

export function safeDestination(url: string) {
  return (
    !/\s/.test(url) && (/^\/(?![/\\])/.test(url) || /^(mailto:|tel:)/.test(url))
  );
}

export function resolvePageLink(href: string, issue: Issue, origin: string) {
  const url = new URL(href, origin);
  const magazine = /^\/magazine(?:\/|$)/.test(url.pathname);
  const sameIssue =
    url.pathname.replace(/\/$/, '') === '/magazine/' + issue.issue;
  return {
    target: magazine
      ? url.pathname +
        editionSearch(url.searchParams, issue.language) +
        url.hash
      : href,
    page:
      sameIssue && url.searchParams.has('page')
        ? pageNumber(url.searchParams.get('page'), issue.pages.length)
        : null
  };
}
