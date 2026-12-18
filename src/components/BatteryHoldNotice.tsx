import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import {
  BATTERY_HOLD_EXPIRY_REFRESH_BUFFER_MS,
  BATTERY_HOLD_REASSURANCE,
  DEFAULT_BATTERY_HOLD_REASON,
  computeBatteryHoldClockOffsetMs,
  formatBatteryHoldCountdown,
  formatBatteryHoldUnlockDateTime,
  getBatteryHoldRemainingMs,
  getBatteryHoldTickDelayMs,
  isBatteryHoldActive,
  type BatteryHoldInfo
} from '~/helpers/batteryHold';

const cardClass = css`
  container-type: inline-size;
  width: 100%;
  box-sizing: border-box;
  border: 1px solid ${Color.logoBlue(0.28)};
  border-radius: 1.2rem;
  background: linear-gradient(
    180deg,
    ${Color.logoBlue(0.05)} 0%,
    ${Color.logoBlue(0.1)} 100%
  );
  padding: 1.4rem 1.6rem;
  color: ${Color.darkBlueGray()};
  display: flex;
  flex-direction: column;
  gap: 1.1rem;

  &[data-compact='true'] {
    padding: 1.15rem 1.6rem;
    gap: 0.9rem;
  }

  .bh-header {
    display: flex;
    align-items: flex-start;
    gap: 0.9rem;
  }

  .bh-icon {
    flex: 0 0 auto;
    width: 3rem;
    height: 3rem;
    border-radius: 0.85rem;
    background: ${Color.logoBlue(0.16)};
    color: ${Color.darkOceanBlue()};
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 1.35rem;
  }

  .bh-title-row {
    flex: 1 1 0;
    min-width: 0;
    min-height: 3rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem 0.85rem;
    flex-wrap: wrap;
  }

  .bh-title {
    margin: 0;
    font-size: 1.45rem;
    font-weight: 800;
    color: ${Color.darkBlueGray()};
    line-height: 1.25;
  }

  .bh-duration-pill {
    display: inline-flex;
    align-items: center;
    padding: 0.3rem 0.85rem;
    border-radius: 999px;
    background: ${Color.logoBlue(0.15)};
    border: 1px solid ${Color.logoBlue(0.32)};
    color: ${Color.darkerOceanBlue()};
    font-size: 1.15rem;
    font-weight: 700;
    white-space: nowrap;
  }

  .bh-countdown-box {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 0.45rem 1.25rem;
    flex-wrap: wrap;
    padding: 1rem 1.25rem;
    border-radius: 0.95rem;
    background: ${Color.white()};
    border: 1px solid ${Color.logoBlue(0.24)};
    box-shadow: 0 1px 2px ${Color.darkBlueGray(0.05)};
  }

  .bh-countdown-main {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 1.55rem;
    font-weight: 800;
    color: ${Color.darkBlueGray()};
    font-variant-numeric: tabular-nums;
    line-height: 1.25;
  }

  .bh-countdown-main svg {
    color: ${Color.darkOceanBlue()};
    font-size: 1.35rem;
    flex-shrink: 0;
  }

  .bh-unlock-at {
    display: inline-flex;
    align-items: center;
    padding-left: 1.25rem;
    border-left: 1px solid ${Color.logoBlue(0.24)};
    font-size: 1.25rem;
    font-weight: 600;
    color: ${Color.lightBlueGray()};
    font-variant-numeric: tabular-nums;
    line-height: 1.35;
  }

  .bh-reason {
    margin: 0;
    font-size: 1.35rem;
    line-height: 1.5;
    color: ${Color.blueGray()};
    overflow-wrap: anywhere;
  }

  .bh-reassurance {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    padding-top: 0.9rem;
    border-top: 1px solid ${Color.logoBlue(0.22)};
    font-size: 1.25rem;
    font-weight: 600;
    color: #1e5638;
    line-height: 1.4;
  }

  .bh-reassurance-icon {
    flex: 0 0 auto;
    width: 2.2rem;
    height: 2.2rem;
    border-radius: 999px;
    background: ${Color.green(0.14)};
    color: ${Color.armyGreen()};
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 1.05rem;
  }

  @container (max-width: 460px) {
    padding: 1.2rem 1.25rem;
    gap: 0.95rem;

    &[data-compact='true'] {
      padding: 1.1rem 1.25rem;
      gap: 0.85rem;
    }

    .bh-title {
      font-size: 1.35rem;
    }

    .bh-countdown-box {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.35rem;
      padding: 0.9rem 1rem;
    }

    .bh-countdown-main {
      font-size: 1.4rem;
    }

    .bh-unlock-at {
      padding-left: 0;
      border-left: 0;
      font-size: 1.2rem;
    }

    .bh-reason {
      font-size: 1.25rem;
    }

    .bh-reassurance {
      font-size: 1.2rem;
    }
  }

  @media (max-width: 480px) {
    padding: 1.2rem 1.25rem;
    gap: 0.95rem;

    &[data-compact='true'] {
      padding: 1.1rem 1.25rem;
      gap: 0.85rem;
    }

    .bh-title {
      font-size: 1.35rem;
    }

    .bh-countdown-box {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.35rem;
      padding: 0.9rem 1rem;
    }

    .bh-countdown-main {
      font-size: 1.4rem;
    }

    .bh-unlock-at {
      padding-left: 0;
      border-left: 0;
      font-size: 1.2rem;
    }

    .bh-reason {
      font-size: 1.25rem;
    }

    .bh-reassurance {
      font-size: 1.2rem;
    }
  }
`;

