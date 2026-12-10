import React, { useMemo, useState } from 'react';
import { css, cx } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import {
  SPARK_FORUM_BRANCH_POINT_LEVELS,
  SPARK_FORUM_FEATURE_LABELS,
  SPARK_FORUM_MAX_BRANCH_POINTS,
  SPARK_FORUM_PATHS,
  SPARK_FORUM_PERK_BY_ID,
  formatRespecWait,
  getNextBranchPointLevel,
  getPerkState,
  getPerkStateLabel,
  getPerksForPath,
  getRespecSecondsLeft,
  getUnlockedFeatures,
  type SparkForumFeatureKey,
  type SparkForumPerkId,
  type SubjectSparkForumState
} from '~/helpers/subjectSparkForum';
import SparkDrawerShell, { SparkSwitch } from './SparkDrawerShell';
import SparkForumIcon, { SparkSpinner } from './SparkForumIcon';
import { useSparkForum } from './SparkForumContext';

const SERIF =
  "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif";

// Always the warm talent-parchment look, whatever theme the forum wears.
const treeCss = css`
  --tree-ink: #f3e8d2;
  --tree-muted: #a8987a;
  --tree-line: #3d3428;
  --tree-gold: #d4ad55;
  position: relative;
  min-height: 100%;
  padding: 2.4rem;
  border-radius: 18px;
  border: 1px solid #000;
  background: #1b1712;
  color: var(--tree-ink);
  box-shadow:
    inset 0 0 0 1px rgba(212, 173, 85, 0.25),
    inset 0 1px 0 rgba(255, 255, 255, 0.06),
    0 30px 60px -24px rgba(20, 14, 6, 0.6);
  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 26px 26px 0 0;
    padding: 1.6rem 1.2rem 3rem;
  }
  h2,
  h3,
  h4 {
    font-family: ${SERIF};
  }
`;

const closeCss = css`
  border: 1px solid #000;
  background: #2a231b;
  color: #fbeccb;
`;

const topCss = css`
  display: flex;
  align-items: flex-start;
  gap: 1.2rem 2rem;
  flex-wrap: wrap;
  margin: 0 4.4rem 1.8rem 0;
  h2 {
    margin: 0;
    font-size: 2.6rem;
    color: #fbeccb;
    text-shadow: 0 2px 0 #000;
  }
  p {
    margin: 0.2rem 0 0;
    color: var(--tree-muted);
    font-size: 1.3rem;
    max-width: 52ch;
  }
`;

const tBtnCss = css`
  appearance: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 1.2rem;
  border-radius: 8px;
  border: 1px solid #000;
  background: #3a3127;
  color: var(--tree-ink);
  font: inherit;
  font-weight: 800;
  font-size: 1.25rem;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.08),
    0 1px 0 rgba(0, 0, 0, 0.5);
  &:hover:not([disabled]) {
    background: #463b2f;
  }
  &[disabled] {
    opacity: 0.45;
    cursor: not-allowed;
  }
  svg {
    width: 1.4rem;
    height: 1.4rem;
    color: var(--tree-gold);
  }
`;

const masterCss = css`
  display: flex;
  align-items: center;
  gap: 1.2rem 1.6rem;
  flex-wrap: wrap;
  padding: 1.2rem 1.4rem;
  margin-bottom: 1.6rem;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid var(--tree-line);
  .spark-master__copy {
    flex: 1;
    min-width: 20rem;
  }
  .spark-master__copy b {
    display: block;
    font-size: 1.45rem;
    color: #fbeccb;
  }
  .spark-master__copy small {
    color: var(--tree-muted);
    font-size: 1.2rem;
  }
`;

const segCss = css`
  display: inline-flex;
  padding: 3px;
  gap: 2px;
  background: #0e0c09;
  border: 1px solid #000;
  border-radius: 10px;
  button {
    appearance: none;
    border: 0;
    background: none;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.6rem 1.2rem;
    border-radius: 7px;
    font: inherit;
    font-size: 1.25rem;
    font-weight: 800;
    color: var(--tree-muted);
  }
  button[aria-pressed='true'] {
    background: #f3e8d2;
    color: #2a2116;
    box-shadow: inset 0 1px 0 #fff;
  }
  button[disabled] {
    cursor: not-allowed;
  }
`;

