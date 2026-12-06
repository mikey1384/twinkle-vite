import React, { useEffect, useState } from 'react';
import { css, cx } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { getSatchelIconUri } from '~/components/Satchel/itemArt';
import { BOSSES, bossCardURL } from './bosses';
import {
  bossExpressionURL,
  bossSpriteBackdrop,
  getBossIntroScript,
  hasPilotExpressions
} from './bossIntroScripts';
import { ARENA } from './theme';
import type { ArenaSoloCatalystSlug } from './types';

const CATALYST_LABEL: Record<ArenaSoloCatalystSlug, string> = {
  solar_relic: 'Solar Relic',
  elite_prism: 'Elite Prism',
  rare_spark: 'Rare Spark'
};

export default function ArenaBossReactionCard({
  examKey,
  examNameEn,
  won,
  soloCatalystSlug
}: {
  examKey: string;
  examNameEn?: string;
  won: boolean;
  soloCatalystSlug?: ArenaSoloCatalystSlug | null;
}) {
  const [imgFallback, setImgFallback] = useState(false);
  useEffect(() => {
    setImgFallback(false);
  }, [examKey, won]);
  const boss = BOSSES[examKey];
  const bossColor = bossSpriteBackdrop(examKey, boss?.color || ARENA.sky);
  const bossName = boss?.nameEn || examNameEn || examKey;
  const bossNameKo = boss?.name || '';
  const isPilot = hasPilotExpressions(examKey);
  const expression = won ? 'respect' : 'warning';
  const script = getBossIntroScript(examKey, examNameEn);
  const portraitSrc = imgFallback
    ? bossCardURL(examKey)
    : bossExpressionURL(examKey, expression);

  return (
    <div
      className={cx(cardCls, won ? wonCardCls : lostCardCls)}
      role="region"
      aria-label={`${bossName} ${won ? 'victory' : 'defeat'} reaction`}
    >
      <div className={portraitBoxCls} style={{ background: bossColor }}>
        <img
          src={portraitSrc}
          alt={`${bossName} (${expression})`}
          className={cx(portraitImgCls, (!isPilot || imgFallback) && fallbackCropCls)}
          onError={() => setImgFallback(true)}
        />
      </div>
      <div className={bodyCls}>
        <div className={metaRowCls}>
          <strong className={nameCls}>
            {bossName}
            {bossNameKo && bossNameKo !== bossName && (
              <span className={nameKoCls}> · {bossNameKo}</span>
            )}
          </strong>
          <span className={cx(badgeCls, won ? wonBadgeCls : lostBadgeCls)}>
            {won ? 'VICTORY' : 'DEFEAT'}
          </span>
        </div>
        <p className={quoteCls}>
          “{won ? script.victoryLine : script.defeatLine}”
        </p>
        {won && soloCatalystSlug && (
          <div className={dropRowCls}>
            <span className={catalystBadgeCls}>
              <img
                src={getSatchelIconUri(soloCatalystSlug)}
                alt=""
                className={catalystIconCls}
              />
              <span>SOLO CATALYST DROP: {CATALYST_LABEL[soloCatalystSlug]}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

const cardCls = css`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 1.15rem;
  padding: 1rem 1.2rem;
  border-radius: 12px;
  border: 2.5px solid ${ARENA.ink};
  box-shadow: 4px 4px 0 ${ARENA.ink};
  font-family: sans-serif;
  text-align: left;
  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.9rem;
    padding: 0.85rem 0.95rem;
  }
`;

const wonCardCls = css`
  background: #f2fbf6;
`;

const lostCardCls = css`
  background: #fdf6f2;
`;

const portraitBoxCls = css`
  width: 7.4rem;
  height: 7.4rem;
  border-radius: 10px;
  border: 2.5px solid ${ARENA.ink};
  overflow: hidden;
  flex-shrink: 0;
  @media (max-width: ${mobileMaxWidth}) {
    width: 6.2rem;
    height: 6.2rem;
  }
`;

const portraitImgCls = css`
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
`;

const fallbackCropCls = css`
  object-position: center 22%;
`;

const bodyCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  min-width: 0;
  flex: 1;
`;

const metaRowCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
`;

const nameCls = css`
  font-size: 1.28rem;
  font-weight: 900;
  color: ${ARENA.ink};
`;

const nameKoCls = css`
  font-weight: 700;
  color: ${ARENA.inkSoft};
`;

const badgeCls = css`
  font-size: 1.1rem;
  font-weight: 900;
  letter-spacing: 0.06em;
  padding: 0.18rem 0.65rem;
  border-radius: 999px;
  color: #ffffff;
`;

const wonBadgeCls = css`
  background: #1f7a4d;
`;

const lostBadgeCls = css`
  background: #c9342b;
`;

const dropRowCls = css`
  display: flex;
  flex-wrap: wrap;
  margin-top: 0.15rem;
`;

const catalystBadgeCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1.12rem;
  font-weight: 900;
  letter-spacing: 0.04em;
  padding: 0.24rem 0.72rem;
  border-radius: 8px;
  background: #ffe27a;
  color: #1d1b18;
  border: 2px solid ${ARENA.ink};
  box-shadow: 2px 2px 0 ${ARENA.ink};
`;

const catalystIconCls = css`
  width: 18px;
  height: 18px;
  image-rendering: pixelated;
  flex-shrink: 0;
`;

const quoteCls = css`
  margin: 0;
  font-size: 1.32rem;
  line-height: 1.42;
  font-weight: 700;
  color: ${ARENA.ink};
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.2rem;
  }
`;
