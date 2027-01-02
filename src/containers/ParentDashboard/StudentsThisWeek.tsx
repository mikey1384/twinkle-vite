import React from 'react';
import type { ParentLang } from './copy';
import type { DashboardPayload, StudentsWeek } from './types';

const TEXT = {
  ko: {
    title: '다른 학생들의 기록',
    lead: '학생마다 시작한 날부터 지금까지의 기록입니다.',
    together: (name?: string) => (name ? `${name} 님과 함께` : '자녀분과 함께')
  },
  en: {
    title: 'How other students got there',
    lead: 'What each of them did, from the day they started.',
    together: (name?: string) => (name ? `Together with ${name}` : 'Together with your child')
  }
};

// How other students got where they are, and where this parent's own child can
// pick it up. Nobody is named, and nothing asks the parent to share.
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
  if (!week?.items?.length) return null;
  const text = TEXT[lang];
  const started = new Set(dashboard?.activity?.flatMap(({ kinds }) => kinds.map(({ kind }) => kind)));
  if (dashboard?.exams?.length) started.add('arena');
  if (dashboard?.portfolio.length) started.add('apps');
  return (
    <section className="pd-card pd-students" aria-labelledby="pd-students-title">
      <h2 id="pd-students-title">{text.title}</h2>
      <p>{text.lead}</p>
      <ul className="pd-students-work">
        {week.items.map(({ slug, kind, subject, title, first, next, url }) => (
          <li key={slug}>
            <a href={url[lang]} target="_blank" rel="noreferrer">
              <span>{subject[lang]}</span>
              <b>{title[lang]}</b>
            </a>
            <p>
              <b>{text.together(dashboard?.child.username)}</b>
              {(started.has(kind) ? next : first)[lang]}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
