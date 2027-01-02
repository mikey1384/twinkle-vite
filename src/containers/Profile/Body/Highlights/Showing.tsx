import React, { useState } from 'react';
import { mobileNavClearanceClass } from '../mobileNavClearance';
import type { HighlightsApi, Showings } from './model';

const WAITING = {
  needs_parent:
    'If you’re under 14, a connected parent has to say yes first. Open Connect a parent in your menu. If you’re 14 or older, get your birthdate approved instead.',
  parent_asked: 'Waiting for your parent to say yes on their parent page.',
  parent_no: 'Your parent said no for now, so it isn’t shown.'
};

// Their own work that was picked for other people to see, and their say in it:
// with their name, or not at all (Mikey, 2027-01-02).
export default function Showing({
  api,
  initial,
  alone
}: {
  api: HighlightsApi;
  initial: Showings;
  // no highlight card under it
  alone: boolean;
}) {
  const [{ items, coinsPerViewer, paidViewersPerDay }, setShowings] =
    useState(initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`member-studio showing${alone ? ` ${mobileNavClearanceClass}` : ''}`}
    >
      <section aria-labelledby="showing-title">
        <h2 id="showing-title">Currently showing</h2>
        <p>
          Your work was picked for other people to see. If you show it, your
          name and picture go with it, and anyone can open it. You get{' '}
          {coinsPerViewer} Coins for each parent on Twinkle who sees it, up to{' '}
          {paidViewersPerDay} a day. You can change this any time.
        </p>
        {items.map((item) => (
          <div className="showing-item" key={item.id}>
            <div>
              <h3>{item.subject.en}</h3>
              <fieldset className="showing-choices" disabled={busy}>
                <label>
                  <input
                    type="radio"
                    name={`showing-${item.id}`}
                    checked={item.show === true}
                    onChange={() => choose(item.id, true)}
                  />
                  Show it with my name
                </label>
                <label>
                  <input
                    type="radio"
                    name={`showing-${item.id}`}
                    checked={item.show === false}
                    onChange={() => choose(item.id, false)}
                  />
                  Don’t show it
                </label>
              </fieldset>
              {item.state in WAITING ? (
                <p className="showing-wait">
                  {WAITING[item.state as keyof typeof WAITING]}
                </p>
              ) : null}
              {item.state === 'on' || item.week ? (
                <dl className="showing-nums">
                  <div>
                    <dt>saw it today</dt>
                    <dd>{item.today}</dd>
                  </div>
                  <div>
                    <dt>last 7 days</dt>
                    <dd>{item.week}</dd>
                  </div>
                  <div>
                    <dt>Coins today</dt>
                    <dd>{item.coinsToday.toLocaleString()}</dd>
                  </div>
                </dl>
              ) : null}
            </div>
            <div>
              <p>{item.state === 'on' ? 'What people see' : 'What people would see'}</p>
              {item.show === false ? (
                <div className="showing-card is-off">
                  Nothing. Your work isn’t shown.
                </div>
              ) : (
                <div className="showing-card">
                  <div>
                    {item.member.pictureUrl ? (
                      <img src={item.member.pictureUrl} alt="" />
                    ) : null}
                    <span>
                      <b>{item.member.username}</b>
                      {item.member.since.en}
                    </span>
                  </div>
                  <em>{item.subject.en}</em>
                  <strong>{item.title.en}</strong>
                </div>
              )}
              {item.state === 'on' ? (
                <a
                  className="showing-link"
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open the full page
                </a>
              ) : null}
              {item.state === 'on' && !item.current ? (
                <p>This is from an earlier week. Its page still opens.</p>
              ) : null}
            </div>
          </div>
        ))}
        <p role="status">{failed ? 'That didn’t save. Please try again.' : ''}</p>
      </section>
    </div>
  );

  async function choose(id: number, show: boolean) {
    setBusy(true);
    setFailed(false);
    try {
      setShowings(await api.chooseShowing(id, show));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
}
