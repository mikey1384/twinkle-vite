import React from 'react';
import type { ParentLang } from './copy';
import { GUIDE_CHAPTERS, TOGETHER, type Start } from './togetherCopy';

// What a child can try next, and how a parent can help with each.
export default function Together({
  lang,
  starts,
  learner
}: {
  lang: ParentLang;
  starts: Start[];
  learner?: boolean;
}) {
  const text = TOGETHER[lang];
  return (
    <div className="pd-starter">
      {starts.map((start, index) => {
        const guide = text.starts[start];
        return (
          <details key={start} open={index === 0}>
            <summary>{guide.title}</summary>
            <p>{guide.about}</p>
            {guide.examples ? (
              <>
                <h4>{guide.examplesTitle}</h4>
                <ul className="pd-starter-examples">
                  {guide.examples.map(({ en, note }) => (
                    <li key={en}>
                      <b lang="en">{en}</b>
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <h4>{text.help}</h4>
            <ul className="pd-starter-help">
              {guide.help.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="pd-starter-where">
              <b>{text.where}</b>{' '}
              {(learner && guide.learnerWhere) || guide.where}
            </p>
            {/* the guide is written in Korean */}
            {lang === 'ko' ? (
              <a
                href={`/guide#${GUIDE_CHAPTERS[start]}`}
                target="_blank"
                rel="noreferrer"
              >
                설명서에서 순서대로 보기
              </a>
            ) : null}
          </details>
        );
      })}
    </div>
  );
}
