import React, { useMemo } from 'react';
import ProfilePic from '~/components/ProfilePic';
import { ringFrameOnly } from '~/components/Avatar/AvatarFrame';
import { useNotiContext, useKeyContext } from '~/contexts';
import { css } from '@emotion/css';
import {
  getAiEnergyDisplay,
  type AiEnergyDisplayPolicy
} from '~/helpers/aiEnergyDisplay';

interface AiUsagePolicy extends AiEnergyDisplayPolicy {
  energyPercent?: number;
  energySegments?: number;
}

export default function CallScreen({
  style,
  partner
}: {
  style?: React.CSSProperties;
  partner: {
    id: number;
    profilePicUrl: string;
  };
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const aiUsagePolicy = useNotiContext(
    (v) => v.state.todayStats?.aiUsagePolicy
  ) as AiUsagePolicy | null;

  const energyDisplay = getAiEnergyDisplay(aiUsagePolicy);
  const batteryLevel = energyDisplay.percent ?? 0;

  const energySegments = useMemo(() => {
    return Math.max(1, aiUsagePolicy?.energySegments || 5);
  }, [aiUsagePolicy?.energySegments]);

  const visualSegmentFill = useMemo(() => {
    return (batteryLevel / 100) * energySegments;
  }, [batteryLevel, energySegments]);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        zIndex: 5,
        ...style
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          justifyContent: 'center',
          alignItems: 'center'
        }}
      >
        <div
          className={css`
            /* A window this short has no room above the pictures: a drawing's
               top would leave the call panel. Computers draw them bigger, and
               past 1512px wide the whole site grows with the width. */
            @media (max-height: 800px),
              (min-width: 768px) and (max-height: 860px),
              (min-width: 1513px) and (min-aspect-ratio: 1512/860) and (max-height: 1290px) {
              ${ringFrameOnly}
            }
          `}
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-end',
            marginBottom: '2rem'
          }}
        >
          <div style={{ marginRight: '1.5rem' }}>
            <ProfilePic
              simpleFrame
              className={css`
                width: 10rem;
              `}
              userId={userId}
            />
          </div>
          <div style={{ marginLeft: '1.5rem' }}>
            <ProfilePic
              simpleFrame
              className={css`
                width: 10rem;
              `}
              userId={partner.id}
              profilePicUrl={partner.profilePicUrl}
            />
          </div>
        </div>
        <div
          className={css`
            width: calc(200 * var(--px));
            height: 40px;
            background-color: #e0e0e0;
            border-radius: 20px;
            padding: 5px;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
            display: flex;
            gap: 4px;
          `}
        >
          {Array.from({ length: energySegments }).map((_, index) => {
            const fillRatio = Math.max(
              0,
              Math.min(1, visualSegmentFill - index)
            );
            return (
              <span
                key={index}
                className={css`
                  position: relative;
                  flex: 1;
                  height: 100%;
                  overflow: hidden;
                  background-color: rgba(255, 255, 255, 0.6);
                  border-radius: 15px;
                `}
              >
                {fillRatio > 0 && (
                  <span
                    className={css`
                      position: absolute;
                      top: 0;
                      bottom: 0;
                      left: 0;
                      width: ${fillRatio * 100}%;
                      border-radius: inherit;
                      background-color: #4caf50;
                      transition: width 0.3s ease-in-out;
                    `}
                  />
                )}
              </span>
            );
          })}
        </div>
        <div
          className={css`
            margin-top: 0.5rem;
            font-size: 1.1rem;
            color: #555;
          `}
        >
          AI Energy: {energyDisplay.label}
        </div>
      </div>
    </div>
  );
}
