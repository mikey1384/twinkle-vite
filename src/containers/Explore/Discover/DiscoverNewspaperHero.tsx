import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { css, cx } from '@emotion/css';
import { latestMagazineIssue } from '~/containers/Magazine/issue';
import { getLocationPath } from '~/containers/Magazine/returnNavigation';
import { saveScrollAnchorForElement } from '~/helpers/hooks/useScrollAnchorRestoration';
import Icon from '~/components/Icon';
import {
  NewspaperMasthead,
  newsprintClass,
  newsKickerClass,
  newsHeadlineClass,
  newsDeckClass,
  newsQuoteClass
} from '~/containers/Newspaper/Newsprint';
import {
  formatUtcDateKey,
  getStoryPicture,
  normalizeNewspaperEdition,
  type NormalizedNewspaperEdition
} from '~/containers/Newspaper/helpers';
import type { DiscoverShelves } from '~/contexts/Explore/discoverSnapshot';
import { trackEvent } from '~/helpers/analytics';
import { getPlainPreviewText } from '~/helpers/stringHelpers';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';

const newsstandClass = css`
  container: newsstand / inline-size;
  width: 100%;
  & > div {
    display: grid;
    gap: clamp(1.4rem, 2cqi, 2.4rem);
    grid-template-columns: minmax(0, 1fr);
    @container newsstand (min-width: 1000px) {
      grid-template-columns: minmax(0, 1fr) 26%;
    }
  }
`;

const magazineClass = css`
  position: relative;
  display: grid;
  grid-template-columns: min(40%, 17rem) minmax(0, 1fr);
  align-items: center;
  align-content: center;
  gap: 0.5rem clamp(1.2rem, 4cqi, 3rem);
  padding: clamp(1.2rem, 2cqi, 2rem);
  background: #102344;
  color: #fff;
  border-radius: 5px;
  box-shadow: 0 3px 12px rgba(12, 30, 57, 0.12);
  & a {
    color: inherit;
    outline-offset: 3px;
    &:focus-visible {
      outline: 2px solid #ffda66;
    }
  }
  & > a:first-child {
    grid-row: 1 / 3;
    display: grid;
    place-items: center;
    width: 100%;
    aspect-ratio: 1800 / 2546;
    background: #193761;
    box-shadow:
      0 6px 14px #0006,
      1px 1px 0 #ffffffa6;
    border-radius: 2px;
    img {
      width: 100%;
      height: auto;
      display: block;
      border-radius: inherit;
    }
  }
  & > h2 {
    align-self: end;
    margin: 0;
    font-size: clamp(2rem, 5cqi, 3.2rem);
    line-height: 1.1;
    letter-spacing: -0.03em;
    color: #fff;
    overflow-wrap: anywhere;
  }
  & > div {
    align-self: start;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 1.4rem;
    a {
      display: inline-flex;
      align-items: center;
      gap: 0.65rem;
      min-height: 44px;
      color: #e0e8fb;
      font-size: max(13px, 1.3rem);
      font-weight: 650;
      outline-offset: 2px;
      &:first-child {
        color: #ffda66;
        font-size: max(14px, 1.45rem);
        font-weight: 800;
      }
    }
  }
  @container newsstand (min-width: 1000px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
    padding: 1.6rem 1.6rem 0.8rem;
    & > a:first-child {
      grid-row: auto;
      max-width: 27rem;
      justify-self: center;
    }
    & > h2:not([data-fallback]) {
      position: absolute;
      top: 0;
      left: 0;
      white-space: nowrap;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    & > div {
      justify-content: space-between;
      gap: 0 0.6rem;
    }
  }
`;

function MagazineFeature() {
  const [failed, setFailed] = useState(false);
  const location = useLocation();
  const read = `/magazine/${latestMagazineIssue}`;
  const cover = `/magazine-assets/${latestMagazineIssue}/01-`;
  const label = `Read Twinkle World Magazine, issue ${latestMagazineIssue}`;
  const returnState = { magazineReturnTo: getLocationPath(location) };
  const handleMagazineClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    trackHeroAction('magazine', 'magazine', 'magazine');
    if (
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      saveScrollAnchorForElement(event.currentTarget);
    }
  };
  return (
    <section className={magazineClass} aria-label="Twinkle World Magazine">
      <Link
        to={read}
        state={returnState}
        onClick={handleMagazineClick}
        aria-label={label}
      >
        {failed ? (
          <Icon icon="book-open" size="2x" />
        ) : (
          <img
            alt=""
            width={1800}
            height={2546}
            decoding="async"
            src={cover + '640.webp'}
            srcSet={`${cover}200.webp 200w, ${cover}640.webp 640w, ${cover}1200.webp 1200w`}
            sizes="(max-width: 500px) 39vw, (max-width: 999px) 170px, min(26vw, 270px)"
            onError={() => setFailed(true)}
          />
        )}
      </Link>
      <h2 data-fallback={failed || undefined}>Twinkle World</h2>
      <div>
        <Link to={read} state={returnState} onClick={handleMagazineClick}>
          Read Issue {latestMagazineIssue}
          <Icon icon="arrow-right" />
        </Link>
        <Link to="/magazine" state={returnState} onClick={handleMagazineClick}>
          Magazine shelf
        </Link>
      </div>
    </section>
  );
}

