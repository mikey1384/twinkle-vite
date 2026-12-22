import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import Modal from '~/components/Modal';
import { Color } from '~/constants/css';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';

const Market = lazyWithRetry(() => import('./index'));

export interface FirestarMarketOpenRequest {
  location: string;
  tab: 'land' | 'trade';
}

export function FirestarMarketHost({
  userId,
  channelId,
  request,
  onClose
}: {
  userId: number;
  channelId: number;
  request: FirestarMarketOpenRequest | null;
  onClose: () => void;
}) {
  const [eventRequest, setEventRequest] =
    useState<FirestarMarketOpenRequest | null>(null);

  useEffect(() => {
    setEventRequest(null);
  }, [userId, channelId]);

  useEffect(() => {
    function handleOpen(event: Event) {
      const detail = (event as CustomEvent).detail;
      if (detail?.channelId === channelId && typeof detail.region === 'string') {
        const tab = detail.tab === 'trade' ? 'trade' : 'land';
        setEventRequest((previous) =>
          previous ?? { location: detail.region, tab }
        );
      }
    }
    window.addEventListener('twinkle:firestar-atlas-open', handleOpen);
    return () =>
      window.removeEventListener('twinkle:firestar-atlas-open', handleOpen);
  }, [channelId]);

  const active = request ?? eventRequest;
  if (!active) return null;

  return (
    <React.Suspense
      fallback={
        <Modal
          title={active.tab === 'trade' ? 'Trade summons' : 'Firestar Land'}
          isOpen
          onClose={() => {
            setEventRequest(null);
            onClose();
          }}
        >
          <p role="status">
            {active.tab === 'trade' ? 'Opening trades…' : 'Opening map…'}
          </p>
        </Modal>
      }
    >
      <Market
        userId={userId}
        channelId={channelId}
        location={active.location}
        initialTab={active.tab}
        onClose={() => {
          setEventRequest(null);
          onClose();
        }}
      />
    </React.Suspense>
  );
}

export default function FirestarEntry({
  userId,
  channelId
}: {
  userId: number;
  channelId: number;
}) {
  const [request, setRequest] = useState<FirestarMarketOpenRequest | null>(
    null
  );

  return (
    <>
      <button
        type="button"
        title="Firestar Map and summon trades"
        aria-label="Firestar Map"
        onClick={() => setRequest({ location: 'main', tab: 'land' })}
        className={css`
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          background: ${Color.darkCyan(0.1)};
          color: ${Color.darkCyan()};
          font: inherit;
          font-size: 1.3rem;
          font-weight: 700;
          line-height: 1;
          border: 1px solid ${Color.darkCyan(0.36)};
          border-radius: 8px;
          cursor: pointer;
          padding: 0 1rem;
          margin-right: 0.5rem;
          height: 3.6rem;
          min-height: 3.6rem;
          white-space: nowrap;
          transition: background 0.15s ease, border-color 0.15s ease;
          &:focus-visible {
            outline: 2px solid ${Color.darkCyan()};
            outline-offset: 2px;
          }
          @media (hover: hover) and (pointer: fine) {
            &:hover {
              background: ${Color.darkCyan(0.17)};
              border-color: ${Color.darkCyan(0.58)};
            }
          }
          @media (max-width: 650px) {
            padding: 0 0.75rem;
            min-width: 3.6rem;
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
        <span className="atlas-label">Firestar Map</span>
      </button>
      <FirestarMarketHost
        userId={userId}
        channelId={channelId}
        request={request}
        onClose={() => setRequest(null)}
      />
    </>
  );
}
