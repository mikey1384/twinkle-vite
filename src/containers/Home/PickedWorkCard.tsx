import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import ConnectParentModal from '~/components/Modals/ConnectParentModal';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';
import { useMyState } from '~/helpers/hooks';
import { uiLang } from '~/ko';
import type { Showings } from '~/containers/Profile/Body/Highlights/model';

export default function PickedWorkCard() {
  const { userId, username } = useMyState();
  return userId ? <Picked key={userId} username={username} /> : null;
}

// Their work was picked for other people to see: what it would look like, and
// the choice, right on Home. Gone once they have chosen (Mikey, 2027-01-02:
// "do we make it easy for them to be aware of this?").
function Picked({ username }: { username: string }) {
  const load = useAppContext((v) => v.requestHelpers.loadShowings);
  const choose = useAppContext((v) => v.requestHelpers.chooseShowing);
  const [showings, setShowings] = useState<Showings | null>(null);
  // the one on the card stays there after the choice, to say what happened
  const [id, setId] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    let current = true;
    load()
      .then((result: Showings) => {
        if (!current) return;
        setShowings(result);
        setId(result.items.find(({ state }) => state === 'ask')?.id || 0);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const item = showings?.items.find((one) => one.id === id);
  if (!showings || !item) return null;
  const page = `/users/${encodeURIComponent(username)}/highlights`;
  const { member, state, reward, honor } = item;

  return (
    <>
      <aside className={cardCls} aria-labelledby="picked-work-title">
        <div className="picked-work">
          {item.imageUrl ? <img className="picked-shot" src={item.imageUrl} alt="" /> : null}
          <div>
            {!item.imageUrl && item.score ? (
              <p className="picked-score">
                {item.score.right}
                <small>/{item.score.total}</small>
              </p>
            ) : null}
            <p className="picked-who">
              {member.pictureUrl ? <img src={member.pictureUrl} alt="" /> : null}
              <b>{member.username}</b>
            </p>
            <em>
              {honor ? <Icon icon="star" /> : null}
              {(honor || item.subject)[uiLang]}
            </em>
            <strong>{item.title[uiLang]}</strong>
          </div>
        </div>
        <div className="picked-say" aria-live="polite">
          {state === 'ask' ? (
            <>
              <h2 id="picked-work-title">{honor ? `You’re this week’s ${honor[uiLang]}!` : 'Your work was picked!'}</h2>
              <p>Your work can show others the way. If you show it, your name goes with it and anyone can open it.</p>
              <ul>
                <li>
                  <b>
                    {reward.parent.coins.toLocaleString()} Coins and {reward.parent.xp.toLocaleString()} XP
                  </b>{' '}
                  for each parent who sees it
                </li>
                <li>
                  <b>
                    {reward.member.coins.toLocaleString()} Coins and {reward.member.xp.toLocaleString()} XP
                  </b>{' '}
                  for each member who opens it
                </li>
              </ul>
              {item.needs ? <p className="picked-first">You’ll need a parent’s yes too.</p> : null}
              <div className="picked-buttons">
                <Button color="success" loading={busy} onClick={() => answer(true)}>
                  Show it
                </Button>
                <Button color="neutral" variant="soft" disabled={busy} onClick={() => answer(false)}>
                  Don’t show it
                </Button>
              </div>
            </>
          ) : state === 'needs_parent' ? (
            <>
              <h2 id="picked-work-title">One more step</h2>
              <p>A parent has to say yes before people can see it. Send yours a link to connect.</p>
              <div className="picked-buttons">
                <Button color="success" onClick={() => setConnecting(true)}>
                  Connect a parent
                </Button>
              </div>
            </>
          ) : state === 'parent_asked' ? (
            <>
              <h2 id="picked-work-title">Now it’s up to your parent</h2>
              <p>They can say yes on their parent page. People see your work after that.</p>
            </>
          ) : state === 'on' ? (
            <>
              <h2 id="picked-work-title">It’s showing now</h2>
              <p>We’ll tell you when people see it.</p>
              <Link to={page}>See how many saw it, or change this</Link>
            </>
          ) : (
            <>
              <h2 id="picked-work-title">OK, nobody sees it</h2>
              <Link to={page}>Change this any time</Link>
            </>
          )}
          {failed ? <p role="alert">That didn’t save. Please try again.</p> : null}
        </div>
      </aside>
      {connecting ? <ConnectParentModal onHide={() => setConnecting(false)} /> : null}
    </>
  );

  async function answer(show: boolean) {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      setShowings(await choose(id, show));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
}

const cardCls = css`
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  margin: 0 0 1.2rem;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #fff;
  color: #0f172a;
  overflow: hidden;
  overflow-wrap: anywhere;
  word-break: keep-all;
  p,
  h2 {
    margin: 0;
  }
  .picked-work {
    display: flex;
    flex-direction: column;
    justify-content: center;
    background: #eaf2fe;
  }
  .picked-work > div {
    padding: 1.8rem;
  }
  .picked-shot {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    object-fit: cover;
  }
  .picked-score {
    margin-bottom: 1rem;
    color: #1d4ed8;
    font-size: 6.4rem;
    font-weight: 800;
    line-height: 1;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }
  .picked-score small {
    color: #5b7bb8;
    font-size: 3rem;
    font-weight: 700;
    letter-spacing: 0;
  }
  .picked-who {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    margin-bottom: 1.2rem;
    font-size: 1.5rem;
  }
  .picked-who img {
    width: 4rem;
    height: 4rem;
    border-radius: 50%;
    object-fit: cover;
  }
  em {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    color: #8a5300;
    font-size: 1.3rem;
    font-style: normal;
    font-weight: 700;
  }
  strong {
    display: block;
    margin-top: 0.3rem;
    font-size: 1.7rem;
    line-height: 1.4;
    text-wrap: balance;
  }
  .picked-say {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 0.8rem;
    padding: 1.8rem;
  }
  h2 {
    font-size: 2.1rem;
    line-height: 1.3;
  }
  .picked-say p {
    color: #475569;
    font-size: 1.5rem;
    line-height: 1.5;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 1.5rem;
    line-height: 1.6;
  }
  .picked-say .picked-first {
    color: #5c4300;
    font-weight: 700;
  }
  .picked-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
    margin-top: 0.6rem;
  }
  .picked-buttons button {
    min-height: 4.4rem;
  }
  a {
    display: inline-flex;
    align-items: center;
    min-height: 4.4rem;
    color: #1d4ed8;
    font-size: 1.5rem;
    font-weight: 650;
  }
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 1fr);
    border-left: 0;
    border-right: 0;
    border-radius: 0;
    .picked-work > div,
    .picked-say {
      padding: 1.5rem;
    }
  }
`;
