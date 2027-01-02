import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Modal from '~/components/Modal';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';
import { useMyState } from '~/helpers/hooks';
import { uiLang } from '~/ko';
import type { StudentsWeek } from '~/containers/ParentDashboard/types';

type Story = StudentsWeek['items'][number];
// where a member can try the same thing
const TRY: Partial<Record<Story['kind'], string>> = { arena: '/arena', grammar: '/grammarbles' };
const CLOSED = 'trailblazers-closed';

export default function Trailblazers() {
  const { userId } = useMyState();
  return userId ? <ThisWeek key={userId} userId={userId} /> : null;
}

// Members who chose to show their picked work, for other members to learn from
// (Mikey, 2027-01-02: "they are setting examples").
function ThisWeek({ userId }: { userId: number }) {
  const load = useAppContext((v) => v.requestHelpers.loadTrailblazers);
  const opened = useAppContext((v) => v.requestHelpers.openTrailblazer);
  const [week, setWeek] = useState<StudentsWeek | null>(null);
  const [story, setStory] = useState<Story | null>(null);

  useEffect(() => {
    let current = true;
    load()
      .then((result: { week: StudentsWeek | null }) => {
        if (current && result.week?.to !== closedWeek()) setWeek(result.week);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!week?.items.length) return null;
  return (
    <>
      <section className={cardCls} aria-labelledby="trailblazers-title">
        <header>
          <h2 id="trailblazers-title">This week’s Trailblazers</h2>
          <button type="button" aria-label="Hide until next week" title="Hide until next week" onClick={close}>
            <Icon icon="times" />
          </button>
        </header>
        <ul>
          {week.items.map((item) => (
            <li key={item.slug}>
              <button type="button" onClick={() => open(item)}>
                {item.member.pictureUrl ? <img src={item.member.pictureUrl} alt="" /> : <Icon icon="star" />}
                <span>
                  <b>{item.member.username}</b>
                  <em>{(item.honor || item.subject)[uiLang]}</em>
                  <span>{item.title[uiLang]}</span>
                </span>
                <Icon icon="chevron-right" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      {/* outside the card, so its styles stay its own */}
      {story ? (
        <Modal isOpen onClose={() => setStory(null)} title={(story.honor || story.subject)[uiLang]} size="md">
          <Work story={story} />
        </Modal>
      ) : null}
    </>
  );

  function open(item: Story) {
    setStory(item);
    // the member who made it gets Coins and XP
    void opened(item.slug).catch(() => {});
  }

  function closedWeek() {
    try {
      return window.localStorage.getItem(`${CLOSED}:${userId}`);
    } catch {
      return null;
    }
  }

  function close() {
    try {
      window.localStorage.setItem(`${CLOSED}:${userId}`, week?.to || '');
    } catch {
      // hidden for this visit only
    }
    setWeek(null);
  }
}

function Work({ story: { member, title, steps, question, app, kind } }: { story: Story }) {
  const to = TRY[kind];
  return (
    <div className={workCls}>
      <Link className="work-who" to={`/users/${encodeURIComponent(member.username)}`}>
        {member.pictureUrl ? <img src={member.pictureUrl} alt="" /> : null}
        <b>{member.username}</b>
      </Link>
      <h3>{title[uiLang]}</h3>
      {app ? <img className="work-shot" src={app.imageUrl} alt="" /> : null}
      {steps?.length ? (
        <ol className="work-steps">
          {steps.map((step) => (
            <li key={step.when[uiLang]}>
              <time>{step.when[uiLang]}</time>
              <span>{step.how[uiLang]}</span>
              {step.total ? (
                <b>
                  {step.right}/{step.total}
                </b>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
      {question ? (
        <figure lang={question.lang}>
          <figcaption lang={uiLang}>One question they got right</figcaption>
          {/* checked by the server: plain tags and math only */}
          <div dangerouslySetInnerHTML={{ __html: question.promptHtml }} />
          <ol>
            {question.choicesHtml.map((choice, index) => (
              <li key={index} className={index === question.answer ? 'is-right' : undefined}>
                <i aria-hidden="true">{'ABCDE'[index]}</i>
                <span dangerouslySetInnerHTML={{ __html: choice }} />
              </li>
            ))}
          </ol>
        </figure>
      ) : null}
      {app ? (
        <Button color="success" onClick={() => window.open(app.playUrl, '_blank', 'noopener')}>
          Play it
        </Button>
      ) : to ? (
        <Link className="work-try" to={to}>
          Try it yourself
        </Link>
      ) : null}
    </div>
  );
}

const cardCls = css`
  margin: 0 0 1.2rem;
  padding: 1.4rem 0.6rem 0.6rem;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #fff;
  color: #0f172a;
  overflow-wrap: anywhere;
  word-break: keep-all;
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 0.4rem 0 1rem;
  }
  h2 {
    margin: 0;
    font-size: 1.8rem;
  }
  button {
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  header button {
    width: 4.4rem;
    height: 4.4rem;
    color: #64748b;
    font-size: 1.5rem;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li button {
    display: flex;
    align-items: center;
    gap: 1.2rem;
    width: 100%;
    padding: 1rem;
    border-radius: 10px;
    font-size: 1.5rem;
    line-height: 1.4;
    text-align: left;
  }
  li button:hover {
    background: #f8fafc;
  }
  li button > span {
    flex: 1;
    min-width: 0;
  }
  li button > svg {
    flex: none;
    color: #94a3b8;
  }
  li img {
    flex: none;
    width: 5.2rem;
    height: 5.2rem;
    border: 2px solid #f0b429;
    border-radius: 50%;
    object-fit: cover;
  }
  li em {
    margin-left: 0.8rem;
    color: #8a5300;
    font-style: normal;
    font-weight: 700;
  }
  li span span {
    display: block;
    color: #475569;
  }
  @media (max-width: ${mobileMaxWidth}) {
    border-left: 0;
    border-right: 0;
    border-radius: 0;
    li em {
      display: block;
      margin-left: 0;
    }
  }
`;

const workCls = css`
  display: grid;
  gap: 1.4rem;
  justify-items: start;
  width: 100%;
  color: #0f172a;
  font-size: 1.6rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
  word-break: keep-all;
  h3 {
    margin: 0;
    font-size: 2rem;
    line-height: 1.35;
  }
  .work-who {
    display: flex;
    align-items: center;
    gap: 1rem;
    color: inherit;
  }
  .work-who img {
    width: 4.4rem;
    height: 4.4rem;
    border-radius: 50%;
    object-fit: cover;
  }
  .work-shot {
    display: block;
    width: 100%;
    border-radius: 10px;
  }
  ol {
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .work-steps li {
    display: grid;
    grid-template-columns: 7rem 1fr auto;
    gap: 1rem;
    padding: 0.8rem 0;
    border-bottom: 1px solid #e2e8f0;
  }
  time {
    color: #64748b;
  }
  figure {
    width: 100%;
    margin: 0;
    padding: 1.6rem;
    border: 1px solid #d5dded;
    border-radius: 10px;
    word-break: normal;
  }
  figcaption {
    margin-bottom: 0.8rem;
    color: #64748b;
    font-size: 1.4rem;
  }
  figure ol {
    margin-top: 1.2rem;
  }
  figure li {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.5rem;
    border-radius: 8px;
  }
  figure li > i {
    flex: none;
    width: 2.6rem;
    height: 2.6rem;
    border: 1px solid #8a94a8;
    border-radius: 50%;
    font-size: 1.3rem;
    font-style: normal;
    line-height: 2.4rem;
    text-align: center;
  }
  figure .is-right {
    background: #e3f5ec;
    font-weight: 700;
  }
  .work-try {
    display: inline-flex;
    align-items: center;
    min-height: 4.4rem;
    padding: 0 1.8rem;
    border-radius: 10px;
    background: #166534;
    color: #fff;
    font-weight: 700;
  }
`;
