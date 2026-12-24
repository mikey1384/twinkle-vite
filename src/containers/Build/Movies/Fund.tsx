import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { css } from '@emotion/css';
import { AddShots } from './Battery';
import {
  useMovies,
  type FundingAction,
  type ProductionFund
} from './api';
import { shotCount, shotsIn } from './shots';
import { page, panel } from './styles';

const usd = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const kinds = {
  battery: 'Battery added',
  sponsor: 'Test sponsorship',
  reserve: 'Shot started filming',
  release: 'Battery came back',
  spend: 'Take finished',
  refund: 'Sponsorship reversed'
};

export default function Fund({
  userId,
  id,
  demo = false
}: {
  userId: number;
  id: number;
  demo?: boolean;
}) {
  const { fund, updateFund } = useMovies(userId, id);
  const { search } = useLocation();
  const checkout = new URLSearchParams(search).get('checkout');
  const [data, setData] = useState<ProductionFund>();
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState<FundingAction>();
  const [cycle, reload] = useState(0);
  const [error, fail] = useState('');
  const [notice, say] = useState('');
  const [amount, choose] = useState(500);
  const [credit, setCredit] = useState(false);
  const active = useRef(false);
  const readSerial = useRef(0);
  const redirectTimer = useRef<number | undefined>(undefined);
  const pending = useRef(false);
  const open = Boolean(data?.goalCents);
  const shotUnits = data?.shotUnits;
  useEffect(() => {
    active.current = true;
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) resumeCheckout();
    }
    window.addEventListener('pageshow', onShow);
    return () => {
      active.current = false;
      window.removeEventListener('pageshow', onShow);
      clearTimeout(redirectTimer.current);
      redirectTimer.current = undefined;
    };
  }, []);
  useEffect(() => {
    const reads = readSerial;
    const serial = ++reads.current;
    let timer: number,
      round = 0;
    async function load() {
      if (reads.current !== serial || pending.current) return;
      try {
        const response = await fund();
        if (serial !== reads.current) return;
        setData(response);
        fail('');
      } catch (err: any) {
        if (serial !== reads.current) return;
        if (
          [401, 403, 404].includes(err.response?.status) ||
          err.code === 'account_changed'
        ) {
          setData(undefined);
          setRetry(undefined);
          fail('This fund isn’t available. Check the link or try again.');
          return;
        }
        fail('Can’t refresh this fund. Please try again.');
      }
      if (checkout === 'returned' && round++ < 6)
        timer = window.setTimeout(load, 5000);
    }
    void load();
    return () => {
      reads.current++;
      clearTimeout(timer);
    };
    // Account and movie changes remount this view. Request helpers change every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cycle, checkout]);

  return (
    <div className={page}>
      {data?.team && !demo && (
        <Link to={'/build/movies/' + id}>← Back to Studio</Link>
      )}
      <div className={panel + ' ' + design}>
        <div className="line">
          <strong>Movie Battery</strong>
          <button
            className="tool"
            disabled={busy}
            onClick={() => reload((c) => c + 1)}
          >
            Refresh
          </button>
        </div>
        {checkout === 'returned' && (
          <p role="status">
            Back from test checkout. Confirmed credits appear here after payment
            verification.
          </p>
        )}
        {checkout === 'cancelled' && <p>Test checkout cancelled.</p>}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {retry && (
          <div className="line">
            <button
              className="tool"
              disabled={busy}
              onClick={() => submit(retry)}
            >
              Retry the same request
            </button>
            <button
              className="tool"
              disabled={busy}
              onClick={() => {
                setRetry(undefined);
                setCredit(false);
                say(
                  'Retry dismissed. Check fund activity before starting another request.'
                );
                reload((c) => c + 1);
              }}
            >
              Dismiss retry
            </button>
          </div>
        )}
        {!data && !error && <p>Loading…</p>}
        {data && (
          <>
            <div className="total">
              <h1>{data.title}</h1>
              {shotUnits && (
                <strong>
                  {shotCount(shotsIn(data.batteryUnits, shotUnits))} chipped in
                </strong>
              )}
              <p>
                {data.team && shotUnits
                  ? shotCount(shotsIn(data.spendableUnits, shotUnits)) + ' left'
                  : open
                    ? 'Help make this movie.'
                    : 'Not taking Battery right now.'}
              </p>
            </div>
            {data.canContribute && shotUnits && (
              <article>
                <h2>Add Battery</h2>
                <p>
                  Your Battery films new shots for this movie. It stays with the
                  movie and can’t be taken back.
                </p>
                <AddShots
                  shotUnits={shotUnits}
                  perDay={data.dayUnits}
                  remaining={data.remainingUnits}
                  busy={busy || !!retry}
                  add={(n) =>
                    submit({
                      requestId: crypto.randomUUID(),
                      units: n * shotUnits
                    })
                  }
                />
              </article>
            )}
            {data.canManage && open && (
              <div className="line">
                <button className="tool" onClick={copy}>
                  Copy link for friends
                </button>
                <button
                  className="tool"
                  disabled={busy || !!retry}
                  onClick={() => submit({ goalCents: 0 })}
                >
                  Turn off the link
                </button>
              </div>
            )}
            {open && data.canSponsor && (
              <article>
                <h2>Sponsor this movie</h2>
                <p>
                  <strong>Stripe test mode · No real charge.</strong> Credits
                  stay with this movie. They can’t be withdrawn and give no
                  creative control or access to the team.
                </p>
                <div className="choices">
                  {[500, 1000, 2500, 5000, 10000].map((c) => (
                    <button
                      key={c}
                      className="tool"
                      aria-pressed={amount === c}
                      disabled={busy || !!retry}
                      onClick={() => choose(c)}
                    >
                      ${c / 100}
                    </button>
                  ))}
                </div>
                <label className="credit">
                  <input
                    type="checkbox"
                    checked={credit}
                    disabled={busy || !!retry}
                    onChange={(e) => setCredit(e.target.checked)}
                  />
                  List me here by anonymous producer number
                </label>
                <button
                  className="tool primary"
                  disabled={busy || !!retry}
                  onClick={() =>
                    submit({
                      requestId: crypto.randomUUID(),
                      amountCents: amount,
                      credit
                    })
                  }
                >
                  Test checkout · {usd(amount)}
                </button>
              </article>
            )}
            {!!data.producerIds.length && (
              <div>
                <h2>Producer credits</h2>
                <p>
                  {data.producerIds.map((n) => 'Producer #' + n).join(' · ')}
                </p>
              </div>
            )}
            <h2>{data.team ? 'Activity' : 'What I added'}</h2>
            {data.history
              .filter((r) => data.team || r.mine)
              .map((r) => (
                <div key={r.kind + '-' + r.id} className="line record">
                  <div>
                    {kinds[r.kind]}
                    {data.team && r.mine ? ' · You' : ''}
                    <small>
                      {new Date(r.createdAt * 1000).toLocaleString()}
                    </small>
                  </div>
                  <strong>
                    {r.kind === 'sponsor' || r.kind === 'refund'
                      ? usd(r.units / 10000)
                      : shotUnits
                        ? shotCount(Math.round((r.units / shotUnits) * 10) / 10)
                        : ''}
                  </strong>
                </div>
              ))}
            {!data.history.some((r) => data.team || r.mine) && (
              <p>No activity yet.</p>
            )}
          </>
        )}
      </div>
    </div>
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(
        demo ? location.href : location.origin + '/build/movies/' + id + '/fund'
      );
      say('Link copied.');
    } catch {
      say('Share this page’s address with friends or supporters.');
    }
  }
  function resumeCheckout() {
    if (!active.current || redirectTimer.current === undefined) return;
    clearTimeout(redirectTimer.current);
    redirectTimer.current = undefined;
    pending.current = false;
    setBusy(false);
    setRetry(undefined);
    say('Check your receipts before starting another checkout.');
    reload((c) => c + 1);
  }
  async function submit(action: FundingAction) {
    if (pending.current) return;
    readSerial.current++;
    pending.current = true;
    let leaving = false;
    setBusy(true);
    fail('');
    say('');
    try {
      const result = await updateFund(action);
      if (!active.current) return;
      if ('url' in result) {
        if (demo) throw Error();
        const url = new URL(result.url);
        if (
          url.origin !== 'https://checkout.stripe.com' ||
          url.username ||
          url.password
        )
          throw Error();
        window.location.assign(url.href);
        // Back restores pending state from bfcache. Stopped navigations
        // may never emit pageshow, so also bound the local navigation lock.
        redirectTimer.current = window.setTimeout(resumeCheckout, 15000);
        leaving = true;
        return;
      }
      setRetry(undefined);
      setData(result);
      say(
        'goalCents' in action
          ? 'Link turned off.'
          : 'units' in action
            ? 'Battery added. Thank you!'
            : 'Test sponsorship recorded.'
      );
    } catch (err: any) {
      if (!active.current) return;
      const status = err.response?.status;
      if ([401, 403, 404].includes(status) || err.code === 'account_changed') {
        setData(undefined);
        setRetry(undefined);
        fail('This fund isn’t available.');
      } else if (
        !status ||
        status >= 500 ||
        status === 408 ||
        status === 425 ||
        (status === 429 &&
          retry &&
          err.response?.data?.code !== 'ai_energy_depleted')
      ) {
        setRetry(action);
        say(
          'Couldn’t confirm the result. Retry the same request before starting another.'
        );
      } else {
        setRetry(undefined);
        say(err.response?.data?.error || 'Couldn’t complete this request.');
      }
    } finally {
      if (!leaving) {
        pending.current = false;
        if (active.current) setBusy(false);
      }
    }
  }
}

