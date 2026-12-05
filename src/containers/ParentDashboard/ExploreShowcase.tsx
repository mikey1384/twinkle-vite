import React, { useEffect, useState } from 'react';
import type { ParentCopy } from './copy';
import type { DashboardPayload } from './types';

interface Track {
  key: string;
  name: string;
  small: string;
  value: number;
  metric: string;
  footLabel: string;
  footValue: number;
  effort: number;
  color: string;
  tint: string;
  icon: React.ReactNode;
}

// Effort bars compare how much activity went into each track relative to the
// busiest one: never a grade, score, target, or ranking against other kids.
function relativeEffort(values: number[]) {
  const max = Math.max(0, ...values);
  return values.map((v) => (max > 0 && v > 0 ? Math.max(6, (v / max) * 100) : 0));
}

export default function ExploreShowcase({
  t,
  snapshots
}: {
  t: ParentCopy;
  snapshots: DashboardPayload['learningSnapshots'];
}) {
  const [barsReady, setBarsReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setBarsReady(true), 250);
    return () => window.clearTimeout(timer);
  }, []);

  const { alzebra, wordBattle, grammarbles, mathLab, logicAndArena } = snapshots;
  const efforts = relativeEffort([
    alzebra.solvesCount + alzebra.milestonesEarned,
    grammarbles.questsCleared + grammarbles.skillsMastered,
    mathLab.puzzlesSolved,
    logicAndArena.nonogramClears + logicAndArena.arenaEffortSessions
  ]);

  const tracks: Track[] = [
    {
      key: 'alzebra',
      name: t.alzebraName,
      small: t.alzebraSmall,
      value: alzebra.milestonesEarned,
      metric: t.alzebraMetric,
      footLabel: t.alzebraSub,
      footValue: alzebra.solvesCount,
      effort: efforts[0],
      color: '#418ceb',
      tint: '#eaf3fe',
      icon: (
        <>
          <rect x="3" y="3" width="18" height="18" rx="5" fill="#418ceb" />
          <path d="M8 12h8M12 8v8" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="18" cy="6" r="3" fill="#ffcb32" />
        </>
      )
    },
    {
      key: 'grammarbles',
      name: t.grammarblesName,
      small: t.grammarblesSmall,
      value: grammarbles.skillsMastered,
      metric: t.grammarblesMetric,
      footLabel: t.grammarblesSub,
      footValue: grammarbles.questsCleared,
      effort: efforts[1],
      color: '#28b62c',
      tint: '#eaf8eb',
      icon: (
        <>
          <circle cx="12" cy="12" r="9" fill="#28b62c" />
          <path d="M8 9h8M8 12.5h5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="16.5" cy="15.5" r="2.4" fill="#ffcb32" />
        </>
      )
    },
    {
      key: 'mathlab',
      name: t.mathLabName,
      small: t.mathLabSmall,
      value: mathLab.puzzlesSolved,
      metric: t.mathLabMetric,
      footLabel: t.mathLabSub,
      footValue: mathLab.persistedSolves,
      effort: efforts[2],
      color: '#ffcb32',
      tint: '#fff8e1',
      icon: (
        <>
          <rect x="3" y="3" width="8" height="8" rx="2" fill="#ffcb32" />
          <rect x="13" y="3" width="8" height="8" rx="4" fill="#1e2a5a" />
          <rect x="3" y="13" width="8" height="8" rx="4" fill="#1e2a5a" />
          <polygon points="17,13 21,21 13,21" fill="#ffcb32" />
        </>
      )
    },
    {
      key: 'logic',
      name: t.logicTitle,
      small: t.logicSmall,
      value: logicAndArena.nonogramClears,
      metric: t.logicMetric,
      footLabel: t.logicSub,
      footValue: logicAndArena.arenaEffortSessions,
      effort: efforts[3],
      color: '#1e2a5a',
      tint: '#eef0f7',
      icon: (
        <>
          <g fill="#1e2a5a">
            <rect x="3" y="3" width="5" height="5" rx="1" />
            <rect x="9.5" y="3" width="5" height="5" rx="1" opacity=".25" />
            <rect x="16" y="3" width="5" height="5" rx="1" />
            <rect x="3" y="9.5" width="5" height="5" rx="1" opacity=".25" />
            <rect x="9.5" y="9.5" width="5" height="5" rx="1" />
            <rect x="16" y="9.5" width="5" height="5" rx="1" opacity=".25" />
            <rect x="3" y="16" width="5" height="5" rx="1" />
            <rect x="9.5" y="16" width="5" height="5" rx="1" opacity=".25" />
          </g>
          <rect x="16" y="16" width="5" height="5" rx="1" fill="#61e265" />
        </>
      )
    }
  ];

  return (
    <div className="pd-explore">
      <article className="pd-card pd-wb" aria-labelledby="pd-wb-title">
        <div className="pd-wb-left">
          <div className="pd-eyebrow">{t.learningTitle}</div>
          <div className="pd-t-head">
            <span className="pd-t-ico" style={{ backgroundColor: '#fff7ed' }} aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24">
                <polygon points="12,2 22,9 18,21 6,21 2,9" fill="#ff8c00" />
                <path
                  d="M8.5 11.5l2.5 2.5 4.5-5"
                  stroke="#fff"
                  strokeWidth="2.2"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <h3 id="pd-wb-title">
              {t.wordBattleName} <small>{t.wordBattleSmall}</small>
            </h3>
          </div>
          <div className="pd-big">
            <b className="pd-num">{wordBattle.wordsMasteredTotal}</b>
            <span>{t.wordBattleMetric}</span>
          </div>
          <div className="pd-plus">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 19V5M5 12l7-7 7 7"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </svg>
            <b className="pd-num">+{wordBattle.wordsMastered7d}</b>
            <span>{t.wordBattleRecentSuffix}</span>
          </div>
        </div>
        <div className="pd-words">
          <div className="pd-eyebrow">{t.wordBattleRecentLabel}</div>
          {wordBattle.recentMasteredWords.length > 0 ? (
            <div className="pd-word-chips">
              {wordBattle.recentMasteredWords.map((word) => (
                <span key={word} className="pd-word" lang="en">
                  {word}
                </span>
              ))}
            </div>
          ) : (
            <p className="pd-words-empty">{t.wordBattleEmpty}</p>
          )}
        </div>
      </article>

      <div className="pd-tracks">
        {tracks.map((track) => (
          <article key={track.key} className="pd-card pd-track">
            <div className="pd-t-head">
              <span
                className="pd-t-ico"
                style={{ backgroundColor: track.tint }}
                aria-hidden="true"
              >
                <svg width="24" height="24" viewBox="0 0 24 24">
                  {track.icon}
                </svg>
              </span>
              <h3>
                {track.name} <small>{track.small}</small>
              </h3>
            </div>
            <div className="pd-big">
              <b className="pd-num">{track.value}</b>
              <span>{track.metric}</span>
            </div>
            <div className="pd-effort" aria-hidden="true">
              <i
                style={{
                  width: barsReady ? `${track.effort}%` : '0%',
                  backgroundColor: track.color
                }}
              />
            </div>
            <div className="pd-t-foot">
              <span>{track.footLabel}</span>
              <b className="pd-num">{track.footValue}</b>
            </div>
          </article>
        ))}
      </div>
      <p className="pd-explore-note">
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M7 6v4M7 4v.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <span>{t.exploreNote}</span>
      </p>
    </div>
  );
}
