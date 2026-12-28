import React from 'react';
import Icon from '~/components/Icon';
import MagazineGuide from './MagazineGuide';
import type { ParentCopy, ParentLang } from './copy';
import { PARENT_INTRO } from './parentIntro';

// The parent page for someone who isn't signed in: what this is, whether it's
// safe, and how to start (Mikey, 2026-12-24). Joining from here skips the
// question about who they are.
export default function JoinAsParent({
  t,
  lang,
  invited,
  onJoin,
  onLogIn,
  onUseEmailLink
}: {
  t: ParentCopy;
  lang: ParentLang;
  // they opened the link their child sent
  invited: boolean;
  onJoin: () => void;
  onLogIn: () => void;
  onUseEmailLink: () => void;
}) {
  const intro = PARENT_INTRO[lang];
  return (
    <main className="pd-shell pd-family">
      <section className="pd-card pd-join" aria-labelledby="pd-join-title">
        <div className="pd-join-ask">
          {invited ? (
            <p className="pd-status-ok pd-join-invited">{t.invitedByChild}</p>
          ) : null}
          <h1 id="pd-join-title">{intro.title}</h1>
          <p>{intro.lead}</p>
          <div className="pd-join-actions">
            <button
              type="button"
              className="pd-btn pd-btn-blue"
              onClick={onJoin}
            >
              {intro.join}
            </button>
            <button
              type="button"
              className="pd-btn pd-btn-soft"
              onClick={onLogIn}
            >
              {intro.logIn}
            </button>
          </div>
          <button
            type="button"
            className="pd-text-button"
            onClick={onUseEmailLink}
          >
            {intro.emailLink}
          </button>
        </div>
        <ul className="pd-join-points">
          {intro.points.map((point) => (
            <li key={point.icon}>
              <span aria-hidden="true">
                <Icon icon={point.icon} />
              </span>
              <div>
                <h2>{point.title}</h2>
                <p>{point.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <MagazineGuide t={t} lang={lang} />
    </main>
  );
}
