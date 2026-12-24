import React from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import TakeScreenshot from './TakeScreenshot';
import CopyAndPaste from './CopyAndPaste';
import Googling from './Googling';
import Grammar from './Grammar';
import TwinkleStore from './TwinkleStore';
import Email from './Email';
import FixingBugs from './FixingBugs';
import GitHub from './GitHub';
import HelloWorld from './HelloWorld';
import Replit from './Replit';
import WriteItYourself from './WriteItYourself';
import LaunchTheWebsite from './LaunchTheWebsite';
import SystemPromptMission from './SystemPrompt';
import BuildMission from './Build';
import MemberMission from './MemberMission';
import LegacyMissionBanner from './components/LegacyMissionBanner';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';

export default function MissionModule({
  mission,
  isRepeating,
  onSetMissionState,
  style
}: {
  mission: any;
  isRepeating?: boolean;
  onSetMissionState: (v: any) => void;
  style?: React.CSSProperties;
}) {
  const isLegacyMission = Number(mission?.isHidden) === 1;
  // Which mission the user has open, for Zero and Ciel (never its answers).
  useAgentScreenState(
    'mission',
    {
      id: mission.id,
      title: mission.title,
      type: mission.missionType,
      isRepeating: !!isRepeating
    },
    { background: true }
  );

  const moduleBody = (
    <>
      {mission.missionType === 'screenshot' && (
        <TakeScreenshot
          attachment={mission.attachment}
          missionId={mission.id}
        />
      )}
      {mission.missionType === 'username' && (
        <TwinkleStore mission={mission} />
      )}
      {mission.missionType === 'google' && (
        <Googling
          isDeprecated={false}
          mission={mission}
          onSetMissionState={onSetMissionState}
        />
      )}
      {mission.missionType === 'system-prompt' && (
        <SystemPromptMission
          mission={mission}
          onSetMissionState={onSetMissionState}
        />
      )}
      {!isLegacyMission && ['basics', 'explore', 'lumine'].includes(mission.missionType) && (
        <MemberMission key={mission.missionType} mission={mission} />
      )}
      {mission.missionType === 'build' && <BuildMission mission={mission} />}
      {mission.missionType === 'copy-and-paste' && (
        <CopyAndPaste
          mission={mission}
          onSetMissionState={onSetMissionState}
        />
      )}
      {mission.missionType === 'grammar' && (
        <Grammar mission={mission} isRepeating={isRepeating} />
      )}
      {mission.missionType === 'email' && <Email taskId={mission.id} />}
      {mission.missionType === 'github' && (
        <GitHub task={mission} onSetMissionState={onSetMissionState} />
      )}
      {mission.missionType === 'replit' && (
        <Replit task={mission} onSetMissionState={onSetMissionState} />
      )}
      {mission.missionType === 'hello-world' && (
        <HelloWorld task={mission} onSetMissionState={onSetMissionState} />
      )}
      {mission.missionType === 'fix-bugs' && (
        <FixingBugs task={mission} onSetMissionState={onSetMissionState} />
      )}
      {mission.missionType === 'write-it-yourself' && (
        <WriteItYourself
          task={mission}
          onSetMissionState={onSetMissionState}
        />
      )}
      {mission.missionType === 'launch-the-website' && (
        <LaunchTheWebsite
          isDeprecated={false}
          task={mission}
          onSetMissionState={onSetMissionState}
        />
      )}
    </>
  );

  return (
    <ErrorBoundary componentPath={`MissionModule/${mission.missionType}`}>
      <div style={{ display: 'flex', flexDirection: 'column', ...style }}>
        {isLegacyMission ? (
          <>
            <LegacyMissionBanner />
            <div
              aria-disabled="true"
              style={{
                opacity: 0.6,
                pointerEvents: 'none',
                userSelect: 'none'
              }}
            >
              {moduleBody}
            </div>
          </>
        ) : (
          moduleBody
        )}
      </div>
    </ErrorBoundary>
  );
}
