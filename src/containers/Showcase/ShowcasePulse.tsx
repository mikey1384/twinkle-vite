import React, { useMemo } from 'react';
import { SHOWCASE_COPY, type ShowcaseLang, type ShowcaseProofStats } from './copy';
import {
  formatRelativeTime,
  newsPageLabel,
  newsPageTone,
  type ShowcaseNewsEdition
} from './newspaper';

// Hero "Happening on Twinkle now" card. It only ever shows real data: the
// newest stories from the live Twinkle Newspaper edition, or (when no edition
// is available) the live showcase proof counts from the catalog endpoint.
export default function ShowcasePulse({
  lang,
  edition,
  proof,
  onOpenNewspaper
}: {
  lang: ShowcaseLang;
  edition: ShowcaseNewsEdition | null;
  proof: ShowcaseProofStats;
  onOpenNewspaper: () => void;
}) {
  const copy = SHOWCASE_COPY[lang];
  const items = useMemo(() => {
    if (!edition) return [];
    return [...edition.allStories]
      .sort((a, b) => b.occurredAt - a.occurredAt)
      .slice(0, 4);
  }, [edition]);

  if (!items.length) {
    return (
      <div className="ls-card ls-pulse">
        <div className="ls-pulse-h">
          <b>
            <i className="lp-live" aria-hidden="true" />
            {copy.pulseProofTitle}
          </b>
        </div>
        <ul className="ls-pulse-proof">
          <li>
            <b>{proof.publishedAppsCount}+</b>
            <span>{copy.proof1}</span>
          </li>
          <li>
            <b>{proof.peerPlayPercent}%</b>
            <span>{copy.proof2}</span>
          </li>
          <li>
            <b>{copy.proof3Bold}</b>
            <span>{copy.proof3}</span>
          </li>
        </ul>
      </div>
    );
  }

  return (
    <div className="ls-card ls-pulse">
      <div className="ls-pulse-h">
        <b>
          <i className="lp-live" aria-hidden="true" />
          {copy.pulseTitle}
        </b>
        <span>{edition?.dateKey ? copy.npDate(edition.dateKey) : copy.pulseLatest}</span>
      </div>
      <ul className="ls-feed">
        {items.map((story) => {
          const tone = newsPageTone(story.pageKey);
          const when = formatRelativeTime(story.occurredAt, lang);
          return (
            <li key={story.key}>
              <button type="button" onClick={onOpenNewspaper}>
                <span className="ls-f-ic" style={{ background: tone.tint }} aria-hidden="true">
                  <i style={{ background: tone.color }} />
                </span>
                <span className="ls-f-txt">
                  <span className="ls-f-h">{story.headline}</span>
                  <small>
                    {newsPageLabel(story.pageKey, lang)}
                    {when ? ` · ${when}` : ''}
                  </small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
