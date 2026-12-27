import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import ConceptLabFrame from '~/components/ConceptLab/ConceptLabFrame';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';
import {
  buildTouchMessage,
  type ReplyShowCardData,
  type ReplyShowData
} from '~/helpers/replyShow';

// What Lumine shows with a reply: ways the creator's own idea could go, or one
// small page to try. Choosing sends an ordinary message as the creator, so
// typing something else always works too.
export default function ReplyShow({
  buildId,
  showId,
  canChoose,
  onSend,
  onShownChange
}: {
  buildId: number;
  showId: number;
  canChoose: boolean;
  onSend?: (message: string) => Promise<unknown> | void;
  // The card once it is on the page, null when it leaves.
  onShownChange?: (card: HTMLElement | null) => void;
}) {
  const load = useAppContext((v) => v.requestHelpers.loadBuildReplyShow);
  const record = useAppContext(
    (v) => v.requestHelpers.recordBuildReplyShowEvent
  );
  const sectionRef = useRef<HTMLElement | null>(null);
  const reportedRef = useRef(new Set<string>());
  const [show, setShow] = useState<ReplyShowData | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [live, setLive] = useState('');

  useEffect(() => {
    let current = true;
    setShow(null);
    setChosen(null);
    setLive('');
    reportedRef.current.clear();
    load({ buildId, showId })
      .then((result: ReplyShowData | null) => {
        if (!current) return;
        setShow(result);
        setChosen(result?.chosenCard ?? null);
      })
      // The reply above stands on its own without it.
      .catch(() => {});
    return () => {
      current = false;
    };
    // Request helpers are stable context actions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildId, showId]);

  // Before paint, so the chat around the card settles in the same frame.
  useLayoutEffect(() => {
    if (!show || !onShownChange) return;
    onShownChange(sectionRef.current);
    return () => onShownChange(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!show || !canChoose || !section) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        reportOnce('seen');
      },
      { threshold: 0.3 }
    );
    observer.observe(section);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, canChoose]);

  if (!show) return null;
  const mayChoose = canChoose && Boolean(onSend);
  const touch = show.kind === 'touch';
  // Keeping it is only a choice for now; a sent request is final.
  const sent = chosen !== null && !show.cards[chosen]?.keep;
  const touchMessage = touch ? buildTouchMessage(show.cards[0], live) : '';

  return (
    <section ref={sectionRef} className={showClass} aria-label={show.question}>
      <strong className="question">{show.question}</strong>
      {show.cards.map((card, index) => (card.html ? null : renderCard(card, index)))}
      <div className={touch ? 'cards touch' : 'cards'}>
        {show.cards.map((card, index) => (card.html ? renderCard(card, index) : null))}
      </div>
      {error ? <div role="alert">{error}</div> : null}
      {mayChoose && !sent ? (
        <small>Or just type what you want.</small>
      ) : null}
    </section>
  );

  function renderCard(card: ReplyShowCardData, index: number) {
    return (
      <div
        key={card.title}
        className={`card${chosen === index ? ' chosen' : ''}${card.html ? '' : ' plain'}`}
      >
        {card.html ? (
          <ConceptLabFrame
            title={card.title}
            html={card.html}
            minHeight={220}
            maxHeight={touch ? 560 : 420}
            onStateChange={(next) => {
              if (touch && next.summary) setLive(next.summary);
            }}
            onTouched={() => reportOnce('touched')}
          />
        ) : null}
        <div className="text">
          <b>{card.title}</b>
          {card.note ? <span>{card.note}</span> : null}
          {mayChoose && (!touch || touchMessage) ? (
            <button
              type="button"
              disabled={sending || sent || chosen === index}
              aria-pressed={chosen === index}
              onClick={() => choose(index)}
            >
              {chosen === index
                ? card.keep
                  ? 'Keeping it'
                  : 'Sent to Lumine'
                : card.keep
                  ? 'Keep mine'
                  : touch
                    ? 'Use this'
                    : 'Try this way'}
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  // Only the creator can choose, so only the creator is counted.
  function reportOnce(event: 'seen' | 'touched') {
    if (!canChoose || reportedRef.current.has(event)) return;
    reportedRef.current.add(event);
    void record({ buildId, showId, event });
  }

  async function choose(index: number) {
    const card = show?.cards[index];
    if (!card || sending || sent) return;
    setError('');
    if (card.keep) {
      setChosen(index);
      void record({ buildId, showId, event: 'chosen', card: index });
      return;
    }
    const message = touch ? touchMessage : card.message;
    if (!message || !onSend) return;
    setSending(true);
    try {
      await onSend(message);
      setChosen(index);
      void record({ buildId, showId, event: 'chosen', card: index });
    } catch (err: any) {
      setError(
        err?.response?.data?.error || 'That didn’t send. Please try again.'
      );
    } finally {
      setSending(false);
    }
  }
}

const showClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: 100%;
  margin-top: 0.4rem;
  .question {
    font-size: 1.6rem;
    line-height: 1.4;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
    gap: 1.2rem;
  }
  .cards.touch {
    grid-template-columns: minmax(0, 68rem);
  }
  .card {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow: hidden;
    border: 1px solid var(--ui-border, #cbd5e1);
    border-radius: 1.4rem;
    background: var(--chat-panel-bg, #ffffff);
  }
  .card.chosen {
    border-color: #16a34a;
    box-shadow: 0 0 0 1px #16a34a;
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.4rem;
    padding: 1.2rem 1.4rem 1.4rem;
    b {
      font-size: 1.6rem;
    }
    span {
      flex: 1;
      font-size: 1.4rem;
      line-height: 1.45;
      opacity: 0.78;
    }
  }
  button {
    min-height: 44px;
    margin-top: 0.6rem;
    padding: 0 1.4rem;
    border: 0;
    border-radius: 1rem;
    background: #2563eb;
    color: #ffffff;
    font: inherit;
    font-size: 1.5rem;
    font-weight: 700;
    cursor: pointer;
    &:disabled {
      opacity: 0.55;
      cursor: default;
    }
  }
  .plain .text {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 1.2rem;
    padding: 1rem 1rem 1rem 1.4rem;
  }
  .plain button {
    grid-column: 2;
    grid-row: 1 / span 2;
    margin-top: 0;
    background: transparent;
    border: 1px solid var(--ui-border, #94a3b8);
    color: inherit;
  }
  .chosen button:disabled {
    background: #15803d;
    border-color: #15803d;
    color: #ffffff;
    opacity: 1;
  }
  small {
    font-size: 1.3rem;
    opacity: 0.7;
  }
  @media (max-width: ${mobileMaxWidth}) {
    .cards {
      grid-template-columns: minmax(0, 1fr);
    }
  }
`;
