import React from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import {
  getSatchelIconUri,
  getSatchelRarityLightMeta,
  SATCHEL_ICONS,
  SATCHEL_RARITY_LIGHT_META
} from '~/components/Satchel/itemArt';
import type {
  MarketTapeItem,
  MaterialTrendingItem
} from '~/components/Satchel/types';
import MarketCardArt, { MarketCardQuality } from './MarketCardArt';

export default function MarketCollectibleRow({
  item,
  price,
  detail,
  children
}: {
  item: MaterialTrendingItem | MarketTapeItem;
  price: string | null;
  detail: string;
  children: React.ReactNode;
}) {
  const sale = 'category' in item;
  const card = sale && item.category === 'ai_cards' ? item.aiCard : undefined;
  const material = sale
    ? item.category === 'materials'
      ? item.material
      : undefined
    : item;
  const icon = material?.iconKey || material?.itemSlug;
  const rarity = material?.rarity?.toLowerCase();
  const tier =
    rarity && Object.hasOwn(SATCHEL_RARITY_LIGHT_META, rarity)
      ? getSatchelRarityLightMeta(rarity)
      : undefined;
  const category = !sale
    ? null
    : item.category === 'ai_cards'
      ? 'AI Card'
      : item.category === 'materials'
        ? 'Material'
        : 'Shares';
  return (
    <div className={rowClass}>
      {card ? (
        <div className={cardArtClass}>
          <MarketCardArt card={card} width={44} />
        </div>
      ) : (
        <span
          className={artClass}
          style={{
            color: tier?.color,
            borderColor: tier?.border,
            background: tier?.bg
          }}
        >
          {icon && Object.hasOwn(SATCHEL_ICONS, icon) ? (
            <img src={getSatchelIconUri(icon)} alt="" />
          ) : (
            <Icon
              icon={
                !sale || item.category === 'materials'
                  ? 'cubes'
                  : item.category === 'ai_cards'
                    ? 'sparkles'
                    : 'briefcase'
              }
            />
          )}
        </span>
      )}
      <div className={copyClass}>
        <strong>{sale ? item.label : item.name}</strong>
        <div className={lineClass}>
          {tier && (
            <span
              className={badgeClass}
              style={{ color: tier.color, background: tier.badgeBg }}
            >
              {tier.label}
            </span>
          )}
          {card && <MarketCardQuality card={card} />}
          <span>{category || detail}</span>
          {sale && item.category !== 'ai_cards' && item.material?.quantity !== 1 && (
            <span>{item.sublabel}</span>
          )}
        </div>
        <div className={lineClass}>
          {price == null ? (
            'No price yet'
          ) : (
            <>
              {!sale && (
                <span>{item.floorPrice != null ? 'From' : 'Last sale'}</span>
              )}
              <span
                className={priceClass}
                role="img"
                aria-label={`${price} Coins`}
              >
                <Icon icon="coins" style={{ color: '#d97706' }} />
                {price}
              </span>
            </>
          )}
          {children}
          {sale && <span className={timeClass}>{detail}</span>}
        </div>
      </div>
    </div>
  );
}

const rowClass = css`
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 9px 10px;
  min-width: 0;
  width: 100%;
  line-height: 1.3;
  color: #475569;
  font-size: 12px;
`;

const cardArtClass = css`
  display: grid;
  place-items: center;
  flex: 0 0 56px;
`;

const artClass = css`
  flex: none;
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  background: var(--tw-accent-tint, #eff6ff);
  color: var(--tw-accent-ink, #1d4ed8);
  border: 2px solid var(--tw-accent-border, #bfdbfe);
  box-shadow: inset 0 -3px 0 rgb(15 23 42 / 7%);
  border-radius: 13px;
  font-size: 2rem;
  img {
    width: 42px;
    height: 42px;
    object-fit: contain;
    image-rendering: pixelated;
    filter: drop-shadow(0 2px 0 rgb(15 23 42 / 13%));
  }
`;

const copyClass = css`
  display: grid;
  flex: 1;
  gap: 4px;
  min-width: 0;
  overflow-wrap: anywhere;
  strong {
    font-weight: 800;
    font-size: 14px;
    color: #0f172a;
  }
`;

const lineClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 7px;
`;

const badgeClass = css`
  border-radius: 6px;
  font-weight: 800;
  font-size: 11.5px;
  padding: 2px 6px;
  text-transform: capitalize;
`;

const priceClass = css`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #0f172a;
  font-size: 13px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  svg {
    font-size: 11.5px;
  }
`;

const timeClass = css`
  margin-inline-start: auto;
`;
