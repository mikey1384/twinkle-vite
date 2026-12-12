import { scanBuildSecret } from '~/helpers/buildSecretScan';
import React, { useState } from 'react';
import { css } from '@emotion/css';
import type { BuildFavoriteChange } from '~/components/Build/FavoriteButton';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Loading from '~/components/Loading';
import ProjectListItem, {
  type BuildProjectListItemData,
  type BuildTag
} from '~/components/Build/ProjectListItem';
import { borderRadius, mobileMaxWidth } from '~/constants/css';
import { buildLeaderboardRankLimit } from './constants/tabs';
import { useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';
import {
  canOpenBuildListItemRuntime,
  getBrowseEmptyCopy,
  getBuildScrollAnchorId,
  getCollaboratingBuildListItemTargetPath
} from './helpers';
import type { BuildListTab } from './types';

const displayFontFamily =
  "'Trebuchet MS', 'Comic Sans MS', 'Segoe UI', 'Arial Rounded MT Bold', -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif";

const buildGridClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

const emptyStateClass = css`
  padding: 2.2rem;
  border-radius: ${borderRadius};
  border: 1px solid var(--ui-border);
  background: #fafbff;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

const emptyTitleClass = css`
  margin: 0;
  font-size: 2rem;
  color: var(--chat-text);
  font-family: ${displayFontFamily};
  font-weight: 900;
  line-height: 1.1;
`;

const emptyBodyClass = css`
  margin: 0;
  font-size: 1.25rem;
  color: var(--chat-text);
  opacity: 0.86;
  line-height: 1.5;
`;

const emptyInputWrapClass = css`
  display: flex;
  gap: 0.7rem;
  align-items: center;
  background: #fff;
  border: 1px solid var(--ui-border);
  border-radius: 14px;
  padding: 0.65rem;
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
    align-items: stretch;
  }
`;

const promptInputClass = css`
  flex: 1;
  min-width: 0;
  height: 48px;
  border: 1px solid rgba(65, 140, 235, 0.3);
  border-radius: 12px;
  padding: 0 0.95rem;
  font-size: 1.1rem;
  background: #fff;
  &:focus {
    outline: none;
    border-color: #418ceb;
    box-shadow: 0 0 0 2px rgba(65, 140, 235, 0.12);
  }
`;

const loadMoreWrapClass = css`
  margin-top: 1.6rem;
  display: flex;
  justify-content: center;
