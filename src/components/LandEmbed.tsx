import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import Icon from '~/components/Icon';
import {
  embedCard,
  embedMedia,
  embedMeta,
  embedTitle
} from '~/components/embedCardStyles';
import { Color } from '~/constants/css';
import { useAppContext } from '~/contexts';
import { saveScrollAnchorForElement } from '~/helpers/hooks/useScrollAnchorRestoration';
import {
  landPeopleLine,
  landVisitState,
  type LandCard,
  type LandLink
} from '~/helpers/landLinks';

// Public, server-confirmed card data. Short-lived, so a sold land soon says so.
const FRESH_MS = 60_000;
const MAX_CARDS = 100;
interface Result {
  card: LandCard | null | undefined;
}
const cards = new Map<string, { at: number; request: Promise<Result> }>();

function requestCard(
  land: LandLink,
  load: (land: LandLink) => Promise<Result>
): Promise<Result> {
  const cached = cards.get(land.path);
  if (cached && Date.now() - cached.at < FRESH_MS) return cached.request;
  const request = load(land);
  cards.delete(land.path);
  cards.set(land.path, { at: Date.now(), request });
  if (cards.size > MAX_CARDS) cards.delete(cards.keys().next().value!);
  request.catch(() => {
    if (cards.get(land.path)?.request === request) cards.delete(land.path);
  });
  return request;
}

export default function LandEmbed({
  land,
  compact = false,
  appCard = null
}: {
  land: LandLink;
  compact?: boolean;
  // Shown when the server does not know land cards yet.
  appCard?: React.ReactNode;
}) {
  const loadLandCard = useAppContext((v) => v.requestHelpers.loadLandCard);
  const [result, setResult] = useState<
    (Partial<Result> & { path: string; failed?: boolean }) | null
  >(null);
  const [retry, setRetry] = useState(0);
  const [failedPicture, setFailedPicture] = useState('');
  const current = result?.path === land.path ? result : null;
  const card = current?.card;

  useEffect(() => {
    let active = true;
    requestCard(land, loadLandCard)
      .then(({ card }) => {
        if (active) setResult({ path: land.path, card });
      })
      .catch(() => {
        if (active) setResult({ path: land.path, failed: true });
      });
    return () => {
      active = false;
    };
    // Request helpers are context services, and the path names the whole link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [land.path, retry]);

  if (current && !current.failed && card === undefined && appCard)
    return <>{appCard}</>;

  if (current && !card) {
    return (
      <div
        className={`${landClass} land-embed--note`}
        role="note"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="land-embed__copy">
          <span className="land-embed__name">
            {current.failed
              ? 'This land couldn’t load'
              : 'This land has moved on'}
          </span>
          <span className="land-embed__meta">
            {current.failed
              ? 'Check your internet and try again.'
              : 'Its owner doesn’t have it any more.'}
          </span>
        </span>
        {current.failed && (
          <button
            type="button"
            className="land-embed__visit"
            onClick={(event) => {
              event.stopPropagation();
              setResult(null);
              setRetry((value) => value + 1);
            }}
            onKeyDown={(event) => event.stopPropagation()}
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  const name = card
    ? card.name || 'A player’s land'
    : 'Finding this land…';
  const people = landPeopleLine(card?.people || 0);
  const picture =
    card?.pictureUrl && card.pictureUrl !== failedPicture
      ? card.pictureUrl
      : null;

  return (
    <Link
      to={land.path}
      state={landVisitState(land)}
      className={`${landClass}${compact ? ' land-embed--compact' : ''}`}
      aria-label={card ? `Visit ${name}` : 'Visit this land'}
      aria-busy={!card}
      onClick={handleClick}
      onAuxClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.stopPropagation();
      }}
    >
      <span className="land-embed__picture" aria-hidden="true">
        {picture ? (
          <img
            src={picture}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailedPicture(picture)}
          />
        ) : (
          <Icon icon="map-marker-alt" />
        )}
      </span>
      <span className="land-embed__copy">
        <span className="land-embed__name">{name}</span>
        {card?.worldName && (
          <span className="land-embed__meta">
            {card.worldName}
          </span>
        )}
        {people && <span className="land-embed__meta">{people}</span>}
        <span className="land-embed__visit">Visit</span>
      </span>
    </Link>
  );

  function handleClick(event: React.MouseEvent<HTMLAnchorElement>) {
    event.stopPropagation();
    if (
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey &&
      event.button === 0
    )
      saveScrollAnchorForElement(event.currentTarget);
  }
}

const landClass = css`
  && {
    ${embedCard}
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1.4rem;
    width: 100%;
    max-width: 64rem;
    height: auto;
    text-align: left;
    text-decoration: none;
    white-space: normal;
    line-height: 1.35;
  }
  .land-embed__picture {
    ${embedMedia}
    flex: 1 1 22rem;
    display: flex;
    align-items: center;
    justify-content: center;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    background: #cfe6d3;
    color: #3f7d53;
    font-size: 3.6rem;
  }
  .land-embed__picture img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .land-embed__copy {
    flex: 1 1 20rem;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.4rem;
    min-width: 0;
  }
  .land-embed__name {
    ${embedTitle}
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .land-embed__meta {
    ${embedMeta}
  }
  .land-embed__visit {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-width: 12rem;
    min-height: 44px;
    margin-top: 0.8rem;
    padding: 0.6rem 2.4rem;
    border: 0;
    border-radius: 9px;
    background: ${Color.logoBlue()};
    color: #fff;
    font-family: inherit;
    font-size: max(1.5rem, 15px);
    font-weight: 700;
    cursor: pointer;
  }
  &.land-embed--compact {
    flex-wrap: nowrap;
    max-width: 48rem;
  }
  &.land-embed--compact .land-embed__picture {
    flex: 0 0 38%;
    aspect-ratio: 4 / 3;
  }
  &.land-embed--compact .land-embed__copy {
    flex: 1 1 0;
  }
  &.land-embed--compact .land-embed__visit {
    min-width: 0;
    margin-top: 0.4rem;
  }
  &.land-embed--note .land-embed__visit {
    margin-top: 0;
  }
`;
