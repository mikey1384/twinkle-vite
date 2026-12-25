import React from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import UsernameText from '~/components/Texts/UsernameText';
import { formatCoins } from '~/components/Market/formatters';
import { mobileMaxWidth } from '~/constants/css';
import { actionPanel } from './actionPanel';
import {
  formatHistoryDate,
  type CardAcquisition,
  type CardHistoryData,
  type CardHistoryEvent
} from './useCardHistory';

const EVENT_ICONS: Record<CardHistoryEvent['type'], string> = {
  summoned: 'wand-magic-sparkles',
  listed: 'tag',
  sold: 'coins',
  moved: 'exchange-alt'
};

export default function CardHistory({
  data,
  failed,
  myId,
  onRetry,
  onUserMenuShownChange
}: {
  data: CardHistoryData | null;
  failed: boolean;
  myId: number;
  onRetry: () => void;
  onUserMenuShownChange: (shown: boolean) => void;
}) {
  const sales = data
    ? data.events.filter((event) => event.type === 'sold' && Number(event.price) > 0).reverse()
    : [];

  return (
    <ErrorBoundary componentPath="components/Modals/AICardModal/CardHistory">
      <div
        className={`${actionPanel} ${panelClass}`}
        data-testid="ai-card-history"
      >
        {failed ? (
          <div className="state" role="alert">
            <span>Couldn’t load this card’s history.</span>
            <Button size="sm" onClick={onRetry}>
              Try again
            </Button>
          </div>
        ) : !data ? (
          <div className="state">
            <Loading />
          </div>
        ) : data.events.length === 0 ? (
          <div className="state">No history for this card yet.</div>
        ) : (
          <>
            {sales.length >= 2 && <SalesLine sales={sales} />}
            <ol>
              {data.events.map((event) => (
                <li key={event.key}>
                  <span className={`mark ${event.type}`} aria-hidden="true">
                    <Icon icon={EVENT_ICONS[event.type]} />
                  </span>
                  <div className="what">
                    <div>{renderEvent(event)}</div>
                    <small>
                      {event.timeStamp > 0 && (
                        <span>{formatHistoryDate(event.timeStamp)}</span>
                      )}
                      {event.type === 'moved' && <span>Trade or gift</span>}
                      {!!event.previousPrice && (
                        <span>was {formatCoins(event.previousPrice)}</span>
                      )}
                    </small>
                  </div>
                  {!!event.price && (
                    <b className={event.type}>
                      <Icon icon="coins" /> {formatCoins(event.price)}
                    </b>
                  )}
                </li>
              ))}
            </ol>
            {data.truncated && (
              <p className="older">Older changes aren’t shown.</p>
            )}
          </>
        )}
      </div>
    </ErrorBoundary>
  );

  function renderEvent(event: CardHistoryEvent) {
    const from = renderUser(event.user);
    if (event.type === 'summoned') return <>{from} summoned it</>;
    if (event.type === 'listed') {
      return (
        <>
          {from} {event.previousPrice ? 'changed the price' : 'listed it'}
        </>
      );
    }
    const to = renderUser(event.to || null);
    return event.type === 'sold' ? (
      <>
        {to} bought it from {from}
      </>
    ) : (
      <>
        {from} to {to}
      </>
    );
  }

  function renderUser(user: CardHistoryEvent['user']) {
    if (!user) return <b>Someone</b>;
    return (
      <UsernameText
        wordBreakEnabled
        onMenuShownChange={onUserMenuShownChange}
        displayedName={user.id === myId ? 'You' : user.username || undefined}
        user={{ id: user.id, username: user.username || '' } as any}
      />
    );
  }
}

/** "You paid 12,000 Coins · Mar 3": how the viewer came to own this card. */
export function AcquisitionLine({
  acquisition,
  onClick
}: {
  acquisition: CardAcquisition;
  onClick?: () => void;
}) {
  const text = (
    <>
      <Icon
        icon={
          EVENT_ICONS[acquisition.type === 'bought' ? 'sold' : acquisition.type]
        }
      />
      <span>
        {acquisition.type === 'bought' ? (
          <>
            You paid <b>{formatCoins(acquisition.price)} Coins</b>
          </>
        ) : acquisition.type === 'summoned' ? (
          'You summoned this card'
        ) : (
          'From a trade or gift'
        )}
        {acquisition.type !== 'summoned' && acquisition.timeStamp > 0 && (
          <>
            {' '}
            <small>{formatHistoryDate(acquisition.timeStamp)}</small>
          </>
        )}
      </span>
    </>
  );
  return onClick ? (
    <button
      type="button"
      className={acquisitionClass}
      data-testid="ai-card-acquisition"
      title="See this card’s history"
      onClick={onClick}
    >
      {text}
      <Icon icon="chevron-right" />
    </button>
  ) : (
    <div className={acquisitionClass} data-testid="ai-card-acquisition">
      {text}
    </div>
  );
}