const railCss = css`
  display: flex;
  align-items: center;
  gap: 1.4rem;
  flex-wrap: wrap;
  padding: 1.2rem 1.4rem;
  margin-bottom: 2.2rem;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid var(--tree-line);
  .spark-rail__lead {
    min-width: 18rem;
  }
  .spark-rail__lead b {
    display: block;
    font-size: 2rem;
    font-weight: 900;
    color: #fde68a;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
  }
  .spark-rail__lead small {
    color: var(--tree-muted);
    font-size: 1.2rem;
    font-weight: 700;
  }
  @media (max-width: ${mobileMaxWidth}) {
    .spark-rail__lead {
      min-width: 0;
      width: 100%;
    }
  }
`;

const pipsCss = css`
  display: flex;
  gap: 0.7rem;
  flex-wrap: wrap;
  .spark-pip {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
  }
  .spark-pip__gem {
    width: 2.6rem;
    height: 2.6rem;
    transform: rotate(45deg);
    border-radius: 6px;
    border: 1.5px solid #4a3f31;
    background: #15120e;
  }
  .spark-pip[data-state='available'] .spark-pip__gem {
    background: #eab308;
    border-color: #fde68a;
    box-shadow: 0 0 12px rgba(234, 179, 8, 0.55);
  }
  .spark-pip[data-state='spent'] .spark-pip__gem {
    background: #1fae6b;
    border-color: #6ee7b7;
  }
  .spark-pip small {
    font-size: 1rem;
    font-weight: 800;
    color: var(--tree-muted);
    font-variant-numeric: tabular-nums;
  }
  .spark-pip[data-state='available'] small,
  .spark-pip[data-state='spent'] small {
    color: #fbeccb;
  }
`;

const gridCss = css`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: 1.6rem;
  @media (max-width: ${mobileMaxWidth}) {
    column-gap: 0.6rem;
  }
`;

const pathHeadCss = css`
  text-align: center;
  padding: 0 0.2rem 0.8rem;
  .spark-crest {
    width: 5.2rem;
    height: 5.2rem;
    margin: 0 auto 0.7rem;
    border-radius: 50%;
    display: grid;
    place-items: center;
    color: #fff;
    background: var(--pc);
    border: 2px solid var(--tree-gold);
    box-shadow:
      0 0 0 4px #15120e,
      0 0 0 5px rgba(212, 173, 85, 0.4);
  }
  .spark-crest svg {
    width: 2.4rem;
    height: 2.4rem;
  }
  h3 {
    margin: 0;
    font-size: 1.8rem;
    color: #fbeccb;
    line-height: 1.2;
  }
  p {
    margin: 0.1rem 0 0.3rem;
    font-size: 1.15rem;
    color: var(--tree-muted);
  }
  .spark-path__count {
    font-size: 1.1rem;
    font-weight: 900;
    color: var(--pc);
    letter-spacing: 0.06em;
  }
  @media (max-width: ${mobileMaxWidth}) {
    .spark-crest {
      width: 4rem;
      height: 4rem;
    }
    h3 {
      font-size: 1.35rem;
    }
    p {
      display: none;
    }
  }
`;

const cellCss = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
  padding: 2rem 0 0.6rem;
  &::before {
    content: '';
    position: absolute;
    top: -0.4rem;
    height: 2.4rem;
    width: 4px;
    left: calc(50% - 2px);
    border-radius: 2px;
    background: #2c251c;
    box-shadow: inset 0 0 0 1px #000;
  }
  &[data-first='true']::before {
    display: none;
  }
  &[data-lit='true']::before {
    background: var(--pc);
    box-shadow: 0 0 10px var(--pc);
  }
  .spark-node__name {
    margin-top: 0.8rem;
    font-weight: 800;
    font-size: 1.25rem;
    text-align: center;
    line-height: 1.2;
    color: #e9dcc0;
  }
  .spark-node__req {
    font-size: 1.05rem;
    font-weight: 800;
    color: var(--tree-muted);
    font-variant-numeric: tabular-nums;
  }
  &[data-state='level_locked'] .spark-node__name {
    color: #8a7c63;
  }
  &[data-state='unlocked'] .spark-node__name {
    color: #fff;
  }
  @media (max-width: ${mobileMaxWidth}) {
    .spark-node__name {
      font-size: 1.1rem;
    }
  }
