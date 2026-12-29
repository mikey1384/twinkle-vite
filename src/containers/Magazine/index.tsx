import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import Icon from '~/components/Icon';
import { Brand, Download, Editions } from './Header';
import {
  latestMagazineIssue as latest,
  issueUrl,
  readPosition,
  type Issue,
  type Language
} from './issue';
import { readStateReturnTo } from './returnNavigation';
import './magazine.css';
import Reader from './Reader';
import { Preview } from './LaunchArt';

const stories = [
  [4, 'Alzebra', 'Cast a spell with bubbles', '거품을 맞대 마법을 걸어요'],
  [
    6,
    'Lumine',
    'Build Lava Cat in one sentence',
    '영어 한 줄로 Lava Cat 만들기'
  ],
  [
    18,
    'Twinkle Explorers',
    'Find a guardian with a gold crown',
    '황금 왕관을 쓴 수호자를 찾아요'
  ]
] as const;

export default function Magazine() {
  const [search] = useSearchParams();
  const language = search.get('lang') === 'ko' ? 'ko' : 'en';
  return <Edition key={language} language={language} />;
}

function Edition({ language }: { language: Language }) {
  const ko = language === 'ko';
  const { issue: slug } = useParams();
  const location = useLocation();
  const returnTo = readStateReturnTo(location.state);
  const issueLinkState = returnTo ? { magazineReturnTo: returnTo } : undefined;
  const [issue, setIssue] = useState<Issue>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const missing = slug !== undefined && slug !== String(latest);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/magazine-assets/' + latest + (ko ? '/ko' : '') + '/manifest.json', {
      signal: controller.signal
    })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const data: Issue = await res.json();
        if (data.issue !== latest || data.pages?.length !== 28) throw Error();
        if (!controller.signal.aborted) setIssue({ ...data, language });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [attempt, ko, language]);

  useEffect(() => {
    const before = document.title;
    document.title =
      slug && !missing
        ? ko
          ? '트윈클 월드 · 제1호'
          : 'Twinkle World · Issue ' + slug
        : ko
          ? '트윈클 월드'
          : 'Twinkle World';
    return () => {
      document.title = before;
    };
  }, [slug, missing, ko]);

  if (missing || failed || !issue) {
    return (
      <main lang={language} className="tw-mag tw-wait">
        <Brand language={language} />
        <Editions language={language} />
        {missing ? (
          <Link to={ko ? '/magazine?lang=ko' : '/magazine'}>
            {ko ? '잡지 목록 보기' : 'Browse the available issues'}
          </Link>
        ) : failed ? (
          <>
            <p>
              {ko
                ? '잡지를 불러오지 못했어요.'
                : 'We couldn’t load the magazine.'}
            </p>
            <button
              onClick={() => {
                setFailed(false);
                setAttempt(attempt + 1);
              }}
            >
              {ko ? '다시 시도' : 'Try again'}
            </button>
          </>
        ) : (
          <p role="status">
            {ko ? '트윈클 월드를 펼치고 있어요…' : 'Opening Twinkle World…'}
          </p>
        )}
      </main>
    );
  }

  if (slug) return <Reader issue={issue} />;
  const current = readPosition(issue);
  const resume = current > 1 && current < issue.pages.length;
  const start = issueUrl(issue, 1);
  const coverPage = issue.pages[0];
  return (
    <main lang={language} className="tw-mag tw-shelf">
      <div className="tw-shelf-backdrop" aria-hidden="true" />
      <div className="tw-shelf-scroll">
        <header>
          <Brand language={language} />
          <Editions language={language} />
          <Link to="/" className="tw-home">
            <span>{ko ? '트윈클 홈' : 'Explore Twinkle'}</span>{' '}
            <Icon icon="arrow-right" />
          </Link>
        </header>
        <div className="tw-shelf-inner">
          <section className="tw-feature" aria-labelledby="tw-feature-title">
            <Link
              className="tw-cover"
              data-twinkle-guide="magazine-cover"
              to={start}
              state={issueLinkState}
              aria-label={
                ko ? '창간호 처음부터 읽기' : 'Open Issue 01 from the cover'
              }
            >
              <img
                src={issue.cover}
                width={coverPage?.width || 1800}
                height={coverPage?.height || 2546}
                decoding="async"
                fetchPriority="high"
                alt={
                  ko
                    ? '트윈클 월드 창간호. 초록 용 앞에서 등불을 든 마법사.'
                    : 'Twinkle World, Issue 01. A wizard holds a lantern before a green dragon.'
                }
              />
            </Link>
            <div className="tw-cover-copy">
              <p className="tw-issue-tag">
                {ko ? '창간호' : 'ISSUE 01'} <i /> {issue.pages.length}
                {ko ? '쪽' : ' PAGES'} <i /> {ko ? '한국어 가족판' : 'ENGLISH'}
              </p>
              <h1 id="tw-feature-title">
                {ko ? '알제브라의' : 'Alzebra’s'}
                <br />
                <em>{ko ? '마법 대결!' : 'Spell Duel!'}</em>
              </h1>
              <p className="tw-deck">
                {ko
                  ? '거품 공격을 막고, 직접 게임도 만들고, 내 AI 카드에 생명을 불어넣어 보세요. 게임 화면을 누르면 바로 시작할 수 있어요.'
                  : 'Duel a Foamlet, build a game and bring your AI Cards to life. Tap a game screenshot to play.'}
              </p>
              <div className="tw-actions">
                <Link
                  className="tw-read"
                  to={resume ? issueUrl(issue, current) : start}
                  state={issueLinkState}
                >
                  <Icon icon={resume ? 'bookmark' : 'book-open'} />
                  {ko
                    ? resume
                      ? current + '쪽부터 이어 읽기'
                      : '창간호 읽기'
                    : resume
                      ? 'Continue on page ' + current
                      : 'Read Issue 01'}
                </Link>
                <Download issue={issue} />
              </div>
            </div>
          </section>
          <section aria-labelledby="tw-contents">
            <h2 id="tw-contents">
              {ko ? '이런 이야기가 있어요' : 'Inside this issue'}
            </h2>
            <div className="tw-stories">
              {stories.map(([page, name, line, koreanLine]) => {
                const storyPage = issue.pages[page - 1];
                return (
                  <Link
                    key={page}
                    to={issueUrl(issue, page)}
                    state={issueLinkState}
                  >
                    {issue.issue === 1 ? (
                      <Preview issueNumber={issue.issue} page={storyPage} />
                    ) : (
                      <img
                        loading="lazy"
                        decoding="async"
                        width={storyPage.width}
                        height={storyPage.height}
                        src={storyPage.thumbnail}
                        alt=""
                      />
                    )}
                    <div>
                      <small>{ko ? page + '쪽' : 'PAGE ' + page}</small>
                      <strong>{name}</strong>
                      <span>{ko ? koreanLine : line}</span>
                    </div>
                    <Icon icon="chevron-right" />
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
