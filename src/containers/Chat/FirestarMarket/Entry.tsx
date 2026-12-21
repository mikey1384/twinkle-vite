import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import Modal from '~/components/Modal';
import { Color, mobileMaxWidth } from '~/constants/css';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';

const Market = lazyWithRetry(() => import('./index'));

export default function FirestarEntry({
  userId,
  channelId
}: {
  userId: number;
  channelId: number;
}) {
  const [location, setLocation] = useState<string | null>(null);
  useEffect(() => {
    function open(event: Event) {
      const detail = (event as CustomEvent).detail;
      if (detail?.channelId === channelId && typeof detail.region === 'string')
        setLocation((previous) => previous ?? detail.region);
    }
    window.addEventListener('twinkle:firestar-atlas-open', open);
    return () =>
      window.removeEventListener('twinkle:firestar-atlas-open', open);
  }, [channelId]);

  return (
    <>
      <button
        type="button"
        title="Firestar Atlas and summon trades"
        aria-label="Firestar Atlas"
        onClick={() => setLocation('main')}
        className={css`
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          background: ${Color.darkCyan(0.11)};
          color: ${Color.darkCyan()};
          font: inherit;
          font-weight: 700;
          border: 1px solid ${Color.darkCyan(0.38)};
          border-radius: 8px;
          cursor: pointer;
          padding: 0.55rem 0.85rem;
          margin-right: 0.45rem;
          min-height: 3.4rem;
          white-space: nowrap;
          transition: background 0.15s ease, border-color 0.15s ease;
          &:focus-visible {
            outline: 2px solid ${Color.darkCyan()};
            outline-offset: 2px;
          }
          @media (hover: hover) and (pointer: fine) {
            &:hover {
              background: ${Color.darkCyan(0.18)};
              border-color: ${Color.darkCyan(0.6)};
            }
          }
          @media (max-width: ${mobileMaxWidth}) {
            padding: 0.45rem 0.7rem;
            margin-right: 0.35rem;
            .atlas-label {
              display: none;
            }
          }
          @media (pointer: coarse) {
            min-height: 44px;
            min-width: 44px;
          }
        `}
      >
        <Icon icon="compass" />
        <span className="atlas-label">Atlas</span>
      </button>
      {location && (
        <React.Suspense
          fallback={
            <Modal
              title="Firestar Atlas"
              isOpen
              onClose={() => setLocation(null)}
            >
              <p role="status">Opening map…</p>
            </Modal>
          }
        >
          <Market
            userId={userId}
            channelId={channelId}
            location={location}
            onClose={() => setLocation(null)}
          />
        </React.Suspense>
      )}
    </>
  );
}