`;

const nodeCss = css`
  appearance: none;
  cursor: pointer;
  position: relative;
  width: 6.4rem;
  height: 6.4rem;
  border-radius: 14px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 2px solid #4a3f31;
  background: #221c15;
  color: #6f6352;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.06),
    inset 0 -3px 6px rgba(0, 0, 0, 0.5),
    0 3px 0 #000;
  transition:
    transform 0.12s,
    box-shadow 0.2s,
    border-color 0.2s;
  svg {
    width: 2.8rem;
    height: 2.8rem;
    stroke-width: 1.7;
  }
  &:hover {
    transform: translateY(-2px);
  }
  &:focus-visible {
    outline: 2px solid #fbeccb;
    outline-offset: 4px;
  }
  &[data-selected='true'] {
    outline: 2px solid #fbeccb;
    outline-offset: 4px;
  }
  &[data-state='available'] {
    border-color: #eab308;
    color: #fde68a;
    background: #2f2618;
    animation: spark-node-ready 1.8s ease-in-out infinite;
  }
  &[data-state='unlocked'] {
    border-color: #fff;
    color: #fff;
    background: var(--pc);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.4),
      inset 0 -3px 6px rgba(0, 0, 0, 0.3),
      0 3px 0 #000,
      0 0 18px var(--pc);
  }
  &[data-state='level_locked'] {
    opacity: 0.5;
  }
  &[data-state='needs_prereq'],
  &[data-state='no_points'] {
    opacity: 0.8;
  }
  &[data-capstone='true'] {
    border-radius: 50%;
  }
  &[data-capstone='true'][data-state='unlocked'] {
    background: #eab308;
    color: #3b2a06;
    border-color: #fef9c3;
    box-shadow:
      0 0 0 3px #1e2438,
      0 0 0 5px #eab308,
      0 0 26px rgba(234, 179, 8, 0.7);
  }
  .spark-node__corner {
    position: absolute;
    right: -0.7rem;
    bottom: -0.7rem;
    width: 2.2rem;
    height: 2.2rem;
    border-radius: 50%;
    display: grid;
    place-items: center;
    border: 2px solid #15120e;
  }
  .spark-node__corner svg {
    width: 1.2rem;
    height: 1.2rem;
    stroke-width: 2.8;
  }
  &[data-state='unlocked'] .spark-node__corner {
    background: #fde68a;
    color: #3b2a06;
  }
  &[data-state='level_locked'] .spark-node__corner {
    background: #3a3127;
    color: #a8987a;
  }
  @keyframes spark-node-ready {
    0%,
    100% {
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.1),
        0 3px 0 #000;
    }
    50% {
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.1),
        0 3px 0 #000,
        0 0 18px 3px rgba(234, 179, 8, 0.5);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none !important;
  }
  @media (max-width: ${mobileMaxWidth}) {
    width: 5.2rem;
    height: 5.2rem;
    border-radius: 12px;
    svg {
      width: 2.2rem;
      height: 2.2rem;
    }
  }
`;

const detailCss = css`
  margin-top: 2rem;
  display: grid;
  grid-template-columns: 6.4rem minmax(0, 1fr) auto;
  gap: 1.4rem;
  align-items: start;
  padding: 1.6rem 1.8rem;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid var(--tree-line);
  .spark-detail__icon {
    width: 6.4rem;
    height: 6.4rem;
    border-radius: 16px;
    display: grid;
    place-items: center;
    color: #fff;
    background: var(--pc);
    border: 2px solid var(--tree-gold);
  }
  .spark-detail__icon svg {
    width: 3.2rem;
    height: 3.2rem;
  }
  h4 {
    margin: 0;
    font-size: 2rem;
    color: #fbeccb;
  }
  .spark-detail__meta {
    font-size: 1.1rem;
    font-weight: 800;
    color: var(--pc);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    margin: 0.1rem 0 0.5rem;
  }
  p {
    margin: 0;
    font-size: 1.35rem;
    color: #e1d4b8;
  }
  .spark-detail__effect {
    margin-top: 0.6rem;
    font-size: 1.25rem;
    color: #c8ba9c;
    display: flex;
    gap: 0.6rem;
  }
  .spark-detail__effect svg {
    color: #86efac;
    margin-top: 0.15rem;
  }
  .spark-detail__state {
    margin-top: 0.7rem;
    font-size: 1.2rem;
    font-weight: 800;
    color: #fde68a;
  }
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 4.8rem minmax(0, 1fr);
    .spark-detail__icon {
      width: 4.8rem;
      height: 4.8rem;
    }
    .spark-detail__action {
      grid-column: 1 / -1;
    }
  }