function SalesLine({ sales }: { sales: CardHistoryEvent[] }) {
  const prices = sales.map((sale) => Number(sale.price));
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const points = prices.map((price, index) => ({
    x: 6 + (index / (prices.length - 1)) * 228,
    y: high === low ? 24 : 42 - ((price - low) / (high - low)) * 36
  }));
  return (
    <figure>
      <svg
        viewBox="0 0 240 48"
        role="img"
        aria-label={`Sold ${prices.length} times: ${prices
          .map((price) => formatCoins(price))
          .join(', then ')} Coins`}
      >
        <polyline
          points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
          fill="none"
          stroke="var(--tw-accent, #418ceb)"
          strokeWidth="2.25"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {points.map(({ x, y }, index) => (
          <circle
            key={sales[index].key}
            cx={x}
            cy={y}
            r="3.5"
            fill="var(--tw-accent, #418ceb)"
          />
        ))}
      </svg>
      <figcaption>
        Sold {prices.length} times
        <span>
          {low === high
            ? formatCoins(low)
            : `${formatCoins(low)} – ${formatCoins(high)}`}{' '}
          Coins
        </span>
      </figcaption>
    </figure>
  );
}

const panelClass = css`
  max-height: max(280px, 42vh);
  overflow-y: auto;
  color: var(--tw-body, #334155);
  font-size: 13px;
  line-height: 1.4;
  @media (max-width: ${mobileMaxWidth}) {
    max-height: max(220px, 38vh);
  }
  .state {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    text-align: center;
    color: var(--tw-muted, #64748b);
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 0;
  }
  li + li {
    border-top: 1px solid var(--tw-line, #e2e8f0);
  }
  .mark {
    flex-shrink: 0;
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    font-size: 11px;
    color: var(--tw-muted, #64748b);
    background: var(--tw-surface, #fff);
    border: 1px solid var(--tw-line, #e2e8f0);
    &.sold {
      color: #b45309;
    }
  }
  .what {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    > div > div {
      display: inline;
    }
  }
  small {
    display: block;
    font-size: 12px;
    color: var(--tw-muted, #64748b);
    span + span::before {
      content: ' · ';
    }
  }
  li > b {
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
    color: var(--tw-muted, #64748b);
    svg {
      font-size: 11px;
      color: #d97706;
    }
    &.sold {
      color: var(--tw-ink, #0f172a);
    }
  }
  figure {
    margin: 0 0 6px;
    padding: 10px 12px;
    border-radius: 9px;
    background: var(--tw-surface, #fff);
    border: 1px solid var(--tw-line, #e2e8f0);
    svg {
      display: block;
      width: 100%;
      max-height: 64px;
    }
  }
  figcaption {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 2px 8px;
    margin-top: 6px;
    font-size: 12px;
    font-weight: 600;
    color: var(--tw-muted, #64748b);
  }
  .older {
    margin: 6px 0 0;
    text-align: center;
    font-size: 12px;
    color: var(--tw-muted, #64748b);
  }
`;

const acquisitionClass = css`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  align-self: center;
  max-width: 100%;
  margin: 0;
  padding: 7px 12px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--tw-body, #334155);
  font: 500 13px/1.4 var(--tw-font-ui, sans-serif);
  text-align: center;
  > svg:first-child {
    color: #d97706;
  }
  b,
  small {
    white-space: nowrap;
  }
  small {
    margin-left: 3px;
    font-size: 12px;
    color: var(--tw-muted, #64748b);
  }
  > svg:last-child:not(:first-child) {
    font-size: 10px;
    opacity: 0.55;
  }
  button& {
    min-height: 44px;
    cursor: pointer;
    &:hover {
      background: var(--tw-well, #f1f5f9);
    }
    @media (max-width: ${mobileMaxWidth}) {
      gap: 5px;
      padding: 0 4px;
      font-size: 11px;
      color: var(--tw-muted, #64748b);
      /* The date is one tap away in History. */
      small {
        display: none;
      }
    }
  }
`;
