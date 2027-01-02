import React, { useEffect, useRef } from 'react';
import { useAppContext } from '~/contexts';
import type { ParentLang } from './copy';
import type { DashboardPayload, StudentsWeek } from './types';

const TEXT = {
  ko: {
    title: '다른 학생들의 기록',
    lead: '트윈클닷컴 회원들이 실제로 푼 문제와 만든 앱입니다.',
    right: '맞힌 답',
    play: '직접 해 보기',
    more: '전체 기록 보기',
    together: '자녀분과 함께 해 보세요!'
  },
  en: {
    title: 'How other students got there',
    lead: 'Real questions twin-kle.com members answered, and apps they made.',
    right: 'Their answer, correct',
    play: 'Play it yourself',
    more: 'See the full record',
    together: 'Try this with your child!'
  }
};

// Other members' real work, how they got there, and where this parent's own
// child can pick it up. Nothing asks the parent to share.
export default function StudentsThisWeek({
  lang,
  week,
  dashboard
}: {
  lang: ParentLang;
  week?: StudentsWeek | null;
  // the child on the page, when there is one
  dashboard?: DashboardPayload;
}) {
  const markStudentsSeen = useAppContext((v) => v.requestHelpers.markStudentsSeen);
  const listRef = useRef<HTMLUListElement>(null);
  const slugs = week?.items.map(({ slug }) => slug).join(' ');
  // each story counts once it is really on the screen: its member earns Coins
  useEffect(() => {
    if (!slugs || !listRef.current) return;
    const observer = new IntersectionObserver((entries) => {
      const seen = entries.filter(({ isIntersecting }) => isIntersecting).map(({ target }) => target);
      if (!seen.length) return;
      seen.forEach((target) => observer.unobserve(target));
      void markStudentsSeen(seen.map((target) => (target as HTMLElement).dataset.slug || '')).catch(() => undefined);
    }, { threshold: 0.3 });
    for (const story of listRef.current.children) observer.observe(story);
    return () => observer.disconnect();
  }, [markStudentsSeen, slugs]);
  if (!week?.items?.length) return null;
  const text = TEXT[lang];
  const started = new Set(dashboard?.activity?.flatMap(({ kinds }) => kinds.map(({ kind }) => kind)));
  if (dashboard?.exams?.length) started.add('arena');
  if (dashboard?.portfolio.length) started.add('apps');
  return (
    <section className="pd-card pd-students" aria-labelledby="pd-students-title">
      <h2 id="pd-students-title">{text.title}</h2>
      <p>{text.lead}</p>
      <ul className="pd-students-work" ref={listRef}>
        {week.items.map(({ slug, kind, subject, title, question, app, steps, first, next, url, member }) => (
          <li key={slug} data-slug={slug}>
            {app ? (
              <a className="pd-work-show" href={app.playUrl} target="_blank" rel="noreferrer">
                <img src={app.imageUrl} alt={app.title} loading="lazy" />
              </a>
            ) : question ? (
              <div className="pd-work-show">
                <figure className="pd-work-paper">
                  <figcaption>{question.when[lang]}</figcaption>
                  {/* checked by the server: plain tags and math only */}
                  <div lang={question.lang} dangerouslySetInnerHTML={{ __html: question.promptHtml }} />
                  <ol lang={question.lang}>
                    {question.choicesHtml.map((choice, index) => (
                      <li key={index} className={index === question.answer ? 'is-right' : undefined}>
                        <i aria-hidden="true">{'ABCDE'[index]}</i>
                        <span dangerouslySetInnerHTML={{ __html: choice }} />
                        {index === question.answer ? <em lang={lang}>{text.right}</em> : null}
                      </li>
                    ))}
                  </ol>
                </figure>
              </div>
            ) : null}
            <div className="pd-work-told">
              <a className="pd-work-member" href={member.url} target="_blank" rel="noreferrer">
                {member.pictureUrl ? <img src={member.pictureUrl} alt="" loading="lazy" /> : null}
                <span>
                  <b>{member.username}</b>
                  {member.since[lang]}
                </span>
              </a>
              <p className="pd-work-subject">{subject[lang]}</p>
              <h3>{title[lang]}</h3>
              {steps?.length ? (
                <ol className="pd-work-steps">
                  {steps.map((step) => (
                    <li key={step.when[lang]} className={step.alone ? 'is-alone' : undefined}>
                      <time>{step.when[lang]}</time>
                      <span>{step.how[lang]}</span>
                      {step.total ? (
                        <b>
                          {step.right}/{step.total}
                        </b>
                      ) : null}
                    </li>
                  ))}
                </ol>
              ) : null}
              <p className="pd-work-links">
                {app ? (
                  <a href={app.playUrl} target="_blank" rel="noreferrer">
                    {text.play}
                  </a>
                ) : null}
                <a href={url[lang]} target="_blank" rel="noreferrer">
                  {text.more}
                </a>
              </p>
              <div className="pd-work-together">
                <b>{text.together}</b>
                <span>{(started.has(kind) ? next : first)[lang]}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