`;

const goCss = css`
  appearance: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 0.8rem 1.6rem;
  border-radius: 9px;
  font: inherit;
  font-weight: 900;
  font-size: 1.3rem;
  border: 1px solid #000;
  white-space: nowrap;
  background: #eab308;
  color: #3b2a06;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.6),
    0 2px 0 #a16207;
  &[disabled] {
    opacity: 0.45;
    cursor: not-allowed;
  }
  &[data-tone='quiet'] {
    background: #3a3127;
    color: #fbeccb;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  }
`;

const sectionCss = css`
  margin-top: 2rem;
  padding: 1.4rem 1.6rem;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid var(--tree-line);
  h3 {
    margin: 0 0 0.3rem;
    font-size: 1.7rem;
    color: #fbeccb;
    display: flex;
    align-items: center;
    gap: 0.7rem;
  }
  h3 svg {
    color: var(--tree-gold);
  }
  > p {
    margin: 0 0 1rem;
    color: var(--tree-muted);
    font-size: 1.25rem;
  }
  .spark-toggle-row {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.8rem 0;
    border-top: 1px dashed var(--tree-line);
    font-weight: 700;
    font-size: 1.35rem;
  }
  .spark-toggle-row span {
    flex: 1;
  }
`;

const errorCss = css`
  margin-top: 1.2rem;
  padding: 0.9rem 1.2rem;
  border-radius: 9px;
  background: rgba(225, 29, 72, 0.16);
  border: 1px solid rgba(253, 164, 175, 0.5);
  color: #fecdd3;
  font-weight: 700;
  font-size: 1.25rem;
`;

export default function SparkTreeDrawer() {
  const forum = useSparkForum();
  const sparkForum = forum?.sparkForum;
  if (!forum || !sparkForum || !forum.treeOpen) return null;
  return (
    <SparkDrawerShell
      label="Spark Tree"
      onClose={() => forum.setTreeOpen(false)}
      surfaceClassName={treeCss}
      closeClassName={closeCss}
    >
      <SparkTreeContent sparkForum={sparkForum} />
    </SparkDrawerShell>
  );
}

function SparkTreeContent({
  sparkForum
}: {
  sparkForum: SubjectSparkForumState;
}) {
  const forum = useSparkForum()!;
  const isOwner = sparkForum.viewerRole === 'owner';
  const [selectedPerkId, setSelectedPerkId] = useState<SparkForumPerkId | null>(
    null
  );
  const [respecConfirmShown, setRespecConfirmShown] = useState(false);
  const [error, setError] = useState('');
  const respecSecondsLeft = getRespecSecondsLeft(sparkForum.respecAvailableAt);
  const unlockedFeatures = useMemo(
    () => getUnlockedFeatures(sparkForum),
    [sparkForum]
  );
  const nextPointLevel = getNextBranchPointLevel(sparkForum.level);
  const plainPending = !!forum.pending['plainMode'];
  const selectedPerk = selectedPerkId
    ? SPARK_FORUM_PERK_BY_ID[selectedPerkId]
    : null;
  const selectedPath = selectedPerk
    ? SPARK_FORUM_PATHS.find((path) => path.key === selectedPerk.path)
    : null;

  return (
    <>
      <div className={topCss}>
        <div>
          <h2>Spark Tree</h2>
          <p>
            {SPARK_FORUM_MAX_BRANCH_POINTS} Branch Points, 15 perks. No forum can
            have everything, so every choice gives yours its own identity.
          </p>
        </div>
      </div>

      {isOwner && (
        <div className={masterCss}>
          <div className="spark-master__copy">
            <b>{sparkForum.plainMode ? 'Plain Subject' : 'Mini-forum is on'}</b>
            <small>
              {sparkForum.plainMode
                ? 'Visitors see the ordinary Subject. Your perks and settings stay saved.'
                : 'Visitors see only the pieces you switch ON below.'}
            </small>
          </div>
          <div className={segCss} role="group" aria-label="Forum mode">
            <button
              type="button"
              aria-pressed={sparkForum.plainMode}
              disabled={plainPending}
              onClick={() => handleSetPlainMode(true)}
            >
              Keep Plain
            </button>
            <button
              type="button"
              aria-pressed={!sparkForum.plainMode}
              disabled={plainPending}
              onClick={() => handleSetPlainMode(false)}
            >
              {plainPending ? <SparkSpinner /> : <SparkForumIcon name="wand" />}
              Customize
            </button>
          </div>
        </div>
      )}

      <div className={railCss}>
        <div className="spark-rail__lead">
          <b>
            {sparkForum.availableBranchPoints} to spend
          </b>
          <small>
            {sparkForum.totalBranchPoints} of {SPARK_FORUM_MAX_BRANCH_POINTS}{' '}
            earned · {sparkForum.spentBranchPoints} spent
            {nextPointLevel ? ` · next at Lv.${nextPointLevel}` : ''}
          </small>
        </div>
        <div className={pipsCss} aria-hidden="true">
          {SPARK_FORUM_BRANCH_POINT_LEVELS.map((at, index) => {
            const state =
              index < sparkForum.spentBranchPoints
                ? 'spent'
                : index < sparkForum.totalBranchPoints
                  ? 'available'
                  : 'locked';
            return (
              <span key={at} className="spark-pip" data-state={state}>
                <span className="spark-pip__gem" />
                <small>Lv.{at}</small>
              </span>
            );
          })}
        </div>
      </div>

      <div className={gridCss}>
        {SPARK_FORUM_PATHS.map((path) => {
          const perks = getPerksForPath(path.key);
          const unlockedCount = perks.filter((perk) =>
            sparkForum.unlockedPerks.includes(perk.id)
          ).length;
          return (
            <div
              key={path.key}
              style={{ '--pc': path.color } as React.CSSProperties}
            >
              <div className={pathHeadCss}>
                <div className="spark-crest">
                  <SparkForumIcon name={path.icon} />
                </div>
                <h3>{path.name}</h3>
                <p>{path.blurb}</p>
                <div className="spark-path__count">{unlockedCount} / 5</div>
              </div>
              {perks.map((perk, index) => {
                const perkState = getPerkState(perk.id, sparkForum);
                const pending = !!forum.pending[`perk:${perk.id}`];
                return (
                  <div
                    key={perk.id}
                    className={cellCss}
                    data-first={index === 0 ? 'true' : undefined}
                    data-lit={perkState === 'unlocked' ? 'true' : undefined}
                    data-state={perkState}
                  >
                    <button
                      type="button"
                      className={nodeCss}
                      data-state={perkState}
                      data-capstone={perk.tier === 5 ? 'true' : undefined}
                      data-selected={selectedPerkId === perk.id ? 'true' : undefined}
                      aria-label={`${perk.name}: ${getPerkStateLabel(
                        perk.id,
                        perkState
                      )}`}
                      onClick={() => {
                        setError('');
                        setSelectedPerkId(perk.id);
                      }}
                    >
                      {pending ? (
                        <SparkSpinner />
                      ) : (
                        <SparkForumIcon name={perk.icon} />
                      )}
                      {perkState === 'unlocked' || perkState === 'level_locked' ? (
                        <span className="spark-node__corner">
                          <SparkForumIcon
                            name={perkState === 'unlocked' ? 'check' : 'lock'}
                          />
                        </span>
                      ) : null}
                    </button>
                    <div className="spark-node__name">{perk.name}</div>
                    <div className="spark-node__req">Lv.{perk.minLevel}</div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <div
        className={detailCss}
        style={
          { '--pc': selectedPath?.color || '#d4ad55' } as React.CSSProperties
        }
        aria-live="polite"
      >
        {selectedPerk ? (
          <>
            <div className="spark-detail__icon">
              <SparkForumIcon name={selectedPerk.icon} />
            </div>
            <div>
              <h4>{selectedPerk.name}</h4>
              <div className="spark-detail__meta">
                {selectedPath?.name} · Tier {selectedPerk.tier} · Lv.
                {selectedPerk.minLevel}
              </div>
              <p>{selectedPerk.description}</p>
              <div className="spark-detail__effect">
                <SparkForumIcon name="check" />
                <span>{selectedPerk.effect}</span>
              </div>
              <div className="spark-detail__state">
                {getPerkStateLabel(
                  selectedPerk.id,
                  getPerkState(selectedPerk.id, sparkForum)
                )}
              </div>
            </div>
            {isOwner && (
              <div className="spark-detail__action">
                <button
                  type="button"
                  className={goCss}
                  disabled={
                    getPerkState(selectedPerk.id, sparkForum) !== 'available' ||
                    !!forum.pending[`perk:${selectedPerk.id}`]
                  }
                  onClick={() => handleUnlock(selectedPerk.id)}
                >
                  {forum.pending[`perk:${selectedPerk.id}`] ? (
                    <SparkSpinner />
                  ) : null}
                  {sparkForum.unlockedPerks.includes(selectedPerk.id)
                    ? 'Unlocked'
                    : 'Spend 1 point'}
                </button>
              </div>
            )}
          </>
        ) : (
          <div style={{ gridColumn: '1 / -1', color: 'var(--tree-muted)' }}>
            Tap a perk to read what it does
            {isOwner ? ' and spend a Branch Point.' : '.'}
          </div>
        )}
      </div>

      {error ? (
        <div className={errorCss} role="alert">
          {error}
        </div>
      ) : null}

      {isOwner && (
        <div className={sectionCss}>
          <h3>
            <SparkForumIcon name="eye" />
            What visitors see
          </h3>
          <p>
            {sparkForum.plainMode
              ? 'Plain mode is on, so all of these stay hidden. Choose Customize above to show the ones you switch ON.'
              : 'Every unlocked piece starts OFF. Switch on only what you want.'}
          </p>
          {unlockedFeatures.length === 0 ? (
            <div className="spark-toggle-row">
              <span>Unlock a perk to get your first switch.</span>
            </div>
          ) : (
            unlockedFeatures.map((feature) => (
              <FeatureToggleRow
                key={feature}
                feature={feature}
                checked={sparkForum.activeFeatures[feature] === true}
                pending={!!forum.pending[`feature:${feature}`]}
                onChange={(next) => handleToggleFeature(feature, next)}
              />
            ))
          )}
          <div style={{ display: 'flex', gap: '0.8rem', marginTop: '1rem' }}>
            <button
              type="button"
              className={tBtnCss}
              onClick={() => forum.openControls('appearance')}
            >
              <SparkForumIcon name="palette" />
              Forum settings
            </button>
          </div>
        </div>
      )}

      {isOwner && (
        <div className={sectionCss}>
          <h3>
            <SparkForumIcon name="refresh" />
            Respec
          </h3>
          <p>
            Refund every Branch Point and choose again. Saved settings stay;
            respec once every 7 days.
          </p>
          {respecConfirmShown ? (
            <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={goCss}
                disabled={!!forum.pending['respec']}
                onClick={handleRespec}
              >
                {forum.pending['respec'] ? <SparkSpinner /> : null}
                Refund {sparkForum.spentBranchPoints} point
                {sparkForum.spentBranchPoints === 1 ? '' : 's'}
              </button>
              <button
                type="button"
                className={goCss}
                data-tone="quiet"
                disabled={!!forum.pending['respec']}
                onClick={() => setRespecConfirmShown(false)}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className={tBtnCss}
              disabled={
                respecSecondsLeft > 0 || sparkForum.spentBranchPoints === 0
              }
              onClick={() => {
                setError('');
                setRespecConfirmShown(true);
              }}
            >
              <SparkForumIcon name="refresh" />
              {respecSecondsLeft > 0
                ? formatRespecWait(respecSecondsLeft)
                : sparkForum.spentBranchPoints === 0
                  ? 'Nothing to refund yet'
                  : 'Respec…'}
            </button>
          )}
        </div>
      )}
    </>
  );

  async function handleSetPlainMode(plainMode: boolean) {
    if (plainMode === sparkForum.plainMode) return;
    setError('');
    const result = await forum.updateSettings({ plainMode }, 'plainMode');
    if (result.error) setError(result.error);
  }

  async function handleUnlock(perkId: SparkForumPerkId) {
    setError('');
    const result = await forum.unlockPerk(perkId);
    if (result.error) setError(result.error);
  }

  async function handleToggleFeature(
    feature: SparkForumFeatureKey,
    next: boolean
  ) {
    setError('');
    const result = await forum.updateSettings(
      // Only the toggled key; the API merges activeFeatures.
      { activeFeatures: { [feature]: next } },
      `feature:${feature}`
    );
    if (result.error) setError(result.error);
  }

  async function handleRespec() {
    setError('');
    const result = await forum.respec();
    if (result.ok) {
      setRespecConfirmShown(false);
      setSelectedPerkId(null);
    } else if (result.error) {
      setError(result.error);
    }
  }
}

export function FeatureToggleRow({
  feature,
  checked,
  pending,
  className,
  onChange
}: {
  feature: SparkForumFeatureKey;
  checked: boolean;
  pending: boolean;
  className?: string;
  onChange: (next: boolean) => void;
}) {
  const label = SPARK_FORUM_FEATURE_LABELS[feature];
  return (
    <div className={cx('spark-toggle-row', className)}>
      <span>{label}</span>
      <SparkSwitch
        checked={checked}
        pending={pending}
        label={`${label}: ${checked ? 'on' : 'off'}`}
        onChange={onChange}
      />
    </div>
  );
}
