import React from 'react';
import { Link } from 'react-router-dom';
import { latestMagazineIssue } from '~/containers/Magazine/issue';
import { guidePages } from '~/containers/Magazine/parentGuide';
import type { ParentCopy, ParentLang } from './copy';
import type { DashboardPayload } from './types';

// Twinkle World, the closest thing parents have to a manual (Mikey 12-24).
export default function MagazineGuide({
  t,
  lang,
  learning
}: {
  t: ParentCopy;
  lang: ParentLang;
  learning?: DashboardPayload['learningSnapshots'];
}) {
  const query = lang === 'ko' ? '&lang=ko' : '';
  const base = `/magazine-assets/${latestMagazineIssue}${lang === 'ko' ? '/ko' : ''}/`;
  const picture = (page: number, width: number) =>
    `${base}${String(page).padStart(2, '0')}-${width}.webp`;
  const to = (page: number) =>
    `/magazine/${latestMagazineIssue}?page=${page}${query}`;
  // the magazine's masthead leads back here
  const state = { magazineReturnTo: `/parent?lang=${lang}` };

  return (
    <section className="pd-card pd-guide" aria-labelledby="pd-guide-title">
      <Link
        className="pd-guide-cover"
        to={to(1)}
        state={state}
        tabIndex={-1}
        aria-hidden="true"
      >
        <img src={picture(1, 640)} alt="" loading="lazy" />
      </Link>
      <div className="pd-guide-body">
        <span className="pd-eyebrow">{t.guideEyebrow}</span>
        <h2 id="pd-guide-title">{t.guideTitle}</h2>
        <p className="pd-guide-lead">{t.guideLead}</p>
        <Link className="pd-btn pd-btn-blue" to={to(1)} state={state}>
          {t.guideOpen}
        </Link>
        <h3>{t.guidePagesTitle}</h3>
        <ul className="pd-guide-pages">
          {guidePages(learning).map((item) => (
            <li key={item.page}>
              <Link to={to(item.page)} state={state}>
                <img src={picture(item.page, 200)} alt="" loading="lazy" />
                <span>
                  <b>{item[lang]}</b>
                  <small>
                    {item.theirs ? t.guideTheirs : t.guidePage(item.page)}
                  </small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
