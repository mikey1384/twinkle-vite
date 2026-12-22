import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useAppContext } from '~/contexts';
import Modal from '~/components/Modal';
import ModalFooter from '~/components/Modal/Footer';
import { Color } from '~/constants/css';
import useCoinConfirm from '~/components/Build/Coins/useCoinConfirm';
import { LandOfferEditor } from '~/components/LandTrade';
import { applyCanonicalCoinsAndReconcile } from '~/helpers/canonicalUserCoins';
import PlotMap from './PlotMap';
import Summons from './Summons';
import {
  purchase,
  purchaseIntent,
  purchaseLimit,
  type Scope,
  type Market,
  type Mode
} from './market';

export default function FirestarMarket({
  userId,
  channelId,
  location,
  initialTab = 'land',
  onClose
}: Scope & {
  location: string;
  initialTab?: 'land' | 'trade';
  onClose: () => void;
}) {
  const requestMarket = useAppContext(
    (v) => v.requestHelpers.requestFirestarMarket
  );
  const loadCoins = useAppContext((v) => v.requestHelpers.loadCoins);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const { coinConfirmModal, requestCoinConfirm } = useCoinConfirm();
  const [summons, setSummons] = useState(initialTab === 'trade');
  useEffect(() => {
    setSummons(initialTab === 'trade');
  }, [initialTab]);
  useEffect(() => {
    setPlace(location);
  }, [location]);
  const [market, setMarket] = useState<Market>();
  const [place, setPlace] = useState(location);
  const [mode, setMode] = useState<Mode>('buy');
  const [selected, setSelected] = useState<string[]>([]);
  const [offers, setOffers] = useState<string[]>();
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState<ReturnType<typeof purchaseIntent>>();
  const live = useRef(false);
  const submitting = useRef(false);
  const region = market?.regions.find((r) => r.location === place);
  const limit =
    market && region
      ? mode === 'offer'
        ? market.offerLimit
        : purchaseLimit(market, region)
      : 0;
  const locked = busy || !!offers || !!pending;

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    requestMarket(userId, channelId, 'open', {})
      .then((data: Market) => {
        if (!cancelled) setMarket(data);
      })
      .catch((error: Error) => {
        if (!cancelled) setStatus(error.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, channelId, revision]);

  return (
    <>
      <Modal
        title="Firestar Atlas"
        size="lg"
        modalKey="FirestarAtlas"
        bodyPadding="1.2rem"
        isOpen
        onClose={() => {
          if (!busy && !offers) onClose();
        }}
      >
        <div className={styles}>
          <div className="controls">
            <button
              disabled={locked}
              aria-pressed={!summons}
              onClick={() => setSummons(false)}
            >
              Land
            </button>
            <button
              disabled={locked}
              aria-pressed={summons}
              onClick={() => setSummons(true)}
            >
              Trade summons
            </button>
          </div>
          {summons ? (
            <Summons userId={userId} channelId={channelId} />
          ) : (
            <>
              {status && <p role="status">{status}</p>}
              {loading ? (
                <p role="status">Checking land…</p>
              ) : !market ? (
                <button
                  className="secondary-action"
                  onClick={() => refresh('')}
                >
                  Try again
                </button>
              ) : (
                <>
                  <div className="controls">
                    <select
                      disabled={locked}
                      aria-label="Firestar region"
                      value={region?.location || ''}
                      onChange={(event) => {
                        setPlace(event.target.value);
                        choose([]);
                      }}
                    >
                      {!region && (
                        <option value="" disabled>
                          Choose a world
                        </option>
                      )}
                      {market.regions.map((r) => (
                        <option key={r.id} value={r.location}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                    <button disabled={locked} onClick={() => refresh('')}>
                      Refresh
                    </button>
                  </div>
                  {!region ? (
                    <p>
                      Land isn’t for sale in this world. Choose another world
                      above.
                    </p>
                  ) : (
                    <div className="layout">
                      <fieldset disabled={locked}>
                        <PlotMap
                          key={region.id}
                          userId={userId}
                          channelId={channelId}
                          market={market}
                          region={region}
                          mode={mode}
                          selected={selected}
                          disabled={locked}
                          onSelect={choose}
                        />
                      </fieldset>
                      <section>
                        <div className="controls">
                          <button
                            disabled={locked}
                            aria-pressed={mode === 'buy'}
                            onClick={() => changeMode('buy')}
                          >
                            Buy land
                          </button>
                          <button
                            disabled={locked}
                            aria-pressed={mode === 'offer'}
                            onClick={() => changeMode('offer')}
                          >
                            Offer
                          </button>
                        </div>
                        <p>
                          {mode === 'buy' ? (
                            <>
                              {region.starter && (
                                <>First plot free before builder payments. </>
                              )}
                              Extra plots cost{' '}
                              {market.plotCoins.toLocaleString()} Coins each.
                              Review includes builder payments.
                            </>
                          ) : (
                            <>
                              Set a price for each owner’s plot in private. Each
                              offer gets its own answer.
                            </>
                          )}
                        </p>
                        <p className="legend">★ Yours · ◆ Held · × Protected</p>
                        {selected.length > limit && (
                          <p role="alert">
                            {limit
                              ? 'Remove some plots to continue.'
                              : 'No more plots available at this price.'}
                          </p>
                        )}
                        {!!selected.length && (
                          <details>
                            <summary>Selected plots ({selected.length})</summary>
                            <div className="list selected-list">
                              {selected.map((key) => {
                                const [, x, z, x1, z1] = key.split(':');
                                return (
                                  <button
                                    key={key}
                                    disabled={locked}
                                    onClick={() =>
                                      choose(selected.filter((k) => k !== key))
                                    }
                                  >
                                    X {x} · Z {z}
                                    {x1 ? ` to ${x1}, ${z1}` : ''} ×
                                  </button>
                                );
                              })}
                            </div>
                          </details>
                        )}
                      </section>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
        {!summons && market && region && (
          <ModalFooter
            className={footerStyles}
            start={
              <b className="selection-count" aria-live="polite">
                {selected.length} of {limit} plots selected
              </b>
            }
            end={
              <>
                <button
                  type="button"
                  disabled={locked || !selected.length}
                  onClick={() => choose([])}
                >
                  Clear
                </button>
                <button
                  type="button"
                  className="primary"
                  disabled={
                    busy ||
                    !!offers ||
                    !selected.length ||
                    selected.length > limit
                  }
                  onClick={checkout}
                >
                  {busy
                    ? 'Checking…'
                    : pending
                      ? 'Check purchase'
                      : mode === 'offer'
                        ? 'Set prices'
                        : 'Review price'}
                </button>
              </>
            }
          />
        )}
      </Modal>
      {offers && (
        <LandOfferEditor
          viewerId={userId}
          keys={offers}
          onClose={(sent) => {
            setOffers(undefined);
            if (sent) refresh('Offers sent privately.');
          }}
        />
      )}
      {coinConfirmModal}
    </>
  );

  function changeMode(next: Mode) {
    if (next !== mode) {
      setMode(next);
      choose([]);
    }
  }
  function choose(keys: string[]) {
    setSelected(keys);
    setStatus('');
  }
  function refresh(message: string) {
    setSelected([]);
    setMarket(undefined);
    setLoading(true);
    setStatus(message);
    setRevision((r) => r + 1);
  }
  async function checkout() {
    if (
      !market ||
      !region ||
      submitting.current ||
      !selected.length ||
      selected.length > limit
    )
      return;
    if (mode === 'offer') return setOffers(selected);
    submitting.current = true;
    setBusy(true);
    setStatus('');
    let attempted = !!pending;
    let intent = pending;
    try {
      intent ??= purchaseIntent(selected, market, region, crypto.randomUUID());
      const receipt = await purchase(
        intent,
        userId,
        async (operation, body) => {
          if (!live.current) throw new Error('Map closed.');
          if (operation === 'purchase-batch') attempted = true;
          const data = await requestMarket(userId, channelId, operation, {
            ...body,
            version: market.version,
            reviewId: market.reviewId
          });
          if (operation === 'quote-batch' && data?.available) attempted = false;
          return data;
        },
        (request) =>
          live.current ? requestCoinConfirm(request) : Promise.resolve(false)
      );
      void applyCanonicalCoinsAndReconcile({
        coins: receipt.coins,
        userId,
        onSetUserState,
        loadCoins
      });
      if (!live.current) return;
      setPending(undefined);
      refresh(
        `Purchase confirmed · ${selected.length} ${selected.length === 1 ? 'plot' : 'plots'} · ${receipt.total.toLocaleString()} Coins`
      );
    } catch (error: any) {
      if (!live.current) return;
      if (attempted && (!error?.status || error.status >= 500)) {
        setPending(intent);
        setStatus('The receipt has not arrived. Check this purchase again.');
      } else {
        setPending(undefined);
        if (error?.code === 'build_coin_cancelled') return;
        if (error?.code === 'firestar_map_changed') refresh(error.message);
        else setStatus(error?.message || 'Check the map and try again.');
      }
    } finally {
      submitting.current = false;
      if (live.current) setBusy(false);
    }
  }
}

const buttonTokens = `
  button,
  input,
  select {
    font: inherit;
    color: var(--tw-ink, ${Color.darkBlueGray()});
    border-radius: 8px;
    min-height: 3.6rem;
    background: var(--tw-surface-2, ${Color.whiteGray()});
    border: 1px solid var(--tw-line, ${Color.borderGray()});
    padding: 0.6rem 1rem;
  }
  button,
  select {
    cursor: pointer;
    font-weight: 600;
    transition: background 0.15s ease, border-color 0.15s ease;
  }
  button[aria-pressed='true'],
  button.primary {
    color: ${Color.white()};
    background: ${Color.darkCyan()};
    border-color: ${Color.darkCyan()};
  }
  button:disabled {
    opacity: 0.55;
    cursor: default;
  }
  button:focus-visible,
  input:focus-visible,
  select:focus-visible {
    outline: 2px solid ${Color.darkCyan()};
    outline-offset: 2px;
  }
  @media (hover: hover) and (pointer: fine) {
    button:not(:disabled):not([aria-pressed='true']):not(.primary):hover {
      background: ${Color.highlightGray()};
      border-color: ${Color.darkerBorderGray()};
    }
    button.primary:not(:disabled):hover {
      background: ${Color.blueGreen()};
      border-color: ${Color.blueGreen()};
    }
  }
  @media (pointer: coarse) {
    button,
    input,
    select {
      min-height: 44px;
    }
  }
`;

const footerStyles = css`
  font-size: 1.4rem;
  color: var(--tw-ink, ${Color.darkBlueGray()});
  ${buttonTokens}
  .selection-count {
    font-size: 1.35rem;
    font-weight: 700;
    white-space: nowrap;
  }
  @media (max-width: 650px) {
    font-size: 1.3rem;
  }
`;

const styles = css`
  width: 100%;
  min-width: 0;
  display: grid;
  gap: 1rem;
  font-size: 1.4rem;
  line-height: 1.4;
  color: var(--tw-ink, ${Color.darkBlueGray()});
  background: transparent;
  fieldset,
  section {
    margin: 0;
    border: 0;
    padding: 0;
    min-width: 0;
    display: grid;
    gap: 0.85rem;
    align-content: start;
  }
  p {
    margin: 0;
    overflow-wrap: anywhere;
  }
  p[role='alert'] {
    color: ${Color.darkRed()};
    font-weight: 600;
  }
  .legend {
    font-size: 1.25rem;
    color: var(--tw-muted, ${Color.darkerGray()});
  }
  summary {
    cursor: pointer;
    font-weight: 600;
  }
  ${buttonTokens}
  .secondary-action {
    justify-self: start;
  }
  input[type='number'] {
    max-width: 8rem;
    padding: 0.45rem;
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 0.55rem;
    align-items: center;
  }
  .list {
    display: grid;
    gap: 0.6rem;
  }
  .selected-list {
    overflow-y: auto;
    max-height: 22rem;
  }
  .layout {
    display: grid;
    gap: 1.2rem;
    grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  }
  @media (max-width: 650px) {
    gap: 0.75rem;
    .layout {
      grid-template-columns: minmax(0, 1fr);
      gap: 0.8rem;
    }
    .layout section {
      display: contents;
    }
    .layout section .controls:first-child {
      order: -1;
    }
    font-size: 1.3rem;
  }
`;
