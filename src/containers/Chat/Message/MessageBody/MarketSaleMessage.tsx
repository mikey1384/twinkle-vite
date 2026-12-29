import React from 'react';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { getSatchelIconUri } from '~/components/Satchel/itemArt';
import { Color } from '~/constants/css';
import { tradeTargetPath } from '~/containers/Explore/Trade/queryParams';
import {
  tradedThingName,
  type MarketSalePayload
} from '~/helpers/marketSaleNotice';
import { SaleNotice } from './MarketNotice';

export default function MarketSaleMessage({
  myId,
  myUsername,
  partner,
  sale,
  senderId,
  timeStamp
}: {
  myId: number;
  myUsername: string;
  partner: { id: number; username: string };
  sale: MarketSalePayload;
  senderId: number;
  timeStamp: number;
}) {
  const navigate = useNavigate();
  const me = { id: myId, username: myUsername };
  return (
    <SaleNotice
      myId={myId}
      buyer={sale.buyerId === myId ? me : partner}
      seller={sale.sellerId === myId ? me : partner}
      soldBySeller={senderId === sale.sellerId}
      what={tradedThingName(sale)}
      price={sale.coins}
      timeStamp={timeStamp}
      art={
        sale.itemSlug ? (
          <img
            src={getSatchelIconUri(sale.iconKey)}
            alt=""
            className={css`
              width: 4rem;
              height: 4rem;
              object-fit: contain;
              image-rendering: pixelated;
            `}
          />
        ) : (
          <Icon
            icon="chart-pie"
            style={{ fontSize: '3rem', color: Color.darkerGray() }}
          />
        )
      }
      onOpen={() =>
        navigate(
          tradeTargetPath(
            sale.itemSlug
              ? { category: 'materials', targetId: sale.itemSlug }
              : { category: 'project_shares', targetId: sale.buildId }
          )
        )
      }
    />
  );
}
