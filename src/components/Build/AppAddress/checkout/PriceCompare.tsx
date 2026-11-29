import React, { useState } from 'react';
import { css } from '@emotion/css';
import { checkedDate, type PriceComparisonView } from './model';

// The same domain at the big domain sites (Mikey 11-30: "the focus is to show
// them how cheaper we are"). The server lists only sites priced above ours,
// highest first; Porkbun and Cloudflare are never compared. One component for
// the checkout and the parent's page, so both always say the same thing.

const VISIBLE = 4;

export interface PriceCompareLabels {
  title: (tld: string) => string;
  us: string; // "Twinkle" / "트윈클닷컴"
  setup: string; // "setup included"
  save: (percent: number) => string; // "Save up to 32% a year"
  more: (count: number) => string; // "Show 3 more sites"
  less: string;
  note: (date: string) => string;
  pricier: (amount: string) => string; // "+$3.19"
  lang: 'ko' | 'en';
}

// the saving against the priciest listed site, as a share of its price
export function savingsPercent(comparison: PriceComparisonView, ourCents: number) {
  if (typeof comparison.savingsPercentMax === 'number') return Math.max(0, Math.floor(comparison.savingsPercentMax));
  const top = Math.max(0, ...comparison.sites.map((s) => s.renewalCents));
  if (!(top > ourCents) || !(ourCents > 0)) return 0;
  return Math.floor(((top - ourCents) / top) * 100);
}

// the names the honest line may use: only sites really priced above ours
export function cheaperThanNames(comparison: PriceComparisonView | null | undefined, ourCents: number) {
  if (!comparison) return [];
  const listed = comparison.sites.filter((s) => s.renewalCents > ourCents).map((s) => s.name);
  const allowed = comparison.cheaperThan ? listed.filter((name) => comparison.cheaperThan!.includes(name)) : listed;
  return Array.from(new Set(allowed));
}

const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export default function PriceCompare({
  comparison,
  priceCents,
  labels,
  stopClicks = false
}: {
  comparison: PriceComparisonView;
  priceCents: number;
  labels: PriceCompareLabels;
  stopClicks?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const sites = comparison.sites.filter((s) => s.renewalCents > priceCents);
  if (!sites.length) return null;
  const shown = open || sites.length <= VISIBLE + 1 ? sites : sites.slice(0, VISIBLE);
  const hidden = sites.length - shown.length;
  const save = savingsPercent(comparison, priceCents);
  const stop = (event: React.MouseEvent) => {
    if (stopClicks) event.stopPropagation();
  };
  return (
    <div className={boxClass}>
      <div className={headClass}>
        <span>{labels.title(comparison.tld)}</span>
        {save >= 5 && <em>{labels.save(save)}</em>}
      </div>
      <ul>
        <li data-us="">
          <span>
            {labels.us} <small>· {labels.setup}</small>
          </span>
          <b>{usd(priceCents)}</b>
        </li>
        {shown.map((site) => (
          <li key={site.name}>
            <a href={site.url} target="_blank" rel="noopener noreferrer" onClick={stop}>
              {site.name} ↗
            </a>
            <span>
              <i>{labels.pricier(usd(site.renewalCents - priceCents))}</i>
              {usd(site.renewalCents)}
            </span>
          </li>
        ))}
      </ul>
      {(hidden > 0 || open) && sites.length > VISIBLE + 1 && (
        <button
          type="button"
          className={moreClass}
          onClick={(event) => {
            stop(event);
            setOpen((v) => !v);
          }}
        >
          {open ? labels.less : labels.more(hidden)}
        </button>
      )}
      <p>{labels.note(checkedDate(comparison.checkedAt, labels.lang))}</p>
    </div>
  );
}

const boxClass = css`
  margin: 14px 0 4px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #f4f6fb;
  ul {
    list-style: none;
    margin: 8px 0 0;
    padding: 0;
    display: grid;
    gap: 5px;
  }
  li {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 10px;
    font-size: 14px;
    color: #4a5060;
  }
  li > span:last-child {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  li i {
    font-style: normal;
    font-size: 12px;
    font-weight: 700;
    color: #b45309;
    margin-right: 8px;
  }
  li[data-us] {
    font-weight: 800;
    color: #1f2937;
  }
  li small {
    font-weight: 600;
    color: #6b7280;
  }
  a {
    color: #3b5bdb;
    text-decoration: none;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  a:hover {
    text-decoration: underline;
  }
  p {
    margin: 8px 0 0;
    font-size: 12px;
    line-height: 1.4;
    color: #6b7280;
  }
`;

const headClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  span {
    font-size: 13px;
    font-weight: 800;
    color: #1f2937;
  }
  em {
    font-style: normal;
    font-size: 12px;
    font-weight: 800;
    color: #0f7a3d;
    background: #e3f6ea;
    border-radius: 999px;
    padding: 3px 9px;
  }
`;

const moreClass = css`
  margin-top: 6px;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  color: #3b5bdb;
  cursor: pointer;
  &:hover {
    text-decoration: underline;
  }
`;