const paperClass = css`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: 100%;
  padding: 1.6rem var(--paper-gutter) 1.2rem;
  & :focus-visible {
    outline-color: var(--paper-red);
  }
`;

const columnsClass = css`
  display: grid;
  gap: 1.8rem;
  align-items: center;
  padding-block: clamp(1.8rem, 3cqi, 3rem);

  @container (min-width: 640px) {
    grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr);
    gap: var(--paper-gutter);
  }
`;

const leadClass = css`
  display: grid;
  justify-items: center;
  gap: 0.9rem;
  text-align: center;

  & > h3 {
    font-size: clamp(2.9rem, 7.8cqi, 4.6rem);
  }
  & > p {
    max-width: 52ch;
    text-wrap: balance;
  }
  &[href]:hover {
    text-decoration: none;
  }
  &[href]:hover > h3 {
    color: var(--paper-red);
  }
`;

const loadingClass = css`
  flex: 1;
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 1.5rem;
  min-height: 23rem;
  &::before,
  &::after {
    content: '';
    width: min(90%, 52rem);
    height: 2rem;
    background: var(--paper-rule);
    opacity: 0.3;
  }
  &::after {
    width: min(65%, 40rem);
    height: 1rem;
  }
`;

const excerptClass = css`
  display: -webkit-box;
  -webkit-line-clamp: 5;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const insideClass = css`
  display: grid;
  gap: 0.8rem;
  border-top: 1px solid var(--paper-rule);
  padding-top: 1.4rem;
  font: bold max(16px, 1.8rem) / 1.25 var(--paper-serif);
  & > span {
    font-family: var(--tw-font-ui);
  }
  & > p + p {
    padding-top: 0.8rem;
    border-top: 1px solid var(--paper-rule);
  }
  @container (min-width: 640px) {
    border-top: none;
    padding-top: 0;
    border-left: 1px solid var(--paper-rule);
    padding-left: var(--paper-gutter);
  }
`;

const artworkClass = css`
  width: 100%;
  aspect-ratio: 2 / 1;
  max-height: 24rem;
  padding: 0;
  border: 1px solid var(--paper-rule);
  background: #fffdf7;
  cursor: pointer;
  overflow: hidden;
  @container (min-width: 640px) {
    aspect-ratio: 16 / 10;
  }
  & > img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  & > img[data-kind='ai_card'],
  & > img[data-kind='arena_boss'] {
    object-fit: contain;
    padding: 6px;
  }
  & > img[data-kind='arena_boss'] {
    object-position: center 20%;
  }
`;

const actionsClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-evenly;
  gap: 0.5rem 1.5rem;
  border-top: 1px solid var(--paper-ink);
  padding-top: 1.3rem;

  & > a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    min-height: max(38px, 4rem);
    color: var(--paper-ink);
    font-size: max(12px, 1.35rem);
    font-weight: 700;
    transition: color 0.14s ease;
    &:hover {
      color: var(--paper-red);
    }
  }
  & > a:first-child {
    flex-basis: 100%;
    padding: 0.8rem 1.8rem;
    gap: 1rem;
    color: #fffdf7;
    background: var(--paper-red);
    box-shadow: 2px 3px 0 #702019;
    font-size: max(14px, 1.4rem);
    transition:
      background-color 0.14s ease,
      transform 0.08s ease,
      box-shadow 0.08s ease;
    &:hover {
      background: #92251e;
      text-decoration: none;
    }
    &:active {
      transform: translateY(2px);
      box-shadow: 1px 1px 0 #702019;
    }
  }
  @container (min-width: 560px) {
    gap: 2.4rem;
    padding-bottom: 0.5rem;
    & > a:first-child {
      flex-basis: auto;
      margin-right: auto;
    }
  }
`;

interface HeroProps {
  newspaper: DiscoverShelves['newspaper'];
  status: DiscoverShelves['newspaperStatus'];
}

const entryState = { newspaperEntrySurface: 'discover_hero' };

export default function DiscoverNewspaperHero(props: HeroProps) {
  return (
    <div className={newsstandClass} data-testid="discover-newsstand">
      <div>
        <Paper {...props} />
        <MagazineFeature />
      </div>
    </div>
  );
}

