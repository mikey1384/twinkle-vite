import React from 'react';
import AICard from '~/components/AICard';
import AICardPreview from '~/components/AICardPreview';
import Icon from '~/components/Icon';
import GiftAppSettings from '~/components/Build/GiftAppSettings';
import TradeBuilds from '~/components/Build/TradeBuilds';
import SelectedGroupItem from '../SelectedGroupItem';
import { useChatContext } from '~/contexts';
import { getAICardDisplayWord } from '~/helpers/aiCardDisplay';
import { assetListClass } from './styles';
import type { TradeBundle } from './types';
import BatteryAsset from './BatteryAsset';
import {
  getSatchelIconUri,
  getSatchelRarityMeta
} from '~/components/Satchel/itemArt';
import { css, cx } from '@emotion/css';
import { useReplyCardPresentation } from '../Message/MessageBody/ReplyCardPresentation';

export default function AssetList({
  bundle,
  groupObjs,
  onInspectCard,
  onRemove,
  showCoins = true,
  showBattery = true,
  batteryExpiresAt = 0,
  batteryState = 'pending',
  nowMs = Date.now(),
  timeZone,
  showOwnership = true,
  settled = false,
  cancelled = false,
  gift
}: {
  bundle: TradeBundle;
  groupObjs: Record<number, any>;
  onInspectCard: (id: number) => void;
  onRemove?: (
    kind: 'card' | 'group' | 'app' | 'material' | 'projectShare',
    id: number | string
  ) => void;
  showCoins?: boolean;
  showBattery?: boolean;
  batteryExpiresAt?: number;
  batteryState?: 'pending' | 'listed' | 'received' | 'sent' | 'expired' | 'cancelled';
  nowMs?: number;
  timeZone?: string;
  showOwnership?: boolean;
  settled?: boolean;
  cancelled?: boolean;
  gift?: { partnerName: string; viewerIsRecipient: boolean };
}) {
  const inReply = useReplyCardPresentation();
  const cardObj = useChatContext((v) => v.state.cardObj);
  return (
    <div className={cx(assetListClass, inReply && replyAssetListClass)}>
      {showCoins && bundle.coins > 0 && (
        <div className="asset coins">
          <Icon icon="coins" />
          <span>
            {bundle.coins.toLocaleString('en-US')} <small>coins</small>
          </span>
        </div>
      )}
      {showBattery && !!bundle.battery && (
        <BatteryAsset
          units={bundle.battery}
          expiresAt={batteryExpiresAt}
          nowMs={nowMs}
          timeZone={timeZone}
          state={batteryState}
        />
      )}
      {bundle.cardIds.map((id) => {
        const card = bundle.cards?.find((card) => card.id === id) ||
          cardObj[id] || { id };
        const name = getAICardDisplayWord(card) || `AI card #${id}`;
        // the same card embed the home feed uses (Mikey 10-10: a card drawn
        // from scratch here looked out of place, and players never see
        // card levels)
        return (
          <div className="asset asset--card" key={`card-${id}`}>
            <AICardPreview
              card={card}
              artwork={<AICard card={card} compact />}
              density="target"
              brief
              framed={false}
              onClick={() => onInspectCard(id)}
            />
            {onRemove && (
              <div className="asset-actions">
                <button
                  className="remove"
                  aria-label={`Remove card ${name}`}
                  onClick={() => onRemove('card', id)}
                >
                  Remove
                </button>
              </div>
            )}
          </div>
        );
      })}
      {bundle.groupIds.map((id) => {
        const data =
          bundle.groups?.find((group) => group.id === id) || groupObjs[id];
        const group = {
          members: [],
          allMemberIds: [],
          ...data,
          id,
          channelName: data?.channelName || `Group #${id}`
        };
        return (
          <div className="asset" key={`group-${id}`}>
            <div className="asset-heading">
              <b>Group · #{id}</b>
              {onRemove && (
                <button
                  className="remove"
                  aria-label={`Remove group ${group.channelName}`}
                  onClick={() => onRemove('group', id)}
                >
                  Remove
                </button>
              )}
            </div>
            <SelectedGroupItem
              group={group}
              isLink={!onRemove}
              hideRemoveButton
              wrapTitle
              onDeselect={() => onRemove?.('group', id)}
              style={{ width: '100%', marginBottom: 0, border: 0, padding: 0 }}
            />
            {showOwnership && (
              <div className="ownership">
                Group ownership{' '}
                {cancelled
                  ? 'did not transfer'
                  : settled
                    ? 'transferred'
                    : 'transfers'}
              </div>
            )}
          </div>
        );
      })}
      {bundle.builds.map((build) => (
        <div className="asset asset--app" key={`app-${build.id}`}>
          <div className="asset-heading">
            <b>Lumine app · #{build.id}</b>
            {onRemove && (
              <button
                className="remove"
                aria-label={`Remove app ${build.title}`}
                onClick={() => onRemove('app', build.id)}
              >
                Remove
              </button>
            )}
          </div>
          <TradeBuilds builds={[build]} embedded />
          {showOwnership && (
            <div className="ownership">
              App ownership{' '}
              {cancelled
                ? 'did not transfer'
                : settled
                  ? 'transferred'
                  : 'transfers'}{' '}
              · workspace included
            </div>
          )}
          {gift && settled && build.giftState && (
            <GiftAppSettings
              buildId={Number(build.id)}
              state={build.giftState}
              partnerName={gift.partnerName}
              viewerIsRecipient={gift.viewerIsRecipient}
            />
          )}
        </div>
      ))}
      {(bundle.materials || []).map((mat) => {
        const meta = getSatchelRarityMeta(mat.rarity);
        const label = mat.name || mat.itemSlug.replace(/_/g, ' ');
        return (
          <div
            className={cx('asset', materialAssetCls)}
            key={`mat-${mat.itemSlug}`}
            title={mat.flavorText || label}
            style={{ borderColor: meta.border }}
          >
            {onRemove && (
              <div className="asset-heading">
                <b>Satchel material</b>
                <button
                  type="button"
                  className="remove"
                  aria-label={`Remove material ${label}`}
                  onClick={() => onRemove('material', mat.itemSlug)}
                >
                  Remove
                </button>
              </div>
            )}
            <div className="mat-row">
              <div
                className="mat-icon-frame"
                style={{ borderColor: meta.border }}
              >
                <img
                  src={getSatchelIconUri(mat.iconKey || mat.itemSlug)}
                  alt=""
                  className="mat-icon"
                />
              </div>
              <div className="mat-info">
                <div className="mat-title-line">
                  <strong className="mat-name">{label}</strong>
                  <span className="mat-qty">
                    ×{Number(mat.quantity).toLocaleString('en-US')}
                  </span>
                </div>
                <div className="mat-sub">
                  <span
                    className="mat-rarity"
                    style={{
                      color:
                        meta.color === '#f4f5fa' ? '#3a4a63' : meta.color,
                      background:
                        meta.color === '#f4f5fa' ? '#edf1f7' : '#18122b'
                    }}
                  >
                    {meta.label}
                  </span>
                  {mat.unavailable ? (
                    <span className="mat-unavail">No longer available</span>
                  ) : (
                    !onRemove && (
                      <span className="mat-kind">Satchel Material</span>
                    )
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
      {(bundle.projectShares || []).map((share) => {
        const label = share.title || `Project #${share.buildId}`;
        const pct =
          share.ownershipPct !== undefined
            ? share.ownershipPct
            : Number(((Number(share.shares || 0) / 1000) * 100).toFixed(1));
        return (
          <div
            className={cx('asset', projectShareAssetCls)}
            key={`share-${share.buildId}`}
          >
            <div className="asset-heading">
              <b>Project Shares</b>
              {onRemove && (
                <button
                  type="button"
                  className="remove"
                  aria-label={`Remove shares of ${label}`}
                  onClick={() => onRemove('projectShare', share.buildId)}
                >
                  Remove
                </button>
              )}
            </div>
            <div className="share-row">
              <div className="share-thumb">
                {share.thumbnailUrl ? (
                  <img src={share.thumbnailUrl} alt="" />
                ) : (
                  <Icon icon="chart-pie" />
                )}
              </div>
              <div className="share-info">
                <div className="share-title-line">
                  <strong className="share-title">{label}</strong>
                  <span className="share-count">
                    {Number(share.shares).toLocaleString('en-US')} sh ({pct}%)
                  </span>
                </div>
                <div className="share-sub">
                  {share.unavailable ? (
                    <span className="share-unavail">No longer live</span>
                  ) : (
                    <span>
                      Creator Royalties included
                      {share.founderPct
                        ? ` · Founder Seat ${share.founderPct}%`
                        : ''}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const projectShareAssetCls = css`
  background: #f8fbff;
  border-color: #bfdbfe;
  .share-row {
    display: flex;
    align-items: center;
    gap: 1rem;
  }
  .share-thumb {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    overflow: hidden;
    flex: 0 0 auto;
    border: 1px solid #bfdbfe;
    background: #eaf3fe;
    color: #1d4ed8;
    display: grid;
    place-items: center;
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }
  .share-info {
    flex: 1;
    min-width: 0;
  }
  .share-title-line {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.6rem;
    flex-wrap: wrap;
  }
  .share-title {
    font-size: 1.35rem;
    font-weight: 750;
    color: #0f172a;
  }
  .share-count {
    font-size: 1.25rem;
    font-weight: 750;
    color: #1d4ed8;
    background: #eaf3fe;
    border: 1px solid #bfdbfe;
    border-radius: 7px;
    padding: 0.15rem 0.6rem;
    white-space: nowrap;
  }
  .share-sub {
    margin-top: 0.25rem;
    font-size: 1.15rem;
    color: #475569;
  }
  .share-unavail {
    color: #b91c1c;
    font-weight: 700;
  }
`;

const materialAssetCls = css`
  background: #fafcff;
  .mat-row {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    min-width: 0;
  }
  .mat-icon-frame {
    width: 38px;
    height: 38px;
    border-radius: 0.7rem;
    border: 1.5px solid;
    background: #18122b;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  .mat-icon {
    width: 24px;
    height: 24px;
    image-rendering: pixelated;
  }
  .mat-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .mat-title-line {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .mat-name {
    font-size: 1.3rem;
    color: #1f2d42;
    overflow-wrap: anywhere;
  }
  .mat-qty {
    font-size: 1.2rem;
    font-weight: 800;
    color: #244b83;
    background: #e9f2ff;
    border-radius: 999px;
    padding: 0.1rem 0.55rem;
    font-variant-numeric: tabular-nums;
  }
  .mat-sub {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .mat-rarity {
    font-size: 1rem;
    font-weight: 800;
    padding: 0.1rem 0.5rem;
    border-radius: 999px;
  }
  .mat-kind {
    font-size: 1.1rem;
    color: #607087;
  }
  .mat-unavail {
    font-size: 1.1rem;
    font-weight: 700;
    color: #a12235;
  }
`;

const replyAssetListClass = css`
  gap: 0.6rem;
  .asset:not(.asset--card) {
    padding: 0.7rem;
  }
  .coins {
    font-size: 1.4rem;
  }
`;
