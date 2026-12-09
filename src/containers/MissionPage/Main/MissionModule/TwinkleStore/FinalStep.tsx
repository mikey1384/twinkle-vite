import React, { useState } from 'react';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { useAppContext, useMissionContext } from '~/contexts';
import {
  formatDailyPicksRule,
  formatPicksLeft,
  usePicksState
} from '~/helpers/picksStore';
import { Color } from '~/constants/css';
import { css } from '@emotion/css';

export default function FinalStep({
  mission,
  style,
  userId,
  picksV2 = false
}: {
  picksV2?: boolean;
  mission: any;
  userId: number;
  style?: React.CSSProperties;
}) {
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const uploadMissionAttempt = useAppContext(
    (v) => v.requestHelpers.uploadMissionAttempt
  );
  const onUpdateMissionAttempt = useMissionContext(
    (v) => v.actions.onUpdateMissionAttempt
  );
  const loadPicksStatus = useAppContext(
    (v) => v.requestHelpers.loadPicksStatus
  );
  const { picks } = usePicksState(loadPicksStatus, { enabled: picksV2 });
  const picksLeftText = picksV2 ? formatPicksLeft(picks) : '';
  const [submitDisabled, setSubmitDisabled] = useState(false);

  return (
    <div
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        fontSize: '1.7rem',
        ...style
      }}
      className={css`
        > p {
          line-height: 2;
        }
      `}
    >
      <p>
        Great! You have successfully unlocked the <b>change username item</b>{' '}
        from Settings.
      </p>
      <p>
        Press the <b style={{ color: Color.brownOrange() }}>button</b> below to
        collect your reward
      </p>
      {picksV2 && (
        <div className={loopClass}>
          <p className={loopTitleClass}>How Karma &amp; XP work from here</p>
          <ol>
            <li>
              Click <b>Recommend</b> ({formatDailyPicksRule(picks)}) on posts and comments that
              stand out — add a short, specific note to earn <b>+100 KP</b>.
            </li>
            <li>
              Original subjects can earn <b>+10,000 XP</b> twice a day. A qualifying
              peer note can earn the author <b>+50,000 XP</b> once per post or
              comment, up to five times a day.
            </li>
            <li>
              Karma unlocks perks and upgrades in Settings — and is never spent
              when you unlock them.
            </li>
          </ol>
          {picksLeftText && (
            <span className={chipClass}>
              <Icon icon="heart" /> Recommendations: {picksLeftText}
            </span>
          )}
        </div>
      )}
      <Button
        loading={submitDisabled}
        variant="solid"
        disabled={submitDisabled}
        style={{ marginTop: '5rem', fontSize: '1.7rem' }}
        color="brownOrange"
        onClick={handleCompleteMission}
      >
        <Icon icon="bolt" />
        <span style={{ marginLeft: '1rem' }}>Collect Reward</span>
      </Button>
    </div>
  );

  async function handleCompleteMission() {
    setSubmitDisabled(true);
    // A refused claim (e.g. requirements not met) must not leave the
    // button stuck disabled.
    try {
      const { success, newXpAndRank, newCoins } = await uploadMissionAttempt({
        missionId: mission.id,
        attempt: { status: 'pass' }
      });
      if (success) {
        if (newXpAndRank.xp) {
          onSetUserState({
            userId,
            newState: { twinkleXP: newXpAndRank.xp, rank: newXpAndRank.rank }
          });
        }
        if (newCoins) {
          onSetUserState({
            userId,
            newState: { twinkleCoins: newCoins }
          });
        }
        onUpdateMissionAttempt({
          missionId: mission.id,
          newState: { status: 'pass' }
        });
      }
    } finally {
      setSubmitDisabled(false);
    }
  }
}

const loopClass = css`
  margin-top: 3rem;
  width: 100%;
  max-width: 52rem;
  box-sizing: border-box;
  padding: 1.6rem 2rem;
  border: 1px solid var(--ui-border);
  border-radius: 0.8rem;
  background: #ffffff;
  font-size: 1.5rem;
  line-height: 1.6;
  color: ${Color.darkerGray()};
  ol {
    margin: 0.6rem 0 1rem;
    padding-left: 2rem;
  }
`;
const loopTitleClass = css`
  margin: 0;
  font-weight: 700;
  font-size: 1.6rem;
`;
const chipClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 1rem;
  border-radius: 9999px;
  font-size: 1.3rem;
  font-weight: 700;
  background: ${Color.logoBlue(0.1)};
  color: ${Color.logoBlue()};
`;
