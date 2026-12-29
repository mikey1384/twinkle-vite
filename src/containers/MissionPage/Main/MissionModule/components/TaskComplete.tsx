import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext, useMissionContext, useKeyContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { missionTitleFamily, useMissionTitleFont } from '~/helpers/hooks/useMissionTitleFont';
import ErrorBoundary from '~/components/ErrorBoundary';
import Button from '~/components/Button';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import { questAudio } from '~/containers/Home/GrammarGameModal/Quest/sfx';
import finale from '~/assets/missions/bg-finale.webp';
import PixelScene, { BOOM } from '../MemberMission/PixelScene';
import { markChest } from './openChests';

// These pay page by page, so the chest shows the whole haul
const PAID_ALONG_THE_WAY = ['basics', 'explore', 'karma', 'lumine'];

// The end of a mission: a treasure chest that opens on what it paid
export default function TaskComplete({
  innerRef,
  style,
  taskId,
  allTasksComplete = false,
  passMessage,
  passMessageFontSize
}: {
  innerRef?: React.RefObject<any>;
  style?: React.CSSProperties;
  taskId: number;
  allTasksComplete?: boolean;
  passMessage?: string;
  passMessageFontSize?: string;
}) {
  useMissionTitleFont();
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const uploadMissionAttempt = useAppContext(
    (v) => v.requestHelpers.uploadMissionAttempt
  );
  const myAttempt = useMissionContext((v) => v.state.myAttempts[taskId]);
  const mission = useMissionContext((v) => v.state.missionObj[taskId]) || {};
  const onUpdateMissionAttempt = useMissionContext(
    (v) => v.actions.onUpdateMissionAttempt
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const [submitDisabled, setSubmitDisabled] = useState(false);
  const [error, setError] = useState('');
  const [opened, setOpened] = useState(false);
  const timerRef = useRef(0);
  // what is still to be told to the rest of the site once the chest has opened
  const pendingRef = useRef<(() => void) | null>(null);
  const busyRef = useRef(false);
  const goneRef = useRef(false);
  const settle = () => {
    window.clearTimeout(timerRef.current);
    markChest(taskId, false);
    pendingRef.current?.();
    pendingRef.current = null;
  };
  const settleRef = useRef(settle);
  settleRef.current = settle;
  useEffect(() => {
    goneRef.current = false;
    return () => {
      goneRef.current = true;
      settleRef.current();
    };
  }, []);

  if (!opened && (myAttempt?.status || !allTasksComplete)) return null;
  const { xpReward = 0, coinReward = 0 } = mission;
  const isTask = Number(mission.isTask) === 1;

  return (
    <ErrorBoundary
      componentPath="MissionModule/components/TaskComplete"
      innerRef={innerRef}
    >
      <div
        className={css`
          width: 100%;
          overflow: hidden;
          background: #ffe12a;
          border: 3px solid #0b0a1f;
          border-radius: 12px;
          color: #0b0a1f;
          text-align: center;
        `}
        style={style}
      >
        <PixelScene
          page="chest"
          art={finale}
          waiting={!opened}
          label={opened ? 'An open treasure chest full of gold.' : 'A sleeping treasure chest.'}
        />
        <div
          className={css`
            padding: 1.8rem 2rem 2.2rem;
            h3 {
              margin: 0;
              font-size: 2.2rem;
              font-weight: bold;
            }
          `}
        >
          <h3>{isTask ? 'You did it!' : 'Mission complete!'}</h3>
          {opened ? (
            <div role="status">
              <p style={{ margin: '0.4rem 0 0', fontSize: '1.5rem' }}>
                {PAID_ALONG_THE_WAY.includes(mission.missionType)
                  ? 'Everything you won in this mission:'
                  : 'You won:'}
              </p>
              <div
                className={css`
                  display: flex;
                  flex-wrap: wrap;
                  justify-content: center;
                  gap: 0.4rem 3.2rem;
                  margin: 0.8rem 0 1.8rem;
                  font-family: ${missionTitleFamily};
                  font-size: 5.4rem;
                  line-height: 1.1;
                  letter-spacing: 0.03em;
                  @media (max-width: ${mobileMaxWidth}) {
                    font-size: 4.2rem;
                  }
                `}
              >
                {xpReward > 0 && <CountUp to={xpReward} unit="XP" />}
                {coinReward > 0 && <CountUp to={coinReward} unit="Coins" />}
              </div>
              <Button
                color="neutral"
                variant="solid"
                size="lg"
                onClick={() => {
                  settle();
                  if (isTask) setOpened(false);
                  else navigate('/missions', { state: { finished: taskId } });
                }}
              >
                {isTask ? 'Keep going' : 'See my missions'}
              </Button>
            </div>
          ) : (
            <>
              <p
                style={{
                  margin: '0.4rem 0 1.6rem',
                  fontSize: passMessageFontSize || '1.5rem'
                }}
              >
                {passMessage || 'You finished every step.'} A treasure chest is waiting for you.
              </p>
              <GameCTAButton
                variant="reward"
                size="xl"
                shiny
                disabled={submitDisabled}
                loading={submitDisabled}
                onClick={handleTaskComplete}
              >
                Open the chest
              </GameCTAButton>
              {error && (
                <p role="alert" style={{ margin: '1.2rem 0 0', fontSize: '1.5rem' }}>
                  {error}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </ErrorBoundary>
  );

  async function handleTaskComplete() {
    if (busyRef.current) return;
    busyRef.current = true;
    markChest(taskId, true);
    // browsers only wake sound inside the tap itself
    questAudio();
    setSubmitDisabled(true);
    setError('');
    // A refused claim (e.g. requirements not met) must not leave the
    // button stuck disabled.
    let won = false;
    try {
      const { success, newXpAndRank, newCoins } = await uploadMissionAttempt({
        missionId: taskId,
        attempt: { status: 'pass' }
      });
      if (!success) {
        setError('The chest didn’t open. Try again.');
        return;
      }
      let paid = false;
      const payOnce = () => {
        if (!paid) pay(newXpAndRank, newCoins);
        paid = true;
      };
      pendingRef.current = () => {
        payOnce();
        onUpdateMissionAttempt({
          missionId: taskId,
          newState: { status: 'pass' }
        });
      };
      won = true;
      // they left while it was opening: tell the site now
      if (goneRef.current) return settle();
      setOpened(true);
      // the numbers in the header jump as the chest bursts
      timerRef.current = window.setTimeout(payOnce, BOOM * 1000);
    } catch {
      setError('The chest didn’t open. Check your internet and try again.');
    } finally {
      busyRef.current = false;
      if (!won) markChest(taskId, false);
      setSubmitDisabled(false);
    }
  }

  function pay(newXpAndRank: any, newCoins: number) {
    if (newXpAndRank?.xp) {
      onSetUserState({
        userId,
        newState: { twinkleXP: newXpAndRank.xp, rank: newXpAndRank.rank }
      });
    }
    if (newCoins) {
      onSetUserState({ userId, newState: { twinkleCoins: newCoins } });
    }
  }
}

// Counts up as the coins pour out
function CountUp({ to, unit }: { to: number; unit: string }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [value, setValue] = useState(calm ? to : 0);
  useEffect(() => {
    if (calm) return;
    let frame = 0;
    const start = performance.now() + BOOM * 1000;
    const tick = (now: number) => {
      const part = Math.min(1, Math.max(0, (now - start) / 1600));
      setValue(Math.round(to * (1 - (1 - part) ** 3)));
      if (part < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [calm, to]);
  return (
    <span aria-label={`${addCommasToNumber(to)} ${unit}`}>
      {addCommasToNumber(value)} {unit}
    </span>
  );
}