const design = css`
  margin-top: 1rem;
  [role='status'] {
    position: sticky;
    top: 0.5rem;
    z-index: 1;
  }
  .total strong {
    font-size: 2.2rem;
  }
  h1,
  h2 {
    margin: 0;
    line-height: 1.15;
    font-weight: 800;
  }
  h1 {
    margin-bottom: 1.8rem;
  }
  h2 {
    font-size: 1.8rem;
  }
  .total {
    background: #112843;
    color: white;
    padding: 2.2rem;
    border-radius: 1.6rem;
  }
  .choices {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }
  small {
    display: block;
  }
  small {
    display: block;
  }
  small {
    font-size: 1.2rem;
  }
  article {
    display: grid;
    gap: 1.4rem;
    padding: 1.6rem;
  }
  .line.record {
    justify-content: space-between;
    padding: 1rem 0;
    border-top: 1px solid #cad5e2;
  }
  .credit {
    display: flex;
    align-items: center;
    font-weight: 500;
    cursor: pointer;
  }
  .credit input[type='checkbox'] {
    width: 1.8rem;
    height: 1.8rem;
    flex-shrink: 0;
  }
  .choices button {
    flex: auto;
  }
  button.tool {
    white-space: normal;
  }
  [role='status'] {
    padding: 1rem;
    background: #e0f5ef;
    color: #10443a;
    border-radius: 1rem;
  }
`;
