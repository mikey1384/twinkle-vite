import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import ProfilePic from '~/components/ProfilePic';
import KnownAs from '~/components/KnownAs';
import Loading from '~/components/Loading';
import { useAppContext, useKeyContext } from '~/contexts';
import { mobileMaxWidth } from '~/constants/css';
import { cardFacts, refusalText, type FriendshipCardData } from './model';

// One private card for two people: how they met and what they did together. Only
// the two of them can open it.
export default function FriendshipCard({
  friend,
  onHide
}: {
  friend: { id: number; username: string; profilePicUrl?: string };
  onHide: () => void;
}) {
  const myId = useKeyContext((v) => v.myState.userId);
  const myName = useKeyContext((v) => v.myState.username);
  const myPicUrl = useKeyContext((v) => v.myState.profilePicUrl);
  const loadFriendshipCard = useAppContext(
    (v) => v.requestHelpers.loadFriendshipCard
  );
  const changeFriendshipCard = useAppContext(
    (v) => v.requestHelpers.changeFriendshipCard
  );
  const [data, setData] = useState<FriendshipCardData | null>(null);
  const [busy, setBusy] = useState('');
  const [failed, setFailed] = useState('');
  const [confirming, setConfirming] = useState(false);
  const shownRef = useRef(true);

  useEffect(() => {
    shownRef.current = true;
    void run('load');
    return () => {
      shownRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friend.id]);

  const card = data?.state === 'ready' ? data.card : null;
  const now = Math.floor(Date.now() / 1000);
  const canMakeAt = card ? card.canRefreshAt : data?.canMakeAt || 0;
  const nextDay = canMakeAt > now ? shortDay(canMakeAt) : '';

  return (
    <Modal
      modalKey="FriendshipCard"
      isOpen
      onClose={onHide}
      title="Friendship card"
      size="md"
      footer={
        <div className={footerClass}>
          {card && !busy && (
            <Button variant="ghost" onClick={() => setConfirming(true)}>
              Put away
            </Button>
          )}
          {card && !nextDay && (
            <Button
              variant="soft"
              loading={busy === 'make'}
              onClick={() => run('make')}
            >
              Write a new one
            </Button>
          )}
          <Button variant="ghost" onClick={onHide}>
            Close
          </Button>
        </div>
      }
    >
      <div className={bodyClass}>
        <div className="pair">
          <span className="face">
            <ProfilePic userId={myId} profilePicUrl={myPicUrl || ''} />
          </span>
          <span className="face">
            <ProfilePic
              userId={friend.id}
              profilePicUrl={friend.profilePicUrl || ''}
            />
          </span>
          <div className="names">
            <strong>You and {friend.username}</strong>
            <KnownAs names={data?.knownAs} />
          </div>
        </div>
        {failed && (
          <p role="alert" className="error">
            {failed}
          </p>
        )}
        {busy === 'make' ? (
          <div role="status" className="wait">
            <Loading />
            <p>Looking back over your time together…</p>
          </div>
        ) : !data ? (
          failed ? (
            <Button variant="soft" onClick={() => run('load')}>
              Try again
            </Button>
          ) : (
            <Loading />
          )
        ) : card ? (
          <>
            <h3>{card.title}</h3>
            <section>
              <h4>How you met</h4>
              <p>{card.howYouMet}</p>
            </section>
            <section>
              <h4>Your story</h4>
              <p>{card.story}</p>
              {card.together.length > 0 && (
                <ul className="together">
                  {card.together.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
            </section>
            {card.moments.length > 0 && (
              <section>
                <h4>Worth rereading</h4>
                {card.moments.map((moment) => (
                  <figure key={moment.messageId}>
                    <blockquote>{moment.quote}</blockquote>
                    <figcaption>
                      <b>{moment.userId === myId ? myName : friend.username}</b>
                      , {shortDay(moment.timeStamp)}. {moment.caption}
                    </figcaption>
                  </figure>
                ))}
              </section>
            )}
            <dl>
              {cardFacts(card.facts).map(({ label, value }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <p className="private">
              Only you two can see this. Written by AI on{' '}
              {shortDay(card.madeAt)}
              {nextDay ? `. You can ask for a new one on ${nextDay}` : ''}.
            </p>
          </>
        ) : data.state === 'away' ? (
          <>
            <p>
              {data.canBringBack
                ? 'You put this card away.'
                : 'This card was put away.'}
            </p>
            {data.canBringBack && (
              <Button
                variant="soft"
                loading={busy === 'bring-back'}
                onClick={() => run('bring-back')}
              >
                Allow a card again
              </Button>
            )}
          </>
        ) : (
          <>
            <p>
              See how you two met, what you’ve done together, and messages worth
              rereading.
            </p>
            <p className="private">
              AI reads the private chat between you two and what you did together
              on Twinkle. Only you and {friend.username} can open the card.
              Either of you can put it away.
            </p>
            {nextDay ? (
              <p>You can make a new card on {nextDay}.</p>
            ) : (
              <Button color="logoBlue" onClick={() => run('make')}>
                Make our card
              </Button>
            )}
          </>
        )}
        {confirming && (
          <ConfirmModal
            modalOverModal
            title="Put this card away?"
            description={`It’s deleted for both of you. ${friend.username} can’t make a new one unless you allow it.`}
            onHide={() => setConfirming(false)}
            onConfirm={async () => {
              setConfirming(false);
              await run('put-away');
            }}
          />
        )}
      </div>
    </Modal>
  );

  async function run(action: 'load' | 'make' | 'put-away' | 'bring-back') {
    if (busy) return;
    setBusy(action);
    setFailed('');
    try {
      const next =
        action === 'load'
          ? await loadFriendshipCard(friend.id)
          : await changeFriendshipCard(friend.id, action);
      if (shownRef.current) setData(next);
    } catch (error: any) {
      if (shownRef.current) {
        setFailed(refusalText(error, 'That didn’t work. Please try again.'));
      }
    } finally {
      if (shownRef.current) setBusy('');
    }
  }
}

function shortDay(seconds: number) {
  return new Date(seconds * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

const footerClass = css`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.8rem;
`;
const bodyClass = css`
  box-sizing: border-box;
  width: 100%;
  padding: 0 0.8rem;
  color: #1e293b;
  font-size: 1.6rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
  p {
    margin: 0 0 1.2rem;
  }
  .pair {
    display: flex;
    align-items: center;
    margin-bottom: 1.8rem;
  }
  .face {
    flex: none;
    width: 5.2rem;
  }
  .face + .face {
    margin-left: 0.6rem;
  }
  .names {
    min-width: 0;
    margin-left: 1.4rem;
    font-size: 1.4rem;
    color: #475569;
    strong {
      display: block;
      font-size: 1.8rem;
      line-height: 1.3;
      color: #0f172a;
    }
  }
  h3 {
    margin: 0 0 1.6rem;
    font-size: 2.6rem;
    line-height: 1.2;
    color: #0f172a;
  }
  h4 {
    margin: 0 0 0.4rem;
    font-size: 1.6rem;
    color: #0f172a;
  }
  section {
    margin-bottom: 2rem;
  }
  .together {
    margin: 0;
    padding-left: 2rem;
  }
  figure {
    margin: 0 0 1rem;
    padding: 1.2rem 1.4rem;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    background: #f8fafc;
  }
  blockquote {
    margin: 0;
    font-size: 1.7rem;
    color: #0f172a;
  }
  figcaption {
    margin-top: 0.5rem;
    font-size: 1.3rem;
    color: #475569;
  }
  dl {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
    gap: 1.2rem;
    margin: 0 0 2rem;
  }
  dt {
    font-size: 1.3rem;
    color: #475569;
  }
  dd {
    margin: 0;
    font-weight: 700;
    color: #0f172a;
  }
  .private {
    font-size: 1.3rem;
    color: #64748b;
  }
  .error {
    color: #b3341f;
  }
  .wait {
    text-align: center;
  }
  @media (max-width: ${mobileMaxWidth}) {
    h3 {
      font-size: 2.2rem;
    }
  }
`;
