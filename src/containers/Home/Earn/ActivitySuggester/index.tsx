import React, { useMemo } from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext, useHomeContext, useKeyContext } from '~/contexts';
import RecommendPosts from './RecommendPosts';
import RewardPosts from './RewardPosts';
import StartMenu, { SubjectQueue } from './StartMenu';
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
  const setSection = useHomeContext(
    (v) => v.actions.onSetTopMenuSectionSection
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const showPreviews = !userId || topMenuSection === 'start';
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
      className={showPreviews ? previewClass : homePanelClass}
      style={combinedStyle}
    >
      {!showPreviews && (
        <button
          className={backClass}
          type="button"
          onClick={() => setSection('start')}
        >
          ← Community
        </button>
      )}
      {showPreviews ? (
        <StartMenu key={userId || 0} />
      ) : topMenuSection === 'subject' ? (
        <SubjectQueue key={userId} viewerId={userId} fullList />
      ) : picksV2 || topMenuSection === 'secondLook' ? (
        // Picks redesign: the Recommend/Reward conveyors are retired.
        <SecondLookGems key={userId || 0} />
      ) : topMenuSection === 'recommend' ? (
        <RecommendPosts />
      ) : (
        <RewardPosts />
      )}
    </ScopedTheme>
  );
}

const previewClass = css`
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0 10px;
  }
`;

const backClass = css`
  background: transparent;
  border: 0;
  padding: 0;
  min-height: 36px;
  align-self: flex-start;
  cursor: pointer;
  color: var(--tw-accent-ink, #2563eb);
  font-weight: 700;
`;
