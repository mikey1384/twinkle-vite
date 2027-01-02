import React from 'react';
import { css } from '@emotion/css';
import RewardChips from '~/components/RewardChips';
import type { ArenaRewardOffer } from './types';
import MasteryProgress from './MasteryProgress';

// On the exam list: only what helps somebody choose, the score to beat and the
// most it can pay. The cover page before the start shows everything else.
export function RewardSummary({ offer, length }: { offer: ArenaRewardOffer; length?: ArenaRewardOffer['length'] }) {
  const tier = offer.masteryReward?.tiers?.perfect || offer.masteryReward?.tiers?.pass;
  const xp = Math.max(offer.xp, tier?.xp || 0);
  const coins = Math.max(offer.coins, tier?.coins || 0);
  return <div className={offerCls} aria-label="Exam reward target">
    {offer.nextPaperAvailable === false
      ? <p role="status">You've done every paper here. We're making a new one. Try another difficulty or length while you wait.</p>
      : <>
        {/* two separate lines on some exams, and both always show (Mikey 11-08) */}
        {offer.winAt == null
          ? <strong>Reward target: {offer.target} / {offer.max}</strong>
          : <strong>To win: {offer.winAt} / {offer.max}</strong>}
        {offer.winAt != null && offer.winAt !== offer.target && <p>Rewards start at {offer.target}.</p>}
        {xp > 0 || coins > 0
          ? <div className={upToCls}><span>Up to</span><RewardChips xp={xp} coins={coins} /></div>
          : <p>{offer.dailyRemaining === 0 ? 'Daily exam reward limit reached.' : 'These questions have already earned rewards.'}</p>}
        {length === 'full' && offer.winAt != null && <p>A win counts for today’s Arena goal.</p>}
      </>}
  </div>;
}

export default function RewardOffer({ offer, length }: { offer: ArenaRewardOffer; length?: ArenaRewardOffer['length'] }) {
  // Two different lines, both always visible (Mikey 11-08): the reward
  // target pays XP and Coins; the Win score is what counts as beating the
  // exam and, on a Full timed exam, for the daily Arena goals.
  const full = (length || offer.length) === 'full';
  const available = offer.xp > 0 || offer.coins > 0;
  const reduced = offer.freshPoints != null && offer.totalPoints != null && offer.freshPoints < offer.totalPoints;
  return <div className={offerCls} aria-label="Exam reward target">
    {offer.mastery && <MasteryProgress progress={offer.mastery} />}
    {offer.nextPaperAvailable === false && <p role="status">You've done every paper here. We're making a new one. Try another difficulty or length while you wait.</p>}
    <strong>Reward target: {offer.target} / {offer.max} <span className={lineNoteCls}>· earns XP and Coins</span></strong>
    {offer.winAt != null && <strong>Win: {offer.winAt}+{full && <span className={lineNoteCls}> · counts for Arena Basic ({offer.mastery?.solo ? 'a solo mastery clear always earns Excellence' : 'Excellence at your age level or higher'})</span>}</strong>}
    {!!offer.requirements?.length && <RewardRequirements requirements={offer.requirements} />}
    {available ? <>
      <div><span>{offer.masteryReward && offer.target < offer.masteryReward.target ? 'Ordinary target' : 'At target'}</span><RewardChips xp={offer.baseXP} coins={offer.baseCoins} /></div>
      {offer.masteryReward?.tiers ? <>
        {offer.masteryReward.tiers.pass && <div><span>Pass mastery reward ({offer.masteryReward.tiers.pass.target}+)</span><RewardChips xp={offer.masteryReward.tiers.pass.xp} coins={offer.masteryReward.tiers.pass.coins} /></div>}
        {offer.masteryReward.tiers.perfect && <div><span>Full-marks mastery reward</span><RewardChips xp={offer.masteryReward.tiers.perfect.xp} coins={offer.masteryReward.tiers.perfect.coins} /></div>}
      </> : <>
        {offer.masteryReward && <div><span>Mastery clear ({offer.masteryReward.target}+)</span><RewardChips xp={offer.masteryReward.xp} coins={offer.masteryReward.coins} /></div>}
        <div><span>{offer.masteryReward ? 'Mastery · full marks' : 'Full marks'}</span><RewardChips xp={offer.xp} coins={offer.coins} /></div>
      </>}
    </> : <p>{offer.dailyRemaining === 0 ? 'Daily exam reward limit reached.' : 'These questions have already earned rewards.'}</p>}
    <>
      {reduced && <p>{offer.masteryReward
        ? 'Earlier Short or Medium rewards never reduce a mastery reward.'
        : 'Shown amounts reflect questions you have not already been rewarded for.'}</p>}
      {!!offer.pendingOverlapPoints && <p>Another exam with some of these questions is still awaiting its result.</p>}
      {offer.markingRequired && <p>Rewards arrive after final Writing / Speaking marks.</p>}
      <details className={rulesDetailsCls}>
        <summary>Reward rules</summary>
        <p>Reach all reward targets to earn XP and Coins — higher scores earn a larger bonus.</p>
        {offer.masteryReward?.tiers && <p>One reserved mastery reward can be earned per attempt (full marks claims the full-marks tier first if available; an unclaimed higher tier waits for another mastery attempt).</p>}
        <p>Start as many exams as you like and resume anytime. Up to 5 exams started per day can earn rewards (resets 9:00 AM Korea time).</p>
        {!offer.mastery && <p>Full + Hard advances the 25-clear mastery track; other lengths and difficulties earn ordinary rewards.</p>}
      </details>
    </>
  </div>;
}

export function RewardRequirements({ requirements, results = false }: {
  requirements: ArenaRewardOffer['requirements']; results?: boolean;
}) {
  if (!requirements?.length) return null;
  return <section className={requirementsCls} aria-label="Section reward targets">
    <p>{results ? 'Section reward targets' : 'Also reach these minimums (50% in each group):'}</p>
    <ul>{requirements.map(group => <li key={group.id}>
      <span>{group.label}</span>{' '}
      <strong>{results
        ? group.earned == null ? 'Marks pending' : `${group.earned} / ${group.max}`
        : `${group.target} / ${group.max}`}</strong>
      {results && <span> · minimum {group.target}{group.earned == null ? '' : group.earned >= group.target ? ' · Reached' : ' · Not reached'}</span>}
    </li>)}</ul>
  </section>;
}

const requirementsCls = css`
  width: 100%;
  font-size: 1.1rem;
  line-height: 1.4;
  p { margin: 0.2rem 0; }
  ul { margin: 0.25rem 0; padding-left: 1.4rem; }
  li { margin: 0.2rem 0; overflow-wrap: anywhere; }
`;

const offerCls = css`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.45rem;
  font-size: 1.2rem;
  line-height: 1.4;
  > div { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem; }
  > div > span:first-child { min-width: 6.2rem; font-weight: 600; }
  p { margin: 0.2rem 0; font-size: 1.1rem; }
`;

const upToCls = css`
  && > span:first-child { min-width: 0; }
`;

const lineNoteCls = css`
  font-weight: 600;
  opacity: 0.8;
`;

const rulesDetailsCls = css`
  margin-top: 0.25rem;
  font-size: 1.05rem;
  opacity: 0.82;
  summary {
    cursor: pointer;
    font-weight: 600;
  }
  p {
    margin: 0.3rem 0 0;
  }
`;
