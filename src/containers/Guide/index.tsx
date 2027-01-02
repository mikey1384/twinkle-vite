import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import { Link, useLocation } from 'react-router-dom';
import { borderRadius, Color, mobileMaxWidth } from '~/constants/css';
import mathLab from '~/assets/parents/math-lab.jpg';
import grammarbles from '~/assets/parents/grammarbles.jpg';
import typing from '~/assets/parents/arcade-typing.jpg';
import { isMikeyOperator } from '~/constants/defaultValues';
import { useKeyContext } from '~/contexts';
import { countGuest, countGuide } from '~/helpers/koreanCounts';
import ShowMe from './ShowMe';
import { GUIDE_CHAPTERS, type GuideFeature } from './content';

const PICTURES = { mathLab, grammarbles, typing };

// 트윈클 사용 설명서: how to use Twinkle, for Korean parents and teachers (Mikey,
// 2027-01-02). No account needed. The words live in ./content.ts.
// A parent's own account can't open the students' pages, so no links there.
export default function GuidePage({ canOpen = true }: { canOpen?: boolean }) {
  const { hash } = useLocation();
  const userId = useKeyContext((v) => v.myState.userId);
  const isMikey = isMikeyOperator(userId);
  const [asParent, setAsParent] = useState(false);
  useEffect(() => {
    const before = [document.title, document.documentElement.lang];
    document.title = '트윈클 사용 설명서';
    document.documentElement.lang = 'ko';
    return () => {
      [document.title, document.documentElement.lang] = before;
    };
  }, []);
  useEffect(() => {
    const timer = setTimeout(
      () => (userId ? countGuide('opened') : countGuest('opened')),
      3000
    );
    return () => clearTimeout(timer);
  }, [userId]);
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div lang="ko" className={pageClass}>
      <header>
        <h1>트윈클 사용 설명서</h1>
        <p>
          학부모님과 선생님을 위한 안내예요. 필요한 곳만 골라 보세요. 버튼
          이름은 학생 화면에 보이는 대로 영어로 적었어요.
        </p>
        {isMikey && (
          <p className="view-as">
            <label>
              <input
                type="checkbox"
                checked={asParent}
                onChange={(event) => setAsParent(event.target.checked)}
              />{' '}
              See it as a parent (only you get this)
            </label>
          </p>
        )}
        <div className="show-me">
          <ShowMe key={String(asParent)} asParent={asParent} />
        </div>
      </header>
      <nav aria-label="목차">
        {GUIDE_CHAPTERS.map(({ id, title }) => (
          <Link key={id} to={`#${id}`}>
            {title}
          </Link>
        ))}
      </nav>
      <main>
        {GUIDE_CHAPTERS.map(({ id, title, intro, features, points }) => (
          <section key={id} id={id}>
            <h2>{title}</h2>
            {intro && <p className="intro">{intro}</p>}
            {points && (
              <dl>
                {points.map((point) => (
                  <div key={point.title}>
                    <dt>{point.title}</dt>
                    <dd>{point.body}</dd>
                  </div>
                ))}
              </dl>
            )}
            {features?.map((feature) => (
              <Feature
                key={`${feature.id}${asParent}`}
                feature={feature}
                canOpen={canOpen && !asParent}
                asParent={asParent}
              />
            ))}
          </section>
        ))}
        <footer>
          더 궁금하신 점은{' '}
          <a href="mailto:support@twinkle.network">support@twinkle.network</a>로
          보내 주세요.
        </footer>
      </main>
    </div>
  );
}

function Feature({
  feature,
  canOpen,
  asParent
}: {
  feature: GuideFeature;
  canOpen: boolean;
  asParent: boolean;
}) {
  const { id, name, what, open, steps, learns, link, picture } = feature;
  return (
    <article id={id}>
      <h3>{name}</h3>
      <p>{what}</p>
      {picture && (
        <img src={PICTURES[picture]} alt={`${name} 화면`} loading="lazy" />
      )}
      <ol>
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="facts">
        <span>
          <b>여는 곳</b> {open}
        </span>
        {learns && (
          <span>
            <b>배우는 것</b> {learns}
          </span>
        )}
        {canOpen && link && <Link to={link}>{name} 열기 →</Link>}
      </p>
      <div className="show-me">
        <ShowMe asParent={asParent} feature={{ id, name }} />
      </div>
    </article>
  );
}

const pageClass = css`
  display: grid;
  grid-template-columns: 22rem minmax(0, 72rem);
  justify-content: center;
  gap: 2rem 4rem;
  padding: 3rem 2rem 8rem;
  font-size: 1.7rem;
  line-height: 1.65;
  word-break: keep-all;
  overflow-wrap: anywhere;
  > header {
    grid-column: 1 / -1;
    h1 {
      margin: 0;
      font-size: 3.2rem;
      line-height: 1.3;
    }
    p {
      margin: 0.8rem 0 0;
    }
  }
  > nav {
    position: sticky;
    top: 2rem;
    align-self: start;
    display: grid;
    gap: 0.2rem;
    a {
      padding: 0.7rem 1rem;
      border-radius: ${borderRadius};
      font-size: 1.5rem;
      line-height: 1.4;
      color: ${Color.black()};
      &:hover {
        background: ${Color.logoBlue(0.08)};
        text-decoration: none;
      }
    }
  }
  section {
    margin-bottom: 5rem;
  }
  section,
  article {
    scroll-margin-top: 7rem;
  }
  h2 {
    margin: 0 0 0.8rem;
    font-size: 2.4rem;
    line-height: 1.35;
  }
  h3 {
    margin: 0;
    font-size: 1.9rem;
    line-height: 1.4;
  }
  p {
    margin: 0.4rem 0 0;
  }
  .show-me {
    margin-top: 1.6rem;
    section {
      margin: 0;
    }
    button img {
      display: block;
    }
    button span {
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
    }
    &:empty {
      display: none;
    }
  }
  .intro {
    margin-bottom: 1.6rem;
  }
  dl {
    margin: 0;
    background: #fff;
    border: 1px solid var(--ui-border);
    border-radius: ${borderRadius};
    > div {
      padding: 1.5rem 2rem;
      & + div {
        border-top: 1px solid var(--ui-border);
      }
    }
    dt {
      font-weight: 700;
    }
    dd {
      margin: 0.2rem 0 0;
    }
  }
  article {
    margin-top: 1.5rem;
    padding: 2rem;
    background: #fff;
    border: 1px solid var(--ui-border);
    border-radius: ${borderRadius};
    img {
      display: block;
      width: 100%;
      max-height: 32rem;
      object-fit: cover;
      object-position: top;
      margin-top: 1.4rem;
      border: 1px solid var(--ui-border);
      border-radius: ${borderRadius};
    }
    ol {
      margin: 1.2rem 0;
      padding-left: 2.4rem;
      li + li {
        margin-top: 0.4rem;
      }
    }
  }
  .facts {
    display: grid;
    gap: 0.4rem;
    font-size: 1.5rem;
    b {
      margin-right: 0.8rem;
      color: ${Color.darkerGray()};
    }
    a {
      font-weight: 700;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 1fr);
    gap: 2rem;
    padding: 2rem 1.5rem 6rem;
    > header h1 {
      font-size: 2.8rem;
    }
    > nav {
      position: static;
      display: flex;
      flex-wrap: wrap;
      gap: 0.8rem;
      a {
        background: #fff;
        border: 1px solid var(--ui-border);
      }
    }
    article {
      padding: 1.6rem;
    }
  }
`;
