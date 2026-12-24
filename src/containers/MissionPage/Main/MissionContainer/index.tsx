import React from 'react';
import Mission from './Mission';
import RepeatMissionAddons from '../RepeatMissionAddons';

export default function MissionContainer({
  mission,
  onSetMissionState
}: {
  mission: any;
  onSetMissionState: (arg0: any) => void;
}) {
  const id = mission.id || mission.missionType;
  const type = mission.missionType || mission.id;
  return (
    <div
      data-scroll-anchor-id={`mission-detail:${id}:page`}
      data-scroll-anchor-content-key={`mission:${type}:page`}
      style={{ width: '100%' }}
    >
      <div
        data-scroll-anchor-id={`mission-detail:${id}:mission`}
        data-scroll-anchor-content-key={`mission:${type}:mission`}
      >
        <Mission mission={mission} onSetMissionState={onSetMissionState} />
      </div>
      {mission.missionType === 'grammar' && (
        <div
          data-scroll-anchor-id={`mission-detail:${id}:repeat-addons`}
          data-scroll-anchor-content-key={`mission:${type}:repeat-addons`}
        >
          <RepeatMissionAddons
            mission={mission}
            onSetMissionState={onSetMissionState}
          />
        </div>
      )}
    </div>
  );
}
