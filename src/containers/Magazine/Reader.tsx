import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppNavigationType } from '~/helpers/hooks/useAppNavigationType';
import Icon from '~/components/Icon';
import { useKeyContext } from '~/contexts';
import { trackEvent } from '~/helpers/analytics';
import { captureMagazineLaunch } from '~/helpers/twinkleWorld';
import { rememberMagazineLaunch } from '~/helpers/promoArrival';
import { LaunchArt, ReaderCaptions, Preview } from './LaunchArt';
import { onlineText } from './issue01';
import { Brand, Download, Editions } from './Header';
import {
  launchDetails,
  pageNumber,
  readPosition,
  rememberPosition,
  resolvePageLink,
  safeDestination,
  spread,
  type Issue,
  type Page
} from './issue';
import usePageGestures from './usePageGestures';
import Discussion from './Discussion';
import { discussionForSpread } from './stories';
import './discussion.css';

const landscape = '(min-width: 840px) and (orientation: landscape)';

export default function Reader({ issue }: { issue: Issue }) {
  // a parent account can read it, but not open what the links lead to
  const limited = useKeyContext((v) => !!v.myState.limitedAccountKind);
  const [search, setSearch] = useSearchParams();
  const ko = issue.language === 'ko';
  const count = issue.pages.length;
  const [saved] = useState(() => readPosition(issue));
  const page = search.has('page')
    ? pageNumber(search.get('page'), count)
    : saved;
  const [wide, setWide] = useState(() => matchMedia(landscape).matches);
  const [showLinks, setShowLinks] = useState(false);
  const picker = useRef<HTMLDialogElement>(null);
  const interiorCounted = useRef(false);
  function onPageLoaded(pageNumber: number) {
    trackEvent('magazine_page', {
      issue_number: issue.issue,
      edition: issue.language,
      page_number: pageNumber
    });
    // Both sheets in a spread can finish loading together. Count one
    // interior visit per reader, including direct links to later pages.
    if (issue.issue === 1 && pageNumber > 1 && !interiorCounted.current) {
      interiorCounted.current = true;
      trackEvent('magazine_interior', {
        issue_number: issue.issue,
        edition: issue.language
      });
    }
  }
  const { first, last } = spread(page, count, wide);
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useAppNavigationType();
  // Preserve the opening spread through rotation, even when the new spread
  // would include two different stories. Always resolve the actual ID from
  // published mappings. A POP or reload never opens an old discussion.
  const opening =
    navigationType === 'PUSH' ? location.state?.magazineDiscussion : null;
  const storyRange = spread(page, count, opening?.wide ?? wide);
  const story = discussionForSpread(
    issue.issue,
    storyRange.first,
    storyRange.last,
    count
  );
  const discussing = Boolean(story && opening?.subjectId === story.subjectId);

  // React may still show this page while a push or a back action is in
  // flight. Accept only one transition from each displayed history entry.
  const changingDiscussion = useRef(false);
  useLayoutEffect(() => {
    changingDiscussion.current = false;
  }, [location.key]);
  function beginDiscussionExit() {
    if (changingDiscussion.current || !discussing) return false;
    // Browser Back may have already popped the sheet before the app's
    // navigation gate has released the previous location.
    if (window.history.state?.key !== location.key) return false;
    changingDiscussion.current = true;
    return true;
  }
  function closeDiscussion() {
    if (beginDiscussionExit()) navigate(-1);
  }
  const pages = issue.pages.slice(first - 1, last);
  const [backwards, setBackwards] = useState(false);
  const go = useCallback(
    (number: number) => {
      setBackwards(number < first);
      const params = new URLSearchParams(search);
      params.set('page', String(number));
      setSearch(params, {
        replace: true,
        preventScrollReset: true,
        state: location.state
      });
    },
    [search, setSearch, first, location.state]
  );
  const turn = useCallback(
    (forward: boolean) => {
      // History updates before React commits a new spread. Fast consecutive
      // keys must turn from the latest destination, even during that gap.
      const params = new URLSearchParams(window.location.search);
      const current = params.has('page')
        ? pageNumber(params.get('page'), count)
        : page;
      const range = spread(current, count, wide);
      if (forward ? range.last < count : range.first > 1) {
        go(forward ? range.next : range.previous);
      }
    },
    [page, count, wide, go]
  );
  const { stage, book, style, zoomed, toggleZoom, reset } =
    usePageGestures(turn);

  useEffect(() => {
    const rule = matchMedia(landscape);
    function resize() {
      setWide(rule.matches);
    }
    rule.addEventListener('change', resize);
    return () => rule.removeEventListener('change', resize);
  }, []);

  useEffect(() => {
    trackEvent('magazine_read', {
      issue_number: issue.issue,
      edition: issue.language
    });
  }, [issue]);

  useEffect(() => {
    if (search.get('page') !== String(page)) go(page);
    rememberPosition(issue, page);
  }, [issue, page, search, go]);

  useEffect(() => {
    reset();
  }, [first, last, page, reset]);

  useEffect(() => {
    function keys(event: KeyboardEvent) {
      if (
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.defaultPrevented ||
        discussing ||
        document.querySelector('[aria-modal="true"],dialog[open]') ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable ||
            event.target.closest('input,textarea,select,[role="textbox"]')))
      )
        return;
      switch (event.key) {
        case 'ArrowLeft':
          turn(false);
          break;
        case 'ArrowRight':
          turn(true);
          break;
        case 'Home':
          go(1);
          break;
        case 'End':
          go(count);
          break;
        case 'Escape':
          reset();
          break;
        default:
          return;
      }
      event.preventDefault();
    }
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [count, discussing, go, reset, turn]);

  const zoomLabel = ko
    ? zoomed
      ? '화면에 맞추기'
      : '확대'
    : zoomed
      ? 'Fit to screen'
      : 'Zoom in';
  return (
    <main
      lang={issue.language}
      className={'tw-mag tw-reader' + (showLinks ? ' tw-hints' : '')}
    >
      <header>
        <Brand language={issue.language} />
        <Editions language={issue.language} />
        <div className="tw-tools">
          <button
            title={ko ? '링크 강조 표시' : 'Highlight links'}
            aria-label={ko ? '링크 강조 표시' : 'Highlight links'}
            aria-pressed={showLinks}
            onClick={() => setShowLinks(!showLinks)}
          >
            <Icon icon="link" />
          </button>
          <button title={zoomLabel} aria-label={zoomLabel} onClick={toggleZoom}>
            <Icon icon={zoomed ? 'minus' : 'plus'} />
          </button>
          <Download issue={issue} />
        </div>
      </header>
      <div className="tw-stage" ref={stage}>
        <div
          className="tw-book"
          ref={book}
          style={{
            ...style,
            width:
              'min(100cqw, ' +
              (100 * pages.length * pages[0].width) / pages[0].height +
              'cqh)'
          }}
        >
          <div
            key={first}
            className={'tw-turn' + (backwards ? ' tw-back' : '')}
          >
            {pages.map((sheet) => (
              <Sheet
                key={sheet.number}
                sheet={sheet}
                onPageLoaded={onPageLoaded}
                issue={issue}
                go={go}
                zoomed={zoomed}
              />
            ))}
          </div>
        </div>
      </div>
      <nav
        className="tw-pager"
        aria-label={ko ? '페이지 이동' : 'Page controls'}
      >
        <button
          aria-label={ko ? '이전 페이지' : 'Previous page'}
          disabled={first === 1}
          onClick={() => turn(false)}
        >
          <Icon icon="chevron-left" />
        </button>
        <button
          className="tw-page-button"
          title={ko ? '전체 보기' : 'All pages'}
          aria-label={ko ? '모든 페이지 보기' : 'Browse all pages'}
          onClick={() => {
            picker.current?.showModal();
            picker.current
              ?.querySelector('[aria-current]')
              ?.scrollIntoView({ block: 'center' });
          }}
        >
          <Icon icon="list" />
          <span aria-live="polite">
            {first}
            {first !== last && '–' + last} <span>/ {count}</span>
          </span>
        </button>
        <button
          aria-label={ko ? '다음 페이지' : 'Next page'}
          disabled={last === count}
          onClick={() => turn(true)}
        >
          <Icon icon="chevron-right" />
        </button>
        {story && !limited && (
          <a
            className="tw-story-link"
            href={'/subjects/' + story.subjectId}
            aria-haspopup="dialog"
            onClick={(event) => {
              if (
                event.altKey ||
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey
              )
                return;
              event.preventDefault();
              if (changingDiscussion.current || discussing) return;
              changingDiscussion.current = true;
              navigate(
                {
                  pathname: location.pathname,
                  search: location.search,
                  hash: location.hash
                },
                {
                  state: {
                    magazineDiscussion: { subjectId: story.subjectId, wide }
                  },
                  preventScrollReset: true
                }
              );
            }}
          >
            <Icon icon="comments" />
            {ko ? '이야기 나누기' : 'Discuss this story'}
          </a>
        )}
      </nav>
      {story && !limited && discussing && (
        <Discussion
          subjectId={story.subjectId}
          ko={ko}
          close={closeDiscussion}
          beginOpenPost={beginDiscussionExit}
        />
      )}
      <dialog
        className="tw-picker"
        ref={picker}
        aria-labelledby="tw-picker-title"
      >
        <header>
          <h2 id="tw-picker-title">
            {ko ? '창간호 · 전체 보기' : 'Issue 01 · All pages'}
          </h2>
          <button
            aria-label={ko ? '전체 보기 닫기' : 'Close pages'}
            onClick={() => picker.current?.close()}
          >
            <Icon icon="xmark" />
          </button>
        </header>
        <div className="tw-grid">
          {issue.pages.map((p) => (
            <button
              key={p.number}
              aria-current={p.number === page ? 'page' : undefined}
              aria-label={
                (ko ? p.number + '쪽' : 'Page ' + p.number) + ' · ' + p.title
              }
              onClick={() => {
                picker.current?.close();
                go(p.number);
              }}
            >
              {issue.issue === 1 ? (
                <Preview issueNumber={issue.issue} page={p} />
              ) : (
                <img
                  loading="lazy"
                  decoding="async"
                  src={p.thumbnail}
                  width={p.width}
                  height={p.height}
                  alt=""
                />
              )}
              {p.number}
            </button>
          ))}
        </div>
      </dialog>
    </main>
  );
}

