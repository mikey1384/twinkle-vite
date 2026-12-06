import React from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import {
  getSatchelIconUri,
  getSatchelRarityMeta
} from '~/components/Satchel/itemArt';
import { ARENA } from './theme';
import { summarizeSoloCatalystStrip } from './soloCatalystDrops';
import type { ArenaSoloCatalystDropOdds } from './types';

export default function SoloCatalystDropStrip({
  odds,
  assisted,
  loading = false,
  tone = 'light'
}: {
  odds: ArenaSoloCatalystDropOdds | null | undefined;
  assisted: boolean;
  loading?: boolean;
  tone?: 'light' | 'dark';
}) {
  const summary = summarizeSoloCatalystStrip(odds, assisted, loading);
  const dark = tone === 'dark';

  if (summary.kind === 'loading') {
    return (
      <div
        className={cx(rootCls, dark ? darkRootCls : lightRootCls)}
        role="status"
      >
        <span className={statusPillCls}>
          <Icon icon="spinner" pulse /> Checking solo catalyst drop odds…
        </span>
      </div>
    );
  }

  if (
    summary.kind === 'assisted' ||
    summary.kind === 'capped' ||
    summary.kind === 'empty' ||
    summary.kind === 'unavailable'
  ) {
    return (
      <div
        className={cx(rootCls, dark ? darkRootCls : lightRootCls)}
        aria-label="Solo catalyst drops"
      >
        <div
          className={cx(
            calmPillCls,
            dark ? darkCalmPillCls : lightCalmPillCls
          )}
        >
          <Icon
            icon={summary.kind === 'assisted' ? 'users' : 'info-circle'}
          />
          <span>{summary.message}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cx(rootCls, dark ? darkRootCls : lightRootCls)}
      aria-label="Solo catalyst drop rates for this sitting"
    >
      <div className={headerRowCls}>
        <span className={cx(eyebrowCls, dark ? darkEyebrowCls : lightEyebrowCls)}>
          <Icon icon="sparkles" /> SOLO CATALYST BONUS
        </span>
        <span className={cx(tagCls, dark ? darkTagCls : lightTagCls)}>
          {summary.firstDefeat ? '1st Defeat Odds' : 'Repeat Odds (0.25×)'}
        </span>
      </div>
      <div className={ratesRowCls}>
        {summary.entries.map((entry) => {
          const meta = getSatchelRarityMeta(entry.rarity);
          return (
            <span
              key={entry.itemSlug}
              className={cx(chipCls, dark ? darkChipCls : lightChipCls)}
              style={{
                borderColor: meta.border
              }}
            >
              <img
                src={getSatchelIconUri(entry.itemSlug)}
                alt=""
                className={iconCls}
              />
              <span
                className={itemNameCls}
                style={{ color: dark ? meta.color : ARENA.ink }}
              >
                {entry.name}
              </span>
              <strong
                className={pctCls}
                style={{
                  color: dark ? '#ffffff' : '#1d1b18',
                  background: dark ? meta.badgeBg : meta.bg
                }}
              >
                {entry.pctLabel}
              </strong>
            </span>
          );
        })}
      </div>
    </div>
  );
}

const rootCls = css`
  width: 100%;
  box-sizing: border-box;
  border-radius: 10px;
  padding: 0.9rem 1.05rem;
  font-family: sans-serif;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
`;

const lightRootCls = css`
  background: #f8f6f1;
  border: 2px solid ${ARENA.line};
  color: ${ARENA.ink};
`;

const darkRootCls = css`
  background: #171422;
  border: 2.5px solid ${ARENA.ink};
  box-shadow: 3px 3px 0 ${ARENA.ink};
  color: #f6f3eb;
`;

const headerRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
`;

const eyebrowCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1.08rem;
  font-weight: 900;
  letter-spacing: 0.05em;
`;

const lightEyebrowCls = css`
  color: #7c4d00;
`;

const darkEyebrowCls = css`
  color: #ffd34d;
`;

const tagCls = css`
  font-size: 1rem;
  font-weight: 700;
  padding: 0.14rem 0.55rem;
  border-radius: 999px;
`;

const lightTagCls = css`
  background: #ebe4d5;
  color: #4f483d;
`;

const darkTagCls = css`
  background: #28223a;
  color: #d6ceef;
`;

const ratesRowCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
`;

const chipCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.35rem 0.65rem;
  border-radius: 8px;
  border: 1.5px solid;
  font-size: 1.18rem;
  line-height: 1.2;
`;

const lightChipCls = css`
  background: #ffffff;
`;

const darkChipCls = css`
  background: #211c30;
`;

const iconCls = css`
  width: 20px;
  height: 20px;
  image-rendering: pixelated;
  flex-shrink: 0;
`;

const itemNameCls = css`
  font-weight: 800;
`;

const pctCls = css`
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  padding: 0.12rem 0.45rem;
  border-radius: 6px;
  font-size: 1.15rem;
`;

const calmPillCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  font-size: 1.16rem;
  font-weight: 700;
  line-height: 1.35;
`;

const lightCalmPillCls = css`
  color: #5b5347;
`;

const darkCalmPillCls = css`
  color: #d4cce8;
`;

const statusPillCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.12rem;
  font-weight: 600;
  opacity: 0.85;
`;
