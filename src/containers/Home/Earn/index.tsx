import React, { useRef, useState } from 'react';
import { releaseScrollAnchorTopPin } from '~/helpers/scrollAnchorRestorationCoordinator';
import ErrorBoundary from '~/components/ErrorBoundary';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import Leaderboards from './Leaderboards';
import RewardBoards from './Leaderboards/RewardBoards';
import Bounties from './Bounties';
import ActivitySuggester from './ActivitySuggester';
import TopMenu from '../TopMenu';
import FilterBar from '~/components/FilterBar';
import { useAppContext, useHomeContext, useKeyContext } from '~/contexts';
import { usePicksState } from '~/helpers/picksStore';
import { useNavigate } from 'react-router-dom';
import { useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';
import { readEarnBoardTab, type EarnBoardTab } from '~/contexts/Home/earnCache';

const leaderboardsLabel = 'Leaderboards';
const BOARD_TABS: Array<[EarnBoardTab, string]> = [
  ['members', 'Members'],
  ['apps', 'Apps'],
  ['creators', 'Creators']
];

export default function Earn() {
  const navigate = useNavigate();
  const earnListRef = useRef<HTMLDivElement | null>(null);
  const onSetInputModalShown = useHomeContext(
    (v) => v.actions.onSetInputModalShown
  );
  const userId = useKeyContext((v) => v.myState.userId);
  // Kept in HomeContext (viewer-scoped) so coming back to /earn shows the
  // same standings tab at the same height.
  // Logged-out visitors keep a plain local tab.
  const storedBoardTab: EarnBoardTab = useHomeContext((v) =>
    readEarnBoardTab(v.state, userId)
  );
  const [guestBoardTab, setGuestBoardTab] = useState<EarnBoardTab>('members');
  const boardTab = userId ? storedBoardTab : guestBoardTab;
  const onSetEarnBoardTab = useHomeContext((v) => v.actions.onSetEarnBoardTab);
  const loadPicksStatus = useAppContext(
    (v) => v.requestHelpers.loadPicksStatus
  );
  const { picksV2 } = usePicksState(loadPicksStatus, {
    enabled: Boolean(userId)
  });

  useScrollAnchorRestoration({
    anchorKey: 'home:earn',
    containerRef: earnListRef,
    initialScroll: { type: 'top' },
    itemsReady: true
  });

  return (
    <ErrorBoundary componentPath="Home/Earn/index">
      <TopMenu
        showDailyRewardBoostStrip={false}
        style={{ marginBottom: '3.5rem' }}
        onPlayGrammarGame={() => navigate('/grammarbles')}
        onDailyQuestionClick={() => navigate('/daily-reflection')}
        onInputModalButtonClick={handleInputModalButtonClick}
      />
      <div
        ref={earnListRef}
        className={css`
          > section {
            margin-bottom: 3rem;
            > h2 {
              margin-bottom: 1.3rem;
            }
          }
          @media (max-width: ${mobileMaxWidth}) {
            margin-top: 1rem;
            > section {
              padding-bottom: 2rem;
              > h2 {
                padding-left: 1rem;
              }
            }
          }
        `}
      >
        <section data-scroll-anchor-id="home-earn:activity-suggester">
          <div className={boardHeadClass}>
            <div>
              <h2 style={{ fontSize: '2rem', margin: 0 }}>Community</h2>
              <p className={sectionSubClass}>
                {picksV2
                  ? 'Earn XP from subjects, and recommend great posts other members shared.'
                  : "Earn XP and Karma Points from other members' posts."}
              </p>
            </div>
          </div>
          <ActivitySuggester />
        </section>
        <section data-scroll-anchor-id="home-earn:bounties" data-welcome-tour="apps">
          <Bounties
            onOpenStandings={() => {
              setBoardTab('apps');
              releaseScrollAnchorTopPin();
              document
                .getElementById('earn-leaderboards')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          />
        </section>
        <section
          id="earn-leaderboards"
          data-scroll-anchor-id="home-earn:leaderboards"
        >
          <div className={boardHeadClass}>
            <h2 style={{ fontSize: '2rem', margin: 0 }}>{leaderboardsLabel}</h2>
            <div className={boardFilterWrapClass}>
              <FilterBar
                bordered
                style={{
                  marginBottom: 0,
                  height: '4rem',
                  minHeight: '4rem',
                  fontSize: '1.35rem'
                }}
              >
                {BOARD_TABS.map(([key, label]) => (
                  <nav
                    key={key}
                    className={boardTab === key ? 'active' : ''}
                    onClick={() => setBoardTab(key)}
                  >
                    {label}
                  </nav>
                ))}
              </FilterBar>
            </div>
          </div>
          {boardTab === 'members' ? (
            <Leaderboards />
          ) : (
            <RewardBoards kind={boardTab} />
          )}
        </section>
        <div style={{ height: '15rem' }} />
      </div>
    </ErrorBoundary>
  );

  function setBoardTab(tab: EarnBoardTab) {
    if (!userId) return setGuestBoardTab(tab);
    onSetEarnBoardTab({ viewerId: userId, tab });
  }

  function handleInputModalButtonClick(modalType?: string) {
    navigate('/');
    onSetInputModalShown({ shown: true, modalType });
  }
}

const boardHeadClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.3rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0 1rem;
  }
`;
const boardFilterWrapClass = css`
  width: auto;
  min-width: 24rem;
  max-width: 100%;
  @media (max-width: ${mobileMaxWidth}) {
    width: 100%;
    min-width: 0;
  }
`;
const sectionSubClass = css`
  margin: 0.2rem 0 0;
  font-size: 1.3rem;
  color: rgba(15, 23, 42, 0.66);
`;
