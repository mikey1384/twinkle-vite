import React, { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { useKeyContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { getSatchelIconUri } from './itemArt';
import type { AuctionCategory } from './AuctionHousePanel';
import TwinkleTradeWorkspace, {
  type SatchelModalInitialTab
} from './TwinkleTradeWorkspace';

export type { SatchelModalInitialTab };

export default function SatchelModal({
  isOpen,
  initialTab = 'satchel',
  initialAuctionCategory = 'materials',
  initialRecipeSlug,
  modalLevel,
  onClose,
  onInspectCard
}: {
  isOpen: boolean;
  initialTab?: SatchelModalInitialTab;
  initialAuctionCategory?: AuctionCategory;
  initialRecipeSlug?: string | null;
  modalLevel?: number;
  onClose: () => void;
  onInspectCard?: (cardId: number) => void;
}) {
  const navigate = useNavigate();
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins) ?? 0;
  const [inkDustBalance, setInkDustBalance] = useState(0);
  const [inspectedCardId, setInspectedCardId] = useState<number | null>(null);

  const handleNavigateExternal = useCallback(
    (path: string) => {
      onClose();
      navigate(path);
    },
    [navigate, onClose]
  );

  return (
    <Modal
      modalKey="TwinkleSatchel"
      isOpen={isOpen}
      size="xl"
      modalLevel={modalLevel}
      bodyPadding={0}
      bodyClassName={modalBodyCls}
      title="Twinkle Trade"
      onClose={inspectedCardId ? () => {} : onClose}
      footer={
        <div className={footerRowCls}>
          <div className={footerBalancesCls}>
            <span className="footer-stat">
              <Icon icon="coins" style={{ color: '#d97706' }} />
              <strong>{addCommasToNumber(twinkleCoins)}</strong> Coins
            </span>
            <span className="footer-sep" aria-hidden="true">
              ·
            </span>
            <span className="footer-stat">
              <img
                src={getSatchelIconUri('ink_dust')}
                alt=""
                className="footer-icon"
              />
              <strong>{addCommasToNumber(inkDustBalance)}</strong> Ink Dust
            </span>
          </div>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <TwinkleTradeWorkspace
        mode="modal"
        isActive={isOpen}
        initialTab={initialTab}
        initialAuctionCategory={initialAuctionCategory}
        initialRecipeSlug={initialRecipeSlug}
        onInspectCard={onInspectCard}
        onNavigateExternal={handleNavigateExternal}
        onInkDustBalanceChange={setInkDustBalance}
        onInspectedCardChange={setInspectedCardId}
      />
    </Modal>
  );
}

const modalBodyCls = css`
  background: #f5f7fa;
  border-top: 1px solid #e2e8f0;
  border-bottom: 1px solid #e2e8f0;
`;

const footerRowCls = css`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
`;

const footerBalancesCls = css`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 14px;
  color: #334155;
  font-variant-numeric: tabular-nums;
  .footer-stat {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    strong {
      color: #0f172a;
    }
  }
  .footer-sep {
    color: #cbd5e1;
  }
  .footer-icon {
    width: 18px;
    height: 18px;
    image-rendering: pixelated;
  }
`;