export default function BatteryHoldNotice({
  hold,
  onExpired,
  compact = false,
  nowMs: fixedNowMs,
  timeZone,
  style,
  className
}: {
  hold: BatteryHoldInfo | null | undefined;
  onExpired?: () => void;
  compact?: boolean;
  nowMs?: number;
  timeZone?: string;
  style?: React.CSSProperties;
  className?: string;
}) {
  const hasHold = Boolean(hold);
  const until = hold?.until ?? null;
  const durationDays = hold?.durationDays ?? null;
  const reason = hold?.reason ?? null;
  const serverRemainingSeconds =
    typeof hold?.remainingSeconds === 'number' &&
    Number.isFinite(hold.remainingSeconds)
      ? hold.remainingSeconds
      : null;

  const [clockOffsetMs, setClockOffsetMs] = useState(() =>
    fixedNowMs !== undefined
      ? 0
      : computeBatteryHoldClockOffsetMs({
          untilSec: until,
          serverRemainingSeconds,
          receivedAtMs: Date.now()
        })
  );
  const [liveNowMs, setLiveNowMs] = useState(() => fixedNowMs ?? Date.now());
  const nowMs = fixedNowMs ?? liveNowMs + clockOffsetMs;
  const expiredNotifiedRef = useRef(false);
  const onExpiredRef = useRef(onExpired);
  onExpiredRef.current = onExpired;

  useEffect(() => {
    expiredNotifiedRef.current = false;
  }, [until, durationDays, reason, serverRemainingSeconds]);

  useEffect(() => {
    if (fixedNowMs !== undefined) return;
    if (!hasHold || until === null) return;

    const receivedAt = Date.now();
    const offset = computeBatteryHoldClockOffsetMs({
      untilSec: until,
      serverRemainingSeconds,
      receivedAtMs: receivedAt
    });
    setClockOffsetMs(offset);
    setLiveNowMs(receivedAt);

    let timer: ReturnType<typeof setTimeout> | null = null;
    const untilMs = until * 1000;

    const scheduleNext = () => {
      const tickLocalNow = Date.now();
      setLiveNowMs(tickLocalNow);
      const effectiveServerNow = tickLocalNow + offset;
      const rem = Math.max(0, untilMs - effectiveServerNow);
      if (rem <= 0) {
        if (expiredNotifiedRef.current) return;
        const pastExpiryMs = effectiveServerNow - untilMs;
        if (pastExpiryMs >= BATTERY_HOLD_EXPIRY_REFRESH_BUFFER_MS) {
          expiredNotifiedRef.current = true;
          onExpiredRef.current?.();
          return;
        }
        timer = setTimeout(
          scheduleNext,
          Math.max(50, BATTERY_HOLD_EXPIRY_REFRESH_BUFFER_MS - pastExpiryMs)
        );
        return;
      }
      const delay = getBatteryHoldTickDelayMs(rem);
      if (delay !== null) {
        timer = setTimeout(scheduleNext, delay);
      }
    };

    const initialRem = Math.max(0, untilMs - (receivedAt + offset));
    if (initialRem <= 0) {
      timer = setTimeout(scheduleNext, BATTERY_HOLD_EXPIRY_REFRESH_BUFFER_MS);
    } else {
      const initialDelay = getBatteryHoldTickDelayMs(initialRem);
      if (initialDelay !== null) {
        timer = setTimeout(scheduleNext, initialDelay);
      }
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [fixedNowMs, hasHold, until, serverRemainingSeconds]);

  if (!hasHold) {
    return null;
  }
  if (
    fixedNowMs !== undefined &&
    !isBatteryHoldActive({ until, durationDays, reason }, nowMs)
  ) {
    return null;
  }

  const remainingMs = getBatteryHoldRemainingMs(
    { until, durationDays, reason },
    nowMs
  );
  const countdownText =
    remainingMs !== null ? formatBatteryHoldCountdown(remainingMs) : null;
  const unlockDateTime =
    until !== null ? formatBatteryHoldUnlockDateTime(until, timeZone) : null;
  const durationBadge = durationDays
    ? `${durationDays}-day pause`
    : until !== null
      ? 'Temporary pause'
      : 'Paused';
  const reasonText = reason || DEFAULT_BATTERY_HOLD_REASON;

  return (
    <section
      className={`${cardClass} ${className || ''}`.trim()}
      data-compact={compact}
      role="status"
      aria-live="polite"
      style={style}
    >
      <div className="bh-header">
        <span className="bh-icon" aria-hidden="true">
          <Icon icon="pause" />
        </span>
        <div className="bh-title-row">
          <h4 className="bh-title">Battery sharing is paused</h4>
          <span className="bh-duration-pill">{durationBadge}</span>
        </div>
      </div>

      {countdownText && unlockDateTime ? (
        <div className="bh-countdown-box">
          <div className="bh-countdown-main">
            <Icon icon="clock" />
            <span>Unlocks in {countdownText}</span>
          </div>
          <div className="bh-unlock-at">{unlockDateTime}</div>
        </div>
      ) : (
        <div className="bh-countdown-box">
          <div className="bh-countdown-main">
            <Icon icon="clock" />
            <span>Paused until reviewed</span>
          </div>
        </div>
      )}

      <p className="bh-reason">{reasonText}</p>

      <div className="bh-reassurance">
        <span className="bh-reassurance-icon" aria-hidden="true">
          <Icon icon="bolt" />
        </span>
        <span>{BATTERY_HOLD_REASSURANCE}</span>
      </div>
    </section>
  );
}
