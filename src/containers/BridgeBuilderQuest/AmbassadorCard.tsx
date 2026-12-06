import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { useAppContext } from '~/contexts';
import { mobileMaxWidth } from '~/constants/css';
import { buildAmbassadorShareUrl } from '~/helpers/ambassadorAttribution';
import type { AmbassadorReferralItem, AmbassadorScreen } from './types';

const BLUE = '#418ceb';
const GREEN = '#28b62c';
const GREEN_TEXT = '#1f7a24';
const INK = '#1f2a37';
const MUTED = '#5b6675';
const BORDER = '#e1e6ee';
const CANVAS = '#f5f7fa';

/**
 * Bridge Builder Path 4: App Ambassador & YouTube-Style Friend / Creator Code.
 * Strict V6 Twinkle aesthetic: #ffffff card, #f5f7fa inner tiles, 1px #e1e6ee
 * borders, 0 CSS gradients, 0 border-left stripes, 100% server-canonical state.
 */
export default function AmbassadorCard() {
  const loadBridgeAmbassador = useAppContext(
    (v) => v.requestHelpers.loadBridgeAmbassador
  );
  const trackMeetupQuestView = useAppContext(
    (v) => v.requestHelpers.trackMeetupQuestView
  );
  const [data, setData] = useState<AmbassadorScreen | null>(null);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res: AmbassadorScreen = await loadBridgeAmbassador();
        if (!cancelled) {
          setData(res);
          setError('');
        }
      } catch {
        if (!cancelled) setError('Could not load App Ambassador progress.');
      }
    }
    void load();
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopiedKey(''), 2000);
      trackMeetupQuestView('path_open_amb');
    } catch {
      // ignore clipboard errors
    }
  }

  if (!data) {
    return error ? <div className={errorCardClass}>{error}</div> : null;
  }

  const progressCurrent = Math.min(data.qualifiedCount, data.target);
  const progressPct = Math.round(
    (progressCurrent / Math.max(1, data.target)) * 100
  );
  const activeChips = buildPrivacySafeStatusChips(data.referrals, {
    qualifiedCount: data.qualifiedCount,
    creatorQualifiedCount: data.creatorQualifiedCount,
    reviewPending: data.reviewPending
  });

  return (
    <section className={cardClass} aria-labelledby="ambassador-path-title">
      <div className={topRowClass}>
        <div className={topTextColClass}>
          <div className={kickerClass}>
            <Icon icon="globe" /> Path 3 · App Ambassador
          </div>
          <h2 id="ambassador-path-title" className={titleClass}>
            {data.unlocked
              ? data.earnedViaAmbassador
                ? 'Bridge Builder unlocked via App Ambassador!'
                : 'Share Lumine apps as an App Ambassador'
              : `Bring ${data.target} new learners by sharing Lumine apps`}
          </h2>
          <p className={subTextClass}>
            Share any public Lumine app or your Creator Code. When{' '}
            <b>{data.target} new friends</b> join and stay active, you unlock
            Bridge Builder.
          </p>
          <details className={detailsClass}>
            <summary>How it works</summary>
            <p>
              Each new friend counts once they learn on{' '}
              <b>{data.bar.days} different days</b> and earn{' '}
              <b>{data.bar.xp.toLocaleString()} learning XP</b> within{' '}
              {data.bar.windowDays} days. If you share someone else’s app, both
              you and the app’s creator earn +1 credit.
            </p>
          </details>
        </div>
        <div className={counterPillClass}>
          <b>
            {progressCurrent} / {data.target}
          </b>
          <span>qualified</span>
        </div>
      </div>

      <div className={progressHeaderClass}>
        <span className={progressLabelClass}>Progress to Bridge Builder</span>
        <span className={progressMobileCountClass}>
          {progressCurrent} / {data.target} qualified
        </span>
      </div>
      <div
        className={progressTrackClass}
        role="progressbar"
        aria-valuenow={progressCurrent}
        aria-valuemin={0}
        aria-valuemax={data.target}
        aria-label="App Ambassador progress"
      >
        <div
          className={progressFillClass}
          style={{
            width: `${progressPct}%`,
            background: data.qualifiedCount >= data.target ? GREEN : BLUE
          }}
        />
      </div>

      {data.creatorCode ? (
        <div className={codeBoxClass}>
          <div className={codeTextColClass}>
            <span className={sectionLabelClass}>Your Creator Code</span>
            <div className={codeValueRowClass}>
              <code className={codeValueClass}>{data.creatorCode}</code>
              <span className={codeNoteClass}>
                Friends who type this at sign-up get{' '}
                <b>+{data.welcomeCoins} Coins</b> after their first learning
                activity.
              </span>
            </div>
          </div>
          <button
            type="button"
            className={primaryBtnClass}
            onClick={() => void copyText('code', data.creatorCode)}
          >
            <Icon icon={copiedKey === 'code' ? 'check' : 'copy'} />
            <span>{copiedKey === 'code' ? 'Copied!' : 'Copy code'}</span>
          </button>
        </div>
      ) : null}

      {activeChips.length > 0 ? (
        <div className={blockClass}>
          <div className={sectionLabelClass}>Learner progress</div>
          <ul className={chipListClass}>
            {activeChips.map((chip) => (
              <li
                key={chip.key}
                className={chipClass}
                data-tone={chip.tone}
              >
                <Icon icon={chip.icon} />
                <span>{chip.text}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className={blockClass}>
        <div className={sectionLabelClass}>Ambassador milestones</div>
        <div className={milestoneGridClass}>
          {data.milestones.map((m) => (
            <div
              key={m.target}
              className={milestoneTileClass}
              data-reached={m.reached ? 'true' : 'false'}
            >
              <div className={milestoneHeadClass}>
                <b>{m.target} learners</b>
                {m.reached ? (
                  <span className={reachedBadgeClass}>
                    <Icon icon="check-circle" /> Earned
                  </span>
                ) : (
                  <span className={pendingBadgeClass}>
                    {Math.min(data.qualifiedCount, m.target)} / {m.target}
                  </span>
                )}
              </div>
              <div className={milestoneRewardClass}>
                <Icon icon="coins" style={{ color: '#c48a00' }} />
                <span>
                  {m.target === data.target
                    ? `Bridge Builder + ${m.rewardCoins.toLocaleString()} Coins`
                    : `+${m.rewardCoins.toLocaleString()} Coins`}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {data.shareApps.length > 0 && data.creatorCode ? (
        <div className={blockClass}>
          <div className={sectionLabelClass}>Quick 1-tap Ambassador links</div>
          <ul className={appListClass}>
            {data.shareApps.map((app) => {
              const link =
                buildAmbassadorShareUrl(app.url, data.creatorCode) || app.url;
              const copyId = `app-${app.buildId}`;
              return (
                <li key={app.buildId} className={appRowClass}>
                  <div className={appInfoClass}>
                    <span className={appTitleRowClass}>
                      <b>{app.title}</b>
                      <span className={appTagClass}>
                        {app.isOwn ? 'Your app' : 'Community app'}
                      </span>
                    </span>
                    <span className={appHostClass}>
                      {app.host}/?by={data.creatorCode}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={secondaryBtnClass}
                    onClick={() => void copyText(copyId, link)}
                  >
                    <Icon icon={copiedKey === copyId ? 'check' : 'link'} />
                    <span>
                      {copiedKey === copyId ? 'Copied!' : 'Copy link'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

interface StatusChip {
  key: string;
  tone: 'success' | 'info' | 'muted';
  icon: string;
  text: string;
}

/**
 * Summarize referrals into privacy-safe status chips (no newcomer usernames,
 * emails, IPs, or alt-rejection signals).
 */
export function buildPrivacySafeStatusChips(
  referrals: AmbassadorReferralItem[],
  totals?: {
    qualifiedCount?: number;
    creatorQualifiedCount?: number;
    reviewPending?: boolean;
  }
): StatusChip[] {
  const chips: StatusChip[] = [];
  const pending = referrals.filter((r) => r.status === 'pending');
  const qualifiedRows = referrals.filter((r) => r.status === 'qualified');
  const qualifiedTotal =
    typeof totals?.qualifiedCount === 'number'
      ? totals.qualifiedCount
      : qualifiedRows.length;
  const creatorOnly =
    typeof totals?.creatorQualifiedCount === 'number'
      ? totals.creatorQualifiedCount
      : qualifiedRows.filter((r) => r.role === 'creator').length;

  // Group pending learners by learning-day bucket for clean chips like "1 friend on Day 2 of 3"
  const byDay = new Map<number, number>();
  for (const r of pending) {
    const day = Math.max(0, Math.min(r.learningDays, r.targetDays));
    byDay.set(day, (byDay.get(day) || 0) + 1);
  }
  const sortedDays = Array.from(byDay.keys()).sort((a, b) => b - a);
  for (const day of sortedDays) {
    const count = byDay.get(day) || 0;
    const noun = count === 1 ? 'friend' : 'friends';
    chips.push({
      key: `pending-day-${day}`,
      tone: 'info',
      icon: 'clock',
      text:
        day === 0
          ? `${count} ${noun} signed up · starting Day 1 of 3`
          : `${count} ${noun} on Day ${day} of 3`
    });
  }

  if (qualifiedTotal > 0) {
    const noun = qualifiedTotal === 1 ? 'active learner' : 'active learners';
    chips.push({
      key: 'qualified-total',
      tone: 'success',
      icon: 'check-circle',
      text:
        creatorOnly > 0
          ? `${qualifiedTotal} ${noun} qualified (${creatorOnly} from someone sharing your app)`
          : `${qualifiedTotal} ${noun} qualified`
    });
  }

  if (totals?.reviewPending) {
    chips.push({
      key: 'review-pending',
      tone: 'muted',
      icon: 'shield-alt',
      text: 'Waiting for Mikey’s quick check before awarding'
    });
  }
  return chips;
}

const cardClass = css`
  border-radius: 14px;
  border: 1px solid ${BORDER};
  background: #ffffff;
  padding: 2rem;
  margin-top: 1.6rem;
  color: ${INK};
  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 0;
    border-left: 0;
    border-right: 0;
    padding: 1.6rem 1.2rem;
  }
`;

const errorCardClass = css`
  margin-top: 1.6rem;
  padding: 1.4rem 1.6rem;
  border-radius: 12px;
  border: 1px solid ${BORDER};
  background: #ffffff;
  color: ${MUTED};
  font-size: 1.4rem;
`;

const topRowClass = css`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1.4rem;
`;

const topTextColClass = css`
  min-width: 0;
  flex: 1;
`;

const detailsClass = css`
  margin-top: 0.7rem;
  font-size: 1.3rem;
  color: ${MUTED};
  summary {
    cursor: pointer;
    font-weight: 700;
    color: ${BLUE};
    list-style: none;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    &:hover {
      text-decoration: underline;
    }
  }
  p {
    margin: 0.5rem 0 0;
    line-height: 1.5;
    max-width: 56rem;
    b {
      color: ${INK};
    }
  }
`;

const kickerClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.25rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: ${BLUE};
`;

const titleClass = css`
  margin: 0.4rem 0 0;
  font-size: 2.1rem;
  font-weight: 800;
  line-height: 1.25;
  color: ${INK};
`;

const subTextClass = css`
  margin: 0.6rem 0 0;
  font-size: 1.4rem;
  line-height: 1.55;
  color: ${MUTED};
  max-width: 58rem;
  b {
    color: ${INK};
  }
`;

const counterPillClass = css`
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 8.8rem;
  padding: 0.9rem 1.2rem;
  border-radius: 12px;
  border: 1px solid ${BORDER};
  background: ${CANVAS};
  b {
    font-size: 2rem;
    font-weight: 800;
    line-height: 1.1;
    color: ${INK};
    font-variant-numeric: tabular-nums;
  }
  span {
    margin-top: 0.2rem;
    font-size: 1.2rem;
    font-weight: 600;
    color: ${MUTED};
  }
  @media (max-width: 540px) {
    display: none;
  }
`;

const progressHeaderClass = css`
  margin-top: 1.4rem;
  display: none;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  @media (max-width: 540px) {
    display: flex;
  }
`;

const progressLabelClass = css`
  font-size: 1.25rem;
  font-weight: 700;
  color: ${MUTED};
`;

const progressMobileCountClass = css`
  font-size: 1.3rem;
  font-weight: 800;
  color: ${INK};
  font-variant-numeric: tabular-nums;
`;

const progressTrackClass = css`
  width: 100%;
  height: 0.9rem;
  margin-top: 1.4rem;
  border-radius: 999px;
  background: ${CANVAS};
  border: 1px solid ${BORDER};
  overflow: hidden;
  @media (max-width: 540px) {
    margin-top: 0.6rem;
  }
`;

const progressFillClass = css`
  height: 100%;
  border-radius: 999px;
  transition: width 0.25s ease;
`;

const codeBoxClass = css`
  margin-top: 1.6rem;
  padding: 1.3rem 1.5rem;
  border-radius: 12px;
  border: 1px solid ${BORDER};
  background: ${CANVAS};
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  flex-wrap: wrap;
`;

const codeTextColClass = css`
  min-width: 0;
  flex: 1 1 24rem;
`;

const codeValueRowClass = css`
  margin-top: 0.45rem;
  display: flex;
  align-items: center;
  gap: 0.9rem;
  flex-wrap: wrap;
`;

const codeValueClass = css`
  display: inline-block;
  padding: 0.4rem 0.9rem;
  border-radius: 8px;
  border: 1px solid ${BORDER};
  background: #ffffff;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 1.5rem;
  font-weight: 700;
  color: ${INK};
`;

const codeNoteClass = css`
  font-size: 1.3rem;
  line-height: 1.45;
  color: ${MUTED};
  b {
    color: ${INK};
  }
`;

const blockClass = css`
  margin-top: 1.6rem;
`;

const sectionLabelClass = css`
  font-size: 1.25rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: ${MUTED};
`;

const chipListClass = css`
  list-style: none;
  margin: 0.7rem 0 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
`;

const chipClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.55rem 1rem;
  border-radius: 999px;
  border: 1px solid ${BORDER};
  background: ${CANVAS};
  font-size: 1.3rem;
  font-weight: 600;
  color: ${INK};
  &[data-tone='success'] {
    background: #eefbf3;
    border-color: #b7e4c7;
    color: ${GREEN_TEXT};
  }
  &[data-tone='info'] {
    background: #eef5fe;
    border-color: #c5dcfb;
    color: #1d57a5;
  }
`;

const milestoneGridClass = css`
  margin-top: 0.8rem;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`;

const milestoneTileClass = css`
  padding: 1.1rem 1.2rem;
  border-radius: 10px;
  border: 1px solid ${BORDER};
  background: ${CANVAS};
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  &[data-reached='true'] {
    background: #f3fbf5;
    border-color: #b7e4c7;
  }
`;

const milestoneHeadClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  b {
    font-size: 1.45rem;
    font-weight: 800;
    color: ${INK};
  }
`;

const reachedBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 1.2rem;
  font-weight: 700;
  color: ${GREEN_TEXT};
`;

const pendingBadgeClass = css`
  font-size: 1.2rem;
  font-weight: 700;
  color: ${MUTED};
  font-variant-numeric: tabular-nums;
`;

const milestoneRewardClass = css`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.3rem;
  font-weight: 600;
  color: ${MUTED};
`;

const appListClass = css`
  list-style: none;
  margin: 0.8rem 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
`;

const appRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.2rem;
  border-radius: 10px;
  border: 1px solid ${BORDER};
  background: ${CANVAS};
  flex-wrap: wrap;
`;

const appInfoClass = css`
  min-width: 0;
  flex: 1 1 20rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
`;

const appTitleRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  b {
    font-size: 1.45rem;
    font-weight: 700;
    color: ${INK};
  }
`;

const appTagClass = css`
  font-size: 1.15rem;
  font-weight: 700;
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  background: #ffffff;
  border: 1px solid ${BORDER};
  color: ${MUTED};
`;

const appHostClass = css`
  font-size: 1.25rem;
  color: ${MUTED};
  white-space: normal;
  overflow-wrap: anywhere;
  line-height: 1.35;
`;

const primaryBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  border: 0;
  border-radius: 999px;
  padding: 0.85rem 1.4rem;
  background: ${BLUE};
  color: #ffffff;
  font: inherit;
  font-size: 1.35rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 2px 0 #2f6fc0;
  &:hover {
    background: #357fd9;
  }
  &:active {
    transform: translateY(1px);
  }
  &:focus-visible {
    outline: 2px solid ${INK};
    outline-offset: 2px;
  }
`;

const secondaryBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border: 1px solid ${BORDER};
  border-radius: 999px;
  padding: 0.7rem 1.2rem;
  background: #ffffff;
  color: ${BLUE};
  font: inherit;
  font-size: 1.3rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  &:hover {
    background: #eef5fe;
    border-color: #b7d3f8;
  }
  &:focus-visible {
    outline: 2px solid ${BLUE};
    outline-offset: 2px;
  }
`;