function Paper({ newspaper, status }: HeroProps) {
  const edition = useMemo(
    () =>
      newspaper?.edition?.edition
        ? normalizeNewspaperEdition(newspaper.edition)
        : null,
    [newspaper]
  );
  const loading = !edition && status === 'loading';

  return (
    <section
      className={cx(newsprintClass, paperClass)}
      data-testid="discover-newspaper-hero"
      aria-busy={loading}
    >
      <NewspaperMasthead
        compact
        title={edition?.masthead.brandTitle}
        date={edition ? formatUtcDateKey(edition.dateKey) : undefined}
        details={
          edition && (
            <>
              {edition.allStories.length}{' '}
              {edition.allStories.length === 1 ? 'story' : 'stories'}
              {edition.commentCount > 0 && (
                <>
                  {' '}
                  · {edition.commentCount}{' '}
                  {edition.commentCount === 1 ? 'response' : 'responses'}
                </>
              )}
            </>
          )
        }
      />
      {loading ? (
        <div className={loadingClass} role="status">
          <p className={newsDeckClass}>Loading today’s paper…</p>
        </div>
      ) : (
        <>
          {edition ? (
            <FrontPage edition={edition} />
          ) : (
            <div className={columnsClass}>
              <div className={leadClass}>
                <h3 className={newsHeadlineClass}>
                  Today’s paper is waiting for the presses
                </h3>
                <p className={newsDeckClass}>
                  Open the newsstand to start today’s edition.
                </p>
              </div>
              <div className={insideClass}>
                <span className={newsKickerClass}>Inside the paper</span>
                <p>
                  Community stories, new Lumine builds, reflections and daily
                  poll results.
                </p>
              </div>
            </div>
          )}
          <div className={actionsClass}>
            <Link
              to="/newspaper"
              state={entryState}
              onClick={() =>
                trackHeroAction('read_today', 'read_today', 'newspaper')
              }
            >
              <span>{edition ? 'Read Today’s Paper' : 'Open Newspaper'}</span>
              <Icon icon="arrow-right" />
            </Link>
            {edition && (
              <Link
                to="/newspaper?archive=1"
                state={entryState}
                onClick={() =>
                  trackHeroAction('past_issues', 'past_issues', 'newspaper')
                }
              >
                <Icon icon="history" />
                <span>Past Issues</span>
              </Link>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function FrontPage({ edition }: { edition: NormalizedNewspaperEdition }) {
  const navigate = useNavigate();
  const [imgFailedUrl, setImgFailedUrl] = useState('');
  const { masthead, pages, allStories } = edition;
  const front = pages.find((page) => page.key === 'front') || pages[0];
  const lead = front?.lead;
  const picture = getStoryPicture(lead);
  const imageUrl = picture?.url;
  const deck = masthead.deck || getPlainPreviewText(lead?.summary);
  const otherStories = allStories
    .filter((story) => story.headline !== lead?.headline)
    .slice(0, 2);

  useEffect(() => {
    setImgFailedUrl('');
  }, [imageUrl]);

  return (
    <div className={columnsClass}>
      <Link
        to="/newspaper"
        state={entryState}
        className={leadClass}
        onClick={() => trackHeroAction('lead_story', 'read_today', 'newspaper')}
      >
        <span className={newsKickerClass}>Front page</span>
        <h3 className={newsHeadlineClass}>{masthead.headline}</h3>
        {deck && (
          <p className={cx(newsDeckClass, !masthead.deck && excerptClass)}>
            {deck}
          </p>
        )}
      </Link>
      {imageUrl && imageUrl !== imgFailedUrl ? (
        <button
          type="button"
          className={artworkClass}
          aria-label={`Read ${masthead.headline}`}
          onClick={() => {
            trackHeroAction('lead_story', 'read_today', 'newspaper');
            navigate('/newspaper', { state: entryState });
          }}
        >
          <img
            src={imageUrl}
            alt={masthead.headline}
            data-kind={picture?.kind}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailedUrl(imageUrl)}
          />
        </button>
      ) : lead?.sourceQuote ? (
        <blockquote className={newsQuoteClass}>
          <span className={excerptClass}>“{lead.sourceQuote}”</span>
        </blockquote>
      ) : (
        <div className={insideClass}>
          <span className={newsKickerClass}>Also in today’s paper</span>
          {otherStories.length ? (
            otherStories.map((story) => <p key={story.key}>{story.headline}</p>)
          ) : (
            <p>
              Catch up on community stories, fresh Lumine builds and the reader
              poll.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function trackHeroAction(
  detail: 'read_today' | 'past_issues' | 'magazine' | 'lead_story',
  tab: 'read_today' | 'past_issues' | 'magazine',
  contentType: 'newspaper' | 'magazine'
) {
  reportFeatureHealth({
    feature: 'explore_engagement',
    outcome: 'hero_click',
    detail,
    attemptKey: `${detail}:${Date.now()}`
  });
  trackEvent('discover_select', {
    shelf: 'newspaper_hero',
    action: detail === 'lead_story' ? 'open' : 'cta',
    tab,
    content_type: contentType
  });
  if (contentType === 'newspaper') {
    trackEvent('explore_navigate', {
      tab: 'newspaper',
      entry_surface: 'hero'
    });
  }
}