`;

export default function Results({
  activeTab,
  activeTabLabel,
  anchorKey,
  initialScrollToList,
  initialScrollTargetRef,
  browseBuilds,
  browseHasMore,
  browseLoading,
  browseLoadingMore,
  builds,
  color,
  displayedMyBuilds,
  isBuildSearchActive,
  isMyBuildsTab,
  myBuildsLoading,
  promptInput,
  searchQuery,
  showBrowseRanks,
  creatingFromPrompt,
  runtimeBackTo,
  onAddDescription,
  onFavoriteChange,
  onFavoriteError,
  onFavoriteStart,
  onLoadMoreBrowseBuilds,
  onOpenForkHistory,
  onPromptInputChange,
  onStartFromPrompt,
  onTagClick
}: {
  activeTab: BuildListTab;
  activeTabLabel: string;
  anchorKey: string;
  initialScrollToList: boolean;
  initialScrollTargetRef: React.RefObject<HTMLElement | null>;
  browseBuilds: BuildProjectListItemData[];
  browseHasMore: boolean;
  browseLoading: boolean;
  browseLoadingMore: boolean;
  builds: BuildProjectListItemData[];
  color?: string;
  displayedMyBuilds: BuildProjectListItemData[];
  isBuildSearchActive: boolean;
  isMyBuildsTab: boolean;
  myBuildsLoading: boolean;
  promptInput: string;
  searchQuery: string;
  showBrowseRanks: boolean;
  creatingFromPrompt: boolean;
  runtimeBackTo: string;
  onAddDescription: (build: BuildProjectListItemData) => void;
  onFavoriteChange: (
    build: BuildProjectListItemData,
    change: BuildFavoriteChange
  ) => void;
  onFavoriteError: (
    build: BuildProjectListItemData,
    error: unknown,
    params: { buildId: number; requestedFavorited: boolean }
  ) => void;
  onFavoriteStart: (
    build: BuildProjectListItemData,
    params: { buildId: number; requestedFavorited: boolean }
  ) => void;
  onLoadMoreBrowseBuilds: () => void;
  onOpenForkHistory: (buildId: number) => void;
  onPromptInputChange: (value: string) => void;
  onStartFromPrompt: () => void;
  onTagClick?: (tag: BuildTag) => void;
}) {
  const buildGridRef = React.useRef<HTMLDivElement | null>(null);
  const visibleBuilds = isMyBuildsTab ? displayedMyBuilds : browseBuilds;
  useScrollAnchorRestoration({
    anchorKey,
    containerRef: buildGridRef,
    initialScroll: initialScrollToList
      ? {
          type: 'element',
          targetRef: initialScrollTargetRef
        }
      : { type: 'top' },
    itemsReady:
      visibleBuilds.length > 0 &&
      (isMyBuildsTab || (!browseLoading && browseBuilds.length > 0))
  });

  const [secretDetected, setSecretDetected] = useState(false);

  if (isMyBuildsTab) {
    if (myBuildsLoading) {
      return <Loading text="Loading builds..." />;
    }
    if (builds.length === 0 && !isBuildSearchActive) {
      return (
        <div className={emptyStateClass}>
          <h2 className={emptyTitleClass}>Make Your First App</h2>
          <p className={emptyBodyClass}>
            Tell AI what you want to make, like a game, quiz, or helper app. It
            will start building right away.
          </p>
          {secretDetected ? (
            <p role="alert" className={emptyBodyClass}>
              That looks like a private key. I kept it out of your prompt. Start
              without a key and use Settings → App Secrets in your app, or ask
              for Twinkle’s built-in AI.
            </p>
          ) : null}
          <div className={emptyInputWrapClass}>
            <input
              value={promptInput}
              onChange={(e) => {
                const detected = !!scanBuildSecret(e.target.value);
                setSecretDetected(detected);
                onPromptInputChange(detected ? '' : e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onStartFromPrompt();
                }
              }}
              placeholder='Try: "Build a daily reflection app with streaks and friend feed"'
              className={promptInputClass}
            />
            <GameCTAButton
              variant="success"
              size="lg"
              shiny
              loading={creatingFromPrompt}
              disabled={!promptInput.trim() || creatingFromPrompt}
              onClick={onStartFromPrompt}
            >
              {creatingFromPrompt ? 'Starting...' : 'Start Building'}
            </GameCTAButton>
          </div>
        </div>
      );
    }
    if (displayedMyBuilds.length === 0) {
      return <SearchEmptyState query={searchQuery} />;
    }
    return (
      <div ref={buildGridRef} className={buildGridClass}>
        {displayedMyBuilds.map((build) => (
          <div
            key={build.id}
            data-scroll-anchor-id={getBuildScrollAnchorId(build)}
            data-scroll-anchor-secondary-id={String(build.id)}
            data-scroll-anchor-content-key={`build:${build.id}`}
          >
            <ProjectListItem
              build={build}
              isOwner
              to={`/app/${build.id}`}
              updatedAtSource="workspace"
              navigationState={{
                runtimeBackTo,
                runtimeBackLabel: 'Back to Build Studio'
              }}
              onAddDescription={onAddDescription}
              showFavoriteAction
              onFavoriteChange={onFavoriteChange}
              onFavoriteError={onFavoriteError}
              onFavoriteStart={onFavoriteStart}
              onOpenForkHistory={onOpenForkHistory}
              onTagClick={onTagClick}
            />
          </div>
        ))}
      </div>
    );
  }

  if (browseLoading) {
    return (
      <Loading
        text={isBuildSearchActive ? 'Searching builds...' : 'Loading builds...'}
      />
    );
  }
  if (browseBuilds.length === 0) {
    if (isBuildSearchActive) {
      return <SearchEmptyState query={searchQuery} />;
    }
    return (
      <div className={emptyStateClass}>
        <h2 className={emptyTitleClass}>No {activeTabLabel} Builds Yet</h2>
        <p className={emptyBodyClass}>{getBrowseEmptyCopy(activeTab)}</p>
      </div>
    );
  }
  return (
    <>
      <div ref={buildGridRef} className={buildGridClass}>
        {browseBuilds.map((build, index) => {
          const isCollaboratingBuild = activeTab === 'collaborating';
          // Position in the leaderboard as of the pages loaded so far — not a
          // canonical rank. The server recomputes each page from live counts and
          // only excludes already-emitted ids, so a build can climb between
          // pages. Numbering by position is deliberate: it keeps the badges
          // dense, unique, and always in the order shown, which a server-side
          // rank could not do (it would print #5 below #20 in the same list).
          const rank =
            showBrowseRanks && index < buildLeaderboardRankLimit
              ? index + 1
              : undefined;
          const canOpenRuntime = canOpenBuildListItemRuntime(build);
          const targetPath = isCollaboratingBuild
            ? getCollaboratingBuildListItemTargetPath(build)
            : `/app/${build.id}`;
          const navigationState = isCollaboratingBuild
            ? canOpenRuntime
              ? {
                  runtimeBackTo,
                  runtimeBackLabel: 'Back to Build Studio'
                }
              : { openPeoplePanel: true }
            : {
                runtimeBackTo,
                runtimeBackLabel: 'Back to Build Studio'
              };
          return (
            <div
              key={build.id}
              data-scroll-anchor-id={getBuildScrollAnchorId(build)}
              data-scroll-anchor-secondary-id={String(build.id)}
              data-scroll-anchor-content-key={`build:${build.id}`}
            >
              <ProjectListItem
                build={build}
                to={targetPath}
                navigationState={navigationState}
                updatedAtSource={
                  activeTab === 'community' || activeTab === 'open_source'
                    ? 'publicVersion'
                    : 'workspace'
                }
                primaryActionLabel={
                  isCollaboratingBuild ? 'Open workspace' : undefined
                }
                primaryActionIcon={isCollaboratingBuild ? 'wrench' : undefined}
                primaryActionTo={
                  isCollaboratingBuild ? `/build/${build.id}` : undefined
                }
                primaryActionNavigationState={
                  isCollaboratingBuild ? { openPeoplePanel: true } : undefined
                }
                rank={rank}
                showCollaborationRequestAction={!isCollaboratingBuild}
                showFavoriteAction
                showOpenAppAction={isCollaboratingBuild ? canOpenRuntime : undefined}
                showVisibilityBadge={isCollaboratingBuild}
                onFavoriteChange={onFavoriteChange}
                onFavoriteError={onFavoriteError}
                onFavoriteStart={onFavoriteStart}
                onOpenForkHistory={onOpenForkHistory}
                onTagClick={onTagClick}
              />
            </div>
          );
        })}
      </div>
      {browseHasMore ? (
        <div className={loadMoreWrapClass}>
          <LoadMoreButton
            loading={browseLoadingMore}
            onClick={onLoadMoreBrowseBuilds}
            color={color}
          />
        </div>
      ) : null}
    </>
  );
}

function SearchEmptyState({ query }: { query: string }) {
  return (
    <div className={emptyStateClass}>
      <h2 className={emptyTitleClass}>No Matching Builds</h2>
      <p className={emptyBodyClass}>
        No builds here match <strong>{query}</strong>. Try another title or
        description.
      </p>
    </div>
  );
}