function Sheet({
  sheet,
  onPageLoaded,
  issue,
  go,
  zoomed
}: {
  sheet: Page;
  onPageLoaded: (pageNumber: number) => void;
  issue: Issue;
  go: (number: number) => void;
  zoomed: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const counted = useRef(false);
  const navigate = useNavigate();
  const limited = useKeyContext((v) => !!v.myState.limitedAccountKind);
  const [childOnly, setChildOnly] = useState(false);
  return (
    <article
      className="tw-sheet"
      style={{ aspectRatio: sheet.width + '/' + sheet.height }}
      aria-label={sheet.title}
    >
      {failed ? (
        <button onClick={() => setFailed(false)}>
          {issue.language === 'ko'
            ? sheet.number + '쪽 다시 불러오기'
            : 'Reload page ' + sheet.number}
        </button>
      ) : (
        <>
          <img
            src={sheet.src}
            srcSet={sheet.srcSet}
            sizes={zoomed ? '1800px' : 'min(100vw,71vh)'}
            width={sheet.width}
            height={sheet.height}
            decoding="async"
            draggable={false}
            alt={sheet.title}
            onError={() => setFailed(true)}
            onLoad={() => {
              if (counted.current) return;
              counted.current = true;
              onPageLoaded(sheet.number);
            }}
          />
          <span className="tw-transcript">
            {issue.issue === 1
              ? onlineText(issue.issue, sheet.text)
              : sheet.text}
          </span>
          {issue.issue === 1 && (
            <ReaderCaptions
              issueNumber={issue.issue}
              number={sheet.number}
              language={issue.language}
            />
          )}
          {sheet.links
            .filter((link) => safeDestination(link.href))
            .map((link, i) => {
              const { x, y, w, h, href, label } = link;
              const { target, page } = resolvePageLink(
                href,
                issue,
                window.location.origin
              );
              return (
                <a
                  key={i}
                  href={target}
                  draggable={false}
                  aria-label={label}
                  title={label}
                  style={{
                    left: x + '%',
                    top: y + '%',
                    width: w + '%',
                    height: h + '%'
                  }}
                  onClick={(e) => {
                    // also when it opens in a new tab
                    if (page === null && !limited && href.startsWith('/')) rememberMagazineLaunch(target);
                    if (
                      e.defaultPrevented ||
                      e.metaKey ||
                      e.ctrlKey ||
                      e.shiftKey ||
                      e.altKey ||
                      !href.startsWith('/')
                    )
                      return;
                    e.preventDefault();
                    if (page !== null) {
                      go(page);
                    } else if (limited) {
                      setChildOnly(true);
                    } else {
                      const launch = launchDetails(href);
                      if (launch)
                        trackEvent('magazine_launch', {
                          issue_number: issue.issue,
                          page_number: sheet.number,
                          edition: issue.language,
                          ...launch
                        });
                      navigate(target);
                      captureMagazineLaunch(
                        e.nativeEvent,
                        issue.issue,
                        target,
                        issue.language
                      );
                    }
                  }}
                >
                  {issue.issue === 1 && (
                    <LaunchArt
                      issueNumber={issue.issue}
                      page={sheet}
                      language={issue.language}
                      link={link}
                    />
                  )}
                </a>
              );
            })}
          {childOnly && (
            <p className="tw-child-only" role="status">
              {issue.language === 'ko'
                ? '자녀의 계정으로 함께 열어 보세요.'
                : 'Open this together, on your child’s account.'}
              <button onClick={() => setChildOnly(false)}>
                {issue.language === 'ko' ? '확인' : 'OK'}
              </button>
            </p>
          )}
        </>
      )}
    </article>
  );
}
