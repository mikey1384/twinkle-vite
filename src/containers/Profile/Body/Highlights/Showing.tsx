import React, { useState } from 'react';
import { uiLang } from '~/ko';
import { mobileNavClearanceClass } from '../mobileNavClearance';
import type { HighlightsApi, Showings } from './model';

function waitingFor(state: Showings['items'][number]['state']) {
  switch (state) {
    case 'needs_parent':
      return 'If you’re under 14, a connected parent has to say yes first. Open Connect a parent in your menu. If you’re 14 or older, get your birthdate approved instead.';
    case 'parent_asked':
      return 'Waiting for your parent to say yes on their parent page.';
    case 'parent_no':
      return 'Your parent said no for now, so it isn’t shown.';
    default:
      return '';
  }
}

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
  const [{ items }, setShowings] =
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
          name and picture go with it, and anyone can open it. You can change this any time.
        </p>
        {items.map((item) => (
          <div className="showing-item" key={item.id}>
            <div>
              <h3>{(item.honor || item.subject)[uiLang]}</h3>
              <p>
                {item.reward.parent.coins.toLocaleString()} Coins and {item.reward.parent.xp.toLocaleString()} XP for each
                parent who sees it, up to {item.reward.parent.aDay} a day.
              </p>
              <p>
                {item.reward.member.coins.toLocaleString()} Coins and {item.reward.member.xp.toLocaleString()} XP for each
                member who opens it, up to {item.reward.member.aDay} a day.
              </p>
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
              {waitingFor(item.state) ? (
                <p className="showing-wait">{waitingFor(item.state)}</p>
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
                  <div>
                    <dt>XP today</dt>
                    <dd>{item.xpToday.toLocaleString()}</dd>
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
                      {item.member.since[uiLang]}
                    </span>
                  </div>
                  <em>{item.subject[uiLang]}</em>
                  <strong>{item.title[uiLang]}</strong>
                </div>
              )}
              {item.state === 'on' ? (
                <a
                  className="showing-link"
                  href={uiLang === 'ko' ? item.url.replace('/en/', '/') : item.url}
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
