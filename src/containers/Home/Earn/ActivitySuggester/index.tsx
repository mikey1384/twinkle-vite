import React, { useMemo } from 'react';
import { useAppContext, useHomeContext, useKeyContext } from '~/contexts';
import EarnXPFromSubjects from './EarnXPFromSubjects';
import RecommendPosts from './RecommendPosts';
import RewardPosts from './RewardPosts';
import StartMenu from './StartMenu';
import SecondLookGems from './SecondLookGems';
import { usePicksState } from '~/helpers/picksStore';
import ScopedTheme from '~/theme/ScopedTheme';
import { useHomePanelVars } from '~/theme/hooks/useHomePanelVars';
import { homePanelClass } from '~/theme/homePanels';

export default function ActivitySuggester({
  style
}: {
  style?: React.CSSProperties;
}) {
  const topMenuSection = useHomeContext((v) => v.state.topMenuSection);
  const userId = useKeyContext((v) => v.myState.userId);
  const loadPicksStatus = useAppContext(
    (v) => v.requestHelpers.loadPicksStatus
  );
  const { picksV2 } = usePicksState(loadPicksStatus, {
    enabled: Boolean(userId)
  });
  const { panelVars, themeName } = useHomePanelVars(0.08, {
    neutralSurface: true
  });
  const combinedStyle = useMemo(() => {
    if (!style) return panelVars;
    return { ...panelVars, ...style };
  }, [panelVars, style]);

  return (
    <ScopedTheme
      theme={themeName}
      roles={['sectionPanel', 'sectionPanelText']}
      className={homePanelClass}
      style={combinedStyle}
    >
      {topMenuSection === 'start' ? (
        <StartMenu />
      ) : topMenuSection === 'subject' ? (
        <EarnXPFromSubjects />
      ) : picksV2 ? (
        // Picks redesign: the Recommend/Reward conveyors are retired.
        <SecondLookGems />
      ) : topMenuSection === 'recommend' ? (
        <RecommendPosts />
      ) : (
        <RewardPosts />
      )}
    </ScopedTheme>
  );
}
